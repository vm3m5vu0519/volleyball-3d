import { fitAtlas } from './strand.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { torso, legPoint } from './body.js'
import { tone, plate, seam, tint, soften, egg, cord } from './cloth.js'
import { coatUV } from './paint.js'
import { chainSkin, JACKET } from './rig.js'
// 綁在腰上的外套：後片像裙襬往後張開，前面敞開，兩隻袖子在肚子前面打結垂下
// [列, 半寬, 前, 後, 前面開口的一半（圈數）]
const shell = table([[284, 45, 49, 32, .015], [296, 50, 51, 33, .03], [310, 57, 53, 36, .055], [330, 64, 54, 43, .085], [355, 70, 53, 48, .11], [385, 75, 50, 54, .125], [415, 78.5, 46, 59.5, .132], [445, 81, 43, 64, .135], [468, 81.5, 41, 65.5, .135]])
const hem = v => 440 + 25 * Math.abs(2 * v - 1) ** 2.2 + 2.6 * Math.sin(v * 17 + 1) + 1.8 * Math.sin(v * 9.5 + 4), rim = v => 285 + 9 * Math.abs(2 * v - 1) ** 3
export function jacketAt(row, v) { const [w, f, k, g] = shell(row), u = g + (1 - 2 * g) * v, a = smooth(300, 420, row), puff = 1 + .03 * smooth(300, 350, row) + (.03 * a * Math.cos(u * 6.283 * 4 + 1.7 * Math.sin(u * 6.283 * 2 + .8) + .8 * Math.sin(u * 6.283 * 3) + row * .012) + .01 * a * Math.cos(u * 6.283 * 11 + 1.1 + 1.4 * Math.sin(u * 6.283))) * (1 - .75 * smooth(hem(v) - 26, hem(v) - 12, row)), [x, z] = section(((u % 1) + 1) % 1, w * puff, f * puff, k * puff, 2.15); return [x, Y(row), z] }
const skinAt = (row, v) => chainSkin('jacket', JACKET, v * (JACKET.n - 1), row, [['hips', smooth(300, 330, row)], ['spine', 1 - smooth(300, 330, row)]], 16)
// 垂在前面的兩隻袖子，各三節：[比例, x, 列, z, 半寬, 半厚]
const SLV = table([[0, 7, 309, 60, 9, 8], [.12, 13, 315, 63, 12, 7.4], [.35, 20.5, 334, 63.4, 15.4, 7], [.62, 25.5, 357, 62.6, 16.4, 7], [.82, 28.5, 374, 61.6, 15.4, 7.2], [.9, 29.5, 380, 61.2, 13.6, 7.4], [1, 30.5, 392, 60.6, 14.6, 8]])
const JT = [.12, .4, .7, 1], slv = t => { const [x, r, z] = SLV(t); return [x, Y(r), z] }
export const jacketChains = () => ['L', 'R'].map(s => ({ name: 'sleeve' + s, parent: 'hips', stiff: 40, grav: 9, pts: JT.map(t => { const p = slv(t); return [s === 'L' ? p[0] : -p[0], p[1], p[2]] }) }))
const slvSkin = t => { if (t < .06) return [['hips', 1]]; let k = 0; while (k < 2 && t > JT[k + 1]) k++; const s = clamp((t - JT[k]) / (JT[k + 1] - JT[k])), p = clamp(.5 - s), n = k < 2 ? clamp(s - .5) : 0, o = [[`sleeveL_${k}`, 1 - p - n]]; if (p) o.push([k ? `sleeveL_${k - 1}` : 'hips', p]); if (n) o.push([`sleeveL_${k + 1}`, n]); return o }
export function jacket(b) { jacket0(b); fitAtlas(b) }
function jacket0(b) {
  b.tag('coat')
  // 後片和下襬的羅紋
  const gc = b.p.length / 3, big = p => [p[0] / 80 ** 2, .0016, p[2] / 72 ** 2]
  b.loft({ ts: [...range(0, .81, .027), .822, .835, .85, ...range(.87, .98, .022), .99, 1], nA: 144, closed: false, line: 1.1, bands: [[-1, 'paint']], extra: (t, v) => coatUV(t, v), skin: (t, v) => skinAt(lerp(rim(v), hem(v), t), v), point: (t, v) => { const r = lerp(rim(v), hem(v), t), p = jacketAt(r, v), rib = t > .84 ? 1.004 - .02 * smooth(.96, 1, t) : t > .82 ? .975 : 1; return [p[0] * rib, p[1], p[2] * rib] } }); soften(b, gc, big, .85)
  { const g0 = b.p.length / 3; b.loft({ ts: range(0, 1, .05), nA: 72, closed: false, flip: true, line: 0, bands: [[-1, 'linc']], skin: (t, v) => skinAt(lerp(rim(v), hem(v) - 1.2, t), v), point: (t, v) => { const r = lerp(rim(v), hem(v) - 1.2, t), p = jacketAt(r, v), k = lerp(.965, .958, smooth(.8, 1, t)); return [p[0] * k, p[1], p[2] * k] } }); tone(b, g0, (p, i) => .7 + .2 * smooth(Y(330), Y(440), p[1]) + .05 * Math.sin(i % 73 * .9)) }
  { const e1 = v => { const p = jacketAt(hem(v), v); return { p: [p[0] * .984, p[1] + .3, p[2] * .984], n: [p[0], 0, p[2]], v } }; cord(b, { mat: 'slv', r: 1.1, line: 1, skin: q => skinAt(hem(q.v), q.v), pts: range(.002, .998, .012).map(e1) }); for (const v of [.003, .997]) cord(b, { mat: 'slv', r: 1, line: .9, skin: q => skinAt(746 - q.p[1], v), pts: range(300, hem(v), 5).map(r => { const p = jacketAt(r, v), k = r > hem(v) - 22 ? .99 : 1; return { p: [p[0] * k, p[1], p[2] * k - .5], n: [p[0] > 0 ? .3 : -.3, 0, 1] } }) }) }
  // 前緣的拉鍊邊
  for (const v of [.004, .996]) b.strand({ id: 0, mat: 'metal', nA: 6, line: .8, calm: .4, skin: q => skinAt(q.row, v), pts: range(312, 463, 6).map(r => { const p = jacketAt(r, v); return { p, n: [p[0] > 0 ? .3 : -.3, 0, 1], w: .55, th: .7, row: r } }) })
  // 拉鍊齒
  for (const v of [.004, .996]) for (let r = 314; r < 462; r += 2.4) { const p = jacketAt(r, v), q = jacketAt(r, v < .5 ? .012 : .988), d = [q[0] - p[0], 0, q[2] - p[2]], l = Math.hypot(...d); b.strand({ id: 0, mat: 'tie', nA: 4, line: 0, skin: () => skinAt(r, v), pts: [-.9, 0, .9].map(e => ({ p: [p[0] + d[0] / l * (e + .4), p[1], p[2] + d[2] / l * (e + .4)], n: [p[0] > 0 ? .3 : -.3, 0, 1], w: .34, th: .7, row: r })) }) }
  // 兩側立體的大口袋：袋身、翻蓋、扣帶、薄荷綠拉片、車縫線
  for (const v0 of [.2, .8]) {
    const sg = v0 < .5 ? 1 : -1, at = (x, r, g) => { const p = jacketAt(r, v0 + sg * x * .0036), l = Math.hypot(p[0], p[2]); return [p[0] * (1 + g / l), p[1], p[2] * (1 + g / l)] }, K = r => () => skinAt(r, v0), P = { surf: at, flip: sg < 0 }, g0 = b.p.length / 3
    plate(b, { ...P, pts: [[-15, 380], [15, 380], [16.5, 400], [15.5, 418], [11, 424], [-11, 424], [-15.5, 418], [-16.5, 400]], h: 8, mat: 'jacket0', skin: (t, u, p) => skinAt(746 - p[1], v0), rim: .1, dome: 2.2, n: 60, line: 1 })
    tone(b, g0, p => 1.02 + .26 * smooth(Y(424), Y(388), p[1])); const g1 = b.p.length / 3
    plate(b, { ...P, pts: [[-17, 373], [17, 373], [17.4, 389], [4.5, 398], [-4.5, 398], [-17.4, 389]], surf: (x, r, g) => at(x, r, g + 7.4 * smooth(371, 379, r)), h: 2.6, mat: 'slv', skin: K(384), rim: .1, dome: .4, n: 60, line: 1 })
    tone(b, g1, p => 1.05 + .16 * smooth(Y(398), Y(376), p[1]))
    soften(b, g0, big, .88)
    // 袋身中間的立體褶、四周的車縫線
    for (const [L, w, m] of [[[[-3.4, 399], [-3.6, 422]], .5, 'seam'], [[[3.4, 399], [3.6, 422]], .5, 'seam'], [[[-13.4, 396], [-13, 416], [-9.6, 421], [9.6, 421], [13, 416], [13.4, 396]], .3, 'thread'], [[[-15.4, 376], [-15.6, 388], [-4, 396], [4, 396], [15.6, 388], [15.4, 376]], .3, 'thread']]) { const flap = L[0][1] < 380; for (let i = 0; i + 1 < L.length; i++) { const [a, c] = [L[i], L[i + 1]], n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / (m === 'seam' ? 24 : 2.6))); for (let j = 0; j < n; j++) seam(b, [0, .3, .6].map(e => { const t = (j + e * (m === 'seam' ? 1.6 : 1)) / n, x = lerp(a[0], c[0], t), r = lerp(a[1], c[1], t), g = flap ? 9.9 : 7.6 + 1.6 * smooth(16, 4, Math.abs(x)), p = at(x, r, g); return [p, [p[0], 0, p[2]]] }), w, m, skinAt(r0(a, c), v0), false) } }
    plate(b, { ...P, pts: [[-9, 379], [-5.4, 379], [-5.4, 395], [-7.2, 397], [-9, 395]], surf: (x, r, g) => at(x, r, g + 10.2), h: .9, mat: 'orange', skin: K(388), rim: .2, n: 20, line: .7 })
    // 扣帶和金屬扣
    plate(b, { ...P, pts: [[2.4, 384], [9.4, 384], [9.4, 402], [5.9, 405], [2.4, 402]], surf: (x, r, g) => at(x, r, g + 10.4), h: 1.1, mat: 'padk', skin: K(394), rim: .16, n: 24, line: .8 }); plate(b, { ...P, pts: [[1.6, 393], [10.2, 393], [10.2, 398.5], [1.6, 398.5]], surf: (x, r, g) => at(x, r, g + 11.4), h: 1, mat: 'tie', skin: K(394), rim: .3, n: 20, line: .7 })
  }
  // 她左邊前緣內側垂下來的薄荷綠織帶，有扣環，跟著外套的邊晃
  { const T0 = table([[0, 316, .05, -3.5], [1, 340, .022, 1], [2, 360, -.012, 1.4], [3, 380, -.02, 1.8], [4, 398, -.012, 2], [5, 408, -.004, 2.2]]), W = i => { const [r, v, g] = T0(i), p = jacketAt(r, .004 + Math.max(0, v)), o = Math.min(0, v) * 120; return { p: [p[0] + o, p[1], p[2] + 1.5 + g * .6], n: [.35 + .75 * Math.sin(i * 2.1), .05, 1], row: r } }, K = q => skinAt(q.row, .004)
    b.strand({ id: 0, mat: 'orange', nA: 8, line: .8, calm: .6, skin: K, blunt: true, pts: range(0, 5, .2).map(i => ({ ...W(i), w: 3.3 * (1 - .22 * Math.abs(Math.sin(i * 1.5 + .4))), th: .9 })) })
    b.strand({ id: 0, mat: 'mintl', nA: 5, line: 0, calm: .8, skin: K, pts: range(.1, 4.9, .2).map(i => { const q = W(i); return { ...q, p: [q.p[0] - 1.6, q.p[1], q.p[2] + .9], w: .4, th: .2 } }) })
    for (const [i, m, h, w] of [[.5, 'white', 2.6, 3.3], [1.1, 'padk', 1.6, 3.4], [1.9, 'padk', 1.2, 3.2], [2.35, 'white', 1.2, 3], [2.9, 'padk', 1.8, 3.2], [4.55, 'orange2', 1, 3.2]]) { const q = W(i); b.loft({ ts: range(0, 1, .125), nA: 10, caps: [true, true], bands: [[-1, m]], line: .7, skin: () => K(q), point: (t, u) => { const a = u * Math.PI * 2; return [q.p[0] + lerp(-w, w, t), q.p[1] + h * Math.cos(a), q.p[2] + 1.25 * Math.sin(a) + .1 - .6 * (2 * t - 1) ** 2] } }) } }
  // 腰上捲起來的那一圈，有斜的皺褶
  const roll = (t, u) => { const a = t * Math.PI * 2, c = Math.cos(u * Math.PI * 2), r = 292 + 7 * c + 10 * Math.sin(a) * (1 + .12 * Math.sin(u * 50)), [w, f, k] = torso(292), g = 3.5 + 5.2 * Math.max(0, Math.cos(a)) * (1 + .22 * Math.sin(u * 6.283 * 7 + a * 1.5)), [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
  { const g0 = b.p.length / 3; b.loft({ ts: range(-.27, .27, .03), nA: 132, bands: [[-1, 'jacket0']], skin: () => [['spine', .6], ['hips', .4]], point: roll }); tone(b, (soften(b, g0, p => [p[0] / 55 ** 2, .008, p[2] / 45 ** 2], .6), g0), (p, i) => { const u = i % 132 / 132, a = (Math.floor(i / 132) * .03 - .27) * 6.283; return .9 + .3 * Math.cos(a * 1.6) + .12 * Math.sin(u * 6.283 * 7 + a * 1.5) }) }
  // 從兩側斜斜收到前面打結的那片布：旁邊寬、靠近結的地方窄，皺褶往結的方向集中
  for (const s of [1, -1]) { const g0 = b.p.length / 3; b.loft({ ts: range(0, 1, .025), nA: 64, closed: false, flip: s < 0, bands: [[-1, 'jacket0']], line: 1.1, skin: (t, v) => skinAt(lerp(290, 322, t), s > 0 ? clamp(v * .3) : 1 - clamp(v * .3)),
    point: (t, v) => { const a = lerp(.006, .31, v), k = smooth(0, .75, v), r = lerp(lerp(293, 284.5, k), lerp(312, 334, k), t) + 3 * Math.sin(v * 3.1), [w, f, d] = shell(Math.max(296, r)), e = Math.min(1, Math.min(t, 1 - t) * 9), fold = Math.sin(t * lerp(15, 21, v) + v * 4.2 + 1.2 * Math.sin(v * 6)), g = -2.5 + e * (5.2 + 2.1 * Math.sign(fold) * Math.abs(fold) ** .8 + 2.5 * (1 - k)), [x, z] = section(a, w + g, f + g, d + g, 2.15); return [x * s, Y(r), z] } })
    soften(b, g0, p => [p[0] / 60 ** 2, .005, p[2] / 50 ** 2], .6); tone(b, g0, (p, i) => { const v = i % 65 / 64, t = Math.floor(i / 65) * .025, q = Math.sin(t * lerp(15, 21, v) + v * 4.2 + 1.2 * Math.sin(v * 6)); return (.98 + .3 * smooth(-.2, .9, q) - .2 * smooth(-.4, -1, q)) * lerp(.82, 1, smooth(.02, .25, v)) }) }
  // 結：中間一塊鼓起來的布，外面斜斜繞一圈，兩邊的布往結裡面收
  { const S = () => [['spine', .5], ['hips', .5]], g0 = b.p.length / 3
    b.loft({ ts: range(0, 1, .05), nA: 34, flip: true, caps: [true, true], bands: [[-1, 'slv']], line: 1.2, skin: S, point: (t, u) => { const a = u * Math.PI * 2, k = Math.sin(Math.PI * lerp(.05, .95, t)) ** .55, x = lerp(-18, 18, t), f = 1 + .07 * Math.sin(a * 5 + t * 5) * (1 - k * .5); return [x * .92, Y(301) + 11.5 * k * f * Math.cos(a), 67.5 + 8.6 * k * f * Math.sin(a)] } })
    b.loft({ ts: range(0, 1, .025), nA: 22, bands: [[-1, 'slv']], line: 1.4, skin: S, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 13.4 + (2 + .9 * Math.sin(c * 5 + t * 5)) * Math.cos(c), y = R * Math.cos(a), w = (8.4 + 1.8 * Math.sin(a * 2)) * Math.sin(c); return [w * .9 - y * .5, Y(301) + y * .94 + w * .42, 67.2 + R * .74 * Math.sin(a)] } })
    soften(b, g0, p => [p[0] * .6, p[1] - Y(301), 16], .55); tone(b, g0, (p, i) => { const e = p[0] * .9 + (p[1] - Y(301)) * .42, h = Math.sin(e * 1.15 + .12 * p[1]); return .9 + .2 * smooth(Y(312), Y(292), p[1]) + .1 * h - .34 * smooth(.55, .95, -h) }) }
  // 兩隻袖子：靠近結的地方被拉緊、往下鼓起來，袖口前收一圈細褶，再接羅紋袖口，看得到裡面
  for (const mirror of [false, true]) { const g0 = b.p.length / 3, N = 112, pl = (q, a) => { const w = a + (mirror ? 1.9 : .4) + .7 * Math.sin(q * 4.2); return .5 * Math.sin(w * 3 + q * 2.4) + .5 * Math.sin(w * 5 - q * 3.1 + 1.3) }, TS = [...range(0, .86, .0215), .875, .888, .9, .93, .96, .985, 1, 1.004, 1.002]
    b.loft({ ts: TS, nA: N, mirror, caps: [true, true], bands: [[-1, 'slv'], [.885, 'jacket0']], line: t => t > 1.001 ? 0 : 1.2, skin: slvSkin,
      point: (t, u) => { const q = Math.min(t, 1), [x, r, z, rx, rz] = SLV(q), a = u * Math.PI * 2, top = smooth(.3, .02, q), low = smooth(.62, .86, q) * smooth(.9, .87, q), cuff = smooth(.88, .9, q)
        const f = 1 + (.04 * Math.sin(q * 9 + a) + .1 * pl(q, a)) * (1 - cuff) + .05 * top * Math.sin(a * 6) + .045 * low * Math.cos(a * 11) + .016 * cuff * Math.cos(a * 22), inn = t > 1.003 ? .86 : t > 1.001 ? .74 : 1
        return [x + Math.sin(a) * rx * f * inn * .95, Y(r + (t > 1.001 && t < 1.003 ? -9 : 0)) + (Math.sin(a) * rx * .32 + Math.cos(a) * rz * .5 * smooth(.88, 1, q)) * f * inn, z + Math.cos(a) * rz * f * inn] } })
    tone(b, g0, (p, i) => { const t = TS[Math.min(TS.length - 1, Math.floor(i / N))], a = (i % N) / N * 6.283; return t > 1.001 ? .5 : (.96 + .16 * Math.max(0, Math.cos(a - .5)) * smooth(.15, .5, t)) * (t > .885 ? 1.05 + .3 * Math.cos(a * 22) : lerp(.78, 1, smooth(.02, .22, t)) + .17 * pl(t, a) - .2 * smooth(0, 1, -pl(t, a)) * smooth(.88, .7, t)) })
    soften(b, g0, p => { const c = SLV(clamp((746 - p[1] - 309) / 83)); return [p[0] - Math.sign(p[0]) * c[0], 0, (p[2] - c[2]) * 3 + 4] }, .6) }
}
const r0 = (a, c) => (a[1] + c[1]) / 2
