# 全身骨頭貼合：參考影片每一格的人都有一點點在動（腳、頭、馬尾、外套），那是姿勢不是形狀。
#   每一格各自解「全部骨頭轉幾度」（每種骨頭有正常範圍，轉越多扣越多），16 格共用同一個形狀；形狀的修正量是平滑的立體格子
# 用法：python tools/chara/three/posefit.py <fit_dump 的 json> <角度圖資料夾> <輸出資料夾> [形狀幾輪，0＝只解姿勢] [--from 上一次的 pose.npz]
#   輸出 pose.npz（鏡頭、骨頭角度、形狀）、report.json（每格重疊、每種骨頭平均轉幾度）、fit.png
import sys, time, re; from multiprocessing import Pool; from fitlib import *; from scipy.sparse import coo_matrix, csr_matrix, vstack, diags, kron, identity; from scipy.sparse.linalg import lsqr
from scipy.spatial.transform import Rotation as Ro; from scipy.spatial import cKDTree
SRC, REF, OUT = sys.argv[1:4]; ROUNDS = int(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4].isdigit() else 0; FROM = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else ''
A, M = masks(REF, os.path.join(REF, 'masks.npz')); m = Model(SRC); N = len(A); nb = len(m.bones); names = [b['n'] for b in m.bones]
SD = [(nd.distance_transform_edt(~x) - nd.distance_transform_edt(x)).astype(np.float32) for x in M]
def border(x): return x & ~nd.binary_erosion(x)
anc = np.zeros((nb, nb), bool)
for i in range(nb):
    j = i
    while j >= 0: anc[i, j] = True; j = m.par[j]
nv = len(m.P); Wsp = csr_matrix((m.W.reshape(-1), (np.repeat(np.arange(nv), 4), m.J.reshape(-1))), (nv, nb)); SUB = (Wsp @ csr_matrix(anc.astype(float))).tocsr()   # 每個頂點有多少比重跟著某根骨頭（含子骨）
# 可以轉的骨頭和「正常會轉幾度」。同一組的骨頭一起轉（成對的半關節轉一半、馬尾同一節一起彎）
G = []   # (名稱, [(骨頭, 倍率)…], 三軸各自的正常度數)
HALF = {'upperArm': 'shoulder', 'lowerArm': 'elbow', 'upperLeg': 'hip', 'lowerLeg': 'knee', 'foot': 'ankle'}
for n, s in dict(spine=3, spine2=3, chest=3, chest2=3, neck=4, head=6).items(): G.append((n, [(m.ix[n], 1.)], (s, s, s)))
for t in 'LR':
    for n, s in dict(clavicle=(4, 4, 4), upperArm=(15, 10, 25), lowerArm=(4, 14, 4), hand=(10, 12, 10), upperLeg=(4, 6, 4), lowerLeg=(5, 3, .7), foot=(4, 8, 3), toe=(3, .5, .5)).items(): G.append((n, [(m.ix[n + t], 1.)] + ([(m.ix[HALF[n] + t], .5)] if n in HALF else []), s))
    for f in range(5): G.append(('finger', [(m.ix[f'f{f}{j}{t}'], 1.) for j in 'abc'], (3, 8, 8)))
P0 = [n for n in names if n.startswith('pony')]; lv = sorted({int(n.split('_')[1]) for n in P0})
for l in lv: G.append(('ponyAll', [(m.ix[n], 1.) for n in P0 if n.endswith(f'_{l}')], (6, 1, 6)))
for n in names:
    if n.startswith('pony'): G.append(('pony', [(m.ix[n], 1.)], (3.5, .5, 3.5)))
    elif re.match('cheek[AB]|lock[AB]|sleeve', n) and '_' in n: G.append(('strand', [(m.ix[n], 1.)], (4, 1, 4)))
    elif n.startswith('jacket'): G.append(('jacket', [(m.ix[n], 1.)], (3, 1, 3)))
