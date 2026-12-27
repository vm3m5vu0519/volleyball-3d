# 對手王牌的頭像：照 src/data/aceArt.js 的臉中心，從立繪切 340×340 的正方形，縮成 256。改了座標或加了人要重跑
#   python tools/chara/ace-face.py
import re, os
from PIL import Image
D = 'skins/_temp/art/ace/'
os.makedirs(D + 'face', exist_ok=True)
for m in re.finditer(r"\['(\w+)',(\d+),(\d+),(\d+)\]", open('src/data/aceArt.js', encoding='utf8').read()):
    f, w, x, y = m[1], *map(int, m.groups()[1:]); im = Image.open(D + f + '.webp').convert('RGBA')
    if im.size != (w, 1600): print('尺寸不同', f, im.size)
    L, T = x - 170, y - 160; c = Image.new('RGBA', (340, 340)); c.paste(im.crop((max(0, L), max(0, T), min(w, L + 340), T + 340)), (max(0, -L), max(0, -T)))
    c.resize((256, 256), Image.LANCZOS).save(D + 'face/' + f + '.webp', quality=88, method=6)
