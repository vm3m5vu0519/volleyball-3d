import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { hairKit, nearHead, H1, cutUp } from './panel.js'
import { inkKit, arcAmp } from './ink.js'
import { studAt } from './onhead.js'
import { head, CHIN } from './head.js'
// 澪的頭髮（2026-12-28 重寫）。做法：先有一整頂光滑的外形，再切成大片髮束。相鄰兩片在上半段共用同一條邊，到下半段才各自分開、收尖；
// 髮縫、漸層、高光、瀏海透出的膚色全部畫在貼圖上（每一片在貼圖裡有自己的一條），不靠很多細硬片去堆
const VB = table([[51.5, 2], [52.3, 11], [54, 22.4], [57, 31.2], [60, 34.6], [64, 37.6], [70, 41.2], [75, 43.7], [80, 45.9], [85, 47.6], [90, 48.9], [95, 49.9], [100, 50.6], [110, 50.6], [120, 50.2], [130, 49.2], [140, 47], [150, 46]]), vol = r => { const q = vol0(r); return [q[0], q[1], VB(r)[0]] }, vol0 = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14.5, 14, 20.3], [57, 21, 20.5, 29.2], [60, 26, 25.4, 35], [64, 30.5, 31, 40.2], [70, 35, 36.2, 44.8], [80, 40.4, 42, 48], [90, 42.8, 44.6, 49.9], [100, 44, 45, 50.6], [110, 44.4, 44.4, 50.6], [120, 44.4, 42.6, 50.2], [130, 43, 38.5, 49.2], [140, 42, 36, 47], [150, 40, 33, 46]])
const N = 2.1, RAD = Math.PI / 180
const at = (row, u, k = 1) => { const [w, f, b] = vol(row), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const [w, f, b] = vol(FLOOR - p[1]); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, d) => [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
const HEM = [[0, 84], [20, 86], [38, 94], [55, 103], [70, 108], [84, 109], [96, 111], [106, 114], [116, 117], [140, 120], [180, 122], [220, 120], [255, 118], [285, 116], [300, 113], [318, 104], [335, 92], [348, 85], [360, 84]], hem = a => across(HEM, a)
const CHAINS = []
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const BANG = [[-39, 119], [-36, 114], [-32, 110.2], [-24, 109], [-16, 108.6], [-8, 108.2], [0, 107.9], [7, 107.6], [11.5, 106.8], [13.5, 102], [14.8, 96], [16, 89], [19, 92], [23, 97], [27, 102], [32, 107], [37, 111], [39, 113]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -40, 40), Math.min(r, 116)), Math.min(r, 126), lerp(-1.2, 1.7, smooth(80, 100, r)) + up * smooth(82, 94, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-33, -22, -11, 0, 11, 23, 35].map((x, i) => { const h = across(BANG, x), J = [h - 22, h - 11, h]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(78, r)).p) }); return { name: 'fringe' + i, at: x, J } })
const CUR = table([[112, 45.8, 0, -51.2], [130, 46, -3, -51.6], [150, 47.4, -8, -53.8], [180, 51, -20, -60], [220, 58, -33, -74], [260, 68, -39, -90], [300, 81, -42, -103], [340, 94, -45, -114], [380, 104, -50, -123], [430, 110, -56, -130]])
const part = (a, r, k = 1, a0 = a) => { const s = a0 < 180 ? -1 : 1, d = s * Math.max(.6, s * (a - 180)); return 180 + d + s * k * (8 * smooth(250, 390, r) * Math.exp(-((d / 26) ** 2)) + 8 * smooth(290, 410, r) * Math.exp(-((d / 40) ** 2))) }
const cur0 = (a, r) => { const g = 1.2 + 2.6 * smooth(225, 262, a) * smooth(62, 100, r); if (r <= 88) return P(a, r, g).p; const [w, c, z] = CUR(r), s = Math.sin(a * RAD), q = Math.cos(a * RAD), e = 2 / 2.2, S = Math.sign(s) * Math.abs(s) ** e, C = Math.sign(q) * Math.abs(q) ** e, R = smooth(200, 262, a) /* 她的右邊：頭側厚一點，往下離身體遠一點 */, f = [w * S - 2.6 * R * smooth(300, 200, r) - 9 * smooth(248, 268, a) * smooth(285, 350, r), Y(r), (C < 0 ? c - C * (z - c)   : c + C * lerp(40, 16, smooth(112, 200, r))) - 7 * R * smooth(190, 290, r)]; const t = smooth(88, 156, r); return t < 1 ? mixv(P(a, r, g).p, f, t) : f }
const cur = (a, r, k = 1, up0 = 0, pk = 1, a0 = a) => { const up = up0 + 11 * smooth(335, 440, r) ** 1.6;  const A = part(a, r, pk, a0), e = .5, p = cur0(A, r), n = unit(cross(add(cur0(A, r + 1), cur0(A, r - 1), -1), add(cur0(A + e, r), cur0(A - e, r), -1))), o = [p[0], 0, p[2] + 30], s = n[0] * o[0] + n[2] * o[2] < 0 ? -1 : 1, m = n.map(v => v * s), [, c] = CUR(Math.max(112, r)); return { p: [p[0] * lerp(1, k, smooth(100, 150, r)) + m[0] * up, p[1] + m[1] * up, lerp(p[2], lerp(c, p[2], k), smooth(100, 150, r)) + m[2] * up], n: m } }
const LF = table([[136, 37, 35, 45.5, -3], [160, 38, 37, 47, -1], [185, 39.5, 39.5, 47.4, 17], [210, 41, 46, 47, 31.5], [235, 41.5, 52, 46.8, 42.5], [265, 42, 54.5, 46.6, 48.5], [306, 42.5, 56, 46.5, 51]]) // 210 列以下比衣服往外往前多留一點，前傾時才不會插進胸口
const LG = range(0, 1, .125).map(u => table([...range(62, 114, 7.5).map(r => { const a = lerp(ang(lerp(20, 36.4, smooth(62, 100, r)), r) - 360, 82, u), q = P(a, r, lerp(2.6, 4.8, smooth(66, 100, r)) + .8 * Math.sin(Math.PI * u)).p; return [r, q[0], q[2]] }), ...[136, 160, 185, 210, 235, 265, 306].map(r => { const [x0, z0, x1, z1] = LF(r), o = 1.6 * Math.sin(Math.PI * u); return [r, lerp(x0, x1, u) + o, lerp(z0, z1, u) + o * .6] })]))
const lk0 = (u, r) => { const f = clamp(u) * 8, i = Math.min(7, Math.floor(f)), a = LG[i](r), c = LG[i + 1](r); return [lerp(a[0], c[0], f - i), Y(r), lerp(a[1], c[1], f - i)] }
const lkw = (u, r) => { const p = lk0(u, r), w = smooth(120, 200, r); return [p[0] + 1.3 * w * Math.sin(r * .032 + u * 2), p[1], p[2] + 2 * w * Math.sin(r * .026 + 1 + u * 1.5)] }
const lk = (u, r, up = 0) => { const p = lkw(u, r), n0 = unit(cross(add(lk0(Math.min(1, u + .06), r), lk0(Math.max(0, u - .06), r), -1), add(lk0(u, r + 1), lk0(u, r - 1), -1))), s = n0[0] + n0[2] * .3 < 0 ? -1 : 1, n = n0.map(v => v * s), q = add(p, n, up); return { p: [-q[0], q[1], q[2]], n: [-n[0], n[1], n[2]] } }
const JL = [118, 146, 176, 206, 236, 266, 300], LC = [.1, .5, .9].map((u, i) => { CHAINS.push({ name: 'lockA' + i, stiff: 90, limit: .22, pts: JL.map(r => lk(u, r).p) }); return { name: 'lockA' + i, at: u, J: JL } }), LT = [[0, 236], [.12, 262], [.25, 280], [.4, 250], [.55, 270], [.7, 232], [.85, 214], [1, 186]]

