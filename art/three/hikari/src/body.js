import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { holeU, inHole, HOLE_END, HOLE_TOP, torsoUV, shoeUV, shortsUV, kneeUV, shortsHem } from './paint.js'
import { along } from './rig.js'
import { at, FINGERS, fingerAxis } from './hand.js'
import { soften, egg, tint, seam } from './cloth.js'
const EG = egg([0, Y(226), 0], [46, 78, 33]), CHEST = p => { const q = EG(p), l = Math.hypot(...q) || 1, e = q.map(v => v / l), y = 746 - p[1]; if (p[2] < 0) e[0] += .42 - .16 * smooth(190, 320, y); return e }, offLeg = p => { const c = leg(746 - p[1]); return [p[0] - Math.sign(p[0]) * c[0], 0, p[2] - c[2]] }
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 14, 10.5, 19], [166, 22, 11, 22], [170, 32.5, 12.5, 25], [174, 37.2, 15, 26.5], [178, 39.4, 18, 28], [186, 41.3, 22.5, 29], [196, 41.5, 28.5, 30], [206, 41.5, 36.5, 31], [216, 42, 43.5, 31], [226, 42.5, 47.5, 29.5], [236, 42.5, 47.5, 27.5], [246, 40, 44, 25.4],
  [256, 36.6, 39.4, 24.2], [266, 33.6, 36.4, 23.4], [276, 32.2, 35, 23.4], [286, 33.8, 35.4, 24.4], [296, 38.4, 36.8, 26.4], [306, 45.5, 38.6, 30], [316, 51, 39.5, 33.5], [326, 55, 39.4, 37], [336, 58, 38.4, 39.5], [346, 60, 37.4, 41], [356, 61, 36, 41], [364, 60, 34.5, 39], [370, 55, 31, 35], [376, 44, 24, 28]])
