# 把 Muse 產的 360 度轉圈影片拆成建模用的參考圖
# 用法：python tools/chara/three/video_sheets.py <影片> <輸出資料夾> [--n 16]
#   輸出：angles.jpg（n 個角度的總表）、turn.png（正面、側面、背面排成一張白底圖，給 measure.py 量尺寸）、head.jpg（頭部放大）、a000.png…（每個角度的原圖）
#   轉完一圈停住不動的部分會自動去掉。角度是照時間平均分的，影片轉速不均時會差幾度
import sys, os, subprocess, tempfile, glob, numpy as np
from PIL import Image, ImageDraw
A = sys.argv[1:]; V, O = A[0], A[1]; N = int(A[A.index('--n') + 1]) if '--n' in A else 16; os.makedirs(O, exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', V, os.path.join(t, '%05d.png')], check=True); fs = sorted(glob.glob(os.path.join(t, '*.png'))); im = [np.array(Image.open(f).convert('RGB')) for f in fs]
sm = [i[::6, ::6].astype(int) for i in im]; d = np.array([np.abs(b - a).mean() for a, b in zip(sm, sm[1:])]); d = np.array([np.median(d[max(0, i - 4):i + 5]) for i in range(len(d))]); on = np.where(d > .25 * np.median(d[d > np.percentile(d, 30)]))[0]; a0, a1 = on[0], on[-1] + 1
# 一圈的終點：後三分之一裡跟第一格最像的那格
q = [np.abs(s - sm[a0]).mean() for s in sm]; lo = a0 + (a1 - a0) * 2 // 3; end = lo + int(np.argmin(q[lo:a1 + 1])); print(f'共 {len(im)} 格，轉動 {a0}～{end}，跟起點的差 {q[end]:.1f}（超過 6 表示沒轉回原位或角色變形）')
bg = np.median(np.concatenate([im[0][:20, :20].reshape(-1, 3), im[0][:20, -20:].reshape(-1, 3)]), 0)
pick = [im[int(round(a0 + (end - a0) * i / N))] for i in range(N)]; h, w = pick[0].shape[:2]
for i, m in enumerate(pick): Image.fromarray(m).save(os.path.join(O, f'a{round(360 * i / N):03d}.png'))
c = N // 2 if N <= 16 else 8; H = 620; W = int(w * H / h); s = Image.new('RGB', (W * c, H * -(-N // c)), 'white')
for i, m in enumerate(pick): x = Image.fromarray(m).resize((W, H), 1); ImageDraw.Draw(x).text((5, 5), f'{round(360 * i / N)}', fill=(220, 0, 0)); s.paste(x, (i % c * W, i // c * H))
s.save(os.path.join(O, 'angles.jpg'), quality=94)
fg = lambda m: np.abs(m.astype(int) - bg).max(2) > 26; ys = np.where(fg(pick[0]).sum(1) > .03 * w)[0]; y0, y1 = ys[0], ys[-1]
side = [pick[N // 4], pick[N * 3 // 4]]
def face(m):   # 臉在頭的哪一邊：膚色的重心減整顆頭的重心（負的＝臉朝左）
    t = m[y0:y0 + int((y1 - y0) * .17)].astype(int); f = fg(m)[y0:y0 + int((y1 - y0) * .17)]; k = f & (t[..., 0] > 190) & (t[..., 0] - t[..., 2] > 22) & (t[..., 0] - t[..., 2] < 75) & (t[..., 1] > 150); return np.where(k)[1].mean() - np.where(f)[1].mean() if k.sum() > 20 else 0
left = min(side, key=face)
row = [pick[0], left, pick[N // 2]]; T = Image.new('RGB', (w * 3 + 80, h), 'white')
for i, m in enumerate(row): k = m.copy(); k[~fg(m)] = 255; T.paste(Image.fromarray(k), (20 + i * (w + 20), 0))
T.save(os.path.join(O, 'turn.png'))
hh = int((y1 - y0) * .2); cx = w // 2; Z = Image.new('RGB', (420 * min(N, 8), 420), 'white')
for i in range(min(N, 8)): m = pick[i * N // min(N, 8)]; Z.paste(Image.fromarray(m[max(0, y0 - 8):y0 + hh, max(0, cx - hh // 2 - 4):cx + hh // 2 + 4]).resize((420, 420), Image.LANCZOS), (i * 420, 0))
Z.save(os.path.join(O, 'head.jpg'), quality=94); print('輸出', O)
