import { table, range, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { inkKit, arcAmp, nearHead, lockAt, cutUp, H1 } from './ink.js'
import { hairKit } from './panel.js'
import { VOL, HEMS, TUCK, onHead, chains, rowSkin, HEAD, leafOf, unit, add, cross, mixv, RAD } from './onhead.js'
// 雪的頭髮（2026-12-28 第五輪，貼新頭骨）：中分往兩邊拱起的簾子、齊瀏海、後腦整片斜著往她左肩收、低側馬尾、她右邊鬆鬆垂下的一片
// 三塊導線面（GF 簾子、GA 收到左肩、GR 右邊鬆的）包住整顆頭，再切成前中後三層：底層整片、中層大束、最上面的細束
const HV = onHead({ vol: VOL.loose, HEM: HEMS.loose }), { vol, ang, P, hem, level } = HV, SK = onHead({ vol: VOL.tied, tuck: TUCK, HEM: HEMS.tied })
const { CHAINS } = chains(), chain = (name, stiff, limit, pts) => CHAINS.push({ name, stiff, limit, pts })
export { vol }
const GL = { gl1: '#eadffa', gl2: '#f3ebfd', rim: '#faf3ff' }, INK = '#5c4180'
const SETS = {
  hair: { ramp: [[0, '#b092d7'], [.16, '#c8b1e8'], [.42, '#dccdf5'], [.68, '#d8c5f0'], [.88, '#e0cded'], [1, '#e7d3e8']], lite: '#e7ddf9', s1: '#bfa4e0', s2: '#9475c1', s3: '#6b4f98', ink: INK, ...GL },
  side: { ramp: [[0, '#b092d7'], [.14, '#c8b3e9'], [.4, '#ddcff6'], [.68, '#d4c1ef'], [.88, '#c3a9e4'], [1, '#b092d6']], lite: '#e8dff9', s1: '#bca2df', s2: '#9072bf', s3: '#674b94', ink: INK, ...GL },
  back: { rowRamp: [[50, '#b092d5'], [64, '#c7aee6'], [84, '#dccbf3'], [112, '#d4bfee'], [138, '#c4abe4'], [160, '#ad8fd3'], [172, '#9f81c7']], lite: '#e8dbfb', s1: '#b89cdc', s2: '#8b6db9', s3: '#654992', ink: INK, ...GL },
  gath: { rowRamp: [[50, '#b092d5'], [62, '#c7aee6'], [80, '#dccbf3'], [118, '#d9c7f2'], [138, '#d2bdee'], [149, '#b99ddd'], [157, '#9879c4'], [172, '#7f60ac']], lite: '#e8dbfb', s1: '#b89cdc', s2: '#8b6db9', s3: '#654992', ink: INK, ...GL },
  low: { ramp: [[0, '#a98bce'], [.5, '#b79ada'], [1, '#9a7ac2']], lite: '#c9b0e6', s1: '#9f80c6', s2: '#8263ae', s3: '#64478f', ink: INK, gl1: '#cdb5ea', gl2: '#dccaf3', rim: '#c9b0e6' },
  pony: { ramp: [[0, '#ab8dd2'], [.1, '#c6abe6'], [.32, '#e2d1f8'], [.6, '#d7c2f1'], [.82, '#c3a7e4'], [1, '#a283ca']], lite: '#efe4ff', s1: '#bb9fde', s2: '#8d6eba', s3: '#674a93', ink: INK, ...GL },
  dark: { s2: '#c3aae0' }, temple: { ramp: [[0, '#a98bd0'], [.3, '#b99fe0'], [.65, '#d0bdf0'], [1, '#dccbf5']], lite: '#e2d5f8', s1: '#b497da', s2: '#9475c1', s3: '#6b4f98', ink: INK, ...GL }, burn: { ramp: [[0, '#a688cc'], [.4, '#b496da'], [.8, '#bb9fdf'], [1, '#b093d6']], lite: '#c8afe8', s1: '#a689cc', s2: '#8a6bb6', s3: '#694c96', ink: INK, gl1: '#cdb5ea', gl2: '#dccaf3', rim: '#c9b0e6' }, slit: { s2: '#a385cb' }, inner: { s2: '#b196d9' }, ear: { ramp: [[0, '#b59bdb'], [.35, '#ad92d5'], [.8, '#b196d9'], [1, '#b196d9']], lite: '#c3a9e4', s1: '#a78bd0', s2: '#9c7fc7', s3: '#8a6bb8', ink: '#8a6bb8', gl1: '#cdb5ea', gl2: '#dccaf3', rim: '#c9b0e6' }, wall: { s2: '#9575bd' }, pin: { s2: '#dac2fb' },
}
const kit = inkKit({ SIZE: 3072, W: 4096, H: 5096, RES: 496, SETS, hiRow: a => { const d = Math.abs(((a + 540) % 360) - 180); return 82 - 5 * smooth(0, 46, d) + 3 * smooth(90, 170, d) }, hiAmp: arcAmp({ at: 0, wide: 9, fade: 26, spots: [[100, 14, .45], [150, 16, .4], [205, 16, .45], [262, 12, .4]] }) }), { strip, fit, uvAt, panel } = kit
export const { HB, fitPaint } = kit
// ---- 舊版那套畫法：瀏海、前面的簾子用。貼圖放在最下面一條
const LILAC = { top: '#c9b0e8', mid: '#e0cef6', low: '#d8c5f1', tip: '#eadaf9', dark: '#b094d8', line: '#6d4f96', lite: '#f3eaff', shell: '#c3aae0', seam: .7, edge: .6, hi: ['#f1e6ff', '#f4eaff', '#f9f2ff', '#ffffff', '#faf4ff'] }
const KO = hairKit({ HB: { x: 0, y: 4608, w: 4096, h: 480, rows: 1, H: 5096 }, SETS: {
  hair: { ...LILAC, fade: [[0, 'rgba(244,222,240,0)'], [.5, 'rgba(246,222,238,.3)'], [1, 'rgba(252,228,232,.62)']] }, side: { ...LILAC }, dark: { ...LILAC },
  inner: { top: '#a98cc9', mid: '#b69ad5', low: '#bda3da', tip: '#c6ade1', dark: '#9273b6', line: '#6b4c90', lite: '#cbb4e4', ramp: [[50, 'top'], [110, 'mid'], [150, 'low'], [200, 'tip']] },
  wall: { top: '#a98cc9', mid: '#b69ad5', low: '#bda3da', tip: '#c6ade1', dark: '#9273b6', line: '#6b4c90', lite: '#cbb4e4', ramp: [[50, '#9576bb'], [66, '#9a7cc0'], [80, '#c9b2e6'], [200, '#c9b2e6']] } },
  gvRows: [[50, 0], [60, .08], [80, .25], [100, .42], [120, .58], [145, .74], [175, .9], [205, 1]],
  glow: { h: 17, step: 1.8, groups: [[-13, 13, 1, .88, 1, .72], [-33, -17, .86, .8, 1, .74], [17, 34, .86, .8, 1, .74], [-58, -42, .75, .55, .8, .68], [41, 58, .75, .55, .8, .68], [-88, -72, .6, .3, .5, .6], [72, 90, .6, .3, .5, .6]] }, hiRow: a => 87 - 10 * smooth(4, 55, Math.abs(((a + 540) % 360) - 180)) })
const OLD = [], WALLS = [], oBK = KO.strip(24, { set: 'dark', seed: 77 }), oWL = KO.strip(40, { set: 'inner', pal: 'wall', seed: 71 }), oIN = KO.strip(130, { set: 'inner', seed: 60 })
export const paintHair = x => { kit.paintHair(x); art(x); KO.paintHair(x) }
// 收攏區的畫法照立繪量：綁帶上方每半個頭高寬 4～5 條深溝、最深的暗面佔三成多，鼓起來的地方亮；後腦上半線少、面大
const ART = [], SH = '#a88cd0', DK = '#8465b1', CORE = '#5f4589', LT1 = '#eee5fe'
const GL2 = [[62, 12, .7, 1], [89, 8, .4, 6], [116, 14, .9, -3], [143, 7, .4, 7], [166, 13, 1, 2], [190, 9, .55, -4], [212, 11, .8, 6], [240, 12, .8, -1], [264, 7, .4, 6], [286, 11, .65, 0]]
function art(x) { for (const { tile, glint, at, fall, groove = [], dim = [], pen = [], lobe = [], seed = 0 } of ART) { const T = kit.STRIPS[tile], X = u => T.x + 5 + u * (T.w - 10), V = r => T.y + 2 + clamp(T.sOf(r)[0] / T.S) * (T.h - 4), px = (T.h - 4) / T.S, one = r => 1 / Math.max(1.2, T.wOf(T.sOf(r)[0])[0])
  const shape = (f, r0, r1, c, al, blur, n = 36) => { const A = [], B = []; for (let i = 0; i <= n; i++) { const k = i / n, r = lerp(r0, r1, k), [a, b] = f(k, r); A.push([a, r]); B.push([b, r]) } x.filter = blur ? 'blur(' + (blur * px).toFixed(1) + 'px)' : 'none'; x.globalAlpha = al; x.fillStyle = c; x.beginPath(); for (const [u, r] of [...A, ...B.reverse()]) x.lineTo(X(u), V(r)); x.closePath(); x.fill(); x.filter = 'none'; x.globalAlpha = 1 }
  x.save(); x.beginPath(); x.rect(T.x, T.y, T.w, T.h); x.clip()
  if (fall) { const [r0, r1, c, al] = fall, g = x.createLinearGradient(0, V(r0), 0, V(r1)); g.addColorStop(0, c + '00'); g.addColorStop(1, c); x.globalAlpha = al; x.fillStyle = g; x.fillRect(T.x, V(r0), T.w, T.h); x.globalAlpha = 1 }
  // 大塊暗面：[哪一側, 寬 0～1, 從哪列, 到哪列, 顏色, 濃度, 最寬的地方 0～1]，兩頭收尖
  for (const [e, w, r0, r1, c = SH, al = 1, pk = .7] of dim) { const d = e ? -1 : 1, b = e ? 1.04 : -.04; shape(k => [b, b + d * (w + .04) * (k < pk ? smooth(0, 1, k / pk) ** 1.1 : 1 - .75 * smooth(0, 1, (k - pk) / (1 - pk)))], r0, r1, c, al, .3) }
  // 鼓面的亮：[中心 u, 半寬, 從哪列, 到哪列, 濃度]
  for (const [u, w, r0, r1, al = .8] of lobe) for (const [m, a] of [[1, .55], [.5, .8]]) shape(k => { const h = w * m * Math.sin(Math.PI * clamp(k)) ** .8; return [u - h, u + h * .8] }, lerp(r0, r1, (1 - m) * .3), lerp(r1, r0, (1 - m) * .3), LT1, al * a, .5)
  // 溝：[u, 從哪列, 到哪列, 到底的半寬（佔片寬）]。往綁帶越來越寬的暗楔，中間再一道更深的、最裡面一條細線
  for (const [u, r0, r1, w, bend = 0] of groove) { const c = k => u + bend * Math.sin(Math.PI * k); shape(k => { const h = w * 1.2 * (.04 + .96 * k ** 1.3); return [c(k) - h, c(k) + h * .8] }, r0, r1, SH, 1, .22); shape(k => { const h = w * .86 * k ** 1.25; return [c(k) - h, c(k) + h * .75] }, lerp(r0, r1, .1), r1, DK, 1, .16); shape((k, r) => { const h = (.12 + .3 * k) * one(r); return [c(lerp(.1, 1, k)) - h, c(lerp(.1, 1, k)) + h] }, lerp(r0, r1, .1), r1, CORE, .9, 0) }
  // 線：[u 起, u 迄, 從哪列, 到哪列, 粗, 顏色]
  for (const [a, b, r0, r1, w, c = '#a78acf'] of pen) shape((k, r) => { const h = w / 2 * Math.max(.05, k < .35 ? Math.sin(Math.PI / 2 * k / .35) : Math.cos(Math.PI / 2 * (k - .35) / .65)) * one(r), u = lerp(a, b, smooth(0, 1, k)); return [u - h, u + h] }, r0, r1, c, 1, 0)
  if (glint && T.ring) { const n = Math.round(T.mw / .55); for (let j = 0; j < n; j++) { const u = (j + .5 + .6 * (H1(seed * 53 + j, 21) - .5)) / n, q = T.ring(u); if (q == null || u < .05 || u > .95) continue; let lo = 52, hi = 120; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; T.sOf(m)[0] < q ? lo = m : hi = m } const p = at(u * 2 - 1, lo, 0).p, A = (Math.atan2(p[0], p[2] + 4) / RAD + 360) % 360; let e = 0, d0 = 0; for (const [c, w, a, dy] of GL2) { const f = 1 - Math.abs(A - c) / w; if (f > 0) { e = a * Math.sin(Math.PI / 2 * f) ** .8; d0 = dy } } if (e < .08 || H1(seed * 31 + j, 22) > .5 + .45 * e) continue
      const len = (4 + 13 * H1(seed * 17 + (j >> 1), 23)) * lerp(.35, 1, e), w = lerp(.5, 1.5, H1(seed * 13 + j, 24)) * one(lo), a0 = lo + d0 - len * .55, a1 = lo + d0 + len * .45, c = x.createLinearGradient(0, V(a0), 0, V(a1)); for (const [k, a] of [[0, 0], [.3, .4], [.6, .9], [1, 1]]) c.addColorStop(k, 'rgba(249,244,255,' + a + ')'); shape(k => { const h = w / 2 * (k < .62 ? Math.sin(Math.PI / 2 * k / .62) ** 1.3 : 1 - ((k - .62) / .38) ** 1.75); return [u - h, u + h] }, a0, a1, c, lerp(.45, .95, e), .08, 18) } }
  x.restore() } }
