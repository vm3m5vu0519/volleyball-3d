import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 凪的頭髮（髮束做法在 strand.js）：中分、往她左邊撥的瀏海、兩側簾子、內彎的鮑伯、頸邊外翹的狼尾
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14.5, 14, 19], [57, 21, 20.5, 26], [60, 26, 25, 31], [64, 30.5, 29.5, 35], [70, 35, 34.5, 39.4], [80, 40.4, 42, 44], [90, 42.8, 44.6, 46.4], [100, 44, 45, 47.6], [110, 44.4, 44.4, 48], [120, 44.4, 42.6, 48], [130, 43, 38.5, 47.6], [140, 42, 36, 47], [150, 40, 33, 46]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, d) => [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 84], [20, 86], [36, 92], [50, 99], [62, 112], [76, 132], [96, 136], [116, 128], [140, 122], [180, 122], [220, 122], [244, 128], [264, 136], [284, 132], [298, 112], [310, 99], [324, 92], [340, 86], [360, 84]], hem = a => across(HEM, a)
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const HEAD = [['head', 1]], CHAINS = [], SHEETS = [], ON = []
// 髮束貼圖放在布料圖右下角（鞋面縮窄後空出來的）
setAtlas({ w: 2048, h: 2048, box: [770, 1350, 1278, 690] })
const BROWN = { root: '#5c4038', mid: '#75534a', tip: '#8a6156', shade: '#4d352f', line: '#33211f', hi: '#fff0df', glow: '#8a6556', halo: '#c99a80' }, FRONT = { ...BROWN, tip: '#a2766a' }, WOLF = { ...BROWN, root: '#6a4a41', tip: '#9a7060', fade: .4 }
export const HAIRSETS = [{ name: 'front', n: 3, ...FRONT, band: 1 }, { name: 'frontS', n: 2, ...FRONT, band: .5 }, { name: 'plain', n: 2, ...BROWN }, { name: 'half', n: 2, ...BROWN, half: 1 }, { name: 'wolf', n: 2, ...WOLF }, { name: 'wolfH', n: 2, ...WOLF, half: 1 },
  { name: 'dark', n: 1, root: '#4a342c', mid: '#5c4239', tip: '#664b41', shade: '#432f28', line: '#33221d', glow: '#5e443d' }, { name: 'under', n: 2, root: '#453029', mid: '#543b34', tip: '#5d4239', shade: '#3a2624', line: '#241716', glow: '#5f463d', flat: 1 }]
const T2 = k => { const m = k.match(/^(\D+)(\d)$/); return tileOf(HAIRSETS, m[1], +m[2]) }
const crossing = (pts, row) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0], pts[i].p[2]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0], pts[i - 1].p[2])) return a[i] / L; return null }
// 立繪的亮圈：中間低、兩側高
const ringRow = (x, z = 0) => 78.5 - 9 * Math.max(smooth(8, 40, Math.abs(x)), smooth(4, -16, z))
const put = (pts, tile, o = {}) => ON.push({ pts, tile: T2(tile), nF: 6, line: 1.25, tall: 8, ...o, band: /^front/.test(tile) ? o.band ?? crossing(pts, o.ring || ringRow) : null })
const fan = (G, S) => { const pt = q => q.length === 2 ? (p => [p[0], FLOOR - p[1], p[2]])(P(q[0], q[1], 1).p) : q, L = G.map(([u, ...Q]) => [u, ...Q.flatMap(pt)]), N = G[0].length - 1, U = table(L)
  const at0 = (u, t) => { const q = U(clamp(u)), T = clamp(t, 0, N - 1), i = Math.min(N - 2, Math.floor(T)), f = T - i, g = k => { if (k < 0) { const a = g(0), b = g(1); return a.map((v, m) => 2 * v - b[m]) } if (k > N - 1) { const a = g(N - 1), b = g(N - 2); return a.map((v, m) => 2 * v - b[m]) } return q.slice(k * 3, k * 3 + 3) }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), p = [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); return [p[0], Y(p[1]), p[2]] }
  const snap = (u, t) => { const p = at0(u, t); if (t > S) return p; const l = level(p); return l < 1.03 ? [p[0] * (1.03 / l) ** .5, p[1], p[2] * (1.03 / l) ** .5] : p }
  const gU = 40, gT = 96, H = range(0, 1, 1 / gU).map(u => range(0, N - 1, (N - 1) / gT).map(t => snap(u, t))); for (let k = 0; k < 3; k++) for (const c of H) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, q) => (c[i - 1][q] + 2 * v + c[i + 1][q]) / 4)
  const pos = (u, t) => { const f = clamp(u) * gU, g = clamp(t, 0, N - 1) / (N - 1) * gT, i = Math.min(gU - 1, Math.floor(f)), j = Math.min(gT - 1, Math.floor(g)); return mixv(mixv(H[i][j], H[i + 1][j], f - i), mixv(H[i][j + 1], H[i + 1][j + 1], f - i), g - j) }
  return { end: N - 1, at: (u, t, up = 0) => { const p = pos(u, t), a = add(pos(Math.min(1, u + .03), t), pos(Math.max(0, u - .03), t), -1), d = add(pos(u, Math.min(N - 1, t + .12)), pos(u, Math.max(0, t - .12)), -1); let n = unit(cross(a, d)); const o = [p[0] * .9, (p[1] - Y(120)) * .5, p[2] + 6]; if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); n = unit(mixv(unit(o), n, smooth(.1, .9, t))); return { p: add(p, n, up), n, row: FLOOR - p[1] } }, gap: (u, t, d) => Math.hypot(...add(pos(clamp(u + d / 2), t), pos(clamp(u - d / 2), t), -1)) / (clamp(u + d / 2) - clamp(u - d / 2)) * d } }
