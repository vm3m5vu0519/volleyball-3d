import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { inkKit, arcAmp, nearHead, H1, lockAt } from './ink.js'
import { VOL, leafOf } from './onhead.js'
import { SIZE } from './paint.js'
// 空的頭髮（2026-12-28 新頭骨版）：短髮外翹、中間一長撮、內層寶藍。畫法用共用的 ink.js，用法看 kit/頭髮用法.md
// 由裡到外：貼頭的底層 → 內層一圈寶藍 → 下層外翹 → 後腦大片 → 側髮大片 → 臉旁髮束和瀏海 → 最上面一層短的外翹
// 正面照 A 字站姿圖量；側面和背面沒有參考圖，是照正面推的
// 用（角度, v）指位置：角度 0＝正前、90＝她的左邊、180＝後面；v 從 51.5 開始往下。髮根都從頭頂前後那條分線長出來
const N = 2.1, RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const near = a => ((a + 180) % 360 + 360) % 360 - 180
// 頭皮上那層用共用的大小表；外層是照新頭骨重量的（共用的放下來那張，再加上她蓬起來的厚度）
const SCALP = table(VOL.tied.map(([r, w, f, b]) => [r, w - 2.8 * smooth(52, 57, r) * smooth(76, 60, r), f, b])), OUT = table([[51.5, 1.6, 1.6, 1.6], [52, 6.1, 6.6, 9.6], [53, 10.4, 12, 15.8], [55, 15.4, 18.6, 23.6], [58, 21.2, 26, 31.6], [62, 26.4, 32, 37.4], [68, 32.4, 38, 42.6], [76, 38, 42.6, 47.2], [86, 42.4, 44.8, 50.6], [98, 45, 45, 52.4], [110, 47, 44.2, 51], [122, 48.2, 42.4, 47.4], [134, 48.6, 40, 43.4], [146, 46.6, 37, 40.8], [160, 43.6, 34, 39], [175, 41, 31, 36]])
const ROW = v => v - .9 * (1 - smooth(51.5, 92, v)), ZC = v => 5 * (1 - smooth(51.5, 74, v)) // 髮頂比頭骨高一點、往前挪一點
const ring = (a, v, k = 0) => { const [w, f, b] = OUT(v), [x, z] = section((((a / 360) % 1) + 1) % 1, w + k, f + k, b + k, N); return [x, z + ZC(v)] }
const domeV = (x, z) => { let a = 51.5, e = 100; for (let i = 0; i < 15; i++) { const m = (a + e) / 2, [w, f, b] = OUT(m), q = z - ZC(m); if ((Math.abs(x) / w) ** N + (Math.abs(q) / (q > 0 ? f : b)) ** N > 1) a = m; else e = m } return (a + e) / 2 }
// 兩手舉高時上臂貼著頭兩側往上，兩側頭髮的下半段往後掃才不會穿過手臂。只改前後（z），正面輪廓不變
const DROP = table([[100, 0], [122, 0], [134, 0], [147, 6], [156, 10], [180, 10]])
const swept = ([x, y, z], k = 1) => { const r = FLOOR - y, w = Math.min(1, smooth(36, 54, Math.abs(x)) * smooth(116, 144, r) * k); return w ? [x, y, lerp(z, -30 + (z + 30) * .7 - DROP(r)[0], w)] : [x, y, z] }
// 分線：前端在額頭上緣，後端在頭頂後面
const PART = a => { const n = near(a), q = Math.abs(n); return [Math.sign(n) * .3 * smooth(178, 150, q) * smooth(0, 12, q), lerp(21, -16, smooth(24, 128, q))] }
// F：{ at 從哪裡開始翹, end 髮尾的 v, out 往外多遠, dip 先往下多少, up 尖端再往上勾多少, lean 往後掃幾度, e／c 翹起來的彎度（越大越集中在尾端）}；puff 靠近分線的地方鼓起多少
const where = (a, v, k = 0, F = null, push = 0, puff = 0) => { let p
  if (v < 72) { const m = smooth(51.5, 72, v) * .5 + clamp((v - 51.5) / 20.5) * .5, [x0, z0] = PART(a), [x1, z1] = ring(a, Math.max(v, 66 + (v - 51.5) * .2927), 0), x = lerp(x0, x1, m), z = lerp(z0, z1, m), dv = domeV(x, z), r = Math.hypot(x, z) || 1; p = [x + x / r * k, Y(ROW(dv)) + puff * lerp(1, .32, smooth(90, 158, Math.abs(near(a)))) * smooth(0, .2, m) * (1 - smooth(.35, 1, m)) + k * (1 - m), z + z / r * k * m] }
  else { const [x, z] = ring(a, v, k); p = [x, Y(ROW(v)), z] }
  p[2] -= push
  if (F) { const q = clamp((v - F.at) / (F.end - F.at), 0, 1.15); if (q > 0) { const o = F.out * q ** (F.e || 1.45), d = unit([Math.sin(a * RAD), 0, Math.cos(a * RAD) * .7]); p[0] += d[0] * o; p[2] += d[2] * o; p[1] = Y(ROW(F.at) + F.dip * q - F.up * q ** (F.c || 3)) } } return p }
