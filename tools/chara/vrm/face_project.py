# 臉用畫的貼上去（暫時版 2026-12-16）：把一張「沒有頭髮的臉」的圖，照它的角度投影到模型的臉上，烤進臉部皮膚的貼圖；
# 原本 3D 的眼白、虹膜、高光、眼線、睫毛、眉毛拿掉，眼眶補平，眼睛直接是圖上畫的。
#   blender -b --python tools/chara/vrm/face_project.py -- <輸入.vrm> <臉圖.png> <輸出.vrm> <標記.json> [貼圖大小=2048] [睜眼層.png] [閉眼層.png] [眉毛層.png]
# 有給最後那張圖時，會多做一層只有眼睛眉毛的薄片（材質名含 EyeThrough），顯示端把它往鏡頭推近一點，眼睛就會透過瀏海看得到。
# 標記.json：圖上的幾個點（像素，原點在左上）：{"eyeR":[x,y],"eyeL":[x,y],"mouth":[x,y],"chin":[x,y],"top":[x,y]}（R/L 是角色自己的右、左）
import bpy, bmesh, sys, os, json, shutil, math, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, IMG, OUT, LMK = [os.path.abspath(p) for p in a[:4]]; TS = int(a[4]) if len(a) > 4 else 2048; FEAT = os.path.abspath(a[5]) if len(a) > 5 else None; FEAT2 = os.path.abspath(a[6]) if len(a) > 6 else None; FEAT3 = os.path.abspath(a[7]) if len(a) > 7 else None
lm = json.load(open(LMK, encoding='utf8'))
clear_scene(); arm, ms = import_vrm(SRC); face = next(o for o in ms if 'face' in o.name.lower()); me = face.data; mw = face.matrix_world
slot = {m.name: i for i, m in enumerate(me.materials)}; key = lambda k: next(i for n, i in slot.items() if k in n)
SK = key('Face_00_SKIN')
def mat_center(k, side=0):
    pts = [mw @ me.vertices[v].co for p in me.polygons if p.material_index == key(k) for v in p.vertices]
    if side: pts = [p for p in pts if p.x * side > 0]
    return sum(pts, Vector()) / len(pts)
# 模型上的對應點（VRM 匯入後角色面向 -Y；角色的左手邊是 +X）
skin = [mw @ me.vertices[v].co for p in me.polygons if p.material_index == SK for v in p.vertices]
M3 = {'eyeL': mat_center('EyeIris', +1), 'eyeR': mat_center('EyeIris', -1), 'mouth': mat_center('FaceMouth'),
      'chin': min((p for p in skin if abs(p.x) < .01), key=lambda p: p.z), 'top': max(skin, key=lambda p: p.z)}
M3['mouth'] = Vector((0, min(p.y for p in skin if abs(p.z - M3['mouth'].z) < .004 and abs(p.x) < .01), M3['mouth'].z))     # 嘴用嘴唇表面那一點
print('mesh landmarks', {k: [round(c, 3) for c in v] for k, v in M3.items()})

# 1. 求相機：圖上的點 = s * (R @ 模型點 的 x、z) + t（正投影），用最小平方找 轉頭、抬頭、歪頭、大小、位置
im = bpy.data.images.load(IMG); IW, IH = im.size; ipx = img_get(im)                                 # 第 0 列是下緣
ks = [k for k in M3 if k in lm]; WT = np.array([{'eyeL': 4, 'eyeR': 4, 'mouth': 3}.get(k, 1) for k in ks], float)[:, None]; X = np.array([M3[k] for k in ks], float); U = np.array([[lm[k][0], IH - lm[k][1]] for k in ks], float)
def rot(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    Rz = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]); Ry = np.array([[cr, 0, sr], [0, 1, 0], [-sr, 0, cr]])
    return Ry @ Rx @ Rz                                                                              # 先繞直立軸轉頭，再抬頭，最後在畫面上歪頭