const run = (F, m, u0, u1, w, up, t0, t1, skin, tile, o = {}) => put(range(0, 1, 1 / (o.n || 22)).map(v => { const t = lerp(t0, t1, v), u = lerp(u0, u1, smooth(0, 1, v)) + (o.wav || 0) * Math.sin(v * 5 + u0 * 9), q = F.at(u, t, lerp(1.6, up, smooth(0, .14, v)) - (o.dive || 0) * smooth(.74, 1, v) + (o.bump || 0) * smooth(0, .09, v) * smooth(.5, .2, v)); if (m < 0) { q.p[0] *= -1; q.n[0] *= -1 }
  return { ...q, w: (o.fit ? Math.min(w, F.gap(u, t, o.fit) / 2) : w) * width(v, { root: .16, peak: .35, end: .55, sharp: .85, ...o.prof }), th: lerp(.4, o.th || 1.9, smooth(0, .3, v)) * smooth(1.03, .8, v) + .05, skin: skin(u, t) } }), tile, o)

// ---- 臉前的髮束：照站姿圖描 [x, 列, 往前多少, 半寬]…，一條平滑曲線（x 是正面看到的左右）
const trace = (K, n = 26, free = 0) => { const m = K.length - 1, M = 160, at = f => { const i = Math.min(m - 1, Math.floor(f)), q = f - i, [a, b, c, d] = [K[Math.max(0, i - 1)], K[i], K[i + 1], K[Math.min(m, i + 2)]]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }
  const C = range(0, 1, 1 / M).map(t => { const [x, r, up, w] = at(t * m), a = near(ang(x, r)), e = free ? 0 : 1 - smooth(0, .14, t), q = P(a, r), W = { p: [-1 + Math.sign(x) * .6, Y(53.4), 14], n: [0, 1, .2] }; q.p[2] += up - 6 * smooth(78, 104, r) * smooth(26, 34, Math.abs(x)) /* 側面露出眼尾 */ /* 只往前後挪，正面看的位置不變 */; return { p: e ? add(mixv(q.p, W.p, e), q.n, 3 * e * (1 - e)) : q.p, n: unit(mixv(q.n, W.n, e * .8)), a, w: Math.max(.05, w) } }), L = [0]; for (let i = 1; i <= M; i++) L.push(L[i - 1] + Math.hypot(...add(C[i].p, C[i - 1].p, -1)))
  return range(0, 1, 1 / n).map(t => { let i = 0; while (i < M - 1 && L[i + 1] < t * L[M]) i++; const k = clamp((t * L[M] - L[i]) / (L[i + 1] - L[i] || 1)), A = C[i], B = C[i + 1]; return { t, a: lerp(A.a, B.a, k), p: mixv(A.p, B.p, k), n: unit(mixv(A.n, B.n, k)), w: lerp(A.w, B.w, k) } }) }

