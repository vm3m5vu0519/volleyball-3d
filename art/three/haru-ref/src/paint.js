import { table, clamp } from './geo.js'
// One static canvas holds the painted parts: the sports top unrolled round the body, and the side of the sneaker
export const SIZE = 2048, T = { r0: 164, r1: 396, h: 1160 }, SH = { y: 1200, h: 800, z0: -40, z1: 64, top: 68 }
export const torsoUV = (row, u) => [u >= 1 ? 1 : u, 1 - (row - T.r0) / (T.r1 - T.r0) * T.h / SIZE]
export const shoeUV = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0), 1 - (SH.y + (1 - y / SH.top) * SH.h) / SIZE]
const WHITE = '#fbfbfa', BLACK = '#3d3c43', ORANGE = '#f5822c', SKIN = '#fde8da'
const half = table([[164, 16], [170, 25], [174, 37], [178, 45], [186, 49], [196, 49.5], [206, 49], [226, 50], [236, 50], [246, 47.5], [256, 44.5], [266, 42], [278, 40.5], [290, 42], [300, 46], [310, 49.5], [320, 55], [396, 70]])
export function paintAtlas(ctx) {
  const X = u => u * SIZE, Yr = r => (r - T.r0) / (T.r1 - T.r0) * T.h, ang = (x, r) => Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineJoin = ctx.lineCap = 'round'
  // front lines are [x, row] on the sheet; back lines likewise, measured from the back view
  const F = (x, r, s) => [X(s > 0 ? ang(x, r) : 1 - ang(x, r)), Yr(r)], B = (x, r, s) => [X(s > 0 ? .5 - ang(x, r) : .5 + ang(x, r)), Yr(r)]
  const area = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.fill() }, line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke() }
  // 通過每一點的平滑曲線
  const cur = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10; o.push([0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))) } } o.push(P[P.length - 1]); return o }
  for (const s of [1, -1]) {
    const E = (u, r) => [X(s > 0 ? u : 1 - u), Yr(r)], f = L => cur(L.map(([x, r]) => F(x, r, s))), g = L => cur(L.map(([x, r]) => B(x, r, s)))
    const seam = f([[0, 190], [8, 189], [15, 186.2], [21, 185.4], [27, 188], [34, 195], [40.5, 206], [45.5, 219], [47, 226]])
    // 袖口：前面順著肩斜下，背面挖背；兩邊在腋下接成一條圓弧
    const front = cur([E(.25, 168.5), E(.17, 171), E(.128, 175), E(.118, 181), E(.13, 190), E(.15, 200), E(.175, 212), E(.205, 223), E(.232, 230), E(.25, 232)])
    const back = cur([E(.25, 168.5), E(.34, 171), E(.41, 177), E(.447, 188), E(.462, 200), E(.452, 209), E(.42, 218), E(.37, 225), E(.31, 230), E(.25, 232)])
    const panel = f([[48.5, 226], [46, 237], [41.5, 248], [37, 258], [34.5, 270], [34, 282], [36, 295], [38.5, 307], [40, 330]]), rear = g([[49, 228], [46, 240], [42.5, 254], [39.5, 268], [39, 284], [42.5, 300], [46, 312], [48, 330]])
    // 白布的大塊陰影：胸下、腰、背
    area(f([[46, 224], [34, 231], [20, 232], [8, 227], [12, 234], [26, 239], [44, 238]]), '#d3d7e6'); area(f([[0, 246], [10, 243], [20, 258], [30, 276], [33, 300], [20, 306], [0, 308]]), '#e6e8f1')
    area(f([[3, 244], [8, 262], [20, 284], [12, 262], [7, 246]]), '#fbfbfa'); area(f([[36, 284], [20, 291], [6, 303], [22, 298], [37, 294]]), '#cfd3e3'); area(f([[34, 262], [22, 268], [33, 271]]), '#d3d7e6')
    area([...g([[0, 212], [14, 213], [30, 222], [49, 234]]), ...g([[46, 244], [34, 247], [20, 254], [8, 264], [0, 268]])], '#e0e3ee'); area(g([[38, 280], [18, 290], [5, 300], [20, 297], [40, 292]]), '#cfd3e3')
    area([F(0, 164, s), ...seam, E(.25, 232), ...[...front].reverse()], BLACK); area([B(0, 164, s), B(0, 204, s), E(.462, 204), ...[...back].reverse().filter(q => q[1] < Yr(204))], BLACK) // 領口到袖口的黑布
    area([...panel, E(.25, 330), E(.25, 226)], BLACK); area([...rear, E(.25, 330), E(.25, 226)], BLACK)
    line(seam, '#5a2a14', 15); line(seam, ORANGE, 10); line(panel, '#5a2a14', 18); line(panel, ORANGE, 12); line(rear, '#5a2a14', 7); line([B(0, 204, s), E(.462, 204)], '#232226', 8)
    area([...front, ...[...back].reverse()], SKIN); for (const q of [front, back]) line(q, '#2b2a30', 15)
    ctx.fillStyle = BLACK; ctx.fillRect(0, Yr(322), SIZE, T.h - Yr(322) + 20); ctx.fillRect(0, 0, SIZE, Yr(168.6)); ctx.fillStyle = '#1f1e23'; ctx.fillRect(0, Yr(333), SIZE, 14)
  }
  // 胸前的標誌：一筆連著的斜向字樣
  area([[11, 202.4], [31, 200], [33.5, 200.8], [30, 202.2], [12, 204]].map(([x, r]) => F(x, r, 1)), BLACK); for (const [x, w, h] of [[13, 3.2, 3.6], [17.4, 2.8, 4.2], [21.4, 2.8, 4], [25.4, 2.6, 3.4]]) area([[x + 2.4, 202.6 - h], [x + w + 2.4, 202.2 - h], [x + w, 202.6], [x, 203]].map(([a, r]) => F(a, r, 1)), BLACK)
  for (const [x, r, w] of [[40, 343, 7], [47, 360, 6], [50, 366, 4]]) area([F(x, r, 1), F(x + w, r - 1, 1), F(x + w - 1, r + 1.2, 1), F(x, r + 2, 1)], '#d8d9e2')
  for (const [x, r, w] of [[40, 352, 5], [44, 364, 3], [50, 364, 3], [46, 371, 6]]) area([F(x, r, -1), F(x + w, r, -1), F(x + w, r + 2.4, -1), F(x, r + 2.4, -1)], '#d8d9e2')
  line([F(0, 334, 1), F(0, 396, 1)], '#232226', 5); line([[X(1) - 1, Yr(334)], [X(1) - 1, Yr(396)]], '#232226', 5); line([B(0, 334, 1), B(0, 396, 1)], '#232226', 6)
  // sneaker side: z runs left (heel) to right (toe)
  const P = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SIZE, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => area(a.map(q => P(...q)), c), ln = (a, c, w) => line(a.map(q => P(...q)), c, w)
  ctx.fillStyle = WHITE; ctx.fillRect(0, SH.y - 20, SIZE, SH.h + 40)
  poly([[-40, 70], [3, 70], [-2, 50], [-8, 42], [-20, 41], [-27, 47], [-30, 58], [-40, 60]], BLACK)
  poly([[-40, 12], [-40, 36], [-30, 36], [-18, 24], [2, 26], [20, 18], [26, 12]], BLACK); poly([[-40, 44], [-26, 42], [-10, 22], [-14, 15], [-20, 24], [-31, 35], [-40, 36]], ORANGE); ln([[-40, 44], [-26, 42], [-10, 22]], '#5a2a14', 9); ln([[-40, 36], [-31, 35], [-20, 24], [-14, 15]], '#5a2a14', 9)
  poly([[12, 12], [2, 17], [-22, 15.5], [-22, 12]], ORANGE); ln([[2, 26], [20, 18], [26, 13]], '#3a3a40', 9); ln([[6, 44], [12, 34], [2, 26]], '#8d90a0', 8); ln([[24, 32], [34, 24], [30, 13]], '#8d90a0', 8); ln([[44, 26], [50, 19], [62, 17]], '#8d90a0', 8)
  poly([[56, 10], [58, 18], [66, 20], [66, 8]], BLACK)
}
