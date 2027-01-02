import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
// Volume of the bob, measured on the turntable: [row, half width, front, back]
const vol = table([[51.5, 2, 2, 2], [52.3, 9, 8, 13], [54, 15.5, 14, 21], [57, 22.4, 21, 28.5], [60, 27, 26, 33.5], [64, 31.6, 31, 38.6], [70, 36.2, 36.4, 43.6], [80, 41.4, 41.8, 49], [90, 44.8, 45, 52.6], [100, 47.6, 46.6, 55], [110, 50, 46.4, 57], [120, 52, 45, 58.2], [130, 53.4, 43.4, 58.4], [140, 53.8, 42, 57.6], [150, 52.6, 40, 55], [158, 50, 38, 51.5], [168, 46, 35, 47]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647

// ---- one continuous sheet of hair. Its angle runs from the parting over her left (90), the back (180) and her right (270) to the fringe, which lies on top of the start
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
// 後腦（她的左耳後 116 度到右側 300 度）是一整片，只在參考圖有縫的地方切開，切口以下才分成一塊一塊
// CUT：[角度, 切口頂的高度, 髮尾處的半寬（度）, 陰影在哪一邊]，從背面、左側、右側三張圖量來
const CUT = [[118, 137, 2.6, 1], [133, 127, 4, -1], [153, 115, 5.8, 1], [168, 118, 5, -1], [187, 131, 3.4, 1], [200, 138, 2.6, 1], [211, 124, 4.4, -1], [223, 134, 2.6, 1], [237, 120, 4.6, -1], [251, 130, 3.4, 1], [265, 136, 2.6, -1], [283, 133, 3, 1], [296, 143, 2, -1]]
// 每一塊（第一塊在 CUT[0] 之前）：[髮尾高度, 尖端偏哪邊 0～1, 往外浮多少, 尖端兩側收高多少]
const PIECE = [[152.5, .5, .6, 8], [157.5, .4, 1.5, 6], [153, .7, .3, 8], [158, .3, 1.7, 7], [152.5, .62, .5, 8.5], [158, .45, 1.5, 7], [151.5, .35, .2, 5.5], [157, .7, 1.6, 6.5], [152.5, .35, .5, 7.5], [158, .6, 1.6, 7], [153, .3, .4, 7], [157, .65, 1.5, 9], [153, .35, .4, 6], [155, .5, 1, 3]]
// 寬的那幾塊尾巴再剪一刀小的：[角度, 頂, 半寬]
const NICK = [[127, 145, 1], [139, 147, 1], [146.5, 141, 1.5], [159, 146, 1.1], [174.5, 142, 1.5], [181, 148, .9], [193, 145, 1.1], [217.5, 146, 1], [229, 144, 1.1], [243.5, 142, 1.4], [258, 146, 1.1], [272.5, 139, 1.6], [278, 146, 1]]
const pieceOf = a => { let k = 0; while (k < CUT.length && a > CUT[k][0]) k++; return k }
function backHem(a) {
  const k = pieceOf(a), L = CUT[k - 1] || [110, 150, 1], R = CUT[k] || [304, 146, 2], [tip, m, , drop] = PIECE[k], s = clamp((a - L[0]) / (R[0] - L[0])), end = tip - drop * 1.9 * (s < m ? ((m - s) / m) ** .72 : ((s - m) / (1 - m)) ** .72); let h = end
  for (const [c, top, w] of [...CUT, ...NICK]) { const d = Math.abs(a - c) / w; if (d < 1) h = Math.min(h, lerp(top, end, d)) } return h
}
// 她左邊的髮際：斜直往耳朵收。起點照左側面原圖在頭高三成七的地方，太高的話從側面看額頭會一路露到頭頂。控制點之間抹順，邊緣才是一條平順的線
const LINE = table([[8, 83], [13, 86], [21, 91.5], [33, 98.5], [46, 104], [60, 107.5], [74, 109], [90, 110.4]]), soft = a => range(-4, 4, 1).reduce((s, d) => s + LINE(Math.max(8, a + d))[0], 0) / 9
// 從 4 度開始：瀏海底下也要有頭髮，不然從左前方看，額頭會從瀏海後面一路露到頭頂
const HEM = [...range(4, 86.5, 1.5).map(a => [a, soft(a)]), [87.3, 120], [88.6, 117.5], [90.2, 113.8], [92.2, 110.8], [94.6, 109], [97.4, 108.4], [100, 109.2], [102.2, 111], [104.2, 113.8], [105.4, 117.4], [106.1, 124.5], [106.7, 135], [107.3, 145], [108.2, 150], ...[...range(112, 300, .6), ...[...CUT, ...NICK].map(c => c[0]), ...PIECE.map((q, k) => { const l = (CUT[k - 1] || [110])[0]; return l + q[1] * ((CUT[k] || [304])[0] - l) }).filter(a => a > 112 && a < 300)].sort((p, q) => p - q).filter((a, i, A) => !i || a - A[i - 1] > .05).map(a => [a, backHem(a)]), [300.6, 148], [304.4, 157], [307.6, 145], [313.4, 158.5], [317, 145], [319, 150], [320.6, 136], [322, 120], [324, 106], [326, 101], [329, 100], [336, 95], [344, 89], [351, 82], [357, 76], [364, 70], [370, 65], [374, 62], [376.5, 60], [378, 58], [380, 56]]
// 立體：切口往上延伸成淺溝，切口以下相鄰兩塊一前一後，中間微鼓，髮尾往脖子收
function relief(a, row) {
  if (a < 112 || a > 304) return 0; const k = pieceOf(a), on = smooth(112, 119, a) * smooth(304, 299, a); let up = PIECE[k][2], g = 0
  for (let i = 0; i < CUT.length; i++) { const [c, top] = CUT[i], d = a - c; if (Math.abs(d) < 1.6) up = lerp(PIECE[i][2], PIECE[i + 1][2], smooth(-1.6, 1.6, d)); g = Math.max(g, smooth(top - 42, top + 4, row) * Math.exp(-((d / 2.3) ** 2))) }
  const L = CUT[k - 1]?.[0] ?? 110, R = CUT[k]?.[0] ?? 304, mid = Math.sin(Math.PI * clamp((a - L) / (R - L)))
  return on * ((up + .7) * smooth(98, 146, row) + .9 * mid * smooth(90, 140, row) - 1.5 * g + 1.5 * Math.exp(-(((row - 124) / 17) ** 2)) - 6.5 * smooth(132, 158, row) ** 1.4)
}
// 切口旁的影子：從切口上方一點開始，越往髮尾越寬，只落在一邊
function sheetShade(a, row) {
  if (a > 304) return -.32 // 右側長髮底下那層不畫影子：不管整片或只畫髮尾都會變成一塊直邊的藍板
  let v = 0; if (a > 112 && a < 304) for (const [c, top, w, side] of CUT) { const d = (a - c) * side, W = (w + 3.4) * smooth(top - 16, 156, row) ** 1.1; if (row > top - 20) v = Math.max(v, clamp(.6 + (d < 0 ? d * .5 : (W - d) * .2) - (W ? 0 : .2))) } return -.32 + 1.5 * v
}
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1], t = clamp((a - p[0]) / (q[0] - p[0])); return lerp(p[1], q[1], t) }
const A0 = HEM[0][0], A1 = HEM[HEM.length - 1][0]
const lift = (a, row) => (2.2 * smooth(318, 340, a) - 2.2) * smooth(51.5, 57, row)
// on her left the hair is combed close to the skull and tucked behind the ear
const tuck = (a, row) => 1 - (.165 * smooth(54, 112, row) + .03 * smooth(82, 106, row) * smooth(44, 62, a)) * smooth(16, 38, a) * smooth(106, 82, a)
const E1 = a => (hem(a + .4) - hem(a - .4)) / .8
// 髮際要貼著皮膚長出來：量過原本離額頭 6～7 格（1.6 公分），看起來像蓋了一塊板子。下緣收到離皮膚 1.2 格，往上 22 列慢慢恢復
const AWAY = table([[13, 6.4], [19, 6.8], [25, 6.2], [31, 4.6], [37, 3.6], [49, 3.9], [79, 3.9], [90, 4.2]]), hug = (a, row) => a > 96 ? 0 : (AWAY(Math.max(13, a))[0] - 1.2) * smooth(22, 0, hem(a) - row) * smooth(96, 84, a)
// 後面的髮尾越往外側越朝脖子中央斜（背面原圖：中間垂直、兩側斜）
const lean = (a, row) => a - (a - 200) * .075 * smooth(112, 158, row) * smooth(112, 130, a) * smooth(302, 286, a)
function sheetPoint(a, row, out = 0) { const p = at(row, lean(a, row) / 360, a < 180 ? tuck(a, row) : 1), n = normal(p); return { p: add(p, n, lift(a, row) + relief(a, row) - hug(a, row) + out), n } }

