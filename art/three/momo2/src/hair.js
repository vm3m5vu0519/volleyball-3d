import { table, range, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { inkKit, arcAmp, nearHead, lockAt, cutUp, H1 } from './ink.js'
import { VOL, HEMS, TUCK, onHead, rowSkin, across, HEAD as HOLD, leafOf, unit, add, mixv, RAD } from './onhead.js'
// 小桃的頭髮（2026-12-28 第七輪，貼新頭骨）：頭頂中分、尖尾瀏海、兩側長鬢拱起來蓋到下巴、後腦從中線和髮際線往左右兩個髮圈梳、左右高高綁起的短雙馬尾
// 數字的單位是放大前的頭（fit.js 會把整顆頭連頭髮放大）
const HV = onHead({ vol: VOL.tied, tuck: TUCK, HEM: [...HEMS.tied.filter(q => q[0] < 96), [96, 111], [104, 118], [112, 127], [123, 134], [138, 138.5], [155, 139.5], [180, 137], [205, 139.5], [222, 138.5], [237, 134], [248, 127], [256, 118], [264, 111], ...HEMS.tied.filter(q => q[0] > 264)] }), { vol, ang, P, hem, level } = HV
export { vol }
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const TIE = [40.6, Y(80), -21]   // 她左邊髮圈的中心，右邊鏡射
const round = p => { const k = smooth(4, -26, p[2]); return unit([p[0] / 1764 * lerp(1, .7, k), (p[1] - Y(92)) / 1560 + .019 * k, (p[2] + 2) / (p[2] > 0 ? 1600 : 2116)]) }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
let burn = 0 // 搖擺骨的位置用同一串亂數，髮束改了骨頭也不會跟著動

// ---- 分束：每束一條路徑 [{p,n,w,th}]；bones＝幾節，tint＝[開始變綠, 全綠]（路徑長度的比例）
const LOCKS = []
function lock(name, path, { bones = 3, stiff = 120, limit = .5, line = 1.2, calm = .8, tint = null, shine = null, root = 0, nA = 10, side = .0001, parent = 'head' } = {}) {
  const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].p.map((v, k) => v - path[i - 1].p[k]))); const L = arc[arc.length - 1]
  path.forEach((q, i) => { q.t = arc[i] / L; q.row = 200 + i }); const J = range(root, 1, (1 - root) / bones)
  const where = t => { let i = 0; while (i < path.length - 2 && path[i + 1].t < t) i++; return mixv(path[i].p, path[i + 1].p, clamp((t - path[i].t) / (path[i + 1].t - path[i].t || 1))) }
  LOCKS.push({ name, path, bones, stiff, limit, line, calm, tint, shine, J, nA, side, parent, pts: J.map(where), id: .02 + .28 * rnd() })
}
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }
const taper = (t, a = .55) => { const e = clamp((1 - t) / a); return .012 + .988 * e ** .75 * (1 + .1 * Math.sin(Math.PI * clamp(e * 1.1))) }
const CHAINS = [], GL = { gl1: '#ffeaf2', gl2: '#fff4f8', rim: '#fff6fa' }, GLB = { gl1: '#ffedf3', gl2: '#fff9fb', rim: '#fef1f6' }, INK = '#8a3c5c'
// ---- 顏色：淡粉、髮尾桃粉（跟遊戲裡定案的一樣）
const SETS = {
  hair: { ramp: [[0, '#edb9cd'], [.16, '#f7d3e0'], [.42, '#fde1ea'], [.68, '#fbd8e4'], [.88, '#f8c9da'], [1, '#f2a9c3']], lite: '#fff6fa', s1: '#f1bfd2', s2: '#d98aa9', s3: '#ab567a', ink: INK, ...GLB },
  side: { ramp: [[0, '#edb9cd'], [.13, '#f7d3e0'], [.36, '#fddfe9'], [.56, '#fad3e1'], [.72, '#f5a9c4'], [.88, '#e8749e'], [1, '#d84d83']], lite: '#fff6fa', s1: '#efb4ca', s2: '#d47a9d', s3: '#a44a71', ink: INK, ...GL },
  back: { ramp: [[0, '#f8d6e2'], [.35, '#f6cbdb'], [.7, '#efb0c7'], [1, '#db86a9']], lite: '#fff1f6', s1: '#ecb0c8', s2: '#cf7c9e', s3: '#a3527a', ink: INK, ...GL },
  lock: { ramp: [[0, '#f6cedc'], [.35, '#fad9e5'], [.7, '#f2bace'], [1, '#db86a9']], lite: '#fff1f6', s1: '#ecb0c8', s2: '#cf7c9e', s3: '#a3527a', ink: INK, ...GL },
  nape: { ramp: [[0, '#dd7da2'], [.25, '#eca3bf'], [.6, '#f6c9d9'], [1, '#e79dbb']], lite: '#fbdce7', s1: '#dc8baa', s2: '#c06a8f', s3: '#994a70', ink: INK, ...GL },
  tail: { ramp: [[0, '#e79bb8'], [.08, '#f2bbcf'], [.2, '#fbdae5'], [.44, '#fad0de'], [.56, '#f4a9c3'], [.66, '#e97aa1'], [.78, '#d94f82'], [1, '#c8386f']], lite: '#fff0f6', s1: '#efa6c1', s2: '#d8739b', s3: '#b85580', ink: INK, end: '#d4487e', ...GL },
  deep: { ramp: [[0, '#e6a0bb'], [.5, '#e288aa'], [1, '#cc5686']], lite: '#eeaac2', s1: '#d67a9f', s2: '#a84673', s3: '#873459', ink: INK, gl1: '#f0a6c0', gl2: '#f6bdd1', rim: '#e48fae' },
  sweep: { ramp: [[0, '#cf7ba0'], [.08, '#e39dba'], [.26, '#f6c9d8'], [.6, '#fbdde8'], [1, '#f6cfdd']], lite: '#fff3f8', s1: '#eeb4ca', s2: '#d5829f', s3: '#a9557a', ink: INK, ...GL },
  sweepM: { ramp: [[0, '#cb769d'], [.1, '#e29bb9'], [.34, '#f5c8d8'], [.7, '#f5c9da'], [1, '#ecb6cd']], lite: '#fdebf2', s1: '#e6a9c4', s2: '#cb7a9d', s3: '#a05078', ink: INK, ...GL },
  sweepN: { ramp: [[0, '#c46c95'], [.12, '#da92b1'], [.4, '#efbccf'], [.72, '#e6a9c2'], [1, '#d891b0']], lite: '#f6d3e1', s1: '#d998b9', s2: '#bb6f99', s3: '#924b77', ink: INK, ...GL },
  burnt: { ramp: [[0, '#fbdde8'], [.3, '#f8d0de'], [.6, '#f1abc5'], [1, '#e8779f']], lite: '#fff0f6', s1: '#e79fbe', s2: '#cf7a9c', s3: '#a44a71', ink: INK, ...GL },
  wisp: { ramp: [[0, '#d592b3'], [.3, '#dd96b5'], [.65, '#ec8fb1'], [1, '#e06a96']], lite: '#f8cfde', s1: '#d683a8', s2: '#bd6590', s3: '#94466f', ink: INK, ...GL },
  part: { s2: '#cf93af' }, dark: { s2: '#c98aa6' }, slit: { s2: '#e9afc5' }, fill: { s2: '#edb5ca' }, fillS: { s2: '#f6d2df' }, crease: { s2: '#cf7c9e' }, inner: { s2: '#cf7a9c' },
}
const kit = inkKit({ SIZE: 3072, W: 4096, H: 4700, SETS, hiRow: a => { const d = Math.abs(((a + 540) % 360) - 180); return 84 - 9 * smooth(4, 60, d) }, hiAmp: arcAmp({ at: 0, wide: 11, fade: 22, spots: [[96, 12, .35], [264, 12, .35]] }) }), { strip, fit, uvAt, panel } = kit
export const { HB, fitPaint } = kit
export const paintHair = x => { kit.paintHair(x); art(x) }
// 照立繪量：後腦每邊 4～6 條主溝，粗細長短差很多、往髮圈越收越寬，快到分線就淡掉；下半是大片紫粉暗面
const ART = [], INKS = [['#e9b3c9', '#cd86a6', '#a35f80'], ['#e3a9c2', '#c57f9f', '#985678'], ['#dc9ab6', '#c57d9d', '#985678'], ['#efa3bd', '#d9799d', '#a84c74']], LTS = ['#fff5f9', '#fdeaf2', '#f6d9e5', '#fff3f8']
function art(x) { for (const { tile, ink = 0, groove = [], dim = [], lobe = [], slit = [] } of ART) { const T = kit.STRIPS[tile], X = u => T.x + 5 + u * (T.w - 10), V = r => T.y + 2 + clamp(T.sOf(r)[0] / T.S) * (T.h - 4), px = (T.h - 4) / T.S, one = r => 1 / Math.max(1.2, T.wOf(T.sOf(r)[0])[0]), [SH, DK, CORE] = INKS[ink]
  const shape = (f, r0, r1, c, al, blur, n = 36) => { const A = [], B = []; for (let i = 0; i <= n; i++) { const k = i / n, r = lerp(r0, r1, k), [a, b] = f(k, r); A.push([a, r]); B.push([b, r]) } x.filter = blur ? 'blur(' + (blur * px).toFixed(1) + 'px)' : 'none'; x.globalAlpha = al; x.fillStyle = c; x.beginPath(); for (const [u, r] of [...A, ...B.reverse()]) x.lineTo(X(u), V(r)); x.closePath(); x.fill(); x.filter = 'none'; x.globalAlpha = 1 }
  x.save(); x.beginPath(); x.rect(T.x, T.y, T.w, T.h); x.clip()
  // 大塊暗面：[哪一側, 寬 0～1, 從哪列, 到哪列, 濃度, 最寬的地方]，兩頭收尖
  for (const [e, w, r0, r1, al = 1, pk = .5] of dim) { const d = e ? -1 : 1, b = e ? 1.04 : -.04; shape(k => [b, b + d * (w + .04) * (k < pk ? smooth(0, 1, k / pk) : 1 - smooth(0, 1, (k - pk) / (1 - pk)))], r0, r1, SH, al, .35) }
  // 鼓面的亮：[中心 u, 半寬, 從哪列, 到哪列, 濃度]
  for (const [u, w, r0, r1, al = .8] of lobe) for (const [m, a] of [[1, .55], [.5, .8]]) shape(k => { const h = w * m * Math.sin(Math.PI * clamp(k)) ** .8; return [u - h, u + h * .8] }, lerp(r0, r1, (1 - m) * .3), lerp(r1, r0, (1 - m) * .3), LTS[ink], al * a, .8)
  // 溝：[u, 細的那頭在哪列, 粗的那頭在哪列, 粗的那頭半寬幾單位, 彎]。外面一層淡影、裡面深楔、最裡面一條線
  for (const [u, r0, r1, w, bend = 0] of groove) { const c = k => u + bend * Math.sin(Math.PI * k), h = (k, r) => Math.min(.3, w * (.05 + .95 * smooth(0, .8, k) ** 1.2) * one(r)); shape((k, r) => [c(k) - h(k, r) * 1.25, c(k) + h(k, r)], r0, r1, SH, 1, .25); shape((k, r) => [c(k) - h(k, r) * .62, c(k) + h(k, r) * .5], lerp(r0, r1, .12), r1, DK, 1, .14); shape((k, r) => { const q = Math.min(.1, (.08 + .3 * k) * one(r)); return [c(lerp(.2, 1, k)) - q, c(lerp(.2, 1, k)) + q] }, lerp(r0, r1, .2), r1, CORE, ink === 3 ? .35 : .9, 0) }
  // 兩頭都收尖的一道影子：[u, 從哪列, 到哪列, 半寬幾單位, 彎]
  for (const [u, r0, r1, w, bend = 0] of slit) for (const [m, c0, bl] of [[1, SH, .25], [.5, DK, .14]]) shape((k, r) => { const h = Math.min(.16, w * m * Math.sin(Math.PI * k ** 1.3) ** 1.2 * one(r)), c = u + bend * Math.sin(Math.PI * k); return [c - h, c + h * .7] }, r0, r1, c0, 1, bl)
  x.restore() } }
