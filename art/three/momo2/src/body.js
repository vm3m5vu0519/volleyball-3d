import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { fitPaint } from './hair.js'
import { torsoUV, kneeUV, shortsUV } from './paint.js'
import { along } from './rig.js'
import { tone, curve, soften, slab } from './shade.js'
import { HAND, at, FINGERS, fingerAxis, handSpace } from './hand.js'
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 15.5, 11, 21], [166, 16, 11, 24], [170, 25, 13, 27], [174, 37, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 37.5, 35.5], [216, 49, 43.5, 35.5], [226, 48.5, 48, 33], [236, 48, 49, 30], [246, 46, 47, 28],
  [256, 43.5, 45, 27.5], [266, 42, 44, 28], [278, 41.5, 43.5, 28.5], [290, 43, 44, 28.5], [300, 46, 46, 27], [310, 49.5, 47, 26.5], [320, 55, 47, 30], [330, 57.5, 47, 34], [340, 61.5, 44, 39], [350, 65, 43, 42.5], [360, 67.5, 41, 44.5], [370, 69.5, 39.5, 44.5], [380, 69, 38, 41], [388, 63, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 33.5, 1, 38], [392, 36, 33, 2, 36], [410, 36, 32.2, 2.5, 34], [430, 35.8, 30, 3, 32], [450, 35.4, 27.2, 3.2, 29], [470, 34.6, 23.8, 2.4, 26], [490, 33.8, 20.8, 1.5, 22.6], [510, 33, 19.4, 1.5, 21.5], [530, 33.4, 19, -.5, 21.3], [550, 35.6, 18.8, -7, 21], [570, 37.2, 20.1, -12.3, 21], [588, 38.7, 21.3, -15, 22.1], [606, 38.9, 19.9, -15.3, 20.8], [624, 38.6, 16.2, -14, 17.2], [642, 38.3, 12.8, -12.9, 14.3], [656, 38.3, 10.9, -12.4, 12.8], [670, 38.6, 10, -12, 12.2], [692, 38.8, 10.4, -11.6, 12.6]])
