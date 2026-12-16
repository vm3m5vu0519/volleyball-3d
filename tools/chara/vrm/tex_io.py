# 把模型某個材質的受光面貼圖存出來，或換成外面修好的圖再輸出 VRM。
#   blender -b --python tools/chara/vrm/tex_io.py -- export <輸入.vrm> <材質名稱的一部分> <輸出.png> [遮罩.png：哪些像素有被模型用到]
#   blender -b --python tools/chara/vrm/tex_io.py -- import <輸入.vrm> <材質名稱的一部分> <修好的.png> <輸出.vrm> [陰影色貼圖.png]
import bpy, sys, os, shutil, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; mode, SRC, KEY = a[0], os.path.abspath(a[1]), a[2]
clear_scene(); arm, ms = import_vrm(SRC)
obj, slot, mat = next((o, i, m) for o in ms for i, m in enumerate(o.data.materials) if m and KEY in m.name); img = mat.node_tree.nodes['Mtoon1BaseColorTexture.Image'].image
def save(arr, path):
    h, w = arr.shape[:2]; im = bpy.data.images.new('tmp_out', w, h, alpha=True); im.pixels.foreach_set(arr.astype(np.float32).ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
if mode == 'export':
    px = img_get(img); px[..., 3] = 1; save(px, os.path.abspath(a[3])); print('TEX', img.name, img.size[:])
    if len(a) > 4:
        P, N, T, M = uv_gbuffer(obj, slot, img.size[0], img.size[1]); m = np.zeros(px.shape, np.float32); m[..., :3] = M[..., None]; m[..., 3] = 1; save(m, os.path.abspath(a[4]))
else:
    new = bpy.data.images.load(os.path.abspath(a[3])); px = img_get(new); old = img_get(img); assert px.shape == old.shape, (px.shape, old.shape)
    old[..., :3] = px[..., :3]; img_set(img, old); print('replaced', img.name)
    if len(a) > 5:                                                  # 陰影色貼圖也一起換（MToon 的 shade 貼圖）
        sh = main_image(mat); px2 = img_get(bpy.data.images.load(os.path.abspath(a[5])))
        if sh is not None and sh != img and px2.shape == img_get(sh).shape: o2 = img_get(sh); o2[..., :3] = px2[..., :3]; img_set(sh, o2); print('replaced shade', sh.name)
        else: print('shade NOT replaced', sh and sh.name)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    OUT = os.path.abspath(a[4]); tmp = os.path.join(TMP, 'tex_io_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
