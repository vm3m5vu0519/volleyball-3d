# 自動貼合：用參考影片 16 個角度的輪廓反推形狀，直接修正 3D 頂點（面數、骨頭、權重都不變）
# 用法：先跑 fit_dump.mjs，再 python tools/chara/three/fit.py <fit.json> <角度圖資料夾> <輸出資料夾> [輪數]
#   形狀 16 張共用一個；每一張自己的只有鏡頭、手臂角度、馬尾擺動（影片裡這些每一格都在動，是姿勢不是形狀）
#   修正量是一個平滑的立體格子（身體左右對稱），臉的五官附近不太動。輸出 warp.npz（格子）和 report.json（每個角度的重疊）
import sys, time; from fitlib import *; from scipy.optimize import minimize; from scipy.sparse import coo_matrix, vstack, diags; from scipy.sparse.linalg import lsqr
SRC, REF, OUT = sys.argv[1:4]; ROUNDS = int(sys.argv[4]) if len(sys.argv) > 4 else 8; os.makedirs(OUT, exist_ok=True)
A, M = masks(REF, os.path.join(OUT, 'masks.npz')); m = Model(SRC); N = len(A); rng = np.random.default_rng(1)
SD = np.array([nd.distance_transform_edt(~x) - nd.distance_transform_edt(x) for x in M]); names = np.array([b['n'] for b in m.bones])
ponyB = np.array([n.startswith(('pony', 'wisp')) for n in names]); isP = (m.W * ponyB[m.J]).sum(1) > .5; used = np.zeros(len(m.P), bool); used[m.used] = True
# 紮馬尾的部分從頂點位置判斷（根部那幾節是跟著頭的）
hs, he = m.span['hair']; root = np.zeros(len(m.P), bool); root[hs:he] = (m.P[hs:he, 1] > 696) & (m.P[hs:he, 2] < -8); isP |= root
PIV = np.array([0, 700., -21])
Q0 = [14, 14, 0, 0, 0, 0, 0, 0, 0, 0]; QS = [6, 6, 9, 9, 5, 5, 9, 9, 7, 7]
def pose_pts(P, q, idx):   # q＝[左手放下, 右手放下, 左前臂往前, 右前臂往前, 馬尾左右, 馬尾前後, 馬尾後段左右彎, 後段前後彎, 左手往前, 右手往前]
    R = {}; rot = lambda ax, a: (lambda c, s: {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax])(np.cos(np.radians(a)), np.sin(np.radians(a)))
    for t, k, a, fo, fw in (('L', -1, q[0], q[2], q[8]), ('R', 1, q[1], q[3], q[9])): R['upperArm' + t] = rot('z', k * a) @ rot('x', -fw); R['shoulder' + t] = rot('z', k * a / 2) @ rot('x', -fw / 2); R['lowerArm' + t] = rot('y', k * fo); R['elbow' + t] = rot('y', k * fo / 2)
    G = np.zeros((len(m.bones), 3, 4))
    for i, b in enumerate(m.bones):
        p = m.par[i]; r = R.get(b['n']); L = m.rest[i] - (m.rest[p] if p >= 0 else 0)
        if p < 0: G[i, :, :3] = np.eye(3); G[i, :, 3] = m.rest[i]
        else: G[i, :, :3] = G[p, :, :3] if r is None else G[p, :, :3] @ r; G[i, :, 3] = G[p, :, :3] @ L + G[p, :, 3]
    G[:, :, 3] -= np.einsum('nij,nj->ni', G[:, :, :3], m.rest); T = np.einsum('vk,vkij->vij', m.W[idx], G[m.J[idx]]); X = np.einsum('vij,vj->vi', T[:, :, :3], P[idx]) + T[:, :, 3]; L = T[:, :, :3].copy(); s = isP[idx]
    w = np.clip((600 - X[s][:, 1]) / 300, 0, 1); pv = np.array([0, 600., -72]); Y = X[s] - pv; az, ax = np.radians(q[6]) * w, np.radians(q[7]) * w; x1 = Y[:, 0] * np.cos(az) - Y[:, 1] * np.sin(az); y1 = Y[:, 0] * np.sin(az) + Y[:, 1] * np.cos(az); X[s] = np.stack([x1, y1 * np.cos(ax) - Y[:, 2] * np.sin(ax), y1 * np.sin(ax) + Y[:, 2] * np.cos(ax)], 1) + pv
    B = rot('z', q[4]) @ rot('x', q[5]); X[s] = (X[s] - PIV) @ B.T + PIV; L[s] = np.einsum('ij,vjk->vik', B, L[s]); return X, L
