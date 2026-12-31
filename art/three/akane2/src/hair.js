import { head, CHIN } from './head.js'
import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { nearHead, cutUp, lockAt } from './panel.js'
import { inkKit } from './ink.js'
// 茜的頭髮（2026-12-28 重寫，做法看 git 紀錄（2026-12-31 停用））：從髮圈放射到髮際線的貼頭髮片、從頭頂往她右邊撥的瀏海、兩側到下巴的鬢髮、黑色髮圈、高馬尾
// 尺寸照轉圈影片量；外形、髮際線、骨頭串沿用舊版，畫面全部換成大片
// 貼頭那一層的大小：[列, 半寬, 前, 後]
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 26, 31.5], [64, 29, 30.8, 36], [70, 32.8, 35.8, 41.2], [80, 36.2, 40.2, 46], [90, 37.8, 41.9, 48.4], [100, 38.4, 41.4, 49.4], [110, 38.2, 40, 49.4], [120, 38, 38, 48], [130, 36, 35.6, 44], [140, 33, 32, 33], [150, 30, 29, 30]])
const N = 2.1, RAD = Math.PI / 180
// 後頸的頭髮往內收、貼著脖子，不會像一頂碗懸在外面
const tuck = (row, c) => 1 - .42 * smooth(97, 141, row) * smooth(.05, .75, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 83], [40, 88], [58, 97], [74, 106], [84, 109], [96, 110], [106, 114], [120, 122], [140, 130], [160, 135], [180, 136], [200, 135], [220, 130], [240, 122], [254, 114], [264, 110], [276, 109], [286, 106], [302, 97], [320, 88], [340, 83], [360, 82]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [0, Y(59), -33], TD = [0, .62, -.785] // 馬尾綁的位置（頭頂偏後）和方向（往後上方斜）
const WHORL = P(-4, 55.4, 1)
// ---- 骨頭：每串一條路徑，名稱跟舊的一樣
const CHAINS = [], LOCKS = {}
const lock = (name, path, { bones = 3, stiff = 120, limit = .5, root = 0, parent = 'head' }) => { const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].map((v, k) => v - path[i - 1][k]))); const L = arc[arc.length - 1], T = arc.map(v => v / L), J = range(root, 1, (1 - root) / bones)
  const pts = J.map(t => { let i = 0; while (i < path.length - 2 && T[i + 1] < t) i++; return mixv(path[i], path[i + 1], clamp((t - T[i]) / (T[i + 1] - T[i] || 1))) }); CHAINS.push({ name, stiff, limit, pts }); return LOCKS[name] = { name, bones, J, parent } }
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
const HEAD = () => [['head', 1]]

// ---- 顏色和貼圖（畫法在 ink.js）。ramp：[長度 0～1, 顏色]；lite 亮面、s1／s2 兩階陰影、ink 線、rim 邊緣亮線、gl1／gl2 碎亮片、end／end2 髮尾換色
const INK = '#76261f', GL = { gl1: '#ffa965', gl2: '#ffc592', rim: '#ffb784' }
const SETS = {
  hair: { ramp: [[0, '#dc5b2e'], [.2, '#ef7438'], [.5, '#fb8b4c'], [.72, '#f6803f'], [.9, '#e56634'], [1, '#d2502f']], lite: '#ff9a5c', s1: '#e6643a', s2: '#c44a3a', s3: '#a83a36', ink: INK, ...GL },
  side: { ramp: [[0, '#dc5b2e'], [.2, '#f0763a'], [.48, '#fa8848'], [.7, '#f27a3e'], [.88, '#df5f34'], [1, '#c84a2f']], lite: '#ff9858', s1: '#de5e3a', s2: '#bc443a', s3: '#a03636', ink: INK, ...GL },
  cap: { ramp: [[0, '#cc5029'], [.25, '#e66e35'], [.55, '#ef7a3f'], [.8, '#dd6233'], [1, '#c04a2d']], lite: '#f78a4b', s1: '#c94c38', s2: '#9a303a', ink: '#6c2020', ...GL },
  tail: { ramp: [[0, '#d95c2c'], [.08, '#f0763a'], [.35, '#f88448'], [.62, '#f17c42'], [.8, '#dc5f36'], [1, '#b03e2d']], lite: '#ff9a5c', s1: '#da5a38', s2: '#b04038', ink: INK, end: '#b8443a', ...GL },
  deep: { ramp: [[0, '#dc6236'], [.4, '#dd663c'], [.75, '#c44e3a'], [1, '#9c363c']], lite: '#e4703f', s1: '#c44e3a', s2: '#a03a3c', ink: INK, ...GL },
  leaf: { ramp: [[0, '#e4642f'], [.4, '#f88446'], [.75, '#ee743a'], [1, '#d2502f']], lite: '#ff9a5c', s1: '#d6543a', s2: '#a8363c', ink: INK, ...GL },
  nape: { ramp: [[0, '#ea7339'], [.4, '#ec7239'], [.72, '#dd6233'], [1, '#b8452c']], lite: '#f78a4b', s1: '#c94c38', s2: '#9a303a', ink: '#6c2020', ...GL },
  under: { ramp: [[0, '#c9522f'], [.5, '#bb4732'], [1, '#a03a34']], lite: '#cf5c38', s1: '#ab3f34', s2: '#963434', ink: '#6c2020', ...GL },
  napeIn: { s2: '#b84c30' }, dark: { s2: '#983630' }, slit: { s2: '#c44c2c' }, inner: { s2: '#96343c' }, seam: { ramp: [[0, '#e4683a'], [.35, '#f47e44'], [.7, '#ee763e'], [1, '#c8503a']], lite: '#ff9a5c', s1: '#da5a38', s2: '#b04038', s3: '#96343c', ink: INK, ...GL }, innerT: { s2: '#96343c' }, gapT: { ramp: [[0, '#96343c'], [.3, '#a83c3a'], [.5, '#d05838'], [.8, '#d85e38'], [1, '#b03e36']], lite: '#e46c3e', s1: '#b84638', s2: '#96343c', ink: '#96343c', ...GL },
}
const kit = inkKit({ SIZE: 2048, W: 4096, H: 3840, SETS, hiRow: a => 85 - 9 * smooth(6, 62, Math.abs(((a + 540) % 360) - 180)) }), { strip, fit, uvAt, panel, STRIPS } = kit
export const { HB, fitPaint } = kit
const GROOVE = () => { const B = PANELS.filter(q => q.nohalo).map(q => q.tile); return [
  [B[0], [[212, .1], [260, .02], [300, 0], [352, -.06]], 1.5, 1],
  [B[0], [[222, -.6], [270, -.55], [326, -.42]], 1.1, 1],
  [B[2], [[236, -.34], [300, -.28], [388, -.2]], 1.5, 1],
  [INT[0], [[258, .1], [280, -.02], [300, -.34], [322, -.46], [338, -.5]], 2.6, 1],
  [LT.d0, [[118, -.8], [150, -.82], [184, -.7]], 1.5, 1]] }
