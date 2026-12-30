import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { fitPaint } from './hair.js'
import { armPoint, armSkin, torsoSkin } from './body.js'
import { chainSkin, JACKET } from './rig.js'
import { soften, slab } from './shade.js'
import { bodyUV, sleeveUV, flapUV, bagUV, pocketUV } from './paint.js'
// 小桃的白色連帽短外套：穿在肩上、前面敞開、短袖捲邊、下襬鬆緊帶。帽子平放在肩膀和背後
// 衣身：[列, 半寬, 前, 後, 前面開口的一半（離中線多遠）]
const shell = table([[164, 21, 14, 25, 17.0], [168, 28, 16.5, 29, 17.785714285714285], [172, 37, 19.5, 32, 18.571428571428573], [176, 46, 23, 34.6, 19.357142857142858], [180, 51.5, 26.5, 36.6, 20.142857142857142], [186, 54.5, 31, 38.5, 21.071428571428573], [196, 56, 38, 40.6, 22.285714285714285], [206, 57, 44.5, 42.4, 23], [216, 58, 50.4, 43.4, 23], [226, 59.5, 55, 44.2, 23], [236, 62, 57.4, 45, 23], [256, 67, 59, 46.8, 23.4], [280, 71.5, 60, 49.4, 24.4], [310, 77.5, 60.6, 54, 26], [338, 82.5, 60, 61, 28], [352, 84, 59, 63, 30], [364, 81, 56, 61, 31.5], [373, 77.5, 53, 57.6, 32.5], [384, 75.5, 51.4, 55, 33.5]])
export const COAT_HEM = 383
const gapOf = (x, w) => Math.asin(clamp(x / w, 0, .99) ** 1.1) / (Math.PI * 2)
const turn = (row, v) => { const [w, , , x] = shell(row), g = gapOf(x, w); return g + (1 - 2 * g) * v }
// 手肘的空間：第 204～340 列往內收，最深約 3.5 公分，全在側面；正面不動、背面只收一點（量法：同一格姿勢，看黑色手肘從衣身冒出來的面積）。每項是 [中心列, 往上幾列, 往下幾列, 收多深]
const ROOM = [[269.7, 65.8, 52.6, 12.6], [291.6, 65.8, 48.2, 4.2]], ROOM_BACK = .3
const room = (row, p) => { for (const [at, up, dn, deep] of ROOM) { const t = (row - at) / (row < at ? up : dn); if (Math.abs(t) >= 1) continue; const r = Math.hypot(p[0], p[2]) || 1, c = p[2] / r, w = Math.min(1, (p[0] / r) ** 2 + (c < 0 ? c * c * ROOM_BACK : 0)), q = 1 - deep * (1 - t * t) ** 2 * w / r; p = [p[0] * q, p[1], p[2] * q] } return p }
// bare＝不收窄的位置，搖擺骨放在這裡：骨頭跟以前一模一樣，下襬才不會跟著往內垂
export function jacketAt(row, v, out = 0, bare = false) {
  const [w, f, k] = shell(row), u = turn(row, v), a = smooth(225, 300, row) * smooth(369, 359, row), e = smooth(0, .1, Math.min(v, 1 - v)), pf = a * e * (1.7 * Math.sin(u * 6.283 * 3 + .8 + row * .035) + .9 * Math.sin(u * 6.283 * 5 + 2.1 - row * .05) + .5 * Math.sin(u * 6.283 * 9 + 1.3 * Math.sin(row * .05)) + .2 * Math.sin(row * .16 + u * 21)) - (Math.abs(row - 364) < 1.6 ? 1.2 : 0) + 1.6 * smooth(312, 345, row) * smooth(.25, -.5, Math.cos(u * 6.283)) + out
  const [x, z] = section(u, w + pf, f + pf, k + pf, 2.2); const p = [x, Y(row) - (row > 340 ? 3 * smooth(340, 383, row) * Math.cos(u * 6.283) : 0), z]; return bare ? p : room(row, p) }
