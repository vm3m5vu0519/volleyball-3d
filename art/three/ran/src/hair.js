import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { lockMesh, sheetMesh, tileOf, width, setAtlas, hairAtlas, hash } from './strand.js'
// 嵐的頭髮：瀏海、臉旁垂到胸口的長髮、頭帶、髮圈、高馬尾（黑到薄荷綠）。做法是全隊共用的 strand.js：髮片平滑有厚度，明暗和高光都畫在貼圖上
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 25, 31], [64, 29, 29, 35], [70, 33.4, 33.8, 39.4], [80, 37.2, 38, 43.6], [90, 39.2, 39.6, 45.8], [100, 40, 39.6, 46.8], [110, 40, 38.6, 46.6], [120, 39.4, 37, 45], [130, 37.4, 35, 42], [140, 34, 32, 38], [150, 30, 29, 34]])
const N = 2.1, RAD = Math.PI / 180
const tuck = (row, c) => 1 - .43 * smooth(105, 137, row) * smooth(.05, .75, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
const puffy = (a, row) => 3 * smooth(109, 116.5, row) * smooth(66, 28, Math.abs(Math.abs(((a % 360) + 540) % 360 - 180) - 128))
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 83], [40, 88], [58, 97], [74, 108], [84, 112], [96, 113], [106, 116], [120, 121], [140, 127.5], [160, 133], [180, 135], [200, 133], [220, 127.5], [240, 121], [254, 116], [264, 113], [276, 112], [286, 108], [302, 97], [320, 88], [340, 83], [360, 82]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [0, Y(55), -32], TD = [0, .74, -.673] // 馬尾綁的位置（頭頂偏後）和方向（往後上方斜）
setAtlas({ w: 2048, h: 2048, box: [0, 2048, 2048, 640], cols: 8, rows: 2 })
// 髮束貼圖的顏色。mint＝這一組往髮尾變成薄荷綠：[從哪裡開始, 到哪裡全綠]（貼圖的直向位置）
const K = { root: '#2c2b36', mid: '#403f4d', tip: '#454352', shade: '#262531', line: '#121118', hi: '#dcdcec', glow: '#5d5c70' }, M = { root: '#6cc3a8', mid: '#86dabe', tip: '#a4ecd2', shade: '#4ea78f', line: '#22665a', hi: '#e8fff6', glow: '#b4f5df' }
export const HAIRSETS = [
  { name: 'front', n: 3, ...K, tip: '#584a57', band: 1 }, { name: 'frontS', n: 2, ...K, band: .5 }, { name: 'plain', n: 2, ...K }, { name: 'half', n: 1, ...K, half: 1 },
  { name: 'long', n: 2, ...K, mint: [.62, .9] }, { name: 'pony', n: 2, ...K, band: 1, mint: [.6, .88] }, { name: 'ponyH', n: 1, ...K, half: 1, mint: [.58, .86] }, { name: 'dark', n: 1, ...K, root: '#1d1c25', mid: '#2b2a35', shade: '#1c1b24', glow: '#383745', mint: [.66, .94], deep: 1 },
  { name: 'under', n: 1, ...K, root: '#1f1e27', mid: '#292833', tip: '#292833', flat: 1 }, { name: 'underM', n: 1, ...K, root: '#1f1e27', mid: '#292833', tip: '#292833', flat: 1, mint: [.66, .94], deep: 1 }]
