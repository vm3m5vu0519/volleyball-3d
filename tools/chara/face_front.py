# 把「沒有頭髮的臉」拆成五官，重排成一張正面的臉圖（給 face_project.py 貼到模型上）。
# 立繪的頭是斜的、兩隻眼睛畫得不一樣，直接投影會一大一小還帶雜線；這裡只取畫得乾淨的那隻眼睛和眉毛，轉正後左右鏡射。
#   python tools/chara/face_front.py <設定.json> <輸出.png> <輸出標記.json> [睜眼層.png] [閉眼層.png] [眉毛層.png]（設定要有 src_closed、eye_closed）
# 設定：{"src":圖, "roll":圖上要順時針轉幾度才是正的, "eye":[x0,y0,x1,y1], "iris":[x,y], "brow":[...], "mouth":[...], "mouthc":[x,y],
#        "pxm":每公尺幾像素, "eyex":模型眼睛離中線幾公尺, "eyez":眼睛高度, "mouthz":嘴高度, "chinz":, "topz":}
import sys, json, math, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
C = json.load(open(sys.argv[1], encoding='utf8')); src = Image.open(C['src']).convert('RGBA'); A = np.asarray(src).astype(np.float32) / 255
skin = np.median(A[A[..., 3] > .98][:, :3], axis=0); print('skin', skin.round(3))
def patch(box, dark_left=None, arr=None):
    x0, y0, x1, y1 = box; p = (A if arr is None else arr)[y0:y1, x0:x1].copy(); d = np.abs(p[..., :3] - skin).max(2); m = d > .07
    if dark_left is not None:                                   # 靠臉邊的那一段只收黑色的（睫毛），避開臉的輪廓線
        k = dark_left - x0; m[:, :k] &= p[:, :k, :3].max(2) < .45
    m = ndi.binary_fill_holes(ndi.binary_closing(m, iterations=3)); lab, n = ndi.label(m)
    if n: sz = ndi.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s >= 12])   # 去掉小雜點
    a = ndi.gaussian_filter(ndi.binary_dilation(m, iterations=2).astype(np.float32), 1.2); p[..., 3] = np.clip(a * 1.3, 0, 1)
    return Image.fromarray((p * 255).astype('uint8'), 'RGBA')
