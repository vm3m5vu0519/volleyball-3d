# GLB（沒有骨架、單一網格、有貼圖，圖轉 3D 的輸出）→ 綁人形骨架 → 可以進遊戲的 VRM（暫時版）
# 用法（Blender 無頭）：
#   blender.exe -b --python tools/chara/vrm/rig_glb.py -- <輸入.glb> <輸出.vrm> [--height 1.65] [--name 名字] [--yaw 度數]
#   其他選項：
#     --max-tris 60000 --target-tris 45000   三角面超過 max 就減到 target
#     --max-tex 2048                         貼圖最長邊上限
#     --weights auto|direct|proxy|dist       配重方法（auto：直接自動配重 → 代理網格 → 依距離，前一種失敗才換下一種）
#     --rest tpose|keep                      rest pose：tpose＝把手臂擺平再套用成新的 rest pose（VRM 規格、遊戲的手掌方向都假設這個）；keep＝保留來源站姿
#     --no-orient 1                          不自動轉正（來源已經是 Z 朝上、面向 -Y 才用）
#     --face-split 0                         不把脖子以上分成另一個材質（見下面「遊戲怎麼讀」）
#   輸出：<輸出.vrm>、<輸出>.landmarks.png（正面輪廓＋估出來的關節，檢查用）、<輸出>.rig.json（關節座標和警告）
# 來源要求：人物站姿、手臂垂在身體兩側略為張開（A 字）、雙腳略開、軸對齊（可以整個轉 90 度的倍數，會自動轉正；前後判斷錯就加 --yaw 180）。
#
# 遊戲怎麼讀 VRM（讀 src/view/character/*.js 查到的，2026-12-05）：
#   - 必要骨頭：Hips、Spine、左右 UpperArm／LowerArm／Hand、UpperLeg／LowerLeg／Foot；少一根就不載。Neck、Head、Shoulder、Toes、MiddleProximal 有就用。
#     先看 VRM 的人形對照表，沒有才看骨頭名字（這裡用 VRoid 的 J_Bip_* 命名，兩種都對得上）。
#   - 動作是「每節骨頭對準方向」，不讀動畫檔，所以 rest pose 是 A 字或 T 字都能動；但手掌方向（沒有大拇指骨時）假設 rest pose 掌心朝下，
#     手指彎曲的軸也用「手指方向 × 正下方」算，手臂朝下的 rest pose 會算不出來 → 所以照 VRM 規格烤成 T 字。
#   - 手掌要對準「手 → 中指第一節」的方向，沒有 MiddleProximal 這根骨頭手掌就不會被控制，所以每隻手加一根簡化的中指骨（整個手指區跟著它彎）。
#   - 模型大小照腿長（大腿＋小腿）縮放，跟檔案裡的身高無關；前後左右從左右大腿骨的位置算，VRM 0.x／1.0 的朝向都可以。
#   - 不需要表情（blendshape）、搖擺骨；貼圖超過畫質上限會自動縮。
#   - 著色看「材質名稱」：含 tops／huku 會被染成隊伍顏色、含 hair 會被換髮色、含 SKIN／body 當皮膚、含 face 當臉（明暗交界很淡）、
#     含 eye／mouth／brow／lash 或結尾 _FACE 完全不吃光，其他當衣服（暗面偏紫、交界很硬）。網格名稱含 face／eye 等字也會影響。
#     → 材質取名避開這些字：身體叫 chara_outfit（當衣服）；脖子以上另外分一個材質 chara_facehead（當臉），不然整張臉會有很硬的紫色陰影。
#   - 半透明材質不描邊、不寫深度；這裡只用不透明或裁切（MASK）。
import bpy, bmesh, sys, os, math, json, shutil
import numpy as np
from mathutils import Vector, Matrix, kdtree
sys.path.insert(0, os.path.dirname(__file__))
from common import clear_scene, TMP, set_mtoon_image, set_mtoon_color

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    print('用法：blender -b --python rig_glb.py -- <輸入.glb> <輸出.vrm> [--height 1.65] [--name 名字] [--yaw 度數]')
    sys.exit(1)
INP, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1])


def opt(k, d):
    return argv[argv.index(k) + 1] if k in argv else d


HEIGHT = float(opt('--height', '1.65'))
NAME = opt('--name', os.path.splitext(os.path.basename(INP))[0])
YAW = float(opt('--yaw', '0'))
MAX_TRIS = int(opt('--max-tris', '60000'))
TARGET_TRIS = int(opt('--target-tris', '45000'))
MAX_TEX = int(opt('--max-tex', '2048'))
WMODE = opt('--weights', 'auto')
REST = opt('--rest', 'tpose')
NO_ORIENT = opt('--no-orient', '0') == '1'
FACE_SPLIT = opt('--face-split', '1') == '1'
WARN = []
vl = bpy.context.view_layer


def warn(s):
    WARN.append(s); print('RIG 警告：' + s)


def activate(obj, *others):
    bpy.ops.object.select_all(action='DESELECT')
    for o in others:
        o.select_set(True)
    obj.select_set(True)
    vl.objects.active = obj


def tri_count(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


# ═════════ 1. 匯入、合併、焊接、減面 ═════════
clear_scene()
bpy.ops.import_scene.gltf(filepath=INP, merge_vertices=True)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
if not meshes:
    raise SystemExit('RIG 錯誤：檔案裡沒有網格')
if any(o.type == 'ARMATURE' for o in bpy.data.objects):
    warn('來源已經有骨架，會被丟掉重綁')
for o in meshes:
    for md in list(o.modifiers):
        o.modifiers.remove(md)
    o.vertex_groups.clear()
    if o.data.shape_keys:
        o.shape_key_clear()
    mw = o.matrix_world.copy()
    o.parent = None
    o.data.transform(mw); o.matrix_world = Matrix.Identity(4)
if len(meshes) > 1:
    activate(meshes[0], *meshes[1:])
    bpy.ops.object.join()
obj = vl.objects.active if len(meshes) > 1 else meshes[0]
for o in list(bpy.data.objects):
    if o is not obj:
        bpy.data.objects.remove(o, do_unlink=True)
obj.name = 'Chara'   # 名字不能含 face／eye／hair 這些字（遊戲用名字判斷著色）
me = obj.data; me.name = 'CharaMesh'
n0 = (len(me.vertices), tri_count(me))

lo = np.array([min(v.co[i] for v in me.vertices) for i in range(3)]); hi = np.array([max(v.co[i] for v in me.vertices) for i in range(3)])
diag = float(np.linalg.norm(hi - lo))
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=diag * 1e-5)   # 圖轉 3D 的網格常常每個面各有頂點，不焊起來沒辦法自動配重和減面
loose = [v for v in bm.verts if not v.link_faces]
if loose:
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
bm.to_mesh(me); bm.free()
activate(obj)
try:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception as e:
    print('RIG 清法線略過', e)
