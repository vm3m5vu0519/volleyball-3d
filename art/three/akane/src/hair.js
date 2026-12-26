import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas } from './strand.js'
// 茜的頭髮：貼著頭往後梳的一層、從頭頂一點散開往她右邊撥的瀏海、兩側到下巴的鬢髮、黑色髮圈、高馬尾。
// 尺寸照轉圈影片量（正面、左側、背面三格畫上設計圖座標）
// 貼頭那一層的大小：[列, 半寬, 前, 後]
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 25, 31], [64, 29, 29, 35], [70, 33.4, 33.4, 39.4], [80, 37.2, 37, 43.6], [90, 39, 38.6, 45.8], [100, 39.6, 38.8, 46.8], [110, 39.4, 38, 46.4], [120, 38.6, 36.6, 44], [130, 36.6, 35, 39], [140, 33, 32, 33], [150, 30, 29, 30]])
const N = 2.1, RAD = Math.PI / 180
// 後頸的頭髮往內收、貼著脖子，不會像一頂碗懸在外面
const tuck = (row, c) => 1 - .43 * smooth(105, 137, row) * smooth(.05, .75, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 83], [40, 88], [58, 97], [74, 106], [84, 109], [96, 110], [106, 114], [120, 122], [140, 130], [160, 135], [180, 136], [200, 135], [220, 130], [240, 122], [254, 114], [264, 110], [276, 109], [286, 106], [302, 97], [320, 88], [340, 83], [360, 82]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [0, Y(59), -33], TD = [0, .62, -.785] // 馬尾綁的位置（頭頂偏後）和方向（往後上方斜）
// 頭髮的貼圖放進布料圖中間右邊那一塊（鞋面縮窄後空出來的，見 paint.js 的 SH.k）
setAtlas({ w: 2048, h: 2048, box: [768, 1168, 1280, 646] })
// 髮束貼圖的顏色：front 中段有高光的、frontS 兩側只有細短高光的、plain 沒有高光的、half 一側是暗面的、pony 馬尾（髮尾偏紅）、dark 整束在暗處的、under 墊在底下的
export const HAIRSETS = [
  { name: 'front', n: 3, root: '#e06a36', mid: '#f6854b', tip: '#fc9a62', shade: '#c74a28', line: '#7d2417', hi: '#fffaf3', glow: '#ff9f68', band: 1 }, { name: 'frontS', n: 2, root: '#e06a36', mid: '#f6854b', tip: '#fc9a62', shade: '#c74a28', line: '#7d2417', hi: '#fffaf3', glow: '#ff9f68', band: .5 }, { name: 'plain', n: 2, root: '#e06a36', mid: '#f6854b', tip: '#fc9a62', shade: '#c74a28', line: '#7d2417', hi: '#fffaf3', glow: '#ff9f68' }, { name: 'half', n: 2, root: '#e06a36', mid: '#f6854b', tip: '#fc9a62', shade: '#c74a28', line: '#7d2417', hi: '#fffaf3', glow: '#ff9f68', half: 1 },
  { name: 'pony', n: 2, root: '#dd6433', mid: '#f27f47', tip: '#cc5f45', fade: .5, shade: '#bd4327', line: '#76201a', hi: '#fffaf3', glow: '#ff9a64', band: .5 }, { name: 'ponyH', n: 2, root: '#dd6433', mid: '#f27f47', tip: '#cc5f45', fade: .5, shade: '#bd4327', line: '#76201a', hi: '#fffaf3', glow: '#ff9a64', half: 1 },
  { name: 'dark', n: 1, root: '#b83c20', mid: '#d04e28', tip: '#c44c30', shade: '#ac3519', line: '#6c1c16', glow: '#d0593a' },
  { name: 'under', n: 2, root: '#b4442a', mid: '#cc5732', tip: '#d2603a', shade: '#a83a24', line: '#76201a', glow: '#d8683f', flat: 1 }]
