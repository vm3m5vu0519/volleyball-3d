import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { inkKit, arcAmp, nearHead, H1, cutUp } from './ink.js'
import { VOL, HEMS, TUCK, studAt } from './onhead.js'
import { head, CHIN } from './head.js'
import { SIZE } from './paint.js'
// 嵐的頭髮（2026-12-28 新頭骨版）：頭帶、往上梳的一層、瀏海、兩側長鬢、薄荷綠髮尾的高馬尾。畫法用共用的 ink.js，用法看 kit/頭髮用法.md
const vol = table(VOL.tied.map(([r, w, f, b]) => [r, w + 1.2 * smooth(54, 74, r), f + .8 * smooth(54, 74, r), b + .6 * smooth(54, 74, r) - 2 * smooth(104, 118, r) * smooth(140, 128, r)]))
const N = 2.1, RAD = Math.PI / 180
// 後頸的頭髮往內收、貼著脖子，不會像一頂碗懸在外面
const tuck = (row, c) => 1 - .45 * smooth(100, 137, row) * smooth(.05, .75, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
// 耳朵後面的髮際往外墊一點，後腦的皮膚才不會從頭髮裡露出來
const puffy = () => 0
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 80], [20, 81], [40, 87], [58, 97], [67, 102], [74, 104], [80, 103.6], [86, 105.6], [92, 110.6], [98, 115.5], [104, 119], [114, 126.5], [124, 133], [134, 138], [146, 141.5], [150, 143], [180, 144], [214, 141.5], [226, 138], [236, 133], [246, 126.5], [256, 119], [261, 113.5], [266, 107], [271, 104], [279, 104.6], [286, 105.6], [293, 103], [302, 97], [320, 87], [340, 81], [360, 80]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [0, Y(55), -32], TD = [0, .74, -.673] // 馬尾綁的位置（頭頂偏後）和方向（往後上方斜）
const CHAINS = []
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }

// 瀏海：[往她左邊的距離, 髮尾在第幾列]，照立繪量的。中間最長、她的左邊斜開露出額頭，兩端接到臉旁的頭髮底下
const BANG = [[-37, 128], [-34, 120], [-30, 113], [-26, 109], [-22, 108], [-17, 109], [-12, 111.5], [-7, 115.5], [-2.5, 119], [0, 118], [3, 112], [6.5, 103], [10, 94.5], [12.5, 89], [14.5, 84.5], [16.5, 84.5], [19, 91], [22.5, 100], [26, 110], [30, 120], [34, 129], [37, 133]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -38, 38), Math.min(r, 116)), Math.min(r, 124), lerp(-1.2, 1.3, smooth(84, 104, r)) + up * smooth(85, 96, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-32, -22, -12, -2, 10, 22, 33].map((x, i) => { const h = across(BANG, x), J = [h - 24, h - 12, h]; const c = { name: 'fringe' + i, at: x, J }; CHAINS.push({ name: c.name, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(80, r)).p) }); return c })
// 長鬢的面：u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, .6, 60.5], [1, 8, 64], [2, 16, 69.5], [3, 23, 77], [4, 26, 85], [5, 27.8, 94], [6, 26.8, 104], [7, 25.6, 114]]), EX = table([[0, 14, 59], [1, 46, 58], [2, 70, 64], [3, 84, 74], [4, 90, 85], [5, 92, 95], [6, 91, 105], [7, 87, 114]])
const INL = table([[8, 23, 129, 22], [9, 21.6, 145, 26.5], [10, 23.6, 161, 32.5], [11, 26.5, 181, 39], [12, 29, 210, 44]]), EXL = table([[8, 38.6, 128, 6], [9, 38, 144, 11], [10, 37.6, 161, 22], [11, 36, 181, 33], [12, 35, 208, 41]])
const GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 7) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); return P(a, r, lerp(-1.4, 5.2 - 1.6 * smooth(.7, 1, u), smooth(-1.6, 2.4, t)) + bow * .8 * smooth(0, 1.5, t)).p }
    const k = Math.max(8, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); const sw = smooth(7.5, 9, k) * Math.sin((k - 7.5) * 1.75); return [q[0] + 3 * bow + .8 * sw, Y(q[1]), q[2] + 3 * bow - 3.4 * sw] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const sideR = (s, u, r, up = 0) => { const q = sideR0(s, u, r, up); q.p[2] -= 4.6 * smooth(.7, 0, u) * smooth(88, 108, r) * smooth(148, 126, r) + 6.4 * smooth(.8, .05, u) * smooth(92, 118, r) * smooth(156, 130, r); return q } // 靠臉的那一邊往後收，側面才看得到眼尾