for p in me.polygons:
    p.use_smooth = True
if tri_count(me) > MAX_TRIS:
    md = obj.modifiers.new('dec', 'DECIMATE'); md.ratio = TARGET_TRIS / tri_count(me)
    activate(obj)
    bpy.ops.object.modifier_apply(modifier='dec')
me = obj.data
print('RIG 網格', n0, '→ 頂點', len(me.vertices), '三角面', tri_count(me), '材質', len(me.materials))


# ═════════ 2. 轉正、貼地、縮放 ═════════
def sample_surface(me, n=300000, seed=0):
    """在表面依面積平均撒點（頂點密度不平均，量輪廓要用這個）。"""
    me.calc_loop_triangles()
    nv = len(me.vertices)
    co = np.empty(nv * 3, np.float64); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', tri); tri = tri.reshape(-1, 3)
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) * 0.5
    rng = np.random.default_rng(seed)
    idx = rng.choice(len(tri), size=n, p=area / area.sum())
    u, v = rng.random(n), rng.random(n)
    f = u + v > 1; u[f] = 1 - u[f]; v[f] = 1 - v[f]
    return a[idx] + (b[idx] - a[idx]) * u[:, None] + (c[idx] - a[idx]) * v[:, None]


def runs_1d(x, bw, minw=0.0):
    """一維座標的「有東西的區間」清單 [(xa, xb)]；一格的小洞算連著。"""
    if len(x) == 0:
        return []
    x0 = x.min() - bw
    n = int((x.max() - x0) / bw) + 3
    occ = np.zeros(n, bool); occ[((x - x0) / bw).astype(int)] = True
    occ[1:-1] |= occ[:-2] & occ[2:]
    d = np.diff(np.concatenate([[0], occ.astype(np.int8), [0]]))
    st = np.nonzero(d == 1)[0]; en = np.nonzero(d == -1)[0]
    return [(x0 + s * bw, x0 + e * bw) for s, e in zip(st, en) if (e - s) * bw >= minw]


P = sample_surface(me)
if not NO_ORIENT:
    ext = P.max(0) - P.min(0)
    order = np.argsort(ext)[::-1]
    up, wid = int(order[0]), int(order[1])
    if ext[order[1]] > ext[order[0]] * 0.87:
        warn('最長的兩個方向差不多長（%.2f／%.2f），哪個是身高可能判斷錯；來源要是站姿、手臂下垂' % (ext[order[0]], ext[order[1]]))
    h = (P[:, up] - P[:, up].min()) / ext[up]

    def two_legs(hh):   # 靠這一端的 4%～20% 高度裡，有幾成切片是「左右兩塊」（兩條腿）
        k = 0; n = 0
        for a in np.arange(0.04, 0.20, 0.01):
            m = (hh >= a) & (hh < a + 0.01)
            r = runs_1d(P[m, wid], ext[up] / 160, ext[up] * 0.02)
            n += 1; k += len(r) >= 2
        return k / n
    lo_legs, hi_legs = two_legs(h), two_legs(1 - h)
    cen = float(h.mean()) - 0.5   # 上半身＋頭的表面積比腿多，重心偏向頭那一端
    vote = np.clip(cen / 0.03, -1, 1) + 1.5 * ((lo_legs > 0.6) - (hi_legs > 0.6))
    sgn = 1.0 if vote >= 0 else -1.0
    print('RIG 轉正：高度軸', 'XYZ'[up], '寬度軸', 'XYZ'[wid], '兩腿比例 下端 %.2f 上端 %.2f 重心偏移 %.3f → 頭在%s端' % (lo_legs, hi_legs, cen, '正' if sgn > 0 else '負'))
    if abs(vote) < 0.5:
        warn('頭腳方向判斷沒把握')
    ez = np.zeros(3); ez[up] = sgn
    ex = np.zeros(3); ex[wid] = 1.0
    ey = np.cross(ez, ex)
    R = np.stack([ex, ey, ez])           # 新座標 = R @ 舊座標
    Q = P @ R.T
    Hq = Q[:, 2].max() - Q[:, 2].min(); zq = Q[:, 2] - Q[:, 2].min()
    # 前後：腳掌往前伸。腳底那一層的前後中點，相對腳踝那一層的中位數
    foot = Q[zq < Hq * 0.035, 1]; ank = Q[(zq > Hq * 0.07) & (zq < Hq * 0.12), 1]
    d = ((foot.min() + foot.max()) / 2 - np.median(ank)) / Hq if len(foot) and len(ank) else 0.0
    print('RIG 轉正：腳掌相對腳踝的前後偏移 %.3f（身高比例；負＝已經面向 -Y）' % d)
    if abs(d) < 0.008:
        warn('前後方向判斷沒把握（腳掌看不出朝哪邊）；面向錯的話加 --yaw 180')
    if d > 0:   # 面向 +Y：繞 Z 轉 180 度
        R = np.diag([-1.0, -1.0, 1.0]) @ R
else:
    R = np.eye(3)
if YAW:
    a = math.radians(YAW); c, s = math.cos(a), math.sin(a)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]]) @ R
P = P @ R.T
sc = HEIGHT / (P[:, 2].max() - P[:, 2].min())
off = np.array([(P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 1].min() + P[:, 1].max()) / 2, P[:, 2].min()])
P = (P - off) * sc
M4 = Matrix.Scale(sc, 4) @ Matrix.Translation(Vector(-off)) @ Matrix([list(r) for r in R]).to_4x4()
me.transform(M4)
if M4.determinant() < 0:
    me.flip_normals()
me.update()
H = HEIGHT


# ═════════ 3. 從輪廓量關節 ═════════
NZ = 240; DZ = H / NZ; BW = H / 320
KZ = np.clip((P[:, 2] / DZ).astype(int), 0, NZ - 1)
ORDER = np.argsort(KZ, kind='stable'); KS = KZ[ORDER]
SL0 = np.searchsorted(KS, np.arange(NZ)); SL1 = np.searchsorted(KS, np.arange(NZ), side='right')


def slice_pts(k):
    return P[ORDER[SL0[k]:SL1[k]]]


def kz(z):
    return int(np.clip(z / DZ, 0, NZ - 1))


def zk(k):
    return (k + 0.5) * DZ


RUNS = [runs_1d(slice_pts(k)[:, 0], BW) for k in range(NZ)]
cx = float(np.median(P[P[:, 2] > 0.9 * H, 0]))   # 中線：先用頭