const tile = (n, i) => tileOf(HAIRSETS, n, i)
// 整顆頭共用一顆蛋形的法線：打光只剩一塊大陰影
const headN = p => unit([p[0] / 40, (p[1] - Y(102)) / 56, (p[2] + 4) / 42])
// ---- 分束：每束一條路徑 [{p,n,w,th}]；bones＝幾節
const LOCKS = []
function lock(name, path, { bones = 3, stiff = 120, limit = .5, line = 1.2, calm = .8, tint = null, root = 0, nA = 10, side = .0001, parent = 'head' } = {}) {
  const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].p.map((v, k) => v - path[i - 1].p[k]))); const L = arc[arc.length - 1]
  path.forEach((q, i) => { q.t = arc[i] / L; q.row = 200 + i }); const J = range(root, 1, (1 - root) / bones)
  const where = t => { let i = 0; while (i < path.length - 2 && path[i + 1].t < t) i++; return mixv(path[i].p, path[i + 1].p, clamp((t - path[i].t) / (path[i + 1].t - path[i].t || 1))) }
  LOCKS.push({ name, path, bones, stiff, limit, line, calm, tint, J, nA, side, parent, pts: J.map(where), id: .02 + .28 * rnd() }); return LOCKS[LOCKS.length - 1]
}
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }

// ---- 先做一整片連續的頭髮（外面、收邊、裡面），上面再疊一束一束有自己髮尖的髮束，都跟著同一排骨頭動，才不會看到縫
const T2 = k => [k.replace(/\d/, ''), +k.slice(-1)]
const CHAINS = [], SHEETS = [], ON = []
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
// 高光落在頭上的哪一圈：正面低、往兩側慢慢抬高。沿著一束找第一次穿過的地方
const ringRow = x => 85 - 8 * smooth(12, 36, Math.abs(x))
const WHORL = P(-4, 55.4, 1)
const toWhorl = (q, v, k = 1, z = .2) => { const e = (1 - smooth(0, z, v)) * k; if (!e) return q; const p = mixv(q.p, WHORL.p, e); return { ...q, p: add(p, q.n, 5 * e * (1 - e)), n: unit(mixv(q.n, WHORL.n, e)) } }
const crossing = (pts, row = ringRow) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k]))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }
// 瀏海：全部從頭頂前面一點散開，往她右邊撥。c＝0 她右邊太陽穴、1 額頭左邊的開口；v＝0 根部、1 髮尖
// 每一束先往她左邊鼓出去，再往右邊掃，所以右邊緣就是額頭開口的那條弧線。[c, 髮尖角度, 髮尖列, 中間往左鼓幾度]
const EDGE = [[0, -84, 113, 0], [.06, -78, 110.5, 0], [.13, -70, 110, 1], [.2, -61, 110, 2], [.27, -53, 110.5, 3], [.34, -44, 111, 5], [.41, -36, 111.5, 7], [.48, -29, 112, 8], [.55, -22, 113, 10], [.62, -15, 113.5, 11.5], [.7, -8, 113, 13], [.77, -3, 112, 14.5], [.85, 2, 110, 16], [.92, 6, 107, 17], [1, 8.5, 104, 18.5]]
const EDGER = EDGE.map(q => [q[0], q[2]]), EDGEB = EDGE.map(q => [q[0], q[3]]), edgeA = c => across(EDGE, c), edgeR = c => across(EDGER, c)
const puff = table([[60, 1], [64, 3.2], [70, 5.6], [78, 7.6], [88, 9], [98, 9.2], [106, 8.2], [114, 6.6], [122, 5.6]])
const bangAt = (c, v, up = 0) => { const a = lerp(lerp(-26, 14, c), edgeA(c), v ** .92) + across(EDGEB, c) * Math.sin(Math.PI * Math.min(1, v) ** .9), r = lerp(60.4, edgeR(c), v), k = 1 - .68 * smooth(26, 80, Math.abs(a)); const { p, n } = P(a, Math.min(r, 124), puff(r)[0] * k + up); return { p: [p[0], Y(r), p[2]], n, row: r } }
const BC = [.0, .14, .29, .44, .58, .72, .86, 1].map((c, i) => { const J = [.5, .74, 1]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(v => bangAt(c, v).p) }); return { name: 'fringe' + i, at: c, J } })
SHEETS.push({ cols: range(0, 1, 1 / 16), n: 9, tile: 0, at: (c, v) => ({ ...bangAt(c, v * lerp(.74, .93, smooth(.88, 1, c)), -.8 - 1.2 * smooth(.6, 1, v)), skin: rowSkin(BC, c, v) }) })
// 瀏海的髮束，三種寬窄混用，相鄰的疊三成以上：[根部位置, 髮尖位置, 走到哪裡, 半寬, 高低, 第幾格貼圖]
for (const [c0, c1, end, w, up, k] of [[.05, -.02, 1.02, 10, .4, 'plain0'], [.27, .16, .9, 12, .5, 'plain1'], [.52, .36, .88, 13, .6, 'plain0'], [.8, .62, .9, 11, .6, 'plain1'], [.97, .92, 1.02, 5.5, .9, 'plain0'],
  [.17, .05, 1.12, 13, 1.8, 'front2'], [.45, .27, 1.17, 16, 2.1, 'front0'], [.74, .53, 1.07, 12.5, 2.3, 'front1'], [.92, .76, .95, 8, 2.6, 'frontS0'], [.34, .13, 1.22, 3.4, 3.3, 'plain1'], [.62, .4, 1.13, 4, 3.5, 'plain0']]) {
  const pts = range(0, 1, 1 / 17).map(v => { const t = v * end, c = lerp(c0, c1, smooth(.3, 1.08, t)) - .07 * smooth(.5, 1, v) ** 1.4, q = bangAt(clamp(c, -.03, 1), t, up * smooth(0, .25, v) - .5 * smooth(.75, 1, v)); return { ...toWhorl(q, v), w: w * width(v, { root: .1, peak: .42, end: .52, sharp: .8 }), th: lerp(.4, w > 5 ? 1.7 : .9, smooth(0, .4, v)) * smooth(1.02, .8, v) + .05, skin: rowSkin(BC, clamp(c), Math.min(1, t)) } })
  ON.push({ pts, tile: T2(k), tall: 10, band: crossing(pts), nF: w > 5 ? 6 : 4, line: 1.25 }) }
