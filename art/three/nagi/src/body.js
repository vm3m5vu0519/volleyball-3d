import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { holeU, inHole, HOLE_END, torsoUV, shoeUV, shortsUV, kneeUV, shortsHem, TIGHT } from './paint.js'
import { along } from './rig.js'
import { at, FINGERS, fingerAxis } from './hand.js'
import { soften, egg, tint, seam } from './cloth.js'
const EG = egg([0, Y(226), 0], [46, 78, 33]), CHEST = p => { const q = EG(p), l = Math.hypot(...q) || 1, e = q.map(v => v / l), y = 746 - p[1]; if (p[2] < 0) e[0] += .42 - .16 * smooth(190, 320, y); return e }, offLeg = p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 14, 10.5, 19], [166, 22, 11, 22], [170, 32.5, 12.5, 25], [174, 37.2, 15, 26.5], [178, 39.4, 18, 28], [186, 41.3, 22.5, 29], [196, 41.5, 28.5, 30], [206, 41.5, 36.5, 31], [216, 42, 43.5, 31], [226, 42.5, 47.5, 29.5], [236, 42.5, 47.5, 27.5], [246, 40, 44, 25.4],
  [256, 36.6, 39.4, 24.2], [266, 33.6, 36.4, 23.4], [276, 32.2, 35, 23.4], [286, 33.8, 35.4, 24.4], [296, 38.4, 36.8, 26.4], [306, 44, 38.6, 29.4], [316, 48.5, 39.5, 32.5], [326, 51, 39, 35.5], [336, 53.5, 37.5, 37.5], [346, 55, 36, 38.5], [356, 55.5, 34.5, 38], [364, 54.5, 33, 36], [370, 50, 29.5, 32], [376, 40, 23, 25]])
