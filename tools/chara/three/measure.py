# 從設計圖（白底，正面、側面、背面由左到右排成一張）逐列量尺寸，印出建模程式用的數字表：[列, 半寬, 前, 後]
# 用法：python tools/chara/three/measure.py <設計圖> [--rows 起,迄,間隔] [--part torso|all] [--check 輸出檢查圖.png]
#   座標跟 src/body.js 一樣：列＝圖上由上往下的像素（先把人物縮放成頭頂 row 51、腳底 row 746），x 從中線往外、z 往臉的方向
#   torso＝只取中間那一塊（不算手臂）；all＝整個輪廓。側面圖預設臉朝左
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
A = sys.argv[1:]; opt = lambda k, d: A[A.index(k) + 1] if k in A else d
im = np.array(Image.open(A[0]).convert('RGB')).astype(int); d = 255 - im.min(2)
bg = d < 10; lab, n = nd.label(bg); e = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); m = ~np.isin(lab, e[e > 0]); m = nd.binary_opening(m, iterations=1)
lab, n = nd.label(nd.binary_dilation(m, iterations=3)); sz = nd.sum(m, lab, range(1, n + 1)); big = [i + 1 for i in range(n) if sz[i] > .12 * max(sz)]; box = sorted(((np.where(lab == i)[1].min(), np.where(lab == i)[1].max(), np.where(lab == i)[0].min(), np.where(lab == i)[0].max(), i) for i in big))
if len(box) < 2: sys.exit('找不到分開的正面和側面，請確認是白底、人物之間有空隙')
F, S = box[0], box[1]; bot = F[3]; top = next(y for y in range(F[2], bot) if (lab[y] == F[4]).sum() - 6 > .05 * (bot - F[2]));   # 頭頂：寬度夠寬的第一列（跳過呆毛）
k = (746 - 51) / (bot - top)
def runs(row, b, i):
    y = int(round(top + (row - 51) / k)); r = m[y] & (lab[y] == i); x = np.where(np.diff(np.concatenate([[0], r.astype(int), [0]])))[0]; return x[::2], x[1::2]
head = [((a[0] + b[-1]) / 2) for a, b in (runs(r, F, F[4]) for r in range(70, 130, 5)) if len(a)]; cx = float(np.median(head))
# 側面的中線：用骨盆那一段的前後中點當 z＝0
hz = [(a[np.argmax(b - a)] + b[np.argmax(b - a)]) / 2 for a, b in (runs(r, S, S[4]) for r in range(370, 392, 4)) if len(a)]; cz = float(np.median(hz))
r0, r1, st = (int(v) for v in opt('--rows', '180,700,20').split(',')); part = opt('--part', 'torso'); out = []; arm = []
for r in range(r0, r1 + 1, st):
    a, b = runs(r, F, F[4]); c, e2 = runs(r, S, S[4])
    if not len(a) or not len(c): continue
    if part == 'torso': i = [j for j in range(len(a)) if a[j] <= cx <= b[j]]; arm += [r] if len(a) < 3 and r < 330 else []; w = ((b[i[0]] - a[i[0]]) / 2 if i else max(b[-1] - cx, cx - a[0])) * k
    else: w = (b[-1] - a[0]) / 2 * k
    j = int(np.argmax(e2 - c)); out.append([r, round(w, 1), round((cz - c[j]) * k, 1), round((e2[j] - cz) * k, 1)])
print('比例', round(k, 3), '正面中線 x', round(cx, 1), '側面中線 x', round(cz, 1)); print('[' + ', '.join('[' + ', '.join(f'{v:g}' for v in o) + ']' for o in out) + ']')
if arm: print('注意：這幾列身體跟手臂連在一起，半寬是連手臂量的，要看圖自己填：', arm)
if '--check' in A:
    g = Image.fromarray(im.astype(np.uint8)); p = g.load()
    for r, w, f, bk in out:
        y = int(round(top + (r - 51) / k))
        for x in (cx - w / k, cx + w / k, cz - f / k, cz + bk / k):
            for q in range(-2, 3):
                if 0 <= int(x) + q < g.width: p[int(x) + q, y] = (255, 0, 0)
    g.save(opt('--check', 'check.png'))