const sideR0 = (s, u, r, up) => { const t = RT(r)[0]; if (u >= 0 && u <= 1) return sideAt(s, u, t, up); const e = u < 0 ? 0 : 1, a = sideAt(s, e, t, up), c = sideAt(s, e ? .92 : .08, t, up); return { p: add(a.p, add(a.p, c.p, -1), Math.abs(u - e) / .08), n: a.n } }
// 馬尾的中線 [長度比例, 列, 深]、粗細 [半寬, 半厚]
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
const SPINE = soft(table([[0, 62, -27], [.05, 43, -40], [.10, 35, -48], [.16, 34, -57], [.23, 46, -67], [.32, 80, -74], [.44, 130, -83], [.58, 190, -104], [.72, 254, -130], [.86, 324, -148], [1, 392, -156]]), 24), GIRTH = soft(table([[0, 7.2, 6.6], [.035, 8, 7.4], [.08, 18, 14.5], [.13, 27, 18], [.2, 33, 20], [.32, 39, 23], [.46, 54, 28], [.64, 80, 36], [.82, 100, 43], [1, 108, 46]]), 6)
const pony = (t, a, k) => { const [r, z] = SPINE(t), [r2, z2] = SPINE(Math.min(1, t + .01)), [r1, z1] = SPINE(Math.max(0, t - .01)), d = unit([0, r1 - r2, z2 - z1]), out = [0, d[2], -d[1]], [w, h0] = GIRTH(t), c = Math.cos(a), s = Math.sin(a), h = c > 0 ? h0 * (1 - .62 * smooth(.02, .1, t) * smooth(.42, .22, t)) : h0 /* 拱起的內側壓薄，髮束才不會折在一起 */, n = unit([s * h, out[1] * c * w, out[2] * c * w]); return { p: [s * w * k + 9 * smooth(.08, 1, t), Y(r) + out[1] * c * h * k, z + out[2] * c * h * k], n } }
// 髮圈上面翹起來的幾根短髮圈
const LOOPS = [[-1, 19, 12, 10, .75], [-1, 13, 6, 5, .6], [1, 16, 9, 12, .7]].map(([x, far, h, back, w]) => range(0, 1, 1 / 18).map(t => { const a = Math.PI * (t - .5); return { p: [x * (6 + far * Math.cos(a)), TIE[1] + 4 + h * (1 + Math.sin(a)), TIE[2] - 2 - back * t], n: [0, 0, 1], w: w * (.5 + .5 * clamp(Math.sin(Math.PI * t)) ** .6), th: .4, row: 45 } }))

