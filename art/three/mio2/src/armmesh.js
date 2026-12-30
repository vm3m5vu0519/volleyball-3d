// 手臂和肩膀（八位共用）：肩頭是一整片從身體長出來的皮膚，不是把一根管子插進身體。
// 各人的關節位置和粗細從 armKit 的參數給，形狀共用。尺寸照立繪量：上臂中段兩側平、手肘收、前臂上三分之一最寬、手腕最細。
import { MAT, table, Y, lerp, clamp, smooth, range } from './geo.js'
// 中心線和半徑：[列, x, z, 外側, 內側, 前, 後]。226 列以上只有外套會用到（皮膚改用 shoulderPoint）
const FORM = table([[180, 38, -9, 5.4, 5.4, 9, 9], [187, 47.4, -9, 12.4, 12.4, 14.6, 14.6], [197, 54, -9, 14.6, 14.6, 16, 16], [212, 61, -9.5, 13.8, 12.8, 14.6, 14.6], [226, 68.4, -10.6, 12.5, 11.5, 13, 13.2],
  [240, 75.4, -12.4, 11.9, 11.6, 13.3, 13], [254, 82.9, -14.2, 11.5, 11.7, 12.7, 12.3], [266, 90, -15.4, 11.1, 11.3, 11.5, 11.4], [278, 97.2, -15.8, 11.1, 11, 10.7, 10.9], [288, 103, -15.4, 12.6, 12, 11.7, 11], [297, 108.4, -14.3, 13.1, 12.6, 12.3, 11],
  [309, 115.6, -12.1, 11.9, 11.5, 11.7, 10.6], [321, 123.3, -9.4, 10.2, 9.9, 10.6, 10], [332, 130.8, -6.6, 8.8, 8.6, 9.7, 9.5], [345, 139.5, -4, 8, 8, 9.2, 9.6], [358, 147.5, -1, 7.8, 7.8, 9.4, 9.8]])
