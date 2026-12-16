# 把身體貼圖上「皮膚和衣服的交界」修順（暫時版 2026-12-16）。衣服是畫在皮膚貼圖上的，交界常有毛邊、細絲、缺口。
# 做法：分出皮膚和非皮膚 → 把這個分界抹平（細絲和小缺口消失，轉角變圓）→ 變成皮膚的填膚色、變成衣服的填最近的「實心」衣服顏色。
#   python tools/chara/tex_edge_clean.py <貼圖.png> <遮罩.png> <輸出.png> [抹平半徑=5] [細黑邊的粗細上限=4，0 是不清] [深色布和白布交界的抹平半徑=0 不做]
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
A = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32) / 255; M = np.asarray(Image.open(sys.argv[2]).convert('L')) > 127; R = float(sys.argv[4]) if len(sys.argv) > 4 else 5
r, g, b = A[..., 0], A[..., 1], A[..., 2]; skin = (r > .9) & (g > .85) & (r - b > .05) & (r - b < .2); sk = np.median(A[skin & M], 0)
# 先清「細黑邊」：夾在白色布料和皮膚之間、很細的深色線（毛邊、細絲）。深色區域做一次開運算，消失的部分就是細的
T = int(sys.argv[5]) if len(sys.argv) > 5 else 4
if T > 0:
    whitec = (A.min(2) > .72) & (A.max(2) - A.min(2) < .09); dark = ~skin & ~whitec & M
    thin = dark & ~ndi.binary_opening(dark, iterations=T); nearw = ndi.binary_dilation(whitec & M, iterations=T * 2 + 2); nears = ndi.binary_dilation(skin & M, iterations=T * 2 + 2); thin &= nearw & nears
    keep = (skin | whitec) & M & ~ndi.binary_dilation(thin, iterations=2); i0 = ndi.distance_transform_edt(~keep, return_distances=False, return_indices=True); A[thin] = A[i0[0], i0[1]][thin]
    thin2 = ndi.binary_dilation(thin, iterations=2) & M & ~keep; A[thin2] = A[i0[0], i0[1]][thin2]; print('thin dark edge removed', int(thin.sum()))
    r, g, b = A[..., 0], A[..., 1], A[..., 2]; skin = (r > .9) & (g > .85) & (r - b > .05) & (r - b < .2)
# 再把「深色布料和白色布料」的交界抹順（例如黑領口壓在白上衣上的鋸齒邊）
C = float(sys.argv[6]) if len(sys.argv) > 6 else 0
if C > 0:
    whitec = (A.min(2) > .72) & (A.max(2) - A.min(2) < .09) & ~skin & M; dark = (A.max(2) < .45) & M; both = whitec | dark
    wsum = ndi.gaussian_filter(both.astype(np.float32), C); f = ndi.gaussian_filter(dark.astype(np.float32), C) / np.maximum(wsum, 1e-4); nd = f > .5
    band = both & ndi.binary_dilation(whitec, iterations=int(C * 2)) & ndi.binary_dilation(dark, iterations=int(C * 2))
    sw = ndi.binary_erosion(whitec, iterations=3); sd = ndi.binary_erosion(dark, iterations=3); iw = ndi.distance_transform_edt(~sw, return_distances=False, return_indices=True); idk = ndi.distance_transform_edt(~sd, return_distances=False, return_indices=True)
    tw = band & ~nd & ~sw; td = band & nd & ~sd; A[tw] = A[iw[0], iw[1]][tw]; A[td] = A[idk[0], idk[1]][td]; print('dark/white edge recoloured', int(tw.sum() + td.sum()))
    r, g, b = A[..., 0], A[..., 1], A[..., 2]
# 只在有用到的像素上抹平（貼圖的空白處不算數）
w = ndi.gaussian_filter(M.astype(np.float32), R); s = ndi.gaussian_filter((skin & M).astype(np.float32), R) / np.maximum(w, 1e-4); new = s > .5
solid = ndi.binary_erosion(~skin & M, iterations=5) & ~new                      # 離舊交界夠遠、確定是衣服的像素
idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True); near = A[idx[0], idx[1]]
out = A.copy(); cloth = ~new & M; fix = cloth & ~solid; out[fix] = near[fix]; out[new & M] = sk
aa = ndi.gaussian_filter(new.astype(np.float32), .8)[..., None]; band = (ndi.gaussian_filter(new.astype(np.float32), 2) > .02) & (ndi.gaussian_filter(new.astype(np.float32), 2) < .98) & M
mix = sk[None, None, :] * aa + near * (1 - aa); out[band] = mix[band]              # 交界留一像素的柔邊
pad = ~M; idx2 = ndi.distance_transform_edt(pad, return_distances=False, return_indices=True); d = ndi.distance_transform_edt(pad); grow = pad & (d < 6); out[grow] = out[idx2[0], idx2[1]][grow]   # 往空白處外擴，接縫不露底
Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8')).save(sys.argv[3]); print('skin->cloth', int((cloth & skin).sum()), 'cloth->skin', int((new & M & ~skin).sum()), 'edge recoloured', int(fix.sum()))