const sideOf = (row, v) => { const s = Math.sin(turn(row, v) * Math.PI * 2); return [s, Math.abs(s)] }
const blend = (A, B, k) => { const o = {}; for (const [n, w] of A) o[n] = (o[n] || 0) + w * (1 - k); for (const [n, w] of B) o[n] = (o[n] || 0) + w * k; return Object.entries(o) }
const toSide = (L, s) => s > 0 ? L : L.map(([n, w]) => [n.replace(/L(_\d+)?$/, 'R$1'), w])
// 肩膀那一段跟著袖子一起動（同樣的權重），接縫才不會裂開
const topSkin = (row, v) => { const [s, a] = sideOf(row, v), k = .75 * smooth(.62, .98, a) * smooth(232, 198, row); return blend(torsoSkin(row), toSide(armSkin(clamp(row, 184, 204)), s), k) }
// 下襬：側邊和背面有六成跟著骨盆，彎腰、歪胯時短褲才不會從外套旁邊穿出來；前面敞開的兩片照樣飄
export const skinAt = (row, v) => { const c = clamp(v), bk = smooth(.25, -.5, Math.cos(turn(row, v) * Math.PI * 2)), k = lerp(.62, .94, bk) * smooth(lerp(296, 284, bk), lerp(352, 330, bk), row) * lerp(.4, 1, smooth(0, .24, Math.min(c, 1 - c))), L = chainSkin('jacket', JACKET, c * (JACKET.n - 1), row, topSkin(row, v), 44); if (k < .001) return L
  const T = [...L].sort((a, b) => b[1] - a[1]).slice(0, 3), m = T.reduce((q, x) => q + x[1], 0); return [...T.map(([a, w]) => [a, w / m * (1 - k)]), ['hips', k]] }
// 領口：前面開到胸口，往後繞過脖子
const rimRow = v => { const e = Math.min(v, 1 - v) * 2; return lerp(lerp(212, 181, smooth(0, .22, e)), 167, smooth(.2, .75, e)) }
// ---- 帽子：沿著領口繞一圈往外翻的厚邊，背後再垂一個帽兜
const HB = [.36, .5, .64]
const flap = (t, v, lift = 0) => { const e = Math.min(v, 1 - v) * 2, r0 = rimRow(v), p = jacketAt(r0, v), l = Math.hypot(p[0], p[2]) || 1, nx = p[0] / l, nz = p[2] / l, sd = smooth(.12, .4, e), bk = smooth(.62, .95, e)
  const W = lerp(lerp(9, 27, sd), 23, bk) + lift, H = lerp(lerp(3.2, 16.5, sd), 22, bk) + lift * .8, D = lerp(lerp(9, 8.5, sd), 17, bk), a = clamp(t) * Math.PI, o = -2.6 + W * (1 - Math.cos(a)) / 2, up = H * Math.sin(a) ** .85 - D * smooth(.45, 1, t) - 1.5 * (1 - t)
  const wob = .9 * Math.sin(v * 41) * Math.sin(a) * sd; return [p[0] + nx * (o + wob), p[1] + up + wob * .5, p[2] + nz * o + 2.4 * (1 - sd) * Math.sin(a)] }
