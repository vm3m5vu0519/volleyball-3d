# 影片的真正上限：不管模型怎麼做，一個不會變形的立體最多能跟這 16 個角度重疊多少
# 用法：python tools/chara/three/ceiling.py <角度圖資料夾（有 masks.npz）> [鏡頭 json：fit.py 的 report.json 或 .npy] [方塊大小，預設 2.5]
#   做法：先放所有角度都同意的小方塊，再一批一批加「加了總分會變高」的方塊、拿掉「拿了會變高」的，鏡頭同時微調。跟 video_score.py 比，這裡不靠點陣補洞，低估少很多
import sys, os, json, time, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fitlib import *
from scipy.optimize import minimize
REF = sys.argv[1]; CAM = sys.argv[2]; s = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
A, M = masks(REF, os.path.join(REF, 'masks.npz')); n = len(A); rng = np.random.default_rng(0); t0 = time.time()
C = np.load(CAM)[:, :4] if CAM.endswith('.npy') else np.array(json.load(open(CAM, encoding='utf-8'))['鏡頭和姿勢'], float)[:, :4]
g = np.stack(np.meshgrid(np.arange(-215, 216, s), np.arange(-6, 760, s), np.arange(-220, 150, s), indexing='ij'), -1).reshape(-1, 3).astype(np.float32)
f = 2; h, w = H // f, W // f; SM = np.array([m[::f, ::f][:h, :w] for m in M])
def pix(c, p): uv, _ = project(p, [*c, .3, 0]); q = np.round(uv / f).astype(int); ok = (q[:, 0] >= 0) & (q[:, 0] < w) & (q[:, 1] >= 0) & (q[:, 1] < h); return np.where(ok, q[:, 1] * w + q[:, 0], h * w)
def build(C, rounds=60):
    S = np.concatenate([SM.reshape(n, -1), np.zeros((n, 1), bool)], 1); L = np.array([pix(C[i], g) for i in range(n)]); N = sum(S[i][L[i]].astype(np.int8) for i in range(n)); k = N >= n - 6; L = L[:, k]; N = N[k]; on = N == n
    area = S.sum(1)[:, None]
    for r in range(rounds):
        cnt = np.array([np.bincount(L[i][on], minlength=h * w + 1) for i in range(n)])
        gain = np.zeros(L.shape[1], np.float32); loss = np.zeros(L.shape[1], np.float32)
        for i in range(n):
            c = cnt[i][L[i]]; sg = np.where(S[i][L[i]], 1., -1.) / area[i, 0]; gain += np.where(c == 0, sg, 0); loss += np.where(c == 1, sg, 0)
        add = ~on & (gain > 0) & (rng.random(len(on)) < .12); rem = on & (loss < 0) & (rng.random(len(on)) < .3)
        if not add.any() and not rem.any(): break
        on = (on | add) & ~rem
    cnt = np.array([np.bincount(L[i][on], minlength=h * w + 1) > 0 for i in range(n)])[:, :-1].reshape(n, h, w); return g[k][on], np.array([iou(nd.binary_closing(cnt[i]), SM[i]) for i in range(n)])
best = 0
for r in range(5):
    p, v = build(C); print(r, round(v.mean(), 4), '最低', round(v.min(), 3), len(p), round(time.time() - t0), '秒', flush=True)
    if v.mean() > best: best, B = v.mean(), v; BC = C.copy()
    q = p[rng.permutation(len(p))[:120000]]
    for i in range(n):
        def e(c): x = np.zeros(h * w + 1, bool); x[pix(c, q)] = True; return 1 - iou(nd.binary_closing(x[:-1].reshape(h, w)), SM[i])
        C[i] = minimize(e, C[i], method='Nelder-Mead', options=dict(initial_simplex=C[i] + np.vstack([np.zeros(4), np.diag([3, .01, 3, 3])]), maxiter=50)).x
print(f'任何形狀的上限 {best:.4f}', dict(zip(A, B.round(3).tolist()))); print('角度', BC[:, 0].round(1).tolist()); np.save(os.path.join(REF, 'ceiling_cam.npy'), BC)
