import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { fitAtlas } from './strand.js'
import { torsoUV, shoeUV, shortsRow, legUV, pattern, SIZE, T } from './paint.js'
import { along } from './rig.js'
import { at, FINGERS, fingerAxis } from './hand.js'
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 15.5, 11, 21], [166, 16, 11, 24], [170, 25, 13, 27], [174, 37, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 40, 35.5], [216, 49.5, 48, 35.5], [226, 50, 54, 33], [236, 50, 55, 30], [246, 47.5, 51.5, 28],
  [256, 44.5, 48, 27.5], [266, 42, 46, 28], [278, 40.5, 45, 28.5], [290, 42, 45, 28.5], [300, 46, 46, 27], [310, 49.5, 47, 26.5], [320, 55, 47, 30], [330, 57.5, 47, 34], [340, 61.5, 44, 39], [350, 65, 43, 42.5], [360, 67.5, 41, 44.5], [370, 69.5, 39.5, 44.5], [380, 69, 38, 41], [388, 63, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 33.5, 1, 38], [392, 36, 33, 2, 36], [410, 36, 32.5, 2.5, 34.5], [430, 35, 30, 3, 32.5], [450, 34.5, 27, 3, 29.5], [470, 34, 23.5, 2, 26.5], [490, 33.5, 20.8, 1.5, 23], [510, 32.5, 19, 1.5, 21.5], [530, 33, 18.8, -.5, 21.5], [550, 35.5, 18.8, -7, 21.5], [570, 37, 20, -12.5, 21], [590, 37.5, 20.3, -14, 20.5], [610, 37.5, 17.6, -13.5, 18], [630, 37.5, 14.4, -13, 15.6], [650, 36.5, 11.8, -12.5, 14], [670, 35.5, 10.8, -11.5, 13], [692, 35, 11, -11, 13]])
