# 瀏海獨立一塊（暫時版 2026-12-16）：把生成的頭髮蓋在臉正面的部分剪掉，另外照設定排幾片大的斜髮片當瀏海。
# 參考長離的拆法（後髮和瀏海是分開的部位）。瀏海懸在臉前面約 1.4 公分，眼睛靠 EyeThrough 那層透出來。
#   blender -b --python tools/chara/vrm/bangs.py -- <輸入.vrm> <輸出.vrm> <設定.json>
# 設定：{"root":[x, 眼睛往上幾公尺], "width":0.024, "cards":[[髮尖x, 髮尖相對眼睛的高度, 弧度(往上鼓多少), 寬度倍數], ...], "color":[r,g,b], "line":[r,g,b]}
#   x：角色的左邊是正的（從正面看在畫面右邊）
import bpy, bmesh, sys, os, json, shutil, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1]); C = json.load(open(a[2], encoding='utf8'))
clear_scene(); arm, ms = import_vrm(SRC); face = next(o for o in ms if 'face' in o.name.lower()); hair = next(o for o in ms if o.name.lower().startswith('hair'))
fm = face.matrix_world; fme = face.data; sk = next(i for i, m in enumerate(fme.materials) if 'Face_00_SKIN' in m.name)
polys = [tuple(p.vertices) for p in fme.polygons if p.material_index == sk]; bvh = BVHTree.FromPolygons([fm @ v.co for v in fme.vertices], polys)
iris = [fm @ fme.vertices[v].co for p in fme.polygons if 'EyeThrough_' in fme.materials[p.material_index].name for v in p.vertices]
eye_z = float(np.median([p.z for p in iris])) - .008 if iris else 1.48; print('eye_z', round(eye_z, 3))
def front_y(x, z):                                               # 從正面往頭打一條線，回傳打到的位置（沒打到就用最近的點）
    loc, nor, idx, dist = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
    return (loc.y, nor) if loc is not None else (None, None)
# 1. 剪掉生成頭髮蓋在臉正面的部分（髮際線以下、正對前方的臉皮前面）
hme = hair.data; hw = hair.matrix_world; HAIRLINE = eye_z + C.get('hairline', .085); bm = bmesh.new(); bm.from_mesh(hme); kill = []
for f in bm.faces:
    c = hw @ f.calc_center_median()
    if c.z > HAIRLINE or c.z < eye_z - .075 or c.y > -.02: continue
    loc, nor, idx, dist = bvh.ray_cast(c, Vector((0, 1, 0)))
    if loc is not None and nor.y < -.55 and -C.get('trim_x', .07) < c.x < C.get('trim_x_left', C.get('trim_x', .07)): kill.append(f)   # 左右可以剪不同寬度
bmesh.ops.delete(bm, geom=kill, context='FACES'); print('trimmed hair faces', len(kill))
# 2. 排瀏海髮片
uvl = bm.loops.layers.uv.active; dl = bm.verts.layers.deform.verify(); gi = hair.vertex_groups.find(C.get('bone', 'J_Bip_C_Head'))
if gi < 0: gi = hair.vertex_groups.new(name=C.get('bone', 'J_Bip_C_Head')).index
slot = len(hme.materials); N = len(C['cards']); SEG = 14; W0 = C.get('width', .024); inv = hw.inverted(); OFF = C.get('offset', .014)
rx, rz = C['root'][0], eye_z + C['root'][1]
for k, (tx, tz, bulge, wm) in enumerate(C['cards']):
    tz = eye_z + tz; r = Vector((rx + (k - N / 2) * .0025, rz)); t = Vector((tx, tz)); mid = (r + t) / 2 + Vector((0, bulge)); rows = []; last = [front_y(0, rz)[0] or -.08] * 3
    for j in range(SEG + 1):
        s = j / SEG; p = (1 - s) ** 2 * r + 2 * s * (1 - s) * mid + s * s * t; d = (2 * (1 - s) * (mid - r) + 2 * s * (t - mid)).normalized(); nrm = Vector((-d.y, d.x))
        w = W0 * wm * (.55 + .45 * min(s / .35, 1)) * (1 - max(s - .55, 0) / .45) ** .8 + .0006
        row = []
        for ci, cc in enumerate((-1, 0, 1)):
            q = p + nrm * w * .5 * cc; y, _ = front_y(q.x, q.y)
            if y is None: y = last[ci] + .006                                                      # 超出臉的輪廓：沿用上一格的深度、稍微往後收
            last[ci] = y
            y = y - OFF - .005 * math.sin(math.pi * s) - k * .0007 - (.002 if cc == 0 else 0)        # 懸在臉前面，中段再鼓一點，各片錯開避免重疊閃爍
            v = bm.verts.new(inv @ Vector((q.x, y, q.y))); v[dl][gi] = 1.0; row.append((v, ci / 2, s))
        rows.append(row)
    for j in range(SEG):
        for ci in range(2):
            vs = [rows[j][ci], rows[j][ci + 1], rows[j + 1][ci + 1], rows[j + 1][ci]]
            f = bm.faces.new([v[0] for v in vs]); f.material_index = slot; f.smooth = True
            for l, v in zip(f.loops, vs): l[uvl].uv = ((k + .08 + v[1] * .84) / N, .02 + v[2] * .96)
bm.normal_update(); bm.to_mesh(hme); bm.free(); hme.update()
# 3. 瀏海自己的貼圖：一片一欄，底色加兩側邊線和一兩條淡髮絲線
CW, H = 48, 256; tex = np.ones((H, N * CW, 4), np.float32); col = np.array(C.get('color', [.955, .955, .97]), np.float32); line = np.array(C.get('line', [.70, .72, .80]), np.float32); rng = np.random.default_rng(3)
xs = np.arange(CW); tt = (np.arange(H) + .5) / H
for k in range(N):
    EL = C.get('edge', .32); m = EL * np.clip(1 - np.abs(xs - 3.5) / 1.6, 0, 1)[None, :] + EL * np.clip(1 - np.abs(xs - (CW - 4.5)) / 1.6, 0, 1)[None, :] + np.zeros((H, 1), np.float32)
    for _ in range(2):
        px = rng.uniform(12, CW - 12); a0 = rng.uniform(.1, .5); seg = np.clip((tt - a0) / .1, 0, 1) * np.clip((.98 - tt) / .1, 0, 1); m = m + .12 * seg[:, None] * np.clip(1 - np.abs(xs - px) / 1.2, 0, 1)[None, :]
    m = np.clip(m, 0, 1)[..., None]; shade = (1 - .05 * tt)[:, None, None]                          # 髮尖稍微暗一點點
    tex[:, k * CW:(k + 1) * CW, :3] = (col[None, None, :] * shade) * (1 - m) + line[None, None, :] * m
img = bpy.data.images.new('haru_bangs', N * CW, H, alpha=True); img_set(img, tex); img.pack()
mat = hme.materials[0].copy(); mat.name = 'Hair_Bangs_MToon'; set_mtoon_image(mat, img); hme.materials.append(mat); print('bang cards', N)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'bangs_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