const PANELS = [], IN = strip({ pal: 'inner', flat: 1 }), PIN = strip({ pal: 'pin', flat: 1 }), BK = strip({ pal: 'dark', flat: 1 }), WL = strip({ pal: 'wall', flat: 1 }), leaf1 = leafOf({ lockAt, back: IN }), rowOf = p => [p[0], FLOOR - p[1], p[2]]

// ---- 齊瀏海：從中分往下散開，髮尾是平的。CONV＝每一列往分線收多少；HEMX＝髮尾弧線。六片寬窄不同，隔片往前疊
const CONV = table([[53, .24], [60, .5], [68, .7], [76, .83], [84, .92], [92, .98], [102, 1], [120, 1]]), HEMX = x => 108.4 - .0014 * x * x
const puff = table([[51.5, 0], [55, 1], [62, 2], [74, 2.4], [86, 1.6], [98, .2], [108, -.8]])
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(x, r), r, puff(r)[0] + up - .8 * smooth(24, 34, Math.abs(x))); return { p, n } }
const BC = [-33, -22, -11, 0, 11, 22, 33].map((x, i) => { const h = HEMX(x), J = [h - 24.6, h - 13.6, h - 2.6]; chain('fringe' + i, 190, .12, J.map(r => bangAt(x, r).p)); return { name: 'fringe' + i, at: x, J } })
const BW = [1.15, 1.05, .75, 1.9, 1.2, 1.5]
cutUp(-37.5, 37.5, BW).forEach(([a, c], i) => { const x0 = (a + c) / 2, h = (c - a) / 2
  OLD.push({ tile: KO.strip(200, { set: 'fringe', seed: 3 + i, tip: HEMX(x0) }), back: oBK, vb: true, at: (x, r) => bangAt((x0 + x * h) * CONV(r)[0], r, .3), fingers: [[1, HEMX(x0) + [.5, -1, .4, 0, -1, .4][i], 0, .5 * (H1(0, i) - .5), [.08, .1, .13, .07, .12, .08][i]]], rs: 94, n1: 5, n2: 7, ib: 51, blunt: .1, lift: [.1, .35, .1, .5, .1, .35][i], bulge: .5, th: .8, over: .02, nX: 9, line: .85, skin: (x, r) => nearHead(rowSkin(BC, x0 + x * h, r)) }) })