export const paintHair = x => { kit.paintHair(x); for (const [i, P, w, side] of GROOVE()) { const s = STRIPS[i], T = table(P), r0 = P[0][0], r1 = P[P.length - 1][0], N = 60
  const shape = (a, b) => { const L = [], R = []; for (let k = 0; k <= N; k++) { const t = k / N, r = lerp(r0, r1, t), [u, v] = uvAt(i, T(r)[0], r), h = w * Math.sin(Math.PI * t ** .8) ** .8 * (s.w - 10) / Math.max(1, s.wOf(s.sOf(r)[0])[0]); L.push([u * HB.W + a * h, (1 - v) * HB.H]); R.push([u * HB.W + b * h, (1 - v) * HB.H]) } x.beginPath(); for (const p of [...L, ...R.reverse()]) x.lineTo(...p); x.fill() }
  x.save(); x.beginPath(); x.rect(s.x, s.y, s.w, s.h); x.clip(); x.fillStyle = '#da5a38'; side > 0 ? shape(-.5, 1.9) : shape(-1.9, .5); x.fillStyle = '#96343c'; shape(-.5, .5); x.restore() } }
const PANELS = [], INS = [0, 1, 2, 3].map(() => strip({ pal: 'inner', flat: 1 })), INT = [0, 1, 2, 3].map(i => i ? strip({ pal: 'innerT', flat: 1 }) : strip({ pal: 'gapT', seed: 171, lock: 20, root: 0, den: 3.4, fine: 0, lineK: 1.6, noRing: 1, shine: 0 })), BK = strip({ pal: 'dark', flat: 1 }), NK = strip({ pal: 'napeIn', flat: 1 })
// 位置寫成函數 G，法線用差分算；o 給大概朝外的方向，只用來決定正反
const facet = (G, o) => (x, r, t = 0, q = null) => { const e = .04, h = .7, dt = t > 0 ? h / 60 : 0, p = G(x, r, t, q), a = add(G(x + e, r, t, q), G(x - e, r, t, q), -1), d = add(G(x, r + h, Math.min(1, t + dt), q), G(x, r - h, Math.max(0, t - dt), q), -1), m = o(x, r); let n = cross(a, d); if (Math.hypot(...n) < 1e-3) return { p, n: m }; n = unit(n); return { p, n: n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? n.map(v => -v) : n } }

// ---- 貼頭往後梳的髮片：從髮圈放射到髮際線。r＝假的列數，52 在髮圈、118 在髮際線
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir(TIE), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
const CH = [[0, 60], [14, 61], [42, 76], [66, 92], [80, 106], [90, 106], [100, 113], [110, 124], [122, 130], [140, 133], [160, 133.5], [180, 134.5]], chem = a => { const d = Math.abs(((a + 540) % 360) - 180); return across(CH, d) }
const capAt = (a, r, out = 0) => { if (r > 119) { const q = capAt(a, 119, out), q1 = capAt(a, 115, out), D = 27, t = clamp((r - 119) * 1.4 / D, 0, 1.2), T0 = add(q.p, q1.p, -1).map(v => v / Math.hypot(...add(q.p, q1.p, -1)) * D * 1.1), h = P(a, Math.min(FLOOR - q.p[1] + D, 138), 0).p, d = unit([h[0], 0, h[2] + 4]), E = [h[0] + d[0] * 2.6, q.p[1] - D, h[2] + d[2] * 2.6], T1 = [d[0] * 9, -D * 1.1, d[2] * 9], t2 = t * t, t3 = t2 * t; return { p: q.p.map((v, m) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * T0[m] + (3 * t2 - 2 * t3) * E[m] + (t3 - t2) * T1[m]), n: unit(mixv(q.n, [d[0], .15, d[2]], smooth(0, .7, t))) } } const v = clamp((r - 52) / 66, 0, 1.12), p = cast(unit(mixv(from, dir(P(a, chem(a)).p), v))), n = normal(p); return { p: add(p, n, out + 1 * smooth(0, .15, v) - lerp(2.4, 5, smooth(100, 150, Math.abs(((a + 540) % 360) - 180))) * smooth(.6, 1.04, v) ** 1.3), n } }
cutUp(74, 286, [1, 1.5, .8, 1.6, 1.2, 1.6, .8, 1.5, 1]).concat(cutUp(286, 434, [1, 1.2, 1])).forEach(([a0, a1], i) => { const am = (a0 + a1) / 2, ah = (a1 - a0) / 2
  PANELS.push({ at: (x, r) => capAt(am + x * ah, r), tile: strip({ pal: 'cap', seed: 20 + i, lock: 13, fine: 0, root: 8, den: i < 9 ? 8 : 5, shineL: 9, skipK: .4, calm: .7, hiVar: .7, arc: 1, noRing: 1, shineAt: .46, ...(i > 8 || i === 4 ? { shine: 0 } : {}) }), back: i > 0 && i < 8 ? NK : BK, rs: i < 9 ? [115, 117, 110, 106, 112, 106, 110, 117, 115][i] : 104, n1: 9, n2: 9, pw: i === 1 || i === 7 ? 1.25 : i > 0 && i < 8 ? 1.9 : 3, sharp: i > 0 && i < 8 ? .82 : .8, fingers: i < 9 ? [[[1, 127, .25]], [[1, 128, .7]], [[1, 135, -.1]], [[1, 131.5, 1]], [[1, 138, .2]], [[1, 133, -.9]], [[1, 136.5, .35]], [[1, 129.5, -.6]], [[1, 127, -.25]]][i] : [[1, 118, 0]], lift: [.1, 1, .2, .9, 0, .9, .2, 1, .1, 0, .2, 0][i], bulge: 1.5, th: 1, over: .2, nX: 9, line: 1, skin: HEAD }) })

