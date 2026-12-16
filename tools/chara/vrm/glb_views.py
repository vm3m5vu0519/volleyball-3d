# 把一個 .glb（例如 HairDeck 生成的頭髮）從正面、左前、側面、背面算圖並排，用來跟立繪比
#   blender -b --python tools/chara/vrm/glb_views.py -- <glb> <輸出.png>
import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; src, out = os.path.abspath(a[0]), os.path.abspath(a[1])
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.data.objects if o.type == 'MESH']; pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); ctr = (lo + hi) / 2; size = max(hi - lo)
print('MESH', [(o.name, len(o.data.polygons), len(o.data.materials)) for o in ms], 'size', [round(v, 3) for v in (hi - lo)])
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = a[2] if len(a) > 2 else 'VERTEX'; sh.show_object_outline = True; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = 640; sc.render.resolution_y = 640; sc.render.film_transparent = False; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.color = (.25, .3, .36)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = size * 1.25
tmp = []
for i, deg in enumerate((0, 35, 90, 180)):
    t = math.radians(deg); d = Vector((math.sin(t), -math.cos(t), 0)); cam.location = ctr + d * size * 4; cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    p = out + '.%d.png' % i; sc.render.filepath = p; bpy.ops.render.render(write_still=True); tmp.append(p)
import numpy as np
ims = [bpy.data.images.load(p) for p in tmp]; W = 640; buf = np.zeros((640, W * 4, 4), 'f4')
for i, im in enumerate(ims): buf[:, i * W:(i + 1) * W] = np.array(im.pixels[:], 'f4').reshape(640, W, 4)
o = bpy.data.images.new('sheet', W * 4, 640); o.pixels = buf.ravel(); o.filepath_raw = out; o.file_format = 'PNG'; o.save()
[os.remove(p) for p in tmp]; print('DONE', out)