// ---- 顏色（從立繪和轉身圖量）。髮尾的薄荷綠寫在照列數的漸層裡；綠色那一段的陰影和線另外用一組綠的，用 mix 換過去
const GL = { gl1: '#555468', gl2: '#83829b', rim: '#5f5e74' }, DK = { lite: '#494856', s1: '#292833', s2: '#1f1e28', s3: '#15141c', ink: '#101016', ...GL }, MT = { lite: '#a6f3da', s1: '#58b498', s2: '#439a80', s3: '#2f7864', ink: '#276655', gl1: '#a6f3da', gl2: '#d6fff0', rim: '#a6f3da' }
const MD = { ...MT, lite: '#4a8073', s1: '#2e4f4b', s2: '#263f3e', s3: '#1d3231', ink: '#182a29' } // 黑到綠中間那一段用的線和陰影
const LR = [[50, '#3c3b47'], [84, '#3b3a46'], [128, '#363542'], [140, '#3d4a50'], [152, '#4a7a72'], [165, '#64b69c'], [184, '#7bd9bd'], [222, '#93ecd2']], TR = [[50, '#3f3e4b'], [110, '#3a3945'], [256, '#33323e'], [294, '#384a4e'], [322, '#4a8073'], [348, '#62b89d'], [382, '#7ddcc0'], [440, '#9af0d8']]
const SETS = {
  hair: { ...DK, rowRamp: [[50, '#3c3b47'], [84, '#3b3a46'], [96, '#393844'], [104, '#3d3a45'], [111, '#514750'], [119, '#7d6668']] },
  cheek: { ...DK, rowRamp: [[50, '#3c3b47'], [84, '#3b3a46'], [128, '#363542'], [146, '#33363f'], [160, '#3a4c50']] },
  cap: { ...DK, rowRamp: [[50, '#33323d'], [64, '#3a3945'], [96, '#3a3945'], [128, '#302f3a']] },
  lock: { ...DK, rowRamp: LR }, lockM: { ...MT, rowRamp: LR }, lockT: { ...MD, rowRamp: LR }, pony: { ...DK, rowRamp: TR }, ponyM: { ...MT, rowRamp: TR }, ponyT: { ...MD, rowRamp: TR },
  deep: { ...DK, lite: '#2e2d38', s1: '#201f29', s2: '#1a1922', rowRamp: [[50, '#2b2a35'], [262, '#272630'], [304, '#2c4043'], [346, '#3f7a6a'], [390, '#54a58c'], [440, '#68bfa5']] }, deepM: { ...MT, lite: '#6cc4aa', s1: '#3a7a69', s2: '#2f6a5a', rowRamp: [[50, '#2b2a35'], [262, '#272630'], [304, '#2c4043'], [346, '#3f7a6a'], [390, '#54a58c'], [440, '#68bfa5']] }, deepT: { ...MD, s1: '#26403d', s2: '#1f3432', rowRamp: [[50, '#2b2a35'], [262, '#272630'], [304, '#2c4043'], [346, '#3f7a6a'], [390, '#54a58c'], [440, '#68bfa5']] },
  dark: { s2: '#272630' }, ponyIn: { s2: '#23222c' },
}
const PS = [-8, 2, 10]; PS.forEach((d, k) => { for (const q of ['', 'M', 'T']) SETS['pony' + k + q] = { ...SETS['pony' + q], rowRamp: TR.map(([r, c]) => [r < 200 || r > 430 ? r : r + d, c]) } })
const kit = inkKit({ SIZE, W: 4096, H: 3584, SETS, hiAmp: arcAmp({ at: -8, wide: 11, fade: 26, spots: [[52, 17, 1], [74, 11, .8], [308, 17, 1], [286, 11, .8], [103, 15, 1], [257, 15, 1], [138, 15, .85], [222, 15, .85]] }), hiRow: a => { const d = Math.abs(((a + 540) % 360) - 180); return d < 40 ? 97 - 1.5 * smooth(0, 30, d) : d < 86 ? 74 + .3 * (d - 40) : lerp(64, 80, smooth(92, 145, d)) } }), { strip, fit, uvAt, panel } = kit
export const { HB, paintHair, fitPaint } = kit
const BK = strip({ pal: 'dark', flat: 1 }), BKP = strip({ pal: 'ponyIn', flat: 1 }), HD = () => [['head', 1]]
const FR = { pal: 'hair', lock: 8.5, mixW: 1, flow: .9, fine: .3, short: 1, root: 0, den: 10, shineL: 11, tooth: 1.9, shineSoft: .9, arcTop: .5, calm: .85 }, CP_ = { pal: 'cap', lock: 11, mixW: 1, flow: .8, fine: .5, shade: .85, lineK: .9, glow: { rows: [60, 118], n: 2, w: 5, c: '#4f4e5f', al: .6, soft: 1.8 }, root: 9, den: 7, shineL: 16, tooth: 2.4, arcTop: .8, shineSoft: .25, calm: 1 }
const mint = (k, r, r2) => [{ pal: k + 'T', rows: [r, 1e4], len: 16 }, { pal: k + 'M', rows: [r2, 1e4], len: 22 }], LK_ = { pal: 'lock', lock: 11.5, mixW: 1, flow: .8, fine: .5, lit: 0, shade: .9, lineK: .9, root: 8, den: 7.5, shineL: 17, tooth: 2.8, arcTop: .9, shineSoft: .25, calm: 1, glow: [{ rows: [60, 132], n: 3, w: 5, c: '#545366', al: .6, soft: 1.8 }, { rows: [168, 215], n: 2, w: 3, c: '#a6f3da', al: .5, soft: 1.2 }], mix: mint('lock', 140, 170) }, PN = { pal: 'pony', lock: 25, mixW: 1, flow: .9, fine: .3, lit: 0, shade: .6, root: 12, den: 4.4, noRing: 1, shineAt: .13, shineL: 18, tooth: 3, hiVar: .7, skipK: .3, calm: .8, lineK: .85, glow: [{ rows: [120, 288], n: 2, w: 8, c: '#4d4c5b', al: .45, soft: 2.4 }, { rows: [316, 428], n: 4, w: 9, c: '#a6f3da', al: .56, soft: 2.8 }], mix: mint('pony', 282, 350) }, DEEP = strip({ ...PN, pal: 'deep', mix: mint('deep', 294, 374), shine: 0, glow: null, den: 3, seed: 220 })
const PANELS = [], shiftPony = k => ({ pal: 'pony' + k, mix: mint('pony' + k, 282 + PS[k], 350 + PS[k]) })

