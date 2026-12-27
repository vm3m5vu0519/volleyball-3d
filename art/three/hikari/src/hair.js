import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 光的頭髮（髮束做法在 strand.js）：淡金短髮、從頭頂髮旋往外放射、髮尾一撮一撮往外翹、中間一片尖瀏海、兩側拱起來的長瀏海、頭頂一根彎呆毛
const vol = table([[51.5, 2, 2, 2], [52.3, 9.4, 9.4, 12.4], [54, 16, 15.4, 20.4], [57, 23, 22.4, 28], [60, 28.2, 27.2, 33], [64, 33, 32, 37.2], [70, 38.6, 38.2, 42.2], [80, 42.4, 43.6, 45.6], [90, 43.8, 45, 47], [100, 44, 45, 47.6], [110, 44.4, 44.4, 48], [120, 44.4, 42.6, 48], [130, 43, 38.5, 47.6], [140, 42, 36, 47], [150, 40, 33, 46]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, d) => [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 84], [38, 91], [55, 100], [70, 108], [84, 114], [96, 118], [116, 124], [140, 126], [180, 128], [220, 126], [244, 124], [264, 118], [276, 114], [290, 108], [305, 100], [322, 91], [340, 84], [360, 82]], hem = a => across(HEM, a)
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const HEAD = [['head', 1]], hold = () => HEAD, CHAINS = [], SHEETS = [], ON = []
// 髮束貼圖放在布料圖右下角（鞋面縮窄後空出來的）
setAtlas({ w: 2048, h: 2048, box: [770, 1350, 1278, 690] })
const GOLD = { root: '#e8cba2', mid: '#f3dcb8', tip: '#dfba94', shade: '#dcb890', line: '#a1765a', hi: '#fffaec', glow: '#fdf0da' }, LOW = { ...GOLD, mid: '#ebcfa9', tip: '#bb8e70', shade: '#c9a27f', fade: .45 }
export const HAIRSETS = [{ name: 'front', n: 3, ...GOLD, band: 1 }, { name: 'frontS', n: 2, ...GOLD, band: .5 }, { name: 'plain', n: 2, ...GOLD, tip: '#cba07e', fade: .55 }, { name: 'low', n: 3, ...LOW }, { name: 'lowH', n: 1, ...LOW, half: 1 },
  { ...GOLD, name: 'half', n: 1, half: 1 }, { name: 'dark', n: 2, root: '#b68c6a', mid: '#be9571', tip: '#a07357', shade: '#97694f', line: '#6f4a3a', glow: '#c8a07c' }, { name: 'under', n: 2, root: '#d6b287', mid: '#d2ac83', tip: '#b48968', shade: '#bc936f', line: '#ad8768', glow: '#d5b18a', flat: 1 }]