const tile = (n, i = 0) => tileOf(HAIRSETS, n, i), T2 = k => [k.replace(/\d$/, ''), +(k.match(/\d$/) || [0])[0]]
// 黑的畫一張、綠的畫一張（花紋一樣），照直向漸層疊起來：綠色那一段的暗部和髮縫也是綠的，不會發灰
export function paintHair(pc) {
  const A = hairAtlas(pc, HAIRSETS), G = hairAtlas(pc, HAIRSETS.map(s => s.mint ? { ...s, ...M, ...(s.deep ? { root: '#4aa089', mid: '#5cb79d', tip: '#74cdb2', glow: '#74cdb2', shade: '#3f917b' } : {}) } : s)), k = pc.width / 2048, W = 256 * k, H = 320 * k, x = A.getContext('2d'); let i = 0
  for (const s of HAIRSETS) for (let j = 0; j < s.n; j++, i++) if (s.mint) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), X = (i % 8) * W, Y0 = 2048 * k + (i >> 3) * H, l = g.createLinearGradient(0, 0, 0, H); g.drawImage(G, X, Y0, W, H, 0, 0, W, H); const [a, z] = s.mint; l.addColorStop(0, 'rgba(0,0,0,0)'); for (let q = 0; q <= 6; q++) l.addColorStop(lerp(a, z, q / 6), 'rgba(0,0,0,' + smooth(0, 1, q / 6) + ')'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = l; g.fillRect(0, 0, W, H); x.drawImage(c, X, Y0) }
  return A
}
const headN = p => unit([p[0] / 42, (p[1] - Y(102)) / 56, (p[2] + 4) / 44])
// ---- 分束：每束一條路徑 [{p,n,w,th}]；bones＝幾節，tint＝[開始變綠, 全綠]（路徑長度的比例）
const LOCKS = []
function lock(name, path, { bones = 3, stiff = 120, limit = .5, line = 1.2, calm = .8, tint = null, shine = null, root = 0, nA = 10, side = .0001, parent = 'head' } = {}) {
  const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].p.map((v, k) => v - path[i - 1].p[k]))); const L = arc[arc.length - 1]
  path.forEach((q, i) => { q.t = arc[i] / L; q.row = 200 + i }); const J = range(root, 1, (1 - root) / bones)
  const where = t => { let i = 0; while (i < path.length - 2 && path[i + 1].t < t) i++; return mixv(path[i].p, path[i + 1].p, clamp((t - path[i].t) / (path[i + 1].t - path[i].t || 1))) }
  LOCKS.push({ name, path, bones, stiff, limit, line, calm, tint, shine, J, nA, side, parent, pts: J.map(where), id: .02 + .28 * rnd() }); return LOCKS[LOCKS.length - 1]
}
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }
const CHAINS = [], SHEETS = [], ON = []
// 一排骨頭的權重：at＝橫向位置、v＝往下的位置；C＝[{name, at, J}]
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
const ringRow = x => 93.5 - 3 * smooth(16, 36, Math.abs(x))
const crossing = (pts, row = ringRow) => { let L = 0; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(L += Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k]))); for (let i = 1; i < pts.length; i++) if (FLOOR - pts[i].p[1] >= row(pts[i].p[0]) && FLOOR - pts[i - 1].p[1] < row(pts[i - 1].p[0])) return a[i] / L; return null }
// 瀏海：[往她左邊的距離, 底下那一片的髮尾在第幾列]。她的左邊斜開露出額頭，兩端接到臉旁的頭髮底下
const BANG = [[-37, 128], [-34, 121], [-30, 113], [-26, 108], [-22, 107], [-12, 108.5], [-5, 109], [0, 107], [4, 102], [8, 95], [12, 88], [15, 84], [17, 84], [21, 92], [25, 101], [30, 114], [34, 124], [37, 128]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -38, 38), Math.min(r, 116)), Math.min(r, 124), lerp(-1.2, 3.6, smooth(84, 104, r)) + up * smooth(83, 92, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-32, -22, -12, -2, 10, 22, 33].map((x, i) => { const h = across(BANG, x) + 5, J = [h - 24, h - 12, h]; CHAINS.push({ name: 'fringe' + i, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(80, r)).p) }); return { name: 'fringe' + i, at: x, J } })
SHEETS.push({ tile: 'under', cols: range(-37, 37, 74 / 24), n: 8, at: (x, v) => { const r = lerp(76, across(BANG, x), v), q = bangAt(x, r, -.9 * smooth(.6, 1, v)); return { ...q, row: r, skin: rowSkin(BC, x, r) } } })
// [根部位置, 髮尖位置, 髮尖列, 半寬, 高低, 貼圖]：先寬的墊著，再疊寬的蓋住接縫，最後三根細的
for (const [x0, x1, tip, w, up, k] of [[-33.5, -33, 131, 6, .3, 'plain0'], [-20.5, -17.6, 114.6, 10, .4, 'plain1'], [-5.5, -2.4, 113.6, 10, .4, 'plain0'], [7.6, 9.6, 104, 6, .3, 'plain1'], [22, 25.4, 112, 5.4, .3, 'half0'], [31.5, 33.8, 130, 5, .3, 'plain1'],
  [-27.6, -24.8, 117, 9.4, 1.5, 'frontS0'], [-13.6, -8.6, 116.6, 11, 1.8, 'front0'], [.6, 4.4, 112.4, 9, 1.9, 'front1'], [26, 30, 122.5, 5, 1.4, 'frontS1'],
  [-21, -15.4, 119.4, 2.6, 2.7, 'plain0'], [-6.4, .6, 117.6, 2.8, 3, 'plain1'], [8.6, 12.4, 101, 1.8, 1.8, 'plain0']]) {
  const pts = range(0, 1, 1 / 15).map(t => { const r = lerp(77, tip, t), x = lerp(x0, x1, smooth(0, 1, t)) + .9 * Math.sin(Math.PI * smooth(.3, 1, t)) * (x0 < 12 ? -1 : 1), q = bangAt(x, r, up - .6 * smooth(.75, 1, t)); return { ...q, row: r, w: w * width(t, { root: .75, peak: .4, end: .52, sharp: .8 }), th: lerp(.8, w > 4 ? 1.8 : .9, smooth(0, .4, t)) * smooth(1.02, .75, t) + .05, skin: rowSkin(BC, x, r) } })
  ON.push({ pts, tile: k, band: /front/.test(k) ? crossing(pts) : null, tall: 8, nF: w > 4 ? 6 : 4, line: 1.2 }) }

