import { fitAtlas } from './strand.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { torsoUV, shoeUV, shortsUV, kneeUV, CUT, ang } from './paint.js'
import { tone, tint, plate, seam, rim, cord, webbing, ring, button, buckle, soften, egg, fitAware } from './cloth.js'
import { fitShift } from './fit.js'
import { along } from './rig.js'
import { HAND, at, handSpace } from './hand.js'
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 14, 10.5, 19], [166, 15, 11, 22], [170, 22, 12.5, 25], [174, 32, 15, 26.5], [178, 38, 18, 28], [186, 41, 22.5, 29], [196, 41.5, 28.5, 30], [206, 41.5, 36.5, 31], [216, 42, 43.5, 31], [226, 42.5, 47.5, 29.5], [236, 42.5, 47.5, 27.5], [246, 41, 44.5, 26],
  [256, 39, 41, 25.5], [266, 37, 39, 25.5], [276, 36, 38, 26], [286, 38, 38.5, 26], [296, 41.5, 39, 27], [306, 45.5, 39.5, 29.5], [316, 48.5, 39.5, 32.5], [326, 51, 39, 35.5], [336, 53.5, 37.5, 37.5], [346, 55, 36, 38.5], [356, 55.5, 34.5, 38], [364, 54.5, 33, 36], [370, 50, 29.5, 32], [376, 40, 23, 25]])
