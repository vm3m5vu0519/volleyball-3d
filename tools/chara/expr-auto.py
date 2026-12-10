# 表情圖集的前處理（暫時版，2026-12-10）：從改圖模型出的「閉眼」「張嘴」兩張，自動找出眼睛和嘴巴在哪，寫進 spec.json，
# 並把張太大的嘴縮成半開（說話一開一合用）。做完看 out/expr/auto-<id>.png 的框對不對，再跑 expr-pack.py。
# 用法：python tools/chara/expr-auto.py <角色代號> [閉眼圖 張嘴圖]（不寫就是 expr/cand/e2.png、m2.png）[--keepmouth 不縮嘴]
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); a = [x for x in sys.argv[1:] if not x.startswith('--')]
cid = a[0]; D = os.path.join(ROOT, 'art', 'originals', cid, 'expr'); N = 1024
E2 = a[1] if len(a) > 2 else os.path.join(D, 'cand', 'e2.png'); M2 = a[2] if len(a) > 2 else os.path.join(D, 'cand', 'm2.png')
op = lambda p: Image.open(p).convert('RGB').resize((N, N), Image.LANCZOS)
base, e2, m2 = op(os.path.join(D, 'base.png')), op(E2), op(M2)

def changed(img, thr=30, minarea=500):
    """跟底圖差很多的地方（先模糊，線條變清楚那種細小的差別不算）。只看臉可能在的範圍。回傳一塊一塊的 (面積, x0, y0, x1, y1)。"""
    d = np.abs(np.asarray(img.filter(ImageFilter.GaussianBlur(5))).astype(float) - np.asarray(base.filter(ImageFilter.GaussianBlur(5))).astype(float)).mean(axis=2)
    m = d > thr; m[:260] = m[800:] = False; m[:, :200] = m[:, 824:] = False
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=6)); out = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        ar = int((lab[sl] == i).sum())
        if ar >= minarea: out.append((ar, sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
    return sorted(out, reverse=True)

ce, cm = changed(e2)[:2], changed(m2)[:1]
if not ce or not cm: print('FAIL 找不到眼睛或嘴巴的變化', len(ce), len(cm)); sys.exit(2)
pad = lambda b, p: [max(0, b[0] - p), max(0, b[1] - p), min(N, b[2] + p), min(N, b[3] + p)]
eb = pad([min(c[1] for c in ce), min(c[2] for c in ce), max(c[3] for c in ce), max(c[4] for c in ce)], 16); mb = pad(list(cm[0][1:]), 10)
if not sys.argv.count('--keepmouth'):
    # 張嘴縮成半開：原位置用嘴巴旁邊的膚色蓋掉，再把嘴縮小（寬 72%、高 50%）貼回靠上的位置
    t = [mb[0] + 8, mb[1] + 8, mb[2] - 8, mb[3] - 8]; p = m2.crop(t); A = np.asarray(m2).astype(int)
    ring = np.concatenate([A[t[1] - 6:t[1] - 2, t[0]:t[2]].reshape(-1, 3), A[t[1]:t[3], t[0] - 6:t[0] - 2].reshape(-1, 3), A[t[1]:t[3], t[2] + 2:t[2] + 6].reshape(-1, 3)])
    skin = tuple(int(v) for v in np.median(ring[ring.sum(axis=1) > 520], axis=0)) if (ring.sum(axis=1) > 520).any() else tuple(int(v) for v in np.median(ring, axis=0))
    e = Image.new('L', (N, N), 0); ImageDraw.Draw(e).ellipse(t, fill=255); e = e.filter(ImageFilter.GaussianBlur(3)); out = m2.copy(); out.paste(Image.new('RGB', (N, N), skin), (0, 0), e)
    q = p.resize((max(8, int(p.width * .72)), max(6, int(p.height * .5))), Image.LANCZOS); al = Image.new('L', q.size, 0); ImageDraw.Draw(al).ellipse((2, 2, q.width - 3, q.height - 3), fill=255); al = al.filter(ImageFilter.GaussianBlur(2.5))
    out.paste(q, ((t[0] + t[2]) // 2 - q.width // 2, t[1] + int(p.height * .16)), al); m2 = out
e2.save(os.path.join(D, 'neutral-e2.png')); m2.save(os.path.join(D, 'neutral-m2.png'))
cell = pad([min(eb[0], mb[0]), min(eb[1], mb[1]), max(eb[2], mb[2]), max(eb[3], mb[3])], 26); wh = lambda b: [b[0], b[1], b[2] - b[0], b[3] - b[1]]
sp = json.load(open(os.path.join(D, 'spec.json'), encoding='utf8')); sp.update(cell=wh(cell), eye=wh(eb), mouth=wh(mb), list=['neutral']); json.dump(sp, open(os.path.join(D, 'spec.json'), 'w'))
S = 400; sh = Image.new('RGB', (3 * S, S)); 
for i, im in enumerate((base, e2, m2)):
    im = im.copy(); dr = ImageDraw.Draw(im); dr.rectangle(cell, outline=(0, 160, 255), width=3); dr.rectangle(eb, outline=(255, 0, 0), width=3); dr.rectangle(mb, outline=(0, 200, 0), width=3); sh.paste(im.resize((S, S)), (i * S, 0))
os.makedirs(os.path.join(ROOT, 'out', 'expr'), exist_ok=True); sh.save(os.path.join(ROOT, 'out', 'expr', 'auto-%s.png' % cid)); print('OK', cid, 'eye', wh(eb), 'mouth', wh(mb))
