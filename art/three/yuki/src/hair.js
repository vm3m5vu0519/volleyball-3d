import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 雪的頭髮（髮束做法在 strand.js）：分線往兩邊拱起的簾子、齊瀏海、後腦整片斜著往她左肩收、綁帶上面那團、一束低側馬尾、她右邊鬆鬆垂下的一片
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
const HEAD = [['head', 1]], hold = () => HEAD, CHAINS = [], SHEETS = [], ON = []
// 髮束貼圖放在布料圖右下角（鞋面縮窄後空出來的）
setAtlas({ w: 2048, h: 2048, box: [770, 1350, 1278, 690] })
const LILAC = { root: '#c0abee', mid: '#d6c4f6', tip: '#e3d5fc', shade: '#ab93e2', line: '#7d64b8', hi: '#fbf4ff', glow: '#ecdffd' }, PONY = { ...LILAC, tip: '#c1aaf0', fade: .5 }
export const HAIRSETS = [{ name: 'front', n: 3, ...LILAC, band: 1 }, { name: 'frontS', n: 2, ...LILAC, band: .5 }, { name: 'plain', n: 2, ...LILAC }, { name: 'half', n: 2, ...LILAC, half: 1 }, { name: 'pony', n: 2, ...PONY, band: 1 }, { name: 'ponyH', n: 2, ...PONY, half: 1 },
  { name: 'dark', n: 1, root: '#9c86ca', mid: '#b29cda', tip: '#bba6e0', shade: '#917bc3', line: '#66509b', glow: '#c1aee5' }, { name: 'under', n: 2, root: '#ad98d8', mid: '#c0ace4', tip: '#c9b8ea', shade: '#9c86cc', line: '#715ba3', glow: '#c5b3e8', flat: 1 }]
const T2 = k => { const m = k.match(/^(\D+)(\d)$/); return tileOf(HAIRSETS, m[1], +m[2]) }
const crossing = (pts, row) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }
const ringRow = x => 83.5 - 6 * smooth(12, 38, Math.abs(x))
const put = (pts, tile, o = {}) => ON.push({ pts, tile: T2(tile), nF: 6, line: 1.25, tall: 10, ...o, band: /^(front|pony\d)/.test(tile) ? o.band ?? crossing(pts, o.ring || ringRow) : null })

// ---- 齊瀏海：從分線往下散開，髮尾是平的，長短差一點點。CONV＝每一列往分線收多少；HEMX＝髮尾弧線
const CONV = table([[53, .2], [60, .38], [68, .55], [76, .69], [84, .81], [92, .91], [102, 1], [120, 1]]), HEMX = x => 103.6 + .0046 * x * x
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -40, 40), Math.min(r, 116)), Math.min(r, 126), lerp(-.8, .8, smooth(58, 80, r)) - 5.4 * smooth(84, 108, r) - 1.2 * smooth(16, 30, Math.abs(x)) + up); return { p: [p[0], Y(r), p[2]], n, row: r } }
const BC = [-33, -22, -11, 0, 11, 22, 33].map((x, i) => { const h = HEMX(x), J = [h - 22, h - 11, h]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, r).p) }); return { name: 'fringe' + i, at: x, J } })
SHEETS.push({ cols: range(-35, 35, 3.5), n: 7, tile: 'under0', reps: 2, at: (x, v) => { const r = lerp(58, 90, v); return { ...bangAt(x * CONV(r)[0], r, -.5), skin: rowSkin(BC, x, r) } } })
// 一片一片，寬窄不同，髮尾中間留一條細縫看得到皮膚。[左邊, 右邊, 比弧線長多少, 高低, 貼圖]
for (const [a, c, len, up, k] of [[-36.5, -22.4, .7, .8, 'frontS0'], [-21.8, -12.4, -.3, .1, 'frontS0'], [-11.8, 7.4, .2, .7, 'front0'], [8, 11.6, -.4, .1, 'frontS1'], [12.2, 22.8, .3, .7, 'front1'], [23.4, 36.5, .6, .1, 'frontS1']]) {
  const x0 = (a + c) / 2, w = (c - a) / 2, tip = HEMX(x0) + len
  put(range(0, 1, 1 / 16).map(v => { const r = lerp(54.4, tip, v ** .92), q = bangAt(x0 * CONV(r)[0], r, up * smooth(0, .25, v)); return { ...q, w: (w + 1.1 * smooth(1, .72, v) - .12 - .45 * smooth(.72, 1, v)) * CONV(r)[0] * lerp(.8, 1, smooth(0, .4, v)), th: lerp(.4, 1.3, smooth(0, .4, v)) * lerp(1, .8, smooth(.85, 1, v)), skin: rowSkin(BC, x0, r) } }), k, { nF: w > 6 ? 8 : 4, span: w < 3 ? [.3, .72] : [0, 1], cup: .06 + .009 * w, blunt: { x0, tip, tilt: 0 }, tall: 14, line: .8 }) }