const fan = (G, S) => { const pt = q => q.length === 2 ? (p => [p[0], FLOOR - p[1], p[2]])(P(q[0], q[1], 1).p) : [Math.abs(q[0]) > 38 ? Math.sign(q[0]) * (38 + (Math.abs(q[0]) - 38) * .55) : q[0], q[1], q[2]], L = G.map(([u, ...Q]) => [u, ...Q.flatMap(pt)]), N = G[0].length - 1, U = table(L)
  const at0 = (u, t) => { const q = U(clamp(u)), T = clamp(t, 0, N - 1), i = Math.min(N - 2, Math.floor(T)), f = T - i, g = k => { if (k < 0) { const a = g(0), b = g(1); return a.map((v, m) => 2 * v - b[m]) } if (k > N - 1) { const a = g(N - 1), b = g(N - 2); return a.map((v, m) => 2 * v - b[m]) } return q.slice(k * 3, k * 3 + 3) }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), p = [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); return [p[0], Y(p[1]), p[2]] }
  const snap = (u, t) => { const p = at0(u, t); if (t > S) return p; const l = level(p); return l < 1.03 ? [p[0] * (1.03 / l) ** .5, p[1], p[2] * (1.03 / l) ** .5] : p }
  const gU = 40, gT = 96, H = range(0, 1, 1 / gU).map(u => range(0, N - 1, (N - 1) / gT).map(t => snap(u, t))); for (let k = 0; k < 3; k++) for (const c of H) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, q) => (c[i - 1][q] + 2 * v + c[i + 1][q]) / 4)
  const pos = (u, t) => { const f = clamp(u) * gU, g = clamp(t, 0, N - 1) / (N - 1) * gT, i = Math.min(gU - 1, Math.floor(f)), j = Math.min(gT - 1, Math.floor(g)); return mixv(mixv(H[i][j], H[i + 1][j], f - i), mixv(H[i][j + 1], H[i + 1][j + 1], f - i), g - j) }
  return { end: N - 1, at: (u, t, up = 0) => { const p = pos(u, t), a = add(pos(Math.min(1, u + .03), t), pos(Math.max(0, u - .03), t), -1), d = add(pos(u, Math.min(N - 1, t + .12)), pos(u, Math.max(0, t - .12)), -1); let n = unit(cross(a, d)); const o = [p[0] * .9, (p[1] - Y(120)) * .5, p[2] + 6]; if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); n = unit(mixv(unit(o), n, smooth(.1, .9, t))); return { p: add(p, n, up), n, row: FLOOR - p[1] } }, gap: (u, t, d) => Math.hypot(...add(pos(clamp(u + d / 2), t), pos(clamp(u - d / 2), t), -1)) / (clamp(u + d / 2) - clamp(u - d / 2)) * d } }
const TF = table([[51.5, .03], [56, 1], [65, 2], [81, 3], [96, 4], [107, 5], [118, 6], [130, 7]]), TB = table([[51.5, .03], [56, 1], [76, 2], [98, 3], [114, 4], [129, 5], [143, 6], [155, 7], [165, 8]])
const crest = (r, z = 0) => .2 + 2.3 * smooth(51.5, 53.4, r) + 3.1 * smooth(51.6, 53.2, r) * Math.exp(-(((r - 53.6) / 6) ** 2)) * smooth(29, 1, z) * lerp(.15, 1, smooth(-30, -4, z)) // 分線兩側鼓起來，中間才有一道凹
const cloth = (F, T, m, u0, u1, up) => (x, r) => { const t = T(r)[0], u = lerp(u0, u1, (x + 1) / 2), uu = clamp(u), q = F.at(uu, t, up(r, u, F.at(uu, t).p[2])); return { p: [m * q.p[0], q.p[1], q.p[2]], n: [m * q.n[0], q.n[1], q.n[2]] } }
// 疊在導線面上的一束：[[u, 格, 浮起], …]、W 半寬；out＝髮尾再往外、往下帶
const LT = {}, tileOf = (k, o) => LT[k] ??= strip({ root: 0, lock: 60, fine: 1, den: 7, wide: 8, hiVar: .5, edge: .42, ...o })
const over = (F, m, L, W, o) => { const q = L.map(([u, t, up], i) => { const p = F.at(clamp(u), t, up + (o.hi || 0) * Math.sin(Math.PI * i / (L.length - 1))).p; return rowOf([m * p[0], p[1], p[2]]) }); PANELS.push(leaf1(q.concat(o.ext || []), W, { line: 0, n: 18, sink: 1.4, l0: 120, hub: [0, Y(105), -8], ...o })) }

// ---- 前面的簾子：中分往兩邊拱起、落下來蓋住瀏海兩端，過了眼尾收尖；後半片從耳朵上面往後收，耳朵露出下半
const GF = fan([
  [0, [-1.6, 53.4, 16.5], [ang(9, 56.5), 56.5], [ang(19.5, 66), 66], [ang(27.4, 82), 82], [ang(31.4, 98), 98], [32.4, 110, 26], [31, 122, 25.5], [24, 136, 28]],
  [.5, [-1.6, 52.8, 12.5], [405, 56], [417, 65], [426, 81], [432, 95], [42, 106, 13], [40, 116, 14.5], [35, 128, 17]],
  [1, [-1.6, 52.4, 8], [426, 55.5], [441, 64.5], [456, 80], [466, 92], [45.5, 102, -11], [45, 112, -10], [42, 124, -7]]], 4)
