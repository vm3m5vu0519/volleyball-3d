# 把轉身設定圖（正面、背面）上「腿上的東西」（護膝、腿環、色帶）投影到身體貼圖的腿部（暫時版 2026-12-16）。
# 設定圖和模型的腿粗細、站姿不一樣，所以不是直接疊圖：每個高度都把「圖上那條腿的左右邊界」對到「模型那條腿的左右邊界」，
# 高度用腳底、膝蓋（護膝中心）、胯下三個點對齊。皮膚一律填模型原本的膚色，只把不是皮膚的顏色（黑、橙）畫上去。
#   blender -b --python tools/chara/vrm/legs_project.py -- <輸入.vrm> <正面去背圖.png> <背面去背圖.png> <輸出.vrm> [上限高度=0.76]
import bpy, sys, os, shutil, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, FR, BK, OUT = [os.path.abspath(v) for v in a[:4]]; ZMAX = float(a[4]) if len(a) > 4 else .76; ZMIN = .115
clear_scene(); arm, ms = import_vrm(SRC); body = next(o for o in ms if o.name == 'Body'); slot, mat = slot_of(body, 'Body_00_SKIN'); img = mat.node_tree.nodes['Mtoon1BaseColorTexture.Image'].image
tex = img_get(img); H, W = tex.shape[:2]; P, N, T, M = uv_gbuffer(body, slot, W, H); mw = body.matrix_world; V = np.array([mw @ v.co for v in body.data.vertices], np.float32)
KNEE = float((arm.matrix_world @ arm.data.bones['J_Bip_L_LowerLeg'].head_local).z); NZB = 240; zb = np.linspace(0, 1.0, NZB + 1)
span = np.zeros((2, NZB, 2), np.float32); inner = np.full(NZB, 1.0)                      # 模型：每個高度、每條腿的左右邊界（0＝+X 那條）
for i in range(NZB):
    s = V[(V[:, 2] >= zb[i] - .01) & (V[:, 2] < zb[i + 1] + .01) & (np.abs(V[:, 0]) < .3)]
    for k, sg in ((0, 1), (1, -1)):
        x = s[s[:, 0] * sg > 0, 0]
        if len(x): span[k, i] = (x.min(), x.max())
    if len(s): inner[i] = np.abs(s[:, 0]).min()
gap = np.nonzero((inner > .006) & (zb[:-1] > .3))[0]; ZC = float(zb[gap.max() + 1]); print('model crotch z', round(ZC, 3), 'knee', round(KNEE, 3))
def view(path):
    im = bpy.data.images.load(path); px = img_get(im)[::-1]; h, w = px.shape[:2]; al = px[..., 3] > .5; rows = np.nonzero(al.any(1))[0]; yb = int(rows.max()); cx = float(np.nonzero(al[rows.min():rows.min() + h // 8].any(0))[0].mean())   # 中心＝頭的中間
    runs = np.full((h, 2, 2), -1, np.int32)                                              # 每一列：畫面左、右兩條腿的邊界
    for y in range(h):
        d = np.diff(np.concatenate([[0], al[y].astype(np.int8), [0]])); st = np.nonzero(d == 1)[0]; en = np.nonzero(d == -1)[0] - 1; rr = [(s_, e_) for s_, e_ in zip(st, en) if e_ - s_ >= 4]
        L = [r for r in rr if (r[0] + r[1]) / 2 < cx and r[1] < cx + 3]; R = [r for r in rr if (r[0] + r[1]) / 2 >= cx and r[0] > cx - 3]
        if L and R: runs[y, 0] = max(L, key=lambda r: r[1]); runs[y, 1] = min(R, key=lambda r: r[0])
    ok = runs[:, 0, 0] >= 0; ys = np.nonzero(ok)[0]; top = yb
    sm_ = runs.astype(np.float32).copy()                                                  # 邊界沿高度平均一下，不然每一列各跳各的會變鋸齒
    for y in ys:
        nb = [q for q in range(y - 4, y + 5) if 0 <= q < h and ok[q]]; sm_[y] = runs[nb].mean(0)
    runs = np.where(ok[:, None, None], np.round(sm_), -1).astype(np.int32)
    for y in range(yb, 0, -1):                                                            # 胯下＝從腳往上，兩條腿第一次連在一起的那一列
        if ok[y]: top = y
        elif y < yb - h * .2: break
    yc = top; lum = px[..., :3].mean(2); dark = np.array([(lum[y, runs[y, 0, 0]:runs[y, 0, 1] + 1] < .3).mean() if ok[y] else 0 for y in range(h)]); cand = np.nonzero((dark > .6) & (np.arange(h) > yc + (yb - yc) * .25) & (np.arange(h) < yb - (yb - yc) * .25))[0]
    yk = float(cand.mean()) if len(cand) else (yc + yb) / 2; print(os.path.basename(path), 'foot', yb, 'knee', round(yk), 'crotch', yc, 'centre', round(cx)); return px, runs, (yb, yk, yc)
SK = np.median(tex[M & (tex[..., 0] > .9) & (tex[..., 1] > .85)][:, :3], 0); out = tex.copy(); cnt = 0
for path, front in ((FR, True), (BK, False)):
    px, runs, (yb, yk, yc) = view(path); h, w = px.shape[:2]
    sel = M & (P[..., 2] > ZMIN) & (P[..., 2] < min(ZMAX, ZC - .01)) & (np.abs(P[..., 0]) < .3) & ((N[..., 1] < 0) == front); ty, tx = np.nonzero(sel); z = P[ty, tx, 2]; x = P[ty, tx, 0]
    y = np.interp(z, [0, KNEE, ZC], [yb, yk, yc]); yi = np.clip(np.round(y).astype(int), 0, h - 1); k = (x < 0).astype(int); zi = np.clip((z * NZB).astype(int), 0, NZB - 1); x0 = span[k, zi, 0]; x1 = span[k, zi, 1]; t = np.clip((x - x0) / np.maximum(x1 - x0, 1e-5), 0, 1)
    side = np.where(front, 1 - k, k); t = np.where(front, t, 1 - t); u0 = runs[yi, side, 0]; u1 = runs[yi, side, 1]; good = u0 >= 0; u = np.clip(np.round(u0 + (.09 + .82 * t) * (u1 - u0)).astype(int), 0, w - 1)
    c = px[yi, u, :3]; skin = (c.max(1) > .8) & (c.max(1) - c.min(1) < .3); col = np.where((skin | ~good)[:, None], SK[None, :], c); out[ty, tx, :3] = col; cnt += len(ty)
img_set(img, dilate(out, M | True, 0) if False else out); print('texels painted', cnt)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'legs_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