// ---- 骨頭照位置分，不照髮塊分：一圈只有 8 組，內外層同一個角度跟同一組，才不會互相穿過去或把連著的地方扯開
const CH = [[108], [136], [166], [196], [226], [256], [286], [318]].map(([a]) => ({ name: 'side' + Math.round(a), a, stiff: 170, limit: .09, rows: [100, 116, 132, a > 140 && a < 215 ? 146 : 158] }))
const FR = [[-26, 110], [-9, 114], [8, 100]].map(([x, h], i) => ({ name: 'fringe' + i, a: ang(x, h), stiff: 190, limit: .06, rows: [h - 30, h - 20, h - 10, h] }))
const rowSkin = (name, R, v) => { const m = R.length - 1; if (v <= R[0] - 7) return [['head', 1]]; let k = 0; while (k < m - 1 && v > R[k + 1]) k++; const s = clamp((v - R[k]) / (R[k + 1] - R[k])), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, out = [[name + '_' + k, 1 - p - n]]; if (p) out.push(k ? [name + '_' + (k - 1), p] : ['head', p]); if (n) out.push([name + '_' + (k + 1), n]); return out }
function sheetSkin(a, row) {
  if (a < 98) return [['head', 1]]
  // side hair hands over to the fringe gradually, and only down to where the fringe ends: long side locks below that stay on the side chains
  const o = {}, f = smooth(319, 331, a) * smooth(128, 112, row)
  for (const [L, W] of [[CH, 1 - f], [FR, f]]) { if (W < .001) continue; let i = 0; while (i < L.length - 2 && a > L[i + 1].a) i++; const p = L[i], q = L[i + 1], t = smooth(0, 1, (a - p.a) / (q.a - p.a))
    for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) for (const [n, k] of rowSkin(c.name, c.rows, row)) o[n] = (o[n] || 0) + W * w * k }
  const free = smooth(98, 110, a); if (free < 1) { for (const n in o) o[n] *= free; o.head = (o.head || 0) + 1 - free } return Object.entries(o)
}

const bandSkin = (L, a, row) => { let i = 0; while (i < L.length - 2 && a > L[i + 1].a) i++; const p = L[i], q = L[i + 1], t = smooth(0, 1, clamp((a - p.a) / (q.a - p.a))), o = {}; for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) for (const [n, k] of rowSkin(c.name, c.rows, row)) o[n] = (o[n] || 0) + w * k; return Object.entries(o) }
// ---- separate pieces: the orange layer below, one tress before the ear, the ahoge
const LOCKS = []
const lock = (name, path, { joints, stiff = 135, mat = 'hair', calm = .85, line = 1.3, byT = false }) => LOCKS.push({ name, path, joints, stiff, mat, calm, line, byT, id: rnd() })
lock('tress', range(60, 152, 4).map(r => { const p = at(r, 78 / 360); return { p, n: normal(p), w: 1, th: 1, row: r } }), { joints: [92, 108, 124, 138, 151], stiff: 150 }) // 只用它的骨頭，形狀在 leftSlab
// 頭頂的圈：一條扁髮帶，照正面圖描。根部收尖貼在頭髮上，往上變寬，繞過頂端到左邊再捲回來。[t, 離中線, 高度, 前後, 半寬]
lock('ahoge', (() => { const K = table([[0, 3.4, 60, 23, .3], [1, 3.8, 55, 20, 2.3], [2, 2.2, 49.8, 18.6, 3.7], [3, -2, 46.8, 19.8, 3.3], [4, -7.2, 48, 22.6, 2.1], [5, -9.2, 51.4, 24, 1.5], [6, -8, 54.8, 23.4, 1], [7, -4.6, 57.4, 21.5, .25]])
  const P = range(0, 7, .1).map(t => { const [x, r, z0, w] = K(t), z = z0 - .6 * (x + 2); return { p: [x, Y(r), z], n: [0, 0, 1], w, th: .7 * Math.min(1, w / 1.5), row: 60, t } })
  for (let q = 0; q < 40; q++) { const C = P.map(v => v.p); for (let m = 1; m < P.length - 1; m++) P[m].p = C[m].map((v, e) => lerp(v, (C[m - 1][e] + C[m + 1][e]) / 2, .5)) }
  for (const v of P) { const k = smooth(0, 1.5, v.t); v.n = unit([.45 * k * (v.p[0] + 2.4) / 6.5, .45 * k * (v.p[1] - Y(50)) / 5 + .5 * (1 - k), 1]); v.n = unit([v.n[0] + .5 * k, v.n[1], v.n[2]]) } return P })(), { joints: [0, 1.4, 2.8, 4.2, 5.6, 7], byT: true, stiff: 230, calm: .3 })