def fit(R):
    Q = (X @ R.T)[:, [0, 2]]; qc, uc = (Q * WT).sum(0) / WT.sum(), (U * WT).sum(0) / WT.sum(); s = (WT * (Q - qc) * (U - uc)).sum() / (WT * (Q - qc) ** 2).sum(); t = uc - s * qc
    return s, t, float((WT * ((Q * s + t) - U) ** 2).sum() / WT.sum() * len(ks))
best = None
for yaw in np.radians(np.arange(-45, 46, 2)):
    for pitch in np.radians(np.arange(-30, 31, 2)):
        for roll in np.radians(np.arange(-40, 41, 1)):
            R = rot(yaw, pitch, roll); s, t, e = fit(R)
            if s > 0 and (best is None or e < best[0]): best = (e, yaw, pitch, roll, s, t, R)
e, yaw, pitch, roll, s, t, R = best
print('camera yaw %.0f pitch %.0f roll %.0f scale %.0f err %.1fpx' % (math.degrees(yaw), math.degrees(pitch), math.degrees(roll), s, math.sqrt(e / len(ks))))

# 1b. 最後在圖上做一次仿射修正，讓兩眼和嘴剛好落在模型的眼睛和嘴的位置（補畫出來的那隻眼睛位置不一定準，不修會一高一低）
k3 = [k for k in ('eyeL', 'eyeR', 'mouth') if k in lm]
q3 = np.array([np.append((np.array(M3[k]) @ R.T)[[0, 2]] * s + t, 1) for k in k3]); u3 = np.array([[lm[k][0], IH - lm[k][1]] for k in k3], float)
AF = np.linalg.solve(q3, u3).T if len(k3) == 3 else np.array([[1, 0, 0], [0, 1, 0.]])                # 2x3：投影座標 → 圖上的座標
print('affine', AF.round(3).tolist())

# 2. 拿掉 3D 的眼睛零件，眼眶補平（新的面沿用眼眶邊緣原本的 UV，所以會畫在皮膚貼圖的眼眶空白處）
drop = {i for n, i in slot.items() if any(k in n for k in ('EyeWhite', 'EyeIris', 'EyeHighlight', 'EyeExtra', 'FaceEyeline', 'FaceEyelash', 'FaceBrow'))}
bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in drop], context='FACES')
bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
vuv = {}
for f in bm.faces:
    if f.material_index == SK:
        for l in f.loops: vuv[l.vert.index] = l[uvl].uv.copy()
be = [ed for ed in bm.edges if ed.is_boundary and all(v.index in vuv for v in ed.verts)]
eye_z = (M3['eyeL'].z + M3['eyeR'].z) / 2
be = [ed for ed in be if all(abs((mw @ v.co).z - eye_z) < .03 and abs((mw @ v.co).x) > .012 and (mw @ v.co).y < 0.02 for v in ed.verts)]     # 只補眼眶那兩圈
r = bmesh.ops.holes_fill(bm, edges=be, sides=0); nf = r['faces']
for f in nf:
    f.material_index = SK; f.smooth = True
    for l in f.loops: l[uvl].uv = vuv[l.vert.index]
bmesh.ops.triangulate(bm, faces=nf); bm.to_mesh(me); bm.free(); me.update()
print('eye parts removed, hole faces', len(nf))

