import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 空的頭髮：深藍色短髮到脖子，從頭頂前面一點散開；中間一大束瀏海垂到鼻樑，兩側髮尾往外翹，裡面一層寶藍色。
// 正面照 A 字站姿圖量，側面和背面沒有參考圖，是照正面推的
const N = 2.1, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const wrap = a => ((a % 360) + 360) % 360, near = a => { const q = wrap(a); return q > 180 ? q - 360 : q }
// 貼著頭皮的一層和蓬起來的外層：[列, 半寬, 前, 後]
const VOL = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 25, 31], [64, 29, 29, 35], [70, 33.4, 33.4, 39.4], [80, 37.2, 37, 43.6], [90, 39, 38.6, 45.8], [100, 39.6, 38.8, 46.8], [110, 39.4, 38, 46.4], [120, 38.6, 36.6, 44], [130, 36.6, 35, 39], [140, 33, 32, 33], [150, 30, 29, 30]])
const OUT = table([[41, 3, 3, 3], [42.2, 8, 9, 11], [45, 13.6, 16, 20], [49, 19.6, 23, 28], [54, 25.2, 29, 35], [61.5, 31.6, 35, 42], [71, 37.4, 39.6, 47.5], [83, 42.8, 42.6, 51], [97, 46.2, 43.6, 52.5], [108, 47.4, 43, 50], [118, 47, 42, 45.5], [128, 46.2, 40.4, 39], [138, 45.4, 38.4, 33], [148, 42.4, 36.4, 29.6], [160, 39, 34, 28.5]])
const surf = (T, a, row, out = 0) => { const at = (A, r) => { const [w, f, b] = T(r), [x, z] = section(wrap(A) / 360, w, f, b, N); return [x, Y(r), z] }, p = at(a, row), d = at(a + 1, row), e = at(a - 1, row), u = at(a, row - 1), v = at(a, row + 1); let n = unit(cross(add(d, e, -1), add(u, v, -1))); if (n[0] * p[0] + n[2] * p[2] + n[1] * .01 < 0) n = n.map(q => -q); return { p: add(p, n, out), n } }
const angX = (x, row) => { const s = clamp(Math.abs(x) / OUT(row)[0], 0, .999) ** (N / 2); return Math.sign(x) * Math.asin(s) * 180 / Math.PI }
const WF = surf(OUT, 6, 47.4, .2), WB = surf(OUT, 180, 45.6, .2), whorl = a => { const k = smooth(20, 120, Math.abs(near(a))), j = hash(a, 9) - .5; return { p: add(mixv(WF.p, WB.p, k), [1, 0, .6], 3.4 * j + Math.sign(near(a)) * .8), n: [0, 1, 0] } }
// 一束的路徑：a0 根部角度、a1 髮尖角度、r1 髮尖的列；flip 髮尾往外翹多遠、curl 尖端往上勾多少、up 疊在第幾層、r0 從哪一列開始（預設從髮旋）
function path(a0, a1, r1, { flip = 0, curl = 0, up = 1, r0 = 0, bow = 0, n = 18, from = .52, hook = 0, turn: face = 0 } = {}) {
  const WHORL = whorl(a0), M = 120, C = range(0, 1, 1 / M).map(s => { const a = lerp(a0, a1, smooth(0, 1, s) * .6 + s * .4) + bow * Math.sin(Math.PI * s) + hook * smooth(.7, 1, s) ** 1.5, f = clamp((s - from) / (1 - from)), rs = lerp(r0 || 41.4, r1, r0 ? s : s ** 1.25), turn = 1.9 * f, q = surf(OUT, a, rs, up * smooth(0, .22, s) - .6 * (r0 ? 1 - smooth(0, .3, s) : 0) + flip * (1 - Math.cos(Math.min(1.571, turn * .9)) + .25 * f)), e = r0 ? 0 : 1 - smooth(0, .26, s), p = [q.p[0], q.p[1] * (1 - f) + (Y(rs) + curl * smooth(.4, 1.05, f) ** 1.8) * f, q.p[2]]
    return { p: e ? add(mixv(p, WHORL.p, e), q.n, 4 * e * (1 - e)) : p, n: unit(add(add(mixv(q.n, WHORL.n, e), [0, 1, 0], .7 * f * Math.min(1, flip / 14) * (1 - Math.abs(face))), [0, .25, 1], 2.2 * face * smooth(from - .22, from + .2, s))), a } })
  const L = [0]; for (let i = 1; i <= M; i++) L.push(L[i - 1] + Math.hypot(...add(C[i].p, C[i - 1].p, -1))); return range(0, 1, 1 / n).map(t => { let i = 0; while (i < M - 1 && L[i + 1] < t * L[M]) i++; const k = clamp((t * L[M] - L[i]) / (L[i + 1] - L[i] || 1)); return { t, a: lerp(C[i].a, C[i + 1].a, k), p: mixv(C[i].p, C[i + 1].p, k), n: unit(mixv(C[i].n, C[i + 1].n, k)) } })
}
setAtlas({ w: 2048, h: 2048, box: [768, 1168, 1280, 646] })
const NAVY = { root: '#24409a', mid: '#1f2658', tip: '#2b2a66', shade: '#11163a', line: '#080b20', hi: '#cdeaff', glow: '#2d4796' }, BLUE = { root: '#1a48c2', mid: '#2463ee', tip: '#3f8aff', shade: '#1238a0', line: '#0c2470', glow: '#4f97ff' }
export const HAIRSETS = [{ name: 'front', n: 3, ...NAVY, band: 1 }, { name: 'frontS', n: 2, ...NAVY, band: .5 }, { name: 'plain', n: 3, ...NAVY }, { name: 'half', n: 2, ...NAVY, half: 1 }, { name: 'blue', n: 2, ...BLUE }, { name: 'blueH', n: 1, ...BLUE, half: 1 }, { name: 'under', n: 1, root: '#141a42', mid: '#181e4a', tip: '#1c2252', shade: '#10153a', line: '#080b20', glow: '#1e2656', flat: 1 }, { name: 'blueU', n: 1, root: '#1238a0', mid: '#1b4cc8', tip: '#2460e0', shade: '#1238a0', line: '#0c2470', glow: '#2a66e0', flat: 1 }]
const T2 = k => tileOf(HAIRSETS, k.replace(/\d$/, ''), +k.slice(-1)), headN = p => unit([p[0] / 46, (p[1] - Y(100)) / 54, (p[2] + 4) / 48])
// ---- 骨頭：瀏海 7 串、一圈髮尾 14 串，每串兩三節
const CHAINS = [], J = [.5, .76, 1]
const side = a => { const q = Math.abs(near(a)); return smooth(40, 78, q) * lerp(1, .3, smooth(112, 165, q)) } // 兩側翹得多、後面少
const chain = (name, a, pts, stiff, limit) => { const at = t => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return mixv(pts[i].p, pts[i + 1].p, f - i) }; CHAINS.push({ name, stiff, limit, pts: J.map(at) }); return { name, at: a, J } }
const FC = range(-42, 42, 14).map((a, i) => chain('fringe' + i, a, path(a, a, 124), 190, .12)), BC = range(50, 310, 20).map((a, i) => chain('bob' + i, a, path(a, a, 146, { flip: 18 * side(a) }), 120, .3))
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const bobSkin = (a, v) => rowSkin(BC, wrap(a), v), fringeSkin = (a, v) => rowSkin(FC, near(a), v)
// 像屋瓦一樣往同一邊傾，相鄰的髮片才不會互相穿插成鋸齒
const roll = (pts, a) => { const m = pts.length - 1, Q = pts.map((q, i) => { const d = unit(add(pts[Math.min(m, i + 1)].p, pts[Math.max(0, i - 1)].p, -1)), n = unit(add(q.n, d, -(q.n[0] * d[0] + q.n[1] * d[1] + q.n[2] * d[2]))), s = cross(d, n); return n.map((v, k) => v * Math.cos(a) + s[k] * Math.sin(a)) }); pts.forEach((q, i) => { q.n = Q[i] }); return pts }
const ON = [], put = (P, w, tile, { th = 1.7, root = .1, peak = .45, end = .55, sharp = .8, skin = bobSkin, band = null, tilt = .14, v0 = 0, line = 1.2, tall = 9 } = {}) => { const pts = roll(P.map(q => ({ ...q, w: w * width(q.t, { root, peak, end, sharp }), th: lerp(.4, w > 5 ? th : .9, smooth(0, .3, q.t)) * smooth(1.02, .75, q.t) + .05, row: FLOOR - q.p[1], skin: skin(q.a, lerp(v0, 1, q.t)) })), tilt); ON.push({ pts, tile: T2(tile), nF: w > 5 ? 6 : 4, line, band: band == null ? null : crossing(pts, band), tall }) }
const crossing = (pts, row) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...add(pts[i].p, pts[i - 1].p, -1))); for (let i = 1; i < pts.length; i++) if (pts[i].row >= row && pts[i - 1].row < row) return a[i] / L; return null }
// 裡面的寶藍色：從耳朵高度開始，尖比外層低，兩側往外張
range(70, 290, 220 / 19).forEach((a, i) => put(path(a, a + Math.sign(near(a)) * -5 * (i % 2), 153 + 7 * hash(i, 5) + 4 * (side(a) < .5), { r0: 96, flip: 8 + 14 * side(a), curl: 4 + 5 * side(a), up: -2.6, from: .3, n: 14, hook: 5 * (hash(i, 2) - .5), turn: side(a) > .55 ? (Math.abs(near(a)) < 98 ? .8 : -.7) : 0 }), [9.5, 6, 8][i % 3], i % 2 ? 'blueH0' : 'blue' + (i >> 1) % 2, { root: .8, peak: .35, end: .56, sharp: .85, v0: .45, th: 1.2 }))
for (const s of [1, -1]) for (const [a, r, f, w] of [[64, 160, 3, 5.5], [78, 155, 19, 5], [96, 153, 22, 4.4]]) put(path(s * a, s * (a + (a < 90 ? 11 : 3)), r, { r0: 100, flip: f, curl: 6, up: -1.8, from: .3, n: 14, turn: f > 10 ? (a < 90 ? 1 : -.8) : 0 }), w, 'blue' + (s > 0 ? 0 : 1), { root: .8, peak: .4, end: .55, v0: .5 })
// 外層大束：[根部角度, 髮尖角度, 髮尖列, 半寬, 往外翹, 勾, 層, 貼圖]；左右不完全一樣
const SIDE = {
  1: [[60, 57, 149, 12.5, 12, 6, 1, 'plain0'], [79, 80, 158, 16, 30, 20, 1.5, 'front1'], [104, 106, 151, 13, 22, 12, 1, 'plain1'], [127, 129, 156, 16, 17, 11, 1.6, 'front2'], [152, 153, 151, 13, 14, 9, 1.1, 'plain0'],
    [69, 72, 146, 11, 27, 18, 2.8, 'plain2'], [90, 88, 128, 11, 26, 19, 3.2, 'plain0'], [116, 118, 146, 9, 23, 14, 2.9, 'plain1'], [141, 145, 158, 7, 18, 13, 2.7, 'plain2'], [80, 84, 137, 5, 23, 13, 3.6, 'plain0'], [101, 99, 157, 5, 27, 18, 3.4, 'plain1'], [133, 130, 141, 5, 16, 9, 3.6, 'plain0']],
  [-1]: [[60, 57, 150, 12.5, 12, 6, 1, 'plain1'], [80, 81, 159, 16, 31, 21, 1.5, 'front2'], [105, 107, 153, 13, 21, 11, 1, 'plain2'], [129, 131, 151, 16, 16, 10, 1.6, 'front0'], [153, 154, 157, 13, 15, 10, 1.1, 'plain1'],
    [70, 73, 141, 11, 22, 15, 2.8, 'plain0'], [92, 90, 137, 11, 25, 17, 3.2, 'plain2'], [117, 119, 155, 9, 24, 16, 2.9, 'plain0'], [142, 139, 143, 7, 15, 9, 2.7, 'plain1'], [79, 83, 150, 5, 20, 12, 3.6, 'plain2'], [100, 103, 141, 5, 25, 14, 3.6, 'plain0'], [131, 135, 160, 5, 18, 13, 3.6, 'plain2']] }
