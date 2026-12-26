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
  for (const s of [1, -1]) {
    const e = r => [X(s > 0 ? .25 : .75), Yr(r)]
    const seam = [[13, 193], [22, 192], [34, 199], [42, 207], [47.5, 217]].map(([x, r]) => F(x, r, s)), hole = [[25, 164], [30, 172], [36, 182], [41, 193], [44.5, 204], [47.5, 214], [49, 221]].map(([x, r]) => F(x, r, s))
    area([F(0, 164, s), F(0, 194, s), ...seam, ...[...hole].reverse()], BLACK) // yoke
    area([...hole, e(222), e(164)], SKIN); area([...[[24, 164], [30, 172], [35, 184], [40, 200], [44, 214], [48.5, 226]].map(([x, r]) => B(x, r, s)), e(228), e(164)], SKIN)
    const panel = [[49, 220], [47, 234], [42.5, 246], [37, 254], [34, 268], [32.5, 282], [35, 296], [38, 306], [38, 330]].map(([x, r]) => F(x, r, s)), rear = [[49.5, 224], [47, 240], [42, 256], [38.5, 272], [37.5, 286], [40, 300], [43, 312], [44, 330]].map(([x, r]) => B(x, r, s))
    area([...panel, e(330), e(220)], BLACK); area([...rear, e(330), e(222)], BLACK)
    line(seam, '#5a2a14', 17); line(seam, ORANGE, 11); line(panel, '#5a2a14', 20); line(panel, ORANGE, 14); line(rear, '#5a2a14', 8)
    for (const q of [hole, [[24, 164], [30, 172], [35, 184], [40, 200], [44, 214], [48.5, 226]].map(([x, r]) => B(x, r, s))]) line(q, '#3a2320', 6)
    ctx.fillStyle = BLACK; ctx.fillRect(0, Yr(322), SIZE, T.h - Yr(322) + 20)
    ctx.fillStyle = BLACK; ctx.fillRect(0, 0, SIZE, Yr(170.6)); line([[22, 162], [29, 171], [33, 180]].map(([x, r]) => B(x, r, s)), BLACK, 46); area([B(0, 160, s), B(24, 170, s), B(20, 176, s), B(8, 181, s), B(0, 182, s)], BLACK)
    // soft folds of the white cloth, as flat grey shapes
    area([[6, 208], [14, 206], [3, 212]].map(([x, r]) => F(x, r, s)), '#d5d8e4'); area([[34, 296], [18, 303], [4, 305], [16, 309], [36, 312]].map(([x, r]) => F(x, r, s)), '#cdd0de'); area([[33, 276], [20, 284], [33, 285]].map(([x, r]) => F(x, r, s)), '#d5d8e4')
    area([[10, 214], [18, 238], [15, 214]].map(([x, r]) => B(x, r, s)), '#cdd0de'); area([[37, 286], [12, 298], [38, 302]].map(([x, r]) => B(x, r, s)), '#d5d8e4')
  }
  line([F(18, 206, 1), F(26, 205, 1), F(35, 206.5, 1)], BLACK, 13) // plain bar on the chest
  line([F(0, 334, 1), F(0, 396, 1)], '#232226', 5); line([[X(1) - 1, Yr(334)], [X(1) - 1, Yr(396)]], '#232226', 5); line([B(0, 334, 1), B(0, 396, 1)], '#232226', 6)
  // sneaker side: z runs left (heel) to right (toe)
  const P = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SIZE, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => area(a.map(q => P(...q)), c), ln = (a, c, w) => line(a.map(q => P(...q)), c, w)
  ctx.fillStyle = WHITE; ctx.fillRect(0, SH.y - 20, SIZE, SH.h + 40)
  poly([[-40, 70], [3, 70], [-2, 50], [-8, 42], [-20, 41], [-27, 47], [-30, 58], [-40, 60]], BLACK)
  poly([[-40, 12], [-40, 36], [-30, 36], [-18, 24], [2, 26], [20, 18], [26, 12]], BLACK); poly([[-40, 44], [-26, 42], [-10, 22], [-14, 15], [-20, 24], [-31, 35], [-40, 36]], ORANGE); ln([[-40, 44], [-26, 42], [-10, 22]], '#5a2a14', 9); ln([[-40, 36], [-31, 35], [-20, 24], [-14, 15]], '#5a2a14', 9)
  poly([[12, 12], [2, 17], [-22, 15.5], [-22, 12]], ORANGE); ln([[2, 26], [20, 18], [26, 13]], '#3a3a40', 9); ln([[6, 44], [12, 34], [2, 26]], '#8d90a0', 8); ln([[24, 32], [34, 24], [30, 13]], '#8d90a0', 8); ln([[44, 26], [50, 19], [62, 17]], '#8d90a0', 8)
  poly([[56, 10], [58, 18], [66, 20], [66, 8]], BLACK)
}