// ---- 往上梳的一層：每片從綁馬尾的地方順著頭往髮際線走。列 51.5＝髮圈、128＝髮際線
const C0 = [0, Y(92), -2], dirOf = p => unit(add(p, C0, -1)), FROM = dirOf([0, Y(55), -32]), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
const capAt = (a, r, out) => { const h = hem(((a % 360) + 360) % 360), t = (r - 51.5) / 76.5, p = cast(unit(mixv(FROM, dirOf(P(a, h).p), t))), n = normal(p); return { p: add(p, n, puffy(Math.atan2(p[0], p[2]) / RAD, FLOOR - p[1]) * (1 - smooth(118, 134, r)) + out + 5 * smooth(63, 51.5, r) ** 1.4 - 1 * smooth(120, 136, r) * smooth(95, 130, Math.abs(((a + 900) % 360) - 180))), n } }
cutUp(-28, 332, [1.1, .6, 1.5, .7, 1.3, 1.9, .6, 1.5, .7, 1.7, .6, 1.3, 1]).forEach(([a0, a1], i) => { const am = (a0 + a1) / 2, ah = (a1 - a0) / 2, back = Math.abs(((am + 360) % 360) - 180) < 76
  PANELS.push({ nohalo: 1, tile: strip({ ...CP_, seed: 101 + i }), back: BK, at: (x, r) => capAt(am + x * ah, r, .9), b0: 66, rs: back || i === 4 || i === 10 ? 112 : 120, n1: 5, n2: back || i === 4 || i === 10 ? 5 : 1, lift: [.2, 0, .5, .1, .3, .6, 0][i % 7], bulge: 1, th: 1.2, over: .05, nX: 8, line: .9, skin: HD,
    ...(i === 5 || i === 9 ? { rs: 124, n1: 7, n2: 8, nX: 22, sharp: .95, pw: 1.4, fingers: i === 5 ? [[1.7, 130, .03], [.7, 135.5, .1], [1.9, 130.5, .04], [.6, 137, .12], [1.5, 131, .04], [1.2, 133, .06]] : [[1.2, 133, -.06], [1.5, 131, -.04], [.6, 136.5, -.12], [1.9, 130.5, -.04], [.7, 135, -.1], [1.7, 130, -.03]] } : { fingers: [[1, i === 4 || i === 10 ? 125 : 128.6, 0]], blunt: .01, square: .04 }) }) })

// ---- 瀏海：根部藏在頭帶底下，主要的一片往中間收、最長的地方在兩眼中間；她的左邊斜開露出額頭
const EDGE = [[70, 13], [84, 12], [90, 11], [97, 7.5], [104, 4], [112, 0], [126, -3]], L0 = [[70, 13.5], [84, 14.5], [91, 18.5], [100, 23], [110, 26.5], [120, 28], [134, 29]]
const fr = (X, r) => { const q = bangAt(X, r); return { p: q.p, n: q.n } }
{ const xa = (u, r) => lerp(lerp(-34, -33.5, smooth(72, 98, r)) /* 根部在頭帶底下，收進來才不會從旁邊的頭髮冒出來 */, across(EDGE, r), u + .07 * Math.sin(Math.PI * u) * smooth(84, 118, r)), F = [[[1, 111, .3]], [[.7, 106.5, .35], [1.5, 112, .5]], [[.5, 111.5, .7], [2, 119, .45]], [[1, 115, -.35]]]
  cutUp(0, 1, [.7, 1.5, 1.8, .7]).forEach(([u0, u1], i) => { const um = (u0 + u1) / 2, uh = (u1 - u0) / 2
    PANELS.push({ tile: strip({ ...FR, seed: 3 + i }), back: BK, vb: true, halo: 1, at: (x, r) => fr(xa(um + x * uh, r), r), r0: 72, rs: [101, 99, 100, 97][i], n1: 7, n2: 10, sharp: [.9, .9, .85, .9][i],
      fingers: F[i], lift: [.1, .8, 1.5, .4][i], bulge: 1.2, th: 1.5, over: .2, nX: 12, line: 1.2, l0: 74, skin: (x, r) => nearHead(rowSkin(BC, clamp(xa(um + x * uh, Math.min(r, 116)), -37, 37), r)) }) }) }
cutUp(0, 1, [1.2, .8]).forEach(([u0, u1], i) => { const xb = (u, r) => lerp(across(L0, r), lerp(34, 34.5, smooth(72, 98, r)), u), um = (u0 + u1) / 2, uh = (u1 - u0) / 2
  PANELS.push({ tile: strip({ ...FR, seed: 12 + i }), back: BK, vb: true, halo: 1, at: (x, r) => { const X = xb(um + x * uh, r), q = fr(X, r); q.p[2] -= 5 * smooth(23, 29, X) * smooth(94, 110, r); return q }, r0: 72, rs: 100, n1: 5, n2: 9, fingers: [[[1, 112, .6]], [[1, 106, -.1]]][i] /* 太長會從側髮穿出一小片黑的 */, lift: [.9, .1][i], bulge: 1.2, th: 1.4, over: .02, nX: 8, line: 1.2, skin: (x, r) => nearHead(rowSkin(BC, clamp(xb(um + x * uh, Math.min(r, 116)), -37, 37), r)) }) })

