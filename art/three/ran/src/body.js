import { fitAtlas } from './strand.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { torsoUV, shoeUV, armUV, collarUV, wristUV } from './paint.js'
import { along } from './rig.js'
import { HAND, at, handSpace } from './hand.js'
import { tone, tint, plate, seam, rim, cord, webbing, ring, button, zipper, buckle, soften, egg, fitAware } from './cloth.js'
import { fitShift } from './fit.js'
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 15.5, 11, 21], [166, 16, 11, 24], [170, 25, 13, 27], [174, 37, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 40, 35.5], [216, 49.5, 48, 35.5], [226, 50, 54, 33], [236, 50, 55, 30], [246, 47.5, 51.5, 28],
  [256, 44.5, 48, 27.5], [266, 42, 46, 28], [278, 40.5, 45, 28.5], [290, 42, 45, 28.5], [300, 46, 46, 27], [310, 49.5, 47, 26.5], [320, 55, 47, 30], [330, 57.5, 47, 34], [340, 61.5, 44, 39], [350, 65, 43, 42.5], [360, 67.5, 41, 44.5], [370, 69.5, 39.5, 44.5], [380, 69, 38, 41], [388, 63, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 32.4, 1, 37.0], [392, 36, 31.4, 2, 34.6], [410, 36, 29.6, 2.5, 32], [430, 35, 26.6, 3, 29.2], [450, 34.5, 23.6, 3, 26.2], [470, 34, 21, 2, 23.8], [490, 33.5, 19.2, 1.5, 21.3], [510, 32.5, 17.6, 1.5, 19.9], [530, 33, 17.4, -0.5, 19.9], [550, 35.5, 17.4, -7, 19.9], [570, 37, 18.5, -12.5, 19.4], [590, 37.5, 19.6, -14.2, 19.9], [610, 37.5, 16.3, -13.5, 16.7], [630, 37.5, 13.3, -13, 14.4], [650, 36.5, 10.3, -12.5, 12.4], [670, 35.5, 9.3, -11.5, 11.4], [692, 35, 10.2, -11, 12.0]])
