# 八角度設定圖的本機步驟（暫時版，2026-12-12）。給 turn8.mjs 呼叫：
#   prep  <去背立繪.webp> <輸出.png>          立繪放到灰底 832×1216（人物高度佔 88%），當改圖的輸入
#   norm  <資料夾>                           把 a*.png 的人物縮放、置中到一樣大（高度 88%、腳底對齊），存 n*.png；090 用 270 左右鏡像
#   sheet <資料夾> <輸出.png>                 八張並排的總覽圖
import sys, os, numpy as np
from PIL import Image, ImageOps
W, H, BG, FILL = 832, 1216, (221, 221, 221), .88
ANG = ['000', '045', '090', '135', '180', '225', '270', '315']
def place(im, alpha=None):
    """把人物（RGBA 或 RGB＋底色判斷）縮到高度 FILL、水平置中、腳底固定在 95% 的位置"""
    if im.mode != 'RGBA':
        px = np.asarray(im.convert('RGB')).astype(int); bg = np.median(np.concatenate([px[:6].reshape(-1, 3), px[:, :6].reshape(-1, 3), px[:, -6:].reshape(-1, 3)]), axis=0)
        m = np.abs(px - bg).sum(axis=2) > 36; ys, xs = np.nonzero(m); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    else: box = im.getbbox()
    c = im.crop(box); k = H * FILL / c.height; c = c.resize((max(1, round(c.width * k)), round(H * FILL)), Image.LANCZOS)
    out = Image.new('RGB', (W, H), BG); x, y = (W - c.width) // 2, round(H * .95) - c.height
    out.paste(c, (x, y), c if c.mode == 'RGBA' else None); return out
cmd = sys.argv[1]
if cmd == 'prep': place(Image.open(sys.argv[2]).convert('RGBA')).save(sys.argv[3])
elif cmd == 'norm':
    d = sys.argv[2]
    for a in ANG:
        p = os.path.join(d, 'a%s.png' % a)
        if a == '090' and not os.path.exists(p) and os.path.exists(os.path.join(d, 'a270.png')): im = ImageOps.mirror(Image.open(os.path.join(d, 'a270.png')))
        elif os.path.exists(p): im = Image.open(p)
        else: continue
        place(im.convert('RGB')).save(os.path.join(d, 'n%s.png' % a))
elif cmd == 'sheet':
    d = sys.argv[2]; ims = [Image.open(os.path.join(d, 'n%s.png' % a)) if os.path.exists(os.path.join(d, 'n%s.png' % a)) else Image.new('RGB', (W, H), (90, 0, 0)) for a in ANG]
    extra = [Image.open(p) for p in sys.argv[4:]]; t = extra + ims
    s = Image.new('RGB', (len(t) * 240, 351)); [s.paste(i.convert('RGB').resize((240, 351)), (k * 240, 0)) for k, i in enumerate(t)]; s.save(sys.argv[3])
