# 幫角色加一件「滑落、掛在手肘上的外套」（暫時版 2026-12-16，第三版）。
# 形狀是自己算的，而且是在「手放下來」的姿勢裡做的（那個姿勢外套的樣子最自然），做完再反推回 T 字站姿接到骨架上：
#   身體那一段：上面包住兩隻手肘和背（一條連續的橙色翻領從左手肘經背後到右手肘），往下收回身體後面垂到短褲下緣，前面敞開
#   袖子：從手肘到手腕的管子，前臂蓬、袖口收緊
#   權重：身體段照高度分給髖／脊椎／胸，靠近手肘的部分分給上臂（手舉起來時領口會被拉上去，像布被扯著）
#   blender -b --python tools/chara/vrm/jacket.py -- <輸入.vrm> <輸出.vrm> [檢查圖的檔名開頭]
import bpy, sys, os, shutil, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1]); SHOT = os.path.abspath(a[2]) if len(a) > 2 else None
E = os.environ.get; BLACK = [float(v) for v in E('JK_OUT', '0.10,0.10,0.115').split(',')]; ORANGE = [float(v) for v in E('JK_IN', '0.94,0.45,0.17').split(',')]
ZT, ZH, GAP, DOWN = float(E('JK_TOP', 1.165)), float(E('JK_HEM', .80)), math.radians(float(E('JK_GAP', 56))), float(E('JK_DOWN', 72))
clear_scene(); arm, ms = import_vrm(SRC); body = next(o for o in ms if o.name == 'Body')
def pose(deg):
    for S, sg in (('L', 1), ('R', -1)):
        pb = arm.pose.bones['J_Bip_%s_UpperArm' % S]; pb.matrix_basis = Matrix(); bpy.context.view_layer.update()
        M = pb.matrix.copy(); h = M.translation.copy(); pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(sg * deg), 4, 'Y') @ Matrix.Translation(-h) @ M
    bpy.context.view_layer.update()
pose(DOWN); dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); em = ev.to_mesh(); mw = ev.matrix_world
V = np.array([mw @ v.co for v in em.vertices], np.float32); gname = {g.index: g.name for g in body.vertex_groups}
ARMK = ('UpperArm', 'LowerArm', 'Hand', 'Index', 'Little', 'Middle', 'Ring', 'Thumb'); armw = np.array([sum(g.weight for g in v.groups if any(k in gname[g.group] for k in ARMK)) for v in body.data.vertices], np.float32)
ev.to_mesh_clear(); B = {pb.name: arm.matrix_world @ pb.head for pb in arm.pose.bones}; SK = {pb.name: pb.matrix @ pb.bone.matrix_local.inverted() for pb in arm.pose.bones}
verts, faces, fmat, wts = [], [], [], []                         # fmat：0 黑外層、1 橙邊、2 內裡
sm = lambda x: float(np.clip(x, 0, 1)) ** 2 * (3 - 2 * float(np.clip(x, 0, 1)))
def grid(P, Wt, orange_out, close_u):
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
# ── 身體那一段（在手放下的姿勢裡量輪廓）──
NZ, NA, NB = 16, 40, 36; zs = np.concatenate([[ZT, ZT - .028], np.linspace(ZT - .056, ZH, NZ - 2)]); ang = np.linspace(GAP, 2 * math.pi - GAP, NA); prev = None; P, Wt = [], []
spine = [(n, B[n].z) for n in ('J_Bip_C_Hips', 'J_Bip_C_Spine', 'J_Bip_C_Chest', 'J_Bip_C_UpperChest')]; ELZ = B['J_Bip_L_LowerArm'].z
def spine_w(z):
    if z <= spine[0][1]: return {spine[0][0]: 1.0}
    for (n0, z0), (n1, z1) in zip(spine, spine[1:]):
        if z <= z1: t = (z - z0) / (z1 - z0); return {n0: 1 - t, n1: t}
    return {spine[-1][0]: 1.0}
def ring(s, yc):
    th = np.arctan2(s[:, 0], -(s[:, 1] - yc)) % (2 * math.pi); r = np.hypot(s[:, 0], s[:, 1] - yc); rb = np.zeros(NB); k = (th / (2 * math.pi) * NB).astype(int) % NB
    for b in range(NB):
        m = (k == b) | (k == (b - 1) % NB) | (k == (b + 1) % NB); rb[b] = r[m].max() if m.any() else 0
    rb = np.where(rb > 0, rb, rb.max()); rb = (np.roll(rb, 2) + np.roll(rb, 1) + 2 * rb + np.roll(rb, -1) + np.roll(rb, -2)) / 6
    return np.interp(ang, (np.arange(NB + 1) + .5) / NB * 2 * math.pi, np.append(rb, rb[0]), period=2 * math.pi)
