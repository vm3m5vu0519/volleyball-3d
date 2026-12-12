# 用八角度設定圖校正模型（暫時版，2026-12-12）：把 VRM 擺成手斜向下張開的站姿，從 8 個角度算圖，存到輸出資料夾（m000.png…m315.png，洋紅底）。
# 接著用 tools/chara/turn_overlay.py 跟設定圖疊在一起看差異。
# 用法：blender -b --python tools/chara/vrm/turn_compare.py -- <模型.vrm 或 .vrm.wasm> <輸出資料夾> [手臂下垂角度=45] [兩腳張開角度=6]
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1]); ARM = float(a[2]) if len(a) > 2 else 45; LEG = float(a[3]) if len(a) > 3 else 6
os.makedirs(OUT, exist_ok=True)
clear_scene(); arm, meshes = import_vrm(SRC)
hb = {h.bone: h.node.bone_name for h in arm.data.vrm_addon_extension.vrm0.humanoid.human_bones if h.node.bone_name}
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
def turn(name, deg):                       # 繞世界的前後軸（Y）轉：正的＝角色左手往下
    pb = arm.pose.bones.get(hb.get(name, '')); 
    if not pb: print('MISS', name); return
    M = arm.matrix_world @ pb.matrix; R = Matrix.Rotation(math.radians(deg), 4, 'Y'); p = M.to_translation()
    pb.matrix = arm.matrix_world.inverted() @ (Matrix.Translation(p) @ R @ Matrix.Translation(-p) @ M); bpy.context.view_layer.update()
turn('leftUpperArm', ARM); turn('rightUpperArm', -ARM); turn('leftUpperLeg', -LEG); turn('rightUpperLeg', LEG)
bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
render_eevee(832, 1216, (1.0, 0.0, 1.0))   # 洋紅底：白衣服、淺膚色才不會被當成背景
dg = bpy.context.evaluated_depsgraph_get(); lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for m in meshes:
    ev = m.evaluated_get(dg); me = ev.to_mesh()
    for v in me.vertices:
        w = ev.matrix_world @ v.co
        for i in range(3): lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
    ev.to_mesh_clear()
H = hi.z - lo.z; cz = (lo.z + hi.z) / 2
# 設定圖的角度：0＝正面；45＝角色轉向畫面右邊（鏡頭繞到角色的左前方）……
for k in range(8):
    t = math.radians(k * 45); shot(os.path.join(OUT, 'm%03d.png' % (k * 45)), (0, 0, cz), (math.sin(t), -math.cos(t), 0), H * 1.10, 832, 1216)
print('DONE', OUT, 'height', round(H, 3))