const PANELS = [], ARCS = [], HEADB = [['head', 1]], hold = () => HEADB, BK = strip({ pal: 'dark', flat: 1 }), IN2 = [0, 1, 2].map(() => strip({ pal: 'inner', flat: 1 })), SL = strip({ pal: 'slit', flat: 1 }), leaf1 = leafOf({ lockAt, back: IN2[0] }), rowOf = p => [p[0], FLOOR - p[1], p[2]]
const FILL = strip({ pal: 'fill', flat: 1 }), FILS = strip({ pal: 'fillS', flat: 1 }), CR = strip({ pal: 'crease', flat: 1 }), CREASE = [], crease = (L, w, up, T = CR) => CREASE.push({ L, w, up, T })
const LT = {}, tileOf = (k, o) => LT[k] ??= strip({ root: 0, lock: 60, fine: 1, den: 7, wide: 8, hiVar: .5, edge: .42, ...o })
// 髮旋：前面和兩側的髮根都收到頭頂這一點
const WHORL = P(0, 52.6, 1.6)
// ---- 瀏海：中間一塊最長、落在兩眼之間；兩邊各開一個口露出眉尾，再接到鬢髮底下。CONV＝每一列往中分收多少
const puff = table([[51.5, 0], [56, 1], [64, 2.2], [76, 2.8], [90, 2.4], [100, 1.8], [112, 1.2]])
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -36, 36), Math.min(r, 116)), Math.min(r, 124), puff(r)[0] + up - 1.2 * smooth(22, 34, Math.abs(x))); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-33, -27, -15, -5, 5, 15, 27, 33].map((x, i) => { const h = 109 - .008 * x * x, J = [h - 24, h - 12, h], c = { name: 'fringe' + i, at: x, J }; CHAINS.push({ name: c.name, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(74, r)).p) }); return c })
const CONV = table([[52, .1], [56, .33], [60, .47], [68, .68], [76, .82], [84, .92], [92, .98], [102, 1], [120, 1]])
const fringe = (x, r, up = 0) => { const q = bangAt(x * CONV(r)[0], r, up), e = 1 - smooth(52, 58, r); return e ? { p: mixv(q.p, add(WHORL.p, [0, 0, 1.5]), e * .9), n: unit(mixv(q.n, WHORL.n, e)) } : q }
for (const [i, [xa, xb, F, rs, up]] of [
  [-36, -14, [[1.5, 107, -.5], [.8, 101, -.5]], 84, 0], [-17, -3.6, [[.7, 102, -.1], [1.5, 106.5, .12]], 86, .5], [16, 36, [[.8, 101, .5], [1.5, 107, .5]], 84, 0], [5, 18, [[1.4, 105.5, -.1], [.8, 101, .2]], 85, .4], [-6, 8.6, [[.7, 106, -.16], [1.7, 113.5, .1], [.6, 108, .2]], 90, 1.2]].entries()) { const x0 = (xa + xb) / 2, h = (xb - xa) / 2
  PANELS.push({ tile: strip({ pal: 'hair', seed: 4 + i, lock: 60, fine: 0, root: 2, den: 9, short: 1, shineL: 13, shineSoft: 1, tooth: 1.4, arcTop: .6, wob: .4, shade: .6 }), back: BK, ib: 60, at: (x, r, t = 0) => fringe(x0 + x * h, r, up * smooth(56, 72, r) - .7 * t * t), fingers: F, rs, n1: 6, n2: 13, lift: 0, bulge: 1.1, th: 1, over: 0, nX: 10, line: .7, pw: 1.45, sharp: .92, skin: (x, r) => nearHead(rowSkin(BC, x0 + x * h, r)) }) }