for i, z in enumerate(zs):
    sl = np.abs(V[:, 2] - z) < .025; tor = V[sl & (armw < .5)]; yc = float(tor[:, 1].mean()); t = (ZT - z) / (ZT - ZH)
    rt = ring(tor, yc) + .03 + .02 * t ** 1.3
    if prev is not None: rt = np.maximum(rt, prev[0] * .995); yc = prev[1] * .7 + yc * .3
    prev = (rt, yc); m = sm((z - (ELZ - .10)) / .10); rr = rt + (np.maximum(ring(V[sl], yc) + .035, rt) - rt) * m    # 手肘高度以上把手臂也包進去
    rr = rr + (.03 if i == 0 else .013 if i == 1 else 0)                                                              # 上緣往外翻
    bk = (1 - np.cos(ang)) / 2; zz = z - .025 * np.clip((bk - .5) / .5, 0, 1) ** 2 * (1 - t) ** 1.5 + t * (.05 * (1 - bk) ** 3 - .03 * bk)
    row, wr = [], []
    for j in range(NA):
        p = Vector((rr[j] * math.sin(ang[j]), yc - rr[j] * math.cos(ang[j]), zz[j])); wa = .85 * sm((z - (ELZ - .12)) / .12) * sm((abs(p.x) - .10) / .07); w = {k: v * (1 - wa) for k, v in spine_w(z).items()}
        if wa > 0: w['J_Bip_%s_UpperArm' % ('L' if p.x > 0 else 'R')] = wa
        row.append(p); wr.append(w)
    P.append(row); Wt.append(wr)
grid(P, Wt, lambda i, j: i < 2 or j < 2 or j >= NA - 3, False)
# ── 袖子（手肘上面一點到手腕）──
for S in 'LR':
    A, El, Hd = B['J_Bip_%s_UpperArm' % S], B['J_Bip_%s_LowerArm' % S], B['J_Bip_%s_Hand' % S]; L = (Hd - A).length; d = (Hd - A) / L; e1 = Vector((0, 1, 0)); e2 = d.cross(e1).normalized(); ue = (El - A).length / L
    side = V[(armw > .5) & ((V[:, 0] > 0) == (A.x > 0))]; rel = side - np.array(A); uu = rel @ np.array(d) / L; dist = np.linalg.norm(rel - np.outer(uu * L, np.array(d)), axis=1)
    us = np.linspace(ue - .09, .975, 12); add = np.interp(us, [ue - .09, ue, ue + .2, .86, .93, .975], [.03, .036, .042, .038, .013, .011]); NS = 16; P, Wt = [], []
    for u, ad in zip(us, add):
        m = np.abs(uu - u) < .04; r = min(float(dist[m].max()) if m.any() else .04, .05) + ad; c = A + d * (u * L) + Vector((0, 0, -ad * .3)); w = sm((u - (ue - .06)) / .12)
        P.append([c + e1 * (r * math.cos(q)) + e2 * (r * math.sin(q)) for q in np.linspace(0, 2 * math.pi, NS, endpoint=False)]); Wt.append([{'J_Bip_%s_UpperArm' % S: 1 - w, 'J_Bip_%s_LowerArm' % S: w}] * NS)
    grid(P, Wt, lambda i, j: False, True)
# ── 反推回 T 字站姿 ──
aw = arm.matrix_world; awi = aw.inverted(); rest = []
for p, w in zip(verts, wts):
    M = Matrix(((0,) * 4,) * 4); tot = sum(w.values())
    for n, x in w.items(): M = M + SK[n] * (x / tot)
    rest.append(aw @ (M.inverted() @ (awi @ p)))
pose(0)
for pb in arm.pose.bones: pb.matrix_basis = Matrix()
bpy.context.view_layer.update()
me = bpy.data.meshes.new('Jacket'); me.from_pydata([tuple(v) for v in rest], [], faces); me.update(); jk = bpy.data.objects.new('Jacket', me); bpy.context.scene.collection.objects.link(jk)
src = next(m for m in body.data.materials if 'Body' in m.name)
for name, col, shade in (('Jacket_Out_CLOTH', BLACK, (.62, .62, .74)), ('Jacket_Trim_CLOTH', ORANGE, (.86, .62, .6)), ('Jacket_In_CLOTH', [v * f for v, f in zip(ORANGE, (.8, .72, .7))], (.8, .6, .6))):
    m = src.copy(); m.name = name; im = bpy.data.images.new(name + '_tex', 16, 16, alpha=True); px = np.ones((16, 16, 4), np.float32); px[..., :3] = col; img_set(im, px); im.pack(); set_mtoon_image(m, im)
    nd = m.node_tree.nodes.get('Mtoon1BaseColorTexture.Image')
    if nd: nd.image = im
    set_mtoon_color(m, (1, 1, 1), shade); me.materials.append(m)
for p, k in zip(me.polygons, fmat): p.material_index = k; p.use_smooth = True
uvl = me.uv_layers.new(name='UVMap')
for d_ in uvl.data: d_.uv = (.5, .5)
for i, w in enumerate(wts):
    tot = sum(w.values())
    for n, x in w.items():
        if x > 1e-4: (jk.vertex_groups.get(n) or jk.vertex_groups.new(name=n)).add([i], x / tot, 'REPLACE')
jk.parent = arm; md = jk.modifiers.new('Armature', 'ARMATURE'); md.object = arm; print('jacket verts', len(verts), 'faces', len(faces))
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'jacket_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
if SHOT:                                                           # 檢查圖：手放下、手舉高
    render_eevee(700, 900, (.45, .5, .55)); views = (('f', (-.35, -1, .12)), ('s', (-1, -.25, .1)), ('b', (.45, 1, .15)))
    for nm, deg in (('d', DOWN), ('u', -55)):
        pose(deg)
        for tag, dr in views: shot(SHOT + '-' + nm + tag + '.png', (0, 0, 1.05), dr, 1.25, 700, 900)
