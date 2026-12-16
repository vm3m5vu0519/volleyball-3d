# 幫角色加一件「掛在手肘上的外套」（暫時版 2026-12-16）。外套是自己算出來的形狀，不是從身體的三角形分出來的：
#   身體那一段：照身體每個高度的輪廓往外放大一圈、前面敞開，從腋下垂到大腿中段，往下只會變寬不會收腰（像寬鬆外套直直垂下）
#   袖子：繞著手臂的管子，從上臂三分之一到手腕，前臂最蓬、袖口收緊
#   外層黑、內層深一點的橙；外層的上緣和前襟各一條細橙邊（翻出來的內裡）
#   blender -b --python tools/chara/vrm/jacket.py -- <輸入.vrm> <輸出.vrm> [檢查圖的檔名開頭]
import bpy, bmesh, sys, os, shutil, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1]); SHOT = os.path.abspath(a[2]) if len(a) > 2 else None
E = os.environ.get; BLACK = [float(v) for v in E('JK_OUT', '0.10,0.10,0.115').split(',')]; ORANGE = [float(v) for v in E('JK_IN', '0.94,0.45,0.17').split(',')]
ZT, ZH, GAP = float(E('JK_TOP', 1.155)), float(E('JK_HEM', .80)), math.radians(float(E('JK_GAP', 58)))
clear_scene(); arm, ms = import_vrm(SRC); body = next(o for o in ms if o.name == 'Body'); mw = body.matrix_world
V = np.array([mw @ v.co for v in body.data.vertices], np.float32); B = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
verts, faces, fmat, wts = [], [], [], []                         # fmat：0 黑外層、1 橙
def grid(P, Wt, orange_out, close_u):
    """P[i][j] 是外層的點（i 沿長度、j 繞一圈），N 是往外的方向。做外層＋往內縮一點的內層，邊緣的點共用位置。"""
    ni, nj = len(P), len(P[0]); base = len(verts); cen = [sum(r, Vector()) / nj for r in P]
    for layer in (0, 1):
        for i in range(ni):
            for j in range(nj):
                edge = i in (0, ni - 1) or (not close_u and j in (0, nj - 1)); p = P[i][j]
                if layer and not edge: p = p + (cen[i] - p).normalized() * .005
                verts.append(p); wts.append(Wt[i][j])
    for layer in (0, 1):
        o = base + layer * ni * nj
        for i in range(ni - 1):
            for j in range(nj if close_u else nj - 1):
                j2 = (j + 1) % nj; q = [o + i * nj + j, o + i * nj + j2, o + (i + 1) * nj + j2, o + (i + 1) * nj + j]
                c = sum((verts[k] for k in q), Vector()) / 4; n = (verts[q[1]] - verts[q[0]]).cross(verts[q[3]] - verts[q[0]]); out = n.dot(c - (cen[i] + cen[i + 1]) / 2) > 0
                if out == bool(layer): q.reverse()
                faces.append(q); fmat.append(2 if layer else 1 if orange_out(i, j) else 0)
# ── 身體那一段 ──
NZ, NA, NB = 15, 34, 36; zs = np.concatenate([[ZT, ZT - .03], np.linspace(ZT - .06, ZH, NZ - 3)]); ang = np.linspace(GAP, 2 * math.pi - GAP, NA); prof = []; prev = None
spine = [('J_Bip_C_Hips', B['J_Bip_C_Hips'].z), ('J_Bip_C_Spine', B['J_Bip_C_Spine'].z), ('J_Bip_C_Chest', B['J_Bip_C_Chest'].z), ('J_Bip_C_UpperChest', B['J_Bip_C_UpperChest'].z)]
def spine_w(z):
    if z <= spine[0][1]: return {spine[0][0]: 1.0}
    for (n0, z0), (n1, z1) in zip(spine, spine[1:]):
        if z <= z1: t = (z - z0) / (z1 - z0); return {n0: 1 - t, n1: t}
    return {spine[-1][0]: 1.0}
P, Wt = [], []
for z in zs:
    s = V[(np.abs(V[:, 2] - z) < .025) & (np.abs(V[:, 0]) < .2)]; yc = float(s[:, 1].mean()); th = np.arctan2(s[:, 0], -(s[:, 1] - yc)) % (2 * math.pi); r = np.hypot(s[:, 0], s[:, 1] - yc)
    rb = np.zeros(NB); k = (th / (2 * math.pi) * NB).astype(int) % NB
    for b in range(NB):
        m = (k == b) | (k == (b - 1) % NB) | (k == (b + 1) % NB); rb[b] = r[m].max() if m.any() else 0
    rb = np.where(rb > 0, rb, rb.max()); rb = (np.roll(rb, 1) + 2 * rb + np.roll(rb, -1)) / 4; rb = (np.roll(rb, 2) + np.roll(rb, 1) + rb + np.roll(rb, -1) + np.roll(rb, -2)) / 5
    t = (ZT - z) / (ZT - ZH); rr = np.interp(ang, (np.arange(NB + 1) + .5) / NB * 2 * math.pi, np.append(rb, rb[0]), period=2 * math.pi) + .03 + .02 * t ** 1.3
    if prev is not None: rr = np.maximum(rr, prev[0] * .995); yc = prev[1] * .7 + yc * .3       # 往下只會變寬；中心慢慢跟
    prev = (rr, yc); bk = (1 - np.cos(ang)) / 2; u = np.clip((bk - .45) / .55, 0, 1); v_ = np.clip((bk - .25) / .5, 0, 1); v_ = 1 - v_ * v_ * (3 - 2 * v_); zz = z - (.13 * v_ + .02 * (u * u * (3 - 2 * u))) * (1 - t) ** 1.5 + t * (.05 * (1 - bk) ** 3 - .03 * bk)      # 上緣：背後在袖子上緣的高度（微微下垂），往前襟斜著降下來；下擺背後長、前襟的角往上收
    k_ = len(P); rr = rr + (.03 if k_ == 0 else .014 if k_ == 1 else 0)                    # 上緣往外翻
    P.append([Vector((rr[j] * math.sin(ang[j]), yc - rr[j] * math.cos(ang[j]), zz[j])) for j in range(NA)]); Wt.append([spine_w(z)] * NA)