// 臉旁：從頭頂分線往兩側撥，蓋到耳朵前面，順著臉頰垂到下巴。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1.5, 60.4], [1, 8, 63], [2, 13.5, 69.5], [3, 17.4, 78.5], [4, 20.6, 89], [5, 26.6, 100]]), EX = table([[0, 48, 56], [1, 57, 60], [2, 67, 67], [3, 76, 76], [4, 82, 86], [5, 86, 96]])
const INL = table([[6, 30.2, 109, 24], [7, 31.6, 117, 19], [8, 31.8, 125.5, 17], [9, 30.4, 134.5, 18], [10, 28.4, 143, 18], [11, 26.8, 151, 16], [12, 24.4, 159.5, 14]]), EXL = table([[6, 41.2, 105.5, .5], [7, 39.6, 114.5, -.2], [8, 38.4, 124, -.5], [9, 38.2, 133, -1.5], [10, 36.6, 142, -.5], [11, 32.6, 151, 3.6], [12, 26.4, 160, 10.5]])
const GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 5) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); return P(a, r, lerp(1, 3.6, smooth(0, 2.6, t)) + bow * 1).p }
    const k = Math.max(6, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); return [q[0] + 3 * bow * (1 - .5 * smooth(10, 12, k)), Y(q[1]), q[2] + 2.4 * bow] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit(cross(a, d)); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const TIPS = { A: [[0, 7.4], [.2, 8], [.45, 9], [.7, 8.8], [1, 8.2]], B: [[0, 7.6], [.2, 8.2], [.45, 8.8], [.7, 8.6], [1, 8]] }
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', TIP = TIPS[S], C = [.06, .34, .64, .93].map((u, i) => { const J = range(6.4, 12, 1.4); CHAINS.push({ name: 'lock' + S + i, stiff: 110, limit: .3, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  SHEETS.push({ flip: s < 0, cols: range(0, 1, 1 / 9), n: 14, tile: 1, at: (u, v) => { const t = across(TIP, u) * v, q = sideAt(s, u, t, -.9 - 1.2 * smooth(.7, 1, v)); return { ...q, row: FLOOR - q.p[1], skin: rowSkin(C, u, t) } } })
  // [上面的位置, 下面的位置, 起點, 髮尖, 半寬, 高低, 髮尾往外（負的往臉）, 往前, 貼圖]
  for (const [u0, u1, t0, tip, w, up, cx, cz, k] of s > 0 ? [[.36, .36, 0, 10.8, 9, .4, -4, 2, 'plain0'], [.9, .86, .2, 11, 8, .5, -1, 0, 'plain1'], [.12, .14, 0, 11.2, 10, 1.6, -5, 3, 'plain0'], [.62, .56, .1, 11.9, 12, 1.9, -5, 2, 'frontS1'], [.86, .8, 1.5, 11.6, 4.4, 3, -5, 2, 'half1']]
    : [[.36, .34, 0, 10.8, 9, .4, -2, 1, 'plain1'], [.9, .84, .2, 10.8, 8, .5, -1, 0, 'plain0'], [.12, .14, 0, 11.4, 10, 1.6, -5, 4, 'plain0'], [.62, .52, .1, 11.9, 12, 1.9, -8, 5, 'frontS0'], [.84, .76, 1.5, 11.5, 4.4, 3, -6, 3, 'plain1']]) {
    const pts = range(0, 1, 1 / 20).map(v => { const t = lerp(t0, tip, v), u = lerp(u0, u1, v), q = toWhorl(sideAt(s, u, t, up * smooth(0, .2, v)), v, .75, .16), k = smooth(.62, 1, v) ** 1.6; return { ...q, p: [q.p[0] + s * cx * k, q.p[1], q.p[2] + cz * k], row: FLOOR - q.p[1], w: w * width(v, { root: .1, peak: .32, end: .5, sharp: .85 }), th: lerp(.4, w > 5 ? 1.8 : 1, smooth(0, .3, v)) * smooth(1.02, .8, v) + .05, skin: rowSkin(C, u, t) } })
    ON.push({ pts, tile: T2(k), tall: 7.5, band: crossing(pts), nF: w > 5 ? 6 : 4, line: 1.25 }) }
  // 靠臉的一根尖束：蓋住眼尾旁邊、尖在臉頰
  { const E = s > 0 ? [[31.4, 118, 23], [30.8, 126, 25], [29, 134, 27], [26, 141.5, 28.5]] : [[31.4, 118, 23], [30.6, 127, 25], [28.4, 137, 27], [24.6, 147, 28.5]], pts = [4.4, 5, 5.6, 6.2, 6.7].map(t => sideAt(1, .04, t, .7).p).concat(E.map(([x, r, z]) => [x, Y(r), z])), T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1
    lock(`cheek${S}0`, range(0, m, m / 16).map(i => { const p = T(i), t = i / m; return { p: [s * p[0], p[1], p[2]], n: unit([s * .6, .05, .75]), w: 4.4 * width(t, { root: .3, peak: .35, end: .45 }), th: .9 * smooth(1.02, .7, t) + .05 } }), { bones: 3, root: .45, stiff: 160, limit: .2, tint: ['plain', 0] }) }
  // 蓋住鬢髮和後腦接縫的兩片：從頭頂順著鬢髮後緣下來，在耳朵上面往後帶、塞進後梳的頭髮
  for (const [T0, w, k] of [[[[0, 128, 56.5, 1], [1, 100, 59.5, 3], [2, 84, 66, 4.8], [3, 78, 76, 6], [4, 79, 87, 6], [5, 85, 98, 4.8], [6, 95, 108, 2.4]], 10, 'plain0'], [[[0, 146, 57, 1], [1, 120, 61.5, 2.8], [2, 102, 70, 3.8], [3, 95, 81, 4], [4, 96, 93, 3.2], [5, 103, 106, 1.4]], 8, 'plain1']]) { const m = T0.length - 1, T = table(T0); ON.push({ tile: T2(k), nF: 6, line: 1.2, pts: range(0, 1, 1 / 18).map(t => { const [a, r, o] = T(t * m), { p, n } = P(s * a, r, o); return { p, n, row: r, w: w * width(t, { root: .3, peak: .5, end: .7, sharp: .7 }), th: 1.5 * smooth(1.03, .8, t) * smooth(-.05, .2, t) + .05, skin: [['head', 1]] } }) }) }
  // 繞過耳朵前面往後撥的一束
  { const T = table([[0, 78, 86, 3.2], [1, 82, 96, 4.4], [2, 86, 105, 5], [3, 91, 112, 5], [4, 98, 116.5, 3.6]]); lock(`tuck${S}`, range(0, 4, 4 / 14).map(i => { const [a, r, o] = T(i), t = i / 4, { p, n } = P(s * a, r, o); return { p, n, w: 4 * width(t, { root: .3, peak: .4, end: .4 }), th: .9 * smooth(1.02, .7, t) + .05 } }), { bones: 2, root: .5, stiff: 170, limit: .12, tint: ['plain', 1] }) }
}
// 她右邊太陽穴往外翹的一撮（立繪的招牌）
{ const T = table([[0, -30, 78, 22], [1, -37, 88, 17], [2, -42.6, 98, 12.6], [3, -45.6, 106, 11.4], [4, -49.2, 112, 12], [5, -55, 114.6, 14], [6, -61, 112, 16]]); for (const [k, dy, dz, w] of [[0, 0, 0, 6.4], [1, 2.8, -3, 3.6]]) lock('flick' + k, range(0, 6 - k * .8, 6 / 20).map(i => { const p = T(i), t = i / (6 - k * .8); return { p: [p[0], Y(p[1] + dy * smooth(.3, 1, t)), p[2] + dz * t], n: unit([-.8, .25 + .6 * smooth(.6, 1, t), .5]), w: w * width(t, { root: .3, peak: .35, end: .45 }), th: 1.1 * smooth(1.02, .7, t) + .05 } }), { bones: 3, root: .4, stiff: 170, limit: .16, tint: ['plain', k] }) }