const T2 = k => { const m = k.match(/^(\D+)(\d)$/); return tileOf(HAIRSETS, m[1], +m[2]) }
const crossing = (pts, row) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }
const ringRow = x => 81 - 5 * smooth(12, 38, Math.abs(x))
const put = (pts, tile, o = {}) => ON.push({ pts, tile: T2(tile), nF: 6, line: 1.25, tall: 10, ...o, band: /^front/.test(tile) ? o.band ?? crossing(pts, o.ring || ringRow) : null })
const TOP = [0, 51.8, -2]
// ---- 中間的瀏海：一片大的尖到兩眼中間，兩邊各一片短的。CONV＝每一列往髮旋收多少
const CONV = table([[53, .12], [57, .26], [62, .42], [70, .62], [78, .8], [86, .93], [94, 1], [120, 1]])
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -40, 40), Math.min(r, 116)), Math.min(r, 126), lerp(1.6, 1.6, smooth(56, 72, r)) - 4.4 * smooth(86, 110, r) - 1 * smooth(16, 30, Math.abs(x)) + up); return { p: [p[0], Y(r), p[2]], n, row: r } }
const BC = [-30, -20, -10, 0, 10, 20, 30].map((x, i) => { const h = 106 - .012 * x * x, J = [h - 24, h - 12, h]; CHAINS.push({ name: 'fringe' + i, stiff: 175, limit: .14, pts: J.map(r => bangAt(x, r).p) }); return { name: 'fringe' + i, at: x, J } })
SHEETS.push({ cols: range(-35, 35, 3.5), n: 9, tile: 'under0', reps: 2, at: (x, v) => { const r = lerp(51.6, 88, v); return { ...bangAt(x * CONV(r)[0], r, -.6), skin: rowSkin(BC, x, r) } } })
// [根部的 x, 髮尾 x, 髮尾列, 最寬的一半, 高低, 貼圖, 髮尾彎]
for (const [x0, x1, tip, w0, up, k, bend, prof] of [[-30, -30, 114, 7, .6, 'plain0', -3], [30, 30.4, 110, 7, .6, 'plain1', 3], [-20, -22, 100, 9.2, .9, 'plain1', -4.4], [21, 22.4, 101.5, 9.2, .9, 'plain0', 4.4], [-13, -14.6, 101.5, 7.6, 1.6, 'frontS0', -3], [13.4, 14.6, 102, 7.6, 1.6, 'plain1', 3.4], [-5, -5.2, 114.6, 9, 2.4, 'front0', 3.4, { root: .7, peak: .42, end: .56 }], [6, 5.4, 110.6, 9.4, 2.9, 'front1', -2.8, { root: .7, peak: .42, end: .56 }], [-10, -9.6, 108, 2.4, 3.4, 'plain0', 3, { root: .1, peak: .5 }], [10.6, 11.4, 104, 2.6, 3.6, 'frontS1', 3.6, { root: .1, peak: .5 }], [.6, .2, 107, 2.2, 3.9, 'plain1', 2.4, { root: .1, peak: .5 }]])
  put(range(0, 1, 1 / 18).map(v => { const r = lerp(51.55, tip, v ** 1.02), x = lerp(x0, x1, smooth(.3, 1, v)) + bend * smooth(.55, 1, v) ** 2, q = bangAt(x * CONV(r)[0], r, up * smooth(0, .25, v)); return { ...q, w: w0 * CONV(r)[0] ** .6 * width(v, { root: .5, peak: .4, end: .52, sharp: .75, ...prof }), th: lerp(.4, 1.5, smooth(0, .4, v)) * smooth(1.03, .82, v) + .05, skin: rowSkin(BC, x, r) } }), k, { nF: w0 > 6 ? 8 : 4, cup: .1, tall: w0 > 8 ? 14 : 10, line: .6 })

const fan = (G, S) => { const pt = q => q.length === 2 ? (p => [p[0], FLOOR - p[1], p[2]])(P(q[0], q[1], 1).p) : q, L = G.map(([u, ...Q]) => [u, ...Q.flatMap(pt)]), N = G[0].length - 1, U = table(L)
  const at0 = (u, t) => { const q = U(clamp(u)), T = clamp(t, 0, N - 1), i = Math.min(N - 2, Math.floor(T)), f = T - i, g = k => { if (k < 0) { const a = g(0), b = g(1); return a.map((v, m) => 2 * v - b[m]) } if (k > N - 1) { const a = g(N - 1), b = g(N - 2); return a.map((v, m) => 2 * v - b[m]) } return q.slice(k * 3, k * 3 + 3) }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), p = [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); return [p[0], Y(p[1]), p[2]] }
  const snap = (u, t) => { const p = at0(u, t); if (t > S) return p; const l = level(p); return l < 1.03 ? [p[0] * (1.03 / l) ** .5, p[1], p[2] * (1.03 / l) ** .5] : p }
  const gU = 40, gT = 96, H = range(0, 1, 1 / gU).map(u => range(0, N - 1, (N - 1) / gT).map(t => snap(u, t))); for (let k = 0; k < 3; k++) for (const c of H) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, q) => (c[i - 1][q] + 2 * v + c[i + 1][q]) / 4)
  const pos = (u, t) => { const f = clamp(u) * gU, g = clamp(t, 0, N - 1) / (N - 1) * gT, i = Math.min(gU - 1, Math.floor(f)), j = Math.min(gT - 1, Math.floor(g)); return mixv(mixv(H[i][j], H[i + 1][j], f - i), mixv(H[i][j + 1], H[i + 1][j + 1], f - i), g - j) }
  return { end: N - 1, at: (u, t, up = 0) => { const p = pos(u, t), a = add(pos(Math.min(1, u + .03), t), pos(Math.max(0, u - .03), t), -1), d = add(pos(u, Math.min(N - 1, t + .12)), pos(u, Math.max(0, t - .12)), -1); let n = unit(cross(a, d)); const o = [p[0] * .9, (p[1] - Y(120)) * .5, p[2] + 6]; if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); n = unit(mixv(unit(o), n, smooth(.1, .9, t))); return { p: add(p, n, up), n, row: FLOOR - p[1] } }, gap: (u, t, d) => Math.hypot(...add(pos(clamp(u + d / 2), t), pos(clamp(u - d / 2), t), -1)) / (clamp(u + d / 2) - clamp(u - d / 2)) * d } }