const fan = (G, S) => { const pt = q => q.length === 2 ? (p => [p[0], FLOOR - p[1], p[2]])(P(q[0], q[1], 1).p) : q, L = G.map(([u, ...Q]) => [u, ...Q.flatMap(pt)]), N = G[0].length - 1, U = table(L)
  const at0 = (u, t) => { const q = U(clamp(u)), T = clamp(t, 0, N - 1), i = Math.min(N - 2, Math.floor(T)), f = T - i, g = k => { if (k < 0) { const a = g(0), b = g(1); return a.map((v, m) => 2 * v - b[m]) } if (k > N - 1) { const a = g(N - 1), b = g(N - 2); return a.map((v, m) => 2 * v - b[m]) } return q.slice(k * 3, k * 3 + 3) }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), p = [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); return [p[0], Y(p[1]), p[2]] }
  const snap = (u, t) => { const p = at0(u, t); if (t > S) return p; const l = level(p); return l < 1.03 ? [p[0] * (1.03 / l) ** .5, p[1], p[2] * (1.03 / l) ** .5] : p }
  const gU = 40, gT = 96, H = range(0, 1, 1 / gU).map(u => range(0, N - 1, (N - 1) / gT).map(t => snap(u, t))); for (let k = 0; k < 3; k++) for (const c of H) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, q) => (c[i - 1][q] + 2 * v + c[i + 1][q]) / 4)
  const pos = (u, t) => { const f = clamp(u) * gU, g = clamp(t, 0, N - 1) / (N - 1) * gT, i = Math.min(gU - 1, Math.floor(f)), j = Math.min(gT - 1, Math.floor(g)); return mixv(mixv(H[i][j], H[i + 1][j], f - i), mixv(H[i][j + 1], H[i + 1][j + 1], f - i), g - j) }
  return { end: N - 1, at: (u, t, up = 0) => { const p = pos(u, t), a = add(pos(Math.min(1, u + .03), t), pos(Math.max(0, u - .03), t), -1), d = add(pos(u, Math.min(N - 1, t + .12)), pos(u, Math.max(0, t - .12)), -1); let n = unit(cross(a, d)); const o = [p[0] * .9, (p[1] - Y(120)) * .5, p[2] + 6]; if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); n = unit(mixv(unit(o), n, smooth(.1, .9, t))); return { p: add(p, n, up), n, row: FLOOR - p[1] } }, gap: (u, t, d) => Math.hypot(...add(pos(clamp(u + d / 2), t), pos(clamp(u - d / 2), t), -1)) / (clamp(u + d / 2) - clamp(u - d / 2)) * d } }
// 沿著導線走的一束：u 橫向、t 縱向、w 半寬（直接給尺寸）、o.prof 寬度的樣子
const run = (F, m, u0, u1, w, up, t0, t1, skin, tile, o = {}) => put(range(0, 1, 1 / (o.n || 22)).map(v => { const t = lerp(t0, t1, v), u = lerp(u0, u1, smooth(0, 1, v)) + (o.wav || 0) * Math.sin(v * 5 + u0 * 9), q = F.at(u, t, lerp(1.6, up, smooth(0, .14, v)) * (o.sink ? smooth(1, .8, v) : 1) - (o.dive || 0) * smooth(.74, 1, v) + (o.bump || 0) * smooth(0, .09, v) * smooth(.5, .2, v)); if (m < 0) { q.p[0] *= -1; q.n[0] *= -1 }
  return { ...q, w: (o.fit ? Math.min(w, F.gap(u, t, o.fit) / 2) : w) * width(v, { root: .16, peak: .35, end: .55, sharp: .85, ...o.prof }), th: lerp(.4, o.th || 1.9, smooth(0, .3, v)) * smooth(1.03, .8, v) + .05, skin: skin(u, t) } }), tile, o)