const surf = (f, a, v) => { const p = f(a, v), da = add(f(a + 1.5, v), f(a - 1.5, v), -1), dv = add(f(a, v + .6), f(a, Math.max(51.5, v - .6)), -1), c = unit(cross(dv, da)), e = 1 - smooth(51.5, 58, v); return { p, n: unit(add(c, [0, 1, 0], 1.2 * e)) } }
// ---- 骨頭：瀏海 7 串、一圈髮尾 14 串（名字跟舊的一樣）
const CHAINS = [], HEAD = [['head', 1]]
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1, D = J[1] - J[0]; if (v < J[0] + .5 * D) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D) / (1.45 * D)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const side = a => { const q = Math.abs(near(a)); return smooth(48, 80, q) * lerp(1, .42, smooth(112, 165, q)) } // 兩側翹得多、後面少
const chain = (name, a, J, stiff, limit, f) => { CHAINS.push({ name, stiff, limit, pts: J.map(v => f(a, v)) }); return { name, at: a, J } }
const FC = range(-42, 42, 14).map((a, i) => chain('fringe' + i, a, [96, 111, 126], 190, .12, (q, v) => where(q, v, 0, null, 9 * smooth(98, 128, v))))
const BC = range(50, 310, 20).map((a, i) => chain('bob' + i, a, [116, 137, 158], 120, .3, (q, v) => swept(where(q, v, 0, { at: 116, end: 160, out: 36 * side(q), dip: 42, up: 24 * side(q) }))))
const fringeSkin = (a, v) => rowSkin(FC, clamp(near(a), -42, 42), v), wrap = a => clamp(((a % 360) + 360) % 360, 50, 310), bobSkin = (a, v) => rowSkin(BC, wrap(a), v)
const oneChain = a => 50 + 20 * Math.round((wrap(a) - 50) / 20) // 細束只跟最近的一串，跑動時才不會被拉成橫線

