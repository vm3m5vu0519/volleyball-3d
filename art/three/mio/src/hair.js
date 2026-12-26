import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hash } from './strand.js'
// 澪的頭髮：貼頭的一層、齊瀏海（她的左邊旁分露出額頭）、她右邊臉旁垂到胸前的長鬢、過臀的直長髮（外層深藍、內層冰藍，大束有前後）、銀色髮夾
// 做法是全隊共用的 strand.js：髮片平滑有厚度，明暗和高光都畫在貼圖上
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
setAtlas({ w: 2048, h: 2048, box: [0, 2048, 2048, 640], cols: 8, rows: 2 })
const K = { root: '#191d4a', mid: '#252e6b', tip: '#27336f', shade: '#161a44', line: '#0b0d28', hi: '#bfe8ff', glow: '#3a5bb4' }, I = { root: '#3f86d8', mid: '#5caaf0', tip: '#8dcdf9', shade: '#3b7fd2', line: '#235099', hi: '#e6f8ff', glow: '#93d2fb' }
export const HAIRSETS = [
  { name: 'front', n: 3, ...K, tip: '#5d5a92', fade: .72, band: 1 }, { name: 'frontS', n: 2, ...K, band: .5 }, { name: 'plain', n: 2, ...K }, { name: 'half', n: 1, ...K, half: 1 },
  { name: 'long', n: 2, band: 1, ...K, tip: '#3049a0', fade: .5 }, { name: 'longH', n: 1, ...K, tip: '#3049a0', fade: .5, half: 1 }, { name: 'inner', n: 2, ...I }, { name: 'innerH', n: 1, ...I, half: 1 }, { name: 'under', n: 1, ...K, root: '#181c48', mid: '#222a66', tip: '#222a66', flat: 1 }, { name: 'innerU', n: 1, ...I, root: '#2f6cbc', mid: '#3f86d6', tip: '#549fe6', flat: 1 }]
const tile = (n, i = 0) => tileOf(HAIRSETS, n, i), T2 = k => [k.replace(/\d$/, ''), +(k.match(/\d$/) || [0])[0]]
const headN = p => unit([p[0] / 44, (p[1] - Y(102)) / 58, (p[2] + 2) / 46])
const CHAINS = [], SHEETS = [], ON = []
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
// 高光落在頭上的哪一圈；沿著一束找第一次穿過的地方
const ringRow = x => 82 - 6 * (x / 38) ** 2, crossing = (pts, row = ringRow) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k]))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }

// ---- 瀏海：[往她左邊的距離, 髮尾列]。齊的，她的左邊從分線往耳朵斜過去
const BANG = [[-39, 124], [-36, 119], [-32, 114.5], [-24, 113], [-16, 112], [-8, 111.2], [0, 110.4], [7, 109.6], [11.5, 108.6], [13.5, 103], [14.8, 96], [16, 89], [19, 92], [23, 97], [27, 102], [32, 107], [37, 111], [39, 113]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -40, 40), Math.min(r, 116)), Math.min(r, 126), lerp(-1.2, 1.7, smooth(80, 100, r)) + up * smooth(82, 94, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-33, -22, -11, 0, 11, 23, 35].map((x, i) => { const h = across(BANG, x), J = [h - 22, h - 11, h]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(78, r)).p) }); return { name: 'fringe' + i, at: x, J } })
SHEETS.push({ tile: 'under', cols: range(-39, 39, 78 / 26), n: 8, at: (x, v) => { const h = across(BANG, x) - 2.5, r = lerp(70, h, v), q = bangAt(x, r, -.8 * smooth(.7, 1, v)); return { ...q, row: r, skin: rowSkin(BC, x, r) } } })
// 瀏海：[根部位置, 髮尾位置, 髮尾列, 半寬, 高低, 貼圖, 尖的 1]。齊尾的束到底都一樣寬，最後收一個底面，所以髮尾有厚度
for (const [x0, x1, tip, w, up, k, pt] of [[-32, -35.4, 118, 6.4, .2, 'frontS1'], [-20, -22.4, 113.8, 8.6, .3, 'front2'], [-5.4, -6, 112, 8.8, .3, 'front0'], [6.6, 8.2, 110, 5.6, .3, 'front2'],
  [-26.4, -29, 116, 7.6, 1.5, 'frontS0'], [-12.8, -14, 113.2, 8.6, 1.9, 'front0'], [1.2, 1.2, 111.4, 7.8, 2, 'front1'],
  [-20, -21.8, 116, 2.4, 2.9, 'plain0', 1], [-6, -6.8, 114.6, 2.4, 3.1, 'plain1', 1], [7.6, 9.6, 110.8, 2.2, 2.6, 'plain0', 1], [12, 13.4, 102, 2.4, 1.2, 'plain1', 1]]) {
  const Q = (t, q = {}) => { const r = lerp(68, tip, t), x = lerp(x0, x1, smooth(0, 1, t)), z = bangAt(x, r, up); return { ...z, row: r, w: w * (pt ? width(t, { root: .5, peak: .45, end: .5 }) : lerp(.45, 1, smooth(0, .45, t))), th: (w > 4 ? 1.7 : 1) * lerp(.4, 1, smooth(0, .4, t)) * (pt ? smooth(1.02, .7, t) : 1) + .05, skin: rowSkin(BC, x, r), ...q } }
  const pts = range(0, 1, 1 / 13).map(t => Q(t)); if (!pt) { pts.push({ ...Q(1), w: w * .97, th: 1.1 }, { ...Q(.997), w: w * .3, th: .05 }) }
  ON.push({ pts, tile: k, band: /front/.test(k) ? crossing(pts) : null, tall: 17, nF: w > 4 ? 6 : 4, line: 1.1, nor: headN }) }
