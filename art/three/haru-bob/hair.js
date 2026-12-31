// 晴的短鮑伯（照 2026-12-31 的新圖改）：同事 three.js 版的 hair.js 加上瀏海、耳前髮片、頭頂小圈的修改。用 export_vrm.mjs 的 HAIR=這個檔 代換
import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
// Volume of the bob, measured on the turntable: [row, half width, front, back]
const vol = table([[51.5, 2, 2, 2], [52.3, 9, 8, 13], [54, 15.5, 14, 21], [57, 22.4, 21, 28.5], [60, 27, 26, 33.5], [64, 31.6, 31, 38.6], [70, 36.2, 36.4, 43.6], [80, 41.4, 41.8, 49], [90, 44.8, 45, 52.6], [100, 47.6, 46.6, 55], [110, 50, 46.4, 57], [120, 52, 45, 58.2], [130, 52.8, 42.8, 57.6], [140, 51.2, 40, 54], [150, 47.4, 37, 48.6], [158, 43.4, 34, 43.6], [168, 39, 31, 39]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647

// ---- one continuous sheet of hair. Its angle runs from the parting over her left (90), the back (180) and her right (270) to the fringe, which lies on top of the start
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const HEM = [[13, 78], [16, 84.5], [21, 88], [27, 92.5], [33, 97.5], [38, 102], [46, 105], [58, 107.5], [72, 109.5], [86, 111], [97, 112.5], [103, 117], [108, 124], [118, 129], [135, 127], [150, 124], [165, 122], [180, 124], [195, 122], [212, 124], [228, 124], [245, 124], [252, 121], [259, 106], [266, 121], [280, 124], [298, 125], [312, 127], [320, 126], [324, 118], [327, 109], [336, 108], [348, 107], [354, 105], [360, 102], [365, 98], [370, 92], [374, 84], [376.5, 74], [378, 64], [380, 57]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1], t = clamp((a - p[0]) / (q[0] - p[0])); return lerp(p[1], q[1], t) }
const A0 = HEM[0][0], A1 = HEM[HEM.length - 1][0]
const lift = (a, row) => (2.2 * smooth(318, 340, a) - 2.2) * smooth(51.5, 57, row)
// on her left the hair is combed close to the skull and tucked behind the ear
const tuck = (a, row) => 1 - (.09 * smooth(54, 112, row) + .03 * smooth(82, 106, row) * smooth(44, 62, a)) * smooth(16, 38, a) * smooth(140, 92, a)
const E1 = a => (hem(a + .4) - hem(a - .4)) / .8
function sheetPoint(a, row, out = 0) { const p = at(row, a / 360, a < 180 ? tuck(a, row) : 1), n = normal(p); return { p: add(p, n, lift(a, row) + out), n } }

// ---- bones: chains hang inside the sheet, one every 14 degrees or so
const CH = [[108], [118], [128], [138], [148], [158], [168], [178], [188], [198], [208], [218], [228], [238], [248], [258], [268], [278], [288], [298], [308], [318]].map(([a]) => ({ name: 'side' + Math.round(a), a, stiff: 150, limit: .20, rows: [100, 116, 132, a > 140 && a < 215 ? 146 : 158] }))
const FR = [[-24, 110], [-18, 113], [-12, 116], [-6, 114], [0, 114], [7, 101], [12.5, 87]].map(([x, h], i) => i < 2 ? { name: 'side' + Math.round(ang(x, h)), a: ang(x, h), stiff: 150, limit: .20, rows: [94, 112, 132, 158] } : { name: 'fringe' + i, a: ang(x, h), stiff: 190, limit: .10, rows: [h - 30, h - 20, h - 10, h] })
const rowSkin = (name, R, v) => { const m = R.length - 1; if (v <= R[0] - 7) return [['head', 1]]; let k = 0; while (k < m - 1 && v > R[k + 1]) k++; const s = clamp((v - R[k]) / (R[k + 1] - R[k])), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, out = [[name + '_' + k, 1 - p - n]]; if (p) out.push(k ? [name + '_' + (k - 1), p] : ['head', p]); if (n) out.push([name + '_' + (k + 1), n]); return out }
function sheetSkin(a, row) {
  if (a < 98) return [['head', 1]]
  const L = a < 325 ? CH : FR; let i = 0; while (i < L.length - 2 && a > L[i + 1].a) i++; const p = L[i], q = L[i + 1], t = smooth(0, 1, (a - p.a) / (q.a - p.a)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) for (const [n, k] of rowSkin(c.name, c.rows, row)) o[n] = (o[n] || 0) + w * k
  const free = smooth(98, 110, a); if (free < 1) { for (const n in o) o[n] *= free; o.head = (o.head || 0) + 1 - free } return Object.entries(o)
}

// ---- separate pieces: the orange layer below, one tress before the ear, the ahoge
const LOCKS = []
const lock = (name, path, { joints, stiff = 135, mat = 'hair', calm = .85, line = 1.3, byT = false }) => LOCKS.push({ name, path, joints, stiff, mat, calm, line, byT, id: rnd() })
for (let i = 0; i < 19; i++) {
  const c = lerp(112, 305, i / 18), m = 1 - Math.abs(i / 18 - .5) * 2, tip = 147 + 3 * smooth(0, .9, m) + (i % 2 ? 2 : -2), from = c < 118 ? 116 : c > 280 ? 116 : 106, w = 9.6 - 1.4 * (i % 2)
  lock('in' + i, range(from, tip, 3).map(r => { const e = clamp((tip - r) / 24), p = at(r, (c + (c > 180 ? 6 : -5) * smooth(130, tip, r) * (1 - m)) / 360, (i % 2 ? .87 : .84) * (c < 180 ? tuck(c, r) * lerp(.94, 1, smooth(112, 140, c)) : 1)), n = normal(p); return { p: add(p, n, -2.2 * (1 - e) ** 2), n, w: w * (.03 + .97 * Math.sqrt(e)) * (c < 118 || c > 280 ? .1 + .9 * smooth(from, from + 16, r) : 1), th: 2.6 * (.05 + .95 * Math.sqrt(e)), row: r } }), { mat: 'inner', joints: [128, 142, tip] })
}
// 照新圖：她左邊耳朵前面垂下來的一片（兩束疊著），前緣再加一絲細的
const drop = (name, rows, n, o) => { const T = table(rows.map((q, i) => [i, ...q])); lock(name, range(0, rows.length - 1, .2).map(t => { const [x, r, z, w] = T(t); return { p: [x, Y(r), z], n: unit([n[0], lerp(.6, 0, clamp(t / 3)), n[1]]), w, th: Math.min(1.5, .05 + w * .4), row: r } }), { stiff: 120, line: 1.25, ...o }) }
drop('tress', [[7, 58, 10, 1], [22, 62.5, 11, 4], [34, 74, 9, 5.6], [40, 92, 7, 6.2], [42.5, 108, 5, 6.2], [43.5, 124, 4, 5.6], [42, 138, 4, 3.8], [38, 153, 5, .1]], [.74, .67], { joints: [92, 108, 124, 138, 153] })
drop('tressF', [[8, 58.5, 14, .8], [20, 63, 19, 3.5], [31, 75, 18, 5.2], [35, 92, 17, 6], [36.5, 108, 14.5, 6], [37, 124, 13, 5], [36, 137, 12.5, 3.2], [32.5, 150, 13, .1]], [.62, .78], { joints: [92, 106, 120, 135, 150] })
drop('tressW', [[9, 60, 17, .4], [21, 68, 22, 1.2], [30, 82, 22, 1.5], [35, 98, 19, 1.5], [36, 113, 16.5, 1.1], [32.5, 130, 17.5, .08]], [.7, .7], { joints: [92, 104, 117, 130], line: .8 })
// 照新圖：頭頂的小圈，寬面朝外的一條帶子繞一圈回到根部
lock('ahoge', range(0, 5, .1).map(t => { const q = lerp(-82, 238, t / 5) * RAD, k = 1 - .10 * t / 5, u = Math.cos(q) * 7.6 * k, v = Math.sin(q) * 6.3 * k - 2.6 * smooth(.7, 0, t), n = unit([.8 * Math.cos(q), Math.sin(q), -.6 * Math.cos(q)]); return { p: [-3.2 + .8 * u, Y(48.8) + v, 14 - .6 * u], n, w: 1.7 + 2.7 * smooth(0, 1.8, t) - 4.25 * smooth(2.8, 5, t), th: .8 * smooth(5.2, 4, t) + .05, row: 60, t } }), { joints: [0, 1, 2, 3, 4, 5], byT: true, stiff: 170, calm: .4 })
const key = (L, q) => L.byT ? q.t : q.row
export const hairChains = () => [...[...CH, ...FR].map(c => ({ name: c.name, stiff: c.stiff, limit: c.limit, pts: c.rows.map(r => sheetPoint(c.a, r, -2).p) })),
  ...LOCKS.map(L => ({ name: L.name, stiff: L.stiff, limit: L.name === 'ahoge' ? .10 : L.name.startsWith('tress') ? .20 : .24, pts: L.joints.map(j => { let i = 0; const P = L.path; while (i < P.length - 2 && key(L, P[i + 1]) < j) i++; const a = P[i], b = P[i + 1], t = clamp((j - key(L, a)) / (key(L, b) - key(L, a) || 1)); return mixv(a.p, b.p, t) }) }))]

// ---- the locks that lie on the sheet. Every one is a separate piece with its own tip, two or three finer strands and drawn hairs; they ride on the bones of the sheet
const X = (x, r) => [ang(x, r), r], TOP = []
// keys: [[angle, row], ...]; w: widest half width
// from the whorl over the crown (great circles) down to row 86, then along the keys
const C = [0, Y(100), -1], dirOf = p => unit(add(p, C, -1)), WHORL = dirOf([4.5, Y(56), 14]), JOIN = 86
const project = d => { let a = 4, b = 90; for (let i = 0; i < 26; i++) { const m = (a + b) / 2, p = add(C, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else b = m } return add(C, d, a) }
// keys: [[angle, row], ...]. One lock is broad in its upper half and runs out in a long point
function strandOn(keys, w, { up = .8, th = 1.3, taper = .55, curl = 0, flare = 0, line = 1.25, side = 0, from = 0, mat = 'hair' } = {}) {
  const T = table(keys.map((q, i) => [i, ...q])), m = keys.length - 1, all = range(0, m, m / 110).map(t => T(t)), arc = [0]; for (let i = 1; i < all.length; i++) arc.push(arc[i - 1] + Math.hypot((all[i][0] - all[i - 1][0]) * .85, all[i][1] - all[i - 1][1]))
  const total = arc[arc.length - 1], pts = [], crown = !from && keys[0][1] < 72, join = all.findIndex(q => q[1] >= 80), s0 = crown ? arc[Math.max(0, join)] : from * total, n = Math.max(10, Math.round((total - s0) / 3))
  if (crown) { const [ja, jr] = all[Math.max(0, join)], d1 = dirOf(sheetPoint(ja, jr).p); for (const s of range(0, .94, .06)) { const p = project(unit(mixv(WHORL, d1, s))), nn = normal(p), row = FLOOR - p[1]; pts.push({ p: add(p, nn, lift(ja, row) + lerp(-1.4, up + 1, smooth(.1, .9, s))), n: nn, a: ja, row, w: w * lerp(.30, .94, smooth(0, 1, s)), th: th * lerp(.3, 1, s) }) } }
  for (let i = crown ? 0 : 0; i <= n; i++) { const d = lerp(s0, total, i / n); let k = 0; while (k < arc.length - 2 && arc[k + 1] < d) k++; const f = clamp((d - arc[k]) / (arc[k + 1] - arc[k] || 1)), a = lerp(all[k][0], all[k + 1][0], f), row = lerp(all[k][1], all[k + 1][1], f), t = i / n, { p, n: nn } = sheetPoint(a, row, up + 1 - (crown ? 0 : 2.6 * (1 - smooth(0, .3, t))) - curl * smooth(.45, 1, t) ** 2 + flare * smooth(.5, 1, t) ** 1.6), e = clamp((1 - t) / taper), q = e ** .72 * (1 + .10 * Math.sin(Math.PI * clamp(e * 1.1))) * (crown ? 1 : smooth(-.05, .4, t)); pts.push({ p, n: nn, a, row, w: w * (.012 + .988 * q), th: th * (.05 + .95 * Math.sqrt(e)) }) }
  // no corner where the crown meets the drawn path
  for (let k = 0; k < 16; k++) for (let i = 1; i < pts.length * .62; i++) { const A = pts[i - 1].p, B = pts[i + 1].p, w0 = .5 * smooth(pts.length * .62, pts.length * .4, i); pts[i].p = pts[i].p.map((v, q) => lerp(v, (A[q] + B[q]) / 2, w0)); pts[i].n = unit(pts[i].n.map((v, q) => lerp(v, (pts[i - 1].n[q] + pts[i + 1].n[q]) / 2, w0))) }
  TOP.push({ mat, line, side, id: rnd(), pts })
}
// a lock with a narrower point that splits off beside its tip, and one fine strand lying on it
function bundle(keys, w, o = {}) {
  strandOn(keys, w, o); const s = o.side || 1, up = o.up ?? .8, tail = (da, dr) => keys.map(([a, r], i) => { const t = i / (keys.length - 1); return [a + da * smooth(.25, .8, t), r + dr * t ** 2] })
  if (!o.plain) strandOn(tail(s * w * .85, -7 - 5 * rnd()), w * .42, { ...o, up: up + .35, th: .9, from: .38, line: 1.05, taper: .62 })
  strandOn(tail(-s * w * .35, -3 - 5 * rnd()), w * .20, { ...o, up: up + .75, th: .5, from: .30 + .2 * rnd(), line: .55, taper: .7 })
}
const Fx = (...q) => q.map(([x, r]) => [ang(x, r), r]), Bk = (...q) => q.map(([u, r]) => [180 + Math.sign(u) * Math.asin(clamp(Math.abs(u) / vol(r)[0], 0, .999) ** (N / 2)) / RAD, r]), An = (...q) => q
// back, read off the back view (distance from the middle, row); the middle panel lies on top and ends in a point
bundle(Bk([-16, 61], [-29, 82], [-33.5, 104], [-33, 126], [-25, 146]), 6.8, { up: .5, side: -1, curl: 2 }); bundle(Bk([14, 60], [27, 84], [31, 106], [31, 126], [24, 145]), 6.8, { up: .6, side: 1, curl: 2 })
bundle(Bk([-12, 62], [-21, 84], [-23, 106], [-20.5, 126], [-11, 146]), 6.8, { up: 1.1, side: 1, curl: 2 }); bundle(Bk([9, 62], [19, 84], [22, 106], [21, 126], [13, 147]), 6.6, { up: 1.2, side: -1, curl: 2 })
bundle(Bk([-9, 63], [-13.5, 84], [-14.5, 104], [-12, 122], [-4, 138]), 5.6, { up: 1.7, side: -1, curl: 1.5 }); bundle(Bk([4, 62], [11, 84], [13, 104], [11, 122], [4.5, 141]), 5.6, { up: 1.8, side: 1, curl: 1.5 })
bundle(Bk([-1.5, 60], [-1, 84], [-1, 106], [-.6, 126], [0, 145]), 9, { up: 2.3, side: 1, curl: 1.5, taper: .42, plain: true })
// behind her left ear and down the side
bundle(An([92, 62], [118, 84], [127, 108], [129, 130], [127, 150]), 6.6, { up: 1, side: 1, flare: 2.4 }); bundle(An([116, 62], [137, 84], [143, 108], [143, 128], [139, 147]), 6.2, { up: .5, side: 1, curl: 1 })
bundle(An([72, 62], [96, 80], [113, 102], [118, 126], [115, 146], [108, 158]), 6.8, { up: 1.4, side: -1, flare: 5 }); bundle(An([60, 62], [82, 78], [100, 96], [108, 116], [108, 138], [100, 157.5]), 5.6, { up: 1.6, side: -1, flare: 3.4 })
// combed back over the ear from the parting: long shallow curves, the lowest one makes the hairline
bundle(An([34, 60], [52, 70], [72, 83], [90, 98], [103, 114], [110, 134]), 5.6, { up: .9, side: -1, curl: 1 })
bundle(An([25, 62], [36, 71], [52, 82], [70, 94], [86, 103], [100, 113], [109, 128]), 5, { up: .7, side: -1, plain: true, taper: .4 })
bundle(An([19, 68], [27, 77], [40, 87], [57, 97], [76, 105], [94, 112], [105, 122]), 4.4, { up: 1, side: 1, plain: true, taper: .4 })
bundle(An([16, 78], [21, 84], [31, 92], [45, 100], [66, 106.5], [90, 112]), 3.2, { up: 1.2, side: 1, plain: true, taper: .4, from: .04 })
// her right side, front to back
bundle(An([226, 62], [226, 84], [228, 108], [230, 130], [228, 150]), 6.6, { up: 1, side: -1, curl: 1.4 }); bundle(An([246, 62], [241, 84], [243, 108], [246, 132], [246, 154.5]), 7, { up: .5, side: 1, curl: 1.4 })
bundle(An([264, 62], [257, 84], [259, 108], [262, 130], [259, 149]), 7, { up: 1.5, side: -1, flare: 2.6 }); bundle(An([276, 62], [272, 84], [275, 108], [280, 132], [284, 155.5]), 7.4, { up: .7, side: 1, curl: 1 })
bundle(An([293, 62], [288, 84], [291, 108], [297, 132], [304, 157]), 7, { up: 1.5, side: -1, curl: 1.4 })
bundle(Fx([-10, 57.5], [-29, 67], [-38.5, 84], [-42, 104], [-42, 128], [-38.5, 142], [-33, 153]), 6.8, { up: .7, side: 1, curl: 1.6 })
bundle(Fx([-7, 57.5], [-25, 67.5], [-34, 84], [-37.5, 104], [-36.5, 126], [-34, 141], [-27, 152]), 6.8, { up: 1.5, side: -1, curl: 2 })
// swept fringe: everything starts at the parting and swings to her right
// 照新圖：整片瀏海斜著蓋過去，髮尾排成一條往她右眼落下的線，不分岔成尖齒
bundle(Fx([-4, 58], [-18, 67.5], [-27, 83], [-31.5, 101], [-31, 117], [-27, 131]), 6.4, { up: 1.3, side: -1, taper: .4 })
bundle(Fx([-3, 58], [-14, 67.5], [-22, 82], [-26, 99], [-29, 117.5]), 6.6, { up: .5, side: 1, taper: .5 }); bundle(Fx([-1, 58], [-9, 68], [-15, 83], [-18.5, 100], [-23.5, 118]), 6.6, { up: .9, side: 1, taper: .52 })
bundle(Fx([1, 58], [-3.5, 69], [-7.5, 84], [-11, 101], [-17, 119]), 6.4, { up: 1.3, side: 1, taper: .54 }); bundle(Fx([3.5, 58], [2.6, 70], [0, 86], [-3.6, 102], [-10.5, 116.5]), 6.2, { up: 1.7, side: 1, taper: .55 })
bundle(Fx([6.5, 58], [8.6, 69], [8.2, 84], [4.4, 100], [-4, 113.5]), 4.8, { up: 2.2, side: -1, taper: .48 })
// 照新圖：外層白髮之間透出來的幾道橘色
for (const [k, w] of [[[[295, 100], [297, 124], [302, 150]], 4], [[[280, 108], [281, 130], [284, 149]], 3.4], [[[152, 98], [153, 124], [153, 148]], 4.4], [[[133, 108], [134, 130], [132, 148]], 3.2]]) strandOn(k, w, { up: 2.4, taper: .45, mat: 'inner' })
// a few drawn lines and soft shadows from the parting, as on the design sheet: [path, half width, colour]
const INK = [[Fx([2, 62], [-5, 60.6], [-12, 64], [-19, 72], [-24.5, 82]), .34, 'ink'], [Fx([8.8, 63.4], [13.5, 62.6], [18.5, 67], [24, 75.5], [28.5, 86]), .34, 'ink'], [Fx([1, 63.4], [-6, 62.6], [-12, 66.4], [-17, 73]), 1, 'soft'], [Fx([10, 65.2], [14, 64.6], [18.2, 69], [22, 76]), .9, 'soft'],
  [An([60, 57], [66, 60.5], [73, 66], [79, 71.5]), .24, 'ink'], [An([98, 56], [106, 62], [114, 71], [120, 82]), .8, 'soft'], [An([132, 55.5], [138, 61], [142, 69], [144, 80]), .24, 'ink'], [An([172, 56], [170, 62], [168, 72], [167, 84]), .24, 'ink'], [An([222, 56], [218, 63], [215, 72], [214, 82]), .24, 'ink'], [An([246, 55.5], [242, 62], [239, 71], [238, 80]), .8, 'soft'], [An([268, 56], [262, 62], [258, 71], [256, 82]), .24, 'ink'], [An([292, 56], [287, 62], [284, 70], [282, 79]), .7, 'soft'],
  [Fx([-9, 57], [-18, 60.5], [-26, 67.5], [-31, 75]), .7, 'soft'], [Bk([2, 57.6], [9, 59], [16, 65], [22, 75]), .9, 'soft'], [Bk([-6, 57.8], [-13, 60], [-21, 69]), .9, 'soft']]
// single hairs that stand off the outline
const STRAY = [].map(([a, r, len]) => { const { p, n } = sheetPoint(a, r); return range(0, 1, .125).map(t => ({ p: add(add(p, n, 1 + len * .5 * t * t), [0, -len * 1.5 * t, 0]), n, w: .7 * (1 - t) + .08, th: .35, row: 60, a, t })) })

// height of the outermost lock over a point of the sheet
const inkPoint = (a, row) => { const A = sheetPoint(a, row); if (a < 366) return A; const B = sheetPoint(a - 360, row), k = .55 * smooth(372, 392, a) * smooth(66, 80, row); return { p: mixv(A.p, B.p, k), n: unit(mixv(A.n, B.n, k)) } }
const above = (p, n) => { let h = 0; for (const L of TOP) for (const q of L.pts) { const d = add(q.p, p, -1), up = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], r2 = Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - up * up), k = r2 / (q.w * q.w); if (k < 1 && r2 < 60) h = Math.max(h, up + q.th * Math.sqrt(1 - k)) } return h }
export function hair(b) {
  sheet(b)
  for (const L of TOP) b.strand({ id: L.id, mat: L.mat, pts: L.pts, nA: 9, calm: .93, line: r => L.line * lerp(.45, 1, smooth(74, 112, r)), skin: q => sheetSkin(q.a, q.row), more: (q, i, n) => [i / n, L.side || .0001] })
  for (const [P, w, mat] of INK) {
    const T = table(P.map((q, i) => [i, ...q])), m = P.length - 1, L = range(0, m, m / 28).map(i => { const [a, row] = T(i), { p, n } = inkPoint(a, row); return { a, row, p, n, t: i / m, h: above(p, n) } })
    const H = L.map((_, i) => Math.max(...L.slice(Math.max(0, i - 1), i + 2).map(q => q.h))), hs = L.map((_, i) => { const S = H.slice(Math.max(0, i - 2), i + 3); return S.reduce((x, y) => x + y, 0) / S.length })
    b.strand({ id: 0, mat, line: 0, nA: 5, calm: .95, skin: q => sheetSkin(q.a, q.row), pts: L.map((q, i) => ({ p: add(q.p, q.n, hs[i] * (1 - .2 * smooth(.7, 1, q.t)) + (mat === 'ink' ? .10 : .02)), n: q.n, a: q.a, row: q.row, w: w * Math.sin(Math.PI * lerp(.02, .98, q.t ** .85)), th: .28 })) })
  }
  for (const P of STRAY) b.strand({ id: .4, mat: 'hair', pts: P, nA: 5, calm: .6, line: .6, skin: () => [['head', 1]] })
  for (const L of LOCKS) b.strand({ id: L.id, mat: L.mat, pts: L.path, calm: L.calm, nA: 12, line: L.line, skin: q => { const v = key(L, q), R = L.joints; if (!L.byT) return rowSkin(L.name, R, v); const m = R.length - 1; let k = 0; while (k < m - 1 && v > R[k + 1]) k++; const s = clamp((v - R[k]) / (R[k + 1] - R[k])), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, out = [[L.name + '_' + k, 1 - p - n]]; if (p) out.push(k ? [L.name + '_' + (k - 1), p] : ['head', p]); if (n) out.push([L.name + '_' + (k + 1), n]); return out }, more: (q, i, n) => [i / n, 0] })
}
// outer face, rounded rim, inner face
function sheet(b) {
  const cols = []; for (let i = 0; i + 1 < HEM.length; i++) { const [p, q] = [HEM[i][0], HEM[i + 1][0]], steep = Math.abs(HEM[i + 1][1] - HEM[i][1]) / (q - p), k = Math.max(steep > 1 ? 5 : 1, Math.ceil((q - p) / 2)); for (let j = 0; j < k; j++) cols.push(lerp(p, q, j / k)) } cols.push(A1)
  const n = 40, T = range(0, 1, 1 / n).map(t => t < .25 ? 1.8 * t * t : t < .5 ? .1125 + (t - .25) * 1.15 : .4 + (t - .5) * 1.2), outer = [], inner = [], put = (p, nn, a, row, h, line, shade) => { const i = b.vert(p, 'hair', [row, shade, line], [.77, a, h - row, 0], sheetSkin(a, row)); b.n.splice(i * 3, 3, ...nn); return i }
  for (const a of cols) {
    const h = hem(a), O = [], I = [], s = E1(a) * RAD * 1, q = [], ends = Math.min(smooth(A0, A0 + 6, a), smooth(A1, A1 - 1, a))
    for (const t of T) { const row = lerp(51.6, h, t), { p, n: nn } = sheetPoint(a, row); q.push({ p, nn, row }) }
    // the rim points away from the hair: down at a tip, sideways along a steep cut
    const last = q[n], e = .3, left = sheetPoint(a - e, last.row).p, right = sheetPoint(a + e, last.row).p, along = unit(add(right, left, -1)), down = unit(add(sheetPoint(a, last.row + .6).p, sheetPoint(a, last.row - .6).p, -1)), arc = Math.hypot(...add(right, left, -1)) / (2 * e), sl = E1(a) / arc, rim = unit(add(down, along, -sl))
    q.forEach(({ p, nn, row }, i) => { const ink = 1.1 * smooth(54, 66, row), end = i === n; O.push(put(end ? add(p, rim, .0) : p, end ? unit(add(rim, nn, .75)) : nn, a, row, h, ink, 0)) })
    for (let i = n; i >= 16; i--) { const { p, nn, row } = q[i], end = i === n; I.push(put(add(add(p, nn, end ? -.9 : -1.9), rim, end ? -.1 : 0), end ? unit(add(rim, nn, -.75)) : nn.map(v => -v), a, row, h, 1.6 * smooth(66, 90, row), 2)) }
    outer.push(O); inner.push(I)
  }
  const quad = (a, b_, c, d) => b.ix.push(a, c, b_, b_, c, d) // a b / c d, rows go down, columns go to a larger angle
  for (let j = 0; j + 1 < cols.length; j++) { const L = outer[j], R = outer[j + 1], l = inner[j], r = inner[j + 1]; for (let i = 0; i < n; i++) quad(L[i], R[i], L[i + 1], R[i + 1]); quad(L[n], R[n], l[0], r[0]); for (let i = 0; i + 1 < l.length; i++) quad(l[i], r[i], l[i + 1], r[i + 1]) }
  for (const [O, I, f] of [[outer[0], inner[0], 1], [outer[cols.length - 1], inner[cols.length - 1], 0]]) for (let i = 16; i < n; i++) { const a = O[i], c = O[i + 1], d = I[n - i], e = I[n - i - 1]; f ? b.ix.push(a, d, c, c, d, e) : b.ix.push(a, c, d, c, e, d) }
  const top = b.vert([0, Y(51.2), 0], 'hair', [51, 0, 0], [.77, 200, 90, 0], [['head', 1]]); b.n.splice(top * 3, 3, 0, 1, 0); for (let j = 0; j + 1 < cols.length; j++) b.ix.push(top, outer[j][0], outer[j + 1][0])
}