grid(P, Wt, lambda i, j: i < 2 or j < 2 or j >= NA - 3, False)
# ── 袖子 ──
for sd, S in ((1, 'L'), (-1, 'R')):
    A, El, Hd = B['J_Bip_%s_UpperArm' % S], B['J_Bip_%s_LowerArm' % S], B['J_Bip_%s_Hand' % S]; x0 = A.x + (El.x - A.x) * .6; x1 = Hd.x - sd * .012
    ts = [0, .03, .05, .13, .25, .38, .5, .62, .74, .84, .91, .95, 1]; add = np.interp(ts, [0, .05, .13, .3, .6, .84, .93, 1], [.05, .034, .04, .05, .045, .04, .013, .011]); NS = 16; P, Wt = [], []
    for t, ad in zip(ts, add):
        x = x0 + (x1 - x0) * t; u = (x - A.x) / (Hd.x - A.x); ax = A.lerp(Hd, u); s = V[(np.abs(V[:, 0] - x) < .02) & (V[:, 2] > 1.15)]; ra = float(np.hypot(s[:, 1] - ax.y, s[:, 2] - ax.z).max()) if len(s) else .04
        r = min(ra, .05) + ad; cz = ax.z - ad * .45; w = float(np.clip((abs(x) - (abs(El.x) - .03)) / .06, 0, 1)); w = w * w * (3 - 2 * w)
        P.append([Vector((x, ax.y + r * math.cos(q), cz + r * math.sin(q))) for q in np.linspace(0, 2 * math.pi, NS, endpoint=False)]); Wt.append([{'J_Bip_%s_UpperArm' % S: 1 - w, 'J_Bip_%s_LowerArm' % S: w}] * NS)
    grid(P, Wt, lambda i, j: i < 2, True)
me = bpy.data.meshes.new('Jacket'); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); jk = bpy.data.objects.new('Jacket', me); bpy.context.scene.collection.objects.link(jk)
src = next(m for m in body.data.materials if 'Body' in m.name)
for name, col, shade in (('Jacket_Out_CLOTH', BLACK, (.62, .62, .74)), ('Jacket_Trim_CLOTH', ORANGE, (.86, .62, .6)), ('Jacket_In_CLOTH', [v * f for v, f in zip(ORANGE, (.8, .72, .7))], (.8, .6, .6))):
    m = src.copy(); m.name = name; im = bpy.data.images.new(name + '_tex', 16, 16, alpha=True); px = np.ones((16, 16, 4), np.float32); px[..., :3] = col; img_set(im, px); im.pack(); set_mtoon_image(m, im)
    nd = m.node_tree.nodes.get('Mtoon1BaseColorTexture.Image')
    if nd: nd.image = im
    set_mtoon_color(m, (1, 1, 1), shade); me.materials.append(m)
for p, k in zip(me.polygons, fmat): p.material_index = k; p.use_smooth = True
uvl = me.uv_layers.new(name='UVMap')
for d in uvl.data: d.uv = (.5, .5)
for i, w in enumerate(wts):
    for n, x in w.items():
        if x > 1e-4: (jk.vertex_groups.get(n) or jk.vertex_groups.new(name=n)).add([i], x, 'REPLACE')
jk.parent = arm; md = jk.modifiers.new('Armature', 'ARMATURE'); md.object = arm; print('jacket verts', len(verts), 'faces', len(faces))
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'jacket_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
if SHOT:                                                           # 檢查圖：T 字站姿和手放下來
    render_eevee(700, 900, (.45, .5, .55)); views = (('f', (-.35, -1, .12)), ('s', (-1, -.25, .1)), ('b', (.45, 1, .15)))
    for tag, d in views: shot(SHOT + '-t' + tag + '.png', (0, 0, 1.0), d, 1.15, 700, 900)
    for S, th in (('L', 72), ('R', -72)):
        pb = arm.pose.bones['J_Bip_%s_UpperArm' % S]; M = pb.matrix.copy(); h = M.translation.copy(); pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(th), 4, 'Y') @ Matrix.Translation(-h) @ M
    bpy.context.view_layer.update()
    for tag, d in views: shot(SHOT + '-d' + tag + '.png', (0, 0, 1.0), d, 1.15, 700, 900)