for (const s of [1, -1]) for (const [a0, a1, r, w, flip, curl, up, k] of SIDE[s]) put(path(s * a0, s * (a1 + (flip > 18 && a0 < 96 ? 9 : 0)), r, { flip: flip * (flip > 15 ? 1.16 : 1), curl, up, n: 24, hook: a0 > 110 ? 16 * (hash(a0 + (s > 0 ? 0 : 7), 4) - .5) : 0, from: flip > 13 ? .64 : .56, turn: flip > 18 ? (a0 < 98 ? 1 : -.8) : 0 }), w, k, { band: k.startsWith('front') ? 82 + 7 * hash(a0, 1) : null, end: w > 10 ? .54 : .5, peak: .48, sharp: .95, tall: 11 })
for (const [a, r, w, up, k] of [[166, 159, 12, 1.5, 'plain2'], [194, 154, 12, 1.9, 'plain0'], [179, 156, 17, 3, 'front0'], [171, 143, 5.5, 4.2, 'plain1'], [188, 160, 5, 4, 'plain2']]) put(path(a, a, r, { flip: 14, curl: 9, up, from: .64, hook: 10 * (hash(a, 4) - .5), n: 22 }), w, k, { band: k === 'front0' ? 86 : null, tall: 11, end: .54, sharp: .9, peak: .48 })
// 臉旁：貼著臉頰到下巴，尖往裡收
for (const s of [1, -1]) { const v = s > 0 ? 0 : 1
  put(path(s * 50, s * 58, 149 - v, { up: .8, flip: -1, n: 20 }), 11, 'plain' + v, { end: .55 }); put(path(s * 42, s * 53, 150 + v, { up: 2, bow: s * 2, flip: -2.5, hook: -s * 4, n: 20 }), 7.5, 'plain' + (v + 1), { end: .5 }); put(path(s * 36, s * 49, 138 - v, { up: 2.6, bow: s * 3, flip: -2, hook: -s * 7, n: 20 }), 4.6, 'plain2', { end: .45 }) }
