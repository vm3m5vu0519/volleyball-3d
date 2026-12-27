import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { soften } from './cloth.js'
// 澪的頭髮：貼頭的一層、齊瀏海（她的左邊旁分露出額頭）、她右邊臉旁垂到胸前的長鬢、過臀的直長髮（外層深藍、內層冰藍）、銀色髮夾
// 長髮由很多束組成，跟著 17 串骨頭走，每串 7 節
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14.5, 14, 19], [57, 21, 20.5, 26], [60, 26, 25, 31], [64, 30.5, 29.5, 35], [70, 35, 34.5, 39.4], [80, 40.4, 42, 44], [90, 42.8, 44.6, 46.4], [100, 44, 45, 47.6], [110, 44.4, 44.4, 48], [120, 44.4, 42.6, 48], [130, 43, 38.5, 47.6], [140, 42, 36, 47], [150, 40, 33, 46]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, d) => [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 23; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面。她的左邊往耳後梳，耳朵露出來
const HEM = [[0, 84], [20, 86], [38, 94], [55, 103], [70, 108], [84, 109], [96, 111], [106, 114], [116, 117], [140, 120], [180, 122], [220, 120], [255, 118], [285, 116], [300, 113], [318, 104], [335, 92], [348, 85], [360, 84]], hem = a => across(HEM, a)
const HI = [0x7e, 0xc4, 0xf4], DEEP = [0x24, 0x2b, 0x66]
function gloss(b, from, k, C = HI) { for (let i = from; i < b.p.length / 3; i++) { const t = k(i - from); if (t > 0) for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], C[q] / 255, t); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], [96, 150, 220][q] / 255, t * .8) } } }
const taper = (t, a = .55) => { const e = clamp((1 - t) / a); return .012 + .988 * e ** .75 * (1 + .1 * Math.sin(Math.PI * clamp(e * 1.1))) }
const CHAINS = [], SHEETS = [], ON = []
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }

