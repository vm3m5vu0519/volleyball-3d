import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 小桃的頭髮：頭頂中分、瀏海、兩側長鬢、左右高高綁起的短雙馬尾（髮圈是白色緞面大腸圈）。每束有自己的一串骨頭
// 數字的單位是放大前的頭（fit.js 會把整顆頭連頭髮放大）。貼頭那一層的大小：[列, 半寬, 前, 後]
const vol = table([[51.5, 2, 2, 2], [52.3, 9, 8.5, 11], [54, 16, 15, 19], [57, 23.5, 21.5, 26.5], [60, 28.6, 26, 32], [64, 32.6, 30, 36], [70, 36.6, 34.4, 40.2], [80, 40, 38.4, 44.2], [90, 41.6, 40, 46.2], [100, 42.4, 40, 47], [110, 42.4, 39, 46.8], [120, 41.8, 37.4, 45.2], [130, 39.8, 35.4, 42.2], [140, 36.4, 32.4, 38.2], [150, 32, 29.4, 34.2]].map(([r, w, f, k]) => [r, w * (1 - .07 * smooth(56, 80, r)), f, k]))
const N = 2.1, RAD = Math.PI / 180
// 後頸的頭髮往內收、貼著脖子，不會像一頂碗懸在外面
const tuck = (row, c) => 1 - .40 * smooth(105, 137, row) * smooth(.3, .97, -c) - .07 * smooth(118, 140, row) * smooth(.05, .5, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), q = Math.abs(p[2]) / (p[2] > 0 ? v[1] : v[2]); let k = 1; for (let i = 0; i < 5; i++) k = tuck(r, Math.sign(p[2]) * Math.min(1, q / k) ** (N / 2)); const [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
// 貼頭的頭髮用同一顆蛋形的法線：明暗交界是一條乾淨的弧
const round = p => { const k = smooth(4, -26, p[2]); return unit([p[0] / 1764 * lerp(1, .7, k), (p[1] - Y(92)) / 1560 + .019 * k, (p[2] + 2) / (p[2] > 0 ? 1600 : 2116)]) }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 83], [40, 88], [58, 97], [74, 108], [84, 113], [94, 118.5], [104, 124.5], [116, 130], [130, 133.6], [148, 136], [164, 137.2], [180, 137.6], [196, 137.2], [212, 136], [230, 133.6], [244, 130], [256, 124.5], [266, 118.5], [276, 113], [286, 108], [302, 97], [320, 88], [340, 83], [360, 82]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [41.6, Y(80), -21]   // 她左邊髮圈的中心，右邊鏡射
// 布料圖（虛擬座標 4096×4096）已經放滿，頭髮的貼圖接在下面，只把圖加高八分之一
setAtlas({ w: 4096, h: 4096, box: [0, 4096, 4096, 512], cols: 16, rows: 1 })
// 髮束貼圖：front 有高光的瀏海、plain 沒有高光、half 一側暗面、side 鬢髮（髮尾桃粉）、tail／tailH 馬尾、nape 後頸往上梳（髮根深）、under／underT 墊在底下的
const LT = { root: '#f6d6e5', mid: '#fce5ee', tip: '#f8cadd', shade: '#ecb2d2', line: '#b0689c', hi: '#ffffff', glow: '#fff4f8' }, PK = { ...LT, tip: '#ef74a9', shade: '#eda3c9', line: '#c06a9c' }
export const HAIRSETS = [{ ...LT, name: 'front', n: 2, band: 1, root: '#fbe0eb' }, { ...LT, name: 'frontS', n: 1, band: .5, root: '#fbe0eb' }, { ...LT, name: 'plain', n: 2, fade: .6 }, { ...LT, name: 'mix', n: 1, mid: '#efc6de', tip: '#fbe0eb', shade: '#e0a6cb', line: '#a8629a', glow: '#f6d8e8', fade: .45 }, { ...PK, name: 'tailD', n: 1, mid: '#f3bfd8', tip: '#e9699f', shade: '#e08ab6', glow: '#f9cfe1', fade: .6 },
  { ...PK, name: 'side', n: 2, fade: .66 }, { ...PK, name: 'tail', n: 2, mid: '#fce1ec', fade: .7 }, { ...PK, name: 'tailH', n: 2, mid: '#fbdae8', shade: '#eba6cb', fade: .68, half: 1 },
  { ...LT, name: 'nape', n: 1, mid: '#e2a9cf', tip: '#f7d3e4', shade: '#cf8dbd', line: '#94558b', glow: '#ecbedb', fade: .45 }, { ...LT, name: 'under', n: 1, mid: '#f3cbdf', tip: '#d99fc9', flat: 1 }, { ...PK, name: 'underT', n: 1, mid: '#efbbd6', tip: '#e2719f', fade: .66, flat: 1 }]