// ---- 顏色和貼圖（畫法在 panel.js）
const SETS = {
  hair: { top: '#2f3b72', mid: '#2c396e', low: '#272d58', tip: '#2d4286', dark: '#1b2048', line: '#121533', lite: '#5068ac', shell: '#242c5a', glowBase: '#3c62b6', hi: ['#3f78d8', '#3f7fd0', '#5fb0ea', '#8bcff5', '#7fcbf4'], fade: [[0, 'rgba(80,70,138,0)'], [.45, 'rgba(88,76,142,.55)'], [.78, 'rgba(148,114,162,.86)'], [1, 'rgba(222,180,190,.98)']] },
  // 後面的長髮：由上到下一整段長漸層，中間沒有分界
  long: { top: '#2f3b72', mid: '#2c396e', low: '#272d58', tip: '#2d4286', dark: '#191e46', line: '#141838', lite: '#5470ba', shell: '#242c5a', glowBase: '#3c62b6', hi: ['#3f78d8', '#3f7fd0', '#5fb0ea', '#8bcff5', '#7fcbf4'], ramp: [[50, '#2f3b72'], [80, '#313e78'], [130, '#2c376d'], [200, '#293264'], [280, '#2a376c'], [330, '#334a8a'], [380, '#4169b2'], [440, '#62a0e0']] },
  back: null,
  inner: { top: '#2a68b4', mid: '#4595dd', low: '#5fb1f0', tip: '#82cbf8', dark: '#3a88d2', line: '#2f78c0', lite: '#b4e2fd', ramp: [[50, '#2465ad'], [100, '#2f7ac4'], [125, '#4090da'], [150, '#50a5ea'], [200, '#62b8f4'], [290, '#74c6f8'], [440, '#a2e0fc']] },
}
SETS.back = { ...SETS.long, line: '#1b2150', dark: '#1d2350', glowBase: '#3d4d90', hi: ['#3f78d8', '#3f7fd0', '#5f80c8', '#86a8e2', '#7fcbf4'] }
const HBV = { W: 2048, x: 0, y: 2048, w: 2048, h: 1536, rows: 3, H: 3584 }
const kit = hairKit({ HB: HBV, SETS,
  // 高光：前額一條較連續的弧（筆觸密、短），往兩側變小變淡；後腦一排寬而淡，中間最寬
  hiRow: a => HIB(a),
  glow: { h: 9.6, blob: [2.5, 11], cut: .18, band: 7, step: 1.3, fill: .8, even: .75, groups: [] /* 高光改由下面的 shine 畫 */ },
  // 後面三塊亮面、中間夾著暗面
  zone: a => { const g = (c, w) => Math.exp(-(((a - c) / w) ** 2)); return .2 * (g(130, 23) + g(197, 27) + g(256, 20)) - .24 * (g(103, 16) + g(163, 20) + g(229, 18) + g(282, 14)) } }), { strip, halo, pack, uvAt, panel, STRIPS } = kit