def rot(im, c):                                                # 繞 c（小圖上的座標）順時針轉 roll 度，回傳轉好的圖和 c 的新位置
    W = max(im.size) * 3; big = Image.new('RGBA', (W, W), (0, 0, 0, 0)); ox, oy = W // 2 - int(c[0]), W // 2 - int(c[1]); big.paste(im, (ox, oy))
    return big.rotate(-C['roll'], resample=Image.BICUBIC, center=(W // 2, W // 2)), (W // 2, W // 2)
S = C['pxm']; N = 1024; cx = N // 2; zy = lambda z: N / 2 - (z - 1.50) * S
out = Image.new('RGBA', (N, N), tuple(int(v * 255) for v in skin) + (255,))
# 淡淡的腮紅
bl = np.zeros((N, N), np.float32)
for sx in (-1, 1): bl[int(zy(C['eyez'] - .030)), int(cx + sx * C['eyex'] * S * 1.05)] = 1
bl = ndi.gaussian_filter(bl, [S * .011, S * .019]); bl = bl / bl.max() * C.get('blush', .5); o = np.asarray(out).astype(np.float32) / 255
o[..., :3] += bl[..., None] * (np.array(C.get('blushc', [0, -.05, -.035]), np.float32)); out = Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8'), 'RGBA')
feat = Image.new('RGBA', (N, N), (0, 0, 0, 0))               # 只有眼睛和眉毛、其餘透明：給「眼睛透過瀏海」用
feat2 = Image.new('RGBA', (N, N), (0, 0, 0, 0))              # 閉眼那一層
featb = Image.new('RGBA', (N, N), (0, 0, 0, 0))              # 眉毛自己一層（眨眼時不動）
LAYERS = len(sys.argv) > 5                                     # 有要閉眼層時，眼睛只畫在薄片上、不畫進皮膚（眨眼才換得掉）
def put(im, c, at, flip=False, to=()):
    r, rc = rot(im, c)
    if flip: r = r.transpose(Image.FLIP_LEFT_RIGHT); rc = (r.width - rc[0], rc[1])
    for t in to: t.alpha_composite(r, (int(round(at[0] - rc[0])), int(round(at[1] - rc[1]))))
ex, ey = C['eye'][:2]; ic = (C['iris'][0] - ex, C['iris'][1] - ey); eye = patch(C['eye'], C.get('dark_left'))
if LAYERS:
    A2 = np.asarray(Image.open(C['src_closed']).convert('RGBA')).astype(np.float32) / 255; cb = C['eye_closed']
    ec = patch(cb, C.get('dark_left'), A2)
    e = np.asarray(ec).astype(np.float32) / 255; keep = C.get('closed_keep', 0)
    if keep:                                                    # 只留上面那條弧線，垂下來的睫毛切掉（像梳子，不好看）
        on = e[..., 3] > .5
        for x in range(e.shape[1]):
            ys = np.nonzero(on[:, x])[0]
            if len(ys): t = ys[0] + keep; e[t:, x, 3] *= np.clip(1 - (np.arange(e.shape[0] - t)) / 3, 0, 1)
    lab, n = ndi.label(e[..., 3] > .3)                           # 只留最大的一塊，眼尾斷掉的小黑點清掉
    if n > 1: sz = ndi.sum(e[..., 3] > .3, lab, range(1, n + 1)); e[..., 3] *= ndi.binary_dilation(lab == (int(np.argmax(sz)) + 1), iterations=3)
    e[..., :3] *= C.get('closed_dark', 1.0)                     # 顏色壓深，跟睜眼的眼線一致
    ec = Image.fromarray((e * 255).astype('uint8'), 'RGBA'); eyec = Image.new('RGBA', eye.size, (0, 0, 0, 0)); eyec.paste(ec, (cb[0] - ex, cb[1] - ey))   # 對齊到睜眼那塊的座標
bx, by = C['brow'][:2]; brow = patch(C['brow']); th = math.radians(C['roll'])
bc = ((C['brow'][0] + C['brow'][2]) / 2, (C['brow'][1] + C['brow'][3]) / 2); dx, dy = bc[0] - C['iris'][0], bc[1] - C['iris'][1]
bo = (dx * math.cos(th) - dy * math.sin(th), dx * math.sin(th) + dy * math.cos(th))                 # 眉毛相對眼睛的位置（轉正後）
for sx in (-1, 1):                                             # -1：角色的右眼（畫面左邊），用原圖；+1：左眼，鏡射
    at = (cx + sx * C['eyex'] * S, zy(C['eyez']))
    put(eye, ic, at, flip=sx > 0, to=[feat] if LAYERS else [out, feat]); put(brow, (bc[0] - bx, bc[1] - by), (at[0] - sx * bo[0], at[1] + bo[1] + C.get('browdy', 0)), flip=sx > 0, to=[out, featb] if LAYERS else [out, feat])
    if LAYERS: put(eyec, ic, at, flip=sx > 0, to=[feat2])
mx, my = C['mouth'][:2]; put(patch(C['mouth']), (C['mouthc'][0] - mx, C['mouthc'][1] - my), (cx, zy(C['mouthz'])), to=[out])
if 'nosez' in C:                                               # 鼻子：一個很淡的小點（立繪幾乎沒畫鼻子）
    n = np.zeros((N, N), np.float32); n[int(zy(C['nosez'])), cx] = 1; n = ndi.gaussian_filter(n, [2.2, 3.2]); n = n / n.max() * .55
    o = np.asarray(out).astype(np.float32) / 255; o[..., :3] = o[..., :3] * (1 - n[..., None]) + np.array([.80, .52, .48], np.float32) * n[..., None]
    out = Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8'), 'RGBA')
out.save(sys.argv[2])
if len(sys.argv) > 4: feat.save(sys.argv[4])
if LAYERS: feat2.save(sys.argv[5])
if len(sys.argv) > 6: featb.save(sys.argv[6])
json.dump({'eyeR': [cx - C['eyex'] * S, zy(C['eyez'])], 'eyeL': [cx + C['eyex'] * S, zy(C['eyez'])], 'mouth': [cx, zy(C['mouthz'])],
           'chin': [cx, zy(C['chinz'])], 'top': [cx, zy(C['topz'])]}, open(sys.argv[3], 'w'))
print('WROTE', sys.argv[2])