// [列, 中心 x, 半寬, 中心 z, 半深]
export const leg = table([[360, 31.6, 31.2, 1, 35.6], [376, 32.4, 30.2, 1.5, 33.8], [400, 32.6, 28.8, 2, 31.4], [420, 31.8, 26.6, 2, 28.8], [440, 30.6, 23.9, 2, 26], [460, 29.2, 21.2, 1.5, 23.4], [480, 27.8, 18.8, 1, 20.9], [500, 26.5, 16.7, 0.5, 18.8], [515, 26.8, 16.3, -1, 18.5], [530, 28.5, 16.3, -5, 18.4], [550, 32.5, 18.4, -10.5, 19.8], [570, 35.5, 19.4, -14, 20.2], [590, 37.4, 18.7, -15.8, 19.4], [610, 38.2, 16.1, -15, 16.2], [630, 38.6, 12.12, -14.5, 13.7], [650, 38.4, 8.88, -13.5, 11.1], [670, 38.4, 8.4, -13, 10.6], [692, 38.4, 8.8, -12.5, 10.8]])
// 手臂中心線：[列, x, z, 半寬, 半深]
export const arm = table([[171, 33, -7.5, 6.5, 8.5], [177, 38.6, -8.2, 9.8, 11.4], [185, 43.4, -9, 11.6, 13], [195.4, 47.7, -9, 12, 13.6], [211.6, 54.7, -9.5, 11.5, 13], [231.0, 63.9, -11, 10.8, 12.2], [252.6, 75.2, -14, 10, 11], [273.2, 87.1, -16, 9.8, 10.2], [294.8, 100.1, -15.5, 9.8, 10.2], [316.4, 113.0, -12, 9.2, 9.8], [338.0, 126.5, -7, 8, 9], [354.2, 137.3, -4, 7, 8.4], [368.2, 146.0, -1, 6.8, 8.6]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [183, 'chest2'], [214, 'chest2'], [237, 'chest'], [254, 'chest'], [274, 'spine2'], [291, 'spine2'], [309, 'spine'], [320, 'spine'], [338, 'hips']])
export const armSkin = along([[174, 'chest2'], [182, 'clavicleL'], [191.1, 'shoulderL'], [200.8, 'upperArmL'], [211.6, 'upT0L'], [221.3, 'upT0L'], [238.6, 'upTwL'], [262.4, 'upTwL'], [279.6, 'elbowL'], [298.0, 'lowerArmL'], [312.0, 'foTw1L'], [335.8, 'foTw2L'], [349.8, 'foTw2L'], [369.3, 'handL']])
export const legSkin = along([[376, 'hips'], [402, 'hipL'], [428, 'thT0L'], [438, 'thT0L'], [452, 'thT1L'], [467, 'thT1L'], [490, 'upperLegL'], [511, 'kneeL'], [534, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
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
const flush = (b, g0, L) => { for (let i = g0; i < b.p.length / 3; i++) { const p = [Math.abs(b.p[i * 3]), 746 - b.p[i * 3 + 1], b.p[i * 3 + 2]]; for (const [x, r, z, R, k, ky = 1] of L) { const e = Math.exp(-((p[0] - x) ** 2 + ((p[1] - r) / ky) ** 2 + (p[2] - z) ** 2) / R ** 2) * Math.abs(k); if (e < .01) continue; const c = k > 0 ? [.965, .70, .66] : [1, .985, .97], d = k > 0 ? [.86, .57, .54] : [.95, .80, .75]; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q], e); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q], e) } } } }
const both = f => { f(false); f(true) }
export function skin(b) {
  b.tag('base'); const g0 = b.p.length / 3
  both(mirror => {
    const a0 = b.p.length / 3; b.loft({ ts: [171, 173, 175, 177.5, 180, 183, 186.5, 190.5, ...range(196, 306, 7.8), 316, ...range(321, 341, 5), ...range(345, PALM_END, 2.7)], nA: 28, mirror, caps: [true, true], bands: [[0, 'skin']], skin: handSkin, line: q => 1.15 * smooth(173, 184, q), point: foreArm }); shoulder(b, a0)
    // 指根、虎口、掌根、掌心帶粉紅
    { const A = at(30, 5, 0), wr = at(12, -4, 9), pm = at(14, -6, -1); tint(b, a0, [247, 186, 174], p => { const q = [Math.abs(p[0]), p[1], p[2]], d = (a, R) => Math.exp(-(((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2) / R ** 2)); return .42 * d(A, 9) + .24 * Math.exp(-(((q[0] - wr[0]) ** 2 + (q[1] - wr[1]) ** 2 + (q[2] - wr[2]) ** 2) / 60)) + .5 * Math.exp(-(((q[0] - pm[0]) ** 2 + (q[1] - pm[1]) ** 2) / 70 + (q[2] - pm[2]) ** 2 / 90)) }, [216, 148, 138]) }
    const lr = (r, u) => r + (shortsHem((u + .25) % 1) - 374.5) * smooth(492, 386, r)
    const l0 = b.p.length / 3; b.loft({ ts: [366, 371, 375, 377.5, 380, 383, 388, ...range(394, 690, 10)], nA: 28, mirror, bands: [[0, 'skin']], skin: (r, u) => thighSkin(lr(r, u), (u + .25) % 1), shade: r => .9 * (1 - smooth(377.5, 381.5, r)), point: (r, u) => legPoint(lr(r, u), u, -1.6 * smooth(377, 370, r)) }); soften(b, l0, offLeg, .75)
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
    hand('skin', () => [[-9, 'skin']])
  })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const neckShape = table([[114, 13.4, 2, 19], [124, 14, 4.5, 20.5], [134, 14.2, 7.2, 20.6], [143, 14.1, 9, 20], [152, 14.2, 9.8, 20], [162, 14.8, 10.2, 21.2], [176, 17, 11, 24]])
const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
export function neck(b) {
  b.tag('base')
  b.loft({ ts: [...range(114, 146, 4), ...range(148, 164, 1.6), 168, 172, 176], nA: 28, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, shade: (r, u) => { const c = Math.cos(u * Math.PI * 2); return 1.5 * smooth(151.4 + 9 * Math.max(0, c) ** 2 - 2 * Math.max(0, -c), 149.6 + 9 * Math.max(0, c) ** 2 - 2 * Math.max(0, -c), r) }, point: neckPoint })
  // 領口裡露出來的胸口和肩頸斜坡（一直都在，不會被衣服收掉）
  const g0 = b.p.length / 3; b.loft({ ts: [156, 159, 162, 165, 168, 172, 177, 182, 187, 192, 198, 204], nA: 40, closed: false, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, v) => { if (r >= 168) return shell(r, .5 * v - .25, -.5); const p = shell(168, .5 * v - .25, -.5), t = (r - 156) / 12, [x, z] = section(((.5 * v - .25) + 1) % 1, 13, 8.6, 19, 2.1); return [lerp(x, p[0], t ** 1.3), Y(r), lerp(z, p[2], t)] } }); soften(b, g0, CHEST, .8); shoulder(b, g0)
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
  b.loft({ ts: [168, 173, 178, 183, 188, 193, 198, 203, 212, 226, 242, 258, 276, 296, 316, 330, 338, 346, 354, 362, 368], nA: 44, tags: [[0, 'under.top'], [316, 'under.hip']], caps: [false, true], bands: [[0, 'skin'], [203, 'under'], [276, 'skin'], [330, 'under']], skin: torsoSkin, point: (r, u) => { const [w, f, k] = torso(r), [x, z] = section(u, w - 1, f - 1, k - 1, 2.2); return [x, Y(r), z] } }); soften(b, 0 + U0, CHEST, .9)
  b.tag('under.top'); b.loft({ ts: range(160, 180, 3.4), nA: 32, bands: [[0, 'skin']], line: 0, skin: r => torsoSkin(r), point: (r, u) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(14, 32, k * k), lerp(10.5, 17, k), lerp(20.5, 27.5, k)); return [x, Y(r), z] } })
  both(mirror => {
    b.tag('under.hip'); b.loft({ ts: range(350, 374, 8), nA: 24, mirror, bands: [[0, 'under']], skin: legSkin, point: (r, u) => legPoint(r, u, .9) })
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
export function outfit(b) {
  under(b)
  b.tag('top')
  const row = (t, u) => lerp(NECK(u), hemAt(u), t)
  const G0 = b.p.length / 3
  b.loft({ ts: [0, .012, .025, .04, .06, .08, ...range(.105, 1, .0358)], nA: 80, closed: false, bands: [[-1, 'paint']], line: t => smooth(0, .03, t), skin: (t, u) => torsoSkin(row(t, u)), extra: (t, u) => torsoUV(row(t, u), u), point: (t, u) => topAt(row(t, u), u) })
  soften(b, G0, CHEST, .9)
  // 下襬翻進去的裡布
  b.loft({ ts: [0, .04, .08, 1], nA: 72, flip: true, bands: [[-1, 'hemin']], line: t => t < .05 ? 1 : 0, shade: t => t < .06 ? 0 : 2, skin: (t, u) => torsoSkin(hemAt(u)), point: (t, u) => topAt(hemAt(u) + .5 * Math.sin(Math.PI * clamp(t / .08)) - 20 * Math.max(0, t - .06), u, -1.3 * smooth(0, .08, t) - .5 * t) })
  // 袖口的立體滾邊：黑色寬邊，外側一條細亮線
  for (const m of [false, true]) for (const back of [0, 1]) for (const [mat, w, g, du] of [['cloth', .3, 1.9, back ? .008 : -.008]]) b.strand({ id: 0, mat, mirror: m, blunt: true, nA: mat === 'cloth' ? 3 : 6, line: mat === 'cloth' ? 0 : .8, calm: .4, skin: q => torsoSkin(q.row), pts: [HOLE_TOP - 1.4, ...range(HOLE_TOP, HOLE_END, 2.4)].map(r => { const u = holeU(Math.max(r, HOLE_TOP), back) + du * smooth(HOLE_END, 205, r) * smooth(HOLE_TOP, 176, r), p = topAt(r, u, g + 1.3 * smooth(194, 178, r)); return { p, n: [p[0], 4, p[2] * 1.2], w, th: w * .7, row: r } }) })
  // 肩頂：前後兩條滾邊在這裡接起來
  for (const m of [false, true]) { const at = (r, u) => { const k = smooth(188, 171, r), p = topAt(r, u, .5 + 1.9 * k); return { p, n: [p[0] * lerp(1, .6, k), 4 + 8 * k, p[2] * 1.2 * (1 - k)], w: 2.1 + 1.1 * k, th: 1.5, row: r } }, side = range(HOLE_TOP + 1.2, HOLE_END, 2.4), top = range(.12, .9, .15); b.strand({ id: 0, mat: 'black', mirror: m, blunt: true, nA: 6, line: .8, calm: .4, skin: q => torsoSkin(q.row), pts: [...side.slice().reverse().map(r => at(r, holeU(r, 0))), ...top.map(t => at(HOLE_TOP, lerp(holeU(HOLE_TOP, 0), holeU(HOLE_TOP, 1), t))), ...side.map(r => at(r, holeU(r, 1)))] }) }
  // 短褲
  b.tag('shorts')
  const sh = (r, u, g = 1.3) => { const [w, f, k] = torso(Math.min(r, 366)), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  const pants = (r, v, g = 0) => { const h = clamp((v - .05) / .9) * .5, a = sh(r, h, .7 + g), k = smooth(336, 370, r); if (v < .05 || v > .95) { const q = v < .05 ? .5 - v * 10 : .5 + (1 - v) * 10, f = sh(r, 0, .7 + g), e = sh(r, .5, .7 + g); a[0] = 0; a[2] = lerp(f[2], e[2], v < .05 ? q : q) }
    const c = legPoint(Math.max(r, 360), (v + .75) % 1, 1.7 + 1.5 * smooth(362, 386, r) * (.35 + .65 * smooth(.02, .16, Math.min(v, 1 - v))) + g), n = (.3 * Math.sin(v * 31 + r * .05) + .35 * smooth(366, 384, r) * Math.sin(v * 25.1 + 1.2)) * smooth(352, 372, r) * smooth(.0, .1, Math.min(v, 1 - v)); const cr = smooth(.13, .02, Math.min(v, 1 - v)) * smooth(388, 372, r); return [lerp(Math.max(.25, lerp(a[0], c[0], k) + n), -.15, cr), Y(r), lerp(a[2], c[2], k) + n] }
  const pantSkin = (r, v = .5) => r < 345 ? torsoSkin(r) : thighSkin(r, v)
  both(mirror => {
    const hem = shortsHem
    b.tag('shorts'); const s0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .0625), nA: 52, closed: false, mirror, bands: [[-1, 'paint']], line: (t, v) => smooth(0, .05, Math.min(v, 1 - v)), skin: (t, v) => pantSkin(lerp(294, hem(v), t), v), extra: (t, v) => shortsUV(v, lerp(294, hem(v), t)), point: (t, v) => pants(lerp(294, hem(v), t), v) }); soften(b, s0, egg([0, Y(338), 0], [58, 70, 42]), .8)
    // 褲管口翻進去的內裡：跟大腿之間有空隙
    b.loft({ ts: [0, .05, .1, 1], nA: 52, mirror, flip: true, bands: [[-1, 'black']], line: t => t < .06 ? 1 : 0, shade: t => t < .08 ? 0 : 2, skin: (t, v) => pantSkin(hem(v), v), point: (t, v) => pants(hem(v) + .5 * Math.sin(Math.PI * clamp(t / .1)) - 15 * Math.max(0, t - .08), v, -1 * smooth(0, .1, t) - .4 * t) })
    // 褲管口反折的一圈：微微凸出來
    b.strand({ id: 0, mat: 'black', mirror, blunt: true, nA: 5, line: .5, calm: .6, skin: q => pantSkin(q.row, q.v), pts: range(.03, .97, .0235).map(v => { const r = hem(v) - 1.5, p = pants(r, v, .25); return { v, p, n: [p[0] - 32, 0, p[2]], w: 1.2, th: .3, row: r } }) })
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
    b.tag('shoes'); const w0 = b.p.length / 3; shoe(b, mirror); soften(b, w0, p => { const x = Math.abs(p[0]) - 39.5, z = p[2]; return [Math.sign(p[0]) * x * .9, (p[1] - 9) * .9, z > 34 ? (z - 34) * .8 : z < -14 ? (z + 14) * .9 : 0] }, .72)
  })
}
// Sneaker, from the enlarged side view: [z, half width, height of the upper]
const last = table([[-36, 8.6, 46], [-33, 11.8, 57], [-27, 13.8, 62], [-18, 14.6, 58], [-7, 14.8, 57], [1.1, 15, 60], [7.5, 15.4, 58], [12.8, 15.8, 52], [19.3, 16.4, 45.5], [27.8, 17.6, 38], [38.5, 18.6, 31], [49.2, 18.6, 26.5], [56.7, 15.4, 23], [61.0, 11.6, 19], [64.2, 7.4, 14.5]])
function shoe(b, mirror) {
  const pt = (z, u) => { const [w, h] = last(z), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = 7 + (h - 7) * (.5 + .5 * Math.sign(c) * Math.abs(c) ** .7), k = clamp((y - 12) / 60), n = Math.sign(s) * Math.abs(s) ** .62; return [42 + (w + 2) * n * (1 - .34 * k * smooth(-40, -20, z)) + Math.max(0, z) * .06, y, z] }
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 24, mirror, caps: [true, true], bands: [[-99, 'paint']], skin: (z, u, p) => { const k = smooth(56, 80, p[1]); return [...sole(z).map(([n, w]) => [n, w * (1 - k)]), ['ankleL', k]] }, extra: (z, u) => shoeUV(z, pt(z, u)[1]), point: pt })
  const base = (z, u, h0, h1, g) => { const [w0] = last(clamp(z, -36, 64)), w = w0 * (1 - .3 * smooth(-22, -36, z) ** 2), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), toe = 5 * smooth(38, 64, z) ** 2; return [42 + (w + 1.2 + g) * Math.sign(s) * Math.abs(s) ** .6 + Math.max(0, z) * .06, lerp(h0, h1, .5 + .5 * Math.sign(c) * Math.abs(c) ** .35) + toe, z * 1.03] }
  // 厚底：靛紫色中底，後跟高、往前收；鞋頭往上包一塊；最下面深色外底有齒紋
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 20, mirror, caps: [true, true], bands: [[-99, 'sole']], line: 1, skin: sole, point: (z, u) => base(z, u, 2.4, 9 + 8 * smooth(14, -30, z) + .4 * Math.sin(z * .16 + 1), .9 + .6 * smooth(-6, -26, z) ) })
  b.loft({ ts: [-36, -34.5, -32, ...range(-28, 48, 4.75), 51, 54.5, 58, 61, 63, 64], nA: 14, mirror, caps: [true, true], bands: [[-99, 'sole2']], line: .8, skin: sole, point: (z, u) => base(z, u, .3, 3.4 + .2 * Math.sin(z * .45), .7) })
  for (const y of [9, 13]) b.strand({ id: 0, mat: 'sole2', mirror, nA: 5, line: 0, calm: .8, skin: q => sole(q.p[2]), pts: range(-34, 30, 4).map(z => { const p = base(z, .25, y, y, 1.7); return { p: [p[0], y + 2.6 * smooth(12, -24, z), p[2]], n: [1, 0, 0], w: .5 * Math.sin(Math.PI * clamp((z + 36) / 68)) + .1, th: .3, row: 0 } }) })
  // 鞋面上某一點的高度，鞋帶、鞋眼片都貼著它走
  const face = (x, z, up = 0) => { const [w] = last(z), k = Math.min(.98, Math.abs(x) / (w + 2)), sn = k ** (1 / .62), y = 7 + (last(z)[1] - 7) * (.5 + .5 * Math.sqrt(1 - sn * sn) ** .7); return [42 + x * (1 - .34 * clamp((y - 12) / 60) * smooth(-40, -20, z)) + Math.max(0, z) * .06, y + up, z + up * .55] }
  const S = (P, mat = 'lace', w = 2.3, th = 1, o = {}) => { const Q = table(P.map((q, i) => [i, ...q])), n = P.length - 1; b.strand({ id: 0, mat, mirror, blunt: true, nA: 5, line: o.line ?? .7, calm: .5, skin: q => sole(q.p[2]), pts: range(0, n, n / 7).map(t => { const [x, z, up] = Q(t), p = face(x, z, up); return { p, n: o.n || [x * .05, .85, .5], w: typeof w === 'function' ? w(t / n) : w, th, row: 0 } }) }) }
  // 鞋舌底下的深色開口、兩邊的鞋眼片和鞋眼
  S([[0, 6, -.2], [0, 14, .1], [0, 24, .1], [0, 33, 0], [0, 38, -.4]], 'gray', t => 5.4 * Math.sin(Math.PI * lerp(.12, .9, t)) ** .5, .6, { line: 0 })
  for (const q of [1, -1]) { S([[8.6 * q, 5, .1], [8.2 * q, 14, .3], [7.8 * q, 24, .3], [6.6 * q, 33, .2], [5.6 * q, 37, -.5]], 'white', t => 2.5 - .8 * t, .9, { n: [q * .5, .8, .35] })
    for (const z of [8, 14, 20, 26, 32]) S([[lerp(8.6, 6.8, (z - 8) / 24) * q - .7, z, 1.3], [lerp(8.6, 6.8, (z - 8) / 24) * q + .7, z, 1.3]], 'steel', .75, .35, { line: .5 }) }
  // 五道橫的鞋帶，中間拱起來；底下透出斜的那幾道
  ;[8, 14, 20, 26, 32].forEach((z, i) => { const w = lerp(8.4, 6.6, i / 4); if (i < 4) for (const q of [1, -1]) S([[w * q, z + .4, .9], [0, z + 3.4, 1.1], [-(w - .4) * q, z + 5.8, .9]], 'lace2', 1.05, .5, { line: .4 }); S([[-w, z, .3], [-w * .55, z + .5, 1.4], [0, z + .7, 1.8], [w * .55, z + .5, 1.4], [w, z, .3]], 'lace', 1.9, .8) })
  // 蝴蝶結：兩個圈、兩條尾巴、中間一個結
  for (const y of [9, 14, 19]) b.strand({ id: 0, mat: 'sole2', mirror, nA: 4, line: 0, calm: .8, skin: () => sole(-30), pts: range(-1, 1, .2).map(q => { const [w] = last(-36); return { p: [42 + (w + 2.6) * .7 * q, y - 1.4 * q * q, -37.3 + 1.2 * q ** 4], n: [q * .3, 0, -1], w: .75 * (1 - .8 * q ** 4), th: .5, row: 0 } }) })
  S([[-2.6, 5.6, 3.6], [0, 5.8, 4.4], [2.6, 5.6, 3.6]], 'lace', 1.9, 1.1)
  // 鞋舌：厚的、上緣圓，中間一塊紫色
  const tongue = (t, u) => { const a = u * Math.PI * 2, top = clamp((t - .62) / .38), e = Math.sqrt(1 - top ** 2.6 * .94), c = Math.cos(a), s = Math.sin(a), sx = Math.sign(s) * Math.abs(s) ** .86; return [42 + (10.6 - .4 * t) * sx * lerp(1, .72, top ** 2), 52 + 17.5 * t + .7 * c - 1.3 * top * Math.max(0, 1 - Math.abs(sx) * 2.4), 8.6 - 7.4 * t + (3.4 + .9 * Math.sin(Math.PI * clamp(t * 1.1))) * c * e] }
  b.loft({ ts: [0, .2, .4, .56, .68, .77, .84, .9, .95, .985, 1], nA: 16, mirror, flip: true, caps: [true, true], bands: [[-1, 'black']], line: 1, skin: () => [['ankleL', 1]], point: tongue })
  { b.strand({ id: 0, mat: 'gold', mirror, nA: 5, blunt: true, line: .3, calm: .8, skin: () => [['ankleL', 1]], pts: range(.3, .93, .07).map(t => { const p = tongue(t, 0); return { p: [p[0], p[1] + .1, p[2] + .2], n: [0, .3, 1], w: 1.7, th: .4, row: 0 } }) }) }
  for (const [t, w, m] of [[.5, .3, 'cloth']]) b.strand({ id: 0, mat: m, mirror, nA: 4, line: 0, calm: .9, skin: () => [['ankleL', 1]], pts: range(-.19, .19, .038).map(u => { const p = tongue(t - 2 * u * u, (u + 1) % 1); return { p: [p[0], p[1] + .1, p[2] + .15], n: [u, .3, 1], w: w * Math.cos(u * 7.4) + .04, th: .2, row: 0 } }) })
  // 鞋口一圈軟墊：比鞋面厚，內側看得到紫色內裡
  { const rim = u => { const a = u * Math.PI * 2, z = -14 + 19 * Math.cos(a), x = 9.8 * Math.sin(a), y = 57.5 + 3.4 * smooth(-12, -34, z) - 2.2 * Math.exp(-(((z + 10) / 9) ** 2)); return [42 + x, y, z] }
    b.strand({ id: 0, mat: 'black', mirror, blunt: true, nA: 7, line: .8, calm: .1, skin: () => [['ankleL', 1]], pts: range(.12, .88, .05).map(u => { const p = rim(u); return { p, n: [p[0] - 42, 1.5, p[2] + 14], w: 2.5, th: 2.1, row: 0 } }) })
    b.strand({ id: 0, mat: 'orange', mirror, blunt: true, nA: 4, line: 0, calm: .1, skin: () => [['ankleL', 1]], pts: range(.12, .88, .05).map(u => { const p = rim(u), k = .8; return { p: [42 + (p[0] - 42) * k, p[1] + .6, -14 + (p[2] + 14) * k], n: [p[0] - 42, 1.5, p[2] + 14], w: 2.2, th: .8, row: 0 } }) }) }
  b.strand({ id: 0, mat: 'orange', mirror, nA: 6, line: .5, skin: () => [['ankleL', 1]], pts: range(0, 1, .1).map(t => { const a = lerp(.5, 3.6, t); return [60.4 + 5.4 * Math.sin(a), -34.6 + 2.9 * Math.cos(a) - .4 * t] }).map(([y, z]) => ({ p: [41, y, z], n: [0, 0, -1], w: 3, th: 1, row: 0 })) })
}