// ---- 瀏海：從頭頂前面一點散開，往她右邊撥。c＝0 她右邊太陽穴、1 額頭左邊的開口；v＝0 根部、1 髮尖
// 每一束先往她左邊鼓出去，再往右邊掃，所以右邊緣就是額頭開口的那條弧線。[c, 髮尖角度, 髮尖列, 中間往左鼓幾度]
const EDGE = [[0, -84, 113, 0], [.06, -78, 110.5, 0], [.13, -70, 110, 1], [.2, -61, 110, 2], [.27, -53, 110.5, 3], [.34, -44, 111, 5], [.41, -36, 111.5, 7], [.48, -29, 112, 8], [.55, -22, 113, 10], [.62, -15, 113.5, 11.5], [.7, -8, 113, 13], [.77, -3, 112, 14.5], [.85, 2, 110, 16], [.92, 6, 107, 17], [1, 8.5, 104, 18.5]]
const EDGER = EDGE.map(q => [q[0], q[2]]), EDGEB = EDGE.map(q => [q[0], q[3]]), edgeA = c => across(EDGE, c), edgeR = c => across(EDGER, c)
const puff = table([[60, .8], [64, 2.2], [70, 3.2], [78, 4.1], [88, 4.4], [98, 3.9], [106, 3.2], [114, 2.6], [122, 2.4]])
const bangAt = (c, v, up = 0) => { const a = lerp(lerp(-26, 14, c), edgeA(c), v ** .92) + across(EDGEB, c) * Math.sin(Math.PI * Math.min(1, v) ** .9), r = lerp(60.4, edgeR(c), v), k = 1 - .68 * smooth(26, 80, Math.abs(a)); const { p, n } = P(a, Math.min(r, 124), puff(r)[0] * k + up); return { p: [p[0], Y(r), p[2]], n, row: r } }
const BC = [.0, .14, .29, .44, .58, .72, .86, 1].map((c, i) => { const J = [.5, .74, 1]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(v => bangAt(c, v).p) }); return { name: 'fringe' + i, at: c, J } })
const toWhorl = (q, v, k = 1, z = .2) => { const e = (1 - smooth(0, z, v)) * k; if (!e) return q; const p = mixv(q.p, WHORL.p, e); return { p: add(p, q.n, 3 * e * (1 - e)), n: unit(mixv(q.n, WHORL.n, e)) } }
const bv = r => clamp((r - 53.5) / 58.5, 0, 1.25), bG = (c, r, up = 0) => { const v = bv(r); return toWhorl(bangAt(clamp(c, -.06, 1.03), v, up), v) }
const rootUp = (c, r) => 2.3 * smooth(54.5, 60, r) * (1 - smooth(66, 86, r)) * smooth(-.05, .3, c) * (.55 + .45 * Math.abs(Math.sin((c * 3.6 + .15) * Math.PI)))
const bang = (c0, c1, o) => PANELS.push({ at: (x, r, t = 0) => { const c = lerp(c0, c1, (x + 1) / 2); return bG(c, r, (o.up || 0) * smooth(54, 70, r) + rootUp(c, r) - .9 * t * t) }, ib: 55, back: BK, n1: 6, n2: 11, bulge: 1.3, th: 1, nX: 9, sharp: .74, skin: (x, r) => nearHead(rowSkin(BC, clamp(lerp(c0, c1, (x + 1) / 2)), Math.min(1, bv(r)))), ...o, tile: strip({ pal: 'hair', seed: o.seed, fine: o.fine ?? .35, lock: o.lock || 60, root: 8, den: 10, short: 1, shineL: 14, hiVar: .5, arc: 1, join: .08, crisp: .7 }) })
bang(-.02, .34, { w: 230, seed: 1, rs: 94, lift: .1, bulge: 1.2, nX: 11, pw: 1.7, sharp: .9, under: [1, .22], fingers: [[.55, 101, -.2], [1.5, 107, -.5], [.7, 104.5, -.9]] })
bang(.32, 1.03, { w: 420, seed: 2, rs: 86, lift: .8, up: .4, bulge: 1.6, nX: 18, pw: 1.7, sharp: .92, crease: [[.24, 63, 100, 5, -.03, .4], [.46, 60, 104, 6, -.02, .5], [.62, 66, 96, 4, .02, .35], [.8, 62, 100, 5, .04, .45]], fingers: [[1.5, 107.6, -.26], [.65, 103, -.3], [1.35, 108.6, -.34], [.6, 101.5, -.36]] })