const key = (L, q) => L.byT ? q.t : q.row
export const hairChains = () => [...[...CH, ...FR].map(c => ({ name: c.name, stiff: c.stiff, limit: c.limit, pts: c.rows.map(r => sheetPoint(c.a, r, -2).p) })),
  ...LOCKS.map(L => ({ name: L.name, stiff: L.stiff, limit: L.name === 'ahoge' ? .30 : L.name === 'tress' ? .035 : .08, pts: L.joints.map(j => { let i = 0; const P = L.path; while (i < P.length - 2 && key(L, P[i + 1]) < j) i++; const a = P[i], b = P[i + 1], t = clamp((j - key(L, a)) / (key(L, b) - key(L, a) || 1)); return mixv(a.p, b.p, t) }) }))]

// ---- the locks that lie on the sheet. Every one is a separate piece with its own tip, two or three finer strands and drawn hairs; they ride on the bones of the sheet
const X = (x, r) => [ang(x, r), r], TOP = []
// keys: [[angle, row], ...]; w: widest half width
// from the whorl over the crown (great circles) down to row 86, then along the keys
const C = [0, Y(100), -1], dirOf = p => unit(add(p, C, -1)), WHORL = dirOf([4.5, Y(56), 14]), JOIN = 86
const project = d => { let a = 4, b = 90; for (let i = 0; i < 26; i++) { const m = (a + b) / 2, p = add(C, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else b = m } return add(C, d, a) }
// keys: [[angle, row], ...]. One lock is broad in its upper half and runs out in a long point
function strandOn(keys, w, { up = .8, th = 1.3, taper = .55, curl = 0, flare = 0, line = 1.25, side = 0, from = 0 } = {}) {
  const T = table(keys.map((q, i) => [i, ...q])), m = keys.length - 1, all = range(0, m, m / 110).map(t => T(t)), arc = [0]; for (let i = 1; i < all.length; i++) arc.push(arc[i - 1] + Math.hypot((all[i][0] - all[i - 1][0]) * .85, all[i][1] - all[i - 1][1]))
  const total = arc[arc.length - 1], pts = [], crown = !from && keys[0][1] < 72, join = all.findIndex(q => q[1] >= 80), s0 = crown ? arc[Math.max(0, join)] : from * total, n = Math.max(10, Math.round((total - s0) / 3))
  if (crown) { const [ja, jr] = all[Math.max(0, join)], d1 = dirOf(sheetPoint(ja, jr).p); for (const s of range(0, .94, .06)) { const p = project(unit(mixv(WHORL, d1, s))), nn = normal(p), row = FLOOR - p[1]; pts.push({ p: add(p, nn, lift(ja, row) + lerp(-1.4, up + 1, smooth(.1, .9, s))), n: nn, a: ja, row, w: w * lerp(.30, .94, smooth(0, 1, s)), th: th * lerp(.3, 1, s) }) } }
  for (let i = crown ? 0 : 0; i <= n; i++) { const d = lerp(s0, total, i / n); let k = 0; while (k < arc.length - 2 && arc[k + 1] < d) k++; const f = clamp((d - arc[k]) / (arc[k + 1] - arc[k] || 1)), a = lerp(all[k][0], all[k + 1][0], f), row = lerp(all[k][1], all[k + 1][1], f), t = i / n, { p, n: nn } = sheetPoint(a, row, up + 1 - (crown ? 0 : 2.6 * (1 - smooth(0, .3, t))) - curl * smooth(.45, 1, t) ** 2 + flare * smooth(.5, 1, t) ** 1.6), e = clamp((1 - t) / taper), q = e ** .72 * (1 + .10 * Math.sin(Math.PI * clamp(e * 1.1))) * (crown ? 1 : smooth(-.05, .4, t)); pts.push({ p, n: nn, a, row, w: w * (.012 + .988 * q), th: th * (.05 + .95 * Math.sqrt(e)) }) }
  // no corner where the crown meets the drawn path
  for (let k = 0; k < 16; k++) for (let i = 1; i < pts.length * .62; i++) { const A = pts[i - 1].p, B = pts[i + 1].p, w0 = .5 * smooth(pts.length * .62, pts.length * .4, i); pts[i].p = pts[i].p.map((v, q) => lerp(v, (A[q] + B[q]) / 2, w0)); pts[i].n = unit(pts[i].n.map((v, q) => lerp(v, (pts[i - 1].n[q] + pts[i + 1].n[q]) / 2, w0))) }
  TOP.push({ line, side, id: rnd(), pts })
}
// a lock with a narrower point that splits off beside its tip, and one fine strand lying on it
function bundle(keys, w, o = {}) {
  strandOn(keys, w, o); const s = o.side || 1, up = o.up ?? .8, tail = (da, dr) => keys.map(([a, r], i) => { const t = i / (keys.length - 1); return [a + da * smooth(.25, .8, t), r + dr * t ** 2] })
  if (!o.plain) strandOn(tail(s * w * .85, -7 - 5 * rnd()), w * .42, { ...o, up: up + .35, th: .9, from: .38, line: 1.05, taper: .62 })
  strandOn(tail(-s * w * .35, -3 - 5 * rnd()), w * .20, { ...o, up: up + .75, th: .5, from: .30 + .2 * rnd(), line: .55, taper: .7 })
}
const Fx = (...q) => q.map(([x, r]) => [ang(x, r), r]), Bk = (...q) => q.map(([u, r]) => [180 + Math.sign(u) * Math.asin(clamp(Math.abs(u) / vol(r)[0], 0, .999) ** (N / 2)) / RAD, r]), An = (...q) => q
// a few drawn lines and soft shadows from the parting, as on the design sheet: [path, half width, colour]
const INK = [[Fx([2, 62], [-5, 60.6], [-12, 64], [-19, 72], [-24.5, 82]), .34, 'ink'], [Fx([-2.5, 60.5], [-9, 62.5], [-16, 70.5], [-22, 85]), 2.5, 'soft'], [Fx([4, 61], [10.5, 63], [17.5, 71], [23.5, 83]), 2.2, 'soft'], [Fx([-1, 66.5], [-7, 70], [-11.5, 78]), 1.1, 'soft'], // 分線兩側的「人」字弧影，照正面原圖量
  [An([60, 57], [66, 60.5], [73, 66], [79, 71.5]), .24, 'ink'], [An([98, 56], [106, 62], [114, 71], [120, 82]), .8, 'soft'], [An([132, 55.5], [138, 61], [142, 69], [144, 80]), .24, 'ink'], [An([172, 56], [170, 62], [168, 72], [167, 84]), .24, 'ink'], [An([222, 56], [218, 63], [215, 72], [214, 82]), .24, 'ink'], [An([246, 55.5], [242, 62], [239, 71], [238, 80]), .8, 'soft'], [An([268, 56], [262, 62], [258, 71], [256, 82]), .24, 'ink'], [An([292, 56], [287, 62], [284, 70], [282, 79]), .7, 'soft'],
  // 瀏海的分束線：從分線散開
  ...[[.2, [-1, 64], [-8, 73], [-14, 84], [-18, 96]], [.13, [3, 64], [-1, 75], [-5, 87], [-9, 99]], [.16, [6, 64], [5, 75], [2.5, 86], [-.5, 96]]].map(([w, ...q]) => [Fx(...q), w, 'ink']),
  // 左太陽穴往耳後收的細線
  ...[[.15, [20, 64], [34, 73], [53, 83], [73, 94], [94, 105]], [.25, [17, 72.5], [27, 84], [44, 94], [64, 102], [86, 109]], [.1, [27, 62], [45, 72.5], [65, 85], [87, 98.5]], [.1, [24, 82.5], [38, 93], [54, 100], [70, 106]], [.1, [40, 90], [54, 97.5], [72, 104.5]], [.12, [15, 70], [27, 79.5], [43, 90], [62, 99.5], [84, 107]], [.09, [19, 79], [31, 89.5], [47, 98], [66, 104.5], [84, 108.5]], [.13, [30, 92], [44, 100.5], [62, 105.5], [82, 109]], [.16, [97, 74], [101, 86], [103.5, 97], [104, 107.5]]].map(([w, ...q]) => [An(...q), w, 'ink']),
  [An([42, 82], [54, 91], [67, 99], [84, 107]), 1, 'soft'], [An([52, 98], [63, 102.5], [74, 106], [86, 109]), .9, 'soft'],
  // 長片後面、左耳上方：一束短線斜收進耳後（左側面原圖）
  ...[[80, .13], [90, .3], [96, .15], [102, .24]].map(([r, w], i) => [An([88.5, r], [93.5 - i * .3, lerp(r, 106.5, .5)], [98.5 - i * .6, lerp(r, 106.5, .84)], [103 - i * .9, 107.3]), w, 'ink']),   // 全部往耳朵上緣同一點收攏，間距和粗細都不一樣，才不像一排等距的短線
  ...CUT.flatMap(([a, top, w], i) => { const q = a + (180 - a) * .03, u = top - [46, 24, 36][i % 3], L = An([q, u], [lerp(q, a, .33), lerp(u, top, .33)], [lerp(q, a, .67), lerp(u, top, .67)], [a, top + 1]); return [[L, i % 2 ? .22 : .3, 'ink']] }),
  // 她右側那片的髮線：從上面一路連到髮尾的凹口，不然側面看是一整塊白板
  ...[[.3, [88, 103], [89.6, 107], [91, 110.6]], [.22, [88, 107.5], [89, 111], [89.6, 113.6]], [.2, [88.2, 99], [91, 103.5], [93.6, 107.6]]].map(([w, ...q]) => [An(...q), w, 'ink']),   // 耳朵前緣往後繞的細髮
  ...[[.28, [299, 78], [301, 100], [303, 126], [304.2, 150]], [.18, [290, 84], [289.5, 104], [290, 124], [290.5, 142]]].map(([w, ...q]) => [An(...q), w, 'ink']),
  [Bk([2, 57.6], [9, 59], [16, 65], [22, 75]), .9, 'soft'], [Bk([-6, 57.8], [-13, 60], [-21, 69]), .9, 'soft']]
// single hairs that stand off the outline
const STRAY = [].map(([a, r, len]) => { const { p, n } = sheetPoint(a, r); return range(0, 1, .125).map(t => ({ p: add(add(p, n, 1 + len * .5 * t * t), [0, -len * 1.5 * t, 0]), n, w: .7 * (1 - t) + .08, th: .35, row: 60, a, t })) })

// 左耳整圈外緣都要看得到，白髮從耳朵後面過去（左側面原圖），不要再加細髮壓在耳朵上
// 左耳前長片前緣的一小撮細髮，落在臉頰上（左側面原圖）
strandOn([[66, 80], [66, 95], [66.5, 110], [68.5, 124], [71, 136]], 1.1, { up: .5, th: .6, line: .7, taper: .75 })
// height of the outermost lock over a point of the sheet
const inkPoint = (a, row) => { const A = sheetPoint(a, row); if (a < 366) return A; const B = sheetPoint(a - 360, row), k = .55 * smooth(372, 392, a) * smooth(66, 80, row); return { p: mixv(A.p, B.p, k), n: unit(mixv(A.n, B.n, k)) } }
const above = (p, n) => { let h = 0; for (const L of TOP) for (const q of L.pts) { const d = add(q.p, p, -1), up = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], r2 = Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - up * up), k = r2 / (q.w * q.w); if (k < 1 && r2 < 60) h = Math.max(h, up + q.th * Math.sqrt(1 - k)) } return h }
// 橘色長條：貼在白髮外面、越往下越寬的尖束。照正面圖（她右側兩道）和左側面圖（後方兩道）量：[角度, 高度]，w 最寬的半寬
const STREAK = [
  { w: 2.4, up: 3.4, slab: 1, P: [[-41.6, 101], [-42.6, 110], [-42.2, 124], [-39.6, 139], [-34, 155]].map(([x, r]) => [ang(x, r), r]) },
  // 她右臉旁的內層：從側面看會垂在臉前和下巴下（原圖側面的特徵），藏在白色長髮裡側
  { w: 3.9, up: -1.5, in: 1, P: [[-37, 124], [-36, 132], [-33.2, 142], [-29, 152], [-25.5, 158]].map(([x, r]) => [ang(x, r), r]) },
  { w: 4.1, up: -2, in: 1, P: [[-39, 118], [-38.5, 129], [-36.5, 141], [-33, 152], [-30.5, 158]].map(([x, r]) => [ang(x, r), r]) },
  // 正側面時接住瀏海尾端和下巴旁那片，輪廓才不會在鼻子前斷成兩截
  { w: 4.2, up: -1.2, in: 1, P: [[-31, 106], [-32.5, 118], [-32, 130], [-29, 142], [-24, 154]].map(([x, r]) => [ang(x, r), r]) },
  { w: 2.5, up: 1.5, P: [[-48.2, 108], [-50.4, 121], [-51.2, 134], [-50, 150]].map(([x, r]) => [ang(x, r), r]) },
  { w: 3.8, up: 1.3, P: [[148, 112], [150, 122], [151, 132], [151, 145], [149, 158]] },
  { w: 2.8, up: 1.3, P: [[132.5, 126], [133, 134], [133.5, 145], [132, 156]] },
  { w: 1.7, up: 1.2, P: [[110, 124], [111, 133], [111.5, 142], [111, 151]] }]