// 高馬尾：綁起來後先往上拱再垂下，外圈一束一束、每束 9 節，髮尾分岔收尖
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
// [位置, 列, 前後, 左右]
const SPINE = soft(table([[0, 60, -32, 0], [.05, 51, -42, 0], [.10, 46, -52, 0], [.15, 47, -62, .5], [.21, 58, -73, 1], [.29, 84, -80, 2], [.38, 118, -83, 5], [.48, 156, -88, 11], [.59, 200, -101, 21], [.70, 242, -120, 31], [.80, 280, -134, 36], [.9, 318, -138, 35], [1, 362, -136, 28]]), 18), GIRTH = soft(table([[0, 7, 6.5], [.035, 7.6, 7.2], [.08, 13, 12.5], [.13, 18, 16], [.2, 21.5, 17.5], [.32, 25, 19], [.5, 28, 20], [.66, 27, 18], [.8, 22, 15], [.92, 17, 12], [1, 13, 10]]), 6)
const pony = (t, a, k) => { const [r, z, x0] = SPINE(t), [r2, z2] = SPINE(Math.min(1, t + .01)), [r1, z1] = SPINE(Math.max(0, t - .01)), d = unit([0, r1 - r2, z2 - z1]), out = [0, d[2], -d[1]], [w, h0] = GIRTH(t), c = Math.cos(a), s = Math.sin(a), h = c > 0 ? h0 * (1 - .56 * smooth(.02, .1, t) * smooth(.40, .22, t)) : h0 /* 拱起的內側壓薄，髮束才不會折在一起 */, n = unit([s * h, out[1] * c * w, out[2] * c * w]); return { p: [s * w * k + x0, Y(r) + out[1] * c * h * k, z + out[2] * c * h * k], n } }
const PB = 9   // 每束幾節
const STRAY = [] // 跟著某一束的骨頭走的長細絲：不另外做骨頭
const center = g => { const [r, z, x] = SPINE(g); return [x, Y(r), z] }
const ponyN = (p, q) => unit(mixv(unit(add(p, center(clamp(q.g)), -1)), q.n, .5))
// 像屋瓦一樣往同一邊傾：一片壓一片，重疊的邊才會是乾淨的長線，不會互相穿插成鋸齒
const roll = (pts, a) => { const m = pts.length - 1, N = pts.map((q, i) => { const d = unit(add(pts[Math.min(m, i + 1)].p, pts[Math.max(0, i - 1)].p, -1)), n = unit(add(q.n, d, -(q.n[0] * d[0] + q.n[1] * d[1] + q.n[2] * d[2]))), s = cross(d, n); return n.map((v, k) => v * Math.cos(a) + s[k] * Math.sin(a)) }); pts.forEach((q, i) => { q.n = N[i] }); return pts }
// 手排的路徑 → 等距取樣的平滑曲線。前段（髮圈到肩胛）照角度 a、離中心 k 繞著中軸走，後段是一點一點寫的 [她的左, 列, 前後]
const flow = (a, k, tail, n, t1 = .5) => { const T0 = [0, .035, .07, .11, .16, .22, .29, .38, .48].filter(t => t < t1), P0 = T0.map(t => pony(t, a, lerp(1, k, smooth(0, .12, t))).p).concat(tail.map(([x, r, z]) => [x, Y(r), z])), C = []
  for (let i = 0; i + 1 < P0.length; i++) { const A = P0[Math.max(0, i - 1)], B = P0[i], D = P0[i + 1], E = P0[Math.min(P0.length - 1, i + 2)], l = Math.hypot(...add(D, B, -1)), l0 = Math.hypot(...add(B, A, -1)) || l, l1 = Math.hypot(...add(E, D, -1)) || l, m0 = [0, 1, 2].map(q => (D[q] - A[q]) / (l + l0) * l), m1 = [0, 1, 2].map(q => (E[q] - B[q]) / (l + l1) * l); for (let s = 0; s < 12; s++) { const u = s / 12, u2 = u * u, u3 = u2 * u; C.push(B.map((v, q) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0[q] + (3 * u2 - 2 * u3) * D[q] + (u3 - u2) * m1[q])) } } C.push(P0[P0.length - 1])
  for (let q = 0; q < 6; q++) for (let i = 1; i < C.length - 1; i++) C[i] = C[i].map((v, m) => (C[i - 1][m] + 2 * v + C[i + 1][m]) / 4)
  const L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(...add(C[i], C[i - 1], -1))); const at = d => { let i = 0; while (i < C.length - 2 && L[i + 1] < d) i++; return mixv(C[i], C[i + 1], clamp((d - L[i]) / (L[i + 1] - L[i] || 1))) }, W = L[L.length - 1], out = range(0, 1, 1 / n).map(t => ({ t, p: at(t * W) }))
  // 朝外的方向：前半背對中軸，後半只順著曲線轉過去，捲起來的地方才不會自己扭一圈
  out.forEach((q, i) => { let g = 0, e = 1e9; for (let s = 0; s <= 40; s++) { const w = Math.hypot(...add(q.p, center(s / 40), -1)); if (w < e) { e = w; g = s / 40 } } q.g = g; const d = unit(add(out[Math.min(n, i + 1)].p, out[Math.max(0, i - 1)].p, -1)), flat = v => unit(add(v, d, -(v[0] * d[0] + v[1] * d[1] + v[2] * d[2]))), c = flat(q.t < .12 ? pony(g, a, 1).n : add(q.p, center(g), -1)); q.n = i ? flat(mixv(out[i - 1].n, c, .55 * smooth(.62, .45, q.t))) : c }); return out }
