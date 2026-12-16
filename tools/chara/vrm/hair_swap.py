# 換頭髮（暫時版 2026-12-16）：把 HairDeck 生成的頭髮（它輸出的 avatar_seed#.vrm 裡的 Hair_gen 和 HairGen_* 骨頭、擺動設定）
# 移到我們自己的角色上，取代原本的頭髮。
#   blender -b --python tools/chara/vrm/hair_swap.py -- <我們的角色.vrm> <HairDeck 的 avatar.vrm> <輸出.vrm> [頭髮縮放=1.0] [上下位移公尺=0]
# HairDeck 的檔案用一般 glTF 匯入（只拿頭髮的網格、權重、骨頭位置和貼圖），擺動設定直接讀檔案裡的 JSON。
import bpy, sys, os, json, struct, shutil
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

a = sys.argv[sys.argv.index('--') + 1:]
BASE, SRC, OUT = [os.path.abspath(p) for p in a[:3]]; KS = float(a[3]) if len(a) > 3 else 1.0; DZ = float(a[4]) if len(a) > 4 else 0.0

def vrm_json(p):
    b = open(p, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; return json.loads(b[20:20 + n].decode('utf8'))

def face_box(objs):
    f = [o for o in objs if o.type == 'MESH' and 'face' in o.name.lower()]; lo, hi = bounds(f); return Vector(lo), Vector(hi)

clear_scene()
armB, meshB = import_vrm(BASE)
extB = armB.data.vrm_addon_extension; hbB = {b.bone: b.node.bone_name for b in extB.vrm0.humanoid.human_bones}; HEAD = hbB['head']
loB, hiB = face_box(meshB); headB = armB.matrix_world @ armB.data.bones[HEAD].head_local

# 1. 拿掉原本的頭髮：網格、頭髮骨頭、頭髮的擺動設定
old = [o for o in meshB if o.name.lower().startswith('hair')]
for o in old: bpy.data.objects.remove(o, do_unlink=True)
sa = extB.vrm0.secondary_animation
for i in reversed(range(len(sa.bone_groups))):
    if 'hair' in sa.bone_groups[i].comment.lower(): sa.bone_groups.remove(i)
bpy.context.view_layer.objects.active = armB; bpy.ops.object.mode_set(mode='EDIT')
dead = [b for b in armB.data.edit_bones if b.name.startswith(('J_Sec_Hair', 'HairJoint', 'HairGen'))]; nd = len(dead)
for b in dead: armB.data.edit_bones.remove(b)
bpy.ops.object.mode_set(mode='OBJECT')
print('removed hair objs', len(old), 'bones', nd)

# 2. 匯入 HairDeck 的檔案（當成 glb）
tmp = os.path.join(TMP, 'hairdeck_src.glb'); shutil.copyfile(SRC, tmp); before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=tmp); new = [o for o in bpy.data.objects if o not in before]
armA = next(o for o in new if o.type == 'ARMATURE'); hairA = next(o for o in new if o.type == 'MESH' and 'hair_gen' in o.name.lower())
loA, hiA = face_box(new); headA = armA.matrix_world @ armA.data.bones['J_Bip_C_Head'].head_local
s = ((hiB.x - loB.x) / (hiA.x - loA.x) + (hiB.z - loB.z) / (hiA.z - loA.z)) / 2 * KS
cA = Vector(((loA.x + hiA.x) / 2, (loA.y + hiA.y) / 2, hiA.z)); cB = Vector(((loB.x + hiB.x) / 2, (loB.y + hiB.y) / 2, hiB.z + DZ))   # 用臉的頂端和中心對齊
def T(p):                                                                # 一般 glTF 匯入跟 VRM 外掛匯入的朝向差 180 度，繞直立軸轉回來
    d = (p - cA) * s; return cB + Vector((-d.x, -d.y, d.z))
print('scale', round(s, 4), 'faceA', [round(v, 3) for v in (hiA - loA)], 'faceB', [round(v, 3) for v in (hiB - loB)])

# 3. 骨頭：照位置在我們的骨架上重建
src = {b.name: (armA.matrix_world @ b.head_local, armA.matrix_world @ b.tail_local, b.parent.name if b.parent else None) for b in armA.data.bones if b.name.startswith('HairGen')}
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = armB; armB.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
inv = armB.matrix_world.inverted(); eb = armB.data.edit_bones
for n, (h, t, p) in src.items():
    b = eb.new(n); b.head = inv @ T(h); b.tail = inv @ T(t)
    if (b.tail - b.head).length < 1e-4: b.tail = b.head + Vector((0, 0, -0.01))
for n, (h, t, p) in src.items(): eb[n].parent = eb[p] if p in src else eb[HEAD]; eb[n].use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')