// 疊在上面的細束，蓋住接縫
const thin = (L, W, o) => PANELS.push(leaf1(L.map(([x, r, u]) => rowOf(bangAt(x, r, u).p)), W, { tile: tileOf('b', { pal: 'hair', seed: 60, shineL: 9 }), skin: t => nearHead(rowSkin(BC, lerp(L[0][0], L[L.length - 1][0], t), lerp(78, 106, t))), hub: [0, 0, 0], n: 16, sink: 0, line: .5, l0: 125, ...o }))
thin([[3.4, 60, .8], [6.5, 72, 2.4], [7.4, 85, 3], [5, 97, 2.6], [.5, 107, 2.2]], [.4, 2.6, 3.3, 2.7, .3])

// 臉旁：從頭頂中分的地方往兩側撥，蓋過耳朵前面，順著臉頰往內彎到下巴兩側。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1.6, 58.6], [1, 9.6, 60.5], [2, 17.4, 66], [3, 21.6, 74], [4, 23.6, 83], [5, 25.6, 93], [6, 28.4, 103], [7, 30.6, 113]]), EX = table([[0, 58, 54.2], [1, 60, 57.6], [2, 65, 63.5], [3, 69, 73], [4, 73, 83], [5, 75, 93], [6, 76, 103], [7, 75.5, 113]])
const INL = table([[8, 31, 124, 21.6], [9, 29.8, 135, 19], [10, 27.6, 145.5, 17.6], [11, 22.4, 154.5, 18.6], [12, 15.4, 161.6, 22.4]]), EXL = table([[8, 41.4, 124, 7.6], [9, 40.4, 135, 7], [10, 38, 146.5, 9], [11, 33, 157.6, 13.4], [12, 25, 166.8, 18.6]])
const INZ = table([[0, 40], [4, 36], [5, 32.5], [6, 29], [7, 25.5]]) /* 前緣要在臉的皮膚外面，太小會陷進太陽穴、只剩描邊露出來 */, GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 7) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); const p = P(a, r, lerp(1.6, 4.6, smooth(0, 3.4, t)) - .7 * smooth(3, 6, t) + bow * lerp(.8, 1.8, smooth(5, 7, t))).p; p[2] = lerp(p[2], Math.min(p[2], INZ(t)), (1 - u) ** 1.6 * smooth(2.5, 5, t)); return p }
    const k = Math.max(8, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); return [q[0] + 2.9 * bow, Y(q[1]), q[2] + 3 * bow] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); n = unit(mixv(n, round(q), lerp(.85, .35, smooth(4, 9, t)))); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const TS = table([[51.5, 0], [55, .8], [60, 1.4], [66, 2], [74, 3], [83, 4], [93, 5], [103, 6], [113, 7], [124, 8], [135, 9], [146, 10], [156, 11], [166, 12]])
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = [.08, .36, .64, .92].map((u, i) => { const J = range(6.4, 12, 1.12); CHAINS.push({ name: 'lock' + S + i, stiff: 110, limit: .3, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  const curt = (u, r, up = 0) => { const t = TS(r)[0], q = sideAt(s, u, t, up * smooth(0, 1.6, t) + .6 + 1.2 * smooth(0, 1.2, t) + .8 * smooth(.5, 0, u) * Math.exp(-(((t - 1.6) / 1.2) ** 2)) - 1.2 * smooth(7, 11, t)), e = (1 - smooth(0, 2.2, t)) * .97, W = add(WHORL.p, [s * 1.2, .3, -4 * u]), p = e ? add(mixv(q.p, W, e), unit(mixv(q.n, WHORL.n, e)), 5 * e * (1 - e)) : q.p; return { p, n: e ? unit(mixv(q.n, WHORL.n, e)) : q.n } }
  ARCS.push({ s, at: r => curt(0, r), end: r => curt(1.02, r) })
  const put = (u0, u1, up, o) => PANELS.push({ back: IN2[0], ib: 56, at: (x, r, t = 0) => { const q = curt(lerp(u0, u1, (x + 1) / 2), r, up), e = t ** 1.7; return { p: add(q.p, [s * (o.cx || 0) * e, (o.cy || 0) * t ** 3, (o.cz || 0) * e]), n: q.n } }, n1: 9, n2: 14, bulge: 1.5, th: 1.8, nX: 13, over: 0, pw: 1.4, sharp: .95, line: .72, skin: (x, r) => rowSkin(C, clamp(lerp(u0, u1, (x + 1) / 2)), TS(r)[0]), ...o, tile: strip({ pal: 'side', seed: o.seed + (s > 0 ? 0 : 5), lock: 60, fine: 0, wob: .4, root: 5, den: 8, shineL: 13, shineSoft: 1, tooth: 1.4, arcTop: .6, shade: .7 }) })
  put(.4, 1.02, 0, { seed: 11, rs: 112, cx: 5, cz: -3, cy: 3, fingers: s > 0 ? [[1.3, 154, -.2], [.8, 134, .5]] : [[1.3, 151, -.2], [.8, 137, .5]] })
  put(0, .66, .9, { seed: 10, rs: 124, inner: -1, cx: -5, cz: 2.5, fingers: s > 0 ? [[1.5, 165, -.12], [.9, 151, .1]] : [[.7, 148, -.24], [1.5, 166, -.06]] })
  const T = (u, t, up) => rowOf(sideAt(s, u, t, up).p), over = (L, W, k, o = {}) => PANELS.push(leaf1(L.map(([u, t, up]) => T(u, t, up)).concat((o.ext || []).map(([x, r, z]) => [s * x, r, z])), W, { tile: tileOf(k, { pal: 'side', seed: 60 + k.charCodeAt(1), shineL: 8 }), hub: [0, 0, 0], sink: 1.6, n: 20, line: .5, l0: 125, skin: t => rowSkin(C, L[2][0], lerp(L[0][1], 12, t)), ...o }))
  over([[.14, 1.6, 3.1], [.18, 3, 3.7], [.2, 4.6, 3.6], [.18, 6.4, 3.4], [.14, 8.4, 3], [.1, 10, 2.6]], [.05, 1.1, 2.8, 3.8, 3.2, 1.8, .3], 's0', { ext: [[19, 157, 24]] })
}

// ---- 鬢角：耳朵前面貼著皮膚的一層短髮
for (const s of [1, -1]) PANELS.push({ tile: strip({ pal: 'burnt', seed: 100, lock: 12, fine: 1, root: 0, shine: 0, den: 9 }), back: IN2[0], r0: 78, at: (x, r) => { const q = P(s * lerp(44, 86, (x + 1) / 2), Math.min(r, 124), lerp(-3, 1, smooth(78, 96, r))); return { p: [q.p[0], Y(r), q.p[2]], n: q.n } }, fingers: [[1.2, 123, .1], [1, 131, .15], [.8, 118, .1]], rs: 100, n1: 3, n2: 8, bulge: .8, th: .6, nX: 9, sharp: 1, line: .7, skin: hold })

// 耳朵前面垂下來的一束細鬢髮，旁邊一根更細的
for (const s of [1, -1]) for (const [a0, a1, r1, w] of [[76, 68, 147, 3.8], [84, 80, 128, 2.2]]) PANELS.push(leaf1(range(0, 1, .2).map(k => { const r = lerp(80, r1 + (s > 0 ? 0 : 2), k), p = P(s * lerp(a0, a1, k), Math.min(r, 124), lerp(-4, 2, smooth(.05, .45, k))).p; return [p[0] - s * 3 * k ** 3, r, p[2] + 4 * k * k] }), [.1, .8, 1.05, 1, .65, .08].map(v => v * w), { tile: tileOf('e', { pal: 'side', seed: 104, shine: 0, edge: 0 }), skin: hold, hub: [0, 0, 0], n: 16, sink: .4, line: .7, l0: 125, th: .8, bulge: .8 }))

// ---- 後腦：每一邊是一把收到髮圈的扇子。邊界＝中線從頭頂往下到後頸，再沿髮際線往前繞過耳朵上面，回到頭頂前面；每片從邊界梳到髮圈
const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), cast = d => { let a = 4, e = 95; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
const EDGE = [...[1.36, 1.75, 2.1, 2.45, 2.8, 3.15, 3.5, 3.8].map((q, i) => [i, dir([0, Y(92) + 40 * Math.sin(q), -2 + 40 * Math.cos(q)]), 0]), ...[[8, 179.9, 0], [9, 166, 0], [10, 150, 0], [11, 135, 0], [12, 120, 0], [13, 108, .5], [14, 97, 0], [15, 86, -1.6], [16, 73, 6], [17, 63, 17], [18, 57, 28], [19, 50, 37], [20, 38, 40]].map(([i, a, d]) => [i, dir(P(a, Math.max(54, hem(a) - 1.2 - d)).p), 1])]
EDGE.push([21, EDGE[0][1], 0])
const edgeAt = q0 => { const q = clamp(q0 < 0 ? q0 + 21 : q0, 0, EDGE.length - 1), i = Math.min(EDGE.length - 2, Math.floor(q)), f = q - i; const g = j => EDGE[Math.max(i < 8 ? 0 : 8, Math.min(i < 8 ? 7 : 21, j))][1], S = [0, 1, 2].map(k => { const [a, b, c, d] = [g(i - 1), g(i), i === 7 ? EDGE[8][1] : g(i + 1), i === 7 ? EDGE[8][1] : g(i + 2)].map(v => v[k]); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3) }); return [unit(S), lerp(EDGE[i][2], EDGE[i + 1][2], f)] }, TO = dir([39, Y(80), -21]), FT = r => clamp((r - 51.5) / 78.5)
// 分線：一段一段的鋸齒，左右共用同一條，q＝0～8 從頭頂到後頸
const ZZ = q => { const e = smooth(-.2, .6, q) * smooth(8, 7.2, q), k = q * 1.1 + .3 + .55 * Math.sin(q * 1.9), i = Math.floor(k), f = k - i, h = j => (j % 2 ? 1 : -1) * (.2 + .72 * H1(j, 7)); return e * lerp(h(i), h(i + 1), smooth(0, 1, f)) }
// 一束的表面：v＝0 在髮圈、1 在分線或髮際線；整束順著頭往髮圈收，中段微微下垂，浮起來的高度到分線才貼回頭皮
const pull = (s, q0, v, up, sag = 0) => { const q = q0 + sag * Math.sin(Math.PI * v) * smooth(1, .8, Math.abs(2 * v - 1)), [d0, hl] = edgeAt(q), mid = (q < 8 || q > 20.6) ? 1 : 0, t = (1 - v) * .9
  const d = mid ? unit(add(d0, [s * ZZ(q > 20 ? q - 21 : q) / 40, 0, 0])) : d0, p = cast(unit(mixv(d, TO, t))), n = normal(p), fr = smooth(15, 16.5, q), k = 1 - v
  const o = add(p, n, lerp(.2, lerp(lerp(-1, -.4, fr), .8, smooth(0, lerp(.14, .34, fr), t)), hl) + 1.2 * smooth(.6, .9, t) + up * smooth(0, .3, k) * lerp(1, .45, smooth(.72, 1, k))); return { p: [s * o[0], o[1], o[2]], n: [s * n[0], n[1], n[2]] } }
// 每邊八束，大小不一、互相壓：[邊界從哪到哪, 浮多高, 下垂多少, 後頸色嗎, 裡面再分幾束]
const SW = { 1: [[-.5, 1.7, .5, .1, 0], [2.7, 4.7, .6, -.25, 0], [6, 8.1, .5, -.3, 1], [9.4, 11.7, .4, -.1, 2], [13, 15.8, .4, .2, 0], [17.4, 21, .5, 0, 0], [1.4, 3, 2.3, -.2, 0], [4.4, 6.3, 2.2, -.35, 1], [7.8, 9.7, 2, -.2, 2], [11.4, 13.3, 1.8, .2, 2], [15.5, 17.7, 1.7, 0, 0]],
  [-1]: [[-.5, 2.2, .5, .1, 0], [3.3, 5.1, .6, -.3, 0], [6.8, 8.8, .5, -.3, 1], [10.2, 12.4, .4, 0, 2], [13.4, 16, .4, .2, 0], [17.2, 21, .5, 0, 0], [1.9, 3.6, 2.3, -.2, 0], [4.8, 7.1, 2.2, -.35, 1], [8.5, 10.5, 2, -.1, 2], [12.1, 13.7, 1.8, .2, 2], [15.7, 17.5, 1.7, 0, 0]] }
for (const s of [1, -1]) { SW[s].forEach(([q0, q1, up, sag, nape], i) => { const big = up < 1
  PANELS.push({ tile: strip({ pal: ['sweep', 'sweepM', 'sweepN'][nape], seed: 30 + i * 2 + (s > 0 ? 0 : 1), lock: big ? 9 : 60, mixW: big ? 1 : 0, flow: .5, fine: big ? .3 : 0, root: big ? 13 : 8, deep: .8, den: 7, shine: 0, lit: .6, shade: big ? .7 : 0, lineK: 1, ...(big ? { glow: { rows: [82, 116], n: 2, w: 6, c: ['#fff6fa', '#fdeef4', '#fae0eb'][nape], al: .55, soft: 1.6 } } : {}) }), back: IN2[0], r0: 60, ib: 60,
    at: (x, r) => pull(s, lerp(q0, q1, (x + 1) / 2), (r - 60) / 70, up, sag), fingers: [[1, 130]], rs: 122, n1: 12, n2: 4, square: .001, pw: 6, sharp: .4, lift: 0, bulge: big ? .9 : 1.3, th: 1.1, over: 0, nX: big ? 12 : 9, line: big ? .45 : .6, skin: hold })
    // 每片的主溝：長、短交錯；疊片只有一側是深溝，另一側淡
    const q = k => H1(i * 5 + (s > 0 ? 0 : 41), k), far = big ? 104 + 16 * q(1) : 112 + 14 * q(1), e = q(2) > .5 ? 1 : 0
    ART.push({ tile: PANELS[PANELS.length - 1].tile, ink: nape,
      groove: big ? [[lerp(.36, .62, q(3)), far - 6, 60, 1.1 + .7 * q(4), .05]] : [[e ? .985 : .015, far + 2, 60, 1.9 + .9 * q(4)], [lerp(.35, .65, q(5)), 88 + 14 * q(6), 60, .8], [e ? .02 : .98, 84 + 10 * q(6), 60, 1]],
      dim: nape > 1 ? [[e, .3, 78, 126, .35, .55]] : [], lobe: big ? [] : [[.52, .2, 74, 122, .5]] }) })
  // 從髮圈底下散出來、沒收進去的幾根，貼著大束走
  for (const [q, v1, w, up] of s > 0 ? [[2.6, .86, 1.5, 3]] : [[4.2, .84, 1.5, 2]]) PANELS.push(leaf1(range(0, 1, .125).map(k => { const { p, n } = pull(s, q + .5 * Math.sin(k * 3 + q), lerp(.04, v1, k), 0, 0); return rowOf(p.map((c, i) => c + n[i] * (1.4 + up * smooth(0, .3, k) * smooth(1.05, .7, k)))) }), [.8, 1, 1, .9, .8, .65, .5, .3, .05].map(v => v * w), { tile: tileOf('sw', { pal: 'sweep', seed: 44, shine: 0, edge: 0, fine: 0 }), skin: hold, hub: [0, Y(92), -8], n: 18, sink: 0, line: .6, th: .7, bulge: .8 }))
  // 後頸和耳後放下來的碎髮：長短粗細都不一樣，根部藏在髮束底下
  for (const [a, len, w, dx, dz] of s > 0 ? [[105, 37, 3.6, 4, 3], [109, 25, 2.4, 5, 2], [113, 31, 5.4, -2, 1], [120, 15, 2.6, 2, 0], [131, 9, 4.6, -4, -1], [140, 27, 5, 4, -2], [147, 16, 2.6, 6, -1], [160, 8, 4.4, -5, -1], [170, 21, 4.6, -5, -2]] : [[106, 32, 4, -1, 3], [111, 19, 2.6, 4, 1], [116, 34, 5, 2, 0], [127, 11, 4, -3, -1], [137, 18, 3, -4, -1], [146, 25, 5.2, 3, -2], [156, 9, 3.6, 5, -1], [166, 13, 3.6, 5, -1], [178, 8, 4, 3, -1]]) { const dn = a < 119 ? 8 : 10, h0 = hem(a) - dn
    PANELS.push(leaf1(range(0, 1, .2).map(k => { const r = h0 + (len + dn) * k, q = P(s * a, Math.min(r, 141), lerp(-4, .8, smooth(0, a < 119 ? .3 : .45, k))).p, d = unit([q[0], 0, q[2] + 4]); return [q[0] + d[0] * 2.4 * k ** 3 + s * dx * (k ** 1.7 - .35 * Math.sin(3.14 * k)), r, q[2] + d[2] * 2.4 * k ** 3 + dz * k ** 2] }), (a < 119 ? [.1, .85, 1.1, .95, .55, .04] : [.9, 1.15, 1.15, .95, .55, .04]).map(v => v * w), { tile: tileOf('nw', { pal: 'wisp', seed: 70, shine: 0, edge: 0, fine: 0 }), skin: HOLD, n: 14, line: .7, th: .7, bulge: .8 })) } }
// 耳朵前面從髮際線掉下來的兩三根，蓋住鬢角到耳朵那塊皮膚
for (const s of [1, -1]) for (const [a0, a1, r1, w, z1] of s > 0 ? [[80, 77, 146, 3, 3], [85, 82, 126, 2.2, 1], [73, 73, 134, 2.4, 2]] : [[82, 78, 140, 3, 3], [76, 74, 150, 2.4, 2], [87, 83, 120, 1.8, 1]]) PANELS.push(leaf1(range(0, 1, 1 / 6).map(k => { const r = lerp(84, r1, k), p = P(s * lerp(a0, a1, k), Math.min(r, 124), lerp(-.6, 2.4, smooth(0, .45, k))).p; return [p[0] - s * 5 * smooth(.45, 1, k) ** 1.5, r, p[2] + z1 * Math.sin(3.6 * k)] }), [.04, .5, .9, 1.05, .9, .6, .05].map(v => v * w), { tile: tileOf('pe', { pal: 'burnt', seed: 72, shine: 0, edge: 0, fine: 0 }), skin: hold, hub: [0, 0, 0], n: 18, sink: .3, line: .8, l0: 125, th: .8, bulge: .8 }))
// 分線露出來的髮根：細、不直、粗細有變化
crease(range(0, 1, 1 / 48).map(k => { const q = lerp(-.1, 7.8, k), { p, n } = pull(1, q, 1, 0); return [p, n] }), k => .3 * smooth(-.35, .25, Math.sin(k * 27 + 1) + .5 * Math.sin(k * 11)) * Math.sin(Math.PI * clamp(.05 + k * .92)) ** .5, .75, strip({ pal: 'part', flat: 1 }))
// 耳朵上面到後腦的髮際線收一條細邊
for (const s of [1, -1]) crease(range(0, 1, .05).map(k => { const { p, n } = pull(s, lerp(12.6, 17.2, k), 1, 0); return [p, n] }), k => .3 * Math.sin(Math.PI * clamp(.04 + .92 * k)) ** .5, .8)
while (burn++ < 29) rnd()
// ---- 雙馬尾：從髮圈往外上拱一下再垂下來，蓬蓬的，髮尾往外往內亂翹。每邊外圈 13 束、裡面 5 束，每束 6 節
const softT = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) }
// [t, x, 列, z]；[t, 左右半寬, 前後半寬]
const SPINE = softT(table([[0, 41.5, 80.5, -21], [.07, 46.5, 76, -22.4], [.15, 51, 74, -26], [.25, 55, 80, -30], [.38, 59, 92, -34], [.54, 61, 107, -36], [.7, 61.5, 121, -36.5], [.86, 60, 134, -36], [1, 58, 145, -35]]), 14), GIRTH = softT(table([[0, 4.5, 7], [.05, 5, 8], [.12, 6.8, 9.6], [.22, 8.8, 11.4], [.36, 10.6, 13.4], [.54, 13, 16], [.72, 16.6, 18.6], [.88, 18.6, 19.6], [1, 18, 18]]), 5)
const tailPt = (t, a, k) => { const c = SPINE(t), c1 = SPINE(Math.min(1, t + .02)), c0 = SPINE(Math.max(0, t - .02)), d = unit([c1[0] - c0[0], c0[1] - c1[1], c1[2] - c0[2]]), o0 = [-d[1], d[0], 0], o = unit(o0), [w, h] = GIRTH(t), C = Math.cos(a), S = Math.sin(a), Z = [0, 0, 1], q = [0, 1, 2].map(i => o[i] * C * w + Z[i] * S * h), n = unit([0, 1, 2].map(i => o[i] * C * h + Z[i] * S * w)); return { p: [c[0] + q[0] * k, Y(c[1]) + q[1] * k, c[2] + q[2] * k], n } }
const TN = 16, TI = 5, TB = 6
for (const s of [1, -1]) for (let i = 0; i < TN + TI; i++) {
  const ring = i < TN, top = ring && i % 2, a = ring ? i / TN * 6.283 + (s > 0 ? .1 : .32) : (i - TN) / TI * 6.283 + .5, k = ring ? (top ? 1.1 : .93) : .5, end = ring ? (top ? .62 + .3 * rnd() : .86 + .14 * rnd()) : .9 + .1 * rnd(), w = ring ? (top ? 4.4 : 6.4) + 1.6 * rnd() : 7, ph = rnd() * 6.283
  // 髮尾：三分之一往外翹、其他往內收
  const hook = ring ? (i % 3 === 0 ? 11 + 5 * rnd() : i % 3 === 1 ? 7 + 4 * rnd() : -(1 + 3 * rnd())) : 2 * rnd(), lift = i % 3 === 0 ? 6 + 3 * rnd() : i % 3 === 1 ? 3 + 2 * rnd() : 0, wave = 2.4 + 1.8 * rnd(), twist = (i % 3 === 0 ? .25 : .75) + .3 * rnd()
  const cut = .6 + .1 * rnd(), curl = top ? .7 + .4 * rnd() : !ring ? .5 : i % 3 === 0 ? 1.35 + .3 * rnd() : i % 3 === 1 ? 1 + .3 * rnd() : -(.5 + .3 * rnd()), Rc = 6.5 + 4.5 * rnd(), A = t => a + twist * smooth(.1, .8, t)
  const base = t => { const { p, n } = tailPt(Math.min(1, t * end), A(t), k), f = smooth(.12, .5, t); return { p: add(p, [wave * .7 * f * Math.sin(t * 6 + ph), 0, wave * .7 * f * Math.cos(t * 5 + ph)]), n } }
  const E0 = base(cut), dn = unit(add(E0.p, base(cut - .04).p, -1)), on = unit(add(E0.n, dn, -(E0.n[0] * dn[0] + E0.n[1] * dn[1] + E0.n[2] * dn[2]))), front = smooth(-.35, .35, E0.n[0] - .55 * E0.n[2]), turn = Math.abs(curl) * lerp(.35, 1, front), sg = curl > 0 && front > .15 ? 1 : -1, L1 = (1 - cut) * end * 74, R1 = Math.max(Rc, L1 / Math.max(.6, turn))
  lock('tail' + (s > 0 ? 'A' : 'B') + i, range(0, 1, 1 / 38).map(t => { let q, n; if (t <= cut) { const B = base(t); q = B.p; n = B.n } else { const v = (t - cut) / (1 - cut), th = turn * v ** 1.25, m = 1; q = add(add(E0.p, dn, R1 * Math.sin(th) * m), on, sg * R1 * (1 - Math.cos(th)) * m); n = unit(add(on.map(x => x * Math.cos(th)), dn, -sg * Math.sin(th))) }
    return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]], g: FLOOR - q[1], w: w * lerp(.42, 1, smooth(0, .25, t)) * (1 + .2 * smooth(.3, .6, t)) * taper(t, .55), th: 2.7 * smooth(-.1, .12, t) * taper(t, .7) ** .75 } }), { bones: TB, root: .1, stiff: 80, limit: .5, calm: .5, tint: [92, 138], line: 1.9, side: .0001, nA: 10 })
}
// 外側兩撮往外勾的捲髮（立繪左右各有）
for (const s of [1, -1]) for (const [i, K, w] of [[0, [[60, 82, 1], [67, 90, 4], [73.5, 98, 6], [78.6, 105, 6], [79.6, 109.4, 5], [76.4, 111.4, 3.4], [72.6, 109.6, 2]], 2.4], [1, [[66, 98, -4], [72, 107, -3], [77.6, 115, -2], [81.4, 122, -2], [81.6, 126.6, -3], [77.6, 128, -4], [73, 125.6, -5]], 2.6]]) { const T = table(K.map((q, j) => [j, ...q])), m = K.length - 1
  lock('curl' + (s > 0 ? 'A' : 'B') + i, range(0, m, m / 26).map(j => { const [x, r, z] = T(j), t = j / m, jit = s > 0 ? 0 : 1.6 * Math.sin(j * 1.3 + i); return { p: [s * (x + jit), Y(r + jit), z - 13], n: unit([s * .35, .25, .9]), w: w * lerp(.35, 1, smooth(0, .35, t)) * taper(t, .5), th: 1.4 * Math.sqrt(taper(t, .5)) } }), { bones: 4, root: .15, stiff: 110, limit: .35, calm: .6, tint: [.35, 1.05], line: 1, side: s, nA: 9 }) }