const tile = (n, i = 0) => tileOf(HAIRSETS, n, i), HEADB = [['head', 1]]
let burn = 0 // 搖擺骨的位置用同一串亂數，髮束改了骨頭也不會跟著動

// ---- 分束：每束一條路徑 [{p,n,w,th}]；bones＝幾節，tint＝[開始變綠, 全綠]（路徑長度的比例）
const LOCKS = []
function lock(name, path, { bones = 3, stiff = 120, limit = .5, line = 1.2, calm = .8, tint = null, shine = null, root = 0, nA = 10, side = .0001, parent = 'head' } = {}) {
  const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].p.map((v, k) => v - path[i - 1].p[k]))); const L = arc[arc.length - 1]
  path.forEach((q, i) => { q.t = arc[i] / L; q.row = 200 + i }); const J = range(root, 1, (1 - root) / bones)
  const where = t => { let i = 0; while (i < path.length - 2 && path[i + 1].t < t) i++; return mixv(path[i].p, path[i + 1].p, clamp((t - path[i].t) / (path[i + 1].t - path[i].t || 1))) }
  LOCKS.push({ name, path, bones, stiff, limit, line, calm, tint, shine, J, nA, side, parent, pts: J.map(where), id: .02 + .28 * rnd() })
}
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }
const taper = (t, a = .55) => { const e = clamp((1 - t) / a); return .012 + .988 * e ** .75 * (1 + .1 * Math.sin(Math.PI * clamp(e * 1.1))) }

// ---- 做法跟晴一樣：先做一整片連續的頭髮（外面、收邊、裡面），上面再疊一束一束有自己髮尖的髮束，都跟著同一排骨頭動，才不會看到縫
const CHAINS = [], SHEETS = [], ON = []
// 一排骨頭的權重：at＝橫向位置、v＝往下的位置；C＝[{name, at, J}]
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }

// 髮旋：前面和兩側的髮根都收到頭頂這一點
const WHORL = P(0, 52.6, 1.6)
const toWhorl = (q, v, k = 1, z = .2, h = 5) => { const e = (1 - smooth(0, z, v)) * k; if (!e) return q; const p = mixv(q.p, WHORL.p, e); return { ...q, p: add(p, q.n, h * e * (1 - e)), n: unit(mixv(q.n, WHORL.n, e)) } }
// 瀏海：[往她左邊的距離, 髮尾在第幾列]，照 A 字站姿圖量的。中間蓋到眉毛下面，兩邊各斜開一個口露出眉毛，再接到鬢髮底下
const BANG = [[-37, 131], [-33.5, 124], [-31, 118], [-28, 111], [-25.4, 104], [-23.4, 98.5], [-22, 96.5], [-20, 99], [-17, 101], [-13, 102.6], [-8, 103.6], [-3, 104], [3, 104], [8, 103.4], [13, 102.2], [17, 100.6], [20, 98.4], [22, 96], [23.4, 98.2], [25.4, 104], [28, 111.4], [31, 118.6], [33.5, 124.6], [37, 131]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -39, 39), Math.min(r, 116)), Math.min(r, 124), lerp(-.6, 3.4, smooth(60, 98, r)) + up * smooth(58, 80, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-33, -27, -15, -5, 5, 15, 27, 33].map((x, i) => { const h = across(BANG, x), J = [h - 24, h - 12, h]; const c = { name: 'fringe' + i, at: x, J }; CHAINS.push({ name: c.name, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(74, r)).p) }); return c })
SHEETS.push({ tile: 'under', n: 9, cols: range(-37, 37, 3.7), at: (x, v) => { const h = across(BANG, x) - 3.5, r = lerp(66, h, v), q = bangAt(x, r, -1.4 - .8 * smooth(.6, 1, v)); return { ...q, row: r, skin: rowSkin(BC, x, r) } } })
// 瀏海的髮束，都從頭頂分線往下放射，寬窄混用、相鄰疊三成：[髮尖位置, 髮尖列, 半寬, 高低, 根部位置, 中段往外彎多少, 貼圖]
for (const [x1, tip, w, up, x0, bow, k, n] of [[-30, 115, 5, .4, -13, -4, 'plain', 1], [28.6, 114, 5, .4, 13, 4, 'plain', 0], [-23.4, 108, 7.4, .7, -8.4, -3.4, 'plain', 1], [21.4, 106.4, 7.6, .7, 8.8, 4.4, 'plain', 0], [-9.4, 118.6, 9.4, .9, -2.8, .6, 'front', 0], [8, 116.6, 8, 1, 3.2, 2.6, 'front', 1],
  [-17.6, 114.4, 6.4, 2.2, -5.6, -1.6, 'frontS', 0], [-2.2, 121.4, 7.6, 2.5, .2, 1.2, 'front', 0], [13.6, 117.6, 8.2, 2.2, 6, 4.2, 'plain', 1], [-12.6, 121.6, 1.7, 3.3, -3, 1.6, 'plain', 0], [3.4, 122.8, 3, 3.5, 2.2, 3, 'plain', 1], [-21.4, 113.4, 1.6, 3.2, -6, -1, 'plain', 1], [18.2, 110.6, 1.8, 3.2, 9, 5.4, 'plain', 0], [-5.4, 114.6, 1.3, 3.6, 3.4, 3.4, 'plain', 1]])
  ON.push({ tall: 13, ring: k.startsWith('front'), tile: [k, n], nF: w > 4 ? 5 : 2, line: .85, pts: range(0, 1, 1 / 16).map(t => { const r = lerp(54, tip, t), x = lerp(x0, x1, smooth(-.1, 1, t)) + bow * (Math.sin(Math.PI * Math.min(1, t * 1.1)) - .55 * smooth(.72, 1, t)), q = bangAt(x, r, up * smooth(0, .25, t) + 2.2 * smooth(.24, 0, t) - 2 * smooth(.62, 1, t)); return { ...toWhorl(q, t, .95, .26, 9), row: r, w: w * width(t, { root: .42, peak: .4, end: .5, sharp: .86 }), th: lerp(.3, w > 4 ? 1.7 : .9, smooth(0, .4, t)) * smooth(1.02, .8, t) + .05, skin: rowSkin(BC, x, r) } }) })

