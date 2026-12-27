import { torso } from './body.js'
import { table, clamp, range, lerp } from './geo.js'
// 一張畫好的布（2048×2048）：上半＝上衣攤平一圈＋短褲，中間＝鞋子側面，最下面＝短褲褲管。
// 皺褶、縫線、漸層都畫在這裡；滾邊、下襬、護膝這些有厚度的東西在 body.js 用形狀做
export const SIZE = 2048, T = { r0: 164, r1: 396, h: 1160 }, SH = { y: 1184, h: 610, z0: -40, z1: 64, top: 68, k: .375 }, LG = { y: 1826, h: 206 }
export const torsoUV = (row, u) => [u >= 1 ? 1 : u, 1 - (row - T.r0) / (T.r1 - T.r0) * T.h / SIZE]
export const shoeUV = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SH.k, 1 - (SH.y + (1 - y / SH.top) * SH.h) / SIZE]
export const legUV = (t, u) => [u >= 1 ? 1 : u, 1 - (LG.y + t * LG.h) / SIZE]
// 短褲用同一張圖的下半段（334 列以下），跟上衣的下襬分開
export const shortsRow = r => 336 + (r - 310) * 60 / 84
const WHITE = '#fbfbfd', BLACK = '#2b2b35', BLUE = '#2f6fe8', NAVY = '#263c80', DEEP = '#173a86', EDGE = '#17161d'
const half = table([[164, 16], [170, 25], [174, 37], [178, 45], [186, 49], [196, 49.5], [206, 49], [216, 47], [226, 45.5], [236, 43.5], [246, 41], [256, 39], [266, 38], [278, 38.5], [290, 41.5], [300, 46], [310, 49], [320, 53.5], [396, 70]])
const CR = (P, n = 10) => { const m = P.length - 1; return range(0, 1, 1 / (n * m)).map(t => { const f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(m, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }) }
// 圖上的位置 → [繞身體的角度 0～1, 列]。F 正面看的左右距離、B 背面看、Z 側面看的前後距離；s＝1 她的左邊
const ang = (x, r) => Math.sign(x) * Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
const F = (x, r, s) => [s > 0 ? ang(x, r) : 1 - ang(x, r), r], B = (x, r, s) => [s > 0 ? .5 - ang(x, r) : .5 + ang(x, r), r]
const Z = (z, r, s) => { const [, f, k] = torso(r), c = clamp(Math.abs(z) / (z > 0 ? f : k)) ** 1.1, a = (z > 0 ? Math.acos(c) : Math.PI - Math.acos(c)) / 6.28319; return [s > 0 ? a : 1 - a, r] }
// 上衣的裁片線，body.js 也用同一份來挖洞、放滾邊
export function pattern(s) {
  const e = r => [s > 0 ? .25 : .75, r], FF = L => L.map(([x, r]) => F(x, r, s)), BB = L => L.map(([x, r]) => B(x, r, s)), ZZ = L => L.map(([z, r]) => Z(z, r, s))
  const holeF = CR([e(169.6), ...FF([[35, 171], [37.6, 178.3], [39.6, 187], [41, 197]]), ...ZZ([[24, 207], [18.6, 215], [11.6, 222.6], [3, 227.8], [-10, 231]])]), holeB = CR([e(169.6), ...BB([[33, 172], [36, 176], [38, 182], [38, 190], [37.4, 200], [37.8, 210], [39, 219], [40.6, 226]]), ...ZZ([[-10, 231]])])
  // 領口：前面 V 字、後面淺圓。先走前面（中間往肩線），再繞到背後中間
  const nf = FF([[0, 192.5], [5.6, 186.8], [11.2, 181.1], [16.6, 175.4], [21.6, 169.6]]), nb = BB([[21.5, 168.6], [15, 170.6], [8, 172], [0, 172.4]]), O = v => s > 0 ? v : 1 - v, neck = [...CR(nf), ...CR(nb)]
  // 側邊：藍條、白條，再往後是深藍拼片（背面對稱收回來）
  const line = d => CR([[41.6, 212], [38.2, 228], [34.4, 244], [31, 262], [30.4, 280], [33, 298], [37.6, 316], [41, 334]].map(([x, r]) => F(Math.min(x + d, half(r)[0] * .985), r, s)))
  return { holeF, holeB, hole: [...holeF, ...[...holeB].reverse().slice(1, -1)], neck, neckHole: [[O(-.03), 140], [O(-.03), 192.5], ...neck, [O(.53), 172.4], [O(.53), 140]],
    front: line(0), st0: line(0), st1: line(5.2), pan: line(8.6), rear: CR(ZZ([[-17, 226], [-15, 240], [-12, 258], [-11, 274], [-11, 290], [-13, 306], [-16, 334]])) }
}
export function paintAtlas(ctx) {
  const Yr = r => (r - T.r0) / (T.r1 - T.r0) * T.h, px = ([u, r]) => [u * SIZE, Yr(r)]
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineJoin = ctx.lineCap = 'round'
  const path = P => { ctx.beginPath(); P.forEach(p => ctx.lineTo(...p)) }, wrap = f => { for (const d of [-SIZE, 0, SIZE]) { ctx.save(); ctx.translate(d, 0); f(); ctx.restore() } }
  const fill = (P, c) => { ctx.fillStyle = c; path(P); ctx.fill() }, ink = (P, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; path(P); ctx.stroke() }
  const area = (L, c) => fill(L.map(px), c), line = (L, c, w) => ink(L.map(px), c, w), dash = (P, c, w) => { ctx.setLineDash([11, 8]); ink(P, c, w); ctx.setLineDash([]) }
  // 一筆皺褶：兩頭收尖、中間最寬；q 偏一邊
  const brush = (P, w, c) => { const Q = CR(P, 8), A = [], C = []; Q.forEach(([x, y], i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = w / 2 * Math.sin(Math.PI * clamp(i / (Q.length - 1) * .97 + .02) ** .62) ** .9; A.push([x - (b[1] - a[1]) / l * h, y + (b[0] - a[0]) / l * h]); C.unshift([x + (b[1] - a[1]) / l * h * .55, y - (b[0] - a[0]) / l * h * .55]) }); fill([...A, ...C], c) }
  const S1 = 'rgba(118,126,190,.22)', S2 = 'rgba(84,90,158,.34)', HI = 'rgba(255,255,255,.9)'
  // 布的漸層：上亮、往下帶冷色；胸下、腰側大塊的淡影（邊緣柔）
  { const g = ctx.createLinearGradient(0, Yr(196), 0, Yr(334)); g.addColorStop(0, 'rgba(150,158,214,0)'); g.addColorStop(1, 'rgba(150,158,214,.22)'); ctx.fillStyle = g; ctx.fillRect(0, Yr(196), SIZE, Yr(334) - Yr(196)) }
  const soft = (L, c, b = 9) => { ctx.filter = `blur(${b}px)`; wrap(() => fill(L.map(px), c)); ctx.filter = 'none' }
  for (const s of [1, -1]) { const FF = L => L.map(([x, r]) => F(x, r, s)), BB = L => L.map(([x, r]) => B(x, r, s))
    if (s > 0) soft(FF([[-36, 240], [-34, 226], [-24, 239], [-12, 245], [0, 247.5], [12, 245], [24, 239], [34, 226], [36, 240], [31, 254], [20, 261], [0, 259], [-20, 261], [-31, 254]]), 'rgba(128,136,200,.34)', 3); soft(FF([[31, 250], [22, 262], [20, 282], [24, 304], [33, 320], [31, 296], [30, 270]]), 'rgba(128,136,200,.22)', 4);
    if (s > 0) soft(BB([[0, 204], [5, 214], [6, 250], [5, 290], [0, 302], [-5, 290], [-6, 250], [-5, 214]]), 'rgba(128,136,200,.0)', 4); soft(BB([[40, 246], [26, 262], [24, 284], [34, 306], [40, 300]]), 'rgba(128,136,200,.22)', 4)
  }
  // 裁片
  for (const s of [1, -1]) {
    const P = pattern(s); area([...P.st0, ...[...P.st1].reverse()], BLUE); area([...P.pan, ...[...P.rear].reverse()], NAVY); line(P.st1.map(([u, r]) => [u, r]), 'rgba(110,130,190,.5)', 3); line(P.pan, 'rgba(120,170,255,.8)', 5)
    // 袖口、領口的黑色寬邊：照邊線往布這一側加寬
    line(P.holeF, BLACK, 60); line(P.holeB, BLACK, 50); line(P.neck, BLACK, 66); dash(P.neck.map(px).map(([x, y]) => [x, y + 23]), 'rgba(150,154,186,.75)', 2.4)
  }
  for (const s of [1, -1]) {
    const FF = L => L.map(([x, r]) => F(x, r, s)), BB = L => L.map(([x, r]) => B(x, r, s)), ZZ = L => L.map(([z, r]) => Z(z, r, s)), P = pattern(s)
    // 順著受力方向的皺褶：大塊淺的一階、裡面細的深一階、旁邊一條亮邊
    const f = (L, w, to = FF) => wrap(() => { const Q = to(L).map(px); brush(Q, w * 11, S1); brush(Q.map(([x, y], i) => [x, y + w * 1.2]).slice(0, Math.max(3, Math.ceil(Q.length * .7))), w * 3, S2); ctx.globalAlpha = .6; brush(Q.map(([x, y]) => [x, y - w * 6]), w * 1.6, HI); ctx.globalAlpha = 1 })
    // 前面：左右不一樣。胸口從袖口拉過來的兩道、腰側從黑色拼接往中間斜斜散開
    if (s > 0) { f([[35, 206], [27, 213], [17, 215], [9, 213]], 2.4); f([[30.4, 258], [24, 268], [14, 274]], 3.4); f([[29.8, 270], [22, 283], [11, 290], [3, 291]], 4.4); f([[30, 284], [25, 296], [18, 303]], 3); f([[34, 312], [25, 309], [15, 313], [9, 320]], 3); f([[13, 332], [15, 322], [21, 315]], 2.2) }
    else { f([[33, 199], [25, 207], [15, 209]], 2); f([[30, 276], [21, 271], [10, 272]], 3.2); f([[30, 288], [20, 294], [10, 303]], 3.8); f([[24, 331], [24, 321], [29, 312]], 2.4); f([[4, 332], [6, 324], [5, 316]], 1.8) }
    f([[26, 212], [20, 220], [15, 232]], s > 0 ? 2.8 : 1.8, BB); if (s > 0) f([[36, 236], [28, 240], [18, 240]], 2.2, BB); if (s > 0) { f([[37, 264], [26, 273], [12, 275]], 3.4, BB); f([[37, 288], [25, 293], [13, 302]], 3, BB) } else { f([[37, 272], [25, 268], [10, 272], [2, 279]], 3.4, BB); f([[36, 296], [27, 303], [20, 313]], 2.8, BB) } f([[14, 331], [13, 320], [17, 309]], 2.2, BB)
    // 側面的黑、青綠：腰側擠在一起的短褶，亮邊比較明顯
    const g = (L, w) => wrap(() => { const Q = ZZ(L).map(px); brush(Q, w * 8, 'rgba(10,26,84,.36)'); brush(Q.map(([x, y]) => [x, y - w * 5]), w * 2.6, 'rgba(150,180,255,.22)') })
    if (s > 0) { g([[27, 240], [18, 246], [8, 246]], 2); g([[30, 262], [18, 268], [4, 266], [-8, 260]], 2.6); g([[28, 276], [15, 285], [1, 285]], 2.8); g([[30, 300], [16, 303], [2, 311], [-9, 312]], 2.4) } else { g([[28, 236], [17, 240], [8, 238]], 2); g([[29, 268], [17, 264], [2, 268]], 2.4); g([[28, 278], [14, 280], [0, 290], [-9, 294]], 2.8); g([[27, 292], [16, 299], [4, 300]], 2.2) }
    // 縫線：裁片邊一條深線、旁邊一排車線
    soft(FF([[41, 222], [30, 228], [16, 240], [22, 243], [34, 240], [38, 236]]), 'rgba(128,136,200,.26)', 3); soft(FF([[31, 296], [20, 300], [8, 312], [4, 320], [16, 316], [34, 312]]), 'rgba(128,136,200,.28)', 3); soft(BB([[40, 232], [26, 236], [14, 248], [24, 248], [38, 244]]), 'rgba(128,136,200,.24)', 3)
    area([...P.st0, ...[...P.st1].reverse()], BLUE); area([...P.st1, ...[...P.pan].reverse()], '#eef1fb'); line(P.pan, 'rgba(120,170,255,.8)', 5); { const n = P.st0.length, at = (k, q) => { const i = Math.min(n - 1, Math.round(k * (n - 1))), A = P.st0[i], C = P.st1[i]; return [lerp(A[0], C[0], q), lerp(A[1], C[1], q)] }; for (const k of s > 0 ? [.3, .52, .7] : [.24, .46, .76]) wrap(() => brush([at(k, 0), at(k + .02, .5), at(k + .015, 1)].map(px), 15, 'rgba(14,44,140,.55)')) }
    line(P.holeF, BLACK, 60); line(P.holeB, BLACK, 50); line(P.st0.filter(([, r]) => r > 231), DEEP, 4); line(P.rear, '#141f4a', 4); { const off = (L, dx) => L.map(px).map(([x, y]) => [x + dx * s, y]); dash(off(P.st0, -12), 'rgba(140,146,182,.75)', 2.2); dash(off(P.rear, 12), 'rgba(140,146,182,.7)', 2.2) }
  }
  // ---- 短褲：黑色亮面彈性布，後腰一圈青綠，前緣在側面收成圓角
  { const S = r => Yr(shortsRow(r)), q = ([u, r]) => [u * SIZE, S(r)], K = L => L.map(q); ctx.fillStyle = BLACK; ctx.fillRect(0, S(310) - 6, SIZE, T.h - S(310) + 30)
    { const g = ctx.createLinearGradient(0, S(322), 0, S(394)); g.addColorStop(0, 'rgba(90,92,116,.0)'); g.addColorStop(.5, 'rgba(90,92,116,.22)'); g.addColorStop(1, 'rgba(10,10,20,.25)'); ctx.fillStyle = g; ctx.fillRect(0, S(322), SIZE, S(394) - S(322)) }
    for (const s of [1, -1]) { const u = a => s > 0 ? a : 1 - a, seam = (L, k = 1) => { const Q = K(CR(L.map(([a, r]) => [u(a), r]), 8)); wrap(() => { ink(Q, '#121219', 7 * k); ink(Q.map(([x, y]) => [x, y + 6]), 'rgba(140,144,176,.5)', 2.6 * k); dash(Q.map(([x, y]) => [x, y + 15]), 'rgba(140,144,176,.6)', 2.4 * k) }) }
      fill(K([[u(.238), 310], [u(.262), 310], [u(.262), 396], [u(.238), 396]]), NAVY); ink(K([[u(.246), 310], [u(.246), 396]]), '#3f7bee', 9); ink(K([[u(.238), 310], [u(.238), 396]]), '#101018', 5); ink(K([[u(.262), 310], [u(.262), 396]]), '#101018', 5)
      seam([[.075, 326], [.082, 336], [.11, 345], [.16, 350], [.236, 351]]); seam([[.31, 336], [.36, 337.5], [.42, 337]]); seam([[.31, 336], [.315, 356], [.365, 362], [.415, 357], [.42, 337]], .8); seam([[.265, 331], [.38, 333], [.5, 336]], .8) }
    ctx.filter = 'blur(10px)'; for (const [u, r, w, k] of [[.10, 368, 70, 20], [.90, 366, 80, 24], [.60, 366, 70, 20], [.40, 370, 60, 18]]) { ctx.fillStyle = 'rgba(150,154,190,.3)'; ctx.beginPath(); ctx.ellipse(u * SIZE, S(r), w, k, -.25 * Math.sign(.5 - u), 0, 7); ctx.fill() } ctx.filter = 'none'
    { const Q = K(CR([[.034, 326], [.034, 350], [.031, 362], [.018, 371], [0, 375]], 8)); ink(Q, '#121219', 6); dash(Q.map(([x, y]) => [x - 9, y - 5]), 'rgba(140,144,176,.6)', 2.4) }
    const w = (P, k, hi = 1) => wrap(() => { const Q = K(P); brush(Q, k * 6, 'rgba(8,8,18,.5)'); brush(Q.map(([x, y]) => [x, y - k * 4.4]), k * 2.6 * hi, 'rgba(150,154,186,.42)') })
    for (const s of [1, -1]) { const u = a => s > 0 ? a : 1 - a // 褲底往兩側胯骨拉開的褶子
      if (s > 0) { w([[u(.012), 380], [u(.05), 366], [u(.10), 358], [u(.16), 354]], 3.2); w([[u(.03), 387], [u(.08), 379], [u(.14), 377]], 2) } else { w([[u(.015), 384], [u(.06), 373], [u(.12), 367], [u(.18), 368]], 3.2); w([[u(.012), 370], [u(.045), 360], [u(.08), 357]], 2.2) }; w([[u(.22), 356], [u(.17), 361], [u(.12), 362]], 2)
      w([[u(.49), 382], [u(.44), 370], [u(.38), 364], [u(.31), 362]], 3); if (s > 0) w([[u(.27), 372], [u(.33), 376], [u(.40), 377]], 2)
    }
    }
  // ---- 褲管：t 0 在上、1 在褲口；u 0 前、.25 外側、.5 後、.75 內側
  { const q = ([u, t]) => [u * SIZE, LG.y + t * LG.h], K = L => L.map(q); ctx.fillStyle = BLACK; ctx.fillRect(0, LG.y - 8, SIZE, LG.h + 20)
    const w = (P, k) => wrap(() => { const Q = K(P); brush(Q, k * 6, 'rgba(8,8,18,.5)'); brush(Q.map(([x, y]) => [x, y - k * 4]), k * 2.4, 'rgba(150,154,186,.42)') })
    w([[-.16, .5], [-.08, .36], [.02, .30], [.10, .34]], 3); w([[-.18, .7], [-.08, .58], [.02, .56]], 2.4); w([[.70, .55], [.60, .40], [.50, .34], [.42, .36]], 3); w([[.70, .74], [.60, .62], [.52, .60]], 2.2)
    fill(K([[.238, -.1], [.262, -.1], [.262, 1.1], [.238, 1.1]]), NAVY); ink(K([[.246, -.1], [.246, 1.1]]), '#3f7bee', 9); ink(K([[.238, -.1], [.238, 1.1]]), '#101018', 5); ink(K([[.262, -.1], [.262, 1.1]]), '#101018', 5)
    ctx.fillStyle = 'rgba(130,132,166,.2)'; ctx.fillRect(0, LG.y + .84 * LG.h, SIZE, LG.h)
    ink(K([[0, .84], [1, .84]]), '#17161d', 5); ink(K([[0, .865], [1, .865]]), 'rgba(120,124,156,.55)', 2.4); dash(K([[0, .91], [1, .91]]), 'rgba(150,154,186,.6)', 2.4) }
  // ---- 運動鞋側面：白底帶淡紫影、網布鞋身、鞋頭片、後跟片、兩道深色斜紋（沒有任何標誌）
  ctx.save(); ctx.scale(SH.k, 1) // 只佔左邊那一塊，右邊讓給頭髮
  const P = ([z, y]) => [(z - SH.z0) / (SH.z1 - SH.z0) * SIZE, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => fill(CR(a, 6).map(P), c), hard = (a, c) => fill(a.map(P), c), ln = (a, c, w) => ink(CR(a, 8).map(P), c, w), st = (a, c = 'rgba(130,138,176,.8)', w = 2.4) => dash(CR(a, 8).map(P), c, w)
  ctx.fillStyle = '#f1f2fa'; ctx.fillRect(0, SH.y - 20, SIZE, SH.h + 40)
  { const g = ctx.createLinearGradient(0, P([0, 58])[1], 0, P([0, 12])[1]); g.addColorStop(0, 'rgba(160,166,216,0)'); g.addColorStop(1, 'rgba(160,166,216,.34)'); ctx.fillStyle = g; ctx.fillRect(0, SH.y - 20, SIZE, SH.h + 40) }
  // 網布：斜的小孔
  ctx.fillStyle = 'rgba(134,142,186,.5)'; for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const z = 14 + i * .9 + (j % 2) * .45, y = 33 - (z - 20) * .42 - j * 1.35; if (y < 17.5 || z > 38) continue; const [x, Y0] = P([z, y]); ctx.beginPath(); ctx.ellipse(x, Y0, 3.4, 2.6, 0, 0, 7); ctx.fill() }
  hard([[-40, 10], [-22, 10], [-21, 26], [-25, 40], [-26, 70], [-40, 70]], '#e3e6f3'); ln([[-22, 10], [-21, 26], [-25, 40], [-26, 62]], '#7e86ad', 6); st([[-23.6, 12], [-22.7, 26], [-26.6, 40], [-27.6, 60]]) // 後跟片
  hard([[34, 10], [36, 20], [42, 27], [52, 31], [64, 32], [64, 6], [34, 6]], '#fdfdff'); ln([[33, 12], [36, 20], [42, 27], [52, 30.6], [62, 31]], '#7e86ad', 6); st([[35, 12], [38, 19], [43, 25], [52, 28.6], [62, 29]]) // 鞋頭片
  poly([[44, 17], [50, 23], [58, 24], [54, 18], [48, 14]], '#ffffff')
  // 兩道往前上方收尖的斜紋
  const slash = (a, w, c) => brush(a.map(P), w, c); slash([[-14, 13], [-7, 26], [4, 40], [11, 47]], 74, '#34384a'); slash([[1, 13], [7, 24], [15, 34], [21, 38]], 58, '#8d92a8'); slash([[-8, 14], [-1, 27], [8, 38], [13, 42]], 40, '#c9cee0')
  ln([[-20, 47], [-6, 45], [8, 49], [14, 52]], '#9aa1c4', 4); st([[-20, 45], [-6, 43], [7, 46.6]]); ln([[-40, 17.4], [61, 17.4]], '#a9afcf', 5)
  // 鞋帶孔那一片
  hard([[8, 60], [40, 40], [37, 34], [28, 38], [14, 48], [6, 54]], '#fbfbff'); ln([[6, 54], [14, 48], [28, 38], [36, 34]], '#7e86ad', 5); st([[8, 55], [15, 50], [28, 40.5], [35, 37]])
  ctx.restore()
}
