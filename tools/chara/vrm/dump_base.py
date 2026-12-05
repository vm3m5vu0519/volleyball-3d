# 把一個素體的貼圖存成 PNG，另外畫出每個材質的 UV 線框（改貼圖前先看）
# 用法：blender -b --python tools/chara/vrm/dump_base.py -- Sendagaya_Shibu
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import *
name = sys.argv[sys.argv.index('--') + 1]
OUT = os.path.join(ROOT, 'out', 'chara3d', 'bases', name + '-tex')
os.makedirs(OUT, exist_ok=True)
arm, meshes = import_vrm(os.path.join(ROOT, 'skins', name + '.vrm.wasm'))
ext = arm.data.vrm_addon_extension
print('META', ext.vrm0.meta.title, '|', ext.vrm0.meta.author, '|', ext.vrm0.meta.license_name, '|', ext.vrm0.meta.version)
print('BSG', [(g.name, g.preset_name, len(g.binds), len(g.material_values)) for g in ext.vrm0.blend_shape_master.blend_shape_groups])
for m in meshes:
    sk = m.data.shape_keys
    print('SK', m.name, [k.name for k in sk.key_blocks] if sk else None)
    print('UV', m.name, [u.name for u in m.data.uv_layers], 'colors', [a.name for a in m.data.color_attributes])

def save(img, path):
    img2 = img.copy(); img2.filepath_raw = path; img2.file_format = 'PNG'; img2.save(); bpy.data.images.remove(img2)

def main_image(mat):
    best = None
    for nd in mat.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > 8 and 'Matcap' not in nd.image.name \
           and not nd.image.name.endswith(('_nml', '_spe', '_out')):
            best = nd.image
    return best

for m in meshes:
    uv = m.data.uv_layers.active.data
    for si, s in enumerate(m.material_slots):
        mat = s.material
        img = main_image(mat)
        mt = mat.vrm_addon_extension.mtoon1
        try:
            print('MAT', mat.name, 'img', img.name if img else None, 'base', tuple(round(x, 3) for x in mt.pbr_metallic_roughness.base_color_factor),
                  'shade', tuple(round(x, 3) for x in mt.extensions.vrmc_materials_mtoon.shade_color_factor), 'alpha', mt.alpha_mode, 'ds', mt.double_sided)
        except Exception as e:
            print('MAT', mat.name, 'err', e)
        if not img: continue
        w, h = img.size
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
        save(img, os.path.join(OUT, mat.name + '.png'))
        S = max(1, 1024 // max(w, h))
        big = np.repeat(np.repeat(px, S, 0), S, 1).copy()
        big[..., 3] = 1
        H, W = big.shape[:2]
        for p in m.data.polygons:
            if p.material_index != si: continue
            li = list(p.loop_indices)
            for a, b in zip(li, li[1:] + li[:1]):
                ua, ub = uv[a].uv, uv[b].uv
                n = int(max(abs(ua.x - ub.x) * W, abs(ua.y - ub.y) * H)) + 2
                t = np.linspace(0, 1, n)
                xs = np.clip(((ua.x + (ub.x - ua.x) * t) % 1.0 * W).astype(int), 0, W - 1)
                ys = np.clip(((ua.y + (ub.y - ua.y) * t) % 1.0 * H).astype(int), 0, H - 1)
                big[ys, xs, :3] = (1, 0, 0.8)
        o = bpy.data.images.new('_uv', W, H, alpha=True)
        o.pixels.foreach_set(big.ravel()); o.filepath_raw = os.path.join(OUT, mat.name + '-uv.png'); o.file_format = 'PNG'; o.save()
        bpy.data.images.remove(o)
# 骨頭位置（世界座標）
for b in arm.data.bones:
    if 'Hair' in b.name or 'Bust' in b.name or 'Skirt' in b.name or 'Sleeve' in b.name: continue
    h = arm.matrix_world @ b.head_local
    print('BONE', b.name, tuple(round(x, 3) for x in h))
hb = ext.vrm0.humanoid.human_bones
print('HUMAN', [(x.bone, x.node.bone_name) for x in hb][:60])
print('DONE')