// 臉旁：從頭頂中分的地方往兩側撥，蓋過耳朵前面，順著臉頰往內彎到下巴兩側。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1.6, 58.6], [1, 9.6, 60.5], [2, 17.4, 66], [3, 23.4, 74], [4, 27.2, 83], [5, 29.4, 93], [6, 31.4, 103], [7, 32.6, 113]]), EX = table([[0, 58, 54.2], [1, 60, 57.6], [2, 65, 63.5], [3, 69, 73], [4, 73, 83], [5, 75, 93], [6, 76, 103], [7, 75.5, 113]])
const INL = table([[8, 32.4, 124, 14.6], [9, 31, 135, 14], [10, 27.8, 145.5, 15.4], [11, 22.4, 154.5, 18.6], [12, 15.4, 161.6, 22.4]]), EXL = table([[8, 41.4, 124, 7.6], [9, 40.4, 135, 7], [10, 38, 146.5, 9], [11, 33, 157.6, 13.4], [12, 25, 166.8, 18.6]])
const INZ = table([[0, 40], [4, 30], [5, 24.6], [6, 20], [7, 16.4]]), GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 7) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); const p = P(a, r, lerp(1.6, 4.6, smooth(0, 3.4, t)) - .7 * smooth(3, 6, t) + bow * lerp(.8, 1.8, smooth(5, 7, t))).p; p[2] = lerp(p[2], Math.min(p[2], INZ(t)), (1 - u) ** 1.6 * smooth(2.5, 5, t)); return p }
    const k = Math.max(8, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); return [q[0] + 2.9 * bow, Y(q[1]), q[2] + 3 * bow] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); n = unit(mixv(n, round(q), lerp(.85, .35, smooth(4, 9, t)))); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const TIP = [[0, 8.4], [.16, 10.4], [.3, 9], [.52, 11.2], [.68, 9.4], [.84, 10.6], [1, 8.4]], TR = t => t
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = [.08, .36, .64, .92].map((u, i) => { const J = range(6.4, 12, 1.12); CHAINS.push({ name: 'lock' + S + i, stiff: 110, limit: .3, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  SHEETS.push({ tile: 'underT', flip: s < 0, cols: range(0, 1, .1), n: 14, at: (u, v) => { const t = Math.min(across(TIP, u), 9.6) * v, q = sideAt(s, u, t, -.9 - .9 * smooth(.7, 1, v)); return { ...q, row: FLOOR - q.p[1], skin: rowSkin(C, u, t) } } })
  // [上面的位置, 下面的位置, 起點, 髮尖, 半寬, 高低, 髮尾往臉勾多少, 貼圖]
  for (const [u0, u1, t0, tip, w, up, cx, k, n] of s > 0 ? [[.34, .34, 0, 11.6, 7.4, .4, 4, 'side', 0], [.9, .62, .1, 10.4, 7, .5, 2, 'side', 1], [.1, .16, 0, 11.9, 6.2, 1.5, 6, 'side', 1], [.64, .44, 0, 12, 7.2, 1.9, 7, 'side', 0], [.3, .1, 2.4, 10.6, 1.5, 2.8, 5, 'side', 1], [.5, .24, 1.4, 11, 2.6, 2.6, 6, 'side', 1]]
    : [[.34, .3, 0, 11.4, 7.4, .4, 5, 'side', 1], [.9, .66, .1, 11, 7, .5, 3, 'side', 0], [.1, .12, 0, 11.4, 5.8, 1.5, 4, 'side', 0], [.6, .4, 0, 11.8, 7.6, 1.9, 8, 'side', 1], [.84, .66, 2, 11.6, 1.7, 2.8, 5, 'side', 0]])
    ON.push({ tile: [k, n], nF: w > 4 ? 5 : 2, line: .85, pts: range(0, 1, 1 / 18).map(v => { const t = lerp(t0, tip, v), u = lerp(u0, u1, v), q = sideAt(s, u, t, up * smooth(0, .16, v) - .3 * smooth(.08, 0, v)), e = smooth(.68, 1, v) ** 1.7; const W = toWhorl(q, v, .9, .2); return { ...W, p: [W.p[0] - s * cx * e, W.p[1], W.p[2] + .5 * cx * e], row: FLOOR - q.p[1], w: w * width(v, { root: .3, peak: .34, end: .56, sharp: .8 }), th: lerp(.3, w > 4 ? 1.8 : 1, smooth(0, .3, v)) * smooth(1.02, .8, v) + .05, skin: rowSkin(C, u, t) } }) })
}
while (burn++ < 29) rnd()
// 耳朵前面的鬢角：兩片寬的、一根細的，根部埋在貼頭層底下，順著頭往下、髮尾收尖
const WISP = []
for (const s of [1, -1]) for (const [a0, a1, r0, len, w, up, k, n] of [[66, 63, 84, 45, 7, .7, 'side', 1], [79, 73, 90, 40, 6, 1.3, 'side', 0], [91, 83, 98, 27, 4.4, .8, 'plain', 1], [73, 66, 96, 40, 1.8, 2.6, 'side', 0]])
  WISP.push({ tile: [k, n], nF: w > 3 ? 5 : 3, line: .8, pts: range(0, 1, 1 / 14).map(t => { const a = lerp(a0, a1, t ** 1.4), { p, n } = P(a, r0 + len * t, lerp(-1, up, smooth(0, .35, t)) - .2 * smooth(.7, 1, t)); return { p: [s * p[0], p[1], p[2]], n: [s * n[0], n[1], n[2]], row: FLOOR - p[1], w: w * width(t, { root: .4, peak: .4, end: .5 }), th: lerp(.3, 1.2, smooth(0, .3, t)) * smooth(1.02, .75, t) + .05 } }) })
// ---- 雙馬尾：從髮圈往外上拱一下再垂下來，蓬蓬的，髮尾往外往內亂翹。每邊外圈 13 束、裡面 5 束，每束 6 節
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) }
// [t, x, 列, z]；[t, 左右半寬, 前後半寬]
const SPINE = soft(table([[0, 41.5, 80.5, -21], [.07, 46.5, 76, -22.4], [.15, 52, 75, -24], [.25, 57, 81, -26], [.38, 62, 92, -28], [.54, 65.5, 107, -29], [.7, 67.5, 121, -29.5], [.86, 68.6, 134, -29], [1, 69, 145, -28]]), 14), GIRTH = soft(table([[0, 4.5, 7], [.05, 5, 8], [.12, 6.8, 9.6], [.22, 8.8, 11.4], [.36, 10.6, 13.4], [.54, 13, 16], [.72, 16.6, 18.6], [.88, 18.6, 19.6], [1, 18, 18]]), 5)
const tailPt = (t, a, k) => { const c = SPINE(t), c1 = SPINE(Math.min(1, t + .02)), c0 = SPINE(Math.max(0, t - .02)), d = unit([c1[0] - c0[0], c0[1] - c1[1], c1[2] - c0[2]]), o0 = [-d[1], d[0], 0], o = unit(o0), [w, h] = GIRTH(t), C = Math.cos(a), S = Math.sin(a), Z = [0, 0, 1], q = [0, 1, 2].map(i => o[i] * C * w + Z[i] * S * h), n = unit([0, 1, 2].map(i => o[i] * C * h + Z[i] * S * w)); return { p: [c[0] + q[0] * k, Y(c[1]) + q[1] * k, c[2] + q[2] * k], n } }
const TN = 16, TI = 5, TB = 6
for (const s of [1, -1]) for (let i = 0; i < TN + TI; i++) {
  const ring = i < TN, top = ring && i % 2, a = ring ? i / TN * 6.283 + (s > 0 ? .1 : .32) : (i - TN) / TI * 6.283 + .5, k = ring ? (top ? 1.1 : .93) : .5, end = ring ? (top ? .62 + .3 * rnd() : .86 + .14 * rnd()) : .9 + .1 * rnd(), w = ring ? (top ? 4.4 : 6.4) + 1.6 * rnd() : 7, ph = rnd() * 6.283
  // 髮尾：三分之一往外翹、其他往內收
  const hook = ring ? (i % 3 === 0 ? 11 + 5 * rnd() : i % 3 === 1 ? 7 + 4 * rnd() : -(1 + 3 * rnd())) : 2 * rnd(), lift = i % 3 === 0 ? 6 + 3 * rnd() : i % 3 === 1 ? 3 + 2 * rnd() : 0, wave = 2.4 + 1.8 * rnd(), twist = (i % 3 === 0 ? .25 : .75) + .3 * rnd()
  const cut = .6 + .1 * rnd(), curl = top ? .7 + .4 * rnd() : !ring ? .5 : i % 3 === 0 ? 1.35 + .3 * rnd() : i % 3 === 1 ? 1 + .3 * rnd() : -(.5 + .3 * rnd()), Rc = 6.5 + 4.5 * rnd(), A = t => a + twist * smooth(.1, .8, t)
  const base = t => { const { p, n } = tailPt(Math.min(1, t * end), A(t), k), f = smooth(.12, .5, t); return { p: add(p, [wave * .7 * f * Math.sin(t * 6 + ph), 0, wave * .7 * f * Math.cos(t * 5 + ph)]), n } }
  const E0 = base(cut), dn = unit(add(E0.p, base(cut - .04).p, -1)), on = unit(add(E0.n, dn, -(E0.n[0] * dn[0] + E0.n[1] * dn[1] + E0.n[2] * dn[2]))), front = smooth(-.35, .35, E0.n[0] - .55 * E0.n[2]), turn = Math.abs(curl) * lerp(.35, 1, front), sg = curl > 0 && front > .15 ? 1 : -1, L1 = (1 - cut) * end * 74, R1 = Math.max(Rc, L1 / Math.max(.6, turn))
  lock('tail' + (s > 0 ? 'A' : 'B') + i, range(0, 1, 1 / 38).map(t => { let q, n; if (t <= cut) { const B = base(t); q = B.p; n = B.n } else { const v = (t - cut) / (1 - cut), th = turn * v ** 1.25, m = 1; q = add(add(E0.p, dn, R1 * Math.sin(th) * m), on, sg * R1 * (1 - Math.cos(th)) * m); n = unit(add(on.map(x => x * Math.cos(th)), dn, -sg * Math.sin(th))) }
    return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]], g: FLOOR - q[1], w: w * lerp(.42, 1, smooth(0, .25, t)) * (1 + .2 * smooth(.3, .6, t)) * taper(t, .55), th: 2.7 * smooth(-.1, .12, t) * taper(t, .7) ** .75 } }), { bones: TB, root: .1, stiff: 80, limit: .5, calm: .5, tint: [92, 138], line: 1.9, side: .0001, nA: 10 })
}
// 外側兩撮往外勾的捲髮（立繪左右各有）
for (const s of [1, -1]) for (const [i, K, w] of [[0, [[60, 82, 1], [67, 90, 4], [73.5, 98, 6], [78.6, 105, 6], [79.6, 109.4, 5], [76.4, 111.4, 3.4], [72.6, 109.6, 2]], 2.4], [1, [[66, 98, -4], [72, 107, -3], [77.6, 115, -2], [81.4, 122, -2], [81.6, 126.6, -3], [77.6, 128, -4], [73, 125.6, -5]], 2.6]]) { const T = table(K.map((q, j) => [j, ...q])), m = K.length - 1
  lock('curl' + (s > 0 ? 'A' : 'B') + i, range(0, m, m / 26).map(j => { const [x, r, z] = T(j), t = j / m, jit = s > 0 ? 0 : 1.6 * Math.sin(j * 1.3 + i); return { p: [s * (x + jit), Y(r + jit), z - 13], n: unit([s * .35, .25, .9]), w: w * lerp(.35, 1, smooth(0, .35, t)) * taper(t, .5), th: 1.4 * Math.sqrt(taper(t, .5)) } }), { bones: 4, root: .15, stiff: 110, limit: .35, calm: .6, tint: [.35, 1.05], line: 1, side: s, nA: 9 }) }
