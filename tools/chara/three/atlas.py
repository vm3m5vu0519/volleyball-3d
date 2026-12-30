# 把一個角色的好幾張貼圖拼成一張（import_glb.mjs 用）。輸入 JSON：{size, items:[{key,file,min,pad}], iris, light, out}；輸出每張放在哪裡（0～1）
import sys, json
from PIL import Image
o = json.load(open(sys.argv[1], encoding='utf-8')); S = o['size']; im = {}
for it in o['items']: im[it['key']] = Image.open(it['file']).convert('RGB')
# 眼睛的亮點疊進虹膜：原檔是分開兩層、亮點有透明度，遊戲併成一張
if o.get('light'):
    L = Image.open(o['light']).convert('RGBA'); I = im[o['iris']]; w, h = I.size
    for s, cx in ((1, .25), (-1, .75)):
        a = L if s > 0 else L.transpose(Image.FLIP_LEFT_RIGHT); u, v = .2375 / .40, .475 / .40; a = a.resize((max(1, round(w * u)), max(1, round(h * v))), Image.LANCZOS); lay = Image.new('RGBA', I.size); lay.paste(a, (round(w * cx - a.width / 2), round(h * .5 - a.height / 2)))
        half = Image.new('L', I.size, 0); half.paste(255, (0, 0, w // 2, h) if s > 0 else (w // 2, 0, w, h)); al = Image.composite(lay.getchannel('A'), Image.new('L', I.size, 0), half); I = Image.composite(lay.convert('RGB'), I, al)
    im[o['iris']] = I
# 貼圖座標會超出圖外的（臉：額頭上緣、臉側）：把邊緣的顏色往外延伸，不然會取到隔壁的圖
raw = {k: v.size for k, v in im.items()}
for it in o['items']:
    e = it.get('ext')
    if not e: continue
    I = im[it['key']]; w, h = I.size; l, t, r, b = [round(v * s) for v, s in zip(e, (w, h, w, h))]; N = Image.new('RGB', (w + l + r, h + t + b)); N.paste(I, (l, t))
    if t: N.paste(I.crop((0, 0, w, 1)).resize((w, t)), (l, 0))
    if b: N.paste(I.crop((0, h - 1, w, h)).resize((w, b)), (l, t + h))
    H = N.height
    if l: N.paste(N.crop((l, 0, l + 1, H)).resize((l, H)), (0, 0))
    if r: N.paste(N.crop((l + w - 1, 0, l + w, H)).resize((r, H)), (l + w, 0))
    im[it['key']] = N
def pack(k):
    B = []
    for it in o['items']:
        w, h = im[it['key']].size; f = max(k, min(1, it.get('min', 0) / max(w, h))); f = min(1, f); B.append((max(4, round(w * f)), max(4, round(h * f)), it['key']))
    B.append((16, 16, 'white')); B.sort(key=lambda b: -b[1]); x = y = 0; row = 0; R = {}
    for w, h, n in B:
        w2, h2 = w + 8, h + 8
        if w2 > S: return None
        if x + w2 > S: x = 0; y += row; row = 0
        if y + h2 > S: return None
        R[n] = (x + 4, y + 4, w, h); x += w2; row = max(row, h2)
    return R
a, b = .02, 1.
for _ in range(22):
    m = (a + b) / 2
    if pack(m): a = m
    else: b = m
R = pack(a); A = Image.new('RGB', (S, S), (255, 255, 255))
for n, (x, y, w, h) in R.items():
    p = Image.new('RGB', (w, h), (255, 255, 255)) if n == 'white' else im[n].resize((w, h), Image.LANCZOS); big = p.resize((w, h)); 
    for dx, dy in ((-4, 0), (4, 0), (0, -4), (0, 4), (-2, -2), (2, 2), (-2, 2), (2, -2)): A.paste(big, (x + dx, y + dy))
    A.paste(p, (x, y))
A.save(o['out'], quality=91, subsampling=0); E = {str(it['key']): it.get('ext') or [0, 0, 0, 0] for it in o['items']}
def rect(n, x, y, w, h):
    l, t, r, b = E.get(n, [0, 0, 0, 0]); W, H = w / (1 + l + r), h / (1 + t + b); return [(x + l * W) / S, (y + t * H) / S, W / S, H / S]
print(json.dumps({'k': round(a, 3), 'r': {n: rect(n, *v) for n, v in R.items()}, 'px': {n: list(im[n].size) for n in im}}))