const FL = {}
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', J = [4.2, 5.1, 6, 7], C = FL[s] = [.1, .5, .9].map((u, i) => { chain('lock' + S + i, 170, .12, J.map(t => { const p = GF.at(u, t).p; return [s * p[0], p[1], p[2]] })); return { name: 'lock' + S + i, at: u, J } })
  const arch = (r, u, z) => crest(r, z) + 1 * smooth(.75, .1, u) * Math.exp(-(((r - 61) / 6) ** 2)), skin = (u0, u1) => (x, r) => rowSkin(C, clamp(lerp(u0, u1, (x + 1) / 2)), TF(r)[0])
  WALLS.push({ s, at: r => GF.at(.045, TF(r)[0], arch(r, .045, GF.at(.045, TF(r)[0]).p[2]) - .2) })
  cutUp(0, .56, [1.7, .55, .95]).forEach(([u0, u1], i) => OLD.push({ tile: KO.strip([260, 110, 170][i], { set: 'side', pal: 'side', under: i === 2 ? [0, .3] : null, seed: 10 + i + (s > 0 ? 0 : 5) }), back: oIN, at: cloth(GF, TF, s, Math.max(0, u0 - (i === 1 ? .025 : 0)), u1 + (i === 1 ? .025 : 0), (r, u, z) => arch(r, u, z) + [.4, 1.1, -.2][i] * smooth(58, 82, r)),
    fingers: [[[1, s > 0 ? 129 : 127, -.42]], [[1, s > 0 ? 120 : 123, -.7]], [[1, s > 0 ? 113 : 111, -.45]]][i], rs: [96, 88, 88][i], n1: 5, n2: 11, ib: 51, lift: [.7, .3, .2][i], bulge: [1.4, .8, 1.2][i], th: [1.8, 1, 1.4][i], nX: [10, 6, 8][i], pw: 1.5, sharp: 1, line: [1.2, .25, .5][i], tipLine: i > 0 ? 1 : 2, skin: skin(u0, u1) }))
}

// ---- 鬢角：耳朵前面貼著皮膚的一層短髮，填滿太陽穴
for (const s of [1, -1]) PANELS.push({ tile: strip({ pal: 'side', seed: 100, lock: 12, fine: 1, root: 0, shine: 0, den: 9 }), back: IN, r0: 78, at: (x, r) => { const q = SK.P(s * lerp(53, 76, (x + 1) / 2), Math.min(r, 124), .7); return { p: [q.p[0], Y(r), q.p[2]], n: q.n } }, fingers: [[1.3, 108, 0], [.9, 116, -.1], [1.7, 102.6, -.1]], rs: 94, n1: 3, n2: 8, bulge: .8, th: .6, nX: 9, sharp: 1, line: .7, skin: HEAD })

for (const s of [1, -1]) PANELS.push(leaf1(range(0, 1, .2).map(k => { const r = lerp(88, 130, k) + (s > 0 ? 0 : 2 * k), p = SK.P(s * lerp(66, 58, k), Math.min(r, 128), lerp(-1.4, 1.6, smooth(0, .45, k))).p; return [p[0], r, p[2]] }), [.1, .7, 1, .9, .5, .08].map(v => v * 2.2), { tile: tileOf('e', { pal: 'side', seed: 104, shine: 0, edge: 0 }), skin: HEAD, hub: [0, 0, 0], n: 14, sink: .4, line: .6, l0: 125, th: .7, bulge: .7 }))

// 耳朵上面：從分線往後梳，經過耳朵上緣（第 104 列）上方，繞到耳後，髮尾收在後面大片的前緣底下，所以看不到任何尖角
const ES = fan([
  [0, [-1.4, 52.6, 11], [38, 56], [54, 75], [62, 90.5], [76, 100.2], [94, 102.8], [42, 108, -15.5], [39, 117, -20]],
  [.5, [-1.3, 52.3, 9.5], [50, 56], [72, 74], [84, 89], [95, 97.5], [105, 101], [43, 108, -20], [38, 117, -24]],
  [1, [-1.2, 52, 8], [62, 56], [90, 74], [103, 88], [111, 95], [116, 100], [42, 106, -26], [36, 114, -30]]], 5), TE = table([[51.5, .03], [56, 1], [74, 2], [88, 3], [98, 4], [106, 5], [114, 6], [124, 7]])
// 髮際線：最下面那片的下緣拉成四束尖尾，長、短、長、短（[從哪列, 到哪列, 往下幾單位, 往後幾單位]）；短的在耳朵正上方，長的在耳朵前面和耳朵後面，都不蓋到耳朵
const TOOTH = [[97, 105, 2.4, 2], [105, 113.8, 1.8, 2]]
const bite = r => { for (const [a, z, d, k] of TOOTH) if (r >= a && r < z) { const f = (r - a) / (z - a), q = Math.sin(Math.PI * f) ** 1.4; return [d * q, k * q] } return [0, 0] }
for (const s of [1, -1]) cutUp(0, 1, [1.15, .6, 1.3, .7, 1]).forEach(([u0, u1], i) => { const hi = i % 2; PANELS.push({ tile: strip({ pal: 'back', seed: 110 + i + (s > 0 ? 0 : 6), lock: hi ? 60 : 30, vary: 1, fine: .25, wob: .6, root: 6, den: 7, shineL: 11, hl: 'block', calm: .8 }), back: IN, at: (C => i ? C : (x, r) => { const q = C(x, r), [d, k] = bite(r + (s > 0 ? 0 : .5)).map(v => v * smooth(-.1, -1, x) ** 1.2); return { p: [q.p[0] - s * .42 * d, q.p[1] - d, q.p[2] - k], n: q.n } })(cloth(ES, TE, s, Math.max(0, u0 - (hi ? .05 : 0)), Math.min(1, u1 + (hi ? .05 : 0)), (r, u, z) => crest(r, z) - .35 - .55 * smooth(53, 62, r) + (hi ? 1.3 : 0) * smooth(56, 84, r) * smooth(120, 108, r) - 1.5 * smooth(106, 122, r))),
  fingers: [[1, 124]], rs: i ? 112 : 114.4, n1: i ? 14 : 44, n2: 3, blunt: .1, lift: 0, bulge: hi ? 1.1 : 1.4, th: 1.2, over: 0, nX: 8, line: 0, ib: 74, skin: HEAD }); ART.push({ tile: PANELS[PANELS.length - 1].tile, fall: [104, 113, '#9f83ca', .75], glint: 1, at: PANELS[PANELS.length - 1].at, seed: 60 + i }) })

// 尖尾後面的深色裡層：把頭皮蓋住，下緣也有長短；比耳朵裡面，不會蓋到耳朵
for (const s of [1, -1]) { const m = s > 0 ? 0 : 1
  PANELS.push({ tile: strip({ pal: 'burn', seed: 130 + m, lock: 7, fine: 1, root: 0, shine: 0, den: 9 }), back: IN, r0: 90, at: (x, r) => { const z = lerp(10, -15, (x + 1) / 2) - .3 * (r - 97), sk = z > 4 ? lerp(35.4, 34.8, smooth(4, 12, z)) : lerp(33, 35.4, smooth(-12, 4, z)); return { p: [s * lerp(43, sk + .8, smooth(90, 103, r) ** .8), Y(r), z], n: unit([s, -.25, 0]) } }, fingers: [[1, 102.8, .03]], blunt: 1, rs: 101, n1: 4, n2: 5, bulge: .4, th: .5, nX: 15, sharp: 1, line: 0, skin: HEAD }) }