// ---- 瀏海：[往她左邊的距離, 髮尾列]。齊的，她的左邊從分線往耳朵斜過去
const BANG = [[-39, 124], [-36, 119], [-32, 114.5], [-24, 113], [-16, 112], [-8, 111.2], [0, 110.4], [7, 109.6], [11.5, 108.6], [13.5, 103], [14.8, 96], [16, 89], [19, 92], [23, 97], [27, 102], [32, 107], [37, 111], [39, 113]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -40, 40), Math.min(r, 116)), Math.min(r, 126), lerp(-1.2, 1.7, smooth(80, 100, r)) + up * smooth(82, 94, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-33, -22, -11, 0, 11, 23, 35].map((x, i) => { const h = across(BANG, x), J = [h - 22, h - 11, h]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(78, r)).p) }); return { name: 'fringe' + i, at: x, J } })
SHEETS.push({ cols: [...range(-39, 39, 2), ...BANG.map(q => q[0])].sort((a, b) => a - b).filter((v, i, L) => !i || v - L[i - 1] > .6), n: 22, at: (x, v) => { const h = across(BANG, x), r = lerp(74, h, v), q = bangAt(x, r, -1.2 * smooth(.7, 1, v)); return { ...q, row: r, skin: rowSkin(BC, x, r) } } })
// 疊在瀏海上的髮束：齊尾的寬束（blunt）和從分線往耳朵斜梳的長束
const flat = (x0, x1, tip, w, up, o = {}) => ON.push({ id: .31, side: rnd() < .5 ? .4 : -.4, shineRow: w > 2 ? 84 : 0, line: w > 2 ? .5 : .3, nA: 9, blunt: !o.point, pts: range(0, 1, 1 / 34).map(t => { const r = lerp(72, tip, t), x = lerp(x0, x1, smooth(0, 1, t)), q = bangAt(x, r, up - .5 * smooth(.75, 1, t)); return { ...q, row: r, w: w * (.12 + .88 * smooth(0, .3, t)) * (o.point ? taper(t, o.point) : 1.22), th: .7 * smooth(-.1, .3, t) * lerp(1, .5, smooth(.8, 1, t)), skin: rowSkin(BC, x, r) } }) })
for (const [x0, x1, tip, w, up] of [[-32, -35, 118, 3.6, .5], [-25.5, -28, 114.4, 4.4, 1], [-18, -20, 113.2, 4.2, .6], [-11.5, -12.4, 112.4, 4.3, 1.1], [-4.5, -4.6, 111.6, 4, .6], [2.4, 3, 110.8, 3.8, 1], [8, 9.4, 109.8, 2.7, .6]]) flat(x0, x1, tip, w, up)
for (const [x0, x1, tip, w, up] of [[-22, -24, 115.4, 1.4, 1.7], [-7.6, -8.6, 113.8, 1.3, 1.7], [6, 6.6, 112, 1.2, 1.6], [12.4, 13.4, 102, 1.6, 1.2], [-29, -30.4, 117.4, 1.2, 1.8], [-14.4, -15.4, 115.2, 1, 1.9], [-1, -1.8, 113.6, 1.1, 1.8], [9.4, 10.8, 110.6, .9, 1.8]]) flat(x0, x1, tip, w, up, { point: .5 })
const sweep = (Q, w, up) => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1; ON.push({ id: .31, side: .4, shineRow: w > 2 ? 79 : 0, line: .8, nA: 9, pts: range(0, m, m / 24).map(i => { const [a, r] = T(i), t = i / m, { p, n } = P(a, r, up + 2.4 * smooth(0, .3, t) - 1.6 * smooth(.85, 1, t)); return { p, n, row: r, w: w * (.35 + .65 * smooth(0, .3, t)) * taper(t, .5), th: 1.1 * smooth(-.05, .25, t) * Math.sqrt(taper(t, .55)) + .04, skin: [['head', 1]] } }) }) }
sweep([[14, 66], [28, 78], [44, 90], [62, 100], [82, 107], [100, 113], [112, 124]], 4.6, .8); sweep([[22, 62], [40, 74], [58, 86], [76, 97], [94, 106], [110, 118]], 5.4, 1.3); sweep([[14, 74], [24, 84], [38, 94], [56, 103], [76, 109], [94, 112]], 2.8, 1.2); sweep([[40, 60], [58, 72], [76, 85], [94, 98], [108, 112]], 5.6, .7)
for (const [w, up, ...Q] of [[4.6, 1.2, [52, 60], [76, 72], [96, 88], [110, 108], [117, 138]], [5, .9, [70, 58], [93, 70], [110, 90], [119, 118], [123, 146]], [1.2, 1.9, [60, 64], [84, 78], [103, 98], [112, 126]], [3, 1.5, [17, 77], [36, 90], [58, 101], [82, 109], [104, 119]], [2.4, 1.8, [24, 80], [44, 95], [66, 106], [88, 113], [106, 126]], [1, 2.1, [20, 79], [38, 94], [58, 106], [76, 113], [90, 119]], [.9, 2, [62, 104], [78, 114], [88, 126], [91, 142]]]) sweep(Q, w, up)