// 五大束。[角度, 離中心, 半寬, 厚, 貼圖, 後段的點]：角度 0 朝頭、1.57 她的左邊、3.14 朝後
const BIG = [
  [3.1, 1.04, 20, 6, 'pony0', [[18, 196, -120], [40, 230, -144], [52, 262, -164], [44, 292, -174], [24, 318, -170], [10, 342, -160], [16, 364, -156], [38, 374, -164], [60, 366, -176]]],
  [1.75, 1.06, 15, 5, 'pony1', [[40, 192, -104], [64, 220, -118], [82, 248, -130], [84, 274, -138], [70, 296, -140], [58, 316, -140], [64, 336, -144], [86, 342, -152], [106, 328, -160]]],
  [4.35, 1.06, 15, 5, 'ponyH0', [[-2, 196, -104], [6, 232, -128], [16, 266, -146], [14, 298, -156], [-4, 326, -154], [-20, 352, -146], [-18, 376, -140], [4, 390, -144], [28, 380, -154]]],
  [.75, 1, 11, 4.4, 'plain0', [[36, 188, -88], [58, 212, -100], [76, 236, -110], [78, 258, -117], [68, 276, -120], [70, 294, -123], [90, 300, -129], [108, 288, -136]]],
  [5.5, 1, 17, 4.6, 'pony1', [[12, 196, -88], [26, 232, -106], [32, 266, -122], [20, 296, -130], [4, 322, -128], [4, 346, -122], [24, 360, -122], [48, 352, -130]]]]
