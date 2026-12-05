# 列出每個 CC0 素體的網格／材質／貼圖／骨架，各算一張正面預覽
# 用法：blender -b --python tools/chara/vrm/inspect_bases.py -- [名稱 ...]
import bpy, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *

NAMES = ['Sakurada_Fumiriya', 'Sendagaya_Shino', 'Sendagaya_Shibu', 'Vita', 'Vivi',
         'Victoria_Rubin', 'HairSample_Female', 'Darkness_Shibu']
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if args: NAMES = args
OUT = os.path.join(ROOT, 'out', 'chara3d', 'bases')
os.makedirs(OUT, exist_ok=True)
setup_render(512, 900)
for n in NAMES:
    clear_scene()
    arm, meshes = import_vrm(os.path.join(ROOT, 'skins', n + '.vrm.wasm'))
    print('=== ', n)
    ext = arm.data.vrm_addon_extension
    print('  spec', ext.spec_version, 'bones', len(arm.data.bones))
    for m in meshes:
        sk = m.data.shape_keys
        print('  mesh', m.name, 'v', len(m.data.vertices), 'f', len(m.data.polygons),
              'shapekeys', len(sk.key_blocks) if sk else 0, 'vgroups', len(m.vertex_groups))
        for s in m.material_slots:
            mat = s.material
            imgs = []
            if mat and mat.node_tree:
                imgs = sorted({nd.image.name + str(tuple(nd.image.size)) for nd in mat.node_tree.nodes
                               if nd.type == 'TEX_IMAGE' and nd.image})
            cnt = sum(1 for p in m.data.polygons if m.material_slots[p.material_index].material == mat)
            print('     mat', mat.name if mat else None, 'faces', cnt, imgs)
    hair = [b.name for b in arm.data.bones if 'Hair' in b.name]
    print('  hair bones', len(hair), hair[:6])
    lo, hi = bounds(meshes)
    print('  bounds', tuple(round(x, 3) for x in lo), tuple(round(x, 3) for x in hi))
    c = (lo + hi) / 2
    shot(os.path.join(OUT, n + '-front.png'), c, (0, -1, 0), (hi.z - lo.z) * 1.08)
    shot(os.path.join(OUT, n + '-head.png'), (0, 0, hi.z - 0.14), (0.5, -1, 0.1), 0.5, 512, 512)
print('DONE')