// ---- 長髮：[列, 側邊中心 x 半寬, 側邊中心 z, 後緣 z]
const CUR = table([[112, 45.8, 0, -49.4], [130, 46, -3, -50], [150, 47.4, -8, -52.6], [180, 51, -20, -59.6], [220, 58, -33, -74], [260, 68, -39, -90], [300, 81, -42, -103], [340, 94, -45, -114], [380, 104, -50, -123], [430, 110, -56, -130]])
// 後面正中間往兩邊分，露出背
const part = (a, r, k = 1, a0 = a) => { const s = a0 < 180 ? -1 : 1, d = s * Math.max(.6, s * (a - 180)); return 180 + d + s * k * (8 * smooth(250, 390, r) * Math.exp(-((d / 26) ** 2)) + 8 * smooth(290, 410, r) * Math.exp(-((d / 40) ** 2))) }
const cur0 = (a, r) => { const g = 1.2 + 2.6 * smooth(225, 262, a) * smooth(62, 100, r); if (r <= 88) return P(a, r, g).p; const [w, c, z] = CUR(r), s = Math.sin(a * RAD), q = Math.cos(a * RAD), e = 2 / 2.2, S = Math.sign(s) * Math.abs(s) ** e, C = Math.sign(q) * Math.abs(q) ** e, R = smooth(200, 262, a) /* 她的右邊：頭側厚一點，往下離身體遠一點 */, f = [w * S - 2.6 * R * smooth(300, 200, r) - 9 * smooth(248, 268, a) * smooth(285, 350, r), Y(r), (C < 0 ? c - C * (z - c)   : c + C * lerp(40, 16, smooth(112, 200, r))) - 7 * R * smooth(190, 290, r)]; const t = smooth(88, 156, r); return t < 1 ? mixv(P(a, r, g).p, f, t) : f }
const cur = (a, r, k = 1, up0 = 0, pk = 1, a0 = a) => { const up = up0 + 11 * smooth(335, 440, r) ** 1.6;  const A = part(a, r, pk, a0), e = .5, p = cur0(A, r), n = unit(cross(add(cur0(A, r + 1), cur0(A, r - 1), -1), add(cur0(A + e, r), cur0(A - e, r), -1))), o = [p[0], 0, p[2] + 30], s = n[0] * o[0] + n[2] * o[2] < 0 ? -1 : 1, m = n.map(v => v * s), [, c] = CUR(Math.max(112, r)); return { p: [p[0] * lerp(1, k, smooth(100, 150, r)) + m[0] * up, p[1] + m[1] * up, lerp(p[2], lerp(c, p[2], k), smooth(100, 150, r)) + m[2] * up], n: m } }
// 長髮切成獨立的大束：外層深藍 13 束、內層冰藍 10 束。每一束有自己的一串骨頭（8 節），束裡的每個頂點只跟自己那串骨頭走，
// 甩動時束跟束會分開、有前後，不會像一整塊布。一束＝一條主髮束＋疊在上面的兩條細束
const CC = [], one = (c, r) => rowSkin([c, { ...c, at: c.at + 1 }], c.at, r), spread = r => Math.hypot(...add(cur0(200, r), cur0(197, r), -1)) / 3
const clump = (a, tip, o) => { const ph = rnd() * 6.28, da = 5 * (rnd() - .5), dir = r => a + da * smooth(200, 400, r) + 4 * Math.sin((r - 150) * .019 + ph) * smooth(170, 330, r) + 5.6 * Math.sin(ph * 5) * smooth(tip - 80, tip, r) ** 1.6, at = (r, off = 0, up = 0) => cur(dir(r) + off, r, o.k, up + o.up + 3.4 * Math.sin((r - 150) * .017 + ph * 1.7) * smooth(180, 330, r) + (3 + 4 * Math.sin(ph * 3)) * smooth(tip - 90, tip, r) ** 1.5, o.pk, a)
  const J = [114, 146, 182, 222, ...[1, 2, 3, 4].map(k => lerp(222, tip - 14, k / 4))] /* 上半段每一束的關節高度都一樣，短的束和長的束才能同一節對同一節 */, c = { name: 'pony' + CHAINS.filter(q => /^pony/.test(q.name)).length, at: a, J }; CHAINS.push({ name: c.name, stiff: 60, limit: .3, pts: J.map(r => at(r).p) }); if (!o.mat) CC.push(c)
  const lay = (off, end, w, up, th, tp, line, br = 1) => ON.push({ ...(o.mat ? { mat: o.mat } : {}), id: .02 + .28 * rnd(), side: rnd() < .5 ? .4 : -.4, shineRow: o.mat ? 0 : 80.5, br: o.mat ? 1 : br, line: r => line * (.2 + .8 * smooth(o.r0 + 50, o.r0 + 170, r)) * (1 - .6 * smooth(end - 60, end, r)), nA: w > o.w * .5 ? 14 : 8, calm: .9, pts: range(0, 1, 1 / 56).map(t => { const r = lerp(o.r0, end, t), q = at(r, off * smooth(o.r0, o.r0 + 120, r) * (1 - .55 * smooth(end - 110, end, r)), lerp(-1.6, up, smooth(o.r0, o.r0 + 24, r))), k = taper(t, tp); return { ...q, row: r, w: w * spread(Math.max(80, r)) * lerp(.45, 1, smooth(o.r0, o.r0 + 32, r)) * lerp(1, .82, smooth(230, 380, r)) * k, th: th * Math.sqrt(k) * lerp(.3, 1, smooth(o.r0, o.r0 + 70, r)), skin: one(c, r) } }) })
  lay(0, tip, o.w, 0, 2.6, .5, 1.25, [.86, 1.12, .94, 1.2, .9][CHAINS.length % 5]); lay(-.5 * o.w, tip - 14 - 22 * rnd(), o.w * .36, 1.5, 1.6, .6, .95, [1.05, 1.14, .92][CHAINS.length % 3]); lay(.48 * o.w, tip - 4 - 30 * rnd(), o.w * .26, 1.3, 1.4, .65, .9, .9); if (!o.mat && CHAINS.length % 2) lay((rnd() < .5 ? -.75 : .75) * o.w, tip - 60 - 70 * rnd(), o.w * .46, 3.6, 2.3, .75, 1.3, 1.22); lay((.1 + .3 * rnd()) * o.w, tip - 34 - 50 * rnd(), o.w * .15, 2.2, .9, .75, .4, 1.3); lay((rnd() < .5 ? -.86 : .86) * o.w, tip + 6 - 20 * rnd(), o.w * .12, 1.6, .6, .85, .15, 1.05) }
