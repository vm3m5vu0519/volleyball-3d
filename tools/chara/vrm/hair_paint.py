# 幫 HairDeck 的髮片畫上線條（暫時版 2026-12-16）。
# HairDeck 給每片髮片的只有「沿長度的一條顏色」（貼圖上 8 像素寬的一欄），髮片上沒有線條和明暗，整頭看起來是平的一塊。
# 這裡把每片髮片換成比較寬的一欄：底色沿用原本的，兩側畫細邊線、中間加幾條淡的髮絲線，UV 橫向攤開對到這一欄。
# 另外做三件整理（都可以用環境變數關掉，HAIR_FIX=0）：
#   1. 內層的彩色髮片（跟主髮色差很多的那些）只在下半露色，上半改成主髮色，分線處才不會露出內層的顏色；並把它們加寬，下緣連成一片而不是一撮撮尖的。
#   2. 呆毛（最高的那一片）從一根直線改成往角色右邊彎的彎月形（根粗尖細）。
#   blender -b --python tools/chara/vrm/hair_paint.py -- <輸入.vrm> <輸出.vrm> [線的顏色 r,g,b=0.72,0.74,0.80] [邊線濃度=0.5] [髮絲線濃度=0.15]
# 環境變數 HAIR_SHADE=1：加色塊明暗（頭頂一圈斷續的亮環、髮尾一段淡影；邊界照整頭的高度和方位算，不是每片各畫各的）。HAIR_TIPC 是影子的顏色倍率
# 環境變數 HAIR_TIDY=1：整理髮型（髮尾在 HAIR_HEM 的高度切齊並內彎；內層彩色髮片往頭裡收、不加寬；臉前面的髮片修到眼睛高度以上，角色左眼露出、右眼被蓋住；右前方的髮片往眼睛掃 HAIR_SWEEP 公尺；呆毛變細）
# 環境變數 HAIR_GAIN=0~1：白髮底色往白提亮的比例；HAIR_RINGK=亮環的濃度（預設 .9）
# 環境變數 HAIR_INNER=r,g,b 可指定內層髮色（HairDeck 預測的顏色常比立繪淡）
import bpy, sys, os, shutil, math, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
LINE = np.array([float(v) for v in (a[2] if len(a) > 2 else '0.72,0.74,0.80').split(',')], np.float32); EDGE = float(a[3]) if len(a) > 3 else .5; STR = float(a[4]) if len(a) > 4 else .15
clear_scene(); arm, ms = import_vrm(SRC); hair = next(o for o in ms if o.name.lower().startswith('hair')); me = hair.data; mat = me.materials[0]
old = main_image(mat); o = img_get(old); OW, OH = old.size; isl = uv_islands(me); n = int(isl.max()) + 1; uv = me.uv_layers.active.data
CW, H = 32, 256; W = 1
while W < n * CW: W *= 2
tex = np.ones((H, W, 4), np.float32); rng = np.random.default_rng(7); loops = [[] for _ in range(n)]
for p in me.polygons: loops[isl[p.index]].extend(p.loop_indices)
vv = (np.arange(H) + .5) / H * OH - .5; v0 = np.clip(np.floor(vv).astype(int), 0, OH - 2); fv = np.clip(vv - v0, 0, 1)[:, None]
INNER = np.array([float(v) for v in os.environ['HAIR_INNER'].split(',')], np.float32) if os.environ.get('HAIR_INNER') else None
SHADE = os.environ.get('HAIR_SHADE', '') not in ('', '0')        # HAIR_SHADE=髮尾暗部高度,亮環高度,亮環半寬（佔整頭高度的比例）；填 1 用預設
SH = [float(v) for v in os.environ['HAIR_SHADE'].split(',')] if SHADE and ',' in os.environ['HAIR_SHADE'] else [.2, .70, .04]
TIPC = np.array([float(v) for v in os.environ.get('HAIR_TIPC', '0.86,0.86,0.93').split(',')], np.float32)
TIDY = os.environ.get('HAIR_TIDY', '') not in ('', '0'); WIDE = float(os.environ.get('HAIR_WIDE', '0' if TIDY else '.9')); AHO = float(os.environ.get('HAIR_AHOGE', '1.8' if TIDY else '3.2'))
ZHEM, EYEZ, FY, SWEEP = float(os.environ.get('HAIR_HEM', 1.385)), float(os.environ.get('HAIR_EYEZ', 1.481)), float(os.environ.get('HAIR_FRONTY', -.05)), float(os.environ.get('HAIR_SWEEP', .028))
GAIN, RINGK = float(os.environ.get('HAIR_GAIN', 0)), float(os.environ.get('HAIR_RINGK', .9))
FIX = os.environ.get('HAIR_FIX', '1') != '0'; mw = hair.matrix_world; inv = mw.inverted()
cv = [dict() for _ in range(n)]                                   # 每片髮片：頂點 → 沿長度的位置 v
for k in range(n):
    for l in loops[k]: cv[k][me.loops[l].vertex_index] = uv[l].uv.y