// arm centre line: [row, x, z, radius across, radius deep]
export const arm = table([[180, 42, -9, 8, 10], [187, 48, -9, 13, 15], [197, 54, -9, 15.2, 17], [212, 61, -9.5, 15, 17], [230, 70, -11, 14, 16.5], [250, 80.5, -14, 13, 14.5], [270, 92, -16, 12.6, 13], [290, 104, -15.5, 12.8, 13], [310, 116, -12, 11.8, 12.4], [330, 129.5, -7, 9.8, 11], [345, 139.5, -4, 8, 9.3], [358, 147.5, -1, 7.4, 8.8]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
export const armSkin = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
export const legSkin = along([[398, 'hips'], [421, 'hipL'], [447, 'thT0L'], [455, 'thT0L'], [470, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套，只看點的位置。每項是 [後側, 前側]：
//   a 從哪一列開始離開骨盆、b 哪一列剛好是半轉的 hip 骨、c 哪一列完全跟大腿、on 以下接回 legSkin
//   後側從腰頭一路平均分到褲口下面，蹲到 105～125 度時每一排最多伸長兩倍左右，褲口就會順著大腿走
const SEAT = { a: [334, 380], b: [392, 403], c: [424, 426], on: 447 }, evenly = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15)
const seatMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(SEAT[n][1], SEAT[n][0], k)); return [evenly(a, b, row), evenly(b, c, row)] }
const four = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）
const thighSkin = p => { const row = 746 - p[1]; if (row > SEAT.on) return legSkin(row); const [m, t] = seatMix(row, p[2]); return four({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右各跟自己的腿，中線兩邊平均；cr 是褲襠的列數（褲子左右分開做的才要給，褲襠以下只跟自己那條腿）
const pelvisSkin = (p, cr) => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = seatMix(row, p[2]), q0 = smooth(-26, 26, p[0]), q = cr ? lerp(q0, 1, smooth(cr - 10, cr + 6, row)) : q0; if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return four({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 手臂：黑色短袖和外套蓋住的上臂照原本的尺寸；露出來的手肘和前臂用八位共用的形狀（armmesh.js）
const ARM = armKit({ thick: 1.08 }), { elbowRow } = ARM
export function armPoint(row, u, grow = 0, deep = grow) {
  const q = smooth(246, 262, row); if (q >= 1) return ARM.armPoint(row, u, grow, deep)
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, s = Math.sin(a) * (rx + grow), c = Math.cos(a) * (rz + deep), p = [x - dy * s, Y(row) + dx * s, z + c]; return q ? p.map((v, i) => lerp(v, ARM.armPoint(row, u, grow, deep)[i], q)) : p
}
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[420, 0, 0, 0, 0], [444, 1.12, .28, 1.26, 0], [474, .7, .84, .84, .28], [494, 0, 0, 0, 0], [570, 0, 0, 0, 0], [578, 1.19, -.14, 0, .91], [602, .28, 1.4, .14, .98], [622, -.35, .84, .14, .28], [646, -.49, -.21, 0, -.21], [668, 0, 0, 0, 0], [684, .63, .35, 0, 0], [694, 0, 0, 0, 0], [706, -1.4, -1.4, -1.05, -1.05], [716, -2.1, -2.1, -1.4, -1.4]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), m = muscle(row); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (C > 0 ? m[2] : m[3])) * C] }
const both = f => { f(false); f(true) }
const WRIST = 337.6, wristSkin = r => { const k = smooth(330, 353, r), o = armSkin(Math.min(r, 330)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [['foTw2L', 1 - k], ['handL', k]] }
export function skin(b) {
  b.tag('base'); const V1 = b.p.length / 3
  both(mirror => {
    b.loft({ ts: [184, 187, 192, ...range(197, 251, 9), 258, 265, 271, 275, 279, 283, 287, 292, 298, 305, 311, ...range(316, WRIST - 1, 2.8), WRIST], nA: 26, raw: true, mirror, caps: [true, false], bands: [[0, 'skin']], line: r => 1.35 * smooth(196, 218, r) * (1 - .3 * smooth(330, 350, r)) * smooth(384, 376, r), skin: (r, u) => wristSkin(elbowRow(r, u)), point: (r, u) => r < 234 ? armPoint(r, u, -3 * smooth(234, 224, r) - 4 * smooth(214, 198, r)) : foreArm(r, u) })
    b.loft({ raw: true, ts: [...range(392, 424, 4), ...range(431, 690, 16.4), 698, 706, 714], nA: 20, mirror, line: () => 1.35, bands: [[0, 'skin']], skin: (r, u, p) => thighSkin(p), shade: (r, u) => .8 * (1 - smooth(0, 6, r - hemRow(u))), point: (r, u) => legPoint(r, u, -3 * smooth(-1, -8, r - hemRow(u))) })
  })
  soften(b, V1, p => { const r = 746 - p[1], x = Math.abs(p[0]); if (x > 78 || r < 380) return [p[0] - Math.sign(p[0]) * arm(clamp(r, 180, 358))[0], 0, p[2] - arm(clamp(r, 180, 358))[2]]; const [cx, , cz] = leg(r), a = .34 * Math.sin((r - 392) * .052) + .16 * Math.sin((r - 392) * .117), X = p[0] - Math.sign(p[0]) * cx, Z = p[2] - cz; return [X * Math.cos(a) + Z * Math.sin(a), 0, Z * Math.cos(a) - X * Math.sin(a)] }, .55)
  const row = p => 746 - p[1], G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2))
  tone(b, V1, 0xfee1d6, [0xefb9ac, 0xcb9087], p => { const [t, x, y] = handSpace([Math.abs(p[0]), p[1], p[2]]); if (Math.abs(p[0]) < 120 || t < -12 || t > 34 || x > -1.2) return 0; const e = Math.hypot((t - 8) / 13.5, (y - 8.5) / 8.4), edge = smooth(.98, 1.03, e) * smooth(1.42, 1.02, e) * smooth(26, 18, t) * smooth(1, 7, t) * smooth(9, 5, y), cup = smooth(1.05, .97, Math.hypot((t - 20) / 6.5, (y + 2.4) / 5.6)); return .8 * Math.max(edge, cup * .45) * smooth(-1.2, -2.6, x) })
  // 褲腳、護膝、護肘投在皮膚上的影子；膝蓋上緣、手肘、肩頭一點粉紅
  tone(b, V1, 0xfee1d6, [0xf2c3bb, 0xcf968f], (p, n) => Math.abs(p[0]) > 78 ? 0 : .95 * smooth(HEM + 11, HEM + 1, row(p) + 1.5 * Math.sin(p[0] * .3)) + .5 * smooth(494, 503, row(p)) * smooth(530, 510, row(p)) + .6 * smooth(576, 565, row(p)) * smooth(556, 562, row(p)))
  tone(b, V1, null, [0xfbc9c0, 0xdc9d95], (p, n) => .34 * G(row(p), 486, 16) * smooth(.2, .9, n[2]) * (Math.abs(p[0]) < 78 ? 1 : 0) + .4 * (Math.abs(p[0]) > 78 ? smooth(292, 305, row(p)) * smooth(330, 306, row(p)) : 0) + .28 * smooth(620, 668, row(p)) * smooth(.3, -.8, n[2]))
  legLight(b)
}
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1], [8, 6.1, 9.9, .5], [17, 5.5, 11.5, .9], [23, 4.8, 12, .8], [27, 3.9, 11.6, .6], [30.5, 2.7, 10.4, .45], [33, 1.3, 8.6, .4], [35, .5, 6, .4]])
// 虎口：拇指那一側另外長出來的肉，掌根鼓、靠近食指收成一道弧
const web = t => 4.4 * smooth(-14, 11, t) * smooth(29, 16, t)
// 列 → 手掌方向的距離；318～344 之間從手臂的圓慢慢變成手掌
const WR = 351, tOf = r => (r - WR) / .894, palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2, c = Math.cos(a), q = smooth(.1, 1, c), W = web(t); return at(t, Math.sin(a) * th * (1 + .2 * smooth(26, 12, t) * smooth(-4, 6, t) * smooth(.2, .8, c) * (Math.sin(a) < 0 ? 1 : .2)) - .4 * q * W, c * w + s + W * q) }
const foreArm = (r, u) => { const k = smooth(316, 344, r); if (k <= 0) return armPoint(r, u); const q = palmPoint(tOf(r), u); if (k >= 1) return q; const p = armPoint(r, u); return p.map((v, i) => lerp(v, q[i], k)) }
// 指節粗細：拇指根粗、第一節細、關節再鼓；四指關節鼓、中間收、指尖細約三成
const thumbR = table([[-.2, .6], [0, .85], [.08, 1.18], [.18, 1.4], [.3, 1.24], [.46, .98], [.58, .97], [.72, 1.03], [.86, .88], [1, .6]])
const fingerR = (F, s) => { const [, j1, j2] = F.joints, G = (c, w) => Math.exp(-(((s - c) / w) ** 2)), k = F.thumb ? thumbR(clamp(s, -.2, 1))[0] : lerp(.98, 1.08, smooth(0, .14, s)) * (1 - .10 * smooth(.14, .30, s)) * (1 - .36 * Math.max(0, s)) * (1 + .085 * G(j1, .07) + .06 * G(j2, .05)) * lerp(.5, 1, smooth(-.2, -.02, s)); return F.r * k * Math.sqrt(1 - clamp((s - .84) / .16) ** 2 * .88) }
const fingerAt = (F, s, a, up = 0) => { const e = fingerR(F, s) + up, [t, x, y] = fingerAxis(F, s); return at(t, x + Math.sin(a) * e * (F.thumb ? .93 : 1), y + Math.cos(a) * e) }
// 腿上細長的高光（光從她右前方來）；露出皮膚的地方才畫
MAT.sh_gloss = [0xfffaf7, 0xf6d6cb, 8]
const legLight = b => { for (const mirror of [false, true]) for (const [r0, r1, u0, u1, w] of [[424, 492, 0, .01, 1.05], [576, 640, .02, .032, .85]]) b.strand({ id: 0, mat: 'sh_gloss', mirror, nA: 5, line: 0, calm: .9, skin: q => thighSkin(q.p), pts: range(0, 1, 1 / 14).map(t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t) + (mirror ? .06 : -.02), a = u * 6.283; return { p: legPoint(row, (u + 1) % 1, .12), n: [Math.sin(a), .05, Math.cos(a)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) }) }
export function hands(b) {
  both(mirror => {
    b.tag('base'); HAND.build(b, { mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a, ring: Array.from({ length: 26 }, (_, m) => ({ p: foreArm(WRIST, m / 26), skin: wristSkin(WRIST) })) })
    // 黑色護肘：上下兩道收邊，中間有橫皺
    b.tag('elbow')
    b.loft({ ts: range(259, 297, 2.4), nA: 24, mirror, caps: [true, true], bands: [[0, 'black']], skin: (r, u) => armSkin(elbowRow(r, u)), point: (r, u) => { const t = (r - 259) / 38, e = Math.sin(clamp(t) * Math.PI) ** .35, w = Math.sin(r * .66 + 1.9 * Math.sin(u * 6.283 + .6)) * smooth(.06, .2, t) * smooth(.94, .8, t); return armPoint(r, u, 1.1 + 1.5 * e + .75 * w * (.45 + .55 * Math.cos((u - .1) * 6.283) ** 2)) } })
    for (const r0 of [262.4, 293.6]) b.loft({ ts: [0, 1], nA: 24, mirror, bands: [[-1, 'seam']], line: 0, skin: () => armSkin(r0), point: (t, u) => armPoint(r0 + t * .8, u, 2.75) })
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const oldNeck = table([[114, 12.2, 2, 17.5], [124, 12.6, 4.5, 19], [134, 12.8, 7, 19], [143, 12.8, 8.6, 18.6], [152, 13.1, 9.6, 19], [162, 14.2, 10.2, 21], [176, 17, 11, 24]])
import { neckShape, neckPoint, yokePoint, followNeck, neckShade } from './neck.js'
// 圓領的位置：[轉角 0＝正前、.5＝背後] → 列
export const neckline = u => { const c = Math.cos(u * Math.PI * 2); return c > 0 ? lerp(167.4, 181.5, c ** 1.5) : lerp(167.4, 167, -c) }
const torsoAt = (r, u, g = 0) => { const [w, f, k] = torso(r), [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
// 從脖子到肩膀的斜面（斜方肌）
const yoke = (r, u, g = 0) => { const k = smooth(161, 180, r), [x, z] = section(u, lerp(13.6, 37.6, k * k) + g, lerp(11.2, 18.8, k) + g, lerp(18.4, 30.8, k) + g); return [x, Y(r), z] }
const chest = (r, u, g = 0) => { const a = yoke(r, u, g), b = torsoAt(Math.max(r, 168), u, g), out = (Math.hypot(a[0], a[2]) > Math.hypot(b[0], b[2])); return r > 180 ? b : out ? a : [b[0], Y(r), b[2]] }
export function neck(b) { followNeck(b, neck0, oldNeck) }
function neck0(b) {
  b.tag('base')
  const n0 = b.p.length / 3
  b.loft({ ts: range(114, 176, 2.4), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: neckShade(154, 6), point: neckPoint })
  // 下巴底下的影子：淡一點、偏膚色，往下慢慢淡掉，沒有硬邊（暗色直接寫在頂點上，遊戲裡也一樣）
  for (let i = n0; i < b.p.length / 3; i++) { const r = b.a[i * 4 + 1], g = smooth(136, 157, r), o = smooth(159, 167, r); [.93, .80, .765].forEach((k, j) => { const c = b.c[i * 3 + j]; b.t[i * 3 + j] = c * lerp(k, 1, g) * (1 - o) + b.t[i * 3 + j] * o }) }
  both(mirror => { // the long neck muscle from behind the ear to the pit of the throat
    b.strand({ id: 0, mat: 'fold', mirror, nA: 5, line: 0, calm: .9, skin: q => torsoSkin(q.row), pts: range(0, 1, .1).map(t => { const u = lerp(.028, .125, t), r = 173.5 - 2.4 * t + 1.6 * Math.sin(t * 3.1), p = chest(r, u, .35); return { p, n: [p[0], 6, p[2]], w: .5 * Math.sin(Math.PI * lerp(.06, .94, t)), th: .16, row: r } }) }) }) // 鎖骨
  // 圓領：有厚度的滾邊，下面一道車線
  b.tag('top')
  b.loft({ ts: range(0, 1, .167), nA: 56, bands: [[-1, 'black']], line: .9, skin: (t, u) => torsoSkin(neckline(u) + 3), point: (t, u) => { const a = t * Math.PI * 2, r = neckline(u) + 2 + 2.5 * Math.cos(a) * -1; return chest(r, u, .3 + .75 * Math.sin(a)) } })
  b.loft({ ts: [0, 1], nA: 56, bands: [[-1, 'seam']], line: 0, skin: (t, u) => torsoSkin(neckline(u) + 6), point: (t, u) => chest(neckline(u) + 6.6 + t * .6, u, .9) })
}
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  b.loft({ ts: range(168, 394, 11), nA: 32, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under2']], skin: (r, u, p) => pelvisSkin(p), point: (r, u) => torsoAt(r, u, -.5) })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 4), nA: 28, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => yoke(r, u, -.2) })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(372, 407, 9), nA: 20, mirror, bands: [[0, 'under2']], skin: (r, u, p) => thighSkin(p), point: (r, u) => legPoint(r, u, .3) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 8), nA: 14, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [36 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
export const HEM = 408   // 短褲褲腳在第幾列
const hemRow = u => HEM + 2.4 * Math.cos((u - .75) * Math.PI * 2) + 6 * (.5 - .5 * Math.cos(u * Math.PI * 2)) ** 1.6 // 後面長 1.4 公分
const shortsGrow = r => 1.6 + 4.4 * smooth(378, HEM, r)
const cloth = (id, mat, pts, skinOf, o = {}) => ({ id: 0, mat, nA: 6, line: .4, calm: .85, skin: skinOf, ...o, pts })
// 布料圖下面多了頭髮那一塊，座標跟著縮
export function outfit(b) { followNeck(b, outfit0, oldNeck); fitPaint(b) }
function outfit0(b) {
  under(b); const V2 = b.p.length / 3
  // 上衣和短褲的腰臀：一張畫好花紋的面
  b.loft({ ts: [...range(168, 300, 6), ...range(305, 330, 5), 331, 333, ...range(340, 394, 4.5)], nA: 48, tags: [[0, 'top'], [332, 'shorts']], closed: false, caps: [false, true], bands: [[0, 'paint']], skin: (r, u, p) => pelvisSkin(p), extra: (r, u) => torsoUV(r, u), point: (r, u) => torsoAt(r, u, r > 332 ? 1.6 : r > 300 ? 1.6 * smooth(300, 316, r) * (.6 + .4 * Math.sin(u * 6.283 * 9)) : 0) })
  b.tag('top')
  b.loft({ ts: range(168, 180, 4), nA: 32, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => yoke(r, u, -.1) })
  // 脖子根到領口的斜坡：把脖子和領子內緣接起來，中間不留縫
  b.loft({ ts: range(0, 1, .2), nA: 32, bands: [[-1, 'skin']], line: 0, skin: (t, u, p) => torsoSkin(746 - p[1]), normalFrom: p => { const n = [p[0] * .5, 14, p[2] + 14], l = Math.hypot(...n); return n.map(v => v / l) }, point: (t, u) => { const a = neckPoint(158, u, .15), c = chest(neckline(u) + .8, u, -.7), k = t ** 1.5; return [lerp(a[0], c[0], k), lerp(a[1], c[1], t), lerp(a[2], c[2], k)] } })
  // 肩膀和領口之間的黑布
  b.loft({ ts: range(0, 1, .167), nA: 48, bands: [[-1, 'black']], line: 0, skin: (t, u) => torsoSkin(lerp(neckline(u) + 1, 196, t)), point: (t, u) => chest(lerp(neckline(u) + 1, 196, t), u, .5) })
  both(mirror => { // 短袖：外套底下，脫掉外套才看得到
    b.loft({ ts: [177.5, 180, ...range(182, 238, 4)], nA: 26, mirror, caps: [true, true], bands: [[0, 'black']], skin: armSkin, line: r => smooth(192, 206, r), point: (r, u) => armPoint(r, u, 1.2 + 3.6 * smooth(190, 236, r) + .5 * Math.sin(u * 6.283 * 3 + r * .1) * smooth(205, 230, r)) }); if (b.grids) b.grids.at(-1).keep = true
    b.loft({ ts: [0, 1], nA: 20, mirror, bands: [[-1, 'seam']], line: 0, skin: () => armSkin(233), point: (t, u) => armPoint(232.6 + t * .7, u, 5.4) })
  })
  // 腰帶：黑色織帶、銀灰色插扣、她左邊一條扣環和細繩
  b.tag('belt')
  const belt = (r, u, g) => { const [w, f, k] = torso(331), [x, z] = section(u, w + 2.6 + g, f + 2.6 + g, k + 2.6 + g, 2.3); return [x, Y(r) - 2 * Math.cos(u * Math.PI * 2), z] }, bs = r => torsoSkin(r)
  b.loft({ ts: [322, 322.4, 331, 339.6, 340], nA: 40, caps: [false, false], bands: [[0, 'black']], skin: bs, point: (r, u) => belt(r, u, r === 322 || r === 340 ? -2 : 0) })
  for (const c of [.105, -.105, .25, -.25, .41, -.41]) b.loft({ ts: range(319.5, 342.5, 8), nA: 3, closed: false, bands: [[0, 'black']], line: .9, skin: bs, point: (r, u) => belt(r, c + (u - .5) * .026, 1.5) })
  // 插扣：左邊母扣（兩個長孔、中間一道脊）、右邊公扣（三道止滑溝），中間一道縫，上下有按壓的耳朵；兩側是穿織帶的方框
  { const BP = (u0, u1, r0, r1, g = 0) => (x, y, o) => belt(331 + .9 * (lerp(r0, r1, .5 + .5 * y) - 331), .9 * lerp(u0, u1, .5 + .5 * x) - .001, o + (o > 0 ? g : 0)), k = () => bs(331), put = (u0, u1, r0, r1, h, mat, g = 0, o = {}) => slab(b, BP(u0, u1, r0, r1, g), h, mat, k, { nA: 12, pow: .22, line: .8, ...o }), flat = { nA: 8, lite: true, line: 0 }
    put(-.066, -.052, 320.6, 341.4, 3, 'gunD'); put(-.0615, -.0565, 324.5, 337.5, .2, 'slot', 3, flat)
    put(-.034, -.014, 318.6, 343.4, 3.2, 'steel')
    put(-.050, -.002, 321, 341, 5, 'gunD'); put(-.0465, -.0065, 329, 333, 1.1, 'gunD', 5, { line: .5 }); for (const [a, c] of [[324, 327.4], [334.6, 338]]) put(-.043, -.012, a, c, .2, 'slot', 5, flat)
    put(-.003, .004, 324, 338, 3.6, 'steel'); put(.003, .036, 321.6, 340.4, 4.4, 'gunD'); for (const u of [.011, .018, .025]) put(u, u + .0028, 325, 337, .2, 'slot', 4.4, flat)
    put(.039, .054, 320.6, 341.4, 3, 'gunD'); put(.0435, .0495, 324.5, 337.5, .2, 'slot', 3, flat)
    for (const u of [.066, .080]) put(u, u + .008, 320.6, 341.4, 2.6, 'gunD', 0, { line: .7 }) }
  // 掛在腰帶上的細繩：從扣環垂一個弧到側邊
  b.strand({ id: 0, mat: 'steel', nA: 5, line: .8, calm: .3, skin: q => pelvisSkin(q.p), pts: range(0, 1, .0625).map((t, i) => { const u = lerp(.078, .2, t), r = 339 + 17 * Math.sin(Math.PI * t ** .85), p = torsoAt(r, u, 3.6 + 1.2 * Math.sin(Math.PI * t)); return { p, n: [p[0], 0, p[2]], w: 1.1 + (i % 2) * .8, th: 1.3, row: r } }) })
  both(mirror => {
    // 短褲褲管：往外張一點，褲腳反摺一道、有車線
    b.tag('shorts')
    const hem = hemRow, wr = (r, u) => .8 * Math.sin(u * 6.283 * 4 + r * .13) * smooth(380, 394, r) * smooth(HEM, HEM - 10, r), P = (r, u, g = 0) => { const p = legPoint(r, u, shortsGrow(r) + wr(r, u) + g); return [Math.max(.5, p[0]), p[1], p[2]] }
    const g1 = b.p.length / 3, uvS = (t, u) => shortsUV(lerp(372, HEM, t) - 1, u)
    b.loft({ ts: [0, .12, .26, .42, .58, .72, .81], nA: 32, mirror, bands: [[-1, 'paint']], skin: (t, u, p) => thighSkin(p), extra: uvS, point: (t, u) => P(lerp(372, hem(u), t), u) })
    b.loft({ ts: [0, .1, .5, .95, 1], nA: 32, mirror, bands: [[-1, 'paint']], line: 1, skin: (t, u, p) => thighSkin(p), extra: (t, u) => shortsUV(lerp(401.4, 410, t), u), point: (t, u) => P(hem(u) - 7.4 + 7.8 * t, u, [0, 1.1, 1.4, 1.3, .3][[0, .1, .5, .95, 1].indexOf(t)] ?? 1.2) })
    soften(b, g1, p => [p[0] - (mirror ? -35 : 35), 0, p[2]], .35)
    b.loft({ ts: [0, 1], nA: 32, mirror, flip: true, bands: [[-1, 'seam']], line: 0, skin: (t, u, p) => thighSkin(p), point: (t, u) => P(hem(u) + .4 - 14 * t, u, .9 - 1.6 * t) }) // 褲管裡面
    // 側邊的桃紅織帶
    b.strand(cloth(0, 'orange', range(384, HEM - 1, 6).map(r => ({ p: P(r, .185, 1.9), n: [1, 0, .45], w: 1.8, th: .7, row: r })), q => thighSkin(q.p), { mirror, line: .7 }))
    // 口袋斜線
    b.strand(cloth(0, 'seam', range(0, 1, .1).map(t => { const r = lerp(339, 370, t), u = lerp(.135, .205, t ** 1.4), p = torsoAt(r, u, 2.1); return { p, n: [p[0], 0, p[2]], w: .5, th: .3, row: r } }), q => pelvisSkin(q.p), { mirror, line: 0 }))
    // 白色護膝：布套有皺褶、上下鬆緊邊；前面是一塊圓角護墊，一圈小凹點；側邊一段黑色束帶
    b.tag('knee')
    const kn = (r, u, g) => { const f = Math.cos(u * 6.283), mid = smooth(508, 516, r) * smooth(558, 550, r); return legPoint(r, u, 2.2 + g + mid * (1 + .55 * Math.sin(r * .5 + 2.4 * Math.sin(u * 6.283)) * smooth(.5, -.3, f)) - 1.1 * Math.exp(-(((r - 509.6) / 1.5) ** 2)) - 1.1 * Math.exp(-(((r - 556.6) / 1.5) ** 2)) + .5 * smooth(507, 501, r) + .5 * smooth(559, 565, r)) }
    { const g2 = b.p.length / 3; b.loft({ ts: [500.5, 501, 504, 507.5, 509.5, 511.5, 515, 520, 526, 532, 538, 544, 550, 554, 556.6, 558.6, 562, 565.5, 566], nA: 32, mirror, caps: [true, true], bands: [[0, 'paint']], skin: legSkin, extra: kneeUV, point: (r, u) => kn(r, u, r < 500.8 || r > 565.8 ? -2.2 : 0) }); soften(b, g2, p => [p[0] - (mirror ? -34 : 34), 0, p[2] + 2], .35) }
    // 側面的黑色束帶：從護墊邊緣繞到膝窩後面
    b.loft({ ts: [0, .1, .9, 1], nA: 24, closed: false, mirror, bands: [[-1, 'black']], line: .9, skin: () => legSkin(531), point: (t, u) => kn(lerp(526, 536, t), lerp(.13, .87, u), t === 0 || t === 1 ? -.2 : .75) })
    // 護墊：厚的外框、一道溝、中間再鼓起一塊；[大小, 高度]
    const shH = table([[0, 14.6], [.4, 14.2], [.66, 13], [.74, 11.6], [.78, 9.9], [.83, 9.7], [.88, 11.4], [.95, 10.6], [1, 7.6], [1.02, -1]]), pad = (k, a, up = 0, x0 = 0, r0 = 533, sx = 17.6, sr = 23.5, pw = .64) => { const q = v => Math.sign(v) * Math.abs(v) ** pw, r = r0 - sr * k * q(Math.cos(a)), x = x0 + sx * k * q(Math.sin(a)) * (1 - .10 * (r - 533) / 23), K = r0 === 533 && !x0 ? k : 0, [cx, w, cz, d] = leg(r), e = Math.sqrt(1 - Math.min(.93, Math.abs(x) / (w + 6)) ** 2); return [cx + x, Y(r), cz + (d + 1.5 + up + (up ? 0 : shH(K)[0])) * e] }
    const RG = [1.02, 1, .95, .88, .83, .78, .74, .66, .4, 0]
    b.loft({ ts: RG.map((_, i) => i), nA: 28, mirror, bands: [[-1, 'white'], [3.5, 'groove'], [5.2, 'pad0']], line: i => i < 2 ? 1.5 : i < 3.4 ? .6 : 0, skin: () => legSkin(533), point: (i, u) => { const f = Math.floor(i), k = lerp(RG[f], RG[Math.min(9, f + 1)], i - f); return pad(k, u * Math.PI * 2) } })
    // 凹孔：一圈凸起的邊、裡面沉下去的深色洞、下緣一彎亮
    for (const [x, r, t] of [[-7.6, 521.4, .35], [7.2, 520.8, -.35], [-9.4, 533.4, 0], [9.2, 533, 0], [-7.2, 545.4, -.35], [6.8, 545.6, .35]]) { const O = (k, a, up) => { const s = 2.5 * k * Math.sin(a), c = 3.7 * k * Math.cos(a), X = x + s * Math.cos(t) - c * Math.sin(t), Rr = r - s * Math.sin(t) - c * Math.cos(t), q = Math.hypot(X / 17.4, (Rr - 533) / 23.5), [cx, w, cz, d] = leg(Rr), e = Math.sqrt(1 - Math.min(.93, Math.abs(X) / (w + 6)) ** 2); return [cx + X, Y(Rr), cz + (d + 1.5 + Math.max(shH(clamp(q, 0, .74))[0], 12.2) + up) * e] }
      b.loft({ ts: [0, 1, 2, 3], nA: 12, mirror, bands: [[-1, 'white'], [2, 'hole']], line: i => i < 1 ? .6 : 0, skin: () => legSkin(533), point: (i, u) => O(...[[1.3, u * 6.283, -.5], [1.12, u * 6.283, 1.0], [.86, u * 6.283, .95], [0, 0, .7]][Math.round(i)]) })
      b.strand({ id: 0, mat: 'white', mirror, nA: 3, line: 0, calm: .9, skin: () => legSkin(533), pts: range(-1.1, 1.1, .44).map(a => ({ p: O(.6, Math.PI + a, 1.15), n: [0, 0, 1], w: .42 * Math.cos(a * 1.3), th: .1, row: 533 })) }) }
    b.tag('socks'); b.loft({ ts: [664, 664.6, 667, 670, ...range(674, 710, 6)], nA: 28, mirror, caps: [true, false], bands: [[0, 'white']], line: 1, skin: legSkin, point: (r, u) => legPoint(r, u, (r < 664.3 ? .1 : 1.5) + .22 * Math.cos(u * 6.283 * 16) * smooth(669, 672, r)) })
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
  const row = p => 746 - p[1]
  tone(b, V2, 0xfafbfe, [0xcfd9f0, 0x9dabd3], (p, n) => row(p) > 655 ? .22 * smooth(.3, -.6, n[1]) : 0)
}
// 厚底高筒鞋：[z, 半寬, 鞋面高度]
// 小桃的鞋：圓胖的厚底白鞋、淡藍壓紋、桃紅鞋帶、粉紅大底上緣有波浪
const SHOE = { cx: 38, ln: 1.3, lift: 6, width: 1.08, wall: 1.5, toeH: 2.2, C: { body: [0xeef1fa, 0xaab6d6], pale: [0xdde4f4, 0x9ba8cc], rose: [0xf6a3cb, 0xd377a8], roseD: [0xd977a8, 0xb85d8c], pink: [0xf24fb0, 0xc02c8a], line: [0xa3b2da, 0x8494c2, 8] }, body: 'body', guard: { mat: 'pale', t0: 1.2, t1: 7.6, h0: .24, h1: .18 }, toe: [{ mat: 'white', c: 43, k: .026 }, { mat: 'body', c: 55, k: .03, g: 1.7 }], stay: { mat: 'white', v0: .64, v1: .66 },
  heel: { mat: 'white', top: .72, w0: 2.5, w1: 2 }, mid: { mat: 'white', top: 11, heel: 2.4, flare: 1 , line: 'line', lineAt: .25 }, out: { mat: 'rose', th: 4.6, heel: .8, toe: 1.4, arch: .8, wave: .55, grip: 'roseD' }, collar: { mat: 'white', lining: 'pale', r: 2.3 }, tab: 'pink', tongue: { mat: 'white', h: 1, w: 10 }, lace: { mat: 'pink', w: 2, bow: 1.12 },
  side: ({ s, patch, quad, seam, dots }) => { for (const [k, w] of [[0, .24], [.13, .2]]) seam(s, a => [lerp(2.5 + k * 2, 6.3, a), .28 + k + .3 * Math.sin(Math.PI * a * .72)], w); seam(s, [[2.9, .74], [3.8, .8], [4.8, .74]], .2); dots(s, 7.6, .5, 4, 3, null, .36, .3, .11, .1) } }