const arc = a => Math.sin((a - 100) / 184 * Math.PI)
for (let i = 0; i < 13; i++) { const a = lerp(105, 281, i / 12) + 1.4 * (rnd() - .5); clump(a, i % 4 === 2 ? 330 + 24 * rnd() : lerp(400, 424, arc(a)) + 14 * (rnd() - .5), { k: 1, pk: 1, up: [.3, 2.9, 1.2][i % 3], w: [12.6, 8, 9.4, 13.4, 7.6][i % 5], r0: 57 }) }
for (let i = 0; i < 10; i++) { const a = lerp(108, 279, i / 9) + 2 * (rnd() - .5); clump(a, lerp(410, 438, arc(a)) + 14 * (rnd() - .5), { mat: 'inner', k: .9 + .035 * (i % 2), pk: .8, up: 0, w: 8.8, r0: i > 1 && i < 8 ? 116 : 146 }) }
for (const a of [171, 180, 189]) clump(a, 396 + 14 * rnd(), { mat: 'inner', k: .84, pk: .2, up: -1, w: 8.4, r0: 118 })
// 底下的短襯片：只擋住頭皮和頸後，往下就全部交給髮束。正中間分成兩片
const ragged = (a, b0, d) => b0 + d * (.5 + .5 * Math.sin(a * .9))
for (const [a0, a1] of [[101, 179.5], [180.5, 285]]) {
  SHEETS.push({ cols: range(a0, a1, 5), n: 13, imat: 'inner', ishade: 0, at: (a, v) => { const r = lerp(98 + 24 * smooth(128, 104, a) + 24 * smooth(258, 282, a), ragged(a, 178, 14), v), q = cur(a, r, 1, -.8); return { ...q, row: r, skin: rowSkin(CC, a, r) } } })
  SHEETS.push({ mat: 'inner', imat: 'inner', ishade: 0, cols: range(a0 + 1, a1 - 1, 5), n: 14, at: (a, v) => { const r = lerp(122, ragged(a, 204, 16), v), q = cur(a, r, .9, 0, .75); return { ...q, row: r, skin: rowSkin(CC, a, r) } } })
}

