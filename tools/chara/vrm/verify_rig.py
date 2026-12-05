# 驗證 rig_glb.py 綁好的 VRM：重新匯入、檢查骨架和人形對應，擺幾個排球姿勢算圖（每張圖左邊正面、右邊側面）
# 用法：blender -b --python tools/chara/vrm/verify_rig.py -- <輸入.vrm 或 .vrm.wasm> <輸出資料夾> [檔名前綴]
#   姿勢：tpose（rest pose）、adown（手臂放下）、block（雙手高舉攔網）、spike（扣球揮臂）、dig（深蹲接球）、lunge（跨步）
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SRC = os.path.abspath(argv[0]); OUT = os.path.abspath(argv[1])
PRE = argv[2] if len(argv) > 2 else os.path.basename(SRC).split('.')[0]
os.makedirs(OUT, exist_ok=True)

clear_scene()
arm, meshes = import_vrm(SRC)
ext = arm.data.vrm_addon_extension
hb = {h.bone: h.node.bone_name for h in ext.vrm0.humanoid.human_bones if h.node.bone_name}
print('CHECK file', round(os.path.getsize(SRC) / 1e6, 2), 'MB spec', ext.spec_version, 'bones', len(arm.data.bones), 'human', len(hb))
print('CHECK meta', ext.vrm0.meta.title, '|', ext.vrm0.meta.author, '|', ext.vrm0.meta.license_name)
NEED = ['hips', 'spine', 'chest', 'neck', 'head', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand',
        'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot']
print('CHECK missing', [n for n in NEED if n not in hb])
for m in meshes:
    print('CHECK mesh', m.name, 'v', len(m.data.vertices), 'tris', sum(len(p.vertices) - 2 for p in m.data.polygons),
          'mats', [s.material.name for s in m.material_slots], 'groups', len(m.vertex_groups))
    for md in list(m.modifiers):
        if md.type != 'ARMATURE':
            m.modifiers.remove(md)
lo, hi = bounds(meshes)
print('CHECK bounds', [round(c, 3) for c in lo], [round(c, 3) for c in hi])
# rest pose 是不是 T 字：上臂、前臂方向跟水平的夾角
for sd, sx in (('left', 1), ('right', -1)):
    for a, b in (('UpperArm', 'LowerArm'), ('LowerArm', 'Hand')):
        d = (arm.data.bones[hb[sd + b]].head_local - arm.data.bones[hb[sd + a]].head_local).normalized()
        print('CHECK rest', sd + a, '離水平', round(math.degrees(math.acos(max(-1, min(1, d.x * sx)))), 1), '度')

vl = bpy.context.view_layer
pb = arm.pose.bones


def aim(name, d):
    """把人形骨頭轉到朝世界方向 d（最短弧，父骨先做）。"""
    if name not in hb:
        return
    p = pb[hb[name]]
    cur = (p.tail - p.head).normalized()
    q = cur.rotation_difference(Vector(d).normalized())
    R = Matrix.Translation(p.head) @ q.to_matrix().to_4x4() @ Matrix.Translation(-p.head)
    p.matrix = R @ p.matrix
    vl.update()


def arm_pose(sd, upper, lower, hand=None):
    aim(sd + 'UpperArm', upper); aim(sd + 'LowerArm', lower); aim(sd + 'Hand', hand or lower); aim(sd + 'MiddleProximal', hand or lower)


def leg_pose(sd, upper, lower, foot=(0, -0.9, -0.42)):
    aim(sd + 'UpperLeg', upper); aim(sd + 'LowerLeg', lower); aim(sd + 'Foot', foot)


# 面向 -Y，左邊是 +X，上是 +Z
def p_adown():
    arm_pose('left', (0.35, 0, -1), (0.3, -0.05, -1)); arm_pose('right', (-0.35, 0, -1), (-0.3, -0.05, -1))


def p_block():
    arm_pose('left', (0.22, -0.1, 1), (0.08, -0.12, 1)); arm_pose('right', (-0.22, -0.1, 1), (-0.08, -0.12, 1))


def p_spike():
    aim('spine', (0, 0.12, 1)); aim('chest', (0, 0.2, 1))
    arm_pose('right', (-0.55, 0.45, 0.7), (-0.05, 0.75, 0.65))       # 右手往後上方拉、手肘彎
    arm_pose('left', (0.3, -0.75, 0.6), (0.15, -0.7, 0.7))           # 左手往前上方指
    leg_pose('left', (0.08, -0.15, -1), (0, 0.7, -0.7), (0, -0.3, -0.95)); leg_pose('right', (-0.08, 0.1, -1), (0, 0.75, -0.65), (0, -0.3, -0.95))


def p_dig():
    aim('spine', (0, -0.3, 1)); aim('chest', (0, -0.45, 1))
    arm_pose('left', (-0.12, -0.85, -0.5), (-0.14, -0.9, -0.4)); arm_pose('right', (0.12, -0.85, -0.5), (0.14, -0.9, -0.4))   # 兩手往前下併攏
    leg_pose('left', (0.45, -0.8, -0.4), (-0.1, 0.45, -0.9)); leg_pose('right', (-0.45, -0.8, -0.4), (0.1, 0.45, -0.9))        # 深蹲、膝蓋外開


def p_lunge():
    aim('spine', (0, -0.15, 1))
    arm_pose('left', (0.3, 0.3, -0.9), (0.2, -0.3, -0.9)); arm_pose('right', (-0.3, -0.4, -0.85), (-0.15, -0.8, -0.3))
    leg_pose('left', (0.1, -0.8, -0.6), (0, 0.15, -1)); leg_pose('right', (-0.1, 0.6, -0.8), (0, 0.75, -0.65), (0, -0.5, -0.85))


POSES = [('tpose', lambda: None), ('adown', p_adown), ('block', p_block), ('spike', p_spike), ('dig', p_dig), ('lunge', p_lunge)]
setup_render(600, 760)
sh = bpy.context.scene.display.shading
sh.light = 'STUDIO'; sh.show_cavity = False; sh.show_shadows = False   # 有一點明暗才看得出折痕和凹陷
Hh = hi.z - lo.z
for name, fn in POSES:
    for p in pb:
        p.matrix_basis = Matrix.Identity(4)
    vl.update()
    fn()
    l2, h2 = bounds(meshes)
    c = (l2 + h2) / 2
    scale = max(h2.z - l2.z, h2.x - l2.x, h2.y - l2.y) * 1.08
    fa = os.path.join(TMP, 'v_front.png'); fb = os.path.join(TMP, 'v_side.png')
    shot(fa, c, (0, -1, 0), scale); shot(fb, c, (1, -0.02, 0), scale)
    a = bpy.data.images.load(fa); b = bpy.data.images.load(fb)
    cat = np.concatenate([img_get(a), img_get(b)], axis=1); cat[..., 3] = 1
    o = bpy.data.images.new('_cat', cat.shape[1], cat.shape[0], alpha=False)
    img_set(o, cat, os.path.join(OUT, '%s-%s.png' % (PRE, name)))
    for im in (a, b, o):
        bpy.data.images.remove(im)
    print('SHOT', name)
print('DONE')