W3 = {i: mw @ me.vertices[i].co for k in range(n) for i in cv[k]}
def centre(k, nb=16):                                             # 這片髮片沿長度的中心線（分 16 段取平均）
    b = [[] for _ in range(nb)]
    for i, v in cv[k].items(): b[min(int(v * nb), nb - 1)].append(W3[i])
    vs = [(j + .5) / nb for j in range(nb) if b[j]]; cs = [sum(b[j], Vector()) / len(b[j]) for j in range(nb) if b[j]]
    return vs, cs
def at(vs, cs, v):
    j = int(np.clip(np.searchsorted(vs, v) - 1, 0, len(vs) - 2)) if len(vs) > 1 else 0
    if len(vs) < 2: return cs[0]
    t = (v - vs[j]) / (vs[j + 1] - vs[j]); return cs[j].lerp(cs[j + 1], min(max(t, -.5), 1.5))
colk = []
for k in range(n):
    us = np.array([uv[l].uv.x for l in loops[k]]); x = min(int((us.min() + us.max()) / 2 * OW), OW - 1); colk.append(o[:, x, :3].mean(0))
colk = np.array(colk); inner = (colk.max(1) - colk.min(1)) > .15; main = np.median(colk[~inner], 0) if (~inner).any() else colk.mean(0)
allz = np.array([p.z for p in W3.values()]); zlo, zhi = np.percentile(allz, 2), np.percentile(allz, 98); ZT = zlo + .30 * (zhi - zlo)
HC = np.mean(np.array([[p.x, p.y] for p in W3.values()]), 0)
top = max(range(n), key=lambda k: max(W3[i].z for i in cv[k])); print('cards', n, 'inner', int(inner.sum()), 'main colour', main.round(3), 'ZT', round(float(ZT), 3), 'ahoge card', top)
if FIX:
    for k in range(n):                                            # 1. 內層髮片加寬
        if not inner[k] or k == top: continue
        vs, cs = centre(k)
        for i, v in cv[k].items():
            c = at(vs, cs, v); w = W3[i]; g = float(np.clip((ZT + .03 - w.z) / .03, 0, 1)); W3[i] = c + (w - c) * (1 + WIDE * g)
    vs, cs = centre(top); root_low = cs[0].z < cs[-1].z                # 2. 呆毛捲起來
    L = min(sum((cs[j + 1] - cs[j]).length for j in range(len(cs) - 1)), .075); base = cs[0] if root_low else cs[-1]; S0 = .30; TH = math.radians(150); R = (1 - S0) * L / TH
    for i, v in cv[top].items():
        sv = v if root_low else 1 - v; c = at(vs, cs, v); off = (W3[i] - c) * (AHO * (1 - sv) + .3)          # 根粗尖細的彎月形
        if sv <= S0: nc = base + Vector((0, 0, L * sv)); th = 0.0
        else: th = (sv - S0) / (1 - S0) * TH; nc = base + Vector((-R + R * math.cos(th), 0, L * S0 + R * math.sin(th)))
        W3[i] = nc + Vector((off.x * math.cos(th) - off.z * math.sin(th), off.y, off.x * math.sin(th) + off.z * math.cos(th)))
    if TIDY:                                                      # 整理髮型：髮尾切齊並內彎、內層收進去、臉前面的髮片修短、右邊瀏海往眼睛掃
        sm = lambda x: min(max(x, 0.0), 1.0) ** 2 * (3 - 2 * min(max(x, 0.0), 1.0)); hc = Vector((float(HC[0]), float(HC[1]), 0))
        for k in range(n):
            if k == top: continue
            hem = ZHEM - (.006 if inner[k] else 0)
            for i in cv[k]:
                w = W3[i].copy(); d = Vector((hc.x - w.x, hc.y - w.y, 0)); d = d.normalized() if d.length > 1e-6 else d
                if inner[k]: w += d * .010
                w += d * (.007 * sm((hem + .035 - w.z) / .035)); w.z = max(w.z, hem)
                if w.y < FY and -.105 < w.x < -.05 and w.z < 1.54: w.x += SWEEP * sm((1.54 - w.z) / .06) * sm((w.x + .105) / .02)
                if w.y < FY and abs(w.x) < .068: w.z = max(w.z, EYEZ - .013 + .04 * sm((w.x + .01) / .03))
                W3[i] = w
    for i, w in W3.items(): me.vertices[i].co = inv @ w
    me.update()
