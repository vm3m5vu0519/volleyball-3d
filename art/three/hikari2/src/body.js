import { fitPaint } from './hair.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { holeU, inHole, HOLE_END, HOLE_TOP, torsoUV, shortsUV, kneeUV, shortsHem } from './paint.js'
import { along } from './rig.js'
import { HAND, at } from './hand.js'
import { soften, egg, tint, seam } from './cloth.js'
const EG = egg([0, Y(226), 0], [46, 78, 33]), CHEST = p => { const q = EG(p), l = Math.hypot(...q) || 1, e = q.map(v => v / l), y = 746 - p[1]; if (p[2] < 0) e[0] += .42 - .16 * smooth(190, 320, y); return e }, offLeg = p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 14, 10.5, 19], [166, 22, 11, 22], [170, 32.5, 12.5, 25], [174, 37.2, 15, 26.5], [178, 39.4, 18, 28], [186, 41.3, 22.5, 29], [196, 41.5, 28.5, 30], [206, 41.5, 36.5, 31], [216, 42, 43.5, 31], [226, 42.5, 47.5, 29.5], [236, 42.5, 47.5, 27.5], [246, 40, 44, 25.4],
  [256, 36.6, 39.4, 24.2], [266, 33.6, 36.4, 23.4], [276, 32.2, 35, 23.4], [286, 33.8, 35.4, 24.4], [296, 38.4, 36.8, 26.4], [306, 45.5, 38.6, 30], [316, 51, 39.5, 33.5], [326, 55, 39.4, 37], [336, 58, 38.4, 39.5], [346, 60, 37.4, 41], [356, 61, 36, 41], [364, 60, 34.5, 39], [370, 55, 31, 35], [376, 44, 24, 28]])