// 後面外層的貼圖：放在整張圖的右半邊（左半邊跟原本一模一樣）。INK 是它自己的顏色：硬邊、暗部偏靛藍
const HW = 2048, GAP = 16, IW = HW - GAP, INKC = '#1a2152', LG0 = [[50, '#29336a'], [66, '#2c386f'], [88, '#2c396e'], [112, '#28336a'], [150, '#252f66'], [215, '#26316a'], [285, '#2a3a74'], [335, '#334a8a'], [382, '#4169b2'], [440, '#62a0e0']]
const inkSets = {
  wide: { rowRamp: LG0, lite: '#364c88', s1: '#1e2858', s2: '#1f285e', s3: '#1c2559', ink: INKC, gl1: '#4068b4', gl2: '#7cb6ea', rim: '#4068b4' },
  top: { rowRamp: LG0, lite: '#3a508e', s1: '#1e2858', s2: '#1f285e', s3: '#1c2559', ink: INKC, gl1: '#4068b4', gl2: '#7cb6ea', rim: '#4068b4' },
  over: { rowRamp: [[50, '#29336a'], [66, '#2c386f'], [92, '#2d3b70'], [130, '#2a386d'], [210, '#2a3870'], [330, '#33498a']], lite: '#415a9c', s1: '#212a5d', s2: '#1f285e', s3: '#1c2559', ink: INKC, gl1: '#4068b4', gl2: '#86c0ee', rim: '#4068b4' },
  bang: { rowRamp: [[50, '#2f3b72'], [66, '#2f3b72'], [84, '#2c396e'], [108, '#2c396e']], lite: '#37477f', s1: '#212a5c', s2: '#1f285a', s3: '#1b2150', ink: '#1b2150', gl1: '#4068b4', gl2: '#7cb6ea', rim: '#4068b4' },
  low: { rowRamp: [[50, '#20285a'], [200, '#212a5e'], [300, '#263369'], [350, '#2c437e'], [440, '#4c80c4']], lite: '#28336a', s1: '#1d2555', s2: '#1a214e', s3: '#1a214e', ink: '#1a214e', gl1: '#2c3870', gl2: '#2c3870', rim: '#2c3870' },
  ice: { rowRamp: [[50, '#2465ad'], [100, '#2f7ac4'], [125, '#4090da'], [150, '#50a5ea'], [200, '#62b8f4'], [290, '#74c6f8'], [440, '#a2e0fc']], lite: '#8fd2fa', s1: '#4a9fe2', s2: '#3a88d2', s3: '#2f78c0', ink: '#2f78c0', gl1: '#8fd2fa', gl2: '#8fd2fa', rim: '#8fd2fa' },
}
function HIB(a) { const w = ((a + 540) % 360 + 360) % 360 - 180, d = Math.abs(w); return d < 95 ? 81 - 7.5 * smooth(0, 1, Math.abs(w + 9) / 60) + 2 * smooth(58, 95, d) : 75.5 + 9 * smooth(100, 182, d) + .6 * Math.sin(a * .11 + 1) }
const BAMP = arcAmp({ at: 183, wide: 18, fade: 26, spots: [[112, 26, .5], [146, 14, .4], [236, 20, .7], [262, 12, .4]] })
const ink = inkKit({ SIZE: 0, W: IW, H: HBV.H, SETS: inkSets, hiRow: HIB, hiAmp: arcAmp({ at: 183, wide: 18, fade: 26, spots: [[112, 26, .5], [146, 14, .4], [236, 20, .7], [262, 12, .4]] }) })
export const HB = { W: HW * 2, H: HBV.H }
export const paintHair = x => { kit.paintHair(x); x.save(); x.translate(HW + GAP, 0); ink.paintHair(x); fadeBang(x); shine(x, 'ink'); x.restore(); shine(x, 'kit'); x.clearRect(HW, 0, GAP, HBV.H); x.drawImage(x.canvas, HW - 2, 0, 1, 2048, HW - 1, 0, GAP - 1, 2048) } // 衣服那塊的右緣往外延伸，縮小取樣時才不會沾到旁邊的頭髮（胸前接縫會多一條直線）
export const fitPaint = b => { kit.fitPaint(b); for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4] *= .5 }


const PANELS = [], INKP = [], BANGS = [], SHINE = []
// 瀏海往下透出膚色（跟原本同一組顏色）
const fadeBang = x => { for (const [k, tip] of BANGS) { const s = ink.STRIPS[k], V = r => s.y + 2 + clamp(s.sOf(r)[0] / s.S) * (s.h - 4), f = x.createLinearGradient(0, V(tip - 17), 0, V(tip + 1)); for (const [t, c] of SETS.hair.fade) f.addColorStop(t, c); x.fillStyle = f; x.fillRect(s.x, V(tip - 17), s.w, s.y + s.h - V(tip - 17)) } }
// ---- 高光：一條順著頭形的弧，一欄一欄畫。上緣俐落、下緣慢慢淡掉；在髮束的縫自然斷開，每一段的厚薄、高低都不同，段的兩端是圓的
const hexc = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), tint = (a, b, t) => hexc(a).map((v, i) => Math.round(lerp(v, hexc(b)[i], clamp(t))))
const LOOK = { // 角度 → [厚度（列）, 濃度, 顏色]；厚度照立繪：中間是瀏海高度的 7.5%，兩側 4～6%
  front: A => { const d = Math.abs(A + 5), e = 1 - smooth(20, 62, d), q = .5 * (1 - smooth(7, 15, Math.abs(Math.abs(A) - 82))); return e > q ? [5.2 * lerp(.42, 1, e), .97 * smooth(0, .4, e), tint('#4a7cc8', '#97dcfa', .2 + .9 * e)] : [3 * lerp(.5, 1, q * 2), q, tint('#4a7cc8', '#97dcfa', .1)] },
  back: A => { const e = BAMP(A); return [6 * lerp(.36, 1, e), .82 * smooth(.08, .6, e), tint('#4068b4', '#7cb6ea', e)] } }