f3 = 3; small = [x[::f3, ::f3][:H // f3, :W // f3] for x in M]
ANG = None   # 每一張的鏡頭角度（angles 算出來的），微調時不准離太遠
def tune(i, x, P, idx, it, sc=1.):
    g = lambda x: 1 - iou(splat(project(pose_pts(P, x[4:], idx)[0], [*x[:4], .3, 0])[0], f3), small[i]) + 3e-6 * np.sum((x[4:] - Q0) ** 2) + (0 if ANG is None else 6e-5 * (x[0] - ANG[i]) ** 2)
    S = np.vstack([x, x + np.diag([5, .02, 5, 5, *QS]) * sc]); return minimize(g, x, method='Nelder-Mead', options=dict(initial_simplex=S, maxiter=it)).x
def angles(P, X):
    # 先決定每張圖鏡頭繞到幾度。側面的輪廓轉過頭和沒轉到長得很像，一張一張各自找會前後對調，所以每張把可能的角度都試一遍，再挑一條只往前轉、速度平順的路線
    c4 = 4; sm = [x[::c4, ::c4][:H // c4, :W // c4] for x in M]; ix = m.used[::7]; off = np.arange(-36, 37, 4); E = np.zeros((N, len(off)))
    for i in range(N):
        for way in (range(len(off) // 2, len(off)), range(len(off) // 2 - 1, -1, -1)):
            y = np.array([*X[i][1:4], *Q0], float)
            for j in way:
                g = lambda y: 1 - iou(splat(project(pose_pts(P, y[3:], ix)[0], [A[i] + off[j], *y[:3], .3, 0])[0], c4), sm[i]) + 3e-6 * np.sum((y[3:] - Q0) ** 2)
                r = minimize(g, y, method='Nelder-Mead', options=dict(initial_simplex=np.vstack([y, y + np.diag([.02, 5, 5, *QS])]), maxiter=110)); y = r.x; E[i, j] = r.fun
    n = len(off); cost = E[0] + 2e-4 * off ** 2 / 4; back = []; step = lambda i: np.array([[(A[i] + off[b]) - (A[i - 1] + off[a]) for b in range(n)] for a in range(n)], float)
    for i in range(1, N): d = step(i); t = cost[:, None] + np.where(d < 4, 9., 3e-5 * (d - 360 / N) ** 2); back.append(t.argmin(0)); cost = t.min(0) + E[i]
    j = int(cost.argmin()); path = [j]
    for bk in back[::-1]: j = int(bk[j]); path.append(j)
    a = np.array([A[i] + off[j] for i, j in enumerate(path[::-1])], float); print('鏡頭角度', a.astype(int).tolist(), flush=True); return a
def exact(P, X):   # 正式分數：每個三角形都畫
    r = []; I = np.arange(len(P)); 
    for i in range(N): uv, _ = project(pose_pts(P, X[i][4:], I)[0], [*X[i][:4], .3, 0]); r.append(raster(uv, m.F))
    return r
S = float(os.environ.get('GRID', 22)); lo = m.P.min(0) - 45; dim = np.ceil((m.P.max(0) + 45 - lo) / S).astype(int) + 1; lo[0] = -S * ((dim[0] - 1) / 2); nn = int(np.prod(dim)); nid = lambda a: (a[..., 0] * dim[1] + a[..., 1]) * dim[2] + a[..., 2]
def tri(p):   # 頂點在格子裡的八個角和比重
    g = (p - lo) / S; b = np.clip(np.floor(g).astype(int), 0, dim - 2); f = g - b; I = []; Wg = []
    for c in np.ndindex(2, 2, 2): c = np.array(c); I.append(nid(b + c)); Wg.append(np.prod(np.where(c, f, 1 - f), 1))
    return np.stack(I, 1), np.stack(Wg, 1)
def smoothness():
    grid = np.stack(np.meshgrid(*[np.arange(d) for d in dim], indexing='ij'), -1).reshape(-1, 3); R = []; C = []; V = []; n = 0
    for ax in range(3):
        k = grid[(grid[:, ax] > 0) & (grid[:, ax] < dim[ax] - 1)]; e = np.eye(3, dtype=int)[ax]; r = np.arange(len(k)) + n; n += len(k); R += [r, r, r]; C += [nid(k - e), nid(k), nid(k + e)]; V += [np.ones(len(k)), -2 * np.ones(len(k)), np.ones(len(k))]
    return coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(C))), (n, nn)).tocsr(), grid
L1, grid = smoothness(); gp = lo + grid * S; mir = nid(np.stack([dim[0] - 1 - grid[:, 0], grid[:, 1], grid[:, 2]], 1)); faceN = (np.abs(gp[:, 0]) < 40) & (gp[:, 1] > 585) & (gp[:, 1] < 690) & (gp[:, 2] > 5)
# 頭（臉、瀏海、臉旁的頭髮、脖子）是一整塊：只准整體平移，不准變形；頭頂和後腦離臉越遠放得越鬆。手腕以下也是一整塊，手指才不會被推彎。只看輪廓的話，會為了分數把臉壓扁
def rigid():
    R = []; C = []; V = []; n = 0; y0, y1 = 556., 592.
    for ax in range(3): k = grid[grid[:, ax] < dim[ax] - 1]; e = np.eye(3, dtype=int)[ax]; q = (gp[nid(k)] + gp[nid(k + e)]) / 2; far = np.maximum(np.clip((q[:, 1] - 684) / 22, 0, 1), np.clip((-4 - q[:, 2]) / 24, 0, 1) * np.clip((q[:, 1] - 596) / 20, 0, 1)); w = np.clip((gp[nid(k), 1] - y0) / (y1 - y0), 0, 1) * 40 * (1 - .97 * far); w = np.maximum(w, 25 * np.clip((np.abs(q[:, 0]) - 118) / 16, 0, 1) * (q[:, 2] < 60) * (np.abs(q[:, 1] - 375) < 60)); k, w = k[w > 0], w[w > 0]; r = np.arange(len(k)) + n; n += len(k); R += [r, r]; C += [nid(k), nid(k + e)]; V += [-w, w]
    return coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(C))), (n, nn)).tocsr()
