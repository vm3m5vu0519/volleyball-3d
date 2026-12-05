# 立繪去背（暫時版，2026-12-05）：純色底的立繪 → 透明底 WebP，給遊戲大廳用。
#
# 用法（環境是工具端獨立的一套，不在專案裡；建法見 .claude/skills/chara-studio/SKILL.md 檔尾「附：立繪去背」）：
#   %LOCALAPPDATA%\chara-local\venv-cut\Scripts\python.exe tools/chara/cutout.py <輸入圖> <輸出.webp> [--h 1600] [--q 86] [--check out/lobby]
#
# 做法：
#   1. 前景分割（rembg 的 isnet-anime，動漫專用）。白頭髮、白衣服配淺色底，單純把底色變透明會吃掉頭髮和衣服，所以先用分割決定「哪裡是人」。
#   2. 用底色修正分割結果：
#      - 分割說是人、但顏色跟底色幾乎一樣而且連得到圖的外面 → 是沒切乾淨的底，改透明。
#      - 分割說是底、但被人包住而且顏色不是底色 → 是破洞，補回來。
#   3. 去邊：邊緣半透明的像素把混進去的底色扣掉（不然放到深色背景上會有一圈亮邊），再把邊緣往內收一點點。
#   4. 裁掉四周空白、縮到指定高度、存 WebP。
#   --check 會另外輸出三張檢查圖（深色底、洋紅底、透明度灰階），存檔前自己看一遍：頭髮和白衣服沒有破洞、沒有亮邊、腳和球都在。
import argparse, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--h', type=int, default=1600, help='成品高度（像素）')
ap.add_argument('--q', type=int, default=86, help='WebP 品質')
ap.add_argument('--model', default='isnet-anime')
ap.add_argument('--white', type=int, default=0, help='1＝衣服或球的顏色跟底色幾乎一樣（白衣服配白底）：被線條圍住的小塊只有在分割也說是底的時候才挖掉，人裡面一律補實')
ap.add_argument('--check', default='', help='檢查圖要存到哪個資料夾（不給就不存）')
a = ap.parse_args()
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

# 分割模型放工具端（約 170 MB），不進專案
os.environ.setdefault('U2NET_HOME', os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'chara-local', 'cut-models'))
from rembg import remove, new_session

im = Image.open(a.src).convert('RGB')
rgb = np.asarray(im).astype(np.float32)
H, W = rgb.shape[:2]
mask = np.asarray(remove(im, session=new_session(a.model), only_mask=True)).astype(np.float32) / 255.0

# 底色：四邊一圈像素的中位數
edge = np.concatenate([rgb[:8].reshape(-1, 3), rgb[-8:].reshape(-1, 3), rgb[:, :8].reshape(-1, 3), rgb[:, -8:].reshape(-1, 3)])
bg = np.median(edge, axis=0)
dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))           # 每個像素離底色多遠
print('底色', bg.round().tolist(), '圖', W, 'x', H)

# 2a. 顏色幾乎等於底色、而且從圖的邊界連得到 → 一定是底
near = dist < 14
lab, n = ndi.label(near)
border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
out_bg = np.isin(lab, border[border > 0])
# 被線條圍住的底色小塊（手臂和身體之間的空隙、外套邊緣草稿線圍起來的地方）：顏色很平、又貼近外面的底 → 也是底
sizes = ndi.sum(near, lab, index=np.arange(1, n + 1))
pocket = np.zeros_like(out_bg)                           # 這一步新認出來的小塊
far = ndi.distance_transform_edt(~out_bg)                # 每個像素離「確定是底」的地方多遠
for i in np.where(sizes > 60)[0] + 1:
    if i in border: continue
    blob = lab == i
    if dist[blob].mean() < 9 and (mask[blob].mean() < 0.5 if a.white else (far[blob].min() < 30 or mask[blob].mean() < 0.5)): out_bg |= blob; pocket |= blob