function shine(x, kind) { for (const o of SHINE) { if (o.kind !== kind) continue; const T = kind === 'ink' ? ink.STRIPS[o.tile] : STRIPS[o.tile], P0 = kind === 'ink' ? 5 : 4, IWD = T.w - P0 * 2, front = o.look === 'front', seed = o.seed
  const row = u => { if (kind === 'ink') return T.ring ? T.ring(u) : null; const f = clamp(u) * 12, i = Math.min(11, Math.floor(f)); return lerp(T.halo[i][1], T.halo[i + 1][1], f - i) }
  const Yp = (u, d) => { const c = row(u); return kind === 'ink' ? T.y + 2 + (c + d) / T.S * (T.h - 4) : (1 - uvAt(o.tile, 0, c + d)[1]) * HBV.H }
  const angOf = u => { const a = lerp(o.a[0], o.a[1], u); return front ? a : ((a % 360) + 360) % 360 }, wide = Math.abs(o.a[1] - o.a[0]) * .77, segs = []
  { let c = 0, j = 0; const WS = front ? [9, 13, 11] : [13, 9, 17]; let left = wide; const L = []; while (left > .5) { let w = WS[Math.floor(H1(seed, j + 1) * WS.length)] * lerp(.8, 1.2, H1(seed, j + 40)); if (left - w < 1.8) w = left; L.push(w); left -= w; j++ } L.forEach((w, i) => { segs.push({ a: c, z: c + w, k: front ? lerp(.88, 1.12, H1(seed, i + 7)) : lerp(.62, 1.25, H1(seed, i + 7)), dy: (H1(seed, i + 13) - .5) * (front ? 1 : 2), tl: (H1(seed, i + 19) - .5) * (front ? .3 : .6), sp: H1(seed, i + 31) > .45 ? 1 : 0, p: 6.3 * H1(seed, i + 23), al: lerp(front ? .94 : .7, 1, H1(seed, i + 29)) }); c += w }) }
  x.save(); x.filter = 'none'; const X0 = T.x + P0
  for (let i = 0; i < IWD; i++) { const u = (i + .5) / IWD, v = u * wide, g = segs.find(q => v >= q.a && v < q.z), c = row(u); if (!g || c == null) continue; const A = angOf(u), [h0, a0, C] = LOOK[o.look](A); if (a0 < .03) continue
    const w = g.z - g.a, gap = front ? .16 : .12, e = Math.min(v - g.a, g.z - v) - gap; if (e <= 0) continue; const m = (v - g.a) / w * 2 - 1, cap = clamp(e / .5) ** .5, spike = (front ? 1.3 : 1) * Math.exp(-(g.sp ? v - g.a : g.z - v) / .38), n = Math.sin(v * .8 + g.p) + .5 * Math.sin(v * 1.9 + g.p * 2), bow = Math.sqrt(1 - .82 * m * m), H = h0 * g.k * (1 + g.tl * m) * (w > 3 ? lerp(front ? .5 : .3, 1, bow) : .8) * lerp(.8, 1, cap) * (o.k ?? 1), sag = w > 3 ? .1 * w * (front ? .55 : 1) * (.4 - m * m) * .5 : 0, up = H * (.46 + .02 * n + spike * .3) - sag, dn = H * (.54 + .06 * n + spike * .15) + sag, y0 = Yp(u, g.dy - up), y1 = Yp(u, g.dy + dn), al = a0 * g.al * lerp(.75, 1, cap) * (o.al ?? 1), f = x.createLinearGradient(0, y0 - .8, 0, y1), hi = C.map(q => Math.round(lerp(q, 255, front ? .2 * Math.exp(-(((A + 4) / 16) ** 2)) : 0))), col = (q, k) => `rgba(${q[0]},${q[1]},${q[2]},${al * k})`, t0 = clamp(1.6 / Math.max(2, y1 - y0))
    f.addColorStop(0, col(C, 0)); f.addColorStop(t0, col(C, .92)); f.addColorStop(Math.max(t0, .5), col(hi, 1)); f.addColorStop(Math.max(t0, .7), col(C, .85)); f.addColorStop(1, col(C, 0)); x.fillStyle = f; x.fillRect(X0 + i, y0 - 1, 1, y1 - y0 + 1.5) }
  x.restore() } }
// 頭頂的分線：線在她的左前方，兩側各鼓起一道，中間是一條凹縫
const PARTA = 15, crown = (a, r) => { const d = ((a - PARTA + 540) % 360) - 180, k = Math.exp(-(((r - 58) / 7.5) ** 2)); return k * (1.2 * Math.exp(-(((Math.abs(d) - 40) / 36) ** 2)) - .9 * Math.exp(-((d / 13) ** 2))) }
// 髮旋：越靠近中心轉得越多，髮束是彎著出來的，不是一格一格直直放射
const swirl = r => 46 * Math.exp(-(r - 51.5) / 6.5), onHead = (a, r, out) => P(a + swirl(r), r, out + crown(a + swirl(r), r))

// 內層冰藍的貼圖四條，輪流用
const IN = [0, 1, 2, 3].map(i => strip(118, { set: 'inner', seed: 60 + i }))
const BK = strip(24, { set: 'dark', seed: 77 })
// ---- 瀏海：齊的，五片寬窄不同；縫裡透出一點額頭
// ---- 頭頂的小髮旋：三撮短髮從髮旋前面拱起來、往後翻
{ const onTop = (x, z, up) => { let a = 51.6, e = 90; for (let i = 0; i < 22; i++) { const m = (a + e) / 2; if (level([x, Y(m), z]) > 1) a = m; else e = m } const p = [x, Y(a), z], n = normal(p); return { p: add(p, n, up), n } }
  ;[[[2, 10], [-9, 8], [-19, -5], 2, 3.8], [[1, 9], [9, 8], [15, -1], 1.4, 3], [[-1, 8], [-3, -2], [-8, -19], 1.2, 3.5]].forEach(([A, B, D, h, w], i) => { const mid = t => [0, 1].map(k => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * B[k] + t * t * D[k]), T = r => clamp((r - 75) / 50, 0, 1.02)
    PANELS.push({ tile: strip(60, { set: 'back', a0: null, seed: 90 + i, nl: 0, calm: .3, tone: [[.45, 80, 116, .4, .45]] }), r0: 75, b0: 75, at: (x, r) => { const t = T(r), p = mid(t), q = mid(t + .02), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = x * w * lerp(.7, 1, smooth(0, .4, t)); return onTop(p[0] + (q[1] - p[1]) / l * k, p[1] - (q[0] - p[0]) / l * k, h * Math.sin(Math.PI * Math.min(1, t * .96)) ** .8 - 1.1 * (1 - smooth(0, .2, t)) - .5 * smooth(.6, 1, t)) }, rs: 96, n1: 4, n2: 7, fingers: [[1, 125, 0]], lift: .4, bulge: .6, th: .7, nX: 4, line: .4, sharp: .7, skin: () => [['head', 1]] }) }) }
// ---- 她的左邊：從分線往耳後梳的三大片
{ const E0 = [[50, 16.5], [70, 16.5], [78, 19], [84, 24], [94, 38], [103, 56], [109, 76], [112.5, 94], [117, 106], [124, 113], [150, 118]], E1 = [[50, 104], [84, 104], [100, 107], [120, 114], [150, 120]], a = (c, r) => lerp(across(E0, r), across(E1, r), c)
  cutUp(0, 1, [.75, 1.15, 1]).forEach(([c0, c1], i) => PANELS.push({ tile: strip(210, { set: 'side', a0: lerp(17, 104, c0), a1: lerp(17, 104, c1), seed: 10 + i }), at: (x, r) => onHead(a(lerp(c0, c1, (x + 1) / 2), r), r, .5 + 1.6 * smooth(66, 90, r) - 1.6 * smooth(112, 126, r)),
    fingers: [[1.4, [120, 123, 125][i], 0], [1, [116, 119, 121][i], 0]] /* 太長會從耳後穿出來，正面看是耳環旁一條懸空的黑線 */, rs: 106, n1: 8, n2: 7, lift: [.7, .25, 0][i], bulge: 1.1, th: 1.1, nX: 8, b0: 50, skin: () => [['head', 1]] })) }
{ const E0 = [[50, 16.5], [70, 16.5], [78, 19], [84, 24], [94, 38], [103, 56], [109, 76], [112.5, 94], [117, 106], [124, 113], [150, 118]], E1 = [[50, 104], [84, 104], [100, 107], [120, 114], [150, 120]]
  PANELS.push({ tile: BK, r0: 78, at: (x, r) => onHead(lerp(across(E0, r) + 1.6, across(E1, r), (x + 1) / 2), r, .15 + 1.5 * smooth(66, 90, r) - 1.6 * smooth(112, 126, r)), fingers: [[1, 118, 0, 0, .02]], blunt: .02, rs: 104, n1: 5, n2: 5, lift: 0, bulge: .3, th: .2, nX: 9, over: 0, line: 0, b0: 200, skin: () => [['head', 1]] }) }