// [列, 中心 x, 半寬, 中心 z, 半深]
export const leg = table([[360, 31.6, 31.2, 1, 35.6], [376, 32.4, 30.2, 1.5, 33.8], [400, 32.6, 28.8, 2, 31.4], [420, 31.8, 26.6, 2, 28.8], [440, 30.6, 23.9, 2, 26], [460, 29.2, 21.2, 1.5, 23.4], [480, 27.8, 18.8, 1, 20.9], [500, 26.5, 16.7, 0.5, 18.8], [515, 26.8, 16.3, -1, 18.5], [530, 28.5, 16.3, -5, 18.4], [550, 32.5, 18.4, -10.5, 19.8], [570, 35.5, 19.4, -14, 20.2], [590, 37.4, 18.7, -15.8, 19.4], [610, 38.2, 16.1, -15, 16.2], [630, 38.6, 12.12, -14.5, 13.7], [650, 38.4, 8.88, -13.5, 11.1], [670, 38.4, 8.4, -13, 10.6], [692, 38.4, 8.8, -12.5, 10.8]])
// 手臂：形狀八位共用（armmesh.js），這裡給她的肩、肘、腕位置和粗細
const ARM = armKit({ joints: [[45, 190], [91.4, 279.6], [141.1, 360.6]], thick: [[200, 1.04], [226, 1.07], [300, 1.07], [350, 1.02]] })
export const armPoint = ARM.armPoint
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
const armBones = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
// 手腕那一段：前臂、手、護腕、手套都用同一條（跟 handmesh.js 的 handW 一樣），彎手腕時才不會有台階
export const armSkin = r => { const k = smooth(339.6, 363.2, r), o = armBones(Math.min(r, 339.6)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [...o.map(([n, w]) => [n, w * (1 - k)]), ['handL', k]] }
export const legSkin = along([[376, 'hips'], [402, 'hipL'], [428, 'thT0L'], [438, 'thT0L'], [452, 'thT1L'], [467, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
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
// 褲口後側加長（貼圖座標照原本的褲口縮放，圖案不會跑）
const hemLong = v => shortsHem(v) + 10 * (.5 - .5 * Math.cos((v - .25) * Math.PI * 2)) ** 1.6
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 前臂在手腕前慢慢從圓變成手掌根的扁，最後一圈直接交給手（HAND.build 用同一圈點）
const WRIST = 347.2
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1]]), palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) }
const foreArm = (r, u) => { const k = smooth(321.6, 353.6, r), p = armPoint(Math.min(r, 366.6), u); return k <= 0 ? p : p.map((v, i) => lerp(v, palmPoint((r - 360.6) / .894, u)[i], k)) }
// 肩膀：手臂和身體往同一顆球借法線，接縫的明暗才會連著
const roundShoulder = (b, g0, arm) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], s = Math.sign(p[0]) || 1, y = 746 - p[1], x = Math.abs(p[0]), k = .92 * smooth(24, 34, x) * smooth(216, 194, y) * (arm ? smooth(54, 40, x) : 1); if (k <= 0 || x > 66) continue; const d = [s * (x - 36), (p[1] - Y(200)) * .9, p[2] + 7], l = Math.hypot(...d) || 1, n = d.map((v, m) => v / l * k + b.n[i * 3 + m] * (1 - k)), h = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / h } }
// 肩頭：從身體長出來的一整片。身體那一圈貼在袖洞的皮膚底下一點點
const SHO = ARM.shoulder({ torso, torsoSkin, bones: armSkin, inset: -.35, insetTop: -.35, ring: { z: -2, front: 14, back: 13, down: 22, up: 29 } })
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[408, 0, 0, 0, 0], [432, 1.28, .32, 1.44, 0], [462, .8, .96, .96, .32], [482, 0, 0, 0, 0], [556, 0, 0, 0, 0], [566, 1.36, -.16, 0, 1.04], [590, .32, 1.6, .16, 1.12], [610, -.4, .96, .16, .32], [634, -.56, -.24, 0, -.24], [668, 0, 0, 0, 0], [684, .72, .4, 0, 0], [694, 0, 0, 0, 0], [706, -1.6, -1.6, -1.2, -1.2], [716, -2.4, -2.4, -1.6, -1.6]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), m = muscle(row); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (C > 0 ? m[2] : m[3])) * C] }
// 皮膚加一點粉紅：L＝[x, 列, z, 半徑, 濃淡]；濃淡是負的＝亮光
const flush = (b, g0, L) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [Math.abs(b.p[i * 3]), 746 - b.p[i * 3 + 1], b.p[i * 3 + 2]]; for (const [x, r, z, R, k, ky = 1] of L) { const e = Math.exp(-((p[0] - x) ** 2 + ((p[1] - r) / ky) ** 2 + (p[2] - z) ** 2) / R ** 2) * Math.abs(k); if (e < .01) continue; const c = k > 0 ? [.965, .70, .66] : [1, .985, .97], d = k > 0 ? [.86, .57, .54] : [.95, .80, .75]; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q], e) } } } }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base'); const g0 = b.p.length / 3
  both(mirror => {
    const a0 = b.p.length / 3; ARM.limb(b, { SHO, rows: [316, ...range(321, 344, 3), WRIST], bend: armSkin, point: foreArm, line: 1.15, mirror }); roundShoulder(b, a0, 1)
    const lr = (r, u) => r + (hemLong((u + .25) % 1) - 374.5) * smooth(492, 386, r)
    const l0 = b.p.length / 3; b.loft({ ts: [366, 371, 375, 377.5, 380, 383, 388, ...range(394, 690, 10), 698, 706, 714], nA: 28, mirror, bands: [[0, 'skin']], skin: (r, u, p) => thighSkin(p), shade: r => .9 * (1 - smooth(377.5, 381.5, r)), point: (r, u) => legPoint(lr(r, u), u, -3 * smooth(376.5, 368, r)) }); soften(b, l0, offLeg, .75)
  })
  flush(b, g0, [[54, 187, -2, 15, .34], [101, 292, -26, 12, .42], [97, 296, -5, 9, .16], [29, 566, 6, 17, .30, 1.3], [27, 480, 18, 15, .22], [33, 498, -20, 13, .28], [38, 668, -4, 11, .26], [24, 408, 30, 7, -.8, 4.4], [30, 602, 2, 5, -.5, 5]])
  legLight(b)
}
// 腿上細長的高光（光從她右前方來）；露出皮膚的地方才畫
MAT.sh_gloss = [0xfffaf7, 0xf6d6cb, 8]
const legLight = b => { for (const mirror of [false, true]) for (const [r0, r1, u0, u1, w] of [[400, 478, 0, .012, 1.1], [412, 454, .034, .038, .4], [556, 632, .02, .032, .8], [640, 656, .034, .034, .45]]) b.strand({ id: 0, mat: 'sh_gloss', mirror, nA: 5, line: 0, calm: .9, skin: q => thighSkin(q.p), pts: range(0, 1, 1 / 14).map(t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t) + (mirror ? .06 : -.02), a = u * 6.283; return { p: legPoint(row, (u + 1) % 1, .12), n: [Math.sin(a), .05, Math.cos(a)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) }) }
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
  b.loft({ ts: [...range(114, 146, 4), ...range(148, 164, 1.6), 168, 172, 176], nA: 28, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: neckShade(151, 6), point: neckPoint })
  // 領口裡露出來的胸口和肩頸斜坡（一直都在，不會被衣服收掉）
  const g0 = b.p.length / 3; b.loft({ ts: [156, 159, 162, 165, 168, 172, 177, 182, 187, 192, 198, 204], nA: 40, closed: false, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, v) => { if (r >= 168) return shell(r, .5 * v - .25, -.5); const p = shell(168, .5 * v - .25, -.5), t = clamp((r - 161) / 7), e = clamp((r - 156) / 5), [x, z] = section(((.5 * v - .25) + 1) % 1, 13 + .7 * e, 8.6 + 1.2 * e, 19 + .8 * e, 2.1); return [lerp(x, p[0], t), Y(r), lerp(z, p[2], t ** .8)] } }); soften(b, g0, CHEST, .8); roundShoulder(b, g0)
  flush(b, g0, [[13, 169, 14, 7, .20, .6], [0, 184, 22, 6, .16, 1.6]])
  // 鎖骨：兩道淡線
  for (const m of [false, true]) seam(b, range(0, 1, .1).map(t => { const x = lerp(3.4, 21, t), r = 171.6 - 4.6 * t - 1.2 * Math.sin(Math.PI * t), p = onChest(x, r, -.35); return [p, [p[0] * .4, 8, 20]] }), .42, 'fold', [['chest2', .6], ['clavicleL', .4]], m, .2)
  b.tag('top')
  // V 領：一條 12 單位寬、有厚度的黑色羅紋，內外兩邊各一道壓線
  const K = [[0, -1.4], [.06, .2], [.2, .8], [.5, 1.05], [.8, .8], [.94, .3], [1, -.9]], V0 = b.p.length / 3
  b.loft({ ts: K.map(k => k[0]), nA: 60, flip: true, bands: [[-1, 'black']], line: 1, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => vneck(t, u, K.find(k => k[0] === t)[1]) }); soften(b, V0, CHEST, .55)
  for (const [t, m, w] of [[.13, 'cloth', .32], [.86, 'cloth', .32], [.5, 'seam', .16]]) b.strand({ id: 0, mat: m, nA: 3, line: 0, calm: .9, skin: q => torsoSkin(746 - q.p[1]), pts: range(0, 1, 1 / 64).map(u => { const p = vneck(t, u, t === .5 ? 1.12 : .72); return { p, n: [p[0], 6, p[2]], w, th: .22, row: 0 } }) })
  b.strand({ id: 0, mat: 'seam', nA: 4, line: 0, calm: .9, skin: () => torsoSkin(190), pts: range(.06, .94, .11).map(t => { const p = vneck(t, 0, -.1 + 1.25 * Math.sin(Math.PI * t) ** .4); return { p, n: [0, .3, 1], w: .28, th: .22, row: 0 } }) })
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
const hemAt = u => { u = ((u % 1) + 1) % 1; const s = Math.min(Math.abs(u - .25), Math.abs(u - .75)); return 320 - 1.5 * Math.cos(u * Math.PI * 2) - 5 * smooth(.022, 0, s) }
// 身體表面往外 g；168 列以上是脖子到肩膀的斜坡
const slope = (r, u, p) => { const t = clamp((r - 161) / 7), [x, z] = section(((u % 1) + 1) % 1, 14.6, 10.6, 20.6, 2.1); return [lerp(x, p[0], t), Y(r), lerp(z, p[2], t ** .8)] }
const shell = (r, u, g = 0) => { const [w, f, k] = torso(Math.max(r, 168)), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return r < 168 ? slope(r, u, [x, 0, z]) : [x, Y(r), z] }
const topAt = (r0, u, g = 0) => { const r = Math.max(r0, 168), [w, f, k] = torso(r), c = u * Math.PI * 2, loose = 1.5 - 1.6 * inHole(r, u) + 3 * smooth(240, 268, r) * smooth(318, 284, r) + .6 * smooth(284, 322, r) + (1.1 * Math.sin(c * 5 + r * .04) + .7 * Math.sin(c * 9 - r * .05)) * smooth(286, 320, r), [x, z] = section(((u % 1) + 1) % 1, w + .4 + loose + g, f + .4 + loose * 1.1 + g, k + .4 + loose * .8 + g, 2.2); return r0 < 168 ? slope(r0, u, [x, 0, z]) : [x, Y(r), z] }
// 胸前一點：離中線 x、第 r 列 → 繞身體的角度
const uAt = (x, r) => { const t = clamp((r - 161) / 7), w = lerp(14.6, torso(Math.max(r, 168))[0] + .5, t); return Math.sign(x) * Math.asin(Math.min(1, Math.abs(x) / w) ** 1.1) / (Math.PI * 2) }
const onChest = (x, r, g = 0) => shell(r, uAt(x, r), g)
// V 領的內緣、外緣：a＝繞脖子一圈（0 正前），t＝0 內緣、1 外緣。照 A 字站姿量的：內緣 V 尖 186 列、外緣 199 列
const vEdge = (a, t) => { a = ((a % 1) + 1) % 1; const s = a > .5 ? -1 : 1, q0 = (a > .5 ? 1 - a : a) / .25, bk = q0 > 1, q = bk ? 2 - q0 : q0, k = q ** .92; const x = lerp(lerp(0, 16.4, k), lerp(0, 28, k), t), r = bk ? lerp(lerp(163.6, 162.2, q), lerp(172.5, 167.4, q), t) : lerp(lerp(187, 162.2, k), lerp(200.6, 167, k), t); const u = uAt(x, r); return [r, s * (bk ? .5 - u : u)] }
const vneck = (t, a, g) => { const [r, u] = vEdge(a, t), p = topAt(r, u, 0), d = [p[0] * .8, 5, p[2]], l = Math.hypot(...d); return p.map((v, i) => v + d[i] / l * g) }
// 上衣最上面那一排在哪一列（藏在領子底下）
const NECK = (() => { const L = range(0, .5, 1 / 160).map(a => vEdge(a, .45)).map(([r, u]) => [u, r]).sort((x, y) => x[0] - y[0]); return u => { u = ((u % 1) + 1) % 1; if (u > .5) u = 1 - u; let i = 0; while (i < L.length - 2 && L[i + 1][0] < u) i++; const [a, r] = L[i], [c, s] = L[i + 1]; return lerp(r, s, clamp((u - a) / (c - a || 1))) } })()
export function outfit(b) { followNeck(b, outfit0, oldNeck); fitPaint(b) } // 布料圖下面多了頭髮那一塊，座標跟著縮
function outfit0(b) {
  under(b)
  b.tag('top')
  const holeUV = (r, u) => inHole(r, u) > .8 ? torsoUV(Math.max(r, 184), lerp(u, u > .5 ? .75 : .25, .35)) : torsoUV(r, u) // 袖洞裡的布一律取洞中央的皮膚色，洞邊才不會露出黑色和畫上去的影子
  const row = (t, u) => lerp(NECK(u), hemAt(u), t)
  const G0 = b.p.length / 3
  b.loft({ ts: [0, .012, .025, .04, .06, .08, ...range(.105, 1, .0358)], nA: 80, closed: false, bands: [[-1, 'paint']], line: t => smooth(0, .03, t), skin: (t, u) => torsoSkin(row(t, u)), extra: (t, u) => holeUV(row(t, u), u), point: (t, u) => topAt(row(t, u), u) })
  soften(b, G0, CHEST, .9)
  // 下襬翻進去的裡布
  b.loft({ ts: [0, .04, .08, 1], nA: 72, flip: true, bands: [[-1, 'hemin']], line: t => t < .05 ? 1 : 0, shade: t => t < .06 ? 0 : 2, skin: (t, u) => torsoSkin(hemAt(u)), point: (t, u) => topAt(hemAt(u) + .5 * Math.sin(Math.PI * clamp(t / .08)) - 20 * Math.max(0, t - .06), u, -1.3 * smooth(0, .08, t) - .5 * t) })
  // 袖口的立體滾邊：黑色寬邊，外側一條細亮線
  for (const m of [false, true]) for (const back of [0, 1]) for (const [mat, w, g, du] of [['cloth', .3, 1.9, back ? .008 : -.008]]) b.strand({ id: 0, mat, mirror: m, blunt: true, nA: mat === 'cloth' ? 3 : 6, line: mat === 'cloth' ? 0 : .8, calm: .4, skin: q => torsoSkin(q.row), pts: [HOLE_TOP - 1.4, ...range(HOLE_TOP, HOLE_END, 2.4)].map(r => { const u = holeU(Math.max(r, HOLE_TOP), back) + du * smooth(HOLE_END, 205, r) * smooth(HOLE_TOP, 176, r), p = topAt(r, u, g + .2 * smooth(194, 178, r)); return { p, n: [p[0], 4, p[2] * 1.2], w, th: w * .7, row: r } }) })
  // 肩頂：前後兩條滾邊在這裡接起來
  for (const m of [false, true]) { const at = (r, u) => { const k = smooth(188, 171, r), p = topAt(r, u, .5 + .8 * k); return { p, n: [p[0] * lerp(1, .6, k), 4 + 8 * k, p[2] * 1.2 * (1 - k)], w: 2.1 + 1.1 * k, th: 1.5, row: r } }, side = range(HOLE_TOP + 1.2, HOLE_END, 2.4), top = range(.12, .9, .15); b.strand({ id: 0, mat: 'black', mirror: m, blunt: true, nA: 6, line: .8, calm: .4, skin: q => torsoSkin(q.row), pts: [...side.slice().reverse().map(r => at(r, holeU(r, 0))), ...top.map(t => at(HOLE_TOP, lerp(holeU(HOLE_TOP, 0), holeU(HOLE_TOP, 1), t))), ...side.map(r => at(r, holeU(r, 1)))] }) }
  // 短褲
  b.tag('shorts')
  const sh = (r, u, g = 1.3) => { const [w, f, k] = torso(Math.min(r, 366)), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  const pants = (r, v, g = 0) => { const h = clamp((v - .05) / .9) * .5, a = sh(r, h, .7 + g), k = smooth(336, 370, r); if (v < .05 || v > .95) { const q = v < .05 ? .5 - v * 10 : .5 + (1 - v) * 10, f = sh(r, 0, .7 + g), e = sh(r, .5, .7 + g); a[0] = 0; a[2] = lerp(f[2], e[2], v < .05 ? q : q) }
    const c = legPoint(Math.max(r, 360), (v + .75) % 1, 1.7 + 1.5 * smooth(362, 386, r) * (.35 + .65 * smooth(.02, .16, Math.min(v, 1 - v))) + g), n = (.3 * Math.sin(v * 31 + r * .05) + .35 * smooth(366, 384, r) * Math.sin(v * 25.1 + 1.2)) * smooth(352, 372, r) * smooth(.0, .1, Math.min(v, 1 - v)); const cr = smooth(.13, .02, Math.min(v, 1 - v)) * smooth(388, 372, r); return [lerp(Math.max(.25, lerp(a[0], c[0], k) + n), -.15, cr), Y(r), lerp(a[2], c[2], k) + n] }
  const pantSkin = p => pelvisSkin(p, 376)
  both(mirror => {
    const hem = hemLong
    b.tag('shorts'); const s0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .05), nA: 52, closed: false, mirror, bands: [[-1, 'paint']], line: (t, v) => smooth(0, .05, Math.min(v, 1 - v)), skin: (t, v, p) => pantSkin(p), extra: (t, v) => shortsUV(v, lerp(294, shortsHem(v), t)), point: (t, v) => pants(lerp(294, hem(v), t), v) }); if (b.grids) b.grids.at(-1).keep = true; soften(b, s0, egg([0, Y(338), 0], [58, 70, 42]), .8)
    // 褲管口翻進去的內裡：跟大腿之間有空隙
    b.loft({ ts: [0, .05, .1, 1], nA: 52, mirror, flip: true, bands: [[-1, 'black']], line: t => t < .06 ? 1 : 0, shade: t => t < .08 ? 0 : 2, skin: (t, v, p) => pantSkin(p), point: (t, v) => pants(hem(v) + .5 * Math.sin(Math.PI * clamp(t / .1)) - 15 * Math.max(0, t - .08), v, -1 * smooth(0, .1, t) - .4 * t) })
    // 褲管口反折的一圈：微微凸出來
    b.strand({ id: 0, mat: 'black', mirror, blunt: true, nA: 5, line: .5, calm: .6, skin: q => pantSkin(q.p), pts: range(.03, .97, .0235).map(v => { const r = hem(v) - 1.5, p = pants(r, v, .25); return { v, p, n: [p[0] - 32, 0, p[2]], w: 1.2, th: .3, row: r } }) })
    // 護膝：一整圈的黑色厚布套，兩側擠出橫褶；前面一塊橢圓的亮面護墊，橫向兩道溝
    b.tag('knee'); const k0 = b.p.length / 3
    const crease = (r, u) => { const e = smooth(.10, .2, Math.min(u, 1 - u)), m = smooth(492, 499, r) * smooth(548, 540, r); return .12 * e * m * (1.1 * Math.sin(r * .62 + 5 * Math.sin(u * 6.283)) + .7 * Math.sin(r * 1.07 - 7 * Math.cos(u * 6.283))) }
    const kn = (r, u, g = 0) => legPoint(r, u, 1.8 + g + .7 * Math.sin(Math.PI * clamp((r - 488) / 64)) + crease(r, u) + (r < 495 ? 1 : 0) + (r > 545.5 ? 1.1 : 0) - 1.1 * smooth(530, 546, r) + 2 * Math.exp(-(((r - 518) / 7) ** 2)) * Math.max(0, -Math.cos(u * 6.283)))
    b.loft({ ts: [488, 488.7, 491.5, 494.6, 495.4, ...range(499, 541, 4.2), 545.2, 546, 549.5, 551.3, 552], nA: 36, closed: false, mirror, caps: [true, true], bands: [[0, 'paint']], line: 1.1, skin: legSkin, extra: (r, u) => kneeUV(u, r), point: (r, u) => kn(r, u, r < 488.5 || r > 551.6 ? -1.8 : 0) }); soften(b, k0, offLeg, .8)
    // 硬殼：圓角方形、上窄下圓，一圈黑色底座＋一塊鼓起來的亮面殼
    const pad = (x, y, up) => { const r = 517 + y, [cx, w, cz, d] = leg(r), n = Math.sqrt(1 - Math.min(.93, Math.abs(x) / (w + 6)) ** 2); return [cx + x, Y(r), cz + (d + 4 + up) * n] }
    const out = (a, k) => { const e = 2 / 3.4, s = Math.sin(a), c = Math.cos(a), y = -Math.sign(c) * Math.abs(c) ** e, x = Math.sign(s) * Math.abs(s) ** e; return [16.4 * x * k * (1 + .07 * y - .10 * smooth(.35, 1, y)), 21 * y * k] }
    const shellOf = (k, h, mat, line, K) => b.loft({ ts: K.map(q => q[0]), nA: 40, mirror, bands: [[-1, mat]], line: t => t < .3 ? line : 0, skin: (t, u, p) => legSkin(746 - p[1]), point: (t, u) => { const [, q, g] = K.find(z => z[0] === t), [x, y] = out(u * Math.PI * 2, k * q); return pad(x, y, g * h) } })
    for (const [x0, r0] of [[1, 508], [1, 526], [-1, 508], [-1, 526]]) b.strand({ id: 0, mat: 'black', mirror, blunt: true, nA: 6, line: .7, calm: .5, skin: q => legSkin(q.row), pts: range(0, 1, .125).map(t => { const u = lerp(.1, .3, t) * x0, r = r0 + 3 * Math.sin(Math.PI * t) - 2 * t, p = kn(r, (u + 1) % 1, .7); return { p, n: [p[0] - leg(r)[0], 0, p[2] - leg(r)[2]], w: lerp(8, 4.6, t), th: 1.1 * smooth(1.02, .8, t) + .1, row: r } }) })
    shellOf(1.1, 1, 'rim', 1, [[0, 1, -1.6], [.1, 1, .9], [.2, .95, 1.5], [1, .8, 1.6]])
    const pg = b.p.length / 3; shellOf(1, 1, 'pad', 1, [[0, 1, .8], [.08, .99, 2.4], [.16, .94, 3.5], [.28, .84, 4.2], [.45, .62, 4.9], [.7, .34, 5.3], [1, .001, 5.4]]); soften(b, pg, p => { const c = leg(746 - p[1]); return [(p[0] - Math.sign(p[0]) * c[0]) * 1.2, (p[1] - Y(517)) * .5, 14] }, .7)
    const H = q => q < .84 ? lerp(5.4, 4.2, smooth(.1, .84, q)) : lerp(4.2, 1, smooth(.84, 1, q)), on = (x, y, up = 0) => pad(x, y, H(Math.min(1, ((Math.abs(x) / 16.4) ** 3.4 + (Math.abs(y) / 21) ** 3.4) ** (1 / 3.4))) + up)
    const ln = (P, w, mat, th = .55, n = 12, line = .35) => { const Q = table(P.map((q, i) => [i, ...q])), m = P.length - 1; b.strand({ id: 0, mat, mirror, blunt: true, nA: 5, line, calm: .6, skin: q => legSkin(746 - q.p[1]), pts: range(0, m, m / n).map(t => { const [x, y] = Q(t); return { p: on(x, y, .55), n: [x * .06, 0, 1], w: typeof w === 'function' ? w(t / m) : w, th, row: 0 } }) }) }
    // 黃色：一道橫弧、上面兩條直線、弧下兩道斜短線；下面兩個凹孔
    ln([[-12.6, -9.4], [-6.4, -11.2], [0, -11.8], [6.4, -11.2], [12.6, -9.4]], .95, 'gold')
    for (const s of [1, -1]) { ln([[11.6 * s, -18.6], [11.8 * s, -14.6], [11.8 * s, -10.6]], .5, 'gold', .4, 6, 0); ln([[10.8 * s, -7], [8.4 * s, -3.4]], .75, 'gold', .5, 4); ln([[5.6 * s, 2.6], [5.4 * s, 5.6], [4.9 * s, 8.8]], t => .25 + 1.6 * Math.sin(Math.PI * t ** 1.5), 'seam', .3, 10, 0); ln([[7.4 * s, 4], [7.5 * s, 6.4], [6.6 * s, 8.8]], t => .4 * Math.sin(Math.PI * t) + .04, 'cloth', .35, 8, 0) }
    ln([[-12.8, -5], [-13.6, 1], [-12.6, 7], [-9.6, 12]], t => .85 * Math.sin(Math.PI * t) + .04, 'cloth', .35, 14, 0); ln([[13, -4], [13.4, 2], [12, 8]], t => .4 * Math.sin(Math.PI * t) + .04, 'cloth', .35, 10, 0)
    ln([[-13.8, 11], [-7, 15.4], [0, 16.6], [7, 15.4], [13.8, 11]], .35, 'cloth', .3, 14, 0); ln([[-13.4, -17.4], [0, -18.4], [13.4, -17.4]], .35, 'cloth', .3, 10, 0)
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
// 光的鞋：白鞋身、黑色鞋頭護條和鞋帶兩側、黃色大底往後跟斜斜加厚、灰色細鞋帶不打蝴蝶結
const SHOE = { cx: 40.4, ln: 1.3, lift: 3, width: .99, C: { body: [0xf0f1f6, 0xb3b7ca], blk: [0x33323a, 0x1a1920], blk2: [0x52515b, 0x29282f], yel: [0xf7c02c, 0xcb8d22], yelD: [0xc98c1f, 0x9c6816], pale: [0xd6d9e4, 0xa0a5ba], cord: [0xb4b5aa, 0x7b7d72], cordD: [0x8f9186, 0x62645b], line: [0xa9abb8, 0x878a99, 8] }, body: 'body', guard: { mat: 'pale', h0: .08, h1: .18 }, toe: [{ mat: 'white', c: 44 }, { mat: 'blk', c: 57.4, k: .028, g: 1.25, seam: 0 }], stay: { mat: 'blk', t0: 4.7, v0: .62, v1: .72, line: 'blk2' },
  heel: { mat: 'blk', top: .84, w0: 1.5, w1: 1.9, stitch: 0 }, mid: { mat: 'white', top: 9.4, heel: 4.4, flare: .3 }, out: { mat: 'yel', th: 3.8, heel: 6.4, toe: 1.4, arch: 1.4, grip: 'yelD' }, collar: { mat: 'blk', lining: 'yel', r: 1.6 }, tab: 'yel', tongue: { mat: 'blk', h: 3, sq: 1, line: 'blk2', bands: [{ mat: 'yel', t0: .8, t1: .97, w: 1.1 }] }, lace: { mat: 'cord', mat2: 'cordD', style: 'x', n: 6, w: 1.05, bow: 0 },
  side: ({ s, patch, quad, seam, stitch }) => { patch(s, quad([1.9, .06], [1.6, .8], [3.3, .06], [2.3, .74], -.1), 'yel', .75, 10, 5, .45); patch(s, quad([3.8, .1], [4.9, .66], [4.9, .1], [5.6, .6], .15), 'pale', .35, 8, 3, .35) } }