// 她的左邊：從分線往耳朵後面梳的幾束
const sweep = (Q, w, up, k) => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1, pts = range(0, m, m / 16).map(i => { const [a, r] = T(i), t = i / m, { p, n } = P(a, r, up + 2.4 * smooth(0, .3, t) - 1.6 * smooth(.85, 1, t)); return { p, n, row: r, w: w * width(t, { root: .35, peak: .4, end: .5 }), th: 1.5 * smooth(-.05, .25, t) * smooth(1.02, .7, t) + .05, skin: [['head', 1]] } }); ON.push({ pts, tile: k, band: /front/.test(k) ? crossing(pts, () => 78) : null, tall: 13, nF: w > 3 ? 6 : 4, line: 1.1, nor: headN }) }
sweep([[14, 74], [24, 84], [38, 94], [56, 103], [76, 109], [94, 112]], 4.2, .3, 'plain0'); sweep([[14, 64], [28, 77], [44, 89], [62, 99], [82, 107], [100, 113], [112, 124]], 7, .7, 'plain1'); sweep([[24, 60], [42, 73], [60, 85], [78, 96], [96, 106], [110, 120]], 7.4, 1.4, 'frontS1'); sweep([[42, 58], [62, 71], [82, 85], [100, 98], [112, 118]], 7.6, .9, 'half0'); sweep([[58, 58], [82, 71], [102, 90], [113, 112], [119, 140]], 7, 1.5, 'plain0')
sweep([[17, 77], [36, 90], [58, 101], [82, 109], [104, 119]], 3, 2, 'plain1'); sweep([[60, 64], [84, 78], [103, 98], [112, 126]], 2.4, 2.4, 'plain0')

