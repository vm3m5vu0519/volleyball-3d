# 會動的立繪：把一張立繪拆成「身體／頭（含頭髮）／臉」（暫時版，2026-12-11）。
# 試過不行的：叫改圖模型「只留某個零件」（會放大、移位、重畫）；叫它「拿掉頭髮變光頭」（畫出來的頭比頭髮底下的頭大、位置偏，對不上）。
# 可以的：叫它「拿掉整顆頭、留脖子」（nohead.png）——身體和脖子的位置不會跑。所以：
#   頭＝原圖上有、沒頭的圖上沒有的那一塊（頭髮和臉一起，都是原圖的像素）
#   身體＝原圖，頭那一塊換成沒頭的圖（被頭擋住的脖子、領口就有了）
#   臉＝頭裡面膚色的那一塊（顯示時固定不動，蓋在會擺動的頭髮上面）
# 用法：python tools/chara/l2d-split.py <原圖> <nohead.png> <輸出資料夾> [放大倍數=1.5]
#   輸出 parts/body.webp、head.webp、face.webp、rig.json，和檢查圖 check.png
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
os.environ.setdefault('U2NET_HOME', os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'chara-local', 'cut-models'))
from rembg import remove, new_session
src, nohead, out = sys.argv[1:4]; UP = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
os.makedirs(os.path.join(out, 'parts'), exist_ok=True)
A = Image.open(src).convert('RGB'); W, H = A.size; C = Image.open(nohead).convert('RGB').resize((W, H), Image.LANCZOS)
ses = new_session('isnet-anime'); aA, aC = [np.asarray(remove(im, session=ses, only_mask=True)).astype(np.float32) / 255 for im in (A, C)]
aA, aC = [np.asarray(Image.fromarray((x * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.4))).astype(np.float32) / 255 for x in (aA, aC)]   # 分割的邊緣有鋸齒和網點，先抹順
f = lambda im: np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32); a, c = f(A), f(C)
# 頭：原圖是人、沒頭的圖那裡不是人（或顏色差很多）。取最上面的一大塊，往下只到脖子多一點
m = (aA > .5) & ((aC < .5) | (np.abs(a - c).sum(axis=2) > 90)); m = ndi.binary_opening(m, iterations=1)
lab, n = ndi.label(m); obj = ndi.find_objects(lab); big = [i for i in range(n) if (lab[obj[i]] == i + 1).sum() > 1500]; k = min(big, key=lambda i: obj[i][0].start)
ys = np.nonzero((aC[:, obj[k][1]] < .5).all(axis=1))[0]; top = obj[k][0].start; stump = next((y for y in range(top + 20, H) if (aC[y, obj[k][1]] > .5).any()), obj[k][0].stop)   # 沒頭的圖上脖子從哪一列開始
hh = stump - top; lim = stump + int(hh * .28); m[lim:] = False; lab, n = ndi.label(m); k = max(range(1, n + 1), key=lambda i: (lab == i).sum()); head = ndi.binary_fill_holes(ndi.binary_closing(lab == k, iterations=2))
ys, xs = np.nonzero(head); hx0, hx1, hy0, hy1 = xs.min(), xs.max(), ys.min(), ys.max(); print('head box', hx0, hy0, hx1, hy1, 'stump y', stump)
# 臉：頭裡面膚色的地方（紅＞綠＞藍、很亮、不是白也不是橘），最大的一塊，洞（眼睛、嘴）補起來
R, G, Bc = [np.asarray(A)[..., i].astype(int) for i in range(3)]
skin = head & (R > 215) & (R - Bc > 12) & (R - Bc < 75) & (G > 170) & (R >= G); skin = ndi.binary_opening(skin, iterations=1); lab, n = ndi.label(skin)
face = ndi.binary_fill_holes(ndi.binary_closing(lab == max(range(1, n + 1), key=lambda i: (lab == i).sum()), iterations=4)); face = ndi.binary_erosion(face, iterations=2)
soft = lambda mk, r=1.0: np.asarray(Image.fromarray((mk * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
edge = lambda al: np.clip((al - .15) / .7, 0, 1)                                   # 邊緣收一點，少帶到底色
# 去邊：邊緣半透明的像素把混進去的底色扣掉（不然放到深色背景上有一圈亮邊）
def clean(im, al):
    px = np.asarray(im).astype(np.float32); bg = np.median(np.concatenate([px[:6].reshape(-1, 3), px[-6:].reshape(-1, 3), px[:, :6].reshape(-1, 3), px[:, -6:].reshape(-1, 3)]), axis=0)
    e = edge(al)[..., None]; return Image.fromarray(np.clip(np.where((e > .02) & (e < .98), (px - (1 - e) * bg) / np.maximum(e, .25), px), 0, 255).astype('uint8'))
A2, C2 = clean(A, aA), clean(C, aC)
rgba = lambda im, alpha: Image.fromarray(np.dstack([np.asarray(im), (np.clip(alpha, 0, 1) * 255).astype('uint8')]), 'RGBA')
# 身體那一層：頭的範圍換成沒頭的圖；但脖子旁邊、髮尾蓋住肩膀領口的地方留著原圖的頭髮當墊底，頭偏的時候才不會露出縫
rowsY = np.arange(H)[:, None]; under = head & (rowsY >= stump - 8) & ndi.binary_dilation(aC > .5, iterations=16)
hd = soft(ndi.binary_dilation(head, iterations=3) & ~ndi.binary_dilation(under, iterations=3), 1.5)[..., None]
L = {'body': rgba(Image.fromarray((np.asarray(C2) * hd + np.asarray(A2) * (1 - hd)).astype('uint8')), edge(aC) * hd[..., 0] + edge(aA) * (1 - hd[..., 0])),
     'head': rgba(A2, soft(head) * edge(aA)), 'face': rgba(A, soft(face, 2.5))}
parts = []
for z, (nid, im) in enumerate(L.items()):
    bb = im.getbbox(); t = im.crop(bb); t = t.resize((round(t.width * UP), round(t.height * UP)), Image.LANCZOS); t.save(os.path.join(out, 'parts', nid + '.webp'), quality=92, method=6)
    parts.append({'id': nid, 'z': z, 'x': round(bb[0] * UP), 'y': round(bb[1] * UP), 'w': t.width, 'h': t.height})
fy, fx = np.nonzero(face); xs2 = np.nonzero(aC[stump + 3] > .5)[0]
rig = {'w': round(W * UP), 'h': round(H * UP), 'up': UP, 'neck': [round(float(xs2.mean()) * UP), round((stump + 6) * UP)], 'faceC': [round(float(fx.mean()) * UP), round(float(fy.mean()) * UP)], 'faceR': round((fx.max() - fx.min()) / 2 * UP), 'headBox': [round(v * UP) for v in (hx0, hy0, hx1, hy1)], 'parts': parts}
json.dump(rig, open(os.path.join(out, 'rig.json'), 'w'))
comp = Image.new('RGBA', (W, H), (255, 0, 255, 255)); [comp.alpha_composite(L[k]) for k in ('body', 'head', 'face')]
tiles = [A.convert('RGBA'), comp] + [Image.alpha_composite(Image.new('RGBA', (W, H), (255, 0, 255, 255)), L[k]) for k in ('body', 'head', 'face')]
pad = int((hx1 - hx0) * .45); cx0, cy0, cs = max(0, hx0 - pad), max(0, hy0 - pad), (hx1 - hx0) + 2 * pad
sh = Image.new('RGB', (5 * 400, 400)); [sh.paste(t.crop((cx0, cy0, cx0 + cs, cy0 + cs)).resize((400, 400), Image.LANCZOS).convert('RGB'), (i * 400, 0)) for i, t in enumerate(tiles)]; sh.save(os.path.join(out, 'check.png'))
print('WROTE', out, {k: rig[k] for k in ('neck', 'faceC', 'faceR')}, 'KB', sum(os.path.getsize(os.path.join(out, 'parts', x)) for x in os.listdir(os.path.join(out, 'parts'))) // 1024)