// ---- 兩側長鬢：從頭頂中分往兩側撥，蓋過頭帶，順著臉頰垂到胸口。靠臉那一片在下巴旁收尖往內勾
const RT = table([[51.5, 0], [60, 1], [66, 2], [74, 3], [83.5, 4], [93.5, 5], [103.8, 6], [114, 7], [128.5, 8], [144.5, 9], [161, 10], [181, 11], [209, 12], [225, 12.4]])
const CS = {}
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = CS[S] = [.08, .36, .64, .92].map((u, i) => { const J = [120, 135, 150, 166, 182, 198, 212]; CHAINS.push({ name: 'lock' + S + i, stiff: 90, limit: .42, pts: J.map(r => sideR(s, u, r).p) }); return { name: 'lock' + S + i, at: u, J } })
  const CK = (() => { const J = [112, 122, 133, 144, 154], c = { name: 'cheek' + S + '0', at: 0, J }; CHAINS.push({ name: c.name, stiff: 150, limit: .24, pts: J.map(r => sideR(s, .08 - .25 * smooth(118, 152, r), r).p) }); return [c, { ...c, at: 1 }] })()
  cutUp(0, 1, s > 0 ? [1.1, 1.8, 1.4] : [1.2, 1.6, 1.5]).forEach(([u0, u1], i) => { const um = (u0 + u1) / 2, uh = (u1 - u0) / 2, bend = r => i ? 0 : -.5 * smooth(120, 154, r) ** 1.3
    PANELS.push({ tile: strip({ ...LK_, ...(i ? {} : { pal: 'cheek', mix: null, glow: { rows: [60, 128], n: 2, w: 5, c: '#545366', al: .55, soft: 1.8 } }), seed: (s > 0 ? 30 : 40) + i }), back: BK, vb: true, at: (x, r) => sideR(s, um + x * uh + bend(r), r), rs: [118, 140, 122][i], n1: 7, n2: i ? 13 : 10,
      fingers: (s > 0 ? [[[1, 152, -.2]], [[1.7, 220, 0], [.7, 188, .2]], [[1, 194, -.15]]] : [[[1, 149, -.2]], [[.7, 184, -.1], [1.7, 217, .1]], [[1, 198, -.15]]])[i],
      lift: [2.3, 1.2, 0][i], bulge: 2, th: 2, over: .06, nX: 10, line: 1.1, ib: 60, sharp: [.75, .7, .8][i], skin: (x, r) => i ? rowSkin(C, lerp(um + x * uh, C[i === 1 ? 1 : 3].at, smooth(112, 142, r)), r) : rowSkin(CK, 0, r) /* 下巴以下一片只跟一條 */ }) }) }

// ---- 高馬尾：上面三分之一整片連著，下面分開、髮尾往外捲。貼圖列 r ＝ 51.5 ＋ 388 × 長度比例
const PQ = r => (r - 51.5) / 388, ponyAt = (a, r, k) => { const { p, n } = pony(clamp(PQ(r), 0, 1.06), a, k), s = Math.sin(n[1] * 0); return { p, n } }
let tail; const TIPS = [290, 410], CP = [], PJ = [98, ...range(150, 400, 50), 432]
const curl = (a0, x, ah, r, k, o) => { const F = (dx, q) => { const A = a0 + dx * ah + o.sw * Math.sin(PQ(q) * o.fr + o.ph) * smooth(120, 300, q); return pony(clamp(PQ(q), 0, 1), A, k) }
  const q1 = o.r1, m = F(x, r); if (r <= q1) return m
  // 髮尾順著垂下、越到尾端越往外甩，左右帶一點波浪；整片不旋轉，才不會折成碎片
  const t = clamp((r - q1) / (o.end - q1), 0, 1.04), n = F(0, q1).n, S = Math.abs(Math.sin(a0)) > .45, O = S ? [Math.sign(Math.sin(a0)), 0, o.z * .2] : [o.sg * .7, 0, n[2] * .35], amt = o.th * 26 * t ** 2.4, wv = 8.5 * Math.sin(t * 5.2 + o.ph) * smooth(0, .8, t)
  return { p: add(add(m.p, O, amt), [wv, o.th * 17 * t ** 4, 5 * Math.cos(t * 5 + o.ph) * smooth(0, .85, t)]), n: m.n } }