def body_run(k):
    for r in RUNS[k]:
        if r[0] <= cx <= r[1]:
            return r
    return None


# 胯下：由下往上，第一個「中線連起來、而且往上 3% 身高都連著」的高度
crotch = None
n3 = max(2, int(0.03 * H / DZ))
for k in range(kz(0.25 * H), kz(0.62 * H)):
    if all(body_run(j) is not None for j in range(k, k + n3)):
        crotch = zk(k) - DZ / 2; break
crotch_ok = crotch is not None and 0.36 * H <= crotch <= 0.56 * H
if not crotch_ok:
    warn('胯下量不到（量到 %s；裙子、長外套或雙腳併攏），用身體比例 0.47' % ('%.2f' % (crotch / H) if crotch else '無'))
    crotch = 0.47 * H
z_split = crotch      # 這個高度以下左右腿分開（清理權重用）
# 裙子、短褲下襬：中線連起來的地方寬度突然變很寬（真的胯下是兩條腿平順地接到骨盆）→ 量到的是下襬，骨盆高度改用身體比例
skirt = False
if crotch_ok:
    kc = kz(crotch)
    below = [r for k in range(max(kc - 4, 0), kc) for r in RUNS[k] if abs((r[0] + r[1]) / 2 - cx) < 0.15 * H]
    above = [r for r in (body_run(k) for k in range(kc + 1, kz(crotch + 0.06 * H) + 1)) if r]   # 往上看 6% 身高（大腿可能在下襬下面一點就先碰在一起）
    if below and above:
        span_b = max(r[1] for r in below) - min(r[0] for r in below)
        span_a = float(max(r[1] - r[0] for r in above))
        if span_a > 1.25 * span_b:
            skirt = True
            warn('胯下量到的是裙子／褲子下襬（%.2f，往上突然變寬 %.2f 倍），骨盆高度改用身體比例' % (crotch / H, span_a / span_b))
            crotch = max(crotch, 0.475 * H)
# 中線改用腰（胯下往上 4%～12%）
mids = [(r[0] + r[1]) / 2 for r in (body_run(k) for k in range(kz(crotch + 0.04 * H), kz(crotch + 0.12 * H))) if r]
if mids and abs(np.median(mids) - cx) < 0.03 * H:
    cx = float(np.median(mids))


def leg_run(k, s):
    """胯下以下，s 那一側（+1 左、-1 右）最靠中線的一塊。"""
    best = None
    for r in RUNS[k]:
        c = (r[0] + r[1]) / 2
        if (c - cx) * s <= 0 or r[0] <= cx <= r[1]:
            continue
        if best is None or abs(c - cx) < abs((best[0] + best[1]) / 2 - cx):
            best = r
    return best


J = {}        # 關節（世界座標，numpy）
ARMINFO = {}  # 每一側手臂的分界，清理權重用
legc = {1: {}, -1: {}}
for s in (1, -1):
    for k in range(0, kz(z_split)):
        r = leg_run(k, s)
        if r is None or r[1] - r[0] > 0.2 * H:
            continue
        pts = slice_pts(k); m = (pts[:, 0] >= r[0]) & (pts[:, 0] <= r[1])
        if m.sum() >= 5:
            legc[s][k] = ((r[0] + r[1]) / 2, float(np.median(pts[m, 1])))


def leg_at(s, z, tol=0.012):
    ks = [k for k in legc[s] if abs(zk(k) - z) <= tol * H]
    if not ks:
        return None
    a = np.array([legc[s][k] for k in ks])
    return a.mean(0)


# 骨盆前後位置：兩條大腿上端的中心
tl = [leg_at(s, z_split - 0.03 * H) for s in (1, -1)]
if all(t is not None for t in tl):
    y_pel = float((tl[0][1] + tl[1][1]) / 2)
else:
    m = (P[:, 2] > crotch) & (P[:, 2] < crotch + 0.08 * H) & (np.abs(P[:, 0] - cx) < 0.08 * H)
    y_pel = float((P[m, 1].min() + P[m, 1].max()) / 2) if m.any() else 0.0

# 脖子：只看身體前半（背後的長頭髮不算）、中線那一塊的寬度，在 76%～92% 身高之間找最窄的地方
front = P[:, 1] < y_pel + 0.01 * H
wn = {}
for k in range(kz(0.76 * H), kz(0.92 * H) + 1):
    pts = slice_pts(k); pts = pts[pts[:, 1] < y_pel + 0.01 * H]
    for r in runs_1d(pts[:, 0], BW):
        if r[0] <= cx <= r[1]:
            wn[k] = r[1] - r[0]
headw = max((r[1] - r[0] for k in range(kz(0.88 * H), kz(0.97 * H)) for r in [body_run(k)] if r), default=0.12 * H)
neck_ok = False
if len(wn) > 6:
    ks = sorted(wn); w = np.array([wn[k] for k in ks])
    w = np.convolve(np.pad(w, 1, mode='edge'), np.ones(3) / 3, mode='valid')
    i = int(np.argmin(w))
    if 1 < i < len(ks) - 2 and w[i] < 0.62 * headw and w[i] < 0.12 * H:
        z_nmin = zk(ks[i]); neck_ok = True
if not neck_ok:
    warn('脖子量不到（頭髮或領子蓋住），用身體比例 0.84')
    z_nmin = 0.84 * H
z_neck = z_nmin - 0.022 * H     # 脖子骨頭的根部
z_head = z_nmin + 0.022 * H     # 頭骨的根部


# 手臂：在胯下附近到腋下之間，身體那一塊外側「另外獨立的一塊」
def find_arm(s):
    cand = {}
    for k in range(kz(0.2 * H), kz(0.9 * H)):
        b = body_run(k) or leg_run(k, s)
        if b is None:
            continue
        edge = b[1] if s > 0 else b[0]
        best = None
        for r in RUNS[k]:
            if r is b:
                continue
            inner = r[0] if s > 0 else r[1]
            wdt = r[1] - r[0]
            if (inner - edge) * s > 0 and 0.008 * H <= wdt <= 0.17 * H and (best is None or wdt > best[1] - best[0]):
                best = r
        if best is not None:
            inner = best[0] if s > 0 else best[1]
            cand[k] = (best[0], best[1], (edge + inner) / 2)
    # 最長的一段連續切片（容許斷 3 片、中心不能跳超過 4% 身高）
    segs = []; cur = []
    for k in sorted(cand):
        c = (cand[k][0] + cand[k][1]) / 2
        if cur and (k - cur[-1] > 3 or abs(c - (cand[cur[-1]][0] + cand[cur[-1]][1]) / 2) > 0.04 * H):
            segs.append(cur); cur = []
        cur.append(k)
    if cur:
        segs.append(cur)
    if not segs:
        return None
    seg = max(segs, key=len)
    if (seg[-1] - seg[0]) * DZ < 0.13 * H or zk(seg[-1]) < 0.55 * H:
        return None
    return {k: cand[k] for k in seg}