MAT.armfold = [0xecc4b7, 0xd09b8f, 8] // 皮膚上的摺線：比膚色深一點點，遠看只是一道淡淡的轉折
const TAU = Math.PI * 2, wrap = d => d - Math.round(d), bump = (x, s) => Math.exp(-((x / s) ** 2))
// 手肘：後面（u .5）有骨頭的角，前面（u 0）是彎的那一側，凹一點
const elbow = (row, u) => 2.1 * bump(row - 280, 8) * bump(wrap(u - .5), .1) - .9 * bump(row - 279, 9) * bump(wrap(u - .01), .1)
const JOIN = 226
const SHOULDER_T = [0, .05, .12, .2, .28, .36, .44, .52, .6, .68, .76, .84, .92, 1]
const ARM_ROWS = [234, 243, 252, 260, 266, 271, 275, 279, 283, 287, 292, 298, 305, 311]
const RING = { row: 202, z: -8, up: 29, down: 30, front: 22, back: 19 }
let HOLE = null // 這個人袖洞的位置（shoulder 記下來，calmShoulder 用）
const pack = E => { const L = E.filter(q => q[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((q, w) => q + w[1], 0); return L.map(([n, w]) => [n, w / s]) }
// joints：肩、肘、腕 [x, 列]；thick：粗細倍率（一個數字，或 [[列, 倍率], …]）
const BASE = [[51, 192], [98, 279], [143, 351]]
export function armKit({ joints = BASE, thick = 1 } = {}) {
const [[sx, sr], [ex, er], [wx, wr]] = joints, [[bx, br], [cx, cr], [dx0, dr]] = BASE, tt = typeof thick === 'number' ? null : table(thick), thk = r => tt ? tt(r)[0] : thick
const toBase = r => r < er ? br + (r - sr) * (cr - br) / (er - sr) : cr + (r - er) * (dr - cr) / (wr - er), ARM = r => { const q = toBase(r), [x, z, ...R] = FORM(q), k = thk(r); return [x < cx ? sx + (x - bx) * (ex - sx) / (cx - bx) : ex + (x - cx) * (wx - ex) / (dx0 - cx), z, ...R.map(v => v * k)] }
function armPoint(row, u, grow = 0, deep = grow) {
  const [x, z, ro, ri, rf, rb] = ARM(row), x0 = ARM(row - 3)[0], x1 = ARM(row + 3)[0]; let dx = x1 - x0, dy = -6, l = Math.hypot(dx, dy); if (row < 196) { dx = .52; dy = -.85; l = 1 } dx /= l; dy /= l
  const a = u * TAU, S = Math.sin(a), C = Math.cos(a), e = elbow(toBase(row), u), s = S * ((S > 0 ? ro : ri) + grow + e), c = C * ((C > 0 ? rf : rb) + deep + e); return [x - dy * s, Y(row) + dx * s, z + c]
}
// 權重：手肘內側（前面）換得快、外側換得慢，彎起來裡面是一條摺線、外面是骨頭的角
const elbowRow = (row, u) => { const d = row - er, k = lerp(1, lerp(1, 1.55, .5 + .5 * Math.cos(u * TAU)), smooth(34, 17, Math.abs(d))); return er + d * k }
// ---- 肩頭：從身體表面的一圈（t＝0）長到上臂 226 列（t＝1）。後面接 limb
function shoulder({ torso, torsoSkin, bones, ring = {}, inset = 1.5, insetTop = 1.5, turn = [.18, .5], side = [.04, .86], end = 1.42 }) {
  const R = { ...RING, ...ring }; HOLE = { ...R, S: [sx, Y(sr)], E: [ex, Y(er)] }
  // 身體表面：給高度和前後，算出那裡的 x
  const X = (row, z) => { const [w, f, k] = torso(row), q = lerp(insetTop, inset, smooth(180, 194, row)) * smooth(166, 176, row) + .45, d = (z > 0 ? f : k) - q; return (w - q) * (1 - Math.min(.995, Math.abs(z) / d) ** 2.2) ** (1 / 2.2) }
  const at = (a, s) => { const S = Math.sin(a), C = Math.cos(a), row = R.row - S * s * (S > 0 ? R.up : R.down), z = R.z + C * s * (C > 0 ? R.front : R.back); return [X(row, z), Y(row), z] }
  const tan = (P, Q, L) => { const d = Q.map((v, i) => v - P[i]), l = Math.hypot(...d) || 1; return d.map(v => v / l * L) }
  const point = (t, u) => { const a = u * TAU, S = Math.sin(a), P = at(a, 1), Q = armPoint(JOIN, u), A = tan(P, at(a, .9), 45), B = tan(Q, armPoint(JOIN + 4, u), 45), t2 = t * t, t3 = t2 * t
    const h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, t3 - t2, 3 * t2 - 2 * t3], p = P.map((v, i) => v * h[0] + A[i] * h[1] + B[i] * h[2] + Q[i] * h[3])
    const g = Math.sin(Math.PI * t ** .88) ** 1.6, up = Math.max(0, S) ** 1.3, side = Math.abs(Math.cos(a)) // 三角肌：上面最圓，前後帶一點
    return [p[0] + g * (5.6 * up + 1.5 * side * Math.max(0, S)), p[1] + g * 7 * up, p[2] + g * 2.4 * Math.cos(a)] }
  // 權重。上面（三角肌、靠脖子那側）：先交給鎖骨，再在肩關節正上方很快換成上臂，不經過半轉的骨頭。
  // 舉手時多出來的皮膚會疊進肉裡，外面看到的是一道乾淨的夾角；慢慢換的話中間那幾排會往下掉，變成缺口。
  // 腋下：直接從身體換到上臂，一路到上臂 252 列才換完（keep；袖套接著的人用 end 提早換完，皮膚才不會從袖口露出來），舉手時從側腹到手臂是一條直線，拉伸平均攤開
  const inner = u => 1 - smooth(-.75, .75, Math.sin(u * TAU)), keep = (s, u) => inner(u) * (1 - lerp(smooth(-.02, end, s), clamp((s + .02) / (end + .02)), .65))
  // 正前正後換得慢一點，手往前伸（墊球）時肩膀前面才不會折出一道像關節娃娃的線
  const TT = u => { const k = smooth(.15, .8, Math.sin(u * TAU)); return [lerp(side[0], turn[0], k), lerp(side[1], turn[1], k)] }
  const skin = (t, u) => { const q = inner(u), o = {}, add = (L, w) => { for (const [n, v] of L) o[n] = (o[n] || 0) + v * w }, own = torsoSkin(746 - point(0, u)[1]), J = bones(JOIN)
    const [T0, T1] = TT(u), top = smooth(T0, T1, t), cl = smooth(0, .3, t), end = smooth(.7, 1, t); add(own, (1 - q) * (1 - top) * (1 - cl)); add([['clavicleL', 1]], (1 - q) * (1 - top) * cl); add([['upT0L', 1]], (1 - q) * top * (1 - end)); add(J, (1 - q) * top * end)
    const c = keep(t, 3 / 4), low = smooth(.55, 1, t); add(own, q * c); add([['upT0L', 1]], q * (1 - c) * (1 - low)); add(J, q * (1 - c) * low)
    return pack(Object.entries(o)) }
  const arm = (row, u, w) => { const c = keep(1 + (row - JOIN) / 62, u); return c < .004 ? w : pack([...w.map(([n, v]) => [n, v * (1 - c)]), ...torsoSkin(746 - point(0, u)[1]).map(([n, v]) => [n, v * c])]) }
  return { point, skin, arm }
}
// 皮膚上的線：只有手肘內側的摺（淡淡的，太深會像傷痕）
function armLines(b, SHO, bend, mirror) {
  const ax = r => { const [x, z] = ARM(r); return [x, Y(r), z] }, E = o => line(b, { surf: (r, u) => armPoint(279 + (r - 279) * 100, u), skin: (r, u) => bend(279 + (r - 279) * 100, u), center: r => ax(279 + (r - 279) * 100), mirror, ...o, path: o.path.map(([r, u]) => [279 + (r - 279) / 100, u]) })
  E({ path: [[277.4, -.1], [279.6, -.04], [280.2, .035]], w: .22, mat: 'armfold' }) // 手肘內側的摺
}
// 整條手臂一片到底：肩頭（t 0～1）接手臂（t＝1＋(列−226)／100），中間沒有接縫。rows：手肘以下再加哪些列；bend(列)＝權重；point＝前臂到手腕的形狀
function limb(b, { SHO, rows = [], bend, point = armPoint, line = 1, nA = 28, mirror, normalFrom, ...rest }) {
  const row = t => JOIN + (t - 1) * 100, F0 = b.p.length / 3, W = (r, u) => bend(elbowRow(r, u))
  b.loft({ ts: [...SHOULDER_T, ...[...ARM_ROWS, ...rows].map(r => 1 + (r - JOIN) / 100)], nA, mirror, bands: [[-1, 'skin']], normalFrom, line: t => line * smooth(.3, .6, t), skin: (t, u) => t <= 1 ? SHO.skin(t, u) : SHO.arm(row(t), u, W(row(t), u)), point: (t, u) => t <= 1 ? SHO.point(t, u) : point(row(t), u), ...rest })
  if (b.grids) b.grids[b.grids.length - 1].keep = true // 省面時不動：手肘、肩膀的排距是照彎曲排的
  armpitNormals(b, F0, nA, mirror); armLines(b, SHO, W, mirror)
}
return { armPoint, elbowRow, shoulder, limb, center: ARM }
}
// 腋下的法線往外翻一點：放下手臂時夾在裡面看不到，舉手時才不會整塊變成鋸齒邊的暗面
function armpitNormals(b, F0, N, mirror) { const m = mirror ? -1 : 1
  for (let j = 0; j < N; j++) { const low = 1 - smooth(-.75, .3, Math.sin(j / N * TAU)), front = Math.cos(j / N * TAU)
    for (let i = 0; i < SHOULDER_T.length; i++) { const k = .8 * low * smooth(1, .6, SHOULDER_T[i]), o = (F0 + i * N + j) * 3; if (k <= 0) continue; const d = [m * .88, .1, .32 * front + .12], v = d.map((q, z) => lerp(b.n[o + z], q, k)), l = Math.hypot(...v) || 1; for (let z = 0; z < 3; z++) b.n[o + z] = v[z] / l } } }
// 肩根、腋下、肩後：這裡的皮膚是好幾層疊起來的（身體、手臂、畫在衣服上的皮膚），手一動每個點轉的角度又不一樣，
// 兩色的明暗交界線切過去就變成鋸齒和碎塊。做法：這一帶一律當亮面，往手臂 9 公分內慢慢恢復，影子在上臂自己收尖；
// 袖洞裡的幾層皮膚借同一片平緩曲面的法線，亮塊也不會一片一片。fitMesh 對身體做完之後呼叫一次。
const LIT = .9
export function calmShoulder(b) {
  if (!HOLE) return; const H = HOLE, ax = H.E[0] - H.S[0], ay = H.E[1] - H.S[1], L = Math.hypot(ax, ay)
  for (let i = 0; i < b.p.length / 3; i++) { const kind = b.a[i * 4]; if (kind !== 0 && kind !== 1 && kind !== 5) continue
    const s = Math.sign(b.p[i * 3]) || 1, x = Math.abs(b.p[i * 3]), y = b.p[i * 3 + 1], z = b.p[i * 3 + 2], row = 746 - y; if (x < 20 || row > 300 || row < 160) continue; const x0 = kind === 1 ? 28 - 8 * smooth(178, 188, row) : 28
    const e = Math.hypot((row - H.row) / (row < H.row ? H.up : H.down), (z - H.z) / (z > H.z ? H.front : H.back)), hole = smooth(x0, x0 + 8, x) * smooth(74, 62, x) * (kind === 1 ? smooth(2, 1.45, e) : smooth(1.55, 1.15, e))
    const t = ((x - H.S[0]) * ax + (y - H.S[1]) * ay) / L, off = Math.hypot(x - H.S[0] - ax / L * t, y - H.S[1] - ay / L * t), arm = kind === 1 ? smooth(80, 40, t) * smooth(28, 20, off) * smooth(-24, -8, t) : 0, k = Math.max(hole, arm); if (k <= 0) continue
    if (b.a[i * 4 + 2] < 1.2) b.a[i * 4 + 2] -= LIT * k
    if (kind === 1 && k > .3) b.b[i * 4 + 1] = (i * .618034) % 1 * 2 - 1 // 皮膚畫圖時不用這一格；放亂數是給省面工具（lod.mjs）看的，它就不會省肩根這一小塊，撲球時才不會拉出長邊
    const kn = .85 * (kind === 1 ? hole * smooth(66, 50, x) : hole * smooth(1.12, .95, e)); if (kn <= 0) continue
    const q = [s, (y - (746 - H.row)) / 130, (z - H.z) / 95], l = Math.hypot(...q) || 1, n = q.map((v, m) => v / l * kn + b.n[i * 3 + m] * (1 - kn)), g = Math.hypot(...n) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = n[m] / g } }
// ---- 畫在皮膚上的細線。f(t) → { p, q（算法線用的另外兩點）, skin }
const nrm = (f, x, y) => { const e = .004, P = f(x, y), A = f(x + e, y), B = f(x, y + e), a = A.map((v, i) => v - P[i]), b = B.map((v, i) => v - P[i]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1; return { p: P, n: n.map(v => v / l) } }
// path：[[x, y], …] 折線；surf(x, y) 是表面；c 用來把法線翻到朝外
export function line(b, { path, surf, skin, center, w = .32, mat = 'fold', mirror = false, n = 12, lift = .1, taper = .7 }) {
  const g = t => { const f = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), k = f - i, A = path[Math.max(0, i - 1)], B = path[i], C = path[i + 1], D = path[Math.min(path.length - 1, i + 2)]; return [0, 1].map(m => .5 * (2 * B[m] + (C[m] - A[m]) * k + (2 * A[m] - 5 * B[m] + 4 * C[m] - D[m]) * k * k + (3 * B[m] - A[m] - 3 * C[m] + D[m]) * k ** 3)) }
  const pts = range(0, 1, 1 / n).map(t => { const [x, y] = g(t), q = nrm(surf, x, y), c = center(x, y), s = q.n.reduce((v, m, i) => v + m * (q.p[i] - c[i]), 0) < 0 ? -1 : 1, N = q.n.map(v => v * s); return { p: q.p.map((v, i) => v + N[i] * lift), n: N, w: Math.max(.04, w * Math.sin(Math.PI * lerp(.05, .95, t)) ** taper), th: .1, row: t, xy: [x, y] } })
  b.strand({ id: 0, mat, mirror, nA: 5, line: 0, calm: .9, skin: q => skin(...(pts[Math.round(clamp(q.row) * n)].xy)), pts })
}
