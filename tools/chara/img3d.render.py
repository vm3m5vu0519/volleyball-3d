# 圖轉 3D 的 GLB 算圖檢查（暫時版）：正面、背面、側面、臉部特寫四張＋「立繪｜正面算圖」對照圖，並印出面數、貼圖大小、檔案大小。
# 用法：blender -b --python tools/chara/img3d.render.py -- <模型.glb> <輸出資料夾> [--master 立繪.png] [--yaw 度數（模型沒有正對 -Y 時轉正）]
# 不呼叫 read_factory_settings；Workbench 貼圖模式、平光（這台沒有獨立顯示卡）。
import bpy, sys, os, math, numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
MASTER, YAW = opt('--master', None), float(opt('--yaw', 0))
NAME = os.path.splitext(os.path.basename(GLB))[0]
os.makedirs(OUT, exist_ok=True)

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=GLB)
new = [o for o in bpy.data.objects if o not in before]
meshes = [o for o in new if o.type == 'MESH']
for o in new:
    if o.parent is None and YAW:
        o.rotation_mode = 'XYZ'; o.rotation_euler.z += math.radians(YAW)
bpy.context.view_layer.update()

tris = sum(sum(len(p.vertices) - 2 for p in m.data.polygons) for m in meshes)
verts = sum(len(m.data.vertices) for m in meshes)
imgs = sorted({(i.name, tuple(i.size)) for i in bpy.data.images if i.size[0] > 8 and i.name not in ('Viewer Node', 'Render Result')})
vcol = any(len(m.data.color_attributes) for m in meshes)
print('STAT', NAME, 'file %.2f MB' % (os.path.getsize(GLB) / 1e6), 'meshes', len(meshes), 'verts', verts, 'tris', tris,
      'materials', len(bpy.data.materials), 'textures', imgs, 'vertex colors', vcol)

lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for m in meshes:
    for c in m.bound_box:
        w = m.matrix_world @ Vector(c)
        lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
H = hi.z - lo.z; cx, cy, cz = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2
print('STAT bounds', [round(v, 3) for v in lo], [round(v, 3) for v in hi])

sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading
sh.light = 'FLAT'; sh.color_type = 'TEXTURE' if imgs else 'VERTEX'
sh.show_backface_culling = False; sh.show_object_outline = False
sc.render.resolution_percentage = 100; sc.render.film_transparent = False
sc.render.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Standard'
if sc.world is None: sc.world = bpy.data.worlds.new('w')
sc.world.use_nodes = False; sc.world.color = (0.78, 0.79, 0.76)
try: sc.display.render_aa = '8'
except Exception: pass
cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam')); sc.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.clip_start = 0.01; cam.data.clip_end = 100; sc.camera = cam


def shot(name, center, d, scale, w=768, h=1152):
    d = Vector(d).normalized()
    cam.data.ortho_scale = scale
    cam.location = Vector(center) + d * 10
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.filepath = os.path.join(OUT, NAME + '-' + name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


C = (cx, cy, cz); S = max(H, (hi.x - lo.x) * 1.5, (hi.y - lo.y) * 1.5) * 1.06     # 直式畫面，正交比例以高為準
front = shot('front', C, (0, -1, 0), S)
shot('back', C, (0, 1, 0), S)
shot('side', C, (1, 0, 0), S)
shot('quarter', C, (-0.7, -1, 0.15), S)
# 臉：假設是站姿全身，頭在最上面約 1/7
shot('face', (cx, cy, hi.z - H * 0.10), (0.12, -1, 0), H * 0.24, 768, 768)


def px(img):
    w, h = img.size; p = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(p); return p.reshape(h, w, 4)


if MASTER and os.path.exists(MASTER):
    A = bpy.data.images.load(os.path.abspath(MASTER)); B = bpy.data.images.load(front); hh = 1152
    A.scale(int(A.size[0] * hh / A.size[1]), hh); B.scale(int(B.size[0] * hh / B.size[1]), hh)
    pa = px(A); al = pa[..., 3:4]
    pa[..., :3] = pa[..., :3] * al + np.array([0.78, 0.79, 0.76], dtype=np.float32) * (1 - al)
    cat = np.concatenate([pa, px(B)], axis=1); cat[..., 3] = 1
    o = bpy.data.images.new('_cmp', cat.shape[1], hh, alpha=False)
    o.pixels.foreach_set(cat.ravel()); o.filepath_raw = os.path.join(OUT, NAME + '-compare.png'); o.file_format = 'PNG'; o.save()
print('DONE')