const near = a => { const q = ((a % 360) + 360) % 360; return q > 180 ? q - 360 : q }
const FCH = [-38, -22, -8, 6, 20, 36].map((x, i) => { const J = [.55, .78, 1], pts = trace([[x * .3, 54, 0, 1], [x * .75, 72, 0, 1], [x, 96, 0, 1], [x, Math.abs(x) > 30 ? 130 : 113, Math.abs(x) > 30 ? -8 : 0, 1]], 12), c = { name: 'wispF' + i, at: x, J }; CHAINS.push({ name: c.name, stiff: 175, limit: .12, pts: J.map(v => pts[Math.round(v * 12)].p) }); return c })
const lay = (K, tile, { th = 1.6, band = ringRow, tall = 8, cup = .13, line = 1, v1 = 1, free = 0 } = {}) => { const pts = trace(K, 26, free).map(q => ({ ...q, th: lerp(.4, q.w > 4 ? th : .8, smooth(0, .3, q.t)) * smooth(1.02, .75, q.t) + .05, row: FLOOR - q.p[1], skin: rowSkin(FCH, clamp(q.p[0], -38, 36), q.t * v1) })); put(pts, tile, { nF: 8, cup, line, ring: band, tall }) }
// 瀏海底下的襯：分線旁的髮縫收成尖的
{ const GAP = x => x < -17 ? 86 + Math.min(9, 1.3 * (-17 - x)) : Math.min(107, 86 + 1.25 * (x + 17)); SHEETS.push({ tile: 'under0', reps: 3, cols: range(-31, 32, 3.5), n: 9, at: (x, v) => { const r = lerp(54, GAP(x), v ** 1.1), X = x * lerp(.3, 1, smooth(0, .8, v)), q = P(ang(X, r), r, -1.2); return { ...q, row: r, skin: rowSkin(FCH, clamp(x, -38, 36), v * .55) } } }) }
// 往她左邊撥的一整排：髮尾是一條弧線，蓋到眼睛上緣，不擋眼睛
lay([[3, 54, 1, 3], [10, 62, 1.4, 6], [18, 78, 1.6, 9], [23, 90, 1.4, 9.4], [27, 99.6, .8, 7], [30.6, 106.4, 0, 3], [33, 110, -1, .3]], 'front1', { v1: .8 })
lay([[1.4, 54, 1.6, 3], [5, 62, 2, 6.6], [10, 78, 2.2, 9.4], [13.6, 90, 2, 9.6], [17.4, 99, 1.4, 7.4], [21.6, 105, .8, 3.6], [26, 107.8, .2, .3]], 'front0', { v1: .8 })
lay([[0, 54, 2.2, 3], [-1, 62, 2.6, 6.4], [.6, 78, 2.8, 9.2], [3.6, 91, 2.6, 9.4], [7.2, 101, 2, 7.4], [11.4, 107.4, 1.4, 3.6], [16, 110.2, .8, .3]], 'front2', { v1: .8 })
lay([[-1.4, 54, 2.8, 2.6], [-6, 62, 3.2, 5], [-9.4, 78, 3.4, 6.8], [-8.4, 92, 3.2, 7.2], [-5, 103, 2.6, 6], [0, 109.8, 2, 3.4], [5.8, 113.4, 1.4, .3]], 'front1', { v1: .8 })
lay([[-2, 54, 3.4, 1.6], [-9, 63, 3.8, 2.6], [-14.4, 80, 3.8, 2.8], [-13, 95, 3.6, 2.8], [-9, 106, 3, 2.2], [-4.6, 112.6, 2.4, 1.3], [-.6, 116, 2, .15]], 'plain1', { band: null, v1: .8, th: 1 })
for (const [x, r, w] of [[12, 111.4, 1.1], [21, 108.8, 1], [2.4, 112, 1]]) lay([[x * .6, 72, 1.6, .1], [x * .74, 84, 3, 1.2], [x * .8 - 1, 96, 3.2, 1.6], [x * .9 - 1, 105.6, 2.4, w], [x + 3, r, 1.6, .1]], 'plain0', { band: null, v1: .8, th: .8, free: 1 })
// 臉的兩側：從分線拱下來，過了眼尾貼著臉頰，尖端往嘴角勾
for (const s of [1, -1]) { const L = s < 0, k = L ? 0 : 1
  lay([[s * 3, 53.6, .5, 3], [s * 15, 58, .5, 7], [s * 28, 74, .4, 9.4], [s * 34.6, 92, -1, 9], [s * 37.6, 108, -4, 8], [s * 38.6, 120, -8, 6.6], [s * 36, 131, -11, 4.6], [s * 30, 138.6, -12, 2], [s * 25, 141.6, -11, .1]], 'plain' + k, { band: null, v1: .9 })
  lay([[s * 2, 53.4, 1.4, 3], [s * (L ? 12 : 14), 58, 1.6, 6.4], [s * (L ? 24 : 29), 74, 1.4, 8.4], [s * (L ? 28.4 : 33), 90, 0, 8], [s * 33.6, 104, -2.6, 6.8], [s * 35.4, 114, -6, 5.6], [s * 34.6, 121, -9, 4.8], [s * 31, 128, -11.6, 3.4], [s * 25.6, 132.8, -12.4, 1.6], [s * 18.6, 135, -11.4, .1]], L ? 'front2' : 'front0', { v1: .85 })
  lay([[s * 4, 54, 1.6, 1.4], [s * 27, 72, 1.6, 2.4], [s * 37, 104, -2.4, 2.6], [s * 38, 118, -7, 2.4], [s * 33.6, 129.6, -10.6, 1.8], [s * 27.6, 135.4, -12, .9], [s * 21.6, 137.8, -11.4, .1]], 'plain' + (1 - k), { band: null, v1: .9, th: 1 }) }