// ---- 後面的長髮：外層深藍九片、內層冰藍七片。每一片一串骨頭；上半段照角度在相鄰兩串之間內插，分開以後只跟自己那一串
const arc = a => Math.sin(clamp((a - 100) / 184) * Math.PI), CC = [], CI = [], chainAt = (am, tip, k, C) => { const J = [114, 146, 182, 222, ...[1, 2, 3, 4].map(q => lerp(222, tip - 14, q / 4))], c = { name: 'ahogepony' /* 名字要 ahoge 開頭：遊戲才不會讓相鄰幾束互拉（互拉加上袖子的碰撞會來回跳） */ + (CC.length + CI.length), at: am, J }; CHAINS.push({ name: c.name, stiff: 60, limit: .3, pts: J.map(r => cur(am, r, k).p) }); C.push(c); return c }
const long = (a0, a1, i, C, o) => { const am = (a0 + a1) / 2, ah = (a1 - a0) / 2, tip = lerp(...o.tip, arc(am)) + 16 * (H1(i, 1) - .5), c = chainAt(am, tip, o.k, C), wav = 3 * (H1(i, 5) - .5)
  return { c, am, tip, at: (x, r) => { const A = am + x * ah + wav * Math.sin((r - 150) * .02) * smooth(200, 330, r); if (r <= 86) return onHead(A, r, 1.2 + 2.6 * smooth(225, 262, A) * smooth(62, 100, r)); const q = cur(A, r, o.k, crown(A, r), o.pk, r < 255 ? A : am), f = smooth(270, 440, r) ** 1.4; return { p: [q.p[0] * (1 + .26 * f), q.p[1], q.p[2] - 4 * f], n: q.n } },
    skin: (x, r) => rowSkin(trunk(), lerp(am + x * ah, am, smooth(...TIPS, r)), r) } }
// 內外兩層都只跟這幾串主幹走，照角度平滑內插：相鄰兩片同一條邊的權重一樣，甩起來還是一整片；TIPS 兩列之間才慢慢變成各片只跟自己的中線，髮尾分開
const TIPS = [150, 420], trunk = () => [0, 2, 4, 6, 8].map(i => CC[i])
const FG = [[1], [1], [1], [1], [1]]
const ICE = ink.strip({ pal: 'ice', rows: [50, 440], wide: 26, lock: 7, mixW: 1, root: 0, den: 4, seed: 8 })
{ const cuts = [...cutUp(101, 180, [2.1, .75, 2.5, .95]), ...cutUp(180, 284, [1.9, .8, 2.7, .85, 2.3])], o = { k: 1, pk: 1, tip: [386, 426] }
  // [分開的列, 浮起, 每一指 [寬, 髮尾加減, 往旁邊]]，雙數是寬的主束，單數是壓在縫上的窄束
  const S = [[236, .1, [[1, -58, -.25], [1.7, 0, -.45]]], [188, 1.6, [[1, -78, -.6]]], [252, 0, [[1.8, 8, -.3], [1, -48, -.05]]], [206, 1.8, [[1, -30, .7]]], [246, .1, [[1, -54, 0], [1.7, 6, .35]]], [178, 1.7, [[1, -84, -.6]]], [240, 0, [[1.6, 10, .05], [.8, -62, .3], [1.3, -14, .6]]], [200, 1.8, [[1, -40, .9]]], [228, .1, [[1.6, 0, .45], [1, -66, .25]]]]
  cuts.forEach(([a0, a1], i) => { const L = long(a0, a1, i, CC, o), thin = i % 2, [rs, lift, F] = S[i], am = L.am, ah = (a1 - a0) / 2
    INKP.push({ ...L, thin, edge: i === 0 || i === 1 || i === 8, at: (x, r) => L.at((thin ? x * 1.35 : x * 1.05) + (thin ? 1.1 : .16) * Math.sin(r * .021 + i * 2.1) * smooth(110, 220, r), r), skin: (x, r) => L.skin(thin ? x * 1.35 : x * 1.05, r), back: ICE, rs, n1: thin ? 13 : 15, n2: thin ? 15 : 14, lift, bulge: thin ? 1.5 : 1.8, th: 2.2, over: 0, nX: thin ? 5 : 9, line: thin ? .6 : .62, pw: 1.5, sharp: .8, fingers: F.map(([w, t, d]) => [w, L.tip + t, d]),
      tile: ink.strip({ pal: thin ? 'top' : 'wide', seed: 20 + i, lock: thin ? 60 : 17, mixW: 1, flow: .8, fine: .35, wob: .3, lineK: 1.05, root: i ? 7 : 0, den: 5.2, hl: 'block', seg: 8, join: .92, shineL: 10, shineSoft: .9, calm: 1e-6, shade: i ? .85 : .25, edge: 0, glow: thin ? null : { rows: [120, 330], n: 2, w: 9, c: '#3a4c90', al: .4, soft: 2.4 } }) }); SHINE.push({ kind: 'ink', tile: ink.STRIPS.length - 1, a: [a0, a1], look: 'back', seed: 400 + i }) })
  // 墊在下面的暗層
  const T = ink.strip({ pal: 'low', seed: 50, lock: 12, mixW: 1, root: 0, shine: 0, den: 3 })
  cutUp(104, 281, [1, 1, 1.1, 1, 1]).forEach(([a0, a1], i) => { const am = (a0 + a1) / 2, ah = (a1 - a0) / 2, tip = [352, 372, 366, 376, 350][i], q = { am, at: (x, r) => { const A = am + x * ah, c = cur(A, r, .97, -.9, 1, r < 255 ? A : am), f = smooth(270, 440, r) ** 1.4; return { p: [c.p[0] * (1 + .2 * f), c.p[1], c.p[2] - 3 * f], n: c.n } } }
    INKP.push({ at: q.at, r0: 96, rs: 262, n1: 9, n2: 9, back: ICE, tile: T, lift: 0, bulge: .6, th: 1, over: .06, nX: 6, line: 0, pw: 1.4, sharp: .8, fingers: [[1, tip - 18, 0], [1.2, tip, am < 181 ? -.2 : .2]], skin: (x, r) => rowSkin(trunk(), lerp(am + x * ah, am, smooth(...TIPS, r)), r) }) })
  // 疊在外面的長短束：[髮根角度, 垂到哪個角度, 髮尾列, 半寬（度）, 浮起, 尾巴往外翹, 貼圖]
  const TL = ['a', 'b', 'c'].map((_, i) => ink.strip({ pal: 'over', seed: 60 + i, lock: [60, 11, 60][i], mixW: 1, root: 0, den: 5.4, fine: .3, lineK: 1, edge: 0, hl: 'block', seg: 8, join: .92, shineL: 10, shineSoft: .9, calm: 1e-6, shade: .6 }))
  for (const [a0, a1, tip, w, up, kick, k] of [[119, 118, 252, 4.6, 2.8, 9, 0], [132, 126, 338, 2.2, 3, 8, 2], [154, 144, 262, 7, 3, 5, 1], [178, 176, 322, 2, 3.4, 6, 2], [187, 197, 262, 8, 3, 5, 1], [217, 225, 278, 6, 3.1, 6, 0], [239, 243, 346, 2.2, 3.2, 8, 2], [264, 260, 274, 5.6, 2.8, 10, 1]]) {
    const A = r => lerp(a0, a1, smooth(60, 200, r)) + 2.6 * Math.sin(r * .03 + a0) * smooth(90, 200, r), rs = lerp(96, tip, .34), am = a1, C0 = r => 2.6 * smooth(225, 262, A(r)) * smooth(62, 100, r)
    INKP.push({ edge: a0 < 140 || a0 > 255, at: (x, r) => { const a = A(r) + x * w * lerp(1, .62, smooth(110, 230, r)), u = lerp(.25, up * .6, smooth(56, 120, r)) + kick * smooth(rs, tip, r) ** 2.4; return r <= 86 ? onHead(a, r, 1.2 + C0(r) + u) : cur(a, r, 1, crown(a, r) + u, 1, r < 255 ? a : am) },
      back: ICE, rs, n1: 6, n2: 13, lift: .1, bulge: 1.2, th: 1.4, over: 0, nX: 4, line: .7, l0: 96, pw: 1.5, sharp: .95, fingers: [[1, tip, a1 < 181 ? -.25 : .25]], tile: (TL.used ??= {})[k] ? (TL.used[k]++, ink.strip({ ...ink.STRIPS[TL[k]], seed: 70 + a0 })) : (TL.used[k] = 1, TL[k]), skin: (x, r) => rowSkin(trunk(), A(r) + x * w * .6, r) }); SHINE.push({ kind: 'ink', tile: INKP[INKP.length - 1].tile, a: [A(80) - w, A(80) + w], look: 'back', seed: 500 + a0 }) } }