alpha = mask.copy()
soft = np.clip((dist - 6) / 22, 0, 1)                   # 底色附近的柔邊（0＝就是底色）
alpha = np.where(ndi.binary_dilation(out_bg, iterations=2), np.minimum(alpha, soft), alpha)
# 小塊的邊上常留一圈比底色亮一點的細線（產圖時的殘影）：只在小塊周圍 4 像素內，用比較寬的柔邊擦掉（不動外輪廓，免得啃到白頭髮和鞋子）
alpha = np.where(ndi.binary_dilation(pocket, iterations=4), np.minimum(alpha, np.clip((dist - 12) / 60, 0, 1)), alpha)
alpha[out_bg] = 0
# 分割沒把握（不到六成）、顏色又接近底色的地方：多半是貼在輪廓外面的草稿線殘影 → 擦掉
alpha = np.where((mask < 0.6) & (dist < 45), 0, alpha)

# 2b. 破洞：分割說透明、但被前景包住、顏色不是底色 → 補回來
fg = alpha > 0.5
filled = ndi.binary_fill_holes(fg)
hole = filled & ~fg & (dist > 20)
alpha[hole] = 1.0
# 前景裡面半透明、顏色又明顯不是底色的地方（白衣服上被削弱的區塊）也補實
inner = ndi.binary_erosion(filled, iterations=6)
alpha = np.where(inner & (dist > 20), 1.0, alpha)
if a.white:
    solid = ndi.binary_fill_holes(mask > 0.5)
    alpha = np.where(ndi.binary_erosion(solid, iterations=3) & (mask > 0.5), 1.0, alpha)
# 只留最大的一塊加上夠大的碎片（去掉飄在外面的雜點）
lab2, n2 = ndi.label(alpha > 0.05)
if n2 > 1:
    sz = ndi.sum(np.ones_like(alpha), lab2, index=np.arange(1, n2 + 1))
    keep = np.isin(lab2, np.where(sz > max(200, sz.max() * 0.01))[0] + 1)
    alpha = np.where(keep, alpha, 0)

# 3. 去邊：邊緣往內收一點，半透明像素扣掉底色
alpha = np.clip((alpha - 0.12) / 0.80, 0, 1)
a3 = alpha[..., None]
semi = (alpha > 0.02) & (alpha < 0.98)
col = rgb.copy()
col[semi] = np.clip((rgb[semi] - (1 - a3[semi]) * bg) / np.maximum(a3[semi], 0.15), 0, 255)
# 很透明的像素扣底色會被放大成亮點（深色背景上變成一條白線）→ 越透明越改用「最近的實心像素」的顏色
_, (iy, ix) = ndi.distance_transform_edt(alpha < 0.95, return_indices=True)
w = np.clip((alpha - 0.3) / 0.5, 0, 1)[..., None]
col = np.where(semi[..., None], w * col + (1 - w) * rgb[iy, ix], col)

rgba = np.dstack([col, alpha * 255]).round().astype(np.uint8)
ys, xs = np.where(alpha > 0.03)
pad = 12
box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(W, xs.max() + pad), min(H, ys.max() + pad))
cut = Image.fromarray(rgba, 'RGBA').crop(box)
if cut.height != a.h: cut = cut.resize((round(cut.width * a.h / cut.height), a.h), Image.LANCZOS)
os.makedirs(os.path.dirname(os.path.abspath(a.dst)), exist_ok=True)
cut.save(a.dst, 'WEBP', quality=a.q, method=6, alpha_quality=90)
print('輸出', a.dst, cut.size, round(os.path.getsize(a.dst) / 1024), 'KB')

if a.check:
    os.makedirs(a.check, exist_ok=True)
    name = os.path.splitext(os.path.basename(a.dst))[0]
    back = Image.open(a.dst).convert('RGBA')   # 用存出來的檔案檢查，不是用記憶體裡的
    for tag, c in (('dark', (22, 22, 36)), ('magenta', (255, 0, 255))):
        bgim = Image.new('RGBA', back.size, c + (255,)); bgim.alpha_composite(back)
        bgim.convert('RGB').save(os.path.join(a.check, f'cut-{name}-{tag}.png'))
    back.getchannel('A').save(os.path.join(a.check, f'cut-{name}-alpha.png'))
    al = np.asarray(back.getchannel('A'))
    print('檢查圖存到', a.check, '｜不透明', round(float((al > 250).mean()) * 100, 1), '%｜半透明', round(float(((al > 5) & (al <= 250)).mean()) * 100, 1), '%')
