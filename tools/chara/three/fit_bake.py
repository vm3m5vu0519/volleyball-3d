# 把 fit.py 的結果烤成角色自己的 src/fit.js（平滑的立體格子，身體左右對稱），建模程式的網格和骨頭都會套用
# 用法：python tools/chara/three/fit_bake.py <fit 的輸出資料夾> <art/three/角色>
import sys, os, base64, numpy as np; from scipy.sparse import coo_matrix, vstack, identity; from scipy.sparse.linalg import lsqr
z = np.load(os.path.join(sys.argv[1], 'warp.npz')); P, D, py = z['P0'], z['P'] - z['P0'], z['pony']; S = float(os.environ.get('BAKE', 13)); out = []
if py.sum() > 10 and not os.environ.get('PONYWARP'):   # 馬尾整條跟著髮圈平移，不另外變形（局部拉扯會把靠近髮圈的地方折成尖角）。走向要改就改 hair.js 的 SPINE：貼合結果的中心線減掉髮圈的平移就是新的數字
    r = py & (P[:, 1] > 672) & (P[:, 2] > -45); D[py] = D[~py & (np.linalg.norm(P - P[r].mean(0), axis=1) < 25)].mean(0)
for g in (False, True):
    p, d = P[py == g], D[py == g]
    if len(p) < 10: out.append(None); continue
    if not g: p = np.concatenate([p, p * [-1, 1, 1]]); d = np.concatenate([d, d * [-1, 1, 1]])
    lo = p.min(0) - S; dim = np.ceil((p.max(0) + S - lo) / S).astype(int) + 1; lo[0] = -S * (dim[0] - 1) / 2 if not g else lo[0]; q = (p - lo) / S; b = np.clip(np.floor(q).astype(int), 0, dim - 2); f = q - b; I = []; W = []
    nid = lambda a: (a[..., 0] * dim[1] + a[..., 1]) * dim[2] + a[..., 2]
    for c in np.ndindex(2, 2, 2): I.append(nid(b + np.array(c))); W.append(np.prod(np.where(np.array(c), f, 1 - f), 1))
    n, N = len(p), int(np.prod(dim)); A = [coo_matrix((np.concatenate(W), (np.tile(np.arange(n), 8), np.concatenate(I))), (n, N)).tocsr()]; G = np.stack(np.meshgrid(*[np.arange(k) for k in dim], indexing='ij'), -1).reshape(-1, 3)
    for ax in range(3): e = np.eye(3, dtype=int)[ax]; k = G[(G[:, ax] > 0) & (G[:, ax] < dim[ax] - 1)]; r = np.arange(len(k)); A.append(coo_matrix((np.concatenate([np.ones(len(k)), -2 * np.ones(len(k)), np.ones(len(k))]), (np.tile(r, 3), np.concatenate([nid(k - e), nid(k), nid(k + e)]))), (len(k), N)).tocsr() * .6 * (S / 20) ** .5)
    A.append(identity(N).tocsr() * .006); M = vstack(A); V = np.stack([lsqr(M, np.concatenate([d[:, a], np.zeros(M.shape[0] - n)]), iter_lim=400)[0] for a in range(3)], 1); print('馬尾' if g else '身體', dim, '還原誤差', np.round(np.abs(A[0] @ V - d).mean(), 2))
    out.append((lo, dim, base64.b64encode(np.clip(np.round(V * 200), -32767, 32767).astype('<i2').tobytes()).decode()))
NORM = f", n: {float(os.environ['NORMAL']):g}" if os.environ.get('NORMAL') else ''   # NORMAL=14：算法線時取樣距離（沒給就照 fit_apply.js 的預設 3）。陰影邊界照格子折成鋸齒時用，要比格子的 S 大一點
TOP = f", top: [{os.environ['HANG']}]" if os.environ.get('HANG') else ''   # HANG=660,600：直長髮用，兩個格子在這段高度漸漸接起來
js = '// 照參考影片 16 個角度的輪廓貼合出來的修正量（tools/chara/three/fit.py → fit_bake.py 產生，不要手改）。沒有貼合過的角色 GRID 是空的，形狀不變\n'
js += 'export const GRID = { ' + ', '.join(f"{n}: {{ lo: [{', '.join(f'{v:.1f}' for v in o[0])}], dim: [{', '.join(map(str, o[1]))}], s: {S:g}, d: '{o[2]}'{TOP if n == 'pony' else NORM} }}" for n, o in zip(('body', 'pony'), out) if o) + ' }\n'
open(os.path.join(sys.argv[2], 'src', 'fit.js'), 'w', encoding='utf-8').write(js + open(os.path.join(os.path.dirname(__file__), 'fit_apply.js'), encoding='utf-8').read())
