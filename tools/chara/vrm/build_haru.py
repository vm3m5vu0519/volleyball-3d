# 原創角色「晴」第一版 3D（暫時版）：拿 CC0 素體 Sendagaya Shibu（© pixiv，VRoid 範例）改裝
# 用法：blender -b --python tools/chara/vrm/build_haru.py
#   產出 skins/_temp/haru.vrm.wasm；接著跑 verify_render.py 驗證和算圖
# 注意：不要呼叫 read_factory_settings()（VRM 外掛會被關掉）
import bpy, sys, os, math, shutil
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree

BASE = 'Sendagaya_Shibu'
OUT = os.path.join(ROOT, 'skins', '_temp', 'haru.vrm.wasm')
TEX = os.path.join(TMP, 'haru-tex')
os.makedirs(TEX, exist_ok=True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)

# 顏色（sRGB 0～1），照立繪主圖
BLACK = (0.075, 0.075, 0.085)
DGRAY = (0.17, 0.17, 0.19)
WHITE = (0.96, 0.96, 0.95)
LGRAY = (0.78, 0.79, 0.80)
ORANGE = (0.98, 0.45, 0.06)
HAIR_WHITE = (0.93, 0.93, 0.95)
HAIR_SHADE = (0.70, 0.71, 0.78)

clear_scene()
arm, meshes = import_vrm(os.path.join(ROOT, 'skins', BASE + '.vrm.wasm'))
body = next(m for m in meshes if m.name.startswith('Body'))
face = next(m for m in meshes if m.name.startswith('Face'))
hair = next(m for m in meshes if m.name.startswith('Hair'))


def col(n, c):
    return np.tile(np.array(c, np.float32), (n, 1))


def paint(obj, key, size, fn, poly_tag=None, pre=None):
    """fn(P, N, T) → (顏色 n×3, 要不要上色 n)；沒上色的像素保留原貼圖。"""
    slot, mat = slot_of(obj, key)
    img = main_image(mat)
    if tuple(img.size) != (size, size):
        img.scale(size, size)
    px = img_get(img)
    if pre: px = pre(px)
    P, N, T, M = uv_gbuffer(obj, slot, size, size, poly_tag)
    rgb, on = fn(P[M], N[M], T[M])
    sub = px[M]
    sub[on, :3] = rgb[on]; sub[on, 3] = 1.0
    px[M] = sub
    full = np.zeros((size, size), bool); full[M] = on
    px = dilate(px, full, 5)
    img_set(img, px, os.path.join(TEX, img.name + '.png'))
    return mat


# ───────── 1. 刪掉不要的網格：裙子、領結、襯衫袖子和領子 ─────────
_, m_bottom = slot_of(body, 'Bottoms')
_, m_neck = slot_of(body, 'AccessoryNeck')
s_tops, m_tops = slot_of(body, 'Tops')
isl = uv_islands(body.data)
uvd = body.data.uv_layers.active.data
kill = set()
info = {}
for p in body.data.polygons:
    mat = body.material_slots[p.material_index].material
    if mat in (m_bottom, m_neck):
        kill.add(p.index)
    elif mat == m_tops:
        b = info.setdefault(int(isl[p.index]), [1, 1, 0, 0, []])
        for l in p.loop_indices:
            u, v = uvd[l].uv
            b[0] = min(b[0], u); b[1] = min(b[1], v); b[2] = max(b[2], u); b[3] = max(b[3], v)
        b[4].append(p.index)
VEST, INSERT = 1, 2
tops_tag = np.zeros(len(body.data.polygons), np.int32)
for k, (u0, v0, u1, v1, polys) in info.items():
    cu = (u0 + u1) / 2
    if v0 < 0.3:
        kind = VEST            # 背心本體（UV 下半）
    elif 0.4 < cu < 0.6 and u1 - u0 < 0.2:
        kind = INSERT          # 領口 V 形襯衫片 → 改成黑色高領內片
    else:
        kind = 0               # 袖子、襯衫領 → 刪
    print('tops island', k, [round(x, 2) for x in (u0, v0, u1, v1)], len(polys), kind)
    if kind == 0: kill.update(polys)
    for i in polys: tops_tag[i] = kind