const LN = Object.fromEntries(LOCKS.map(L => [L.name, L]))
const tailSkin = (S, a, t, j0 = 0, n = TN) => { const off = j0 ? .5 : S === 'A' ? .1 : .32, f = (((a - off) / 6.2832 * n) % n + n) % n, i = Math.floor(f), w = f - i, o = {}; for (const [j, k] of [[i % n, 1 - w], [(i + 1) % n, w]]) for (const [b, v] of lockSkin(LN['tail' + S + (j0 + j)], t)) o[b] = (o[b] || 0) + v * k; return Object.entries(o) }
// [骨頭的方向（0 外側、1.57 前面、3.14 朝頭、4.71 後面）, 左右半寬, 厚, 點 [x, 列, z]…]
const CURL = [
  [4.4, 6.6, 4.8, [[44, 82, -25], [48, 76, -33], [52, 90, -43], [54, 108, -48], [53, 124, -49], [55.5, 137, -52], [60, 144.5, -57], [65, 145, -66]]],
  [5.3, 7.8, 5.4, [[45, 80, -25], [54, 68, -34], [62, 78, -45], [66, 96, -52], [65, 114, -53], [62.5, 130, -53], [61, 141, -55], [57, 148, -53]]],
  [3, 6.2, 4.8, [[45, 80, -24], [52, 73, -30], [58, 90, -38], [59, 110, -42], [55, 128, -42], [47, 138, -40], [39, 138, -38], [35, 131, -37]]],
  [2.2, 6.2, 4.8, [[44, 82, -22], [49, 76, -27], [54, 90, -31], [54, 107, -31], [50, 122, -29], [48, 136, -31], [52, 146, -36], [59, 146, -40]]],
  [.2, 7.4, 5.4, [[45, 80, -23], [54, 71, -29], [61, 88, -37], [64, 106, -42], [66, 122, -45], [68.5, 134, -45], [71.5, 142, -47], [77, 146, -51]]],
  [6, 8, 5.8, [[45, 79, -23], [56, 65, -27], [69, 75, -32], [76, 95, -36], [77, 113, -35], [71, 128, -32], [63, 138, -31], [55, 143, -33]]],
  [1.2, 7, 5.6, [[44, 80, -21], [53, 66, -22], [62, 74, -24], [66, 91, -26], [64, 107, -26], [58, 120, -26], [53, 131, -26], [49, 142, -25]]],
  [.5, 2.6, 2.4, [[46, 78, -22], [58, 69, -25], [73, 77, -27], [82, 92, -27], [87, 103, -25], [86, 111, -22], [81, 110, -18]]],
  [0, 2.8, 2.5, [[52, 78, -27], [67, 86, -32], [81, 104, -37], [87, 118, -39], [87, 128, -43], [82, 131, -48], [79, 126, -52]]],
  [5, 2.8, 2.5, [[47, 80, -29], [54.5, 72, -43.5], [61, 90, -58.5], [62, 107, -65], [57, 118, -67], [51, 116, -64]]]]