// ---- 瀏海：齊的，照立繪分七束、寬窄交錯。[分界的角度, 縫在髮尾多寬, 縫往上開幾列]；分界上下兩片各讓一半，縫裡露出額頭
{ const xOf = (a, r) => { const s = Math.sin(a * RAD); return Math.sign(s) * Math.abs(s) ** (2 / N) * vol(r)[0] }
  const E = [[-68, 0, 1], [-37, 1.1, 11], [-22, 1.6, 23], [-15.5, .5, 4], [-6.5, .4, 3], [-1.5, .75, 6.5], [9.7, 2.3, 25], [16.5, 0, 1]], LIFT = [.2, .4, .05, .3, .12, .35, 0], DY = [.1, -.15, .3, -.15, .35, -.1, -.6]
  for (let i = 0; i < 7; i++) { const [a0, gl, dl] = E[i], [a1, gr, dr] = E[i + 1], am = (a0 + a1) / 2, ah = (a1 - a0) / 2, tipAt = x => across(BANG, xOf(clamp(am + x * ah, -44, 13), 108) * .92), tip = (tipAt(1) + tipAt(-1)) / 2 + DY[i], sl = (tipAt(1) - tipAt(-1)) / 2, hw = (xOf(a1, 106) - xOf(a0, 106)) / 2
    const open = (r, d) => clamp((r - (tip - d)) / d) ** 1.6, sq = (x, r) => x > 0 ? x * (1 - gr / 2 / hw * open(r, dr)) : x * (1 - gl / 2 / hw * open(r, dl)), tile = ink.strip({ pal: 'bang', seed: 130 + i, lock: [15, 60, 60, 60, 60, 60, 60][i], mixW: 1, flow: .5, wob: .3, fine: 1, lineK: .9, root: 0, den: 8, shine: 0, shade: [.5, .2, .4, .2, .4, .2, .5][i], lit: .5, edge: .2 })
    INKP.push({ bang: 1, hem: tip, minor: i % 2, tile, at: (x, r, t) => { const q = onHead(am + sq(x, r) * ah, Math.min(r, 126), .4 + 1.5 * smooth(80, 100, r) + (t > .99 ? .7 * (1 - Math.abs(x) ** 2.6) - .55 * Math.abs(x) ** 6 - .15 : 0) /* 髮尾最後一圈的厚度會突然歸零，背面會翻到前面變成小三角：把弧度補回來 */); return { p: [q.p[0], Y(r) + (r < 126 ? q.p[1] - Y(r) : 0), q.p[2]], n: q.n } },
      fingers: [[1, tip, 0, sl]], rs: 84, n1: 5, n2: 11, square: 1e-6, pw: 14, sharp: .3, lift: LIFT[i], bulge: .75, th: .9, over: 0, nX: ah > 6 ? 8 : 5, b0: 50, line: .8, skin: (x, r) => nearHead(rowSkin(BC, xOf(am + x * ah, Math.min(r, 116)), r)) })
    BANGS.push([tile, tip]); SHINE.push({ kind: 'ink', tile, a: [a0, a1], look: 'front', seed: 200 + i }) } }
{ const o = { k: .9, pk: .8, tip: [418, 440], rs: 290 }; [...cutUp(106, 180, [1, 1.3, .9]), ...cutUp(180, 280, [1.2, 1, 1.3, 1])].forEach(([a0, a1], i) => { const L = long(a0, a1, i + 20, CI, o), F = FG[(i + 2) % 5]; PANELS.push({ ...L, r0: 100, tile: IN[i % 4], rs: o.rs, n1: 13, n2: 11, lift: -2.6, bulge: .9, th: 1.6, over: .12, nX: 6, line: .8, sharp: .62, inner: true, fingers: F.map((w, k) => [w, L.tip - (k ? 20 + 18 * H1(i, k + 2) : 0), (L.am < 181 ? -1 : 1) * lerp(.15, .6, H1(i, k + 9))]) }) }) }
// 臉旁兩束從頭上接到垂下來的地方有折角：沿著髮流前後各取幾點平均，路線就順了
const flowOn = at => (u, r) => { const w = 24 * smooth(84, 112, r) * smooth(190, 150, r); if (w < .5) return at(u, r); let p = [0, 0, 0], n = [0, 0, 0], s = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-((k / 2.4) ** 2)), q = at(u, r + k / 4 * w); s += g; p = add(p, q.p, g); n = add(n, q.n, g) } return { p: [p[0] / s, Y(r), p[2] / s], n: unit(n) } }
// ---- 她右邊臉旁的長鬢：三片，從頭頂一路連下來，蓋在瀏海和後髮的接縫上
{ const lkAt = (u, r) => { if (r >= 113) return lk(u, r); const R = Math.max(62, r), a = lerp(ang(lerp(20, 36.4, smooth(62, 100, R)), R) - 360, 82, u); return P(-a + swirl(r), r, (lerp(2.6, 4.8, smooth(66, 100, R)) + .8 * Math.sin(Math.PI * clamp(u))) * smooth(54, 98, r) + crown(-a + swirl(r), r)) }
  const lkS = flowOn(lkAt)
  cutUp(-.02, 1.02, [.9, 1.3, 1]).forEach(([u0, u1], i) => PANELS.push({ tile: strip(120, { set: 'lock', pal: 'long', nape: 0, nl: 1, a0: -58 - 9 * i, a1: -67 - 9 * i, seed: 40 + i }), back: IN[(i + 1) % 4], b0: 50, at: (x, r) => lkS(lerp(u0, u1, (x + 1) / 2), r), rs: [156, 166, 150][i], fingers: [[[1, 300, .35]], [[1, 316, -.3]], [[1, 258, -.35]]][i], n1: 10, n2: 15, sharp: 1.2, lift: [.5, 1.1, .3][i], bulge: 1, th: 1.3, nX: 7, line: 1, skin: (x, r) => rowSkin(LC, lerp(u0, u1, (x + 1) / 2), r) })) }