const hoodSkin = (v, t) => { const r = rimRow(v), [s, a] = sideOf(r, v), k = .55 * smooth(.6, .95, a) * smooth(.3, 1, t); return blend(torsoSkin(clamp(r, 176, 200)), toSide(armSkin(188), s), k) }
const bag = (t, u, g = 0) => { const v = lerp(.262, .738, u), c = Math.sin(u * Math.PI), r = lerp(174, lerp(190, 236, c ** .7), t), p = jacketAt(r, v), l = Math.hypot(p[0], p[2]) || 1, b = (2 + 21 * c ** .6) * (1 - Math.abs(2 * clamp(t * .97 + .03) - 1) ** 3.2) ** .5 + .9 + g; return [p[0] + p[0] / l * b * .55, p[1] + 5 * c * (1 - t), p[2] + p[2] / l * b] }
export const jacketChains = () => {
  const out = []; for (const [i, v] of HB.entries()) out.push({ name: 'hood' + i, parent: 'chest2', pts: [178, 198, 218, 238].map(r => { const p = jacketAt(r, v, 0, true); return [p[0], p[1], p[2] - 9] }), stiff: 60, grav: 6 })
  const q = jacketAt(346, PULLV, 2.5); out.push({ name: 'pull', parent: 'jacket' + Math.round(PULLV * (JACKET.n - 1)) + '_3', pts: [0, 14, 29, 44, 60].map(d => [q[0], q[1] - d, q[2] + .6]), stiff: 16, grav: 26 }); return out }
