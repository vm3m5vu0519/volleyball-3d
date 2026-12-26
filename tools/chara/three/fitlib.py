# 貼合參考影片用的共用工具：參考圖去背、骨頭擺姿勢、鏡頭投影、畫輪廓、算重疊
import os, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
os.environ.setdefault('U2NET_HOME', os.path.expandvars(r'%LOCALAPPDATA%\chara-local\cut-models'))
W, H = 576, 832
def masks(ref, cache):   # 每個角度的輪廓，去背一次就存起來
    fs = sorted(f for f in os.listdir(ref) if f[0] == 'a' and f[1:4].isdigit()); A = [int(f[1:4]) for f in fs]
    if os.path.exists(cache): return A, np.load(cache)['m']
    from rembg import remove, new_session; ses = new_session('isnet-anime'); M = []
    for f in fs:
        im = Image.open(os.path.join(ref, f)).convert('RGB').resize((W, H), Image.LANCZOS); m = np.array(remove(im, session=ses, only_mask=True)) > 127
        lab, n = nd.label(m); sz = nd.sum(m, lab, range(1, n + 1)); M.append(np.isin(lab, [i + 1 for i in range(n) if sz[i] > 60]))
    np.savez_compressed(cache, m=np.array(M)); return A, np.array(M)
class Model:
    def __init__(s, path):
        D = json.load(open(path)); s.names = list(D['mesh']); P = []; Wt = []; J = []; F = []; o = 0; s.span = {}
        for n in s.names:
            m = D['mesh'][n]; p = np.array(m['p'], float).reshape(-1, 3); P.append(p); Wt.append(np.array(m['w'], float).reshape(-1, 4)); J.append(np.array(m['j'], int).reshape(-1, 4)); F.append(np.array(m['ix'], int).reshape(-1, 3) + o); s.span[n] = (o, o + len(p)); o += len(p)
        s.P, s.W, s.J, s.F = np.concatenate(P), np.concatenate(Wt), np.concatenate(J), np.concatenate(F); s.bones = D['bones']; s.rest = np.array([b['r'] for b in s.bones], float); s.par = [b['p'] for b in s.bones]; s.ix = {b['n']: i for i, b in enumerate(s.bones)}; s.used = np.unique(s.F)
    def mats(s, pose):   # pose：arm 手臂往下放幾度、leg 腿往外張幾度
        R = {}; z = lambda a: np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); y = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        a, l, f = (np.radians(pose.get(k, 0)) for k in ('arm', 'leg', 'fore'))
        for t, k in (('L', -1), ('R', 1)):
            R['upperArm' + t] = z(k * a); R['shoulder' + t] = z(k * a / 2); R['lowerArm' + t] = y(k * f); R['elbow' + t] = y(k * f / 2); R['upperLeg' + t] = z(-k * l); R['hip' + t] = z(-k * l / 2); R['foot' + t] = z(k * l); R['ankle' + t] = z(k * l / 2)
        G = np.zeros((len(s.bones), 3, 4))
        for i, b in enumerate(s.bones):
            r = R.get(b['n'], np.eye(3)); p = s.par[i]; L = s.rest[i] - (s.rest[p] if p >= 0 else 0)
            if p < 0: G[i, :, :3] = r; G[i, :, 3] = s.rest[i]
            else: G[i, :, :3] = G[p, :, :3] @ r; G[i, :, 3] = G[p, :, :3] @ L + G[p, :, 3]
        G[:, :, 3] -= np.einsum('nij,nj->ni', G[:, :, :3], s.rest); return G
    def posed(s, pose, P=None):
        P = s.P if P is None else P; M = np.einsum('vk,vkij->vij', s.W, s.mats(pose)[s.J]); return np.einsum('vij,vj->vi', M[:, :, :3], P) + M[:, :, 3], M[:, :, :3]
MID = 370.
def project(p, c):   # c＝[鏡頭繞到幾度, 縮放, x 位移, y 位移, 遠近感, 俯角]
    a, k, tx, ty, persp, pit = c; a, pit = np.radians(a), np.radians(pit); x = p[:, 0] * np.cos(a) - p[:, 2] * np.sin(a); z = p[:, 0] * np.sin(a) + p[:, 2] * np.cos(a); y = p[:, 1] - MID
    y, z = y * np.cos(pit) - z * np.sin(pit), y * np.sin(pit) + z * np.cos(pit); q = k / (1 - z * persp / 1000); return np.stack([W / 2 + tx + x * q, H / 2 + ty - y * q], 1), z
def splat(uv, f=2):   # 快速輪廓：頂點直接點上去再補洞
    m = np.zeros((H // f + 1, W // f + 1), bool); i = np.round(uv / f).astype(int); ok = (i[:, 0] >= 0) & (i[:, 0] <= W // f) & (i[:, 1] >= 0) & (i[:, 1] <= H // f); m[i[ok, 1], i[ok, 0]] = True; return nd.binary_closing(m, iterations=2)[:H // f, :W // f]
def raster(uv, F, f=1):   # 正確輪廓：每個三角形都畫
    im = Image.new('1', (W * f, H * f)); d = ImageDraw.Draw(im); t = (uv * f)[F].reshape(-1, 6); 
    for q in t.tolist(): d.polygon(q, fill=1)
    return np.array(im)
iou = lambda a, b: (a & b).sum() / max(1, (a | b).sum())
