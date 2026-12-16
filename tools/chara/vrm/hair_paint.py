# 幫 HairDeck 的髮片畫上線條（暫時版 2026-12-16）。
# HairDeck 給每片髮片的只有「沿長度的一條顏色」（貼圖上 8 像素寬的一欄），髮片上沒有線條和明暗，整頭看起來是平的一塊。
# 這裡把每片髮片換成比較寬的一欄：底色沿用原本的，兩側畫細邊線、中間加幾條淡的髮絲線，UV 橫向攤開對到這一欄。
#   blender -b --python tools/chara/vrm/hair_paint.py -- <輸入.vrm> <輸出.vrm> [線的顏色 r,g,b=0.60,0.64,0.80] [邊線濃度=0.75] [髮絲線濃度=0.3]
import bpy, sys, os, shutil, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
LINE = np.array([float(v) for v in (a[2] if len(a) > 2 else '0.60,0.64,0.80').split(',')], np.float32); EDGE = float(a[3]) if len(a) > 3 else .75; STR = float(a[4]) if len(a) > 4 else .3
clear_scene(); arm, ms = import_vrm(SRC); hair = next(o for o in ms if o.name.lower().startswith('hair')); me = hair.data; mat = me.materials[0]
old = main_image(mat); o = img_get(old); OW, OH = old.size; isl = uv_islands(me); n = int(isl.max()) + 1; uv = me.uv_layers.active.data
CW, H = 32, 256; W = 1
while W < n * CW: W *= 2
tex = np.ones((H, W, 4), np.float32); rng = np.random.default_rng(7); loops = [[] for _ in range(n)]
for p in me.polygons: loops[isl[p.index]].extend(p.loop_indices)
vv = (np.arange(H) + .5) / H * OH - .5; v0 = np.clip(np.floor(vv).astype(int), 0, OH - 2); fv = np.clip(vv - v0, 0, 1)[:, None]
for k in range(n):
    us = np.array([uv[l].uv.x for l in loops[k]]); u0, u1 = us.min(), us.max(); x = min(int((u0 + u1) / 2 * OW), OW - 1)
    col = o[v0, x, :3] * (1 - fv) + o[v0 + 1, x, :3] * fv                                      # 原本這片髮片沿長度的顏色，拉高到 256 格
    c = np.repeat(col[:, None, :], CW, 1); line = np.minimum(LINE, col * .78 + LINE * .0)[:, None, :] if col.mean() < .75 else LINE[None, None, :] * np.ones((H, 1, 3), np.float32)
    xs = np.arange(CW); m = np.zeros((H, CW), np.float32)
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