// ---- 顏色（從站姿圖量）
const GL = { gl1: '#4060a0', gl2: '#5c7bb0', rim: '#4060a0' }, NV0 = { lite: '#323d6b', s1: '#191c42', s2: '#121536', s3: '#0e1030', ink: '#0a0b1e', ...GL }
const SETS = {
  hair: { ...NV0, rowRamp: [[50, '#2f375d'], [62, '#2a3258'], [80, '#22274c'], [97, '#1d2246'], [108, '#312d54'], [116, '#443b62'], [122, '#36365f'], [128, '#1d2351']] },
  side: { ...NV0, rowRamp: [[50, '#2c3256'], [64, '#282f53'], [84, '#21264a'], [108, '#1c2043'], [128, '#23234a'], [150, '#322d54']] },
  back: { ...NV0, rowRamp: [[50, '#2c3256'], [64, '#282f53'], [84, '#21264a'], [112, '#1b1f41'], [140, '#1e2348'], [165, '#2c2c53']] },
  flick: { ...NV0, s1: '#15173a', ramp: [[0, '#202549'], [.4, '#21264c'], [.75, '#242b58'], [1, '#222f6d']] },
  blue: { lite: '#3f7af6', s1: '#1848bc', s2: '#11348e', s3: '#0c2468', ink: '#0a1c5c', gl1: '#5a92ff', gl2: '#8ab6ff', ramp: [[0, '#171f52'], [.2, '#173a98'], [.42, '#1d4cc0'], [.65, '#2560e2'], [1, '#3a7af4']] },
  inner: { s2: '#182150' }, blueIn: { s2: '#0f2a78' }, dark: { s2: '#121532' },
}
const RA = [[-180, .5], [-140, .56], [-90, .6], [-52, .5], [-38, .4], [-26, .66], [-15, 1], [7, 1], [18, .66], [29, .42], [44, .52], [90, .6], [140, .56], [180, .5]]
const ringAmp = a => { const d = ((a + 540) % 360 + 360) % 360 - 180; let i = 0; while (i < RA.length - 2 && RA[i + 1][0] < d) i++; const [p, q] = [RA[i], RA[i + 1]]; return lerp(p[1], q[1], smooth(p[0], q[0], d)) }
const kit = inkKit({ SIZE, W: 4096, H: 3328, SETS, hiAmp: ringAmp, hiRow: a => { const d = Math.abs(((a + 540) % 360) - 180); return 85.5 - 8.5 * smooth(0, 46, d) + 3 * smooth(90, 170, d) } }), { strip, fit, uvAt, panel } = kit
export const { HB, paintHair, fitPaint } = kit
const BK = strip({ pal: 'dark', flat: 1 }), IN = strip({ pal: 'inner', flat: 1 }), BI = strip({ pal: 'blueIn', flat: 1 })
const PANELS = [], SKINS = { f: (a, v) => nearHead(fringeSkin(a, v)), b: bobSkin }, FR = { pal: 'hair', lock: 17, mixW: 1, flow: .8, fine: 0, short: 1, root: 7, den: 10, shineL: 13, hl: 'band', shineSoft: 1 }, SD = { pal: 'side', lock: 16, mixW: 1, flow: .8, fine: 0, root: 8, den: 9, shineL: 19, hl: 'streak', shineSoft: .4, shade: 1.15 }, BA = { pal: 'back', lock: 23, mixW: 1, flow: 1, fine: .25, shade: 1.25, lit: .55, root: 8, den: 7.5, shineL: 22, hl: 'streak', shineSoft: .45, calm: .9 }
// 一片：u 0～1 對到角度，邊緣可以隨 v 變；m＝-1 左右對調；sw 往後掃多少
const cloth = (A0, A1, { F = null, k = 0, push = () => 0, m = 1, puff = 0, sw = 0, bend = 0 } = {}) => { const f = (a, v) => { const p = where(a, v, typeof k === 'function' ? k(v, a) : k, F, push(v, a), puff); return sw ? swept(p, sw) : p }; return (x, v) => { const a = lerp(A0(v), A1(v), (x + 1) / 2) + bend * Math.sin(Math.PI * clamp((v - 54) / 88)) + (F ? (F.lean || 0) * smooth(F.at - 4, F.end, v) ** 1.3 : 0), q = surf(f, a, v); return { p: [m * q.p[0], q.p[1], q.p[2]], n: [m * q.n[0], q.n[1], q.n[2]], a: m * a } } }
const put = (at, sk, o) => PANELS.push({ at, skin: (x, v) => SKINS[sk](at(x, v).a, v), sharp: .9, bulge: 1.2, th: 1.5, nX: 8, ...o })