// ---- 長髮：[列, 側邊中心 x 半寬, 側邊中心 z, 後緣 z]
const CUR = table([[112, 45.8, 0, -49.4], [130, 46, -3, -50], [150, 47.4, -8, -52.6], [180, 51, -20, -59.6], [220, 58, -33, -74], [260, 68, -39, -90], [300, 81, -42, -103], [340, 94, -45, -114], [380, 104, -50, -123], [430, 110, -56, -130]])
// 後面正中間往兩邊分，露出背
const part = (a, r, k = 1, a0 = a) => { const s = a0 < 180 ? -1 : 1, d = s * Math.max(.6, s * (a - 180)); return 180 + d + s * k * (2.5 * smooth(250, 390, r) * Math.exp(-((d / 26) ** 2)) + 2 * smooth(290, 410, r) * Math.exp(-((d / 40) ** 2))) }
const cur0 = (a, r) => { const g = 1.2 + 2.6 * smooth(225, 262, a) * smooth(62, 100, r); if (r <= 88) return P(a, r, g).p; const [w, c, z] = CUR(r), s = Math.sin(a * RAD), q = Math.cos(a * RAD), e = 2 / 2.2, S = Math.sign(s) * Math.abs(s) ** e, C = Math.sign(q) * Math.abs(q) ** e, R = smooth(200, 262, a) /* 她的右邊：頭側厚一點，往下離身體遠一點 */, f = [w * S - 2.6 * R * smooth(300, 200, r) - 9 * smooth(248, 268, a) * smooth(285, 350, r), Y(r), (C < 0 ? c - C * (z - c)   : c + C * lerp(40, 16, smooth(112, 200, r))) - 7 * R * smooth(190, 290, r)]; const t = smooth(88, 156, r); return t < 1 ? mixv(P(a, r, g).p, f, t) : f }
const cur = (a, r, k = 1, up0 = 0, pk = 1, a0 = a) => { const up = up0 + 11 * smooth(335, 440, r) ** 1.6;  const A = part(a, r, pk, a0), e = .5, p = cur0(A, r), n = unit(cross(add(cur0(A, r + 1), cur0(A, r - 1), -1), add(cur0(A + e, r), cur0(A - e, r), -1))), o = [p[0], 0, p[2] + 30], s = n[0] * o[0] + n[2] * o[2] < 0 ? -1 : 1, m = n.map(v => v * s), [, c] = CUR(Math.max(112, r)); return { p: [p[0] * lerp(1, k, smooth(100, 150, r)) + m[0] * up, p[1] + m[1] * up, lerp(p[2], lerp(c, p[2], k), smooth(100, 150, r)) + m[2] * up], n: m } }
// 長髮：外層 9 大束（單數束浮在外面、雙數束貼裡面），內層冰藍 7 大束。每一大束自己一串骨頭，束跟束會分開、有前後
const CC = [], one = (c, r) => rowSkin([c, { ...c, at: c.at + 1 }], c.at, r), spread = r => Math.hypot(...add(cur0(200, r), cur0(197, r), -1)) / 3
const clump = (a, tip, o) => { const ph = rnd() * 6.28, da = 4 * (rnd() - .5), dir = r => a + da * smooth(200, 400, r) + 3 * Math.sin((r - 150) * .017 + ph) * smooth(170, 330, r), at = (r, off = 0, up = 0) => cur(dir(r) + off, r, o.k, up + o.up * smooth(60, 120, r) + 2.6 * Math.sin((r - 150) * .016 + ph * 1.7) * smooth(180, 330, r) + 3 * smooth(tip - 90, tip, r) ** 1.5, o.pk, a)
  const J = [114, 146, 182, 222, ...[1, 2, 3, 4].map(k => lerp(222, tip - 14, k / 4))], c = { name: 'pony' + CHAINS.filter(q => /^pony/.test(q.name)).length, at: a, J }; CHAINS.push({ name: c.name, stiff: 60, limit: .3, pts: J.map(r => at(r).p) }); if (!o.inner) CC.push(c)
  const lay = (off, r0, end, w, up, th, k, e = .6, band = 0) => { const pts = range(0, 1, 1 / (w > 6 ? 24 : 18)).map(t => { const r = lerp(r0, end, t), q = at(r, off * smooth(r0, r0 + 110, r) * (1 - .5 * smooth(end - 110, end, r)), lerp(o.inner ? -1.6 : .3, up, smooth(r0, r0 + 24, r))); return { ...q, row: r, w: w * spread(Math.max(o.inner ? 80 : 53, r)) * (o.inner ? lerp(.45, 1, smooth(r0, r0 + 34, r)) : 1) * lerp(1, .8, smooth(230, 390, r)) * width(t, { root: 1, end: e, sharp: .8 }), th: th * lerp(.3, 1, smooth(r0, r0 + 70, r)) * smooth(1.02, .75, t) + .05, skin: one(c, r) } }); ON.push({ pts, tile: k, nF: w > 6 ? 6 : 4, cup: .12, line: 1.25, band: band ? crossing(pts, () => 80) : null, tall: 14 }) }
  lay(0, o.r0, tip, o.w, 0, 3.4, o.t, o.inner ? .7 : .84, o.inner ? 0 : 1); if (o.t2) lay(o.o2, o.r0 + 1, tip - 26 - 20 * rnd(), o.w * .46, 2.4, 2.2, o.t2, .5, 1); if (o.thin) lay(-o.o2 * 1.3, o.r0 + 40, tip - 6, o.w * .16, 1.8, .9, o.thin, .4); return c }