// 沿著導線走的一束：u 橫向、t 縱向、w 半寬（直接給尺寸）、o.prof 寬度的樣子
const run = (F, m, u0, u1, w, up, t0, t1, skin, tile, o = {}) => put(range(0, 1, 1 / (o.n || 22)).map(v => { const t = lerp(t0, t1, v), u = lerp(u0, u1, smooth(0, 1, v)) + (o.wav || 0) * Math.sin(v * 5 + u0 * 9), q = F.at(u, t, lerp(1, up, smooth(o.bump ? .04 : 0, o.bump ? .36 : .14, v)) * (o.sink ? smooth(1, .8, v) : 1) - (o.dive || 0) * smooth(.74, 1, v) + (o.bump || 0) * smooth(.04, .34, v) * smooth(.62, .34, v)); if (m < 0) { q.p[0] *= -1; q.n[0] *= -1 }
  return { ...q, w: (o.fit ? Math.min(w, F.gap(u, t, o.fit) / 2) : w) * width(v, { root: .16, peak: .35, end: .55, sharp: .85, ...o.prof }), th: lerp(.4, o.th || 1.9, smooth(0, .3, v)) * smooth(1.03, .8, v) + .05, skin: skin(u, t) } }), tile, o)

// ---- 兩側的長瀏海：從髮旋拱起來，過了眼尾落到嘴角旁邊，往臉頰收
const GF = fan([
  [0, [1, 53, 3.5], [ang(9.6, 55), 55], [ang(20, 65), 65], [ang(26.6, 80), 80], [ang(31, 96), 96], [32, 108, 30.6], [29.4, 119, 31.6], [20.4, 131, 34]],
  [.34, [1.2, 52.6, 1], [392, 55.5], [407, 65], [418, 80], [428, 96], [38.4, 108, 23], [37.6, 120, 22.4], [31, 133, 24]],
  [.68, [1.4, 52.4, -1.5], [418, 55.5], [433, 65], [444, 80], [453, 96], [44.2, 108, -2], [46.5, 120, -2], [43, 134, 3]],
  [1, [1.4, 52.4, -4], [444, 55.5], [457, 65], [466, 80], [472, 96], [46.6, 108, -18], [50, 119, -20], [52.5, 131, -18]]], 5)
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', J = [3.6, 4.7, 5.8, 7], C = [.08, .38, .7, .97].map((u, i) => { CHAINS.push({ name: 'lock' + S + i, stiff: 150, limit: .16, pts: J.map(t => { const p = GF.at(u, t).p; return [s * p[0], p[1], p[2]] }) }); return { name: 'lock' + S + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t)
  SHEETS.push({ back: 1, flip: s < 0, tile: 'under1', reps: 2, cols: range(.12, 1, .088), n: 12, at: (u, v) => { const t = lerp(.05, 4.7 - .7 * (1 - u), v), q = GF.at(u, t, .6 * smooth(0, .2, v) - 1.8 * smooth(.6, 1, v)); return { ...q, p: [s * q.p[0], q.p[1], q.p[2]], n: [s * q.n[0], q.n[1], q.n[2]], skin: sk(u, t) } } })
  // 一束＝一串控制點連成的平滑曲線：前半貼著頭（角度、列、離頭皮多高），後半直接給座標；每束落在 GF 的哪個橫向位置（u）決定跟哪串骨頭
  const L = s > 0, sweep = (u, w, G, tile, o = {}) => { const C0 = G.map(q => q.length === 4 ? [q[0], Y(q[1]), q[2]] : P(q[0], q[1], q[2]).p); let S = range(0, 1, 1 / 60).map(v => { const f = v * (C0.length - 1), i = Math.min(C0.length - 2, Math.floor(f)), t = f - i, a = C0[Math.max(0, i - 1)], b = C0[i], c = C0[i + 1], d = C0[Math.min(C0.length - 1, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) })
    for (let k = 0; k < 14; k++) S = S.map((p, i) => i && i < 60 ? p.map((v, m) => (S[i - 1][m] + 2 * v + S[i + 1][m]) / 4) : p)
    const arc = [0]; for (let i = 1; i <= 60; i++) arc.push(arc[i - 1] + Math.hypot(...add(S[i], S[i - 1], -1))); const at = v => { const d = v * arc[60]; let i = 0; while (i < 59 && arc[i + 1] < d) i++; return mixv(S[i], S[i + 1], clamp((d - arc[i]) / (arc[i + 1] - arc[i] || 1))) }, n = 24
    put(range(0, 1, 1 / n).map(v => { const p = at(v), r = FLOOR - p[1], nn = unit([p[0] * 1.1, lerp(34, 5, smooth(52, 74, r)), p[2] + 5]); return { p: [s * p[0], p[1], p[2]], n: [s * nn[0], nn[1], nn[2]], row: r, w: w * width(v, { root: .42, peak: .4, end: .5, sharp: .85, ...o.prof }), th: lerp(.5, o.th || 2.4, smooth(0, .3, v)) * smooth(1.03, .72, v) + .05, skin: sk(u, r < 60 ? .5 : r < 98 ? lerp(1, 4.2, (r - 60) / 38) : lerp(4.2, 7, clamp((r - 98) / 34))) } }), tile, { nF: 6, cup: .2, tall: 15, ...o }) }
  sweep(.05, 4.2, [[379, 55.5, 1.4], [390.5, 66, 1.4], [399.5, 80, 1], [406, 92, 0], [34, 100, 25, 0]], 'dark0', { nF: 4, line: .3, th: .8, prof: { root: .1, peak: .5, end: .55 } })
  sweep(.95, 9, [[415, 52.6, .8], [452, 60, 2.6], [466, 76, 3.4], [474, 94, 4], [48.5, 110, -14, 0], [53, 122, -15, 0], [60.5, L ? 129 : 132, -17, 0]], 'plain0', { prof: { root: .5, peak: .4, end: .5 } })
  sweep(.7, 9.4, [[405, 52.6, .8], [438, 60, 2.2], [452, 76, 3], [460, 94, 3.4], [46.6, 110, 2, 0], [48.6, 123, 1, 0], [L ? 53 : 50, L ? 137 : 134, 0, 0]], 'plain1')
  sweep(.42, 9.6, [[396, 52.6, 1], [424, 60, 2.8], [436, 76, 3.8], [444, 94, 4], [42.6, 108, 17, 0], [42.4, 120, 18, 0], [L ? 33 : 35, L ? 138 : 134, 25, 0]], L ? 'plain0' : 'low1')
  sweep(.12, 9.2, [[380, 52.6, 1.2], [401, 58, 3], [416, 72, 3.8], [423, 88, 3.6], [36.4, 104, 26.5, 0], [33.6, 118, 28.5, 0], [L ? 20 : 24, L ? 131.5 : 128, 35, 0]], L ? 'front1' : 'front2', { th: 1.7, cup: .24, nF: 8, prof: { root: .45, peak: .42, end: .5, sharp: .8 } })
  sweep(.3, 4.2, [[400, 66, 1.4], [424, 82, 4.8], [41.4, 100, 24, 0], [41, 114, 26, 0], [L ? 28 : 31, L ? 126 : 130, 32, 0]], 'plain0', { nF: 4, th: 1.4, prof: { root: .12, peak: .5, end: .55 } })
  sweep(.1, 3, [[414, 74, .4], [422, 90, 3.6], [38.6, 106, 27, 0], [35.4, 119, 28.6, 0], [L ? 25 : 29, L ? 136 : 133, 31, 0]], 'plain1', { nF: 4, th: 1, prof: { root: .08, peak: .5, end: .55 } })
  sweep(.2, 2, [[419, 84, .4], [424, 96, 3], [36, 108, 28.4, 0], [30, 121, 31, 0], [L ? 17 : 19, L ? 126 : 123, 35.6, 0]], 'plain0', { nF: 3, th: .8, prof: { root: .08, peak: .5, end: .6 } }) }