const TX = table([[88, 33.4, 35.1, 35.9], [100, 33.6, 35.2, 35.9], [108, 33, 34.3, 34.9], [116, 32.1, 32.9, 33.1], [126, 29, 29.9, 30], [134, 27, 27.8, 28]]), skinAt = (r, z) => { const [a, b, c] = TX(r); return z > 12 ? lerp(b, a, clamp((z - 12) / 8)) : lerp(c, b, clamp((z - 6) / 6)) }
for (const s of [1, -1]) { const m = s > 0 ? 0 : 1
  for (const [L, W, up, k] of [
    [[[4.6, 91], [4.5, 100], [4.5, 110], [5.3, 119 - m], [7.4, 129.5 - 2 * m]], [2.4, 3.3, 2.7, 1.5, .06], .7, 0],
    [[[9.4, 91], [9.4, 98], [9.9, 104], [11, 110 + m], [13, 116 + 2 * m]], [2.4, 3, 2.2, 1.1, .06], 1.2, 1],
    [[[.8, 92], [.6, 97], [.5, 101.5], [.9, 105.5 - m], [2, 109.5 - m]], [2, 2.6, 2, 1, .06], 1.3, 2]])
    PANELS.push(leaf1(L.map(([z, r], i) => [s * (skinAt(r, z) + up - (i ? 0 : .8)), r, z]), W, { tile: tileOf('burn' + k, { pal: 'temple', seed: 120 + k, shine: 0, edge: .2 }), skin: HEAD, hub: [0, 0, 0], n: 16, sink: .3, line: .55, l0: 112, th: .6, bulge: .6 }))
 }

// ---- 收到左肩的那一大片：從分線斜著往她左下方走，全部集中到綁的地方
const K = [31, 161, 17]   // 綁的位置 [x, 列, z]
const GA = fan([
  [0, [-1.2, 52, 9], [52, 56], [80, 76], [99, 97], [47.4, 111.5, -18.5], [46.4, 124, -15.5], [40.6, 138, -2], [36, 151, 11.5], [32.4, 159.5, 21.5]],
  [.14, [-1.2, 52, 6], [66, 56], [88, 76], [108, 98], [50.6, 113, -24.8], [55, 127, -22], [55, 141, -9], [46.5, 153, 9], [35.6, 160, 20]],
  [.3, [-1.2, 51.9, 2], [90, 56], [102, 76], [117, 100], [45, 117, -33], [53.5, 133, -31], [56, 147, -15], [45.5, 156.5, 4], [36.8, 161, 17.5]],
  [.47, [-1.2, 51.8, -4], [128, 56], [132, 76], [133, 101], [39, 120, -43], [47.5, 136.5, -39], [50.5, 151, -22], [42.5, 159, 0], [36, 162.5, 14.5]],
  [.64, [-1.2, 51.7, -9], [166, 56], [162, 76], [152, 101], [23, 123, -51], [33, 140, -44], [40.5, 154, -28], [38, 161.5, -5], [33, 163.5, 12.5]],
  [.82, [-1, 51.7, -9], [210, 56], [198, 76], [182, 101], [0, 121, -54], [13, 138, -48.5], [27, 153.5, -33], [32.5, 162.5, -9.5], [29, 163.5, 13]],
  [1, [-.6, 51.7, -5], [250, 56], [240, 76], [220, 101], [-30, 118, -46], [-20, 131, -47.5], [4, 148, -40], [24, 160.5, -16], [27, 162.5, 15.5]]], 3)
const gaUp = (r, u, z) => crest(r, z) + 2 * smooth(80, 97, r) * smooth(120, 104, r) * smooth(.36, .1, u) + 2.2 * smooth(.18, .34, u) * smooth(126, 146, r) * smooth(163, 153, r)
// 綁帶：軸心和方向。貼近綁帶時離軸不能超過 6.2，頭髮才會被勒進去，不會戳到外面
const BAND = [K[0] + .2, Y(158.8), 16.6], BD = unit([.12, -.82, .56]), pinch = q => { const v = add(q.p, BAND, -1), h = v[0] * BD[0] + v[1] * BD[1] + v[2] * BD[2], w = add(v, BD, -h), L = Math.hypot(...w), m = 6 + 3.4 * Math.max(0, -h - .4) ** .92, k = L > m ? m / L : 1; return k < 1 ? { ...q, p: add(add(BAND, BD, h), w, k) } : q }
const GAW = [1.25, .42, 1.5, .55, 1.15, .4, 1.7, .8], GAG = [[.45], [], [.34, .68], [], [.55], [], [.3, .62], [.5]]
cutUp(0, 1, GAW).forEach(([u0, u1], i) => { const hi = i % 2 && i < 7, e = hi ? .02 : .006, a = Math.max(0, u0 - e), c = Math.min(1, u1 + e), G = GAG[i], tile = strip({ pal: 'gath', seed: 20 + i, lock: 60, fine: 0, lineK: .5, wob: .6, root: 6, den: 6.5, shine: 0, shade: 0, lit: .5 })
  const relief = (r, f) => { const A = table([[56, 0], [72, 1.4], [96, 3], [132, 3.4], [150, 2.6], [162, 1]])(r)[0]; let h = A * (1 - Math.abs(2 * f - 1) ** 2.4) + (hi ? 1.7 * smooth(58, 88, r) * smooth(163, 150, r) : 0); for (const g of G) h -= 1.7 * smooth(118, 142, r) * smooth(164, 156, r) * Math.exp(-(((f - g) / .11) ** 2)); return h }
  PANELS.push({ tile, back: IN, at: (C => (x, r) => pinch(C(x, r)))(cloth(GA, TB, 1, a, c, (r, u, z) => gaUp(r, u, z) + relief(r, clamp((u - a) / (c - a))))),
    fingers: [[1, 168]], rs: 157, n1: 28, n2: 5, blunt: .04, sharp: .1, lift: 0, bulge: .9, th: 1.7, over: .01, nX: hi ? 7 : 12, line: .85, tipLine: i ? 0 : 1, ib: 56, skin: HEAD, seam: 1 })
  const q = (k, j) => H1(i * 7 + j, k), inner = G.map((g, j) => [g, 116 + 12 * q(1, j), 168, .12 + .05 * q(2, j), .05 * (q(3, j) - .5)]), ed = hi ? .32 : .17
  ART.push({ tile, seed: i, glint: 1, at: PANELS[PANELS.length - 1].at, groove: [[-.01, 104 + 14 * q(4, 0), 168, ed], [1.01, 100 + 16 * q(5, 0), 168, ed], ...inner],
    lobe: [0, ...G].map((g, j) => { const z = [...G, 1][j]; return [(g + z) / 2, (z - g) * .24, 104 + 14 * q(6, j), 148 + 5 * q(7, j), hi ? .4 : .8] }),
    dim: [...(i === 0 ? [[0, .4, 94, 150, '#b39ad9', 1, .45], [0, .17, 98, 142, DK, .8, .4]] : []), ...(i === 7 ? [[1, .8, 84, 160, SH, 1, .6], [1, .45, 100, 160, DK, 1, .6]] : []), ...(!hi && i && i < 7 ? [[i === 4 ? 0 : 1, [0, 0, .3, 0, .42, 0, .24][i], 56, [0, 0, 128, 0, 134, 0, 120][i], SH, 1, .5], [i === 4 ? 0 : 1, [0, 0, .12, 0, .2, 0, .1][i], 60, 124, DK, .85, .5]] : [])],
    pen: hi ? [] : [[.4 + .2 * q(8, 0), .36 + .2 * q(8, 1), 58, 96 + 16 * q(9, 0), .8], [.012, .016, 53, 122, 1.7, '#8f72bc'], [.988, .984, 54, 118, 1.4, '#9a7ec6']] }); if (!hi) ART[ART.length - 1].lobe.push([[.5, 0, .36, 0, .62, 0, .42, .4][i], [.13, 0, .16, 0, .1, 0, .2, .1][i], [68, 0, 66, 0, 72, 0, 64, 70][i], [92, 0, 98, 0, 92, 0, 104, 90][i], .8]) })

