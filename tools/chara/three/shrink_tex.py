"""把 VRM／GLB 裡的 PNG 貼圖改存成無損 WebP：像素（含透明區的顏色）完全相同，檔案變小。
用法：python tools/chara/three/shrink_tex.py <輸入> <輸出>　　做完要重跑 lod.mjs（省面檔會核對檔案大小）
"""
import sys, io, json, struct
from PIL import Image, ImageChops

def main(src, dst):
    b = open(src, 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + n]); o = 20 + n; m = struct.unpack_from('<I', b, o)[0]; data = b[o + 8:o + 8 + m]
    im = {i['bufferView']: i for i in j.get('images', []) if i.get('mimeType') == 'image/png'}
    out = bytearray(); a0 = a1 = 0
    for k, v in enumerate(j['bufferViews']):
        d = data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        if k in im:
            p = Image.open(io.BytesIO(d)); p = p.convert('RGBA' if 'A' in p.getbands() or 'transparency' in p.info else 'RGB')
            w = io.BytesIO(); p.save(w, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            q = Image.open(io.BytesIO(w.getvalue())).convert(p.mode)
            assert ImageChops.difference(p, q).tobytes().count(0) == len(p.tobytes()), '像素不一樣'
            a0 += len(d)
            if len(w.getvalue()) < len(d): d = w.getvalue(); im[k]['mimeType'] = 'image/webp'
            a1 += len(d)
        while len(out) % 4: out.append(0)
        v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    while len(out) % 4: out.append(0)
    j['buffers'][0]['byteLength'] = len(out)
    J = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    r = struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
    open(dst, 'wb').write(r); print(f'{dst}　{len(b)/1e6:.1f} → {len(r)/1e6:.1f} MB（貼圖 {a0/1e6:.1f} → {a1/1e6:.1f}）')
main(*sys.argv[1:3])