// ---- 前面的簾子：分線往兩邊拱起、落下來蓋住瀏海兩端，過了眼尾往臉頰裡收
const GF = fan([
  [0, [-1.6, 53.4, 16.5], [ang(9, 56.5), 56.5], [ang(19.5, 66), 66], [ang(27, 82), 82], [ang(30.6, 98), 98], [31, 110, 23], [29.4, 122, 22.5], [21.5, 136, 26.5]],
  [.5, [-1.6, 52.8, 12.5], [405, 56], [418, 65], [429, 81], [440, 95], [42, 107, 3], [41.4, 117, -2], [38, 129, -3]],
  [1, [-1.6, 52.4, 8], [426, 55.5], [441, 64.5], [456, 80], [469, 93], [43.5, 104, -18], [45.5, 115, -24], [46.5, 127, -22]]], 4)
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', J = [4.2, 5.1, 6, 7], C = [.1, .5, .9].map((u, i) => { CHAINS.push({ name: 'lock' + S + i, stiff: 170, limit: .12, pts: J.map(t => { const p = GF.at(u, t).p; return [s * p[0], p[1], p[2]] }) }); return { name: 'lock' + S + i, at: u, J } }), sk = (u, t) => rowSkin(C, u, t), E = [[0, 5.4], [.2, 5.2], [.4, 4.4], [.6, 4], [.8, 3.8], [1, 3.8]]
  SHEETS.push({ back: 1, flip: s < 0, tile: 'under1', cols: range(.03, .97, .094), n: 12, at: (u, v) => { const t = lerp(.05, across(E, u), v), q = GF.at(u, t, 1.6 * smooth(0, .2, v) + 1.6 * smooth(0, .09, v) * smooth(.5, .2, v) - 1.2 * smooth(.7, 1, v)); return { ...q, p: [s * q.p[0], q.p[1], q.p[2]], n: [s * q.n[0], q.n[1], q.n[2]], skin: sk(u, t) } } })
  // 一大片（前緣就是導線 0）、往耳後帶的一片、拱下面的陰影、一根細尾
  const arch = { bump: 2.4, n: 26 }
  run(GF, s, .05, .03, 4.6, 1.5, .06, 5.6, sk, 'dark0', { ...arch, bump: 1.4, nF: 4, th: .8, prof: { root: .5, peak: .15, end: .5 } })
  run(GF, s, .7, .92, 99, 2.2, .02, 6.6, sk, 'frontS0', { ...arch, tall: 14, fit: .78, nF: 8, dive: 4.4, prof: { root: .9, peak: .2, end: .66, sharp: .6 } })
  run(GF, s, .46, .2, 99, 2.9, .02, 6.5, sk, 'frontS1', { ...arch, tall: 14, fit: .36, nF: 6, prof: { root: .9, peak: .2, end: .5, sharp: .8 } })
  run(GF, s, .23, s > 0 ? .08 : .11, 99, 3.8, .02, s > 0 ? 6.95 : 6.6, sk, s > 0 ? 'front2' : 'frontS1', { ...arch, fit: .46, nF: 8, cup: .16, th: 2, tall: 14, prof: { root: .9, peak: .2, end: .45, sharp: .85 } })
  // 耳朵前面的一束：蓋住鬢角那塊直邊的皮膚，髮尾落在耳朵前緣
  run(GF, s, .56, .42, 99, 1.8, .5, 6.75, sk, 'plain0', { n: 22, fit: .46, nF: 6, cup: .12, tall: 12, prof: { root: .7, peak: .3, end: .55, sharp: .8 } })
  run(GF, s, .4, .16, 2, 5, 1.6, s > 0 ? 6.3 : 6.7, sk, 'plain1', { n: 18, nF: 4, prof: { root: .15, peak: .5, end: .55 } }) }

