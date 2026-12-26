# 轉圈影片的一致程度：各角度的輪廓能不能由同一個立體形狀產生（分數＝模型怎麼貼都很難超過的上限）
# 用法：python tools/chara/three/video_score.py <video_sheets.py 的輸出資料夾> [幾輪，預設 8]
#   做法：16 張輪廓一起削出一個立體，再投影回每個角度算重疊，同時微調每張的角度和縮放。約 3～8 分鐘
#   參考：嵐第一支影片 0.909。挑影片先看這個分數，低於 0.95 就不可能貼到 95%
import sys, os, time, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fitlib import *
from scipy.optimize import minimize
REF = sys.argv[1]; RN = int(sys.argv[2]) if len(sys.argv) > 2 else 8; A, M = masks(REF, os.path.join(REF, 'masks.npz')); n = len(A)
ys = np.where(M[0].any(1))[0]; xs = np.where(M[0].any(0))[0]; K = (ys[-1] - ys[0]) / 716.   # 第一張量出縮放：人物高約 716
C = np.array([[a, K, (xs[0] + xs[-1]) / 2 - W / 2, (ys[0] + ys[-1]) / 2 - H / 2] for a in A], float); C[:, 2] = np.median([(lambda q: (q[0] + q[-1]) / 2 - W / 2)(np.where(m[H // 2:].any(0))[0]) for m in M])
s = 4.; g = np.stack(np.meshgrid(np.arange(-210, 211, s), np.arange(0, 752, s), np.arange(-210, 190, s), indexing='ij'), -1).reshape(-1, 3)
def inside(i, c, pts): uv, _ = project(pts, [*c, .3, 0]); q = np.round(uv).astype(int); ok = (q[:, 0] >= 0) & (q[:, 0] < W) & (q[:, 1] >= 0) & (q[:, 1] < H); r = np.zeros(len(pts), bool); r[ok] = M[i][q[ok, 1], q[ok, 0]]; return r
small = [m[::3, ::3][:H // 3, :W // 3] for m in M]; val = lambda i, c, pts: iou(splat(project(pts, [*c, .3, 0])[0], 3), small[i])
def tune(i, c, pts): S = np.array([[0, 0, 0, 0], [5, 0, 0, 0], [0, .02, 0, 0], [0, 0, 6, 0], [0, 0, 0, 6]]) + c; return minimize(lambda c: 1 - val(i, c, pts), c, method='Nelder-Mead', options=dict(initial_simplex=S, maxiter=45)).x
best = (0,); t = time.time()
for r in range(RN + 1):
    N = sum(inside(i, C[i], g).astype(int) for i in range(n)); out = []
    for miss in range(4): h = g[N >= n - miss]; v = [val(i, C[i], h) for i in range(n)] if len(h) else [0]; out.append((float(np.mean(v)), v))
    k = int(np.argmax([o[0] for o in out])); print(r, round(out[k][0], 4), '容許', k, '張不符', round(time.time() - t), '秒', flush=True)
    if out[k][0] > best[0]: best = (out[k][0], k, C.copy(), out[k][1])
    h = g[N >= n - k - (r < RN // 2)]; h = h[np.random.default_rng(r).permutation(len(h))[:60000]]
    if r < RN: C = np.array([tune(i, C[i], h) for i in range(n)])
print(f'上限 {best[0]:.4f}', ' '.join(f'{a}:{v:.3f}' for a, v in zip(A, best[3]))); print('實際角度', np.round(best[2][:, 0]).astype(int).tolist()); np.save(os.path.join(REF, 'cam_hull.npy'), best[2])