// ---- 她左邊臉旁的鬢髮：從髮夾底下出來、耳朵前面垂到胸前，兩片。跟右邊的長鬢同一個面，左右對調
const JD = [118, 146, 176, 206, 236, 262], LD = [.6, .9].map((u, i) => { CHAINS.push({ name: 'lockD' + i, stiff: 90, limit: .22, pts: JD.map(r => { const q = lk(u, r).p; return [-q[0], q[1], q[2]] }) }); return { name: 'lockD' + i, at: u, J: JD } })
{ const at = (u, r) => { if (r >= 113) { const q = lk(u, r); return { p: [-q.p[0], q.p[1], q.p[2]], n: [-q.n[0], q.n[1], q.n[2]] } } const R = Math.max(62, r), a = lerp(ang(lerp(20, 36.4, smooth(62, 100, R)), R) - 360, 82, u); return P(a + swirl(r), r, (lerp(2.6, 4.8, smooth(66, 100, R)) + .8 * Math.sin(Math.PI * clamp(u))) * smooth(54, 98, r) + crown(a + swirl(r), r)) }
  const atS = flowOn((u, r) => { const q = at(u, r); return { p: [q.p[0], q.p[1], q.p[2] + 8.5 * u * u * Math.exp(-(((r - 146) / 26) ** 2)) /* 耳朵高度不要往後凸出一個角 */], n: q.n } })
  cutUp(.52, .98, [1.35, 1]).forEach(([u0, u1], i) => PANELS.push({ tile: strip(110, { set: 'lock', pal: 'long', nape: 0, nl: 1, a0: 62 + 10 * i, a1: 72 + 9 * i, seed: 50 + i }), back: IN[(i + 2) % 4], b0: 50, at: (x, r) => atS(lerp(u0, u1, (x + 1) / 2), r), rs: [150, 142][i], fingers: [[[1, 262, -.35]], [[1, 212, .3]]][i], n1: 10, n2: 14, sharp: 1.2, lift: [.6, .1][i], bulge: .9, th: 1.2, nX: 7, line: [1, .3][i], skin: (x, r) => rowSkin(LD, lerp(u0, u1, (x + 1) / 2), r) })) }