# 刪面後多邊形索引會變，先把標記寫進面屬性
attr = body.data.attributes.new('haru_tag', 'INT', 'FACE')
attr.data.foreach_set('value', tops_tag)
import bmesh
bm = bmesh.new(); bm.from_mesh(body.data); bm.faces.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.faces[i] for i in kill], context='FACES')
bm.to_mesh(body.data); bm.free(); body.data.update()
tops_tag = np.zeros(len(body.data.polygons), np.int32)
body.data.attributes['haru_tag'].data.foreach_get('value', tops_tag)
print('deleted faces', len(kill))


# ───────── 2. 身體貼圖：清掉原本畫的內衣和襪子，再照位置畫短褲、袖套、束帶、護膝、襪口 ─────────
def clean_skin(px):
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    skin = (r > 0.75) & (r > b + 0.04) & (g > 0.55)
    tone = np.median(px[skin][:, :3], axis=0)
    out = px.copy()
    out[~skin, :3] = tone
    out[..., 3] = 1.0
    return out


def body_fn(P, N, T):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    n = len(P)
    nrm = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
    rgb = np.zeros((n, 3), np.float32); on = np.zeros(n, bool)
    def put(mask, c):
        rgb[mask] = c; on[mask] = True
    leg = (z < 1.0) & (np.abs(x) < 0.26)
    torso = (np.abs(x) < 0.105) & (z > 0.99) & (z < 1.235)
    # 上衣底下的黑色內搭（袖口看得到的黑邊）
    put(torso, BLACK)
    # 短褲：黑色、外側橘色織帶、褲腳橘色滾邊、腰帶
    hem = 0.782 + 0.10 * np.clip(np.abs(x) - 0.06, 0, 0.1)      # 外側褲腳略高
    shorts = leg & (z >= hem) & (z < 1.0)
    put(shorts, BLACK)
    ang = np.arctan2(y - 0.0, np.abs(x) - 0.078)                # 繞大腿的角度，0 是正外側
    put(shorts & (np.abs(ang) < 0.22) & (np.abs(x) > 0.078) & (z < 0.955), ORANGE)
    put(shorts & (z > 0.955), DGRAY)
    put(shorts & (z > 0.966) & (z < 0.974), ORANGE)
    # 右大腿束帶（立繪上在角色的右腿）
    strap = leg & (x < 0) & (z > 0.700) & (z < 0.728)
    put(strap, BLACK)
    put(strap & (nrm[:, 1] < -0.55) & (x < -0.075) & (x > -0.115), LGRAY)   # 扣具
    # 護膝底色（外面再加一層有厚度的殼）
    put(leg & (z > 0.468) & (z < 0.572), BLACK)
    # 白色高筒襪口，讓矮筒鞋看起來像高筒鞋
    put(leg & (z < 0.175), WHITE)
    put(leg & (z > 0.163) & (z < 0.175), LGRAY)
    # 右手黑色袖套（上臂中段到前臂；前臂外面還有外套袖子）
    put((x < -0.205) & (x > -0.50) & (z > 1.1), BLACK)
    return rgb, on


paint(body, 'Body_00_SKIN', 2048, body_fn, pre=clean_skin)


# ───────── 3. 上衣貼圖：白底、兩側和肩帶橘色、黑色領片 ─────────
def tops_fn(P, N, T):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    n = len(P)
    nrm = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
    rgb = col(n, WHITE); on = np.ones(n, bool)
    ax = np.abs(x)
    side = ax > 0.100          # 只看位置，邊緣才是直的（用法線會變階梯狀）
    rgb[side] = ORANGE
    rgb[(z > 1.262)] = ORANGE                       # 肩帶
    # 下襬兩條橘色直條（立繪正面下半的橘色線）
    stripe = (z < 1.06) & (ax > 0.052) & (ax < 0.066) & (nrm[:, 1] < 0)
    rgb[stripe] = ORANGE
    rgb[T == INSERT] = BLACK
    return rgb, on


m_tops = paint(body, 'Tops', 2048, tops_fn, poly_tag=tops_tag)
set_mtoon_color(m_tops, shade=(0.74, 0.74, 0.80))


# ───────── 4. 鞋子貼圖：白色鞋面、黑色鞋底、後跟一點橘 ─────────
def shoes_fn(P, N, T):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    n = len(P)
    rgb = col(n, WHITE); on = np.ones(n, bool)
    rgb[z < 0.026] = BLACK
    rgb[(z < 0.012)] = DGRAY
    rgb[(z < 0.026) & (y > 0.055)] = ORANGE
    rgb[(z >= 0.026) & (z < 0.034)] = LGRAY
    return rgb, on