export const hairChains = () => [...CHAINS, ...LOCKS.filter(L => L.pts).map(L => ({ name: L.name, stiff: L.stiff, limit: L.limit, pts: L.pts }))]

const few = (a, n) => range(0, 1, 1 / (n - 1)).map(t => a[Math.round(t * (a.length - 1))])
// 畫出來的馬尾：每邊外圈 8 大束、上面 3 束、細髮 2 根、裡面墊 3 束，跟著角度最近的那一串骨頭動
// [角度, 離中心, 走到哪, 半寬, 一路扭多少, 髮尾捲多少（弧度，負的往內收）, 從哪裡開始捲, 貼圖]。角度 0 外側、1.57 前面、3.14 朝頭、4.71 後面
const RIB = [[2.9, .94, .82, 8.6, .1, -.5, .5, 'tailD', 0], [2.2, 1, .96, 8.8, .2, -.7, .5, 'tailD', 0], [3.7, 1, .94, 9, -.2, -.5, .5, 'tailD', 0], [4.5, 1.04, .9, 10, -.2, .9, .46, 'tail', 1], [1.45, 1.06, .96, 10, .3, -.7, .5, 'tail', 0], [5.4, 1.02, 1, 10, -.3, .9, .48, 'tailH', 1], [.7, 1.06, 1.02, 10, .35, .8, .5, 'tail', 1], [0, 1.1, .94, 9.6, .3, 1.1, .46, 'tailH', 0],
  [1.1, 1.17, .84, 5, .3, 1.2, .46, 'tail', 1], [.35, 1.2, .8, 4.6, .3, 1.5, .44, 'tail', 0], [5, 1.17, .86, 5, -.2, 1.2, .46, 'tail', 0], [5.8, 1.2, .74, 4.2, -.1, 1.6, .42, 'tail', 1], [1.9, 1.14, 1, 4.4, .3, -.9, .5, 'tail', 0], [3.95, 1.12, .8, 4.6, -.2, .8, .46, 'tail', 1], [2.6, 1.1, .9, 4.2, .1, -.8, .5, 'tail', 1], [.55, 1.3, .92, 1.5, .4, 1.7, .5, 'side', 0]]