// arm centre line: [row, x, z, radius across, radius deep]
export const arm = table([[180, 38, -9, 5.4, 9], [187, 47.4, -9, 12.4, 14.6], [197, 54, -9, 15.2, 17], [212, 61, -9.5, 15, 17], [230, 70, -11, 14, 16.5], [250, 80.5, -14, 13, 14.5], [270, 92, -16, 12.6, 13], [290, 104, -15.5, 12.8, 13], [310, 116, -12, 11.8, 12.4], [330, 129.5, -7, 9.8, 11], [345, 139.5, -4, 8.4, 9.8], [358, 147.5, -1, 8, 10]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
export const armSkin = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
export const legSkin = along([[386, 'hips'], [406, 'hipL'], [424, 'thT0L'], [444, 'thT0L'], [466, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
export function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, s = Math.sin(a) * (rx + grow), c = Math.cos(a) * (rz + deep); return [x - dy * s, Y(row) + dx * s, z + c]
}
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, c = Math.cos(a), cap = c > 0 ? 1.5 * Math.exp(-(((row - 526) / 11) ** 2)) * c ** 3 : -.9 * Math.exp(-(((row - 534) / 9) ** 2)) * c * c; return [cx + (w + grow) * Math.sin(a), Y(row), cz + (d + grow) * c + cap] }
const both = f => { f(false); f(true) }
const ball = (p, n) => { const s = Math.sign(p[0]) || 1, q = [(p[0] - s * 38) / 26, (p[1] - Y(212)) / 36, (p[2] + 9) / 22], l = Math.hypot(...q) || 1, k = .85 * smooth(Y(222), Y(204), p[1]) * smooth(26, 40, Math.abs(p[0])), m = q.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
const WO = at(0, 0, 0), WD = (() => { const q = at(1, 0, 0).map((v, i) => v - WO[i]), l = Math.hypot(...q); return q.map(v => v / l) })()
const wrist = (p, n) => { const q = p.map((v, i) => v - WO[i]), t = q[0] * WD[0] + q[1] * WD[1] + q[2] * WD[2], k = .88 * smooth(-62, -34, t) * smooth(24, 6, t); if (k <= 0) return n; const r = q.map((v, i) => v - WD[i] * t), l = Math.hypot(...r) || 1, m = r.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
export const skin = b => { b.den = [.45, .62]; skinMesh(b); b.den = null }
function skinMesh(b) {
  b.tag('base'); const G0 = b.p.length / 3
  both(mirror => {
    b.loft({ raw: true, ts: [180, 183, 187, 192, ...range(197, 242, 3), ...range(250, 350, 10)], nA: 28, mirror, caps: [true, false], bands: [[0, 'skin']], normalFrom: (p, n) => wrist(p, ball(p, n)), skin: armSkin, line: r => smooth(196, 218, r) * smooth(347, 339, r), point: (r, u) => armPoint(r, u, -2.6 * smooth(332, 352, r)) })
    b.loft({ raw: true, ts: [...range(384, 408, 2), ...range(412, 452, 4), ...range(462, 498, 12), ...range(506, 560, 6), ...range(570, 690, 12)], nA: 28, mirror, bands: [[0, 'skin']], skin: legSkin, shade: r => .8 * (1 - smooth(399, 404, r)), point: (r, u) => legPoint(r, u) })
  })
  blush(b, G0, WARM); shineSkin(b)
}
const WARM = [[33, Y(527), 21, 15, .55], [52, Y(191), -4, 17, .3], [94, Y(279), -30, 13, .5], [35, Y(686), -8, 13, .3], [35, Y(404), 26, 20, .22], [82, Y(262), 0, 14, .16]]
const blush = (b, from, L) => { for (let i = from; i < b.p.length / 3; i++) { const x = Math.abs(b.p[i * 3]), y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; let k = 0; for (const [a, c, d, r, w] of L) k = Math.max(k, w * Math.exp(-((x - a) ** 2 + (y - c) ** 2 + (z - d) ** 2) / r ** 2)); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.965, .66, .6][q], k); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.84, .5, .47][q], k) } } }
function shineSkin(b) {
  const put = (mirror, f, w, n, m = 'gloss', skin) => b.strand({ id: 0, mat: m, mirror, nA: 5, line: 0, calm: .9, skin: q => skin(q.row), pts: range(0, 1, 1 / 14).map(t => { const { p, row, k = 1 } = f(t); return { p, n: n(t), w: Math.max(.04, w * k * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) })
  const leg1 = (r0, r1, u0, u1, w, mir, m) => put(mir, t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t); return { p: legPoint(row, u, .12), row } }, w, t => { const a = lerp(u0, u1, t) * 6.283; return [Math.sin(a), .05, Math.cos(a)] }, m, legSkin)
  for (const mir of [false, true]) { const s = mir ? .06 : -.02 // 光從她右前方來
    leg1(412, 470, s, s + .01, 2, mir); leg1(476, 488, s + .012, s + .012, .8, mir); leg1(578, 636, s + .02, s + .02, 1, mir); leg1(642, 652, s + .02, s + .02, .6, mir)
    if (!mir) { leg1(512, 522, -.05, -.045, 1.3, mir); leg1(541, 546, -.085, -.03, .42, mir, 'fold'); leg1(546, 541, .03, .085, .42, mir, 'fold'); leg1(521, 533, .118, .105, .3, mir, 'fold') }
    leg1(531, 534, .43, .57, .4, mir, 'fold')
    put(mir, t => { const row = lerp(187, 197, t); return { p: armPoint(row, .2, .15), row } }, 1.7, () => [.75, .5, .4], 'gloss', armSkin); put(mir, t => { const row = lerp(206, 262, t); return { p: armPoint(row, .12, .12), row } }, .75, () => [.6, .2, .8], 'gloss', armSkin) }
}
const fingerK = (F, s) => { const [, j1, j2] = F.joints; return F.r * (F.thumb ? lerp(.72, 1, smooth(-.35, .02, s)) * lerp(1, .52, Math.max(0, s)) * (1 + .07 * Math.exp(-(((s - j1) / .09) ** 2))) : lerp(1.02, 1.12, smooth(-.3, .06, s)) * lerp(1, .92, smooth(.2, .36, s)) * (1 - .37 * Math.max(0, s)) * (1 + .06 * Math.exp(-(((s - j1) / .06) ** 2)) + .06 * Math.exp(-(((s - j2) / .05) ** 2)))) }
export function hands(b) {
  const palm = table([[-26, 5.6, 6.6, -.4], [-16, 7, 8.2, -.2], [-9, 6.9, 8.4, 0], [0, 6.1, 8.7, .3], [8, 5.7, 10, .8], [17, 5.4, 11.4, 1.1], [25, 4.6, 11.1, .9], [30.5, 3.4, 10.2, .6], [33.5, 1.4, 8.2, .4]])
  both(mirror => {
    const hand = (palmMat, bandsOf) => {
    b.loft({ ts: [...range(-26, 30, 2.8), 31.4, 32.6, 33.5], nA: 26, mirror, caps: [false, true], bands: [[-99, palmMat]], normalFrom: wrist, line: t => .8 * smooth(-15, -8, t) * smooth(33, 29, t), skin: t => { const k = smooth(-9, 3, t); return [['foTw2L', 1 - k], ['handL', k]] }, point: (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) } })
    FINGERS.forEach((F, i) => { const n = j => `f${i}${'abc'[j]}L`, [j0, j1, j2] = F.joints, W = along([[j0 - .12, 'handL'], [j0 + .10, n(0)], [j1 - .09, n(0)], [j1 + .07, n(1)], [j2 - .08, n(1)], [j2 + .06, n(2)]])
      b.loft({ ts: range(F.thumb ? -.35 : -.3, 1, .05), nA: 14, mirror, caps: [false, true], bands: bandsOf(F, i), line: s => .55 * smooth(F.thumb ? .12 : 0, F.thumb ? .4 : .14, s), skin: W, point: (s, u) => { const a = u * Math.PI * 2, e = fingerK(F, s) * Math.sqrt(1 - clamp((s - .8) / .2) ** 2 * .9), [t, x, y] = fingerAxis(F, s); return at(t, x + Math.sin(a) * e, y + Math.cos(a) * e) } })
      { const s0 = F.thumb ? .82 : .85, [t0] = fingerAxis(F, s0), span = F.thumb ? .15 : .12; for (const [ks, kw, m, up, off] of [[1, 1, 'nail', .1, 0], [.62, .16, 'gloss', .17, -.3]]) b.loft({ ts: [0, .5, 1], nA: 20, mirror, bands: [[-1, m]], line: m === 'nail' ? .25 : 0, skin: () => [[n(2), 1]], point: (q, u) => { const a = u * Math.PI * 2, s = s0 + span * ks * (1 - q) * Math.cos(a), e = fingerK(F, s) * Math.sqrt(1 - clamp((s - .8) / .2) ** 2 * .9), h = .92 * (Math.sin(a) * kw * (1 - q) + off), [t, x, y] = fingerAxis(F, s); return at(t, x + e * Math.cos(h) + up, y + e * Math.sin(h)) } }) } })
    }
    b.tag('hand'); const G0 = b.p.length / 3; hand('skin', () => [[-9, 'skin']]); const L = []; for (const F of FINGERS) for (const [s, r, w] of [[.02, 3.1, .5], [F.joints[1], 3, .42], [F.joints[2], 3, .34], [1, 4.4, .55]]) { const [t, x, y] = fingerAxis(F, s), p = at(t, x + (s < .9 ? F.r : 0), y); L.push([...p, r, w]) } blush(b, G0, L)
    // 掌紋三條
    for (const L of [[[4, 3.4], [10, 1.6], [17, 2], [23.6, 5.4]], [[22.6, 4.2], [20.4, .6], [17.4, -3], [15.4, -6]], [[24.6, -7.6], [23.8, -3.4], [26, 1.4], [28.6, 3.6]]]) b.strand({ id: 0, mat: 'fold', mirror, nA: 4, line: 0, calm: .9, skin: () => [['handL', 1]], pts: range(0, 1, 1 / 16).map(q => { const f = q * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)), k = f - i, G = j => L[clamp(j, 0, L.length - 1)], [A, B, C, D] = [G(i - 1), G(i), G(i + 1), G(i + 2)], [t, y] = [0, 1].map(m => .5 * (2 * B[m] + (C[m] - A[m]) * k + (2 * A[m] - 5 * B[m] + 4 * C[m] - D[m]) * k * k + (3 * B[m] - A[m] - 3 * C[m] + D[m]) * k ** 3)), [th, w, s] = palm(t); return { p: at(t, -th * Math.sqrt(Math.max(.05, 1 - ((y - s) / w) ** 2)) - .08, y), n: [-.83, -.55, 0], w: .18 * Math.sin(Math.PI * lerp(.05, .95, q)), th: .08, row: 0 } }) })
    // 手背的筋、指節的短線
    FINGERS.forEach((F, i) => { if (F.thumb) return; for (const [j, w] of [[1, .32], [2, .26]]) { const s = F.joints[j], [t, x, y] = fingerAxis(F, s), r = fingerK(F, s); for (const d of [0]) b.strand({ id: 0, mat: 'fold', mirror, nA: 4, line: 0, calm: .8, skin: () => [[`f${i}${'abc'[j - 1]}L`, .5], [`f${i}${'abc'[j]}L`, .5]], pts: range(-.42, .42, .14).map(k => ({ p: at(t + d, x + r * Math.cos(k * 1.5) + .1, y + r * Math.sin(k * 1.5)), n: [.83, .55, 0], w: w * .4 * (1 - Math.abs(k) * 2), th: .08, row: 0 })) }) } })
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const neckShape = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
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
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under']], skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(15, 37, k * k), lerp(10.5, 18.5, k), lerp(21.5, 30.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(372, 407, 5), nA: 34, mirror, bands: [[0, 'under']], skin: legSkin, point: (r, u) => legPoint(r, u, .9) })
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
export const outfit = b => { b.den = [.385, .54]; outfitMesh(b); b.den = null }
function outfitMesh(b) {
  under(b)
  // 上衣是一整張畫好的布：白底、兩側黑、青綠滾邊，花紋在 paint.js
  b.tag('top')
  const VS = b.p.length / 3; b.loft({ raw: true, ts: [...range(166, 202, 3), ...range(210, 246, 9)], nA: 64, bands: [[0, 'skin']], line: 0, normalFrom: ball, skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), q = 1.5 * smooth(166, 176, r) + .6, [x, z] = section(u, w - q, f - q, k - q, 2.2); return [x, Y(r), z] } }); blush(b, VS, WARM) // 袖洞裡看到的皮膚
  const V0 = b.p.length / 3, I0 = b.ix.length
  b.loft({ raw: true, ts: [...range(168, 204, 2), ...range(209, 239, 5), ...range(247, 300, 8)], nA: 104, closed: false, bands: [[0, 'paint']], skin: torsoSkin, normalFrom: calmN(.78), extra: (r, u) => torsoUV(r, u), point: (r, u) => shirt(r, u) }); armholes(b, V0, I0)
  b.loft({ ts: range(0, 1, .1), nA: 120, closed: false, bands: [[-1, 'paint']], line: t => t > .9 ? 1.3 : 1, skin: (t, u) => hang(lerp(300, hemRow(u), t), u), normalFrom: calmN(.78), extra: (t, u) => torsoUV(lerp(300, 333, t), u), point: (t, u) => shirt(lerp(300, hemRow(u), t), u) })
  // 下襬翻進去的一圈：看得到厚度和灰色的內面
  b.loft({ ts: [0, .12, .3, .6, 1], nA: 96, flip: true, bands: [[-1, 'grey']], line: 0, shade: t => t < .1 ? 0 : 2, skin: (t, u) => hang(lerp(hemRow(u), 312, t), u), point: (t, u) => shirt(lerp(hemRow(u), 312, t), u, -1.9 * smooth(0, .3, t)) })
  const along2 = (L, w, m, { g = 0, th = w * .8, line = .7, end = 0 } = {}) => b.strand({ id: 0, mat: m, nA: 8, line, calm: .25, blunt: true, skin: q => torsoSkin(q.row), pts: L.map(([u, r], i) => ({ p: shirt(r, u, g - end * smooth(.9, 1, i / (L.length - 1))), n: [Math.sin(u * 6.2832) * (1 - .6 * smooth(182, 171, r)), .12 + 1.4 * smooth(184, 170, r), Math.cos(u * 6.2832) * (1 - .6 * smooth(182, 171, r))], w: w * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), th: th * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), row: r })) })
  { const q = s => { const P = pattern(s); return [P.front, P.mid, P.rear].map(L => L[L.length - 1][0]) }, [a, c, d] = q(1), [e, f, h] = q(-1); for (const [m, u0, u1] of [['white', 0, a], ['black', a, c], ['orange', c, d], ['white', d, h], ['orange', h, f], ['black', f, e], ['white', e, 1]]) along2(range(u0, u1, (u1 - u0) / 24).map(u => [u, hemRow(u) - .5]), .75, m, { g: .15 }) }
  for (const s of [1, -1]) { const P = pattern(s)
    along2(P.holeF, .85, 'white', { g: -.5, end: 1.6 }); along2(P.pipe, 1.55, 'orange', { g: .25, th: 1.1, end: 1.5 }); along2(P.holeB, 1.45, 'orange', { g: .1, th: 1.1, end: 1.5 }) // 白色內層、青綠滾邊
    along2(P.pipe.map(([u, r]) => [u, r]), .2, 'tealLine', { g: 1.28, th: .12, line: 0 })
    along2(P.mid.filter(([u, r]) => r > 237 && r < hemRow(u) - .6), .55, 'orange', { g: .3, th: .7 }); along2(P.front.filter(([u, r]) => r < hemRow(u) - .6), .4, 'black', { g: .25, th: .5 }); along2(P.V, .5, 'orange', { g: .3, th: .6 }) }
  // 短褲：腰到褲底一塊、兩條褲管，亮面的彈性布
  b.tag('shorts')
  b.loft({ ts: range(318, 394, 4), nA: 96, closed: false, caps: [false, true], bands: [[0, 'paint']], skin: torsoSkin, normalFrom: calmN(.78), extra: (r, u) => torsoUV(shortsRow(r), u), point: (r, u) => { const [w, f, k] = torso(r), g = lerp(-1, 1.2, smooth(318, 330, r)), [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] } })
  const mid = s => b.strand({ id: 0, mat: 'seam', nA: 5, line: 0, calm: .8, skin: q => torsoSkin(q.row), pts: range(334, 386, 4).map(r => { const [, f, k] = torso(r); return { p: [0, Y(r), s > 0 ? f + 1.3 : -k - 1.3], n: [0, 0, s], w: .4, th: .25, row: r } }) }); mid(1); mid(-1)
  both(mirror => {
    const hem = u => 396 + 3 * Math.cos((u - .75) * Math.PI * 2)
    b.tag('shorts')
    b.loft({ raw: true, ts: range(0, 1, .07), nA: 36, closed: false, mirror, bands: [[-1, 'paint']], extra: (t, u) => legUV(t, u), skin: (t, u) => legSkin(lerp(372, hem(u), t)), point: (t, u) => { const r = lerp(372, hem(u), t), p = legPoint(r, u, lerp(-1.5, 1.35, smooth(0, .55, t)) + (t > .97 ? -.5 : 0)); return [Math.max(.02, p[0]), p[1], p[2]] } })
    b.loft({ ts: [0, .2, .5, 1], nA: 48, mirror, flip: true, bands: [[-1, 'seam']], line: 0, skin: (t, u) => legSkin(hem(u) - 9 * t), point: (t, u) => { const p = legPoint(hem(u) - 9 * t, u, lerp(1.1, .2, smooth(0, .5, t))); return [Math.max(.02, p[0]), p[1], p[2]] } })
    const ring = (d, w, m, g, th = .2) => b.strand({ id: 0, mat: m, mirror, nA: 7, line: th > .3 ? .6 : 0, calm: .5, skin: q => legSkin(q.row), pts: range(.0, 1, .0304).map(u => { const r = hem(u) - d, p = legPoint(r, u, g); return { p: [Math.max(.1, p[0]), p[1], p[2]], n: [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], w, th, row: r } }) }); ring(.5, 1.1, 'black', 1.2, .75); ring(1.2, .2, 'blackHi', 1.98, .1); ring(5.4, .16, 'blackHi', 1.42, .1)
    // 亮面布的反光：胯和褲管取比較外面的那一層，貼著走
    const gloss = (x0, x1, s, r0, r1, w, m, g) => {
      const near = (f, X) => { let q = null; for (let i = 0; i <= 480; i++) { const p = f((s > 0 ? 0 : .5) + s * i / 1920); if (!q || Math.abs(p[0] - X) < Math.abs(q[0] - X)) q = p } return q[2] }
      const N = 40, X = t => lerp(x0, x1, t) + 1.6 * Math.sin(t * 3.14), R = t => lerp(r0, r1, t), Z = range(0, 1, 1 / N).map(t => { const r = R(t), [W, F, K] = torso(r), a = near(u => { const [x, z] = section(u, W + 1.2, F + 1.2, K + 1.2, 2.2); return [x, 0, z] }, X(t)) * s; return r > 372 ? Math.max(r < 394 ? a : -99, near(u => legPoint(r, u, lerp(-1.5, 1.35, smooth(0, .55, (r - 372) / 24))), X(t)) * s) : a })
      const top = Z.map((_, i) => { let m = 0, c = 0; for (let k = -5; k <= 5; k++) { const z = Z[Math.min(N, Math.max(0, i + k))]; m += z; c++ } return Math.max(m / c, Z[i]) })
      b.strand({ id: 0, mat: m, mirror, nA: 7, line: 0, calm: .6, skin: q => q.row < 372 ? torsoSkin(q.row) : legSkin(q.row), pts: top.map((z, i) => { const t = i / N; return { p: [X(t), Y(R(t)), s * (z + g)], n: [.35, 0, s], w: Math.max(.04, w * Math.sin(Math.PI * Math.min(.98, .02 + t * .96)) ** .8), th: .3, row: R(t) } }) }) }
    if (mirror) { gloss(27, 33, 1, 340, 390, 3, 'blackLo', .25); gloss(27.6, 33.2, 1, 346, 386, 1.2, 'blackHi', .4); gloss(27, 29, -1, 356, 390, 2, 'blackLo', .25) } else { gloss(29, 34, 1, 338, 391, 4, 'blackLo', .25); gloss(29.8, 34.2, 1, 343, 388, 1.8, 'blackHi', .4); gloss(27, 30, -1, 354, 391, 2.8, 'blackLo', .25); gloss(27.6, 30, -1, 360, 386, 1.1, 'blackHi', .4) }
    b.tag('shoes'); shoe(b, mirror)
  })
  knee(b); fitAtlas(b)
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
const last = table([[-37, 9, 40], [-34, 12.5, 54], [-28, 14.5, 58], [-18, 15.5, 54], [-7, 15.8, 52], [0, 16, 55], [7, 16.4, 58], [13, 16.8, 53.5], [20, 17.6, 46], [31, 19.2, 36], [44, 19.6, 29.5], [53, 17, 25.5], [58, 13, 21], [61, 8.4, 16]])
function shoe(b, mirror) {
  const V0 = b.p.length / 3
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 46), n = Math.sign(s) * Math.abs(s) ** .62; return [37.5 + w * n * (1 - .34 * k * smooth(-40, -20, z)) + Math.max(0, z) * .06, y, z] }
  b.loft({ ts: range(-37, 61, 2.4), nA: 36, mirror, caps: [true, true], bands: [[-99, 'paint']], skin: sole, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt })
  const base = (z, u, h0, h1, g) => { const [w] = last(clamp(z, -37, 61)), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), toe = 5 * smooth(38, 64, z) ** 2; return [37.5 + (w + g) * Math.sign(s) * Math.abs(s) ** .5 + Math.max(0, z) * .06, lerp(h0, h1, .5 + .5 * Math.sign(c) * Math.abs(c) ** .35) + toe, z * 1.03 + (g > 2.5 ? 1.3 * smooth(50, 61, z) - 1.3 * smooth(-30, -37, z) : 0)] }
  // 青綠鞋底：後跟高、中間薄，鞋頭往上包成一片
  b.loft({ ts: range(-37, 61, 2.6), nA: 26, mirror, caps: [true, true], bands: [[-99, 'white']], line: .9, skin: sole, point: (z, u) => base(z, u, 5, 15.5 + 2 * smooth(-10, -34, z), 2) })
  const up = table([[-37, 13], [-30, 12.6], [-20, 10.6], [-9, 7.6], [10, 6.8], [36, 7], [46, 7.6], [54, 9.6], [61, 12]])
  b.loft({ ts: range(-37, 61, 2), nA: 30, mirror, caps: [true, true], bands: [[-99, 'orange']], line: .9, skin: sole, point: (z, u) => base(z, u, 2.6, up(z)[0] - 1.5 * Math.abs(Math.sin(u * 6.2832)) ** 3 * smooth(46, 56, z), 2.8 + .3 * smooth(46, 58, z)) })
  b.loft({ ts: range(-37, 61, 1.6), nA: 24, mirror, caps: [true, true], bands: [[-99, 'orange']], line: .8, skin: sole, point: (z, u) => base(z, u, .3, 3.6 + .35 * Math.sign(Math.sin(z * .98)), 1.5) }) // 大底的紋
  // 中底兩條線、鞋頭的弧線
  const tail = (L, w, m, th = .12, line = 0) => b.strand({ id: 0, mat: m, mirror, nA: 6, line, calm: .7, skin: q => sole(q.p[2]), pts: L.map(([p, n], i) => ({ p, n, w: w * Math.min(1, 4 * Math.min(i, L.length - 1 - i) / L.length + .15), th, row: 0 })) })
  for (const s of [1, -1]) tail(range(-34, 44, 3).map(z => { const p = base(z, s > 0 ? .25 : .75, 12, 12, 2.15); return [p, [s, 0, 0]] }), .28, 'coatLine')
  const arc = (z0, bend, half, w, m, lift = .18) => tail(range(-half, half, half / 12).map(u => { const z = z0 - bend * (u / half) ** 2, p = pt(z, (u + 1) % 1), q = pt(z, (u + 1.001) % 1), n = [-(q[1] - p[1]), q[0] - p[0], .05]; const l = Math.hypot(...n) * Math.sign(n[1] || 1) || 1; return [p.map((v, i) => v + n[i] / l * lift), n.map(v => v / l)] }), w, m)
  arc(43, 9, .2, .42, 'orange'); arc(47.5, 7, .13, .2, 'coatLine'); arc(51, 6, .1, .2, 'coatLine'); arc(39.6, 8, .2, .16, 'coatLine')
  // 鞋舌：淺灰、厚，上緣翻出來
  b.loft({ ts: range(0, 1, .1), nA: 22, mirror, caps: [true, true], bands: [[-1, 'grey']], line: .9, skin: () => [['footL', 1]], point: (t, u) => { const a = u * Math.PI * 2, w = lerp(9.8, 9.2, t) * (1 - .42 * smooth(.7, 1, t) ** 2); return [37.6 + w * Math.sin(a), 50 + 14.5 * t + 1.6 * Math.cos(a) - .025 * (w * Math.sin(a)) ** 2, 10 + 1.6 * t + 1.5 * t * t - 2.5 * Math.cos(a) * (1 + .3 * t)] } })
  tail(range(-6.4, 6.4, 1.6).map(x => [[37.6 + x, 60.8 - .03 * x * x, 14.9], [0, .2, 1]]), .22, 'coatLine')
  const top = z => last(z)[1] + 1, S = (pts, m = 'lace', w0 = 1) => b.strand({ id: 0, mat: m, mirror, nA: 8, line: .6, calm: .3, skin: q => sole(q.p[2]), pts: pts.map(([x, z, h = 0, w = 1.5]) => ({ p: [38.5 + x + z * .04, top(z) - Math.abs(x) ** 1.6 * .075 + h, z], n: [x * .05, .8, .6], w: w * w0 * 1.16, th: 1, row: 0 })) })
  const sm = L => { const m = L.length - 1; return range(0, 1, 1 / (m * 4)).map(t => { const f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, G = k => { const v = L[clamp(k, 0, m)]; return [v[0], v[1], v[2] ?? 0, v[3] ?? 1.5] }, [a, e, c, d] = [G(i - 1), G(i), G(i + 1), G(i + 2)]; return e.map((_, k) => .5 * (2 * e[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * e[k] + 4 * c[k] - d[k]) * q * q + (3 * e[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }) }
  const Zs = [14.5, 19, 23.5, 28, 32.5]
  Zs.forEach((z, i) => { for (const s of [1, -1]) { const h = (i + (s > 0)) % 2 ? .9 : .2; S(sm([[-9 * s, z - 1.6, -.2], [-4.6 * s, z - .4, h], [0, z + .8, h + .5], [4.6 * s, z + 1.9, h], [9 * s, z + 2.8, -.2]]))
    const [x, y, q] = [38.5 + 9.6 * s + z * .04, top(z) - 9.6 ** 1.6 * .075 + .1, z + (s > 0 ? 2.8 : -1.6) * .4]; b.loft({ ts: range(0, 1, .125), nA: 12, mirror, bands: [[-1, 'metal']], line: .5, skin: () => sole(z), point: (t, u) => { const a = t * 6.2832, c = u * 6.2832, R = 1.15 + .45 * Math.cos(a); return [x + R * Math.sin(c) * .8, y + .5 * Math.sin(a) - s * R * Math.sin(c) * .55, q + R * Math.cos(c)] } }) } })
  // 蝴蝶結：兩個大圈往兩側垂下、兩條帶尾
  for (const s of [1, -1]) { S(sm([[0, 12, 3.4, 1.2], [6 * s, 10.6, 5.4, 1.7], [12 * s, 12, 4.6, 1.9], [15.4 * s, 17.5, 3, 1.9], [12.5 * s, 21.6, 1.8, 1.8], [6.5 * s, 18, 2.4, 1.5], [0, 13, 3.4, 1.1]])); S(sm([[0, 13, 3.6, 1.2], [3.4 * s, 18, 3.4, 1.4], [7.4 * s, 25, 2.4, 1.4], [9 * s, 32, 1.4, 1.3]])); S([[9 * s, 32, 1.4, 1.05], [9.5 * s, 34.6, 1, .95]], 'metal') }
  S(sm([[-2.4, 12, 3.6, 1.9], [0, 12.8, 4.4, 2.3], [2.4, 12, 3.6, 1.9]]))
  // 鞋口：青綠軟墊一圈、後跟拉環
  b.loft({ ts: range(0, 1, .05), nA: 12, mirror, bands: [[-1, 'orange']], line: .8, skin: () => [['footL', 1]], point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 10.5 + 2.3 * Math.cos(c); return [37.2 + R * Math.sin(a), 55.3 + 2.1 * Math.sin(c) + 3.6 * smooth(.2, 1, -Math.cos(a)), -13 + (R + 4.2) * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 1.1)] } })
  b.loft({ ts: range(0, 1, .2), nA: 36, mirror, flip: true, bands: [[-1, 'grey']], line: 0, shade: t => 1.2 * t, skin: () => [['footL', 1]], point: (t, u) => { const a = u * Math.PI * 2, R = lerp(9.6, 8.6, t); return [37.2 + R * Math.sin(a), 56 - 9 * t + 3.6 * smooth(.2, 1, -Math.cos(a)), -13 + (R + 3.6) * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 1.08)] } })
  b.strand({ id: 0, mat: 'orange', mirror, nA: 8, line: .7, calm: .3, blunt: true, skin: () => [['footL', 1]], pts: range(0, 1, .1).map(t => ({ p: [37.2, 40 + 18.5 * t + 2.4 * Math.sin(Math.PI * t) * t, -36.2 - 1.6 * Math.sin(Math.PI * t) ** .8 + 5.4 * t * t], n: [0, .2, -1], w: 2.6, th: .7, row: 0 })) })
  for (let i = V0; i < b.p.length / 3; i++) { const c = mirror ? -36.8 : 36.8; b.p[i * 3] = c + (b.p[i * 3] - c) * 1.2; b.p[i * 3 + 1] *= .97; b.p[i * 3 + 2] = -9 + (b.p[i * 3 + 2] + 9) * 1.17 }
}