// ---- 她右邊臉旁的長鬢：外面深藍、裡面冰藍。u＝0 靠臉、1 靠後；[列, 前緣 x, 前緣 z, 後緣 x, 後緣 z]
const LF = table([[136, 37, 35, 45.5, -3], [160, 38, 37, 47, -1], [185, 38.5, 37.5, 47, 8], [210, 38, 41, 45, 20], [235, 35.4, 44, 42, 30], [265, 33.4, 43, 39, 35], [306, 31, 42, 35, 37]])
const LG = range(0, 1, .125).map(u => table([...range(62, 114, 7.5).map(r => { const a = lerp(ang(lerp(20, 36.4, smooth(62, 100, r)), r) - 360, 82, u), q = P(a, r, lerp(2.6, 4.8, smooth(66, 100, r)) + .8 * Math.sin(Math.PI * u)).p; return [r, q[0], q[2]] }), ...[136, 160, 185, 210, 235, 265, 306].map(r => { const [x0, z0, x1, z1] = LF(r), o = 1.6 * Math.sin(Math.PI * u); return [r, lerp(x0, x1, u) + o, lerp(z0, z1, u) + o * .6] })]))
const lk0 = (u, r) => { const f = clamp(u) * 8, i = Math.min(7, Math.floor(f)), a = LG[i](r), c = LG[i + 1](r); return [lerp(a[0], c[0], f - i), Y(r), lerp(a[1], c[1], f - i)] }
const lkw = (u, r) => { const p = lk0(u, r), w = smooth(120, 200, r); return [p[0] + 1.3 * w * Math.sin(r * .032 + u * 2), p[1], p[2] + 2 * w * Math.sin(r * .026 + 1 + u * 1.5)] }
const lk = (u, r, up = 0) => { const p = lkw(u, r), n0 = unit(cross(add(lk0(Math.min(1, u + .06), r), lk0(Math.max(0, u - .06), r), -1), add(lk0(u, r + 1), lk0(u, r - 1), -1))), s = n0[0] + n0[2] * .3 < 0 ? -1 : 1, n = n0.map(v => v * s), q = add(p, n, up); return { p: [-q[0], q[1], q[2]], n: [-n[0], n[1], n[2]] } }
const JL = [118, 146, 176, 206, 236, 266, 300], LC = [.1, .5, .9].map((u, i) => { CHAINS.push({ name: 'lockA' + i, stiff: 90, limit: .22, pts: JL.map(r => lk(u, r).p) }); return { name: 'lockA' + i, at: u, J: JL } }), LT = [[0, 236], [.12, 262], [.25, 280], [.4, 250], [.55, 270], [.7, 232], [.85, 214], [1, 186]]
SHEETS.push({ flip: true, cols: range(0, 1, 1 / 12), n: 26, imat: 'inner', ishade: 0, at: (u, v) => { const r = lerp(64, across(LT, u), v), q = lk(u, r, -.5 * smooth(.9, 1, v)); return { ...q, row: r, skin: rowSkin(LC, u, r) } } })
for (const [u0, u1, r0, tip, w, up] of [[.07, .16, 62, 296, 3, .8], [.3, .34, 62, 307, 4.4, .5], [.55, .52, 62, 290, 4.6, 1.1], [.8, .72, 63, 262, 4.4, .6], [.95, .9, 64, 214, 3.2, 1], [.42, .3, 90, 300, 1.2, 1.7], [.18, .1, 100, 318, .8, 1.9], [.68, .8, 96, 250, 1.1, 1.8], [.02, -.02, 84, 252, 1, 1.3], [.86, 1.02, 100, 232, .8, 1.6]]) ON.push({ id: .31, side: .4, br: w > 4 ? .95 : w > 2 ? 1.14 : 1.28, shineRow: w > 2 ? 81.5 : 0, line: r => (w > 2 ? 1.2 : .6) * (.35 + .65 * smooth(r0, r0 + 50, r)) * (1 - .6 * smooth(tip - 50, tip, r)), nA: 9, pts: range(0, 1, 1 / 54).map(t => { const r = lerp(r0, tip, t), u = lerp(u0, u1, t), q = lk(u, r, up); return { ...q, row: r, w: w * lerp(1, .62, smooth(150, 230, r)) * (.45 + .55 * smooth(0, .14, t)) * taper(t, .42), th: 1.2 * Math.sqrt(taper(t, .3)), skin: rowSkin(LC, u, r) } }) })
// 她左邊從耳後垂到肩前的兩條冰藍細束
const thin = (name, Q, w, bones = 4, mat = 'inner') => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1, J = range(.25, 1, .75 / bones), C = { name, at: 0, J: J.map(j => j) }; CHAINS.push({ name, stiff: 90, limit: .22, pts: J.map(j => { const [x, r, z] = T(j * m); return [x, Y(r), z] }) }); ON.push({ mat, id: .02 + .28 * rnd(), side: .4, line: .8, nA: 9, pts: range(0, m, m / 34).map(i => { const [x, r, z] = T(i), t = i / m; return { p: [x, Y(r), z], n: unit([.5, .1, .85]), row: r, w: w * (.35 + .65 * smooth(0, .2, t)) * (1 + .22 * Math.sin(t * 9 + w)) * taper(t, .8), th: .55 * Math.sqrt(taper(t, .7)), skin: rowSkin([C, { ...C, at: 1 }], 0, t) } }) }) }
thin('lockB0', [[41.5, 108, -20], [40.6, 128, -16], [40.5, 146, -9], [40, 164, 3], [35.5, 177, 19], [30, 194, 33], [28, 214, 45.5], [27, 236, 49]], 2.1); thin('lockB1', [[42.5, 108, -22], [42, 130, -18], [42.6, 148, -11], [43, 166, 1], [39.5, 178, 14], [36, 192, 26], [35, 206, 36]], 1.5)
thin('lockB2', [[42.6, 110, -20], [42.8, 134, -15], [44, 156, -6], [44.5, 172, 6], [43, 184, 17], [41, 196, 24]], 1, 4, 'hair')
// 耳朵前面的碎髮
thin('lockB3', [[38, 88, 16], [41.4, 106, 9.6], [40.6, 122, 6.6], [39.2, 133, 6.4], [37.6, 144, 8.4], [36.6, 154, 11.6]], 1.9, 3, 'hair'); thin('lockB4', [[39, 88, 10], [42, 106, 4], [41, 121, 1.4], [40.4, 131, 1.6], [39.4, 141, 3.4]], 1.1, 3, 'hair')
export const hairChains = () => CHAINS

