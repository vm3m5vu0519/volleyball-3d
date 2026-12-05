# 圖轉 3D 的輸入圖前處理（暫時版）：純色底立繪 → 去背（從邊緣往內淹水填色）→ 存成有透明度的 PNG，可另外裁出零件。
# 不用外部去背模型（空間內建的 BRIA RMBG-2.0 是非商用授權，所以自己做；輸入有透明度時空間就不會再去背）。
# 用法：blender -b --python tools/chara/img3d.prep.py -- <輸入圖> <輸出圖> [--tol 14] [--crop x0,y0,x1,y1（左上原點的像素）] [--preview 預覽圖]
import bpy, sys, numpy as np
from collections import deque

a = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = a[0], a[1]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
TOL = float(opt('--tol', 14)) / 255
CROP = opt('--crop', None)
PREV = opt('--preview', None)

img = bpy.data.images.load(SRC)
w, h = img.size
px = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(px)
px = px.reshape(h, w, 4)[::-1].copy()          # 轉成第 0 列在上
rgb = px[..., :3]
border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
bg = np.median(border, axis=0)
dist = np.abs(rgb - bg).max(axis=2)
print('PREP size', w, h, 'bg', (bg * 255).round().tolist())

if px[..., 3].min() > 0.99:                     # 沒有透明度才去背
    can = (dist < TOL)
    mark = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if can[y, x] and not mark[y, x]: mark[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if can[y, x] and not mark[y, x]: mark[y, x] = True; q.append((y, x))
    # 被手臂、外套包住的底色（跟邊緣不相連）：整塊 9×9 都幾乎等於底色的地方也當種子
    near = (dist < 4 / 255).astype(np.int32)
    ii = np.pad(near, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    K = 9
    blk = ii[K:, K:] - ii[:-K, K:] - ii[K:, :-K] + ii[:-K, :-K]
    for y, x in np.argwhere(blk == K * K):
        y += K // 2; x += K // 2
        if not mark[y, x]: mark[y, x] = True; q.append((int(y), int(x)))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and can[ny, nx] and not mark[ny, nx]:
                mark[ny, nx] = True; q.append((ny, nx))
    alpha = (~mark).astype(np.float32)
    # 邊緣一圈：依跟底色的差距給半透明，並把顏色從底色裡解出來，避免灰邊
    nb = np.zeros_like(mark)
    nb[1:] |= mark[:-1]; nb[:-1] |= mark[1:]; nb[:, 1:] |= mark[:, :-1]; nb[:, :-1] |= mark[:, 1:]
    edge = nb & ~mark
    ea = np.clip(dist / 0.25, 0.35, 1.0)
    alpha[edge] = ea[edge]
    un = (rgb - bg * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 1e-3)
    rgb = np.where(edge[..., None], np.clip(un, 0, 1), rgb)
    px[..., :3] = rgb; px[..., 3] = alpha
    print('PREP fg ratio', round(float((alpha > 0.5).mean()), 4))

if CROP:
    x0, y0, x1, y1 = map(int, CROP.split(','))
    px = px[y0:y1, x0:x1]
    h, w = px.shape[:2]


def save(arr, path, alpha=True):
    hh, ww = arr.shape[:2]
    o = bpy.data.images.new('_o', ww, hh, alpha=alpha)
    o.pixels.foreach_set(arr[::-1].astype(np.float32).ravel())
    o.filepath_raw = path; o.file_format = 'PNG'; o.save()
    bpy.data.images.remove(o)


sc = bpy.context.scene
sc.render.image_settings.color_mode = 'RGBA'
save(px, DST)
if PREV:                                        # 洋紅底預覽，方便看有沒有破洞或殘留
    p = px.copy(); al = p[..., 3:4]
    p[..., :3] = p[..., :3] * al + np.array([1, 0, 1], dtype=np.float32) * (1 - al); p[..., 3] = 1
    save(p, PREV)
print('PREP done', DST, w, h)