// ---- 她右邊鬆鬆垂下來的一片：耳朵後面落到肩膀上，髮尾往裡收
const GR = fan([
  [0, [1.2, 52, 9], [-50, 56], [-76, 76], [-101, 98], [-48.6, 112, -20.5], [-52, 126, -20], [-51, 139, -19], [-45, 151, -21], [-33, 161, -25]],
  [.5, [1.2, 51.8, 3], [-84, 56], [-100, 76], [-114, 101], [-48, 117, -33.5], [-49.5, 131, -36], [-42, 144, -38.5], [-27, 154, -39.5], [-6, 160.5, -37]],
  [1, [1.2, 51.8, -3], [-114, 56], [-122, 76], [-138, 101], [-33, 120, -46], [-30, 133, -48], [-15, 143, -45], [2, 151, -40], [16, 157, -35]]], 3)
const JR = [3.4, 4.5, 5.7, 6.8, 8], RC = [.08, .36, .64, .92].map((u, i) => { chain('lockR' + i, 95, .2, JR.map(t => GR.at(u, t).p)); return { name: 'lockR' + i, at: u, J: JR } }), rs = (u, t) => rowSkin(RC, clamp(u), t), grUp = (r, u, z) => crest(r, z) + 1.8 * smooth(80, 97, r) * smooth(118, 103, r) * smooth(.8, .3, u)
cutUp(0, 1, [1.1, .45, 1.5, .8]).forEach(([u0, u1], i) => { const hi = i === 1 || i === 3, a = Math.max(0, u0 - (hi ? .035 : .01)), c = Math.min(1, u1 + (hi ? .035 : .01)), tile = strip({ pal: 'gath', seed: 30 + i, lock: 60, fine: 0, lineK: .5, root: 6, den: 6.5, shine: 0, shade: 0, lit: .5 }), q = k => H1(40 + i, k)
  ART.push({ tile, seed: 30 + i, glint: 1, at: (x, r) => cloth(GR, TB, 1, a, c, grUp)(x, r), groove: [[-.01, 104 + 14 * q(1), 170, hi ? .22 : .14], [1.01, 98 + 14 * q(2), 170, hi ? .26 : .16], ...(hi ? [] : [[.44 + .16 * q(3), 122 + 8 * q(4), 168, .09]])], lobe: [[.32, .12, 100, 146, .8], ...(hi ? [] : [[.72, .1, 106, 150, .7]])], dim: i === 3 ? [[1, .9, 84, 168, SH, .9, .7], [1, .42, 100, 168, DK, .8, .7]] : i === 0 ? [] : [[1, .24, 60, 122, SH, .8, .4]], pen: hi ? [] : [[.45, .5, 58, 104, .8]] })
  PANELS.push({ tile, seam: 2, back: IN, at: cloth(GR, TB, 1, a, c, (r, u, z) => grUp(r, u, z) + (hi ? 1.6 : 0) * smooth(54, 82, r) + (i === 0 ? 2.6 : 0) * smooth(64, 92, r) + table([[56, 0], [72, 1.2], [96, 2.6], [150, 3], [166, 1.4]])(r)[0] * (1 - Math.abs(2 * clamp((u - a) / (c - a)) - 1) ** 2.4)),
  fingers: [[[1, 165.5, .1]], [[1, 165, .1]], [[1.4, 164, 0], [.7, 162, 0]], [[1, 164, 0]]][i], rs: [130, 142, 146, 136][i], n1: 13, n2: 12, lift: 0, bulge: 1, th: 2, over: .03, nX: 10, line: .85, ib: 56, pw: 1.6, sharp: .9, skin: (x, r) => rs(lerp(u0, u1, (x + 1) / 2), TB(r)[0]) }) })
// 往外翹出來的髮尾：她右邊兩束、耳後一束（輪廓才不是一顆光滑的球）
for (const [Q, W, u, pal] of [[[[-41, 98, -25], [-48.5, 113, -23.5], [-52, 127, -20.5], [-53.6, 140, -17], [-53.4, 150, -14], [-55, 157, -12], [-58, 161, -11]], [.4, 3.4, 5.6, 6.6, 6, 4, .4], .05, 'back']])
  PANELS.push(leaf1(Q, W, { tile: tileOf('h' + pal, { pal, seed: 90, shine: 0, edge: 0 }), hub: [0, Y(130), -8], sink: 1.2, line: .9, n: 16, skin: t => rs(u, lerp(4, 8, t)) }))
// 右邊那片和後腦中間的內層：從後面看不會看到空的
PANELS.push({ tile: strip({ pal: 'low', seed: 33, lock: 22, root: 0, shine: 0, den: 5 }), back: IN, r0: 78, at: (x, r) => { const c = (x + 1) / 2, t = TB(r)[0], A = GA.at(.92, t, -.6), B = GR.at(.8, t, -.6), n = unit(mixv(A.n, B.n, c)); return { p: add(add(mixv(A.p, B.p, c), [0, -1, 0], 9 * Math.sin(Math.PI * c) * smooth(90, 150, r)), n, -1.5), n } }, fingers: [[1, 154]], rs: 144, n1: 14, n2: 4, ib: 80, lift: 0, bulge: .8, th: 1.4, nX: 9, line: .8, skin: (x, r) => { const c = (x + 1) / 2, o = { head: 1 - c }; for (const [n, w] of rs(.8, TB(r)[0])) o[n] = (o[n] || 0) + w * c; return Object.entries(o) } })
for (const s of [1, -1]) PANELS.push({ tile: strip({ pal: 'ear', seed: 36, lock: 16, root: 0, shine: 0, den: 6 }), back: IN, r0: 94, at: (x, r) => { const q = SK.P(s * 108, Math.min(r, 124), -.4).p, w = smooth(114, 106, r), a = [lerp(q[0] * lerp(1, .5, smooth(120, 136, r)), s * 33.2, w), Y(r), lerp(q[2], -5.5, w)], F = s > 0 ? GA : GR, e = F.at(.05, TB(r)[0], lerp(-1, -1.8, smooth(116, 138, r))).p, c = (x + 1) / 2, k = s > 0 ? c : 1 - c, p = mixv(a, [e[0], Y(r), Math.min(e[2], a[2] + 2)], k); return { p: add(p, [0, 0, -1], 2.4 * Math.sin(Math.PI * k)), n: unit([s * .55, 0, .85]) } }, fingers: [[1, s > 0 ? 162 : 150]], rs: 140, n1: 9, n2: 4, blunt: 1, lift: 0, bulge: .3, th: .5, nX: 7, over: 0, line: 0, skin: HEAD })
// 耳後露出來的一小塊皮膚：補一片深色內層髮
for (const s of [1, -1]) PANELS.push(leaf1(range(0, 1, .2).map(k => { const r = lerp(98, 130, k), p = SK.P(s * lerp(109, 113, k), Math.min(r, 128), .9).p; return [p[0], r, p[2]] }), [.8, 1, 1, .9, .7, .3].map(v => v * 4.2), { tile: tileOf('low', { pal: 'low', shine: 0, edge: 0, seed: 91 }), skin: HEAD, line: 0, n: 10 }))
// 耳後底層：深色，頸子旁邊才不會空一塊
for (const s of [1, -1]) for (const [a, r0, r1, w] of [[126, 112, 152, 6], [138, 114, 154, 6]]) PANELS.push(leaf1(range(0, 1, .25).map(k => { const p = SK.P(s * (a + 6 * k), Math.min(lerp(r0, r1, k), 128), lerp(-1, 3, k)).p; return [p[0], lerp(r0, r1, k), p[2]] }), [.8, 1, 1, .7, .2].map(v => v * w), { tile: tileOf('low', { pal: 'low', shine: 0, edge: 0, seed: 91 }), skin: HEAD, line: 0 }))

