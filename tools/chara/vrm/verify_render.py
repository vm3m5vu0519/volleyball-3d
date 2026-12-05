# 驗證匯出的 VRM 讀得回來（骨架、人形骨對應、表情、資訊），並算四張圖＋跟主圖的對照圖
# 用法：blender -b --python tools/chara/vrm/verify_render.py -- haru
#   讀 skins/_temp/<id>.vrm.wasm，圖存 out/chara3d/<id>/
import bpy, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *

cid = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'haru'
SRC = os.path.join(ROOT, 'skins', '_temp', cid + '.vrm.wasm')
OUT = os.path.join(ROOT, 'out', 'chara3d', cid)
os.makedirs(OUT, exist_ok=True)

clear_scene()
arm, meshes = import_vrm(SRC)
ext = arm.data.vrm_addon_extension
v0 = ext.vrm0
print('CHECK file', round(os.path.getsize(SRC) / 1e6, 2), 'MB', 'spec', ext.spec_version)
print('CHECK bones', len(arm.data.bones), 'human bones', sum(1 for h in v0.humanoid.human_bones if h.node.bone_name))
print('CHECK meta', v0.meta.title, '|', v0.meta.author, '|', v0.meta.license_name, '|', v0.meta.reference)
print('CHECK blendshape groups', [g.name for g in v0.blend_shape_master.blend_shape_groups])
for m in meshes:
    sk = m.data.shape_keys
    imgs = sorted({(nd.image.name, tuple(nd.image.size)) for s in m.material_slots if s.material
                   for nd in s.material.node_tree.nodes if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > 8})
    print('CHECK mesh', m.name, 'v', len(m.data.vertices), 'f', len(m.data.polygons), 'mats', len(m.material_slots),
          'shapekeys', len(sk.key_blocks) - 1 if sk else 0, 'max tex', max((max(s) for _, s in imgs), default=0))

render_eevee(768, 1152)
lo, hi = bounds(meshes)
H = hi.z - lo.z
cz = (lo.z + hi.z) / 2
shot(os.path.join(OUT, 'front.png'), (0, 0, cz), (0, -1, 0), H * 1.06)
shot(os.path.join(OUT, 'back.png'), (0, 0, cz), (0, 1, 0), H * 1.06)
shot(os.path.join(OUT, 'side.png'), (0, 0, cz), (1, 0, 0), H * 1.06)
shot(os.path.join(OUT, 'quarter.png'), (0, 0, cz), (-0.7, -1, 0.15), H * 1.06)
shot(os.path.join(OUT, 'face.png'), (0, 0, hi.z - 0.15), (0.12, -1, 0.0), 0.42, 768, 768)

# 對照圖：主圖（左）＋正面全身（右）
master = os.path.join(ROOT, 'art', 'originals', cid, 'master.png')
if os.path.exists(master):
    a = bpy.data.images.load(master); b = bpy.data.images.load(os.path.join(OUT, 'front.png'))
    hh = 1152
    a.scale(int(a.size[0] * hh / a.size[1]), hh)
    b.scale(int(b.size[0] * hh / b.size[1]), hh)
    pa, pb = img_get(a), img_get(b)
    cat = np.concatenate([pa, pb], axis=1); cat[..., 3] = 1
    o = bpy.data.images.new('_cmp', cat.shape[1], hh, alpha=False)
    img_set(o, cat, os.path.join(OUT, 'compare.png'))
print('DONE')