m_shoes = paint(body, 'Shoes', 512, shoes_fn)
set_mtoon_color(m_shoes, shade=(0.74, 0.74, 0.80))


# ───────── 5. 眼睛：虹膜改橘金色 ─────────
def recolor_iris():
    _, mat = slot_of(face, 'EyeIris')
    img = main_image(mat)
    px = img_get(img)
    h, w = px.shape[:2]
    a = px[..., 3]
    lum = px[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
    vv = (np.arange(h, dtype=np.float32) / h)[:, None] * np.ones((1, w), np.float32)
    ys = np.nonzero((a > 0.5).any(axis=1))[0]
    v0, v1 = ys.min() / h, ys.max() / h
    t = np.clip((vv - v0) / max(v1 - v0, 1e-6), 0, 1)        # 0 下緣 → 1 上緣
    gold = np.array([1.00, 0.78, 0.22], np.float32); orange = np.array([0.98, 0.46, 0.05], np.float32)
    deep = np.array([0.62, 0.20, 0.02], np.float32)
    c = np.where(t[..., None] < 0.5, gold + (orange - gold) * (t[..., None] / 0.5),
                 orange + (deep - orange) * ((t[..., None] - 0.5) / 0.5))
    f = np.clip(lum / 0.22, 0.30, 1.0)[..., None]             # 原圖暗的地方（瞳孔、外圈）保持暗
    px[..., :3] = c * f
    img_set(img, px, os.path.join(TEX, img.name + '.png'))


recolor_iris()
_, m_brow = slot_of(face, 'FaceBrow')
set_mtoon_color(m_brow, base=(0.36, 0.34, 0.36), shade=(0.25, 0.23, 0.25))


# ───────── 6. 頭髮：白色；內側和下層改橘色；髮夾改黑 ─────────
s_h1, m_h1 = slot_of(hair, 'HAIR_01')
set_mtoon_color(m_h1, base=HAIR_WHITE, shade=HAIR_SHADE)
_, m_hback = slot_of(body, 'HairBack')
set_mtoon_color(m_hback, base=HAIR_WHITE, shade=HAIR_SHADE)
_, m_pin = slot_of(hair, 'HAIR_02')
set_mtoon_color(m_pin, base=(0.06, 0.06, 0.07), shade=(0.03, 0.03, 0.04))

# 髮貼圖原本有很深的髮根／髮尾陰影，白髮會變成灰黑條，調淡
for mm in (m_h1, m_hback):
    im = main_image(mm)
    px = img_get(im)
    px[..., :3] = 1.0 - (1.0 - px[..., :3]) * 0.30
    img_set(im, px, os.path.join(TEX, im.name + '.png'))

m_inner = m_h1.copy(); m_inner.name = 'Haru_HairInner_HAIR'
set_mtoon_color(m_inner, base=ORANGE, shade=(0.80, 0.30, 0.04))
hair.data.materials.append(m_inner)
s_inner = len(hair.data.materials) - 1
hm = hair.data
hw = hair.matrix_world
hv = [hw @ v.co for v in hm.vertices]
bvh = BVHTree.FromPolygons(hv, [tuple(p.vertices) for p in hm.polygons])
head_b = arm.data.bones['J_Bip_C_Head']
head_z = (arm.matrix_world @ head_b.head_local).z
top_z = max(v.z for v in hv)
CEN = Vector((0.0, 0.01, head_z + (top_z - head_z) * 0.42))     # 頭顱中心（估計）
Z_IN = head_z + (top_z - head_z) * 0.22                          # 這個高度以下才染橘（大約耳朵下緣）
bot_z = float(np.percentile([v.z for v in hv if v.y > 0], 2))    # 後半頭髮的下緣（不看前面垂下來的長髮束）
Z_TIP = bot_z + 0.040                                            # 側面和後面最下面 4 公分的髮尾也染橘
print('hair bottom', round(bot_z, 3))
n_in = 0
for p in hm.polygons:
    if p.material_index != s_h1: continue
    c = hw @ p.center
    if c.z > Z_IN: continue
    if c.y < -0.02: continue                                     # 耳朵前面不染，免得臉旁邊出現橘色碎點
    d = Vector((c.x - CEN.x, c.y - CEN.y, 0.0))
    if d.length < 1e-5: continue
    d.normalize()
    hit = bvh.ray_cast(c + d * 0.003, d, 0.10)
    if hit[0] is not None and hit[2] != p.index:
        p.material_index = s_inner; n_in += 1
print('hair inner faces', n_in, 'head_z', round(head_z, 3), 'top_z', round(top_z, 3))


# ───────── 7. 立體配件：外套袖子和後腰一圈、護膝、頭頂翹毛 ─────────
PAL = {'black': 0, 'white': 1, 'orange': 2, 'dgray': 3, 'lgray': 4, 'hair': 5}
pal_img = bpy.data.images.new('Haru_Gear', 64, 16, alpha=True)
pp = np.ones((16, 64, 4), np.float32)
for name, c in (('black', BLACK), ('white', WHITE), ('orange', ORANGE), ('dgray', DGRAY), ('lgray', LGRAY), ('hair', HAIR_WHITE)):
    i = PAL[name]; pp[:, i * 8:(i + 1) * 8, :3] = c
img_set(pal_img, pp, os.path.join(TEX, 'Haru_Gear.png'))


def pal_uv(name):
    return ((PAL[name] + 0.5) * 8 / 64, 0.5)


g_verts, g_faces, g_uvs, g_w = [], [], [], []   # 位置、面、每個面的顏色名、每個頂點的 {骨頭: 權重}


def shell(src, slot, planes, inside, offset, color):
    """把 src 上某材質、落在範圍內的面複製一層，沿法線往外推 offset(位置, 法線) 公尺，沿用原本的蒙皮權重。
    planes 是 [(平面上一點, 平面法線), …]：先沿這些平面把網格切開，殼的邊緣才會是整齊的直線。"""
    bm = bmesh.new(); bm.from_mesh(src.data)
    bm.transform(src.matrix_world)
    # 只留要用的材質，再把 UV 接縫上重複的頂點焊起來（不焊的話往外推時接縫會裂開）
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != slot], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    for co, no in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5,
                               plane_co=Vector(co), plane_no=Vector(no))
    bm.normal_update()
    bm.verts.index_update()
    dl = bm.verts.layers.deform.verify()
    remap = {}
    cnt = 0
    for f in bm.faces:
        if f.material_index != slot: continue
        c = f.calc_center_median()
        if not inside(c): continue
        idx = []
        for v in f.verts:
            if v.index not in remap or remap[v.index][0] is not v:
                g_verts.append(tuple(v.co + v.normal * offset(v.co, v.normal)))
                g_w.append({src.vertex_groups[gi].name: w for gi, w in v[dl].items() if w > 0})
                remap[v.index] = (v, len(g_verts) - 1)
            idx.append(remap[v.index][1])
        g_faces.append(tuple(idx)); g_uvs.append(color(c))
        cnt += 1
    bm.free()
    return cnt


