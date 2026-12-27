# 會動的立繪：把劇情用的表情圖（眨眼、說話，skins/_temp/art/expr/<id>.webp）對到拆層用的原圖上，寫進 rig.json 的 expr（暫時版，2026-12-11）。
# 表情圖的位置是用「遊戲立繪的比例」記的；遊戲立繪是原圖去背裁切縮放來的，所以在原圖上找出同一塊在哪裡（比對顏色，找差最小的位置和比例）。
# 用法：python tools/chara/l2d-face.py <原圖> <遊戲立繪.webp> <x,y,w,h（data/chars/<代號>.js 的 art.expr.box）> <表情圖有幾列> <rig 資料夾> <表情圖網址>
import sys, json, os
import numpy as np
from PIL import Image
src, port, box, rows, out, url = sys.argv[1:7]; bx = [float(v) for v in box.split(',')]
A = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); P = Image.open(port).convert('RGBA'); PW, PH = P.size
x, y, w, h = bx[0] * PW, bx[1] * PH, bx[2] * PW, bx[3] * PH; cell = P.crop((round(x), round(y), round(x + w), round(y + h)))
rig = json.load(open(os.path.join(out, 'rig.json'))); UP = rig['up']; hb = [v / UP for v in rig['headBox']]; best = None
for s in np.arange(.55, 1.0, .005):                                   # 原圖一個像素 ＝ 遊戲立繪 1/s 個像素
    t = cell.resize((max(4, round(w * s)), max(4, round(h * s))), Image.LANCZOS); ta = np.asarray(t).astype(np.float32); tw, th = t.size; m = ta[..., 3:] / 255
    for oy in range(int(hb[1]), int(hb[3] - th) + 1, 2):
        for ox in range(int(hb[0]), int(hb[2] - tw) + 1, 2):
            d = (np.abs(A[oy:oy + th, ox:ox + tw] - ta[..., :3]) * m).sum() / (m.sum() * 3 + 1)
            if best is None or d < best[0]: best = (d, s, ox, oy, tw, th)
d, s, ox, oy, tw, th = best
for oy2 in range(oy - 2, oy + 3):                                      # 細找到一個像素
    for ox2 in range(ox - 2, ox + 3):
        t = cell.resize((tw, th), Image.LANCZOS); ta = np.asarray(t).astype(np.float32); m = ta[..., 3:] / 255; dd = (np.abs(A[oy2:oy2 + th, ox2:ox2 + tw] - ta[..., :3]) * m).sum() / (m.sum() * 3 + 1)
        if dd < d: d, ox, oy = dd, ox2, oy2
rig['expr'] = {'url': url, 'rows': int(rows), 'x': round(ox * UP, 1), 'y': round(oy * UP, 1), 'w': round(w * s * UP, 1), 'h': round(h * s * UP, 1)}
json.dump(rig, open(os.path.join(out, 'rig.json'), 'w')); print('比例', round(s, 3), '位置', ox, oy, '平均色差', round(d, 2), rig['expr'])