// ---- 收到左肩的那一大片：從分線斜著往她左下方走，後面和右後方繞過脖子後面，全部集中到綁的地方
const K = [31, 161, 17]   // 綁的位置 [x, 列, z]
const GA = fan([
  [0, [-1.2, 52, 9], [52, 56], [80, 76], [104, 97], [42, 111, -20], [41.5, 124, -14], [40, 138, -2], [36, 151, 11.5], [32.4, 159.5, 21.5]],
  [.14, [-1.2, 52, 6], [66, 56], [88, 76], [108, 98], [45, 113, -23], [51, 127, -20.5], [53.6, 141, -9], [46.5, 153, 9], [35.6, 160, 20]],
  [.3, [-1.2, 51.9, 2], [90, 56], [102, 76], [117, 100], [44, 117, -29], [51.5, 133, -27.5], [54, 147, -14], [45.5, 156.5, 4], [36.8, 161, 17.5]],
  [.47, [-1.2, 51.8, -4], [128, 56], [132, 76], [133, 101], [38, 120, -38], [46, 136.5, -35.5], [49.5, 151, -21], [42.5, 159, 0], [36, 162.5, 14.5]],
  [.64, [-1.2, 51.7, -9], [166, 56], [162, 76], [152, 101], [23, 123, -47], [33, 140, -41], [40.5, 154, -27], [38, 161.5, -5], [33, 163.5, 12.5]],
  [.82, [-1, 51.7, -9], [210, 56], [198, 76], [182, 101], [0, 121, -50.5], [13, 138, -46], [27, 153.5, -32], [32.5, 162.5, -9.5], [29, 163.5, 13]],
  [1, [-.6, 51.7, -5], [250, 56], [240, 76], [220, 101], [-30, 118, -42.5], [-20, 131, -44.5], [4, 148, -39], [24, 160.5, -16], [27, 162.5, 15.5]]], 3)
SHEETS.push({ back: 1, cols: range(0, 1, 1 / 22), n: 20, tile: 'under1', reps: 4, at: (u, v) => ({ ...GA.at(u, .1 + 7.9 * v, .2), skin: HEAD }) })
// 五大片蓋滿，寬度照導線走，越靠近綁帶越窄；上面只疊兩片中的和兩根細的
const back = { sink: 1, n: 32, th: 2.6, tall: 14, prof: { root: 1, peak: .1, end: .97, sharp: .3 } }
for (const [u0, u1, k, up, t] of [[.05, .05, .2, .8, 'plain0'], [.2, .2, .24, 3, 'plain1'], [.37, .36, .3, .8, 'plain0'], [.55, .53, .32, 3.2, 'plain1'], [.74, .71, .34, .8, 'plain0'], [.92, .9, .3, 1.8, 'plain1']]) run(GA, 1, u0, u1, 99, up, .02, 8, hold, t, { ...back, fit: k, nF: 8, cup: .14, span: [.09, .97] })
for (const [u0, u1, k, up, t0, t1, t] of [[.12, .12, .05, 4.6, 1.4, 7.8, 'plain0'],  [.97, .93, .2, 4.4, .05, 8, 'plain0'], [.3, .29, .1, 4.8, .1, 8, 'plain0'], [.6, .57, .1, 5, .1, 8, 'plain1'], [.745, .72, .15, 5.4, .06, 8, 'plain1'], [.47, .45, .035, 5, 1.4, 7.8, 'plain0'], [.83, .8, .045, 4.8, 1.4, 7.8, 'plain0']]) run(GA, 1, u0, u1, 99, up, t0, t1, hold, t, { ...back, fit: k, nF: k > .08 ? 6 : 4, th: 1.5, prof: { root: .3, peak: .4, end: .9, sharp: .5 } })
// 從前面看得到的內側
for (const [u, w, t0, t1] of [[.55, 7, 3.4, 7.6], [.72, 8, 3.2, 7.8], [.9, 8, 3.3, 7.6]]) run(GA, 1, u, u - .03, w, -2.2, t0, t1, hold, 'dark0', { th: 1, n: 10, nF: 4 })

// ---- 她右邊鬆鬆垂下來的一片：耳朵後面落到肩膀上，髮尾往裡收
const GR = fan([
  [0, [1.2, 52, 9], [-50, 56], [-76, 76], [-101, 98], [-42, 112, -18], [-48, 127, -17.5], [-49, 141, -14], [-45, 154, -11], [-36, 164.5, -10]],
  [.5, [1.2, 51.8, 3], [-84, 56], [-100, 76], [-114, 101], [-44, 117, -29], [-48, 132, -31], [-45.5, 146, -30], [-37, 158, -28], [-24, 167, -24]],
  [1, [1.2, 51.8, -3], [-114, 56], [-122, 76], [-138, 101], [-33, 120, -42], [-34, 134, -43.5], [-29, 148, -42], [-18, 159, -37], [-5, 165, -31]]], 3)