// ---- 低側馬尾：一圈切成幾片，上面共用邊、下面分開。貼圖用 60～200 列
const SP = table([[0, 31.6, 165, 20.5], [.08, 33.4, 175, 28.5], [.18, 35.6, 185, 35], [.3, 38, 196, 39], [.44, 39.6, 209, 42], [.6, 38.6, 224, 43], [.78, 34, 242, 43], [.9, 29, 254, 42.4], [1, 23, 263, 42]]), GW = table([[0, 6, 5.4], [.04, 7.6, 6.4], [.09, 11, 8.4], [.16, 14, 9.6], [.28, 15.8, 10], [.48, 13.4, 8.6], [.7, 8.6, 6], [.88, 4, 3], [1, 1.6, 1.4]])
const tail = (t, a, k = 1) => { const c = SP(t), e = SP(Math.min(1, t + .02)), f = SP(Math.max(0, t - .02)), d = unit([e[0] - f[0], f[1] - e[1], e[2] - f[2]]), sx = unit(cross([0, 0, 1], d)), X = sx[0] < 0 ? sx.map(v => -v) : sx, z0 = cross(X, d), Z = z0[2] < 0 ? z0.map(v => -v) : z0, [w, h] = GW(t), ca = Math.cos(a), sa = Math.sin(a); return { p: [0, 1, 2].map(i => [c[0], Y(c[1]), c[2]][i] + X[i] * sa * w * k + Z[i] * ca * h * k), n: unit([0, 1, 2].map(i => X[i] * sa * h + Z[i] * ca * w)), row: c[1] } }
const PT = r => (r - 60) / 140, PJ = range(.04, 1, .12), PA = cutUp(-Math.PI, Math.PI, [1, .85, 1.3, .95, 1.4, 1]), PE = [.86, .92, .95, 1, .97, .9], PO = [-2.5, -1.5, -1, 0, 1, 1.5]
const tailAt = (a, T, k, out, end) => { const q = tail(T, a - .35 * T, k); return { p: add(q.p, [1, 0, .2], 2.4 * Math.sin(T * 7) * smooth(.15, .6, T) + out * smooth(.46, 1, T / end) ** 1.5), n: q.n } }
const PC = PA.map(([a0, a1], i) => { const am = (a0 + a1) / 2; chain('pony' + i, 62, .3, PJ.map(t => tailAt(am, t * PE[i], .9, PO[i], PE[i]).p)); return { name: 'pony' + i, am, J: PJ.map(t => t * PE[i]) } })
// 整束只跟左右兩串骨頭：前後兩面用同樣的權重，甩彎時後面那片才不會穿到前面來
const PLR = [{ ...PC[1], at: -1 }, { ...PC[4], at: 1 }], tSkin = (a, T) => rowSkin(PLR, Math.sin(a), T)
cutUp(-2.6, -2.6 + Math.PI * 2, [1.5, .8, 1.5, .8, 1.5]).forEach(([a0, a1], i) => { const hi = i % 2, am = (a0 + a1) / 2, h = (a1 - a0) / 2 * (hi ? 1.25 : 1.06), E = [1, .82, .93, .9, .97][i], O = [0, 3, -1.6, -3, 1.4][i]; PANELS.push({ tile: strip({ pal: 'pony', seed: 45 + i, lock: 20, vary: 1, fine: .2, wob: 1, root: 12, den: 6.5, noRing: 1, shine: 0, glow: { rows: [82, 132], n: 1, w: 9, c: '#faf4ff', al: .75, soft: 1.2 } }), back: PIN, r0: 60, at: (x, r) => { const T = PT(r), a = am + x * h; const q = tailAt(a, T, lerp(.66, 1, smooth(.025, .15, T)), O, E); return { p: add(q.p, q.n, (hi ? 1.6 : 0) * smooth(.08, .3, T)), n: q.n } },
  fingers: [[[.6, 60 + 140 * .84, -.1], [1.7, 200, 0]], [[1, 60 + 140 * E, .5]], [[1.5, 60 + 140 * E, 0], [.6, 60 + 140 * .74, .2]], [[1, 60 + 140 * E, -.5]], [[.6, 60 + 140 * .8, -.2], [1.5, 60 + 140 * E, .1]]][i], rs: [150, 128, 140, 134, 146][i], n1: 10, n2: 15, lift: .2, bulge: 2, th: 2, nX: 12, over: .03, line: 1.1, ib: 51, pw: 1.4, sharp: .95, skin: (x, r) => tSkin(am + x * h, PT(r)) }); ART.push({ tile: PANELS[PANELS.length - 1].tile, groove: [[-.01, 88 + 6 * H1(i, 60), 60, .2], [1.01, 84 + 8 * H1(i, 61), 60, .2], ...(hi ? [] : [[.36, 80 + 8 * H1(i, 62), 60, .1], [.68, 78 + 10 * H1(i, 63), 60, .1]])] }) })
// 馬尾旁邊翹出來的細束
for (const [a, g0, g1, k, out, w] of [[-1.5, .1, .74, 1.05, -9, 2], [1.4, .16, .84, 1.06, 10, 2.2], [.1, .3, .95, 1.08, 6, 1.8]]) PANELS.push(leaf1(range(0, 1, .125).map(v => { const T = lerp(g0, g1, v), q = tail(T, a - .35 * T, lerp(.7, k, smooth(0, .3, v))); return rowOf(add(q.p, [1, .15, .2], out * v ** 2.2)) }), [.3, .8, 1.1, 1.2, 1.15, 1, .8, .5, .1].map(v => v * w), { tile: tileOf('p', { pal: 'pony', seed: 95, shine: 0, edge: 0, den: 7 }), hub: t => { const c = SP(lerp(g0, g1, t)); return [c[0], Y(c[1]), c[2]] }, skin: t => tSkin(a, lerp(g0, g1, t)), n: 20, line: .9 }))
for (const o of PANELS.slice(-3)) o.back = PIN
KO.halo(OLD)
export const hairChains = () => CHAINS

// 頭頂整個往下收一點：舊版的分線比較鼓，收了以後頭頂高度跟舊版一樣
export function hair(b) { const n0 = b.p.length; hair0(b); for (let i = n0 + 1; i < b.p.length; i += 3) { const r = FLOOR - b.p[i], k = .85 * smooth(61, 54, r); if (k) { const m = unit([b.n[i - 1] * (1 - k), b.n[i] * (1 - k) + k, b.n[i + 1] * (1 - k) + k * .35]); b.n[i - 1] = m[0]; b.n[i] = m[1]; b.n[i + 1] = m[2] } b.p[i] -= SQ * smooth(90, 50, r) } } // 分線附近的法線朝上，遠側才不會落進陰影變成一塊灰
const SQ = 4
// 正面頭兩側好幾片的邊疊在一起，每片各畫一條會變成一叢黑線：tipLine 1＝第 100 列以上不畫、2＝上半只留靠臉那半邊
function thinLine(b, o, make) { const n = b.p.length / 3; make(); if (!o.tipLine) return; let a = 9, z = -9; const N = b.p.length / 3, on = i => b.a[i * 4 + 3] > 0; for (let i = n; i < N; i++) if (on(i)) { a = Math.min(a, b.b[i * 4]); z = Math.max(z, b.b[i * 4]) }
  for (let i = n; i < N; i++) if (on(i)) { const r = b.a[i * 4 + 1], u = (b.b[i * 4] - a) / (z - a); b.a[i * 4 + 3] *= Math.max(smooth(98, 108, r), o.tipLine === 2 ? smooth(.6, .3, u) : 0) } }