# 4. 頭髮網格：搬位置、改綁到我們的骨架
mw = hairA.matrix_world.copy(); me = hairA.data
for v in me.vertices: v.co = T(mw @ v.co)
# 4b. 埋進臉裡的頭髮推到臉的外面（HairDeck 是照一顆簡單的頭生成的，我們的臉比較凸，瀏海會被臉吃掉）
from mathutils.bvhtree import BVHTree
faceB = next(o for o in meshB if o.name in bpy.data.objects and 'face' in o.name.lower()); fm = faceB.matrix_world
bvh = BVHTree.FromPolygons([fm @ v.co for v in faceB.data.vertices], [tuple(p.vertices) for p in faceB.data.polygons]); MARGIN = 0.013; moved = 0      # 離臉 1.3 公分：貼太近（原本 6 公釐）髮片會像碎片黏在臉上，瀏海本來就該懸在臉前面
# 一個一個頂點各推各的會把髮片推成鋸齒；改成先算每個頂點要推多少，沿著髮片把推的量抹平，最後還埋著的才各自補推
def need(co):
    loc, nor, idx, dist = bvh.find_nearest(co)
    if loc is None: return None
    side = (co - loc).dot(nor)
    return (loc + nor * MARGIN - co) if ((side < 0 and dist < 0.05) or (side >= 0 and dist < MARGIN)) else None
nv = len(me.vertices); D = [Vector((0, 0, 0))] * nv; nb = [[] for _ in range(nv)]
for e in me.edges: a_, b_ = e.vertices; nb[a_].append(b_); nb[b_].append(a_)
for v in me.vertices:
    d = need(v.co)
    if d is not None: D[v.index] = d; moved += 1
for _ in range(4):
    D2 = []
    for i in range(nv):
        avg = sum((D[j] for j in nb[i]), Vector((0, 0, 0))) / max(len(nb[i]), 1); D2.append(D[i] if D[i].length >= avg.length else (D[i] + avg) / 2)
    D = D2
for v in me.vertices: v.co = v.co + D[v.index]
fix = 0
for v in me.vertices:
    d = need(v.co)
    if d is not None and d.length > MARGIN * .5: v.co = v.co + d; fix += 1
print('re-pushed after smoothing', fix)
print('pushed out of face', moved, 'of', len(me.vertices))
hairA.parent = None; hairA.matrix_world.identity()
for m in list(hairA.modifiers): hairA.modifiers.remove(m)
for g in hairA.vertex_groups:
    if not g.name.startswith('HairGen') and g.name not in armB.data.bones: g.name = HEAD
md = hairA.modifiers.new('Armature', 'ARMATURE'); md.object = armB; hairA.parent = armB; hairA.name = 'Hair'
me.update()

# 5. 材質改成 MToon（顏色用它自己的貼圖，陰影色稍微偏藍灰）
for mat in me.materials:
    img = main_image(mat) if mat.use_nodes else None
    if img is None:
        img = next((nd.image for nd in mat.node_tree.nodes if nd.type == 'TEX_IMAGE' and nd.image), None)
    mat.vrm_addon_extension.mtoon1.enabled = True
    if img: set_mtoon_image(mat, img)
    m1 = mat.vrm_addon_extension.mtoon1; m1.double_sided = True
    try:
        m1.extensions.vrmc_materials_mtoon.shade_color_factor = (0.80, 0.84, 0.92); m1.extensions.vrmc_materials_mtoon.outline_width_mode = 'worldCoordinates'; m1.extensions.vrmc_materials_mtoon.outline_width_factor = 0.0012
    except Exception as e: print('mtoon opt', e)
    print('hair material', mat.name, 'image', img.name if img else None, img.size[:] if img else None)

# 6. 擺動設定：照 HairDeck 檔案裡寫的加回來；碰撞照骨頭名稱對到我們已有的碰撞組
j = json.loads(json.dumps(vrm_json(SRC))); names = [n.get('name') for n in j['nodes']]; S = j['extensions']['VRM']['secondaryAnimation']
cgB = {c.node.bone_name: c.name for c in sa.collider_groups}; n = 0
for g in S['boneGroups']:
    if 'HairGen' not in g.get('comment', ''): continue
    bg = sa.bone_groups.add(); bg.comment = g['comment']; bg.stiffiness = g['stiffiness']; bg.gravity_power = g['gravityPower']; bg.drag_force = g['dragForce']; bg.hit_radius = g['hitRadius'] * s
    bg.gravity_dir = (g['gravityDir']['x'], g['gravityDir']['y'], g['gravityDir']['z'])
    for bi in g['bones']: bg.bones.add().bone_name = names[bi]
    for ci in g.get('colliderGroups', []):
        bn = names[S['colliderGroups'][ci]['node']]
        if bn in cgB: bg.collider_groups.add().value = cgB[bn]
    n += 1
print('spring groups added', n, 'bones', len(src))

# 7. 清掉 HairDeck 檔案帶進來的其他東西，匯出
for o in new:
    if o is not hairA: bpy.data.objects.remove(o, do_unlink=True)
meta = extB.vrm0.meta; meta.title = 'haru（暫時版：HairDeck 頭髮）'
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = armB; armB.select_set(True)
tmp_out = os.path.join(TMP, 'hair_swap_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp_out))
shutil.copyfile(tmp_out, OUT); print('WROTE', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