// ---- 瀏海：中間一大束尖的，正好落在兩眼中間；右邊墊一束短的
const nearF = v => 4.4 * smooth(76, 102, v) * (1 - .85 * smooth(112, 127, v)), pushB = v => 2.6 * smooth(96, 124, v) + nearF(v), xAng = (x, v) => { let a = -88, e = 88; for (let i = 0; i < 18; i++) { const m = (a + e) / 2; where(m, v)[0] < x ? a = m : e = m } return (a + e) / 2 }
// 照立繪描左右兩條邊（[列, 離中線多遠]）：右邊那塊先鋪，左邊的大塊從上面斜斜交叉過去，尖端越過中線
const bang = (L, Q, o) => { const l = table(L), q = table(Q), f = (a, v) => where(a, v, o.up ? o.up * smooth(54, 72, v) : 0, null, pushB(v), -.3), at = (x, v) => { const a = xAng(lerp(l(v)[0], q(v)[0], (x + 1) / 2), v), p = surf(f, a, v); return { ...p, a } }; put(at, 'f', { pw: 1.7, back: IN, ...o, tile: strip({ ...FR, seed: o.seed, ...o.t }) }) }
bang([[51.5, 0], [62, -1], [72, -2.4], [84, -3.4], [97, -3], [122, -4]], [[51.5, .4], [60, 6], [68, 11.4], [78, 14], [88, 13.6], [97, 11.8], [108, 9.6], [122, 8]], { seed: 4, fingers: [[1, 120.5, .18]], rs: 95, n1: 5, n2: 12, lift: 0, line: 1.3, sharp: 1 })
bang([[51.5, -.4], [58, -5], [64, -10.6], [72, -14.6], [82, -17], [97, -17.2], [108, -15.4], [118, -10], [129, -2]], [[51.5, 0], [62, 1.6], [72, 3.2], [84, 4.6], [97, 6.2], [108, 6.6], [118, 7.6], [129, 13]], { seed: 3, up: .3, fingers: [[.7, 119, .1], [2, 127.5, .5]], rs: 104, n1: 5, n2: 16, lift: 1.3, bulge: 1.6, th: 2.2, ib: 62, nX: 12, line: 1.5, sharp: .9, pw: 2 })
// ---- 臉旁：從瀏海同一點散開，過了缺口往外讓出眼睛，髮尾往臉頰勾
const gap = s => table(s > 0 ? [[51.5, 24], [70, 22], [84, 18], [95, 15.6], [100, 18], [107, 26], [115, 34.5], [122, 36.5], [130, 34], [138, 28], [148, 24]] : [[51.5, 26], [70, 24], [84, 20], [95, 17.8], [100, 20], [107, 28], [115, 35], [122, 36.5], [130, 34], [138, 28], [148, 24]])
const hug = (v, a) => lerp(4, 12, smooth(22, 40, Math.abs(a))) * smooth(100, 130, v) * smooth(68, 48, Math.abs(a)) + .85 * nearF(v) * smooth(58, 26, Math.abs(a)) // 往臉貼近
for (const s of [1, -1]) { const g = gap(s), A = cloth(v => g(v)[0], v => lerp(g(v)[0], 60, .68), { push: hug, m: s, puff: -1, k: .2 })
  put(A, 'f', { tile: strip({ ...SD, seed: 10 + (s > 0 ? 0 : 5), inner: s > 0 ? -1 : 1 }), back: IN, fingers: s > 0 ? [[1.7, 134, -1.05], [.6, 128, -.5], [.6, 136, -.2]] : [[1.6, 135, -1], [.7, 129, -.45], [.5, 135, -.2]], rs: 101, n1: 6, n2: 14, lift: .4, th: 2, ib: 62, nX: 10, pw: 1.8, sharp: .8, line: 1.2 })
  // 最上面：從分線拱起來的前側髮，前緣一道弧線壓在瀏海和臉旁髮束上面
  const e0 = table([[51.5, 12], [56, 20], [62, 27], [70, 31], [80, 33.5], [92, 35.5], [104, 38], [116, 41], [126, 41], [136, 37], [150, 31]]), e1 = table([[51.5, 74], [104, 74], [120, 70], [136, 60], [150, 46]]), up = v => 2.4 * smooth(51.5, 56, v), B = cloth(v => e0(v)[0], v => e1(v)[0], { k: up, push: hug, m: s, puff: 1.1 })
  put(B, 'f', { tile: strip({ ...SD, seed: 12 + (s > 0 ? 0 : 5) }), back: IN, fingers: s > 0 ? [[1.5, 146, -.5], [.5, 131, -.1], [.9, 126, .3]] : [[.5, 137, -.7], [1.5, 146, -.4], [.8, 125, .3]], pw: 1.45, rs: 100, n1: 8, n2: 16, lift: .6, bulge: 1.8, th: 2.8, ib: 54, nX: 12, sharp: 1, line: 1.9 })
  // 側髮大片：壓在後腦上面，被前側髮壓住前緣
  const F = { at: 104, end: 146, out: 15, dip: 40, up: 5, lean: 12, e: 1.7 }, S = cloth(v => 62, v => 118 + 6 * smooth(70, 120, v), { F, k: v => 1.3 * smooth(51.5, 56, v), m: s, puff: 1.1, sw: 1, bend: s > 0 ? 7 : 5 })
  put(S, 'b', { tile: strip({ ...BA, pal: 'side', lock: 16, seed: 20 + (s > 0 ? 0 : 5) }), back: IN, fingers: s > 0 ? [[1, 121, .1], [1.3, 136, .18], [1.6, 149, .3]] : [[1.2, 122, .1], [1.1, 137, .15], [1.6, 148, .3]], rs: 98, n1: 9, n2: 14, lift: .4, bulge: 2, th: 2.8, ib: 51, nX: 13, pw: 1.7, sharp: .95, line: 1.9 }) }