def arm_joints(s):
    sd = 'L' if s > 0 else 'R'
    seg = find_arm(s)
    edge_at = lambda z: (lambda b: (b[1] if s > 0 else b[0]) if b else cx + s * 0.11 * H)(body_run(kz(z)))
    if seg is None:
        warn(('左' if s > 0 else '右') + '手臂跟身體分不開（手臂貼著身體），用身體比例放骨頭，這一側的配重會不準')
        z_sh = z_neck - 0.03 * H
        x_sh = cx + s * float(np.clip(abs(edge_at(z_sh) - cx) - 0.035 * H, 0.05 * H, 0.11 * H))
        sh = np.array([x_sh, y_pel + 0.01 * H, z_sh])
        pts = []
        for f in (0.0, 0.39, 0.745, 0.86, 1.0):
            z = z_sh - f * 0.43 * H
            pts.append(np.array([cx + s * max(abs(edge_at(z) - cx) - 0.03 * H, abs(x_sh - cx)), y_pel, z]))
        pts[0] = sh
        ARMINFO[s] = None
        return pts
    ks = sorted(seg)
    xa = np.full(NZ, np.nan); xb = np.full(NZ, np.nan); bx = np.full(NZ, np.nan)
    for k in ks:
        xa[k], xb[k], bx[k] = seg[k]
    m = (P[:, 0] >= xa[KZ] - BW) & (P[:, 0] <= xb[KZ] + BW)
    A = P[m]
    c0 = A.mean(0)
    _, _, vt = np.linalg.svd(A - c0, full_matrices=False)
    d = vt[0]
    if d @ np.array([0.5 * s, 0, -1.0]) < 0:
        d = -d
    t = (A - c0) @ d
    perp = np.linalg.norm((A - c0) - np.outer(t, d), axis=1)
    r_arm = float(np.median(perp))
    z_pit = zk(ks[-1]) + DZ / 2
    # 肩關節：手臂中心線往上延伸，穿出輪廓的地方是肩頭，沿中心線往回退 4.5% 身高（衣服會把腋下填滿，腋下高度不可靠）。
    # 長頭髮蓋住肩膀時中心線不會穿出輪廓，改用「脖子根部往下 3% 身高」。結果一律限制在脖子根部往下 2%～5.5%。
    z_sh = z_neck - 0.03 * H
    if abs(d[2]) > 0.3:
        zz = z_pit
        while zz < z_nmin:
            xl = c0[0] + (zz - c0[2]) / d[2] * d[0]
            if (edge_at(zz) - xl) * s <= 0:
                break
            zz += DZ
        if zz < z_nmin:
            z_sh = (c0 + ((zz - c0[2]) / d[2] + 0.045 * H) * d)[2]
        print('RIG 肩頭：中心線%s → 肩關節 %.3f（限制在 %.3f～%.3f）' % ('在 %.3f 穿出輪廓' % (zz / H) if zz < z_nmin else '沒有穿出輪廓（頭髮蓋住），用脖子往下 3%', z_sh / H, z_neck / H - 0.055, z_neck / H - 0.02))
    z_sh = float(np.clip(z_sh, z_neck - 0.055 * H, z_neck - 0.02 * H))
    if abs(d[2]) > 0.3:
        t_sh = (z_sh - c0[2]) / d[2]
    else:
        t_sh = (cx + s * 0.085 * H - c0[0]) / d[0]
    sh = c0 + t_sh * d
    xo = float(np.clip(abs(sh[0] - cx), 0.05 * H, max(0.05 * H, min(0.13 * H, abs(edge_at(z_sh) - cx) - 0.5 * r_arm))))
    sh[0] = cx + s * xo
    t_sh = (sh - c0) @ d
    t_tip = float(np.percentile(t, 99.7))
    L = t_tip - t_sh
    # 手腕：前臂後段最細的地方（袖口、護腕會干擾，不明顯就用比例）
    fw = 0.745
    bins = np.arange(0.60, 0.84, 0.02); rr = []
    for b in bins:
        mm = (t >= t_sh + b * L) & (t < t_sh + (b + 0.02) * L)
        rr.append(np.median(perp[mm]) if mm.sum() > 20 else np.nan)
    rr = np.array(rr)
    if np.isfinite(rr).all():
        i = int(np.argmin(rr))
        if 2 <= i <= len(rr) - 2 and rr[i] < 0.85 * np.nanmax(rr[:i]) and rr[i] < 0.9 * np.nanmax(rr[i + 1:]):
            fw = float(bins[i] + 0.01)

    def cen(f, half=0.015):
        tt = t_sh + f * L
        mm = np.abs(t - tt) < half * H
        return A[mm].mean(0) if mm.sum() >= 20 else c0 + tt * d
    el = cen(fw * 0.53); wr = cen(fw); mid = cen(fw + (1 - fw) * 0.45)
    tipm = t > t_tip - 0.012 * H
    tip = A[tipm].mean(0) if tipm.sum() >= 5 else c0 + t_tip * d
    tip = tip + (c0 + t_tip * d - tip) * 0.5
    ARMINFO[s] = dict(k0=ks[0], k1=ks[-1], bx=np.interp(np.arange(NZ), ks, [seg[k][2] for k in ks]), z_pit=z_pit, z_tip=zk(ks[0]) - DZ / 2, xo=xo)
    print('RIG 手臂 %s：腋下 %.3f 指尖高 %.3f 半徑 %.3f 跟鉛直夾角 %.0f 度 手腕比例 %.2f' % (sd, z_pit / H, tip[2] / H, r_arm / H, math.degrees(math.acos(min(1, abs(d[2])))), fw))
    return [sh, el, wr, mid, tip]