HEAD = rigid()
# sym＝身體（左右對稱）；不是的話是馬尾，根部跟著頭，不准自己跑
def solve(rows, sym, lam):   # rows：(頂點位置, 方向 3D, 要動多少, 權重)
    p, d, t, w = rows; I, Wg = tri(p); k = len(p); r = np.repeat(np.arange(k), 24); c = (I[:, :, None] * 3 + np.arange(3)).reshape(-1); v = (Wg[:, :, None] * d[:, None, :] * w[:, None, None]).reshape(-1)
    E = [coo_matrix((v, (r, c)), (k, nn * 3)).tocsr()]; b = [t * w]; from scipy.sparse import kron, identity, eye
    E.append(kron(L1, identity(3)).tocsr() * lam); b.append(np.zeros(E[-1].shape[0])); mg = np.where(faceN, .3, .12) if sym else np.where((gp[:, 1] > 672) & (gp[:, 2] > -62), 6., .12);  E.append(diags(np.repeat(mg, 3)).tocsr()); b.append(np.zeros(nn * 3))
    if sym: E.append(kron(HEAD, identity(3)).tocsr()); b.append(np.zeros(E[-1].shape[0]))
    if sym: q = np.arange(nn); sg = np.array([-1, 1, 1]); r = np.arange(nn * 3); E.append(coo_matrix((np.concatenate([np.ones(nn * 3), -np.tile(sg, nn)]), (np.concatenate([r, r]), np.concatenate([r, (mir[:, None] * 3 + np.arange(3)).reshape(-1)]))), (nn * 3, nn * 3)).tocsr() * 3); b.append(np.zeros(nn * 3))
    return lsqr(vstack(E), np.concatenate(b), iter_lim=250)[0].reshape(-1, 3)
P = m.P.copy(); idx = m.used[::3]; X = []; t0 = time.time()
y = P[m.used, 1]
for i in range(N): ys = np.where(M[i].any(1))[0]; k = (ys[-1] - ys[0]) / (y.max() - y.min()); X.append(np.array([A[i], k, 0, (ys[0] + ys[-1]) / 2 - H / 2 + ((y.max() + y.min()) / 2 - MID) * k, *Q0], float))
prev = os.path.join(OUT, 'warp.npz')   # 有上一次的結果就接著跑
if os.path.exists(prev) and len(np.load(prev)['P']) == len(P): z = np.load(prev); P = m.P.copy() if os.environ.get('RESET') else z['P'].copy(); X = [np.array([*x[:4], *(x[4:] if len(x) == 14 else [x[4], x[5], x[6], x[6], x[7], x[8], 0, 0, 0, 0])]) for x in z['X']]
if ROUNDS and not os.environ.get('KEEPCAM'):
    ANG = angles(P, X); X = [np.array([ANG[i], *x[1:4], *Q0], float) for i, x in enumerate(X)]; print('找角度', round(time.time() - t0), '秒', flush=True)
elif os.path.exists(prev): ANG = np.array([x[0] for x in X])
def arms(i, x, P):   # 手臂從幾個不同的角度開始找，才不會卡在「手藏在身體後面」的假答案
    g = lambda x: iou(splat(project(pose_pts(P, x[4:], idx)[0], [*x[:4], .3, 0])[0], f3), small[i]) - 3e-6 * np.sum((x[4:] - Q0) ** 2); r = [(g(x), x)]
    for a in (5, 18, 32):
        for b in (5, 18, 32): y = x.copy(); y[4:8] = [a, b, 5, 5]; y[12:14] = [6, 6]; r.append((g(y), y))
    r = sorted(r, key=lambda q: -q[0])[:3]; r = [tune(i, y, P, idx, 200) for _, y in r]; return max(r, key=g)