// ---- 後腦：三大片，中間那片壓在兩邊上面，跨過正後方
for (const [i, [a0, a1, k, F]] of [[106, 162, 0, [[.55, 137, .1], [1.7, 151, .15], [.45, 140, .2]]], [200, 254, 0, [[1.5, 152, -.2], [.4, 138, -.1], [.8, 145, -.1]]], [158, 214, 1.5, [[.5, 151, -.1], [1.7, 161, .1], [.6, 147, .2]]], [141, 173, 2.2, [[.8, 146, .05], [1, 154, .05]]], [204, 222, 2.6, [[1, 150, .15]]], [178, 190, 2.7, [[1, 155, .2]]]].entries()) { const A = cloth(v => a0, v => a1, { F: { at: 116, end: 160, out: [14, 14, 14, 13, 13, 14][i], dip: 42, up: 6, e: 1.7 }, k: v => k * smooth(52, 60, v) + 1.4 * smooth(51.5, 55, v) * (1 - smooth(66, 92, v)) - 1.4 * smooth(96, 110, v) * smooth(130, 116, v), puff: 2, sw: 1, bend: [7, -8, 5, 6, -7, 5][i] })
  put(A, 'b', { tile: strip({ ...BA, seed: 30 + i }), back: IN, fingers: F, rs: 104, n1: 10, n2: 12, lift: .2, bulge: 2, th: 2.6, ib: 51, nX: 13, pw: i > 1 ? 1.45 : 1.8, sharp: i > 1 ? 1.05 : .95, line: 1.8 }) }
// ---- 一束一束外翹的細葉：沿著（角度, v）走，根部藏在大片底下（或貼在大片上面），尾端才翹。[起角, 髮尾角, 從哪裡開始, 從哪裡翹, 髮尾 v, 往外, 往下, 往上勾, 半寬, 離表面多遠, 深淺]
const LT = {}, tileL = (k, o) => LT[k] ??= strip({ pal: 'flick', lock: 60, root: 0, den: 8, noRing: 1, shine: 0, edge: .4, ...o }), leaf1 = leafOf({ lockAt, back: IN }), leaf = (Q, W, o) => PANELS.push(leaf1(Q, W, o))
const flick = ([a0, a1, v0, at, end, out, dip, up, w, k, e = 1.6, c = 3], o = {}) => { const F = { at, end, out, dip, up, e, c }, T = range(0, 1, .1), C = oneChain(lerp(a0, a1, .75)), row = t => lerp(v0, end, t)
  const Q = T.map(t => { const v = row(t), p = swept(where(lerp(a0, a1, smooth(.15, 1, t)), v, lerp(-3.4, k, k > 0 ? smooth(0, .46, t) : smooth(.05, .66, t)), F), 1.4); return [p[0], FLOOR - p[1], p[2]] })
  leaf(Q, T.map(t => k > 0 ? w * (t < .7 ? lerp(.08, 1, smooth(.26, .7, t)) : lerp(1, .1, ((t - .7) / .3) ** 1.4)) : w * (t < .58 ? lerp(.1, 1.12, smooth(0, .58, t)) : lerp(1.12, .1, ((t - .58) / .42) ** 1.5))), { tile: tileL('n' + (o.i ?? 0) % 4, { seed: 50 + (o.i ?? 0) % 4 }), hub: t => { const p = Q[Math.min(10, Math.round(t * 10))], h = smooth(.5, 1, t); return [p[0] * .45 * h, 0, lerp(-4, p[2] * .5, h)] }, skin: t => bobSkin(C, row(t)), n: 20, nX: 6, th: 1.5, bulge: 1.4, lift: .1, line: 1.2, l0: 124, sharp: .95, pw: 1.5, ...o }) }
