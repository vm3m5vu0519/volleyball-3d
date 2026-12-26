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
const HEM = [[0, 84], [20, 86], [38, 93], [55, 101], [70, 106], [84, 108], [96, 111], [116, 117], [140, 120], [180, 122], [220, 120], [244, 117], [264, 111], [276, 108], [290, 106], [305, 101], [322, 93], [340, 86], [360, 84]], hem = a => across(HEM, a)
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const HEAD = [['head', 1]], CHAINS = [], SHEETS = [], ON = []
// 髮束貼圖放在布料圖右下角（鞋面縮窄後空出來的）
setAtlas({ w: 2048, h: 2048, box: [770, 1350, 1278, 690] })
const BROWN = { root: '#5b3f39', mid: '#76554b', tip: '#8d6557', shade: '#4a322e', line: '#2e1d1c', hi: '#f3d3bf', glow: '#a07a69' }, WOLF = { ...BROWN, root: '#6a4a41', tip: '#9a7060', fade: .4 }
export const HAIRSETS = [{ name: 'front', n: 3, ...BROWN, band: 1 }, { name: 'frontS', n: 2, ...BROWN, band: .5 }, { name: 'plain', n: 2, ...BROWN }, { name: 'half', n: 2, ...BROWN, half: 1 }, { name: 'wolf', n: 2, ...WOLF }, { name: 'wolfH', n: 2, ...WOLF, half: 1 },
  { name: 'dark', n: 1, root: '#3a2624', mid: '#4a332f', tip: '#543a35', shade: '#33201f', line: '#1f1312', glow: '#5e443d' }, { name: 'under', n: 2, root: '#453029', mid: '#543b34', tip: '#5d4239', shade: '#3a2624', line: '#241716', glow: '#5f463d', flat: 1 }]
const T2 = k => { const m = k.match(/^(\D+)(\d)$/); return tileOf(HAIRSETS, m[1], +m[2]) }
const crossing = (pts, row) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }
// 立繪的亮圈：中間低、兩側高
const ringRow = x => 78.5 - 9 * smooth(8, 40, Math.abs(x))
const put = (pts, tile, o = {}) => ON.push({ pts, tile: T2(tile), nF: 6, line: 1.25, tall: 9, ...o, band: /^front/.test(tile) ? o.band ?? crossing(pts, o.ring || ringRow) : null })
const fan = (G, S) => { const pt = q => q.length === 2 ? (p => [p[0], FLOOR - p[1], p[2]])(P(q[0], q[1], 1).p) : q, L = G.map(([u, ...Q]) => [u, ...Q.flatMap(pt)]), N = G[0].length - 1, U = table(L)
  const at0 = (u, t) => { const q = U(clamp(u)), T = clamp(t, 0, N - 1), i = Math.min(N - 2, Math.floor(T)), f = T - i, g = k => { if (k < 0) { const a = g(0), b = g(1); return a.map((v, m) => 2 * v - b[m]) } if (k > N - 1) { const a = g(N - 1), b = g(N - 2); return a.map((v, m) => 2 * v - b[m]) } return q.slice(k * 3, k * 3 + 3) }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), p = [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); return [p[0], Y(p[1]), p[2]] }
  const snap = (u, t) => { const p = at0(u, t); if (t > S) return p; const l = level(p); return l < 1.03 ? [p[0] * (1.03 / l) ** .5, p[1], p[2] * (1.03 / l) ** .5] : p }
  const gU = 40, gT = 96, H = range(0, 1, 1 / gU).map(u => range(0, N - 1, (N - 1) / gT).map(t => snap(u, t))); for (let k = 0; k < 3; k++) for (const c of H) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, q) => (c[i - 1][q] + 2 * v + c[i + 1][q]) / 4)
  const pos = (u, t) => { const f = clamp(u) * gU, g = clamp(t, 0, N - 1) / (N - 1) * gT, i = Math.min(gU - 1, Math.floor(f)), j = Math.min(gT - 1, Math.floor(g)); return mixv(mixv(H[i][j], H[i + 1][j], f - i), mixv(H[i][j + 1], H[i + 1][j + 1], f - i), g - j) }
  return { end: N - 1, at: (u, t, up = 0) => { const p = pos(u, t), a = add(pos(Math.min(1, u + .03), t), pos(Math.max(0, u - .03), t), -1), d = add(pos(u, Math.min(N - 1, t + .12)), pos(u, Math.max(0, t - .12)), -1); let n = unit(cross(a, d)); const o = [p[0] * .9, (p[1] - Y(120)) * .5, p[2] + 6]; if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); n = unit(mixv(unit(o), n, smooth(.1, .9, t))); return { p: add(p, n, up), n, row: FLOOR - p[1] } }, gap: (u, t, d) => Math.hypot(...add(pos(clamp(u + d / 2), t), pos(clamp(u - d / 2), t), -1)) / (clamp(u + d / 2) - clamp(u - d / 2)) * d } }