// ---- 兩側和後腦：從髮旋放射，兩層長短不同，髮尾往外翹
const JR = [92, 110, 127, 146], RING = range(66, 294, 22.8).map((a, i) => { CHAINS.push({ name: 'lockN' + i, stiff: 120, limit: .22, pts: JR.map(r => tuft(a, r).p) }); return { name: 'lockN' + i, at: a, J: JR } })
// 頭的外形再加上往脖子收：a 角度、r 列
function tuft(a, r, out = 0) { const bk = smooth(.35, -.5, Math.cos(a * RAD)), { p, n } = P(a, r, 2 + out - 7 * bk * smooth(114, 146, r) - 2.5 * (1 - bk) * smooth(116, 140, r)); return { p, n, row: r } }
const ends = a => 137 + 15 * smooth(.45, -.85, Math.cos(a * RAD))   // 髮尾大概在哪一列
SHEETS.push({ back: 1, cols: range(62, 298, 9), n: 14, tile: 'under0', reps: 5, at: (a, v) => { const r = lerp(53, ends(a) - 17 - 4.5 * Math.abs(Math.sin(a * .17)), v); return { ...tuft(a, r, -2.4), skin: rowSkin(RING, a, r) } } })
// 一撮：a0 根部角度、a1 髮尾角度、r1 髮尾列、w 半寬、up 高低、kick 往外翹多少、lift 髮尾往上勾多少
const spike = (a0, a1, r0, r1, w, up, kick, lift, tile, o = {}) => put(range(0, 1, 1 / (o.n || 20)).map(v => { const t = v ** .9, a = lerp(a0, a1, smooth(.1, 1, v)), r = lerp(r0, r1, t) - lift * smooth(.78, 1, v) ** 1.5, q = tuft(a, r, up * smooth(0, .2, v) + kick * smooth(.56, 1, v) ** 1.7), f = add(q.p, TOP, -1), k = r0 < 56 ? smooth(0, .16, v) : 1
  return { p: k < 1 ? add(mixv([TOP[0], Y(TOP[1] + .4), TOP[2]], q.p, k), [0, 1, 0], 1.2 * Math.sin(Math.PI * k)) : q.p, n: k < 1 ? unit(mixv([0, 1, 0], q.n, k)) : q.n, row: r, w: w * width(v, { root: r0 < 56 ? .3 : .55, peak: .42, end: .56, sharp: .85, ...o.prof }), th: lerp(.4, o.th || 2.2, smooth(0, .3, v)) * smooth(1.03, .78, v) + .05, skin: rowSkin(RING, a, r) } }), tile, { nF: w > 7 ? 6 : 4, cup: .16, tall: 13, ...o })
