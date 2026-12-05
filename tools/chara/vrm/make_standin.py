# 做「圖轉 3D 輸出」的替身 GLB，用來測 rig_glb.py（沒有真的 TRELLIS 輸出時用）
# 用法：blender -b --python tools/chara/vrm/make_standin.py -- <輸出.glb> [--base skins/Sendagaya_Shino.vrm.wasm] [--arm 50] [--dirty 1]
#   把 CC0 的 VRoid 範例素體擺成手臂下垂略開的站姿、套用姿勢、所有網格合成一個、刪掉骨架，
#   所有貼圖拼成一張、單一材質，縮到 1 個單位高、中心在原點（圖轉 3D 的輸出通常是這樣）。
#   --dirty 1：故意弄髒（躺平再轉 90 度、放大 37 倍、位移、減面、每個面的頂點都不焊接、手臂更貼身、手肘微彎）。
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0])
def opt(k, d):
    return argv[argv.index(k) + 1] if k in argv else d
BASE = os.path.join(ROOT, opt('--base', 'skins/Sendagaya_Shino.vrm.wasm'))
DIRTY = opt('--dirty', '0') == '1'
ARM = float(opt('--arm', '65' if DIRTY else '50'))   # 上臂從水平往下轉幾度
os.makedirs(os.path.dirname(OUT), exist_ok=True)

clear_scene()
arm, meshes = import_vrm(BASE)
vl = bpy.context.view_layer


def rot_world(pb, axis, deg):
    """姿勢骨頭繞「通過骨頭根部的世界座標軸」轉。"""
    mw = arm.matrix_world
    head = mw @ pb.head
    R = Matrix.Translation(head) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-head)
    pb.matrix = mw.inverted() @ R @ mw @ pb.matrix
    vl.update()


pb = arm.pose.bones
# 模型面向 -Y、左手在 +X：左臂往下＝繞 +Y 轉正角度
rot_world(pb['J_Bip_L_UpperArm'], 'Y', ARM)
rot_world(pb['J_Bip_R_UpperArm'], 'Y', -ARM)
rot_world(pb['J_Bip_L_UpperLeg'], 'Y', -4)
rot_world(pb['J_Bip_R_UpperLeg'], 'Y', 4)
if DIRTY:   # 手肘微彎、手臂略往前
    rot_world(pb['J_Bip_L_LowerArm'], 'X', 12)
    rot_world(pb['J_Bip_R_LowerArm'], 'X', 12)
    rot_world(pb['J_Bip_L_UpperArm'], 'X', 6)
    rot_world(pb['J_Bip_R_UpperArm'], 'X', 6)

# 套用姿勢：拿掉描邊用的幾何節點，把變形後的網格烤成新的網格資料
dg = bpy.context.evaluated_depsgraph_get()
baked = []
for m in meshes:
    for md in list(m.modifiers):
        if md.type != 'ARMATURE':
            m.modifiers.remove(md)