const Q0 = { c: 0, k: 0 }
const flick = (a0, x, ah, r, k, o, a, t, id, A = 52) => { /* A＝往旁邊掃多遠 */ const /* 整圈往同一個方向掃（照立繪），不互相交叉 */ v = A * lerp(.65, 1.2, H1(id, 62)), [w, h] = GIRTH(clamp(PQ(r), 0, 1))
  const da = t > 0 ? (v * (t ** 3.4 - .16 * Math.sin(Math.PI * t) ** 2) + 4 * Math.sin(t * 5.2 + o.ph) * smooth(0, 1, t) ** 1.5) / Math.max(70, Math.hypot(w * Math.cos(a), h * Math.sin(a))) : 0
  const B0 = a0 + x * ah + o.sw * Math.sin(PQ(r) * o.fr + o.ph) * smooth(120, 300, r), DG = ((B0 * 180 / Math.PI) % 360 + 360 + 40) % 360 - 40, /* 左側的髮尾再往前掃就會掃進臀部：靠身體的角度少掃，整圈共用同一條曲線，相鄰的束順序不變 */ B = B0 + da * (1 - 1.15 * smooth(175, 268, DG) - 1.15 * smooth(20, -40, DG)), m = pony(clamp(PQ(r), 0, 1), B, k), u = clamp((r - 280) / 145, 0, 1.05), f = 20 * u ** 2.4 + 24 * u ** 6, c = Math.cos(B)
  return { p: add(m.p, [Math.sin(B) * f, 5 * u ** 4 + 6 * u ** 7, (c < 0 ? .6 : -.4) * c * f - 14 * Math.max(0, c) * smooth(150, 330, r)] /* 靠身體那面往後收，不碰背 */), n: m.n } }
{ const TAU = Math.PI * 2, W = [1.5, .8, 1.6, .7, 1.9, .8, 1.6, .9], cut = cutUp(-.35, TAU - .35, W), FG = [[1.9, .9, 1.3], [1.5, .8], [1, 2.6], [.8, 1.4], [1.2, .8, 2.1, 1.1], [1.5, .8], [2.6, 1], [.9, 1.5]]
  cut.forEach(([a0, a1], i) => { const am = (a0 + a1) / 2, sd = Math.sin(am), o = { sw: .19 + .1 * H1(i, 3), fr: 7.5 + 1.8 * H1(i, 4), ph: am + 1.2 * H1(i, 5), r1: 262 + 44 * H1(i, 1), end: [428, 396, 412, 384, 438, 402, 420, 390][i], th: Math.abs(sd) > .6 ? lerp(.9, 1.6, H1(i, 6)) : lerp(.5, 1.2, H1(i, 6)), z: H1(i, 9) < .7 ? -1 : .8, sg: Math.abs(sd) > .3 ? Math.sign(sd) * Math.sign(Math.cos(am) || 1) : H1(i, 7) < .5 ? 1 : -1 }
    const c = { name: 'pony' + i, at: am, J: PJ, o, ah: (a1 - a0) / 2 }; CP.push(c); CHAINS.push({ name: c.name, stiff: 52, limit: .7, pts: PJ.map(r => curl(am, 0, c.ah, Math.min(r, o.end), 1, o).p) }) })
  // 內外兩圈照同一套角度內插：中段相鄰的片一起動，TIPS 兩列之間才慢慢變成每一片只跟自己的中線，只有髮尾分開
  const MAIN = CP.filter((c, i) => i % 2 === 0) /* 只跟四串主幹：相鄰的片差得少，才不會拉成膜或裂開 */, CX = [{ ...MAIN[3], at: MAIN[3].at - TAU }, ...MAIN, { ...MAIN[0], at: MAIN[0].at + TAU }, { ...MAIN[1], at: MAIN[1].at + TAU }]
  tail = (a, mid, r) => rowSkin(CX, lerp(a, mid, smooth(...TIPS, r)), r)
  CP.forEach((c, i) => { const f = FG[i], back = ((c.at - Math.PI) / RAD)
    PANELS.push({ nohalo: 1, tile: strip({ ...PN, ...shiftPony([1, 0, 2, 1, 0, 2, 0, 1][i]), ...(Math.cos(c.at) > .1 ? { shine: 0 } : {}), seed: 201 + i }), back: DEEP, at: (x, r, t = 0, q = Q0) => flick(c.at, x * (1 + .1 * smooth(190, 260, r)) /* 分開以後放寬，相鄰兩束互相疊住不露洞 */, c.ah, r, 1, c.o, c.at + q.c * c.ah, t, i * 7 + q.k), rs: 232 + 40 * H1(i, 8), n1: 14, n2: 22, pw: 3, lift: [.4, 3, 0, 2.8, .8, 3.2, 0, 2.4][i], bulge: 2.8, th: 2.4, over: .04, nX: 12, line: .9, sharp: .75,
      fingers: f.map((w, k) => [w, c.o.end + 8 - (w < 1 ? 46 : w < 1.6 ? 22 : 0) - 24 * H1(i, k + 10), .16 * (H1(i, k + 20) - .5)]), skin: (x, r) => tail(c.at + x * c.ah, c.at, r) }) })
  // 裡面一圈暗的，擋住分開以後的空隙。一片只跟一束的骨頭走（跨兩束的話，跑動時會被拉成一張膜），往旁邊錯開半格、彼此重疊，剛好墊在外層的接縫底下
  CP.forEach((c, i) => { const n = CP[(i + 1) % CP.length], am = c.at + c.ah * .8, ah = (c.ah + n.ah) * .72, o = { ...c.o, r1: c.o.r1 + 20, end: c.o.end - 14 - 16 * H1(i, 41), th: c.o.th * .8 }
    PANELS.push({ tile: DEEP, back: DEEP, at: (x, r, t = 0, q = Q0) => flick(am, x * (1 + .2 * smooth(230, 300, r)), ah, r, i % 2 ? .74 : .62, o, am + q.c * ah, t, 70 + i * 7 + q.k, 26), r0: Math.cos(am) > .1 ? 168 : 84, rs: 282, n1: 9, n2: 12, lift: 0, bulge: 1, th: 1.2, over: .05, nX: 6, line: .8, sharp: .75, pw: 2, fingers: [[1.4, o.end - 14, .1], [1.1, o.end - 30, -.1]], skin: (x, r) => tail(am + x * ah, am, r) }) }) }