const arc = a => Math.sin((a - 100) / 184 * Math.PI)
;[[105, 398, 'longH0', 'plain0', 3], [126, 424, 'long0'], [147, 372, 'long1', 'frontS0', -4, 1], [168, 420, 'long0'], [191, 402, 'long1', 'plain1', 4], [212, 428, 'long1', 0, 4, 1], [233, 398, 'long0', 'frontS1', -4], [256, 420, 'long0'], [280, 398, 'long1', 'plain0', -3, 1]].forEach(([a, tip, t, t2, o2 = 4, th], i) => clump(a, tip, { k: 1, pk: 1, up: i % 2 ? .2 : 3.8, w: i % 2 ? 15.5 : 13.4, r0: 52.6, t, t2, o2, thin: th ? 'long1' : 0 }))
;[[112, 414, 'inner0'], [138, 432, 'innerH0'], [163, 408, 'inner1'], [180, 392, 'innerH0', .3], [197, 410, 'inner0'], [222, 436, 'innerH0'], [248, 424, 'inner1'], [272, 412, 'inner0']].forEach(([a, tip, t, pk], i) => clump(a, tip, { inner: 1, k: i % 2 ? .87 : .92, pk: pk ?? .8, up: 0, w: 15, r0: 146, t, t2: i % 3 === 0 && !pk ? 'inner1' : 0, o2: i % 2 ? 5 : -5 }))
// 底下的短襯片：只擋住頭皮和頸後。正中間分成兩片
for (const [a0, a1] of [[101, 179.5], [180.5, 285]]) {
  SHEETS.push({ tile: 'under', cols: range(a0, a1, (a1 - a0) / 12), n: 7, at: (a, v) => { const r = lerp(98 + 24 * smooth(128, 104, a) + 24 * smooth(258, 282, a), 184, v), q = cur(a, r, 1, -1.4); return { ...q, row: r, skin: rowSkin(CC, a, r) } } })
  SHEETS.push({ tile: 'innerU', cols: range(a0 + 1, a1 - 1, (a1 - a0 - 2) / 12), n: 8, at: (a, v) => { const r = lerp(100, 208, v), q = cur(a, r, .835, 0, .75); return { ...q, row: r, skin: rowSkin(CC, a, r) } } })
}