// 第三級（最下面）：長、寬窄交錯，貼著脖子往外翹
;[[72, 66, 139, 9, 7, 1.6], [90, 95, 144, 7, 10, 2.6], [106, 101, 146, 10.4, 9, 2], [124, 131, 149, 7, 10, 2.4], [140, 134, 151, 11, 9, 2], [157, 163, 152, 7, 8, 1.6], [172, 167, 154, 10.4, 8, 2], [189, 196, 151, 7.4, 8, 1.8], [205, 200, 153.4, 11, 9, 2], [222, 229, 150, 7, 10, 2.4], [237, 232, 149.4, 10.4, 9, 2], [254, 260, 145, 7, 10, 2.6], [270, 266, 144, 9.6, 9, 2], [287, 293, 139, 9, 7, 1.6]].forEach(([a0, a1, r1, w, kick, lift], i) => spike(a0, a1, 76, r1, w * (i % 2 ? .8 : 1.05), .2, kick * (1.35 + .75 * Math.abs(Math.sin(a0 * RAD)) ** 3), lift * 1.6, ['low0', 'dark0', 'low2', 'lowH0', 'low1', 'dark1', 'lowH1'][i % 7], { n: 18, prof: { root: .6, peak: .34, end: .45, sharp: .95 } }))
// 第二級：大束，從髮旋下來到耳朵下緣，方向左右錯開
;[[78, 88, 125, 11, 14, 5], [100, 93, 131, 8.4, 14, 5], [116, 126, 134, 14, 12, 3.6], [137, 130, 139, 8.4, 11, 3], [154, 163, 137, 14.6, 11, 3], [177, 170, 142, 8.6, 9, 2.4], [194, 204, 138, 14.6, 11, 3], [215, 208, 140, 8.4, 11, 3], [233, 243, 133, 14, 12, 3.6], [256, 249, 132, 8.4, 14, 5], [272, 280, 125, 11, 14, 5]].forEach(([a0, a1, r1, w, kick, lift], i) => spike(a0, a1, 52, r1, w, a0 < 105 || a0 > 255 ? -.8 : i % 2 ? .8 : 1.8, kick * 1.35, lift * 1.4, ['plain0', 'lowH0', 'low1', 'low2', 'plain1', 'lowH1', 'low0'][i % 7], { n: 24, prof: { root: .24, peak: .46, end: .52, sharp: .9 } }))
// 第一級：短、疊在最上面，蓋住接縫
;[[110, 121, 116, 9.6, 12, 5], [146, 137, 119, 8, 10, 4], [168, 178, 122, 10.6, 9, 3.4], [208, 197, 118, 8, 10, 4], [240, 231, 117, 9.6, 12, 5]].forEach(([a0, a1, r1, w, kick, lift], i) => spike(a0, a1, 51.9, r1, w, 3.6, kick, lift, ['front1', 'plain1', 'front0', 'plain0', 'front2'][i], { n: 22, th: 2.4, ring: () => 76, prof: { root: .26, peak: .45, end: .55, sharp: .9 } }))
// 幾根細的，跟著大束的方向
;[[131, 138, 86, 137, 3.4, 12, 4], [184, 190, 90, 141, 3.4, 10, 3], [226, 220, 86, 136, 3.4, 12, 4]].forEach(([a0, a1, r0, r1, w, kick, lift], i) => spike(a0, a1, r0, r1, w, 3.2, kick, lift, i % 2 ? 'low1' : 'plain0', { n: 16, nF: 4, th: 1.4, prof: { root: .1, peak: .5, end: .55 } }))