function streaks(b) {
  for (const { P, w, up, slab, in: inner } of STREAK) { const T = table(P.map((q, i) => [i, ...q])), m = P.length - 1, end = P[m][0]
    b.strand({ id: slab ? .433 : .4, mat: 'inner', nA: 9, calm: .9, line: .7, shade: () => -.32, skin: q => bandSkin(CH, end, q.row), pts: range(0, m, m / 30).map(i => { const [a, row] = T(i), t = i / m, { p, n } = sheetPoint(a, row); if (slab || inner) p[2] *= lerp(1, 1.2, smooth(108, 152, row)); return { p: add(p, n, lerp(-.8, up, smooth(0, slab ? .5 : .15, t))), n, a, row, w: w * Math.min(smooth(-.05, .8, t), 1 - (inner ? smooth(.35, 1, t) : slab ? smooth(.62, 1, t) : smooth(.74, 1, t)) * .97), th: .5 * lerp(.12, 1, smooth(1, .6, t)) } }) }) }
}
export function hair(b) {
  b.tag('hair'); const I0 = b.ix.length
  sheet(b); innerSheet(b); const I1 = b.ix.length; leftSlab(b); const I2 = b.ix.length; streaks(b); for (const q of FRONT) guideSlab(b, q)
  // 一片頭髮從頭到尾跟同一組骨頭走（用髮尾的角度），橫著掃過好幾束時才不會折
  for (const L of TOP) { const ea = L.pts[L.pts.length - 1].a; b.strand({ shade: () => -.32, id: L.id, mat: 'hair', pts: L.pts, nA: 9, calm: .93, line: r => L.line * lerp(.45, 1, smooth(74, 112, r)), skin: q => sheetSkin(ea, q.row), more: (q, i, n) => [i / n, L.side || .0001] }) }
  // 頭頂的線要貼在頭髮真正的表面上：沿法線從外面打一條射線，量最外層多高（照公式抬高的話，俯視會看到線浮在空中）
  const F = []; for (let f = I0; f < b.ix.length; f += 3) { if (f >= I1 && f < I2) continue; /* 左耳前長片蓋在這些線外面，不算 */ const q = [0, 1, 2].map(k => { const i = b.ix[f + k] * 3; return [b.p[i], b.p[i + 1], b.p[i + 2]] }); if (Math.max(q[0][1], q[1][1], q[2][1]) > Y(112)) F.push(q) }
  const onTop = (p, n) => { const o = add(p, n, 14), d = n.map(v => -v); let best = 1e9; for (const [A, B, C] of F) { if (Math.abs(A[0] - p[0]) > 16 || Math.abs(A[2] - p[2]) > 16) continue; const u = add(B, A, -1), v = add(C, A, -1), h = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], det = u[0] * h[0] + u[1] * h[1] + u[2] * h[2]; if (Math.abs(det) < 1e-9) continue; const s = add(o, A, -1), a = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (a < 0 || a > 1) continue; const q = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]], c = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (c < 0 || a + c > 1) continue; const t = (v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) / det; if (t > 0 && t < best) best = t } return best < 20 ? 14 - best : null }
  for (const [P, w, mat] of INK) {
    const T = table(P.map((q, i) => [i, ...q])), m = P.length - 1, L = range(0, m, m / 28).map(i => { const [a, row] = T(i), { p, n } = inkPoint(a, row); return { a, row, p, n, t: i / m, ...(row < 100 ? { hit: onTop(p, n) } : {}), h: above(p, n) } }); for (const q of L) if (q.hit != null) q.h = q.hit
    const cut = L.findIndex(q => q.a > 60 && q.a < 112 && q.row > hem(q.a) - 1.5); if (cut === 0) continue; if (cut > 0) { L.length = cut; if (cut < 3) continue; L.forEach((q, i) => { q.t = i / (cut - 1) }) }   // 梳到耳後的線到髮際就收掉，不畫到耳朵上
    const H = L.map((_, i) => Math.max(...L.slice(Math.max(0, i - 1), i + 2).map(q => q.h))), hs = L.map((_, i) => { const S = H.slice(Math.max(0, i - 2), i + 3); const v = S.reduce((x, y) => x + y, 0) / S.length; return L[i].hit != null ? Math.min(v, L[i].h + .3) : v })
    b.strand({ id: 0, mat, line: 0, nA: 5, calm: .95, skin: q => sheetSkin(q.a, q.row), pts: L.map((q, i) => ({ p: add(q.p, q.n, hs[i] * (1 - .2 * smooth(.7, 1, q.t)) + (mat === 'ink' ? .10 : .02)), n: q.n, a: q.a, row: q.row, w: w * Math.sin(Math.PI * lerp(.02, .98, q.t ** .85)), th: .28 })) })
  }
  for (const P of STRAY) b.strand({ id: .4, mat: 'hair', pts: P, nA: 5, calm: .6, line: .6, skin: () => [['head', 1]] })
  for (const L of LOCKS) if (L.name !== 'tress') b.strand({ shade: q => L.byT ? 1.1 * smooth(3.3, 3.5, q.t) : 0, id: L.id, mat: L.mat, pts: L.path, calm: L.calm, nA: 12, line: L.line, skin: q => { const v = key(L, q), R = L.joints; if (!L.byT) return rowSkin(L.name, R, v); const m = R.length - 1; let k = 0; while (k < m - 1 && v > R[k + 1]) k++; const s = clamp((v - R[k]) / (R[k + 1] - R[k])), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, out = [[L.name + '_' + k, 1 - p - n]]; if (p) out.push(k ? [L.name + '_' + (k - 1), p] : ['head', p]); if (n) out.push([L.name + '_' + (k + 1), n]); return out }, more: (q, i, n) => [i / n, 0] })
}
// outer face, rounded rim, inner face
function sheet(b) {
  const cols = []; for (let i = 0; i + 1 < HEM.length; i++) { const [p, q] = [HEM[i][0], HEM[i + 1][0]], steep = Math.abs(HEM[i + 1][1] - HEM[i][1]) / (q - p), k = q - p < .8 ? 1 : Math.max(steep > 1 ? 5 : 1, Math.ceil((q - p) / 2)); for (let j = 0; j < k; j++) cols.push(lerp(p, q, j / k)) } cols.push(A1)
  const n = 40, T = range(0, 1, 1 / n).map(t => t < .25 ? 1.8 * t * t : t < .5 ? .1125 + (t - .25) * 1.15 : .4 + (t - .5) * 1.2), outer = [], inner = [], put = (p, nn, a, row, h, line, shade) => { const i = b.vert(p, 'hair', [row, shade, line], [.77, a, h - row, 0], sheetSkin(a, row)); b.n.splice(i * 3, 3, ...nn); return i }
  for (const a of cols) {
    const h = hem(a), O = [], I = [], s = E1(a) * RAD * 1, q = [], ends = Math.min(smooth(A0, A0 + 6, a), smooth(A1, A1 - 1, a))
    for (const t of T) { const row = lerp(51.6, h, t), { p, n: nn } = sheetPoint(a, row); q.push({ p, nn, row }) }
    // the rim points away from the hair: down at a tip, sideways along a steep cut
    const last = q[n], e = .3, left = sheetPoint(a - e, last.row).p, right = sheetPoint(a + e, last.row).p, along = unit(add(right, left, -1)), down = unit(add(sheetPoint(a, last.row + .6).p, sheetPoint(a, last.row - .6).p, -1)), arc = Math.hypot(...add(right, left, -1)) / (2 * e), sl = E1(a) / arc, rim = unit(add(down, along, -sl))
    q.forEach(({ p, nn, row }, i) => { const ink = 1.1 * smooth(51.6, 57, row), end = i === n; O.push(put(end ? add(p, rim, .0) : p, end ? unit(add(rim, nn, .75)) : nn, a, row, h, ink, sheetShade(a, row))) })
    for (let i = n; i >= 16; i--) { const { p, nn, row } = q[i], end = i === n; I.push(put(add(add(p, nn, end ? -.2 : -1.9 * lerp(.2, 1, smooth(1, .68, T[i]))), rim, end ? -.1 : 0), end ? unit(add(rim, nn, -.75)) : nn.map(v => -v), a, row, h, 1.6 * smooth(66, 90, row), 2)) }
    outer.push(O); inner.push(I)
  }
  const quad = (a, b_, c, d) => b.ix.push(a, c, b_, b_, c, d) // a b / c d, rows go down, columns go to a larger angle
  for (let j = 0; j + 1 < cols.length; j++) { const L = outer[j], R = outer[j + 1], l = inner[j], r = inner[j + 1]; for (let i = 0; i < n; i++) quad(L[i], R[i], L[i + 1], R[i + 1]); quad(L[n], R[n], l[0], r[0]); for (let i = 0; i + 1 < l.length; i++) quad(l[i], r[i], l[i + 1], r[i + 1]) }
  for (const [O, I, f] of [[outer[0], inner[0], 1], [outer[cols.length - 1], inner[cols.length - 1], 0]]) for (let i = 16; i < n; i++) { const a = O[i], c = O[i + 1], d = I[n - i], e = I[n - i - 1]; f ? b.ix.push(a, d, c, c, d, e) : b.ix.push(a, c, d, c, e, d) }
  const top = b.vert([0, Y(51.2), 0], 'hair', [51, 0, 0], [.77, 200, 90, 0], [['head', 1]]); b.n.splice(top * 3, 3, 0, 1, 0); for (let j = 0; j + 1 < cols.length; j++) b.ix.push(top, outer[j][0], outer[j + 1][0])
}
// 橘色內層：貼在外層裡面的一整片，跟外層同一個角度用同一組骨頭，所以不會晃到外面去。TIP：尖端的[角度, 高度]，兩個尖端之間凹進去
function innerSheet(b) {
  const TIP = [[107, 149], [111, 150], [119, 155.5], [123, 152], [133, 157.5], [145, 153.5], [150, 156], [164, 158.5], [170, 153], [184, 157], [189, 154], [203, 158.5], [212, 153.5], [216, 156], [231, 157.5], [240, 154], [246, 158], [251, 153], [259, 157], [264, 151], [271, 154], [276, 147], [283, 149], [290, 142], [297, 142], [304, 135], [311, 133], [318, 126], [326, 121]]
  const low = a => { let i = 0; while (i < TIP.length - 2 && TIP[i + 1][0] < a) i++; const [a0, r0] = TIP[i], [a1, r1] = TIP[i + 1], t = clamp((a - a0) / (a1 - a0)); const e = 1 - Math.abs(2 * t - 1); return lerp(r0, r1, t) - 1.5 - 9 * smooth(150, 118, a) - Math.min(10, 2 + .62 * (a1 - a0)) * e ** 1.2 }
  const vein = (a, row) => { let v = 0; for (let i = 0; i + 1 < TIP.length; i++) { const c = (TIP[i][0] + TIP[i + 1][0]) / 2, w = (i % 3 === 1 ? 2.6 : 1.5) * smooth(i % 2 ? 112 : 124, 152, row); if (w) v = Math.max(v, clamp(.5 + (w - Math.abs(a - c)) * .9)) } return v }
  const A = range(107, 326, .5), n = 16, O = [], I = []
  // 在她右臉旁往回折，面的方向要照折過的曲面算，不然描邊會翻到前面變成一塊深褐色
  const pos = (a, row) => { const k = lerp(.80, .62, smooth(126, 158, row)) * (a < 180 ? tuck(a, row) * lerp(.95, 1, smooth(112, 140, a)) : 1), q = [...at(row, a / 360, k)]; q[2] *= lerp(1, .42, smooth(292, 326, a)); return q }
  const face = (a, row) => { const u = add(pos(a + .6, row), pos(a - .6, row), -1), v = add(pos(a, row + .6), pos(a, row - .6), -1); return unit([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]) }
  const put = (a, t, out) => { const h = low(a), top = Math.min(h - 2.5, lerp(138, 98, smooth(103, 115, a) * smooth(330, 280, a))) /* 右臉旁的上緣斜著收尖：切平的話仰一點看眼睛旁邊是一塊方頭橘板 */, row = lerp(top, h, t), q = pos(a, row), far = smooth(288, 304, a); let nn = face(a, row); if (a < 290 && nn[0] * q[0] + nn[2] * q[2] < 0) throw Error('內層面的方向反了 ' + a); const edge = smooth(0, .12, 1 - t), v = b.vert(add(q, nn, (out ? 1.1 : -1.1) * (.15 + .85 * edge)), 'inner', [row, (out ? -.32 : -.1 - 1.2 * far) + (1.5 + 1.2 * far * !out) * vein(a, row), lerp(1.1, .6, far) * smooth(104, 112, row)], [.4, a * .1 + 385, h - row, 0], sheetSkin(a, row)); b.n.splice(v * 3, 3, ...(out ? nn : nn.map(x => -x))); return v }
  for (const a of A) { O.push(range(0, 1, 1 / n).map(t => put(a, t, 1))); I.push(range(0, 1, 1 / n).map(t => put(a, t, 0))) }
  const quad = (a, b_, c, d) => b.ix.push(a, c, b_, b_, c, d)
  for (let j = 0; j + 1 < A.length; j++) { for (let i = 0; i < n; i++) { quad(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); quad(I[j + 1][i], I[j][i], I[j + 1][i + 1], I[j][i + 1]) } quad(O[j][n], O[j + 1][n], I[j][n], I[j + 1][n]) }
}
// 她左耳前面那一大片：從分線旁蓋在往後梳的頭髮上，垂到下巴。照左側面圖描：[高度, 前緣角度, 後緣角度]
function leftSlab(b) {
  const E = table([[58, 26, 62], [64, 40, 68], [70, 55, 73], [84, 63.5, 83], [102, 69.5, 89], [122, 71, 89.5], [141, 72, 88.5], [154, 73.5, 87]])
  // 正面看是一大片：前緣貼著臉邊、後緣撐到最外側（照正面原圖量的離中線距離）；前後位置照側面圖
  const FX = table([[60, 6], [69, 17], [82, 26], [96, 32], [111, 35.5], [126, 35.5], [140, 33], [154, 29]])
  // 下緣：靠臉的一小束短，中間最長，後緣再短一點
  const H = [[0, 118], [.06, 133], [.13, 146], [.18, 134], [.22, 117], [.27, 133], [.36, 149], [.44, 157], [.51, 146], [.57, 124], [.62, 136], [.69, 148], [.75, 153], [.82, 143], [.88, 126], [.93, 136], [1, 124]], GAP = [.22, .57, .88]
  const low = u => { let k = 0; while (k < H.length - 2 && H[k + 1][0] < u) k++; const t = clamp((u - H[k][0]) / (H[k + 1][0] - H[k][0])); return lerp(H[k][1], H[k + 1][1], t) }
  const U = range(0, 1, .02), n = 34, O = [], I = []
  const put = (u, t, out) => { const h = low(u), row = lerp(58, h, t), [a0, a1] = E(row), a = lerp(a0, a1, u), q = at(row, a / 360, 1), nn = normal(q), comb = at(Math.min(row, 112), a / 360, tuck(a, Math.min(row, 112)))[0] - 1.2 - 4 * smooth(108, 130, row), wide = Math.max(comb, lerp(FX(row)[0], vol(row)[0] * .985 - 1.5, u ** .8)), rim = Math.min(smooth(0, .07, u), smooth(1, .93, u)), on = smooth(58, 94, row), up = -2.4 + 3.3 * on + 1.1 * Math.sin(Math.PI * u) * on - 2.5 * smooth(136, 156, row) ** 1.4, th = .9 * (.1 + .9 * rim * smooth(0, .06, 1 - t))
    let dark = clamp(.6 + (u - lerp(1.06, .92, smooth(84, 150, row))) * 6); for (const c of GAP) { const d = u - c, W = .05 * smooth(60, 80, row) + .03 * smooth(96, 150, row); dark = Math.max(dark, clamp(.6 + (d < 0 ? d * 25 : (W - d) * 12) - (W ? 0 : .6))) } const v = b.vert(add([lerp(q[0], wide, smooth(62, 82, row)), q[1], q[2]], nn, up + (out ? th : -th)), 'hair', [row, out ? -1.15 + 2.2 * dark : 2, 1.2 * smooth(60, 74, row)], [.7705, a - 90, h - row, 0], rowSkin('tress', [92, 108, 124, 138, 151], row)); b.n.splice(v * 3, 3, ...(out ? nn : nn.map(x => -x))); return v }
  for (const u of U) { O.push(range(0, 1, 1 / n).map(t => put(u, t, 1))); I.push(range(0, 1, 1 / n).map(t => put(u, t, 0))) }
  const quad = (a, b_, c, d) => b.ix.push(a, c, b_, b_, c, d), m = U.length - 1
  for (let k = 0; k < m; k++) { for (let i = 0; i < n; i++) { quad(O[k][i], O[k + 1][i], O[k][i + 1], O[k + 1][i + 1]); quad(I[k + 1][i], I[k][i], I[k + 1][i + 1], I[k][i + 1]) } quad(O[k][n], O[k + 1][n], I[k][n], I[k + 1][n]) }
  for (let i = 0; i < n; i++) { quad(I[0][i], O[0][i], I[0][i + 1], O[0][i + 1]); quad(O[m][i], I[m][i], O[m][i + 1], I[m][i + 1]) }
  // 後緣往臉頰收的內側：沒有這一面，從左後方看整片只剩一條細邊、後面露出一大塊臉頰。正側面看藏在長片後面，不會蓋到耳朵
  const V = range(0, 1, .125), lip = f => V.map(v => range(0, 1, 1 / n).map(t => { const h = low(1) + 27 * Math.max(0, Math.sin(Math.PI * Math.min(1, .05 + v))) ** 1.5 - 6 * v, row = lerp(108, h, t), a = E(row)[1], q = at(row, a / 360, 1), wide = vol(row)[0] * .985 - 1.5, D = 17 * smooth(110, 124, row) * (1 - .55 * smooth(.8, 1, t)), p = [lerp(q[0], wide, smooth(62, 82, row)) - .6 - 2.5 * smooth(104, 92, row) - D * v, q[1], q[2] + 1.2 + 4 * v], nn = [.35 * f, 0, -.94 * f]
    const i = b.vert(add(p, [0, 0, -1], f > 0 ? .35 : -.35), 'hair', [row, f > 0 ? -.5 + 1.1 * smooth(.55, 1, v) : 2, .7 * smooth(112, 126, row) * smooth(.97, .8, t)], [.7705, a - 90 + v * 6, h - row, 0], rowSkin('tress', [92, 108, 124, 138, 151], row)); b.n.splice(i * 3, 3, ...nn); return i }))
  const A = lip(1), B = lip(-1), w = V.length - 1
  for (let k = 0; k < w; k++) { for (let i = 0; i < n; i++) { quad(A[k][i], A[k + 1][i], A[k][i + 1], A[k + 1][i + 1]); quad(B[k + 1][i], B[k][i], B[k + 1][i + 1], B[k][i + 1]) } quad(A[k][n], A[k + 1][n], B[k][n], B[k + 1][n]) }
}
// 瀏海和她右臉旁的長髮：各是一整片，照正面圖描導線（[離中線, 高度]），尖端之間才切開。tips：[橫向位置, 留多長]
const FRONT = [
  { uv: 435, up: 1.5, guides: [[[7, 56.5], [9.8, 67], [11.2, 81], [8.5, 98], [1, 113]], [[4.5, 56.5], [4.6, 68], [2.6, 84], [-4, 102], [-12.5, 121]], [[2, 56.5], [-2.6, 67], [-7.5, 83], [-14, 101], [-21, 120]], [[-.5, 56.5], [-9.5, 66], [-16.5, 82], [-21.5, 100], [-26.5, 117.5]], [[-3, 56.5], [-16.5, 65.5], [-25, 82], [-29, 101], [-30.5, 122]]],
    tips: [[0, .72], [.05, .84], [.075, .79], [.2, .99], [.235, .82], [.27, .92], [.29, .87], [.41, 1.04], [.47, .74], [.52, .90], [.54, .86], [.66, 1.03], [.71, .78], [.76, .93], [.78, .87], [.9, 1.02], [.94, .88], [1, .93]] },
  { uv: 482, up: .9, back: 1, guides: [[[-3, 56.5], [-13.5, 65], [-22.5, 82], [-27.8, 104], [-31.5, 128], [-25.5, 155]], [[-5, 56.5], [-22, 65], [-32.5, 83], [-36.5, 105], [-37, 130], [-28, 158.5]], [[-6.5, 56.5], [-26.5, 65.5], [-37, 85], [-41, 104], [-41.2, 130], [-32.5, 155]]],
    tips: [[0, .93], [.12, .99], [.2, 1], [.27, .90], [.36, .97], [.5, 1], [.57, .99], [.62, .86], [.74, .96], [.84, .985], [.93, .96], [1, .88]] }]