const TAILS = []
for (const s of [1, -1]) RIB.forEach(([a, k, end0, w, tw, cl0, cut0, tn, ti], i) => {
  const S = s > 0 ? 'A' : 'B', h = q => (s > 0 ? 0 : 1) * Math.sin(i * 7.3 + q * 2.1), end = end0 * (1 + .05 * h(1)), cl = cl0 * (1 + .18 * h(2)), cut = cut0 + .03 * h(3), ph = i * 1.9 + h(4), A = t => a + .12 * h(5) + tw * smooth(.1, .8, t)
  const base = t => { const { p, n } = tailPt(Math.min(1, t * end), A(t), lerp(.9, k, smooth(0, .2, t)) * (1 + .1 * smooth(.25, .6, t))), f = smooth(.12, .5, t); return { p: add(p, [3 * f * Math.sin(t * 6.5 + ph), 0, 3 * f * Math.cos(t * 5.5 + ph)]), n } }
  // 後半段：從 base 接出去，一路把方向慢慢往外側轉、最後再勾一下；照長度一步一步走，不會甩遠
  const E0 = base(cut), d0 = unit(add(E0.p, base(cut - .04).p, -1)), dn = unit(mixv(d0, [.12, -1, 0], .35)), o0 = unit(mixv(E0.n, [1, 0, 0], cl > 0 ? .55 : .1)), dt = o0[0] * dn[0] + o0[1] * dn[1] + o0[2] * dn[2], on = unit(add(o0, dn, -dt)), sg = Math.sign(cl), turn = Math.abs(cl), L1 = (1 - cut) * end * 72, M = 40, WAY = [E0.p]
  const ang2 = v => sg * (-.55 * Math.sin(Math.PI * v) + turn * .55 * v + (sg > 0 ? 1.7 : 1) * v ** 3.4); for (let m = 1; m <= M; m++) { const th = ang2((m - .5) / M); WAY.push(add(add(WAY[m - 1], mixv(d0, dn, smooth(0, .3, m / M)), Math.cos(th) * L1 / M), on, Math.sin(th) * L1 / M)) }
  const pts = range(0, 1, 1 / 19).map(t => { let q, n; if (t <= cut) { const B = base(t); q = B.p; n = B.n } else { const v = (t - cut) / (1 - cut) * M, m = Math.min(M - 1, Math.floor(v)), th = ang2(v / M); q = mixv(WAY[m], WAY[m + 1], v - m); n = unit(mixv(E0.n, add(on.map(x => x * Math.cos(th)), dn, -Math.sin(th)), smooth(0, .4, v / M))) }
    return { t, p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]], row: FLOOR - q[1], w: w * width(t, { root: .46, peak: .48, end: .52, sharp: .86 }), th: lerp(.8, w > 3 ? 3 : .9, smooth(0, .2, t)) * smooth(1.02, .7, t) + .05 } })
  const near = Math.round(((a + tw * .6) - (s > 0 ? .1 : .32) + 12.566) / 6.283 * TN) % TN
  TAILS.push({ pts, tile: [tn, ti], nF: w > 6 ? 5 : w > 3 ? 4 : 2, line: w > 3 ? .95 : .6, host: LOCKS.find(L => L.name === 'tail' + S + near), k: end }) })
