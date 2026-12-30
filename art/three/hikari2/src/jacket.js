import { fitPaint } from './hair.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { armPoint, armSkin } from './body.js'
import { chainSkin, JACKET } from './rig.js'
import { soften } from './cloth.js'
import { nylonUV } from './paint.js'
const offArm = p => { const c = armPoint(746 - p[1], 0, -99), s = Math.sign(p[0]) || 1; return [p[0] - s * c[0], 0, p[2] + 12] }
// 黑色光面短外套：從肩膀滑下來，掛在兩邊手肘上。澎袖、往外翻的大領（黑色、黃色滾邊、拉鍊齒）、背後和前面兩片布、兩邊袖子外側各垂一條黃色織帶、袖口黑帶黃框扣
// [列, 半寬, 前, 後, 前面開口的一半（圈數）]
const shell = table([[216, 50, 14, 37, .2], [232, 51, 22, 39, .19], [255, 53, 32, 41, .185], [280, 55, 38, 42, .18], [305, 59, 42, 43, .18], [330, 63, 42, 44, .182], [350, 65, 42, 44, .185]])
const hem = v => 308 + 14 * smooth(.62, 1, Math.abs(2 * v - 1)) + 2 * Math.sin(v * 21 + .6) * smooth(1, .8, Math.abs(2 * v - 1)), rim = v => 236 - 11 * smooth(0, .62, Math.abs(2 * v - 1)) + 23 * smooth(.62, 1, Math.abs(2 * v - 1))
export function jacketAt(row, v) { const [w, f, k, g] = shell(row), u = g + (1 - 2 * g) * v, a = smooth(235, 290, row), puff = 1 + .028 * a * Math.cos(u * 6.283 * 9 + .7 * Math.sin(row * .06)) + .02 * Math.sin(row * .21 + u * 8), [x, z] = section(((u % 1) + 1) % 1, w * puff, f * puff, k * puff, 2.3); return [x, Y(row), z] }
// 兩側靠手臂的地方跟著上臂走一點
const skinAt = (row, v) => { const e = smooth(.12, .3, v) * smooth(.88, .7, v), s = v < .5 ? 'L' : 'R', d = Math.min(Math.abs(v - .2), Math.abs(v - .8)), k = .45 * smooth(.16, .02, d) * smooth(290, 232, row); const C = chainSkin('jacket', JACKET, v * (JACKET.n - 1), row, [['chest', 1 - k], ['shoulder' + s, k]], 22), h = .6 * e * smooth(284, 312, row); return h ? [...C.map(([n, w]) => [n, w * (1 - h)]), ['hips', h]] : C }
// 袖子外側垂下來的黃色織帶，兩邊各一條，4 節：[x, 列, z]
const CORD = [[90.5, 227, 8], [101, 241, 9], [109.4, 257, 9.5], [118.4, 275, 10], [131, 292, 10.5], [142, 309, 11]], CT = table(CORD.map((q, i) => [i, ...q]))
// 大領的搖擺骨：每側四條、各兩節，根部跟上臂，外緣靠重力往下塌（抬手時不會像板子立起來）
const CU = [0, .25, .5, .75]
export const jacketChains = () => [...['L', 'R'].map(S => ({ name: 'cord' + S, parent: 'upTw' + S, pts: [1, 2, 3, 4, 5].map(i => { const [x, r, z] = CT(i); return [S === 'L' ? x : -x, Y(r), z] }), stiff: 16, grav: 40 })), ...COLLAR]
const cordSkin = i => { if (i <= 1) return [['upTwL', 1]]; const k = Math.min(3, Math.floor(i - 1)), s = i - 1 - k, a = clamp(.5 - s), n = k < 3 ? clamp(s - .5) : 0; return [['cordL_' + k, 1 - a - n], [k ? 'cordL_' + (k - 1) : 'upTwL', a], ...(n ? [['cordL_' + (k + 1), n]] : [])] }
// 領子：A＝翻折線（靠近手臂），B＝往外翻的外緣，繞手臂一圈，各 8 個點。0＝正前、.25＝外側、.5＝背後、.75＝靠身體
const A = [[58, 238, 22], [73, 223, 14], [82, 213, -8], [74, 212, -28], [56, 219, -37], [46, 230, -33], [44, 250, -10], [49, 262, 13]], BB = [[65, 272, 38], [92, 246, 34], [116, 214, 6], [100, 210, -35], [74, 220, -50], [47, 236, -45], [42, 262, -12], [45, 290, 26]]
const ring = (P, u) => { const n = P.length, f = ((u % 1) + 1) % 1 * n, i = Math.floor(f), t = f - i, a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n], d = P[(i + 2) % n]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) }
const puff = table([[222, 8], [234, 12], [248, 14.4], [264, 15], [280, 11.6], [296, 14.6], [314, 21.4], [330, 23], [341, 18.4], [349, 10.5], [354, 5.5], [358, 3.4]])
const sleeveAt = (r, u) => { const a = u * 6.283, w = smooth(232, 262, r) * smooth(357, 341, r), f = (2.3 * Math.sin(r * .15 + 1.6 * Math.sin(a) + a) + .8 * Math.sin(r * .24 - a * 2 + 1.7) + .5 * Math.sin(a * 3 + r * .11)) * w + 1.1 * Math.sin(a * 9) * smooth(341, 354, r); return armPoint(r, u, puff(r)[0] + f, puff(r)[0] * .92 + f) }
const COLLAR = ['L', 'R'].flatMap(S => CU.map((u, i) => { const a = ring(A, u), c = ring(BB, u), q = S === 'L' ? 1 : -1; return { name: 'collar' + i + S, parent: 'upTw' + S, stiff: 34, grav: 30, pts: [0, .5, 1].map(t => { const p = a.map((v, k) => lerp(v, c[k], t)); return [q * p[0], Y(p[1]), p[2]] }) } }))
// 大領：翻折線跟手臂，往外翻的部分跟上面那幾條搖擺骨
const armOf = (t = 0, u = 0) => { const w = smooth(.02, .3, t), o = [['upTwL', .7 * (1 - w)], ['upT0L', .3 * (1 - w)]]; if (w <= 0) return o; const f = ((u % 1) + 1) % 1 * 4, i = Math.floor(f) % 4, e = f - Math.floor(f), b = smooth(.35, .75, t); for (const [c, k] of [[i, 1 - e], [(i + 1) % 4, e]]) for (const [n, z] of [[0, 1 - b], [1, b]]) if (k * z * w > .001) o.push([`collar${c}L_${n}`, k * z * w]); return o }
// 尼龍布的反光：照位置把顏色混亮一點（灰紫色），一塊一塊、邊緣俐落
const SH = [[0x50, 0x50, 0x5c], [0x2a, 0x29, 0x32]], sheen = (b, from, f) => { for (let i = from; i < b.p.length / 3; i++) { const t = f([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], i - from); if (t > 0) for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], SH[0][q] / 255, t); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], SH[1][q] / 255, t) } } }
export function jacket(b) { jacket0(b); fitPaint(b) } // 布料圖下面多了頭髮那一塊，座標跟著縮
function jacket0(b) {
  b.tag('coat')
  // 背後和前面兩片：外面黑色，裡面藍紫色內裡，下緣一圈羅紋
  const RT = [...range(0, .86, .078), .89, .92, .96, 1], sp = (t, v, g = 0) => { const r = lerp(rim(v), hem(v), t), p = jacketAt(r, v), rib = t > .89 ? .972 + .004 * Math.cos(v * 6.283 * 40) : 1, l = Math.hypot(p[0], p[2]) || 1; return [p[0] * rib + g * p[0] / l, p[1], p[2] * rib + g * p[2] / l] }
  { const g0 = b.p.length / 3; b.loft({ ts: RT, nA: 64, closed: false, line: 1, bands: [[-1, 'paint'], [.89, 'black']], extra: (t, v) => nylonUV(.04 + .92 * v, lerp(238, 306, t)), skin: (t, v) => skinAt(lerp(rim(v), hem(v), t), v), point: (t, v) => sp(t, v) }); soften(b, g0, p => [p[0] / 62 ** 2, .004, p[2] / 44 ** 2], .86) }
  b.loft({ ts: RT, nA: 64, closed: false, flip: true, line: 0, bands: [[-1, 'lining']], skin: (t, v) => skinAt(lerp(rim(v), hem(v), t), v), point: (t, v) => sp(t, v, -1.3) })
  { const CL = table([[0, .3, 5, -1.6], [.16, .2, -2.5, -.2], [.32, .9, -5, 2.6], [.5, .5, -2.5, 6], [.75, 0, 5, 9], [1, 0, 13, 10.6]]), nb = v => { const p = jacketAt(rim(v), v), l = Math.hypot(p[0] / 1.4, p[2]) || 1; return [p, [p[0] / 1.4 / l, 0, p[2] / l]] }, cp = (t0, v, g = 0) => { const t = t0 * lerp(.12, 1, smooth(0, .15, Math.min(v - .165, .835 - v)) ** .6), [, dr, out] = CL(t), dd = 1 - .25 * smooth(0, .3, Math.abs(v - .5)), q = [-.02, -.01, 0, .01, .02].map(d => nb(v + d)), p = [0, 1, 2].map(i => q.reduce((a, c) => a + c[0][i] / 5, 0)), n = q[2][1], o = [p[0] + n[0] * (out + g), p[1] - dr * dd - .8 * Math.sin(v * 38) * t, p[2] + n[2] * (out + g)], ee = smooth(.24, 0, Math.min(v - .165, .835 - v)); if (ee <= 0) return o; const a = ring(A, .79), c = ring(BB, .79), z = [lerp(a[0], c[0], t) * Math.sign(p[0]), Y(lerp(a[1], c[1], t) + 4 * Math.sin(Math.PI * Math.min(1, t))) + g * .5, lerp(a[2], c[2], t) - g * .5]; return o.map((w, i) => lerp(w, z[i], ee)) }, V0 = .165, V1 = .835, g1 = b.p.length / 3, TS = [0, .16, .32, .5, .62, .75, .88, .95, 1], sk = v => skinAt(rim(v), v)
    b.loft({ ts: TS, nA: 32, closed: false, flip: true, bands: [[-1, 'lining'], [.88, 'trim'], [.95, 'black']], line: 1.1, skin: (t, u) => sk(lerp(V0, V1, u)), point: (t, u) => cp(t, lerp(V0, V1, u)) })
    for (let i = g1; i < b.p.length / 3; i++) { const j = Math.floor((i - g1) / 33), t = TS[Math.min(8, j)], k = smooth(.2, 1, t); if (j > 6) break; for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp([.17, .165, .20][q], [.23, .225, .27][q], k); b.t[i * 3 + q] = lerp([.09, .088, .11][q], [.115, .11, .14][q], k) } }
    b.loft({ ts: [0, 1], nA: 32, closed: false, bands: [[-1, 'jacket0']], line: 0, skin: (t, u) => sk(lerp(V0, V1, u)), point: (t, u) => cp(1 - .55 * t, lerp(V0, V1, u), -1.1) })
    for (const v of range(V0 + .01, V1 - .01, .0085)) b.strand({ id: 0, mat: 'tooth', blunt: true, nA: 3, line: .25, calm: .3, skin: () => sk(v), pts: [[.96, .5], [1.0, .7]].map(([t, g], i) => { const p = cp(t, v, g); return { p: [p[0], p[1] - 1.1 * i, p[2]], n: [p[0], 0, p[2]], w: .5, th: .4, row: 0 } }) }) }
  const edge = (t, w, mat, g, v0 = 0, v1 = 1) => b.strand({ id: 0, mat, nA: 5, line: .6, calm: .6, skin: q => skinAt(q.row, q.v), pts: range(v0, v1, .02).map(v => { const p = sp(t, v, g); return { v, p, n: [p[0], 0, p[2]], w, th: .7, row: 746 - p[1] } }) })
  edge(.885, .8, 'trim', .3, .11, .89)
  // 前緣：紫色滾邊和拉鍊齒
  for (const [v, s] of [[.004, 1], [.996, -1]]) { b.strand({ id: 0, mat: 'trim', nA: 6, line: .7, calm: .4, skin: q => skinAt(q.row, v), pts: range(266, 318, 6).map(r => { const p = [-9, -4, 0, 4, 9].map(d => jacketAt(r + d, v)).reduce((a, q) => a.map((c, i) => c + q[i] / 5), [0, 0, 0]); return { p, n: [s * .3, 0, 1], w: 1.7, th: .8, row: r } }) })
    for (const r of range(268, 315, 2.7)) { const p = [-9, -4, 0, 4, 9].map(d => jacketAt(r + d, v)).reduce((a, q) => a.map((c, i) => c + q[i] / 5), [0, 0, 0]); b.strand({ id: 0, mat: 'tooth', blunt: true, nA: 3, line: .3, calm: .3, skin: () => skinAt(r, v), pts: [[-2.6, 0], [-.6, .1]].map(([d]) => ({ p: [p[0] + s * d, p[1], p[2] + .9], n: [0, 0, 1], w: .5, th: .4, row: r })) }) } }
  for (const mirror of [false, true]) {
    // 袖子：澎的、黑色尼龍，袖口收緊
    const g0 = b.p.length / 3; b.loft({ ts: [...range(238, 340, 6.8), 345, 349.4, 350.5, 354, 358, 362, 363], nA: 34, closed: false, mirror, caps: [false, true], bands: [[0, 'paint']], line: 1.15, extra: (r, u) => nylonUV(u, r), skin: armSkin, point: (r, u) => r > 349.9 ? armPoint(r, u, 4.6 + (r > 362.5 ? -2 : 0) + .28 * Math.cos(u * 6.283 * 22), 4.4 + (r > 362.5 ? -2 : 0) + .28 * Math.cos(u * 6.283 * 22)) : sleeveAt(r, u) })
    soften(b, g0, offArm, .55)
    // 往外翻的大領：靠手臂是藍紫內裡，外緣一圈寬寬的亮紫色，最邊緣是拉鍊齒
    const straight = u => { const n = BB.length, f = ((u % 1) + 1) % 1 * n, i = Math.floor(f), q = f - i; return BB[i].map((v, k) => lerp(v, BB[(i + 1) % n][k], q)) }
    const pt = (t, u) => { const a = ring(A, u), c0 = ring(BB, u), c1 = straight(u), kk = .85 * smooth(.02, .14, u) * smooth(.5, .36, u), c = c0.map((v, i) => lerp(v, c1[i], kk)); if (t < 0) { const s = sleeveAt(240, u), k = smooth(0, 1, -t); return [lerp(a[0], s[0], k), lerp(Y(a[1]), s[1], k), lerp(a[2], s[2], k)] } const o = 5 * Math.sin(Math.PI * clamp(t)), q = [lerp(a[0], c[0], t), lerp(a[1], c[1], t) - o * .8, lerp(a[2], c[2], t)]; const wv = 1.7 * Math.sin(u * 18.85 + .8) * clamp(t) ** 1.5; return [q[0] + .6 * o * Math.sin(u * 6.283), Y(q[1] + wv), q[2] + .6 * o * Math.cos(u * 6.283)] }
    const c0 = b.p.length / 3
    b.loft({ ts: [-1, -.6, -.15, 0, .08, .2, .35, .5, .65, .8, .88, .96, 1], nA: 44, mirror, bands: [[-2, 'paint'], [-.15, 'lining'], [.88, 'trim'], [.96, 'black']], line: 1.15, extra: (t, u) => t <= -.15 ? nylonUV(u, 236 - 10 * t) : [0, 0], skin: (t, u) => armOf(t, u), point: pt })
    // 領面的亮面反光：靠外緣一段一段的灰光
    { const TS = [-1, -.6, -.15, 0, .08, .2, .35, .5, .65, .8, .88, .96, 1], M0 = b.p.length / 3 - c0; for (let i = c0; i < b.p.length / 3; i++) { if (b.c[i * 3] > .5 || b.a[i * 4] > 4.5) continue; const t = b.a[i * 4 + 1], u = clamp(((i - c0) % 44) / 44); if (t < 0 || t > .87) continue; const k = .75 * smooth(.34, .5, t) * smooth(.84, .7, t) * Math.max(smooth(.04, .10, u) * smooth(.24, .17, u), smooth(.40, .45, u) * smooth(.58, .52, u)); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.37, .37, .43][q], k); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.20, .2, .24][q], k) } } }
    b.loft({ ts: [0, .15, .4, .7, 1], nA: 44, mirror, bands: [[-2, 'paint']], line: 0, extra: (t, u) => nylonUV(u, 238 + 60 * t), skin: (t, u) => armOf(1 - t * .9, u), point: (t, u) => { const p = pt(1 - t * .9, u); return [p[0] - .9 * Math.sin(u * 6.283), p[1] - 1.3 * Math.min(1, t * 3), p[2] - .9 * Math.cos(u * 6.283)] } })
    const up = (t, u, g) => { const p = pt(t, u), a = pt(t, u + .01), c = pt(Math.min(1, t + .03), u), d = pt(Math.max(0, t - .03), u), e = a.map((v, i) => v - p[i]), f = c.map((v, i) => v - d[i]); let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1; n = n.map(v => v / l); return { p: p.map((v, i) => v + n[i] * g), n } }
    for (const [t, w, m] of [[.86, .3, 'ink']]) b.strand({ id: 0, mat: m, mirror, nA: 3, line: 0, calm: .9, skin: q => armOf(.86, q.u), pts: range(0, 1, .025).map(u => ({ u, ...up(t, u, .2), w, th: .25, row: 0 })) })
    const FD = [[.07, .035], [.2, -.02], [.33, -.05], [.62, .03]]; for (const [u, d] of FD) b.strand({ id: 0, mat: 'ink', mirror, nA: 3, line: 0, calm: .9, skin: q => armOf(q.t, u + d * q.t), pts: range(.02, .94, .08).map(t => ({ t, ...up(t, u + d * t, .2), w: .26 * Math.sin(Math.PI * lerp(.2, .97, t)), th: .22, row: 0 })) })
    for (const u of range(0, 1, 1 / 112)) { const a = up(.955, u, .7), c = up(.995, u, .5); b.strand({ id: 0, mat: 'tooth', mirror, blunt: true, nA: 3, line: .25, calm: .3, skin: () => armOf(1, u), pts: [a, c].map(q => ({ ...q, w: .75, th: .5, row: 0 })) }) }
    // 黃色織帶：上端一個黑扣環，中段一截套環，尾端斜切
    const tape = (i0, i1, w, mat, g, th = .7) => b.strand({ id: 0, mat, blunt: true, mirror, nA: 7, line: .8, calm: .4, skin: q => cordSkin(q.i), pts: range(i0, i1, .2).map(i => { const [x, r, z] = CT(i); return { i, p: [x + g * .8, Y(r) + g * .3, z + g * .5], n: [.85, .25, .5], w: typeof w === 'function' ? w(i) : w, th, row: r } }) })
    tape(0, 5, i => 2.7 * (i > 4.6 ? .82 : 1), 'gold', 1.2); tape(1.7, 2.1, 3.4, 'black', 1.4, 1.4); tape(.02, .5, 3.5, 'black', 1.4, 1.3)
    for (const e of [.72, -.72]) b.strand({ id: 0, mat: 'sole2', mirror, nA: 3, line: 0, calm: .9, skin: q => cordSkin(q.i), pts: range(.6, 4.6, .4).map(i => { const [x, r, z] = CT(i); return { i, p: [x + 1.6, Y(r) + .5 + e * .7, z + .95 + e * 1.9 * -1], n: [.85, .25, .5], w: .2, th: .16, row: r } }) })
    // 領片下段的小黃片
    b.strand({ id: 0, mat: 'gold', mirror, blunt: true, nA: 6, line: .6, calm: .7, skin: () => armOf(.55, .955), pts: [.34, .44, .56, .68].map(t => ({ ...up(t, .955, .6), w: 2.5, th: .6, row: 0 })) })
    // 袖口：黑色寬帶＋黃色「框」扣，扣在朝外那一側
    const cuff = (r, u, g) => armPoint(r, u, 5.1 + g, 4.9 + g)
    for (const r of [351.6, 361.4]) b.strand({ id: 0, mat: 'black', mirror, blunt: true, nA: 5, line: .6, calm: .4, skin: () => armSkin(r), pts: range(0, 1, .05).map(u => { const p = cuff(r, u, 0); return { p, n: [p[0] - 140, 0, p[2]], w: 1.1, th: .7, row: r } }) })
    const bar = (P, w = 1.05) => b.strand({ id: 0, mat: 'gold', mirror, blunt: true, nA: 6, line: .7, calm: .5, skin: q => armSkin(q.row), pts: P.map(([r, u]) => { const p = cuff(r, u, 1), c = armPoint(r, 0, -99); return { p, n: [p[0] - c[0], 0, p[2] - c[2]], w, th: .7, row: r } }) })
    for (const r of [352.8, 360]) bar(range(.02, .34, .04).map(u => [r, u])); bar([352.8, 356.4, 360].map(r => [r, .18]), 1.5); bar([352.8, 356.4, 360].map(r => [r, .02])); bar([352.8, 356.4, 360].map(r => [r, .34]))
  }
}