function hair0(b) {
  fit(PANELS); KO.pack(); b.tag('hair'); shell(b); walls(b); gap(b); for (const o of OLD) thinLine(b, o, () => KO.panel(b, { ...o, line: (o.line ?? 1) * 1.35 })); for (const o of PANELS) { const i0 = b.p.length / 3; thinLine(b, o, () => panel(b, { ...o, line: (o.line ?? 1) * 1.3 })); if (o.seam) { const T = kit.STRIPS[o.tile]; for (let i = i0; i < b.p.length / 3; i++) { const u = (b.b[i * 4] * HB.W - T.x - 5) / (T.w - 10), e = u < -.05 || u > 1.05 ? 0 : smooth(0, .1, Math.min(u, 1 - u)); b.a[i * 4 + 3] *= o.seam === 2 ? lerp(e * .8, 1, smooth(130, 158, b.a[i * 4 + 1])) : lerp(e, 1, smooth(108, 138, b.a[i * 4 + 1])) } } }
  // 眉毛：立繪是從瀏海透出來的，所以做成貼在瀏海表面的一筆，跟瀏海用一樣的骨頭權重（臉上那一道在 look.js 收掉了）
  { const Q = table([[0, 8, 97.4, .12], [.2, 13, 96.6, .52], [.5, 20, 96.6, .52], [.78, 25.6, 98.2, .36], [1, 27.6, 99.4, .06]])
    for (const m of [-1, 1]) b.strand({ id: 0, mat: 'brow', nA: 5, line: 0, calm: .9, pts: range(0, 1, 1 / 14).map(t => { const [x, r, w] = Q(t), q = bangAt(m * x, r, 2.2 + .7 * smooth(0, .25, t) * smooth(1, .8, t)); return { ...q, row: r, w, th: .16, bones: nearHead(rowSkin(BC, m * x, r)) } }), skin: q => q.bones }) }
  // 綁馬尾的黑色布帶：繞三圈，斜斜的
  b.tag('band')
  const c0 = [K[0] + .2, Y(158.8), 16.6], d = unit([.12, -.82, .56]), X = unit(cross(d, [0, 0, 1])), Z = cross(X, d), rad = table([[0, 6.4], [.07, 7.5], [.2, 7.7], [.25, 7.1], [.31, 8.2], [.6, 8.3], [.66, 7.4], [.72, 7.9], [.94, 7.6], [1, 6.2]])
  b.loft({ ts: [0, .07, .2, .25, .31, .45, .6, .66, .72, .94, 1], nA: 24, caps: [true, true], bands: [[-1, 'black']], line: 1, skin: HEAD, point: (t, u) => { const a = u * 6.283, R = rad(t)[0], s = 11.5 * t + (.7 + .5 * t) * Math.sin(a + 2.4 * t); return [0, 1, 2].map(i => c0[i] + d[i] * s + X[i] * Math.cos(a) * R + Z[i] * Math.sin(a) * R * .92) } })
  for (const t of [.25, .66]) b.strand({ id: 0, mat: 'seam', nA: 3, line: 0, calm: .9, skin: HEAD, pts: range(0, 1, 1 / 15).map(u => { const a = u * 6.283, R = rad(t)[0] + .15, s = 11.5 * t + (.7 + .5 * t) * Math.sin(a + 2.4 * t), o = [0, 1, 2].map(i => X[i] * Math.cos(a) + Z[i] * Math.sin(a) * .92); return { p: o.map((v, i) => c0[i] + d[i] * s + v * R), n: o, w: .4, th: .25, row: 0 } }) })
}
// 拱起的簾子和瀏海之間的暗處：從簾子前緣往下接到頭皮的一道牆（舊版的做法）
function walls(b) {
  for (const { s, at } of WALLS) for (const f of [1, -1]) { const R = range(53, 79, 2).map(r => { const { p, n } = at(r), l = .2 + 6 * smooth(52, 55.6, r) * smooth(79, 66, r); return [p, add(p, n, -l * .5), add(p, n, -l)].map(q => [q[0] - .1 * f, q[1], q[2] + .1 * f]).map(q => { const id = b.vert([s * q[0], q[1], q[2]], 'paint', [r, -3, 0], KO.uvAt(oWL, 0, r), HEAD()); b.n.splice(id * 3, 3, -s * .6, .3, .7); return id }) }); for (let i = 0; i + 1 < R.length; i++) for (const k of [0, 1]) { const [a, c, d, e] = [R[i][k], R[i][k + 1], R[i + 1][k], R[i + 1][k + 1]]; s * f > 0 ? b.ix.push(a, c, d, d, c, e) : b.ix.push(a, d, c, d, e, c) } }
  // 分線最高的那一條縫：蓋一小片
  const id = (x, y, z) => { const i = b.vert([x, y, z], 'paint', [53, -3, 0], uvAt(BK, 0, 200), HEAD()); b.n.splice(i * 3, 3, 0, 1, 0); return i }, y = Y(51.6), c = id(0, y + .9, 0), R = range(0, 330, 30).map(a => id(2.6 * Math.sin(a * RAD), y - .3 - .2 * Math.abs(Math.cos(a * RAD)), 2 + 15 * Math.cos(a * RAD))); R.forEach((q, i) => b.ix.push(c, q, R[(i + 1) % R.length]))
}
// 她右邊、領子旁邊：後腦的下緣和裡層中間有一個三角缺口，從頸後補一片同色的
function gap(b) {
  const G = [[-29, 146, 153], [-24, 146, 155.4], [-20, 146, 157.2], [-16.8, 146, 158], [-13, 146, 156.4], [-9, 146, 153.5]]
  for (const f of [1, -1]) { const id = G.map(([x, a, c]) => [a, (a + c) / 2, c].map(r => { const i = b.vert([x, Y(r), -41 - (f < 0 ? .3 : 0)], 'paint', [r, -3, 0], uvAt(IN, 0, 200), [['head', .5], ...rs(.8, TB(r)[0]).map(([n, w]) => [n, w * .5])]); b.n.splice(i * 3, 3, 0, 0, f); return i })); for (let i = 0; i + 1 < id.length; i++) for (const k of [0, 1]) { const [a, c, d, e] = [id[i][k], id[i + 1][k], id[i][k + 1], id[i + 1][k + 1]]; f > 0 ? b.ix.push(a, d, c, c, d, e) : b.ix.push(a, c, d, c, e, d) } }
}
// 底層：貼著頭皮的一片深色，只負責把縫補起來；頭頂中心另外一小片同髮色的蓋住
function shell(b) {
  const cols = range(0, 360, 7.5), n = 14, O = cols.map(a => range(0, n, 1).map(i => { const h = hem(a) - 1.5 - 11 * smooth(50, 68, Math.abs(((a + 540) % 360) - 180)) * smooth(128, 108, Math.abs(((a + 540) % 360) - 180)), r = lerp(51.8, h, (i / n) ** 1.2), { p, n: nn } = P(a, r, -.9), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 200), HEAD()); b.n.splice(id * 3, 3, ...nn); return id }))
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) b.ix.push(O[j][i], O[j][i + 1], O[j + 1][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1])
}
