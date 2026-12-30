import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { fitPaint } from './hair.js'
import { holeU, inHole, HOLE_END, torsoUV, shortsUV, kneeUV, shortsHem, TIGHT } from './paint.js'
import { along } from './rig.js'
import { HAND, at } from './hand.js'
import { soften, egg, tint, seam } from './cloth.js'
const EG = egg([0, Y(226), 0], [46, 78, 33]), CHEST = p => { const q = EG(p), l = Math.hypot(...q) || 1, e = q.map(v => v / l), y = 746 - p[1]; if (p[2] < 0) e[0] += .42 - .16 * smooth(190, 320, y); return e }, offLeg = p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 14, 10.5, 19], [166, 22, 11, 22], [170, 32.5, 12.5, 25], [174, 37.2, 15, 26.5], [178, 39.4, 18, 28], [186, 41.3, 22.5, 29], [196, 41.5, 28.5, 30], [206, 41.5, 36.5, 31], [216, 42, 43.5, 31], [226, 42.5, 47.5, 29.5], [236, 42.5, 47.5, 27.5], [246, 40, 44, 25.4],
  [256, 36.6, 39.4, 24.2], [266, 33.6, 36.4, 23.4], [276, 32.2, 35, 23.4], [286, 33.8, 35.4, 24.4], [296, 38.4, 36.8, 26.4], [306, 44, 38.6, 29.4], [316, 48.5, 39.5, 32.5], [326, 51, 39, 35.5], [336, 53.5, 37.5, 37.5], [346, 55, 36, 38.5], [356, 55.5, 34.5, 38], [364, 54.5, 33, 36], [370, 50, 29.5, 32], [376, 40, 23, 25]])