// 馬尾的大束：跟著路徑走的弧面，每束髮尾分兩三岔；底下墊深色、上面疊細束，前後三層
const path = (s, K, i, out = 0) => K.map(([x, r, z], k) => { const e = k / (K.length - 1), v = s > 0 ? 0 : 1, [cx, cr, cz] = SPINE(clamp(e * .95)), d = unit([x - cx, 0, z - cz]); return [s * (x + v * 1.6 * Math.sin(i * 2.3 + 1) * e + d[0] * out * Math.sin(Math.PI * Math.min(1, .2 + e))), r + v * 4 * Math.sin(i * 1.7) * e, z + d[2] * out * Math.sin(Math.PI * Math.min(1, .2 + e))] })
CURL.forEach(c => { c[1] *= 1.12; c[2] *= 1.06; c[3].forEach(p => { p[0] = 45 + (p[0] - 45) * (p[0] > 45 ? 1.22 : 1) }) })
const hubOf = s => t => { const [x, r, z] = SPINE(clamp(t)); return [s * x, Y(r), z] }
const TF = [[[1.5, 200, 0], [.8, 172, .5]], [[.7, 176, -.5], [1.5, 200, 0]], [[1.3, 200, .1], [.8, 178, -.5]], [[.8, 170, -.4], [1.4, 200, 0], [.6, 184, .5]], [[1.5, 200, 0], [.7, 170, .6]], [[.7, 168, -.6], [1.5, 200, 0], [.6, 180, .4]], [[1.4, 200, 0], [.8, 176, -.4]]]
for (const s of [1, -1]) CURL.forEach(([a, w, h, K], i) => { const big = i < 7, sk = t => tailSkin(s > 0 ? 'A' : 'B', a, .1 + .85 * t), Q = path(s, K, i)
  if (!big) return PANELS.push(leaf1(Q, [.3, .9, 1.25, 1.3, 1.1, .7, .04].map(v => v * w), { tile: tileOf('t', { pal: 'tail', shine: 0, edge: 0 }), hub: hubOf(s), skin: sk, n: 24, line: .9, th: 1.2, bulge: 1.2 }))
  const at = lockAt(Y, Q, [.55, .95, 1.18, 1.25, 1.22, 1.02, .72, .4].map(v => v * w), 60, 200, i === 3 || i === 0 ? t => { const h = hubOf(s)(t), [A, B] = i ? [-10, 25] : [16, 16]; return [h[0] - s * A * Math.cos(a), h[1], h[2] - B * Math.sin(a)] } : hubOf(s))
  PANELS.push({ tile: strip({ pal: 'tail', seed: 50 + i, lock: 60, fine: 0, wob: .5, lineK: .7, root: 8, den: 7.5, noRing: 1, shine: 0, glow: { rows: [84, 128], n: 1, w: 8, c: '#fff2f7', al: .4, soft: 1.2 } }), back: IN2[0], r0: 60, at, fingers: s > 0 ? TF[i] : [...TF[i]].reverse().map(([a, t, d]) => [a, t, -d]), rs: i < 3 ? 134 : 142, n1: 16, n2: 15, lift: 0, bulge: 2, th: 2.2, nX: 12, over: 0, ib: 60, line: .62, pw: i < 3 ? 1.3 : 1.7, sharp: i < 3 ? 1 : .9, skin: (x, r) => sk((r - 60) / 140) })
  { const q = k => H1(i * 3 + (s > 0 ? 100 : 160), k), e = q(1) > .5 ? 1 : 0; ART.push({ tile: PANELS[PANELS.length - 1].tile, ink: 3, dim: [[e, .34, 84, 172, .8, .6]],
    groove: [[lerp(.28, .42, q(2)), 104 + 14 * q(3), 60, 1.9, .05], [lerp(.62, .76, q(4)), 78 + 8 * q(5), 60, 1.1, -.04]], slit: [[e ? .66 : .34, 96 + 8 * q(6), 158, 1, .05]], lobe: [[e ? .4 : .6, .2, 72, 130, .7]] }) }
  if (i === 5) PANELS.push(leaf1(path(s, K, i, 3.4).map(([x, r, z], k) => [x + s * [1.6, -1.4][i % 2] * k * .5, r - (k > 5 ? 6 : 0), z]), [.2, .5, .9, 1.15, 1.15, .95, .5, .04].map(v => v * w * .7), { tile: tileOf('u' + i % 2, { pal: 'tail', seed: 90 + i % 2, noRing: 1, shineAt: .25, shineL: 10 }), hub: hubOf(s), skin: t => sk(lerp(.14, .95, t)), n: 24, line: .6, l0: 125, th: 1.1, bulge: 1.2, sink: 3 })) })