for (const s of [1, -1]) lay([[s * 4, 54, -1, 3], [s * 22, 62, -.4, 7], [s * 34, 78, -.6, 9], [s * 38.4, 94, -2, 9.4], [s * 40.6, 110, -6, 8], [s * 40, 124, -10, 5.4], [s * 36.4, 137, -13, .1]], s > 0 ? 'plain1' : 'plain0', { band: null, v1: .9 }) // 太陽穴
// ---- 鮑伯：從髮旋往下，耳朵下面最寬，髮尾往脖子裡彎
const PUFF = table([[52, 1], [66, 1.02], [81, 1.02], [100, 1.06], [116, 1.13], [128, 1.16], [137, 1.12], [144, 1], [149, .9]]), DROP = a => 1.4 * Math.sin(a * .11) // 長短差一點
const bobAt = (a, r) => { const k = PUFF(r)[0], p = at(Math.min(r, 150), a / 360, k); return [p[0], r + DROP(a) * smooth(120, 146, r), p[2]] }
// 一圈大束：最前面兩束從分線往下彎，過了眼尾貼在耳前；髮根藏進頭皮。前一束永遠壓在後一束上面
const TOP = [40, 60, 85, 112, 145, 180], LOW = [73, 84, 99, 119, 148, 180], bend = (i, r) => lerp(TOP[i], LOW[i], smooth(66, 122, r))
const SF = fan(TOP.map((_, i) => [i / 5, [lerp(1, 0, i / 5), 52.2, lerp(7, 1, i / 5)], bobAt(bend(i, 57), 57), ...[69, 84, 101, 117, 130, 140, 147].map(r => bobAt(bend(i, r), r))]), 4)
for (const s of [1, -1]) { const S = s > 0 ? 'C' : 'D', J = [4.4, 5.4, 6.4, 7.6], C = [.06, .36, .66, .96].map((u, i) => { CHAINS.push({ name: 'wisp' + S + i, stiff: 140, limit: .14, pts: J.map(t => { const p = SF.at(u, t).p; return [s * p[0], p[1], p[2]] }) }); return { name: 'wisp' + S + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t)
  SHEETS.push({ back: 1, flip: s < 0, tile: 'under0', reps: 2, cols: range(.03, 1, .097), n: 14, at: (u, v) => { const t = lerp(.05, 7.1 - 1.2 * smooth(.2, .03, u), v), q = SF.at(u, t, -.4 - 1.4 * smooth(.8, 1, v)); return { ...q, p: [s * q.p[0], q.p[1], q.p[2]], n: [s * q.n[0], q.n[1], q.n[2]], skin: sk(u, t) } } })
  ;[[.93, 1.1, 7.9, 'front0', .2], [.78, 1.5, 7.7, 'front1', .21], [.63, 1.9, 8, 'front2', .21], [.48, 2.3, 7.75, 'front0', .21], [.335, 2.7, 7.95, 'front1', .21], [.19, 3.1, 7.7, 'front2', .21], [.055, 3.5, 7.5, 'front1', .22]].forEach(([u, up, t1, k, fit], i) => run(SF, s, u, u, 99, up, .02, t1 + (s > 0 ? 0 : [.12, -.15, -.1, .15, -.12, .15, 0][i]), sk, k, { n: 28, nF: 8, line: i === 6 ? 0 : i === 5 ? .5 : 1.25, cup: .24, th: 1.6, fit, prof: { root: .9, peak: .2, end: .7, sharp: .62 } })) }

// ---- 頸邊的外翹髮尾（狼尾）：從鮑伯底下貼著脖子下來，過了下巴往外翹。[控制點 [x, 列, z]..., 半寬, 貼圖]
const flick = (name, Q, w, tile, o = {}) => { const T = table(Q.map((q, i) => [i, ...q])), k = Q.length - 1, J = [.42, .62, .82, 1], C = { name, at: 0, J }; CHAINS.push({ name, stiff: o.stiff || 95, limit: .22, pts: J.map(j => { const [x, r, z] = T(j * k); return [x, Y(r), z] }) })
  put(range(0, k, k / 20).map(i => { const [x, r, z] = T(i), t = i / k, c = T(Math.max(0, i - .5)); return { p: [x, Y(r), z], n: unit([x, .25 * 40 * smooth(.5, 1, t), z - 2]), row: r, w: w * width(t, { root: .7, peak: .35, end: .52, sharp: .85 }), th: 1.5 * smooth(1.03, .6, t) + .05, skin: rowSkin([C, { ...C, at: 1 }], 0, t) } }), tile, { nF: w > 3 ? 6 : 4, cup: .22 }) }
for (const s of [1, -1]) { const S = s > 0 ? 'P' : 'Q', d = s > 0 ? 0 : 1.3
  ;[[[[39, 124, 8], [34.5, 136, 9], [32.5, 146, 10], [36, 153.5, 13], [44, 159, 16]], 5, 'wolf0'], [[[42, 124, 0], [36.5, 137, 1], [35, 147, 1.5], [40, 155, 3], [52.5 - d, 160.5 + d, 5]], 6, 'wolf1'], [[[38, 126, 12], [31.5, 138, 14], [28, 147, 15.5], [27.5, 154, 18], [30.5, 160.5 - d, 21]], 3.6, 'wolf0'],
    [[[42, 125, -10], [37, 138, -10], [36, 148, -10.5], [42, 157, -11], [51, 164 - d, -12]], 6, 'wolfH0'], [[[36, 126, -24], [32, 139, -24], [31.5, 149, -25], [36, 158, -29], [43, 164.5, -34]], 6.4, 'wolf0'], [[[24, 126, -36], [21, 139, -34], [21, 150, -34.5], [24, 159, -39], [28, 165 + d, -46]], 6.4, 'wolf1'], [[[8, 126, -42], [7.4, 139, -38], [8, 150, -38], [10, 159.5, -42.5], [11.5, 166 - d, -50]], 6.2, 'wolfH1'],
    [[[40, 128, 4], [36, 141, 5], [36.5, 150, 7], [43, 156, 10], [53, 157.5 - d, 13]], 2, 'wolf0'], [[[31, 128, -30], [27.5, 142, -29], [29, 152, -31], [36, 160, -36.5], [39, 163, -42]], 2.2, 'wolf1']].forEach(([Q, w, k], i) => flick('pony' + S + i, Q.map(([x, r, z]) => [s * x, r, z]), w, k)) }
export const hairChains = () => CHAINS

export function hair(b) {
  b.tag('hair'); cap(b)
  for (const S of SHEETS) { sheetMesh(b, { ...S, tile: T2(S.tile), line: S.back ? 0 : .9 }); if (S.back) sheetMesh(b, { ...S, cols: [...S.cols].reverse(), n: S.n >> 1, tile: T2('dark0'), line: 0, at: (c, v) => { const q = S.at(c, v); return { ...q, p: add(q.p, q.n, -1.4), n: q.n.map(x => -x) } } }) } // 內襯：從裡面看也是頭髮
  ON.forEach((L, i) => lockMesh(b, { ...L, id: 40 + i }))
}
// 貼頭那一層：只從縫裡看到
function cap(b) { sheetMesh(b, { cols: range(0, 360, 10), n: 12, tile: T2('plain0'), reps: 6, line: 0, at: (a, v) => { if (!v) return { p: [0, Y(52), 0], n: [0, 1, 0], row: 51, skin: HEAD }; const row = lerp(51.6, hem(a), v ** 1.2), { p, n } = P(a, row, -.9); return { p, n, row, skin: HEAD } } }) }