const run = (F, m, u0, u1, w, up, t0, t1, skin, tile, o = {}) => put(range(0, 1, 1 / (o.n || 22)).map(v => { const t = lerp(t0, t1, v), u = lerp(u0, u1, smooth(0, 1, v)) + (o.wav || 0) * Math.sin(v * 5 + u0 * 9), q = F.at(u, t, lerp(1.6, up, smooth(0, .14, v)) - (o.dive || 0) * smooth(.74, 1, v) + (o.bump || 0) * smooth(0, .09, v) * smooth(.5, .2, v)); if (m < 0) { q.p[0] *= -1; q.n[0] *= -1 }
  return { ...q, w: (o.fit ? Math.min(w, F.gap(u, t, o.fit) / 2) : w) * width(v, { root: .16, peak: .35, end: .55, sharp: .85, ...o.prof }), th: lerp(.4, o.th || 1.9, smooth(0, .3, v)) * smooth(1.03, .8, v) + .05, skin: skin(u, t) } }), tile, o)

// ---- 瀏海：從分線往她左邊撥，她右邊露出一塊額頭（立繪正面的三角形）
const BF = fan([
  [0, [-1.2, 53.6, 16.5], [ang(-8, 59), 59], [ang(-13.5, 69), 69], [ang(-15.6, 81), 81], [ang(-12.6, 96), 96], [ang(-4, 110), 110]],
  [.3, [-.4, 53.4, 17], [ang(-3, 59), 59], [ang(-5.6, 70), 70], [ang(-5, 84), 84], [ang(1.4, 99), 99], [ang(11, 114), 114]],
  [.65, [.4, 53.4, 17], [ang(4, 59), 59], [ang(7.4, 70), 70], [ang(11, 84), 84], [ang(17.4, 99), 99], [ang(25, 111.5), 111.5]],
  [1, [1.2, 53.6, 16.5], [ang(10, 58.5), 58.5], [ang(18.6, 69), 69], [ang(25, 82), 82], [ang(30, 98), 98], [ang(33.6, 111), 111]]], 5)
{ const J = [2.6, 3.8, 5], C = [.08, .36, .64, .92].map((u, i) => { CHAINS.push({ name: 'wispF' + i, stiff: 170, limit: .13, pts: J.map(t => BF.at(u, t).p) }); return { name: 'wispF' + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t)
  SHEETS.push({ tile: 'under0', reps: 2, cols: range(.05, .97, .092), n: 9, at: (u, v) => { const t = lerp(.2, 4.1 - .5 * Math.abs(u - .5), v); return { ...BF.at(u, t, .3), skin: sk(u, t) } } })
  const bang = { n: 20, th: 1.6, prof: { root: .5, peak: .3, end: .72, sharp: .62 } }
  for (const [u0, u1, w, up, t1, k, fit] of [[.93, .9, 12, 1.3, 4.9, 'front1', .34], [.62, .66, 13, 2, 4.95, 'front0', .42], [.26, .34, 13, 2.6, 4.95, 'front2', .46], [.05, .09, 8, 1.7, 4.8, 'frontS0', .24]]) run(BF, 1, u0, u1, w, up, .03, t1, sk, k, { ...bang, fit, nF: 8, cup: .16, tall: 11 })
  for (const [u0, u1, w, up, t1, k] of [[.45, .5, 2, 3.2, 4.98, 'plain1'], [.02, -.02, 1.6, 2.2, 4.4, 'plain1'], [.8, .79, 1.8, 2.8, 4.9, 'plain0']]) run(BF, 1, u0, u1, w, up, 1.2, t1, sk, k, { n: 16, nF: 4, prof: { root: .15, peak: .45, end: .5 } }) }

// ---- 兩側的簾子：分線往兩邊拱起，過了眼尾往臉頰裡收成尖
const GF = fan([
  [0, [-.6, 53.2, 16.5], [ang(9, 56.5), 56.5], [ang(18, 66), 66], [ang(25.6, 82), 82], [ang(29.6, 98), 98], [30.4, 111, 23.5], [27, 122, 26.5], [17, 132, 30.5]],
  [.5, [-.6, 52.6, 12.5], [405, 56], [418, 65], [429, 81], [440, 95], [42.5, 109, 4], [43, 121, 2], [39, 133, 5]],
  [1, [-.6, 52.2, 8], [426, 55.5], [441, 64.5], [456, 80], [469, 93], [45.5, 108, -15], [48, 121, -17], [45.5, 134, -14]]], 4)
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', J = [4.2, 5.1, 6, 7], C = [.1, .5, .9].map((u, i) => { CHAINS.push({ name: 'wisp' + S + i, stiff: 150, limit: .13, pts: J.map(t => { const p = GF.at(u, t).p; return [s * p[0], p[1], p[2]] }) }); return { name: 'wisp' + S + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t), E = [[0, 4.6], [.3, 5], [.6, 5.9], [1, 6.4]], arch = { bump: 2.2, n: 26 }
  SHEETS.push({ back: 1, flip: s < 0, tile: 'under1', cols: range(.03, .97, .094), n: 12, at: (u, v) => { const t = lerp(.05, across(E, u), v), q = GF.at(u, t, 1.6 * smooth(0, .2, v) - 1.2 * smooth(.7, 1, v)); return { ...q, p: [s * q.p[0], q.p[1], q.p[2]], n: [s * q.n[0], q.n[1], q.n[2]], skin: sk(u, t) } } })
  run(GF, s, .05, .03, 4.4, 1.5, .06, 5.8, sk, 'dark0', { ...arch, bump: 1.4, nF: 4, th: .8, prof: { root: .5, peak: .15, end: .4 } })
  run(GF, s, .82, .86, 99, 2.4, .02, 6.95, sk, 'front1', { ...arch, fit: .5, nF: 8, prof: { root: .9, peak: .2, end: .7, sharp: .6 } })
  run(GF, s, .5, .42, 99, 3.1, .02, 6.9, sk, 'plain1', { ...arch, fit: .42, nF: 6, prof: { root: .9, peak: .2, end: .6, sharp: .8 } })
  run(GF, s, .22, s > 0 ? .1 : .07, 99, 3.7, .02, s > 0 ? 6.8 : 7, sk, s > 0 ? 'front2' : 'front0', { ...arch, fit: .42, nF: 8, cup: .16, th: 2, prof: { root: .9, peak: .2, end: .42, sharp: .9 } })
  run(GF, s, .36, s > 0 ? .3 : .22, 1.9, 4.8, 1.6, 6.6, sk, 'plain0', { n: 18, nF: 4, prof: { root: .15, peak: .5, end: .55 } })
  run(GF, s, .66, .64, 2.2, 4.4, 1.8, 6.9, sk, 'plain1', { n: 18, nF: 4, prof: { root: .15, peak: .5, end: .55 } }) }

// ---- 鮑伯：從髮旋往下，耳朵下面最寬，髮尾往脖子裡彎
const PUFF = table([[52, 1], [66, 1.02], [81, 1.02], [100, 1.06], [116, 1.13], [128, 1.16], [137, 1.12], [144, 1], [149, .9]]), DROP = a => 1.4 * Math.sin(a * .11) // 長短差一點
const bobAt = (a, r) => { const k = PUFF(r)[0], p = at(Math.min(r, 150), a / 360, k); return [p[0], r + DROP(a) * smooth(120, 146, r), p[2]] }
const SF = fan([56, 78, 100, 124, 150, 180].map((a, i) => [i / 5, [lerp(1, 0, i / 5), 52.2, lerp(7, 1, i / 5)], bobAt(lerp(a, 180, -.05), 57), ...[69, 84, 101, 117, 130, 140, 147].map(r => bobAt(a, r))]), 4)
for (const s of [1, -1]) { const S = s > 0 ? 'C' : 'D', J = [4.4, 5.4, 6.4, 7.6], C = [.06, .36, .66, .96].map((u, i) => { CHAINS.push({ name: 'wisp' + S + i, stiff: 140, limit: .14, pts: J.map(t => { const p = SF.at(u, t).p; return [s * p[0], p[1], p[2]] }) }); return { name: 'wisp' + S + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t), bob = { n: 28, nF: 8, bump: 1.2, cup: .2, th: 2.2 }
  SHEETS.push({ back: 1, flip: s < 0, tile: 'under0', reps: 2, cols: range(0, 1, .1), n: 14, at: (u, v) => { const t = lerp(.05, 7.4, v), q = SF.at(u, t, .6 - 1.4 * smooth(.8, 1, v)); return { ...q, p: [s * q.p[0], q.p[1], q.p[2]], n: [s * q.n[0], q.n[1], q.n[2]], skin: sk(u, t) } } })
  for (const [u0, u1, up, t1, k, fit, end] of [[.9, .93, 1.6, 7.9, 'front0', .24, .7], [.7, .68, 2.5, 7.7, 'plain0', .25, .66], [.5, .52, 1.8, 7.95, 'front1', .25, .72], [.3, .28, 2.7, 7.75, 'plain1', .25, .66], [.12, .12, 2, 7.9, 'front2', .25, .7], [0, .02, 3.2, 7.6, 'plain1', .22, .64]]) run(SF, s, u0, u1, 99, up, .04, t1, sk, k, { ...bob, fit, prof: { root: .9, peak: .2, end, sharp: .62 } })
  for (const [u0, u1, w, up, t1, k] of [[.8, .84, 2.4, 3.6, 7.95, 'plain1'], [.6, .57, 2.2, 3.9, 7.6, 'plain0'], [.41, .42, 2.6, 3.6, 8, 'plain1'], [.2, .16, 2.3, 3.8, 7.7, 'plain0'], [.98, 1, 2.2, 3, 7.9, 'plain0']]) run(SF, s, u0, u1, w, up, 2.2, t1, sk, k, { n: 22, nF: 4, prof: { root: .15, peak: .5, end: .6 } }) }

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
  for (const S of SHEETS) { sheetMesh(b, { ...S, tile: T2(S.tile), line: .9 }); if (S.back) sheetMesh(b, { ...S, cols: [...S.cols].reverse(), n: S.n >> 1, tile: T2('dark0'), line: 0, at: (c, v) => { const q = S.at(c, v); return { ...q, p: add(q.p, q.n, -1.4), n: q.n.map(x => -x) } } }) } // 內襯：從裡面看也是頭髮
  ON.forEach((L, i) => lockMesh(b, { ...L, id: 40 + i }))
}
// 貼頭那一層：只從縫裡看到
function cap(b) { sheetMesh(b, { cols: range(0, 360, 10), n: 12, tile: T2('under0'), reps: 6, line: .8, at: (a, v) => { if (!v) return { p: [0, Y(52), 0], n: [0, 1, 0], row: 51, skin: HEAD }; const row = lerp(51.6, hem(a), v ** 1.2), { p, n } = P(a, row, -.9); return { p, n, row, skin: HEAD } } }) }
