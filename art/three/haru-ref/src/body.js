import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { torsoUV, shoeUV } from './paint.js'
import { along } from './rig.js'
import { at, FINGERS, fingerAxis } from './hand.js'
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 12.4, 8.6, 17], [166, 15, 10, 21], [170, 22.5, 12.6, 26], [174, 35, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 40, 35.5], [216, 49.5, 48, 35.5], [226, 50, 54, 33], [236, 50, 55, 30], [246, 47.5, 51.5, 28],
  [256, 44.5, 48, 27.5], [266, 42, 46, 28], [278, 40.5, 45, 28.5], [290, 42, 45, 28.5], [300, 46, 46, 27], [310, 49.5, 47, 26.5], [320, 55, 47, 30], [330, 57.5, 47, 34], [340, 61.5, 44, 39], [350, 65, 43, 42.5], [360, 67.5, 41, 44.5], [370, 69.5, 39.5, 44.5], [380, 69, 38, 41], [388, 63, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 33.5, 1, 38], [392, 36, 33, 2, 36], [410, 36, 32.5, 2.5, 34.5], [430, 35, 30, 3, 32.5], [450, 34.5, 27, 3, 29.5], [470, 34, 23.5, 2, 26.5], [490, 33.5, 20.8, 1.5, 23], [510, 32.5, 19, 1.5, 21.5], [530, 33, 18.8, -.5, 21.5], [550, 35.5, 18.8, -7, 21.5], [570, 37, 20, -12.5, 21], [590, 37.5, 20.3, -14, 20.5], [610, 37.5, 17.6, -13.5, 18], [630, 37.5, 14.4, -13, 15.6], [650, 36.5, 11.8, -12.5, 14], [670, 35.5, 10.8, -11.5, 13], [692, 35, 11, -11, 13]])