// [列, 中心 x, 半寬, 中心 z, 半深]
export const leg = table([[360, 29, 28.8, 1, 33.7], [376, 29.5, 27.5, 1.5, 31.7], [400, 30, 26.1, 2, 29.2], [420, 29.5, 24.0, 2, 26.8], [440, 28.8, 21.8, 2, 24.2], [460, 28, 19.5, 1.5, 22.2], [480, 27, 17.8, 1, 20.2], [500, 26.5, 16.7, 0.5, 18.8], [515, 26.8, 16.3, -1, 18.5], [530, 28.5, 16.3, -5, 18.4], [550, 32.5, 17.9, -10.5, 19.2], [570, 35.5, 18.3, -13.5, 19.0], [590, 37.4, 17.5, -15, 18.0], [610, 38.2, 15.3, -15, 16.2], [630, 38.6, 12.12, -14.5, 13.7], [650, 38.4, 8.88, -13.5, 11.1], [670, 38.4, 8.4, -13, 10.6], [692, 38.4, 8.8, -12.5, 10.8]])
// 手臂中心線：[列, x, z, 半寬, 半深]
export const arm = table([[178, 38, -9, 8, 9], [185, 43, -9, 11, 12.5], [195.4, 47.7, -9, 12, 13.5], [211.6, 54.7, -9.5, 11.5, 13], [231.0, 63.9, -11, 10.8, 12.2], [252.6, 75.2, -14, 10, 11], [273.2, 87.1, -16, 9.8, 10.2], [294.8, 100.1, -15.5, 9.8, 10.2], [316.4, 113.0, -12, 9.2, 9.8], [338.0, 126.5, -7, 8, 9], [354.2, 137.3, -4, 7, 8.4], [368.2, 146.0, -1, 6.8, 8.6]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
export const armSkin = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
export const legSkin = along([[388, 'hips'], [409, 'hipL'], [434, 'thT0L'], [440, 'thT0L'], [453, 'thT1L'], [467, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
export function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, s = Math.sin(a) * (rx + grow), c = Math.cos(a) * (rz + deep); return [x - dy * s, Y(row) + dx * s, z + c]
}
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2; return [cx + (w + grow) * Math.sin(a), Y(row), cz + (d + grow) * Math.cos(a)] }
fitAware(fitShift)
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base')
  both(mirror => {
    const k0 = b.p.length / 3
    b.loft({ ts: [178, 181, 185, 190, ...range(195, 345, 6), 348], nA: 24, mirror, caps: [true, false], bands: [[0, 'skin']], skin: armSkin, line: r => smooth(192, 212, r), point: (r, u) => armPoint(r, u) })
    b.loft({ ts: range(366, 680, 4), nA: 48, mirror, bands: [[0, 'skin']], skin: legSkin, shade: r => .8 * (1 - smooth(384, 390, r)) + .9 * smooth(538, 542, r) * (1 - smooth(547, 550, r)), point: (r, u) => legPoint(r, u, -1.7 * smooth(480, 488, r) * smooth(540, 532, r) * (.55 + .45 * smooth(.2, -.5, Math.cos(u * 6.283)))) })
    // 肩頭、膝蓋、腳踝和腿的兩側帶一點粉紅
    tint(b, k0, [247, 188, 174], p => { const r = 746 - p[1], x = Math.abs(p[0]); return .34 * Math.exp(-(((r - 194) / 9) ** 2) - ((x - 55) / 12) ** 2) + (r > 368 ? .3 * Math.exp(-(((r - 630) / 14) ** 2)) + .22 * Math.exp(-(((r - 398) / 18) ** 2)) * smooth(24, 4, x) + .3 * smooth(.62, 1.02, Math.abs(x - leg(r)[0]) / leg(r)[1]) : .2 * smooth(214, 260, r)) }, [216, 150, 140])
    b.strand({ id: 0, mat: 'shine', mirror, nA: 5, line: 0, calm: .95, skin: q => legSkin(q.row), pts: range(0, 1, .1).map(t => { const r = lerp(396, 420, t), p = legPoint(r, .985, .12); return { p, n: [p[0] - 30, 0, p[2]], w: .62 * Math.sin(Math.PI * lerp(.1, .97, t ** .7)) + .05, th: .1, row: r } }) })
  })
}
export function hands(b) {
  // 手背上的一點：t 從手腕往指尖、y 往拇指，回傳 [表面的點, 朝外的方向]。手套上的硬片和縫線貼在這上面
  const E0 = at(0, 0, 0), ax = [at(1, 0, 0), at(0, 0, 1)].map(p => p.map((v, m) => v - E0[m])); let S = null
  const on = (t, y) => { let k = null, d = 1e9; for (const q of S) { const e = (q.t - t) ** 2 + (q.y - y) ** 2; if (e < d) { d = e; k = q } } return [k.p.map((v, m) => v + ax[0][m] * (t - k.t) + ax[1][m] * (y - k.y) + k.n[m] * .6), k.n] }
  both(mirror => { const ring = Array.from({ length: 24 }, (_, m) => ({ p: armPoint(348, m / 24), skin: armSkin(348) }))
    b.tag('hand'); HAND.build(b, { ring, mirror })
    b.tag('gloves'); const H = HAND.build(b, { ring, mirror, glove: { mat: 'black', edge: 'orange2', to: [.3, .3, .3, .3, .46], grow: .5 } })
    if (!S) { S = []; for (let r = 1; r <= 8.8; r += .1) for (let j = 1; j <= 17; j += .125) { const q = H.onPalm(r, j); if (q) { const [t, , y] = handSpace(q.p); S.push({ ...q, t, y }) } } }
    const srf = (y, t, g) => { const [p, n] = on(t, y); return p.map((v, k) => v + n[k] * g) }, HS = [['handL', 1]]
    plate(b, { pts: [[6.2, 11], [-3.6, 11], [-5.6, 15], [-4.6, 21], [6.2, 22], [8, 16]], surf: srf, h: 1.15, mat: 'pad2', mirror, skin: HS, rim: .2, n: 30, line: 1, flip: true, dome: .4 }); for (const t of [13.8, 16.2, 18.6]) seam(b, range(-1.2, 3.4, 1.15).map(y => [srf(y, t, 1.5), on(t, y)[1]]), .28, 'seam', HS, mirror)
    for (const y of [8.8, -7.2]) for (let t = 5; t < 21; t += 2.8) seam(b, [0, .8, 1.6].map(e => on(t + e, y)), .2, 'thread', HS, mirror)
    // 護腕：冰藍滾邊、黑色束帶、金屬扣，加一條細手環
    b.loft({ ts: range(350, 368, 1.5), nA: 36, mirror, caps: [true, true], bands: [[0, 'orange'], [354.5, 'black']], line: 1.2, skin: armSkin, point: (r, u) => armPoint(r, u, 2.1 + .42 * smooth(358, 353, r) - 1.6 * smooth(364.6, 368, r) + .8 * Math.sin((r - 350) / 18 * Math.PI) - .5 * Math.exp(-(((r - 354.5) / .8) ** 2))) })
    { const G = (r, u, g) => ({ p: armPoint(r, u, g + (r > 363 ? .9 : 0)), n: armPoint(r, u, g + 1).map((v, i) => v - armPoint(r, u, g)[i]) }), L = range(0, 1, 1 / 36); webbing(b, { mat: 'pad2', edge: 'thread', w: 2.1, th: .8, mirror, skin: armSkin(359.6), pts: L.map(u => G(359.6, u, 3.7)) }); cord(b, { mat: 'orange2', r: .66, mirror, skin: armSkin(364), pts: L.map(u => G(363.4, u, 2.3 + 1.1 * Math.exp(-((((u + .5) % 1 - .56) / .12) ** 2)))) })
      const q = G(359.6, .24, 4.6), d = G(359.6, .27, 4.6).p.map((v, i) => v - q.p[i]); buckle(b, { c: q.p, x: d, y: [-d[1], d[0], 0], w: 2.8, h: 2.9, r: .55, loop: 'pad2', mirror, skin: armSkin(359.6) }) }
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
  tint(b, gn, [226, 168, 156], p => { const r = 746 - p[1]; return .62 * smooth(-6, 9, p[2]) * smooth(160, 148, r) }, [196, 126, 118])
  b.tag('top')
  // 合身的黑色高領，上緣反折一圈，領口下面接到黑紗
  const col = table([[0, 27.6, 15.8, 27.4, 172.6], [.12, 23, 14.6, 26.6, 170.4], [.25, 18.6, 13.4, 24.6, 168], [.5, 16.6, 12.6, 22.8, 161.5], [.8, 16, 12, 22, 154.5], [.88, 15.4, 11.4, 21.4, 153.6], [1, 14.4, 10.4, 20.4, 160]])
  const cp = (t, u, g = 0) => { const [w, f, k, r] = col(t), c = Math.cos(u * Math.PI * 2), [x, z] = section(u, w + g, f + g, k + g, 2.1); return [x, Y(r + 2.2 * Math.max(0, c) * smooth(.2, .8, t) - 3.5 * Math.max(0, -c) * smooth(.2, .8, t) + .35 * Math.sin(u * 25 + t * 9)), z] }
  b.loft({ ts: range(0, 1, .04), nA: 52, flip: true, bands: [[-1, 'black']], line: t => t < .85 ? 1.1 : 0, shade: t => t > .88 ? 2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: (t, u) => cp(t, u) })
  cord(b, { mat: 'black', r: .75, flat: .7, line: .9, skin: q => torsoSkin(746 - q.p[1]), pts: range(0, 1, .02).map(t => { const p = cp(0, t, .3); return { p, n: [p[0], 20, p[2]] } }) }); cord(b, { mat: 'thread', r: .22, nA: 3, line: 0, skin: q => torsoSkin(746 - q.p[1]), pts: range(0, 1, .02).map(t => { const p = cp(.1, t, .35); return { p, n: [p[0], 20, p[2]] } }) })
  b.strand({ id: 0, mat: 'seam', nA: 5, line: 0, skin: q => torsoSkin(q.row), pts: range(0, 1, .025).map(t => { const p = cp(.66, t, .15); return { p, n: [p[0], 0, p[2]], w: .4, th: .25, row: 746 - p[1] } }) })
}
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  b.loft({ ts: range(168, 376, 4), nA: 72, tags: [[0, 'under.top'], [316, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [276, 'skin'], [330, 'under']], skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(14, 32, k * k), lerp(10.5, 17, k), lerp(20.5, 27.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(354, 389, 5), nA: 34, mirror, bands: [[0, 'under']], skin: legSkin, point: (r, u) => legPoint(r, u, .9) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 4), nA: 24, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [40.5 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
// 上衣下襬：[圈數, 列]。她的右前方有一個尖角，往她的左邊斜上去
const HEMT = [[0, 317], [.05, 309], [.11, 301], [.17, 297.5], [.25, 299], [.35, 302], [.5, 303], [.65, 303], [.75, 308], [.82, 319], [.875, 331], [.9, 334], [.925, 331], [1, 317]]
const hemAt = u => { u = ((u % 1) + 1) % 1; let i = 0; while (i < HEMT.length - 2 && HEMT[i + 1][0] < u) i++; const [a, b] = [HEMT[i], HEMT[i + 1]]; return lerp(a[1], b[1], clamp((u - a[0]) / (b[0] - a[0]))) }
const topAt = (r, u, g = 0) => { const [w, f, k] = torso(r), c = u * Math.PI * 2, loose = 5.2 * smooth(228, 292, r) + (.9 * Math.sin(c * 5 + r * .05) + .6 * Math.sin(c * 9 - r * .07)) * smooth(250, 300, r), [x, z] = section(u, w + .4 + loose + g, f + .4 + loose * 1.1 + g, k + .4 + loose * .8 + g, 2.2); return [x, Y(r), z] }
// 上緣在第幾列：[繞身體的位置, 列]。她的左肩整個露出來，右邊接到黑紗；背後中間是黑色的削肩
const EL = table([[0, 165], [.112, 165], [.124, 172], [.135, 183], [.149, 196], [.172, 208], [.2, 217.5], [.25, 223], [.29, 219], [.316, 210], [.336, 196], [.35, 178], [.362, 165], [.5, 165]]), ER = table([[0, 165], [.165, 165], [.178, 176], [.188, 192], [.206, 206], [.25, 217.5], [.29, 217], [.316, 210], [.336, 196], [.35, 178], [.362, 165], [.5, 165]])
export const topEdge = u => { u = ((u % 1) + 1) % 1; return u > .5 ? ER(1 - u)[0] : EL(u)[0] }
const wrapU = u => ((u % 1) + 1) % 1, onTop = (r, u, g = 0) => topAt(r, wrapU(u), g + .9)
const outN = (r, u) => { const p = onTop(r, u + .004), q = onTop(r, u - .004), t = [p[0] - q[0], p[2] - q[2]], l = Math.hypot(...t) || 1; return [-t[1] / l, .06, t[0] / l] }
export function outfit(b) { outfit0(b); fitAtlas(b) }
function outfit0(b) {
  under(b)
  b.tag('top')
  const SB = q => torsoSkin(746 - q.p[1]), BODY = p => { const r = 746 - p[1], bk = smooth(4, -14, p[2]) * (9 * Math.exp(-(((r - 196) / 15) ** 2)) - 7 * Math.exp(-(((r - 236) / 18) ** 2))); return [(p[0] + bk) / 44 ** 2, .0018 * smooth(230, 180, r) - .0006 * smooth(240, 300, r), p[2] / 38 ** 2] }
  // 開口裡看得到的皮膚：比布低一層
  { const g0 = b.p.length / 3; b.loft({ ts: range(164, 250, 3), nA: 72, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), shade: (r, u) => .5 * smooth(topEdge(u) - 5, topEdge(u) + 1, r), point: (r, u) => { const [w, f, k] = torso(r), e = .4 + 2.6 * smooth(176, 168, r), [x, z] = section(u, w - e, f - e, k - e, 2.2); return [x, Y(r), z] } }); soften(b, g0, egg([0, Y(222), 0], [43, 74, 30]), .9); tint(b, g0, [246, 190, 176], p => .34 * Math.exp(-(((746 - p[1] - 194) / 9) ** 2) - ((Math.abs(p[0]) - 55) / 12) ** 2), [216, 150, 140]) }
  const g1 = b.p.length / 3, row = (t, u) => lerp(topEdge(u), hemAt(u), t)
  b.loft({ ts: [...range(0, .3, .025), ...range(.335, 1, .035)], nA: 168, closed: false, bands: [[-1, 'paint']], line: t => t < .02 ? .5 : 1.3, skin: (t, u) => torsoSkin(row(t, u)), extra: (t, u) => torsoUV(row(t, u), u), point: (t, u) => onTop(row(t, u), u) }); soften(b, g1, BODY, .82)
  // 上緣：布的厚度和翻進去的內裡
  const into = u => { const p = onTop(topEdge(u), u), q = onTop(topEdge(u) + 6, u), d = q.map((v, i) => v - p[i]), l = Math.hypot(...d); return d.map(v => v / l) }
  for (const [a, z, mat, lining, nA] of [[.136, .35, 'gray', 'linen', 50], [.35, 1.136, 'black', 'linen2', 130]]) { const U = q => lerp(a, z, q); rim(b, { edge: q => onTop(topEdge(U(q)), U(q)), out: q => outN(topEdge(U(q)), U(q)), into: q => into(U(q)), th: 1.1, depth: 8, mat, lining, nA, closed: false, skin: SB, flip: true }) }
  const bind = (u0, u1, mat, r, d = .6) => cord(b, { mat, r, flat: .8, skin: SB, line: .9, pts: range(0, 1, 1 / 48).map(t => { const u = lerp(u0, u1, t), e = topEdge(u) + d; return { p: onTop(e, u, .4), n: outN(e, u) } }) })
  bind(.14, .33, 'white', 1.05); bind(.135, .325, 'gray2', .26, 2.6); bind(.668, .826, 'black', 1.1); bind(.675, .82, 'thread', .22, 2.6)
  // 下襬：翻進去的裡布、冰藍滾邊、上面兩道壓線
  b.loft({ ts: [0, .1, .3, 1], nA: 84, flip: true, bands: [[-1, 'white'], [.1, 'linen']], line: 0, shade: t => t > .15 ? 1 : 0, skin: (t, u) => torsoSkin(hemAt(u)), point: (t, u) => onTop(hemAt(u) - 26 * t, u, -1.3 - .8 * t) })
  const hemRow = (d, g, k) => range(0, 1, 1 / 110).map(t => { const u = lerp(.6, 1.3, t), r = hemAt(u) + d; return { p: onTop(r, u, g), n: outN(r, u), ...k } })
  webbing(b, { mat: 'orange', edge: 'mintl', w: 1.9, th: .75, skin: SB, line: 1.1, pts: hemRow(-1.5, .3) }); cord(b, { mat: 'gray2', r: .24, skin: SB, line: 0, nA: 3, pts: hemRow(-5.4, .15) }); cord(b, { mat: 'gray2', r: .5, skin: SB, line: .7, pts: range(0, 1, 1 / 50).map(t => { const u = lerp(.3, .6, t); return { p: onTop(hemAt(u) - .4, u, .2), n: outN(hemAt(u), u) } }) })
  // 斜的冰藍滾邊（白布和黑紗的交界）：寬帶加上下兩條細繩
  { const C0 = table(CUT.map(([x, r], i) => [i, ang(x, r), r])), at0 = (i, d, g) => { const [u, r] = C0(i); return { p: onTop(r + d, u, g), n: outN(r, u) } }, L = range(.1, 6.9, .2); webbing(b, { mat: 'orange', edge: 'mintl', w: 2.1, th: .75, skin: SB, line: 1.1, pts: L.map(i => at0(i, 1.6, .5)) }); cord(b, { mat: 'black', r: .7, skin: SB, pts: L.map(i => at0(i, -1.3, .5)) })
    // 黑色交叉細帶、連接的圓環和釦子
    const XS = (P, w) => { const T0 = table(P.map(([x, r], i) => [i, ang(x, r), r])), m = P.length - 1; webbing(b, { mat: 'black', edge: 'thread', w, th: .8, skin: SB, line: 1, pts: range(0, m, m / 16).map(i => { const [u, r] = T0(i); return { p: onTop(r, u, .9), n: outN(r, u) } }) }) }
    XS([[-39, 190], [-26, 187], [-12, 181.5], [2, 177]], 1.9); XS([[-33, 180], [-20, 184], [-8, 188.6]], 1.5); XS([[2, 177], [12, 176], [24, 173.4]], 1.6)
    const u = ang(2, 177), q = { p: onTop(177, u, 2), n: outN(177, u) }, z = q.n; ring(b, { c: q.p, x: [z[2], 0, -z[0]], y: [0, 1, -.35], rx: 3.4, r: .62, skin: SB(q) }); for (const [x, r] of [[-30, 187.8], [-15, 186], [18, 174.8]]) { const a = ang(x, r); button(b, { c: onTop(r, a, 1.7), n: outN(r, a), r: 1.15, skin: torsoSkin(r) }) } }
  { const u = ang(28.5, 177), tab = (x, y, g) => onTop(177.4 + y - x * .28, u + x * .0031, g + .9), q = tab(0, 0, 3); plate(b, { pts: [[-6, -3.4], [4.6, -3.4], [6.4, 0], [4.6, 3.6], [-6, 3.6]], surf: tab, h: 1.9, mat: 'pad2', skin: torsoSkin(177), line: 1, rim: .14, n: 36 }); for (const x of [-2.6, 2.4]) button(b, { c: tab(x, 0, 1.7), n: outN(177, u), r: 1.25, skin: torsoSkin(177) }) }
  // 她左邊垂下來的黑色織帶和扣具
  b.tag('strap')
  const S = [[33, 173, 0], [33.5, 178, 15], [33, 190, 27], [32, 204, 37], [31.5, 218, 42.5], [31, 232, 42.5], [30.5, 246, 40], [30, 260, 40.5], [29.5, 274, 42]], ST = table(S.map(([x, r, z], i) => [i, x, r, r > 200 ? onTop(r, ang(x, r), .4)[2] : z])), sp = (t, g = 0) => { const [x, r, z] = ST(t), m = Math.hypot(x, z); return [x * (1 + g / m), Y(r), z * (1 + g / m)] }
  const web = (t0, t1, w, mat, g, th = .8, dx = 0) => b.strand({ id: 0, mat, blunt: true, nA: 8, line: .8, calm: .6, skin: q => torsoSkin(q.row), pts: range(t0, t1, .16).map(t => { const p = sp(t, g); return { p: [p[0] + dx, p[1], p[2]], n: [.45, .1, 1], w, th, row: 746 - p[1] } }) })
  { const Q = (t, g, dx = 0) => { const p = sp(t, g), k = smooth(1.6, 0, t); return { p: [p[0] + dx, p[1] + .3 * k, p[2]], n: [.45 - .2 * k, .1 + 2.2 * k, 1 - .6 * k] } }, SK = q => torsoSkin(746 - q.p[1])
    webbing(b, { mat: 'black', edge: 'thread', w: 2.7, th: .8, skin: SK, pts: range(0, 8, .16).map(t => Q(t, 1.5)) }); cord(b, { mat: 'orange', r: .8, skin: SK, pts: range(1.2, 5, .16).map(t => Q(t, 3.4, -4.6 + .8 * Math.sin(t * 2))) })
    web(4.7, 5.7, 3.3, 'pad2', 2.2, 1.6); web(7.4, 8, 3.1, 'pad2', 2, 1.4); for (const [t, w, h] of [[1.9, 3.4, 1.4], [2.9, 3.5, 2.7], [6.3, 3.4, 1.3]]) { const q = Q(t, 2.7), e = Q(t + .1, 2.7), y = e.p.map((v, i) => q.p[i] - v); ring(b, { c: q.p, x: [1, 0, -.45], y, rx: w, ry: h, e: .45, r: .62, skin: SK(q) }) } { const q = Q(2.9, 2.9); cord(b, { mat: 'metal', r: .5, skin: SK(q), pts: [-3.2, 0, 3.2].map(x => ({ p: [q.p[0] + x, q.p[1], q.p[2] - x * .45], n: q.n })) }) } for (const t of [4.95, 5.45]) { const q = Q(t, 3.8); button(b, { c: q.p, n: q.n, r: .8, skin: SK(q) }) } }
  webbing(b, { mat: 'black', edge: 'thread', w: 2.7, th: .8, skin: q => torsoSkin(746 - q.p[1]), pts: [[33, 173.4, 3], [33.2, 172.9, -3], [32.4, 172.9, -9], [31, 173.4, -13.5], ...range(.14, 1, .08).map(t => { const r = lerp(172, 238, t), [w, f, k] = torso(r), [x, z] = section(lerp(.33, .45, t ** .8), w + 2, f + 2, k + 2, 2.2); return [x, r, z] })].map(([x, r, z]) => ({ p: [x, Y(r), z], n: [x, 34 * smooth(186, 170, r), z] })) })
  // 短褲
  b.tag('shorts')
  const sh = (r, u, g = 1.3) => { const [w, f, k] = torso(r), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  const g2 = b.p.length / 3, SEAT = p => smooth(4, -12, p[2]) * 9 * Math.sin((746 - p[1] - 300) / 80 * 4.4), UV = p => shortsUV(746 - p[1], Math.atan2(p[0], p[2]) / 6.28318), HIP = p => { const r = 746 - p[1], k = smooth(352, 384, r), s = Math.sign(p[0]) || 1, c = leg(r); return [lerp((p[0] + SEAT(p)) / 54 ** 2, (p[0] - s * c[0]) / 27 ** 2, k * .75), .0004, lerp(p[2] / 38 ** 2, (p[2] - c[2]) / 30 ** 2, k * .75)] }
  b.loft({ ts: range(292, 373, 3), nA: 96, closed: false, caps: [false, true], bands: [[0, 'paint']], line: 1.2, skin: torsoSkin, extra: (r, u) => u > .999 ? shortsUV(r, .9999) : shortsUV(r, u), point: (r, u) => sh(r, u, 1.3 - 6 * smooth(358, 373, r)) }); soften(b, g2, HIP, .96)
  // 腰頭：冰藍腰帶、帶環、金屬方扣
  const at1 = (r, u, g) => { const p = sh(r, u, g), c = sh(r, u, g + 1); return { p, n: c.map((v, i) => v - p[i]) } }, S1 = q => torsoSkin(746 - q.p[1])
  webbing(b, { mat: 'orange', edge: 'mintl', w: 3.7, th: .9, skin: S1, line: 1.1, pts: range(0, 1, 1 / 80).map(u => at1(303, u, 2.6)) }); for (const u of [.09, .2, .36, .5, .64, .8, .92]) cord(b, { mat: 'black', r: 1.1, flat: .5, skin: torsoSkin(303), pts: [297.6, 299, 303, 307, 308.4].map((r, i) => at1(r, u, [2, 3.9, 4.2, 3.9, 2][i])) })
  // 斜掛的兩條白色腰帶，有壓線、扣環和鉚釘
  const sling = (P, w) => { const Q = table(P.map((q, i) => [i, ...q])), at2 = t => { const [u, r, g] = Q(t), p = sh(r, u, g); return { p, n: [p[0], .1, p[2]], row: r } }; webbing(b, { mat: 'gray', edge: 'gray2', w, th: .8, line: 1.1, skin: q => torsoSkin(Math.min(q.row, 340)), pts: range(0, P.length - 1, .08).map(at2) }); return at2 }
  for (const [P, w, bk] of [[[[1.0, 300, 2], [1.05, 312, 2], [1.1, 324, 2], [1.17, 334, 2], [1.25, 339, 2], [1.36, 335, 2], [1.46, 320, 2], [1.52, 306, 2]], 2.9, 2.2], [[[1.105, 294, 2.2], [1.12, 303, 4.2], [1.17, 316, 3], [1.21, 328, 3.2], [1.24, 340, 3.4]], 2.3, 2.5]]) { const f = sling(P, w), q = f(bk), e = f(bk + .1).p.map((v, i) => v - q.p[i]), l = Math.hypot(...e), x = e.map(v => v / l), n = q.n, y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]], m = Math.hypot(...n); buckle(b, { c: q.p.map((v, i) => v + n[i] / m * 1), x, y, w: 3, h: w + .9, r: .6, loop: 'gray2', skin: torsoSkin(Math.min(340, q.row)) }); for (const t of w < 2.5 ? [.98, bk + .75, bk + 1] : [bk + .9, bk + 1.15, bk + 1.4]) { const o = f(t); button(b, { c: o.p.map((v, i) => v + o.n[i] / Math.hypot(...o.n) * .7), n: o.n, r: .75, skin: torsoSkin(Math.min(340, o.row)) }) } }
  // 鏈子：她右邊垂一段、左邊大腿旁垂一段
  b.tag('chain')
  const link = (c, d, n, i, bone) => { const l = Math.hypot(...d), D = d.map(v => v / l), gk = b.p.length / 3, side = i % 2 ? [n[1] * D[2] - n[2] * D[1], n[2] * D[0] - n[0] * D[2], n[0] * D[1] - n[1] * D[0]] : n; b.loft({ ts: range(0, 1, .125), nA: 7, bands: [[-1, 'silver']], line: .7, skin: () => [[bone, 1]], point: (t, u) => { const a = t * Math.PI * 2, q = u * Math.PI * 2, R = 1 + .27 * Math.cos(q), e = .78 * Math.sin(q), up = [side[1] * D[2] - side[2] * D[1], side[2] * D[0] - side[0] * D[2], side[0] * D[1] - side[1] * D[0]]; return c.map((v, k) => v + D[k] * 3.3 * R * Math.cos(a) + side[k] * 2.05 * R * Math.sin(a) + up[k] * e) } }); tone(b, gk, (p, j) => (i % 2 ? .82 : 1.04) * (j % 7 === 1 || j % 7 === 2 ? 1.12 : j % 7 > 3 ? .66 : .9)) }
  const chainOn = (P, bone) => { const Q = table(P.map((q, i) => [i, ...q])), pts = range(0, P.length - 1, .02).map(t => { const [x, r, z] = Q(t), l = Math.hypot(x, z), k = 1 + 3.4 / l; return [x * k, r, z * k] }), out = [pts[0]]; for (const p of pts) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 4.7) out.push(p) } for (let i = 0; i + 1 < out.length; i++) { const p = out[i], q = out[i + 1], m = [0, 1, 2].map(k => (p[k] + q[k]) / 2), l = Math.hypot(m[0], m[2]); link([m[0], Y(m[1]), m[2]], [q[0] - p[0], p[1] - q[1], q[2] - p[2]], [m[0] / l, 0, m[2] / l], i, bone) } }
  for (const [x, r, z] of [[-40, 335, 32], [-55, 352, 15], [-50, 324, 21]]) { const l = Math.hypot(x, z), n = [x / l, 0, z / l], o = g => [x + n[0] * g, 0, z + n[2] * g], s = torsoSkin(Math.min(340, r)); webbing(b, { mat: 'pad2', edge: 'thread', w: 1.9, th: .7, skin: s, pts: range(0, 1, .2).map(t => { const q = o(lerp(1.9, 3, t)); return { p: [q[0], Y(r - 8 + 7 * t), q[2]], n } }) }); const q = o(3.7); ring(b, { c: [q[0], Y(r + .6), q[2]], x: [n[2], 0, -n[0]], y: [0, 1, 0], rx: 2.7, r: .62, mat: 'silver', skin: s }); button(b, { c: [o(3)[0], Y(r - 5), o(3)[2]], n, r: .85, skin: s }) }
  chainOn([[-40, 337, 32], [-45, 349, 29.5], [-51, 356, 23], [-55, 354, 15]], 'hips'); chainOn([[-50, 326, 21], [-54, 334, 16], [-56, 342, 12], [-57.5, 362, 10], [-58, 380, 10]], 'hipR'); chainOn([[52, 336, 14], [58, 350, 6], [58.5, 372, 4], [58, 394, 5]], 'hipL')
  both(mirror => {
    const hem = u => lerp(381 - 5 * Math.cos((u - .75) * Math.PI * 2), 389.5, smooth(-1, .7, -Math.cos(u * Math.PI * 2))) // 後半圈拉平、長一點，蹲低時才蓋得住
    b.tag('shorts')
    const LP = (t, u) => { const r = lerp(354, hem(u), t), p = legPoint(r, u, lerp(-3, 1.8, smooth(0, .5, t)) - .9 * smooth(.62, 1, t) + (t > .86 ? .5 : 0)); return [Math.max(.15, p[0]), p[1], p[2]] }, g3 = b.p.length / 3
    b.loft({ ts: [...range(0, .84, .07), .86, .9, .95, 1], nA: 56, mirror, bands: [[-1, 'paint']], line: 1.2, skin: (t, u) => legSkin(lerp(354, hem(u), t)), extra: (t, u) => { const p = LP(t, u); return UV([p[0] * (mirror ? -1 : 1), p[1], p[2]]) }, point: LP }); soften(b, g3, HIP, .96)
    rim(b, { edge: u => LP(1, u), out: u => { const p = LP(1, u), c = leg(382); return [(p[0] - c[0]) / 28, 0, (p[2] - c[2]) / 32] }, into: () => [0, 1, 0], th: .5, depth: 7, mat: 'black', lining: 'linen2', nA: 56, skin: legSkin(382), mirror })
    // 襪子：黑色，最上面一圈冰藍
    b.tag('socks')
    { const LEG = p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }, g0 = b.p.length / 3, TS = [637, 637.6, ...range(639, 646, 1.4), 647, 648, ...range(650, 694, 2.2)]
      b.loft({ ts: TS, nA: 60, mirror, caps: [true, false], bands: [[0, 'orange'], [647.5, 'black']], line: 1.2, skin: legSkin, point: (r, u) => legPoint(r, u, (r < 647.4 ? 2 : 1.35) + .7 * Math.sin(r * .62 + 2 * Math.sin(u * 6.283)) * smooth(664, 676, r) - 4 * smooth(687, 693, r)) }); soften(b, g0, LEG, .75)
      tone(b, g0, (p, i) => { const a = i % 60 * Math.PI * 2 / 60, r = 746 - p[1]; return 1 + (.16 * Math.cos(a * 20)) * smooth(668, 660, r) + .16 * Math.sin(r * .62 + 2 * Math.sin(a)) * smooth(664, 676, r) - .12 * smooth(650, 647.5, r) * (r > 647.4) }) }
    // 護膝：整圈包住、往硬殼集中的皺褶、上下鬆緊帶、中間冰藍的硬殼
    b.tag('knee')
    { const g0 = b.p.length / 3, W0 = r => smooth(480, 487, r) * smooth(541, 533, r), wr = (r, u) => .55 * Math.sin((r - 480) * .38 + 2.4 * Math.sin(u * 6.283 + 1)) + .45 * Math.sin((r - 480) * .8 + 1.8 * Math.sin(u * 12.57 + 2)), KP = (r, u, g = 0) => legPoint(r, u, 1.5 + g + (r < 480.6 || r > 540 ? .5 : 0) - .4 * smooth(543, 546, r) + (.7 * wr(r, u) + .9) * W0(r))
      b.loft({ ts: range(474, 546, 1.8), nA: 60, closed: false, mirror, bands: [[0, 'paint']], line: 1.3, skin: legSkin, extra: (r, u) => kneeUV(Math.min(.9995, u), (r - 474) / 72), point: (r, u) => KP(r, u) }); soften(b, g0, p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }, .72)
      rim(b, { edge: u => KP(474, u), out: u => [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], into: () => [0, -1, 0], th: 1, depth: 5, mat: 'black', lining: 'linen2', nA: 48, skin: legSkin(476), mirror, flip: true })
      const surf = (x, r, g) => { const [cx, w, cz, d] = leg(r), q = Math.sqrt(1 - Math.min(.92, Math.abs(x) / (w + 4.5)) ** 2); return [cx + x * (1 + g * .012), Y(r), cz + (d + 3 + g) * q] }, HX = k => [[-6.4, -14.4], [6.4, -14.4], [10.6, -9], [10.8, 3], [6.8, 13.6], [-6.8, 13.6], [-10.8, 3], [-10.6, -9]].map(([x, y]) => [x * k * .84, 509 + y * k * .84]), KS = [['kneeL', 1]]
      plate(b, { pts: HX(1.4), surf, h: 1.8, mat: 'pad2', mirror, skin: KS, line: 1.3, rim: .12, n: 64 }); plate(b, { pts: HX(1.18), surf: (x, r, g) => surf(x, r, g + 1.4), h: 1.7, mat: 'black', mirror, skin: KS, line: .9, rim: .1, n: 64 })
      const g1 = b.p.length / 3; plate(b, { pts: HX(1), surf: (x, r, g) => surf(x, r, g + 2.3), h: 1.9, mat: 'pad', mirror, skin: KS, line: .9, rim: .1, dome: 1.8, n: 64 }); tone(b, g1, p => .8 + .42 * smooth(Y(522), Y(497), p[1]))
      // 玻璃一樣的反光：一大塊斜的亮面、下面一條細光
      const pt = (x, r, g) => surf(x, r, 4.7 + g + 1.6 * (1 - Math.hypot(x / 11, (r - 509) / 15))), gl = (P, w, mt) => { const T0 = table(P.map((q, i) => [i, ...q])), m = P.length - 1; b.strand({ id: 0, mat: mt, mirror, nA: 5, line: 0, calm: .97, skin: () => KS, pts: range(0, m, m / 12).map(i => { const [x, r] = T0(i); return { p: pt(x * .84, 509 + (r - 509) * .84, .1), n: [x * .03, .1, 1], w: .84 * w * Math.sin(Math.PI * lerp(.06, .94, i / m)) ** .6, th: .12, row: 0 } }) }) }
      gl([[-7.4, 501], [-2, 498.4], [4.6, 497.6]], 1.9, 'glass'); gl([[-8, 507], [-2.6, 504], [3, 502.6]], .7, 'glass'); gl([[-4.6, 519.4], [1, 520.4], [6, 518]], .8, 'mintl')
      for (const [x, y] of [[-9.2, 497.4], [9.2, 497.4], [-8.4, 519.2], [8.4, 519.2]]) button(b, { c: surf(x, y, 1.9), n: [x * .05, 0, 1], r: .85, mirror, skin: KS }) }
    b.tag('shoes'); shoe(b, mirror)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
const last = table([[-36, 8.6, 46], [-33, 11.8, 57], [-27, 13.8, 62], [-18, 14.6, 58], [-7, 14.8, 57], [1.1, 15, 60], [7.5, 15.4, 58], [12.8, 15.8, 52], [19.3, 16.4, 45.5], [27.8, 17.6, 38], [38.5, 18.6, 31], [49.2, 18.6, 26.5], [56.7, 15.4, 23], [61.0, 11.6, 19], [64.2, 7.4, 14.5]])
function shoe(b, mirror) {
  const CX = z => 42 + Math.max(0, z) * .06, AK = [['ankleL', 1]]
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 55), n = Math.sign(s) * Math.abs(s) ** lerp(.62, .3, smooth(10, 0, z) * smooth(.3, .8, k)); return [CX(z) + (w + 1.6) * n * (1 - .16 * k), y, z] }
  const gu = b.p.length / 3; b.loft({ ts: range(-36, 64, 2), nA: 44, mirror, caps: [true, true], bands: [[-99, 'paint']], line: 1.3, skin: (z, u, p) => { const k = smooth(50, 70, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt }); soften(b, gu, p => { const z = p[2]; return [Math.sign(p[0]) * (Math.abs(p[0]) - 42) / 14, (p[1] - 14) / 40, z > 20 ? (z - 20) / 40 : z < -14 ? (z + 14) / 20 : 0] }, .7)
  // 鞋底三層：黑色壓條、白色中底（有切面和溝）、黑色大底
  const foot = z => last(clamp(z, -36, 64))[0] + 1.6, arch = z => smooth(-9, -3, z) * smooth(14, 6, z), rise = z => 5 * smooth(36, 64, z) ** 2, big = p => { const x = Math.abs(p[0]) - 42, z = p[2]; return [Math.sign(p[0]) * x * .9, (p[1] - 7) * 1.1, z > 34 ? (z - 34) * .8 : z < -14 ? (z + 14) * .9 : 0] }
  const slab = (h0, h1, g, o = {}) => (z, u) => { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = lerp(h0(z), h1(z), .5 + .5 * Math.sign(c) * Math.abs(c) ** .5), v = (y - h0(z)) / (h1(z) - h0(z)); return [CX(z) + (foot(z) + g + (o.f ? o.f(z, v) : 0)) * Math.sign(s) * Math.abs(s) ** .5, y, z * 1.03] }
  const hi = z => 13 + 5.4 * smooth(4, -28, z) + 1.4 * smooth(30, 52, z) + rise(z) * 1.2, gv = (z, v) => [-27, -18, 20, 29, 38, 47].reduce((q, c) => Math.max(q, Math.exp(-(((z - c - 5 * (v - .5)) / .9) ** 2))), 0), g0 = b.p.length / 3
  b.loft({ ts: range(-37, 65, 1.7), nA: 36, mirror, caps: [true, true], bands: [[-99, 'white']], line: 1.2, skin: sole, point: slab(z => 3 + 4 * arch(z) + rise(z), hi, .9, { f: (z, v) => 1.3 * smooth(1, .7, v) * smooth(-.05, .3, v) - 1.1 * arch(z) * (1 - v) - .7 * gv(z, v) * smooth(.95, .6, v) - 3 * smooth(44, 62, z) * smooth(.6, 0, v) - 1.8 * smooth(.42, .1, v) }) }); soften(b, g0, big, .97); tone(b, g0, p => { const z = p[2] / 1.03, k = (p[1] - 3 - rise(z)) / 11; return .84 + .18 * smooth(.1, .9, k) - .12 * Math.exp(-(((k - .4) / .06) ** 2)) })
  for (const sg of [1, -1]) { cord(b, { mat: 'black', r: 1.05, mirror, line: .8, skin: q => sole(q.p[2]), pts: range(-35, 63, 2).map(z => ({ p: [CX(z) + sg * (foot(z) + .5), hi(z) - .2, z * 1.03], n: [sg, .4, 0], th: .7 })) }); for (const [z0, z1, y0, y1] of [[-28, -6, 10.6, 8.8], [15, 48, 8, 9.2]]) cord(b, { mat: 'gray2', r: .3, mirror, line: 0, nA: 3, skin: q => sole(q.p[2]), pts: range(0, 1, .1).map(t => { const z = lerp(z0, z1, t); return { p: [CX(z) + sg * (foot(z) + 2.1 - 1.1 * arch(z)), lerp(y0, y1, t) + rise(z), z * 1.03], n: [sg, .1, 0], w: .5 * Math.sin(Math.PI * lerp(.08, .92, t)), th: .2 } }) }) }
  cord(b, { mat: 'black', r: 1.05, mirror, line: .8, skin: () => sole(64), pts: range(-1, 1, .1).map(t => ({ p: [CX(64) + t * (foot(63) + .5), hi(64) - .2, 65.4 + 2.2 * Math.cos(t * 1.57)], n: [0, .4, 1], th: .7 })) }); cord(b, { mat: 'black', r: 1.05, mirror, line: .8, skin: () => sole(-36), pts: range(-1, 1, .1).map(t => ({ p: [CX(-36) + t * (foot(-35) + .5), hi(-36) - .2, -37 - 1.6 * Math.cos(t * 1.57)], n: [0, .4, -1], th: .7 })) })
  for (const [z0, z1] of [[-37.6, 66]]) b.loft({ ts: range(z0, z1, 2), nA: 26, mirror, caps: [true, true], bands: [[-99, 'black']], line: .9, skin: sole, point: (z, u) => { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = Math.min(1, (z - z0) / 4 + .72, (z1 - z) / 5 + .7), y = lerp(.3 + .8 * rise(z) + 3.4 * arch(z), 4.3 + rise(z) + 1.2 * smooth(54, 67, z) + 3.8 * arch(z), .5 + .5 * Math.sign(c) * Math.abs(c) ** .4); return [CX(z) + (foot(z) + 2 - 1.2 * arch(z)) * e * Math.sign(s) * Math.abs(s) ** .5, y, z * 1.035] } })
  // 腳踝一圈有厚度的領口
  b.loft({ ts: range(0, 1, .03125), nA: 12, mirror, bands: [[-1, 'white']], line: 1, skin: () => AK, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, f = .5 + .5 * Math.cos(a), R = 2.3 + .5 * (1 - f), rx = 11.6 + R * .8 * Math.cos(c), rz = 15.4 + R * .8 * Math.cos(c); return [40.4 + rx * Math.sin(a), 58.4 + 1.4 * f + 1.4 * Math.cos(2 * a) + R * 1.15 * Math.sin(c), -14.5 + rz * Math.cos(a)] } })
  // 鞋帶：6 排扁帶、鞋孔、蝴蝶結
  const top = z => last(z)[1] + .6, S = (P, k = 1, mat = 'gray') => { const T0 = table(P.map((q, i) => [i, ...q])), m = P.length - 1; b.strand({ id: 0, mat, mirror, nA: 6, line: .8, calm: .3, skin: q => sole(q.p[2]), pts: range(0, m, m / Math.max(6, m * 3)).map(i => { const [x, z, up, w] = T0(i); return { p: [CX(z) + .8 + x, top(z) - x * x * .032 + up, z], n: [x * .03, .8, .6], w: w * k, th: .9 * k ** .5, row: 0 } }) }) }
  for (let i = 0; i < 6; i++) { const z = 12 + i * 4.6, q = 9.5 - .22 * i; for (const s of [1, -1]) { button(b, { c: [CX(z) + .8 + s * q, top(z) - q * q * .032 + .1, z], n: [s * .3, .8, .5], r: 1.6, h: .55, mat: 'tie', rimMat: 'pad2', mirror, skin: sole(z), line: .8 })
      if (i < 5) { const e = 9.5 - .22 * (i + 1), h = s > 0 ? 1.7 : .75; S([[-s * q, z, -.5, .7], [-s * q * .86, z + .25, .75, 1.15], [-s * q * .45, z + 1.4, h * .85, 1.3], [0, z + 2.3, h, 1.35], [s * e * .45, z + 3.2, h * .85, 1.3], [s * e * .86, z + 4.35, .75, 1.15], [s * e, z + 4.6, -.5, .7]], 1, s > 0 ? 'gray' : 'gray2') } } }
  S([[-9.5, 40, -.5, .7], [-7.6, 40.4, .7, 1.2], [0, 41, 1.1, 1.4], [7.6, 40.4, .7, 1.2], [9.5, 40, -.5, .7]].map(([x, z, u, w]) => [x * .9, z - 4.4, u, w]))
  for (const s of [1, -1]) { S([[0, 10 + 1.2, 2.6, .9], [3.8 * s, 10 - .4, 3.6, 1.5], [8 * s, 10 + .6, 3.6, 2], [11.4 * s, 10 + 4.2, 2.9, 2.2], [12 * s, 10 + 8, 2.3, 2.1], [9.2 * s, 10 + 8.8, 1.9, 1.7], [4.8 * s, 10 + 5.2, 2.1, 1.2], [0, 10 + 1.8, 2.4, .9]].map(([x, z, u, w]) => [x * .74, 11.2 + (z - 11.2) * .8, u * .85, w * .86]), 1, 'gray'); S([[0, 10 + 1.4, 2.6, .9], [2.8 * s, 10 + 5, 3, 1.05], [6 * s, 10 + 10.4, 3.1, 1.05], [9.4 * s, 10 + 15 + 2 * s, 2.7, 1.05], [11.2 * s, 10 + 19.6 + 2.4 * s, 1.7, 1.1]].map(([x, z, u, w]) => [x * .74, 11.2 + (z - 11.2) * .72, u * .8, w * .9]), 1, 'gray') }
  { const kp = (t, u, g = 0) => { const a = u * Math.PI * 2, k = Math.sin(Math.PI * lerp(.14, .86, t)) ** .7 + g; return [CX(10) + .8 + .3 + lerp(-2.7, 2.7, t), top(10 + 1.2) + 2.5 + 1.9 * k * Math.cos(a), 10 + 1.4 + 2.2 * k * Math.sin(a)] }; b.loft({ ts: range(0, 1, .1), nA: 18, mirror, flip: true, caps: [true, true], bands: [[-1, 'gray']], line: .9, skin: () => sole(9), point: (t, u) => kp(t, u) }); for (const t of [.34, .66]) cord(b, { mat: 'gray2', r: .24, nA: 4, line: 0, mirror, skin: sole(9), pts: range(-.35, .35, .07).map(u => { const p = kp(t + .08 * Math.sin(u * 4), u, .02), n = kp(t, u, 1); return { p, n: n.map((v, i) => v - p[i]) } }) }) }
  // 鞋舌：冰藍、上面一塊白布標（只有橫條），後面一個提把
  const tg = (t, u, g = 0) => { const a = u * Math.PI * 2, w = 9.4 - 1.2 * t ** 3; return [41.4 + (w + g) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .7, 53 + 16 * t + (1.6 + g) * Math.cos(a) * .6, 8.4 - .4 * t - 3 * t * (1 - t) + (2 + g) * Math.cos(a)] }
  b.loft({ ts: range(0, 1, .1), nA: 20, mirror, flip: true, caps: [true, true], bands: [[-1, 'orange']], line: 1, skin: () => AK, point: (t, u) => tg(t, u) })
  for (const [t0, t1, m, g, w] of [[.86, .885, 'mintl', .3, 6.4]]) b.loft({ ts: [0, 1], nA: 1, mirror, closed: false, flip: true, bands: [[-1, m]], line: 0, skin: () => AK, point: (t, u) => { const q = tg(lerp(t0, t1, t), 0, g); return [41.4 + (u * 2 - 1) * w, q[1], q[2] + .1] } })
  webbing(b, { mat: 'orange', edge: 'orange2', w: 2.4, th: .7, mirror, skin: AK, pts: [[52, -36.6], [58, -37], [64, -37], [68, -35.4], [66, -32.6], [60, -31]].map(([y, z]) => ({ p: [41, y, z], n: [0, .2, -1] })) })
}