s_skin, _ = slot_of(body, 'Body_00_SKIN')
s_top, _ = slot_of(body, 'Tops')
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

# 外套袖子：手肘上方到手腕，蓬一點；袖口深灰、上緣橘色（內裡翻出來）
SL0, SL1, SL2, SL3 = 0.270, 0.292, 0.488, 0.514
def sleeve_off(co, nn):
    t = min(max((abs(co.x) - SL0) / (SL3 - SL0), 0), 1)
    # 中段蓬、兩端收到貼著手臂，從袖口看不到殼的內側
    return 0.003 + 0.030 * math.sin(math.pi * min(1.0, t * 1.15)) ** 0.6 * (1 - 0.35 * t)
def sleeve_col(c):
    ax = abs(c.x)
    if ax < SL1: return 'orange'
    if ax > SL2: return 'dgray'
    return 'black'
n1 = shell(body, s_skin, [((s * v, 0, 0), X) for s in (1, -1) for v in (SL0, SL1, SL2, SL3)],
           lambda c: SL0 < abs(c.x) < SL3 and c.z > 1.1, sleeve_off, sleeve_col)

# 外套身體：滑到肩下，掛在後腰到兩側的一圈；上緣和前緣橘色（滾邊和內裡）
BZ0, BZ1, BZ2, BY0, BY1 = 0.965, 1.105, 1.125, -0.030, -0.008
def band_col(c):
    if c.z > BZ1 or c.y < BY1: return 'orange'
    return 'black'