// 捲和捲中間墊的深粉色，縫裡不會看到背景
const PT = r => (r - 60) / 140
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B'; cutUp(0, 6.2832, [1, 1.2, .9, 1.1]).forEach(([a0, a1], i) => { const am = (a0 + a1) / 2, h = (a1 - a0) / 2, end = [.8, .86, .76, .84][i], tl = (a, T) => { const { p, n } = tailPt(Math.min(1, T), a, .5 * (1 - .3 * smooth(.45, end, T))); return { p: [s * p[0], p[1], p[2]], n: [s * n[0], n[1], n[2]] } }; PANELS.push({ tile: strip({ pal: 'deep', seed: 120 + i, lock: 14, root: 0, shine: 0, den: 5 }), back: IN2[(i + 1) % 3], r0: 60, at: (x, r) => tl(am + x * h, PT(r)), fingers: [[1, 60 + 140 * end, .2], [1, 60 + 140 * (end - .1), -.2]], rs: 128, n1: 6, n2: 9, lift: 0, bulge: 1.4, th: 1.2, nX: 8, line: 0, skin: (x, r) => tailSkin(S, am + x * h * smooth(150, 110, r), PT(r)) }) }) }
export const hairChains = () => [...CHAINS, ...LOCKS.filter(L => L.pts).map(L => ({ name: L.name, stiff: L.stiff, limit: L.limit, pts: L.pts }))]