const JR = [3.4, 4.5, 5.7, 6.8, 8], RC = [.08, .36, .64, .92].map((u, i) => { CHAINS.push({ name: 'lockR' + i, stiff: 95, limit: .2, pts: JR.map(t => GR.at(u, t).p) }); return { name: 'lockR' + i, at: u, J: JR } }), RT = [[0, 4.6], [.15, 5.4], [.3, 5.6], [.5, 5.8], [.7, 5.6], [.85, 5.8], [1, 5.4]], rs = (u, t) => rowSkin(RC, u, t)
SHEETS.push({ back: 1, flip: true, cols: range(0, 1, 1 / 12), n: 18, tile: 'under1', reps: 2, at: (u, v) => { const t = lerp(.1, across(RT, u), v); return { ...GR.at(u, t, .2 - 1 * smooth(.8, 1, v)), skin: rs(u, t) } } })
const loosen = { n: 26, th: 2.3, ring: () => 80, tall: 13, prof: { root: 1, peak: .1, end: .64, sharp: .75 } }
for (const [u0, u1, k, up, t1, t] of [[.17, .2, .42, 3, 7.9, 'plain1'], [.55, .55, .46, .8, 8, 'plain0'], [.87, .84, .36, 3, 7.7, 'plain0']]) run(GR, 1, u0, u1, 99, up, .03, t1, rs, t, { ...loosen, fit: k, nF: 8, cup: .14, span: [.09, .97] })
for (const [u0, u1, k, up, t0, t1, t] of [[.36, .38, .2, 4.6, .1, 7.9, 'plain0'], [.7, .68, .05, 4.8, 1.6, 7.8, 'plain1']]) run(GR, 1, u0, u1, 99, up, t0, t1, rs, t, { ...loosen, fit: k, nF: k > .1 ? 6 : 4, th: 1.5, prof: { root: .3, peak: .4, end: .6, sharp: .7 } })
// 她右邊那片和後腦中間的內層：從後面看不會看到空的
SHEETS.push({ back: 1, cols: range(0, 1, 1 / 8), n: 10, tile: 'under1', at: (c, v) => { const t = lerp(2.4, 6.3, v), A = GA.at(.94, t, -.4), B = GR.at(.86, t, -.4), o = { head: 1 - c }; for (const [n, w] of rs(.86, t)) o[n] = (o[n] || 0) + w * c; return { p: add(add(mixv(A.p, B.p, c), [0, -1, 0], 9 * Math.sin(Math.PI * c) * v * v), unit(mixv(A.n, B.n, c)), -1.5 * v), n: unit(mixv(A.n, B.n, c)), row: A.row, skin: Object.entries(o) } } })
for (const [u, w, t1, k] of [[.16, 10, 7, 'dark0'], [.46, 11, 7.3, 'dark0'], [.8, 11, 7.1, 'dark0']]) run(GR, 1, u, u, w, -1.4, 3, t1, rs, k, { n: 12, th: 1, nF: 4, prof: { root: .5, peak: .3, end: .5 } })

// ---- 鬆出來的細束
const loose = (name, Q, w, bones, tile, o = {}) => { const T = table(Q.map((q, i) => [i, ...q])), k = Q.length - 1, J = range(o.root ?? .3, 1, (1 - (o.root ?? .3)) / bones), C = { name, at: 0, J }; CHAINS.push({ name, stiff: o.stiff || 100, limit: o.limit || .2, pts: J.map(j => { const [x, r, z] = T(j * k); return [x, Y(r), z] }) })
  put(range(0, k, k / 18).map(i => { const [x, r, z] = T(i), t = i / k; return { p: [x, Y(r), z], n: unit([x, .1, z]), row: r, w: w * width(t, { root: .15, peak: .45, end: .5 }), th: 1 * smooth(1.03, .6, t) + .05, skin: rowSkin([C, { ...C, at: 1 }], 0, t) } }), tile, { nF: 4 }) }
const scalp = (a, r, up = 3) => { const p = P(a, r, up).p; return [p[0], FLOOR - p[1], p[2]] }
loose('lockC0', [scalp(108, 88), scalp(112, 104), [48, 122, -24], [53.5, 138, -11], [54.5, 152, -4], [50, 163, 5], [43, 169.5, 11]], 2.8, 4, 'plain0')
loose('lockR4', [scalp(-92, 84, 1), scalp(-102, 100, 3.6), [-46.5, 115, -18], [-51, 130, -14], [-51, 144, -8], [-46, 156, -1], [-37, 164, 5]], 2.8, 4, 'plain1')