// 收尾上色：瀏海越靠近髮尾越透出底下的膚色（立繪的瀏海是半透明漸層），前面一整圈的亮帶也在這裡畫，跨過每一束都是連續的
function finish(b, g0) {
  const mix = (i, c, d, t) => { for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q] / 255, t); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q] / 255, t) } }
  for (let i = g0; i < b.p.length / 3; i++) { const x = b.p[i * 3], r = FLOOR - b.p[i * 3 + 1], z = b.p[i * 3 + 2]; if (z < -14) continue
    { const s = Math.sin(x * 1.25) + .6 * Math.sin(x * 2.7 + 1), c = lerp(82 - 7.5 * (x / 34) ** 2, 80.5, smooth(24, 40, Math.abs(x))), gap = lerp(.28, 1, smooth(-1.2, -.3, s)), d = r - c, k = smooth(-4.2 - .8 * s, -1.2, d) * smooth(3.8, 1.4, d) * gap * smooth(-14, 2, z), a = smooth(11, 0, Math.abs(d)) * smooth(-14, 2, z); if (a > 0) mix(i, [52, 84, 178], [38, 56, 124], a * .55); if (k > 0) mix(i, [150, 216, 252], [96, 152, 220], k * .95) }
    if (z < 0) continue; const ax = Math.abs(x), k = smooth(across(BANG, clamp(x, -39, 39)) - 7.5, across(BANG, clamp(x, -39, 39)) + 1, r) * smooth(37, 31, ax) * smooth(12, 24, z) * smooth(130, 120, r); if (k > 0) mix(i, [240, 190, 182], [196, 146, 152], k * .56) }
}
export function hair(b) { hair0(b); for (let i = 3; i < b.a.length; i += 4) b.a[i] *= .78 } // 頭髮的描邊細一點
function hair0(b) {
  b.tag('hair'); const H0 = b.p.length / 3
  cap(b); for (const S of SHEETS) sheet(b, S)
  for (const L of ON) { const g0 = b.p.length / 3, nA = L.nA, R = i => L.pts[Math.min(L.pts.length - 1, Math.floor(i / nA))].row; b.strand({ id: L.id, mat: L.mat || 'hair', pts: L.pts, nA, blunt: L.blunt, calm: L.calm ?? .93, line: L.line, skin: q => q.skin, more: (q, i, n) => [i / n, L.side] })
    if (L.br) soften(b, g0, p => { const [w, c, z] = CUR(Math.max(112, FLOOR - p[1])); return [p[0] / w ** 2, 0, (p[2] - c) / (z - c) ** 2] }, .72)
    if (L.br) for (let i = g0; i < b.p.length / 3; i++) { const q = i - g0, r = R(q), u = q % nA / nA, k = L.br * (1 - .1 * smooth(110, 60, r)) * (1 + .05 * Math.cos(u * 6.283)), t = .2 * smooth(250, 430, r); for (let m = 0; m < 3; m++) { b.c[i * 3 + m] = Math.min(1, lerp(b.c[i * 3 + m] * k, [.2, .36, .74][m], t)); b.t[i * 3 + m] = Math.min(1, lerp(b.t[i * 3 + m] * k, [.13, .23, .52][m], t)) } }
    if (L.shineRow && L.shineRow !== 84 && L.shineRow !== 79) gloss(b, g0, i => { const u = (i % nA) / nA; return .72 * smooth(4.2, .9, Math.abs(R(i) - L.shineRow - .5 * Math.sin(u * 6.3))) * (.86 + .14 * Math.sin(u * 9)) }) }
  finish(b, H0)
  // 髮夾：三根交叉的銀色細條
  b.tag('clip')
  for (const [x0, r0, x1, r1, w] of [[19.5, 109, 35, 92.5, 1.5], [25, 111, 36.5, 98.5, 1.2], [21.4, 98.4, 35, 106, 1.25], [27, 91, 30.4, 111.5, .95]]) { const g0 = b.p.length / 3; b.strand({ id: 0, mat: 'silver', nA: 8, line: .8, calm: .1, skin: () => [['head', 1]], pts: range(0, 1, .0625).map(t => { const x = 28.6 + (lerp(x0, x1, t) - 28.6) * .76, r = 102 + (lerp(r0, r1, t) - 102) * .76, { p, n } = P(ang(x, r), r, 5.6 + .5 * Math.sin(Math.PI * t)), k = 1 - Math.abs(2 * t - 1) ** 1.3; return { p, n, row: 90, w: w * .74 * k + .07, th: .7 * k + .05 } }) }); for (let i = g0; i < b.p.length / 3; i++) { const k = [.98, .9, .8, .66, .58, .66, .82, .95][(i - g0) % 8]; for (let q = 0; q < 3; q++) b.c[i * 3 + q] = Math.min(1, b.c[i * 3 + q] * k) } }
  // 小耳環
  b.tag('ear')
  b.loft({ ts: range(0, 1, .0625), nA: 7, bands: [[-1, 'metal']], skin: () => [['head', 1]], line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2 + .5 * Math.cos(c); return [30.4 + .5 * Math.sin(c), Y(133) + R * Math.cos(a), -8.5 + R * Math.sin(a)] } })
}
// 一片頭髮上下怎麼取樣：平均分，但髮尾最後一段密一點
const VS = (S, c) => range(0, 1, 1 / S.n)
function sheet(b, S) {
  const O = [], I = [], n = S.n, put = (p, nn, q, mat, shade, line) => { const i = b.vert(p, mat, [q.row, shade, line], [.31, 0, .5, 0], q.skin); b.n.splice(i * 3, 3, ...nn); return i }
  for (const c of S.cols) { const o = [], k = [], q = VS(S, c).map(v => S.at(c, v)); q.forEach((z, i) => o.push(put(z.p, z.n, z, S.mat || 'hair', 0, smooth(0, .12, i / n) * 1.1))); for (let i = n; i >= 0; i--) k.push(put(add(q[i].p, q[i].n, i === n ? -.7 : -1.5), q[i].n.map(v => -v), q[i], S.imat || 'hair', S.ishade ?? 2, 0)); O.push(o); I.push(k) }
  if (S.imat === 'inner') { const M = 2 * (n + 1); for (let j = 0; j < S.cols.length; j++) for (let q = S.mat === 'inner' ? 0 : n + 1; q < M; q++) { const i = b.p.length / 3 - S.cols.length * M + j * M + q, r = FLOOR - b.p[i * 3 + 1], k = 1.02 + .1 * Math.sin(j * 1.9) + .07 * Math.sin(j * 4.3) - .24 * smooth(178, 122, r); for (let m = 0; m < 3; m++) { b.c[i * 3 + m] = Math.min(1, b.c[i * 3 + m] * k); b.t[i * 3 + m] = Math.min(1, b.t[i * 3 + m] * k) } } }
  const quad = (a, c, d, e) => S.flip ? b.ix.push(a, c, d, c, e, d) : b.ix.push(a, d, c, c, d, e), m = S.cols.length - 1
  for (let j = 0; j < m; j++) { for (let i = 0; i < n; i++) { quad(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); quad(I[j][i], I[j + 1][i], I[j][i + 1], I[j + 1][i + 1]) } quad(O[j][n], O[j + 1][n], I[j][0], I[j + 1][0]) }
  for (const [j, f] of [[0, 1], [m, 0]]) for (let i = 0; i < n; i++) { const a = O[j][i], c = O[j][i + 1], d = I[j][n - i], e = I[j][n - i - 1]; f !== +!!S.flip ? b.ix.push(a, d, c, c, d, e) : b.ix.push(a, c, d, c, e, d) }
}
// 貼頭那一層
function cap(b) {
  const H = () => [['head', 1]], n = 16, cols = range(0, 360, 6), O = [], I = []
  for (const a of cols) { const h = hem(a), o = [], q = []
    for (let i = 0; i <= n; i++) { const row = lerp(51.6, h, (i / n) ** 1.15), { p, n: nn } = P(a, row, 0); o.push(b.vert(p, 'hair', [row, 0, smooth(54, 66, row) * 1.1], [.31, 0, .5, 0], H())); b.n.splice(o[i] * 3, 3, ...nn) }
    for (let i = n; i >= 9; i--) { const row = lerp(51.6, h, (i / n) ** 1.15), { p, n: nn } = P(a, row, i === n ? -.6 : -2), j = b.vert(p, 'hair', [row, 2, 0], [.31, 0, .5, 0], H()); b.n.splice(j * 3, 3, ...nn.map(v => -v)); q.push(j) } O.push(o); I.push(q) }
  const quad = (a, c, d, e) => b.ix.push(a, d, c, c, d, e)
  for (let j = 0; j + 1 < cols.length; j++) { for (let i = 0; i < n; i++) quad(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); quad(O[j][n], O[j + 1][n], I[j][0], I[j + 1][0]); for (let i = 0; i + 1 < I[j].length; i++) quad(I[j][i], I[j + 1][i], I[j][i + 1], I[j + 1][i + 1]) }
  const top = b.vert([0, Y(51.2), 0], 'hair', [51, 0, 0], [.31, 0, .5, 0], H()); b.n.splice(top * 3, 3, 0, 1, 0); for (let j = 0; j + 1 < cols.length; j++) b.ix.push(top, O[j][0], O[j + 1][0])
  // 從髮旋往四周的細束，蓋住頭頂
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir([2, Y(53), -4]), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  for (let i = 0; i < 40; i++) { const a = i / 40 * 360 + 4 * rnd(), to = dir(P(a, 82).p), id = .02 + .28 * rnd(), w = 3.6 + 1.6 * rnd(), up = 1 + .9 * (i % 3) / 2
    b.strand({ id, mat: 'hair', nA: 7, calm: .93, line: .7, skin: H, more: (q, k, m) => [k / m, i % 2 ? .4 : -.4], pts: range(0, 1, 1 / 14).map(t => { const p = cast(unit(mixv(from, to, t))), nn = normal(p); return { p: add(p, nn, up - 2.6 * smooth(.6, 1, t)), n: nn, row: FLOOR - p[1], w: w * lerp(.2, 1, smooth(0, .5, t)) * lerp(1, .04, smooth(.6, 1, t)), th: .8 * lerp(1, .1, smooth(.7, 1, t)) } }) })
    { const k = [.86, 1.14, 1, 1.24, .93][i % 5], g0 = b.p.length / 3 - 15 * 7 - 1, fr = smooth(110, 40, Math.min(Math.abs(a - 40), Math.abs(a - 400))); for (let q = g0; q < b.p.length / 3; q++) { const t = Math.floor((q - g0) / 7) / 14, h = .62 * fr * Math.exp(-(((t - .3 - .05 * Math.sin(i * 2.3)) / .07) ** 2)) * (i % 3 ? 1 : .3); for (let m = 0; m < 3; m++) { b.c[q * 3 + m] = lerp(b.c[q * 3 + m] * k, [.42, .66, .96][m], h); b.t[q * 3 + m] = lerp(b.t[q * 3 + m] * k, [.26, .4, .72][m], h) } } } }
  for (const [s, h, f, w] of [[1, 5.6, 15, 2.4], [-1, 4.4, 13, 2], [.4, 7, 11, 1.4]]) b.strand({ id: .2, mat: 'hair', nA: 7, calm: .7, line: 1, skin: H, more: (q, k, m) => [k / m, .4], pts: range(0, 1, .0625).map(t => { const e = Math.sin(Math.PI * Math.min(1, t * 1.02)); return { p: [1 + s * 11 * t ** 1.2, Y(52) + h * e - 3.4 * t * t, -5 + f * t], n: unit([s * .3, 1, .3 * t]), row: 52, w: w * (.35 + .65 * smooth(0, .3, t)) * taper(t, .7), th: .9 } }) })
}