// ---- 呆毛：從髮旋往上彎一圈，尖端往下勾
const AH = table([[0, 1.4, 54.4, -4], [1, -3.6, 47, -.6], [2, -4.6, 39.6, 2.6], [3, 1, 34.6, 5.4], [4, 9.4, 33.4, 7.4], [5, 17, 37, 8.6], [6, 22.6, 44.8, 9]]), AJ = [0, .25, .5, .75, 1], AC = { name: 'ahoge', at: 0, J: AJ }
CHAINS.push({ name: 'ahoge', stiff: 130, limit: .3, pts: AJ.map(t => { const [x, r, z] = AH(t * 6); return [x, Y(r), z] }) })
put(range(0, 1, 1 / 26).map(t => { const [x, r, z] = AH(t * 6), a = AH(Math.min(6, t * 6 + .1)), b = AH(Math.max(0, t * 6 - .1)), d = unit([a[0] - b[0], b[1] - a[1], a[2] - b[2]]); return { p: [x, Y(r), z], n: unit(add(unit(cross(d, [0, 0, 1])).map(v => -v * .35), [0, 0, 1])), row: 70, w: 3.5 * width(t, { root: 1.15, peak: .4, end: .5, sharp: .9 }), th: 2.6 * smooth(1.03, .55, t) + .06, skin: rowSkin([AC, { ...AC, at: 1 }], 0, t) } }), 'half0', { nF: 8, cup: .3, line: 1 })
export const hairChains = () => CHAINS

export function hair(b) {
  b.tag('hair'); const h0 = b.p.length / 3; cap(b)
  for (const S of SHEETS) { sheetMesh(b, { ...S, tile: T2(S.tile), line: .9 }); if (S.back) sheetMesh(b, { ...S, cols: [...S.cols].reverse(), n: S.n >> 1, tile: T2('under1'), line: 0, at: (c, v) => { const q = S.at(c, v); return { ...q, p: add(q.p, q.n, -1.6), n: q.n.map(x => -x) } } }) } // 內襯：從裡面看也是頭髮
  ON.forEach((L, i) => lockMesh(b, { ...L, id: 40 + i }))
  for (let i = h0; i < b.p.length / 3; i++) { const d = Math.hypot(b.p[i * 3], b.p[i * 3 + 2] + 3), y = b.p[i * 3 + 1]; b.p[i * 3 + 1] += 3.8 * (y > Y(50) ? 1 : Math.exp(-((d / 25) ** 2))) }
}
// 貼頭那一層：只從縫裡看到
function cap(b) { sheetMesh(b, { cols: range(0, 360, 10), n: 12, tile: T2('under1'), reps: 6, line: .8, at: (a, v) => { if (!v) return { p: [0, Y(52), 0], n: [0, 1, 0], row: 51, skin: HEAD }; const row = lerp(51.6, hem(a), v ** 1.2), { p, n } = P(a, row, -.9); return { p, n, row, skin: HEAD } } }) }
