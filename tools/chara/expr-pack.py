# 表情圖集（暫時版，2026-12-10）：照 MECH-CORDON 立繪工房的做法——所有表情從同一張立繪「只重畫臉那一塊」再貼回去。
# 用法：%LOCALAPPDATA%\chara-local\venv-cut\Scripts\python.exe tools/chara/expr-pack.py <角色代號> [crop]
#   crop：只把頭部裁出來放大成 1024 的 base.png（拿去給改圖模型改表情）
#   不帶：把 art/originals/<id>/expr/ 裡改好的圖對齊、只留臉那一塊，排成圖集 skins/_temp/art/expr/<id>.webp，並印出要寫進 src/data/chars/<id>.js 的 art.expr
# 設定 art/originals/<id>/expr/spec.json（座標都是 1024 那張頭部圖上的像素）：
#   {"crop":[x,y,邊長]（頭部在遊戲立繪上的位置）, "cell":[x,y,w,h]（臉）, "eye":[x,y,w,h], "mouth":[x,y,w,h], "list":["neutral","angry",...]}
# 檔名：<表情>.png（neutral 可以沒有，就是 base.png）、<表情>-e2.png（閉眼）、<表情>-m2.png（張嘴）；沒有的那一格用該表情的底圖
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
cid = sys.argv[1]; D = os.path.join(ROOT, 'art', 'originals', cid, 'expr'); S = json.load(open(os.path.join(D, 'spec.json'), encoding='utf8'))
art = Image.open(os.path.join(ROOT, 'skins', '_temp', 'art', cid + '.webp')).convert('RGBA'); cx, cy, cs = S['crop']; N = 1024
if len(sys.argv) > 2 and sys.argv[2] == 'crop':
    c = art.crop((cx, cy, cx + cs, cy + cs)); bg = Image.new('RGBA', c.size, (255, 255, 255, 255)); bg.alpha_composite(c)
    bg.convert('RGB').resize((N, N), Image.LANCZOS).save(os.path.join(D, 'base.png')); print('WROTE base.png'); sys.exit()
load = lambda n: np.asarray(Image.open(os.path.join(D, n)).convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32) if os.path.exists(os.path.join(D, n)) else None
base = load('base.png'); X, Y, W, H = S['cell']

def align(img):
    """改圖模型常把整張圖移幾個像素：拿臉外面一圈（頭髮、脖子）跟底圖比，找最合的位移。"""
    if img is None: return None
    m = np.zeros((N, N), bool); m[max(0, Y - 90):Y + H + 90, max(0, X - 90):X + W + 90] = True; m[Y:Y + H, X:X + W] = False
    g = lambda a: a.mean(axis=2); b = g(base); a = g(img); best = (1e9, 0, 0)
    for dy in range(-14, 15, 2):
        for dx in range(-14, 15, 2):
            e = np.abs(np.roll(a, (dy, dx), (0, 1)) - b)[m].mean()
            if e < best[0]: best = (e, dy, dx)
    print('  align', best); return np.roll(img, (best[1], best[2]), (0, 1))

def feather(rect, f):
    x, y, w, h = rect; m = Image.new('L', (N, N), 0); m.paste(255, (x + f, y + f, x + w - f, y + h - f))
    return np.asarray(m.filter(ImageFilter.GaussianBlur(f * .6))).astype(np.float32)[..., None] / 255

mix = lambda a, b, m: a * (1 - m) + b * m
rows = []
for name in S['list']:
    print(name); e0 = align(load(name + '.png')); e0 = base if e0 is None else e0
    e0 = mix(base, e0, feather(S['cell'], 14))                                   # 臉的外緣收回底圖，接縫才看不出來
    e2 = align(load(name + '-e2.png')); m2 = align(load(name + '-m2.png'))
    c1 = e0 if e2 is None else mix(e0, e2, feather(S['eye'], 10)); c2 = e0 if m2 is None else mix(e0, m2, feather(S['mouth'], 8))
    rows.append(np.concatenate([c[Y:Y + H, X:X + W] for c in (e0, c1, c2)], axis=1))
k = cs / N * 2; ow, oh = round(W * k), round(H * k)                             # 存成立繪上兩倍的解析度
al = np.asarray(art.crop((cx, cy, cx + cs, cy + cs)).resize((N, N), Image.LANCZOS))[Y:Y + H, X:X + W, 3:4].astype(np.float32)   # 立繪透明的地方圖集也透明
atlas = np.concatenate([np.concatenate([r, np.tile(al, (1, 3, 1))], axis=2) for r in rows], axis=0)
out = os.path.join(ROOT, 'skins', '_temp', 'art', 'expr', cid + '.webp'); os.makedirs(os.path.dirname(out), exist_ok=True)
Image.fromarray(atlas.clip(0, 255).astype('uint8'), 'RGBA').resize((ow * 3, oh * len(rows)), Image.LANCZOS).save(out, quality=90, method=6)
f = cs / N; b = [(cx + X * f) / art.width, (cy + Y * f) / art.height, W * f / art.width, H * f / art.height]
print('WROTE', out, os.path.getsize(out) // 1024, 'KB')
print("expr:{url:'skins/_temp/art/expr/%s.webp',box:[%s],list:%s}" % (cid, ','.join('%.4f' % v for v in b), json.dumps(S['list']).replace('"', "'")))