# 3. 烤進皮膚貼圖：每個像素找到它在模型上的位置，投影回圖上取色；面向相機的才取，其餘保留底色
P, N, T_, M = uv_gbuffer(face, SK, TS, TS)
view = R.T @ np.array([0, -1, 0.0])                                                                  # 相機看過去的反方向（從臉指向相機）
Q = (P.reshape(-1, 3).astype(float) @ R.T)[:, [0, 2]] * s + t; Q = np.c_[Q, np.ones(len(Q))] @ AF.T; qx, qy = Q[:, 0].reshape(TS, TS), Q[:, 1].reshape(TS, TS)
nn = N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-6); facing = (nn @ view)
x0 = np.clip(np.floor(qx).astype(int), 0, IW - 2); y0 = np.clip(np.floor(qy).astype(int), 0, IH - 2); fx = np.clip(qx - x0, 0, 1)[..., None]; fy = np.clip(qy - y0, 0, 1)[..., None]
smp = (ipx[y0, x0] * (1 - fx) + ipx[y0, x0 + 1] * fx) * (1 - fy) + (ipx[y0 + 1, x0] * (1 - fx) + ipx[y0 + 1, x0 + 1] * fx) * fy
inside = (qx > 1) & (qx < IW - 2) & (qy > 1) & (qy < IH - 2)
w = np.clip((facing - .15) / .35, 0, 1) * np.clip(smp[..., 3], 0, 1) * inside * M                                # 太斜的地方漸漸淡出
mat = me.materials[SK]; old = main_image(mat); base = img_get(old); sk = np.median(smp[w > .97][:, :3], axis=0) if (w > .97).any() else base[..., :3].reshape(-1, 3).mean(0)
tex = np.zeros((TS, TS, 4), np.float32); tex[..., :3] = sk; tex[..., 3] = 1
tex[..., :3] = tex[..., :3] * (1 - w[..., None]) + smp[..., :3] * w[..., None]
new = bpy.data.images.new('haru_face_painted', TS, TS, alpha=True); img_set(new, tex); new.pack(); set_mtoon_image(mat, new)
dbg = os.path.splitext(OUT)[0].replace('.vrm', '') + '-facetex.png'; cp = new.copy(); cp.filepath_raw = dbg; cp.file_format = 'PNG'; cp.save()
print('baked', round(float((w > .5).mean()), 3), 'skin', sk.round(3), 'dbg', dbg)
# 3b. 眼睛做成薄片：眼睛附近的臉皮複製一層、往外推一點點，貼只有眼睛眉毛的透明圖（顯示端可以讓它透過瀏海）。
#     有閉眼層時再複製一層貼閉眼的圖，平常上下壓扁成一條線（看不到）；眨眼的形狀鍵把兩層互換（睜眼層壓扁、閉眼層展開）。
def eye_layer(path, name):
    fpx = img_get(bpy.data.images.load(path))
    fa = ((fpx[y0, x0, 3:] * (1 - fx) + fpx[y0, x0 + 1, 3:] * fx) * (1 - fy) + (fpx[y0 + 1, x0, 3:] * (1 - fx) + fpx[y0 + 1, x0 + 1, 3:] * fx) * fy)[..., 0]
    fc = (fpx[y0, x0, :3] * (1 - fx) + fpx[y0, x0 + 1, :3] * fx) * (1 - fy) + (fpx[y0 + 1, x0, :3] * (1 - fx) + fpx[y0 + 1, x0 + 1, :3] * fx) * fy
    t2 = np.zeros((TS, TS, 4), np.float32); t2[..., :3] = np.where(fa[..., None] > .02, fc / np.maximum(fa[..., None], .02), tex[..., :3]).clip(0, 1)
    t2[..., 3] = np.clip(fa, 0, 1) * np.clip((facing - .15) / .35, 0, 1) * inside * M
    i2 = bpy.data.images.new(name, TS, TS, alpha=True); img_set(i2, t2); i2.pack()
    m2 = mat.copy(); m2.name = 'F00_000_00_%s_00_FACE' % name; set_mtoon_image(m2, i2); m2.vrm_addon_extension.mtoon1.alpha_mode = 'BLEND'
    me.materials.append(m2); S2 = len(me.materials) - 1
    bm = bmesh.new(); bm.from_mesh(me)
    def near_eye(f):
        c = mw @ f.calc_center_median(); return f.material_index == SK and c.y < -.03 and .008 < abs(c.x) < .085 and eye_z - .028 < c.z < eye_z + .045
    r = bmesh.ops.duplicate(bm, geom=[f for f in bm.faces if near_eye(f)])
    nfs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]; nvs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for f in nfs: f.material_index = S2
    bm.verts.index_update(); idx = [v.index for v in nvs]; bm.to_mesh(me); bm.free(); me.update()
    kbs = me.shape_keys.key_blocks if me.shape_keys else []
    for i in idx:                                                # 往外推 0.4 公釐，每個形狀鍵都要推
        d = me.vertices[i].normal * .0004; me.vertices[i].co += d
        for kb in kbs: kb.data[i].co += d
    print('eye layer', name, 'faces', len(nfs)); return idx
