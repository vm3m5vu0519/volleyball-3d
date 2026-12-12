# 用八角度設定圖校正模型（暫時版，2026-12-12）：把模型的 8 張算圖（turn_compare.py 產生）跟設定圖對齊後疊在一起。
# 用法：python tools/chara/turn_overlay.py <設定圖資料夾> <設定圖檔名樣式，例 n{a}.png> <模型算圖資料夾> <輸出資料夾>
#   每個角度輸出一張 cmp-<角度>.png：設定圖｜模型｜輪廓差（綠＝設定圖有、模型沒有；紅＝模型多出來；灰＝兩邊都有），另外 sheet.png 是 8 個角度的總覽，並印出每個角度輪廓的重疊率
import sys, os, numpy as np
from PIL import Image
ref, pat, mdl, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); W, H, FILL = 832, 1216, .88
def fit(im):
    px = np.asarray(im.convert('RGB')).astype(int); bg = np.median(np.concatenate([px[:6].reshape(-1, 3), px[:, :6].reshape(-1, 3), px[:, -6:].reshape(-1, 3)]), axis=0)
    from scipy import ndimage as ndi
    near = np.abs(px - bg).sum(axis=2) <= 36; lab, n = ndi.label(near); edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1]); edge.discard(0)
    m = ~np.isin(lab, list(edge)); m = ndi.binary_opening(m, iterations=1)   # 背景＝顏色像底色、而且連得到圖的邊；被人包住的白色（衣服、眼白）算人
    ys, xs = np.nonzero(m); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    c = im.convert('RGB').crop(box); cm = Image.fromarray((m[box[1]:box[3], box[0]:box[2]] * 255).astype('uint8')); k = H * FILL / c.height; sz = (max(1, round(c.width * k)), round(H * FILL))
    o = Image.new('RGB', (W, H), (221, 221, 221)); om = Image.new('L', (W, H), 0); x, y = (W - sz[0]) // 2, round(H * .95) - sz[1]
    o.paste(c.resize(sz, Image.LANCZOS), (x, y), cm.resize(sz, Image.LANCZOS)); om.paste(cm.resize(sz, Image.LANCZOS), (x, y)); return o, np.asarray(om) > 127
rows = []
for a in ['000', '045', '090', '135', '180', '225', '270', '315']:
    pr, pm = os.path.join(ref, pat.replace('{a}', a)), os.path.join(mdl, 'm%s.png' % a)
    if not (os.path.exists(pr) and os.path.exists(pm)): continue
    ri, rm = fit(Image.open(pr)); mi, mm = fit(Image.open(pm)); d = np.full((H, W, 3), 245, np.uint8); d[rm & mm] = (150, 150, 150); d[rm & ~mm] = (30, 170, 60); d[mm & ~rm] = (220, 50, 50)
    iou = (rm & mm).sum() / max(1, (rm | mm).sum()); print(a, '輪廓重疊率', round(float(iou), 3))
    s = Image.new('RGB', (3 * W, H)); s.paste(ri, (0, 0)); s.paste(mi, (W, 0)); s.paste(Image.fromarray(d), (2 * W, 0)); s.save(os.path.join(out, 'cmp-%s.png' % a)); rows.append(s.resize((3 * 208, 304)))
sh = Image.new('RGB', (4 * 624, 2 * 304)); [sh.paste(r, ((i % 4) * 624, (i // 4) * 304)) for i, r in enumerate(rows)]; sh.save(os.path.join(out, 'sheet.png'))