// arm centre line: [row, x, z, radius across, radius deep]
export const arm = table([[180, 42, -9, 8, 10], [187, 48, -9, 13, 15], [197, 54, -9, 15.2, 17], [212, 61, -9.5, 15, 17], [230, 70, -11, 14, 16.5], [250, 80.5, -14, 13, 14.5], [270, 92, -16, 12.6, 13], [290, 104, -15.5, 12.8, 13], [310, 116, -12, 11.8, 12.4], [330, 129.5, -7, 9.8, 11], [345, 139.5, -4, 8.4, 9.8], [358, 147.5, -1, 8, 10]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
export const armSkin = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
export const legSkin = along([[402, 'hips'], [426, 'hipL'], [452, 'thT0L'], [458, 'thT0L'], [472, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
export function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, s = Math.sin(a) * (rx + grow), c = Math.cos(a) * (rz + deep); return [x - dy * s, Y(row) + dx * s, z + c]
}
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2; return [cx + (w + grow) * Math.sin(a), Y(row), cz + (d + grow) * Math.cos(a)] }
export { tone, plate, seam }
fitAware(fitShift)
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base')
  both(mirror => {
    const k0 = b.p.length / 3
    b.loft({ ts: [180, 183, 187, 192, ...range(197, 335, 6), 338], nA: 24, mirror, caps: [true, false], bands: [[0, 'skin']], skin: armSkin, line: r => smooth(206, 228, r), point: (r, u) => armPoint(r, u, -.9 * smooth(224, 232, r) * smooth(338, 332, r)) }) // 袖子底下往內收，降低密度後才不會穿出來
    b.loft({ ts: range(384, 690, 4), nA: 48, mirror, bands: [[0, 'skin']], skin: legSkin, shade: r => .8 * (1 - smooth(399, 404, r)) + .9 * smooth(556, 560, r) * (1 - smooth(565.5, 568.5, r)), point: (r, u) => legPoint(r, u, -1.7 * smooth(502, 510, r) * smooth(558, 550, r) * (.55 + .45 * smooth(.2, -.5, Math.cos(u * 6.283)))) })
    // 肩頭、手肘內側、膝蓋、腳踝帶一點粉紅
    tint(b, k0, [247, 188, 174], p => { const r = 746 - p[1], x = Math.abs(p[0]); return .34 * Math.exp(-(((r - 197) / 9) ** 2) - ((x - 62) / 12) ** 2) + (r > 380 ? .42 * Math.exp(-(((r - 536) / 22) ** 2)) * smooth(-6, 14, p[2]) + .3 * Math.exp(-(((r - 676) / 12) ** 2)) + .22 * Math.exp(-(((r - 414) / 20) ** 2)) * smooth(28, 4, x) + .3 * smooth(.62, 1.02, Math.abs(x - leg(r)[0]) / leg(r)[1]) : .2 * smooth(214, 224, r)) }, [216, 150, 140])
    // 大腿正面一道細長的亮光、膝蓋下面兩條淡淡的線
    b.strand({ id: 0, mat: 'shine', mirror, nA: 5, line: 0, calm: .95, skin: q => legSkin(q.row), pts: range(0, 1, .1).map(t => { const r = lerp(412, 431, t), p = legPoint(r, .985, .12); return { p, n: [p[0] - 35, 0, p[2]], w: 1.05 * Math.sin(Math.PI * lerp(.1, .97, t ** .7)) + .06, th: .1, row: r } }) })
    for (const [u0, u1, r0, r1] of []) b.strand({ id: 0, mat: 'fold', mirror, nA: 5, line: 0, calm: .95, skin: q => legSkin(q.row), pts: range(0, 1, .125).map(t => { const r = lerp(r0, r1, t), p = legPoint(r, lerp(u0, u1, t), .1); return { p, n: [p[0] - 36, 0, p[2]], w: .22 * Math.sin(Math.PI * lerp(.06, .94, t)), th: .08, row: r } }) })
  })
}
export function hands(b) {
  both(mirror => { b.tag('hand'); HAND.build(b, { ring: Array.from({ length: 24 }, (_, m) => ({ p: armPoint(338, m / 24), skin: armSkin(338) })), mirror })
    // 白色護臂、上緣薄荷綠、黑色護肘、薄荷綠護腕
    b.tag('arm')
    b.loft({ ts: range(222, 346, 2.5), nA: 40, mirror, closed: false, bands: [[0, 'paint']], line: 1.3, skin: armSkin, extra: (r, u) => armUV(r, u), point: (r, u) => armPoint(r, u, 1.3 + smooth(230.6, 229.8, r) + .3 * Math.sin(r * .55 + 4 * Math.sin(u * 6.283)) * smooth(300, 330, r)) })
    // 上緣有厚度、翻進去看得到內裡
    rim(b, { edge: u => armPoint(222, u, 2.3), out: u => { const p = armPoint(222, u, 2.3), q = armPoint(222, u, 1.3); return p.map((v, i) => v - q[i]) }, into: u => { const p = armPoint(222, u, 2.3), q = armPoint(228, u, 2.3), d = q.map((v, i) => v - p[i]), l = Math.hypot(...d); return d.map(v => v / l) }, th: 1.1, depth: 7, mat: 'orange', lining: 'orange2', nA: 40, skin: armSkin(224), mirror, flip: true })
    // 護肘：從硬片往外放射的皺褶，上下兩圈鬆緊帶
    b.tag('elbow')
    { const g0 = b.p.length / 3, puff = r => Math.sin(clamp((r - 262) / 28) * Math.PI) ** .7
      b.loft({ ts: range(258, 294, 1.2), nA: 48, mirror, bands: [[0, 'black']], line: 1, skin: armSkin, point: (r, u) => { const k = puff(r), d = Math.abs(((u - .47 + 1.5) % 1) - .5); return armPoint(r, u, 2.5 + (r < 261.6 || r > 290.4 ? .5 : 0) + k * (2.4 + .55 * Math.sin((r - 276) * (.95 + .4 * smooth(.35, 0, d)) + 2.6 * Math.sin(u * 6.283 + .6)) * smooth(.06, .2, d))) } }); soften(b, g0, p => { const c = arm(746 - p[1]); return [(Math.abs(p[0]) - c[0]) * Math.sign(p[0]), 0, p[2] - c[1]] }, .7)
      tone(b, g0, (p, i) => { const r = 258 + Math.floor(i / 48) * 1.2, u = (i % 48) / 48; return .94 + .2 * Math.max(0, Math.cos((u - .16) * 6.283)) + (w => .2 * w - .3 * smooth(.5, .95, -w))(Math.sin((r - 276) * 1.05 + 2.6 * Math.sin(u * 6.283 + .6))) * puff(r) })
      for (const r of [261.8, 290.2]) for (let i = 0; i < 26; i++) seam(b, [.0, .012, .024].map(e => { const u = i / 26 + e, p = armPoint(r, u, 3.3); return [p, armPoint(r, u, 4.3).map((v, m) => v - p[m])] }), .32, 'thread', armSkin(r), mirror)
      const surf = (u, r, g) => armPoint(r, u, 4.4 + g), S = () => [['elbowL', 1]]
      plate(b, { pts: [[.4, 264], [.54, 264], [.6, 270], [.6, 283], [.55, 289], [.42, 289], [.36, 283], [.36, 270]], surf, h: 2, mat: 'padk', mirror, skin: S, line: 1.1 }); { const g1 = b.p.length / 3; plate(b, { pts: [[.42, 267.5], [.52, 267.5], [.565, 272], [.565, 281], [.53, 285.5], [.44, 285.5], [.4, 281], [.4, 272]], surf: (u, r, g) => surf(u, r, g + 1.6), h: 1.8, mat: 'pad', mirror, skin: S, line: .8, rim: .22, dome: .6 }); tone(b, g1, p => 1 + .5 * smooth(-4, 5, p[1] - Y(276))) }
      for (const [u, r] of [[.44, 272], [.52, 281.5]]) plate(b, { pts: range(0, 5, 1).map(i => [u + .014 * Math.sin(i * 1.047), r - 1.5 * Math.cos(i * 1.047)]), surf: (x, y, g) => surf(x, y, g + 3.8), h: .8, mat: 'orange', mirror, skin: S, line: .5, n: 12 })
      // 側面的圓扣
      b.loft({ ts: range(0, 1, .0625), nA: 8, mirror, bands: [[-1, 'pad']], skin: S, line: .9, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 1 + .24 * Math.cos(c); return armPoint(277 + 4.4 * R * Math.cos(a), .24 + .052 * R * Math.sin(a), 5.6 + 1.2 * Math.sin(c)) } })
      for (const [q, g, h, m] of [[2.9, 4.2, 1.2, 'padk'], [1.1, 5.2, .9, 'metal']]) plate(b, { pts: range(0, 11, 1).map(i => [.24 + .0118 * q * Math.sin(i * .5236), 277 - q * Math.cos(i * .5236)]), surf: (x, y, z) => armPoint(y, x, g + z), h, mat: m, mirror, skin: S, line: .6, n: 16 }) }
    b.tag('wrist')
    b.loft({ ts: range(337.5, 356.5, 1.6), nA: 34, mirror, closed: false, bands: [[0, 'paint']], line: .9, skin: armSkin, extra: (r, u) => wristUV(u, (r - 337.5) / 19), point: (r, u) => armPoint(r, u, 2.5 + .7 * Math.sin((r - 337.5) / 19 * Math.PI) - 2 * smooth(353.6, 356.5, r) - 1 * smooth(339.4, 337.5, r)) })
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const neckShape = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
export function neck(b) {
  b.tag('base')
  const gn = b.p.length / 3
  b.loft({ ts: range(114, 176, 2), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(151 + 2 * c, 148 + 2 * c, r) }, point: neckPoint })
  // 下巴的影子：正面往下一段偏暗，兩側和下面慢慢淡掉
  tint(b, gn, [226, 168, 156], p => { const r = 746 - p[1]; return .62 * smooth(-6, 9, p[2]) * smooth(166, 150, r) }, [196, 126, 118])
  b.tag('top')
  // 寬鬆的高領：從鎖骨往上張開，裡面看得到脖子
  const col = table([[0, 21, 16, 27, 178], [.2, 22.5, 18.5, 27.5, 170], [.42, 23.5, 21, 27.8, 160], [.62, 25, 24.4, 28.6, 149], [.72, 25.6, 25.2, 29, 145], [.8, 24.5, 24, 27.8, 144.6], [1, 21, 18.5, 25, 166]]), cp = (t, u, g = 0) => { const [w, f, k, r] = col(t), c = Math.cos(u * Math.PI * 2), q = Math.max(0, c), [x, z] = section(u, w + g + 1.5 * smooth(.3, .7, t), f + g + 5 * smooth(.3, .7, t) * q, k + g, 2.1); const fo = smooth(.02, .16, t) * smooth(.6, .4, t), wv = 1.25 * fo * Math.sin(t * 24 + 1.8 * Math.cos(u * 12.566 + .8) + 2.4 * c + 1.1 * Math.sin(u * 6.283)); return [x * (1 + wv / 24), Y(r - 8.5 * smooth(-.1, .7, -c) * smooth(.3, 0, t) + (t < .25 ? 0 : 9 * q ** 2.2) + smooth(.3, .7, t) * (1.7 * Math.sin(u * 6.283 + .7) + .7 * Math.sin(u * 18.85 + 1))), z * (1 + wv / 24)] }
  const gcl = b.p.length / 3; b.loft({ ts: range(0, 1, .04), nA: 64, closed: false, extra: (t, u) => collarUV(u, t / .8), flip: true, bands: [[-1, 'paint']], line: t => t < .78 ? 1.1 : 0, shade: t => t > .8 ? 2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => cp(t, u) }); soften(b, gcl, p => [p[0], 0, p[2] + 2], .8)
  cord(b, { mat: 'black', r: .9, flat: .7, line: .9, skin: q => torsoSkin(746 - q.p[1]), pts: range(0, 1, .02).map(t => { const p = cp(.03, t, 1); return { p: [p[0], p[1] - .4, p[2]], n: [p[0], 12, p[2]] } }) })
  // 領口的滾邊、拉鍊和拉片、兩筆薄荷綠
  b.loft({ ts: range(0, 1, .02), nA: 6, bands: [[-1, 'black']], line: .5, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => { const c = cp(.72, t, .1), a = u * Math.PI * 2, l = Math.hypot(c[0], c[2]); return [c[0] * (1 + .55 * Math.cos(a) / l), c[1] + .55 * Math.sin(a), c[2] * (1 + .55 * Math.cos(a) / l)] } })
  zipper(b, { at: t => { const k = lerp(.1, .7, t), p = cp(k, .045, .4), q = cp(k, .045, 1.4); return { p, n: q.map((v, i) => v - p[i] + (i === 2 ? .4 : 0)) } }, w: .95, teeth: 26, mat: 'metal', skin: q => torsoSkin(746 - q.p[1]), stop: .78, pull: 8, pullMat: 'tie' })
  for (const [u0, t0, u1, t1, w] of [[.955, .34, .9, .47, .9], [.93, .36, .885, .44, .5], [.9, .5, .868, .55, .55]]) b.strand({ id: 0, mat: 'orange', nA: 5, line: .3, skin: q => torsoSkin(q.row), pts: range(0, 1, .1).map(t => { const p = cp(lerp(t0, t1, t), lerp(u0, u1, t), .5); return { p, n: [p[0], 0, p[2]], w: w * Math.sin(Math.PI * lerp(.1, .9, t)) + .15, th: .35, row: 746 - p[1] } }) })
}
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under']], skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(15, 37, k * k), lerp(10.5, 18.5, k), lerp(21.5, 30.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(372, 407, 5), nA: 34, mirror, bands: [[0, 'under']], skin: legSkin, point: (r, u) => legPoint(r, u, .9) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 4), nA: 24, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [36 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
export function outfit(b) { outfit0(b); fitAtlas(b) }
function outfit0(b) {
  under(b)
  // 短褲的上半：一片畫好的布
  b.tag('shorts')
  b.loft({ ts: range(332, 394, 4), nA: 72, closed: false, caps: [false, true], bands: [[0, 'paint']], skin: torsoSkin, extra: (r, u) => torsoUV(r, u), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w + 1.2, f + 1.2, k + 1.2, 2.2); return [x, Y(r), z] } })
  shirt(b)
  both(mirror => {
    // short legs of the shorts with orange piping
    const hem = u => 397 + 3 * Math.cos((u - .75) * Math.PI * 2)
    b.tag('shorts')
    b.loft({ ts: [...range(0, .8, .05), .83, .86, .9, .94, .97, 1], nA: 48, mirror, bands: [[-1, 'black'], [.84, 'white']], skin: (t, u) => legSkin(lerp(372, hem(u), t)), point: (t, u) => { const r = lerp(372, hem(u), t), wr = .55 * Math.sin(t * 9 + 5 * Math.cos(u * 6.283)) * smooth(.05, .3, t) * smooth(.84, .7, t), p = legPoint(r, u, 2.4 + .8 * t + wr + (t > .84 ? .35 * Math.sin((t - .84) * 58) : 0)); return [Math.max(.5, p[0]), p[1], p[2]] } })
    for (const [w, ...L] of mirror ? [[1.3, [386, -.09], [383, 0], [384, .1]], [.9, [393, -.07], [390, .04]]] : [[1.4, [381, -.1], [377.5, 0], [377, .12]], [1, [391, -.09], [387, .02], [387, .09]]]) { const T0 = table(L.map((q, i) => [i, ...q])), m = L.length - 1; for (const [mt, dr, k, g] of [['seam', 0, 1, 2.62], ['pad', 1.1, .5, 2.6]]) b.strand({ id: 0, mat: mt, mirror, nA: 4, line: 0, calm: .97, skin: q => legSkin(q.row), pts: range(0, 1, .0625).map(t => { const [r, u] = T0(t * m), p = legPoint(r + dr, u, g + .8 * clamp((r - 372) / 25) + .35), c = leg(r); return { p, n: [p[0] - c[0], 0, p[2] - c[2]], w: .8 * w * k * Math.sin(Math.PI * lerp(.03, .97, t ** .7)), th: .16, row: r } }) }) }
    const side = r => r < 384 ? (() => { const [w, f, k] = torso(r), [x, z] = section(.245, w + 1.8, f + 1.8, k + 1.8, 2.2); return [x, Y(r), z] })() : legPoint(r, .25, 3.4)
    b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .7, calm: .8, skin: q => q.row < 384 ? torsoSkin(q.row) : legSkin(q.row), pts: range(340, 392, 4).map(r => ({ p: side(r), n: [1, 0, .15], w: 2.2, th: .7, row: r })) })
    b.strand({ id: 0, mat: 'white', mirror, nA: 5, line: 0, calm: .8, skin: q => q.row < 384 ? torsoSkin(q.row) : legSkin(q.row), pts: range(342, 391, 4).map(r => { const p = side(r); return { p: [p[0] + .7, p[1], p[2] + .3], n: [1, 0, .15], w: .35, th: .15, row: r } }) })
    // 前面往外斜的薄荷綠細線
    b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .4, calm: .8, skin: q => legSkin(q.row), pts: range(0, 1, .12).map(t => { const r = lerp(368, 390, t), p = legPoint(r, lerp(.08, .17, t), 3.6); return { p, n: [p[0] - 35, 0, p[2]], w: 1.7 * Math.sin(Math.PI * lerp(.1, .9, t)) + .2, th: .8, row: r } }) })
    // knee pads: sleeve, orange edge, moulded shield
    b.tag('knee')
    { const g0 = b.p.length / 3, W0 = r => smooth(502, 508, r) * smooth(560, 553, r), wr = (r, u) => (.6 * Math.sin((r - 500) * .36 + 2.6 * Math.sin(u * 6.283 + .5)) + .4 * Math.sin((r - 500) * .83 + 1.7 * Math.sin(u * 12.57 + 2))) * W0(r) * smooth(.1, .24, Math.abs(((u + .5) % 1) - .5))
      b.loft({ ts: range(497, 563, 1.5), nA: 48, mirror, bands: [[0, 'black']], skin: legSkin, line: 1.4, point: (r, u) => legPoint(r, u, 1.4 + (r < 502.5 ? .6 : 0) + .1 * (r > 558) - .5 * smooth(560, 563, r) + (.62 * wr(r, u) + .8 * W0(r))) }); soften(b, g0, p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }, .72)
      tone(b, g0, (p, i) => { const r = 497 + Math.floor(i / 48) * 1.5, u = (i % 48) / 48; return .93 + .24 * wr(r, u) * W0(r) - .22 * smooth(.45, .8, -wr(r, u)) + .16 * Math.max(0, Math.cos((u - .1) * 6.283)) })
      for (const r of [502.6, 557.6]) for (let i = 0; i < 30; i++) seam(b, [0, .01, .02].map(e => { const p = legPoint(r, i / 30 + e, 2.25); return [p, [p[0] - 35, 0, p[2]]] }), .36, 'thread', legSkin(r), mirror)
      // 硬殼：外框、上下兩片、四顆鉚釘
      const surf = (x, r, g) => { const [cx, w, cz, d] = leg(r), q = Math.sqrt(1 - Math.min(.92, Math.abs(x) / (w + 4.5)) ** 2); return [cx + x * (1 + g * .012), Y(r), cz + (d + 3.2 + g) * q] }, K = () => [['kneeL', 1]]
      plate(b, { pts: [[-9, 505], [8, 505], [13, 509], [17.5, 520], [18, 538], [15, 551], [9, 555], [-8, 555], [-14, 551], [-17, 538], [-16.5, 520], [-13, 509]], surf, h: 4, mat: 'padk', mirror, skin: K, line: 1.2, rim: .12, n: 56 })
      const g1 = b.p.length / 3
      plate(b, { pts: [[-7.5, 508.5], [6.5, 508.5], [10.5, 512], [13.6, 521], [13.8, 528.4], [5, 530.4], [-5, 530.4], [-13.4, 528.4], [-13, 521], [-10.5, 512]], surf: (x, r, g) => surf(x, r, g + 3), h: 3.2, mat: 'pad', mirror, skin: K, line: 1, rim: .14, dome: 1.6, n: 56 })
      tone(b, g1, p => .98 + .62 * smooth(Y(527), Y(511), p[1])); const g2 = b.p.length / 3
      plate(b, { pts: [[-13.4, 530], [-5, 532.2], [5, 532.2], [13.8, 530], [13.8, 539], [11.4, 549], [7, 552], [-7, 552], [-11.4, 549], [-13.2, 539]], surf: (x, r, g) => surf(x, r, g + 3), h: 2.4, mat: 'pad', mirror, skin: K, line: 1, rim: .12, dome: .7, n: 56 })
      tone(b, g2, p => .72 + .22 * smooth(Y(551), Y(533), p[1]))
      for (const [x, r, q] of [[-10.4, 529.6, 2.2], [10.6, 529.6, 2.2], [-8.8, 547, 1.5], [9, 547, 1.5]]) for (const [m, k, g] of [['padk', 1, 5.6], ['metal', .55, 6.3]]) plate(b, { pts: range(0, 7, 1).map(i => [x + q * k * Math.sin(i * .785), r - q * k * Math.cos(i * .785)]), surf: (a, c, h) => surf(a, c, h + g), h: .9, mat: m, mirror, skin: K, line: .6, n: 16 })
      // 外側扣住硬殼的帶子
      b.strand({ id: 0, mat: 'padk', mirror, nA: 8, blunt: true, line: .8, calm: .4, skin: K, pts: range(0, 1, .06).map(t => { const u = lerp(.13, .44, t), r = lerp(533, 537, t), p = legPoint(r, u, lerp(4.4, 2.3, smooth(0, .3, t)) - 1.4 * smooth(.85, 1, t)), c = leg(r); return { p, n: [p[0] - c[0], 0, p[2] - c[2]], w: lerp(5, 3.4, smooth(0, .3, t)), th: .8, row: 0 } }) }) }
    b.tag('shoes'); shoe(b, mirror)
  })
}
// ---- 上衣：無袖、繞頸、露背。跟身體分開的一層布，袖口、領口、背後都是真的開口
// 上緣在第幾列：[繞身體的位置（0 正前、.25 她的左邊、.5 正後）, 列]，左右對稱
const TOPE = [[0, 165], [.092, 165], [.112, 171], [.128, 180], [.142, 189], [.158, 198], [.178, 207], [.203, 214.5], [.23, 220], [.255, 222.6], [.29, 224], [.33, 226], [.38, 229.5], [.43, 234], [.47, 237.6], [.5, 239]], TT = table(TOPE)
export const topEdge = u => { u = ((u % 1) + 1) % 1; return TT(u > .5 ? 1 - u : u)[0] }
const cloth = (r, u, g = 0) => { const [w, f, k] = torso(r), a = ((u % 1) + 1) % 1, G = 1.25 + g + .8 * smooth(300, 326, r), [x, z] = section(a, w + G, f + G, k + G, 2.2); return [x, Y(r), z] }
const outN = (r, u) => { const e = .004, p = cloth(r, u + e), q = cloth(r, u - e), t = [p[0] - q[0], 0, p[2] - q[2]], l = Math.hypot(...t) || 1; return [-t[2] / l, .06, t[0] / l] }
function shirt(b) {
  b.tag('top')
  const S = q => torsoSkin(746 - q.p[1]), eg = (u, d = 0, g = 0) => cloth(topEdge(u) + d, u, g), into = u => { const p = eg(u, 0), q = eg(u, 6), d = q.map((v, i) => v - p[i]), l = Math.hypot(...d); return d.map(v => v / l) }
  // 開口裡看得到的皮膚：比布低一層，肩胛和鎖骨旁帶一點粉紅
  { const g0 = b.p.length / 3; b.loft({ ts: range(164, 254, 3), nA: 72, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), shade: (r, u) => .5 * smooth(topEdge(u) - 5, topEdge(u) + 1, r), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
    soften(b, g0, egg([0, Y(222), 0], [50, 78, 34]), .9)
    tint(b, g0, [246, 190, 176], p => .34 * Math.exp(-(((746 - p[1] - 197) / 9) ** 2) - ((Math.abs(p[0]) - 62) / 12) ** 2), [216, 150, 140]) }
  // 布身
  b.loft({ ts: [...range(0, .3, .025), ...range(.35, 1, .05)], nA: 120, closed: false, bands: [[-1, 'paint']], line: t => t < .02 ? .6 : 1.4, skin: (t, u) => torsoSkin(lerp(topEdge(u), 337, t)), extra: (t, u) => torsoUV(lerp(topEdge(u), 337, t), u), shade: (t, u) => -.2 * smooth(236, 222, lerp(topEdge(u), 337, t)) * smooth(.36, .42, u) * smooth(.64, .58, u), point: (t, u) => cloth(lerp(topEdge(u), 337, t), u) })
  // 上緣：布的厚度翻進去，裡面是灰綠色內裡
  rim(b, { edge: u => eg(u), out: u => outN(topEdge(u), u), into, th: 1.35, depth: 9, mat: 'black', lining: 'linen', nA: 120, skin: S, flip: true })
  // 袖口白色滾邊、背後薄荷綠滾邊（都是一條圓的布條）
  const bind = (u0, u1, mat, r, d = .6) => cord(b, { mat, r, flat: .8, skin: S, line: .9, pts: range(0, 1, 1 / 40).map(t => { const u = lerp(u0, u1, t); return { p: eg(u, d, .5), n: outN(topEdge(u), u) } }) })
  for (const s of [1, -1]) { bind(s * .092, s * .262, 'white', 1.15); bind(s * .108, s * .262, 'seam2', .3, 2.6) }
  bind(.262, .738, 'orange', 1.25); bind(.275, .725, 'orange2', .28, 2.5)
  // V 字飾帶：銀色織帶、上下兩條薄荷綠細繩、一節一節的金屬片，中間一顆菱形
  const V = table([[0, .115, 173], [1, .088, 183], [2, .048, 195], [3, .0, 206]]), vp = (i, s, d = 0, g = 0) => { const [u, r] = V(i); return { p: cloth(r + d, s * u, g), n: outN(r, s * u) } }
  for (const s of [1, -1]) {
    webbing(b, { mat: 'tie', edge: 'seam2', w: 2.5, th: .8, skin: S, line: 1, pts: range(0, 3, .15).map(i => vp(i, s, 0, .7)) })
    for (const [d, r, m] of [[3.4, .85, 'orange'], [-3.2, .5, 'orange2']]) cord(b, { mat: m, r, skin: S, line: .8, pts: range(0, 3, .15).map(i => vp(i, s, d, .8)) })
    for (let k = 0; k < 9; k++) { const i = .22 + k * .3, A = vp(i, s, 0, 1.5), B = vp(i + .13, s, 0, 1.5); b.strand({ id: 0, mat: k % 3 === 1 ? 'orange' : 'metal', nA: 6, blunt: true, line: .4, calm: .3, skin: S, pts: [0, .5, 1].map(t => ({ p: A.p.map((v, m) => lerp(v, B.p[m], t)), n: A.n, w: 1.25, th: .4 + .15 * Math.sin(Math.PI * t), row: 0 })) }) }
  }
  { const c = vp(3, 1, .4, 1.2), sf = (x, y, g) => [c.p[0] + x, c.p[1] + y, c.p[2] + g - x * x * .012]; plate(b, { pts: [[0, 4.6], [3.4, .4], [0, -4.8], [-3.4, .4]], surf: sf, h: 1.3, mat: 'metal', skin: S(c), line: .9, rim: .3, n: 24, flip: true }); plate(b, { pts: [[0, 2.5], [1.8, .3], [0, -2.6], [-1.8, .3]], surf: (x, y, g) => sf(x, y, g + 1.1), h: .8, mat: 'orange', skin: S(c), line: .5, rim: .3, n: 16, dome: .4, flip: true }) }
  // 背後兩條細肩帶：從領子下面到背後上緣，有滾邊和金屬調節扣
  for (const s of [1, -1]) { const P = t => { const r = lerp(166, 236.5, t), u = .5 - s * lerp(.1, .083, t); return { p: cloth(r, u, .3 + .5 * Math.sin(Math.PI * t)), n: outN(r, u) } }
    webbing(b, { mat: 'black', edge: 'thread', w: 2.1, th: .75, skin: S, pts: range(0, 1, .05).map(P) }); cord(b, { mat: 'orange', r: .55, skin: S, line: .6, pts: range(0, 1, .05).map(t => { const q = P(t); return { p: [q.p[0] + s * 2.3, q.p[1], q.p[2] - .2], n: q.n } }) })
    for (const t of [.62, .7]) { const q = P(t); ring(b, { c: [q.p[0], q.p[1], q.p[2] - .9], x: [1, 0, 0], y: [0, 1, .1], rx: 2.6, ry: .9, e: .5, r: .42, skin: S(q), n: 14 }) } const q = P(.985); button(b, { c: q.p, n: q.n, r: 1.7, mat: 'metal', skin: S(q) }) }
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
const last = table([[-36, 8.6, 50.8], [-33, 11.8, 64.8], [-27, 13.8, 72.0], [-18, 14.6, 71.1], [-7, 14.8, 69.3], [1.1, 15, 71.1], [7.5, 15.4, 67.5], [12.8, 15.8, 57.6], [19.3, 16.4, 47.9], [27.8, 17.6, 39], [38.5, 18.6, 31], [49.2, 18.6, 26.5], [56.7, 15.4, 23], [61.0, 11.6, 19], [64.2, 7.4, 14.5]])
function shoe(b, mirror) {
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 60), n = Math.sign(s) * Math.abs(s) ** lerp(.62, .2, smooth(10, 0, z) * smooth(.3, .8, k)); return [37.5 + w * n * (1 - .1 * k) + Math.max(0, z) * .06, y, z] }
  b.loft({ ts: range(-36, 64, 2), nA: 44, mirror, caps: [true, true], bands: [[-99, 'paint']], skin: (z, u, p) => { const k = smooth(56, 80, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt })
  // 中底：鞋頭往上包、足弓挖空、側面有凹槽；下面黑色大底分成前後兩塊
  const foot = z => last(clamp(z, -36, 64))[0], arch = z => smooth(-9, -3, z) * smooth(14, 6, z), rise = z => 5 * smooth(36, 64, z) ** 2
  const gs = b.p.length / 3, chop = z => 1.2 * Math.max(0, Math.sin((z - 14) * .42)) ** 2 * smooth(14, 20, z) * smooth(58, 50, z) + 1 * Math.max(0, Math.sin((z + 34) * .5)) ** 2 * smooth(-36, -30, z) * smooth(-8, -14, z)
  b.loft({ ts: range(-38, 66, 1.6), nA: 36, mirror, caps: [true, true], bands: [[-99, 'orange']], line: 1.2, skin: sole, point: (z, u) => { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), h0 = 3 + 4.4 * arch(z) + chop(z) + rise(z) + 2 * smooth(46, 62, z), h1 = 12.6 + 3.6 * smooth(-4, -26, z) + 4.4 * smooth(-28, -35, z) + 1.4 * smooth(30, 52, z) + rise(z) * 1.25, y = lerp(h0, h1, .5 + .5 * Math.sign(c) * Math.abs(c) ** .5), v = (y - h0) / (h1 - h0), gv = [-26, -16, 22, 31, 40, 49].reduce((q, c) => Math.max(q, Math.exp(-(((z - c - 5 * (v - .5)) / .9) ** 2))), 0), w = foot(z) + .5 + 1.5 * smooth(1, .72, v) * smooth(-.05, .3, v) - .9 * smooth(.62, .5, Math.abs(v - .55) * 3) * 0 - 1.2 * arch(z) * (1 - v) - .8 * gv * smooth(.95, .6, v); return [37.5 + w * Math.sign(s) * Math.abs(s) ** .5 + Math.max(0, z) * .06, y, z * 1.03] } })
  soften(b, gs, p => { const x = Math.abs(p[0]) - 37.5, z = p[2]; return [Math.sign(p[0]) * x * .9, (p[1] - 7) * 1.1, z > 34 ? (z - 34) * .8 : z < -14 ? (z + 14) * .9 : 0] }, .85)
  tone(b, gs, p => { const z = p[2] / 1.03, k = (p[1] - 3 - rise(z)) / 10; return .84 - .2 * (smooth(42, 54, z) + smooth(-29, -33, z)) * smooth(.15, .4, k) * smooth(1, .8, k) * Math.max(0, Math.sin((Math.abs(p[0]) - 37.5) * .95)) ** 6 + .24 * smooth(.1, .95, k) - .1 * Math.exp(-(((k - .42) / .07) ** 2)) })
  // 中底側面的刻線
  for (const sg of [1, -1]) for (const [z0, z1, y0, y1] of [[-34, -8, 10.4, 8.8], [16, 50, 7.4, 8.8], [-30, -12, 7, 6.6]]) cord(b, { mat: 'orange2', r: .22, mirror, line: 0, nA: 3, skin: q => sole(q.p[2]), pts: range(0, 1, .125).map(t => { const z = lerp(z0, z1, t), a = arch(z); return { p: [37.5 + sg * (foot(z) + 2.45 - 1.2 * a) + Math.max(0, z) * .06, lerp(y0, y1, t) + rise(z), z * 1.03], n: [sg, .1, 0], w: .5 * Math.sin(Math.PI * lerp(.08, .92, t)), th: .2 } }) })
  // 中底上緣的亮邊
  for (const sg of [1, -1]) b.strand({ id: 0, mat: 'mintl', mirror, nA: 5, line: 0, calm: .8, skin: q => sole(q.p[2]), pts: range(-32, 54, 4).map(z => ({ p: [37.5 + sg * (foot(z) + 1.7) + Math.max(0, z) * .06, 11.1 + 3.4 * smooth(-4, -32, z) + 1.4 * smooth(30, 52, z) + rise(z) * 1.2, z * 1.03], n: [sg, .3, 0], w: .5, th: .25, row: 0 })) })
  for (const [z0, z1] of [[-38.4, -7], [8, 67]]) b.loft({ ts: range(z0, z1, 2), nA: 26, mirror, caps: [true, true], bands: [[-99, 'black']], line: .8, skin: sole, point: (z, u) => { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = Math.min(1, (z - z0) / 4 + .55, (z1 - z) / 5 + .5), y = lerp(.3 + .8 * rise(z), 4.3 + rise(z) + 1.2 * smooth(54, 67, z), .5 + .5 * Math.sign(c) * Math.abs(c) ** .4); return [37.5 + (foot(z) + 1.9 + .8 * smooth(44, 56, z)) * e * Math.sign(s) * Math.abs(s) ** .5 + Math.max(0, z) * .06, y, z * 1.035] } })
  // 腳踝一圈有厚度的領口
  b.loft({ ts: range(0, 1, .03125), nA: 12, mirror, bands: [[-1, 'white']], line: .9, skin: () => [['ankleL', 1]], point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, f = .5 + .5 * Math.cos(a), R = 2.5 + .7 * (1 - f), rx = 13 + R * .8 * Math.cos(c), rz = 17.6 + R * .8 * Math.cos(c); return [36.6 + rx * Math.sin(a), 71.5 - 3 * f + 1.5 * Math.cos(2 * a) + R * 1.15 * Math.sin(c), -13.5 + rz * Math.cos(a)] } })
  b.strand({ id: 0, mat: 'seam2', mirror, nA: 5, line: 0, skin: () => [['ankleL', 1]], pts: range(.12, .88, .04).map(t => { const a = t * Math.PI * 2, f = .5 + .5 * Math.cos(a); return { p: [36.6 + 15.3 * Math.sin(a), 68.6 - 3 * f + 1.5 * Math.cos(2 * a), -13.5 + 20 * Math.cos(a)], n: [Math.sin(a), 0, Math.cos(a)], w: .3, th: .2, row: 0 } }) })
  // 鞋帶：一條一條橫的，上面一個蝴蝶結
  const top = z => last(z)[1] + .6, S = (pts, k = 1, mat = 'orange') => { const T0 = table(pts.map((q, i) => [i, ...[...q, 0, 1.4].slice(0, 4)].map((v, j) => v ?? [0, 0, 0, 0, 1.4][j]))), m = pts.length - 1; b.strand({ id: 0, mat, mirror, nA: 6, line: .55, calm: .3, skin: q => sole(q.p[2]), pts: range(0, m, m / Math.max(6, m * 3)).map(i => { const [x, z, up, w] = T0(i); return { p: [38.5 + x + z * .04, top(z) - x * x * .032 + up, z], n: [x * .03, .8, .6], w: w * k, th: .9 * k ** .5, row: 0 } }) }) }
  for (let i = 0; i < 6; i++) { const z = 12 + i * 4.6, q = 9.5 - .22 * i; for (const s of [1, -1]) { button(b, { c: [38.5 + z * .04 + s * q, top(z) - q * q * .032 + .1, z], n: [s * .3, .8, .5], r: 1.6, h: .55, mat: 'tie', rimMat: 'padk', mirror, skin: sole(z), line: .8 })
      if (i < 5) { const e = 9.5 - .22 * (i + 1), h = s > 0 ? 1.7 : .75; S([[-s * q, z, -.5, .7], [-s * q * .86, z + .25, .75, 1.15], [-s * q * .45, z + 1.4, h * .85, 1.3], [0, z + 2.3, h, 1.35], [s * e * .45, z + 3.2, h * .85, 1.3], [s * e * .86, z + 4.35, .75, 1.15], [s * e, z + 4.6, -.5, .7]], 1, s > 0 ? 'orange' : 'orange2') } } }
  S([[-9.5, 40, -.5, .7], [-7.6, 40.4, .7, 1.2], [0, 41, 1.1, 1.4], [7.6, 40.4, .7, 1.2], [9.5, 40, -.5, .7]].map(([x, z, u, w]) => [x * .9, z - 4.4, u, w]))
  for (const s of [1, -1]) { S([[0, 9 + 1.2, 2.6, .9], [3.8 * s, 9 - .4, 3.6, 1.5], [8 * s, 9 + .6, 3.6, 2], [11.4 * s, 9 + 4.2, 2.9, 2.2], [12 * s, 9 + 8, 2.3, 2.1], [9.2 * s, 9 + 8.8, 1.9, 1.7], [4.8 * s, 9 + 5.2, 2.1, 1.2], [0, 9 + 1.8, 2.4, .9]], 1, 'orange'); S([[0, 9 + 1.4, 2.6, .9], [2.8 * s, 9 + 5, 3, 1.05], [6 * s, 9 + 10.4, 3.1, 1.05], [9.4 * s, 9 + 15 + 2 * s, 2.7, 1.05], [11.2 * s, 9 + 19.6 + 2.4 * s, 1.7, 1.1]], 1, 'orange') }
  { const kp = (t, u, g = 0) => { const a = u * Math.PI * 2, k = Math.sin(Math.PI * lerp(.14, .86, t)) ** .7 + g; return [38.5 + 10 * .04 + .3 + lerp(-2.7, 2.7, t), top(9 + 1.2) + 2.5 + 1.9 * k * Math.cos(a), 9 + 1.4 + 2.2 * k * Math.sin(a)] }; b.loft({ ts: range(0, 1, .1), nA: 18, mirror, flip: true, caps: [true, true], bands: [[-1, 'orange']], line: .9, skin: () => sole(9), point: (t, u) => kp(t, u) }); for (const t of [.34, .66]) cord(b, { mat: 'orange2', r: .24, nA: 4, line: 0, mirror, skin: sole(9), pts: range(-.35, .35, .07).map(u => { const p = kp(t + .08 * Math.sin(u * 4), u, .02), n = kp(t, u, 1); return { p, n: n.map((v, i) => v - p[i]) } }) }) }
  // 鞋舌：往前翻、上面一塊薄荷綠布標（只有橫條）
  const tg = (t, u, g = 0) => { const a = u * Math.PI * 2, w = 9.6 - 1.4 * t ** 3; return [37 + (w + g) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .7, 60 + 19 * t + (1.6 + g) * Math.cos(a) * .6, 8.6 - .5 * t - 3 * t * (1 - t) + (2 + g) * Math.cos(a)] }
  b.loft({ ts: range(0, 1, .1), nA: 20, mirror, flip: true, caps: [true, true], bands: [[-1, 'white']], line: .8, skin: () => [['ankleL', 1]], point: (t, u) => tg(t, u) })
  for (const [t0, t1, m, g, w] of [[.62, .88, 'orange', .3, 4.6], [.68, .72, 'mintl', .55, 3.6], [.78, .82, 'mintl', .55, 3.6]]) b.loft({ ts: [0, 1], nA: 1, mirror, closed: false, flip: true, bands: [[-1, m]], line: 0, skin: () => [['ankleL', 1]], point: (t, u) => { const q = tg(lerp(t0, t1, t), 0, g); return [37 + (u * 2 - 1) * w, q[1], q[2] + .1] } })
  webbing(b, { mat: 'orange', edge: 'orange2', w: 2.4, th: .7, mirror, skin: [['ankleL', 1]], pts: range(0, 6, .5).map(table([[0, 60, -37.4], [1, 67, -38.6], [2, 74, -39.4], [3, 80, -38.6], [4, 81.5, -36.4], [5, 78, -34.4], [6, 70, -33.4]])).map(([y, z]) => ({ p: [36.5, y, z], n: [0, .2, -1] })) })
}
