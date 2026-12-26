# 人物比對：3D 模型跟參考影片（或立繪）的同一個角度逐一對齊，看像不像。每個角色建模完一定要跑，照結果修
# 用法：python tools/chara/three/likeness.py <art/three/角色> <參考角度圖資料夾，檔名 a000.png…a338.png> <輸出資料夾> [立繪正面圖]
#   輸出 body.png、head.png（每個角度三格：參考、3D、輪廓差。紅＝3D 少了、藍＝3D 多了）和 score.json
#   分數：overlap 是輪廓重疊（1 最像）；color 是各部位平均顏色差（0 最像，超過 20 肉眼就看得出來）。分數只用來找差最多的地方，像不像還是要看圖
import sys, os, json, subprocess, shutil, numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, REF, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.environ.setdefault('U2NET_HOME', os.path.expandvars(r'%LOCALAPPDATA%\chara-local\cut-models'))
from rembg import remove, new_session
ses = new_session('isnet-anime'); N = [0, 45, 90, 135, 180, 225, 270, 315]; H, W = 900, 640
shot = os.path.join(OUT, '_m.png'); subprocess.run([shutil.which('node'), 'tools/chara/three/shot.mjs', SRC, shot, ','.join(map(str, N)), '372,2050'], cwd=ROOT, check=True, env={**os.environ, 'BG': '#ff00ff'})
sheet = Image.open(shot).convert('RGB')
def fit(im, m):   # 縮放到同樣身高（頭頂到腳底）、左右以小腿置中（裙襬、手和馬尾會讓上半身偏）
    ys = np.where(m.any(1))[0]; y0, y1 = ys[0], ys[-1]; k = (H - 60) / (y1 - y0 + 1); b = m[int(y0 + .74 * (y1 - y0)):int(y0 + .8 * (y1 - y0))]; xs = np.where(b.any(0))[0]; cx = (xs[0] + xs[-1]) / 2
    box = (cx - W / 2 / k, y0 - 30 / k, cx + W / 2 / k, y0 - 30 / k + H / k); return im.transform((W, H), Image.EXTENT, box, Image.BICUBIC, fillcolor=(222, 222, 221)), np.array(Image.fromarray((m * 255).astype(np.uint8)).transform((W, H), Image.EXTENT, box, Image.BILINEAR)) > 127
def ref(p): im = Image.open(p).convert('RGB'); return fit(im, np.array(remove(im, session=ses, only_mask=True)) > 127)
def mod(i): im = sheet.crop((i % 4 * 440, i // 4 * 600, i % 4 * 440 + 440, i // 4 * 600 + 600)); a = np.array(im).astype(int); return fit(im, ~((a[..., 0] > 200) & (a[..., 1] < 60) & (a[..., 2] > 200)))
near = lambda a: min((f for f in os.listdir(REF) if f[0] == 'a' and f[1:4].isdigit()), key=lambda f: min(abs(int(f[1:4]) - a), 360 - abs(int(f[1:4]) - a)))
PART = {'頭': (0, .22), '上身': (.22, .47), '骨盆': (.47, .62), '腿': (.62, .88), '腳': (.88, 1)}; score = {}; body = []; head = []
for i, a in enumerate(N):
    r, rm = ref(os.path.join(REF, near(a))) if a or len(sys.argv) < 5 else ref(sys.argv[4]); m, mm = mod(i); s = {}
    for n, (p, q) in PART.items():
        y0, y1 = int(30 + p * (H - 60)), int(30 + q * (H - 60)); A, B = rm[y0:y1], mm[y0:y1]; I = A & B; s[n] = {'overlap': round(float(I.sum() / max(1, (A | B).sum())), 3), 'color': round(float(np.abs(np.array(r)[y0:y1][I].astype(float).mean(0) - np.array(m)[y0:y1][I].astype(float).mean(0)).mean()), 1) if I.any() else None}
    score[a] = s; d = np.full((H, W, 3), 235, np.uint8); d[rm & mm] = (120, 120, 126); d[rm & ~mm] = (226, 60, 60); d[mm & ~rm] = (60, 110, 230)
    mi = np.array(Image.fromarray((mm * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 127; m = Image.fromarray(np.where(mi[..., None], np.array(m), 222).astype(np.uint8)); T = [r, m, Image.fromarray(d)]; body.append([t.crop((100, 0, 540, H)) for t in T]); head.append([t.crop((170, 0, 470, 300)).resize((440, 440), Image.LANCZOS) for t in T])
for name, L in (('body', body), ('head', head)):
    w, h = L[0][0].size; c = Image.new('RGB', (w * 6, h * 4), 'white'); g = ImageDraw.Draw(c)
    for i, T in enumerate(L):
        for j, t in enumerate(T): c.paste(t, ((i % 2 * 3 + j) * w, i // 2 * h))
        g.text((i % 2 * 3 * w + 6, i // 2 * h + 6), str(N[i]), fill=(200, 0, 0))
    c.resize((c.width * 2 // 3, c.height * 2 // 3), Image.LANCZOS).save(os.path.join(OUT, name + '.png'))
json.dump(score, open(os.path.join(OUT, 'score.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('部位　輪廓重疊　顏色差（各角度平均）'); [print(n, round(np.mean([score[a][n]['overlap'] for a in N]), 3), round(np.mean([score[a][n]['color'] or 0 for a in N]), 1), '最差角度', min(N, key=lambda a: score[a][n]['overlap'])) for n in PART]