// 臉旁：從頭頂中分的地方往兩側撥，蓋過頭帶和耳朵前面，順著臉頰垂到胸口。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1, 61], [1, 10, 62.5], [2, 18, 66], [3, 23.4, 73], [4, 27, 82], [5, 31, 92], [6, 34, 103], [7, 35.4, 114]]), EX = table([[0, 60, 54.5], [1, 62, 58], [2, 70, 64], [3, 79, 74], [4, 83, 84], [5, 82, 94], [6, 80.5, 104], [7, 79, 114]])
const INL = table([[8, 32.4, 129, 20.5], [9, 29.8, 145, 25], [10, 27.8, 161, 31], [11, 27.4, 181, 38], [12, 30, 210, 42]]), EXL = table([[8, 39.4, 128, 9], [9, 37.4, 144, 14.5], [10, 36.6, 161, 20], [11, 36, 181, 27], [12, 35, 208, 33]])
const GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 7) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); return P(a, r, lerp(-1.4, 5.2 - 1.6 * smooth(.7, 1, u), smooth(-.3, 3.1, t)) + bow * .8 * smooth(0, 1.5, t)).p }
    const k = Math.max(8, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); const sw = smooth(7.5, 9, k) * Math.sin((k - 7.5) * 1.75); return [q[0] + 3 * bow + .8 * sw, Y(q[1]), q[2] + 3 * bow - 3.4 * sw] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const TIP = [[0, 7.4], [.2, 8.6], [.45, 9.2], [.7, 9], [1, 8]]
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = [.08, .36, .64, .92].map((u, i) => { const J = range(6.4, 12, .8); CHAINS.push({ name: 'lock' + S + i, stiff: 90, limit: .42, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  SHEETS.push({ tile: 'underM', flip: s < 0, cols: range(0, 1, 1 / 9), n: 14, at: (u, v) => { const t = across(TIP, u) * v, q = sideAt(s, u, t, -.9 - .8 * smooth(.8, 1, v)); return { ...q, row: FLOOR - q.p[1], skin: rowSkin(C, u, t) } } })
  // [上面的位置, 下面的位置, 起點, 髮尖, 半寬, 高低, 髮尾往旁邊帶（正的往外）, 往前, 貼圖]
  for (const [u0, u1, t0, tip, w, up, cx, cz, k] of [[.12, .1, 0, 10.9, 7, .2, -2, 3, 'long0'], [.9, .92, .4, 11, 7.4, .2, 3, 0, 'ponyH0'], [.52, .5, .2, 11.6, 9, .3, 3, 3, 'long1'],
    [.3, .26, .1, 12, 8, 1.6, s > 0 ? 5 : 3, 5, 'long0'], [.72, .72, .3, 11.8, 8, 1.7, 6, 3, 'long1'], [.1, .02, 1, 10, 3, 2.2, -3, 2, 'long1'], [.5, .62, 2, 12, 2.6, 2.9, 8, 4, 'long0']]) {
    const pts = range(0, 1, 1 / 20).map(v => { const t = lerp(t0, tip, v), u = lerp(u0, u1, v), q = sideAt(s, u, t, up * smooth(-.02, .12, v)), e = smooth(.68, 1, v) ** 1.6; return { p: [q.p[0] + s * cx * e, q.p[1] + 2.5 * smooth(.9, 1, v), q.p[2] + cz * e], n: q.n, row: FLOOR - q.p[1], w: w * lerp(1, .8, smooth(5, 9, t)) * width(v, { root: .3, peak: .2, end: .62, sharp: .85 }), th: lerp(.5, w > 4 ? 2 : 1, smooth(0, .2, v)) * smooth(1.02, .75, v) + .05, skin: rowSkin(C, u, t) } })
    ON.push({ pts, tile: k, tall: 8, band: null, nF: w > 4 ? 6 : 4, line: 1.2 }) }
  // 裡面那一層：擋住臉頰和外層頭髮之間的空隙
  for (const [k, w, E] of [[0, 7, [[35.6, 96, 6], [35.4, 112, 7], [34.8, 128, 8], [33.2, 145, 12], [31.6, 162, 20], [31, 180, 30]]], [1, 6, [[36.4, 96, -1], [36.6, 112, -1], [36.6, 130, 0], [35.6, 150, 4], [34, 170, 14], [33.6, 190, 26]]]]) { const T = table(E.map((q, i) => [i, ...q]))
    ON.push({ tile: 'underM', nF: 4, line: .8, pts: range(0, 5, 5 / 14).map(i => { const [x, r, z] = T(i), t = i / 5; return { p: [s * x, Y(r), z], n: unit([s * .9, .05, .42]), row: r, w: w * width(t, { root: .8, peak: .2, end: .5 }), th: 1 * smooth(1.02, .7, t) + .05, skin: rowSkin(C, .1 + .1 * k, clamp(7 + (r - 114) / 15, 6, 12)) } }) }) }
  // 貼著臉頰往內勾的一束
  { const E = s > 0 ? [[34, 127, 21], [32.4, 137, 24], [29.4, 147, 27], [26, 155, 29]] : [[34, 128, 21], [32.8, 139, 23.6], [30, 150, 26.4], [27, 159, 28.4]], pts = [4.6, 5.2, 5.8, 6.4, 7].map(t => sideAt(1, .06, t, .6).p).concat(E.map(([x, r, z]) => [x, Y(r), z])), T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1
    lock('cheek' + S + '0', range(0, m, m / 18).map(i => { const p = T(i), t = i / m; return { p: [s * p[0], p[1], p[2]], n: unit([s * .55, .05, .8]), w: 4 * width(t, { root: .3, peak: .35, end: .45 }), th: 1.1 * smooth(1.02, .7, t) + .05 } }), { bones: 4, root: .4, stiff: 150, limit: .24, side: s }); LOCKS[LOCKS.length - 1].tile = 'plain' + (s > 0 ? 0 : 1) } }

// 高馬尾：綁起來先往上拱再垂下。前七成收成一大束，最後三成才散開，全部往她左後方帶同一個彎
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
// [位置, 列, 前後, 左右]
const SPINE = soft(table([[0, 56, -31, 0], [.05, 45, -42, 0], [.10, 38, -52, 0], [.16, 38, -63, 1], [.23, 52, -75, 2], [.32, 84, -84, 5], [.44, 132, -92, 10], [.58, 190, -106, 17], [.72, 254, -130, 24], [.86, 318, -146, 30], [1, 380, -152, 34]]), 24), GIRTH = soft(table([[0, 6, 5.5], [.03, 9, 8], [.06, 18, 14], [.1, 26, 17], [.18, 31, 19], [.32, 35, 21], [.46, 40, 23], [.62, 45, 26], [.78, 46, 25], [.9, 42, 22], [1, 36, 18]]), 6)
const pony = (t, a, k) => { const [r, z, x0] = SPINE(t), [r2, z2] = SPINE(Math.min(1, t + .01)), [r1, z1] = SPINE(Math.max(0, t - .01)), d = unit([0, r1 - r2, z2 - z1]), out = [0, d[2], -d[1]], [w, h0] = GIRTH(t), c = Math.cos(a), s = Math.sin(a), h = c > 0 ? h0 * (1 - .6 * smooth(.02, .1, t) * smooth(.42, .22, t)) : h0 /* 拱起的內側壓薄，髮束才不會折在一起 */, n = unit([s * h, out[1] * c * w, out[2] * c * w]); return { p: [s * w * k + x0, Y(r) + out[1] * c * h * k, z + out[2] * c * h * k], n } }
const PB = 9
// 外圈每一束：[角度（0 朝著頭、3.14 朝後）, 離中心, 走到哪, 半寬, 一路扭多少, 尾端往旁邊帶多少, 尾端往外翻, 貼圖]
const RIB = [[.05, .98, .84, 21, .3, 36, 4, 'long1'], [.95, 1, .86, 17, -.2, 40, 8, 'ponyH0'], [1.85, 1.04, .98, 22, .3, 62, 8, 'long0'], [2.65, 1, .82, 17, .25, 42, 9, 'pony1'], [3.45, 1.04, 1, 22, .3, 56, 9, 'ponyH0'], [4.4, 1, .9, 17, .25, 32, 9, 'pony0'], [5.35, 1.04, .94, 20, -.2, 46, 6, 'long1']]
// 疊在外圈上面的長束：[跟哪一束的骨頭, 角度, 離中心, 走到哪, 半寬, 扭多少, 尾端往旁邊帶, 往外翻, 貼圖]
const OVER = [[4, 2.95, 1.34, .78, 15, .25, 28, 12, 'pony0'], [3, 2.35, 1.34, .92, 11, -.3, 56, 12, 'pony1'], [2, 1.5, 1.3, .7, 10, .35, 26, 11, 'long1'], [5, 4.05, 1.32, .84, 11.5, -.35, 40, 12, 'long0'], [6, 5.1, 1.26, .78, 9, .3, 20, 9, 'long0']]
const STRAY = [] // 跟著某一束的骨頭走，不另外做骨頭
const center = g => { const [r, z, x] = SPINE(g); return [x, Y(r), z] }, ponyN = (p, q) => unit(mixv(unit(add(p, center(clamp(q.g)), -1)), q.n, .5)), FLOW = unit([.86, .1, -.5])
const way = ([a, k, end, , tw, cu, out], t, { off = 0, c = 1, ex = 0 } = {}) => { const g = t * end, a1 = a + tw * smooth(.1, .9, t), { p, n } = pony(g, a1, lerp(1, k, smooth(0, .12, t))), e = smooth(.64, 1, t), o = unit([n[0], 0, n[2]]), s = 1.35 * cu * c * e ** 1.5 + 7 * Math.sin(Math.PI * smooth(.18, .52, t)) - 13 * Math.sin(Math.PI * smooth(.46, .9, t)) + 4 * Math.sin(t * 9 + a * 5) * smooth(.12, .3, t) + off * smooth(.55, 1, t); return { p: add(add(add(p, FLOW, s), o, out * e ** 1.8 + ex), [0, 1, 0], .72 * cu * c * e ** 3), n: unit(add(n, [0, 1, 0], -.35 * e ** 2)), g } }
RIB.forEach((R, i) => {
  const host = lock('pony' + i, range(0, 1, 1 / 25).map(t => ({ ...way(R, t), w: R[3] * 1.18 * width(t, { root: .85, peak: .2, end: .56, sharp: .95 }) * lerp(.4, 1, smooth(.03, .24, t)), th: lerp(1.2, 5, smooth(0, .2, t)) * smooth(1.02, .6, t) + .05 })), { bones: PB, root: .12, stiff: 56, limit: .6 }); host.pony = 1; host.tile = R[7]
  if (i === 1 || i === 2 || i === 4) { const [o, c, tl] = { 1: [16, .7, 'long1'], 2: [-14, 1.4, 'long0'], 4: [16, .6, 'pony1'] }[i]; STRAY.push({ host, tile: tl, line: 1.1, nF: 5, pts: range(0, 1, 1 / 18).map(v => { const t = lerp(.46, 1, v), q = way(R, t, { off: o, c, ex: -3 + 6 * smooth(0, .35, v) }); return { ...q, t, w: 9.5 * width(v, { root: .1, peak: .45, end: .5 }), th: 2.2 * smooth(0, .3, v) * smooth(1.02, .6, v) + .05 } }) }) } })
for (const [k, ...R] of OVER) { const host = LOCKS.find(L => L.name === 'pony' + k), E = RIB[k][2]; STRAY.push({ host, tile: R[7], line: 1.2, nF: 6, cup: .5, band: /^pony\d/.test(R[7]) ? .19 : null, pts: range(0, 1, 1 / 19).map(v => { const q = way(R, v); return { ...q, t: Math.min(1, q.g / E), w: R[3] * width(v, { root: .5, peak: .4, end: .5, sharp: .9 }), th: 3 * smooth(1.02, .55, v) + .05 } }) }) }
// 兩根從馬尾鬆開的細髮
for (const [k, a, end, cu, w] of [[3, 2.9, .96, 70, 2.4], [1, 1.1, .9, 54, 2]]) { const host = LOCKS.find(L => L.name === 'pony' + k), R = [a, 1.5, end, 0, .4, cu, 10]; STRAY.push({ host, tile: 'long0', line: .7, nF: 3, thin: 1, pts: range(0, 1, 1 / 20).map(v => { const t = lerp(.2, 1, v), q = way(R, t, { ex: -5 + 7 * smooth(0, .4, v) }); return { ...q, t: Math.min(1, q.g / RIB[k][2]), w: w * width(v, { root: .2, peak: .4, end: .4 }), th: .7 * smooth(1.02, .6, v) + .05 } }) }) }
// 裡面墊三束暗的，外圈分開時才不會看穿
for (let i = 0; i < 3; i++) { const R = [i * 2.09 + .5, .42, [.8, .72, .76][i], 18, .2, 20, 2, 0], L = lock('ponyIn' + i, range(0, 1, 1 / 14).map(t => ({ ...way(R, t), w: R[3] * width(t, { root: .4, peak: .4, end: .5 }), th: 3 * smooth(1.02, .6, t) + .05 })), { bones: 7, root: .14, stiff: 56, limit: .6 }); L.pony = 1; L.tile = 'underM' }
export const hairChains = () => [...CHAINS, ...LOCKS.filter(L => L.pts).map(L => ({ name: L.name, stiff: L.stiff, limit: L.limit, pts: L.pts }))]
export function hair(b) {
  b.tag('hair'); cap(b); let id = 40
  for (const S of SHEETS) sheetMesh(b, { ...S, tile: tile(S.tile), nor: headN, line: .9 })
  for (const L of ON) lockMesh(b, { ...L, tile: tile(...T2(L.tile)), nor: headN, id: id++ })
  for (const L of LOCKS) lockMesh(b, L.pony ? { pts: L.path, tile: tile(...T2(L.tile)), nF: 6, cup: .3, band: /^pony\d/.test(L.tile) ? .15 : null, tall: 26, line: 1.3, nor: ponyN, id: id++, skin: q => lockSkin(L, q.t) } : { pts: L.path, tile: tile(...T2(L.tile)), nF: 4, line: 1.1, nor: headN, id: id++, skin: q => lockSkin(L, q.t) })
  for (const L of STRAY) lockMesh(b, { pts: L.pts, tile: tile(...T2(L.tile)), nF: L.nF, cup: L.cup ?? .3, line: L.line, nor: ponyN, band: L.band ?? null, tall: 26, id: id++, span: L.thin ? [.3, .7] : [0, 1], skin: q => lockSkin(L.host, q.t) })
  // 髮圈
  const H = [['head', 1]], ring = (r, w, m, y) => b.loft({ ts: range(0, 1, .125), nA: 26, bands: [[-1, m]], skin: () => H, line: .8, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = r + w * Math.cos(a), h = y + w * 1.5 * Math.sin(a), q = R * .95 * Math.cos(c); return [R * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] } })
  ring(11.2, 1.3, 'tie', 3.6); ring(11.9, .55, 'metal', 1.6); ring(11.9, .55, 'metal', 5.6)
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, pt = (c, h) => { const q = 12.75 * .95 * Math.cos(c); return [12.75 * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] }; b.strand({ id: 0, mat: 'seam', nA: 4, line: 0, skin: () => H, pts: range(0, 1, .2).map(t => ({ p: pt(a + .3 * t, lerp(2.4, 4.8, t)), n: [Math.sin(a), -TD[2] * Math.cos(a), TD[1] * Math.cos(a)], w: .35 * Math.sin(Math.PI * lerp(.1, .9, t)) + .05, th: .15, row: 0 })) }) }
  // 頭帶：前高後低，壓在頭髮外面；有幾道細白紋
  const band = (t, u, out) => { const c = Math.cos(u * Math.PI * 2), mid = lerp(98.5, 76.5, .5 + .5 * c), h = lerp(8.6, 8, (.5 + .5 * c) ** 2), r = mid + (t - .5) * 2 * h; return P(u * 360, r, out + 1.1 * Math.sin(Math.PI * clamp(t))).p }
  const wrap = u => 1.7 + 1.9 * smooth(-.1, .7, Math.cos(u * 6.2832))
  b.tag('band')
  b.loft({ ts: range(0, 1, .1), nA: 96, bands: [[-1, 'orange']], skin: () => H, line: 1.1, point: (t, u) => band(t, u, wrap(u)) })
  for (const e of [0, 1]) b.loft({ ts: [0, 1], nA: 96, flip: e === 0, bands: [[-1, 'orange']], skin: () => H, line: 0, shade: () => 1, point: (t, u) => band(e, u, lerp(wrap(u), .1, t)) })
  const draw = (pts, w, mat = 'white', o = 4.15) => { const T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1; b.strand({ id: 0, mat, nA: mat === 'white' ? 4 : 3, line: 0, calm: .95, skin: () => H, pts: range(0, m, m / (mat === 'white' ? 12 : 2)).map(k => { const [u, v] = T(k), p = band(v, u, o); return { p, n: normal(p), w: w * Math.sin(Math.PI * lerp(.05, .95, k / m)) ** .7, th: .18, row: 0 } }) }) }
  for (const [w, ...pts] of [[.6, [-.036, .1], [-.05, .35], [-.056, .7], [-.05, .95]], [.5, [-.05, .92], [-.064, .7], [-.068, .45], [-.062, .28]], [.55, [-.05, .92], [-.044, .72], [-.038, .56], [-.034, .5]], [.6, [-.054, .62], [-.044, .4], [-.032, .28], [-.018, .22]], [.5, [-.062, .28], [-.054, .16], [-.044, .12]], [.45, [-.07, .8], [-.076, .6], [-.076, .4]],
    [.55, [.036, .92], [.046, .6], [.06, .42], [.078, .38]], [.48, [.045, .95], [.054, .72], [.066, .58], [.08, .56]], [.5, [.054, .96], [.062, .82], [.071, .74], [.082, .73]], [.5, [.03, .5], [.038, .36], [.05, .26], [.066, .2]], [.42, [.04, .22], [.052, .12], [.064, .1]], [.4, [.026, .72], [.032, .58], [.04, .48]]]) { draw(pts, w * .72); draw(pts.map(([u, v], i) => [u + (u < 0 ? -.0045 : .0045), clamp(v + .07 - .05 * i, .06, .94)]), w * .42); draw(pts.map(([u, v], i) => [u * 1.04 + (u < 0 ? .011 : -.009), clamp(v * .84 + .03, .06, .94)]), w * .34) }
  for (const v of [.1, .9]) for (let k = 0; k < 64; k++) draw([[k / 64, v], [(k + .3) / 64, v], [(k + .58) / 64, v]], .2, 'orange2', wrap(k / 64) + .8)
  // 耳環
  b.tag('ear')
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .0625), nA: 7, mirror, bands: [[-1, 'metal']], skin: () => H, line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2.7 + .55 * Math.cos(c); return [36.6 + .55 * Math.sin(c), Y(134) + R * Math.cos(a), -9 + R * Math.sin(a)] } })
}
// 貼頭那一層：底下一整片，上面是從髮圈放射到髮際線的髮束（前面的尾端收在頭帶底下）
function cap(b) {
  const H = [['head', 1]]
  sheetMesh(b, { cols: range(0, 360, 15), n: 8, tile: tile('under'), reps: 6, nor: headN, line: 1, at: (a, v) => { if (!v) return { p: [0, Y(51.2), 0], n: [0, 1, 0], row: 51, skin: H }; const row = lerp(51.6, hem(a), v ** 1.15), { p, n } = P(a, row, puffy(a, row)); return { p, n, row, skin: H } } })
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir([0, Y(55), -32]), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  const under = p => { const c = Math.cos(Math.atan2(p[0], p[2])), d = Math.abs(FLOOR - p[1] - lerp(98.5, 76.5, .5 + .5 * c)); return smooth(17, 9, d) } // 頭帶壓住的地方往下收
  const N1 = 26; for (const lay of [0, 1]) for (let i = lay; i < N1; i += 2) {
    const a = (i / N1 * 360 + 5 * (rnd() - .5) + 360) % 360, back = a > 84 && a < 276, h = back ? hem(a) - 1.5 : 82, to = dir(P(a, h).p), w = [12, 9, 13.5][i % 3], up = lay ? 1.5 : .4
    const pts = range(0, 1, 1 / 12).map(t => { const p = cast(unit(mixv(from, to, t))), n = normal(p); return { p: add(p, n, puffy((Math.atan2(p[0], p[2]) / RAD + 360) % 360, FLOOR - p[1]) + up * smooth(0, .15, t) * (1 - under(p)) - 1.2 * under(p) - 1.3 * smooth(.8, 1, t)), n, row: FLOOR - p[1], skin: H, w: w * width(t, { root: .3, peak: .55, end: .84, sharp: .5 }), th: (1.5 - .9 * under(p)) * smooth(1.03, .8, t) + .05 } })
    const sh = lay && (a < 60 || a > 300); lockMesh(b, { nor: headN, pts, tile: tile(...(sh ? ['frontS', i >> 1] : back && !lay && a > 100 && a < 260 ? ['half', 0] : ['plain', i])), band: sh ? .42 : null, tall: 9, line: 1, id: i }) }
  for (const [a, up, dn, w] of [[62, 6, 14, 3.4], [298, 6, 14, 3.4], [140, 13, 6.5, 3], [172, 12, 5.5, 2.8], [204, 13, 7, 3], [230, 12, 5, 2.6]]) { const h = hem(a); lockMesh(b, { tile: tile('half'), nF: 3, line: .8, id: a, pts: range(0, 1, 1 / 9).map(t => { const r = h - up + (up + dn) * t, { p, n } = P(a + (a < 180 ? 4 : -4) * t * t, r, 1.2 + puffy(a, r) * (1 - t) - 1.6 * t * t); return { p, n, row: r, skin: H, w: w * width(t, { root: .3, peak: .4, end: .4 }), th: .7 * smooth(1.03, .6, t) + .04 } }) }) }
}