if ROUNDS: X = [arms(i, x, P) for i, x in enumerate(X)]; print('手臂重找', round(time.time() - t0), '秒', flush=True)
best = None; CL = 7; sub = m.used[rng.permutation(len(m.used))]
for rd in range(ROUNDS + 1):
    X = [tune(i, X[i], P, idx, 420 if rd == 0 else 200, 1 if rd < 2 else .4) for i in range(N)]; R = exact(P, X); sc = np.array([iou(R[i], M[i]) for i in range(N)]); print('第', rd, '輪　平均', round(sc.mean(), 4), '最低', round(sc.min(), 3), round(time.time() - t0), '秒', flush=True)
    if best is None or sc.mean() > best[0]: best = (sc.mean(), P.copy(), [x.copy() for x in X], sc)
    if rd == ROUNDS: break
    acc = {0: [], 1: []}
    for i in range(N):
        q, L = pose_pts(P, X[i][4:], sub); uv, z = project(q, [*X[i][:4], .3, 0]); sd = nd.distance_transform_edt(~R[i]) - nd.distance_transform_edt(R[i]); at = lambda F, u: nd.map_coordinates(F, [u[:, 1], u[:, 0]], order=1, mode='nearest')
        gy, gx = np.gradient(nd.gaussian_filter(sd, 1.2)); e = np.abs(at(sd, uv)) < 1.6; e &= rng.random(len(e)) < min(1, 2600 / max(1, e.sum())); u = uv[e]; n = np.stack([at(gx, u), at(gy, u)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        ry, rx = np.gradient(nd.gaussian_filter(SD[i], 1.2)); s = at(SD[i], u); rn = np.stack([at(rx, u), at(ry, u)], 1); rn /= np.linalg.norm(rn, axis=1, keepdims=True) + 1e-9; dot = (n * rn).sum(1)
        # 沿著模型輪廓的法線走到參考輪廓：每次走一小步，連續幾步找到交界
        step = np.arange(-34, 35, 1.); line = np.stack([at(SD[i], u + n * a) for a in step], 1); cross = (line[:, :-1] <= 0) & (line[:, 1:] > 0); dist = np.where(cross, np.abs(step[:-1] + .5), 1e9); j = dist.argmin(1); ok = dist.min(1) < 34; mv = step[j] + .5; w = np.where(np.abs(mv) < 12, 1., .45) * ok
        c, k = np.radians(X[i][0]), X[i][1]; Jx = np.array([np.cos(c), 0, -np.sin(c)]) * k; Jy = np.array([0, -1, 0]) * k; dW = n[:, :1] * Jx + n[:, 1:] * Jy; d = np.einsum('vi,vij->vj', dW, L[e]); v = sub[e]
        for g in (0, 1): z = (isP[v] == bool(g)) & (w > 0); acc[g].append((P[v][z], d[z], np.clip(mv[z], -14, 14), w[z]))
    lam = [16, 11, 8, 6, 5, 4, 3.5, 3][min(rd, 7)] if os.environ.get('RESET') or not os.path.exists(prev) else [4, 3, 2.6, 2.3, 2, 2, 2, 2][min(rd, 7)]
    for g in (0, 1):
        D = solve([np.concatenate(q) for q in zip(*acc[g])], g == 0, lam); z = isP == bool(g); I, Wg = tri(P[z]); P[z] += .8 * np.einsum('vk,vkj->vj', Wg, D[I])
P = best[1]; np.savez_compressed(os.path.join(OUT, 'warp.npz'), P0=m.P, P=P, pony=isP, X=np.array(best[2])); json.dump({'平均': round(float(best[0]), 4), '各角度': {str(a): round(float(v), 3) for a, v in zip(A, best[3])}, '鏡頭和姿勢': np.round(best[2], 2).tolist()}, open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('最佳', round(best[0], 4), dict(zip(A, np.round(best[3], 3).tolist()))); d = np.linalg.norm(P - m.P, axis=1)[m.used]; print('頂點平均移動', round(d.mean(), 1), '最大', round(d.max(), 1), '（408＝1 公尺）')
R = exact(P, best[2]); c = Image.new('RGB', (W * 8 // 2, H * 2 // 2))
for i in range(N): im = np.full((H, W, 3), 235, np.uint8); im[R[i] & M[i]] = (120, 120, 126); im[M[i] & ~R[i]] = (226, 60, 60); im[R[i] & ~M[i]] = (60, 110, 230); c.paste(Image.fromarray(im).resize((W // 2, H // 2)), (i % 8 * W // 2, i // 8 * H // 2))
c.save(os.path.join(OUT, 'fit.png'))