for s, sd in ((1, 'L'), (-1, 'R')):
    sh, el, wr, mid, tip = arm_joints(s)
    J[sd + 'UpperArm'], J[sd + 'LowerArm'], J[sd + 'Hand'], J[sd + 'Middle1'], J[sd + 'HandTip'] = sh, el, wr, mid, tip
    J[sd + 'Middle2'] = (mid + tip) / 2   # 手指第二節：遊戲要有子骨頭才會讓手指彎（握拳），所以簡化的中指做兩節
    J[sd + 'Shoulder'] = np.array([cx + s * 0.02 * H, sh[1] * 0.5 + (y_pel + 0.01 * H) * 0.5, sh[2] + 0.008 * H])
    # 腿
    z_hj = crotch + 0.06 * H; z_an = 0.06 * H
    t = leg_at(s, z_split - 0.03 * H)
    xh = float(np.clip(abs(t[0] - cx), 0.035 * H, 0.07 * H)) if (t is not None and crotch_ok and not skirt) else 0.048 * H
    hip = np.array([cx + s * xh, y_pel, z_hj])
    a = leg_at(s, 0.075 * H)
    if a is None:
        warn(('左' if s > 0 else '右') + '腳踝量不到，用髖關節正下方')
        a = (hip[0], y_pel)
    ank = np.array([a[0], a[1], z_an])
    z_kn = z_an + 0.52 * (z_hj - z_an)
    k_ = leg_at(s, z_kn)
    knee = np.array([k_[0], k_[1], z_kn]) if k_ is not None else np.array([(hip[0] + ank[0]) / 2, (hip[1] + ank[1]) / 2 - 0.005 * H, z_kn])
    fm = (P[:, 2] < 0.04 * H) & ((P[:, 0] - cx) * s > 0) & (np.abs(P[:, 0] - ank[0]) < 0.09 * H)
    if fm.sum() > 20:
        yf = float(np.percentile(P[fm, 1], 1))
        yt = ank[1] + 0.7 * (yf - ank[1])
        tm_ = fm & (P[:, 1] < yt)
        xt = float(np.median(P[tm_, 0])) if tm_.sum() > 5 else ank[0]
    else:
        yf = ank[1] - 0.09 * H; yt = ank[1] - 0.065 * H; xt = ank[0]
    J[sd + 'UpperLeg'], J[sd + 'LowerLeg'], J[sd + 'Foot'] = hip, knee, ank
    J[sd + 'ToeBase'] = np.array([xt, yt, 0.018 * H]); J[sd + 'ToeTip'] = np.array([xt, yf, 0.012 * H])

# 肩膀高度兩邊取平均（來源左右對稱），脊椎一直線
zs = (J['LUpperArm'][2] + J['RUpperArm'][2]) / 2
z_hips = crotch + 0.085 * H
sp = lambda f, dy=0.0: np.array([cx, y_pel + dy, z_hips + f * (z_neck - z_hips)])
J['Hips'] = sp(0); J['Spine'] = sp(0.13); J['Chest'] = sp(0.41); J['UpperChest'] = sp(0.72)
J['Neck'] = np.array([cx, y_pel + 0.01 * H, z_neck]); J['Head'] = np.array([cx, y_pel + 0.008 * H, z_head])
J['HeadTop'] = np.array([cx, y_pel + 0.008 * H, H])

# 把人移到原點：骨盆在 x=0、y=0
shift = np.array([cx, y_pel, 0.0])
for k_ in J:
    J[k_] = J[k_] - shift
P = P - shift
me.transform(Matrix.Translation(Vector(-shift))); me.update()
for s in (1, -1):
    if ARMINFO.get(s):
        ARMINFO[s]['bx'] = ARMINFO[s]['bx'] - cx
cx0 = cx; cx = 0.0
print('RIG 關節（身高比例 x,y,z）：' + json.dumps({k_: [round(float(c) / H, 3) for c in v] for k_, v in J.items()}))


# 檢查圖：正面輪廓＋關節
def landmark_png(path):
    S = 3; x0 = P[:, 0].min() - 0.02 * H; nx = int((P[:, 0].max() - x0 + 0.02 * H) / BW) + 1
    img = np.full((NZ * S, nx * S, 4), 1.0, np.float32)
    occ = np.zeros((NZ, nx), bool)
    occ[KZ, np.clip(((P[:, 0] - x0) / BW).astype(int), 0, nx - 1)] = True
    g = np.repeat(np.repeat(occ, S, 0), S, 1)
    img[g] = (0.72, 0.74, 0.78, 1)
    px = lambda p: (int((p[0] - x0) / BW * S), int(p[2] / DZ * S))
    chain = [['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head', 'HeadTop']]
    for sd in 'LR':
        chain += [['UpperChest', sd + 'Shoulder', sd + 'UpperArm', sd + 'LowerArm', sd + 'Hand', sd + 'Middle1', sd + 'HandTip'],
                  ['Hips', sd + 'UpperLeg', sd + 'LowerLeg', sd + 'Foot', sd + 'ToeBase']]
    for ch in chain:
        for a, b in zip(ch, ch[1:]):
            for f in np.linspace(0, 1, 80):
                x, z = px(J[a] + (J[b] - J[a]) * f)
                if 0 <= z < NZ * S and 0 <= x < nx * S:
                    img[z, x] = (0.1, 0.3, 0.9, 1)
    for k_, p in J.items():
        x, z = px(p)
        img[max(z - 3, 0):z + 4, max(x - 3, 0):x + 4] = (0.9, 0.1, 0.1, 1)
    for z in (crotch, z_nmin):
        img[int(z / DZ * S), ::4] = (0.1, 0.6, 0.1, 1)
    im = bpy.data.images.new('_lm', nx * S, NZ * S, alpha=False)
    im.pixels.foreach_set(img.ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)


BASE_OUT = OUT[:-9] if OUT.lower().endswith('.vrm.wasm') else os.path.splitext(OUT)[0]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
landmark_png(BASE_OUT + '.landmarks.png')


