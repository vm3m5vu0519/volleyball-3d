import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { holeU, inHole, HOLE_END, torsoUV, shortsUV, kneeUV, shortsHem, TIGHT } from './paint.js'
import { along } from './rig.js'
import { fitPaint } from './hair.js'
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
const ARM = armKit({ joints: [[45, 190], [91.4, 279.6], [141.1, 360.6]], thick: 1.04 })
export const armPoint = ARM.armPoint
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
const armBones = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
// 手腕那一段：前臂、手、護腕、手套都用同一條（跟 handmesh.js 的 handW 一樣），彎手腕時才不會有台階
export const armSkin = r => { const k = smooth(339.6, 363.2, r), o = armBones(Math.min(r, 339.6)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [...o.map(([n, w]) => [n, w * (1 - k)]), ['handL', k]] }
export const legSkin = along([[384, 'hips'], [412, 'hipL'], [440, 'thT0L'], [446, 'thT0L'], [461, 'thT1L'], [473, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 褲口那一圈：後面多跟一點骨盆。短褲和露出來的大腿用同一組，兩者才不會錯開
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套，只看點的位置。每項是 [後側, 前側]：
//   a 從哪一列開始離開骨盆、b 哪一列剛好是半轉的 hip 骨、c 哪一列完全跟大腿、on 以下接回 legSkin
//   後側從腰頭一路平均分到褲口下面，蹲到 105～125 度時每一排最多伸長兩倍左右，褲口就會順著大腿走
const SEAT = { a: [326, 362], b: [381, 385], c: [422, 408], on: 440 }, evenly = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15)
const seatMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(SEAT[n][1], SEAT[n][0], k)); return [evenly(a, b, row), evenly(b, c, row)] }
const four = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）
const thighSkin = p => { const row = 746 - p[1]; if (row > SEAT.on) return legSkin(row); const [m, t] = seatMix(row, p[2]); return four({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右各跟自己的腿，中線兩邊平均；cr 是褲襠的列數（褲子左右分開做的才要給，褲襠以下只跟自己那條腿）
const pelvisSkin = (p, cr) => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = seatMix(row, p[2]), q0 = smooth(-26, 26, p[0]), q = cr ? lerp(q0, 1, smooth(cr - 10, cr + 6, row)) : q0; if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return four({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
// 褲口後側加長（貼圖座標照原本的褲口縮放，圖案不會跑）
const hemLong = v => shortsHem(v) + 5 * (.5 - .5 * Math.cos((v - .25) * Math.PI * 2)) ** 1.6
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 前臂在手腕前慢慢從圓變成手掌根的扁，最後一圈直接交給手（HAND.build 用同一圈點）
const WRIST = 347.2
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1]]), palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) }
const foreArm = (r, u) => { const k = smooth(321.6, 353.6, r), p = armPoint(Math.min(r, 366.6), u); return k <= 0 ? p : p.map((v, i) => lerp(v, palmPoint((r - 360.6) / .894, u)[i], k)) }
// 肩膀：手臂和身體往同一顆球借法線，接縫的明暗才會連著
const roundShoulder = (b, g0, arm) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], s = Math.sign(p[0]) || 1, y = 746 - p[1], x = Math.abs(p[0]), k = .92 * smooth(24, 34, x) * smooth(216, 194, y) * (arm ? smooth(54, 40, x) : 1); if (k <= 0 || x > 66) continue; const d = [s * (x - 36), (p[1] - Y(200)) * .9, p[2] + 7], l = Math.hypot(...d) || 1, n = d.map((v, m) => v / l * k + b.n[i * 3 + m] * (1 - k)), h = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / h } }
// 肩頭：從身體長出來的一整片。身體那一圈貼在袖洞的皮膚底下一點點
const SHO = ARM.shoulder({ torso, torsoSkin, bones: armSkin, inset: -.35, insetTop: -.35, ring: { z: -2, front: 17, back: 16, down: 23 } })
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[408, 0, 0, 0, 0], [432, 1.28, .32, 1.44, 0], [462, .8, .96, .96, .32], [480, 0, 0, 0, 0], [556, 0, 0, 0, 0], [566, 1.36, -.16, 0, 1.04], [590, .32, 1.6, .16, 1.12], [610, -.4, .96, .16, .32], [634, -.56, -.24, 0, -.24], [668, 0, 0, 0, 0], [684, .72, .4, 0, 0], [694, 0, 0, 0, 0], [706, -1.6, -1.6, -1.2, -1.2], [716, -2.4, -2.4, -1.6, -1.6]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), m = muscle(row); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (C > 0 ? m[2] : m[3])) * C] }
// 皮膚加一點粉紅：L＝[x, 列, z, 半徑, 濃淡]；濃淡是負的＝亮光
const flush = (b, g0, L) => { for (let i = g0; i < b.p.length / 3; i++) { if (b.c[i * 3] < .5) continue; const p = [Math.abs(b.p[i * 3]), 746 - b.p[i * 3 + 1], b.p[i * 3 + 2]]; for (const [x, r, z, R, k, ky = 1] of L) { const e = Math.exp(-((p[0] - x) ** 2 + ((p[1] - r) / ky) ** 2 + (p[2] - z) ** 2) / R ** 2) * Math.abs(k); if (e < .01) continue; const c = k > 0 ? [.965, .70, .66] : [1, .985, .97], d = k > 0 ? [.86, .57, .54] : [.95, .80, .75]; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q], e) } } } }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base'); const g0 = b.p.length / 3
  both(mirror => {
    const a0 = b.p.length / 3; ARM.limb(b, { SHO, rows: [316, ...range(321, 344, 3), WRIST], bend: armSkin, point: foreArm, line: 1.15, mirror }); roundShoulder(b, a0, 1)
    const lr = (r, u) => r + (hemLong((u + .25) % 1) - 374.5) * smooth(492, 386, r)
    const T0 = 374.5, T1 = T0 + TIGHT; b.loft({ ts: [358, 364, 370, T0, 378, ...range(382, 462, 5), ...range(470, 690, 8).filter(r => Math.abs(r - T1) > 7 || r > T1 + 7), 698, 706, 714, T1, T1 + 2, T1 + 5].sort((a, b) => a - b), nA: 36, mirror, bands: [[0, 'black'], [T1, 'skin']], skin: (r, u, p) => thighSkin(p), shade: r => r < T1 ? 0 : .9 * (1 - smooth(T1, T1 + 3, r)), point: (r, u) => legPoint(lr(r, u), u, .5 * smooth(T1 + .1, T1, r) - 5 * smooth(377, 362, r)) })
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
  both(mirror => { b.tag('hand'); HAND.build(b, { mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a, ring })
    // 露指手套：同一隻手再包一層，指口和手腕收邊
    b.tag('glove'); HAND.build(b, { ring, mirror, line: 1.25, glove: { mat: 'black', edge: 'seam', to: [.3, .3, .3, .3, .46], grow: .5 } })
    // 手腕的束帶和魔鬼氈
    b.loft({ ts: [0, .04, .12, .3, .5, .7, .88, .96, 1], nA: 30, mirror, bands: [[-1, 'black']], line: t => t < .1 || t > .9 ? 1 : .7, skin: t => armSkin(lerp(332, 355, t)), point: (t, u) => { const q = lerp(332, 355, t), p = foreArm(q, u), c = [0, 1, 2].map(i => (foreArm(q, 0)[i] + foreArm(q, .5)[i]) / 2), d = p.map((v, i) => v - c[i]), l = Math.hypot(...d) || 1, G = .1 + 2.2 * Math.sin(Math.PI * clamp(.04 + t * .92)) ** .35; return p.map((v, i) => v + d[i] / l * G) } })
    b.loft({ ts: [0, .12, .3, .5, .75, 1], nA: 22, mirror, bands: [[-1, 'rim']], line: t => t < .2 ? .9 : 0, skin: () => armSkin(341), point: (t, u) => { const a = u * 6.283, q = 1 - t, e = 2 / 5, du = .13 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * q, dr = 7 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * q, R = 341.5 + dr, p = foreArm(R, .25 + du), c = [0, 1, 2].map(i => (foreArm(R, 0)[i] + foreArm(R, .5)[i]) / 2), d = p.map((v, i) => v - c[i]), l = Math.hypot(...d) || 1; return p.map((v, i) => v + d[i] / l * (2.7 + .9 * Math.min(1, t * 6))) } }); if (b.grids) for (const g of b.grids.slice(-2)) g.keep = true
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const oldNeck = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
import { neckShape, neckPoint, yokePoint, followNeck, neckShade } from './neck.js'
export function neck(b) { followNeck(b, neck0, oldNeck) }
function neck0(b) {
  b.tag('base')
  b.loft({ ts: range(114, 176, 4), nA: 28, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(166 + 2 * c, 162 + 2 * c, r) }, point: neckPoint })
  b.tag('top')
  // 黑色立領，正面一條金色拉鍊
  const col = table([[0, 32, 16.5, 27.5, 175], [.12, 24, 14.5, 26.5, 171.5], [.25, 18.6, 13.4, 24.6, 168], [.5, 16.6, 12.6, 22.8, 161.5], [.8, 16.2, 12.2, 22, 151.6], [.88, 15.5, 11.5, 21.4, 150.6], [1, 14.4, 10.4, 20.4, 160]])
  const cp = (t, u, g = 0) => { const [w, f, k, r] = col(t), c = Math.cos(u * Math.PI * 2), [x, z] = section(u, w + g, f + g, k + g, 2.1); return [x, Y(r + 2.2 * Math.max(0, c) * smooth(.2, .8, t) - 3.5 * Math.max(0, -c) * smooth(.2, .8, t) + .35 * Math.sin(u * 25 + t * 9)), z] }
  b.loft({ ts: [0, .08, .18, .3, .42, .54, .66, .76, .85, .88, .94, 1], nA: 36, flip: true, bands: [[-1, 'black'], [.7, 'white']], line: t => t < .85 ? 1.1 : 0, shade: t => t > .88 ? 1.2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => cp(t, u) })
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
const hemAt = () => 307
const topAt = (r, u, g = 0) => { const [w, f, k] = torso(r), c = u * Math.PI * 2, loose = 1.5 - 1.6 * inHole(r, u) + (.9 + .5 * Math.sin(c * 5 + r * .04)) * smooth(270, 292, r) * smooth(304, 294, r) - 2.2 * smooth(292, 302, r), [x, z] = section(u, w + .4 + loose + g, f + .4 + loose * 1.1 + g, k + .4 + loose * .8 + g, 2.2); return [x, Y(r), z] }
export function outfit(b) { followNeck(b, outfit0, oldNeck); fitPaint(b) } // 布料圖下面多了頭髮那一塊，座標跟著縮
function outfit0(b) {
  under(b)
  b.tag('top')
  const holeUV = (r, u) => r > 176 && inHole(r, u) > .5 ? torsoUV(Math.max(r, 184), lerp(u, u > .5 ? .75 : .25, .35)) : torsoUV(r, u) // 袖洞裡的布一律取洞中央的皮膚色，洞邊才不會露出黑色和畫上去的影子
  const row = (t, u) => lerp(168, hemAt(u), t)
  const G0 = b.p.length / 3
  b.loft({ ts: range(0, 1, .04), nA: 72, closed: false, bands: [[-1, 'paint']], skin: (t, u) => torsoSkin(row(t, u)), extra: (t, u) => holeUV(row(t, u), u), point: (t, u) => topAt(row(t, u), u) })
  soften(b, G0, CHEST, .82)
  // 下襬翻進去的裡布
  b.loft({ ts: [0, .04, .08, 1], nA: 72, flip: true, bands: [[-1, 'hemin']], line: t => t < .05 ? 1 : 0, shade: t => t < .06 ? 0 : 2, skin: (t, u) => torsoSkin(hemAt(u)), point: (t, u) => topAt(hemAt(u) + .5 * Math.sin(Math.PI * clamp(t / .08)) - 20 * Math.max(0, t - .06), u, -1.3 * smooth(0, .08, t) - .5 * t) })
  // 脖子到肩膀的斜坡：前後是黑色拼接布，兩側露出肩膀
  b.loft({ ts: range(162, 168, 2), nA: 72, closed: false, bands: [[0, 'paint']], line: 0, skin: r => torsoSkin(r), extra: (r, u) => torsoUV(r, u), point: (r, u) => { const t = (r - 162) / 6, q = topAt(168, u), [x, z] = section(u, 15.5, 11.5, 22, 2.1); return [lerp(x, q[0], t), Y(r), lerp(z, q[2], t ** .8)] } })
  soften(b, G0, CHEST, .82, b.p.length / 3); roundShoulder(b, G0)
  for (let i = G0; i < b.p.length / 3; i++) { const x = b.p[i * 3], z = b.p[i * 3 + 2], r = 746 - b.p[i * 3 + 1], a = Math.atan2(x, z) / 6.2832; if (r > HOLE_END + 6 || r < 176 || Math.abs(x) < 26) continue; const k = .85 * smooth(0, .4, inHole(r, (Math.asin(Math.min(1, Math.abs(x) / (torso(r)[0] + .6)) ** 1.1) / 6.2832) * (z < 0 ? -1 : 1) + (z < 0 ? .5 : 0))); if (!k) continue; const n = [Math.sign(x) * .86, .42, .28].map((v, m) => lerp(b.n[i * 3 + m], v, k)), l = Math.hypot(...n); for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / l } // 袖洞裡的皮膚：法線朝外側，側面看才不會有一塊邊緣破碎的暗影
  // 袖口的立體滾邊，旁邊一條很細的亮線
  for (const m of [false, true]) for (const [mat, w, g, du] of [['black', 1.3, .3, 0], ['rim', .28, .95, .011]]) { const R = range(169, HOLE_END, 2.6).reverse(), top = [holeU(169, 0), holeU(169, 1)], seq = [...R.map(r => [r, holeU(r, 0) - du * smooth(HOLE_END, 205, r)]), ...range(.15, .85, .1).map(t => [169 - (du ? 1 : 0), lerp(top[0], top[1], t)]), ...R.slice().reverse().map(r => [r, holeU(r, 1) + du * smooth(HOLE_END, 205, r)])]
    b.strand({ id: 0, mat, mirror: m, blunt: true, nA: mat === 'rim' ? 3 : 6, line: mat === 'rim' ? 0 : .8, calm: .4, skin: q => torsoSkin(q.row), pts: seq.map(([r, u]) => { const p = topAt(Math.max(r, 168), u, g); if (r < 170) p[1] += g * .8; return { p, n: [p[0], 14 * smooth(180, 168, r), p[2] * 1.2], w: mat === 'black' ? w * (1 + .8 * smooth(178, 170, r)) : w, th: w, row: r } }) }) }
  // 腰帶：黑色腰頭、草綠織帶、黑色帶環、灰色方扣（偏她右邊一點）
  b.tag('belt')
  { const at0 = (r, u, g) => { const [w, f, k] = torso(r), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }, sk = () => torsoSkin(312)
    const ring = (r0, r1, g, mat, line) => b.loft({ ts: [0, .1, .24, .5, .76, .9, 1], nA: 60, bands: [[-1, mat]], line, skin: (t) => torsoSkin(lerp(r0, r1, t)), point: (t, u) => at0(lerp(r0, r1, t), u, g * Math.min(1, .3 + 5 * Math.min(t, 1 - t)) + .4) })
    ring(300, 323, 2.3, 'black', 1); ring(304, 319.6, 3.1, 'orange', .9)
    for (const r of [306, 317.6]) b.strand({ id: 0, mat: 'sole2', nA: 4, line: 0, calm: .9, skin: sk, pts: range(0, 1, 1 / 60).map(u => { const p = at0(r, u, 3.55); return { p, n: [p[0], 0, p[2]], w: .34, th: .2, row: r } }) })
    for (const u of [.108, .892, .25, .75, .4, .6, .5]) b.strand({ id: 0, mat: 'black', blunt: true, nA: 6, line: .9, calm: .2, skin: sk, pts: range(302, 322, 2.5).map(r => ({ p: at0(r, u, 3.7), n: (p => [p[0], 0, p[2]])(at0(r, u, 0)), w: 2.4, th: .8, row: r })) })
    const box = (hx, hy, up, h, mat, line) => b.loft({ ts: [0, .1, .3, 1], nA: 32, bands: [[-1, mat]], line: t => t < .2 ? line : 0, skin: sk, point: (t, u) => { const a = u * Math.PI * 2, q = 1 - t, e = 2 / 7, x = -1.5 + hx * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * q, y = hy * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * q, r = 312.5 - y, [w, f] = torso(r); return [x, Y(r), f * Math.sqrt(Math.max(.1, 1 - (Math.abs(x) / w) ** 2.2)) + up + h * (1 - q ** 5)] } })
    box(14.6, 9.6, 2.7, 1.6, 'gold', 1.1); box(11.6, 6.8, 4.2, .35, 'gold', .5)
    for (const [x, y0, y1] of [[-12.4, 304.5, 320.5], [-9.6, 309, 316]]) b.strand({ id: 0, mat: 'seam', nA: 4, line: 0, calm: .9, skin: sk, pts: range(y0, y1, 2).map(r => { const [w, f] = torso(r); return { p: [x, Y(r), f * Math.sqrt(1 - (Math.abs(x) / w) ** 2.2) + 4.85], n: [0, 0, 1], w: .45, th: .3, row: r } }) }) }
  // 短褲
  b.tag('shorts')
  const sh = (r, u, g = 1.3) => { const [w, f, k] = torso(Math.min(r, 366)), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  const pants = (r, v, g = 0) => { const h = clamp((v - .05) / .9) * .5, a = sh(r, h, .7 + g), k = smooth(336, 370, r); if (v < .05 || v > .95) { const q = v < .05 ? .5 - v * 10 : .5 + (1 - v) * 10, f = sh(r, 0, .7 + g), e = sh(r, .5, .7 + g); a[0] = 0; a[2] = lerp(f[2], e[2], v < .05 ? q : q) }
    const c = legPoint(Math.max(r, 360), (v + .75) % 1, 2.3 - .5 * smooth(350, 372, r) + 1.4 * smooth(374, 398, r) + g), n = (.35 * Math.sin(v * 31 + r * .05) + .75 * smooth(376, 402, r) * Math.sin(v * 25.1 + 1.2)) * smooth(352, 372, r) * smooth(.0, .1, Math.min(v, 1 - v)); const cr = smooth(.13, .02, Math.min(v, 1 - v)) * smooth(388, 372, r); return [lerp(Math.max(.25, lerp(a[0], c[0], k) + n), -.15, cr), Y(r), lerp(a[2], c[2], k) + n] }
  const pantSkin = p => pelvisSkin(p, 384)
  both(mirror => {
    const hem = hemLong
    b.tag('shorts'); const s0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .05), nA: 52, closed: false, mirror, bands: [[-1, 'paint']], line: (t, v) => smooth(0, .05, Math.min(v, 1 - v)), skin: (t, v, p) => pantSkin(p), extra: (t, v) => shortsUV(v, lerp(294, shortsHem(v), t)), point: (t, v) => pants(lerp(294, hem(v), t), v) }); if (b.grids) b.grids.at(-1).keep = true; soften(b, s0, egg([0, Y(338), 0], [58, 70, 42]), .8)
    // 褲管口翻進去的內裡：跟大腿之間有空隙
    b.loft({ ts: [0, .05, .1, 1], nA: 52, mirror, flip: true, bands: [[-1, 'black']], line: t => t < .06 ? 1 : 0, shade: t => t < .08 ? 0 : 2, skin: (t, v, p) => pantSkin(p), point: (t, v) => pants(hem(v) + .5 * Math.sin(Math.PI * clamp(t / .1)) - 15 * Math.max(0, t - .08), v, -1 * smooth(0, .1, t) - .4 * t) })
    // 護膝：一整圈的黑色厚布套，兩側擠出橫褶；前面一塊橢圓的亮面護墊，橫向兩道溝
    b.tag('knee'); const k0 = b.p.length / 3
    const crease = (r, u) => { const e = smooth(.10, .2, Math.min(u, 1 - u)), m = smooth(492, 499, r) * smooth(548, 540, r); return .12 * e * m * (1.1 * Math.sin(r * .62 + 5 * Math.sin(u * 6.283)) + .7 * Math.sin(r * 1.07 - 7 * Math.cos(u * 6.283))) }
    const kn = (r, u, g = 0) => legPoint(r, u, 3 + g + .7 * Math.sin(Math.PI * clamp((r - 488) / 64)) + crease(r, u) + (r < 494 ? .4 : 0) - 1.5 * smooth(534, 550, r) + 2 * Math.exp(-(((r - 518) / 7) ** 2)) * Math.max(0, -Math.cos(u * 6.283)))
    b.loft({ ts: [488, 488.7, ...range(490.5, 549.5, 4.2), 551.3, 552], nA: 36, closed: false, mirror, caps: [true, true], bands: [[0, 'paint']], line: 1.1, skin: legSkin, extra: (r, u) => kneeUV(u, r), point: (r, u) => kn(r, u, r < 488.5 || r > 551.6 ? -1.8 : 0) }); soften(b, k0, offLeg, .8)
    // 硬殼：上寬下窄的盾形，底下一圈外框，四顆鉚釘，一道彎的反光
    const SH0 = 519, HX = 16.2, HY = 26, narrow = y => 1 - .34 * smooth(4, 26, y) - .1 * smooth(-10, -26, y), plate = (x, y, up) => { const r = SH0 + y, [cx, w, cz, d] = leg(r), n = Math.sqrt(1 - Math.min(.9, Math.abs(x) / (w + 7)) ** 2); return [cx + x, Y(r), cz + (d + 4.4 + up) * n] }
    const shell = (k, h, mat, line, z0, p = 3.4) => b.loft({ ts: mat === 'pad' ? [0, .05, .12, .24, .42, .68, 1] : [0, .06, .15, .3], nA: 36, mirror, bands: [[-1, mat]], line: t => t < .2 ? line : 0, skin: (t, u, q) => legSkin(746 - q[1]), point: (t, u) => { const a = u * Math.PI * 2, q = 1 - t, e = 2 / 3, y = -HY * k * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * q, x = HX * k * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * q * narrow(y); return plate(x, y, z0 + h * (1 - Math.max(0, q) ** p) + 1.6 * (1 - (y / HY) ** 2) * (1 - (x / HX) ** 2)) } })
    shell(1.16, 1.6, 'black', .8, -1.4); shell(1.08, 3.2, 'rim', 1, -1); const pg = b.p.length / 3; shell(.92, 4.6, 'pad', 1, -.2)
    for (let i = pg; i < b.p.length / 3; i++) { const x = Math.abs(b.p[i * 3]) - 26.8, y = 746 - b.p[i * 3 + 1] - SH0, e = .3 * smooth(9, 4, Math.hypot(x + 3, (y + 9) * .8)); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.52, .55, .68][q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.3, .32, .42][q], e) } }
    for (const [x, y] of [[-13, -19.5], [13, -19.5], [-10.4, 18.5], [10.4, 18.5]]) b.loft({ ts: [0, .3, .7, 1], nA: 8, mirror, bands: [[-1, 'steel']], line: .6, skin: () => legSkin(SH0 + y), point: (t, u) => { const a = u * 6.283, q = 1.25 * (1 - t); return plate(x + q * Math.sin(a), y + q * Math.cos(a), 1.8 + 1.1 * Math.sqrt(1 - (1 - t) ** 2)) } })
    for (const [x0, k, y0, y1, w] of [[-8.6, .013, -17, 9, 1.25], [9.4, -.012, 3, 15, .8]]) b.strand({ id: 0, mat: 'shine', mirror, nA: 5, line: 0, calm: .9, skin: q => legSkin(q.row), pts: range(y0, y1, (y1 - y0) / 9).map((y, i) => ({ p: plate(x0 + k * y * y, y, 4.7 + 1.6 * (1 - (y / HY) ** 2) * (1 - (x0 / HX) ** 2)), n: [x0 * .04, 0, 1], w: w * Math.sin(Math.PI * (i + .4) / 9.8) + .05, th: .3, row: SH0 + y })) })
    // 短襪
    b.loft({ ts: [675, 675.6, 677, 680, 684, 689, 694, 700, 708], nA: 28, mirror, caps: [true, false], bands: [[0, 'black']], line: r => r < 677 ? 1 : .8, skin: legSkin, point: (r, u) => legPoint(r, u, (r < 675.3 ? .2 : 1.5) + .16 * Math.cos(u * 6.283 * 14)) })
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
// 凪的鞋：乾淨白鞋身帶淡紫影、螢光綠鞋帶和大底、後跟一片綠
const SHOE = { cx: 40.4, ln: 1.3, lift: 3, C: { body: [0xf4f3fa, 0xbdb3d4], pale: [0xe6e2f0, 0xada3c6], lime: [0xa8e02e, 0x74ab1a], limeD: [0x86bd22, 0x5c8a14], line: [0xb3a9cc, 0x9489b2, 8] }, body: 'body', guard: { mat: 'pale', t0: 2.4, t1: 8.2, h0: .08, h1: .26 }, toe: { mat: 'white', c: 44.5, k: .03 }, stay: { mat: 'white', v0: .6, v1: .7 },
  heel: { mat: 'lime', top: .42, w0: 1.9, w1: 1.1, stitch: 0 }, mid: { mat: 'white', top: 10, heel: 3, flare: .7, line: 'lime', lineAt: .55, lineW: .34 }, out: { mat: 'lime', th: 2.8, heel: .6, toe: 5.6, z0: 51, arch: 1.2 }, collar: { mat: 'white', lining: 'lime', r: 1.7 }, tab: 'lime', tongue: { mat: 'white', h: 2 }, lace: { mat: 'lime', w: 1.75, bow: 1.08 },
  side: ({ s, patch, quad, seam, stitch, dots }) => { patch(s, quad([1.7, .12], [2.1, .6], [4.6, .12], [4.2, .5], .1), 'pale', .4, 10, 5, .4); stitch(s, [[4.4, .16], [4.35, .32], [4.05, .46]], 5, .5); patch(s, quad([5.7, .14], [6.2, .6], [7.2, .14], [7.2, .52], .1), 'white', .5, 10, 4, .4); seam(s, [[1.9, .5], [3, .6], [4.4, .52], [5.2, .56]], .18); dots(s, 7.7, .3, 3, 3, null, .28, .26, .09, .05) } }