// ---- 低側馬尾：前七成是一束，最後才分開；整束一起往前彎再往她右邊收成一個尖
const SP = table([[0, 31.6, 165, 20.5], [.08, 33.4, 175, 28.5], [.18, 36.4, 189, 35.5], [.3, 39.4, 203, 40], [.44, 41.6, 221, 43], [.6, 41, 242, 43.4], [.78, 36.4, 265, 42.4], [.9, 30.6, 280, 41.6], [1, 23, 291, 41]]), GW = table([[0, 6, 5.4], [.04, 7.6, 6.4], [.09, 11, 8.4], [.16, 14, 9.6], [.28, 15.8, 10], [.48, 13.4, 8.6], [.7, 8.6, 6], [.88, 4, 3], [1, 1.6, 1.4]])
const tail = (t, a, k = 1) => { const c = SP(t), e = SP(Math.min(1, t + .02)), f = SP(Math.max(0, t - .02)), d = unit([e[0] - f[0], f[1] - e[1], e[2] - f[2]]), sx = unit(cross([0, 0, 1], d)), X = sx[0] < 0 ? sx.map(v => -v) : sx, z0 = cross(X, d), Z = z0[2] < 0 ? z0.map(v => -v) : z0, [w, h] = GW(t), ca = Math.cos(a), sa = Math.sin(a); return { p: [0, 1, 2].map(i => [c[0], Y(c[1]), c[2]][i] + X[i] * sa * w * k + Z[i] * ca * h * k), n: unit([0, 1, 2].map(i => X[i] * sa * h + Z[i] * ca * w)), row: c[1] } }
const PJ = range(.04, 1, .12)
// [角度（0 朝前）, 半寬, 離中心, 走到哪裡, 髮尾往旁邊帶多少, 貼圖]
for (const [i, [a0, w0, k, end, out, tile]] of [[3.2, 12, .72, .9, 0, 'dark0'], [1.8, 11, .86, .86, 5, 'pony1'], [-1.5, 11, .86, .78, -6, 'ponyH1'], [-.7, 10.5, .94, .9, -3, 'plain0'], [.95, 9.6, .95, .95, 3.4, 'plain1'], [.16, 11, 1.04, 1, 0, 'pony0'], [0, 9, .2, .9, 0, 'under0'], [.6, 2.6, 1.14, .84, 9, 'plain1']].entries()) {
  const at = t => { const T = t * end, q = tail(T, a0 - .35 * T, k); return { p: add(q.p, [1, 0, .2], 2.4 * Math.sin(T * 7) * smooth(.15, .6, T) + out * smooth(.46, 1, t) ** 1.5), n: q.n, row: q.row, t } }, name = 'pony' + i, C = { name, at: 0, J: PJ }, sk = t => rowSkin([C, { ...C, at: 1 }], 0, t)
  CHAINS.push({ name, stiff: 62, limit: .3, pts: PJ.map(t => at(t).p) })
  put(range(0, 1, 1 / 28).map(t => ({ ...at(t), w: w0 * lerp(.24, 1, clamp(GW(t * end)[0] / 15)) * width(t, { root: .55, peak: .24, end: .56, sharp: .85 }), th: lerp(1.2, w0 > 5 ? 3 : 1.4, smooth(0, .2, t)) * smooth(1.03, .65, t) + .05, skin: sk(t) })), tile, { nF: w0 > 5 ? 6 : 4, cup: .28, band: .24, tall: 24 }) }
export const hairChains = () => CHAINS