for k in range(n):
    us = np.array([uv[l].uv.x for l in loops[k]]); u0, u1 = us.min(), us.max(); x = min(int((u0 + u1) / 2 * OW), OW - 1)
    col = o[v0, x, :3] * (1 - fv) + o[v0 + 1, x, :3] * fv                                      # 原本這片髮片沿長度的顏色，拉高到 256 格
    if FIX and inner[k] and k != top:                                  # 內層髮片：高的地方改成主髮色
        if INNER is not None: col = col * .35 + INNER[None, :] * .65 * (col.mean(1, keepdims=True) / max(float(col.mean()), 1e-3))
        vs, cs = centre(k); zr = np.array([at(vs, cs, (j + .5) / H).z for j in range(H)]); g = np.clip((zr - ZT) / .025, 0, 1)[:, None]; col = col * (1 - g) + main[None, :] * g
    c = np.repeat(col[:, None, :], CW, 1); line = np.where((col.max(1) - col.min(1) > .15)[:, None], col * .78, LINE[None, :])[:, None, :]            # 彩色的地方用深一點的同色當線，白的地方用灰藍線
    if GAIN: c = np.where((c.max(2) - c.min(2) < .15)[..., None], c + (1 - c) * GAIN, c)             # 白髮的部分往白提亮（HairDeck 預測的底色偏灰）
    xs = np.arange(CW)
    if SHADE and k != top:                                             # 色塊明暗：照「整頭」的高度和方位畫，相鄰髮片的邊界接得起來
        vs_, cs_ = centre(k); pc = [at(vs_, cs_, (j + .5) / H) for j in range(H)]; hz = (np.array([q.z for q in pc]) - zlo) / max(zhi - zlo, 1e-6); ph = np.array([math.atan2(q.x - HC[0], -(q.y - HC[1])) for q in pc])
        xn = np.abs(2 * (xs + .5) / CW - 1)[None, :]; bt = SH[0] + .035 * np.sin(3 * ph + 1) + .02 * np.sin(7 * ph); br = SH[1] + .02 * np.sin(5 * ph + .5)
        tip = hz[:, None] < bt[:, None] + .035 * (xn - .5); ring = np.abs(hz[:, None] - br[:, None]) < SH[2] * (1 - 1.15 * xn)
        if not inner[k]: c = np.where(ring[..., None], c + (1 - c) * RINGK, c)
        c = np.where(tip[..., None], c * TIPC[None, None, :], c)
    m = np.zeros((H, CW), np.float32)
    m += EDGE * np.clip(1 - np.abs(xs - 2.0) / 1.4, 0, 1)[None, :] + EDGE * np.clip(1 - np.abs(xs - (CW - 3.0)) / 1.4, 0, 1)[None, :]     # 兩側邊線
    for _ in range(rng.integers(1, 3)):                                                          # 一兩條淡的髮絲線，只畫一段
        px = rng.uniform(8, CW - 8); a0, a1 = sorted(rng.uniform(0, 1, 2)); a1 = max(a1, a0 + .35); t = (np.arange(H) + .5) / H
        seg = np.clip((t - a0) / .08, 0, 1) * np.clip((a1 - t) / .08, 0, 1); m += STR * seg[:, None] * np.clip(1 - np.abs(xs - px) / 1.1, 0, 1)[None, :]
    m = np.clip(m, 0, 1)[..., None]; c = c * (1 - m) + line * m
    tex[:, k * CW:(k + 1) * CW, :3] = c
    for l in loops[k]:
        t = (uv[l].uv.x - u0) / max(u1 - u0, 1e-9); uv[l].uv.x = (k * CW + 1.5 + t * (CW - 3)) / W
new = bpy.data.images.new('haru_hair_lines', W, H, alpha=True); img_set(new, tex); new.pack(); set_mtoon_image(mat, new)
dbg = os.path.splitext(OUT)[0].replace('.vrm', '') + '-hairtex.png'; cp = new.copy(); cp.filepath_raw = dbg; cp.file_format = 'PNG'; cp.save(); print('cards', n, 'tex', W, H)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
tmp = os.path.join(TMP, 'hair_paint_out.vrm'); print('export', bpy.ops.export_scene.vrm(filepath=tmp)); shutil.copyfile(tmp, OUT); print('WROTE', OUT)