// 長細絲（立繪飄在外面的捲髮）。[角度, 離中心, 半寬, 從第幾點接上去, 後段的點, 跟哪一束的骨頭（null＝自己一串）]
const WISP = [
  [1.6, 1.12, 3, .3, [[27, 122, -84], [44, 158, -94], [72, 196, -106], [100, 236, -116], [112, 276, -124], [100, 308, -130], [78, 326, -134], [64, 346, -136], [78, 366, -140], [102, 360, -146]], null],
  [4.6, 1.1, 2.6, .3, [[-20, 122, -84], [-22, 168, -96], [-14, 214, -118], [-10, 256, -138], [-28, 292, -148], [-44, 324, -146], [-42, 354, -140], [-20, 372, -140], [2, 362, -148]], null],
  [2.7, 1.12, 3, .3, [[18, 120, -108], [30, 160, -118], [46, 204, -138], [66, 246, -160], [72, 284, -178], [54, 314, -184], [36, 340, -182], [44, 366, -182], [70, 372, -190], [88, 358, -198]], 1],
  [1.2, 1.1, 2.2, .38, [[36, 156, -88], [58, 194, -98], [82, 230, -108], [94, 262, -116], [82, 290, -122], [68, 312, -124], [82, 330, -128], [104, 324, -134]], 3]]