// 瀏海：中間一大束往下收到鼻樑（尖偏她的左邊），兩側各兩束往外分開
const F = { skin: fringeSkin }, bang = (a0, x, r, o) => path(a0, angX(x, r), r, { n: 20, ...o })
put(bang(-31, -34, 130, { up: 1, bow: -3, flip: -3, hook: 4 }), 8, 'plain0', { ...F, end: .62, peak: .55 }); put(bang(31, 34.5, 129, { up: 1, bow: 3, flip: -3, hook: -4 }), 8, 'plain1', { ...F, end: .62, peak: .55 })
put(bang(-23, -27, 121, { up: 1.8, bow: -4 }), 8, 'front2', { ...F, band: 82, end: .58, peak: .5, tall: 13 }); put(bang(24, 29, 122, { up: 1.8, bow: 4 }), 8, 'front1', { ...F, band: 82, end: .58, peak: .5, tall: 13 })
put(bang(-13, 0, 121, { up: 1.4, bow: -7 }), 10, 'front1', { ...F, band: 83, end: .58, peak: .55, tall: 13 }); put(bang(14, 8, 122, { up: 1.6, bow: 5 }), 9.5, 'front2', { ...F, band: 83, end: .58, peak: .55, tall: 13 })
put(bang(-1, 5.5, 130, { up: 2.4, bow: -4, hook: 9, flip: -2 }), 11, 'front0', { ...F, band: 83, end: .5, peak: .46, sharp: 1.05, tall: 14 }); put(bang(-8, 3, 127, { up: 3.6, bow: -5 }), 3.4, 'plain2', { ...F, end: .5 }); put(bang(9, 9.5, 126, { up: 3.7, bow: 2 }), 3, 'plain0', { ...F, end: .5 })
for (const s of [1, -1]) put(path(s * 24, s * 50, s > 0 ? 112 : 108, { up: 3.4, bow: s * 9, n: 20 }), 7, s > 0 ? 'plain2' : 'plain1', { end: .4, sharp: 1, skin: s * 1 > 0 ? (a, v) => fringeSkin(Math.min(a, 42), v * .8) : (a, v) => fringeSkin(Math.max(near(a), -42), v * .8) })
// 頭頂旁飄出來的細絲
put(path(-86, -84, 124, { up: 4.6, flip: 7, n: 22 }), .9, 'plain0', { end: .5, tilt: 0 }); put(path(72, 78, 150, { up: 4, flip: 30, curl: 26, from: .6, n: 24 }), 1.3, 'plain1', { end: .5, tilt: 0 })
export const hairChains = () => CHAINS
export function hair(b) {
  b.tag('hair'); const H = [['head', 1]], HEM = table([[0, 80], [40, 87], [60, 97], [84, 109], [106, 114], [140, 130], [180, 136]]), hem = a => HEM(Math.abs(near(a)))[0]
  // 貼頭皮的一層、外層底下的襯（深藍）、更裡面的寶藍襯
  sheetMesh(b, { cols: range(0, 360, 12), n: 9, tile: T2('under0'), reps: 6, nor: headN, line: .8, at: (a, v) => { if (!v) return { p: [0, Y(51.2), 0], n: [0, 1, 0], row: 51, skin: H }; const row = lerp(51.6, hem(a), v ** 1.15), { p, n } = surf(VOL, a, row); return { p, n, row, skin: H } } })
  const lining = (P, tile, v0) => sheetMesh(b, { cols: range(0, 1, 1 / 22), n: 10, tile: T2(tile), reps: 6, nor: headN, line: .8, at: (c, v) => { const a = lerp(56, 304, c), L = P(a), f = v * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)), p = mixv(L[i].p, L[i + 1].p, f - i); return { p, n: L[i].n, row: FLOOR - p[1], skin: bobSkin(a, lerp(v0, 1, v)) } } })
  const jag = a => 5 * Math.sin(a * .31) + 4 * Math.sin(a * .53 + 1); lining(a => path(a, a, 117 + jag(a) * .8, { flip: 3 * side(a), up: -.9, n: 16 }), 'under0', 0); lining(a => path(a, a, 143 + jag(a), { r0: 96, flip: 8 * side(a), up: -4.2, from: .35, n: 12 }), 'blueU0', .45)
  sheetMesh(b, { cols: range(0, 1, 1 / 12), n: 8, tile: T2('under0'), reps: 3, nor: headN, line: .6, at: (c, v) => { const a = lerp(-52, 52, c), L = path(a, a, 93 + 13 * Math.exp(-(((a - 5) / 13) ** 2)) + 13 * smooth(33, 46, Math.abs(a)), { up: -.8, n: 16 }), f = v * 16, i = Math.min(15, Math.floor(f)), p = mixv(L[i].p, L[i + 1].p, f - i); return { p, n: L[i].n, row: FLOOR - p[1], skin: fringeSkin(a, v * .85) } } })
  ON.forEach((L, i) => lockMesh(b, { ...L, nor: headN, id: 20 + i }))
}
