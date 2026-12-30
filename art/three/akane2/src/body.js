import { fitPaint } from './hair.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { torsoUV, shortsRow, legUV, pattern, SIZE, T } from './paint.js'
import { along } from './rig.js'
import { HAND, at } from './hand.js'
const ARM = armKit()
export const armPoint = ARM.armPoint
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 15.5, 11, 21], [166, 16, 11, 24], [170, 25, 13, 27], [174, 37, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 40, 35.5], [216, 49.5, 48, 35.5], [226, 50, 54, 33], [236, 50, 55, 30], [246, 47.5, 51.5, 28],
  [256, 44.5, 48, 27.5], [266, 42, 46, 28], [278, 40.5, 45, 28.5], [290, 42, 45, 28.5], [300, 46, 46, 27], [310, 49.5, 47, 26.5], [320, 55, 47, 30], [330, 57.5, 47, 34], [340, 61.5, 44, 39], [350, 65, 43, 42.5], [360, 67.5, 41, 44.5], [370, 69.5, 39.5, 44.5], [380, 69, 38, 41], [388, 63, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 33.5, 1, 38], [392, 36, 33, 2, 36], [410, 36, 32.5, 2.5, 34.5], [430, 35, 30, 3, 32.5], [450, 34.5, 27, 3, 29.5], [470, 34, 23.5, 2, 26.5], [490, 33.5, 20.8, 1.5, 23], [510, 32.5, 19, 1.5, 21.5], [530, 33, 18.8, -.5, 21.5], [550, 35.5, 18.8, -7, 21.5], [570, 37, 20, -12.5, 21], [590, 37.5, 20.3, -14, 20.5], [610, 37.5, 17.6, -13.5, 18], [630, 37.5, 14.4, -13, 15.6], [650, 36.5, 11.8, -12.5, 14], [670, 35.5, 10.8, -11.5, 13], [692, 35, 11, -11, 13], [706, 35.4, 10.6, -10.6, 13.2], [720, 35.6, 10.2, -10.4, 12.8]])
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[416, 0, 0, 0, 0], [440, 1.6, .4, 1.8, 0], [470, 1, 1.2, 1.2, .4], [492, .2, 1.7, .4, .4], [512, .2, .8, .2, 0], [530, .5, .3, .4, 0], [546, -.9, -.9, -.6, .2], [558, .4, -1.1, -.4, .8], [574, 1.7, -.2, 0, 1.3], [598, .4, 2, .2, 1.4], [618, -.5, 1.2, .2, .4], [642, -.7, -.3, 0, -.3], [668, 0, 0, 0, 0], [684, .9, .5, 0, 0], [696, .2, 1, 0, 0], [706, 0, 0, 0, 0], [720, 0, 0, 0, 0]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
export const armSkin = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
export const legSkin = along([[386, 'hips'], [406, 'hipL'], [424, 'thT0L'], [444, 'thT0L'], [466, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套。後側早一點交給大腿（半轉的 hip 骨接在中間），蹲下時布才會順著大腿走
// HIP：[後側, 前側] 從哪一列開始離開骨盆、哪一列是 hip、哪一列完全跟大腿
const HIP = { a: [326, 380], b: [389, 403], c: [424, 426] }, even = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15) // 差不多等速，拉伸才會平均攤在每一排
const hipMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(HIP[n][1], HIP[n][0], k)); return [even(a, b, row), even(b, c, row)] } // [離開骨盆多少, 其中多少是整條大腿]
const pack = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）：p＝點的位置
export const thighSkin = p => { const row = 746 - p[1]; if (row > HIP.c[1] + 4) return legSkin(row); const [m, t] = hipMix(row, p[2]); return pack({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右兩邊各跟自己的腿，中線兩邊平均
const pelvisSkin = p => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = hipMix(row, p[2]), q = smooth(-26, 26, p[0]); if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return pack({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
// 褲口：站著時前面高度不變，後面長 2.6 公分、稍微寬一點
const back = u => (.5 - .5 * Math.cos(u * Math.PI * 2)) ** 1.6, hemRow2 = u => 396 + 3 * Math.cos((u - .75) * Math.PI * 2) + 11 * back(u), ease = u => 1 * back(u)
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, c = Math.cos(a), cap = c > 0 ? 1.5 * Math.exp(-(((row - 526) / 11) ** 2)) * c ** 3 : -.9 * Math.exp(-(((row - 534) / 9) ** 2)) * c * c; const m = muscle(row), S = Math.sin(a); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (c > 0 ? m[2] : m[3])) * c + cap] }
const both = f => { f(false); f(true) }
// 前臂在手腕前慢慢從圓變成手掌根的扁，最後一圈直接交給手（HAND.build 用同一圈點）
const WRIST = 337.6, wristSkin = r => { const k = smooth(330, 353, r), o = armSkin(Math.min(r, 330)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [['foTw2L', 1 - k], ['handL', k]] }
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1]]), palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) }
const foreArm = (r, u) => { const k = smooth(312, 344, r), p = armPoint(r, u); return k <= 0 ? p : p.map((v, i) => lerp(v, palmPoint((r - 351) / .894, u)[i], k)) }
const ball = (p, n) => { const s = Math.sign(p[0]) || 1, q = [(p[0] - s * 38) / 26, (p[1] - Y(212)) / 36, (p[2] + 9) / 22], l = Math.hypot(...q) || 1, k = .85 * smooth(Y(222), Y(204), p[1]) * smooth(26, 40, Math.abs(p[0])), m = q.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
const ballSoft = (p, n) => { const m = ball(p, n), k = smooth(50, 38, Math.abs(p[0])); return n.map((v, i) => lerp(v, m[i], k)) }
const SKIN_IN = .5, skinIn = r => lerp(1.5, SKIN_IN, smooth(180, 194, r)) * smooth(166, 176, r), SHO = ARM.shoulder({ inset: SKIN_IN, torso, torsoSkin, bones: armSkin })
const WO = at(0, 0, 0), WD = (() => { const q = at(1, 0, 0).map((v, i) => v - WO[i]), l = Math.hypot(...q); return q.map(v => v / l) })()
const wrist = (p, n) => { const q = p.map((v, i) => v - WO[i]), t = q[0] * WD[0] + q[1] * WD[1] + q[2] * WD[2], k = .88 * smooth(-62, -34, t) * smooth(24, 6, t); if (k <= 0) return n; const r = q.map((v, i) => v - WD[i] * t), l = Math.hypot(...r) || 1, m = r.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
export const skin = b => { b.den = [.45, .62]; skinMesh(b); b.den = null }
function skinMesh(b) {
  b.tag('base'); const G0 = b.p.length / 3
  both(mirror => {
    // 肩頭是從身體長出來的一整片，接到上臂；手肘那一段排得密，彎起來才有骨頭的角
    ARM.limb(b, { SHO, raw: true, rows: [...range(316, WRIST - 1, 3), WRIST], bend: wristSkin, point: foreArm, mirror, normalFrom: (p, n) => (Math.abs(p[0]) > 70 ? wrist : ballSoft)(p, n) })
    b.loft({ raw: true, ts: [...range(388, 414, 2), ...range(416, 452, 4), ...range(462, 498, 12), ...range(506, 560, 6), ...range(570, 690, 10), 698, 706, 714, 720], nA: 28, mirror, bands: [[0, 'skin']], skin: (r, u, p) => thighSkin(p), shade: (r, u) => .8 * (1 - smooth(3, 8, r - hemRow2(u))), point: (r, u) => legPoint(r, u, -3 * smooth(1, -7, r - hemRow2(u))) })
  })
  blush(b, G0, WARM); shineSkin(b)
}
const WARM = [[33, Y(527), 21, 15, .55], [61, Y(190), -2, 15, .4], [96, Y(280), -27, 11, .55], [35, Y(686), -8, 13, .3], [35, Y(404), 26, 20, .22], [82, Y(262), 0, 14, .16]]
const blush = (b, from, L) => { for (let i = from; i < b.p.length / 3; i++) { const x = Math.abs(b.p[i * 3]), y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; let k = 0; for (const [a, c, d, r, w] of L) k = Math.max(k, w * Math.exp(-((x - a) ** 2 + (y - c) ** 2 + (z - d) ** 2) / r ** 2)); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.965, .66, .6][q], k); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.84, .5, .47][q], k) } } }
function shineSkin(b) {
  const put = (mirror, f, w, n, m = 'gloss', skin) => b.strand({ id: 0, mat: m, mirror, nA: 5, line: 0, calm: .9, skin: q => skin(q.row), pts: range(0, 1, 1 / 14).map(t => { const { p, row, k = 1 } = f(t); return { p, n: n(t), w: Math.max(.04, w * k * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) })
  const leg1 = (r0, r1, u0, u1, w, mir, m) => put(mir, t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t); return { p: legPoint(row, u, .12), row } }, w, t => { const a = lerp(u0, u1, t) * 6.283; return [Math.sin(a), .05, Math.cos(a)] }, m, legSkin)
  for (const mir of [false, true]) { const s = mir ? .06 : -.02 // 光從她右前方來
    leg1(406, 492, s, s + .012, 1.15, mir); leg1(420, 468, s + .034, s + .038, .4, mir); leg1(560, 640, s + .012, s + .024, .8, mir); leg1(646, 660, s + .024, s + .024, .45, mir)
    if (!mir) { leg1(512, 522, -.05, -.045, 1.3, mir); leg1(541, 546, -.085, -.03, .42, mir, 'fold'); leg1(546, 541, .03, .085, .42, mir, 'fold'); leg1(521, 533, .118, .105, .3, mir, 'fold') }
    leg1(531, 534, .43, .57, .4, mir, 'fold') }
}
export function hands(b) {
  both(mirror => { b.tag('hand'); HAND.build(b, { mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a, ring: Array.from({ length: 28 }, (_, m) => ({ p: foreArm(WRIST, m / 28), skin: wristSkin(WRIST) })) }) })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
import { neckShape, neckPoint, yokePoint } from './neck.js'
export const neck = b => { b.den = [.6, .75]; neckMesh(b); b.den = null }
function neckMesh(b) {
  b.tag('base')
  b.loft({ ts: range(114, 176, 2), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(166 + 2 * c, 162 + 2 * c, r) }, point: neckPoint })

  b.tag('top')
  // 立領：前面像花瓣一樣左右各一片往中間凹下去，上緣一圈青綠滾邊
  const [rim, col] = [u => collarRim(u), (r, g) => { const [w, f, k] = colShape(r); return [w + g, f + g, k + g] }]
  const cp = (t, u) => { const top = rim(u), low = 170 + 10.5 * Math.max(0, Math.cos(u * 6.2832)) ** 2.2, [g, k] = colProf(t), r = lerp(low, top, k), [w, f, h] = col(r, g), [x, z] = section(u, w, f, h, 2.05); return [x, Y(r), z] }
  b.loft({ ts: range(0, 1, .05), nA: 88, flip: true, bands: [[-1, 'black']], line: t => t < .7 ? 1 : 0, shade: t => t > .74 ? 2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: cp })
  const loop = (f, w, m, n = 84) => { const P = range(0, 1, 1 / n).map(f); b.strand({ id: 0, mat: m, nA: 6, line: .5, calm: .3, skin: q => torsoSkin(q.row), pts: P.map(p => ({ p, n: [p[0], 14, p[2] + 4], w, th: w * .8, row: 746 - p[1] })) }) }
  loop(t => { const u = .004 + .992 * t, r = rim(u), [w, f, h] = col(r, -.2), [x, z] = section(u, w, f, h, 2.05); return [x, Y(r) + .3, z] }, .75, 'orange')
}
const colShape = table([[150, 16.2, 13, 22], [156, 15.7, 12.9, 22], [162, 16, 13.2, 22.8], [167, 17.2, 14.2, 24], [171, 19.4, 15.6, 26], [175, 23, 18, 28], [182, 29, 23, 31]])
const colProf = table([[0, .5, 0], [.12, .9, .05], [.55, .9, .9], [.64, .5, 1], [.7, -.4, 1.01], [.78, -1.3, .96], [1, -1.8, .2]])
const collarRim = u => { const a = Math.abs(((u + .5) % 1) - .5) * 360, k = clamp(1 - a / 62); return 155.2 + 19.5 * (.42 * k + .58 * k ** 3.2) - 1.5 * smooth(90, 180, a) }
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under2']], skin: (r, u, p) => pelvisSkin(p), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => yokePoint(r, u, [37, 18.5, 30.5]) })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(0, 1, .125), nA: 34, mirror, bands: [[-1, 'under2']], skin: (t, u, p) => thighSkin(p), point: (t, u) => legPoint(lerp(372, hemRow2(u) - 5, t), u, lerp(.4, -.6, t)) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 4), nA: 24, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [36 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
// 上衣的下襬：放在褲子外面，往外張一點
const hemRow = u => 327.5 + 5.6 * Math.cos(u * 6.2832)
const shirt = (r, u, g = 0) => { const [w, f, k] = torso(Math.min(r, 334)), a = u * 6.2832, e = smooth(296, 330, r), s = e * (1.3 * Math.sin(a * 5 + .6) + 1 * Math.sin(a * 8 + 2)), [x, z] = section(u, w + g + 2.6 * e + s * .5, f + g + 2.8 * e + s * .6, k + g + 2.2 * e + s * .5, 2.2); return [x, Y(r), z] }
// 照 paint.js 的裁片把袖洞挖開：完全在洞裡的三角形拿掉，跨邊的把點移到洞的邊上，邊緣才是順的
function armholes(b, V0, I0) {
  const n = b.p.length / 3, rowOf = v => T.r0 + (1 - v) * SIZE / T.h * (T.r1 - T.r0), H = [1, -1].map(s => pattern(s).hole.map(([u, r]) => [u * 300, r])), IN = new Int8Array(n).fill(-1), UR = []
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, d] = P[i], [e, f] = P[j]; if ((d > y) !== (f > y) && x < (e - a) * (y - d) / (f - d) + a) c = !c } return c }
  for (let i = V0; i < n; i++) { const u = b.b[i * 4], r = rowOf(b.b[i * 4 + 1]); UR[i] = [u, r]; if (r < 236) IN[i] = H.findIndex(P => inside(P, u * 300, r)) }
  const keep = [], snap = new Set(); for (let f = I0; f < b.ix.length; f += 3) { const q = [0, 1, 2].map(k => b.ix[f + k]), k = q.filter(i => IN[i] >= 0).length; if (k === 3) continue; keep.push(...q); if (k) q.forEach(i => IN[i] >= 0 && snap.add(i)) } b.ix.length = I0; for (const i of keep) b.ix.push(i)
  for (const i of snap) { const P = H[IN[i]], x = UR[i][0] * 300, y = UR[i][1]; let best = 1e9, o; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], d = [q[0] - p[0], q[1] - p[1]], t = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)), e = [p[0] + d[0] * t, p[1] + d[1] * t], l = (e[0] - x) ** 2 + (e[1] - y) ** 2; if (l < best) { best = l; o = e } } const [u, r] = [o[0] / 300, o[1]], p = shirt(r, u); for (let k = 0; k < 3; k++) b.p[i * 3 + k] = p[k]; const [a, v] = torsoUV(r, u); b.b[i * 4] = a; b.b[i * 4 + 1] = v }
}
const calmN = k => (p, n) => { const z = p[2] > 0 ? 45 : 33, q = [p[0] / 50 / 50, 0, p[2] / z / z], l = Math.hypot(...q) || 1, m = q.map((v, i) => v / l * k + n[i] * (1 - k)); m[0] -= smooth(5, -20, p[2]) * (.42 + .16 * Math.sin((746 - p[1]) / 21)); const g = Math.hypot(...m); return m.map(v => v / g) }
const hang = (r, u) => { const w = torsoSkin(r); return w }
export const outfit = b => { b.den = [.385, .54]; outfitMesh(b); b.den = null; fitPaint(b) } // 布料圖下面多了頭髮那一塊，座標跟著縮
function outfitMesh(b) {
  under(b)
  // 上衣是一整張畫好的布：白底、兩側黑、青綠滾邊，花紋在 paint.js
  b.tag('top')
  const VS = b.p.length / 3; b.loft({ raw: true, ts: [...range(166, 238, 3), 246], nA: 72, bands: [[0, 'skin']], line: 0, normalFrom: ball, skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), q = skinIn(r) + .6, [x, z] = section(u, w - q, f - q, k - q, 2.2); return [x, Y(r), z] } }); blush(b, VS, WARM) // 袖洞裡看到的皮膚
  const V0 = b.p.length / 3, I0 = b.ix.length
  b.loft({ raw: true, ts: [...range(168, 204, 2), ...range(209, 239, 5), ...range(247, 300, 8)], nA: 104, closed: false, bands: [[0, 'paint']], skin: torsoSkin, normalFrom: calmN(.78), extra: (r, u) => torsoUV(r, u), point: (r, u) => shirt(r, u) }); armholes(b, V0, I0)
  b.loft({ ts: range(0, 1, .1), nA: 120, closed: false, bands: [[-1, 'paint']], line: t => t > .9 ? 1.3 : 1, skin: (t, u) => hang(lerp(300, hemRow(u), t), u), normalFrom: calmN(.78), extra: (t, u) => torsoUV(lerp(300, 333, t), u), point: (t, u) => shirt(lerp(300, hemRow(u), t), u) })
  // 立領底下補一圈布，領子和上衣之間不露皮膚
  b.loft({ raw: true, ts: [0, .5, 1], nA: 72, bands: [[-1, 'paint']], line: 0, skin: () => torsoSkin(168), extra: (t, u) => torsoUV(170, .5), point: (t, u) => { const p = shirt(168, u), [x, z] = section(u, 16, 12.8, 22.4, 2.05); return [lerp(x, p[0], t), Y(lerp(164, 168, t)), lerp(z, p[2], t)] } })
  // 下襬翻進去的一圈：看得到厚度和灰色的內面
  b.loft({ ts: [0, .12, .3, .6, 1], nA: 96, flip: true, bands: [[-1, 'grey']], line: 0, shade: t => t < .1 ? 0 : 2, skin: (t, u) => hang(lerp(hemRow(u), 312, t), u), point: (t, u) => shirt(lerp(hemRow(u), 312, t), u, -1.9 * smooth(0, .3, t)) })
  const along2 = (L, w, m, { g = 0, th = w * .8, line = .7, end = 0 } = {}) => b.strand({ id: 0, mat: m, nA: 8, line, calm: .25, blunt: true, skin: q => torsoSkin(q.row), pts: L.map(([u, r], i) => ({ p: shirt(r, u, g - end * smooth(.9, 1, i / (L.length - 1))), n: [Math.sin(u * 6.2832) * (1 - .6 * smooth(182, 171, r)), .12 + 1.4 * smooth(184, 170, r), Math.cos(u * 6.2832) * (1 - .6 * smooth(182, 171, r))], w: w * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), th: th * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), row: r })) })
  { const q = s => { const P = pattern(s); return [P.front, P.mid, P.rear].map(L => L[L.length - 1][0]) }, [a, c, d] = q(1), [e, f, h] = q(-1); for (const [m, u0, u1] of [['white', 0, a], ['black', a, c], ['orange', c, d], ['white', d, h], ['orange', h, f], ['black', f, e], ['white', e, 1]]) along2(range(u0, u1, (u1 - u0) / 24).map(u => [u, hemRow(u) - .5]), .75, m, { g: .15 }) }
  for (const s of [1, -1]) { const P = pattern(s)
    along2([...P.holeF.filter(q => q[1] > 197), ...P.holeB.slice(-6, -1).reverse()], .95, 'orange', { g: -.15, end: 1.6 }); along2(P.holeF.filter(q => q[1] < 213), .95, 'white', { g: 0, end: .9 }); /* 白色在腋下前收尖，底下接青綠 */ along2(P.pipe, 1.55, 'orange', { g: .25, th: 1.1, end: 1.5 }); along2(P.holeB, 1.45, 'orange', { g: .1, th: 1.1, end: 1.5 }) // 白色內層、青綠滾邊
    along2(P.pipe.map(([u, r]) => [u, r]), .2, 'tealLine', { g: 1.28, th: .12, line: 0 })
    along2(P.mid.filter(([u, r]) => r > 237 && r < hemRow(u) - .6), .55, 'orange', { g: .3, th: .7 }); along2(P.front.filter(([u, r]) => r < hemRow(u) - .6), .4, 'black', { g: .25, th: .5 }); along2(P.V, .5, 'orange', { g: .3, th: .6 }) }
  // 短褲：腰到褲底一塊、兩條褲管，亮面的彈性布
  b.tag('shorts')
  b.loft({ raw: true, ts: [318, 324, ...range(329, 392, 3.5), 394], nA: 52, closed: false, caps: [false, true], bands: [[0, 'paint']], skin: (r, u, p) => pelvisSkin(p), normalFrom: calmN(.78), extra: (r, u) => torsoUV(shortsRow(r), u), point: (r, u) => { const [w, f, k] = torso(r), g = lerp(-1, 1.2, smooth(318, 330, r)), [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] } })
  const mid = s => b.strand({ id: 0, mat: 'seam', nA: 5, line: 0, calm: .8, skin: q => pelvisSkin(q.p), pts: range(334, 386, 4).map(r => { const [, f, k] = torso(r); return { p: [0, Y(r), s > 0 ? f + 1.3 : -k - 1.3], n: [0, 0, s], w: .4, th: .25, row: r } }) }); mid(1); mid(-1)
  both(mirror => {
    const hem = hemRow2
    b.tag('shorts')
    b.loft({ raw: true, ts: range(0, 1, .0625), nA: 40, closed: false, mirror, bands: [[-1, 'paint']], extra: (t, u) => legUV(t, u), skin: (t, u, p) => thighSkin(p), point: (t, u) => { const r = lerp(372, hem(u), t), p = legPoint(r, u, lerp(-1.5, 1.35 + ease(u), smooth(0, .55, t)) + (t > .97 ? -.5 : 0)); return [Math.max(.02, p[0]), p[1], p[2]] } })
    b.loft({ ts: [0, .2, .5, 1], nA: 48, mirror, flip: true, bands: [[-1, 'seam']], line: 0, skin: (t, u, p) => thighSkin(p), point: (t, u) => { const p = legPoint(hem(u) - 9 * t, u, lerp(1.1 + ease(u), -.4, smooth(0, .5, t))); return [Math.max(.02, p[0]), p[1], p[2]] } })
    const ring = (d, w, m, g, th = .2) => b.strand({ id: 0, mat: m, mirror, nA: 7, line: th > .3 ? .6 : 0, calm: .5, skin: q => thighSkin(q.p), pts: range(.0, 1, .0304).map(u => { const r = hem(u) - d, p = legPoint(r, u, g + ease(u)); return { p: [Math.max(.1, p[0]), p[1], p[2]], n: [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], w, th, row: r } }) }); ring(.5, 1.1, 'black', 1.2, .75); ring(1.2, .2, 'blackHi', 1.98, .1); ring(5.4, .16, 'blackHi', 1.42, .1)
    // 亮面布的反光：胯和褲管取比較外面的那一層，貼著走
    const gloss = (x0, x1, s, r0, r1, w, m, g) => {
      const near = (f, X) => { let q = null; for (let i = 0; i <= 480; i++) { const p = f((s > 0 ? 0 : .5) + s * i / 1920); if (!q || Math.abs(p[0] - X) < Math.abs(q[0] - X)) q = p } return q[2] }
      const N = 40, X = t => lerp(x0, x1, t) + 1.6 * Math.sin(t * 3.14), R = t => lerp(r0, r1, t), Z = range(0, 1, 1 / N).map(t => { const r = R(t), [W, F, K] = torso(r), a = near(u => { const [x, z] = section(u, W + 1.2, F + 1.2, K + 1.2, 2.2); return [x, 0, z] }, X(t)) * s; return r > 372 ? Math.max(r < 394 ? a : -99, near(u => legPoint(r, u, lerp(-1.5, 1.35, smooth(0, .55, (r - 372) / 24))), X(t)) * s) : a })
      const top = Z.map((_, i) => { let m = 0, c = 0; for (let k = -5; k <= 5; k++) { const z = Z[Math.min(N, Math.max(0, i + k))]; m += z; c++ } return Math.max(m / c, Z[i]) })
      b.strand({ id: 0, mat: m, mirror, nA: 7, line: 0, calm: .6, skin: q => q.row < 372 ? torsoSkin(q.row) : legSkin(q.row), pts: top.map((z, i) => { const t = i / N; return { p: [X(t), Y(R(t)), s * (z + g)], n: [.35, 0, s], w: Math.max(.04, w * Math.sin(Math.PI * Math.min(.98, .02 + t * .96)) ** .8), th: .3, row: R(t) } }) }) }
    // 原本貼在短褲上的灰白反光條看起來像刮痕，拿掉；皺褶畫在 paint.js
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
  knee(b) // 舊髮束貼圖的 fitAtlas 拿掉：座標只由 fitPaint 縮一次
}
// 護膝只有右腿一個：筒身、上下收邊、中間凸起的圓墊
function knee(b) {
  b.tag('knee'); const mirror = true, fit = (r, u, g) => legPoint(r, u, 1.8 + g), front = u => smooth(.32, .12, Math.min(u, 1 - u))
  const roll = table([[492, .2], [493.5, 1.7], [497, 2.1], [503, 2], [506.5, 1.7], [508, .7], [509.5, .7], [511, 1.5], [520, 1.3], [545, 1.3], [553, 1.3], [554.5, .6], [556, .6], [557.5, 1.7], [563, 2.1], [567.5, 2], [570, 1.5], [571, .2]])
  b.loft({ ts: range(492, 571, 1.3), nA: 48, mirror, bands: [[0, 'black']], skin: legSkin, point: (r, u) => fit(r, u, roll(r)[0] + [[514.5, 1.1], [530, .7], [547, 1.1]].reduce((k, [c, h]) => k + h * Math.exp(-(((r - c - 1.6 * Math.sin(u * 6.283 + c)) / 3.2) ** 2)), 0) * (1 - .75 * front(u)) * smooth(508, 514, r) * smooth(556, 550, r)) })
  for (const [r0, g] of [[492, -1.2], [571, -1.2]]) b.loft({ ts: [0, .5, 1], nA: 40, mirror, flip: r0 > 500, bands: [[-1, 'seam']], line: 0, skin: () => legSkin(r0), point: (t, u) => fit(r0 + (r0 > 500 ? -1 : 1) * 3 * t, u, lerp(.3, g, t)) })
  const S = (x, dy) => { const r = 531 - dy, [cx, w, cz, d] = leg(r), q = Math.sqrt(1 - Math.min(.93, Math.abs(x) / (w + 5)) ** 2); return [cx + x, r, cz + (d + 3.2) * q] }, egg = (a, k) => { const c = Math.cos(a), s = Math.sin(a), y = (c > 0 ? 20 : 19) * k * Math.sign(c) * Math.abs(c) ** .85; return [16.4 * k * Math.sign(s) * Math.abs(s) ** .85 * (1 + .10 * y / 18), y] }
  // 圓墊：一整塊鼓起來
  b.loft({ ts: [0, .04, .1, .18, .3, .45, .62, .8, 1], nA: 40, mirror, bands: [[-1, 'black']], line: .9, skin: () => [['kneeL', 1]], point: (t, u) => { const [x, y] = egg(u * 6.2832, .9 * (1 - t)), [X, r, z] = S(x, y); return [X, Y(r), z + 5.6 * (1 - (1 - Math.min(1, t * 1.15)) ** 2) ** .5] } })
  const rim = (k, w, m, up, th = w * .9, a0 = 0, a1 = 6.2832) => b.strand({ id: 0, mat: m, mirror, nA: 8, line: m === 'blackHi' ? 0 : .7, calm: .3, blunt: a1 > 6, skin: () => [['kneeL', 1]], pts: range(0, 1, 1 / 40).map(t => { const [x, y] = egg(lerp(a0, a1, t), k), [X, r, z] = S(x, y); return { p: [X, Y(r), z + up], n: [x * .05, .05, 1], w: a1 > 6 ? w : Math.max(.05, w * Math.sin(Math.PI * lerp(.03, .97, t)) ** .7), th, row: r } }) })
  rim(1.0, 1.1, 'pad', .3); rim(1.17, 1.0, 'black', -.1); rim(1.0, .3, 'blackHi', 1.4, .1, -1.1, .9); rim(1.17, .26, 'blackHi', .9, .1, -1.2, .4)
  rim(.6, 3.2, 'blackHi', 5.5, .12, -1.05, .45); rim(.66, .9, 'gloss', 5.55, .12, -.75, .1); rim(.72, .8, 'blackHi', 4.7, .1, 2.9, 4.5)
  const band = (r, u0, u1, w, g) => b.strand({ id: 0, mat: 'blackHi', mirror, nA: 5, line: 0, calm: .9, skin: () => legSkin(r), pts: range(0, 1, .05).map(t => { const u = lerp(u0, u1, t); return { p: fit(r, u, g), n: [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.03, .97, t)) ** .6), th: .1, row: r } }) })
  band(498, -.02, .16, 1.1, 2.15); band(565, -.02, .14, .9, 2.15); band(501.8, -.2, .3, .22, 2.1); band(560.5, -.2, .3, .22, 2)
}
// 低筒運動鞋：[前後, 半寬, 鞋面高]
// 茜的鞋：白底青綠帶、側面一片灰色斜片（只是裁片，不是標誌）
const SHOE = { cx: 37, C: { body: [0xe9ecf6, 0xaab2d0], plate: [0xaeb4c2, 0x838a9c], edge: [0x1bb9b6, 0x127d84], edgeD: [0x0c5f68, 0x0a4a54, 8] }, body: 'body', guard: { mat: 'grey' }, toe: { mat: 'white' }, heel: { mat: 'white' }, stay: { mat: 'white' }, mid: { mat: 'white', line: 'coatLine' }, out: { mat: 'edge' }, collar: { mat: 'edge', lining: 'edge' }, lace: { mat: 'lace' },
  side: ({ s, patch, quad, seam, dots }) => { patch(s, quad([3.75, .2], [5, .68], [5, .2], [6.25, .68]), 'plate', .3, 8, 3, .3); seam(s, [[3.71, .2], [4.34, .44], [4.96, .68]], .5, 'edgeD', .42); seam(s, [[5.03, .2], [5.66, .44], [6.28, .68]], .72, 'edge', .42, 16, .16); dots(s, 6.5, .36, 5, 3) } }