// [列, 中心 x, 半寬, 中心 z, 半深]
export const leg = table([[360, 29, 28.8, 1, 33.7], [376, 29.5, 27.5, 1.5, 31.7], [400, 30, 26.1, 2, 29.2], [420, 29.5, 24.0, 2, 26.8], [440, 28.8, 21.8, 2, 24.2], [460, 28, 19.5, 1.5, 22.2], [480, 27, 17.8, 1, 20.2], [500, 26.5, 16.7, 0.5, 18.8], [515, 26.8, 16.3, -1, 18.5], [530, 28.5, 16.3, -5, 18.4], [550, 32.5, 18.4, -10.5, 19.8], [570, 35.5, 19.4, -14, 20.2], [590, 37.4, 18.7, -15.8, 19.4], [610, 38.2, 16.1, -15, 16.2], [630, 38.6, 12.12, -14.5, 13.7], [650, 38.4, 8.88, -13.5, 11.1], [670, 38.4, 8.4, -13, 10.6], [692, 38.4, 8.8, -12.5, 10.8]])
// 手臂中心線：[列, x, z, 半寬, 半深]
export const arm = table([[171, 33, -7.5, 6.5, 8.5], [177, 38.6, -8.2, 9.8, 11.4], [185, 43.4, -9, 11.6, 13], [195.4, 47.7, -9, 12, 13.6], [211.6, 54.7, -9.5, 11.5, 13], [231.0, 63.9, -11, 10.8, 12.2], [252.6, 75.2, -14, 10, 11], [273.2, 87.1, -16, 9.8, 10.2], [294.8, 100.1, -15.5, 9.8, 10.2], [316.4, 113.0, -12, 9.2, 9.8], [338.0, 126.5, -7, 8, 9], [354.2, 137.3, -4, 7, 8.4], [368.2, 146.0, -1, 6.8, 8.6]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
export const armSkin = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
export const legSkin = along([[384, 'hips'], [412, 'hipL'], [440, 'thT0L'], [446, 'thT0L'], [461, 'thT1L'], [473, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 褲口那一圈：後面多跟一點骨盆。短褲和露出來的大腿用同一組，兩者才不會錯開
const thighSkin = (r, v) => { const L = legSkin(r), h = .16 * smooth(.4, -.6, Math.sin(v * Math.PI * 2)) * smooth(378, 396, r) * smooth(462, 418, r); if (h < .002) return L; const o = { hips: h }; for (const [n, w] of L) o[n] = (o[n] || 0) + w * (1 - h); return Object.entries(o) }
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
export function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, rx, rz] = arm(row), x0 = arm(row - 3)[0], x1 = arm(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * Math.PI * 2, s = Math.sin(a) * (rx + grow), c = Math.cos(a) * (rz + deep); return [x - dy * s, Y(row) + dx * s, z + c]
}
// 前臂和手掌是同一張面：318～350 列之間，從手臂的圓慢慢變成手掌的扁
const palm = table([[-48, 8, 9, 0], [-20, 7.2, 8.6, -.2], [-12, 6.8, 8.1, -.1], [-6, 6.5, 8.2, 0], [0, 6.3, 8.6, .1], [8, 6.1, 9.9, .5], [18, 5.5, 11.4, .9], [24, 4.8, 11.9, .75], [28, 3.9, 11.4, .6], [31.5, 2.7, 10.2, .4], [33.5, 1.2, 8.4, .3]]), web = t => 4.4 * smooth(-6, 11, t) * smooth(28, 16, t), WR = 360.6, tOf = q => (q - WR) / .845, PALM_END = WR + 33.5 * .845
const palmPt = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2, c = Math.cos(a), q = smooth(.1, 1, c); const sn = Math.sin(a), sq = Math.sign(sn) * Math.abs(sn) ** lerp(1, .62, smooth(6, 24, t)); return at(t, sq * th * (1 + .2 * smooth(26, 12, t) * smooth(0, 9, t) * smooth(.2, .8, c) * (Math.sin(a) < 0 ? 1 : .2)) - 1.8 * q * web(t) / 4.6, c * w + s + web(t) * q) }
const foreArm = (q, u) => { const k = smooth(316, 350, q); if (k <= 0) return armPoint(q, u); const h = palmPt(tOf(q), u); if (k >= 1) return h; const p = armPoint(Math.min(q, 368), u); return p.map((v, i) => lerp(v, h[i], k)) }
const handSkin = q => { const k = smooth(340, 364, q); return k <= 0 ? armSkin(q) : k >= 1 ? [['handL', 1]] : [['foTw2L', 1 - k], ['handL', k]] }
// 肩膀：手臂和身體往同一顆球借法線，接縫的明暗才會連著
const shoulder = (b, g0) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], s = Math.sign(p[0]) || 1, y = 746 - p[1], x = Math.abs(p[0]), k = .92 * smooth(24, 34, x) * smooth(216, 194, y); if (k <= 0 || x > 66) continue; const d = [s * (x - 36), (p[1] - Y(200)) * .9, p[2] + 7], l = Math.hypot(...d) || 1, n = d.map((v, m) => v / l * k + b.n[i * 3 + m] * (1 - k)), h = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / h } }
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2; return [cx + (w + grow) * Math.sin(a), Y(row), cz + (d + grow) * Math.cos(a)] }
// 皮膚加一點粉紅：L＝[x, 列, z, 半徑, 濃淡]；濃淡是負的＝亮光
const flush = (b, g0, L) => { for (let i = g0; i < b.p.length / 3; i++) { if (b.c[i * 3] < .5) continue; const p = [Math.abs(b.p[i * 3]), 746 - b.p[i * 3 + 1], b.p[i * 3 + 2]]; for (const [x, r, z, R, k, ky = 1] of L) { const e = Math.exp(-((p[0] - x) ** 2 + ((p[1] - r) / ky) ** 2 + (p[2] - z) ** 2) / R ** 2) * Math.abs(k); if (e < .01) continue; const c = k > 0 ? [.965, .70, .66] : [1, .985, .97], d = k > 0 ? [.86, .57, .54] : [.95, .80, .75]; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q], e) } } } }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base'); const g0 = b.p.length / 3
  both(mirror => {
    const a0 = b.p.length / 3; b.loft({ ts: [171, 173, 175, 177.5, 180, 183, 186.5, 190.5, ...range(196, 306, 7.8), 316, ...range(321, 341, 5), ...range(345, PALM_END, 2.7)], nA: 28, mirror, caps: [true, true], bands: [[0, 'skin'], [340, 'black']], skin: handSkin, line: q => 1.15 * smooth(173, 184, q), point: foreArm }); shoulder(b, a0)
    // 指根、虎口、掌根、掌心帶粉紅
    { const A = at(30, 5, 0), wr = at(12, -4, 9), pm = at(14, -6, -1); tint(b, a0, [247, 186, 174], p => { const q = [Math.abs(p[0]), p[1], p[2]], d = (a, R) => Math.exp(-(((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2) / R ** 2)); return .42 * d(A, 9) + .24 * Math.exp(-(((q[0] - wr[0]) ** 2 + (q[1] - wr[1]) ** 2 + (q[2] - wr[2]) ** 2) / 60)) + .5 * Math.exp(-(((q[0] - pm[0]) ** 2 + (q[1] - pm[1]) ** 2) / 70 + (q[2] - pm[2]) ** 2 / 90)) }, [216, 148, 138]) }
    const lr = (r, u) => r + (shortsHem((u + .25) % 1) - 374.5) * smooth(492, 386, r)
    const T0 = 374.5, T1 = T0 + TIGHT; b.loft({ ts: [358, 364, 370, T0, 378, ...range(382, 462, 5), ...range(470, 690, 8).filter(r => Math.abs(r - T1) > 7 || r > T1 + 7), T1, T1 + 2, T1 + 5].sort((a, b) => a - b), nA: 36, mirror, bands: [[0, 'black'], [T1, 'skin']], skin: (r, u) => thighSkin(lr(r, u), (u + .25) % 1), shade: r => r < T1 ? 0 : .9 * (1 - smooth(T1, T1 + 3, r)), point: (r, u) => legPoint(lr(r, u), u, .5 * smooth(T1 + .1, T1, r) - 5 * smooth(377, 362, r)) })
    b.loft({ ts: [0, .3, .7, 1], nA: 36, mirror, bands: [[-1, 'black']], line: t => t > .2 && t < .8 ? .8 : 0, skin: (t, u) => thighSkin(lr(T1 - 1.6 + 1.7 * t, u), (u + .25) % 1), point: (t, u) => legPoint(lr(T1 - 1.6 + 1.7 * t, u), u, .45 + .7 * Math.sin(Math.PI * t)) }) // 內搭褲下緣
  })
  flush(b, g0, [[54, 187, -2, 15, .34], [101, 292, -26, 12, .42], [97, 296, -5, 9, .16], [29, 566, 6, 17, .30, 1.3], [27, 480, 18, 15, .22], [33, 498, -20, 13, .28], [38, 668, -4, 11, .26], [24, 408, 30, 7, -.8, 4.4], [30, 602, 2, 5, -.5, 5]])
}
export function hands(b) {
  const thumbR = table([[0, .7], [.08, 1.3], [.2, 1.52], [.34, 1.2], [.48, 1], [.6, 1], [.72, 1.04], [.84, .9], [1, .62]]), fr = (F, s, j1, j2) => F.thumb ? thumbR(s)[0] : lerp(.5, 1.06, smooth(-.16, .1, s)) * (1 - .1 * smooth(.14, .42, s)) * (1 - .36 * clamp(s)) * (1 + .09 * Math.exp(-(((s - j1) / .07) ** 2)) + .07 * Math.exp(-(((s - j2) / .05) ** 2)))
  both(mirror => {
    const hand = (palmMat, bandsOf) => {
    FINGERS.forEach((F, i) => { const n = j => `f${i}${'abc'[j]}L`, [j0, j1, j2] = F.joints, W = along([[j0 - .12, 'handL'], [j0 + .10, n(0)], [j1 - .09, n(0)], [j1 + .07, n(1)], [j2 - .08, n(1)], [j2 + .06, n(2)]]), R = s => F.r * fr(F, s, j1, j2) * Math.sqrt(1 - clamp((s - .84) / .16) ** 2 * .88)
      const gf = b.p.length / 3, NF = 16
      const S0 = F.thumb ? 0 : -.16; b.loft({ ts: range(S0, 1, (1 - S0) / 30), nA: NF, mirror, caps: [false, true], bands: bandsOf(F, i), line: s => 1.1 * (F.thumb ? smooth(.0, .1, s) : smooth(.02, .2, s)), skin: W, point: (s, u) => { const a = u * Math.PI * 2, e = R(s), [t, x, y] = fingerAxis(F, s); return at(t, x + Math.sin(a) * e * (F.thumb ? .92 : 1), y + Math.cos(a) * e * (F.thumb ? 1 : 1 + .2 * smooth(.36, .2, s) * smooth(-.02, .12, s))) } })
      tint(b, gf, [246, 180, 168], (p, i) => { const s = S0 + Math.floor(i / NF) * (1 - S0) / 30; return .38 * smooth(.5, .06, s) * (F.thumb ? .5 : 1) * (Math.sin((i % NF) / NF * Math.PI * 2) < -.2 ? .1 : 1) + .4 * smooth(.66, 1, s) + .24 * Math.exp(-(((s - j1) / .07) ** 2)) + .16 * Math.exp(-(((s - j2) / .06) ** 2)) }, [214, 142, 132])
      // 指根的明暗跟手掌走，不會像套了指套
      for (let i = gf; i < b.p.length / 3; i++) { const s = S0 + Math.floor((i - gf) / NF) * (1 - S0) / 30, k = .9 * smooth(F.thumb ? .3 : .2, .02, s); if (k <= 0) continue; const a = (i - gf) % NF / NF * Math.PI * 2, S = Math.sin(a), C = Math.cos(a) * (F.thumb ? .5 : .16), d = [.832 * S, .555 * S + .1 * C, C], l = Math.hypot(...d) || 1, n = d.map((v, m) => v / l * k * (m || !mirror ? 1 : -1) + b.n[i * 3 + m] * (1 - k)), h = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / h }
      { // 指甲：小一號、貼著指背，不超出手指輪廓
        const s0 = F.thumb ? .86 : .9, rr = F.r * (F.thumb ? .6 : .56); b.loft({ ts: [0, .12, .4, .7, 1], nA: 18, mirror, bands: [[-1, 'nail']], line: .45, skin: () => [[n(2), 1]], point: (q, u) => { const a = u * Math.PI * 2, k = 1 - q, sq = v => Math.sign(v) * Math.abs(v) ** .74, sx = sq(Math.cos(a)) * k, sy = sq(Math.sin(a)) * k, s = s0 + sx * rr * 1.2 / F.len, [t, x, y] = fingerAxis(F, s), e = R(s), w = sy * .62; return at(t, x + e * Math.sqrt(1 - w * w) * (F.thumb ? .92 : 1) + .06 + .14 * smooth(0, .14, q) + .06 * q, y + e * w) } })
        // 指節上的細紋
        { const j = F.thumb ? j2 : j1, [t, x, y] = fingerAxis(F, j), e = R(j), L = [-.42, -.2, .05, .3, .5].map(a => { const q = Math.sin(a), z = Math.cos(a), p = at(t, x + z * e + .1, y + q * e), o = at(t, x + z * e + 1.1, y + q * e); return [p, o.map((v, m) => v - p[m])] }); seam(b, L, .13, 'fold', [[n(F.thumb ? 2 : 1), .5], [n(F.thumb ? 1 : 0), .5]], mirror, .08) } } })
    // 掌心的兩道紋（手背不畫線，筋用粉紅帶過）
    const on = (t, y, sg) => { const [th, w, s] = palm(t), q = clamp((y - s) / w, -.95, .95), x = sg * th * Math.sqrt(1 - q * q) + sg * .1, p = at(t, x, y), o = at(t, x + sg, y); return [p, o.map((v, m) => v - p[m])] }
    for (const L of [[[25, 8], [22, 3], [21, -2], [22.5, -8]], [[24, 9.5], [17, 5], [9, 2.4], [2, 2.6]]]) { const T0 = table(L.map((q, i) => [i, ...q])); seam(b, range(0, L.length - 1, .25).map(i => on(...T0(i), -1)), .34, 'fold', [['handL', 1]], mirror, .08) }
    }
    hand('skin', F => [[-9, 'black'], [F.thumb ? .4 : .27, 'skin']])
    b.tag('glove')
    // 指口的布邊
    FINGERS.forEach((F, i) => { const [j0, j1] = F.joints, n = j => `f${i}${'abc'[j]}L`, W = along([[j0 - .12, 'handL'], [j0 + .10, n(0)], [j1 - .09, n(0)], [j1 + .07, n(1)]]), e = F.thumb ? .4 : .27; b.loft({ ts: [0, .25, .6, .85, 1], nA: 14, mirror, bands: [[-1, 'black']], line: t => t > .5 ? .8 : 0, skin: t => W(e - .13 + .14 * t), point: (t, u) => { const s = e - .13 + .14 * t, a = u * 6.283, R = F.r * fr(F, s, F.joints[1], F.joints[2]) + .1 + .75 * Math.sin(Math.PI * clamp(t * .86 + .04)), [q, x, y] = fingerAxis(F, s); return at(q, x + Math.sin(a) * R * (F.thumb ? .92 : 1), y + Math.cos(a) * R) } }) })
    // 手腕的束帶和魔鬼氈
    b.loft({ ts: [0, .04, .12, .3, .5, .7, .88, .96, 1], nA: 30, mirror, bands: [[-1, 'black']], line: t => t < .1 || t > .9 ? 1 : .7, skin: t => handSkin(lerp(331, 352, t)), point: (t, u) => { const q = lerp(331, 352, t), p = foreArm(q, u), c = [0, 1, 2].map(i => (foreArm(q, 0)[i] + foreArm(q, .5)[i]) / 2), d = p.map((v, i) => v - c[i]), l = Math.hypot(...d) || 1, G = .1 + 2.2 * Math.sin(Math.PI * clamp(.04 + t * .92)) ** .35; return p.map((v, i) => v + d[i] / l * G) } })
    b.loft({ ts: [0, .12, .3, 1], nA: 22, mirror, bands: [[-1, 'rim']], line: t => t < .2 ? .9 : 0, skin: () => handSkin(341), point: (t, u) => { const a = u * 6.283, q = 1 - t, e = 2 / 5, du = .13 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * q, dr = 7 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * q, R = 341.5 + dr, p = foreArm(R, .25 + du), c = [0, 1, 2].map(i => (foreArm(R, 0)[i] + foreArm(R, .5)[i]) / 2), d = p.map((v, i) => v - c[i]), l = Math.hypot(...d) || 1; return p.map((v, i) => v + d[i] / l * (2.3 + .9 * Math.min(1, t * 6))) } })
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const neckShape = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
export function neck(b) {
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
  b.loft({ ts: [168, 173, 178, 183, 188, 193, 198, 203, 212, 226, 242, 258, 276, 296, 316, 330, 338, 346, 354, 362, 368], nA: 44, tags: [[0, 'under.top'], [316, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [276, 'skin'], [330, 'under']], skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - 1, f - 1, k - 1, 2.2); return [x, Y(r), z] } }); soften(b, 0 + U0, CHEST, .9)
  b.tag('under.top'); b.loft({ ts: range(160, 180, 3.4), nA: 32, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(14, 32, k * k), lerp(10.5, 17, k), lerp(20.5, 27.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(350, 374, 8), nA: 24, mirror, bands: [[0, 'under']], skin: legSkin, point: (r, u) => legPoint(r, u, .9) })
    b.tag('foot'); b.loft({ ts: range(-31, 57, 8.8), nA: 14, mirror, caps: [true, true], bands: [[-99, 'white']], skin: (z, u, p) => { const k = smooth(48, 66, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, point: (z, u) => { const [w, h] = footTable(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [40.5 + w * Math.sign(s) * Math.abs(s) ** .8 + Math.max(0, z) * .05, .8 + (h - .8) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .75), z] } })
  })
}
// 上衣下襬：平的，兩側各開一個小衩
const hemAt = () => 307
const topAt = (r, u, g = 0) => { const [w, f, k] = torso(r), c = u * Math.PI * 2, loose = 1.5 - 1.6 * inHole(r, u) + (.9 + .5 * Math.sin(c * 5 + r * .04)) * smooth(270, 292, r) * smooth(304, 294, r) - 2.2 * smooth(292, 302, r), [x, z] = section(u, w + .4 + loose + g, f + .4 + loose * 1.1 + g, k + .4 + loose * .8 + g, 2.2); return [x, Y(r), z] }
export function outfit(b) {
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
  soften(b, G0, CHEST, .82, b.p.length / 3); shoulder(b, G0)
  // 袖口的立體滾邊，旁邊一條很細的亮線
  for (const m of [false, true]) for (const [mat, w, g, du] of [['black', 1.3, .3, 0], ['rim', .28, .95, .011]]) { const R = range(169, HOLE_END, 2.6).reverse(), top = [holeU(169, 0), holeU(169, 1)], seq = [...R.map(r => [r, holeU(r, 0) - du * smooth(HOLE_END, 205, r)]), ...range(.15, .85, .1).map(t => [169 - (du ? 1 : 0), lerp(top[0], top[1], t)]), ...R.slice().reverse().map(r => [r, holeU(r, 1) + du * smooth(HOLE_END, 205, r)])]
    b.strand({ id: 0, mat, mirror: m, blunt: true, nA: mat === 'rim' ? 3 : 6, line: mat === 'rim' ? 0 : .8, calm: .4, skin: q => torsoSkin(q.row), pts: seq.map(([r, u]) => { const p = topAt(Math.max(r, 168), u, g); if (r < 170) p[1] += g * .8; return { p, n: [p[0], 14 * smooth(180, 168, r), p[2] * 1.2], w, th: w, row: r } }) }) }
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
  const pantSkin = (r, v = .5) => r < 345 ? torsoSkin(r) : thighSkin(r, v)
  both(mirror => {
    const hem = shortsHem
    b.tag('shorts'); const s0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .0625), nA: 52, closed: false, mirror, bands: [[-1, 'paint']], line: (t, v) => smooth(0, .05, Math.min(v, 1 - v)), skin: (t, v) => pantSkin(lerp(294, hem(v), t), v), extra: (t, v) => shortsUV(v, lerp(294, hem(v), t)), point: (t, v) => pants(lerp(294, hem(v), t), v) }); soften(b, s0, egg([0, Y(338), 0], [58, 70, 42]), .8)
    // 褲管口翻進去的內裡：跟大腿之間有空隙
    b.loft({ ts: [0, .05, .1, 1], nA: 52, mirror, flip: true, bands: [[-1, 'black']], line: t => t < .06 ? 1 : 0, shade: t => t < .08 ? 0 : 2, skin: (t, v) => pantSkin(hem(v), v), point: (t, v) => pants(hem(v) + .5 * Math.sin(Math.PI * clamp(t / .1)) - 15 * Math.max(0, t - .08), v, -1 * smooth(0, .1, t) - .4 * t) })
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
    b.loft({ ts: [675, 675.6, 677, 680, 684, 689, 694], nA: 28, mirror, caps: [true, false], bands: [[0, 'black']], line: r => r < 677 ? 1 : .8, skin: legSkin, point: (r, u) => legPoint(r, u, (r < 675.3 ? .2 : 1.5) + .16 * Math.cos(u * 6.283 * 14)) })
    b.tag('shoes'); const w0 = b.p.length / 3; shoe(b, mirror); soften(b, w0, p => { const x = Math.abs(p[0]) - 39.5, z = p[2]; return [Math.sign(p[0]) * x * .9, (p[1] - 9) * .9, z > 34 ? (z - 34) * .8 : z < -14 ? (z + 14) * .9 : 0] }, .72)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
const last = table([[-36, 8.6, 46], [-33, 11.8, 57], [-27, 13.8, 62], [-18, 14.6, 58], [-7, 14.8, 57], [1.1, 15, 60], [7.5, 15.4, 58], [12.8, 15.8, 52], [19.3, 16.4, 45.5], [27.8, 17.6, 38], [38.5, 18.6, 31], [49.2, 18.6, 26.5], [56.7, 15.4, 23], [61.0, 11.6, 19], [64.2, 7.4, 14.5]])
function shoe(b, mirror) {
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 60), n = Math.sign(s) * Math.abs(s) ** .62; return [42 + (w + 2) * n * (1 - .34 * k * smooth(-40, -20, z)) + Math.max(0, z) * .06, y, z] }
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 24, mirror, caps: [true, true], bands: [[-99, 'paint']], skin: (z, u, p) => { const k = smooth(56, 80, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt })
  const base = (z, u, h0, h1, g) => { const [w0] = last(clamp(z, -36, 64)), w = w0 * (1 - .3 * smooth(-22, -36, z) ** 2), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), toe = 5 * smooth(38, 64, z) ** 2; return [42 + (w + 2 + g) * Math.sign(s) * Math.abs(s) ** .5 + Math.max(0, z) * .06, lerp(h0, h1, .5 + .5 * Math.sign(c) * Math.abs(c) ** .35) + toe, z * 1.03] }
  // 厚底：靛紫色中底，後跟高、往前收；鞋頭往上包一塊；最下面深色外底有齒紋
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 20, mirror, caps: [true, true], bands: [[-99, 'sole']], line: 1, skin: sole, point: (z, u) => base(z, u, 3, 13 + 12.5 * smooth(8, -30, z) + 1.8 * Math.sin(z * .16 + 1), 2.4 + 1.5 * smooth(-6, -26, z) ) })
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 14, mirror, caps: [true, true], bands: [[-99, 'sole2']], line: .8, skin: sole, point: (z, u) => base(z, u, .3, 4.8 + .35 * Math.sin(z * .45), 2.2) })
  b.loft({ ts: range(0, 1, .2), nA: 18, closed: false, mirror, flip: true, bands: [[-1, 'sole']], line: .9, skin: () => sole(60), point: (t, v) => { const a = lerp(-1.25, 1.25, v), h = (15 - 8.5 * Math.abs(2 * v - 1) ** 2.2) * t, z0 = 50 + 15.5 * Math.cos(a) - 7.5 * t * t * Math.cos(a), x0 = (18.6 - 2.4 * t * t) * Math.sin(a) * 1.02; return [45.4 + x0, 9 + h, z0 * 1.03 + .8] } })
  for (const y of [9, 13]) b.strand({ id: 0, mat: 'sole2', mirror, nA: 5, line: 0, calm: .8, skin: q => sole(q.p[2]), pts: range(-34, 30, 4).map(z => { const p = base(z, .25, y, y, 3.1 + .5 * Math.sin(z * .5) * smooth(10, -10, z)); return { p: [p[0], y + 2.6 * smooth(12, -24, z), p[2]], n: [1, 0, 0], w: .5 * Math.sin(Math.PI * clamp((z + 36) / 68)) + .1, th: .3, row: 0 } }) })
  // 鞋面上某一點的高度，鞋帶、鞋眼片都貼著它走
  const face = (x, z, up = 0) => { const [w] = last(z), k = Math.min(.98, Math.abs(x) / (w + 2)), sn = k ** (1 / .62), y = 7 + (last(z)[1] - 7) * (.5 + .5 * Math.sqrt(1 - sn * sn) ** .7); return [42 + x * (1 - .34 * clamp((y - 12) / 60) * smooth(-40, -20, z)) + Math.max(0, z) * .06, y + up, z + up * .55] }
  const S = (P, mat = 'lace', w = 2.3, th = 1, o = {}) => { const Q = table(P.map((q, i) => [i, ...q])), n = P.length - 1; b.strand({ id: 0, mat, mirror, blunt: true, nA: 5, line: o.line ?? .7, calm: .5, skin: q => sole(q.p[2]), pts: range(0, n, n / 7).map(t => { const [x, z, up] = Q(t), p = face(x, z, up); return { p, n: o.n || [x * .05, .85, .5], w: typeof w === 'function' ? w(t / n) : w, th, row: 0 } }) }) }
  // 鞋舌底下的深色開口、兩邊的鞋眼片和鞋眼
  S([[0, 6, -.2], [0, 14, .1], [0, 24, .1], [0, 33, 0], [0, 38, -.4]], 'gray', t => 5.4 * Math.sin(Math.PI * lerp(.12, .9, t)) ** .5, .6, { line: 0 })
  for (const q of [1, -1]) { S([[8.6 * q, 5, .1], [8.2 * q, 14, .3], [7.8 * q, 24, .3], [6.6 * q, 33, .2], [5.6 * q, 37, -.5]], 'white', t => 2.5 - .8 * t, .9, { n: [q * .5, .8, .35] })
    for (const z of [8, 14, 20, 26, 32]) S([[lerp(8.6, 6.8, (z - 8) / 24) * q - .7, z, 1.3], [lerp(8.6, 6.8, (z - 8) / 24) * q + .7, z, 1.3]], 'steel', .75, .35, { line: .5 }) }
  // 五道橫的鞋帶，中間拱起來；底下透出斜的那幾道
  ;[8, 14, 20, 26, 32].forEach((z, i) => { const w = lerp(8.4, 6.6, i / 4); if (i < 4) for (const q of [1, -1]) S([[w * q, z + .4, .9], [0, z + 3.4, 1.1], [-(w - .4) * q, z + 5.8, .9]], 'lace2', 1.05, .5, { line: .4 }); S([[-w, z, 1.2], [-w * .5, z + .5, 2.1], [0, z + .7, 2.4], [w * .5, z + .5, 2.1], [w, z, 1.2]]) })
  // 鞋跟後面三道橫線
  for (const y of [9, 14, 19]) b.strand({ id: 0, mat: 'sole2', mirror, nA: 4, line: 0, calm: .8, skin: () => sole(-30), pts: range(-1, 1, .2).map(q => { const [w] = last(-36); return { p: [42 + (w + 2.6) * .7 * q, y - 1.4 * q * q, -37.3 + 1.2 * q ** 4], n: [q * .3, 0, -1], w: .75 * (1 - .8 * q ** 4), th: .5, row: 0 } }) })
  // 鞋舌：厚的、上緣圓，中間一塊紫色
  const tongue = (t, u) => { const a = u * Math.PI * 2, top = clamp((t - .62) / .38), e = Math.sqrt(1 - top ** 2.6 * .94), c = Math.cos(a), s = Math.sin(a), sx = Math.sign(s) * Math.abs(s) ** .86; return [42 + (10.6 - .4 * t) * sx * lerp(1, .72, top ** 2), 52 + 17.5 * t + .7 * c - 1.3 * top * Math.max(0, 1 - Math.abs(sx) * 2.4), 8.6 - 7.4 * t + (3.4 + .9 * Math.sin(Math.PI * clamp(t * 1.1))) * c * e] }
  b.loft({ ts: [0, .2, .4, .56, .68, .77, .84, .9, .95, .985, 1], nA: 16, mirror, flip: true, caps: [true, true], bands: [[-1, 'white']], line: 1, skin: () => [['ankleL', 1]], point: tongue })
  for (const [t, w, m] of [[.5, .5, 'gray'], [.58, .32, 'stitch']]) b.strand({ id: 0, mat: m, mirror, nA: 4, line: 0, calm: .9, skin: () => [['ankleL', 1]], pts: range(-.19, .19, .038).map(u => { const p = tongue(t - 2 * u * u, (u + 1) % 1); return { p: [p[0], p[1] + .1, p[2] + .15], n: [u, .3, 1], w: w * Math.cos(u * 7.4) + .04, th: .2, row: 0 } }) })
  // 鞋口一圈軟墊：比鞋面厚，內側看得到紫色內裡
  { const rim = u => { const a = u * Math.PI * 2, z = -14 + 19 * Math.cos(a), x = 9.8 * Math.sin(a), y = 57.5 + 3.4 * smooth(-12, -34, z) - 2.2 * Math.exp(-(((z + 10) / 9) ** 2)); return [42 + x, y, z] }
    b.strand({ id: 0, mat: 'white', mirror, blunt: true, nA: 7, line: .8, calm: .1, skin: () => [['ankleL', 1]], pts: range(.12, .88, .05).map(u => { const p = rim(u); return { p, n: [p[0] - 42, 1.5, p[2] + 14], w: 2.5, th: 2.1, row: 0 } }) })
    b.strand({ id: 0, mat: 'orange', mirror, blunt: true, nA: 4, line: 0, calm: .1, skin: () => [['ankleL', 1]], pts: range(.12, .88, .05).map(u => { const p = rim(u), k = .8; return { p: [42 + (p[0] - 42) * k, p[1] + .6, -14 + (p[2] + 14) * k], n: [p[0] - 42, 1.5, p[2] + 14], w: 2.2, th: .8, row: 0 } }) }) }
  b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .5, skin: () => [['ankleL', 1]], pts: range(0, 1, .1).map(t => { const a = lerp(.5, 3.6, t); return [60.4 + 5.4 * Math.sin(a), -34.6 + 2.9 * Math.cos(a) - .4 * t] }).map(([y, z]) => ({ p: [41, y, z], n: [0, 0, -1], w: 3, th: 1, row: 0 })) })
}