// 壓在馬尾外面的長條：[角度, 半寬, 從哪一列, 到哪一列, 浮多高, 深色嗎]。角度 180 度＝背面；根部從 0 寬開始、藏在底下
;[[150, 8, 120, 376, 6, 0], [203, 17, 96, 404, 6.6, 0], [246, 11, 130, 380, 7, 0], [116, 11, 136, 392, 7, 0], [96, 3.4, 130, 410, 10, 0], [266, 3.4, 130, 402, 10, 0], [292, 15, 140, 384, 4.5, 0], [66, 15, 144, 380, 4.5, 0], [172, 6, 206, 392, 5.5, 0], [226, 6.5, 214, 384, 6.2, 0], [126, 8, 198, 402, 6, 0], [236, 8, 176, 408, 7.5, 0], [86, 17, 150, 424, 5.5, 0], [274, 17, 150, 416, 5.5, 0], [118, 2.6, 190, 420, 10, 0], [246, 2.6, 184, 414, 10, 0]].forEach(([a, h, r0, end, up, dk], i) => { const am = a * RAD, ah = h * RAD, o = { sw: .07 + .06 * H1(i, 3), fr: 6 + 1.5 * H1(i, 4), ph: am + H1(i, 5), r1: end - 96, end, th: .3 + .4 * H1(i, 6), z: -.6, sg: Math.sign(Math.sin(am)) || 1 }
  PANELS.push({ tile: strip({ ...PN, ...(dk ? { pal: 'deep', glow: null, mix: mint('deep', 294, 374) } : shiftPony([2, 0, 1, 2, 0, 1, 2, 0, 1, 1, 1, 1, 0, 2, 1, 1][i])), lock: 60, mixW: 0, root: 0, shine: 0, edge: .2, den: 2.9, seed: 240 + i }), back: DEEP, r0, l0: r0 + 22, rs: r0 + 90, n1: 12, n2: 26, bulge: 1.5, th: 1.2, lift: 0, over: 0, nX: 6, line: .6, sharp: .8, pw: 2.6, fingers: [[1, end, 0]],
    at: (x, r) => { const g = smooth(r0, r0 + 100, r), q = flick(am, x * lerp(.02, 1, g), ah, r, 1, o, am, clamp((r - end + 130) / 130), 140 + i, 40); return { p: add(q.p, q.n, lerp(-2.4, up, smooth(r0, r0 + (h < 4 ? 110 : 60), r)) + 2.6 * smooth(210, 300, r) + (h < 4 ? 9 * smooth(230, 400, r) ** 1.5 : 0)), n: q.n } }, skin: (x, r) => tail(am + x * ah, am, r) }) })
// [跟著哪一片, 往旁邊轉多少, 離開多遠, 到第幾列]
const STRAY = [], S0 = 296 // 飄絲只留在髮尾，從 S0 列才開始
export const hairChains = () => CHAINS