n2 = 0   # 複查：後腰那一圈跟袖子接不起來、會穿模，看起來像腰包 → 先不做
_unused = lambda: shell(body, s_top, [((0, 0, BZ0), Z), ((0, 0, BZ1), Z), ((0, 0, BZ2), Z), ((0, BY0, 0), Y), ((0, BY1, 0), Y)],
           lambda c: BZ0 < c.z < BZ2 and c.y > BY0, lambda co, nn: 0.032, band_col)

# 護膝：膝蓋前面厚、後面薄
KZ0, KZ1 = 0.462, 0.578
def pad_off(co, nn):
    return 0.007 + 0.013 * max(0.0, -nn.y)
n3 = shell(body, s_skin, [((0, 0, KZ0), Z), ((0, 0, KZ1), Z)],
           lambda c: KZ0 < c.z < KZ1 and abs(c.x) < 0.2, pad_off, lambda c: 'black')
print('shell faces', n1, n2, n3)

# 頭頂翹毛：一根往前彎的細錐
def ahoge():
    cand = [v for v in hv if abs(v.x) < 0.03 and abs(v.y - 0.01) < 0.04]
    base = Vector((-0.006, 0.008, max(v.z for v in cand) - 0.014))
    SEG, SIDE, R = 10, 6, 0.040
    rings = []
    for i in range(SEG + 1):
        t = i / SEG
        th = t * 2.3
        # 在正面看得到的平面上往上再往角色左邊勾回來
        cen = base + Vector((R * (1 - math.cos(th)) * 1.0, -0.020 * t, R * math.sin(th) * 1.7))
        tan = Vector((R * math.sin(th), -0.020 / 2.3, R * math.cos(th) * 1.7)).normalized()
        a = Vector((0, 1, 0)); b = tan.cross(a).normalized()
        r = 0.010 * (1 - t) ** 0.7 + 0.0003
        ring = []
        for k in range(SIDE):
            an = 2 * math.pi * k / SIDE
            g_verts.append(tuple(cen + (a * math.cos(an) * 0.7 + b * math.sin(an)) * r))
            g_w.append({'J_Bip_C_Head': 1.0})
            ring.append(len(g_verts) - 1)
        rings.append(ring)
    for i in range(SEG):
        for k in range(SIDE):
            k2 = (k + 1) % SIDE
            g_faces.append((rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k])); g_uvs.append('hair')
ahoge()

gm = bpy.data.meshes.new('Gear')
gm.from_pydata(g_verts, [], g_faces)
gm.update()
uvl = gm.uv_layers.new(name='UVMap')
for p in gm.polygons:
    u = pal_uv(g_uvs[p.index])
    for l in p.loop_indices:
        uvl.data[l].uv = u
    p.use_smooth = True
gear = bpy.data.objects.new('Gear', gm)
body.users_collection[0].objects.link(gear)
for i, wmap in enumerate(g_w):
    for bn, w in wmap.items():
        vg = gear.vertex_groups.get(bn) or gear.vertex_groups.new(name=bn)
        vg.add([i], w, 'REPLACE')
gear.parent = arm
md = gear.modifiers.new('Armature', 'ARMATURE'); md.object = arm
m_gear = m_tops.copy(); m_gear.name = 'Haru_Gear_CLOTH'
set_mtoon_image(m_gear, pal_img)
set_mtoon_color(m_gear, base=(1, 1, 1), shade=(0.70, 0.70, 0.76))
gm.materials.append(m_gear)


# ───────── 8. VRM 資訊和匯出 ─────────
meta = arm.data.vrm_addon_extension.vrm0.meta
meta.title = 'Haru (晴) 暫時版'
meta.version = '0.1-temp'
meta.author = '熱血排球 3D 專案'
meta.reference = '素體 Base model: Sendagaya Shibu © pixiv (VRoid sample model, CC0)'
meta.license_name = 'CC0'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
tmp_out = os.path.join(TMP, 'haru.vrm')
res = bpy.ops.export_scene.vrm(filepath=tmp_out)
print('export', res)
shutil.copyfile(tmp_out, OUT)
print('WROTE', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