for l in range(5): G.append(('jacketAll', [(m.ix[n], 1.) for n in names if n.startswith('jacket') and n.endswith(f'_{l}')], (4, 1, 4)))
G = [g for g in G if g[1]]; K = len(G); SIG = np.radians(np.array([g[2] for g in G], float)); GRP = csr_matrix((np.concatenate([[w for _, w in g[1]] for g in G]), (np.concatenate([[k] * len(g[1]) for k, g in enumerate(G)]), np.concatenate([[b for b, _ in g[1]] for g in G]))), (K, nb)).toarray()
order = range(nb)
def fk(r):   # r：每組的旋轉向量 → 每根骨頭的世界矩陣（減掉原位）
    v = GRP.T @ r; R = Ro.from_rotvec(v).as_matrix(); T = np.zeros((nb, 3, 4))
    for i in order:
        p = m.par[i]
        if p < 0: T[i, :, :3] = R[i]; T[i, :, 3] = m.rest[i]
        else: T[i, :, :3] = T[p, :, :3] @ R[i]; T[i, :, 3] = T[p, :, :3] @ (m.rest[i] - m.rest[p]) + T[p, :, 3]
    J = T[:, :, 3].copy(); GR = T[:, :, :3].copy(); T[:, :, 3] -= np.einsum('nij,nj->ni', T[:, :, :3], m.rest); return T, J, GR
def skin(P, T, idx=None):
    W, J, p = (m.W, m.J, P) if idx is None else (m.W[idx], m.J[idx], P[idx]); B = np.einsum('vk,vkij->vij', W, T[J]); return np.einsum('vij,vj->vi', B[:, :, :3], p) + B[:, :, 3], B[:, :, :3]
def cam(c): return [*c, .3, 0]
def jac(X, c):   # 投影對鏡頭四個數和對頂點位置的微分
    a = np.radians(c[0]); k = c[1]; x = X[:, 0] * np.cos(a) - X[:, 2] * np.sin(a); z = X[:, 0] * np.sin(a) + X[:, 2] * np.cos(a); y = X[:, 1] - MID; h = 1 / (1 - z * .3 / 1000); q = k * h; dz = k * h * h * .3 / 1000; o = np.zeros_like(x)
    ex, ez = np.array([np.cos(a), 0, -np.sin(a)]), np.array([np.sin(a), 0, np.cos(a)]); Ju = q[:, None] * ex + (x * dz)[:, None] * ez; Jv = -q[:, None] * np.array([0, 1, 0]) - (y * dz)[:, None] * ez
    r = np.pi / 180; Cu = np.stack([(-z * q + x * dz * x) * r, x * h, o + 1, o], 1); Cv = np.stack([(-y * dz * x) * r, -y * h, o, o + 1], 1); return Ju, Jv, Cu, Cv