// arm centre line: [row, x, z, radius across, radius deep]
export const arm = table([[180, 42, -9, 5.5, 8.5], [187, 48.5, -9, 11.4, 14.4], [197, 54, -9, 15.2, 17], [212, 61, -9.5, 15, 17], [230, 70, -11, 14, 16.5], [250, 80.5, -14, 13, 14.5], [270, 92, -16, 12.6, 13], [290, 104, -15.5, 12.8, 13], [310, 116, -12, 11.8, 12.4], [330, 129.5, -7, 9.8, 11], [345, 139.5, -4, 8, 9.3], [358, 147.5, -1, 7, 8.7]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
// 肩膀那一塊跟著鎖骨動：舉手時鎖骨會把手臂根部往上帶，身體不跟的話兩邊會分開
const topSkin = (r, u, p) => { const w = .88 * smooth(25 + 10 * smooth(2, -14, p[2]), 47, Math.abs(p[0])) * smooth(226, 192, r), L = torsoSkin(r); return w < .01 ? L : [...L.map(([n, k]) => [n, k * (1 - w)]), [p[0] < 0 ? 'clavicleR' : 'clavicleL', w]] }
export const armSkin = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [206, 'upperArmL'], [232, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
export const legSkin = along([[386, 'hips'], [406, 'hipL'], [432, 'upperLegL'], [508, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 大腿上緣和褲管多跟大腿走一點，後腿往後伸時褲管才會蓋住
const thighSkin = along([[362, 'hips'], [402, 'hipL'], [440, 'upperLegL'], [700, 'upperLegL']]), legTop = r => r < 440 ? thighSkin(r) : legSkin(r)
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 腋下那一側：上端留在身體上，越往手肘越跟手臂走。舉手時中間被拉開成一條斜線，不會整片翻上去變成平的台階
const pitSkin = along([[180, 'chest2'], [196, 'chest2'], [205, 'clavicleL'], [212, 'shoulderL'], [224, 'upperArmL'], [245, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
const blend = (A, B, k) => { const o = {}; for (const [L, w] of [[A, 1 - k], [B, k]]) for (const [n, v] of L) o[n] = (o[n] || 0) + v * w; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4) }
export function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, q = Math.sin(a), pit = Math.max(0, -q), fit = lerp(clamp((x - 48.5) / rx, .3, 1), 1, smooth(224, 240, row)), s = q * (rx + grow) * lerp(1, fit, pit), c = Math.cos(a) * (rz + deep) * (1 - .25 * pit * smooth(234, 208, row)); return [x - dy * s, Y(row) + dx * s, z + c]
}
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2; return [cx + (w + grow) * Math.sin(a), Y(row), cz + (d + grow) * Math.cos(a)] }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base')
  both(mirror => {
    b.loft({ ts: [180, 183, 187, 192, ...range(197, 350, 6)], nA: 26, mirror, caps: [true, false], bands: [[0, 'skin']], shade: (r, u) => -.6 * smooth(250, 226, r) * smooth(.1, -.6, Math.sin(u * Math.PI * 2)), skin: (r, u) => { const q = Math.sin(u * Math.PI * 2), k = smooth(.15, -.75, q); return k < .01 ? armSkin(r + 11 * Math.max(0, q) * smooth(208, 192, r)) : blend(armSkin(r), pitSkin(r), k) }, line: (r, u) => Math.max(smooth(196, 218, r), smooth(182, 190, r) * smooth(.25, .75, Math.sin(u * Math.PI * 2))), point: (r, u) => armPoint(r, u) })
    // 肩頭：關節上的一顆圓球，手放下時藏在手臂裡，舉高時補上手臂和身體之間
    b.loft({ ts: range(0, 1, .0625), nA: 24, mirror, caps: [true, true], bands: [[-1, 'skin']], line: .6, skin: () => [['clavicleL', .35], ['shoulderL', .65]], point: (t, u) => { const a = Math.PI * lerp(.03, .97, t), q = Math.sin(a), e = u * Math.PI * 2; return [51 + 11 * q * Math.sin(e), Y(193.5) + 11 * Math.cos(a), -9 + 12 * q * Math.cos(e)] } })
    b.loft({ ts: range(384, 690, 6), nA: 34, mirror, bands: [[0, 'skin']], skin: legTop, shade: r => .8 * (1 - smooth(399, 404, r)), point: (r, u) => legPoint(r, u, -5 * (1 - smooth(386, 396, r))) })
  })
}
export function hands(b) {
  const palm = table([[-9, 7, 8.5, 0], [0, 6.3, 8.7, .3], [8, 5.6, 10, .8], [18, 5.4, 12, 1.2], [27, 4.6, 11.8, 1], [33, 3.4, 11, .6]])
  both(mirror => {
    const hand = (palmMat, bandsOf) => {
    b.loft({ ts: range(-9, 33, 3.5), nA: 18, mirror, caps: [false, true], bands: [[-99, palmMat]], line: t => .8 * smooth(-7, 3, t), skin: t => { const k = smooth(-9, 3, t); return [['foTw2L', 1 - k], ['handL', k]] }, point: (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) } })
    FINGERS.forEach((F, i) => { const n = j => `f${i}${'abc'[j]}L`, [j0, j1, j2] = F.joints, W = along([[j0 - .12, 'handL'], [j0 + .10, n(0)], [j1 - .09, n(0)], [j1 + .07, n(1)], [j2 - .08, n(1)], [j2 + .06, n(2)]])
      b.loft({ ts: range(0, 1, .05), nA: 12, mirror, caps: [false, true], bands: bandsOf(F, i), line: .55, skin: W, point: (s, u) => { const a = u * Math.PI * 2, k = F.thumb ? lerp(1, .6, s) : (s < .33 ? 1.14 : 1) * (1 - .24 * s) * (1 + .05 * Math.exp(-(((s - j1) / .06) ** 2)) + .05 * Math.exp(-(((s - j2) / .05) ** 2))), e = F.r * k * Math.sqrt(1 - clamp((s - .84) / .16) ** 2 * .88), [t, x, y] = fingerAxis(F, s); return at(t, x + Math.sin(a) * e, y + Math.cos(a) * e) } })
      if (!F.thumb || true) { const [t, x, y] = fingerAxis(F, .93), r = F.r * .62; b.loft({ ts: [0, .5, 1], nA: 10, mirror, bands: [[-1, 'nail']], line: .25, skin: () => [[n(2), 1]], point: (q, u) => { const a = u * Math.PI * 2, k = 1 - q; return at(t + Math.cos(a) * r * 1.25 * k, x + r * 1.02 - .5 * k * k * Math.abs(Math.sin(a)) - .25 * k, y + Math.sin(a) * r * k) } }) } })
    }
    b.tag('hand'); hand('skin', () => [[-9, 'skin']])
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const neckShape = table([[114, 12.2, 1.5, 17.5], [124, 12.2, 3.6, 17.6], [134, 12.1, 5.6, 17], [143, 11.9, 7, 16.4], [152, 11.9, 7.7, 16.4], [162, 12.2, 8.2, 17.2], [176, 15, 10, 22]])
const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
export function neck(b) {
  b.tag('base')
  b.loft({ ts: range(114, 176, 2), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(157.5 + 2 * c, 155 + 2 * c, r) }, point: neckPoint })
  both(mirror => { // the long neck muscle from behind the ear to the pit of the throat
    b.strand({ id: 0, mat: 'fold', mirror, nA: 5, line: 0, calm: .9, skin: q => torsoSkin(q.row), pts: range(0, 1, .08).map(t => { const r = lerp(134, 163, t), u = lerp(58, 20, t ** .9) / 360, p = neckPoint(r, u, .12); return { p, n: [p[0], 0, p[2] + 6], w: .42 * Math.sin(Math.PI * lerp(.06, .94, t)), th: .14, row: r } }) }) })
  b.tag('top')
  // turned-over edge of the collar: thickness, lining, and one row of stitching
  const edge = (t, u) => { const [g, r] = table([[0, .3, 158], [.25, .75, 155], [.45, .35, 153.1], [.6, -.9, 152.7], [.75, -1.9, 154.4], [1, -2.2, 168]])(t), [x, z] = section(u, 13.6 + g, 9.7 + g, 18.4 + g); return [x, Y(r + 4.6 + 1.5 * Math.cos(u * Math.PI * 2)), z] }
  b.loft({ ts: range(0, 1, .05), nA: 44, flip: true, bands: [[-1, 'black']], line: t => t < .7 ? 1 : 0, shade: t => t > .72 ? 2 : 0, skin: (t, u, p) => torsoSkin(746 - p[1]), point: edge })
  b.loft({ ts: [0, .5, 1], nA: 44, bands: [[-1, 'seam']], line: 0, skin: () => torsoSkin(160), point: (t, u) => { const [x, z] = section(u, 13.85, 9.95, 18.65); return [x, Y(165 + 1.5 * Math.cos(u * Math.PI * 2) + t * .7), z] } })
}
// 素體：衣服底下的身體，穿著貼身衣物。衣服穿上時這幾塊會收起來（geo.js 的 COVER）
const footTable = table([[-31, 5, 14], [-28, 8.5, 34], [-23, 10.4, 54], [-14, 11.4, 64], [-4, 11.8, 65], [3, 12.2, 58], [10, 12.8, 47], [20, 14, 34], [32, 15.4, 24], [43, 15, 17.5], [51, 12, 13], [57, 5.5, 8]])
export function under(b) {
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'under.top'], [332, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [288, 'skin'], [345, 'under']], skin: topSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - .5, f - .5, k - .5, 2.2); return [x, Y(r), z] } })
  b.tag('under.top'); b.loft({ ts: range(160, 180, 2), nA: 44, bands: [[0, 'skin']], line: 0, skin: topSkin, point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(12, 37, k * k), lerp(8, 18.5, k), lerp(17, 30.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(372, 407, 5), nA: 34, mirror, bands: [[0, 'under']], skin: thighSkin, point: (r, u) => legPoint(r, u, .9) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 4), nA: 24, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [36 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
export function outfit(b) {
  under(b)
  // sports top and shorts: one painted surface
  b.loft({ ts: range(168, 394, 4), nA: 72, tags: [[0, 'top'], [332, 'shorts']], closed: false, caps: [false, true], bands: [[0, 'paint']], skin: topSkin, extra: (r, u) => torsoUV(r, u), point: (r, u) => { const [w, f, k] = torso(r), g = r > 332 ? 1.2 : 0, [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] } })
  b.tag('top')
  b.loft({ ts: range(160, 178, 3), nA: 34, bands: [[0, 'black']], skin: topSkin, shade: r => .35 * (1 - smooth(160, 168, r)), point: (r, u) => { const k = smooth(164, 176, r), [x, z] = section(u, lerp(13.6, 23, k * k), lerp(9.7, 15.5, k), lerp(18.4, 29, k)); return [x, Y(r + (r < 162 ? 1.5 * Math.cos(u * Math.PI * 2) : 0)), z] } })
  // belt with orange loops and a buckle
  b.tag('belt')
  const belt = (r, u, g) => { const [w, f, k] = torso(r + 3 * Math.cos(u * Math.PI * 2)), [x, z] = section(u, w + 2.2 + g, f + 2 + g, k + 2.2 + g, 2.25); return [x, Y(r) - 3 * Math.cos(u * Math.PI * 2) + (r - 322) * -.02, z] }
  b.loft({ ts: range(313, 332, 3), nA: 60, caps: [false, false], bands: [[0, 'pad']], skin: torsoSkin, point: (r, u) => belt(r, u, 0) })
  for (const [r0, h, m] of [[313.4, 1, 'black'], [330, 1.4, 'black']]) b.loft({ ts: [r0, r0 + h / 2, r0 + h], nA: 60, bands: [[0, m]], line: 0, skin: torsoSkin, point: (r, u) => belt(r, u, .35) })
  for (const c of [.078, -.078, .245, -.245, .41, -.41]) b.loft({ ts: range(313, 332, 3.8), nA: 5, closed: false, bands: [[0, Math.abs(c) > .3 ? 'black' : 'orange']], line: .6, skin: torsoSkin, point: (r, u) => belt(r, c + (u - .5) * .034, 1.3) })
  b.loft({ ts: range(312, 334, 3), nA: 14, closed: false, bands: [[0, 'black']], line: .8, skin: torsoSkin, point: (r, u) => belt(r, (u - .5) * .104, 2.6) })
  // 筆畫：[左上 u, 左下 u, 上, 下]
  for (const [u0, u1, r0, r1] of [[-.040, -.040, 316, 330], [-.038, -.026, 316, 330], [-.024, -.024, 316, 330], [-.011, -.011, 316, 330], [.003, .003, 316, 330], [.014, .014, 317, 322], [.009, .015, 324, 330], [.028, .028, 316, 330]]) b.loft({ ts: range(r0, r1, (r1 - r0) / 4), nA: 4, closed: false, bands: [[0, 'white']], line: 0, skin: torsoSkin, point: (r, u) => belt(r, lerp(u0, u1, (r - r0) / (r1 - r0)) + (u - .5) * .0052, 3.3) })
  for (const r0 of [316, 322]) b.loft({ ts: [r0, r0 + 1, r0 + 2], nA: 5, closed: false, bands: [[0, 'white']], line: 0, skin: torsoSkin, point: (r, u) => belt(r, .009 + (u - .5) * .014, 3.3) })
  both(mirror => {
    // short legs of the shorts with orange piping
    const hem = u => 397 + 3 * Math.cos((u - .75) * Math.PI * 2)
    b.tag('shorts')
    b.loft({ ts: range(0, 1, .1), nA: 34, mirror, bands: [[-1, 'black']], skin: (t, u) => thighSkin(lerp(368, hem(u), t)), point: (t, u) => { const r = lerp(368, hem(u), t), q = legPoint(r, u, 2 + .8 * t), m = smooth(370, 394, r), [w, f, k] = torso(Math.min(r, 379)), x = Math.min(q[0], lerp(w + .6, q[0], m)), c = Math.max(0, 1 - Math.min(1, Math.abs(x) / (w + 1.2)) ** 2.2) ** (1 / 2.2), lim = (q[2] > 0 ? f + .6 : k + .6) * c; return [x, q[1], Math.sign(q[2]) * Math.min(Math.abs(q[2]), lerp(lim, Math.abs(q[2]), m))] } })
    const side = r => r < 384 ? (() => { const [w, f, k] = torso(r), [x, z] = section(.245, w + 1.8, f + 1.8, k + 1.8, 2.2); return [x, Y(r), z] })() : legPoint(r, .25, 3.4)
    if (!mirror) b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .7, calm: .8, skin: q => q.row < 384 ? torsoSkin(q.row) : thighSkin(q.row), pts: range(334, 392, 4).map(r => ({ p: side(r), n: [1, 0, .15], w: lerp(5, 2.2, smooth(336, 388, r)), th: .7, row: r })) })
    if (mirror) { const K = table([[0, .078, 345, 2.6], [1, .096, 343, 3.6], [2, .118, 344, 3.8], [3, .140, 349, 4], [4, .158, 356, 4], [5, .168, 364, 3.6], [6, .170, 372, 2.8], [7, .162, 380, .4]])
      b.strand({ id: 0, mat: 'orange', mirror, nA: 8, line: .6, calm: .8, skin: q => torsoSkin(q.row), pts: range(0, 7, .2).map(t => { const [u, r, w0] = K(t), [w, f, k] = torso(r), [x, z] = section(u, w + 1.6, f + 1.6, k + 1.6, 2.2); return { p: [x, Y(r), z], n: [Math.sin(u * 6.28), 0, Math.cos(u * 6.28)], w: w0, th: .6, row: r } }) }) }
    // knee pads: sleeve, orange edge, moulded shield
    b.tag('knee')
    b.loft({ ts: range(496, 566, 4), nA: 34, mirror, bands: [[0, 'black'], [560, 'orange']], skin: legSkin, point: (r, u) => legPoint(r, u, 1.9 + .5 * Math.sin(r * .5 + 3 * Math.sin(u * 6.28)) * smooth(.25, .5, Math.abs(u - .5) < .3 ? .5 : 0)) })
    const shield = (t, u, k) => { const a = u * Math.PI * 2, r = 529 - 26 * k * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .55 * (1 - t), x = 17 * k * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .6 * (1 - t) * (1 - .12 * (r - 530) / 21), [cx, w, cz, d] = leg(r), q = Math.sqrt(1 - Math.min(.9, Math.abs(x) / (w + 4)) ** 2); return [cx + x, Y(r), cz + (d + 1.5 + (k === 1 ? 5 : 6.6) * Math.min(1, t * 5)) * q] }
    for (const [k, m] of [[1, 'black'], [.84, 'pad']]) b.loft({ ts: [0, .1, .2, .45, .75, 1], nA: 24, mirror, bands: [[-1, m]], line: .7, skin: (t, u, p) => legSkin(746 - p[1]), point: (t, u) => shield(t, u, k) })
    b.tag('shoes'); shoe(b, mirror)
  })
  // thigh strap, her left leg only
  b.tag('strap')
  const strap = (r, u, g) => { const p = legPoint(r, u, 1.6 + g); p[1] += 2.5 * Math.sin(u * Math.PI * 2); return p }
  b.loft({ ts: range(437, 450, 3), nA: 34, bands: [[0, 'black']], skin: legSkin, point: (r, u) => strap(r, u, 0) }); b.loft({ ts: range(436, 451, 3), nA: 8, closed: false, bands: [[0, 'orange']], line: .7, skin: legSkin, point: (r, u) => strap(r, .015 + .1 * u, 1) })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
const last = table([[-37, 9, 34], [-34, 12.5, 50], [-28, 14.5, 56], [-18, 15.5, 54], [-7, 15.8, 52], [0, 16, 56], [7, 16.4, 60], [13, 16.8, 55], [20, 17.6, 47], [31, 19.6, 35], [44, 19.8, 28.5], [53, 16.5, 24.5], [58, 12.5, 20], [61, 8, 15]])
function shoe(b, mirror) {
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 46), n = Math.sign(s) * Math.abs(s) ** .62; return [37.5 + w * n * (1 - .34 * k * smooth(-40, -20, z)) + Math.max(0, z) * .06, y, z] }
  b.loft({ ts: range(-37, 61, 3.2), nA: 30, mirror, caps: [true, true], bands: [[-99, 'paint']], skin: sole, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt })
  const base = (z, u, h0, h1, g) => { const [w] = last(clamp(z, -37, 61)), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), toe = 5 * smooth(38, 64, z) ** 2; return [37.5 + (w + g) * Math.sign(s) * Math.abs(s) ** .5 + Math.max(0, z) * .06, lerp(h0, h1, .5 + .5 * Math.sign(c) * Math.abs(c) ** .35) + toe, z * 1.03] }
  b.loft({ ts: range(-37, 61, 4), nA: 22, mirror, caps: [true, true], bands: [[-99, 'white']], line: .8, skin: sole, point: (z, u) => base(z, u, 3, 13 + 2 * smooth(0, -30, z), 2.4) })
  b.loft({ ts: range(-37, 61, 4), nA: 18, mirror, caps: [true, true], bands: [[-99, 'black']], line: .8, skin: sole, point: (z, u) => base(z, u, .3, 4.6, 2.8) })
  const top = z => last(z)[1] + .6, S = pts => b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .5, calm: .3, skin: q => sole(q.p[2]), pts: pts.map(([x, z, up = 0, w = 1.7]) => ({ p: [38.5 + x + z * .04, top(z) - Math.abs(x) * .22 + up, z], n: [0, .8, .6], w, th: 1.1, row: 0 })) })
  for (const z of [16, 22, 28, 34]) for (const s of [1, -1]) S([[-8 * s, z - 2], [-4 * s, z], [0, z + 1.5, .8], [4 * s, z + 3], [8 * s, z + 4]])
  for (const s of [1, -1]) { S([[0, 13, 1.5, 1.4], [5 * s, 12, 4, 1.8], [10 * s, 13, 3, 1.8], [11 * s, 17, 0, 1.6], [6 * s, 17, 1, 1.4], [0, 14, 1.8, 1.2]]); S([[0, 14, 2, 1.4], [4 * s, 19, 2, 1.4], [8 * s, 25, 1.5, 1.4], [10 * s, 30, 1, 1.2]]) }
  b.loft({ ts: range(0, 1, .2), nA: 10, mirror, caps: [true, true], bands: [[-1, 'black']], line: .8, skin: () => [['footL', 1]], point: (t, u) => { const a = u * Math.PI * 2; return [37 + (8.5 - 1.5 * t) * Math.sin(a), 53 + 13 * t + 1.6 * Math.cos(a), 7 + 2 * t - 2 * Math.cos(a)] } }) // tongue
  b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .5, skin: () => [['footL', 1]], pts: [[52, -33], [60, -35.5], [63, -38.5], [58, -40], [48, -38.5]].map(([y, z]) => ({ p: [36.5, y, z], n: [0, 0, -1], w: 3, th: 1, row: 0 })) })
}