export function hair(b) {
  fit(PANELS); b.tag('hair'); shell(b); for (const o of PANELS) panel(b, o)
  const H = HD
  // 頭髮根部翹起來的短髮圈、馬尾外面鬆開的幾根細長髮（跟著旁邊那一片的骨頭走，不另外做骨頭）
  for (const pts of LOOPS) b.strand({ id: .1, mat: 'hair', pts, nA: 5, line: .5, calm: .6, skin: H, more: (q, i, n) => [i / n, 0] })
  for (const [i, dr, bow, end] of STRAY) { const c = CP[i], from = b.p.length / 3, m = 36; b.strand({ id: .2, mat: 'hair', side: 0, line: .5, nA: 6, calm: .7, skin: q => rowSkin([c, { ...c, at: c.at + 9 }], c.at, q.r), more: (q, k, n) => [k / n, 0], pts: range(0, 1, 1 / m).map(t => { const r = lerp(S0, end, t), q = curl(c.at + dr * t, 0, c.ah, Math.min(r, c.o.end + 8), 1, c.o), k = .012 + .988 * (1 - t ** 1.7) ** .9; return { p: add(q.p, q.n, 1.5 + bow * Math.sin(Math.PI * Math.min(1, t * 1.1)) ** 1.2), n: q.n, r, row: 200, w: .8 * smooth(0, .3, t) * k, th: .5 * Math.sqrt(k) } }) }); dye(b, from, r => smooth(284, 362, lerp(S0, end, (r - 92) / (end - 92))), m, 6, end) }
  // 髮圈
  const ring = (r, w, m, y) => b.loft({ ts: range(0, 1, .125), nA: 26, bands: [[-1, m]], skin: H, line: .8, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = r + w * Math.cos(a), h = y + w * 1.5 * Math.sin(a), q = R * .95 * Math.cos(c); return [R * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] } })
  ring(9, 1.3, 'tie', 1.6); ring(9.7, .55, 'metal', -.4); ring(9.7, .55, 'metal', 3.6)
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, pt = (c, h) => { const q = 10.5 * .95 * Math.cos(c); return [10.5 * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] }; b.strand({ id: 0, mat: 'seam', nA: 4, line: 0, skin: H, pts: range(0, 1, .2).map(t => ({ p: pt(a + .3 * t, lerp(.4, 2.8, t)), n: [Math.sin(a), -TD[2] * Math.cos(a), TD[1] * Math.cos(a)], w: .35 * Math.sin(Math.PI * lerp(.1, .9, t)) + .05, th: .15, row: 0 })) }) }
  // 頭帶：前高後低，壓在頭髮外面；有幾道細白紋
  const band = (t, u, out) => { const c = Math.cos(u * Math.PI * 2), mid = lerp(98.5, 76.5, .5 + .5 * c), h = lerp(8.6, 8, (.5 + .5 * c) ** 2), r = mid + (t - .5) * 2 * h; return P(u * 360, r, out + 1.1 * Math.sin(Math.PI * clamp(t))).p }
  const wrap = u => 3.3 + .8 * smooth(-.1, .7, Math.cos(u * 6.2832))
  b.tag('band')
  b.loft({ ts: range(0, 1, .1), nA: 96, bands: [[-1, 'orange']], skin: H, line: 1.1, point: (t, u) => band(t, u, wrap(u)) })
  for (const e of [0, 1]) b.loft({ ts: [0, 1], nA: 96, flip: e === 0, bands: [[-1, 'orange']], skin: H, line: 0, shade: () => 1, point: (t, u) => band(e, u, lerp(wrap(u), .1, t)) })
  const draw = (pts, w, mat = 'white', o = 4.75) => { const T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1; b.strand({ id: 0, mat, nA: mat === 'white' ? 4 : 3, line: 0, calm: .95, skin: H, pts: range(0, m, m / (mat === 'white' ? 12 : 2)).map(k => { const [u, v] = T(k), p = band(v, u, o); return { p, n: normal(p), w: w * Math.sin(Math.PI * lerp(.05, .95, k / m)) ** .7, th: .18, row: 0 } }) }) }
  for (const [w, ...pts] of [[.62, [-.05, .1], [-.063, .33], [-.068, .58], [-.064, .78], [-.056, .92]], [.4, [-.062, .2], [-.076, .4], [-.096, .58]], [.42, [-.058, .46], [-.046, .42], [-.031, .39]], [.42, [-.063, .62], [-.053, .74], [-.046, .9]], [.4, [-.086, .6], [-.075, .59], [-.069, .7], [-.067, .9]],
    [.5, [.064, .12], [.08, .34], [.097, .54]], [.42, [.042, .5], [.06, .51], [.082, .47]], [.34, [.042, .52], [.05, .64], [.057, .75]], [.5, [.094, .55], [.074, .7], [.058, .92]], [.52, [.108, .68], [.087, .78], [.068, .93]]]) draw(pts, w)
  for (const v of [.1, .9]) for (let k = 0; k < 64; k++) draw([[k / 64, v], [(k + .3) / 64, v], [(k + .58) / 64, v]], .2, 'orange2', wrap(k / 64) + .5)
  // 耳環
  const STUD = studAt(head, CHIN)
  b.tag('ear')
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .0625), nA: 7, mirror, bands: [[-1, 'metal']], skin: H, line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2.1 + .5 * Math.cos(c); return [STUD[0] + .5 * Math.sin(c), STUD[1] - 1.6 + R * Math.cos(a), STUD[2] + R * Math.sin(a)] } })
}
// 細髮的顏色：黑到薄荷綠
function dye(b, from, f, m, nA, end) { const A = [[0x3f, 0x3e, 0x4a], [0x22, 0x21, 0x2a]], B = [[0x86, 0xe0, 0xc4], [0x52, 0xaa, 0x92]]; for (let i = from; i < b.p.length / 3; i++) { const t = f(lerp(92, end, Math.min(1, Math.floor((i - from) / nA) / m))); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(A[0][q], B[0][q], t) / 255; b.t[i * 3 + q] = lerp(A[1][q], B[1][q], t) / 255 } } }
// 底層：貼著頭皮的一片深色，只負責把縫補起來
function shell(b) {
  const cols = range(0, 360, 7.5), n = 14, O = cols.map(a => range(0, n, 1).map(i => { const D = Math.abs(((a + 540) % 360) - 180), h = hem(a % 360) - .4 - 6 * smooth(58, 68, D) * smooth(116, 104, D) - 12 * smooth(96, 104, D) * smooth(152, 143, D), r = lerp(51.8, h, (i / n) ** 1.2), { p, n: nn } = P(a, r, -.5), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 200), [['head', 1]]); b.n.splice(id * 3, 3, ...nn); return id }))
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) b.ix.push(O[j][i], O[j][i + 1], O[j + 1][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1])
}
