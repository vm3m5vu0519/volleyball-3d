# 貼臉試做（2026-12-09，暫時版）：把一張正面臉的 2D 圖，從正前方「投影」到素體改裝版的臉上，取代原本立體的眼睛、眉毛、睫毛。
# 之後換表情＝換這張圖。只是看效果的試做：眨眼、張嘴的表情變形還沒處理。
# 用法：blender -b --python tools/chara/vrm/face_paste.py -- <來源代號> <輸出代號> <臉圖.png> <左眼x> <左眼y> <右眼x> <右眼y>
#   眼睛座標＝圖上兩個瞳孔中心的像素位置（左、右是看圖的人的左右）。臉圖要正面、兩眼水平。
#   讀 skins/_temp/<來源>.vrm.wasm，寫 skins/_temp/<輸出>.vrm.wasm
import bpy, sys, os, shutil, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import *

a = sys.argv[sys.argv.index('--') + 1:]
SRC_ID, OUT_ID, FACE = a[0], a[1], os.path.abspath(a[2])
LX, LY, RX, RY = map(float, a[3:7])
SRC = os.path.join(ROOT, 'skins', '_temp', SRC_ID + '.vrm.wasm')
OUT = os.path.join(ROOT, 'skins', '_temp', OUT_ID + '.vrm.wasm')

clear_scene()
arm, meshes = import_vrm(SRC)
face = next(m for m in meshes if m.name.startswith('Face'))
me = face.data
names = [s.material.name if s.material else '' for s in face.material_slots]
idx = lambda key: [i for i, n in enumerate(names) if key in n]
print('face slots', names)

# 一、模型兩隻眼睛在哪（虹膜那片的頂點平均；模型面向 -Y，看圖的人的左邊＝模型的 -X）
iris = set(idx('EyeIris'))
mw = face.matrix_world
pts = [mw @ me.vertices[v].co for p in me.polygons if p.material_index in iris for v in p.vertices]
el = np.mean([(p.x, p.z) for p in pts if p.x < 0], axis=0); er = np.mean([(p.x, p.z) for p in pts if p.x > 0], axis=0)
d_world = er[0] - el[0]; xmid = (el[0] + er[0]) / 2; zeye = (el[1] + er[1]) / 2
print('eyes world', el, er, 'dist', round(float(d_world), 4))

# 二、做貼圖：2048 的畫布填膚色，臉圖放中間，只留臉的橢圓範圍（邊緣羽化），其餘是膚色
src = bpy.data.images.load(FACE); P = img_get(src); H, W = P.shape[:2]     # img_get：下到上
P = P[::-1]                                                              # 轉成上到下好算
d_px = RX - LX; cx = (LX + RX) / 2; cy = (LY + RY) / 2
skin = P[int(cy + d_px * .25) - 4:int(cy + d_px * .25) + 4, int(cx) - 4:int(cx) + 4, :3].reshape(-1, 3).mean(axis=0)   # 鼻樑下面一小塊
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# 只留五官：上寬下窄（眉毛到嘴巴），兩側和下巴不要——立繪的頭髮、下巴線會被一起貼到臉頰上（第一次試做就是這樣）
dx, dy = np.abs(xx - cx) / d_px, (yy - cy) / d_px                             # 以眼距為單位；dy 往下為正
hw = np.where(dy < .25, .80, .80 - .75 * (dy - .25))                         # 這個高度允許的半寬：眼睛那一帶 0.8，往下收到嘴巴 0.39
FE = .07
m = (np.clip((hw - dx) / FE, 0, 1) * np.clip((dy + .44) / FE, 0, 1) * np.clip((.82 - dy) / FE, 0, 1))[..., None]
face_rgb = P[..., :3] * m + skin * (1 - m)
PAD = 2048; canvas = np.empty((PAD, PAD, 4), np.float32); canvas[..., :3] = skin; canvas[..., 3] = 1
ox, oy = (PAD - W) // 2, (PAD - H) // 2
canvas[oy:oy + H, ox:ox + W, :3] = face_rgb
tex = bpy.data.images.new('Face_Paste', PAD, PAD, alpha=True)
TEXDIR = os.path.join(TMP, OUT_ID + '-tex'); os.makedirs(TEXDIR, exist_ok=True)
img_set(tex, canvas[::-1].copy(), os.path.join(TEXDIR, 'Face_Paste.png'))

# 三、材質：複製臉皮的材質，換成這張圖；陰影色調淡，免得平塗的臉被壓暗
si, m_skin = slot_of(face, 'Face_00_SKIN')
m_new = m_skin.copy(); m_new.name = 'Face_Paste_SKIN'
set_mtoon_image(m_new, tex); set_mtoon_color(m_new, base=(1, 1, 1), shade=(0.93, 0.86, 0.84))
me.materials.append(m_new); ni = len(me.materials) - 1

# 四、刪掉立體的眉毛、睫毛、眼線、高光；臉皮、眼白、虹膜改用新材質，UV 改成「從正前方看到的位置」
kill = set(idx('EyeHighlight') + idx('EyeExtra') + idx('FaceBrow') + idx('FaceEyelash') + idx('FaceEyeline'))
print('deleted', delete_faces(face, lambda f: f.material_index in kill))
me = face.data
take = set(idx('Face_00_SKIN') + idx('EyeWhite') + idx('EyeIris'))
uv = me.uv_layers.active.data
k = d_px / d_world                                                        # 一公尺等於圖上幾個像素
n = 0
for p in me.polygons:
    if p.material_index not in take: continue
    p.material_index = ni; n += 1
    for li in p.loop_indices:
        w = mw @ me.vertices[me.loops[li].vertex_index].co
        px, py = cx + (w.x - xmid) * k, cy - (w.z - zeye) * k
        uv[li].uv = ((px + ox) / PAD, 1 - (py + oy) / PAD)
print('projected polys', n)
me.update()

meta = arm.data.vrm_addon_extension.vrm0.meta
meta.title = (meta.title or OUT_ID) + '＋貼臉試做'
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp_out = os.path.join(TMP, OUT_ID + '.vrm')
print('export', bpy.ops.export_scene.vrm(filepath=tmp_out))
shutil.copyfile(tmp_out, OUT)
print('WROTE', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