vl.update()
dg = bpy.context.evaluated_depsgraph_get()
for m in meshes:
    me = bpy.data.meshes.new_from_object(m.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o = bpy.data.objects.new('part_' + m.name, me)
    o.matrix_world = m.matrix_world.copy()
    bpy.context.scene.collection.objects.link(o)
    baked.append(o)
mats_keep = [s.material for o in baked for s in o.material_slots]
for o in list(bpy.data.objects):
    if o not in baked:
        bpy.data.objects.remove(o, do_unlink=True)
for o in baked:
    o.vertex_groups.clear()
    if o.data.shape_keys:
        o.shape_key_clear()
bpy.ops.object.select_all(action='DESELECT')
for o in baked:
    o.select_set(True)
vl.objects.active = baked[0]
bpy.ops.object.join()
obj = vl.objects.active
obj.name = 'standin'
me = obj.data
me.transform(obj.matrix_world); obj.matrix_world = Matrix.Identity(4)
print('STANDIN joined', len(me.vertices), 'verts', len(me.polygons), 'polys', len(me.materials), 'materials')

# ───────── 貼圖拼成一張 ─────────
imgs = []
for mt in me.materials:
    im = main_image(mt)
    if im is not None and im not in imgs:
        imgs.append(im)
AW = 2048
rects = {}
x = y = rowh = 0
for im in sorted(imgs, key=lambda i: -i.size[1]):
    w, h = im.size
    if x + w > AW:
        x = 0; y += rowh; rowh = 0
    rects[im.name] = (x, y, w, h)
    x += w; rowh = max(rowh, h)
AH = 1
while AH < y + rowh + 8:
    AH *= 2
atlas = np.zeros((AH, AW, 4), np.float32)
for im in imgs:
    x0, y0, w, h = rects[im.name]
    atlas[y0:y0 + h, x0:x0 + w] = img_get(im)
# 沒有貼圖的材質：用左上角一小塊純色
solid = {}
sx = 0
for i, mt in enumerate(me.materials):
    if main_image(mt) is None:
        c = tuple(mt.vrm_addon_extension.mtoon1.pbr_metallic_roughness.base_color_factor)
        atlas[AH - 8:AH, sx:sx + 8] = c
        solid[i] = (sx, AH - 8, 8, 8); sx += 8
uvl = me.uv_layers.active.data
for p in me.polygons:
    mt = me.materials[p.material_index]
    im = main_image(mt)
    x0, y0, w, h = rects[im.name] if im is not None else solid[p.material_index]
    for l in p.loop_indices:
        u, v = uvl[l].uv
        if im is None:
            u = v = 0.5
        u = min(max(u, 0.0), 1.0); v = min(max(v, 0.0), 1.0)
        uvl[l].uv = ((x0 + u * w) / AW, (y0 + v * h) / AH)
    p.material_index = 0
aimg = bpy.data.images.new('standin_atlas', AW, AH, alpha=True)
aimg.pixels.foreach_set(atlas.ravel()); aimg.update()
png = os.path.join(TMP, 'standin_atlas.png')
aimg.filepath_raw = png; aimg.file_format = 'PNG'; aimg.save()
aimg = bpy.data.images.load(png); aimg.pack()
mat = bpy.data.materials.new('standin_mat')
mat.use_nodes = True
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = aimg
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
rnd = nt.nodes.new('ShaderNodeMath'); rnd.operation = 'ROUND'   # glTF 匯出器把這個接法當成「透明度裁切 0.5」
nt.links.new(tex.outputs['Alpha'], rnd.inputs[0])
nt.links.new(rnd.outputs[0], bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value = 1.0
me.materials.clear(); me.materials.append(mat)
print('STANDIN atlas', AW, AH, 'from', len(imgs), 'textures')

# ───────── 縮到 1 單位高、中心在原點 ─────────
lo, hi = bounds([obj])
s = 1.0 / (hi.z - lo.z)
c = (lo + hi) / 2
me.transform(Matrix.Scale(s, 4) @ Matrix.Translation(-c))

if DIRTY:
    md = obj.modifiers.new('dec', 'DECIMATE'); md.ratio = 0.6
    vl.objects.active = obj; obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier='dec')
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.split_edges(bm, edges=bm.edges[:])   # 每個面各有自己的頂點
    bm.to_mesh(me); bm.free()
    # 躺平（繞 X 轉 90 度）再繞新的鉛直軸轉 90 度，放大、位移
    T = Matrix.Translation((3.0, -2.0, 5.0)) @ Matrix.Rotation(math.radians(90), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Scale(37.0, 4)
    me.transform(T)
me.update()
print('STANDIN final', len(me.vertices), 'verts', sum(len(p.vertices) - 2 for p in me.polygons), 'tris')

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True); vl.objects.active = obj
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                          export_animations=False, export_skins=False, export_morph=False)
print('STANDIN WROTE', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