export function hair(b) {
  b.tag('hair'); cap(b)
  for (const S of SHEETS) { sheetMesh(b, { ...S, tile: T2(S.tile), line: .9 }); if (S.back) sheetMesh(b, { ...S, cols: [...S.cols].reverse(), n: S.n >> 1, tile: T2('half1'), line: 0, at: (c, v) => { const q = S.at(c, v); return { ...q, p: add(q.p, q.n, -1.6), n: q.n.map(x => -x) } } }) } // 內襯：從裡面看也是頭髮
  ON.forEach((L, i) => { const g = b.p.length / 3; lockMesh(b, { ...L, id: 40 + i }); if (L.blunt) flat(b, g, L) })
  // 眉毛：立繪是從瀏海透出來的，所以做成貼在瀏海表面的一筆，七成跟眉骨走（表情會動）、三成跟瀏海晃
  b.tag('hair')
  { const Q = table([[0, 9.5, 92.6, .12], [.2, 15, 91.2, .5], [.5, 23.5, 91.4, .5], [.78, 31, 94, .36], [1, 34.4, 96, .06]]), W = [[13, 'browIn'], [23, 'browMid'], [33, 'browOut']]
    for (const m of [-1, 1]) b.strand({ id: 0, mat: 'brow', nA: 5, line: 0, calm: .9, pts: range(0, 1, 1 / 14).map(t => { const [x, r, w] = Q(t), q = bangAt(m * x, r, 1.7 + .95 * smooth(0, .25, t) * smooth(1, .8, t)), i = x < 23 ? 0 : 1, k = clamp((x - W[i][0]) / (W[i + 1][0] - W[i][0])), S = m > 0 ? 'L' : 'R'
      return { ...q, w, th: .16, bones: [[W[i][1] + S, .7 * (1 - k)], [W[i + 1][1] + S, .7 * k], ...rowSkin(BC, m * x, r).map(([n, v]) => [n, v * .3])] } }), skin: q => q.bones }) }
  // 綁馬尾的黑色布帶：繞三圈，斜斜的
  b.tag('band')
  const c0 = [K[0] + .2, Y(158.8), 16.6], d = unit([.12, -.82, .56]), X = unit(cross(d, [0, 0, 1])), Z = cross(X, d), rad = table([[0, 6.4], [.07, 7.5], [.2, 7.7], [.25, 7.1], [.31, 8.2], [.6, 8.3], [.66, 7.4], [.72, 7.9], [.94, 7.6], [1, 6.2]])
  b.loft({ ts: [0, .07, .2, .25, .31, .45, .6, .66, .72, .94, 1], nA: 24, caps: [true, true], bands: [[-1, 'black']], line: 1, skin: () => HEAD, point: (t, u) => { const a = u * 6.283, R = rad(t)[0], s = 11.5 * t + (.7 + .5 * t) * Math.sin(a + 2.4 * t); return [0, 1, 2].map(i => c0[i] + d[i] * s + X[i] * Math.cos(a) * R + Z[i] * Math.sin(a) * R * .92) } })
  for (const t of [.25, .66]) b.strand({ id: 0, mat: 'seam', nA: 3, line: 0, calm: .9, skin: () => HEAD, pts: range(0, 1, 1 / 15).map(u => { const a = u * 6.283, R = rad(t)[0] + .15, s = 11.5 * t + (.7 + .5 * t) * Math.sin(a + 2.4 * t), o = [0, 1, 2].map(i => X[i] * Math.cos(a) + Z[i] * Math.sin(a) * .92); return { p: o.map((v, i) => c0[i] + d[i] * s + v * R), n: o, w: .4, th: .25, row: 0 } }) })
}
// 平的髮尾：下緣順著瀏海那條弧線，一束裡面也有一點長短，再把尾端封起來
function flat(b, g, { pts, nF, blunt: { x0, tip, tilt } }) { const m = pts.length - 1, n = nF + 2, r0 = FLOOR - pts[0].p[1]
  for (let i = 0; i <= m; i++) { const k = smooth(.55, 1, i / m); if (k) for (let j = 0; j < n; j++) { const v = (g + i * n + j) * 3, x = b.p[v]; b.p[v + 1] -= k * (HEMX(x) - HEMX(x0) + tilt * (x - x0) + .25 * Math.sin(x * .55 + x0)) } }
  const e = g + m * n, c = (nF >> 1) + 1, F = range(0, nF, 1).map(j => e + (j < c ? j : j + 1)), kb = e + c; for (let j = 0; j < nF; j++) b.ix.push(kb, F[j], F[j + 1]) }
// 貼頭那一層：只從縫裡看到
function cap(b) { sheetMesh(b, { cols: range(0, 360, 10), n: 12, tile: T2('under0'), reps: 6, line: .8, at: (a, v) => { if (!v) return { p: [0, Y(52), 0], n: [0, 1, 0], row: 51, skin: HEAD }; const row = lerp(51.6, hem(a), v ** 1.2), { p, n } = P(a, row, -.9); return { p, n, row, skin: HEAD } } }) }