at = lambda F, u: nd.map_coordinates(F, [u[:, 1], u[:, 0]], order=1, mode='nearest')
def match(i, X, c, rng, cap):   # 模型輪廓上的點 → 參考輪廓在哪（沿法線找）；參考輪廓上沒人對到的點 → 最近的模型輪廓點
    uv, _ = project(X[m.used], cam(c)); im = raster(project(X, cam(c))[0], m.F); sd = nd.distance_transform_edt(~im) - nd.distance_transform_edt(im)
    e = np.where(np.abs(at(sd, uv)) < 1.1)[0]
    if len(e) > 9000: e = rng.permutation(e)[:9000]
    u = uv[e]; gy, gx = np.gradient(nd.gaussian_filter(sd, 1.)); n = np.stack([at(gx, u), at(gy, u)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    st = np.arange(-cap, cap + .1, .5); L = np.stack([at(SD[i], u + n * a) for a in st], 1); cr = (L[:, :-1] <= 0) & (L[:, 1:] > 0); d = np.where(cr, np.abs(st[:-1] + .25), 1e9); j = d.argmin(1); ok = d.min(1) < cap
    mv = st[j] + .25; V = [m.used[e[ok]]]; Nn = [n[ok]]; D = [mv[ok]]; Wt = [np.where(np.abs(mv[ok]) < 8, 1., .5)]
    b = np.stack(np.where(border(M[i]))[::-1], 1).astype(float); far = np.abs(at(sd, b)) > 1.5; b = b[far]
    if len(b) and len(e):
        gy, gx = np.gradient(nd.gaussian_filter(SD[i], 1.)); rn = np.stack([at(gx, b), at(gy, b)], 1); rn /= np.linalg.norm(rn, axis=1, keepdims=True) + 1e-9; t = cKDTree(np.hstack([u, n * 8])); dd, q = t.query(np.hstack([b, rn * 8])); k = dd < cap * 1.3; V.append(m.used[e[q[k]]]); Nn.append(rn[k]); D.append(((b[k] - u[q[k]]) * rn[k]).sum(1)); Wt.append(np.full(k.sum(), .6))
    return iou(im, M[i]), np.concatenate(V), np.concatenate(Nn), np.concatenate(D), np.concatenate(Wt)
PRIOR = float(os.environ.get('PRIOR', 1.)); AS = float(os.environ.get('ANGSIG', 5)); KZ = float(os.environ.get('ZOOM', 0))   # ZOOM=1.18：每一格的縮放都拉回同一個值（同一支影片鏡頭遠近不變）；不鎖的話會用縮放和扭腰互相補，頭頂和手會對不上
MED = np.load(FROM) if FROM.endswith('.npz') and os.environ.get('MULTI') else None
def multi(job):   # 同一格從好幾個起點找：頭擺正、鏡頭多轉或少轉幾度、馬尾擺正。只有一個起點時，頭常常轉錯邊還停在那裡
    i, P, c, r, a0, its = job; r0 = r.copy(); k = [j for j, g in enumerate(G) if g[0] in ('head', 'neck', 'ponyAll', 'pony')]; r0[k] = 0; best = fitpose((i, P, c, r, a0, 5)); pen = lambda q: q[0] - 4e-4 * np.sum((q[2] / SIG) ** 2) / 30
    for d in (0, -9, 9): q = c.copy(); q[0] += d; t = fitpose((i, P, q, r0.copy(), a0 + d * .7, its)); best = max(best, t, key=pen)
    if MED is not None:   # 再多一個起點：全部角度的中間姿勢＋原本的鏡頭角度
        q = c.copy(); q[0] = a0; q[1] = KZ or np.median(MED['C'][:, 1]); q[3] = np.median(MED['C'][:, 3]); t = fitpose((i, P, q, np.median(MED['R'], 0), a0, 16)); best = max(best, t, key=pen)
    return best
def fitpose(job):   # 高斯牛頓法：輪廓對應 → 一次解出鏡頭和所有骨頭
    i, P, c, r, a0, its = job; rng = np.random.default_rng(i); best = (0,); lam = 1.
    for it in range(its + 1):
        T, Jp, GR = fk(r); X, B = skin(P, T); s, v, n, d, w = match(i, X, c, rng, 26 if it < 4 else 14 if it < 9 else 8)
        if s > best[0]: best = (s, c.copy(), r.copy())
        if it == its: break
        Ju, Jv, Cu, Cv = jac(X[v], c); dW = n[:, :1] * Ju + n[:, 1:] * Jv; C = n[:, :1] * Cu + n[:, 1:] * Cv
        cr = np.cross(X[v][:, None, :] - Jp[None], dW[:, None, :]) * SUB[v].toarray()[:, :, None]   # 骨頭繞世界軸轉：dW·(ω×(x−j))＝ω·((x−j)×dW)
        par = np.array([GR[p] if p >= 0 else np.eye(3) for p in m.par]); cr = np.einsum('vbi,bij->vbj', cr, par); JB = np.einsum('kb,vbi->vki', GRP, cr).reshape(len(v), -1)
        hub = w / np.maximum(1, np.abs(d) / 3) ** .5; H = np.concatenate([C, JB], 1); sg = np.concatenate([[AS, .006 if KZ else .02, 30, 30], SIG.reshape(-1)]); H = H * sg; p0 = np.concatenate([[(c[0] - a0) / AS, (c[1] - KZ) / .006 if KZ else 0, 0, 0], (r / SIG).reshape(-1)])
        mu = PRIOR * len(v) / 900.; AA = (H * hub[:, None] ** 2).T @ H; bb = (H * hub[:, None] ** 2).T @ d - mu * p0; pr = np.full(len(p0), mu); pr[1:4] = 1e-3; pr[1] = mu if KZ else 1e-3; AA[np.diag_indices(len(p0))] += pr + .3 * mu; x = np.linalg.solve(AA, bb) * sg
        c = c + x[:4] * .9; r = r + np.clip(x[4:].reshape(-1, 3), -.2, .2) * .9
    return best
# 形狀格子
S = float(os.environ.get('GRID', 18)); lo = m.P.min(0) - 40; dim = np.ceil((m.P.max(0) + 40 - lo) / S).astype(int) + 1; lo[0] = -S * (dim[0] - 1) / 2; nn = int(np.prod(dim)); nid = lambda a: (a[..., 0] * dim[1] + a[..., 1]) * dim[2] + a[..., 2]
grid = np.stack(np.meshgrid(*[np.arange(d) for d in dim], indexing='ij'), -1).reshape(-1, 3); gp = lo + grid * S; mir = nid(np.stack([dim[0] - 1 - grid[:, 0], grid[:, 1], grid[:, 2]], 1))
def tri(p): g = (p - lo) / S; b = np.clip(np.floor(g).astype(int), 0, dim - 2); f = g - b; return np.stack([nid(b + np.array(c)) for c in np.ndindex(2, 2, 2)], 1), np.stack([np.prod(np.where(np.array(c), f, 1 - f), 1) for c in np.ndindex(2, 2, 2)], 1)
def lap():
    E = []
    for ax in range(3): e = np.eye(3, dtype=int)[ax]; k = grid[(grid[:, ax] > 0) & (grid[:, ax] < dim[ax] - 1)]; q = np.arange(len(k)); E.append(coo_matrix((np.concatenate([np.ones(len(k)), -2 * np.ones(len(k)), np.ones(len(k))]), (np.tile(q, 3), np.concatenate([nid(k - e), nid(k), nid(k + e)]))), (len(k), nn)).tocsr())
    return vstack(E)
def rigid():   # 臉和手是一整塊，只准平移；頭頂和後腦可以修
    E = []
    for ax in range(3): k = grid[grid[:, ax] < dim[ax] - 1]; e = np.eye(3, dtype=int)[ax]; q = (gp[nid(k)] + gp[nid(k + e)]) / 2; far = np.maximum(np.clip((q[:, 1] - 684) / 22, 0, 1), np.clip((-4 - q[:, 2]) / 24, 0, 1) * np.clip((q[:, 1] - 596) / 20, 0, 1)); w = np.clip((q[:, 1] - 556) / 36, 0, 1) * 30 * (1 - .97 * far); w = np.maximum(w, 20 * np.clip((np.abs(q[:, 0]) - 118) / 16, 0, 1) * (np.abs(q[:, 1] - 375) < 60)); z = w > 0; q = np.arange(z.sum()); E.append(coo_matrix((np.concatenate([-w[z], w[z]]), (np.tile(q, 2), np.concatenate([nid(k[z]), nid(k[z] + e)]))), (z.sum(), nn)).tocsr())
    return vstack(E)
isP = np.zeros(nv, bool); hs, he = m.span['hair']; pb = np.array([n.startswith('pony') for n in names]); isP[hs:he] = ((m.W * pb[m.J]).sum(1) > .5)[hs:he] | ((m.P[hs:he, 1] > 696) & (m.P[hs:he, 2] < -8))
def solve(p, d, t, w, sym, lam, LP, HD):
    I, Wg = tri(p); k = len(p); E = [coo_matrix(((Wg[:, :, None] * d[:, None, :] * w[:, None, None]).reshape(-1), (np.repeat(np.arange(k), 24), (I[:, :, None] * 3 + np.arange(3)).reshape(-1))), (k, nn * 3)).tocsr()]; b = [t * w]; q = kron(LP, identity(3)).tocsr() * lam; E.append(q); b.append(np.zeros(q.shape[0])); E.append(identity(nn * 3).tocsr() * .15); b.append(np.zeros(nn * 3))
    if sym: q = kron(HD, identity(3)).tocsr(); E.append(q); b.append(np.zeros(q.shape[0])); sg = np.tile([-1, 1, 1], nn); r = np.arange(nn * 3); E.append(coo_matrix((np.concatenate([np.ones(nn * 3), -sg]), (np.concatenate([r, r]), np.concatenate([r, (mir[:, None] * 3 + np.arange(3)).reshape(-1)]))), (nn * 3, nn * 3)).tocsr() * 3); b.append(np.zeros(nn * 3))
    return lsqr(vstack(E), np.concatenate(b), iter_lim=250)[0].reshape(-1, 3)
def corr(job):
    i, P, c, r = job; T, _, _ = fk(r); X, B = skin(P, T); s, v, n, d, w = match(i, X, c, np.random.default_rng(i + 99), 8); Ju, Jv, _, _ = jac(X[v], c); dW = n[:, :1] * Ju + n[:, 1:] * Jv; return v, np.einsum('vi,vij->vj', dW, B[v]), d, w
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); t0 = time.time(); P = m.P.copy(); a0 = None
    if FROM and FROM.endswith('.npz'): z = np.load(FROM); C, RR = list(z['C']), list(z['R']); a0 = z['a0'] if 'a0' in z else np.array([c[0] for c in C]); P = m.P + z['D'] if len(z['D']) == nv and not os.environ.get('RESET') else P
    else:
        X = np.array(json.load(open(FROM, encoding='utf-8'))['鏡頭和姿勢'], float); C = [x[:4] for x in X]; a0 = X[:, 0].copy(); RR = []
        for x in X:
            r = np.zeros((K, 3)); q = {}
            for k, g in enumerate(G): q.setdefault((g[0], names[g[1][0][0]][-1]), k)
            for t, s, u, fo, fw in (('L', -1, x[4], x[6], x[12]), ('R', 1, x[5], x[7], x[13])): r[q['upperArm', t]] = Ro.from_matrix(Ro.from_euler('z', s * u, degrees=True).as_matrix() @ Ro.from_euler('x', -fw, degrees=True).as_matrix()).as_rotvec(); r[q['lowerArm', t]] = [0, np.radians(s * fo), 0]
            RR.append(r)
    with Pool(int(os.environ.get('JOBS', 8))) as pool:
        for rd in range(ROUNDS + 1):
            res = pool.map(multi if rd == 0 and os.environ.get('MULTI') else fitpose, [(i, P, C[i], RR[i], a0[i], (11 if os.environ.get('MULTI') else 16) if rd == 0 else 5) for i in range(N)], chunksize=1); C = [r[1] for r in res]; RR = [r[2] for r in res]; sc = np.array([r[0] for r in res]); print('第', rd, '輪　平均', sc.mean().round(4), '最低', sc.min().round(3), round(time.time() - t0), '秒', flush=True)
            np.savez_compressed(os.path.join(OUT, 'pose.npz'), C=np.array(C), R=np.array(RR), D=P - m.P, a0=a0, sc=sc)
            if rd == ROUNDS: break
            if rd == 0: LP, HD = lap(), rigid()
            q = pool.map(corr, [(i, P, C[i], RR[i]) for i in range(N)], chunksize=1); v, d, t, w = (np.concatenate([x[k] for x in q]) for k in range(4)); lam = [10, 8, 6, 5, 4, 3.5, 3, 3, 3, 3, 3][min(rd, 10)] * float(os.environ.get('SMOOTH', 1))
            for g in (0, 1): z = isP[v] == bool(g); D = solve(P[v][z], d[z], t[z], w[z], g == 0, lam * (3 if g else 1), LP, HD); z = isP == bool(g); I, Wg = tri(P[z]); P[z] += .8 * np.einsum('vk,vkj->vj', Wg, D[I])
    kind = {}; [kind.setdefault(g[0], []).append(np.degrees(np.linalg.norm(np.array(RR)[:, k], axis=1))) for k, g in enumerate(G)]
    json.dump({'平均': float(sc.mean().round(4)), '各角度': {str(a): float(s.round(3)) for a, s in zip(A, sc)}, '鏡頭': np.round(C, 2).tolist(), '骨頭平均轉幾度': {k: [round(float(np.mean(v)), 1), round(float(np.max(v)), 1)] for k, v in kind.items()}}, open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(dict(zip(A, sc.round(3).tolist()))); print('骨頭轉幾度（平均、最大）', {k: (round(float(np.mean(v)), 1), round(float(np.max(v)), 1)) for k, v in kind.items()}); print('形狀移動', np.linalg.norm(P - m.P, axis=1)[m.used].mean().round(2)); s = Image.new('RGB', (W * 4, H))
    for i in range(N): X, _ = skin(P, fk(RR[i])[0]); R = raster(project(X, cam(C[i]))[0], m.F); im = np.full((H, W, 3), 235, np.uint8); im[R & M[i]] = (120, 120, 126); im[M[i] & ~R] = (226, 60, 60); im[R & ~M[i]] = (60, 110, 230); s.paste(Image.fromarray(im).resize((W // 2, H // 2)), (i % 8 * W // 2, i // 8 * H // 2))
    s.save(os.path.join(OUT, 'fit.png'))
