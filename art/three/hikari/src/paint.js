import { table, clamp } from './geo.js'
// 一張畫布放所有手繪的布料：上衣（繞身體一圈攤平）、短褲（一條腿一片，左右共用）、護膝、鞋側面。座標用 2048 為單位，實際解析度是 SIZE
export const SHK = .37 // 鞋面橫向壓窄，右邊空出來給髮束貼圖
export const SIZE = 3072, W = 2048, T = { r0: 161, r1: 326, h: 860 }, SP = { x: 6, y: 886, w: 990, h: 440, r0: 292, r1: 394 }, KP = { x: 1016, y: 886, w: 500, h: 440, r0: 486, r1: 554 }, SL = { x: 1534, y: 886, w: 506, h: 440, r0: 222, r1: 366 }, SH = { y: 1360, h: 680, z0: -40, z1: 64, top: 90 }
export const torsoUV = (row, u) => [clamp(u), 1 - (row - T.r0) / (T.r1 - T.r0) * T.h / W]
const inBox = B => (v, row) => [(B.x + clamp(v) * B.w) / W, 1 - (B.y + clamp((row - B.r0) / (B.r1 - B.r0)) * B.h) / W]
export const shortsUV = inBox(SP), kneeUV = inBox(KP), nylonUV = inBox(SL)
export const shoeUV = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * SHK, 1 - (SH.y + (1 - y / SH.top) * SH.h) / W]
const WHITE = '#fbfbfd', BLACK = '#33323a', YEL = '#ffcb33', YEL2 = '#f0ae1c', PALE = '#e9eaf2', SKIN = '#fdeae1', INK = '#8d90a6', DARK = '#17161b'
const LIGHT = { mul: 1, soft: 'rgba(206,208,232,.30)', mid: 'rgba(214,216,236,.85)', deep: 'rgba(158,160,196,.80)', hi: 'rgba(255,255,255,.4)' }, NIGHT = { soft: 'rgba(10,10,16,.17)', mid: 'rgba(12,12,18,.46)', deep: 'rgba(6,6,10,.85)', hi: 'rgba(120,120,134,.42)' }
const half = table([[162, 15.5], [168, 29.3], [170, 33.9], [174, 38.6], [178, 40.8], [186, 42.4], [196, 41.5], [216, 42], [226, 42.5], [236, 42.5], [246, 42], [256, 38.5], [266, 35.5], [276, 34.1], [286, 35.8], [296, 41], [306, 47], [320, 53], [396, 58]])
// 短褲褲管口的高度：貼身短褲，外側高、胯下和後面低（v：0.05＝前中線、0.5＝外側、0.95＝後中線）
export const shortsHem = v => 374.5 + 5.6 * Math.cos(v * Math.PI * 2) + 4 * Math.max(0, Math.sin((v - .5) * 2 * Math.PI))
const CR = (P, n) => { const m = P.length - 1, out = []; for (let j = 0; j <= n; j++) { const f = j / n * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(m, i + 2)]; out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3))) } return out }
// 袖口的邊線：第幾列 → 離中線多遠（正面、背面）；holeU＝那一點在繞身體一圈的哪裡
const HOLE = [[31.5, 168.6], [33.6, 172], [35.2, 178], [36.4, 186], [37.6, 194], [39, 202], [40.6, 210], [42.4, 219]], HB = [[31.5, 168.6], [32.8, 172], [33.6, 178], [34.8, 186], [36.4, 194], [38.4, 203], [40.6, 211], [42.4, 219]]
const HF = table(HOLE.map(([x, r]) => [r, x])), HK = table(HB.map(([x, r]) => [r, x])), angU = (x, r) => Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
export const holeU = (r, back) => back ? .5 - angU(HK(r)[0], r) : angU(HF(r)[0], r), HOLE_END = 219, HOLE_TOP = 168.6
// 這一點在袖口裡面多深（0＝布、1＝皮膚）
export const inHole = (r, u) => { if (r > HOLE_END || r < HOLE_TOP) return 0; const v = u > .5 ? 1 - u : u, a = holeU(r, 0), b = holeU(r, 1), e = .022; return clamp((v - a) / e) * clamp((b - v) / e) }
export function paintAtlas(ctx) {
  const K = SIZE / W; ctx.setTransform(K, 0, 0, K, 0, 0); ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = WHITE; ctx.fillRect(0, 0, W, W)
  const area = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.fill() }, line = (pts, c, w, dash) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke(); ctx.setLineDash([]) }
  // 兩頭收尖的一筆；off＝往旁邊偏多少，one＝只往一邊長（另一邊是乾淨的折線）
  const ribbon = (P, w, c, off = 0, one = 0) => { const Q = CR(P, 28), A = [], B = []; Q.forEach((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(28, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, e = Math.sin(Math.PI * Math.min(1, .03 + i / 28 * .94)) ** .8, s = off * e, g = one ? 0 : w / 2 * e, h = one ? w * e * one : w / 2 * e; A.push([p[0] + nx * (s - g), p[1] + ny * (s - g)]); B.unshift([p[0] + nx * (s + h), p[1] + ny * (s + h)]) }); area([...A, ...B], c) }
  // 一道皺褶：淡的一大塊、旁邊一條深的細線、另一邊一條亮邊。d＝陰影在哪一邊
  const crease = (P, w, C, d = 1) => { if (C.mul) ctx.globalCompositeOperation = 'multiply'; for (const k of [1, .8, .6, .4]) ribbon(P, w * 1.5 * k, C.soft, 0, d); ribbon(P, Math.max(2.4, w * .13), C.deep); ctx.globalCompositeOperation = 'source-over'; ribbon(P, Math.max(2, w * .13), C.hi, -d * Math.max(2.6, w * .16)) }
  // 車縫：一條縫線、旁邊亮邊、再加一排針腳
  const sew = (P, C, side = 1, w = 3) => { line(P, C.deep, w); line(P.map(([x, y]) => [x + side * (w + .5), y]), C.hi, w * .55); line(P.map(([x, y]) => [x + side * 9, y]), C.deep, 1.7, [7, 5]) }
  const wash = (x, y, w, h, stops, flat) => { const g = flat ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h); stops.forEach(([t, c]) => g.addColorStop(t, c)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h) }
  // ---- 上衣。u 帶正負：0＝正前、.25＝她的左邊、±.5＝背後；M＝用 A 字站姿放大圖（out/hikari-three/z1.png，寬 2576 的座標）描位置
  const X = u => u * W, Yr = r => (r - T.r0) / (T.r1 - T.r0) * T.h, sg = (x, r) => Math.sign(x) * Math.asin(Math.min(1, Math.abs(x) / half(r)[0]) ** 1.1) / (Math.PI * 2)
  const F = (x, r, s) => [X(s > 0 ? sg(x, r) : 1 - sg(x, r)), Yr(r)], B = (x, r, s) => [X(s > 0 ? .5 - sg(x, r) : .5 + sg(x, r)), Yr(r)]
  const M = (px, py) => { const x = (102.4 + (px - 1320) * .652 - 508.6) * .512, r = (285.8 + py * .652) * .512; return [X(sg(x, r)), Yr(r)] }, Bk = (x, r) => [X(.5 - sg(x, r)), Yr(r)]
  const around = f => { for (const o of [0, W]) { ctx.save(); ctx.translate(o, 0); f(); ctx.restore() } }
  // 黃色斜切：從她左邊腋下斜到右邊下襬，背後接著斜回來；布邊是直線
  const front = [[2076, 226], [2040, 262], [1990, 312], [1940, 360], [1905, 392], [1886, 409], [1893, 402], [1850, 430], [1795, 462]].map(q => M(...q)), FE = [[X(.25), Yr(221)], ...front, [X(-.25), Yr(301)]]
  const backE = range01(20).map(t => Bk(42 - 88 * t, 221 + 80 * t)), low = Yr(332)
  around(() => { area([...FE, [X(-.25), low], [X(.25), low]], YEL); area([[X(.25), Yr(221)], ...backE, [X(.75), Yr(301)], [X(.75), low], [X(.25), low]], YEL) })
  // 白色斜條：一頭尖一頭鈍，寬窄不同
  const stripes = [[[2052, 330], [2040, 345], [1912, 428], [1900, 430], [1899, 421], [1912, 408]], [[2060, 400], [2056, 414], [1880, 488], [1812, 508], [1806, 500], [1860, 474]], [[2084, 468], [2090, 490], [2026, 516], [1962, 516], [1984, 502]]]
  around(() => { for (const P of stripes) area(P.map(q => M(...q)), PALE); area([[1800, 462], [1884, 404], [1886, 407], [1803, 467]].map(q => M(...q)), '#c9a552')
    for (const P of [[[38, 262], [37, 270], [-4, 304], [-9, 306], [-6, 299]], [[38, 284], [36, 293], [4, 318], [-8, 324], [4, 312]], [[-14, 303], [-13, 307], [-34, 325], [-44, 326], [-30, 315]]]) area(P.map(q => Bk(...q)), PALE) })
  // 她左邊腰上幾片黑色碎片（不是字也不是標誌）、側邊黑色長條
  around(() => { for (const P of [[[2024, 236], [2060, 220], [2052, 246], [2036, 258]], [[2012, 248], [2020, 243], [2034, 270], [2030, 276]], [[1998, 262], [2004, 258], [2016, 281], [2012, 286]], [[2032, 258], [2042, 266], [2056, 322], [2050, 326]]]) area(P.map(q => M(...q)), BLACK) })
  for (const e of [.25, .75]) { area([[X(e - .016), Yr(216)], [X(e + .016), Yr(216)], [X(e + .013), Yr(250)], [X(e + .004), Yr(284)], [X(e - .004), Yr(284)], [X(e - .013), Yr(250)]], BLACK); area([[X(e - .004), Yr(290)], [X(e + .004), Yr(290)], [X(e + .02), Yr(330)], [X(e - .02), Yr(330)]], WHITE); line([[X(e - .004), Yr(290)], [X(e - .02), Yr(330)]], 'rgba(120,122,150,.7)', 2.4); line([[X(e + .004), Yr(290)], [X(e + .02), Yr(330)]], 'rgba(120,122,150,.7)', 2.4) }
  // 布面大塊明暗（相乘）：越往下越帶冷灰，身體兩側再暗一點，胸部下面一整條影子
  const mul = f => { ctx.globalCompositeOperation = 'multiply'; f(); ctx.globalCompositeOperation = 'source-over' }
  mul(() => { wash(0, 0, W, T.h, [[0, '#ffffff'], [.42, '#fbfbfe'], [1, '#eceaf0']]); for (const e of [.25, .75]) wash(X(e - .1), 0, X(.2), T.h, [[0, 'rgba(205,207,228,0)'], [.5, 'rgba(218,218,232,.42)'], [1, 'rgba(205,207,228,0)']], 1)
    const one = (s, A, c) => area(CR(A.map(([x, r]) => F(x, r, s)), 34), c)
    ctx.filter = 'blur(7px)'; one(1, [[13, 243], [22, 243], [31, 238], [41, 224], [42.4, 239], [38, 250], [28, 252], [13, 243]], '#e2e4f1'); one(-1, [[12, 243], [21, 243], [30, 239], [41, 225], [42.4, 236], [36, 248], [25, 251], [12, 243]], '#dfe1f0'); ctx.filter = 'none'
  })
  // 皺褶：順著 V 領尖、胸側、腰側的拉力；左右各寫各的
  const Sf = q => q.map(([x, r]) => [X(sg(x, r)), Yr(r)]), Sb = q => q.map(([x, r]) => Bk(x, r))
  around(() => { for (const [f, q, w, d] of [[Sf, [[38, 222], [25, 246], [8, 268], [-14, 286]], 24, 1], [Sf, [[-37, 218], [-31, 240], [-27, 266], [-30, 290]], 20, -1], [Sf, [[-37, 256], [-22, 276], [2, 291], [20, 297]], 27, 1], [Sf, [[38, 262], [30, 282], [18, 304]], 17, 1], [Sf, [[2, 206], [-8, 222], [-22, 232]], 11, 1],
    [Sb, [[37, 224], [24, 246], [8, 272], [-8, 288]], 26, -1], [Sb, [[-37, 216], [-27, 236], [-22, 262]], 18, 1], [Sb, [[-37, 262], [-20, 284], [6, 298]], 26, -1], [Sb, [[34, 266], [26, 290], [27, 308]], 15, -1]]) crease(f(q), w, LIGHT, d) })
  // 肩膀的深灰網布、袖口外面的皮膚
  for (const [G, H, back] of [[F, HOLE, 0], [B, HB, 1]]) for (const s of [1, -1]) {
    const e = s > 0 ? .25 : .75, dir = (G === F ? -1 : 1) * s, yk = (d => [[0, 172], [12, 173.4], [22, 177 + back * 2], [30, 181.6 + back * 3], [36.5, 187 + back * 4], [42.4, 192 + back * 4]].map(([x, r]) => [x, r + d]))
    const yl = d => CR(yk(d).map(([x, r]) => G(x, r, s)), 40), mid = G === F ? (s > 0 ? 0 : 1) : .5
    area([[X(mid), Yr(158)], ...yl(0), [X(e), Yr(158)]], '#4b4a52'); ctx.save(); ctx.beginPath(); [[X(mid), Yr(158)], ...yl(0), [X(e), Yr(158)]].forEach(p => ctx.lineTo(...p)); ctx.clip(); ctx.fillStyle = 'rgba(22,21,27,.55)'; for (let i = 0; i < 46; i++) for (let j = 0; j < 30; j++) { ctx.beginPath(); ctx.arc(X(e) + (i - 23 + (j % 2) / 2) * 11, Yr(162) + j * 6.4, 1.9, 0, 7); ctx.fill() } ctx.restore()
    mul(() => area([...yl(0), ...yl(4.4).reverse()], '#c9cbe0')); line(yl(0), DARK, 7); line(yl(-1.3), 'rgba(170,170,186,.55)', 2); line(yl(1.6), 'rgba(120,122,150,.7)', 1.8, [7, 5])
    const HT = table(H.map(([x, r]) => [r, x])), h = range01(80).map(t => { const r = H[0][1] + (H[H.length - 1][1] - H[0][1]) * t; return G(HT(r)[0], r, s) }), wide = h.map(([x, y]) => [x + dir * 24, y])
    area([...h, ...wide.reverse()], BLACK); area([...h, [X(e), Yr(219.4)], [X(e), Yr(158)]], BLACK); const hs = h.filter(p => p[1] > Yr(177)); area([...hs, [X(e), Yr(219.4)], [X(e), Yr(177)]], SKIN); area([...hs, ...hs.slice().reverse().map(([x, y]) => [x - dir * 16, y])], 'rgba(232,170,156,.5)')
    line(h, DARK, 9); line(h.map(([x, y]) => [x + dir * 24, y]), DARK, 5); line(h.map(([x, y]) => [x + dir * 32, y]), 'rgba(120,122,150,.6)', 1.8, [7, 5])
  }
  for (const e of [.25, .75]) { ctx.fillStyle = BLACK; ctx.fillRect(X(e) - 60, Yr(158), 120, Yr(174) - Yr(158)) }
  // V 領外緣在布上壓出來的影子
  mul(() => { for (const s of [1, -1]) { const q = [[0, 202], [6, 194], [13, 185.4], [20, 176.6], [27, 168]], a = d => CR(q.map(([x, r]) => F(x, r + d, s)), 30); area([...a(-6), ...a(3.4).reverse()], '#cdcfe2') } })
  for (const s of [1, -1]) line(CR([[0, 206.6], [6, 198.4], [13, 189.6], [19, 182]].map(([x, r]) => F(x, r, s)), 30), 'rgba(120,122,150,.7)', 1.8, [7, 5])
  // 背後中縫、下襬兩排針腳
  sew([[X(.5), Yr(178)], [X(.5), Yr(312)]], { ...LIGHT, deep: 'rgba(130,132,164,.55)' }); mul(() => wash(0, Yr(309), W, Yr(313) - Yr(309), [[0, '#ffffff'], [1, '#d5d7e8']])); line([[0, Yr(313)], [W, Yr(313)]], 'rgba(96,92,96,.62)', 2.6); line([[0, Yr(314)], [W, Yr(314)]], 'rgba(255,255,255,.7)', 2.4); for (const r of [311.6, 315.6]) line([[0, Yr(r)], [W, Yr(r)]], 'rgba(100,96,106,.6)', 1.8, [8, 5])

  // ---- 短褲：v＝0.05 前中線、0.5 外側、0.95 後中線
  { const { x, y, w, h, r0, r1 } = SP; ctx.save(); ctx.beginPath(); ctx.rect(x - 6, y - 10, w + 12, h + 20); ctx.clip(); ctx.fillStyle = BLACK; ctx.fillRect(x - 6, y - 10, w + 12, h + 20); const S = (v, r) => [x + v * w, y + (r - r0) / (r1 - r0) * h], m = L => L.map(p => S(...p))
    // 前、後鼓起來的地方亮一點，胯下暗；上衣蓋下來的影子
    for (const [Q, w, c] of [[[[.17, 322], [.225, 336], [.235, 352], [.2, 368]], 60, 'rgba(120,120,136,.20)'], [[[.195, 330], [.225, 340], [.225, 354]], 9, 'rgba(172,172,190,.26)'], [[[.72, 326], [.78, 340], [.77, 356], [.71, 370]], 70, 'rgba(120,120,136,.20)'], [[[.745, 332], [.775, 343], [.765, 357]], 9, 'rgba(168,168,186,.24)']]) ribbon(CR(m(Q), 12), w, c)
    for (const q of [0, .9]) wash(...S(q, r0), w * .1, h, q ? [[0, 'rgba(8,8,14,0)'], [1, 'rgba(8,8,14,.5)']] : [[0, 'rgba(8,8,14,.5)'], [1, 'rgba(8,8,14,0)']], 1)
    // 從胯下往外散開的褶、臀部下面的褶
    for (const [P, q, d] of [[[[.052, 368], [.1, 358], [.16, 351], [.24, 346]], 17, 1], [[[.054, 376], [.11, 369], [.18, 365], [.28, 363]], 14, 1], [[[.06, 362], [.09, 350], [.13, 341]], 10, 1], [[[.945, 368], [.87, 361], [.77, 358]], 20, -1], [[[.94, 378], [.84, 372], [.74, 371]], 15, -1], [[[.29, 324], [.25, 331], [.17, 335]], 12, 1], [[[.7, 324], [.76, 332], [.84, 336]], 14, -1]]) crease(m(P), q, NIGHT, d)
    // 側邊：黃、細黑、白、細黑、黃，兩條邊都有車線
    const band = (v0, v1, c) => area([S(v0, r0), S(v1, r0), ...[S(v1, r1), S(v0, r1)]], c); band(.305, .68, YEL); band(.385, .6, BLACK); band(.394, .591, '#f4f5fa'); band(.305, .318, YEL2); band(.667, .68, YEL2); band(.394, .408, '#d5d7e4'); band(.577, .591, '#d5d7e4')
    for (const v of [.305, .385, .6, .68]) line([S(v, r0), S(v, r1)], DARK, 3.4); for (const v of [.296, .689]) line([S(v, r0), S(v, r1)], 'rgba(150,150,168,.6)', 1.8, [7, 5]); for (const v of [.313, .377, .608, .672]) line([S(v, r0), S(v, r1)], 'rgba(150,96,10,.55)', 1.6, [6, 5])
    ctx.globalCompositeOperation = 'multiply'; for (const [P, q] of [[[[.32, 336], [.46, 343], [.62, 338]], 18], [[[.32, 362], [.44, 356], [.64, 361]], 20]]) ribbon(CR(m(P), 14), q, '#b9b6c4'); ctx.globalCompositeOperation = 'source-over'
    area([S(0, r0), ...range01(24).map(v => S(v, 325.5 + 1.4 * Math.sin(v * 17) - 4 * Math.max(0, 1 - Math.abs(v - .5) / .05))), S(1, r0)], 'rgba(8,8,14,.5)')
    // 前中線、後中線；褲管口反折
    sew(m([[.05, r0], [.05, 384]]), NIGHT, 1, 3); sew(m([[.95, r0], [.95, 384]]), NIGHT, -1, 3.4)
    const hem = d => range01(60).map(v => S(v, shortsHem(v) - d)); line(hem(4.2), 'rgba(8,8,14,.75)', 3); line(hem(3.4), 'rgba(150,150,168,.5)', 1.6, [7, 5]); ctx.restore() }

  // ---- 護膝的布套：u＝0 正前、0.5 膝蓋後面
  { const { x, y, w, h, r0, r1 } = KP; ctx.save(); ctx.beginPath(); ctx.rect(x - 6, y - 10, w + 14, h + 20); ctx.clip(); ctx.fillStyle = '#302f37'; ctx.fillRect(x - 6, y - 10, w + 14, h + 20); const S = (u, r) => [x + u * w, y + (r - r0) / (r1 - r0) * h]
    wash(x, y, w, h, [[0, 'rgba(120,120,136,.30)'], [.4, 'rgba(120,120,136,.05)'], [1, 'rgba(6,6,10,.35)']])
    // 上下兩圈鬆緊帶：一條一條的直紋
    for (const [a, b] of [[488, 495], [545, 552]]) { area([S(0, a), S(1, a), S(1, b), S(0, b)], 'rgba(10,10,16,.42)'); line([S(0, (a + b) / 2), S(1, (a + b) / 2)], 'rgba(130,130,146,.45)', 1.8, [8, 5]) }
    for (const r of [495, 545]) { line([S(0, r), S(1, r)], NIGHT.deep, 3.4); line([S(0, r + 1), S(1, r + 1)], NIGHT.hi, 2) }
    // 側面往護墊拉的褶、膝蓋後面擠在一起的橫褶
    for (const s of [0, 1]) for (const [P, q, d] of [[[[.17, 502], [.24, 505.5], [.34, 503]], 17, 1], [[[.2, 513], [.31, 516.5], [.45, 514]], 24, 1], [[[.19, 526], [.3, 526.5], [.42, 523]], 22, 1], [[[.17, 536.5], [.24, 534.5], [.33, 537.5]], 15, 1]]) crease(P.map(([u, r]) => S(s ? 1 - u - .02 : u, r + s * 3)), q, NIGHT, s ? -d : d)
    ctx.restore() }

  // ---- 外套的尼龍布：大塊的反光（邊緣俐落）、旁邊壓一道深褶；下面往袖口擠成一束一束
  { const { x, y, w, h, r0, r1 } = SL; ctx.save(); ctx.beginPath(); ctx.rect(x - 6, y - 10, w + 12, h + 20); ctx.clip(); ctx.fillStyle = '#2d2c34'; ctx.fillRect(x - 6, y - 10, w + 12, h + 20); const S = (u, r) => [x + u * w, y + (r - r0) / (r1 - r0) * h]
    wash(x - 6, y, w + 12, h, [[0, 'rgba(8,8,13,.45)'], [.22, 'rgba(8,8,13,0)'], [.72, 'rgba(8,8,13,0)'], [.9, 'rgba(8,8,13,.4)'], [1, 'rgba(8,8,13,.4)']])
    const blob = (Q, c) => { for (const o of [-1, 0, 1]) area(CR([...Q, Q[0]].map(([u, r]) => S(u + o, r)), 40), c) }, fold = (Q, w, c) => { for (const o of [-1, 0, 1]) ribbon(CR(Q.map(([u, r]) => S(u + o, r)), 14), w, c) }
    for (const [Q, w] of [[[[-.1, 262], [.08, 268], [.24, 262], [.36, 250]], 26], [[[-.07, 288], [.06, 298], [.2, 300], [.37, 291]], 28], [[[.32, 280], [.46, 283], [.62, 276], [.72, 262]], 24], [[[.56, 318], [.68, 306], [.76, 290], [.9, 282]], 26], [[[.24, 334], [.33, 320], [.36, 300]], 20], [[[.84, 242], [.93, 256], [.95, 272]], 18], [[[.5, 240], [.56, 252], [.7, 256]], 16], [[[.02, 322], [.12, 316], [.18, 306]], 16]]) {
      const up = (o, k = 0) => Q.map(([u, r], i) => [u + k, r - o - .6 * Math.sin(i * 2)]); fold(up(5.4), w * 1.3, 'rgba(88,88,104,.62)'); fold(Q, w * 1.5, 'rgba(8,8,13,.42)'); fold(Q, w * .5, 'rgba(4,4,8,.85)'); fold(up(4.6, .01).slice(0, 3), w * .42, 'rgba(158,159,178,.8)'); fold(up(7.6, .03).slice(1), w * .2, 'rgba(190,191,208,.55)') }
    for (let i = 0; i < 17; i++) { const u = (i + .5) / 17, k = 14 + 10 * Math.abs(Math.sin(i * 2.3)); ribbon([S(u, 351), S(u + .006, 351 - k / 2), S(u + .014 * Math.sin(i), 351 - k)], 9, 'rgba(6,6,10,.7)'); ribbon([S(u + .02, 351), S(u + .024, 351 - k * .4), S(u + .026, 351 - k * .75)], 6, 'rgba(112,112,128,.6)') }
    { const [, y1] = S(0, 351.5); ctx.fillStyle = '#26252c'; ctx.fillRect(x - 6, y1, w + 12, y + h + 12 - y1); wash(x - 6, y1, w + 12, y + h - y1, [[0, 'rgba(6,6,10,.55)'], [.2, 'rgba(6,6,10,0)'], [.8, 'rgba(6,6,10,0)'], [1, 'rgba(6,6,10,.5)']]); for (let i = 0; i < 40; i++) { line([S((i + .5) / 40, 352.4), S((i + .5) / 40, 366)], 'rgba(6,6,10,.75)', 3); line([S((i + .85) / 40, 353), S((i + .85) / 40, 365)], 'rgba(112,112,128,.38)', 2) } for (const [u0, u1] of [[.1, .19], [.6, .67]]) area([S(u0, 353), S(u1, 353), S(u1 + .01, 365), S(u0 + .01, 365)], 'rgba(136,136,154,.30)') }
    ctx.restore() }

  // ---- 運動鞋側面：白色鞋面、黑色後跟片和鞋頭邊條、黃色後跟下緣，沒有任何標誌
  const P = (z, y) => [(z - SH.z0) / (SH.z1 - SH.z0) * W, SH.y + (1 - y / SH.top) * SH.h], poly = (a, c) => area(CR(a, 40).map(q => P(...q)), c), hard = (a, c) => area(a.map(q => P(...q)), c), ln = (a, c, w, d) => line(CR(a, 30).map(q => P(...q)), c, w, d), ST = 'rgba(120,122,150,.75)'
  ctx.save(); ctx.scale(SHK, 1); ctx.fillStyle = WHITE; ctx.fillRect(0, SH.y - 10, W, SH.h + 20); wash(0, SH.y + SH.h * .4, W, SH.h * .6, [[0, 'rgba(160,164,196,0)'], [1, 'rgba(160,164,196,.42)']])
  // 後跟：黑色一大片，前緣斜斜收到鞋底
  hard([[-42, -4], [-42, 58], [-30, 62], [-22, 52], [-15, 36], [-8, 22], [1, 10], [6, -4]], BLACK); ln([[-30, 62], [-22, 52], [-15, 36], [-8, 22], [1, 10], [5, 0]], DARK, 7); ln([[-32.6, 60], [-24.6, 50.6], [-17.6, 35], [-10.6, 21], [-2, 9]], 'rgba(150,150,168,.65)', 2, [7, 5]); hard([[-42, 44], [-33, 42], [-26, 30], [-22, 18], [-42, 14]], 'rgba(120,120,136,.28)')
  hard([[-14, 34], [-8, 22], [1, 10], [6, 2], [14, 2], [6, 13], [-3, 26], [-9, 37]], YEL); ln([[-9, 37], [-3, 26], [6, 13], [13, 3]], '#8a5c10', 4); ln([[-14, 34], [-8, 22], [1, 10], [6, 2]], DARK, 4)
  // 鞋帶兩側的黑色拼接、側面一道灰、網孔
  hard([[4, 64], [11, 52], [21, 41], [33, 31.5], [31, 26.5], [18, 33], [7, 44], [-2, 58]], BLACK); ln([[-2, 58], [7, 44], [18, 33], [31, 26.5]], DARK, 5); ln([[1, 58], [9.6, 45.6], [20, 35], [31, 28.6]], 'rgba(150,150,168,.6)', 2, [7, 5]); hard([[2, 10], [9, 24], [14, 33], [18, 30], [13, 20], [9, 10]], '#c4c7d4'); ln([[2, 10], [9, 24], [14, 33]], INK, 3); ln([[9, 10], [13, 20], [18, 30]], INK, 3)
  ln([[14, 60], [16, 44], [22, 30], [30, 18], [33, 8]], INK, 5); ln([[11.6, 60], [13.6, 43], [19.6, 28.6], [27.6, 16.8]], ST, 1.8, [7, 5]); poly([[16, 8], [20, 20], [27, 19], [31, 8]], '#e3e5ef')
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const [x, y] = P(38 + i * 2.7 + j * .8, 29 - j * 2.3 - i * .7); ctx.fillStyle = 'rgba(110,112,140,.55)'; ctx.beginPath(); ctx.ellipse(x, y, 7, 3, 0, 0, 7); ctx.fill() }
  // 鞋頭：白色圓頭，底下一條黑色邊條往後收尖
  hard([[18, 9], [32, 15.4], [42, 19], [53, 20.4], [66, 19], [66, 12], [53, 12.6], [36, 11], [18, 9]], BLACK); ln([[18, 9], [32, 15.4], [42, 19], [53, 20.4], [66, 19]], DARK, 5); ln([[30, 12.8], [42, 16.4], [53, 18], [66, 16.6]], 'rgba(150,150,168,.6)', 2, [7, 5])
  crease([[20, 40], [26, 36], [32, 36]].map(q => P(...q)), 12, LIGHT, 1); crease([[4, 40], [9, 33], [10, 24]].map(q => P(...q)), 12, LIGHT, 1); ctx.restore()
}
const range01 = n => Array.from({ length: n + 1 }, (_, i) => i / n)