export const FL = [
  // 上層（短、蓋在大片上）：長短錯開，側面和背面的輪廓才有階
  [106, 128, 76, 108, 141, 21, 36, 15, 8.6, 3], [250, 230, 76, 109, 144, 21, 37, 15, 8.6, 3],
  // 下層（長、從大片底下露出來）
  [96, 122, 100, 116, 160, 32, 44, 20, 7.4, -1], [122, 142, 100, 118, 164, 28, 46, 18, 8, -1.2], [234, 220, 100, 118, 166, 28, 47, 18, 8, -1.2], [264, 240, 100, 116, 159, 32, 43, 20, 7.4, -1],
]
FL.forEach((q, i) => flick(q, { i }))
// 照立繪正面描的外翹：深藍三大塊往外甩、髮尾勾起來；寶藍從它們下緣露出一大片。[點 [x, 列, z]…, 半寬…, 骨頭角度]
{ const row = v => lerp(104, 158, clamp((v - 80) / 70)), NV = [0, 1, 2].map(i => strip({ pal: 'flick', seed: 50 + i, lock: 9, fine: .3, root: 0, den: 8, noRing: 1, shine: 0 })), BB = [0, 1, 2].map(i => strip({ pal: 'blue', seed: 80 + i, lock: 9, fine: 0, root: 0, den: 8, noRing: 1, shine: 0 }))
  const one = (Q0, W, a, tile, back, o, l0 = 96, pre = 0) => { const Q = Q0.map(([x0, r, z], k0) => { const k = Math.max(0, k0 - pre), n = Q0.length - 1 - pre; const x = x0 + Math.sign(x0) * .24 * Math.max(0, Math.abs(x0) - 42), p = swept([x, Y(r + (o ? 3.5 * (k / n) ** 2 : 0)), z - (o?.thin ? 26 : o ? 15 : 30) * (k / n) ** 1.2], 1.6); const d = pre ? 0 : 1 - Math.min(1, .7 * k / n * 4); return [p[0] - Math.sign(p[0]) * 3 * d, r, p[2]] }), s = Math.sign(Q[0][0]), // 越往尾端越往後掃，側面看才是一束一束，不會像一根根朝外的管子
    r0 = 80 - 17.5 * pre, f = lockAt(Y, Q, W, r0, 150, q0 => { const q = clamp((q0 * (150 - r0) + r0 - 80) / 70), k = smooth(.12, .7, q); return [s * lerp(2, 24, k), 0, lerp(-6, -40, k)] }), C = oneChain(s > 0 ? a : 360 - a); PANELS.push({ at: f, skin: (x, v) => bobSkin(C, row(v)), tile, back, r0, rs: 92, n1: pre ? 7 : 3, n2: 14, ib: 60, lift: 0, bulge: 1.8, th: 2, over: 0, nX: 7, pw: 2.4, sharp: 1.05, line: 1.4, l0, fingers: [[1, 150, 0]], ...o }) }
  const N1 = [[[39.4, 74, -4], [46.4, 91, -3], [55, 105.5, -4], [66, 109.5, -6], [74.5, 101.5, -7]], [[42.6, 83, 2], [49.2, 103, 2], [58.5, 118, 0], [68, 121.5, -2], [74, 118, -2]], [[37, 84, -5], [45.5, 113, -7], [54, 129.5, -9], [64, 138.6, -10.5], [73.5, 137, -11], [81, 125, -11]]], N2 = [[[-40.6, 77, -4], [-47.4, 96, -3], [-54, 112, -4], [-62, 117.5, -6], [-68, 114, -7]], [[-43.8, 87, 2], [-49.6, 107, 2], [-55.5, 122, 0], [-63, 127.5, -2], [-68, 126, -2]], [[-37, 86, -5], [-46.5, 115, -7], [-53.5, 130.5, -9], [-62.5, 138.4, -10.5], [-71.5, 136, -11], [-78.5, 123.5, -11]]]
  const ROOT = [[[27.8, 61, -3.5], [40.2, 75, -4]], [[34.4, 70, 2.5], [44.4, 84, 2]]] // 每撮的 [最上面的細尖, 冒出來的地方]
  for (const L of [N1, N2]) L.forEach((Q, i) => { const m = Math.sign(Q[0][0]); i < 2 ? one([...ROOT[i].map(([x, r, z]) => [m * x, r, z]), ...Q.slice(1)], [[.1, 1.3, 4.4, 7.4, 4, .1], [.1, 1.4, 5.2, 7.8, 3.8, .1]][i], [84, 76][i], NV[i], IN, null, 100, 1) : one(Q, [.2, 5.2, 8.8, 8.4, 5.2, .1], 96, NV[i], IN) })
  for (const L of [N1, N2]) for (const [i, dr, dx, a] of [[2, 7, 1.04, 92]]) one(L[i].map(([x, r, z], k) => [x * (1 + (dx - 1) * k / 4), r + dr * k / 4, z - 3]), [.1, 1.1, 1.8, 1.8, 1.1, .1], a, NV[i], IN, { thin: 1, line: .9, th: .9, bulge: .7, nX: 4 })
  const B1 = [[[24, 116, -11], [22, 138, -13], [20.5, 152, -13], [16, 161, -12]], [[29, 114, -7], [30, 136, -8], [31.5, 149, -8], [27, 157.5, -7]], [[32, 110, -4], [37, 132, -5], [42.5, 147, -6], [40, 156.5, -6]], [[36, 106, -7], [44, 128, -9], [51, 143, -10], [56, 152.5, -10]], [[38, 104, -11], [49, 124, -13], [55.5, 137, -14], [58, 146, -14]]], B2 = [[[-24, 116, -11], [-20.5, 136, -13], [-17.5, 149, -13], [-12, 156.5, -12]], [[-29, 114, -7], [-31, 135, -8], [-32, 148, -8], [-27, 156.5, -7]], [[-32, 110, -4], [-39, 131, -5], [-46, 145, -6], [-47.5, 154, -6]], [[-36, 106, -7], [-46, 126, -9], [-54, 140, -10], [-60, 148, -10]], [[-38, 104, -11], [-50, 122, -13], [-54.5, 135, -14], [-57, 144, -14]]]
  for (const B of [B1, B2]) B.forEach((Q, i) => one(Q.map(([x, r, z], k) => [x, r + 3 + 2.4 * k / 3, z]), [[6, 9, 7, .1], [7, 11, 8, .1], [7, 12, 9, .1], [7, 12, 9.4, .1], [7, 11, 8.6, .1]][i], [58, 64, 74, 86, 98][i], BB[i % 3], BI, { line: 1.3 }, 124))
  // 她左邊深藍和寶藍中間原本靠粗外框線遮住，線拿掉以後在後面墊一片
  one([[38, 106, -12], [47, 119.5, -14], [56, 133, -15.5], [64, 142, -16]], [2, 5, 4.4, .1], 98, NV[2], IN, { line: 0, bulge: .6, th: .8 }) }