// ---- 她右邊臉旁的長鬢：外面深藍、裡面冰藍。u＝0 靠臉、1 靠後；[列, 前緣 x, 前緣 z, 後緣 x, 後緣 z]
const LF = table([[136, 37, 35, 45.5, -3], [160, 38, 37, 47, -1], [185, 38.5, 37.5, 47, 8], [210, 38, 41, 45, 20], [235, 35.4, 44, 42, 30], [265, 33.4, 43, 39, 35], [306, 31, 42, 35, 37]])
const LG = range(0, 1, .125).map(u => table([...range(62, 114, 7.5).map(r => { const a = lerp(ang(lerp(20, 36.4, smooth(62, 100, r)), r) - 360, 82, u), q = P(a, r, lerp(2.6, 4.8, smooth(66, 100, r)) + .8 * Math.sin(Math.PI * u)).p; return [r, q[0], q[2]] }), ...[136, 160, 185, 210, 235, 265, 306].map(r => { const [x0, z0, x1, z1] = LF(r), o = 1.6 * Math.sin(Math.PI * u); return [r, lerp(x0, x1, u) + o, lerp(z0, z1, u) + o * .6] })]))
const lk0 = (u, r) => { const f = clamp(u) * 8, i = Math.min(7, Math.floor(f)), a = LG[i](r), c = LG[i + 1](r); return [lerp(a[0], c[0], f - i), Y(r), lerp(a[1], c[1], f - i)] }
const lkw = (u, r) => { const p = lk0(u, r), w = smooth(120, 200, r); return [p[0] + 1.3 * w * Math.sin(r * .032 + u * 2), p[1], p[2] + 2 * w * Math.sin(r * .026 + 1 + u * 1.5)] }
const lk = (u, r, up = 0) => { const p = lkw(u, r), n0 = unit(cross(add(lk0(Math.min(1, u + .06), r), lk0(Math.max(0, u - .06), r), -1), add(lk0(u, r + 1), lk0(u, r - 1), -1))), s = n0[0] + n0[2] * .3 < 0 ? -1 : 1, n = n0.map(v => v * s), q = add(p, n, up); return { p: [-q[0], q[1], q[2]], n: [-n[0], n[1], n[2]] } }
const JL = [118, 146, 176, 206, 236, 266, 300], LC = [.1, .5, .9].map((u, i) => { CHAINS.push({ name: 'lockA' + i, stiff: 90, limit: .22, pts: JL.map(r => lk(u, r).p) }); return { name: 'lockA' + i, at: u, J: JL } }), LT = [[0, 236], [.25, 268], [.55, 258], [.85, 214], [1, 186]]
SHEETS.push({ tile: 'innerU', flip: true, cols: range(0, 1, .125), n: 16, at: (u, v) => { const r = lerp(100, across(LT, u), v), q = lk(u, r, -1.2 - .6 * smooth(.9, 1, v)); return { ...q, row: r, skin: rowSkin(LC, u, r) } } })
for (const [u0, u1, r0, tip, w, up, k] of [[.1, .16, 62, 292, 5, .2, 'half0'], [.86, .76, 63, 254, 6, .2, 'longH0'], [.42, .42, 62, 307, 7, .5, 'long0'], [.66, .58, 62, 284, 5.4, 1.7, 'frontS0'], [.24, .28, 62, 300, 3.8, 1.9, 'long1'], [.9, 1, 100, 236, 2, 1.6, 'long1'], [.08, .06, 90, 258, 1.8, 1.4, 'long0']]) {
  const pts = range(0, 1, 1 / 20).map(t => { const r = lerp(r0, tip, t), u = lerp(u0, u1, t), q = lk(u, r, up); return { ...q, row: r, w: w * lerp(1, .66, smooth(150, 230, r)) * width(t, { root: .5, peak: .15, end: .6, sharp: .8 }), th: (w > 3 ? 1.9 : 1) * smooth(-.05, .2, t) * smooth(1.02, .75, t) + .05, skin: rowSkin(LC, u, r) } }); ON.push({ pts, tile: k, band: /front/.test(k) ? crossing(pts, () => 80) : null, tall: 7, nF: w > 3 ? 6 : 4, line: 1.2 }) }
