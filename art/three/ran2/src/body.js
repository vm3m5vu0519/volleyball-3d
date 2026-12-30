import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { shoe } from './shoemesh.js'
import { armKit } from './armmesh.js'
import { fitPaint } from './hair.js'
import { torsoUV, legUV, armUV, collarUV, wristUV } from './paint.js'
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
// 手臂：形狀八位共用（armmesh.js），這裡給她的粗細。arm(列) → [x, z, 半徑…]，外套也會用到
const ARM = armKit({ thick: .96 })
export const arm = ARM.center, armPoint = ARM.armPoint
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
const armBones = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
// 手腕那一段：前臂、手、護腕、手套都用同一條（跟 handmesh.js 的 handW 一樣），彎手腕時才不會有台階
export const armSkin = r => { const k = smooth(330, 353.6, r), o = armBones(Math.min(r, 330)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [...o.map(([n, w]) => [n, w * (1 - k)]), ['handL', k]] }
export const legSkin = along([[386, 'hips'], [406, 'hipL'], [424, 'thT0L'], [444, 'thT0L'], [466, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套，只看點的位置。每項是 [後側, 前側]：
//   a 從哪一列開始離開骨盆、b 哪一列剛好是半轉的 hip 骨、c 哪一列完全跟大腿、on 以下接回 legSkin
//   後側從腰頭一路平均分到褲口下面，蹲到 105～125 度時每一排最多伸長兩倍左右，褲口就會順著大腿走
const SEAT = { a: [326, 380], b: [389, 403], c: [424, 426], on: 428 }, evenly = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15)
const seatMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(SEAT[n][1], SEAT[n][0], k)); return [evenly(a, b, row), evenly(b, c, row)] }
const four = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）
const thighSkin = p => { const row = 746 - p[1]; if (row > SEAT.on) return legSkin(row); const [m, t] = seatMix(row, p[2]); return four({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右各跟自己的腿，中線兩邊平均；cr 是褲襠的列數（褲子左右分開做的才要給，褲襠以下只跟自己那條腿）
const pelvisSkin = (p, cr) => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = seatMix(row, p[2]), q0 = smooth(-34, 34, p[0]), q = cr ? lerp(q0, 1, smooth(cr - 10, cr + 6, row)) : q0; if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return four({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
// 褲口：站著時前面高度不變，後面長 2.4 公分
const hemBack = u => (.5 - .5 * Math.cos(u * Math.PI * 2)) ** 1.6, hemRow = u => 397 + 3 * Math.cos((u - .75) * Math.PI * 2) + 10 * hemBack(u)
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 肩頭：從身體長出來的一整片；靠身體那一段借用胸口的法線，接縫的明暗才會連著
const SHO = ARM.shoulder({ torso, torsoSkin, bones: armSkin, inset: .4, insetTop: .4, end: 1.1, ring: { z: -5, front: 18, back: 17, down: 19 } }), CHESTN = egg([0, Y(222), 0], [50, 78, 34])
const softRoot = (p, n) => { const k = .9 * smooth(58, 44, Math.abs(p[0])), q = CHESTN(p), l = Math.hypot(...q) || 1; return n.map((v, i) => lerp(v, q[i] / l, k)) }
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[416, 0, 0, 0, 0], [440, 1.36, .34, 1.53, 0], [470, .85, 1.02, 1.02, .34], [496, 0, 0, 0, 0], [562, 0, 0, 0, 0], [574, 1.44, -.17, 0, 1.1], [598, .34, 1.7, .17, 1.19], [618, -.42, 1.02, .17, .34], [642, -.59, -.26, 0, -.26], [668, 0, 0, 0, 0], [684, .77, .42, 0, 0], [694, 0, 0, 0, 0], [706, -1.7, -1.7, -1.27, -1.27], [716, -2.55, -2.55, -1.7, -1.7]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), m = muscle(row); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (C > 0 ? m[2] : m[3])) * C] }
export { tone, plate, seam }
fitAware(fitShift)
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base')
  both(mirror => {
    const k0 = b.p.length / 3
    ARM.limb(b, { SHO, rows: [317, 323, 329, 334, 338], nA: 24, bend: armSkin, mirror, normalFrom: softRoot, point: (r, u) => armPoint(r, u, -2.8 * smooth(226, 234, r) * smooth(337, 330, r)) }) // 袖子底下往內收，降低密度後才不會穿出來
    b.loft({ ts: [...range(384, 690, 4), 698, 706, 714], nA: 48, mirror, bands: [[0, 'skin']], skin: (r, u, p) => thighSkin(p), shade: (r, u) => .8 * (1 - smooth(2, 7, r - hemRow(u))) + .9 * smooth(556, 560, r) * (1 - smooth(565.5, 568.5, r)), point: (r, u) => legPoint(r, u, -3 * smooth(-1, -8, r - hemRow(u)) - 1.7 * smooth(502, 510, r) * smooth(558, 550, r) * (.55 + .45 * smooth(.2, -.5, Math.cos(u * 6.283)))) })
    // 肩頭、手肘內側、膝蓋、腳踝帶一點粉紅
    tint(b, k0, [247, 188, 174], p => { const r = 746 - p[1], x = Math.abs(p[0]); return .34 * Math.exp(-(((r - 197) / 9) ** 2) - ((x - 62) / 12) ** 2) + (r > 380 ? .42 * Math.exp(-(((r - 536) / 22) ** 2)) * smooth(-6, 14, p[2]) + .3 * Math.exp(-(((r - 676) / 12) ** 2)) + .22 * Math.exp(-(((r - 414) / 20) ** 2)) * smooth(28, 4, x) + .3 * smooth(.62, 1.02, Math.abs(x - leg(r)[0]) / leg(r)[1]) : .2 * smooth(214, 224, r)) }, [216, 150, 140])
    // 大腿正面一道細長的亮光、膝蓋下面兩條淡淡的線
    for (const [u0, u1, r0, r1] of []) b.strand({ id: 0, mat: 'fold', mirror, nA: 5, line: 0, calm: .95, skin: q => legSkin(q.row), pts: range(0, 1, .125).map(t => { const r = lerp(r0, r1, t), p = legPoint(r, lerp(u0, u1, t), .1); return { p, n: [p[0] - 36, 0, p[2]], w: .22 * Math.sin(Math.PI * lerp(.06, .94, t)), th: .08, row: r } }) })
  })
  legLight(b)
}
// 腿上細長的高光（光從她右前方來）；露出皮膚的地方才畫
MAT.sh_gloss = [0xfffaf7, 0xf6d6cb, 8]
const legLight = b => { for (const mirror of [false, true]) for (const [r0, r1, u0, u1, w] of [[424, 480, -.004, .006, .95], [572, 640, .02, .032, .8], [648, 662, .034, .034, .45]]) b.strand({ id: 0, mat: 'sh_gloss', mirror, nA: 5, line: 0, calm: .9, skin: q => thighSkin(q.p), pts: range(0, 1, 1 / 14).map(t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t) + (mirror ? .06 : -.02), a = u * 6.283; return { p: legPoint(row, (u + 1) % 1, .12), n: [Math.sin(a), .05, Math.cos(a)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) }) }
export function hands(b) {
  both(mirror => { b.tag('hand'); HAND.build(b, { ring: Array.from({ length: 24 }, (_, m) => ({ p: armPoint(338, m / 24), skin: armSkin(338) })), mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a })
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
const oldNeck = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
import { neckShape, neckPoint, yokePoint, followNeck, neckShade } from './neck.js'
export function neck(b) { followNeck(b, neck0, oldNeck) }
function neck0(b) {
  b.tag('base')
  const gn = b.p.length / 3
  b.loft({ ts: range(114, 176, 2), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: neckShade(151, 2), point: neckPoint })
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
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under2']], skin: (r, u, p) => pelvisSkin(p), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => yokePoint(r, u, [37, 18.5, 30.5]) })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(372, 407, 5), nA: 34, mirror, bands: [[0, 'under2']], skin: (r, u, p) => thighSkin(p), point: (r, u) => legPoint(r, u, .3) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 4), nA: 24, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [36 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
export function outfit(b) { followNeck(b, outfit0, oldNeck); fitPaint(b) } // 布料圖下面多了頭髮那一塊，座標跟著縮
function outfit0(b) {
  under(b)
  // 短褲的上半：一片畫好的布
  b.tag('shorts')
  b.loft({ ts: range(332, 394, 4), nA: 72, closed: false, caps: [false, true], bands: [[0, 'paint']], skin: (r, u, p) => pelvisSkin(p), extra: (r, u) => torsoUV(r, u), point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w + 1.2, f + 1.2, k + 1.2, 2.2); return [x, Y(r), z] } }); if (b.grids) b.grids.at(-1).keep = true
  shirt(b)
  both(mirror => {
    // short legs of the shorts with orange piping
    const hem = hemRow
    b.tag('shorts')
    b.loft({ ts: [...range(0, .8, .05), .83, .86, .9, .94, .97, 1], nA: 48, mirror, bands: [[-1, 'paint'], [.84, 'white']], extra: legUV, skin: (t, u, p) => thighSkin(p), point: (t, u) => { const r = lerp(372, hem(u), t), wr = .55 * Math.sin(t * 9 + 5 * Math.cos(u * 6.283)) * smooth(.05, .3, t) * smooth(.84, .7, t), p = legPoint(r, u, 2.4 + .8 * t + wr + (t > .84 ? .35 * Math.sin((t - .84) * 58) : 0)); return [Math.max(.5, p[0]), p[1], p[2]] } }); if (b.grids) b.grids.at(-1).keep = true
    // 褲口內面：白滾邊翻進去的一小段，跟褲管同一套權重，才不會在後面斷開
    b.loft({ ts: [0, .12, .5, 1], nA: 48, mirror, flip: true, bands: [[-1, 'white'], [.12, 'black']], line: 0, skin: (t, u, p) => thighSkin(p), point: (t, u) => { const p = legPoint(hem(u) - 9 * t, u, lerp(3.1, .4, smooth(0, .5, t))); return [Math.max(.5, p[0]), p[1], p[2]] } }); if (b.grids) b.grids.at(-1).keep = true
    for (const [w, ...L] of mirror ? [[1.3, [386, -.09], [383, 0], [384, .1]], [.9, [393, -.07], [390, .04]]] : [[1.4, [381, -.1], [377.5, 0], [377, .12]], [1, [391, -.09], [387, .02], [387, .09]]]) { const T0 = table(L.map((q, i) => [i, ...q])), m = L.length - 1; for (const [mt, dr, k, g] of [['seam', 0, 1, 2.62], ['pad', 1.1, .5, 2.6]]) b.strand({ id: 0, mat: mt, mirror, nA: 4, line: 0, calm: .97, skin: q => thighSkin(q.p), pts: range(0, 1, .0625).map(t => { const [r, u] = T0(t * m), p = legPoint(r + dr, u, g + .8 * clamp((r - 372) / 25) + .35), c = leg(r); return { p, n: [p[0] - c[0], 0, p[2] - c[2]], w: .8 * w * k * Math.sin(Math.PI * lerp(.03, .97, t ** .7)), th: .16, row: r } }) }) }
    const side = r => r < 384 ? (() => { const [w, f, k] = torso(r), [x, z] = section(.245, w + 1.8, f + 1.8, k + 1.8, 2.2); return [x, Y(r), z] })() : legPoint(r, .25, 3.4)
    b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .7, calm: .8, skin: q => pelvisSkin(q.p), pts: range(340, 392, 4).map(r => ({ p: side(r), n: [1, 0, .15], w: 2.2, th: .7, row: r })) })
    b.strand({ id: 0, mat: 'white', mirror, nA: 5, line: 0, calm: .8, skin: q => pelvisSkin(q.p), pts: range(342, 391, 4).map(r => { const p = side(r); return { p: [p[0] + .7, p[1], p[2] + .3], n: [1, 0, .15], w: .35, th: .15, row: r } }) })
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
    b.tag('shoes'); shoe(b, mirror, SHOE)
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
// 嵐的鞋：高筒白鞋、薄荷綠護鞍片和前緣、深色大底中間斷開
const SHOE = { cx: 37, ln: 1.3, lift: 10, width: 1, low: 1.14, C: { body: [0xf7f8fa, 0xb6bccd], mint: [0x6fe0b8, 0x3ba383], mintD: [0x44b592, 0x2c8067], pale: [0xe3e7ee, 0xa8aec2], blk: [0x3d3c43, 0x232226], cord: [0x63d8ae, 0x369b7c], line: [0xa3aabc, 0x7f869c, 8] }, body: 'body', guard: { mat: 'pale', h0: .08, h1: .2 }, toe: [{ mat: 'white', c: 45.5 }, { mat: 'mint', c: 55, k: .02, g: 1.3 , line: 'mintD' }], stay: { mat: 'white', v0: .72, v1: .7 },
  heel: { mat: 'mint', top: .5, w0: 2.3, w1: 1.5, stitch: 0 }, mid: { mat: 'mint', top: 8.8, heel: 3, flare: .3, line: 'mintD', lineAt: .35 }, out: { mat: 'blk', th: 3, heel: .6, toe: 1.6, arch: 3.6, lug: .35 }, collar: { mat: 'white', lining: 'pale', r: 2 }, tab: 'mint', tongue: { mat: 'white', h: 3, sq: 1, bands: [{ mat: 'mint', t0: .83, t1: .93, w: 4 }] }, lace: { mat: 'cord', n: 5, w: 1.45, bow: .92 },
  side: ({ s, patch, quad, seam, dots }) => { patch(s, quad([3.4, .04], [5, .72], [5.4, .04], [6, .64], .1), 'mint', .6, 12, 4, .5); seam(s, [[3.75, .1], [4.55, .4], [5.25, .68]], .22, 'mintD', .74); seam(s, [[1.6, .52], [2.8, .62], [4.3, .6]], .18); seam(s, [[1.4, .74], [2.8, .8], [4.4, .78]], .18); dots(s, 2.6, .24, 4, 2, null, .3) } }
