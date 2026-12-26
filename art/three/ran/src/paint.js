import { table, clamp } from './geo.js'
import { brush } from './cloth.js'
// 一張畫布放所有「畫上去」的布料細節：上衣和短褲（攤開繞身體一圈）、腰上的外套、護臂、鞋子側面、高領、護腕
// 縫線、褶子、滾邊、布料的深淺都畫在這裡；厚度和輪廓才用網格做
export const SIZE = 2048
export const T = { r0: 164, r1: 396, h: 820 }, SH = { x: 0, w: 1000, y: 848, h: 530, z0: -40, z1: 64, top: 90 }, COATBOX = { y: 1400, h: 640 }, ARM = { x: 1024, w: 680, y: 848, h: 530, r0: 222, r1: 346 }, COL = { x: 1724, w: 316, y: 848, h: 150 }, WRI = { x: 1724, w: 316, y: 1010, h: 90 }
const uv = (x, y) => [x / SIZE, 1 - y / SIZE]
export const torsoUV = (row, u) => uv(clamp(u) * SIZE, (row - T.r0) / (T.r1 - T.r0) * T.h)
export const shoeUV = (z, y) => uv(SH.x + (z - SH.z0) / (SH.z1 - SH.z0) * SH.w, SH.y + (1 - y / SH.top) * SH.h)
export const coatUV = (t, v) => uv(clamp(v) * SIZE, COATBOX.y + clamp(t) * COATBOX.h)
const box = B => (u, t) => uv(B.x + clamp(u) * B.w, B.y + clamp(t) * B.h)
export const armUV = (row, u) => box(ARM)(u, (row - ARM.r0) / (ARM.r1 - ARM.r0)), collarUV = box(COL), wristUV = box(WRI)
const WHITE = '#fbfbfa', BLACK = '#3d3c43', MINT = '#6fe0b8', SKIN = '#fde8da', EDGE = '#1c1b21', MDK = '#1f5a49', SILVER = '#c3c7d1'
const half = table([[164, 16], [170, 25], [174, 37], [178, 45], [186, 49], [196, 49.5], [206, 49], [226, 50], [236, 50], [246, 47.5], [256, 44.5], [266, 42], [278, 40.5], [290, 42], [300, 46], [310, 49.5], [320, 55], [396, 70]])
export function paintAtlas(ctx) {
  const X = u => u * SIZE, Yr = r => (r - T.r0) / (T.r1 - T.r0) * T.h, ang = (x, r) => Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineJoin = ctx.lineCap = 'round'
  // front lines are [x, row] on the sheet; back lines likewise, measured from the back view
  const F = (x, r, s) => [X(s > 0 ? ang(x, r) : 1 - ang(x, r)), Yr(r)], B = (x, r, s) => [X(s > 0 ? .5 - ang(x, r) : .5 + ang(x, r)), Yr(r)]
  const area = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.fill() }, line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke() }
  const stitch = (pts, c, w = 2.2, d = [7, 6]) => { ctx.setLineDash(d); line(pts, c, w); ctx.setLineDash([]) }
  // 一道褶子：沿著曲線、兩頭收尖的一片暗面，旁邊跟一條亮邊
  const curve = pts => { const T0 = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1; return Array.from({ length: 25 }, (_, i) => T0(i / 24 * m)) }
  const blade = (pts, w, c, off = 0) => { const C = curve(pts), L = [], R = []; C.forEach((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(24, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = w * Math.sin(Math.PI * (.02 + .96 * i / 24)) ** .8; L.push([p[0] + nx * (off + h), p[1] + ny * (off + h)]); R.unshift([p[0] + nx * (off - h * .15), p[1] + ny * (off - h * .15)]) }); area([...L, ...R], c) }
  const fold = (pts, w, dark = 'rgba(28,27,33,.75)', lite = 'rgba(112,109,122,.55)') => { blade(pts, w, dark); blade(pts, -w * .45, lite, -1) }
  const glow = (x, y, rx, ry, c, a) => { ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c.replace('A', a)); g.addColorStop(1, c.replace('A', 0)); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore() }
  // ---- 上衣、短褲。上衣：底是上亮下冷的漸層；胸口一大塊柔光、胸下一整片淺陰影；皺褶順著受力方向（腋下往胸、側腰往肚子），左右不對稱
  const K = brush(ctx), COOL = { soft: 'rgba(22,20,34,A)', deep: 'rgba(13,12,20,.88)', lite: 'rgba(164,158,176,.62)' }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, SIZE, T.h + 14); ctx.clip()
  K.cloth(0, 0, SIZE, Yr(333), [[0, '#4c484f'], [.3, '#4f4a52'], [.48, '#403d46'], [.7, '#33313c'], [1, '#262530']], .012); ctx.fillStyle = BLACK; ctx.fillRect(0, Yr(333), SIZE, T.h + 20)
  for (const s of [1, -1]) {
    const f = L => L.map(([x, r]) => F(x, r, s)), bk = L => L.map(([x, r]) => B(x, r, s)), I = s > 0 ? 0 : 1
    // 胸口的光：大塊柔的，上緣一條比較亮
    K.glow(...F(20, 212, s), 190, 74, 'rgba(150,140,150,A)', .34); K.glow(...F(25, 205, s), 92, 24, 'rgba(206,196,206,A)', .2, -.12 * s)
    // 胸下的淺陰影：上緣俐落、下面散開
    { const U = K.curve(f([[47, 232], [38, 243], [26, 249], [13, 247], [0, 241]])); K.shade([...U, ...f([[0, 262], [16, 268], [34, 266], [47, 252]])], 'rgba(20,18,30,.30)', 14); const Q = K.curve(f(s > 0 ? [[48, 231], [40, 242], [30, 248], [19, 248]] : [[48, 233], [41, 243], [33, 248]])); K.strip(Q, 0, s * 20, 'rgba(20,18,30,.30)'); K.strip(Q, 0, s * 6, 'rgba(16,14,24,.4)') }
    // 側身往背後慢慢暗下去
    K.shade([...f([[45, 226], [40, 246], [35, 270], [40, 300], [47, 333]]), [X(s > 0 ? .3 : .7), Yr(333)], [X(s > 0 ? .3 : .7), Yr(226)]], 'rgba(18,17,28,.30)', 26)
    // 正面的皺褶：[寬, 路徑]，兩邊各一組、長短不同
    for (const [w, ...L] of [
      [[40, [48, 224], [40, 226], [28, 232], [16, 233]], [20, [47, 232], [40, 236], [33, 242]], [52, [44, 254], [33, 262], [17, 278], [6, 300]], [26, [41, 272], [33, 284], [26, 302]], [38, [46, 310], [32, 304], [12, 306], [-4, 314]]],
      [[30, [48, 226], [41, 232], [31, 243]], [40, [44, 262], [34, 263], [20, 270], [6, 284]], [30, [45, 292], [34, 290], [20, 295], [9, 305]], [18, [46, 316], [36, 312], [24, 314]]]][I]) K.fold(f(L), s * w, COOL)
    // 背面
    for (const [w, ...L] of [[[30, [45, 236], [34, 243], [20, 252], [10, 266]], [22, [43, 250], [33, 259], [24, 272]], [26, [44, 296], [30, 290], [16, 292], [5, 298]], [18, [46, 310], [34, 306], [20, 309]]], [[24, [45, 240], [36, 249], [26, 262]], [32, [43, 262], [30, 268], [14, 280], [6, 292]], [24, [45, 304], [32, 299], [18, 301], [6, 307]]]][I]) K.fold(bk(L), -s * w, COOL)
    // 袖口旁邊的銀白色拼接布：有自己的摺線和車縫
    const up = r => clamp((r - 165) / 55), W = [[.108, 166], [.126, 180], [.142, 189], [.158, 198], [.178, 207], [.203, 214.5], [.232, 221]].map(([u, r]) => [X(s > 0 ? u + .006 : 1 - u - .006), Yr(r) - 4]), inn = [[.078, 166], [.092, 180], [.108, 190], [.128, 200], [.152, 209], [.186, 217.5], [.232, 224]].map(([u, r]) => [X(s > 0 ? u : 1 - u), Yr(r)]); void up
    K.area([...W, ...inn.slice().reverse()], '#d3d6df'); { const m = inn.map((q, i) => [(q[0] + W[i][0]) / 2, (q[1] + W[i][1]) / 2]); K.area([...m, ...inn.slice().reverse()], '#b3b7c6'); for (let i = 1; i < 6; i++) K.fold([W[i], [m[i][0], m[i][1] + 5], [inn[i][0] - s * 3, inn[i][1] - 3]], s * 7, { soft: 'rgba(96,98,124,A)', deep: 'rgba(92,94,118,.7)', lite: 'rgba(255,255,255,.9)' }) }
    K.joint(inn, 6, 'rgba(16,15,24,.95)', 'rgba(150,146,162,.7)', s); K.stitch(K.curve(inn).map(([x, y]) => [x - s * 11, y + 4]), '#8b8795', 2.2)
    // 剪接線：從腋下弧到腰；旁邊兩道車縫
    const side = f([[46.5, 226], [42, 240], [36.5, 254], [33.5, 272], [35.5, 294], [42, 334]]); K.joint(side, 5, undefined, undefined, -s); K.stitch(K.curve(side).map(([x, y]) => [x - s * 11, y]), '#77737f', 2.2); K.stitch(K.curve(side).map(([x, y]) => [x + s * 12, y]), '#77737f', 2.2)
    // 背後上緣的車縫、V 字飾帶壓在布上的影子
    K.stitch(K.curve([[.262, 223], [.33, 226], [.38, 229.5], [.43, 234], [.47, 237.6], [.5, 239]].map(([u, r]) => [X(s > 0 ? u : 1 - u), Yr(r) + 24])), '#77737f', 2.2)
    { const v = [[.115, 173], [.088, 183], [.048, 195], [0, 206]].map(([u, r]) => [X(s > 0 ? u : 1 - u), Yr(r) + 22]); K.strip(K.curve(v), -s * 14, s * 12, 'rgba(16,14,24,.5)', .3) }
    // 短褲：前口袋、從褲襠放射出去的褶子
    const pk = f([[30, 334], [40, 344], [52, 352], [62, 354]]); line(pk, EDGE, 5); stitch(pk.map(([x, y]) => [x - s * 2, y + 9]), '#6d6b77')
    for (const [w, ...L] of [[[24, [3, 366], [16, 361], [32, 357], [50, 358]], [14, [30, 341], [22, 350], [18, 360]]], [[20, [2, 364], [13, 356], [27, 350]], [16, [54, 362], [44, 366], [32, 366]]]][I]) K.fold(f(L), s * w, COOL)
    for (const [w, ...L] of [[8, [4, 376], [20, 370], [40, 372]], [8, [6, 392], [24, 386], [46, 388]]]) fold(bk(L), w)
    const bp = bk([[16, 344], [44, 346]]); line(bp, EDGE, 5); stitch(bp.map(([x, y]) => [x, y + 8]), '#6d6b77'); stitch(f([[0, 338], [20, 338], [48, 337], [60, 337]]), '#6d6b77'); line(f([[0, 334], [20, 334], [48, 333], [66, 333]]), EDGE, 4)
  }
  for (const x of [0, SIZE - 1]) line([[x, Yr(334)], [x, Yr(396)]], EDGE, 5)
  line([[24, Yr(334)], [24, Yr(368)], [8, Yr(379)]], EDGE, 3); stitch([[31, Yr(336)], [31, Yr(370)], [8, Yr(384)]], '#6d6b77')
  line([B(0, 245, 1), B(0, 396, 1)], EDGE, 5); stitch([B(1.6, 245, 1), B(1.6, 330, 1)], '#6d6b77')
  ctx.restore()
  // ---- 高領：往下堆的褶子、兩道滾邊
  { ctx.save(); ctx.beginPath(); ctx.rect(COL.x - 6, COL.y - 4, COL.w + 12, COL.h + 8); ctx.clip(); ctx.fillStyle = BLACK; ctx.fillRect(COL.x - 8, COL.y - 6, COL.w + 16, COL.h + 12); const C = (u, t) => [COL.x + u * COL.w, COL.y + t * COL.h]
    const g = ctx.createLinearGradient(0, COL.y, 0, COL.y + COL.h); g.addColorStop(0, 'rgba(20,19,25,.5)'); g.addColorStop(.45, 'rgba(120,114,126,.12)'); g.addColorStop(.75, 'rgba(130,124,136,.3)'); ctx.fillStyle = g; ctx.fillRect(COL.x - 8, COL.y, COL.w + 16, COL.h)
    for (const s of [0, 1]) for (const [w, ...L] of [[7, [0, .16], [.12, .22], [.26, .12]], [6, [.02, .32], [.14, .38], [.3, .3]], [5, [.3, .1], [.4, .2], [.5, .16]], [5, [.34, .4], [.42, .3], [.5, .34]]]) fold(L.map(([u, t]) => C(s ? 1 - u : u, t)), w)
    for (const y of [.665, .735]) { line([C(0, y), C(1, y)], EDGE, 2); stitch([C(0, y - .03), C(1, y - .03)], '#77747f', 1.6, [5, 4]) } ctx.restore() }
  // ---- 護腕：兩道滾邊，中間一圈水波花紋
  { const C = (u, t) => [WRI.x + u * WRI.w, WRI.y + t * WRI.h]; ctx.fillStyle = MINT; ctx.fillRect(WRI.x - 6, WRI.y - 4, WRI.w + 12, WRI.h + 8); for (const t of [.12, .88]) line([C(0, t), C(1, t)], '#3fae8d', 4); for (const t of [.22, .78]) stitch([C(0, t), C(1, t)], '#3fae8d', 2.4)
    for (let k = 0; k < 2; k++) line(Array.from({ length: 73 }, (_, i) => C(i / 72, .5 + (k ? .1 : -.06) + .13 * Math.sin(i / 72 * 6.2832 * 6 + k * 2.4))), k ? '#a9f3da' : '#e6fff7', k ? 2.4 : 3.6) }
  // ---- 護臂：上緣薄荷綠、一道長縫線、手肘和手腕附近的褶子
  { ctx.save(); ctx.beginPath(); ctx.rect(ARM.x - 8, ARM.y - 4, ARM.w + 16, ARM.h + 8); ctx.clip(); const C = (u, r) => [ARM.x + u * ARM.w, ARM.y + (r - ARM.r0) / (ARM.r1 - ARM.r0) * ARM.h]; ctx.fillStyle = WHITE; ctx.fillRect(ARM.x - 8, ARM.y - 4, ARM.w + 16, ARM.h + 8)
    K.cloth(ARM.x - 8, ARM.y - 4, ARM.w + 16, ARM.h + 8, [[0, '#f3f4f9'], [.2, '#fdfdfd'], [.45, '#f4f5fa'], [.62, '#fdfdfd'], [1, '#e9ebf4']], .012)
    // 內側（貼身體那一側）一整片淡紫，邊緣俐落；肌肉往手腕收的弧線
    for (const o of [0, 1]) { const U = u => u + o; K.shade([C(U(.60), 231), C(U(.57), 244), C(U(.60), 258), C(U(.62), 272), C(U(.585), 290), C(U(.565), 306), C(U(.60), 324), C(U(.62), 346), C(U(.95), 346), C(U(.93), 324), C(U(.96), 300), C(U(.94), 272), C(U(.97), 250), C(U(.95), 231)].map(([x, y]) => [x - (o ? ARM.w : 0) * 1, y]), 'rgba(196,199,222,.5)', 3) }
    const AW = { soft: 'rgba(150,154,190,A)', deep: 'rgba(128,132,168,.8)', lite: 'rgba(255,255,255,.95)', a: .5, core: .13 }
    for (const [w, ...L] of [[20, [.02, 250], [.14, 254], [.28, 253]], [-16, [.46, 252], [.6, 248], [.76, 251]],
      [26, [.0, 298], [.12, 303], [.28, 304]], [-18, [.5, 300], [.66, 306], [.84, 305]], [15, [.22, 309], [.34, 312], [.46, 310]], [16, [.02, 335], [.16, 338], [.32, 336]], [-13, [.52, 339], [.66, 336], [.8, 338]]]) K.fold(L.map(([u, r]) => C(u, r)), w, AW)
    ctx.fillStyle = MINT; ctx.fillRect(ARM.x - 8, ARM.y - 4, ARM.w + 16, (230 - 222) / 124 * ARM.h + 4); line([C(-.02, 223.4), C(1.02, 223.4)], '#3fae8d', 3); line([C(-.02, 230.4), C(1.02, 230.4)], '#3a3f4c', 4); stitch([C(0, 228.4), C(1, 228.4)], '#3fae8d', 2.2)
    for (const r of [233.4, 256, 296]) stitch([C(0, r), C(1, r)], '#a9adbd', 2.4)
    line([C(.31, 231), C(.31, 346)], '#b9bdca', 2.6); for (const u of [.332, .288]) stitch([C(u, 231), C(u, 346)], '#a9adbd', 2.2)
    // 外側的小扣帶
    area([C(.16, 222), C(.235, 222), C(.235, 239), C(.2, 242), C(.16, 239)], MINT); line([C(.16, 222), C(.16, 239), C(.2, 242), C(.235, 239), C(.235, 222)], MDK, 3); area([C(.172, 231), C(.222, 231), C(.222, 236), C(.172, 236)], '#e9fff7'); line([C(.172, 231), C(.222, 231), C(.222, 236), C(.172, 236), C(.172, 231)], '#3a3f4c', 2.5); ctx.restore() }
  // ---- 綁在腰上的外套（攤平：左右是繞一圈，上下是腰到下襬）
  { ctx.save(); ctx.beginPath(); ctx.rect(0, COATBOX.y - 6, SIZE, COATBOX.h + 12); ctx.clip(); const C = (v, t) => [v * SIZE, COATBOX.y + t * COATBOX.h]; K.cloth(0, COATBOX.y - 8, SIZE, COATBOX.h + 16, [[0, '#2a2831'], [.2, '#3a3841'], [.5, '#49464f'], [.75, '#3f3d47'], [1, '#33323d']], .012)
    const g = ctx.createLinearGradient(0, COATBOX.y, 0, COATBOX.y + COATBOX.h); g.addColorStop(0, 'rgba(18,17,22,.5)'); g.addColorStop(.25, 'rgba(18,17,22,.12)'); g.addColorStop(.6, 'rgba(120,116,130,.13)'); g.addColorStop(1, 'rgba(120,116,130,.02)'); ctx.fillStyle = g; ctx.fillRect(0, COATBOX.y, SIZE, COATBOX.h)
    for (const s of [0, 1]) {
      for (const [v, t, rx, ry] of [[.11, .52, 70, 170], [.3, .6, 80, 190], [.4, .5, 60, 160], [.2, .7, 50, 110]]) K.glow(...C(s ? 1 - v : v, t), rx, ry, 'rgba(142,134,146,A)', .3)
      for (const [w, ...L] of [[24, [.03, .16], [.07, .34], [.09, .6], [.085, .8]], [22, [.06, .1], [.13, .26], [.21, .36], [.29, .4]], [26, [.1, .3], [.18, .46], [.28, .56], [.37, .58]], [16, [.14, .1], [.22, .18], [.32, .22]], [24, [.2, .62], [.28, .72], [.38, .74]], [28, [.27, .08], [.34, .24], [.42, .36], [.488, .4]], [15, [.33, .3], [.4, .44], [.47, .5]], [22, [.38, .08], [.43, .16], [.485, .2]], [18, [.4, .62], [.44, .7], [.488, .72]], [10, [.05, .5], [.06, .66], [.05, .8]], [16, [.24, .24], [.262, .48], [.25, .8]], [13, [.42, .5], [.428, .66], [.42, .81]]]) K.fold(L.map(([v, t]) => C(s ? 1 - v + .012 * Math.sin(t * 5 + v * 30) : v, t + (s ? .03 : 0))), (s ? -w : w) * 2.2, { soft: 'rgba(20,18,30,A)', deep: 'rgba(16,15,24,.6)', lite: 'rgba(140,134,150,.34)', core: .1, a: .46 }) }
    // 下襬：菱格車縫；上面兩道縫線
    ctx.fillStyle = '#46454e'; ctx.fillRect(0, C(0, .835)[1], SIZE, COATBOX.h * .2)
    for (let i = -2; i < 34; i++) { const a = C(i / 33, .845), b = C((i + 1.6) / 33, 1.01), c = C((i + 1.6) / 33, .845), d = C(i / 33, 1.01); line([a, b], 'rgba(26,25,31,.75)', 3); line([c, d], 'rgba(26,25,31,.75)', 3); line([[a[0] + 4, a[1]], [b[0] + 4, b[1]]], 'rgba(128,125,138,.3)', 2) }
    line([C(0, .835), C(1, .835)], EDGE, 7); for (const t of [.815, .985]) stitch([C(0, t), C(1, t)], '#74717d')
    line([C(.5, 0), C(.5, .83)], EDGE, 5); for (const v of [.494, .506]) stitch([C(v, .02), C(v, .82)], '#74717d')
    for (const s of [0, 1]) { const a = s ? .982 : .018; stitch([C(a, .1), C(a, .99)], '#74717d'); const L = [[.33, .08], [.345, .4], [.35, .83]].map(([v, t]) => C(s ? 1 - v : v, t)); line(L, EDGE, 4); stitch(L.map(([x, y]) => [x + 9, y]), '#74717d') }
    ctx.restore() }
  // ---- 高筒運動鞋的側面：白底、薄荷綠的斜帶和後跟，只有色塊，沒有任何標誌
  ctx.save(); ctx.beginPath(); ctx.rect(SH.x, SH.y - 8, SH.w + 8, SH.h + 16); ctx.clip()
  const P = (z, y) => [SH.x + (z - SH.z0) / (SH.z1 - SH.z0) * SH.w, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => area(a.map(q => P(...q)), c), ln = (a, c, w) => line(curve(a.map(q => P(...q))), c, w), st = a => stitch(curve(a.map(q => P(...q))), '#9ba0b0', 2.2)
  K.cloth(SH.x, SH.y - 20, SH.w + 10, SH.h + 40, [[0, '#f1f2f8'], [.3, '#ffffff'], [.62, '#f6f7fb'], [1, '#d5d8e8']], 0)
  const SV = { soft: 'rgba(140,144,184,A)', deep: 'rgba(112,116,154,.85)', lite: 'rgba(255,255,255,.95)', a: .5, core: .14 }, PP = L => L.map(q => P(...q))
  K.shade(PP([[-40, 34], [-26, 38], [-8, 30], [8, 24], [22, 18], [40, 13], [66, 11], [66, 0], [-40, 0]]), 'rgba(178,182,210,.55)', 5)
  for (const [w, ...L] of [[24, [-26, 66], [-14, 62], [0, 66]], [-20, [-30, 56], [-17, 53], [-4, 58]], [18, [8, 52], [2, 46], [-6, 44]], [-16, [18, 40], [12, 34], [4, 33]], [20, [30, 34], [36, 28], [35, 19]], [14, [-22, 48], [-12, 46], [-3, 50]]]) K.fold(PP(L), w, SV); const GL = '#8b8fa1', SF = '#e6e9ef'
  // 灰白色的分片
  poly([[-40, 56], [-24, 57], [-10, 64], [4, 78], [4, 92], [-40, 92]], SF); poly([[34, 10], [30, 22], [20, 32], [36, 29], [50, 25], [66, 19], [66, 8]], '#f0f2f6')
  ln([[-40, 56], [-24, 57], [-10, 64], [4, 78]], GL, 6); st([[-40, 53], [-24, 54], [-9, 61], [5.4, 75]]); ln([[-40, 68], [-22, 69], [-8, 76]], GL, 4)
  // 兩條斜帶和後跟
  poly([[-12, 10], [-3, 10], [16, 46], [9, 50]], MINT); ln([[-12, 10], [9, 50]], MDK, 5); ln([[-3, 10], [16, 46]], MDK, 5);   poly([[-40, 46], [-31, 45], [-15, 34], [2, 14], [2, 10], [-9, 10], [-22, 24], [-31, 31], [-31, 10], [-40, 10]], MINT); ln([[-40, 46], [-31, 45], [-15, 34], [3, 12]], MDK, 5); ln([[-31, 10], [-31, 31], [-22, 24], [-9, 10]], MDK, 5); st([[-40, 42], [-32, 41]])
  poly([[-40, 0], [-40, 12], [-29, 12], [-29, 0]], MINT)
  // 鞋頭
  poly([[46, 10], [45, 16], [50, 20], [57, 19], [66, 15], [66, 8]], MINT); ln([[45.4, 11], [45, 16], [50, 20], [57, 19], [66, 15]], MDK, 6)
  ln([[34, 10], [30, 22], [20, 32], [14, 40]], GL, 5); st([[31, 10], [27, 21], [17, 31]]); ln([[24, 43], [36, 34], [50, 27.5], [66, 23]], GL, 4); ln([[27, 38], [37, 31], [50, 25], [62, 21]], '#c3c7d4', 3)
  ln([[7, 64], [12, 50], [20, 37], [28, 29]], GL, 5); st([[4, 62], [9.4, 49], [17.4, 35.5]])
  for (const [z, y] of [[4, 66], [6.6, 59]]) { const [x, q] = P(z, y); for (const [r, c] of [[11, '#3a3f4c'], [5, '#e9ecf2']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, q, r, 0, 7); ctx.fill() } }
  K.area(PP([[42, 27], [48, 25.5], [54, 22.5], [52, 20.5], [46, 22], [41, 24]]), 'rgba(255,255,255,.95)'); K.glow(...P(47, 23), 90, 34, 'rgba(255,255,255,A)', .8); ctx.restore()
}