// 她左邊從耳後垂到肩前的兩條冰藍細束
const thin = (name, Q, w, bones = 4, k = 'inner0') => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1, J = range(.25, 1, .75 / bones), C = { name, at: 0, J }; if (bones) CHAINS.push({ name, stiff: 90, limit: .22, pts: J.map(j => { const [x, r, z] = T(j * m); return [x, Y(r), z] }) }); ON.push({ tile: k, nF: 4, line: 1, pts: range(0, m, m / 20).map(i => { const [x, r, z] = T(i), t = i / m; return { p: [x, Y(r), z], n: unit([.5, .1, .85]), row: r, w: w * width(t, { root: .4, peak: .3, end: .35 }), th: .9 * smooth(1.02, .6, t) + .05, skin: bones ? rowSkin([C, { ...C, at: 1 }], 0, t) : [['head', 1]] } }) }) }
thin('lockB0', [[41.5, 108, -20], [40.6, 128, -16], [40.5, 146, -9], [40, 164, 3], [35.5, 177, 19], [30, 194, 33], [28, 214, 45.5], [27, 236, 49]], 3); thin('lockB1', [[42.5, 108, -22], [42, 130, -18], [42.6, 148, -11], [43, 166, 1], [39.5, 178, 14], [36, 192, 26], [35, 206, 36]], 2.2, 4, 'inner1')
// 耳朵前面的一小束：固定在頭上，不會甩到嘴前
thin('', [[38, 88, 16], [41.4, 106, 9.6], [40.6, 122, 6.6], [39.2, 133, 6.4], [38, 143, 8]], 2.4, 0, 'plain0')
// 從臉這邊看得到的內側：再鋪一層朝內的冰藍，不然會看到髮片背面的暗色
for (const S of SHEETS.filter(S => S.tile === 'innerU')) SHEETS.push({ ...S, flip: !S.flip, line: 0, at: (c, v) => { const q = S.at(c, v), n = q.n.map(z => -z); return { ...q, p: add(q.p, n, 1.5), n } } })
export const hairChains = () => CHAINS
export function hair(b) {
  b.tag('hair'); cap(b); let id = 60
  for (const S of SHEETS) sheetMesh(b, { line: .9, ...S, tile: tile(S.tile) })
  for (const L of ON) lockMesh(b, { ...L, tile: tile(...T2(L.tile)), id: id++ })
  // 髮夾：三根交叉的銀色細條
  b.tag('clip')
  for (const [x0, r0, x1, r1, w] of [[19.5, 109, 35, 92.5, 1.5], [25, 111, 36.5, 98.5, 1.2], [21.4, 98.4, 35, 106, 1.25], [27, 91, 30.4, 111.5, .95]]) { const g0 = b.p.length / 3; b.strand({ id: 0, mat: 'silver', nA: 8, line: .8, calm: .1, skin: () => [['head', 1]], pts: range(0, 1, .0625).map(t => { const x = 28.6 + (lerp(x0, x1, t) - 28.6) * .76, r = 102 + (lerp(r0, r1, t) - 102) * .76, { p, n } = P(ang(x, r), r, 5.6 + .5 * Math.sin(Math.PI * t)), k = 1 - Math.abs(2 * t - 1) ** 1.3; return { p, n, row: 90, w: w * .74 * k + .07, th: .7 * k + .05 } }) }); for (let i = g0; i < b.p.length / 3; i++) { const k = [.98, .9, .8, .66, .58, .66, .82, .95][(i - g0) % 8]; for (let q = 0; q < 3; q++) b.c[i * 3 + q] = Math.min(1, b.c[i * 3 + q] * k) } }
  // 小耳環
  b.tag('ear')
  b.loft({ ts: range(0, 1, .0625), nA: 7, bands: [[-1, 'metal']], skin: () => [['head', 1]], line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2 + .5 * Math.cos(c); return [35.6 + .5 * Math.sin(c), Y(133) + R * Math.cos(a), -8.5 + R * Math.sin(a)] } })
}
// 貼頭那一層：底下一整片，前半邊從髮旋往下的束蓋住頭頂（後半邊由長髮蓋住）
function cap(b) {
  const H = [['head', 1]]
  sheetMesh(b, { cols: range(0, 360, 15), n: 8, tile: tile('under'), reps: 6, nor: headN, line: 1, at: (a, v) => { if (!v) return { p: [0, Y(51.2), 0], n: [0, 1, 0], row: 51, skin: H }; const row = lerp(51.6, hem(a), v ** 1.15), { p, n } = P(a, row, 0); return { p, n, row, skin: H } } })
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir([2, Y(53), -4]), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  const M = 26; for (const lay of [0, 1]) for (let i = lay; i < M; i += 2) { const a = (i / M * 360 + 4 * rnd()) % 360, fr = a < 108 || a > 266; if (!fr) continue; const to = dir(P(a, 86).p), w = [9, 7, 10.5][i % 3], up = lay ? 2.4 : 1.2, pts = range(0, 1, 1 / 11).map(t => { const p = cast(unit(mixv(from, to, t))), n = normal(p); return { p: add(p, n, up * smooth(0, .2, t) - 3 * smooth(.6, 1, t)), n, row: FLOOR - p[1], skin: H, w: w * width(t, { root: .12, peak: .5, end: .66, sharp: .6 }), th: 1.4 * smooth(-.05, .2, t) * smooth(1.03, .8, t) + .05 } }); lockMesh(b, { nor: headN, pts, tile: tile(...(i % 5 === 2 ? ['half', 0] : ['plain', i])), line: .8, id: i }) }
  for (const [s, h, f, w] of [[1, 5.6, 15, 3], [-1, 4.4, 13, 2.6]]) lockMesh(b, { tile: tile('plain', s > 0 ? 0 : 1), nF: 4, line: .9, id: 30 + s, pts: range(0, 1, .1).map(t => { const e = Math.sin(Math.PI * Math.min(1, t * 1.02)); return { p: [1 + s * 11 * t ** 1.2, Y(52) + h * e - 3.4 * t * t, -5 + f * t], n: unit([s * .3, 1, .3 * t]), row: 52, skin: H, w: w * width(t, { root: .35, peak: .4, end: .4 }), th: .9 * smooth(1.02, .7, t) + .05 } }) })
}
