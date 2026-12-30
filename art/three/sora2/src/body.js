import { MAT, table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { shoe } from './shoemesh.js'
import { line, armKit } from './armmesh.js'
import { fitPaint } from './hair.js'
import { torsoUV, shortsRow, legUV, pattern, SIZE, T } from './paint.js'
import { along } from './rig.js'
import { HAND, at } from './hand.js'
const ARM = armKit()
export const armPoint = ARM.armPoint
// Measured from the turnaround sheet: [row, half width, front, back]
export const torso = table([
  [156, 15.5, 11, 21], [166, 16, 11, 24], [170, 25, 13, 27], [174, 37, 16, 29], [178, 45, 19, 31], [186, 49, 24, 33], [196, 49.5, 31, 34], [206, 49, 40, 35.5], [216, 47, 48, 35.5], [226, 45.5, 54, 33], [236, 43.5, 55, 30], [246, 41, 51.5, 28],
  [256, 39, 48, 27.5], [266, 38, 46, 28], [278, 38.5, 45, 28.5], [290, 41.5, 45, 28.5], [300, 46, 46, 27], [310, 49, 47, 26.5], [320, 53.5, 47, 30], [330, 55, 47, 34], [340, 58.5, 44, 39], [350, 61.5, 43, 42.5], [360, 64, 41, 44.5], [370, 65.5, 39.5, 44.5], [380, 65, 38, 41], [388, 60, 35, 36], [394, 50, 27, 29]])
// [row, centre x, half width, centre z, half depth]
export const leg = table([[378, 35, 32.4, 1, 38], [392, 36, 32.2, 2, 36], [410, 36, 32, 2.5, 34.5], [430, 35, 30, 3, 32.5], [450, 34.5, 27, 3, 29.5], [470, 34, 23.5, 2, 26.5], [490, 33.5, 20, 1.5, 23], [510, 32.5, 17.9, 1.5, 21.5], [530, 33, 16.2, -.5, 21.5], [550, 35.5, 16.6, -7, 21.5], [570, 37, 18.2, -12.5, 21], [590, 37.8, 19.4, -14.4, 21], [610, 37.6, 16.8, -14, 18.4], [630, 37.2, 12.9, -13, 15.2], [650, 36.3, 10.5, -12, 13.2], [670, 35.4, 9.8, -11.2, 12.2], [692, 35, 10.6, -11, 12.8], [706, 35.4, 10.4, -10.6, 13], [720, 35.6, 10.2, -10.4, 12.8]])
export const torsoSkin = along([[142, 'head'], [156, 'neck2'], [168, 'neck'], [184, 'chest2'], [216, 'chest2'], [242, 'chest'], [260, 'chest'], [282, 'spine2'], [300, 'spine2'], [320, 'spine'], [332, 'spine'], [352, 'hips']])
const armBones = along([[176, 'chest2'], [184, 'clavicleL'], [193, 'shoulderL'], [202, 'upperArmL'], [212, 'upT0L'], [221, 'upT0L'], [238, 'upTwL'], [262, 'upTwL'], [279, 'elbowL'], [296, 'lowerArmL'], [308, 'foTw1L'], [330, 'foTw2L'], [342, 'foTw2L'], [360, 'handL']])
// 手腕那一段：前臂、手、護腕、手套都用同一條（跟 handmesh.js 的 handW 一樣），彎手腕時才不會有台階
export const armSkin = r => { const k = smooth(330, 353.6, r), o = armBones(Math.min(r, 330)); return k <= 0 ? o : k >= 1 ? [['handL', 1]] : [...o.map(([n, w]) => [n, w * (1 - k)]), ['handL', k]] }
export const legSkin = along([[402, 'hips'], [426, 'hipL'], [452, 'thT0L'], [458, 'thT0L'], [472, 'thT1L'], [486, 'thT1L'], [510, 'upperLegL'], [531, 'kneeL'], [554, 'lowerLegL'], [668, 'lowerLegL'], [682, 'ankleL'], [694, 'footL']])
// 胯和大腿根的權重：短褲、打底褲、底下的皮膚都用同一套，只看點的位置。每項是 [後側, 前側]：
//   a 從哪一列開始離開骨盆、b 哪一列剛好是半轉的 hip 骨、c 哪一列完全跟大腿、on 以下接回 legSkin
//   後側從腰頭一路平均分到褲口下面，蹲到 105～125 度時每一排最多伸長兩倍左右，褲口就會順著大腿走
const SEAT = { a: [326, 380], b: [389, 403], c: [424, 426], on: 452 }, evenly = (a, b, x) => lerp(clamp((x - a) / (b - a)), smooth(a, b, x), .15)
const seatMix = (row, z) => { const k = smooth(28, -34, z), [a, b, c] = ['a', 'b', 'c'].map(n => lerp(SEAT[n][1], SEAT[n][0], k)); return [evenly(a, b, row), evenly(b, c, row)] }
const four = o => { const L = Object.entries(o).filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / t]) }
// 一條腿（褲管、大腿皮膚）
const thighSkin = p => { const row = 746 - p[1]; if (row > SEAT.on) return legSkin(row); const [m, t] = seatMix(row, p[2]); return four({ hips: 1 - m, hipL: m * (1 - t), thT0L: m * t }) }
// 骨盆那一整塊：左右各跟自己的腿，中線兩邊平均；cr 是褲襠的列數（褲子左右分開做的才要給，褲襠以下只跟自己那條腿）
const pelvisSkin = (p, cr) => { const row = 746 - p[1], base = torsoSkin(row), [m, t] = seatMix(row, p[2]), q0 = smooth(-26, 26, p[0]), q = cr ? lerp(q0, 1, smooth(cr - 10, cr + 6, row)) : q0; if (m < .004) return base; const o = Object.fromEntries(base.map(([n, w]) => [n, w * (1 - m)])); return four({ ...o, hipL: m * (1 - t) * q, hipR: m * (1 - t) * (1 - q), thT0L: m * t * q, thT0R: m * t * (1 - q) }) }
const sole = z => { const k = smooth(16, 40, z); return [['footL', 1 - k], ['toeL', k]] }
// 左右不對稱的肌肉：[列, 外側, 內側, 前, 後]
const muscle = table([[416, 0, 0, 0, 0], [440, 1.6, .4, 1.8, 0], [470, 1, 1.2, 1.2, .4], [492, .2, 1.7, .4, .4], [512, .2, .8, .2, 0], [530, .5, .3, .4, 0], [546, -.9, -.9, -.6, .2], [558, .4, -1.1, -.4, .8], [574, 1.7, -.2, 0, 1.3], [598, .4, 2, .2, 1.4], [618, -.5, 1.2, .2, .4], [642, -.7, -.3, 0, -.3], [668, 0, 0, 0, 0], [684, .9, .5, 0, 0], [694, 0, 0, 0, 0], [706, -2, -2, -1.5, -1.5], [716, -3, -3, -2, -2]])
export const legPoint = (row, u, grow = 0) => { const [cx, w, cz, d] = leg(row), a = u * Math.PI * 2, c = Math.cos(a), cap = c > 0 ? 1.5 * Math.exp(-(((row - 526) / 11) ** 2)) * c ** 3 : -.9 * Math.exp(-(((row - 534) / 9) ** 2)) * c * c; const m = muscle(row), S = Math.sin(a); return [cx + (w + grow + (S > 0 ? m[0] : m[1])) * S, Y(row), cz + (d + grow + (c > 0 ? m[2] : m[3])) * c + cap] }
const both = f => { f(false); f(true) }
// 前臂在手腕前慢慢從圓變成手掌根的扁，最後一圈直接交給手（HAND.build 用同一圈點）
const WRIST = 337.6
const palm = table([[-20, 7.4, 8.4, -.6], [-12, 7, 8.2, -.5], [-7, 6.7, 8.3, -.3], [0, 6.4, 8.6, .1]]), palmPoint = (t, u) => { const [th, w, s] = palm(t), a = u * Math.PI * 2; return at(t, Math.sin(a) * th, Math.cos(a) * w + s) }
const foreArm = (r, u) => { const k = smooth(312, 344, r), p = armPoint(Math.min(r, 357), u); return k <= 0 ? p : p.map((v, i) => lerp(v, palmPoint((r - 351) / .894, u)[i], k)) }
const ball = (p, n) => { const s = Math.sign(p[0]) || 1, q = [(p[0] - s * 38) / 26, (p[1] - Y(212)) / 36, (p[2] + 9) / 22], l = Math.hypot(...q) || 1, k = .85 * smooth(Y(222), Y(204), p[1]) * smooth(26, 40, Math.abs(p[0])), m = q.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
const ballSoft = (p, n) => { const m = ball(p, n), k = smooth(50, 38, Math.abs(p[0])); return n.map((v, i) => lerp(v, m[i], k)) }
const SKIN_IN = .5, skinIn = r => lerp(1.5, SKIN_IN, smooth(180, 194, r)) * smooth(166, 176, r), SHO = ARM.shoulder({ inset: SKIN_IN, torso, torsoSkin, bones: armBones })
const WO = at(0, 0, 0), WD = (() => { const q = at(1, 0, 0).map((v, i) => v - WO[i]), l = Math.hypot(...q); return q.map(v => v / l) })()
const wrist = (p, n) => { const q = p.map((v, i) => v - WO[i]), t = q[0] * WD[0] + q[1] * WD[1] + q[2] * WD[2], k = .88 * smooth(-62, -34, t) * smooth(24, 6, t); if (k <= 0) return n; const r = q.map((v, i) => v - WD[i] * t), l = Math.hypot(...r) || 1, m = r.map((v, i) => v / l * k + n[i] * (1 - k)), g = Math.hypot(...m) || 1; return m.map(v => v / g) }
const HEMS = u => { const q = smooth(.18, .33, u) * smooth(.88, .66, u); return lerp(390 + 6.5 * Math.cos((u - .75) * Math.PI * 2), 414, q) } // 褲口：外側高、內側低；後面多蓋一段，低姿勢和飛撲時才不會露出來
export const skin = b => { b.den = [.45, .62]; skinMesh(b); b.den = null }
function skinMesh(b) {
  b.tag('base'); const G0 = b.p.length / 3
  both(mirror => {
    // 肩頭是從身體長出來的一整片，接到上臂；手肘那一段排得密，彎起來才有骨頭的角
    ARM.limb(b, { SHO, raw: true, rows: [...range(316, WRIST - 1, 3), WRIST], bend: armSkin, point: foreArm, mirror, normalFrom: (p, n) => (Math.abs(p[0]) > 70 ? wrist : ballSoft)(p, n) })
    b.loft({ raw: true, ts: [...range(379, 443, 2.5), 447, 452, ...range(462, 498, 12), ...range(506, 560, 6), ...range(570, 690, 10), 698, 706, 714, 720], nA: 28, mirror, bands: [[0, 'skin']], skin: (r, u, p) => thighSkin(p), shade: (r, u) => .8 * (1 - smooth(HEMS(u) + 2, HEMS(u) + 8, r)), point: (r, u) => legPoint(r, u, -3 * smooth(1, -7, r - HEMS(u))) })
  })
  blush(b, G0, WARM); shineSkin(b)
}
const WARM = [[33, Y(527), 21, 15, .55], [61, Y(190), -2, 15, .4], [14, Y(185), 20, 6, .16], [96, Y(280), -27, 11, .55], [35, Y(686), -8, 13, .3], [35, Y(404), 26, 20, .22], [82, Y(262), 0, 14, .16]]
const blush = (b, from, L) => { for (let i = from; i < b.p.length / 3; i++) { const x = Math.abs(b.p[i * 3]), y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; let k = 0; for (const [a, c, d, r, w] of L) k = Math.max(k, w * Math.exp(-((x - a) ** 2 + (y - c) ** 2 + (z - d) ** 2) / r ** 2)); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], [.965, .66, .6][q], k); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [.84, .5, .47][q], k) } } }
function shineSkin(b) {
  const put = (mirror, f, w, n, m = 'gloss', skin) => b.strand({ id: 0, mat: m, mirror, nA: 5, line: 0, calm: .9, skin: q => skin(q.row, q.p), pts: range(0, 1, 1 / 14).map(t => { const { p, row, k = 1 } = f(t); return { p, n: n(t), w: Math.max(.04, w * k * Math.sin(Math.PI * lerp(.04, .96, t)) ** .8), th: .1, row } }) })
  const leg1 = (r0, r1, u0, u1, w, mir, m) => put(mir, t => { const row = lerp(r0, r1, t), u = lerp(u0, u1, t); return { p: legPoint(row, u, .12), row } }, w, t => { const a = lerp(u0, u1, t) * 6.283; return [Math.sin(a), .05, Math.cos(a)] }, m, (r, p) => thighSkin(p))
  for (const mir of [false, true]) { const s = mir ? .06 : -.02 // 光從她右前方來
    leg1(424, 486, s, s + .012, 1.15, mir); leg1(434, 466, s + .034, s + .038, .4, mir); leg1(572, 642, s + .014, s + .024, .8, mir); leg1(648, 662, s + .024, s + .024, .45, mir)
    if (!mir) { leg1(512, 522, -.05, -.045, 1.3, mir); leg1(541, 546, -.085, -.03, .42, mir, 'fold'); leg1(546, 541, .03, .085, .42, mir, 'fold'); leg1(521, 533, .118, .105, .3, mir, 'fold') }
    leg1(531, 534, .43, .57, .4, mir, 'fold')
    /* 肩膀和上臂的亮條拿掉：它從邊緣露出來會變成破碎的白塊 */ }
}
export function hands(b) {
  both(mirror => { b.tag('hand'); HAND.build(b, { mirror, line: 1.25, crease: 0xc98a7d, nail: 0xffd9cd, nailDark: 0xeab3a5, pink: 0xfbbcae, pinkDark: 0xd8948a, ring: Array.from({ length: 28 }, (_, m) => ({ p: foreArm(WRIST, m / 28), skin: armSkin(WRIST) })) }) })
}
// The neck itself: from the base of the skull and the underside of the jaw down into the collar: [row, half width, front, back]
const oldNeck = table([[114, 11.8, 2, 18], [124, 12.1, 4.5, 19], [134, 12.2, 7.2, 19], [143, 12.2, 9, 18.8], [152, 12.5, 9.8, 19], [162, 14, 10.2, 21], [176, 17, 11, 24]])
import { neckShape, neckPoint, yokePoint, followNeck, neckShade } from './neck.js'
// 脖子和胸口外面看得到的那一層皮膚（取比較外面的）
const neckBase = (r, u, g = 0) => { const n = neckPoint(r, u, g), R = Math.max(r, 166), [w, f, k] = torso(R), q = skinIn(R) + .6 - g, [x, z] = section(u, w - q, f - q, k - q, 2.2), t = clamp((r - 156) / 10) ** 2, c = [lerp(n[0], x, t), Y(r), lerp(n[2], z, t)]; return r > 156 && Math.hypot(c[0], c[2]) > Math.hypot(n[0], n[2]) ? c : n }
// 鎖骨 [離中線, 列]；下巴的影子也停在這條線上
const COLLARBONE = [[0, 180.6], [3.6, 179.6], [6, 178.2], [12, 177.4], [21, 174.8], [30, 174]]
// 領口邊在哪一列（0 正前、.5 背後；跟 paint.js 的裁片同一條）：影子收在領子底下
const NECKLINE = table([[0, 192.5], [.105, 172.8], [.144, 170.9], [.172, 169.6], [.235, 169], [.298, 168.6], [.35, 169.5], [.4, 170.5], [.5, 172.4]])
const bone = table(COLLARBONE), shadeEnd = (() => { const f = u => { let r = 176; for (let i = 0; i < 12; i++) r = lerp(r, bone(Math.min(30, Math.abs(neckBase(r, u)[0])))[0], .5); return r }; return u => { const a = Math.min(u, 1 - u); return Math.min(a < .2 ? f(a) : 999, NECKLINE(a)[0] + lerp(.2, .9, smooth(.36, .42, a))) } })()
MAT.chinshade = [0xdfb2a7, 0xdfb2a7, 8]
// 下巴落在脖子上的影子：照立繪是一整塊、邊緣清楚，停在鎖骨。做成貼在皮膚上的一片，邊就是形狀的邊，不會糊也不會鋸齒
const chinShade = b => { b.loft({ ts: range(0, 1, .05), nA: 72, bands: [[-1, 'chinshade']], line: t => smooth(.2, .4, t) * smooth(.8, .68, t), skin: (t, u) => torsoSkin(lerp(116, shadeEnd(u), t)), point: (t, u) => { const r = lerp(116, shadeEnd(u), t), k = 1 - .85 * smooth(.86, 1, t) * smooth(.1, .14, Math.min(u, 1 - u)) * smooth(.42, .37, Math.min(u, 1 - u)), p = neckBase(r, u, (.45 + .55 * smooth(158, 146, r)) * k); p[1] += .5 * k * smooth(160, 166, r); return p } }); if (b.grids) b.grids.at(-1).keep = true }
export const neck = b => { b.den = [.6, .75]; neckMesh(b); b.den = null }
function neckMesh(b) {
  b.tag('base')
  b.loft({ ts: range(114, 176, 2), nA: 44, bands: [[0, 'throat']], line: r => smooth(128, 140, r), skin: torsoSkin, point: neckPoint }); chinShade(b)
  // 脖子兩側的筋、鎖骨：細線
  const chestAt = (x, r) => { const [w, f, k] = torso(r), q = skinIn(r) + .6; return [x, Y(r), (f - q) * (1 - Math.min(.99, x / (w - q)) ** 2.2) ** (1 / 2.2)] }
  both(mirror => {
    line(b, { path: [[150, .12], [160, .082], [169, .045]], surf: neckPoint, skin: r => torsoSkin(r), center: r => [0, Y(r), 0], w: .24, lift: .62, mirror })
    line(b, { path: COLLARBONE.slice(1, -1), lift: .6, surf: chestAt, skin: (x, r) => torsoSkin(r), center: (x, r) => [0, Y(r) - 10, -9], w: .42, mirror })
  })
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
// 上衣的下襬：放在褲子外面，往外張一點
const hemRow = u => 320
const shirt = (r, u, g = 0) => { const [w, f, k] = torso(Math.min(r, 334)), a = u * 6.2832, e = smooth(268, 296, r) * smooth(321, 304, r), s = e * (.9 * Math.sin(a * 5 + .6) + .7 * Math.sin(a * 8 + 2)), [x, z] = section(u, w + g + 1.7 * e + s * .5, f + g + 1.8 * e + s * .6, k + g + 1.8 * e + s * .5, 2.2); return [x, Y(r), z] }
// 照 paint.js 的裁片把袖洞挖開：完全在洞裡的三角形拿掉，跨邊的把點移到洞的邊上，邊緣才是順的
function armholes(b, V0, I0) {
  const n = b.p.length / 3, rowOf = v => T.r0 + (1 - v) * SIZE / T.h * (T.r1 - T.r0), H = [1, -1].flatMap(s => [pattern(s).hole, pattern(s).neckHole]).map(L => L.map(([u, r]) => [u * 300, r])), IN = new Int8Array(n).fill(-1), UR = []
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, d] = P[i], [e, f] = P[j]; if ((d > y) !== (f > y) && x < (e - a) * (y - d) / (f - d) + a) c = !c } return c }
  for (let i = V0; i < n; i++) { const u = b.b[i * 4], r = rowOf(b.b[i * 4 + 1]); UR[i] = [u, r]; if (r < 236) IN[i] = H.findIndex(P => inside(P, u * 300, r)) }
  const keep = [], snap = new Set(); for (let f = I0; f < b.ix.length; f += 3) { const q = [0, 1, 2].map(k => b.ix[f + k]), k = q.filter(i => IN[i] >= 0).length; if (k === 3) continue; keep.push(...q); if (k) q.forEach(i => IN[i] >= 0 && snap.add(i)) } b.ix.length = I0; for (const i of keep) b.ix.push(i)
  for (const i of snap) { const P = H[IN[i]], x = UR[i][0] * 300, y = UR[i][1]; let best = 1e9, o; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], d = [q[0] - p[0], q[1] - p[1]], t = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)), e = [p[0] + d[0] * t, p[1] + d[1] * t], l = (e[0] - x) ** 2 + (e[1] - y) ** 2; if (l < best) { best = l; o = e } } const [u, r] = [o[0] / 300, o[1]], p = shirt(r, u); for (let k = 0; k < 3; k++) b.p[i * 3 + k] = p[k]; const [a, v] = torsoUV(r, u); b.b[i * 4] = a; b.b[i * 4 + 1] = v }
}
const calmN = k => (p, n) => { const z = p[2] > 0 ? 45 : 33, q = [p[0] / 50 / 50, 0, p[2] / z / z], l = Math.hypot(...q) || 1, m = q.map((v, i) => v / l * k + n[i] * (1 - k)); m[0] -= smooth(5, -20, p[2]) * (.42 + .16 * Math.sin((746 - p[1]) / 21)); const g = Math.hypot(...m); return m.map(v => v / g) }
const hang = (r, u) => { const w = torsoSkin(r); return w }
export const outfit = b => { b.den = [.335, .46]; followNeck(b, outfitMesh, oldNeck); b.den = null }
function outfitMesh(b) {
  under(b)
  // 上衣是一整張畫好的布：白底、兩側黑、青綠滾邊，花紋在 paint.js
  b.tag('top')
  const VS = b.p.length / 3; b.loft({ raw: true, ts: [156, 159, 161.5, 164, ...range(166, 238, 3), 246], nA: 72, bands: [[0, 'skin']], line: 0, normalFrom: ball, skin: torsoSkin, point: (r0, u) => { const r = Math.max(r0, 166), n = neckPoint(r0, u, -.35), t0 = clamp((r0 - 156) / 10) ** 2, [w, f, k] = torso(r), q = skinIn(r) + .6, [x, z] = section(u, w - q, f - q, k - q, 2.2); return [lerp(n[0], x, t0), Y(r0), lerp(n[2], z, t0)] } }); blush(b, VS, WARM) // 袖洞裡看到的皮膚
  const V0 = b.p.length / 3, I0 = b.ix.length
  b.loft({ raw: true, ts: [...range(166.5, 204, 1.9), ...range(209, 239, 5), ...range(247, 300, 7)], nA: 104, closed: false, bands: [[0, 'paint']], skin: torsoSkin, normalFrom: calmN(.78), extra: (r, u) => torsoUV(r, u), point: (r, u) => shirt(r, u) }); armholes(b, V0, I0)
  b.loft({ raw: true, ts: range(0, 1, .25), nA: 104, closed: false, bands: [[-1, 'paint']], line: 1, skin: (t, u) => hang(lerp(300, hemRow(u), t), u), normalFrom: calmN(.78), extra: (t, u) => torsoUV(lerp(300, 333, t), u), point: (t, u) => shirt(lerp(300, hemRow(u), t), u) })
  const along2 = (L, w, m, { g = 0, th = w * .8, line = .7, end = 0 } = {}) => b.strand({ id: 0, mat: m, nA: 8, line, calm: .25, blunt: true, skin: q => torsoSkin(q.row), pts: L.map(([u, r], i) => ({ p: shirt(r, u, g - end * smooth(.9, 1, i / (L.length - 1))), n: [Math.sin(u * 6.2832) * (1 - .6 * smooth(182, 171, r)), .12 + 1.4 * smooth(184, 170, r), Math.cos(u * 6.2832) * (1 - .6 * smooth(182, 171, r))], w: w * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), th: th * (end ? lerp(1, .15, smooth(.86, 1, i / (L.length - 1))) : 1), row: r })) })
  for (const s of [1, -1]) { const P = pattern(s)
    along2(P.holeF, .8, 'black', { g: -.25, th: .75 }); along2(P.holeB, 1.9, 'black', { g: .35, th: .9 }); along2(P.holeB.filter(([, r]) => r > 176).map(([u, r]) => [u + s * .008, r]), 1.3, 'black', { g: .1, th: .6, line: 0 }); along2(P.neck, .85, 'black', { g: -.15, th: .8 }) // 袖口、領口的厚度
    along2([[.165, 170.4], [.195, 169.3], [.225, 168.7], [.25, 168.5], [.275, 168.5], [.3, 169], [.32, 169.8]].map(([u, r]) => [s > 0 ? u : 1 - u, r]), 1.9, 'black', { g: .1, th: .8, line: 0 }); along2([[.19, 171.4], [.215, 170.3], [.235, 169.5], [.25, 169.3], [.265, 169.5], [.285, 170.3], [.31, 171.4]].map(([u, r]) => [s > 0 ? u : 1 - u, r]), 1.3, 'black', { g: .05, th: .7, line: 0 }) // 肩頂前後兩片的接縫：補一小塊，不露出底下的皮膚
    along2(P.neck.map(([u, r]) => [u, r + .9]), .22, 'blackHi', { g: .62, th: .1, line: 0 })
    for (const L of [P.st0, P.st1]) along2(L.filter(([, r]) => r < 311 && r > 230), .3, 'tealLine', { g: .1, th: .15, line: 0 }) }
  belt(b); strap(b)
  // 短褲：腰到褲底一塊、兩條褲管，亮面的彈性布
  b.tag('shorts')
  b.loft({ raw: true, ts: [314, 320, 326, ...range(329, 392, 3.5), 394], nA: 52, closed: false, caps: [false, true], bands: [[0, 'paint']], skin: (r, u, p) => pelvisSkin(p), normalFrom: calmN(.78), extra: (r, u) => torsoUV(shortsRow(r), u), point: (r, u) => { const [w, f, k] = torso(r), g = lerp(.2, 1.2, smooth(314, 330, r)), [x, z] = section(u, w + g, f + g, k + g, 2.2); return [x, Y(r), z] } })
  const mid = s => b.strand({ id: 0, mat: 'seam', nA: 5, line: 0, calm: .8, skin: q => pelvisSkin(q.p), pts: range(334, 386, 4).map(r => { const [, f, k] = torso(r); return { p: [0, Y(r), s > 0 ? f + 1.3 : -k - 1.3], n: [0, 0, s], w: .4, th: .25, row: r } }) }); mid(1); mid(-1)
  both(mirror => {
    const hem = u => HEMS(u)
    b.tag('shorts')
    b.loft({ raw: true, ts: range(0, 1, .0625), nA: 40, closed: false, mirror, bands: [[-1, 'paint']], extra: (t, u) => legUV(t, u), skin: (t, u, p) => thighSkin(p), point: (t, u) => { const r = lerp(372, hem(u), t), p = legPoint(r, u, lerp(-1.2, 1.35, smooth(0, .36, t)) + (t > .97 ? -.5 : 0)); return [Math.max(.02, p[0]), p[1], p[2]] } })
    b.loft({ ts: [0, .2, .5, 1], nA: 48, mirror, flip: true, bands: [[-1, 'seam']], line: 0, skin: (t, u, p) => thighSkin(p), point: (t, u) => { const p = legPoint(hem(u) - 9 * t, u, lerp(1.1, -.4, smooth(0, .5, t))); return [Math.max(.02, p[0]), p[1], p[2]] } })
    const ring = (d, w, m, g, th = .2) => b.strand({ id: 0, mat: m, mirror, nA: 7, line: th > .3 ? .6 : 0, calm: .5, skin: q => thighSkin(q.p), pts: range(.0, 1, .0304).map(u => { const r = hem(u) - d, p = legPoint(r, u, g); return { p: [Math.max(.1, p[0]), p[1], p[2]], n: [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], w, th, row: r } }) }); ring(.5, 1.1, 'black', 1.2, .75); ring(1.2, .2, 'blackHi', 1.98, .1); ring(5.4, .16, 'blackHi', 1.42, .1)
    // 亮面布的反光：胯和褲管取比較外面的那一層，貼著走
    const gloss = (x0, x1, s, r0, r1, w, m, g) => {
      const near = (f, X) => { let q = null; for (let i = 0; i <= 480; i++) { const p = f((s > 0 ? 0 : .5) + s * i / 1920); if (!q || Math.abs(p[0] - X) < Math.abs(q[0] - X)) q = p } return q[2] }
      const N = 40, X = t => lerp(x0, x1, t) + 1.6 * Math.sin(t * 3.14), R = t => lerp(r0, r1, t), Z = range(0, 1, 1 / N).map(t => { const r = R(t), [W, F, K] = torso(r), a = near(u => { const [x, z] = section(u, W + 1.2, F + 1.2, K + 1.2, 2.2); return [x, 0, z] }, X(t)) * s; return r > 372 ? Math.max(r < 394 ? a : -99, near(u => legPoint(r, u, lerp(-1.5, 1.35, smooth(0, .55, (r - 372) / 24))), X(t)) * s) : a })
      const top = Z.map((_, i) => { let m = 0, c = 0; for (let k = -5; k <= 5; k++) { const z = Z[Math.min(N, Math.max(0, i + k))]; m += z; c++ } return Math.max(m / c, Z[i]) })
      b.strand({ id: 0, mat: m, mirror, nA: 7, line: 0, calm: .6, skin: q => q.row < 372 ? torsoSkin(q.row) : legSkin(q.row), pts: top.map((z, i) => { const t = i / N; return { p: [X(t), Y(R(t)), s * (z + g)], n: [.35, 0, s], w: Math.max(.04, w * Math.sin(Math.PI * Math.min(.98, .02 + t * .96)) ** .8), th: .3, row: R(t) } }) }) }
    b.tag('shoes'); shoe(b, mirror, SHOE)
  })
  knee(b, false); knee(b, true); fitPaint(b) // 布料圖下面多了頭髮那一塊，座標跟著縮
}
// 護膝：筒身、上下收邊，前面一塊六角形的灰色硬殼，下半嵌一片深色
function knee(b, mirror) {
  b.tag('knee'); const fit = (r, u, g) => legPoint(531 + (r - 531) * .88, u, lerp(1.8, .2, smooth(540, 564, r)) + g), front = u => smooth(.32, .12, Math.min(u, 1 - u))
  const roll = table([[492, .2], [493.5, 1.7], [498, 2], [507, 1.9], [509, 1.7], [510.4, .9], [511.6, 1.5], [520, 1.4], [545, 1.4], [555, 1.4], [556.4, .7], [557.6, 1.2], [563, 1.3], [568.5, 1.2], [570, .9], [571, .2]])
  b.loft({ ts: range(492, 571, 1.3), nA: 48, mirror, bands: [[0, 'black']], skin: legSkin, normalFrom: (p, n) => { const [cx, w, cz, d] = leg(746 - p[1]), q = [(Math.abs(p[0]) - cx) / w * (Math.sign(p[0]) || 1), n[1] * .3, (p[2] - cz) / d], l = Math.hypot(...q) || 1; return q.map(v => v / l) }, point: (r, u) => fit(r, u, roll(r)[0] + [[516, 1.2], [529, .9], [540, 1], [551, 1.2]].reduce((k, [c, h]) => k + h * Math.exp(-(((r - c - 1.8 * Math.sin(u * 6.283 + c)) / 2.6) ** 2)), 0) * (.5 - .4 * front(u)) * smooth(509, 514, r) * smooth(558, 553, r)) })
  for (const [r0, g] of [[492, -1.2], [571, -1.2]]) b.loft({ ts: [0, .5, 1], nA: 40, mirror, flip: r0 > 500, bands: [[-1, 'seam']], line: 0, skin: () => legSkin(r0), point: (t, u) => fit(r0 + (r0 > 500 ? -1 : 1) * 3 * t, u, lerp(.3, g, t)) })
  // 外側一條藍邊
  b.strand({ id: 0, mat: 'navy', mirror, nA: 6, line: .5, calm: .6, skin: q => legSkin(q.row), pts: range(494, 569, 5).map(r => ({ p: fit(r, .235, roll(r)[0] + .75), n: [1, 0, .1], w: 2.4, th: .5, row: r })) })
  const S = (x, dy) => { const r = 531 - dy, [cx, w, cz, d] = leg(r), q = Math.sqrt(1 - Math.min(.93, Math.abs(x) / (w + 5)) ** 2); return [cx + x, r, cz + (d + 3.2) * q] }
  const shape = V => { const n = V.length, D = range(0, 1, 1 / 96).map(t => { const f = t * n, i = Math.floor(f) % n, k = f - Math.floor(f), a = V[i], c = V[(i + 1) % n]; return [lerp(a[0], c[0], k), lerp(a[1], c[1], k)] }).slice(0, -1); for (let q = 0; q < 5; q++) { const E = D.map((p, i) => p.map((v, m) => (D[(i + 95) % 96][m] + 2 * v + D[(i + 1) % 96][m]) / 4)); E.forEach((p, i) => { D[i] = p }) } return u => { const f = (((u % 1) + 1) % 1) * 96, i = Math.floor(f) % 96, k = f - Math.floor(f), a = D[i], c = D[(i + 1) % 96]; return [lerp(a[0], c[0], k), lerp(a[1], c[1], k)] } }
  const hex = shape([[0, 22], [12.6, 21.6], [18, 12], [17, -8], [10.6, -22], [0, -22.6], [-10.6, -22], [-17, -8], [-18, 12], [-12.6, 21.6]]), low = shape([[0, 6.4], [8, 7], [11, 9.6], [12, 1], [9, -7], [7.4, -15], [0, -15.6], [-7.4, -15], [-9, -7], [-12, 1], [-11, 9.6], [-8, 7]])
  const plate = (sh, m, h, base, cy, line = .9) => b.loft({ raw: true, ts: [0, .03, .08, .16, .3, .55, 1], nA: 40, mirror, bands: [[-1, m]], line, skin: () => [['kneeL', 1]], point: (t, u) => { const [x, y] = sh(u), k = 1 - t, [X, r, z] = S(x * k, cy + (y - cy) * k); return [X, Y(r), z + base + h * (1 - (1 - Math.min(1, t * 6)) ** 2) ** .5 + 1.2 * smooth(.16, 1, t)] } })
  plate(hex, 'shell', 3.4, -.4, 0); plate(low, 'pad', .7, 3.2, -4, .8)
  const rim = (sh, k, w, m, up, a0, a1, cy = 0) => b.strand({ id: 0, mat: m, mirror, nA: 6, line: a1 - a0 > .98 ? .7 : 0, calm: .5, blunt: a1 - a0 > .98, skin: () => [['kneeL', 1]], pts: range(0, 1, 1 / 36).map(t => { const [x, y] = sh(lerp(a0, a1, t)), [X, r, z] = S(x * k, cy + (y - cy) * k); return { p: [X, Y(r), z + up], n: [x * .05, .05, 1], w: a1 - a0 > .98 ? w : Math.max(.05, w * Math.sin(Math.PI * lerp(.03, .97, t)) ** .7), th: a1 - a0 > .98 ? w * .8 : .1, row: r } }) })
  rim(hex, 1.06, 1.1, 'black', .1, 0, 1); rim(hex, .86, .5, 'shellHi', 3.75, -.18, .16); rim(hex, .5, .9, 'shellHi', 4.35, .05, .14, 13); rim(low, .9, .4, 'blackHi', 4.55, .62, .86, -4)
  const band = (r, u0, u1, w, g) => b.strand({ id: 0, mat: 'blackHi', mirror, nA: 5, line: 0, calm: .9, skin: () => legSkin(r), pts: range(0, 1, .05).map(t => { const u = lerp(u0, u1, t); return { p: fit(r, u, g), n: [Math.sin(u * 6.283), 0, Math.cos(u * 6.283)], w: Math.max(.04, w * Math.sin(Math.PI * lerp(.03, .97, t)) ** .6), th: .1, row: r } }) })
  for (const [r, u0, u1] of [[519, .3, .62], [527, .4, .7], [533, .32, .68], [540, .3, .58], [548, .42, .7]]) band(r, u0, u1, .42, 2.1)
  band(499, -.03, .13, 1, 2.15); band(565, -.03, .11, .8, 1.45); band(507, -.2, .3, .2, 2.05); band(559.5, -.2, .3, .2, 1.4)
}
// 腰帶：銀白織帶、黑色束帶和扣環、正面大插扣
const beltAt = (u, h, g) => { const r = 315.5 + 1.2 * Math.cos(u * 6.2832) + h, [w, f, k] = torso(315.5 + h * .55), [x, z] = section(((u % 1) + 1) % 1, w + g, f + g, k + g, 2.2); return [x, Y(r), z] }
function belt(b) {
  b.tag('shorts'); const sk = () => torsoSkin(320), uAt = x => { let a = -.25, e = .25; for (let i = 0; i < 24; i++) { const m = (a + e) / 2; beltAt(m, 0, 2.4)[0] < x ? a = m : e = m } return a }
  const H = 10.2, seg = (u0, u1, H, g, th, m, nU, line = 1) => { const V = [[-1, 0], [-1, .7], [-.9, 1], [-.45, 1], [0, 1], [.45, 1], [.9, 1], [1, .7], [1, 0]]; b.loft({ raw: true, ts: range(0, 1, 1 / nU), nA: 8, closed: false, flip: true, bands: [[-1, m]], line, skin: sk, point: (t, j) => { const [h, q] = V[Math.round(j * 8)]; return beltAt(lerp(u0, u1, t), h * H, g + th * (q - .2) * (t === 0 || t === 1 ? .2 : 1)) } }) }
  const X = (x0, x1, H, g, th, m, n = 5) => seg(uAt(x0), uAt(x1), H, g, th, m, n)
  seg(0, 1, H, 1.5, 1.4, 'silver', 56)
  for (const [x0, x1] of [[-39, -34], [-23, -11], [17, 21], [27, 33]]) X(x0, x1, H + .7, 2.2, 1.3, 'black'); for (const [u0, u1] of [[.27, .29], [.36, .385], [.49, .51], [.615, .64], [.71, .73]]) seg(u0, u1, H + .8, 2.2, 1.3, 'black', 4)
  X(-13.6, 13.6, H + 1.6, 2.7, 2.2, 'pad', 10); X(-8, 13, H - 2, 4.4, 1.2, 'silver', 10)
  // 插扣：實心銀灰一塊，左邊黑色的箭頭形插片、右邊一道凹槽、上緣一條亮
  const bar = (L, w, m, g, th = .8) => b.strand({ id: 0, mat: m, nA: 6, line: th > .3 ? .6 : 0, calm: .4, blunt: true, skin: sk, pts: L.map(([x, h]) => ({ p: beltAt(uAt(x), h, g), n: [x * .01, 0, 1], w, th, row: 316 })) })
  X(-8.6, -3.4, 5.2, 5.1, .7, 'pad', 3); X(-3.4, -1.6, 2.6, 5.1, .7, 'pad', 2); bar([[3.6, -7.4], [3.2, -3], [3.2, 3], [3.6, 7.4]], .45, 'shell', 5.65, .1); bar([[11, -6], [10.6, 0], [11, 6]], .5, 'shell', 5.65, .1); bar([[-6.6, -7], [0, -7.2], [12, -7]], .4, 'gloss', 5.7, .1)
  for (const s of [-1, 1]) { b.strand({ id: 0, mat: 'grey', nA: 4, line: 0, calm: .9, skin: sk, pts: range(0, 1, 1 / 60).map(t => ({ p: beltAt(t * .999, s * 7.6, 2.78), n: [Math.sin(t * 6.283), 0, Math.cos(t * 6.283)], w: .22, th: .08, row: 316 })) }) }
}
// 左肩的黑色扣帶：從背後翻過肩膀到腋下前面，中間一個插扣，尾端多出一截（背後那段是推測的）
function strap(b) {
  b.tag('top'); const N = 65, P0 = [[-1, 44, 243], [-1, 43.5, 230], [-1, 38.5, 212], [-1, 35.5, 198], [-1, 34, 184], [-1, 33, 175], [1, 33.6, 171], [1, 35.4, 178], [1, 37.6, 190], [1, 39.6, 202], [1, 42, 214], [1, 43.4, 226], [1, 43.4, 236], [1, 42.8, 244]]
  const on = ([s, x, r]) => { const [w, f, k] = torso(r), q = (1 - Math.min(.995, Math.abs(x) / (w + 1.2)) ** 2.2) ** (1 / 2.2); return [x, Y(r), s * (s > 0 ? f + 1 : k + 1) * q] }
  let C = []; { const K = P0.map(on), T = table(K.map((p, i) => [i, ...p])); C = range(0, K.length - 1, (K.length - 1) / N).map(t => T(t)); for (let q = 0; q < 8; q++) for (let i = 1; i < N; i++) C[i] = C[i].map((v, m) => (C[i - 1][m] + 2 * v + C[i + 1][m]) / 4) }
  const nor = p => { const [w, f, k] = torso(746 - p[1]), d = p[2] > 0 ? f : k, up = smooth(24, 4, Math.abs(p[2] + 6)) * smooth(Y(190), Y(174), p[1]) * 1.6, q = [p[0] / w / w * .8, up / 40, p[2] / d / d], l = Math.hypot(...q) || 1; return q.map(v => v / l) }
  const part = (i0, i1, w, th, g, m, line = .9) => b.strand({ id: 0, mat: m, nA: 10, line, calm: .3, blunt: true, skin: q => torsoSkin(q.row), pts: C.slice(i0, i1 + 1).map(p => { const n = nor(p); return { p: p.map((v, k) => v + n[k] * g), n, w, th, row: 746 - p[1] } }) })
  part(0, N, 5.6, .6, 1.1, 'black'); part(0, N, .2, .1, 1.85, 'blackHi', 0)
  part(39, 47, 7, 1.7, 1.9, 'pad'); part(40, 41, 7.4, 1.3, 2.9, 'black'); part(45, 46, 7.4, 1.3, 2.9, 'black'); part(42, 44, 4.6, .8, 3.4, 'shell'); part(52, 54, 6.4, 1.3, 1.8, 'pad')
}
// 低筒運動鞋：[前後, 半寬, 鞋面高]
// 空的鞋：灰白鞋身、黑色厚底有一格一格的抓地塊、藍色大底和鞋帶、後側一片黑色護翼
const SHOE = { cx: 37, width: 1.02, C: { body: [0xd3d8e6, 0x98a0ba], pale: [0xe9ecf5, 0xaeb5cc], blk: [0x2b2b35, 0x191922], blk2: [0x474957, 0x2b2c38], blu: [0x2950b8, 0x1a3480], cord: [0x2f6fe6, 0x1f4cb0] }, body: 'body', guard: { mat: 'pale', h0: .1, h1: .24 }, toe: [{ mat: 'white', c: 46.5 }, { mat: 'blk', c: 57.4, k: .024, g: 1.5, seam: 0 }], stay: { mat: 'white' },
  heel: { mat: 'pale', top: .86, w0: 1.6, w1: 1.1 }, mid: { mat: 'blk', top: 9.6, heel: 3.4, flare: .5, lug: 1.25, lugN: 12, line: 'blk2', lineAt: .2 }, out: { mat: 'blu', th: 3.2, heel: .4, toe: 5.4, z0: 50, arch: 2.2, lug: .4 }, collar: { mat: 'blk', lining: 'blk', r: 1.6 }, tab: 'blk', tongue: { mat: 'pale', h: 1 }, lace: { mat: 'cord', w: 1.8, bow: 1.04 },
  side: ({ s, patch, quad, seam, dots }) => { patch(s, quad([1.7, .02], [2.5, .7], [4.5, .01], [3.7, .52], .25), 'blk', .7, 10, 5, .5); seam(s, [[2.3, .24], [2.75, .42], [2.95, .56]], .34, 'blk2', .85); seam(s, [[3.1, .2], [3.3, .34], [3.4, .46]], .34, 'blk2', .85); seam(s, [[5, .3], [6, .42], [7, .36], [7.9, .3]], .18); dots(s, 5.3, .46, 5, 2, null, .28) } }