// ---- 內層寶藍：連續的一圈，下半才分開；再往裡一圈深藍，把脖子旁邊封住，正面不會透背景
const BL = [0, 1, 2].map(i => strip({ pal: 'blue', seed: 68 + i, lock: 11, vary: 1, fine: 0, root: 0, den: 6, noRing: 1, shine: 0 }))
const RB = 9; range(0, RB - 1, 1).forEach(i => { const a0 = 50 + 260 / RB * i, a1 = a0 + 260 / RB, mid = (a0 + a1) / 2, f = a => ({ at: 112, end: 172, out: 9 + 30 * side(a) + 5 * H1(i, 11), dip: 58, up: 5 + 18 * side(a), e: 2, c: 3.6 })
  const mk = (k, more) => { const g = (a, v) => { const F = f(a); return swept(where(a, v, k - 6 * smooth(92, 62, Math.abs(near(a))), { ...F, out: F.out * more }), 1.3) }; return (x, v) => { const a = lerp(a0, a1, (x + 1) / 2), q = surf(g, a, v); return { ...q, a } } }
  const h = q => 158 + 10 * H1(i, q)
  put(mk(-7, 1), 'b', { tile: BL[i % 3], back: BI, r0: 80, fingers: [[[.8, h(1) - 12, -.35], [1.3, h(2) + 1, -.1], [.7, h(3) - 6, .3]], [[1.2, h(1), -.25], [.6, h(2) - 14, .1], [1, h(3) - 4, .35]], [[.6, h(1) - 6, -.3], [.9, h(2) - 15, 0], [1.3, h(3), .2]]][i % 3], rs: 134, n1: 7, n2: 12, lift: 0, bulge: 1.8, th: 2.2, nX: 15, sharp: 1.2, line: 1.4, l0: 138 })
  put(mk(-13, .5), 'b', { tile: BI, back: BI, r0: 80, fingers: [[1, 152 + 4 * H1(i, 7), 0]], rs: 143, n1: 6, n2: 4, lift: 0, bulge: .4, th: .8, nX: 6, sharp: .5, line: .6 }) })