export function hair(b) {
  fit(PANELS); b.tag('hair'); shell(b); arcs(b); creases(b); for (const o of PANELS) panel(b, { ...o, line: (o.line ?? 1) * 1.3 })
  const H = hold
  // 白色緞面大腸圈：一圈蓬蓬的皺褶
  b.tag('band')
  const AX = unit([.9, .27, -.34]), E2 = unit([-.27, .95, 0]), E3 = [AX[1] * E2[2] - AX[2] * E2[1], AX[2] * E2[0] - AX[0] * E2[2], AX[0] * E2[1] - AX[1] * E2[0]]
  for (const mirror of [false, true]) { const o = mirror ? 1.7 : 0
    b.loft({ ts: range(0, 1, 1 / 9), nA: 66, mirror, flip: true, bands: [[-1, 'satin']], line: 1, skin: H, point: (t, u) => { const a = t * 6.283, c = u * 6.283, ruf = 1 + .17 * Math.sin(c * 11 + o) * (.6 + .4 * Math.sin(c * 4 + 1 + o)), r = 5.7 * ruf, R1 = 8 + r * Math.cos(a), R2 = 11 + r * Math.cos(a), h = 6 * ruf * Math.sin(a) + .9 * Math.sin(c * 11 + 1.2 + o); return [0, 1, 2].map(i => TIE[i] + AX[i] * h + E2[i] * R2 * Math.cos(c) + E3[i] * R1 * Math.sin(c)) } })
    const ringP = (a, c, k = 1) => { const ruf = 1 + .17 * Math.sin(c * 11 + o) * (.6 + .4 * Math.sin(c * 4 + 1 + o)), r = 5.7 * ruf * k, R1 = 8 + r * Math.cos(a), R2 = 11 + r * Math.cos(a), h = 6 * k * ruf * Math.sin(a) + .9 * Math.sin(c * 11 + 1.2 + o); return [0, 1, 2].map(i => TIE[i] + AX[i] * h + E2[i] * R2 * Math.cos(c) + E3[i] * R1 * Math.sin(c)) }
    for (let j = 0; j < 22; j++) { const c0 = ((j >> 1) * 6.283 + (j % 2 ? 4.4 : 5.1) - o) / 11, a0 = j % 2 ? -.9 : .2, a1 = j % 2 ? .9 : 2.1 + .3 * Math.sin(j); b.strand({ id: 0, mat: 'crease', mirror, nA: 3, line: 0, calm: .9, skin: H, pts: range(0, 1, .2).map(t => { const a = lerp(a0, a1, t), c = c0 + .05 * Math.sin(t * 3 + j), p = ringP(a, c, 1.03), q = ringP(a, c, .5); return { p, n: unit(add(p, q, -1)), row: 80, w: (j % 2 ? .3 : .5) * Math.sin(Math.PI * lerp(.06, .94, t)), th: .15 } }) }) } }
}
// 褶線：中心線往兩邊各開 w，貼著表面的法線浮起一點
function creases(b) { for (const { L, w, up, T } of CREASE) { const n = L.length - 1, G = L.map(([p, nn], i) => { const a = L[Math.max(0, i - 1)][0], c = L[Math.min(n, i + 1)][0], d = unit(c.map((v, k) => v - a[k])), e = unit([d[1] * nn[2] - d[2] * nn[1], d[2] * nn[0] - d[0] * nn[2], d[0] * nn[1] - d[1] * nn[0]]); return [-1, 1].map(q => { const id = b.vert(p.map((v, k) => v + nn[k] * up + e[k] * w(i / n) * q), 'paint', [90, -3, 0], uvAt(T, 0, 100), HEADB); b.n.splice(id * 3, 3, ...nn); return id }) }); for (let i = 0; i < n; i++) { const [a, c] = G[i], [d, e] = G[i + 1]; b.ix.push(a, d, c, c, d, e, a, c, d, c, e, d) } } }
// 分線：沿著鬢髮前緣的一道細彎陰影
function arcs(b) { for (const { s, end } of ARCS) { const m = 20, V = range(0, m, 1).map(i => { const r = lerp(52.4, 67.5, i / m), k = 1 - smooth(.35, 1, i / m), e = end(r), q = add(e.p, e.n, lerp(-1.4, -.45, k)), c = cast(unit(add([s * q[0], q[1], q[2] - .3 - 3.4 * k], C0, -1))), w = add([s * c[0], c[1], c[2]], unit(add([s * c[0], c[1], c[2]], C0, -1)), lerp(-1.6, -.1, k)); return [q, w].map(p => { const id = b.vert(p, 'paint', [r, -3, 0], uvAt(FILS, 0, 100), HEADB); b.n.splice(id * 3, 3, s * .35, .9, -.25); return id }) }), P3 = k => [0, 1, 2].map(j => b.p[k * 3 + j])
    for (let i = 0; i < m; i++) { const [a, c] = V[i], [d, e] = V[i + 1]; for (const [i0, i1, i2] of [[a, c, d], [c, e, d]]) { const p0 = P3(i0), u = add(P3(i1), p0, -1), v = add(P3(i2), p0, -1), nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; s * .5 * nn[0] + .8 * nn[1] - .2 * nn[2] > 0 ? b.ix.push(i0, i1, i2) : b.ix.push(i0, i2, i1) } } }
  for (const { s, at } of ARCS) { { const m = 24, V = range(0, m, 1).map(i => { const r = lerp(53, 84, i / m), a = at(r).p, x = Math.max(.3, Math.abs(a[0])), e = bangAt(Math.min(36, x + .8), r, -1.2).p, q = [s * Math.abs(a[0]) + s * .7, a[1] - .35, a[2] - .4], w = [s * Math.abs(e[0]), Math.min(e[1], a[1] - 1.2), Math.min(e[2], a[2] - .3)]; return [q, w].map(p => { const id = b.vert(p, 'paint', [r, -3, 0], uvAt(FILL, 0, 100), HEADB); b.n.splice(id * 3, 3, 0, .5, .86); return id }) }); for (let i = 0; i < m; i++) { const [a, c] = V[i], [d, e] = V[i + 1]; const at3 = k => [0, 1, 2].map(j => b.p[k * 3 + j]); for (const [i0, i1, i2] of [[a, c, d], [c, e, d]]) { const p0 = at3(i0), u = at3(i1).map((v, j) => v - p0[j]), w = at3(i2).map((v, j) => v - p0[j]), nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; -s * .5 * nn[0] + .5 * nn[1] + .7 * nn[2] > 0 ? b.ix.push(i0, i1, i2) : b.ix.push(i0, i2, i1) } } } const n = 22, m = 3, G = range(0, n, 1).map(i => { const t = i / n, r = lerp(53.4, 78, t), x0 = Math.max(.4, Math.abs(at(r).p[0])), w = 1.2 * smooth(0, .3, t) * smooth(1, .5, t) + .05; return range(0, m, 1).map(k => { const e = bangAt(Math.max(.2, x0 + .8 - w * k / m), r, lerp(2.8, 1.6, k / m)), id = b.vert([s * e.p[0], e.p[1], e.p[2]], 'paint', [r, -3, 0], uvAt(SL, 0, 100), HEADB); b.n.splice(id * 3, 3, s * e.n[0], e.n[1], e.n[2]); return id }) })
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const [a, c, d, e] = [G[i][k], G[i][k + 1], G[i + 1][k], G[i + 1][k + 1]]; s > 0 ? b.ix.push(a, c, d, c, e, d) : b.ix.push(a, d, c, c, d, e) } } }
// 底層：貼著頭皮的一片深色，只負責把縫補起來；頭頂蓋一小片
const TOPT = strip({ pal: 'back', seed: 5, rows: [50, 66], wide: 30, lock: 60, fine: 0, root: 0, den: 5 })
function shell(b) {
  const cols = range(0, 360, 7.5), n = 14, O = cols.map(a => range(0, n, 1).map(i => { const D = Math.abs(((a + 540) % 360) - 180), h = hem(a) - 3 - 10 * smooth(88, 102, D) * smooth(176, 150, D), r = lerp(51.8, h, (i / n) ** 1.2), { p, n: nn } = P(a, r, -.9 - 3.6 * smooth(90, 101, r) * smooth(88, 104, D) - 1.5 * smooth(.7, 1, i / n)), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 200), HEADB); b.n.splice(id * 3, 3, ...nn); return id }))
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) b.ix.push(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i], O[j + 1][i + 1], O[j][i + 1])
  const R = [51.6, 52, 52.6, 53.4, 54.6], A = range(0, 345, 15), v = (a, r) => { const q = P(a, r, lerp(1, -.4, smooth(52, 54.6, r))), id = b.vert(q.p, 'paint', [r, -3, 0], uvAt(TOPT, .5 * Math.sin(a * 3), r), HEADB); b.n.splice(id * 3, 3, ...q.n); return id }, G = R.map(r => A.map(a => v(a, r))), m = A.length; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; b.ix.push(G[i][j], G[i + 1][j], G[i][k], G[i][k], G[i + 1][j], G[i + 1][k]) }
  { const c = G[0].reduce((q, i) => q.map((v, k) => v + b.p[i * 3 + k] / m), [0, 0, 0]), id = b.vert([c[0], c[1] + .25, c[2]], 'paint', [51.4, -3, 0], uvAt(TOPT, 0, 51.8), HEADB); b.n.splice(id * 3, 3, 0, 1, 0); for (let j = 0; j < m; j++) { const k = (j + 1) % m, q = [G[0][j], G[0][k]]; b.ix.push(id, q[0], q[1]) } }
}