if FEAT:
    open_idx = eye_layer(FEAT, 'EyeThrough')
if FEAT3: eye_layer(FEAT3, 'EyeThroughBrow')
if FEAT and FEAT2:
    close_idx = eye_layer(FEAT2, 'EyeThroughClose'); kbs = me.shape_keys.key_blocks; basis = kbs[0]; inv = mw.inverted()
    def hide(co):                                                # 壓扁到閉眼那條線的高度（面積變零就看不到）；中間過程像眼皮蓋下來，不會整隻眼睛縮小
        w = mw @ co; return inv @ Vector((w.x, w.y, eye_z - .002))
    rest = {i: basis.data[i].co.copy() for i in close_idx}
    for i in close_idx:                                          # 閉眼層平常縮成一點
        h = hide(rest[i]); me.vertices[i].co = h
        for kb in kbs: kb.data[i].co = h
    n = 0
    for kb in kbs[1:]:
        if 'EYE_Close' not in kb.name: continue
        side = 1 if kb.name.endswith('_L') else -1 if kb.name.endswith('_R') else 0          # 角色的左邊是 +X
        for i in range(len(me.vertices)): kb.data[i].co = basis.data[i].co.copy()            # 眨眼不再變形臉皮，只換層
        on = lambda co: side == 0 or (mw @ co).x * side > 0
        for i in close_idx:
            if on(rest[i]): kb.data[i].co = rest[i]
        for i in open_idx:
            if on(basis.data[i].co): kb.data[i].co = hide(basis.data[i].co)
        n += 1; print('blink key', kb.name)
    me.update(); print('blink keys', n)
    nb = 0
    for g in arm.data.vrm_addon_extension.vrm0.blend_shape_master.blend_shape_groups:      # 眨眼設成「只有開和關」，照規格的顯示端就不會停在中間
        if g.preset_name.startswith('blink'): g.is_binary = True; nb += 1
    print('binary blink groups', nb)

# 4. 身體的膚色跟著臉：身體貼圖上接近原本膚色的像素，整批移到臉的膚色（衣服的顏色離得遠，不會動到）
for o in ms:
    for m in o.data.materials:
        if m and 'Body_00_SKIN' in m.name:
            nd = m.node_tree.nodes.get('Mtoon1BaseColorTexture.Image'); bi = nd.image if nd and nd.image else main_image(m); b = img_get(bi); rgb = b[..., :3]; r_, g_, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]   # 要改的是受光面那張，陰影那張不動
            cand = (r_ > .8) & (r_ >= g_) & (g_ > b_) & (r_ - b_ < .35) & (r_ - b_ > .03)
            if cand.sum() < 1000: continue
            bs = np.median(rgb[cand], axis=0)
            # 膚色的範圍放寬到「偏暖、不太鮮豔」的全部（含烤進去的陰影），壓成臉的膚色、只留一點點明暗
            sel = (r_ > .55) & (r_ >= g_) & (g_ >= b_) & (r_ - b_ > .03) & (r_ - b_ < .5) & (g_ - b_ < .22)
            wb = sel.astype(np.float32)
            wb = (wb + np.roll(wb, 1, 0) + np.roll(wb, -1, 0) + np.roll(wb, 1, 1) + np.roll(wb, -1, 1))[..., None] / 5; rel = np.clip(rgb.mean(2, keepdims=True) / bs.mean(), .0, 1.0)
            flat = sk * (1 - .12 * (1 - rel))
            b[..., :3] = np.clip(rgb * (1 - wb) + flat * wb, 0, 1); img_set(bi, b); print('body skin', bs.round(3), '->', np.round(sk, 3), 'pixels', round(float((wb > .5).mean()), 3))
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'face_project_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
