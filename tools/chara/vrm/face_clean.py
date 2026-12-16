# 把臉部皮膚貼圖上「畫死的額頭陰影」清掉（暫時版 2026-12-16）。
# 之前為舊髮型在額頭畫了一塊深一階的膚色當瀏海的影子；換了頭髮之後瀏海蓋不到，就變成額頭上一塊顏色不一樣的皮膚。
#   blender -b --python tools/chara/vrm/face_clean.py -- <輸入.vrm> <輸出.vrm>
import bpy, sys, os, shutil, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
clear_scene(); arm, ms = import_vrm(SRC); face = next(o for o in ms if 'face' in o.name.lower())
mat = next(m for m in face.data.materials if 'Face_00_SKIN' in m.name); img = main_image(mat); px = img_get(img); H, W = px.shape[:2]
rgb = px[..., :3]; light = np.median(rgb[int(H * .45):int(H * .55), int(W * .25):int(W * .33)].reshape(-1, 3), axis=0)      # 臉頰的膚色（貼圖列是由下往上）
dark = np.median(rgb[int(H * .80):int(H * .86), int(W * .45):int(W * .55)].reshape(-1, 3), axis=0)                           # 額頭那塊
Y = np.mgrid[:H, :W][0] / H; d = np.abs(rgb - dark).sum(2); dl = np.abs(rgb - light).sum(2)
m = (Y > .52) & (d < dl + .02) & (d < .12)                                                                                    # 上半張、比較像深色那塊的
print('light', light.round(3), 'dark', dark.round(3), 'fixed', round(float(m.mean()), 3))
rgb[m] = light; px[..., :3] = rgb; img_set(img, px)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'face_clean_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
