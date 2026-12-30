import { torso } from './body.js'
import { table, clamp, range, lerp, smooth } from './geo.js'
// 一張畫好的布（2048×2048）：上半＝上衣攤平一圈＋短褲，中間＝鞋子側面，最下面＝短褲褲管。
// 皺褶、縫線、漸層都畫在這裡；滾邊、下襬、護膝這些有厚度的東西在 body.js 用形狀做
export const SIZE = 2048, T = { r0: 164, r1: 396, h: 1160 }, SH = { y: 1184, h: 610, z0: -40, z1: 64, top: 68, k: .375 }, LG = { y: 1826, h: 206 }
export const torsoUV = (row, u) => [u >= 1 ? 1 : u, 1 - (row - T.r0) / (T.r1 - T.r0) * T.h / SIZE]
export const shoeUV = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SH.k, 1 - (SH.y + (1 - y / SH.top) * SH.h) / SIZE]
export const legUV = (t, u) => [u >= 1 ? 1 : u, 1 - (LG.y + t * LG.h) / SIZE]
// 短褲用同一張圖的下半段（334 列以下），跟上衣的下襬分開
export const shortsRow = r => 336 + (r - 310) * 60 / 84
const WHITE = '#fbfbfd', BLACK = '#2d2c36', TEAL = '#14cbc7', TEAL2 = '#0fa3a5', DEEP = '#0c5f68', EDGE = '#17161d'
const half = table([[164, 16], [170, 25], [174, 37], [178, 45], [186, 49], [196, 49.5], [206, 49], [226, 50], [236, 50], [246, 47.5], [256, 44.5], [266, 42], [278, 40.5], [290, 42], [300, 46], [310, 49.5], [320, 55], [396, 70]])
const CR = (P, n = 10) => { const m = P.length - 1; return range(0, 1, 1 / (n * m)).map(t => { const f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(m, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }) }
// 圖上的位置 → [繞身體的角度 0～1, 列]。F 正面看的左右距離、B 背面看、Z 側面看的前後距離；s＝1 她的左邊
const ang = (x, r) => Math.sign(x) * Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
const F = (x, r, s) => [s > 0 ? ang(x, r) : 1 - ang(x, r), r], B = (x, r, s) => [s > 0 ? .5 - ang(x, r) : .5 + ang(x, r), r]
const Z = (z, r, s) => { const [, f, k] = torso(r), c = clamp(Math.abs(z) / (z > 0 ? f : k)) ** 1.1, a = (z > 0 ? Math.acos(c) : Math.PI - Math.acos(c)) / 6.28319; return [s > 0 ? a : 1 - a, r] }
// 上衣的裁片線，body.js 也用同一份來挖洞、放滾邊
export function pattern(s) {
  const e = r => [s > 0 ? .25 : .75, r], FF = L => L.map(([x, r]) => F(x, r, s)), BB = L => L.map(([x, r]) => B(x, r, s)), ZZ = L => L.map(([z, r]) => Z(z, r, s))
  const holeF = CR([e(170.6), ...FF([[23.6, 172.8], [27.4, 178.3], [31.2, 186.4], [35.4, 196]]), ...ZZ([[26.6, 208], [20.8, 215.6], [12.4, 223.4], [1, 228.6], [-16, 231]])]), holeB = CR([e(170.6), ...BB([[25.5, 173], [25, 188], [26, 200], [29, 211], [35, 221], [42, 228]]), ...ZZ([[-16, 231]])])
  return { holeF, holeB, hole: [...holeF, ...[...holeB].reverse().slice(1, -1)],
    pipe: CR([e(168.6), ...FF([[21.6, 172.4], [25.3, 178.5], [29.2, 187], [33.5, 197], [37.6, 208]]), ...ZZ([[23, 218], [14, 226], [2, 230.8], [-16, 232.2]])]),
    front: CR(FF([[36.5, 206], [34.5, 218], [33, 232], [31, 248], [30, 264], [29.6, 282], [31, 300], [34, 316], [37, 334]])), mid: CR(ZZ([[8, 224], [6, 236], [10, 254], [12, 272], [11, 290], [9, 306], [7, 334]])), rear: CR(ZZ([[-20, 228], [-17, 240], [-12, 258], [-9, 274], [-9, 290], [-12, 306], [-17, 334]])),
    V: CR(FF([[23, 173.4], [16, 181], [8, 189], [0, 196.5]])), yoke: CR([...BB([[0, 191], [6, 197], [13, 206], [20, 214], [28, 221], [38, 228.5]]), ...ZZ([[-16, 233.4]])]) }
}
export function paintAtlas(ctx) {
  const Yr = r => (r - T.r0) / (T.r1 - T.r0) * T.h, px = ([u, r]) => [u * SIZE, Yr(r)]
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineJoin = ctx.lineCap = 'round'
  const path = P => { ctx.beginPath(); P.forEach(p => ctx.lineTo(...p)) }, wrap = f => { for (const d of [-SIZE, 0, SIZE]) { ctx.save(); ctx.translate(d, 0); f(); ctx.restore() } }
  const fill = (P, c) => { ctx.fillStyle = c; path(P); ctx.fill() }, ink = (P, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; path(P); ctx.stroke() }
  const area = (L, c) => fill(L.map(px), c), line = (L, c, w) => ink(L.map(px), c, w), dash = (P, c, w) => { ctx.setLineDash([11, 8]); ink(P, c, w); ctx.setLineDash([]) }
  // 一筆皺褶：兩頭收尖、中間最寬；q 偏一邊
  const brush = (P, w, c) => { const Q = CR(P, 8), A = [], C = []; Q.forEach(([x, y], i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = w / 2 * Math.sin(Math.PI * clamp(i / (Q.length - 1) * .97 + .02) ** .62) ** .9; A.push([x - (b[1] - a[1]) / l * h, y + (b[0] - a[0]) / l * h]); C.unshift([x + (b[1] - a[1]) / l * h * .55, y - (b[0] - a[0]) / l * h * .55]) }); fill([...A, ...C], c) }
  const S1 = 'rgba(118,126,190,.24)', S2 = 'rgba(74,78,142,.46)', HI = 'rgba(255,255,255,.9)'
  // 布的漸層：上亮、往下帶冷色；胸下、腰側大塊的淡影（邊緣柔）
  { const g = ctx.createLinearGradient(0, Yr(196), 0, Yr(334)); g.addColorStop(0, 'rgba(150,158,214,0)'); g.addColorStop(1, 'rgba(150,158,214,.22)'); ctx.fillStyle = g; ctx.fillRect(0, Yr(196), SIZE, Yr(334) - Yr(196)) }
  const soft = (L, c, b = 9) => { ctx.filter = `blur(${b}px)`; wrap(() => fill(L.map(px), c)); ctx.filter = 'none' }
  for (const s of [1, -1]) { const FF = L => L.map(([x, r]) => F(x, r, s)), BB = L => L.map(([x, r]) => B(x, r, s))
    if (s > 0) soft(FF([[-36, 240], [-34, 226], [-24, 239], [-12, 245], [0, 247.5], [12, 245], [24, 239], [34, 226], [36, 240], [31, 254], [20, 261], [0, 259], [-20, 261], [-31, 254]]), 'rgba(128,136,200,.34)', 3); soft(FF([[31, 250], [22, 262], [20, 282], [24, 304], [33, 320], [31, 296], [30, 270]]), 'rgba(128,136,200,.22)', 4);
    if (s > 0) soft(BB([[0, 204], [5, 214], [6, 250], [5, 290], [0, 302], [-5, 290], [-6, 250], [-5, 214]]), 'rgba(128,136,200,.0)', 4); soft(BB([[40, 246], [26, 262], [24, 284], [34, 306], [40, 300]]), 'rgba(128,136,200,.22)', 4)
  }
  // 裁片
  for (const s of [1, -1]) {
    const P = pattern(s), top = [[s > 0 ? 0 : 1, 160], [.5, 160]]
    area([...P.front, ...[...P.mid].reverse()], BLACK); area([...P.mid, ...[...P.rear].reverse()], TEAL)
    area([...top, [.5, 171], [s > 0 ? .25 : .75, 171], ...P.V], TEAL); area([[.5, 160], ...P.holeB, ...[...P.yoke].reverse()], TEAL)
    // 袖口：外層滾邊的裡面露出一條白色內層
    area([...P.pipe, ...[...P.holeF].reverse()], TEAL); area([...P.holeF.map((q, i) => q.map((v, m) => lerp(v, P.pipe[i][m], 1 - smooth(196, 212, q[1])))), ...[...P.holeF].reverse()], '#eceef8') // 往腋下收尖，最底下整段是青綠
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
    const g = (L, w) => wrap(() => { const Q = ZZ(L).map(px); brush(Q, w * 8, 'rgba(12,14,40,.34)'); brush(Q.map(([x, y]) => [x, y - w * 5]), w * 2.6, 'rgba(196,206,240,.3)') })
    if (s > 0) { g([[27, 240], [18, 246], [8, 246]], 2); g([[30, 262], [18, 268], [4, 266], [-8, 260]], 2.6); g([[28, 276], [15, 285], [1, 285]], 2.8); g([[30, 300], [16, 303], [2, 311], [-9, 312]], 2.4) } else { g([[28, 236], [17, 240], [8, 238]], 2); g([[29, 268], [17, 264], [2, 268]], 2.4); g([[28, 278], [14, 280], [0, 290], [-9, 294]], 2.8); g([[27, 292], [16, 299], [4, 300]], 2.2) }
    // 縫線：裁片邊一條深線、旁邊一排車線
    line(P.front, EDGE, 5); line(P.mid, '#0b4750', 5); line(P.rear, DEEP, 4); line(P.yoke, DEEP, 4); line(P.V, DEEP, 5)
    const off = (L, dx, dy = 0) => L.map(px).map(([x, y]) => [x + dx * s, y + dy]); dash(off(P.front, 13), 'rgba(170,176,205,.6)', 2.4); dash(off(P.front, -12), 'rgba(140,146,182,.75)', 2.2); dash(off(P.rear, -12), 'rgba(6,92,98,.7)', 2.4); dash(off(P.V, 0, -14), 'rgba(6,92,98,.8)', 2.6); dash(off(P.yoke, 0, -13), 'rgba(6,92,98,.75)', 2.4)
    line(P.holeF.filter(q => q[1] < 210), '#9aa0c0', 5); line(P.holeF.filter(q => q[1] >= 208), DEEP, 4)
  }
  // 下襬兩排車線
  for (const [r, c] of [[325.6, 'rgba(120,128,170,.75)'], [327.4, 'rgba(120,128,170,.75)']]) dash([[0, Yr(r)], [SIZE, Yr(r)]], c, 2.4)
  // ---- 短褲：黑色亮面彈性布，後腰一圈青綠，前緣在側面收成圓角
  { const S = r => Yr(shortsRow(r)), q = ([u, r]) => [u * SIZE, S(r)], K = L => L.map(q); ctx.fillStyle = BLACK; ctx.fillRect(0, S(310) - 6, SIZE, T.h - S(310) + 30)
    const L = CR([[.236, 310], [.236, 330], [.238, 338], [.246, 344], [.264, 347], [.32, 347.8], [.5, 348.4], [.68, 347.8], [.736, 347], [.754, 344], [.762, 338], [.764, 330], [.764, 310]], 6)
    fill(K(L), TEAL); const g = ctx.createLinearGradient(0, S(326), 0, S(349)); g.addColorStop(0, 'rgba(6,70,96,.28)'); g.addColorStop(.6, 'rgba(6,70,96,0)'); ctx.fillStyle = g; ctx.fillRect(.236 * SIZE, S(326), .528 * SIZE, S(349) - S(326)); ink(K(L), '#0b4750', 7); dash(K(L.map(([u, r]) => [.5 + (u - .5) * .985, r - 1.6])), 'rgba(6,92,98,.8)', 2.4)
    const w = (P, k, hi = 1) => wrap(() => { const Q = K(P); brush(Q, k * 6, 'rgba(8,8,18,.5)'); brush(Q.map(([x, y]) => [x, y - k * 4.4]), k * 2.6 * hi, 'rgba(120,124,156,.32)') })
    for (const s of [1, -1]) { const u = a => s > 0 ? a : 1 - a // 褲底往兩側胯骨拉開的褶子
      if (s > 0) { w([[u(.012), 380], [u(.05), 366], [u(.10), 358], [u(.16), 354]], 3.2); w([[u(.03), 387], [u(.08), 379], [u(.14), 377]], 2) } else { w([[u(.015), 384], [u(.06), 373], [u(.12), 367], [u(.18), 368]], 3.2); w([[u(.012), 370], [u(.045), 360], [u(.08), 357]], 2.2) }; w([[u(.22), 356], [u(.17), 361], [u(.12), 362]], 2)
      w([[u(.49), 382], [u(.44), 370], [u(.38), 364], [u(.31), 362]], 3); if (s > 0) w([[u(.27), 372], [u(.33), 376], [u(.40), 377]], 2)
    }
    ink(K([[0, 322], [1, 322]]), 'rgba(110,114,146,.6)', 3); ink(K([[0, 329], [.236, 329]]), 'rgba(90,94,124,.7)', 3); ink(K([[.764, 329], [1, 329]]), 'rgba(90,94,124,.7)', 3) }
  // ---- 褲管：t 0 在上、1 在褲口；u 0 前、.25 外側、.5 後、.75 內側
  { const q = ([u, t]) => [u * SIZE, LG.y + t * LG.h], K = L => L.map(q); ctx.fillStyle = BLACK; ctx.fillRect(0, LG.y - 8, SIZE, LG.h + 20)
    const w = (P, k) => wrap(() => { const Q = K(P); brush(Q, k * 6, 'rgba(8,8,18,.5)'); brush(Q.map(([x, y]) => [x, y - k * 4]), k * 2.4, 'rgba(120,124,156,.32)') })
    w([[-.16, .5], [-.08, .36], [.02, .30], [.10, .34]], 3); w([[-.18, .7], [-.08, .58], [.02, .56]], 2.4); w([[.70, .55], [.60, .40], [.50, .34], [.42, .36]], 3); w([[.70, .74], [.60, .62], [.52, .60]], 2.2)
    for (const [u, k] of [[.062, 170], [.385, 130]]) for (const [q, c] of [[1, 'rgba(96,102,146,.42)'], [.42, 'rgba(140,146,184,.3)']]) { brush(K([[u - .03, .925], [u, .93], [u + .04, .925]]), 18 * q + 3, c) }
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
  const slash = (a, w, c) => brush(a.map(P), w, c); slash([[-14, 13], [-7, 26], [4, 40], [11, 47]], 74, '#22384a'); slash([[1, 13], [7, 24], [15, 34], [21, 38]], 58, '#1a8f95'); slash([[-8, 14], [-1, 27], [8, 38], [13, 42]], 40, '#c9cee0')
  ln([[-20, 47], [-6, 45], [8, 49], [14, 52]], '#9aa1c4', 4); st([[-20, 45], [-6, 43], [7, 46.6]]); ln([[-40, 17.4], [61, 17.4]], '#a9afcf', 5)
  // 鞋帶孔那一片
  hard([[8, 60], [40, 40], [37, 34], [28, 38], [14, 48], [6, 54]], '#fbfbff'); ln([[6, 54], [14, 48], [28, 38], [36, 34]], '#7e86ad', 5); st([[8, 55], [15, 50], [28, 40.5], [35, 37]])
  ctx.restore()
}