// 臉側長片的後緣上半段不描邊：一條貫穿頭頂到下巴的黑線會像兩片殼的接縫
function guideSlab(b, { guides: G, tips, uv, up, back }) {
  const T = G.map(g => table(g.map((q, i) => [i, ...q]))), m = G[0].length - 1, U = range(0, 1, .0125), n = 40, O = [], I = []
  const len = u => { let k = 0; while (k < tips.length - 2 && tips[k + 1][0] < u) k++; return lerp(tips[k][1], tips[k + 1][1], clamp((u - tips[k][0]) / (tips[k + 1][0] - tips[k][0]))) }
  const at2 = (u, t) => { const g = clamp(u) * (G.length - 1), k = Math.min(G.length - 2, Math.floor(g)), A = T[k](t * m), B = T[k + 1](t * m); return mixv([...A], [...B], g - k) }
  const put = (u, t, out) => {
    const L = len(u), [x, row] = at2(u, t * L), a = ang(x, row), q = at(row, a / 360); if (back) q[2] *= lerp(1, 1.2, smooth(108, 152, row))
    const nn = normal(q), rim = Math.min(smooth(0, .05, u), smooth(1, .95, u)), on = smooth(0, .12, t), notch = Math.max(...tips.slice(1, -1).map(([c, l], i) => l < tips[i][1] && l < tips[i + 2][1] ? Math.exp(-(((u - c) / .035) ** 2)) * smooth(l - .45, l, t * L) : 0)), lift0 = lift(a, row)
    const h = lift0 + lerp(-1.6, up + 1.1, on) + .9 * Math.sin(Math.PI * u) * on - 1.3 * notch - 1.2 * smooth(.75, 1, t) ** 1.5, th = .8 * (.1 + .9 * rim * smooth(0, .05, 1 - t))
    let dark = 0; tips.forEach(([c, l], i) => { if (i && i < tips.length - 1 && l < tips[i - 1][1] && l < tips[i + 1][1]) { const d = u - c, W = (back ? .05 : .035) * smooth(l - (back ? .7 : .4), 1, t * L); dark = Math.max(dark, clamp(.6 + (d < 0 ? d * 25 : (W - d) * 12) - (W ? 0 : .3))) } })
    const v = b.vert(add(q, nn, h + (out ? th : -th)), 'hair', [row, out ? -.32 + 1.5 * dark : 2, 1.15 * smooth(58, 72, row) * (back ? 1 - smooth(.84, .9, u) * smooth(140, 108, row) : 1)], [.77, uv + u * 38, (1 - t) * 60, 0], bandSkin(back ? CH : FR, ang(...at2(u, L)), row)); b.n.splice(v * 3, 3, ...(out ? nn : nn.map(w => -w))); return v }
  for (const u of U) { O.push(range(0, 1, 1 / n).map(t => put(u, t, 1))); I.push(range(0, 1, 1 / n).map(t => put(u, t, 0))) }
  // u 往她的右邊走，角度變小，所以面的方向跟其他片相反
  const quad = (a, b_, c, d) => b.ix.push(a, b_, c, b_, d, c), e = U.length - 1
  for (let k = 0; k < e; k++) { for (let i = 0; i < n; i++) { quad(O[k][i], O[k + 1][i], O[k][i + 1], O[k + 1][i + 1]); quad(I[k + 1][i], I[k][i], I[k + 1][i + 1], I[k][i + 1]) } quad(O[k][n], O[k + 1][n], I[k][n], I[k + 1][n]) }
  for (let i = 0; i < n; i++) { quad(I[0][i], O[0][i], I[0][i + 1], O[0][i + 1]); quad(O[e][i], I[e][i], O[e][i + 1], I[e][i + 1]) }
}