const PULLV = .965
// 貼在曲面上的圓角方塊：P(s, t, 高度)，s、t 都是 -1～1
const strip = (b, L, w, mat, skinOf, o = {}) => b.strand({ id: 0, mat, nA: 4, line: .4, calm: .8, skin: q => skinOf(q), pts: L.map(q => ({ ...q, w: q.w ?? w, th: o.th ?? .35 })), ...o })
// 布料圖下面多了頭髮那一塊，座標跟著縮
export function jacket(b) { jacket0(b); fitPaint(b) }
function jacket0(b) {
  b.tag('coat'); const V0 = b.p.length / 3, round = p => { const k = .55 * Math.sin(p[1] * .11) + .35 * Math.sin(p[1] * .043 + 1); const h = smooth(6, -26, p[2]); return [(p[0] + p[2] * k * .5) * lerp(1, .62, h), lerp(6, 46, h), p[2] * 1.15 - p[0] * k * .5] }
  const rowOf = (t, v) => lerp(rimRow(v), COAT_HEM, t)
  b.loft({ ts: [...range(0, .84, .042), .87, .895, .908, .92, .94, .965, .985, 1], nA: 72, closed: false, bands: [[-1, 'paint']], line: t => 1.75, skin: (t, v) => skinAt(rowOf(t, v), v), extra: (t, v) => bodyUV(rowOf(t, v), v), point: (t, v) => jacketAt(rowOf(t, v), v) }); soften(b, V0, round, .62)
  // 裡面那一層：領口、下襬和敞開的前面看得到
  b.loft({ ts: [0, .1, .2, .3, .4, .5, .6, .7, .8, .87, .91, .94, 1], nA: 48, closed: false, flip: true, bands: [[-1, 'lining']], line: 0, skin: (t, v) => skinAt(rowOf(t, v), v), point: (t, v) => jacketAt(rowOf(t, v), v, t > .99 ? -1.5 : -2.3) })
  b.loft({ ts: [0, 1], nA: 72, closed: false, bands: [[-1, 'jacket']], line: 0, skin: (t, v) => skinAt(COAT_HEM, v), point: (t, v) => jacketAt(COAT_HEM, v, -1.5 * t) })
  // 前襟的厚度：外面那一層和內裡之間補一條邊
  for (const s of [0, 1]) b.loft({ ts: [...range(0, .84, .042), .87, .895, .908, .92, .94, .965, .985, 1], nA: 1, closed: false, flip: !!s, bands: [[-1, 'jacket']], line: 0, skin: t => skinAt(rowOf(t, s), s), point: (t, u) => jacketAt(rowOf(t, s), s, -1.5 * u) })
  const onCoat = (row, v, g = .5) => { const p = jacketAt(row, v, g), l = Math.hypot(p[0], p[2]) || 1; return { p, n: [p[0] / l, .1, p[2] / l], row, v } }, cs = q => skinAt(q.row, q.v)
  // 帽子
  { const g = b.p.length / 3; b.loft({ ts: range(0, 1, .0834), nA: 56, closed: false, bands: [[-1, 'paint']], line: 1.75, skin: (t, v) => hoodSkin(v, t), extra: flapUV, point: (t, v) => flap(t, v) }); soften(b, g, p => [p[0] * .7, lerp(26, 60, smooth(0, -24, p[2])), p[2]], .55) }
  b.loft({ ts: range(0, 1, .167), nA: 56, closed: false, flip: true, bands: [[-1, 'lining']], line: 0, skin: (t, v) => hoodSkin(v, t), point: (t, v) => flap(t, v, -1.6) })
  const bagSkin = (t, u) => { const f = clamp((lerp(.262, .738, u) - HB[0]) / (HB[2] - HB[0])) * 2, i = Math.min(1, Math.floor(f)), w = f - i, k = smooth(.1, .5, t) * Math.sin(u * Math.PI) ** .5, j = Math.min(2, Math.floor(t * 3)); return [...torsoSkin(lerp(180, 210, t)).map(([a, x]) => [a, x * (1 - k)]), [`hood${i}_${j}`, k * (1 - w)], [`hood${i + 1}_${j}`, k * w]] }
  { const g = b.p.length / 3; b.loft({ ts: [0, .1, .22, .36, .5, .64, .77, .88, .95, 1], nA: 32, closed: false, bands: [[-1, 'paint']], line: 1.05, skin: bagSkin, extra: bagUV, point: (t, u) => bag(t, u) }); soften(b, g, p => [p[0] * .6, 52, p[2] - 14], .6) }
  // 拉鍊：兩邊銀色的齒和桃紅色織帶，最下面銀色拉鍊頭
  for (const s of [0, 1]) { const V = d => s ? 1 - d : d, L = [...range(.62, .1, .13).map(t => ({ p: flap(t, V(.004)), n: [s ? -.4 : .4, .2, 1], row: 212, v: V(0) })), ...range(208, 382, 8).map(r => onCoat(r, V(0), .4))]
    b.strand({ id: 0, mat: 'steel', nA: 6, line: .5, calm: .2, skin: cs, pts: L.filter(q => q.row >= 212 && q.p[1] < Y(215)).map(q => ({ ...q, w: 1.1, th: .55 })) })
    for (const r of range(217, 374, 3.4)) slab(b, (x, y, o) => { const p = jacketAt(r + y * 1.3, V(.001), .9 + o); return [p[0] + x * 2.3 + (s ? -.5 : .5), p[1], p[2]] }, .7, 'metal', () => skinAt(r, V(0)), { nA: 4, line: .45, pow: 1, lite: true })
    strip(b, range(212, 379, 11.9).map(r => onCoat(r, V(.0135 + .0035 * smooth(228, 213, r)), .55 + 2.6 * smooth(232, 216, r))), 1.35, 'orange', cs, { line: .5, th: .5 }); strip(b, range(.05, .92, .087).map(t => { const p = flap(t, V(.017 - .009 * smooth(.3, .95, t)), .6), q = flap(t, V(.017 - .009 * smooth(.3, .95, t)), -.6); return { p, n: p.map((x, i) => x - q[i]), t, w: 1.35 * smooth(0, .12, t) } }), 1.35, 'orange', q => hoodSkin(V(.017), q.t), { line: .5, th: .5 })
    slab(b, (x, y, o) => { const p = jacketAt(377 + y * 5.5, V(.001), o + .6); return [p[0] + x * 2.6, p[1] - 1.5, p[2]] }, 1.8, 'metal', () => skinAt(377, V(0)), { nA: 16, line: .7 }) }
  // 胸前的桃紅織帶：上面黑色插扣、下面銀色方框
  for (const s of [0, 1]) { const vAt = r => { const v = lerp(.082, .108, (r - 192) / 60); return s ? 1 - v : v }, dv = .017, P = (r0, r1, k = 1) => (x, y, o) => { const r = lerp(r0, r1, .5 + .5 * y), p = jacketAt(r, vAt(r) + x * dv * k * (s ? -1 : 1), o + .5); return p }, sk = (r0, r1) => (x, y) => skinAt(lerp(r0, r1, .5 + .5 * y), vAt(220)), fl = !!s
    b.loft({ ts: range(190, 256, 6.6), nA: 8, flip: !fl, bands: [[-1, 'orange']], line: .85, skin: r => skinAt(r, vAt(220)), point: (r, u) => { const q = u * 6.283 + .39, f = v => Math.sign(v) * Math.abs(v) ** .3, S = -f(Math.sin(q)), C = f(Math.cos(q)), p = jacketAt(r, vAt(r) + S * dv * (s ? -1 : 1), .4 + .55 * (1 + C)); return p } }); for (const x of [-.8, .8]) strip(b, range(209, 252, 6).map(r => { const p = jacketAt(r, vAt(r) + x * dv * (s ? -1 : 1), 1.65); return { p, n: [p[0], 0, p[2]], row: r, v: vAt(r) } }), .28, 'webline', cs, { line: 0 })
    slab(b, P(190.5, 208.5, 1.4), 3, 'steel', sk(192, 208), { flip: fl, pow: .3 }); slab(b, (x, y, o) => P(196, 199.4, 1.12)(x, y, o + 3), .25, 'slot', sk(196, 199), { flip: fl, pow: .3, line: 0, lite: true }); slab(b, (x, y, o) => P(200.8, 207, 1.02)(x, y, o + 2.8), 1.1, 'gun', sk(200, 207), { flip: fl, pow: .3, line: .5 })
    if (s) slab(b, P(218, 226, 1.3), 2.2, 'steel', sk(218, 226), { flip: fl, pow: .3 }); else for (const r of [216, 224, 230]) strip(b, range(-1, 1, .25).map(x => { const p = jacketAt(r, vAt(r) + x * dv * .82, 1.75); return { p, n: [p[0], 0, p[2]], row: r, v: vAt(r) } }), .55, 'orangeD', cs, { line: 0 })
    slab(b, P(252, 269, 1.55), 1.5, 'metal', sk(252, 269), { flip: fl, pow: .25 }); slab(b, (x, y, o) => P(256, 265, 1.05)(x, y, o + 1.4), .3, 'jacket', sk(256, 265), { flip: fl, pow: .25, line: .6 }) }
  // 兩側的大口袋：厚的立體袋身、上面一片蓋子
  for (const s of [0, 1]) { const v0 = .172, dv = .052, fl = !!s, V = x => s ? 1 - v0 - x * dv : v0 + x * dv, P = (r0, r1, k, sl = 0) => (x, y, o) => jacketAt(lerp(r0, r1, .5 + .5 * y) + sl * x, V(x * k), o), sk = (r0, r1) => (x, y) => skinAt(lerp(r0, r1, .5 + .5 * y), V(x))
    slab(b, P(298, 349, 1, 1.5), 8, 'paint', sk(298, 349), { flip: fl, nA: 24, pow: .22, dome: 1.2, uv: (x, y) => pocketUV(lerp(.3, 1, .5 + .5 * y), .5 + .5 * x) }); slab(b, (x, y, o) => P(292, 313, 1.07, 2.5)(x, y, o + (o > 0 ? 6.8 : 0)), 3, 'paint', sk(292, 313), { flip: fl, nA: 24, pow: .22, dome: .5, uv: (x, y) => pocketUV(lerp(0, .27, .5 + .5 * y), .5 + .5 * x) })
  }
  // 右前襟的吊飾：銀色掛勾、對折的寬織帶（看得到後面那一片和中間的洞）、尾端銀色墜子
  { const q = jacketAt(346, PULLV, 2.5), at = (x, d, z = 0) => [q[0] + x, q[1] - d, q[2] + .6 + z], ps = d => { const f = clamp(d / 15, 0, 3.999), k = Math.floor(f); return [['pull_' + k, 1]] }
    b.loft({ ts: range(0, 1, 1 / 12), nA: 6, bands: [[-1, 'gun']], line: .8, skin: () => skinAt(346, PULLV), point: (t, u) => { const a = t * 6.283, c = u * 6.283, R = 1 + .24 * Math.cos(c); return at(3.9 * R * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .75, 1 - 5.2 * R * Math.cos(a), 1.1 * Math.sin(c)) } })
    slab(b, (x, y, o) => at(x * 2.2, 7.6 + y * 2.6, o), 1.7, 'gun', () => ps(8), { nA: 8, pow: .5, line: .7 }); slab(b, (x, y, o) => at(x * 3.4, 11.6 + y * 2.2, o), 1.9, 'gun', () => ps(10), { nA: 8, pow: .3, line: .8 })
    const band = (mat, z0, x0, w, d1) => b.loft({ ts: range(0, 1, .125), nA: 8, flip: true, caps: [true, true], bands: [[-1, mat]], line: .9, skin: t => ps(lerp(11, d1, t)), point: (t, u) => { const c = Math.cos(u * 6.283 + .39), s = Math.sin(u * 6.283 + .39), f = v => Math.sign(v) * Math.abs(v) ** .4, k = smooth(0, .22, t), W = lerp(2.9, w, k); return at(x0 * smooth(.12, 1, t) + f(c) * W, lerp(12, d1, t), z0 * smooth(.05, .5, t) + .6 * f(s) + .7 * Math.sin(t * 5)) } })
    band('orangeD', -2.6, 3.2, 3.3, 56); band('orange', .5, -1.1, 3.7, 59)
    slab(b, (x, y, o) => at(x * 3.3 + .1, 15.8 + y * 1.7, o), 1.9, 'orangeD', () => ps(14), { nA: 8, pow: .3, line: .7 })
    slab(b, (x, y, o) => at(x * 4.2 - .8, 57.6 + y * 1.5, o + .4), 1.5, 'orange', () => ps(56), { nA: 8, pow: .3, line: .8 })
    b.loft({ ts: [0, .12, .2, .85, 1], nA: 8, bands: [[-1, 'gun']], caps: [true, true], line: .7, skin: () => ps(59), point: (t, u) => { const a = u * 6.283, w = t < .1 ? 1 : t < .15 ? 1.7 : t < .5 ? 1.2 : t < .9 ? 1.35 : .8; return at(w * Math.sin(a) - .3, lerp(58, 71, t), w * .8 * Math.cos(a)) } }) }
  // 袖子：寬的短袖，袖口反摺一圈；外側有口袋、桃紅織帶、小標籤
  const g = table([[180, 1.5], [186, 4.6], [194, 8.4], [206, 12.4], [222, 15], [240, 16.4], [252, 16.8], [262, 16.2]])
  const wv = (r, u) => (.7 * Math.sin(u * 6.283 * 4 + r * .11) + .5 * Math.sin(r * .3 + 3 * Math.sin(u * 6.283 + 1))) * smooth(196, 222, r) * smooth(250, 240, r) - 1.4 * Math.exp(-(((r - 249) / 2.2) ** 2)), AP = (r, u, o = 0) => armPoint(r, u, g(r)[0] + wv(r, u) + o)
  for (const mirror of [false, true]) {
    const g0 = b.p.length / 3, mid = p => { const r = 746 - p[1], c = armPoint(clamp(r, 184, 262), .25, 0), d = armPoint(clamp(r, 184, 262), .75, 0), x = Math.abs(p[0]); return [(x - (c[0] + d[0]) / 2) * Math.sign(p[0]), p[1] - (c[1] + d[1]) / 2 + 4, p[2] - (c[2] + d[2]) / 2] }
    b.loft({ ts: [180, 183, 186.5, 191, 197, 204, 211, 218, 225, 232, 238, 243, 246.5, 249], nA: 32, mirror, bands: [[0, 'paint']], line: r => 1.75 * smooth(188, 200, r), skin: armSkin, extra: sleeveUV, point: (r, u) => AP(r, u) })
    // 袖口：反摺的一圈，比袖子寬、上緣有台階、裡面看得到內裡
    { const C = [[248.6, .2], [249, 2.6], [250.4, 3.3], [255, 3.4], [260.6, 3.2], [262, 2.2], [261.6, .8]], cf = [[250.6, 0], [250.8, 0], [251.4, 0], [255, 0], [260, 0], [263, 0], [263, 0]]
      b.loft({ ts: C.map((_, i) => i), nA: 32, mirror, bands: [[-1, 'paint']], line: 1.75, skin: i => armSkin(C[Math.round(i)][0]), extra: (i, u) => sleeveUV(cf[Math.round(i)][0], u), point: (i, u) => { const [r, o] = C[Math.round(i)]; return AP(r, u, o) } }) }
    soften(b, g0, mid, .45)
    b.loft({ ts: range(0, 1, .334), nA: 32, mirror, flip: true, bands: [[-1, 'lining']], line: 0, skin: t => armSkin(lerp(261.6, 236, t)), point: (t, u) => AP(lerp(261.6, 236, t), u, lerp(.8, -2, t)) })
    // 袖子外側：口袋（蓋子、袋身）、寬織帶從口袋上緣掛到袖口、下面一塊布標
    const U = .25, Q = (r0, r1, w, u0 = U) => (x, y, o) => AP(lerp(r0, r1, .5 + .5 * y), u0 + x * w, o), sk = (r0, r1) => (x, y) => armSkin(lerp(r0, r1, .5 + .5 * y))
    slab(b, Q(206, 238, .088), 3.6, 'paint', sk(206, 238), { mirror, nA: 16, pow: .25, uv: (x, y) => pocketUV(lerp(.3, 1, .5 + .5 * y), .5 + .5 * x) }); slab(b, (x, y, o) => Q(202, 215, .096)(x, y, o + (o > 0 ? 3.4 : 0)), 2, 'paint', sk(202, 215), { mirror, nA: 16, pow: .25, uv: (x, y) => pocketUV(lerp(0, .27, .5 + .5 * y), .5 + .5 * x) })
    slab(b, (x, y, o) => Q(209, 252, .032, .262)(x, y, o + (o > 0 ? 4.4 : 0)), 1.3, 'orange', sk(209, 252), { mirror, nA: 16, pow: .15 }); slab(b, (x, y, o) => Q(205, 213, .048, .262)(x, y, o + (o > 0 ? 5 : 0)), 2.2, 'orange', sk(205, 213), { mirror, pow: .35, nA: 12 }); slab(b, (x, y, o) => Q(213.4, 216.6, .04, .262)(x, y, o + (o > 0 ? 5 : 0)), 1.8, 'orangeD', sk(213, 217), { mirror, pow: .35, nA: 12 })
    slab(b, (x, y, o) => Q(228, 233.5, .042, .262)(x, y, o + (o > 0 ? 5 : 0)), 1.8, 'steel', sk(228, 233), { mirror, pow: .3, nA: 12 }); for (const e of [-.74, .74]) b.strand({ id: 0, mat: 'webline', mirror, nA: 3, line: 0, calm: .8, skin: q => armSkin(q.row), pts: range(218, 251, 5.5).map(r => { const p = AP(r, .262 + e * .032, 5.9), c = AP(r, .762, 0); return { p, n: p.map((v, i) => v - c[i]), row: r, w: .3, th: .15 } }) })
    slab(b, Q(240.5, 247.5, .105, .245), 2.4, 'jacket', sk(241, 248), { mirror, nA: 16, pow: .2 })
  }
}