const taper = (t, w, end = .66) => w * width(t, { root: .5, peak: .36, end, sharp: .9 }) * (1 - .16 * Math.sin(Math.PI * smooth(.55, .9, t)))
BIG.forEach(([a, k, w, th, tex, tail], i) => { const L = lock('pony' + i, roll(flow(a, k, tail, 44).map(q => ({ ...q, w: taper(q.t, w), th: lerp(1.2, th, smooth(0, .2, q.t)) * smooth(1.02, .62, q.t) + .05 })), .16), { bones: PB, root: .12, stiff: 60, limit: .5 }); L.pony = 1; L.tile = T2(tex) })
let own = BIG.length; for (const [a, k, w, t1, tail, host] of WISP) { const pts = flow(a, k, tail, 46, t1).map(q => ({ ...q, w: w * width(q.t, { root: .7, peak: .4, end: .6, sharp: .8 }), th: 1.1 * smooth(1.02, .7, q.t) + .05 })); if (host == null) { const L = lock('pony' + own++, pts, { bones: PB, root: .12, stiff: 60, limit: .5 }); L.pony = 2; L.tile = T2('plain1') } else STRAY.push({ host: LOCKS.find(L => L.name === 'pony' + host), tile: T2('plain1'), line: .9, nF: 3, pts }) }
// 裡面墊三束暗的，只從束和束的縫看得到
for (let i = 0; i < 3; i++) { const L = lock('ponyIn' + i, flow(i * 2.09 + .5, .4, [[18 + 5 * i, 200, -101 - 3 * i], [27 + 6 * i, 240, -117 - 6 * i], [30 + 2 * i, 272, -128 - 6 * i], [24 + 4 * i, 296, -132 - 5 * i]], 14).map(q => ({ ...q, w: 13 * width(q.t, { root: .4, peak: .4, end: .5 }), th: 3 * smooth(1.02, .6, q.t) + .05 })), { bones: 7, root: .14, stiff: 60, limit: .5 }); L.pony = 1; L.tile = ['under', i] }
export const hairChains = () => [...CHAINS, ...LOCKS.filter(L => L.pts).map(L => ({ name: L.name, stiff: L.stiff, limit: L.limit, pts: L.pts }))]
export function hair(b) {
  b.tag('hair'); cap(b)
  let id = 40
  for (const S of SHEETS) sheetMesh(b, { ...S, tile: tile('under', S.tile), nor: headN, line: .9 })
  for (const L of ON) lockMesh(b, { ...L, tile: tile(...L.tile), nor: headN, id: id++ })
  for (const L of LOCKS) lockMesh(b, L.pony ? { pts: L.path, tile: tile(...L.tile), nF: L.pony > 1 ? 3 : 6, cup: .3, band: L.tile[0] === 'pony' ? .15 : null, tall: 24, line: 1.3, nor: ponyN, id: id++, skin: q => lockSkin(L, q.t) } : { pts: L.path, tile: tile(...L.tint), nF: 4, line: 1.1, nor: headN, id: id++, skin: q => lockSkin(L, q.t) })
  for (const L of STRAY) lockMesh(b, { pts: L.pts, tile: tile(...L.tile), nF: L.nF, cup: L.cup ?? .3, line: L.line, nor: ponyN, band: L.band ?? null, tall: 24, id: id++, skin: q => lockSkin(L.host, q.t) })
  // 髮圈：黑色粗圈
  b.tag('band'); const H = [['head', 1]], ring = (r, w, m, y, fat = 1.5) => b.loft({ ts: range(0, 1, .1), nA: 30, bands: [[-1, m]], skin: () => H, line: .9, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = r + w * Math.cos(a) + .25 * Math.sin(c * 11) * Math.max(0, Math.cos(a)), h = y + w * fat * Math.sin(a), q = R * .95 * Math.cos(c); return [R * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] } })
  ring(11.2, 2.8, 'tie', 3.4, 1.4); { const put = (a0, a1, y, w) => b.strand({ id: 0, mat: 'blackHi', nA: 5, line: 0, calm: .8, skin: () => H, pts: range(0, 1, .1).map(t => { const c = lerp(a0, a1, t), R = 14.15, q = R * .95 * Math.cos(c); return { p: [R * Math.sin(c), TIE[1] + TD[1] * y - TD[2] * q, TIE[2] + TD[2] * y + TD[1] * q], n: [Math.sin(c), .6 * Math.cos(c), .7 * Math.cos(c)], w: Math.max(.05, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .7), th: .1, row: 50 } }) }); put(.9, 1.7, 4, .8); put(-1.8, -1.1, 4, .7); put(2.6, 3.4, 3.6, .7) }
  // 耳釘
  b.tag('ear')
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .125), nA: 10, mirror, caps: [true, true], bands: [[-1, 'metal']], skin: () => H, line: .4, point: (t, u) => { const a = t * Math.PI, c = u * Math.PI * 2, R = 1 * Math.sin(a) + .02; return [36.4 + Math.cos(a), Y(130.5) + R * Math.cos(c), -7.6 + R * Math.sin(c)] } })
}
// 貼頭那一層：底下一整片，上面是從髮圈放射到髮際線的髮束
function cap(b) {
  const H = [['head', 1]]
  sheetMesh(b, { cols: range(0, 360, 12), n: 10, tile: tile('under', 0), reps: 6, nor: headN, line: 1, at: (a, v) => { if (!v) return { p: [0, Y(51.2), 0], n: [0, 1, 0], row: 51, skin: H }; const row = lerp(51.6, hem(a), v ** 1.15), { p, n } = P(a, row, 0); return { p, n, row, skin: H } } })
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir(TIE), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  const M = 20; for (let i = 0; i < M; i++) {
    const a = (i / M * 360 + 4 * (rnd() - .5) + 360) % 360, back = a > 74 && a < 286, h = back ? hem(a) - 1.5 : 60, aa = Math.min(a, 360 - a), to = back ? dir(P(a, h).p) : dir(P(a, lerp(63, 84, smooth(12, 66, aa))).p), w = [12, 9, 14][i % 3] * (back ? .92 : .9), up = 1.2
    const pts = range(0, 1, 1 / 12).map(t => { const p = cast(unit(mixv(from, to, t))), n = normal(p); return { p: add(p, n, up * smooth(0, .15, t) - (back ? 1.3 : 3) * smooth(back ? .8 : .5, back ? 1 : .8, t)), n, row: FLOOR - p[1], skin: H, w: w * (back ? width(t, { root: .3, peak: .55, end: .8, sharp: .5 }) : width(t, { root: .5, peak: .4, end: .6, sharp: .8 })), th: 1.5 * smooth(1.03, .8, t) + .05 } })
    const shine = false; lockMesh(b, { nor: headN, pts: roll(pts, .17), tile: tile(...(shine ? ['frontS', i] : back && a > 100 && a < 260 && i % 3 === 1 ? ['half', i] : ['plain', i])), band: shine ? crossing(pts, () => 76) : null, tall: 9, line: back ? 1.1 : .5, id: i }) }
  // 後頸幾根碎髮
  for (const [a, up, dn, w] of [[112, 12, 5, 2.6], [140, 13, 6.5, 3.2], [172, 12, 5.5, 3], [204, 13, 7, 3.2], [236, 12, 5, 2.6]]) { const h = hem(a); lockMesh(b, { tile: tile('half', 0), nF: 3, line: .8, id: a, pts: range(0, 1, 1 / 9).map(t => { const r = h - up + (up + dn) * t, { p, n } = P(a + (a < 180 ? 4 : -4) * t * t, r, 1.2 - 1.6 * t * t); return { p, n, row: r, skin: H, w: w * width(t, { root: .3, peak: .4, end: .4 }), th: .7 * smooth(1.03, .6, t) + .04 } }) }) }
}