// ---- 細的：她左邊從耳後垂到肩前的兩條冰藍、耳前碎髮、右邊飄出來的幾根
const FINE = [], fine = (name, Q, w, bones, set) => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1, J = range(.25, 1, .75 / bones), C = { name, at: 0, J }; CHAINS.push({ name, stiff: 90, limit: .22, pts: J.map(j => { const [x, r, z] = T(j * m); return [x, Y(r), z] }) }); FINE.push({ T, m, w, set, skin: t => rowSkin([C, { ...C, at: 1 }], 0, t) }) }
// 飄在外面的幾根細髮，打破直筒的輪廓
;[[262, 330, 5], [246, 372, 4], [112, 340, 5], [128, 380, 4]].forEach(([a, tip, up], i) => fine('ahogewisp' + i, range(0, 7, 1).map(k => { const r = lerp(104, tip, k / 7), q = cur(a + 2 * Math.sin(k), r, 1, 1 + (up + 4) * Math.sin(k / 7 * 2.4)).p; return [q[0], r, q[2]] }), 1.4, 5, 'hair'))
FINE.length = 1; { const f = FINE[0], T = f.T, END = 238; f.T = i => T(i * (END - 104) / (330 - 104)); f.skin = t => rowSkin(trunk(), 262, lerp(104, END, t)) } /* 只畫到袖領上緣，再往下會穿過袖子 */ // 只留她右肩旁那一束；骨頭都留著
halo(PANELS)
for (const o of PANELS) { const T = STRIPS[o.tile]; if ((T.set === 'side' || T.set === 'lock') && T.halo) { const a = T.halo[0][2], z = T.halo[12][2], m = Math.round((a + z) / 720) * 360; if (!SHINE.some(q => q.kind === 'kit' && q.tile === o.tile)) SHINE.push({ kind: 'kit', tile: o.tile, a: [a - m, z - m], look: 'front', seed: 300 + o.tile, al: T.set === 'lock' ? .7 : 1 }) } }
export const hairChains = () => CHAINS
export function hair(b) {
  const n0 = b.p.length / 3, ux = (o, u) => { const t = ink.STRIPS[o.tile]; return (u * IW - t.x - 5) / (t.w - 10) * 2 - 1 }; pack(); ink.fit(INKP); b.tag('hair'); shell(b); for (const o of PANELS) { const q = b.p.length / 3; panel(b, { ...o, line: (o.line ?? 1) * 1.35 }); if (STRIPS[o.tile].set === 'side') for (let i = q; i < b.p.length / 3; i++) b.a[i * 4 + 3] *= lerp(.22, 1, smooth(56, 68, b.a[i * 4 + 1])) } const n1 = b.p.length / 3; for (const o of INKP) { const q = b.p.length / 3; ink.panel(b, { ...o, line: (o.line ?? 1) * 1.35 }); for (let i = q; i < b.p.length / 3; i++) b.a[i * 4 + 3] *= o.bang ? smooth(54, 62, b.a[i * 4 + 1]) * lerp(o.minor ? .15 : .5, 1, smooth(72, 88, b.a[i * 4 + 1])) * smooth(o.hem - 1, o.hem - 8, b.a[i * 4 + 1]) : o.edge ? smooth(60, 78, b.a[i * 4 + 1]) : smooth(54, 66, b.a[i * 4 + 1]) * lerp(o.thin ? .3 : lerp(1, .12, smooth(.55, .9, Math.abs(ux(o, b.b[i * 4])))), 1, smooth(105, 150, b.a[i * 4 + 1])) /* 最旁邊的幾片，頭頂那段的描邊後面沒有頭髮擋著，會浮起來變成一條細白縫：這段不描 */ }
  for (let i = n0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4] = i < n1 ? b.b[i * 4] * .5 : (HW + GAP + b.b[i * 4] * IW) / (HW * 2) // 左半邊原本的、右半邊後面外層的
  for (const { T, m, w, set, skin } of FINE) b.strand({ id: .2, mat: set, side: .4, line: .5, nA: 7, calm: .9, skin: q => q.skin, more: (q, i, n) => [i / n, .4], pts: range(0, m, m / 30).map(i => { const [x, r, z] = T(i), t = i / m, k = .012 + .988 * (1 - t ** 1.6) ** .9; return { p: [x, Y(r), z], n: unit([.5, .1, .85]), row: r, w: w * (.35 + .65 * smooth(0, .2, t)) * k, th: .55 * Math.sqrt(k), skin: skin(t) } }) })
  // 髮夾：三根交叉的銀色細條
  b.tag('clip')
  for (const [x0, r0, x1, r1, w] of [[19, 107, 35, 92, 1.3], [22, 109.4, 37.5, 95.4, 1.6], [26.4, 110.6, 39.5, 99, 1.2], [23, 99, 33, 108.6, 1]]) { const g0 = b.p.length / 3; b.strand({ id: 0, mat: 'silver', nA: 8, line: .8, calm: .1, skin: () => [['head', 1]], pts: range(0, 1, .0625).map(t => { const x = 31.6 + (lerp(x0, x1, t) - 28.6) * .68, r = 97.5 + (lerp(r0, r1, t) - 102) * .68, { p, n } = P(ang(x, r), r, 5.6 + .5 * Math.sin(Math.PI * t)), k = 1 - Math.abs(2 * t - 1) ** 1.3; return { p, n, row: 90, w: w * .74 * k + .07, th: .7 * k + .05 } }) }); for (let i = g0; i < b.p.length / 3; i++) { const k = [1.25, 1.12, .86, .56, .42, .5, .8, 1.15][(i - g0) % 8]; for (let q = 0; q < 3; q++) b.c[i * 3 + q] = Math.min(1, b.c[i * 3 + q] * k) } }
  // 小耳環
  const STUD = studAt(head, CHIN)
  b.tag('ear')
  b.loft({ ts: range(0, 1, .0625), nA: 7, bands: [[-1, 'metal']], skin: () => [['head', 1]], line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2 + .5 * Math.cos(c); return [STUD[0] + .5 * Math.sin(c), STUD[1] - 1.6 + R * Math.cos(a), STUD[2] + R * Math.sin(a)] } })
}
// 底層：貼著頭皮的一片深色，只負責把縫補起來
function shell(b) {
  const cols = range(0, 360, 7.5), n = 14, O = cols.map(a => range(0, n, 1).map(i => { const h = across(HEM, a) - 1.5 - 15 * Math.exp(-(((a - 100) / 17) ** 2)) - 13 * Math.exp(-(((a - 280) / 24) ** 2)) - 14 * Math.exp(-(((a - 255) / 13) ** 2)) /* 她左耳上方、右邊瀏海尾端往上收，才不會露出一塊黑 */, r = lerp(51.8, h, (i / n) ** 1.2), { p, n: nn } = P(a, r, -.7), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 200), [['head', 1]]); b.n.splice(id * 3, 3, ...nn); return id }))
  // 髮旋：一小片蓋住中心
  { const c0 = P(0, 51.5, 0).p, id = (a, k) => { const q = P(a, 53.2, 1.15 + crown(a, 53.2)).p, p = k ? q : [0, Y(51.5) + 1.25, c0[2] * 0 - 1], i = b.vert(p, 'paint', [53, -3, 0], uvAt(STRIPS.findIndex(s => s.set === 'back'), 0, 52), [['head', 1]]); b.n.splice(i * 3, 3, 0, 1, 0); return i }, c = id(0, 0), R = range(0, 345, 15).map(a => id(a, 1)); R.forEach((q, i) => b.ix.push(c, q, R[(i + 1) % R.length])) }
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) b.ix.push(O[j][i], O[j][i + 1], O[j + 1][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1])
}