// ---- 臉旁：從頭頂分線往兩側撥，蓋到耳朵前面，順著臉頰垂到下巴。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1.5, 60.4], [1, 8, 63], [2, 13.5, 69.5], [3, 17.4, 78.5], [4, 20.6, 89], [5, 26.6, 100]]), EX = table([[0, 48, 56], [1, 57, 60], [2, 67, 67], [3, 76, 76], [4, 82, 86], [5, 86, 96]])
const INL = table([[6, 32.6, 109, 25], [7, 33.4, 117, 22.4], [8, 32.4, 125.5, 21.6], [9, 30, 134.5, 21.4], [10, 26.8, 143, 20.6], [11, 22.6, 151, 17], [12, 21, 159.5, 15]]), EXL = table([[6, 40.6, 105.5, 2.6], [7, 41.6, 114.5, 4.4], [8, 40.8, 124, 5], [9, 38, 133, 5], [10, 34, 142, 5.4], [11, 29, 151, 7], [12, 26.4, 160, 10.5]])
const GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 5) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); return P(a, r, lerp(1, 2.6, smooth(0, 2.6, t)) + bow * .7).p }
    const k = Math.max(6, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); return [q[0] + 3 * bow * (1 - .5 * smooth(10, 12, k)), Y(q[1]), q[2] + 2.4 * bow] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit(cross(a, d)); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const RT = table([[53, 0], [61.5, 1], [68, 2], [77, 3], [87.5, 4], [98, 5], [107, 6], [116, 7], [125, 8], [134, 9], [142.5, 10], [151, 11], [160, 12]])
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = [.06, .34, .64, .93].map((u, i) => { const J = range(6.4, 12, 1.4); CHAINS.push({ name: 'lock' + S + i, stiff: 110, limit: .3, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  const E = [[31.8, 117, 24.4], [31.6, 124, 25.8], [29.8, 131, 27], [26.6, 137.5, 27.6]], T0 = [[78, 86, 3.2], [82, 96, 4.4], [86, 105, 5], [91, 112, 5], [98, 116.5, 3.6]]
  lock(`cheek${S}0`, [4.4, 5, 5.6, 6.2, 6.7].map(t => sideAt(s, .04, t, .7).p).concat(E.map(([x, r, z]) => [s * x, Y(r), z])), { bones: 3, root: .45, stiff: 160, limit: .2 }); lock(`tuck${S}`, T0.map(([a, r, o]) => P(s * a, r, o).p), { bones: 2, root: .5, stiff: 170, limit: .12 })
  // 往外、往前的位移：髮尾收向臉頰
  const loc = (u0, u1, o) => PANELS.push({ at: facet((x, r, t, q) => { const u = lerp(u0, u1, (s * x + 1) / 2), T = RT(r)[0], w = toWhorl(sideAt(s, u, T, (o.up || 0) * smooth(56, 72, r)), T / 11, .8, .16), k = t ** 1.7; return [w.p[0] + s * (o.cx || 0) * k, w.p[1] + (o.cy || 0) * t ** 3, w.p[2] + (o.cz || 0) * k - 4 * clamp(u) ** 2 * smooth(78, 104, r)] }, (x, r) => { const a = lerp(20, 80, lerp(u0, u1, (s * x + 1) / 2)) * RAD; return unit([s * Math.sin(a), 1.4 * smooth(84, 54, r), Math.cos(a)]) }), ib: 60, back: INS[s > 0 ? 0 : 1], n1: 9, n2: 13, bulge: 1.5, th: 1.4, nX: 9, line: 1, sharp: .46, skin: (x, r) => rowSkin(C, clamp(lerp(u0, u1, (s * x + 1) / 2)), RT(r)[0]), ...o, fingers: s > 0 ? o.fingers : [...o.fingers].reverse().map(([w, t, d]) => [w, t, -(d || 0)]), tile: strip({ pal: o.pal || 'side', seed: o.seed + (s > 0 ? 0 : 5), lock: 34, fine: .5, wob: .45, root: 8, den: o.den || 9.5, inner: s > 0 ? -1 : 1, shineL: 13, hiVar: .5, skipK: .12, arc: 1, mild: 1, join: .08, crisp: .7 }) })
  loc(0, 1, { w: 260, seed: 40, rs: 112, lift: .4, up: .2, cx: -2, cz: 1, nX: 14, pw: 1.5, sharp: .82, deep: [[124, 150, .35]], fingers: s > 0 ? [[.6, 138, -.1], [1.5, 156, -.12], [.9, 144, .12]] : [[.75, 147, -.1], [1.45, 155, -.08], [.8, 136, .16]] })
  loc(.12, .98, { pal: 'under', den: 5, w: 200, seed: 44, rs: 112, lift: -2.6, up: -.6, cx: 2.5, cz: -3, nX: 10, pw: 1.6, sharp: .95, bulge: .9, th: .8, line: .7, fingers: s > 0 ? [[.8, 146, .1], [1.2, 157, .05]] : [[.8, 150, .12], [1.2, 157, .02]] })
  loc(.6, 1.02, { back: BK, w: 130, seed: 42, rs: 98, lift: .7, up: .5, cx: 4, cy: 3, cz: -6, pw: 1.2, sharp: .85, fingers: [[1, s > 0 ? 121 : 119, .2]] }) }

const FINE = []
const fine = (name, Q, w, th, skin, tile, n0, rows) => { const T = table(Q.map((q, i) => [i, ...q])), m = Q.length - 1; FINE.push({ T, m, w, th, tile, n0, skin, rows }) }
// ---- 高馬尾：綁起來後先往上拱再垂下。整條先是一根光滑的管子，切成七片大的；尾端才分開、一起往旁邊帶
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
// [位置, 列, 前後, 左右]
const SPINE = soft(table([[0, 60, -32, 0], [.05, 51, -42, 0], [.10, 44, -52, 1.5], [.15, 45, -62, 3], [.21, 57, -73, 4], [.29, 84, -80, 7], [.38, 118, -83, 15], [.48, 156, -87, 33], [.59, 200, -97, 51], [.70, 242, -113, 62], [.80, 280, -129, 64], [.9, 318, -139, 64], [1, 362, -142, 58]]), 18), GIRTH = soft(table([[0, 7, 6.5], [.035, 9.4, 9], [.08, 14, 14.2], [.13, 17, 17], [.2, 19.4, 18.4], [.32, 22.6, 18.4], [.5, 24, 19], [.66, 25, 18], [.8, 22, 15], [.92, 17, 12], [1, 13, 10]]), 6)
const pony = (t, a, k) => { const [r, z, x0] = SPINE(t), [r2, z2] = SPINE(Math.min(1, t + .01)), [r1, z1] = SPINE(Math.max(0, t - .01)), d = unit([0, r1 - r2, z2 - z1]), out = [0, d[2], -d[1]], [w, h0] = GIRTH(t), c = Math.cos(a), s = Math.sin(a), h = c > 0 ? h0 * (1 - .56 * smooth(.02, .1, t) * smooth(.40, .22, t)) : h0 /* 拱起的內側壓薄，髮束才不會折在一起 */, n = unit([s * h, out[1] * c * w, out[2] * c * w]); return { p: [s * w * k + x0, Y(r) + out[1] * c * h * k, z + out[2] * c * h * k], n } }
const TAU = Math.PI * 2, FLOW = unit([.86, .12, -.5]), RG = r => clamp((r - 52) / 388) // 列 52～440 ↔ 走到哪 0～1
const flow = (a, g) => { const e = smooth(.58, 1, g); return 34 * e ** 1.5 + 13 * Math.sin(Math.PI * smooth(.14, .5, g)) - 23 * Math.sin(Math.PI * smooth(.42, .9, g)) }
const wave = (a, g) => 1 + .16 * smooth(.72, .95, g) + smooth(.1, .2, g) * (.1 * Math.sin(g * 12 + a * 2 + .6) + .02 * Math.sin(g * 21 - a * 3)) // 外輪廓的起伏
const tail = (a, g, k0 = 1, up = 0) => { const k = k0 * wave(a, g)
  const { p, n } = pony(g, a + 1.5 * smooth(.05, .9, g), lerp(.9, k, smooth(0, .16, g))), s = flow(a, g); return { p: add(add(add(p, FLOW, s), n, up), [0, 1, 0], .42 * 40 * smooth(.58, 1, g) ** 2.6), n } }
// 整條一起的走向：中段提早往後、往她左邊散出去，下三分之一收回來（照轉圈圖 90、180 度每一成量的偏移）[走到哪, 左右, 前後]
const SWAY = soft(table([[0, 0, 0], [.3, 0, 0], [.4, 0, 0], [.5, 4, -3], [.6, 8.5, -6], [.68, 10, -7], [.76, 7.5, -6.5], [.84, 0, -.7], [.92, -8, 4], [1, -15, 7]]), 14)
// 靠外面的四束自己會往外捲，走向只跟一半或一成，不然離骨頭太遠、省面檔會被拉長
const SK = [.5, .5, .5, .1, 1, 1, 1]
const tailD = (a, g, k = 1, up = 0, m = 1) => { const q = tail(a, g, k, up), [x, z] = SWAY(g); return { p: [q.p[0] + x * m, q.p[1], q.p[2] + z * m], n: q.n } }
// 每一束自己的捲：[從哪開始捲, 轉幾度（正＝往外、負＝往裡）, 轉軸朝哪, 中段散開幾單位, 髮尾在哪, 之後再收回幾度]。靠外面的先往外散、髮尾再往下收成 S 形：髮尾平平往外指的話，跑起來從前面看會變成一叢尖刺；收太多的話，甩開時又會折成鉤。沿著路徑一小段一小段轉，長度不變，截面跟著轉，不會擠扁
const CURL = [[.6, 14, 45, 0, 1, -36], [.6, 12, 35, 0, .89, -30], [.62, 12, 60, 0, .97, -30], [.6, 8, 50, 0, .93, -24], [.62, 14, 50, 1, .97, -30], [.6, -44, 55, 4, .86, 0], [.76, -34, 25, 0, .95, 0]]
const rotA = (v, n, w) => { const c = Math.cos(w), q = Math.sin(w), d = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) * (1 - c), x = cross(n, v); return v.map((e, i) => e * c + x[i] * q + n[i] * d) }
const PATH = {}, curlPath = (i, am) => PATH[i] ??= (() => { const [g0, deg, ax, out, end, back] = CURL[i], N = 128, ay = ax * RAD, nx = [Math.cos(ay), 0, Math.sin(ay)], P0 = range(0, 1, 1 / N).map(g => { const q = tailD(am, g, 1, 0, SK[i]); return add(q.p, [q.n[0], 0, q.n[2]], out * smooth(.34, .72, g)) }), W = range(0, 1, 1 / N).map(g => RAD * (back ? deg * smooth(g0, g0 + .16, g) + back * smooth(g0 + .14, end + .04, g) ** 1.2 : deg * smooth(g0, end + .05, g) ** 1.2)), C = [P0[0]]
  for (let k = 1; k <= N; k++) C.push(add(C[k - 1], rotA(add(P0[k], P0[k - 1], -1), nx, (W[k] + W[k - 1]) / 2))); return { nx, at: g => { const f = clamp(g) * N, k = Math.min(N - 1, Math.floor(f)); return [mixv(C[k], C[k + 1], f - k), lerp(W[k], W[k + 1], f - k)] } } })()
const tailC = (i, am, a, g, k = 1, up = 0) => { const H = curlPath(i, am), q = tail(a, g, k, up), c = tail(am, g).p, [C, w] = H.at(g); return { p: add(C, rotA(add(q.p, c, -1), H.nx, w)), n: rotA(q.n, H.nx, w) } }
const TW = cutUp(-.55, -.55 + TAU, [1.75, .62, 1.5, .7, 1.6, .6, 1.1]), TE = [.86, .9, .95, .84, 1, .88, .93]
TW.forEach(([a0, a1], i) => lock('pony' + i, range(0, 1, 1 / 27).map(t => tail((a0 + a1) / 2, t * TE[i]).p), { bones: 9, root: .12, stiff: 60, limit: .5 }))
const TM = TW.map(([a, z]) => (a + z) / 2)
const tailSkin = (a, g, own, k) => { const o = {}, A = (i, w) => { if (w > 1e-4) for (const [b, v] of lockSkin(LOCKS['pony' + i], clamp(g / TE[i]))) o[b] = (o[b] || 0) + v * w }; if (k < 1) { let i = 6; while (i > 0 && TM[i] > a) i--; if (a < TM[0]) i = 6; const p = TM[i], j = (i + 1) % 7, q = i === 6 ? TM[0] + TAU : TM[j], x = a < TM[0] ? a + TAU : a, t = clamp((x - p) / (q - p)); A(i, (1 - t) * (1 - k)); A(j, t * (1 - k)) } A(own, k); return Object.entries(o) }
// 看得到的五大束（骨頭還是七串，各跟最近的那一串）：[寬, 從哪列分開, 髮尾, 浮起, 前後擺]
const BM = [], BIG = [[1.95, 336, [[1.5, 440, .1], [.55, 420, .25]], .2, .1], [.55, 236, [[1, 396, -.5]], 2.6, 2.1], [1.6, 316, [[1.3, 430, -.2], [.5, 398, .3]], .4, 3.6], [.62, 250, [[1, 414, .6]], 3, 5], [1.8, 330, [[.5, 414, -.2], [1.4, 440, .1]], .3, 1.2], [.5, 226, [[1, 384, .5]], 2.8, 3.2], [1.05, 300, [[1, 412, -.25]], .5, 4.4]]
cutUp(-.55, -.55 + TAU, BIG.map(q => q[0])).forEach(([a0, a1], i) => { const [, rs, fingers, lift, sway] = BIG[i], am = BM[i] = (a0 + a1) / 2, ah = (a1 - a0) / 2 * [1.08, 1.3, 1.08, 1.34, 1.08, 1.3, 1.08][i], own = TM.reduce((k, m, j) => Math.abs(m - am) < Math.abs(TM[k] - am) ? j : k, 0), A = (x, r) => am + x * ah + .34 * Math.sin(RG(r) * 7.5 + sway) * smooth(.08, .34, RG(r))
  PANELS.push({ nohalo: 1, at: facet((x, r, t, q) => tailC(i, am, A(x, r), RG(r), 1, q ? 4 * t ** 1.9 : 0).p, (x, r) => tailC(i, am, A(x, r), RG(r)).n), ib: 52, tile: strip({ pal: 'tail', seed: 80 + i, lock: 26, vary: 1, fine: .22, wob: 1.3, skipK: .12, root: 16, den: 4.6, noRing: 1, shineAt: .125, shineL: 24, tooth: 9, hiVar: 1, lineK: 1.1 }), back: INT[i % 4],
    rs, n1: 27, n2: 15, lift: lift, bulge: 3, th: 3, over: .06, nX: 11, line: 1.15, pw: 2.3, sharp: .95, fingers, skin: (x, r) => tailSkin(am + x * ah, RG(r), own, smooth(200, 320, r)) }) })
const WISPS = () => { for (const [i, a, g0, g1, off, w, side] of [[1, .95, .36, .78, 12, 2.6, [.8, .1, -.6]], [5, 4.6, .44, .88, 10, 1.7, [-1, 0, -.15]]]) { const d = unit(side)
  fine('wisp', range(0, 24, 1).map(k => { const v = k / 24, g = lerp(g0, g1, v), q = tailD(a, g, 1, 2, .4), p = add(q.p, d, off * (smooth(0, .62, v) ** 1.3 - .3 * smooth(.6, 1, v))); return [p[0], FLOOR - p[1], p[2]] }), t => w * 1.2 * smooth(-.05, .3, t) * (1 - smooth(.35, 1.02, t)) ** .5 + .04, .7, t => tailSkin(a, lerp(g0, g1, t), i, 1), PANELS.find(q => q.nohalo).tile, [.3, .3, -1], [160, 400]) } }
WISPS()
// 裡面墊三束暗的，外圈分開時才不會看穿
for (let i = 0; i < 3; i++) { const am = i * 2.09 + .5, E = [.84, .78, .81][i], L = lock('ponyIn' + i, range(0, 1, 1 / 14).map(t => tail(am, t * E, .5).p), { bones: 7, root: .14, stiff: 60, limit: .5 })
  PANELS.push({ at: facet((x, r) => tailD(am + x * 1.05, RG(r), .74).p, (x, r) => tailD(am + x * 1.05, RG(r)).n), r0: 80, ib: 52, tile: INT[i], back: INT[3], rs: 250, n1: 10, n2: 10, lift: 0, bulge: 1.5, th: 1.6, nX: 6, line: .8, fingers: [[1, 52 + 388 * E, .1]], skin: (x, r) => lockSkin(L, clamp(RG(r) / E)) }) }

// ---- 細的：太陽穴往外翹的一撮、馬尾旁邊飄出來的幾根
// 細的東西登記在上面
for (const k of [0, 1]) { const q = range(.12, .84, .12).map(v => { const p = bG(.07 + .03 * k, 53.5 + v * 58.5, lerp(.6, 2.2, v)).p; return [p[0], FLOOR - p[1], p[2]] }).concat([[-43.6, 109.6, 11], [-48.6, 112.8, 12.8], [-54.4, 112.2, 15], [-60.6, 107.4, 17.6]].map(([x, r, z]) => [x + 2 * k, r + 2 * k, z])), L = lock('flick' + k, q.map(([x, r, z]) => [x, Y(r), z]), { bones: 3, root: .5, stiff: 170, limit: .16 })
  if (!k) { const T = soft(table(q.map((p, i) => [i / (q.length - 1), ...p])), 10), C = v => { const [x, r, z] = T(clamp(v)); return [x, Y(r), z] }, V = r => (r - 53.5) / 66.5, out = v => unit(mixv([-.8, .25, .62], [-.4, .25, .85], smooth(.5, .85, v)))
    PANELS.push({ at: facet((x, r) => { const v = V(r), d = unit(add(C(v + .02), C(v - .02), -1)), w = unit(cross(out(v), d)); return add(C(v), w, -x * lerp(1.4, 4.2, smooth(0, .5, v))) }, (x, r) => out(V(r))), tile: strip({ pal: 'hair', seed: 9, lock: 5, root: 0, den: 11, noRing: 1 }), vb: 1, ib: 56, rs: 92, n1: 8, n2: 16, lift: .3, bulge: 1.1, th: .9, over: 0, nX: 8, pw: 1.15, sharp: .95, line: 1, fingers: [[1, 120, 0]], skin: (x, r) => lockSkin(L, clamp(V(r))) }) } }
// ---- 細束：沿著一條線的葉子形髮束，疊在大片上面。Q [[x, 列, z], …] 髮根到髮尾、W 每點半寬
const LT = {}, leafTile = (k, o) => LT[k] ??= strip({ pal: 'leaf', lock: 5, root: 0, den: 10, noRing: 1, shine: 0, ...o })
const leaf = (Q, W, o) => { const { tile, hub = [0, 0, -4], skin, th = .9, lift = .2, bulge = .9, n = 14, nX = 5, dx = 0, pw = 1.35, sharp = .95, line = .8, l0, back = BK } = o; { const sink = o.sink ?? 1.1, A = lockAt(Y, Q, W.map((w, i) => i ? w : .04), 100, 200, hub); PANELS.push({ at: (x, r) => { const q = A(x, r), d = sink * (1 - smooth(100, 116, r)); return d ? { ...q, p: add(q.p, q.n, -d) } : q }, r0: 100, rs: 112, ib: 100, vb: 1, tile, back, n1: 2, n2: n, nX, lift, bulge, th, over: 0, pw, sharp, line, l0, fingers: [[1, 200, dx]], skin: (x, r) => skin(clamp((r - 100) / 100)) }) } }
const onBang = (L, up) => L.map(([c, r], i) => { const p = bG(c, r, Array.isArray(up) ? up[i] : up).p; return [p[0], FLOOR - p[1], p[2]] })
const bangSkin = (c0, c1) => t => nearHead(rowSkin(BC, clamp(lerp(c0, c1, t)), Math.min(1, lerp(.3, 1, t))))
// 瀏海上面再疊一層：寬的蓋住兩片的接縫，窄的插在束和束之間、髮尾比底下長一點
for (const [L, W, up, k] of [
  [[[.4, 55.5], [.37, 64], [.35, 75], [.31, 87], [.26, 97], [.21, 105]], [.6, 3.6, 6.6, 8, 6.6, 3], [1.8, 4.4, 4.8, 4, 3.2, 1.9], 'b0'],
  [[[.68, 55.5], [.69, 64], [.7, 74], [.67, 86], [.61, 97], [.55, 105.6]], [.6, 3.2, 5.8, 7.2, 5.8, 2.6], [1.2, 3.9, 4.6, 4.3, 3.6, 2.4], 'b1'],
  [[[.98, 55], [.95, 60], [.93, 68], [.9, 78], [.86, 88], [.8, 99]], [.7, 2.8, 4.2, 4.4, 3.2, .8], [1.4, 4.4, 5.4, 4.4, 3.2, 2.6], 'b2'],
  [[[.5, 56], [.5, 66], [.47, 78], [.42, 90], [.35, 100], [.28, 109]], [.3, 1.6, 2.6, 2.8, 2.1, .4], [1.4, 3.2, 4.1, 4.2, 3.9, 3.4], 'b4'],
  [[[.2, 55], [.16, 60], [.13, 68], [.11, 79], [.09, 90], [.06, 102]], [.7, 2.8, 4, 4, 2.8, .7], [.8, 2, 2.9, 3.2, 3, 2.5], 'b3'],
]) leaf(onBang(L, up), W, { tile: leafTile(k, { pal: 'hair', seed: 90 + k.charCodeAt(1), shine: 1, noRing: 0, shineL: 14, lock: 60, fine: 1, hiVar: .5, edge: .5, arc: 1 }), sink: 0, line: /[23]/.test(k) ? .45 : 0, l0: 108, n: 18, skin: bangSkin(L[0][0], L[L.length - 1][0]) })
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', K = LOCKS['cheek' + S + '0'], ck = t => lockSkin(K, t), T = (u, t, up) => { const p = sideAt(s, u, t, up).p; return [p[0], FLOOR - p[1], p[2]] }
  // 落到眼角和臉頰的兩束：一長一短，都往臉中間彎
  leaf([T(.07, 3.2, 1.9), T(.05, 4.6, 2.8), [s * 32.4, 107, 25.4], [s * 32.6, 117, 25.8], [s * 30.4, 127.5, 26.8], [s * 25.8, 137, 27.4]], [.6, 2.8, 4, 3.9, 2.8, 1], { tile: leafTile('c0', { seed: 101, pal: 'side', shine: 1, noRing: 0, shineL: 8, lock: 60, edge: .42 }), hub: [0, 0, 6], skin: ck, n: 18, sink: 2.2, l0: 138 })
  // 鬢髮外面再分出一束，先往外鼓再收回來，跟裡面那束中間看得到空隙；左右長短不同
  leaf(s < 0 ? [T(.86, 3, .4), T(.95, 4.4, 1.4), [s * 44, 108, 7], [s * 46.2, 121, 8.5], [s * 45, 135, 11], [s * 39.5, 148, 14], [s * 31.5, 158, 16]] : [T(.86, 3, .4), T(.96, 4.4, 1.4), [s * 43.6, 107, 6], [s * 45, 118, 7], [s * 43, 130, 8.5], [s * 42, 140, 11], [s * 45.5, 148.5, 14]], [.8, 2.6, 3.6, 3.9, 3.4, 2.2, .4], { tile: leafTile('c2', { seed: 104, pal: 'side', lock: 60, edge: .4 }), skin: t => rowSkin([.06, .34, .64, .93].map((q, i) => ({ name: 'lock' + S + i, at: q, J: range(6.4, 12, 1.4) })), .93, lerp(2.6, 12, t)), hub: [s * 24, 0, -16], back: null, n: 18, sink: 1.6, l0: 102, pw: 2, sharp: .85 })
  // 最上面一層短的，蓋住長束的中段
  leaf([T(.2, .4, .2), T(.26, 1.8, 1.4), T(.33, 3.6, 2.5), T(.4, 5.2, 3.2), T(.47, 6.7, 3.6), T(s > 0 ? .56 : .5, s > 0 ? 8.4 : 7.8, 4.4)], [.1, 1.8, 4, 5.2, 4, .5], { tile: leafTile('c3', { seed: 107, pal: 'side', shine: 1, noRing: 0, shineL: 11, lock: 60, edge: .3, arc: 1, mild: 1 }), back: null, skin: t => rowSkin([.06, .34, .64, .93].map((q, i) => ({ name: 'lock' + S + i, at: q, J: range(6.4, 12, 1.4) })), .42, lerp(.4, 8.4, t)), n: 20, sink: .9, l0: 116, pw: 1.8, sharp: .9 })
  // 鬢髮外側往外翹的細尖
  for (const [u, t0, t1, ox, oz, w] of [[.72, 4.4, 9.8, 4.5, -2, 2.4], [.97, 2.4, 8, 4, -5, 2.6]]) leaf(range(0, 1, .2).map(k => { const p = T(u, Math.min(12, lerp(t0, t1, k)), 1.1); return [p[0] + s * ox * k ** 2.4, p[1] + (t1 > 12 ? 5 * k ** 2 : 0), p[2] + oz * k ** 2] }), [.5, 1, 1.1, 1, .8, .4].map(v => v * w), { tile: leafTile('c1', {}), skin: t => rowSkin([.06, .34, .64, .93].map((q, i) => ({ name: 'lock' + S + i, at: q, J: range(6.4, 12, 1.4) })), u, lerp(t0, Math.min(12, t1), t)) }) }
// 耳朵前後的過渡：耳前兩根貼著耳朵上緣垂下來，耳後兩根從髮片底下伸出來往下收
for (const s of [1, -1]) for (const [a, r0, r1, w, o0, o1, tw] of [[72, 84, 128, 1.5, 1.6, 3.4, -5], [82, 86, 119, 1.3, 2.2, 4.6, 3]])
  leaf(range(0, 1, .2).map(k => { const p = P(s * (a + tw * k ** 1.6), Math.min(128, lerp(r0, r1, k)), lerp(o0, o1, smooth(0, .8, k)) - 7 * (1 - smooth(.05, .42, k))).p; return [p[0], lerp(r0, r1, k), p[2]] }), [.5, 1, 1.15, 1, .75, .35].map(v => v * w), { tile: leafTile('e0', { seed: 140 }), skin: HEAD, n: 16 })
// 耳後：兩層，前面亮的短、後面深的長，都從髮片底下出來往下收
for (const s of [1, -1]) for (const [a0, a1, r0, r1, w, o1, k] of [])
  leaf(range(0, 1, 1 / 6).map(k1 => { const r = lerp(r0, r1, k1), p = P(s * lerp(a0 + (s < 0 ? 3 : 0), a1, k1 ** 1.5), Math.min(134, r), lerp(-7.5, o1, smooth(.12, .78, k1))).p; return [p[0], r, p[2]] }), [.4, .85, 1.08, 1.05, .8, .45, .12].map(v => v * w), { tile: LT[k ? 'n1' : 'n2'] ?? leafTile(k ? 'n1' : 'n2', { seed: 120 + (k ? 0 : 1), pal: k ? 'nape' : 'under' }), skin: HEAD, n: 11, nX: w < 1 ? 3 : 4 })
// 頭頂：分線兩側往上拱的一束，加上幾撮鬆起來的，外圍就不是一顆光滑的球
for (const [L, W] of [[[[-22, 55.5, -.6], [-40, 57, 1.2], [-56, 63, 2.8], [-68, 75, 3.2], [-76, 90, 1.8]], [1, 3.6, 4.8, 4, 1]], [[[6, 56.5, .2], [28, 56, 1.6], [48, 61, 2.7], [64, 73, 3.2], [76, 90, 2]], [1, 3.4, 4.4, 3.6, 1]],
  ])
  leaf(L.map(([a, r, o]) => { const p = P(a, r, o).p; return [p[0], FLOOR - p[1], p[2]] }), W, { tile: leafTile('t' + W.length, { seed: 110 + W.length, shine: 1, noRing: 0, shineL: 8, lock: 60 }), hub: [0, Y(100), -4], skin: HEAD, th: 1, n: 16 })
// 頸後：先貼著髮片走，過了髮際線離開脖子垂下、尖端各往不同方向。[起角, 尾角, 起列(髮片), 尾列, 半寬, 往外, 層]；層 0＝底下深的、1＝上面亮的
for (const [a0, a1, r0, r1, w, o, k] of [
  [168, 164, 104, 140, 6.4, -.6, 0], [198, 203, 104, 141, 6.4, -.6, 0], [230, 233, 104, 138, 5.4, -.4, 0], [130, 127, 104, 138, 5.4, -.4, 0],
  [186, 192, 104, 153, 1.1, 1.8, 2]]) {
  const V = range(0, 1, k > 1 ? .2 : 1 / 8), S = .5, Q = V.map(t => { if (!k) return capAt(lerp(a0, a1, t), lerp(r0, r1 - 6, t), -1.6).p;  const a = lerp(a0, a1, smooth(0, 1, t)), c = capAt(a, lerp(r0, 121, Math.min(1, t / S)), k ? .4 + 1.3 * smooth(.08, .45, t) : -1.2).p, e = smooth(.34, .66, t), kk = clamp((t - S) / (1 - S)), R1 = lerp(FLOOR - capAt(a, 121).p[1], r1, kk), q = P(a, Math.min(R1, 138), 0).p, d = unit([q[0], 0, q[2] + 4]), out = o * kk ** 1.8 + (k ? .8 * Math.sin(Math.PI * kk) - .6 : -2.2), h = [q[0] + d[0] * out, Y(Math.max(R1, FLOOR - c[1])), q[2] + d[2] * out]; return mixv(c, h, e) })
  for (let i = 0; i < 2; i++) for (let j = 1; j < Q.length - 1; j++) Q[j] = Q[j].map((v, m) => (Q[j - 1][m] + 2 * v + Q[j + 1][m]) / 4)
  leaf(Q.map(p => [p[0], FLOOR - p[1], p[2]]), k > 1 ? [.6, 1, 1.05, .9, .6, .2].map(v => v * w) : [.2, .55, .85, 1, 1, .86, .62, .34, .04].map(v => v * w), { tile: k ? leafTile('n1', { seed: 120, pal: 'nape' }) : leafTile('n2', { seed: 121, pal: 'under' }), back: k ? undefined : NK, skin: HEAD, n: k > 1 ? 9 : 14, nX: k > 1 ? 3 : w > 5 ? 6 : 4, sink: k ? 1.6 : .2, pw: 2.4, sharp: .8, bulge: k ? 1.5 : .7, l0: 118 }) }
// 髮圈上面炸開的短束、馬尾外圍翹出來的
for (const [i, a, g0, g1, out, side, w] of [[0, -.4, .2, .62, 7, 7, 3.6], [1, .9, .3, .76, 8, -4, 3.6], [3, 2.7, .34, .74, 9, 8, 3.8], [4, 3.9, .5, .92, 9, 6, 5], [2, 2.3, .13, .5, 8, 8, 3.6], [5, 5.1, .12, .58, 5, -6, 5], [6, 5.9, .2, .62, 4, 5, 6.4]])
  leaf(range(0, 1, .125).map(k => { const g = lerp(g0, g1, k), { p } = tailC(i, BM[i], a, g, 1, lerp(-6, .4, smooth(.04, .4, k)) + out * .7 * k ** 1.9 - 3 * Math.sin(Math.PI * smooth(.5, 1, k))), q = add(p, FLOW, side * k ** 2); return [q[0], FLOOR - q[1], q[2]] }), [.5, .9, 1.05, 1.1, 1.05, .95, .8, .6, .3].map(v => v * w), { back: INT[0], tile: leafTile('p1', { seed: 131, pal: 'tail', den: 7, lock: 9, fine: 0 }), hub: t => { const g = lerp(g0, g1, t), c = pony(g, 0, 0).p, q = tail(a, g).p, v = tailC(i, BM[i], a, g).p; return c.map((e, m) => e + v[m] - q[m] + FLOW[m] * flow(a, g)) }, skin: t => tailSkin(a, lerp(g0, g1, t), i, 1), n: 20 })

// 馬尾背面中間：先壓一層深的束，上面再疊亮的，分出前中後三層。q＝離正後面幾弧度（馬尾的 0 度是靠身體那側）
const TA = (q, g) => q + Math.PI - 1.5 * smooth(.05, .9, g), own = a => { const x = ((a + .55) % TAU + TAU) % TAU - .55; return TM.reduce((k, m, j) => Math.abs(m - x) < Math.abs(TM[k] - x) ? j : k, 0) }
for (const [q0, q1, g0, g1, up, w, k] of [[.42, .2, .14, .74, 5.7, 7, 'd0'], [.8, .5, .13, .7, 7.4, 6, 'm1'], [-.35, -.7, .2, .7, 7, 5, 'm2'], [-1.6, -1.75, .13, .8, 4, 5.6, 'd0']]) { const G = t => lerp(g0, g1, t), A = t => TA(lerp(q0, q1, t), G(t)), j = own(A(.6))
  leaf(range(0, 1, .1).map(t => { const p = tailC(j, BM[j], A(t), G(t), 1, lerp(-1.5, up, smooth(0, .2, t)) + 3 * t ** 3).p; return [p[0], FLOOR - p[1], p[2]] }), [.01, .05, .16, .42, .78, 1.06, 1.14, 1.05, .85, .5, .15].map(v => v * w), { back: INT[1], tile: leafTile(k, k[0] === 'd' ? { seed: 150, pal: 'seam', den: 5, lock: 9, fine: 0, edge: .5 } : { seed: 160 + +k[1], pal: 'tail', den: 5, lock: 8, fine: .3 }), hub: t => { const g = G(t), c = pony(g, 0, 0).p, q = tail(A(t), g).p, v = tailC(j, BM[j], A(t), g).p; return c.map((e, m) => e + v[m] - q[m] + FLOW[m] * flow(A(t), g)) }, skin: t => tailSkin(A(t), G(t), j, smooth(.25, .6, t)), n: 24, line: k[0] === 'd' ? .4 : .9 }) }

const ARC = strip({ pal: 'slit', flat: 1 }), arcs = b => { for (const s of [1, -1]) { const n = 26, m = 4, G = range(0, n, 1).map(i => { const t = i / n, [x0, r] = IN(lerp(0, s > 0 ? 3.4 : 2.5, t)), w = 1.7 * smooth(-.05, .4, t) * (1 - smooth(.3, 1, t)) + .1; return range(0, m, 1).map(k => { const q = P(s > 0 ? ang(x0 + 1.4 - w * 1.35 * k / m, r) - 360 : 720 - ang(x0 + 1.4 - w * 1.35 * k / m, r), r, (s > 0 ? lerp(1.4, 3.5, smooth(.3, .8, t)) : -1)), id = b.vert(q.p, 'paint', [r, -3, 0], uvAt(ARC, (k / m * 2 - 1) * .7, 100), HEAD()); b.n.splice(id * 3, 3, ...q.n); return id }) })
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const [a, c, d, e] = [G[i][k], G[i][k + 1], G[i + 1][k], G[i + 1][k + 1]]; s > 0 ? b.ix.push(a, c, d, c, e, d) : b.ix.push(a, d, c, c, d, e) } } }
export const hairChains = () => CHAINS
export function hair(b) {
  fit(PANELS); b.tag('hair'); shell(b); arcs(b); for (const o of PANELS) panel(b, { ...o, line: (o.line ?? 1) * 1.35 })
  for (const { T, m, w, th, tile, n0, skin, rows } of FINE) { const g0 = b.p.length / 3, nA = 8, K = m > 7 ? 36 : 18, pts = range(0, 1, 1 / K).map(t => { const [x, r, z] = T(t * m), k = w(t) + .02; return { p: [x, Y(r), z], n: unit(typeof n0 === 'function' ? n0(t) : n0), row: lerp(56, 100, t), w: k, th: Math.min(k, th * k + .1), t } }); b.strand({ id: 0, mat: 'paint', line: .5, nA, calm: .8, shade: () => -3, skin: q => skin(q.t), pts }); for (let i = g0; i < b.p.length / 3; i++) { const j = i - g0, [u, v] = uvAt(tile, Math.cos(j % nA / nA * Math.PI * 2) * .8, lerp(...rows, Math.min(1, Math.floor(j / nA) / K))); b.b[i * 4] = u; b.b[i * 4 + 1] = v } }
  // 髮圈：黑色粗圈
  b.tag('band'); const H = [['head', 1]], ring = (r, w, m, y, fat = 1.5) => b.loft({ ts: range(0, 1, .1), nA: 30, bands: [[-1, m]], skin: () => H, line: .9, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = r + w * Math.cos(a) + .25 * Math.sin(c * 11) * Math.max(0, Math.cos(a)), h = y + w * fat * Math.sin(a), q = R * .95 * Math.cos(c); return [R * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] } })
  ring(11.2, 2.8, 'tie', 3.4, 1.4); { const put = (a0, a1, y, w) => b.strand({ id: 0, mat: 'blackHi', nA: 5, line: 0, calm: .8, skin: () => H, pts: range(0, 1, .1).map(t => { const c = lerp(a0, a1, t), R = 14.15, q = R * .95 * Math.cos(c); return { p: [R * Math.sin(c), TIE[1] + TD[1] * y - TD[2] * q, TIE[2] + TD[2] * y + TD[1] * q], n: [Math.sin(c), .6 * Math.cos(c), .7 * Math.cos(c)], w: Math.max(.05, w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .7), th: .1, row: 50 } }) }); put(.9, 1.7, 4, .8); put(-1.8, -1.1, 4, .7); put(2.6, 3.4, 3.6, .7) }
  // 耳釘
  b.tag('ear')
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .125), nA: 10, mirror, caps: [true, true], bands: [[-1, 'metal']], skin: () => H, line: .4, point: (t, u) => { const a = t * Math.PI, c = u * Math.PI * 2, R = 1 * Math.sin(a) + .02; return [STUD[0] + Math.cos(a), STUD[1] + R * Math.cos(c), STUD[2] + R * Math.sin(c)] } })
}
// 底層：貼著頭皮的一片深色，只負責把縫補起來
function shell(b) {
  const cols = range(0, 360, 7.5), n = 14, O = cols.map(a => range(0, n, 1).map(i => { const D = Math.abs(((a + 540) % 360) - 180), h = hem(a) - 3 - 15 * smooth(88, 102, D) * smooth(176, 150, D) + 1.2 * smooth(120, 140, D), t = (i / n) ** 1.2, r = lerp(51.8, h, t), { p, n: nn } = P(a, r, -.8 - (lerp(2.4, 5, smooth(100, 150, D)) * smooth(.6, 1.02, t) ** 1.3 + .3) * smooth(80, 100, D)), id = b.vert(p, 'paint', [r, -3, 0], uvAt(BK, 0, 200), HEAD()); b.n.splice(id * 3, 3, ...nn); return id }))
  for (let j = 0; j + 1 < cols.length; j++) for (let i = 0; i < n; i++) b.ix.push(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i], O[j + 1][i + 1], O[j][i + 1])
}

// 耳釘：貼在耳垂最外面那一點（耳朵的位置從基礎頭量，捏臉後會跟著走）
const STUD = (() => { const H = head(), P = H.parts.skin.P, E = [...H.ears].map(i => P[i]).filter(p => p[0] > 0), lo = Math.min(...E.map(p => p[1])), q = E.filter(p => Math.abs(p[1] - lo - 2.6) < .8).reduce((a, p) => p[0] > a[0] ? p : a, [0, 0, 0]); return [q[0] - .5, q[1] + CHIN, q[2] + .9] })()
