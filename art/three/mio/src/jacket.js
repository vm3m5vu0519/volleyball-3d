import { fitAtlas } from './strand.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { armPoint, armSkin, arm } from './body.js'
import { coatUV, sleeveUV, collarUV } from './paint.js'
import { tone, rim as edgeRim, cord, zipper, button, soften } from './cloth.js'
import { chainSkin, JACKET } from './rig.js'
// 半透明的白色短外套：從肩膀滑下來，掛在兩邊手肘上。澎澎的袖子、往外翻的大領（冰藍寬邊）、背後和前面兩片布
// [列, 半寬, 前, 後, 前面開口的一半（圈數）]
const shell = table([[216, 50, 14, 37, .2], [232, 51, 22, 39, .19], [255, 53, 32, 41, .185], [280, 55, 38, 42, .18], [305, 59, 42, 43, .18], [330, 63, 42, 44, .182], [350, 65, 42, 44, .185]])
const hem = v => 307 + 39 * smooth(.62, 1, Math.abs(2 * v - 1)), rim = v => 226 + 9 * Math.exp(-(((v - .5) / .17) ** 2)) + 22 * smooth(.45, 1, Math.abs(2 * v - 1)) + 44 * smooth(.68, .98, Math.abs(2 * v - 1))
export function jacketAt(row, v) { const [w, f, k, g] = shell(row), u = g + (1 - 2 * g) * v, a = smooth(235, 290, row), puff = 1 + .022 * a * Math.cos(u * 6.283 * 6 + .9 * Math.sin(row * .05)) + .012 * Math.sin(row * .12 + u * 8), [x, z] = section(((u % 1) + 1) % 1, w * puff, f * puff, k * puff, 2.3); return [x, Y(row), z] }
// 兩側靠手臂的地方跟著上臂走一點
const skinAt = (row, v) => { const e = smooth(.12, .3, v) * smooth(.88, .7, v), s = v < .5 ? 'L' : 'R', d = Math.min(Math.abs(v - .2), Math.abs(v - .8)), k = .45 * smooth(.16, .02, d) * smooth(290, 232, row); return chainSkin('jacket', JACKET, v * (JACKET.n - 1), row, [['chest', 1 - k], ['shoulder' + s, k + 0 * e]], 22) }
export const jacketChains = () => []
// 領子：A＝翻折線（靠近手臂），B＝往外翻的外緣，繞手臂一圈，各 8 個點。0＝正前、.25＝外側、.5＝背後、.75＝靠身體
const A = [[58, 243, 22], [74, 229, 14], [84, 220, -8], [76, 217, -28], [57, 221, -37], [46, 230, -33], [44, 250, -10], [49, 262, 13]], BB = [[74, 265, 35], [99, 253, 23], [113, 237, -8], [102, 228, -38], [71, 228, -51], [47, 234, -43], [43, 257, -12], [46, 285, 22]]
const ring = (P, u) => { const n = P.length, f = ((u % 1) + 1) % 1 * n, i = Math.floor(f), t = f - i, a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n], d = P[(i + 2) % n]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) }
const puff = table([[222, 8], [234, 14], [248, 17], [266, 18.5], [290, 18.5], [309, 19.5], [328, 20], [340, 18], [349, 11], [354, 5.5], [358, 3.4]])
const sleeveAt = (r, u) => { const a = u * 6.283, w = smooth(232, 262, r) * smooth(357, 341, r), f = (1.9 * Math.sin(r * .15 + 1.8 * Math.sin(a) + a) + 1.2 * Math.sin(r * .25 - a * 2 + 1.7) + .8 * Math.sin(a * 5 + r * .11)) * w + 1.1 * Math.sin(a * 9) * smooth(341, 354, r); return armPoint(r, u, puff(r)[0] + f, puff(r)[0] * .92 + f) }
// 大領整圈跟著手臂走，不連到胸口：以前靠身體的那一側黏在胸口上，手舉過頭就被拉成兩塊灰色板子（拉長 19 公分）
const armOf = () => [['upTwL', .7], ['upT0L', .3]]
// 手臂的大方向：從手臂中心往外（垂直手臂），陰影照這個算
const armDir = p => { const s = Math.sign(p[0]) || 1, [x, z] = arm(746 - p[1]), dx = Math.abs(p[0]) - x; return [s * dx, dx * .55, p[2] - z] }
export function jacket(b) { jacket0(b); fitAtlas(b) }
function jacket0(b) {
  b.tag('coat')
  // 背後和前面兩片：外面畫皺褶，裡面有自己的裡布，上下緣有厚度
  const PJ = (t, v, g = 0) => { const r = lerp(rim(v), hem(v), t), p = jacketAt(r, v), k = (t > .89 ? .982 : 1) + g / 55; return [p[0] * k, p[1] + (t > .97 ? .8 * Math.sin(v * 44) : 0), p[2] * k] }, sk = (t, v) => skinAt(lerp(rim(v), hem(v), t), v), SH = p => [(p[0] + smooth(6, -14, p[2]) * 13 * Math.sin((746 - p[1] - 236) * .062)) / 58 ** 2, .0012, p[2] / 42 ** 2]
  { const g0 = b.p.length / 3; b.loft({ ts: [...range(0, .86, .043), .885, .905, .95, 1], nA: 96, closed: false, line: 1.2, bands: [[-1, 'paint']], skin: sk, extra: (t, v) => coatUV(v, t), point: (t, v) => PJ(t, v) }); soften(b, g0, SH, .85) }
  { const g0 = b.p.length / 3; b.loft({ ts: range(.02, .98, .08), nA: 60, closed: false, flip: true, line: 0, bands: [[-1, 'linen']], shade: () => .4, skin: sk, point: (t, v) => PJ(t, v, -1.1) }); soften(b, g0, p => SH(p).map(v => -v), .85) }
  const VD = v => { const p = PJ(.5, v); return [p[0] / 58, 0, p[2] / 42] }
  edgeRim(b, { edge: v => PJ(1, v), out: VD, into: () => [0, 1, 0], th: 1, depth: 7, mat: 'orange2', lining: 'linen', nA: 96, closed: false, skin: ({ u }) => sk(1, u) })
  // 背後往外翻的領子，跟兩邊手臂上的大領接起來
  { const g0 = b.p.length / 3, K = table([[0, 0, .2], [.12, -2.4, 1.6], [.25, -1.6, 3.6], [.6, 9, 5], [1, 20, 6.4]]), cp = (t, v) => { const [d, o] = K(t), p = PJ(0, v), n = VD(v), wv = 1.1 * Math.sin(v * 38) * smooth(.3, 1, t); return [p[0] + n[0] * (o + wv), p[1] - d * lerp(.75, 1, smooth(0, .3, Math.abs(v - .5))), p[2] + n[2] * (o + wv)] }, V = q => lerp(.145, .855, q)
    b.loft({ ts: [0, .06, .12, .18, .25, .4, .5, .56, .7, .85, 1], nA: 66, closed: false, line: 1.2, bands: [[-1, 'white'], [.53, 'paint']], skin: (t, q) => sk(0, V(q)), extra: (t, q) => collarUV(q * 1.4 % 1, (t - .53) / .47), point: (t, q) => cp(t, V(q)) }); soften(b, g0, p => [p[0] / 58, .5, p[2] / 42], .8)
    b.loft({ ts: [0, .5, 1], nA: 66, closed: false, flip: true, line: 0, bands: [[-1, 'linen']], shade: () => .6, skin: (t, q) => sk(0, V(q)), point: (t, q) => { const p = cp(1 - t * .7, V(q)), n = VD(V(q)); return [p[0] - n[0] * .9, p[1], p[2] - n[2] * .9] } })
    cord(b, { mat: 'orange2', r: .5, skin: q => q.s, pts: range(0, 1, 1 / 50).map(q => ({ p: cp(1, V(q)), n: VD(V(q)), s: sk(0, V(q)) })) }) }
  // 前緣拉鍊、下襬束繩
  for (const [v, w] of [[.006, 1], [.994, -1]]) { zipper(b, { at: t => { const r = lerp(342, 296, t), p = jacketAt(r, v), q = jacketAt(r, v + w * .03), n = [p[2] * .02 + (p[0] > 0 ? .35 : -.35), 0, 1]; return { p: p.map((x, i) => x + [0, 0, .5][i] + (q[i] - x) * .25), n } }, w: 1.25, teeth: 18, tape: 'orange2', skin: skinAt(300, v), pull: 7, stop: .12 }) }
  for (const v of [.3, .7]) { const p = PJ(.95, v, .8), n = VD(v), s = sk(1, v); button(b, { c: p, n, r: 1.5, skin: s }); cord(b, { mat: 'orange2', r: .5, skin: s, pts: range(0, 1, .1).map(t => ({ p: [p[0] + n[0] * (1.2 + 1.5 * Math.sin(t * 3)) + 2 * Math.sin(t * 4), p[1] - 13 * t, p[2] + n[2] * (1.2 + 1.5 * Math.sin(t * 3))], n })) }); button(b, { c: [p[0] + n[0] * 1.6 + 2 * Math.sin(4), p[1] - 14, p[2] + n[2] * 1.6], n, r: 1.1, mat: 'gray', skin: s }) }
  for (const mirror of [false, true]) {
    // 袖子：薄膜布，反光和皺褶都畫在貼圖上
    const g0 = b.p.length / 3; b.loft({ ts: [...range(224, 348, 3), 349.5, 351, 352.5], nA: 56, closed: false, mirror, bands: [[0, 'paint']], line: 1.25, skin: armSkin, extra: (r, u) => sleeveUV(r, u), point: sleeveAt }); soften(b, g0, armDir, .8)
    // 袖口：一圈鬆緊帶，有直紋和滾邊
    { const g1 = b.p.length / 3, cf = (r, u) => armPoint(r, u, 3.6 + 1.5 * smooth(351, 352.6, r) * smooth(357.6, 356, r)); b.loft({ ts: [351, 351.8, 352.6, 353.6, 354.8, 356, 356.8, 357.6], nA: 60, mirror, caps: [false, true], bands: [[0, 'gray']], line: 1.1, skin: armSkin, point: cf }); soften(b, g1, armDir, .7); tone(b, g1, (p, i) => 1 + .09 * Math.cos((i % 60) / 60 * 6.283 * 20))
      cord(b, { mat: 'orange2', r: .55, mirror, skin: armSkin(352), pts: range(0, 1, 1 / 40).map(u => { const p = cf(353, u), q = armPoint(353, u, 9); return { p, n: q.map((v, i) => v - p[i]) } }) }) }
    // 往外翻的大領：翻折處是布、外緣是亮面的冰藍寬帶；底下接到袖子裡
    const pt = (t, u) => { const a = ring(A, u), c = ring(BB, u), o = 5 * Math.sin(Math.PI * clamp(t)), wv = 1.5 * Math.sin(u * 6.283 * 4 + 1) * clamp(t) ** 2; return [lerp(a[0], c[0], t) + .6 * o * Math.sin(u * 6.283), Y(lerp(a[1], c[1], t) - o * .8 + wv), lerp(a[2], c[2], t) + .6 * o * Math.cos(u * 6.283)] }
    const pt2 = (t, u) => { if (t >= 0) return pt(t, u); const a = ring(A, u), s = sleeveAt(240, u), k = smooth(0, 1, -t); return [lerp(a[0], s[0], k), lerp(Y(a[1]), s[1], k), lerp(a[2], s[2], k)] }
    const cdir = p => { const s = Math.sign(p[0]) || 1; return [s * (Math.abs(p[0]) - 72), 26, p[2] + 9] }
    const g2 = b.p.length / 3; b.loft({ ts: [-1, -.7, -.4, -.15, 0, .08, .2, .35, .5, .54, .58, .62, .7, .8, .9, 1], nA: 64, closed: false, mirror, bands: [[-2, 'white'], [.56, 'paint']], line: 1.25, skin: () => armOf(), extra: (t, u) => collarUV(u, (t - .56) / .44), point: pt2 }); soften(b, g2, cdir, .8)
    const g3 = b.p.length / 3; b.loft({ ts: [0, .15, .5, 1], nA: 64, closed: false, mirror, flip: true, bands: [[-2, 'orange'], [.15, 'linen']], line: 0, shade: t => t < .16 ? .4 : .9, skin: () => armOf(), point: (t, u) => { const p = pt2(1 - t * .9, u); return [p[0] - 1.1 * Math.sin(u * 6.283), p[1] - 1.5 * Math.min(1, t * 6), p[2] - 1.1 * Math.cos(u * 6.283)] } }); soften(b, g3, p => cdir(p).map(v => -v), .7)
    cord(b, { mat: 'orange2', r: .6, mirror, skin: armOf(), pts: range(0, 1, 1 / 64).map(u => ({ p: pt2(1, u), n: [Math.sin(u * 6.283), .4, Math.cos(u * 6.283)] })) })
    cord(b, { mat: 'gray2', r: .26, nA: 4, line: 0, mirror, skin: armOf(), pts: range(0, 1, 1 / 64).map(u => { const p = pt2(.47, u); return { p: [p[0], p[1] + .35, p[2]], n: [Math.sin(u * 6.283), 1, Math.cos(u * 6.283)] } }) })
  }
}