# ═════════ 4. 骨架 ═════════
N = dict(Hips='J_Bip_C_Hips', Spine='J_Bip_C_Spine', Chest='J_Bip_C_Chest', UpperChest='J_Bip_C_UpperChest', Neck='J_Bip_C_Neck', Head='J_Bip_C_Head')
for sd in 'LR':
    for b in ('Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'Middle1', 'Middle2', 'UpperLeg', 'LowerLeg', 'Foot', 'ToeBase'):
        N[sd + b] = 'J_Bip_%s_%s' % (sd, b)
BONES = [('Hips', 'Spine', None), ('Spine', 'Chest', 'Hips'), ('Chest', 'UpperChest', 'Spine'), ('UpperChest', 'Neck', 'Chest'),
         ('Neck', 'Head', 'UpperChest'), ('Head', 'HeadTop', 'Neck')]
for sd in 'LR':
    BONES += [(sd + 'Shoulder', sd + 'UpperArm', 'UpperChest'), (sd + 'UpperArm', sd + 'LowerArm', sd + 'Shoulder'),
              (sd + 'LowerArm', sd + 'Hand', sd + 'UpperArm'), (sd + 'Hand', sd + 'Middle1', sd + 'LowerArm'),
              (sd + 'Middle1', sd + 'Middle2', sd + 'Hand'), (sd + 'Middle2', sd + 'HandTip', sd + 'Middle1'),
              (sd + 'UpperLeg', sd + 'LowerLeg', 'Hips'), (sd + 'LowerLeg', sd + 'Foot', sd + 'UpperLeg'),
              (sd + 'Foot', sd + 'ToeBase', sd + 'LowerLeg'), (sd + 'ToeBase', sd + 'ToeTip', sd + 'Foot')]
ad = bpy.data.armatures.new('Armature')
arm = bpy.data.objects.new('Armature', ad)
bpy.context.scene.collection.objects.link(arm)
activate(arm)
bpy.ops.object.mode_set(mode='EDIT')
for b, tail, par in BONES:
    eb = ad.edit_bones.new(N[b])
    eb.head = Vector(J[b]); eb.tail = Vector(J[tail])
    if (eb.tail - eb.head).length < 0.01:
        eb.tail = eb.head + Vector((0, 0, 0.02))
    if par:
        eb.parent = ad.edit_bones[N[par]]
bpy.ops.object.mode_set(mode='OBJECT')
BN = [N[b] for b, _, _ in BONES]; BI = {n: i for i, n in enumerate(BN)}
SEG = np.array([[J[b], J[t]] for b, t, _ in BONES])


# ═════════ 5. 配重 ═════════
def vert_co(o):
    a = np.empty(len(o.data.vertices) * 3, np.float64); o.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def read_w(o):
    W = np.zeros((len(o.data.vertices), len(BN)), np.float32)
    gi = {g.index: BI[g.name] for g in o.vertex_groups if g.name in BI}
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in gi:
                W[v.index, gi[g.group]] = g.weight
    return W


def write_w(o, W):
    o.vertex_groups.clear()
    vgs = [o.vertex_groups.new(name=n) for n in BN]
    for b in range(len(BN)):
        idx = np.nonzero(W[:, b] > 1e-4)[0]
        col = W[:, b]
        for i in idx:
            vgs[b].add([int(i)], float(col[i]), 'REPLACE')


def seg_dist(V, seg):
    a, b = seg[0], seg[1]; ab = b - a
    t = np.clip(((V - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(V - (a + np.outer(t, ab)), axis=1)


def dist_w(V):
    D = np.stack([seg_dist(V, SEG[i]) for i in range(len(BN))], 1)
    W = 1.0 / (D + 0.002 * H) ** 4
    return W.astype(np.float32)


def heat(o):
    """Blender 的自動配重。回傳 (權重, 沒配到的頂點比例)。"""
    o.vertex_groups.clear()
    for md in list(o.modifiers):
        o.modifiers.remove(md)
    o.parent = None
    activate(arm, o)
    try:
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as e:
        print('RIG 自動配重例外', e)
    W = read_w(o)
    return W, float((W.sum(1) < 1e-4).mean())


def fill_from_nearest(V, W):
    bad = W.sum(1) < 1e-4
    if not bad.any() or bad.all():
        return W
    good = np.nonzero(~bad)[0]
    kd = kdtree.KDTree(len(good))
    for j, i in enumerate(good):
        kd.insert(Vector(V[i]), j)
    kd.balance()
    for i in np.nonzero(bad)[0]:
        _, j, _ = kd.find(Vector(V[i]))
        W[i] = W[good[j]]
    return W


V = vert_co(obj)
method = None; W = None
if WMODE in ('auto', 'direct'):
    W, miss = heat(obj)
    print('RIG 配重：直接自動配重，沒配到的頂點 %.1f%%' % (miss * 100))
    if miss <= 0.10:   # 沒配到的通常是藏在裡面的小碎塊（眼球、口腔），照最近的頂點補
        method = 'direct'; W = fill_from_nearest(V, W)
    elif WMODE == 'direct':
        raise SystemExit('RIG 錯誤：直接自動配重失敗')
if method is None and WMODE in ('auto', 'proxy'):
    # 代理網格：整個人重新包成一層乾淨的殼，在殼上算權重，再照最近的三個點轉回原本的網格
    pm = obj.data.copy(); pm.materials.clear()
    px = bpy.data.objects.new('_proxy', pm); bpy.context.scene.collection.objects.link(px)
    md = px.modifiers.new('rm', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = H / 200; md.adaptivity = 0
    activate(px)
    bpy.ops.object.modifier_apply(modifier='rm')
    # 只留最外面那一層殼：裡面的空腔（衣服和身體之間）看不到骨頭，會讓整個解算失敗
    bm = bmesh.new(); bm.from_mesh(px.data)
    seen = set(); isl = []
    for v0_ in bm.verts:
        if v0_ in seen:
            continue
        st = [v0_]; seen.add(v0_); grp = []
        while st:
            a_ = st.pop(); grp.append(a_)
            for e_ in a_.link_edges:
                o_ = e_.other_vert(a_)
                if o_ not in seen:
                    seen.add(o_); st.append(o_)
        cs = np.array([v_.co[:] for v_ in grp])
        isl.append((float(np.prod(cs.max(0) - cs.min(0))), grp))
    isl.sort(key=lambda t_: -t_[0])
    for _, grp in isl[1:]:
        bmesh.ops.delete(bm, geom=grp, context='VERTS')
    bm.to_mesh(px.data); bm.free()
    print('RIG 代理網格：%d 個殼，只留最外層' % len(isl))
    Wp, miss = heat(px)
    print('RIG 配重：代理網格（%d 頂點），沒配到 %.1f%%' % (len(px.data.vertices), miss * 100))
    if miss <= 0.10 and len(px.data.vertices) > 100:
        Vp = vert_co(px); Wp = fill_from_nearest(Vp, Wp)
        kd = kdtree.KDTree(len(Vp))
        for i, c in enumerate(Vp):
            kd.insert(Vector(c), i)
        kd.balance()
        W = np.zeros((len(V), len(BN)), np.float32)
        for i, c in enumerate(V):
            near = kd.find_n(Vector(c), 3)
            ws = np.array([1.0 / (d_ + 1e-4) for _, _, d_ in near]); ws /= ws.sum()
            for (_, j, _), w_ in zip(near, ws):
                W[i] += Wp[j] * w_
        method = 'proxy'
    elif WMODE == 'proxy':
        raise SystemExit('RIG 錯誤：代理網格配重失敗')
    bpy.data.objects.remove(px, do_unlink=True)
if method is None:
    W = dist_w(V); method = 'dist'
    warn(('指定' if WMODE == 'dist' else '自動配重都失敗，改') + '用依距離的簡單配重（關節附近會比較硬）')
print('RIG 配重方法：', method)

# ── 清理：照「來源站姿的幾何分區」限制每根骨頭能影響的範圍 ──
F = np.ones_like(W)   # 每個頂點、每根骨頭的允許倍率
x, y, z = V[:, 0], V[:, 1], V[:, 2]
kv = np.clip((z / DZ).astype(int), 0, NZ - 1)
torso = [BI[N[b]] for b in ('Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head')]
stats = {}
armcls = {}
for s, sd in ((1, 'L'), (-1, 'R')):
    chain = [BI[N[sd + b]] for b in ('UpperArm', 'LowerArm', 'Hand', 'Middle1', 'Middle2')]
    fore = chain[1:]
    shoulder = BI[N[sd + 'Shoulder']]
    legs = [BI[N[sd + b]] for b in ('UpperLeg', 'LowerLeg', 'Foot', 'ToeBase')]
    other = [i for i in range(len(BN)) if i not in chain and i != shoulder]
    info = ARMINFO.get(s)
    side = (x - cx) * s
    # 另一側的手臂、肩膀不能影響這一側
    F[np.ix_(side < -0.01 * H, chain + [shoulder])] = 0
    if info:
        inz = (z >= info['z_tip'] - 0.06 * H) & (z <= info['z_pit'])   # 指尖最後一小段太細、切片裡量不到，往下多留 6% 身高（分界用最低那一片的）
        isarm = inz & ((x - info['bx'][kv]) * s > 0)
        armcls[s] = isarm
        deep = np.clip((info['z_pit'] - z) / (0.035 * H), 0, 1)   # 腋下往下 3.5% 身高內逐漸收緊，才不會在腋下折出硬邊
        # 手臂上的頂點：只給這條手臂（和肩膀）的骨頭
        for b in other:
            F[isarm, b] *= (1 - deep[isarm])
        # 不是手臂的頂點（軀幹、腿）：同高度範圍內不給這條手臂的骨頭；前臂、手、手指在任何高度都只給手臂上的頂點
        body = inz & ~isarm
        F[body, chain[0]] *= (1 - deep[body])
        for b in fore:
            F[~isarm, b] = 0
        # 肩關節內側的頂點（胸口）：手臂骨頭的影響往內逐漸收掉（關節內側 1.5% 身高開始減、4.5% 歸零），手臂往前伸時胸口才不會被帶凹
        ramp = np.clip((side - (info['xo'] - 0.045 * H)) / (0.03 * H), 0, 1)
        for b in chain:
            F[:, b] *= ramp
        # 肩關節後方 4.5% 身高以外、不在手臂上的頂點（披在背後的長頭髮）不給手臂骨頭，舉手時頭髮才不會被拉成長條
        back = np.clip(1 - (y - (J[sd + 'UpperArm'][1] + 0.045 * H)) / (0.025 * H), 0, 1)
        for b in chain:
            F[~isarm, b] *= back[~isarm]
        stats[sd + '手臂頂點'] = int(isarm.sum())
        stats[sd + '手臂被軀幹/腿骨頭影響(清理前)'] = int(((W[isarm][:, other].sum(1) > 0.05) & (deep[isarm] >= 1)).sum())
        stats[sd + '軀幹被手臂骨頭影響(清理前)'] = int(((W[body][:, chain].sum(1) > 0.05) & (deep[body] >= 1)).sum())
    # 腿：胯下以下，另一側的頂點不給這一側的腿骨（裙子量不到胯下時不做）
    if crotch_ok:
        below = z < z_split
        f = np.clip(1 + side / (0.012 * H), 0, 1)
        for b in legs:
            F[below, b] *= f[below]
# 頭：頭骨根部往上 3.5% 身高以上只給頭和脖子（頭髮不會被肩膀、手臂帶著跑）
hm = z > J['Head'][2] + 0.035 * H
keep = [BI[N['Head']], BI[N['Neck']]]
for b in range(len(BN)):
    if b not in keep:
        F[hm, b] = 0
W = W * F
empty = W.sum(1) < 1e-4
if empty.any():   # 被清光的頂點：在允許的骨頭裡照距離配
    Wd = dist_w(V[empty]) * F[empty]
    z0 = Wd.sum(1) < 1e-12
    if z0.any():
        Wd[z0] = dist_w(V[empty][z0])
    W[empty] = Wd
stats['清理後重新配的頂點'] = int(empty.sum())
if method == 'dist':   # 依距離的配重：沿著網格抹平幾次，關節才不會一刀切
    ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    W /= W.sum(1, keepdims=True)
    for _ in range(6):
        acc = np.zeros_like(W); cnt = np.zeros(len(W), np.float32)
        np.add.at(acc, ed[:, 0], W[ed[:, 1]]); np.add.at(acc, ed[:, 1], W[ed[:, 0]])
        np.add.at(cnt, ed[:, 0], 1); np.add.at(cnt, ed[:, 1], 1)
        W = (0.5 * W + 0.5 * acc / np.maximum(cnt, 1)[:, None]) * F
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
# 每個頂點最多 4 根骨頭、加總 1
if W.shape[1] > 4:
    th = np.partition(W, -4, axis=1)[:, -4][:, None]
    W[W < th] = 0
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
print('RIG 配重檢查：' + json.dumps(stats, ensure_ascii=False))
obj.parent = arm
for md in list(obj.modifiers):
    obj.modifiers.remove(md)
write_w(obj, W)
md = obj.modifiers.new('Armature', 'ARMATURE'); md.object = arm


# ═════════ 6. rest pose 改成 T 字 ═════════
# VRM 規格要求 T 字站姿；VRM 0.x 的骨頭沒有旋轉，rest pose 就是檔案裡的樣子。
# 做法：把手臂每一節擺成水平朝外，網格照這個姿勢變形後定下來，再把姿勢套用成新的 rest pose。
if REST == 'tpose':
    activate(arm)
    for s, sd in ((1, 'L'), (-1, 'R')):
        for b in ('UpperArm', 'LowerArm', 'Hand', 'Middle1', 'Middle2'):
            pb = arm.pose.bones[N[sd + b]]
            cur = (pb.tail - pb.head).normalized()
            q = cur.rotation_difference(Vector((s, 0, 0)))
            Rm = Matrix.Translation(pb.head) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pb.head)
            pb.matrix = Rm @ pb.matrix
            vl.update()
    activate(obj)
    bpy.ops.object.modifier_apply(modifier='Armature')
    activate(arm)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    md = obj.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    me = obj.data
    print('RIG rest pose：T 字（手臂轉平後套用）')


# ═════════ 7. 材質、VRM 設定、匯出 ═════════
def base_image(mat):
    """接到 Base Color 的那張貼圖（圖轉 3D 的材質可能還有法線、粗糙度貼圖，不能拿錯）。"""
    if not mat or not mat.node_tree:
        return None
    for nd in mat.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            stack = [l.from_node for l in nd.inputs['Base Color'].links]
            seen = set()
            while stack:
                n_ = stack.pop()
                if n_ in seen:
                    continue
                seen.add(n_)
                if n_.type == 'TEX_IMAGE' and n_.image:
                    return n_.image
                for inp in n_.inputs:
                    stack += [l.from_node for l in inp.links]
    for nd in mat.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image:
            return nd.image
    return None


def uses_alpha(me_, slot, img):
    """面中心的貼圖點有沒有透明的（有就用裁切）。"""
    if img is None or img.channels < 4:
        return False
    w, h = img.size
    px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); al = px.reshape(h, w, 4)[:, :, 3]
    uvl = me_.uv_layers.active
    if uvl is None:
        return False
    uv = np.empty(len(me_.loops) * 2, np.float32); uvl.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    hit = n = 0
    for p in me_.polygons:
        if p.material_index != slot:
            continue
        c = uv[list(p.loop_indices)].mean(0)
        n += 1
        hit += al[int(np.clip(c[1] % 1.0 * h, 0, h - 1)), int(np.clip(c[0] % 1.0 * w, 0, w - 1))] < 0.5
    return n > 0 and hit / n > 0.002


if not me.materials:
    me.materials.append(bpy.data.materials.new('m'))
single = len(me.materials) == 1
infos = []
for i, mat in enumerate(list(me.materials)):
    img = base_image(mat)
    if img is not None and max(img.size) > MAX_TEX:
        f = MAX_TEX / max(img.size)
        old = tuple(img.size)
        img.scale(max(1, round(img.size[0] * f)), max(1, round(img.size[1] * f)))
        img.pack()
        print('RIG 貼圖縮小', old, '→', tuple(img.size))
    alpha = uses_alpha(me, i, img)
    new = bpy.data.materials.new('chara_outfit' if single else 'chara_outfit_%d' % i)
    new.use_nodes = True
    mt = new.vrm_addon_extension.mtoon1
    mt.enabled = True
    if img is not None:
        set_mtoon_image(new, img)
    set_mtoon_color(new, base=(1, 1, 1), shade=(0.78, 0.74, 0.82))
    mt.alpha_mode = 'MASK' if alpha else 'OPAQUE'
    if alpha:
        mt.alpha_cutoff = 0.5
    mt.double_sided = True
    me.materials[i] = new
    infos.append((new.name, img.name if img else None, tuple(img.size) if img else None, mt.alpha_mode))
if single and FACE_SPLIT:
    # 脖子最窄處以上另一個材質（同一張貼圖），遊戲看名字把它當「臉」著色
    face = me.materials[0].copy(); face.name = 'chara_facehead'
    me.materials.append(face)
    zsplit = z_nmin
    n = 0
    for p in me.polygons:
        if p.center.z > zsplit:
            p.material_index = 1; n += 1
    infos.append((face.name, '同上', None, '脖子以上 %d 面' % n))
print('RIG 材質：', infos)

ext = ad.vrm_addon_extension
ext.spec_version = '0.0'
v0 = ext.vrm0
try:
    bpy.ops.vrm.assign_vrm0_humanoid_human_bones_automatically(armature_object_name=arm.name)
except Exception as e:
    print('RIG 自動對應人形骨頭失敗，改手動：', e)
HUMAN = dict(hips='Hips', spine='Spine', chest='Chest', upperChest='UpperChest', neck='Neck', head='Head')
for sd, side in (('L', 'left'), ('R', 'right')):
    HUMAN.update({side + 'Shoulder': sd + 'Shoulder', side + 'UpperArm': sd + 'UpperArm', side + 'LowerArm': sd + 'LowerArm', side + 'Hand': sd + 'Hand',
                  side + 'MiddleProximal': sd + 'Middle1', side + 'MiddleIntermediate': sd + 'Middle2', side + 'UpperLeg': sd + 'UpperLeg', side + 'LowerLeg': sd + 'LowerLeg',
                  side + 'Foot': sd + 'Foot', side + 'Toes': sd + 'ToeBase'})
have = {h.bone: h for h in v0.humanoid.human_bones}
for hb, key in HUMAN.items():
    h = have.get(hb)
    if h is None:
        h = v0.humanoid.human_bones.add(); h.bone = hb
    if h.node.bone_name != N[key]:
        h.node.bone_name = N[key]
for h in v0.humanoid.human_bones:   # 自動對應可能把別的欄位對到我們的骨頭上，清掉不在表裡的
    if h.bone not in HUMAN and h.node.bone_name:
        h.node.bone_name = ''
v0.humanoid.pose = 'restPositionPose'
meta = v0.meta
meta.title = NAME
meta.version = '0.1-temp'
meta.author = '熱血排球 3D 專案'
meta.reference = '立繪 → 圖轉 3D → tools/chara/vrm/rig_glb.py 自動綁骨'
# 授權先填 CC0 佔位：要依實際用的圖轉 3D 模型（TRELLIS 等）和產圖模型的授權再確認，確認前不能當正式角色
meta.license_name = 'CC0'
meta.allowed_user_name = 'Everyone'
v0.first_person.first_person_bone.bone_name = N['Head']
print('RIG 人形骨頭：', sum(1 for h in v0.humanoid.human_bones if h.node.bone_name), '根')

activate(arm)
tmp_out = os.path.join(TMP, 'rig_glb_out.vrm')
if os.path.exists(tmp_out):
    os.remove(tmp_out)
res = bpy.ops.export_scene.vrm(filepath=tmp_out, ignore_warning=True)
print('RIG 匯出', res)
if not os.path.exists(tmp_out):
    raise SystemExit('RIG 錯誤：VRM 匯出失敗')
shutil.copyfile(tmp_out, OUT)
with open(BASE_OUT + '.rig.json', 'w', encoding='utf-8') as f:
    json.dump(dict(input=os.path.basename(INP), height=H, weights=method, rest=REST, crotch_measured=bool(crotch_ok), neck_measured=bool(neck_ok),
                   arms_measured={sd: bool(ARMINFO.get(s)) for s, sd in ((1, 'L'), (-1, 'R'))},
                   verts=len(me.vertices), tris=tri_count(me), weight_check=stats, warnings=WARN,
                   joints={k_: [round(float(c), 4) for c in v] for k_, v in J.items()}), f, ensure_ascii=False, indent=1)
print('RIG 警告數', len(WARN))
print('RIG WROTE', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