export const hairChains = () => CHAINS

// ---- 散出來的細髮：[點 [x, 列, z]…, 粗, 掛在哪個角度的骨頭]
const FINE = [[[[-26.5, 64, 4], [-39.6, 76, 5], [-49.5, 88, 4], [-55, 98, 2], [-56, 104, 2]], .75, 270], [[[26, 60, -8], [39, 67, -12], [50.5, 78, -16], [59, 90, -18], [62, 97, -17]], .6, 90]]
export function hair(b) {
  fit(PANELS); b.tag('hair'); shell(b); for (const o of PANELS) panel(b, o)
  for (const [K, w, a] of FINE) { const m = K.length - 1, cr = t => { const f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, g = j => K[clamp(j, 0, m)], [A, B, C, D] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2].map(k => .5 * (2 * B[k] + (C[k] - A[k]) * q + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * q * q + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * q ** 3)) }
    b.strand({ id: 0, mat: 'hair', side: 0, line: .5, nA: 5, calm: .9, skin: q => q.skin, more: (q, i, n) => [i / n, 0], pts: range(0, 1, 1 / 18).map(t => { const [x, r, z] = cr(t); return { p: [x, Y(r), z], n: unit([x, 6, z + 14]), row: r, w: w * Math.sin(Math.PI * lerp(.2, .985, t)), th: .45 * Math.sin(Math.PI * lerp(.25, .98, t)), skin: bobSkin(a, r) } }) }) }
}
// 底層：貼著頭皮的一片深色，只負責把縫補起來；外面一層、裡面反過來再一層
function shell(b) {
  const HEM = table([[0, 82], [30, 86], [50, 96], [66, 104], [84, 108], [106, 112], [140, 116], [180, 118]]), cols = range(0, 360, 7.5), n = 14
  const [O, I] = [.4, 0].map(up => cols.map(a => range(0, n, 1).map(i => { const h = HEM(Math.abs(near(a)))[0], r = lerp(51.8, h, (i / n) ** 1.2), f = (q, v) => { const [w, fr, bk] = SCALP(v), [x, z] = section((((q / 360) % 1) + 1) % 1, w + up, fr + up, bk + up, N); return [x, Y(v) + 1.9 * smooth(110, 70, Math.abs(near(q))) * (1 - smooth(51.5, 68, v)), z] }, { p, n: nn } = surf(f, a, r), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 100), HEAD); b.n.splice(id * 3, 3, ...nn.map(v => up ? v : -v)); return id })))
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) for (const [Q, k] of [[O, 0], [I, 1]]) { const [a, c, d, e] = [Q[j][i], Q[j][i + 1], Q[j + 1][i], Q[j + 1][i + 1]]; k ? b.ix.push(a, d, c, d, e, c) : b.ix.push(a, c, d, d, c, e) }
  // 分線底下墊一條，兩邊拱起來中間不會看到洞
  { const v = (x, y, z, n) => { const i = b.vert([x, y, z], 'paint', [53, -3, 0], uvAt(BK, 0, 150), HEAD); b.n.splice(i * 3, 3, ...n); return i }, R = range(-26, 24, 3).map(z => { const y = Y(ROW(domeV(0, z))) + .6; return [-1.7, 0, 1.7].map(x => v(x, y - .35 - .12 * x * x, z, unit([x * .1, 1, z * .02]))) }); for (let i = 0; i + 1 < R.length; i++) for (const k of [0, 1]) { const [a, c, d, e] = [R[i][k], R[i][k + 1], R[i + 1][k], R[i + 1][k + 1]]; b.ix.push(a, d, c, d, e, c) } }
}