for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const S = s > 0 ? 'A' : 'B', a = i * 2.09 + .6; TAILS.push({ tile: ['underT', 0], nF: 6, line: 0, host: LOCKS.find(L => L.name === 'tail' + S + (TN + i)), pts: range(0, 1, 1 / 14).map(t => { const { p, n } = tailPt(t * .8, a, .5); return { t, p: [s * p[0], p[1], p[2]], n: [s * n[0], n[1], n[2]], row: FLOOR - p[1], w: 9 * width(t, { root: .5, peak: .4, end: .5 }), th: 5 * smooth(1.02, .6, t) + .05 } }) }) }
// 高光落在頭上的哪一圈：沿著一束找第一次穿過的地方
const crossing = pts => { let L = 0; const a = [0], row = q => 82 + .011 * q.p[0] * q.p[0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1])) return a[i] / L; return null }
export function hair(b) {
  b.tag('hair'); cap(b); let id = 60; const H = () => HEADB
  for (const S of SHEETS) sheetMesh(b, { ...S, tile: tile(S.tile), line: .6 })
  for (const L of WISP) lockMesh(b, { ...L, tile: tile(...L.tile), id: id++, skin: H })
  for (const L of ON) lockMesh(b, { ...L, tile: tile(...L.tile), id: id++, band: L.ring ? crossing(L.pts) : null })
  for (const L of TAILS) lockMesh(b, { ...L, tile: tile(...L.tile), id: id++, cup: .3, skin: q => lockSkin(L.host, q.t) })
  for (const L of LOCKS) if (L.name.startsWith('curl')) lockMesh(b, { pts: few(L.path, 18), tile: tile('side', id), nF: 4, line: .8, id: id++, skin: q => lockSkin(L, q.t) })
  // 白色緞面大腸圈：一圈蓬蓬的皺褶
  b.tag('band')
  const AX = unit([.9, .27, -.34]), E2 = unit([-.27, .95, 0]), E3 = [AX[1] * E2[2] - AX[2] * E2[1], AX[2] * E2[0] - AX[0] * E2[2], AX[0] * E2[1] - AX[1] * E2[0]]
  for (const mirror of [false, true]) { const o = mirror ? 1.7 : 0
    b.loft({ ts: range(0, 1, 1 / 9), nA: 66, mirror, flip: true, bands: [[-1, 'satin']], line: 1, skin: H, point: (t, u) => { const a = t * 6.283, c = u * 6.283, ruf = 1 + .17 * Math.sin(c * 11 + o) * (.6 + .4 * Math.sin(c * 4 + 1 + o)), r = 4.5 * ruf, R1 = 9.2 + r * Math.cos(a), R2 = 12.2 + r * Math.cos(a), h = 5 * ruf * Math.sin(a) + .9 * Math.sin(c * 11 + 1.2 + o); return [0, 1, 2].map(i => TIE[i] + AX[i] * h + E2[i] * R2 * Math.cos(c) + E3[i] * R1 * Math.sin(c)) } })
    const ringP = (a, c, k = 1) => { const ruf = 1 + .17 * Math.sin(c * 11 + o) * (.6 + .4 * Math.sin(c * 4 + 1 + o)), r = 4.5 * ruf * k, R1 = 9.2 + r * Math.cos(a), R2 = 12.2 + r * Math.cos(a), h = 5 * k * ruf * Math.sin(a) + .9 * Math.sin(c * 11 + 1.2 + o); return [0, 1, 2].map(i => TIE[i] + AX[i] * h + E2[i] * R2 * Math.cos(c) + E3[i] * R1 * Math.sin(c)) }
    for (let j = 0; j < 22; j++) { const c0 = ((j >> 1) * 6.283 + (j % 2 ? 4.4 : 5.1) - o) / 11, a0 = j % 2 ? -.9 : .2, a1 = j % 2 ? .9 : 2.1 + .3 * Math.sin(j); b.strand({ id: 0, mat: 'crease', mirror, nA: 3, line: 0, calm: .9, skin: H, pts: range(0, 1, .2).map(t => { const a = lerp(a0, a1, t), c = c0 + .05 * Math.sin(t * 3 + j), p = ringP(a, c, 1.03), q = ringP(a, c, .5); return { p, n: unit(add(p, q, -1)), row: 80, w: (j % 2 ? .3 : .5) * Math.sin(Math.PI * lerp(.06, .94, t)), th: .15 } }) }) } }
}
// 貼頭那一層：底下一整片，上面是從中分線、後頸往左右兩個髮圈梳過去的大髮束
function cap(b) {
  const H = HEADB
  sheetMesh(b, { cols: range(0, 360, 7.5), n: 12, tile: tile('under'), line: .7, at: (a, v) => { if (!v) return { p: [0, Y(51.2), 0], n: [0, 1, 0], row: 51, skin: H }; const row = lerp(51.6, hem(a), v ** 1.3), { p, n } = P(a, row, 1.2 * smooth(64, 53, row) - 1.4 * smooth(.88, 1, v)); return { p, n, row, skin: H } } })
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), cast = d => { let a = 4, e = 95; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  for (const s of [1, -1]) { const to = dir([s * 39, Y(80), -21]), put = (from, w, up, t, id0, w1 = .34, sink = 0, band = null) => { let id = id0; if (s < 0) { id += 200; while (hash(id) < .5 === hash(id0) < .5) id++ } lockMesh(b, { tile: t, id, band, tall: 7, nF: 4, line: .7, cup: .16, skin: () => H, pts: range(0, 1, 1 / 12).map(t => { const p = cast(unit(mixv(from, to, t))), n = normal(p); return { p: add(p, n, (sink ? lerp(lerp(-2.6, 1.3, smooth(0, .2, t)), up, smooth(.2, .5, t)) : up * smooth(0, .22, t)) + 1.2 * smooth(.6, 1, t)), n, row: FLOOR - p[1], w: w * lerp(1, w1, smooth(.15, 1, t)), th: lerp(.5, 1.6, smooth(0, .3, t)) } }) }) }
    // 中分線：前額 → 頭頂 → 後腦，下層、上層交錯
    const mid = q => dir([-s * 7.5, Y(92) + 40 * Math.sin(q), -2 + 40 * Math.cos(q)])
    for (const lay of [0, 1]) for (let i = lay; i < 9; i += 2) { const q = lerp(1.42, 3.8, i / 8) + (s > 0 ? .07 : -.05), sh = i === 3 || (i === 4 && s > 0); put(mid(q), (lay ? 7.6 : 10) + (s > 0 ? .8 : -.4) * (i % 3 - 1), lay ? 2.2 : 1, tile(...(i > 7 ? ['nape', 0] : i > 6 ? ['mix', 0] : sh ? ['frontS', 0] : ['plain', (i >> 1) + (s > 0 ? 0 : 1)])), i, .34, 1, sh ? .42 : null) }
    for (const [i, [a, r]] of [[28, 57], [44, 63], [58, 74], [68, 90], [80, 104], [92, 112]].entries()) put(dir(P(s > 0 ? a : 360 - a, r).p), i % 2 ? 6.6 : 8, i % 2 ? 1.7 : .7, tile('plain', i), 80 + i, .42, 1)
    // 後頸髮際線往上梳
    for (const [i, a] of [100, 116, 132, 148, 163, 176].entries()) { const A = s > 0 ? a : 360 - a; put(dir(P(A, hem(A) - 3.4).p), i > 4 ? 8 : i % 2 ? 6 : 8, i % 2 ? 1.5 : .8, tile(i % 3 === 1 ? 'mix' : 'nape'), 40 + i, .4, 1) } }
  b.strand({ id: 0, mat: 'part', line: 0, nA: 3, calm: .95, skin: () => H, pts: range(0, 1, .06).map(t => { const { p, n } = P(180 + 1.2 * Math.sin(t * 7), lerp(54, 121, t), 2); return { p, n, row: 300, w: .5 * Math.sin(Math.PI * lerp(.1, .94, t)), th: .3 } }) })
  // 後頸幾根碎髮
  for (const [a, dn, w] of [[112, 3.4, 1.3], [146, 5.4, 1.7], [188, 3.6, 1.3], [207, 5.8, 1.8], [240, 4, 1.3]]) { const h = hem(a); lockMesh(b, { tile: tile('nape'), nF: 3, line: .6, id: a, skin: () => H, pts: range(0, 1, 1 / 9).map(t => { const r = h - 9 + (9 + dn) * t, { p, n } = P(a + (a < 180 ? 4 : -4) * t * t, r, 1 - 1.3 * t * t); return { p, n, row: r, w: w * width(t, { root: .3, peak: .4, end: .4 }), th: .6 * smooth(1.03, .6, t) + .04 } }) }) }
}