// [列, 中心 x, 半寬, 中心 z, 半深]
export const leg = table([[360, 29, 28.8, 1, 33.7], [376, 29.5, 27.5, 1.5, 31.7], [400, 30, 26.1, 2, 29.2], [420, 29.5, 24.0, 2, 26.8], [440, 28.8, 21.8, 2, 24.2], [460, 28, 19.5, 1.5, 22.2], [480, 27, 17.8, 1, 20.2], [500, 26.5, 16.7, 0.5, 18.8], [515, 26.8, 16.3, -1, 18.5], [530, 28.5, 16.3, -5, 18.4], [550, 32.5, 18.4, -10.5, 19.8], [570, 35.5, 19.4, -14, 20.2], [590, 37.4, 18.7, -15.8, 19.4], [610, 38.2, 16.1, -15, 16.2], [630, 38.6, 12.12, -14.5, 13.7], [650, 38.4, 8.88, -13.5, 11.1], [670, 38.4, 8.4, -13, 10.6], [692, 38.4, 8.8, -12.5, 10.8]])
// 手臂：形狀八位共用（armmesh.js），這裡給她的肩、肘、腕位置和粗細
const ARM = armKit({ joints: [[45, 190], [91.4, 279.6], [141.1, 360.6]], thick: 1 })
export const armPoint = ARM.armPoint
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
const armBones = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
// 手腕那一段：前臂、手、護腕、手套都用同一條（跟 handmesh.js 的 handW 一樣），彎手腕時才不會有台階
export const armSkin = r => { const k = smooth(339.6, 363.2, r), o = armBones(Math.min(r, 339.6)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [...o.map(([n, w]) => [n, w * (1 - k)]), ['handL', k]] }
export const legSkin = along([[368, 'hips'], [388, 'hipL'], [406, 'thT0L'], [426, 'thT0L'], [447, 'thT1L'], [467, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 褲口那一圈：後面多跟一點骨盆。短褲和露出來的大腿用同一組，兩者才不會錯開
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套，只看點的位置。每項是 [後側, 前側]：
//   a 從哪一列開始離開骨盆、b 哪一列剛好是半轉的 hip 骨、c 哪一列完全跟大腿、on 以下接回 legSkin
//   後側從腰頭一路平均分到褲口下面，蹲到 105～125 度時每一排最多伸長兩倍左右，褲口就會順著大腿走
const SEAT = { a: [326, 362], b: [381, 385], c: [422, 408], on: 426 }, evenly = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15)
const seatMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(SEAT[n][1], SEAT[n][0], k)); return [evenly(a, b, row), evenly(b, c, row)] }
const four = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）
const thighSkin = p => { const row = 746 - p[1]; if (row > SEAT.on) return legSkin(row); const [m, t] = seatMix(row, p[2]); return four({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右各跟自己的腿，中線兩邊平均；cr 是褲襠的列數（褲子左右分開做的才要給，褲襠以下只跟自己那條腿）
const pelvisSkin = (p, cr) => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = seatMix(row, p[2]), q0 = smooth(-26, 26, p[0]), q = cr ? lerp(q0, 1, smooth(cr - 10, cr + 6, row)) : q0; if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return four({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
// 褲口後側加長 1.2 公分（貼圖座標照原本的褲口縮放，圖案不會跑）
const hemLong = v => shortsHem(v) + 5 * (.5 - .5 * Math.cos((v - .25) * Math.PI * 2)) ** 1.6
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 前臂在手腕前慢慢從圓變成手掌根的扁，最後一圈直接交給手（HAND.build 用同一圈點）
const WRIST = 347.2
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1]]), palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) }
const foreArm = (r, u) => { const k = smooth(321.6, 353.6, r), p = armPoint(Math.min(r, 366.6), u); return k <= 0 ? p : p.map((v, i) => lerp(v, palmPoint((r - 360.6) / .894, u)[i], k)) }
// 肩膀：手臂和身體往同一顆球借法線，接縫的明暗才會連著
const roundShoulder = (b, g0, arm) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], s = Math.sign(p[0]) || 1, y = 746 - p[1], x = Math.abs(p[0]), k = .92 * smooth(24, 34, x) * smooth(216, 194, y) * (arm ? smooth(54, 40, x) : 1); if (k <= 0 || x > 66) continue; const d = [s * (x - 36), (p[1] - Y(200)) * .9, p[2] + 7], l = Math.hypot(...d) || 1, n = d.map((v, m) => v / l * k + b.n[i * 3 + m] * (1 - k)), h = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / h } }
// 肩頭：從身體長出來的一整片。身體那一圈貼在袖洞的皮膚底下一點點
const SHO = ARM.shoulder({ torso, torsoSkin, bones: armSkin, inset: -.35, insetTop: -.35, ring: { z: -3, front: 20, back: 17, down: 23 } })
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[408, 0, 0, 0, 0], [432, 1.28, .32, 1.44, 0], [462, .8, .96, .96, .32], [482, 0, 0, 0, 0], [556, 0, 0, 0, 0], [566, 1.36, -.16, 0, 1.04], [590, .32, 1.6, .16, 1.12], [610, -.4, .96, .16, .32], [634, -.56, -.24, 0, -.24], [668, 0, 0, 0, 0], [684, .72, .4, 0, 0], [694, 0, 0, 0, 0], [706, -1.6, -1.6, -1.2, -1.2], [716, -2.4, -2.4, -1.6, -1.6]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), m = muscle(row); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (C > 0 ? m[2] : m[3])) * C] }
// 皮膚加一點粉紅：L＝[x, 列, z, 半徑, 濃淡]；濃淡是負的＝亮光
const flush = (b, g0, L) => { for (let i = g0; i < b.p.length / 3; i++) { if (b.c[i * 3] < .5) continue; const p = [Math.abs(b.p[i * 3]), 746 - b.p[i * 3 + 1], b.p[i * 3 + 2]]; for (const [x, r, z, R, k, ky = 1] of L) { const e = Math.exp(-((p[0] - x) ** 2 + ((p[1] - r) / ky) ** 2 + (p[2] - z) ** 2) / R ** 2) * Math.abs(k); if (e < .01) continue; const c = k > 0 ? [.965, .70, .66] : [1, .985, .97], d = k > 0 ? [.86, .57, .54] : [.95, .80, .75]; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q], e) } } } }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base'); const g0 = b.p.length / 3
  both(mirror => {
    const a0 = b.p.length / 3; ARM.limb(b, { SHO, rows: [316, ...range(321, 344, 3), WRIST], bend: armSkin, point: foreArm, line: 1.15, mirror }); roundShoulder(b, a0, 1)
    const lr = (r, u) => r + (hemLong((u + .25) % 1) - 374.5) * smooth(492, 386, r)
    const T0 = 374.5, T1 = T0 + TIGHT; b.loft({ ts: [358, 364, 370, T0, 378, ...range(382, 690, 8).filter(r => Math.abs(r - T1) > 7 || r > T1 + 7), 698, 706, 714, T1, T1 + 2, T1 + 5].sort((a, b) => a - b), nA: 36, mirror, bands: [[0, 'black'], [T1, 'skin']], skin: (r, u, p) => thighSkin(p), shade: r => r < T1 ? 0 : .9 * (1 - smooth(T1, T1 + 3, r)), point: (r, u) => legPoint(lr(r, u), u, .5 * smooth(T1 + .1, T1, r) - 2.4 * smooth(374, 366, r)) })
    b.loft({ ts: [0, .3, .7, 1], nA: 36, mirror, bands: [[-1, 'black']], line: t => t > .2 && t < .8 ? .8 : 0, skin: (t, u, p) => thighSkin(p), point: (t, u) => legPoint(lr(T1 - 1.6 + 1.7 * t, u), u, .45 + .7 * Math.sin(Math.PI * t)) }) // 內搭褲下緣
  })
  flush(b, g0, [[54, 187, -2, 15, .34], [101, 292, -26, 12, .42], [97, 296, -5, 9, .16], [29, 566, 6, 17, .30, 1.3], [27, 480, 18, 15, .22], [33, 498, -20, 13, .28], [38, 668, -4, 11, .26], [24, 408, 30, 7, -.8, 4.4], [30, 602, 2, 5, -.5, 5]])
  legLight(b)
}
// 腿上細長的高光（光從她右前方來）；露出皮膚的地方才畫
MAT.sh_gloss = [0xfffaf7, 0xf6d6cb, 8]
const legLight = b => { for (const mirror of [false, true]) for (const [r0, r1, u0, u1, w] of [[446, 480, -.004, .004, .8], [556, 632, .02, .032, .8], [640, 656, .034, .034, .45]]) b.strand({ id: 0, mat: 'sh_gloss', mirror, nA: 5, line: 0, calm: .9, skin: q => thighSkin(q.p), pts: range(0, 1, 1 / 14).map(t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t) + (mirror ? .06 : -.02), a = u * 6.283; return { p: legPoint(row, (u + 1) % 1, .12), n: [Math.sin(a), .05, Math.cos(a)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) }) }
export function hands(b) {
  const ring = Array.from({ length: 28 }, (_, m) => ({ p: foreArm(WRIST, m / 28), skin: armSkin(WRIST) }))
  both(mirror => { b.tag('hand'); HAND.build(b, { mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a, ring }) })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const oldNeck = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
import { neckShape, neckPoint, yokePoint, followNeck, neckShade } from './neck.js'
export function neck(b) { followNeck(b, neck0, oldNeck) }
function neck0(b) {
  b.tag('base')
  const n0 = b.p.length / 3
  b.loft({ ts: range(114, 176, 4), nA: 28, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(166 + 2 * c, 162 + 2 * c, r) }, point: neckPoint })
  // 下巴底下的影子：淡一點、偏膚色，往下慢慢淡掉，沒有硬邊（暗色直接寫在頂點上，遊戲裡也一樣）
  for (let i = n0; i < b.p.length / 3; i++) { const r = b.a[i * 4 + 1], g = smooth(144, 165, r), o = smooth(167, 175, r); [.93, .80, .765].forEach((k, j) => { const c = b.c[i * 3 + j]; b.t[i * 3 + j] = c * lerp(k, 1, g) * (1 - o) + b.t[i * 3 + j] * o }) }
  b.tag('top')
  // 黑色立領，正面一條金色拉鍊
  const col = table([[0, 32, 16.5, 27.5, 175], [.12, 24, 14.5, 26.5, 171.5], [.25, 18.6, 13.4, 24.6, 168], [.5, 16.6, 12.6, 22.8, 161.5], [.8, 16.2, 12.2, 22, 151.6], [.88, 15.5, 11.5, 21.4, 150.6], [1, 14.4, 10.4, 20.4, 160]])
  const cp = (t, u, g = 0) => { const [w, f, k, r] = col(t), c = Math.cos(u * Math.PI * 2), [x, z] = section(u, w + g, f + g, k + g, 2.1); return [x, Y(r + 2.2 * Math.max(0, c) * smooth(.2, .8, t) - 3.5 * Math.max(0, -c) * smooth(.2, .8, t) + .35 * Math.sin(u * 25 + t * 9)), z] }
  b.loft({ ts: [0, .08, .18, .3, .42, .54, .66, .76, .85, .88, .94, 1], nA: 36, flip: true, bands: [[-1, 'black']], line: t => t < .85 ? 1.1 : 0, shade: t => t > .88 ? 2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => cp(t, u) })
  b.strand({ id: 0, mat: 'seam', nA: 5, line: 0, skin: q => torsoSkin(q.row), pts: range(0, 1, .04).map(t => { const p = cp(.66, t, .15); return { p, n: [p[0], 0, p[2]], w: .4, th: .25, row: 746 - p[1] } }) })
}
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  const U0 = b.p.length / 3
  b.loft({ ts: [168, 173, 178, 183, 188, 193, 198, 203, 212, 226, 242, 258, 276, 296, 316, 330, 338, 346, 354, 362, 368], nA: 44, tags: [[0, 'under.top'], [316, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [276, 'skin'], [330, 'under2']], skin: (r, u, p) => pelvisSkin(p), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - 1, f - 1, k - 1, 2.2); return [x, Y(r), z] } }); soften(b, 0 + U0, CHEST, .9)
  b.tag('under.top'); b.loft({ ts: range(160, 180, 3.4), nA: 32, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => yokePoint(r, u, [32, 17, 27.5]) })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(350, 374, 8), nA: 24, mirror, bands: [[0, 'under2']], skin: (r, u, p) => thighSkin(p), point: (r, u) => legPoint(r, u, .3) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 8.8), nA: 14, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [40.5 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
// 上衣下襬：平的，兩側各開一個小衩
const hemAt = u => { u = ((u % 1) + 1) % 1; const s = Math.min(Math.abs(u - .25), Math.abs(u - .75)); return 322 - 1.5 * Math.cos(u * Math.PI * 2) - 7 * smooth(.022, 0, s) }
const topAt = (r, u, g = 0) => { const [w, f, k] = torso(r), c = u * Math.PI * 2, loose = 1.5 - 1.6 * inHole(r, u) + 2.6 * smooth(284, 322, r) + (1.1 * Math.sin(c * 5 + r * .04) + .7 * Math.sin(c * 9 - r * .05)) * smooth(286, 320, r), [x, z] = section(u, w + .4 + loose + g, f + .4 + loose * 1.1 + g, k + .4 + loose * .8 + g, 2.2); return [x, Y(r), z] }
// 布料圖下面多了頭髮那一塊，座標跟著縮
export function outfit(b) { followNeck(b, outfit0, oldNeck); fitPaint(b) }
function outfit0(b) {
  under(b)
  b.tag('top')
  const row = (t, u) => lerp(168, hemAt(u), t)
  const G0 = b.p.length / 3
  b.loft({ ts: range(0, 1, .04), nA: 72, closed: false, bands: [[-1, 'paint']], skin: (t, u) => torsoSkin(row(t, u)), extra: (t, u) => torsoUV(row(t, u), u), point: (t, u) => topAt(row(t, u), u) })
  soften(b, G0, CHEST, .82)
  // 下襬翻進去的裡布
  b.loft({ ts: [0, .04, .08, 1], nA: 72, flip: true, bands: [[-1, 'hemin']], line: t => t < .05 ? 1 : 0, shade: t => t < .06 ? 0 : 2, skin: (t, u) => torsoSkin(hemAt(u)), point: (t, u) => topAt(hemAt(u) + .5 * Math.sin(Math.PI * clamp(t / .08)) - 20 * Math.max(0, t - .06), u, -1.3 * smooth(0, .08, t) - .5 * t) })
  // 脖子到肩膀的斜坡：前後是黑色拼接布，兩側露出肩膀
  b.loft({ ts: range(162, 168, 2), nA: 72, closed: false, bands: [[0, 'paint']], line: 0, skin: r => torsoSkin(r), extra: (r, u) => torsoUV(r, u), point: (r, u) => { const t = (r - 162) / 6, q = topAt(168, u), [x, z] = section(u, 15.5, 11.5, 22, 2.1); return [lerp(x, q[0], t), Y(r), lerp(z, q[2], t ** .8)] } })
  soften(b, G0, CHEST, .82, b.p.length / 3); roundShoulder(b, G0)
  for (let i = G0; i < b.p.length / 3; i++) { const x = b.p[i * 3], z = b.p[i * 3 + 2], r = 746 - b.p[i * 3 + 1], a = Math.atan2(x, z) / 6.2832; if (r > HOLE_END + 6 || r < 176 || Math.abs(x) < 26) continue; const k = .85 * smooth(0, .4, inHole(r, (Math.asin(Math.min(1, Math.abs(x) / (torso(r)[0] + .6)) ** 1.1) / 6.2832) * (z < 0 ? -1 : 1) + (z < 0 ? .5 : 0))); if (!k) continue; const n = [Math.sign(x) * .86, .42, .28].map((v, m) => lerp(b.n[i * 3 + m], v, k)), l = Math.hypot(...n); for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / l } // 袖洞裡的皮膚：法線朝外側，側面看才不會有一塊邊緣破碎的暗影
  // 袖口的立體滾邊，旁邊一條很細的亮線
  for (const m of [false, true]) for (const back of [0, 1]) for (const [mat, w, g, du] of [['black', 1.5, .3, 0], ['rim', .3, 1.1, back ? .011 : -.011]]) b.strand({ id: 0, mat, mirror: m, blunt: true, nA: mat === 'rim' ? 3 : 6, line: mat === 'rim' ? 0 : .8, calm: .4, skin: q => torsoSkin(q.row), pts: range(163.4, HOLE_END, 2.4).map(r => { const u = holeU(r, back) + du * smooth(HOLE_END, 205, r), p = topAt(Math.max(r, 168), u, g), q = r < 168 ? (() => { const t = (r - 162) / 6, [x, z] = section(u, 15.5, 11.5, 22, 2.1); return [lerp(x, p[0], t), Y(r) + g, lerp(z, p[2], t ** .8)] })() : p; return { p: q, n: [q[0], 2, q[2] * 1.2], w: w * smooth(162.6, 165.5, r) + .1, th: w * smooth(162.6, 165.5, r) + .1, row: r } }) })
  // 金色拉鍊：領子頂端到胸口上緣，上面有拉頭
  { const fz0 = table([[150, 12], [155, 12.2], [161.5, 13], [168, 13.9]]), fz = r => r < 168 ? fz0(r)[0] : topAt(r, 0)[2] + .5 * smooth(174, 168, r)
    const teeth = (x, w, mat, up) => b.strand({ id: 0, mat, blunt: true, nA: 6, line: .5, calm: .5, skin: q => torsoSkin(q.row), pts: range(151, 190, 4).map(r => ({ p: [x, Y(r), fz(r) + up], n: [0, .15, 1], w: w, th: .45, row: r })) }); teeth(0, 2.3, 'seam', .7); teeth(0, 1.15, 'gold', 1.2)
    // 拉頭（方塊）＋拉片（中間有孔、下緣圓）
    const Z = (mat, L, o = {}) => b.strand({ id: 0, mat, blunt: true, nA: 10, line: o.line ?? .9, calm: .3, skin: () => [['neck', 1]], pts: L.map(([r, w, up]) => ({ p: [0, Y(r), fz(r) + up], n: [0, .15, 1], w, th: o.th ?? .8, row: r })) })
    Z('gold', [[152.6, 1.6, 2], [153.4, 2.3, 2.3], [156.6, 2.3, 2.5], [157.6, 1.5, 2.3]], { th: 1.1 }); Z('metal', [[156.4, .7, 3.4], [157.4, 1.1, 3.6], [158.6, 1, 3.4]], { th: .6 }); Z('gold', [[158, 1.1, 3.2], [159, 1.75, 3.3], [163, 1.6, 3.2], [167, 1.85, 3], [168.6, 1.5, 2.9], [169.4, .7, 2.8]], { th: .55 }); Z('seam', [[160, .3, 3.7], [160.6, .75, 3.75], [162.6, .75, 3.7], [163.2, .3, 3.6]], { th: .35, line: 0 }) }
  // 短褲
  b.tag('shorts')
  const sh = (r, u, g = 1.3) => { const [w, f, k] = torso(Math.min(r, 366)), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  const pants = (r, v, g = 0) => { const h = clamp((v - .05) / .9) * .5, a = sh(r, h, .7 + g), k = smooth(336, 370, r); if (v < .05 || v > .95) { const q = v < .05 ? .5 - v * 10 : .5 + (1 - v) * 10, f = sh(r, 0, .7 + g), e = sh(r, .5, .7 + g); a[0] = 0; a[2] = lerp(f[2], e[2], v < .05 ? q : q) }
    const c = legPoint(Math.max(r, 360), (v + .75) % 1, 2.3 - .5 * smooth(350, 372, r) + g), n = (.35 * Math.sin(v * 31 + r * .05) + .75 * smooth(376, 402, r) * Math.sin(v * 25.1 + 1.2)) * smooth(352, 372, r) * smooth(.0, .1, Math.min(v, 1 - v)); const cr = smooth(.13, .02, Math.min(v, 1 - v)) * smooth(388, 372, r); return [lerp(Math.max(.25, lerp(a[0], c[0], k) + n), -.15, cr), Y(r), lerp(a[2], c[2], k) + n] }
  const pantSkin = p => pelvisSkin(p, 380)
  both(mirror => {
    const hem = hemLong
    b.tag('shorts'); const s0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .05), nA: 52, closed: false, mirror, bands: [[-1, 'paint']], line: (t, v) => smooth(0, .05, Math.min(v, 1 - v)), skin: (t, v, p) => pantSkin(p), extra: (t, v) => shortsUV(v, lerp(294, shortsHem(v), t)), point: (t, v) => pants(lerp(294, hem(v), t), v) }); if (b.grids) b.grids.at(-1).keep = true; soften(b, s0, egg([0, Y(338), 0], [58, 70, 42]), .8)
    // 褲管口翻進去的內裡：跟大腿之間有空隙
    b.loft({ ts: [0, .05, .1, 1], nA: 52, mirror, flip: true, bands: [[-1, 'black']], line: t => t < .06 ? 1 : 0, shade: t => t < .08 ? 0 : 2, skin: (t, v, p) => pantSkin(p), point: (t, v) => pants(hem(v) + .5 * Math.sin(Math.PI * clamp(t / .1)) - 15 * Math.max(0, t - .08), v, -1 * smooth(0, .1, t) - .4 * t) })
    // 外側的紫色滾邊：一條寬的、兩邊各一條細邊，尾巴鬆開兩片
    const side = (r, d = 0, g = .5) => pants(r, .5 + d, g), flap = (mat, w0, w1, g0, g1, d, th, r1) => b.strand({ id: 0, mat, mirror, blunt: true, nA: 6, line: mat === 'orange' ? .9 : 0, calm: .75, skin: q => pantSkin(q.p), pts: range(312, r1, 5.5).map(r => { const t = smooth(318, r1, r); return { p: side(r, d * t, lerp(g0, g1, t ** 1.5)), n: [1, .1, .12], w: lerp(w0, w1, t) * lerp(1, .82, smooth(r1 - 5, r1, r)), th, row: r } }) })
    flap('orange', 3.6, 6.4, .5, 3.4, -.008, .8, 373); flap('trim2', .5, 1.2, 1.4, 4.4, -.03, .35, 371); flap('trim', .5, .8, 1.4, 4.4, .024, .35, 371)
    // 護膝：一整圈的黑色厚布套，兩側擠出橫褶；前面一塊橢圓的亮面護墊，橫向兩道溝
    b.tag('knee'); const k0 = b.p.length / 3
    const crease = (r, u) => { const e = smooth(.10, .2, Math.min(u, 1 - u)), m = smooth(492, 499, r) * smooth(548, 540, r); return .12 * e * m * (1.1 * Math.sin(r * .62 + 5 * Math.sin(u * 6.283)) + .7 * Math.sin(r * 1.07 - 7 * Math.cos(u * 6.283))) }
    const kn = (r, u, g = 0) => legPoint(r, u, 1.8 + g + .7 * Math.sin(Math.PI * clamp((r - 488) / 64)) + crease(r, u) + (r < 494 ? .4 : 0) - 1.5 * smooth(534, 550, r) + 2 * Math.exp(-(((r - 518) / 7) ** 2)) * Math.max(0, -Math.cos(u * 6.283)))
    b.loft({ ts: [488, 488.7, ...range(490.5, 549.5, 4.2), 551.3, 552], nA: 36, closed: false, mirror, caps: [true, true], bands: [[0, 'paint']], line: 1.1, skin: legSkin, extra: (r, u) => kneeUV(u, r), point: (r, u) => kn(r, u, r < 488.5 || r > 551.6 ? -1.8 : 0) }); soften(b, k0, offLeg, .8)
    const oval = (k, h, mat, line, z0 = 0) => b.loft({ ts: mat === 'pad' ? [0, .06, .16, .3, .48, .72, 1] : [0, .07, .18, .34], nA: 32, mirror, bands: [[-1, mat]], line: t => t < .2 ? line : 0, skin: (t, u, p) => legSkin(746 - p[1]), point: (t, u) => { const a = u * Math.PI * 2, q = 1 - t, e = 2 / 2.5, sx = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e, sy = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, y = -21.5 * k * sy * q, x = 13.6 * k * sx * q * (1 - .1 * y / 21.5), r = 518 + y, [cx, w, cz, d] = leg(r), n = Math.sqrt(1 - Math.min(.92, Math.abs(x) / (w + 5)) ** 2), groove = k < 1 ? 1.1 * (Math.exp(-(((y + 6.6) / 1.1) ** 2)) + Math.exp(-(((y - 6.4) / 1.1) ** 2))) * smooth(.0, .2, t) : 0; return [cx + x, Y(r), cz + (d + z0 + h * Math.sqrt(1 - Math.max(0, q) ** 3.2) - groove + 3.2) * n] } })
    oval(1.32, 1.5, 'black', .6, -1.3); oval(1.25, 3.5, 'rim', 1.1, -.9); oval(1.1, 3.3, 'seam', 0, -.55); const pg = b.p.length / 3; oval(1.03, 4.2, 'pad', .9, 0)
    // 護墊上半一塊柔和的反光
    for (let i = pg; i < b.p.length / 3; i++) { const x = Math.abs(b.p[i * 3]) - 27.5, y = 746 - b.p[i * 3 + 1] - 509, e = .75 * smooth(12, 6, Math.abs(x)) * smooth(-11, -6, y) * smooth(4, -2, y + .02 * x * x); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.50, .46, .60][q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.28, .25, .35][q], e) } }
    // 護墊上的溝線和反光
    const onPad = (x, y, up) => { const r = 518 + y, [cx, w, cz, d] = leg(r), q = Math.min(1, Math.hypot(x / 13.6, y / 21.5)), n = Math.sqrt(1 - Math.min(.92, Math.abs(x) / (w + 5)) ** 2); return [cx + x, Y(r), cz + (d + 4.2 * Math.sqrt(1 - q ** 3.2) + 3.2 + up) * n] }
    for (const y of [-6.6, 6.4]) b.strand({ id: 0, mat: 'seam', mirror, nA: 5, line: 0, calm: .9, skin: () => legSkin(518 + y), pts: range(-1, 1, .1).map(t => ({ p: onPad(t * 12.9, y + 1.2 * t * t, .1), n: [t * .5, 0, 1], w: .6 * (1 - .25 * t * t), th: .3, row: 0 })) })
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
// 雪的鞋：白鞋身帶淡紫影、紫色厚底從後跟往上包成支架、深紫鞋頭窗、紫色鞋帶平平綁到頂
const SHOE = { cx: 40.4, ln: 1.3, lift: 5, width: .98, C: { body: [0xf5f3fb, 0xbcb1d8], pale: [0xe4def1, 0xaaa0c8], pur: [0x5643e4, 0x3420b4], purD: [0x2a18a6, 0x1e1180], vio: [0x7d25f2, 0x5214c4], cord: [0x7a3cf2, 0x4a18bd], line: [0xb3a9cc, 0x9489b2, 8] }, body: 'body', guard: { mat: 'pale', t0: 4.4, t1: 8.4, h0: .1, h1: .24 }, toe: [{ mat: 'white', c: 46 }, { mat: 'purD', c: 57.6, k: .05, g: 1.4, seam: 0 }], stay: { mat: 'white', v0: .68, v1: .7 },
  heel: { mat: 'vio', top: .78, w0: 1.2, w1: .8, g: 1.1, stitch: 0 }, mid: { mat: 'pur', top: 10, heel: 4, flare: .6, line: 'purD', lineAt: .3, lineW: .3 }, out: { mat: 'purD', th: 3, heel: .8, toe: .8, arch: 2 }, collar: { mat: 'white', lining: 'purD', r: 1.7 }, tab: 'vio', tongue: { mat: 'white', h: 5, w: 9 }, lace: { mat: 'cord', n: 6, w: 1.5, bow: 0 },
  side: ({ s, patch, quad, seam, dots }) => { patch(s, quad([.9, .04], [.7, .7], [4.8, .04], [2, .74], -.35), 'pur', .7, 14, 6, .5); patch(s, quad([1.7, .14], [1.4, .56], [3.3, .1], [1.95, .58], -.18), 'purD', 1.05, 12, 4, .4); seam(s, [[3.2, .66], [4.2, .62], [5.2, .52], [6.4, .44], [7.2, .32]], .18); dots(s, 7.5, .34, 4, 3, null, .28, .26, .1, .05) } }
