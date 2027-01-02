import { table, clamp, range } from './geo.js'
// One static canvas holds the painted parts: the sports top unrolled round the body, and the side of the sneaker
export const SIZE = 2048, T = { r0: 164, r1: 396, h: 1160 }, SH = { y: 1200, h: 800, z0: -40, z1: 64, top: 68 }
// 肩膀那幾列幾乎是平的，照高度攤會糊掉，多給三倍半的版面，往下漸漸回到正常（轉太急線會變波浪）
const wide = r => r + 30 * (1 - Math.exp(-(r - T.r0) / 12)), rowPx = r => (wide(r) - T.r0) / (wide(T.r1) - T.r0) * T.h
export const torsoUV = (row, u) => [u >= 1 ? 1 : u, 1 - rowPx(row) / SIZE]
export const shoeUV = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0), 1 - (SH.y + (1 - y / SH.top) * SH.h) / SIZE]
const WHITE = '#fbfbfa', BLACK = '#2b2a31', ORANGE = '#f5822c', SKIN = '#fde8da'
const half = table([[164, 16], [170, 25], [174, 37], [178, 45], [186, 49], [196, 49.5], [206, 49], [226, 50], [236, 50], [246, 47.5], [256, 44.5], [266, 42], [278, 40.5], [290, 42], [300, 46], [310, 49.5], [320, 55], [396, 70]])
export function paintAtlas(ctx) {
  const X = u => u * SIZE, Yr = rowPx, ang = (x, r) => Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineJoin = ctx.lineCap = 'round'
  // front lines are [x, row] on the sheet; back lines likewise, measured from the back view
  const F = (x, r, s) => [X(s > 0 ? ang(x, r) : 1 - ang(x, r)), Yr(r)], B = (x, r, s) => [X(s > 0 ? .5 - ang(x, r) : .5 + ang(x, r)), Yr(r)]
  const area = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.fill() }, line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke() }
  // 通過每一點的平滑曲線
  const cur = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10; o.push([0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))) } } o.push(P[P.length - 1]); return o }
  // 正面白布的陰影：照正面圖描，皺褶從胸口中間往下散開，左右不一樣。[離中線（她的左邊為正）, 高度]
  const fold = (pts, c) => { const P = cur([...pts, pts[0]].map(([x, r]) => [Math.sign(x) * ang(x, r), Yr(r)])); for (const o of [0, 1]) area(P.map(([u, y]) => [X(u + o), y]), c) }
  fold([[-47, 222], [-38, 217], [-24, 219], [-12, 229], [-9, 235], [-20, 238], [-34, 238], [-46, 234]], '#dcdfea'); fold([[49, 221], [38, 216], [25, 219], [12, 226], [18, 234], [30, 239], [47, 235]], '#dcdfea')
  fold([[-10, 237], [2, 235], [14, 237], [3, 238.4]], '#c6cbdd'); fold([[-9, 222], [2, 221], [13, 218], [3, 224]], '#dcdfea')
  fold([[-15, 247], [-27, 272], [-33, 292], [-36, 314], [0, 316], [41, 314], [39, 292], [37, 272], [39, 259], [24, 250], [8, 243], [-4, 243]], '#e2e5f0')
  fold([[-16, 246], [-26, 268], [-37, 288], [-24, 275], [-12, 249]], '#fbfbfa'); fold([[.5, 243], [-1.5, 260], [1, 279], [3.5, 260], [3.5, 243]], '#fbfbfa'); fold([[6, 242], [16, 258], [28, 274], [23, 258], [12, 243]], '#fbfbfa')
  fold([[8, 308], [22, 301], [38, 291], [40, 299], [26, 308]], '#fbfbfa'); fold([[-38, 306], [-26, 298], [-15, 296], [-25, 304], [-36, 313]], '#fbfbfa')
  fold([[-33, 296], [-22, 288], [-12, 286], [-22, 293]], '#cfd3e3'); fold([[37, 262], [28, 256], [20, 249], [30, 261], [37, 268]], '#cfd3e3')
  for (const s of [1, -1]) {
    const E = (u, r) => [X(s > 0 ? u : 1 - u), Yr(r)], f = L => cur(L.map(([x, r]) => F(x, r, s))), g = L => cur(L.map(([x, r]) => B(x, r, s)))
    const bib = f([[0, 190.5], [7, 189.4], [12.5, 186.4], [17, 181.5]]), trim = f([[17, 181.5], [26, 186.5], [34, 195], [40, 206], [43.8, 218], [45, 228], [44, 239], [41, 249], [37, 259], [34.5, 270], [34, 282], [36, 295], [38.5, 307], [40, 330]]), seam = [...bib, ...trim]
    // 袖口：前面順著肩斜下，背面挖背；兩邊在腋下接成一條圓弧
    const front = cur([E(.25, 168.5), E(.17, 171), E(.128, 175), E(.118, 181), E(.13, 190), E(.15, 200), E(.175, 212), E(.205, 223), E(.23, 231), E(.25, 235.5)])
    const back = cur([E(.25, 168.5), E(.34, 171), E(.41, 177), E(.447, 188), E(.462, 200), E(.452, 209), E(.425, 219), E(.385, 230), E(.335, 237.5), E(.29, 239.5), E(.25, 235.5)])
    const rear = cur([E(.312, 228), E(.308, 244), E(.306, 262), E(.308, 282), E(.315, 304), E(.326, 330)]) // 直接用繞身體的角度描，照腰寬換算的話腰的凹凸會變成波浪
    // 背面白布的大塊陰影（正面的在上面，左右不對稱）
    area([...g([[0, 212], [14, 213], [30, 222], [49, 234]]), ...g([[46, 244], [34, 247], [20, 254], [8, 264], [0, 268]])], '#e0e3ee'); area(g([[38, 280], [18, 290], [5, 300], [20, 297], [40, 292]]), '#cfd3e3')
    area([F(0, 164, s), ...seam, E(.25, 330), E(.25, 164)], BLACK); area([B(0, 164, s), B(0, 204, s), E(.462, 204), ...[...back].reverse().filter(q => q[1] < Yr(204))], BLACK) // 領口到袖口的黑布
    area([...rear, E(.25, 330), E(.25, 226)], BLACK)
    area(cur([F(15, 177, s), F(21, 175, s), F(28, 180, s), F(34, 189, s), F(33, 191, s), F(26, 184, s), F(19, 180, s), F(15, 177, s)]), '#4d4b55'); area(cur([F(5, 170, s), F(9, 169, s), F(11, 176, s), F(8, 184, s), F(6, 178, s), F(5, 170, s)]), s > 0 ? '#45434d' : '#3b3a43'); line(seam, '#5a2a14', 15); line(seam, ORANGE, 10); line(rear, '#5a2a14', 7); line([B(0, 204, s), E(.462, 204)], '#232226', 8)
    area([...front, ...[...back].reverse()], SKIN); for (const q of [front, back]) line(q, '#2b2a30', 15)
    ctx.fillStyle = BLACK; ctx.fillRect(0, Yr(322), SIZE, T.h - Yr(322) + 20); ctx.fillRect(0, 0, SIZE, Yr(169.6)); ctx.fillStyle = '#1f1e23'; ctx.fillRect(0, Yr(333), SIZE, 14)
  }
  // 胸前的標誌：一筆連著的斜向字樣
  const Lg = (x, r) => F(14 + (x - 11) * .78, 200 + (r - 202) * .7, 1); area([[10, 203.4], [31, 200.4], [34, 201], [30, 202.6], [11, 204.6]].map(q => Lg(...q)), BLACK); for (const [x, w, h] of [[12.5, 4, 2.6], [17.6, 3.6, 3.4], [22.4, 3.4, 3.2], [26.8, 3, 2.4]]) area([[x + 2.2, 203 - h], [x + w + 2.2, 202.6 - h], [x + w, 203], [x, 203.4]].map(q => Lg(...q)), BLACK)
  // 後領和短褲背面的星形亮點（照背面原圖）：四個尖，中間細
  for (const s of [1, -1]) for (const [x, r, R, t, c] of [[12, 174, 7, 0, '#74737d'], [31, 353, 8.5, s > 0 ? .3 : -.2, '#85858f']]) area(range(0, 7, 1).map(i => { const a = i * Math.PI / 4 + t, k = i % 2 ? R * .24 : i % 4 ? R : R * .72; return B(x + Math.cos(a) * k, r + Math.sin(a) * k, s) }), c)
  // 短褲的亮皮反光：照全身正面圖，大腿外側一大塊，往胯下收成幾道摺痕
  const GREY = '#4b4850'; for (const [s, ...L] of [[-1, [39, 354], [33, 352], [24, 361], [15, 372], [13, 380], [40, 380], [41, 366]], [-1, [33, 348], [27, 350], [17, 361], [21, 359], [30, 353]], [1, [57, 341], [50, 350], [38, 358], [25, 367], [14, 380], [54, 380], [59, 362]], [1, [46, 344], [38, 351], [43, 350], [47, 348]]]) area(cur([...L, L[0]].map(([x, r]) => F(x, r, s))), GREY)
  for (const [s, ...L] of [[-1, [41, 356], [30, 361], [14, 372]], [-1, [38, 362], [27, 367], [12, 376]], [1, [52, 353], [36, 361], [13, 374]], [1, [46, 361], [32, 367], [14, 378]]]) line(cur(L.map(([x, r]) => F(x, r, s))), BLACK, 9)
  for (const [x, r, c] of [[46, 337.5, '#e6e7ef'], [48.4, 337, '#e6e7ef'], [51, 337.6, ORANGE], [53.4, 337, ORANGE]]) line([F(x, r, 1), F(x + 1.4, r + 3, 1)], c, 5) // 左上角的小字
  for (const [x, r, w] of [[40, 343, 7], [47, 360, 6], [50, 366, 4]]) area([F(x, r, 1), F(x + w, r - 1, 1), F(x + w - 1, r + 1.2, 1), F(x, r + 2, 1)], '#d8d9e2')
  for (const [x, r, w, h] of [[49, 364.5, 4.4, 4.3], [44, 364.5, 2.2, 4.2]]) area([F(x, r, -1), F(x + w, r + .4, -1), F(x + w, r + h, -1), F(x, r + h - .5, -1)], '#e6e7ef')
  area(range(0, 7, 1).map(i => { const a = i * Math.PI / 4 + .2, k = i % 2 ? 1 : 2.8; return F(47 + Math.cos(a) * k, 360 + Math.sin(a) * k, -1) }), '#e6e7ef') // 四角星
  line([F(0, 334, 1), F(0, 396, 1)], '#232226', 5); line([[X(1) - 1, Yr(334)], [X(1) - 1, Yr(396)]], '#232226', 5); line([B(0, 334, 1), B(0, 396, 1)], '#232226', 6)
  // sneaker side: z runs left (heel) to right (toe)
  const P = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SIZE, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => area(a.map(q => P(...q)), c), ln = (a, c, w) => line(a.map(q => P(...q)), c, w)
  ctx.fillStyle = WHITE; ctx.fillRect(0, SH.y - 20, SIZE, SH.h + 40)
  poly([[-40, 70], [3, 70], [-2, 50], [-8, 42], [-20, 41], [-27, 47], [-30, 58], [-40, 60]], BLACK)
  poly([[-40, 12], [-40, 36], [-30, 36], [-18, 24], [2, 26], [20, 18], [26, 12]], BLACK); poly([[-40, 44], [-26, 42], [-10, 22], [-14, 15], [-20, 24], [-31, 35], [-40, 36]], ORANGE); ln([[-40, 44], [-26, 42], [-10, 22]], '#5a2a14', 9); ln([[-40, 36], [-31, 35], [-20, 24], [-14, 15]], '#5a2a14', 9)
  poly([[12, 12], [2, 17], [-22, 15.5], [-22, 12]], ORANGE); ln([[2, 26], [20, 18], [26, 13]], '#3a3a40', 9); ln([[6, 44], [12, 34], [2, 26]], '#8d90a0', 8); ln([[24, 32], [34, 24], [30, 13]], '#8d90a0', 8); ln([[44, 26], [50, 19], [62, 17]], '#8d90a0', 8)
  poly([[56, 10], [58, 18], [66, 20], [66, 8]], BLACK)
}
