// 身體和手臂接成一整片皮膚：把兩個形狀合成一個實心體，再從外面取一層皮。
// 手臂和身體各做一塊再插在一起的話，舉手時一定看得到接縫（同事原版也是）。
import { Y, lerp, clamp, smooth, range } from './geo.js'
import { POSES, RAISED, LOW } from './poses.js'
const V = 1.5
const hyp = Math.hypot
// 軀幹：superellipse 截面，回傳離表面多遠（外正內負，近似）
function torsoD(T, x, r, z) { const [w, f, k] = T(r), d = z > 0 ? f : k, a = Math.abs(x) / w, c = Math.abs(z) / d, n = 2.2, q = a ** n + c ** n; if (q < 1e-6) return -Math.min(w, d); const g = q ** (1 / n), m = g ** (1 - n), gx = m * a ** (n - 1) / w, gz = m * c ** (n - 1) / d; return (g - 1) / Math.max(hyp(gx, gz), 1e-4) }
// 手臂：沿中線找最近的截面。朝身體那一側在關節處薄，兩邊的縫才會靠近關節，舉手時要拉開的皮才短
function armD(A, x, y, z) { const off = q => (x - q.x) * q.ax + (y - q.y) * q.ay; let bi = 0, bd = 1e9; for (let i = 0; i < A.length; i++) { const t = Math.abs(off(A[i])); if (t < bd) { bd = t; bi = i } }
  // 落在兩個截面中間就取中間值，表面才不會一格一格
  let q = A[bi]; const o0 = off(q), q1 = A[bi + Math.sign(o0)]; if (q1) { const o1 = off(q1); if (o0 * o1 < 0) { const t = o0 / (o0 - o1), m = {}; for (const k in q) m[k] = lerp(q[k], q1[k], t); q = m } }
  const al = (x - q.x) * q.ax + (y - q.y) * q.ay, s = (x - q.x) * -q.ay + (y - q.y) * q.ax, rs = s < 0 ? q.rx * q.fit : q.rx, c = (z - q.z) / q.rz, e = s / rs, g = hyp(e, c), over = bi === 0 ? Math.max(0, -al) : 0
  const side = g < 1e-4 ? -rs : (g - 1) * g / hyp(e / rs, c / q.rz); return over ? hyp(Math.max(0, side), over) + Math.min(0, side) * 0 : side }
// K＝兩個形狀相接處抹多圓。腋下也要圓：真人那裡有一片皮膚連著，切成窄縫的話，舉手時沒有皮可以拉，會變成一個台階
const smin = (a, b, K) => { const h = clamp(.5 + .5 * (b - a) / K); return lerp(b, a, h) - K * h * (1 - h) }
const LAT = 8, PIT = 0, WS = 240
// 輔助骨 pit／brach 的轉動：從鎖骨的方向往上臂轉 w 成，跟遊戲裡的骨頭約束同一個算法。矩陣是 3 欄轉動＋位移
const JOINT = [50.999,553.984,-9]
export function partTurn(C, U, w, J = JOINT) {
  const R = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R.push(C[r * 3] * U[c * 3] + C[r * 3 + 1] * U[c * 3 + 1] + C[r * 3 + 2] * U[c * 3 + 2])
  let q = [R[5] - R[7], R[6] - R[2], R[1] - R[3]]; const s = hyp(...q) / 2, co = (R[0] + R[4] + R[8] - 1) / 2, an = Math.atan2(s, co) * w, l = hyp(...q)
  if (l < 1e-3) q = co > 0 ? [1, 0, 0] : [0, 1, 2].map(e => Math.sqrt(Math.max(0, (R[e * 4] + 1) / 2))); else q = q.map(v => v / l)
  const [x, y, z] = q, c = Math.cos(an), n = Math.sin(an), t = 1 - c, T = [t * x * x + c, t * x * y + n * z, t * x * z - n * y, t * x * y - n * z, t * y * y + c, t * y * z + n * x, t * x * z + n * y, t * y * z - n * x, t * z * z + c]
  const O = []; for (let a = 0; a < 3; a++) for (let r = 0; r < 3; r++) O.push(C[r] * T[a * 3] + C[3 + r] * T[a * 3 + 1] + C[6 + r] * T[a * 3 + 2])
  for (let r = 0; r < 3; r++) O.push(C[r] * J[0] + C[3 + r] * J[1] + C[6 + r] * J[2] + C[9 + r] - O[r] * J[0] - O[3 + r] * J[1] - O[6 + r] * J[2]); return O
}
const cache = new Map()
// 上臂根部 upT0：跟上臂一起舉，但把自轉整個抵掉（真人肩膀根部的皮膚幾乎不跟著自轉）。比賽裡手舉高時自轉中位數 66 度、最多 151 度，照跟的話厚的那面會轉到外側、腋下凸一角
const AXIS = (a => a.map(v => v / hyp(...a)))([47, -87, -6]), ROLL = 1
// 中間 upT1 抵掉六成：一口氣從「不轉」接到「照轉」，中間會像擰毛巾一樣變細
const HALF = .61
export function rootTurn(C, U, s = 1, roll = ROLL) {
  const A = [AXIS[0] * s, AXIS[1], AXIS[2]], J = [JOINT[0] * s, JOINT[1], JOINT[2]], M = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) M.push(C[r * 3] * U[c * 3] + C[r * 3 + 1] * U[c * 3 + 1] + C[r * 3 + 2] * U[c * 3 + 2])
  const tr = M[0] + M[4] + M[8], w = Math.sqrt(Math.max(1e-9, 1 + tr)) / 2, v = [(M[5] - M[7]) / (4 * w), (M[6] - M[2]) / (4 * w), (M[1] - M[3]) / (4 * w)]; let t = 2 * Math.atan2(v[0] * A[0] + v[1] * A[1] + v[2] * A[2], w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; t *= -roll
  const [x, y, z] = A, c = Math.cos(t), n = Math.sin(t), q = 1 - c, T = [q * x * x + c, q * x * y + n * z, q * x * z - n * y, q * x * y - n * z, q * y * y + c, q * y * z + n * x, q * x * z + n * y, q * y * z - n * x, q * z * z + c], O = []
  for (let a = 0; a < 3; a++) for (let r = 0; r < 3; r++) O.push(U[r] * T[a * 3] + U[3 + r] * T[a * 3 + 1] + U[6 + r] * T[a * 3 + 2])
  for (let r = 0; r < 3; r++) O.push(U[r] * J[0] + U[3 + r] * J[1] + U[6 + r] * J[2] + U[9 + r] - O[r] * J[0] - O[3 + r] * J[1] - O[6 + r] * J[2]); return O
}
// 某個舉手姿勢「該長的樣子」：身體＋完整粗細的手臂＋脖子到肩頭的斜方肌＋側身到上臂的背闊肌，合成一個實心形狀，回傳離表面多遠。
//   放下手時手臂根部朝腋下那側只做兩成厚（藏在身體裡），舉高時要用完整的厚度，不然根部比手肘還細
const FULL = r => lerp(.5, .8, smooth(184, 222, r)), KA = 24, KT = 14, TRAP = [[17, 180, -11, 11], [0, 0, 0, 14]] , DORS = [[41, 252, -6, 13], [66, 222, -10, 13]] // 斜方肌兩端：脖子根部（x、列、z、粗細）；肩關節（位移、粗細）。背闊肌兩端：側身（跟身體）；上臂後側（跟手臂）
// 離表面多遠：同一個位置會問上萬次，所以每 1 單位一格記下來（用到才算），中間內插；超出範圍就直接算
function gridded(f, x0, y0, z0, nx, ny, nz) {
  const G = new Float32Array(nx * ny * nz).fill(NaN), sy = nx, sz = nx * ny, g = (i, j, k) => { const q = i + j * sy + k * sz; let v = G[q]; if (v !== v) v = G[q] = f(x0 + i, y0 + j, z0 + k); return v }
  return (x, y, z) => { const a = x - x0, b = y - y0, c = z - z0, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return f(x, y, z)
    const u = a - i, v = b - j, w = c - k, p = g(i, j, k) * (1 - u) + g(i + 1, j, k) * u, q = g(i, j + 1, k) * (1 - u) + g(i + 1, j + 1, k) * u, r = g(i, j, k + 1) * (1 - u) + g(i + 1, j, k + 1) * u, s = g(i, j + 1, k + 1) * (1 - u) + g(i + 1, j + 1, k + 1) * u
    return (p * (1 - v) + q * v) * (1 - w) + (r * (1 - v) + s * v) * w }
}
function solid(T, A, slim) {
  const B = A.map(q => ({ ...q, fit: Math.max(q.fit, FULL(q.r)) })), inv = (m, x, y, z) => { if (!m) return [x, y, z]; const a = x - m[9], b = y - m[10], c = z - m[11]; return [m[0] * a + m[1] * b + m[2] * c, m[3] * a + m[4] * b + m[5] * c, m[6] * a + m[7] * b + m[8] * c] }
  const on = (m, p) => m ? [0, 1, 2].map(k => m[k] * p[0] + m[3 + k] * p[1] + m[6 + k] * p[2] + m[9 + k]) : p, row = q => [q[0], Y(q[1]), q[2]]
  const cone = (s, e, r0, r1) => { const d = e.map((v, k) => v - s[k]), dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const t = clamp(((x - s[0]) * d[0] + (y - s[1]) * d[1] + (z - s[2]) * d[2]) / dd); return hyp(x - s[0] - d[0] * t, y - s[1] - d[1] * t, z - s[2] - d[2] * t) - lerp(r0, r1, t) } }
  const dT = gridded((x, y, z) => torsoD(T, Math.abs(x), 746 - y, z), -20, 420, -70, 160, 190, 140), dA = gridded((x, y, z) => armD(B, x, y, z), -30, 420, -80, 190, 220, 150)
  return (body, root) => { const trap = cone(on(body, row(TRAP[0])), on(root, JOINT).map((v, k) => v + TRAP[1][k]), TRAP[0][3], TRAP[1][3]), up = smooth(.05, .8, root[1] * AXIS[0] + root[4] * AXIS[1] + root[7] * AXIS[2]), D = DORS[1].map((v, k) => lerp([52, 200, -10, 8][k], v, up)), dors = cone(on(body, row(DORS[0])), on(root, row(D)), lerp(6, DORS[0][3], up), D[3])
    return (x, y, z) => { const p = inv(body, x, y, z), q = inv(root, x, y, z); return smin(smin(smin(dT(p[0], p[1], p[2]) + slim, dA(q[0], q[1], q[2]), KA), trap(x, y, z), KT), dors(x, y, z), 20) } }
}
// torso／arm 是量好的表；r0～r1 是身體的範圍，rA 是手臂做到哪一列
function build(T, arm, r0, r1, rA, slim) {
  const A = []; for (let r = 181; r <= rA + 8; r += .75) { const [x, z, rx, rz] = arm(r), x0 = arm(r - 3)[0], x1 = arm(r + 3)[0], k = smooth(188, 202, r), l0 = hyp(x1 - x0, 6); let ax = lerp(.52, (x1 - x0) / l0, k), ay = lerp(-.85, -6 / l0, k); const l = hyp(ax, ay); A.push({ x, y: Y(r), z, rx, rz, ax: ax / l, ay: ay / l, r, fit: lerp(.22, 1, smooth(190, 278, r)) }) }
  const last = A.findIndex(q => q.r >= rA), E = A[last], endD = (x, y) => (x - E.x) * E.ax + (y - E.y) * E.ay
  const both = (x, y, z) => [torsoD(T, x, 746 - y, z) + slim, armD(A, x, y, z)], F = (x, y, z) => { const [a, b] = both(x, y, z); return smin(a, b, lerp(12, 13, smooth(196, 214, 746 - y)) * (1 - .8 * smooth(222, 244, 746 - y))) }
  const X1 = 92, nx = Math.ceil(X1 / V) + 1, yTop = Y(r0), yLow = Y(r1), ny = Math.ceil((yTop - yLow) / V) + 1, z0 = -50, nz = Math.ceil(112 / V) + 1, dy = (yTop - yLow) / (ny - 1)
  const at = (i, j, k) => i + nx * (j + ny * k), G = new Float32Array(nx * ny * nz); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[at(i, j, k)] = F(i * V, yLow + j * dy, z0 + k * V)
  // surface nets：每一格有正有負就放一個點
  const P = [], id = new Int32Array(nx * ny * nz).fill(-1)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, s = [0, 0, 0]; const g = []; for (let c = 0; c < 8; c++) g.push(G[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]); const neg = g.filter(v => v < 0).length; if (!neg || neg === 8) continue
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b) && (g[c] < 0) !== (g[c | b] < 0)) { const t = g[c] / (g[c] - g[c | b]); s[0] += (c & 1) + (b === 1 ? t : 0); s[1] += (c >> 1 & 1) + (b === 2 ? t : 0); s[2] += (c >> 2) + (b === 4 ? t : 0); n++ }
    id[at(i, j, k)] = P.length; P.push([(i + s[0] / n) * V, yLow + (j + s[1] / n) * dy, z0 + (k + s[2] / n) * V, i, j]) }
  const grad = (x, y, z, e = .6) => { const g = [F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)], l = hyp(...g) || 1; return [g.map(v => v / l), l / (2 * e)] }
  // 貼回表面；中線和上下開口的點留在邊上
  for (const p of P) { for (let m = 0; m < 3; m++) { const [n, l] = grad(p[0], p[1], p[2]), d = clamp(F(p[0], p[1], p[2]) / Math.max(l, .4), -1, 1); for (let e = 0; e < 3; e++) p[e] -= n[e] * d } if (p[3] === 0) p[0] = 0; if (p[4] === 0) p[1] = yLow; if (p[4] === ny - 2) p[1] = yTop }
  for (const p of P) { const [n, l] = grad(p[0], p[1], p[2]); if (p[3] === 0) n[0] = 0; const h = hyp(...n) || 1; p.n = n.map(v => v / h); const [a, b] = both(p[0], p[1], p[2]); p.m = a - b }
  const Q = [], quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? Q.push([a, b, c], [a, c, d]) : Q.push([a, c, b], [a, d, c]) }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const s = G[at(i, j, k)] < 0
    if (j && (G[at(i + 1, j, k)] < 0) !== s) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s)
    if (i && (G[at(i, j + 1, k)] < 0) !== s) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s)
    if (i && j && (G[at(i, j, k + 1)] < 0) !== s) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s) }
  // 手臂做到 rA 為止，下面接原本的手臂
  const arms = P.map(p => p.m > 0), D = P.map((p, i) => arms[i] ? endD(p[0], p[1]) : -99), tri = Q.filter(t => t.every(i => D[i] < 1.5)), N = P.map(() => new Set())
  for (const t of tri) for (let e = 0; e < 3; e++) { N[t[e]].add(t[(e + 1) % 3]); N[t[e]].add(t[(e + 2) % 3]) }
  for (let k = 0; k < 24; k++) { const S = P.map((p, i) => { const n = [...p.n]; for (const j of N[i]) for (let e = 0; e < 3; e++) n[e] += P[j].n[e] * .7; if (p[3] === 0) n[0] = 0; const l = hyp(...n) || 1; return n.map(v => v / l) }); P.forEach((p, i) => { p.n = S[i] }) }
  return { P, tri, N: N.map(s => [...s]), yTop, yLow, posed: solid(T, A, slim) }
}
// 反推跟動比例（Delta Mush 的想法）：每個比賽姿勢先照原本比例彎，再把皮膚抹順、補回原本的起伏，
//   當成「這個姿勢該長的樣子」，然後替每個點找最接近的骨頭比例。不用人工猜比例
// 輪流做：沿皮膚抹勻（點才不會擠在一起）→ 貼到目標表面 S。只抹不貼的話手臂會越抹越細
//   頭三輪抹得特別久：起點如果折在一起，不先攤開的話貼回去就是一個缺口。已經貼在表面上的點不用再算方向，省四分之三的時間
function settle({ N }, X, S, mask, idx, rounds = 40) {
  const st = [0], nx = []; for (const i of idx) { nx.push(...N[i]); st.push(nx.length) } const J = Int32Array.from(nx, j => j * 3); let A = Float64Array.from(X), B = Float64Array.from(X)
  for (let k = 0; k < rounds; k++) { for (let r = 0; r < (k < 3 ? 60 : 8); r++) { for (let q = 0; q < idx.length; q++) { const a = st[q], c = st[q + 1], t = idx[q] * 3, m = .6 * mask[idx[q]]; let x = 0, y = 0, z = 0; for (let u = a; u < c; u++) { const j = J[u]; x += A[j]; y += A[j + 1]; z += A[j + 2] } const w = m / (c - a), o = 1 - m; B[t] = A[t] * o + x * w; B[t + 1] = A[t + 1] * o + y * w; B[t + 2] = A[t + 2] * o + z * w } const T = A; A = B; B = T }
    for (const i of idx) { if (!mask[i]) continue; const t = i * 3, x = A[t], y = A[t + 1], z = A[t + 2], h = .5, v = S(x, y, z); if (Math.abs(v) < .04) continue; const a = (S(x + h, y, z) - v) / h, b = (S(x, y + h, z) - v) / h, c = (S(x, y, z + h) - v) / h, l = hyp(a, b, c) || 1, m = clamp(v / Math.max(l, .5), -4, 4) * mask[i] / l; A[t] -= a * m; A[t + 1] -= b * m; A[t + 2] -= c * m } }
  return A
}
const aroundJoint = (P, N, armRow) => { const mask = P.map(p => { const r = hyp(p[0] - 51, p[1] - 540, p[2] + 9), row = 746 - p[1]; return (1 - smooth(50, 84, r)) * smooth(12, 24, p[0]) * smooth(168, 173, row) * (p.m > 0 ? 1 - smooth(226, 243, armRow(p)) : 1) }); return [mask, P.map((_, i) => i).filter(i => mask[i] > 0 && N[i].length)] }
function refit(M, W0, lock, armRow, soft = 260, keep = 6) {
  const { P, N } = M, n = P.length, BN = ['chest2', 'chest', 'neck', 'clavicleL', 'pitL', 'shoulderL', 'brachL', 'upT0L', 'upT1L', 'upperArmL', 'upTwL'], nb = BN.length, W = W0.map(o => BN.map(k => o.get(k) || 0)), ok = P.map((p, i) => !lock[i] && N[i].length && W[i].reduce((a, v) => a + v, 0) > .999)
  const ref = P.map((p, i) => N[i].length ? N[i][0] : i), start = new Int32Array(n + 1), near = []; for (let i = 0; i < n; i++) { start[i] = near.length; near.push(...N[i]) } start[n] = near.length; const nx = Int32Array.from(near)
  const relax = S => { let A = new Float64Array(n * 3), B = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) A[i * 3 + e] = B[i * 3 + e] = S[i][e]
    for (let k = 0; k < soft; k++) { for (let i = 0; i < n; i++) { const a = start[i], c = start[i + 1]; if (a === c) continue; let x = 0, y = 0, z = 0; for (let q = a; q < c; q++) { const j = nx[q] * 3; x += A[j]; y += A[j + 1]; z += A[j + 2] } const m = .6 / (c - a), t = i * 3; B[t] = A[t] * .4 + x * m; B[t + 1] = A[t + 1] * .4 + y * m; B[t + 2] = A[t + 2] * .4 + z * m } const T = A; A = B; B = T }
    return P.map((_, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]) }
  const T = new Array(n); for (let i = 0; i < n; i++) T[i] = []; for (const t of M.tri) for (const i of t) if (T[i].length < 8) T[i].push(t)
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], un = a => { const l = hyp(...a) || 1; return a.map(v => v / l) }
  const frame = (S, i) => { const m = [0, 0, 0]; for (const t of T[i]) { const c = cross(sub(S[t[1]], S[t[0]]), sub(S[t[2]], S[t[0]])); for (let e = 0; e < 3; e++) m[e] += c[e] } const z = un(m), d = sub(S[ref[i]], S[i]), k = dot(d, z), x = un(d.map((v, e) => v - z[e] * k)); return [x, cross(z, x), z] }
  // 開口邊緣的點抹了會縮進去，靠近邊緣的都鎖住不動，只在裡面取用
  const S0 = relax(P), dl = P.map((p, i) => { if (!ok[i]) return null; const F = frame(S0, i), d = sub(p, S0[i]); return F.map(a => dot(d, a)) })
  // 放下手時腋下是一條深溝，手越舉高越要攤平，不把溝補回去
  const pit = P.map(p => smooth(40, 12, hyp(p[0] - 52, (p[1] - Y(220)) * .8, (p[2] + 6) * .6)))
  // 舉手時背闊肌往外展開，把手臂根部和身體側面的落差填成斜坡；手臂根部那側往裡收一點
  const lat = P.map(p => { const r = 746 - p[1], z = Math.exp(-(((p[2] + 5) / 26) ** 2)); return p.m < 0 ? LAT * smooth(32, 47, p[0]) * z * Math.exp(-(((r - 214) / (r < 214 ? 14 : 30)) ** 2)) : -PIT * z * Math.exp(-(((r - 222) / 18) ** 2)) * smooth(66, 52, p[0]) })
  const [mk, mi] = aroundJoint(P, N, armRow)
  const move = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11]], A = P.map(() => new Float64Array(nb * nb)), R = P.map(() => new Float64Array(nb))
  POSES.forEach(o => { const flat = smooth(-.5, .5, -o.upperArmL[4]), imp = 1 + 3 * flat, Mb = BN.map(k => k === 'pitL' ? partTurn(o.clavicleL, o.upperArmL, .25) : k === 'brachL' ? partTurn(o.clavicleL, o.upperArmL, .75) : k === 'upT0L' ? rootTurn(o.clavicleL, o.upperArmL) : k === 'upT1L' ? rootTurn(o.clavicleL, o.upperArmL, 1, HALF) : o[k]), X = P.map(p => Mb.map(m => m ? move(m, p) : [p[0], p[1], p[2]])), Q = P.map((p, i) => { const s = W[i].reduce((a, v) => a + v, 0), q = [0, 0, 0]; for (let b = 0; b < nb; b++) for (let e = 0; e < 3; e++) q[e] += X[i][b][e] * W[i][b]; for (let e = 0; e < 3; e++) q[e] += p[e] * (1 - s); return q }), S = relax(Q), G = new Float64Array(n * 3)
    for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) G[i * 3 + e] = Q[i][e]; if (!ok[i]) continue; const F = frame(S, i), h = 1 - .75 * flat * pit[i], g = [0, 1, 2].map(e => S[i][e] + (F[0][e] * dl[i][0] + F[1][e] * dl[i][1] + F[2][e] * dl[i][2]) * h + (e ? 0 : lat[i] * flat)); for (let e = 0; e < 3; e++) G[i * 3 + e] = g[e] }
    // 手舉起來的姿勢：目標直接用「該長的樣子」，比例先盡量靠過去，剩下的才交給修正形狀
    const Gs = flat > 0 ? settle(M, G, M.posed(Mb[0], Mb[7]), mk, mi) : G
    for (let i = 0; i < n; i++) { if (!ok[i]) continue; const g = [0, 1, 2].map(e => lerp(G[i * 3 + e], Gs[i * 3 + e], flat))
      for (let a = 0; a < nb; a++) { const xa = sub(X[i][a], P[i]), gg = sub(g, P[i]); R[i][a] += imp * dot(xa, gg); for (let c = 0; c < nb; c++) A[i][a * nb + c] += imp * dot(xa, sub(X[i][c], P[i])) } } })
  // 每個點：非負、加起來是 1，慢慢往目標走；keep 是不要離原本太遠的拉力
  const simplex = v => { const s = [...v].sort((a, b) => b - a); let c = 0, t = 0; for (let i = 0; i < s.length; i++) { c += s[i]; const q = (c - 1) / (i + 1); if (s[i] > q) t = q } return v.map(x => Math.max(0, x - t)) }
  let V = W.map((w, i) => { if (!ok[i]) return w; const a = A[i], r = R[i]; let tr = keep; for (let b = 0; b < nb; b++) tr += a[b * nb + b]; let x = [...w]; for (let k = 0; k < 400; k++) { const g = x.map((v, b) => { let s = keep * (v - w[b]) - r[b]; for (let c = 0; c < nb; c++) s += a[b * nb + c] * x[c]; return s }); x = simplex(x.map((v, b) => v - g[b] / tr)) } return x })
  for (let k = 0; k < WS; k++) V = V.map((v, i) => !ok[i] ? v : v.map((q, b) => { let s = 0; for (const j of N[i]) s += V[j][b]; return lerp(q, s / N[i].length, .6) }))
  // 一個點最多跟 4 根骨頭：全部先減掉第 5 名再取，相鄰的點才不會一個砍這根、一個砍那根而錯開成裂痕
  const four = L => { const s = L.filter(q => q[1] > 1e-4).sort((x, y) => y[1] - x[1]), m = s[4]?.[1] || 0, r = s.slice(0, 4).map(q => [q[0], q[1] - m]).filter(q => q[1] > 1e-5), t = r.reduce((a, q) => a + q[1], 0); return new Map(r.map(q => [q[0], q[1] / t])) }
  // 鎖住的地方往外漸變回原本的比例
  let free = P.map((_, i) => lock[i] ? 0 : 1); for (let k = 0; k < 60; k++) free = free.map((v, i) => lock[i] || !N[i].length ? v : Math.min(v, N[i].reduce((m, j) => Math.min(m, free[j]), 1) + .07))
  for (let k = 0; k < 25; k++) free = free.map((v, i) => lock[i] || !N[i].length ? v : lerp(v, N[i].reduce((a, j) => a + free[j], 0) / N[i].length, .6))
  return W0.map((o, i) => { const m = new Map(); for (const [k, v] of o) m.set(k, (1 - (ok[i] ? free[i] : 0)) * v); if (ok[i]) BN.forEach((k, b) => m.set(k, (m.get(k) || 0) + free[i] * V[i][b])); return four([...m]) })
}
// 修正形狀：只調跟動比例，舉手時手臂根部一定會留一個台階。這裡把每個姿勢彎好的皮膚貼到「該長的樣子」（solid）上，
//   「貼之前和貼之後差多少」拆成 18 份共同的變化（主成分），每個點在每一份裡有自己的位移，存成一張表（PUSH.tab，一列一個點）；
//   頂點只記第幾列：aEx.z＝10＋列號，第 0 列全是 0。遊戲裡變成一張資料貼圖，著色器照列號查。
//   每一份用多少：看上臂現在的方向離哪幾個學過的姿勢近，就多用它們的份量（PUSH.at 學過的方向、PUSH.co 係數；src/view/character/armPush.js 用同一條算式）。
//   以前用固定的二次式分配，學的姿勢一多就顧此失彼
//   PUSH.nor 是同樣排法的第二張表：法線要跟著修（位移改了形狀、骨頭算的受光方向卻沒改，明暗會碎掉）
export const PUSH = { tab: [Array(54).fill(0)], nor: [Array(54).fill(0)], at: null, co: null }, NEAR = 2, TWIST = .6325
// 手臂離開自然垂手 22 度才開始修正，52 度全開。手往前下方伸（墊球、準備）不修：手臂貼著胸口，合成的實心形狀會把兩者黏成一塊，修了皮會折穿，不修反而乾淨
export const armOut = d => smooth(.93, .62, d[0] * AXIS[0] + d[1] * AXIS[1] + d[2] * AXIS[2]) * (1 - smooth(.1, .45, d[2]) * smooth(-.05, -.4, d[1]))
// d：手臂方向 3 個數＋自轉 3 個數（上臂的前方軸 × TWIST）。只看方向的話，同方向但自轉不同的姿勢分不開，腋下會多一個尖角
export const pushNear = (d, at) => { const h = armOut(d); return at.map(c => h * Math.exp(-NEAR * c.reduce((s, v, i) => s + (v - d[i]) ** 2, 0))) }
// 手臂的影子份量：關節附近不照光算（一彎就碎），往手腕慢慢變成「稍微容易有影子」（約佔寬度 15%），整條都不給的話看起來像紙
export const armShade = r => lerp(-1.1, .2, smooth(205, 275, r))
function corrective(M, fit, armRow) {
  const { P, N } = M, n = P.length, mask = P.map(p => { const r = hyp(p[0] - 51, p[1] - 540, p[2] + 9), row = 746 - p[1]; return (1 - smooth(50, 84, r)) * smooth(12, 24, p[0]) * smooth(168, 173, row) * (p.m > 0 ? 1 - smooth(226, 243, armRow(p)) : 1) }), idx = []; P.forEach((p, i) => { if ((mask[i] > 0 || hyp(p[0] - 51, p[1] - 540, p[2] + 9) < 84 && p[0] > 9 && p[1] < 586 && p[1] > 538) && N[i].length && fit[i].size) idx.push(i) })
  const mul = (m, p) => [0, 1, 2].map(e => m[e] * p[0] + m[3 + e] * p[1] + m[6 + e] * p[2] + m[9 + e])
  // 形狀的法線：三角形面積加權，再沿皮膚抹 6 次（格子很細，不抹會有雜訊）。flip：三角形方向跟原本法線相反時翻過來
  const norm3 = A => { for (let i = 0; i < n; i++) { const t = i * 3, l = hyp(A[t], A[t + 1], A[t + 2]) || 1; A[t] /= l; A[t + 1] /= l; A[t + 2] /= l } return A }
  const nors = X => { let A = new Float64Array(n * 3); for (const [a, b, c] of M.tri) { const p = a * 3, q = b * 3, r = c * 3, ux = X[q] - X[p], uy = X[q + 1] - X[p + 1], uz = X[q + 2] - X[p + 2], vx = X[r] - X[p], vy = X[r + 1] - X[p + 1], vz = X[r + 2] - X[p + 2], g = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const t of [p, q, r]) for (let e = 0; e < 3; e++) A[t + e] += g[e] }
    norm3(A); for (let k = 0; k < 6; k++) { const B = Float64Array.from(A); for (let i = 0; i < n; i++) for (const j of N[i]) for (let e = 0; e < 3; e++) B[i * 3 + e] += A[j * 3 + e] * .7; A = norm3(B) } return A }
  const nRest = nors(Float64Array.from(P.flatMap(p => [p[0], p[1], p[2]]))), flip = idx.reduce((a, i) => a + nRest[i * 3] * P[i].n[0] + nRest[i * 3 + 1] * P[i].n[1] + nRest[i * 3 + 2] * P[i].n[2], 0) < 0 ? -1 : 1
  const T = [...POSES, ...RAISED, ...LOW].map(o => { const B = { ...o, pitL: partTurn(o.clavicleL, o.upperArmL, .25), brachL: partTurn(o.clavicleL, o.upperArmL, .75), upT0L: rootTurn(o.clavicleL, o.upperArmL), upT1L: rootTurn(o.clavicleL, o.upperArmL, 1, HALF) }; let X = new Float64Array(n * 3); P.forEach((p, i) => { for (const [k, w] of fit[i]) { const q = B[k] ? mul(B[k], p) : p; for (let e = 0; e < 3; e++) X[i * 3 + e] += w * q[e] } }); const X0 = X
    X = settle(M, X, M.posed(B.chest2, B.upT0L), mask, idx)
    const d = [0, 1, 2].map(e => o.upperArmL[e] * AXIS[0] + o.upperArmL[3 + e] * AXIS[1] + o.upperArmL[6 + e] * AXIS[2]) /* 要用手臂真正的軸：拿「正下方」當方向的話，上臂一自轉就會算偏 */, g = armOut(d)
    // 骨頭算出來的法線 S → 該有的法線。修正範圍邊緣（mask 小）只補「修正前後差多少」，才不會跟沒修的皮膚接出一條線
    const S = new Float64Array(n * 3); for (const i of idx) for (const [k, w] of fit[i]) { const m = B[k], v = P[i].n; for (let e = 0; e < 3; e++) S[i * 3 + e] += w * (m ? m[e] * v[0] + m[3 + e] * v[1] + m[6 + e] * v[2] : v[e]) } norm3(S); const N1 = nors(X), N0 = nors(X0)
    return { nr: idx.map(i => [0, 1, 2].map(e => { const t = i * 3 + e; return g * ((N1[t] - N0[t]) * flip + mask[i] * (N0[t] * flip - S[t])) })), d: [...d, ...[6, 7, 8].map(e => TWIST * o.upperArmL[e])], r: idx.map(i => [0, 1, 2].map(e => g * (X[i * 3 + e] - X0[i * 3 + e]))) } })
  const solve = (A, b) => { const m = A.map((r, i) => [...r, ...b[i]]), c = m.length; for (let i = 0; i < c; i++) { let p = i; for (let k = i + 1; k < c; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k; [m[i], m[p]] = [m[p], m[i]]; for (let k = 0; k < c; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let j = i; j < m[0].length; j++) m[k][j] -= f * m[i][j] } } return m.map((r, i) => r.slice(c).map(v => v / r[i])) }
  if (globalThis.__waitCo) PUSH.co = globalThis.__waitCo()   // 兩片分兩個程序同時算時（weld_pre.mjs），領子那片在這裡等身體的係數
  const sum = () => T.reduce((a, q) => a + q.r.reduce((s, d) => s + d[0] ** 2 + d[1] ** 2 + d[2] ** 2, 0), 0), s0 = sum(), nf = 18, m = T.length, at9 = T.map(q => q.d)
  // 主成分：姿勢兩兩相乘的表，反覆相乘找出最大的 18 個方向
  const R = PUSH.co ? [] : T.map(q => Float64Array.from(q.r.flat())), M9 = R.map(a => R.map(b => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s })), E = []
  if (!PUSH.co) for (let k = 0; k < nf; k++) { let v = range(0, m - 1, 1).map(i => Math.sin(i * 1.7 + k) + .1); for (let it = 0; it < 400; it++) { let u = M9.map(r => r.reduce((a, x, i) => a + x * v[i], 0)); for (const e of E) { const t = u.reduce((a, x, i) => a + x * e[i], 0); u = u.map((x, i) => x - t * e[i]) } const l = hyp(...u) || 1; v = u.map(x => x / l) } E.push(v) }
  // 每份在每個姿勢要用多少＝E；用「離學過的姿勢多近」去逼近它，再照實際拿得到的份量重算一次位移，兩邊才對得起來。領子那片用身體算好的同一組係數，遊戲裡只有一組份量
  const F0 = at9.map(d => pushNear(d, at9)), FF0 = F0[0].map((_, i) => F0[0].map((_, j) => F0.reduce((a, f) => a + f[i] * f[j], 0) + (i === j ? .01 : 0))), co = PUSH.co || solve(FF0, F0[0].map((_, i) => E.map(e => F0.reduce((a, f, t) => a + f[i] * e[t], 0))))
  const F = F0.map(f => range(0, nf - 1, 1).map(k => f.reduce((a, v, i) => a + v * co[i][k], 0))), FF = F[0].map((_, i) => F[0].map((_, j) => F.reduce((a, f) => a + f[i] * f[j], 0) + (i === j ? .002 : 0))), inv = solve(FF, FF.map((_, i) => FF.map((_, j) => +(i === j)))), G = F.map(f => inv.map(r => r.reduce((a, v, k) => a + v * f[k], 0)))
  PUSH.at = at9; PUSH.co = co; globalThis.__gotCo?.(co); T.forEach((q, t) => { q.f = F[t] })
  const B = idx.map((_, i) => range(0, nf - 1, 1).map(k => [0, 1, 2].map(e => T.reduce((a, q, t) => a + G[t][k] * q.r[i][e], 0))))
  const Bn = idx.map((_, i) => range(0, nf - 1, 1).flatMap(k => [0, 1, 2].map(e => T.reduce((a, q, t) => a + G[t][k] * q.nr[i][e], 0))))
  { let a = 0, b = 0; T.forEach(q => q.nr.forEach((d, i) => { for (let e = 0; e < 3; e++) { let v = d[e]; a += v * v; for (let k = 0; k < nf; k++) v -= Bn[i][k * 3 + e] * q.f[k]; b += v * v } })); console.log('法線 還原', Math.round(100 - 100 * b / a) + '%') }
  // 抹勻：離腋下折點越近抹越少（折點兩側本來就往不同方向移，抹了會留一顆結），越遠抹越多（不抹的話領口的邊會變成波浪）
  const at = new Map(idx.map((i, q) => [i, q])), sm = idx.map(i => .7 * smooth(12, 30, hyp(P[i][0] - 51, P[i][1] - 546, (P[i][2] + 5) * .6)) * (1 - smooth(-4, 8, P[i].m)) /* 手臂那側不抹：那裡的位移有一部分是在抵銷骨頭彎出來的小波浪，抹掉的話上臂下緣會起毛 */)
  for (let k = 0; k < 6; k++) { const O = B.map(q => q.map(v => [...v])); idx.forEach((i, q) => { if (!sm[q]) return; const L = N[i].map(j => at.get(j)).filter(j => j !== undefined) /* 範圍外的鄰居位移就是 0，要算進去，不然邊界會有鋸齒 */; for (let b = 0; b < nf; b++) for (let e = 0; e < 3; e++) B[q][b][e] = lerp(O[q][b][e], L.reduce((a, j) => a + O[j][b][e], 0) / N[i].length, sm[q]) }) }
  const out = P.map(() => 0); idx.forEach((i, k) => { out[i] = PUSH.tab.length; PUSH.tab.push(B[k].flat()); PUSH.nor.push(Bn[k]) }); T.forEach(q => q.r.forEach((d, i) => { for (let e = 0; e < 3; e++) for (let b = 0; b < nf; b++) d[e] -= B[i][b][e] * q.f[b] }))
  console.log('修正形狀 還原', Math.round(100 - 100 * sum() / s0) + '%', idx.length, '點'); return out
}
// 反推和修正形狀要算好幾分鐘，同一片只算一次。匯出工具會把結果存檔（globalThis.__weld），這個檔和身體的形狀沒改就直接拿來用
export const SOLVED = new Map()
function solved(key, run) {
  if (SOLVED.has(key)) return SOLVED.get(key)
  if (globalThis.__waitCo && !key.startsWith('157.5')) return { fit: new Proxy([], { get: () => new Map() }), fix: [] }   // 只算領子的那個程序：身體由另一個程序算
  const C = globalThis.__weld; let r
  if (C && C.fit[key]) { PUSH.tab = C.tab; PUSH.nor = C.nor; PUSH.at = C.at; PUSH.co = C.co; r = { fit: C.fit[key].map(l => new Map(l)), fix: C.fix[key] } } else r = run()
  SOLVED.set(key, r); return r
}
export const solvedOut = () => ({ tab: PUSH.tab.map(r => r.map(v => +v.toFixed(5))), nor: PUSH.nor.map(r => r.map(v => +v.toFixed(5))), at: PUSH.at, co: PUSH.co, fit: Object.fromEntries([...SOLVED].map(([k, v]) => [k, v.fit.map(m => [...m])])), fix: Object.fromEntries([...SOLVED].map(([k, v]) => [k, v.fix])) })
// skinT(row, u, p)、skinA(row)：身體和手臂各自的跟動；mid：兩邊交接處跟的骨頭
export function weldTorso(b, { torso, arm, r0 = 168, r1 = 332, rA = 244, slim = 0, skinT, skinA, mid, matT, extraT, width = 12, iter = 300 }) {
  const key = [r0, r1, rA, slim].join(), M = cache.get(key) || build(torso, arm, r0, r1, rA, slim); cache.set(key, M)
  const { P, tri, N } = M, used = new Uint8Array(P.length); for (const t of tri) for (const i of t) used[i] = 1
  // 跟誰動：先照離誰近分，再沿著皮膚抹開，腋下和肩頭才會平均拉開
  //   越靠近關節轉得越少（上限），舉高時根部才會彎過去，不會整坨垂下來；領口附近固定跟身體
  const armRow = p => { let lo = 181, hi = 262; for (let k = 0; k < 14; k++) { const r = (lo + hi) / 2, [x] = arm(r), x0 = arm(r - 3)[0], x1 = arm(r + 3)[0]; (p[0] - x) * (x1 - x0) + (p[1] - Y(r)) * -6 > 0 ? lo = r : hi = r } return (lo + hi) / 2 }
  const J = [51, Y(192)], cap = P.map(p => .68 + .32 * smooth(-4, 34, (p[0] - J[0]) * .47 + (p[1] - J[1]) * -.88)); // 側胸到腋下那片也跟著拉開一點，舉手時手臂外緣和身體才接成斜線，不會鼓一坨
  const lat = P.map(p => p.m < 0 ? .36 * smooth(262, 208, 746 - p[1]) * smooth(-36, -5, p.m) * smooth(30, 44, p[0]) : 0); let w = P.map((p, i) => Math.max(lat[i], Math.min(cap[i], smooth(-width, width, p.m)))); const full = P.map(p => p.m > 0 && armRow(p) > 242 ? 1 : 0), hold = P.map(p => p[1] >= M.yTop - .1 || p[1] <= M.yLow + .1 || p[0] < 27 ? 1 : 0); w = w.map((v, i) => hold[i] ? 0 : full[i] ? 1 : v) // 手臂那一端要剛好全跟手臂，才接得上下半截，不會留一圈線
  for (let k = 0; k < iter; k++) w = w.map((v, i) => !used[i] || hold[i] || full[i] || !N[i].length ? v : lerp(v, N[i].reduce((s, j) => s + w[j], 0) / N[i].length, .7))
  // 胸前和背後的衣服少跟一點，領口的線才不會被手臂帶彎；側面（腋下）照樣跟
  w = w.map((v, i) => { const p = P[i]; return full[i] ? v : v * lerp(smooth(30, 50, p[0]), 1, smooth(-6, 10, p.m)) })
  for (let k = 0; k < 40; k++) w = w.map((v, i) => !used[i] || hold[i] || full[i] || !N[i].length ? v : lerp(v, N[i].reduce((s, j) => s + w[j], 0) / N[i].length, .7))
  // 肩膀到腋下不讓影子落上去：這裡彎得最多，影子會碎成一塊一塊像污漬
  const glow = (p, ar) => -1.1 * smooth(36, 44, p[0]) * (p.m > 0 ? armShade(ar) / -1.1 : smooth(80, 34, hyp(p[0] - 56, p[1] - Y(212))))
  const mix = (L, k, o) => { for (const [n, v] of L) o.set(n, (o.get(n) || 0) + v * k) }
  const W0 = P.map((p, i) => { const v = w[i], o = new Map(); if (!used[i]) return o; const S = [skinT(746 - p[1], 0, [p[0], p[1], p[2]]), [['pitL', 1]], mid, [['upT0L', 1]], skinA(armRow(p))], k = Math.min(3, Math.floor(v * 4)), t = v * 4 - k; mix(S[k], 1 - t, o); mix(S[k + 1], t, o); return o }) // 身體→四分之一→一半→四分之三→手臂，一級一級接過去
  const lock = P.map((p, i) => hold[i] || 746 - p[1] > 262 || (p.m > 0 && armRow(p) > 238) ? 1 : 0), { fit, fix } = solved(key, () => { const fit = refit(M, W0, lock, armRow); return { fit, fix: corrective(M, fit, armRow) } })
  for (const mirror of [false, true]) { const s = mirror ? -1 : 1, map = new Map(), side = n => mirror ? n.replace(/L$/, 'R') : n
    const put = (i, kind) => { const k = i * 2 + kind; if (map.has(k)) return map.get(k); const p = P[i], row = 746 - p[1], a = Math.atan2(Math.abs(p[0]) / torso(row)[0], p[2] / (p[2] > 0 ? torso(row)[1] : torso(row)[2])), q = n => Math.sign(n) * Math.abs(n) ** 1.1, u0 = clamp(Math.atan2(q(Math.sin(a)), q(Math.cos(a))) / (Math.PI * 2), 0, .5), u = mirror ? 1 - u0 : u0, ar = armRow(p), o = [...fit[i]].map(([n, e]) => [side(n), e])
      const h = b.vert([s * p[0], p[1], p[2]], kind ? 'skin' : matT(row), [kind ? ar : row, glow(p, ar), (1 - .55 * smooth(34, 16, hyp(p[0] - 51, p[1] - Y(200)))) * (1 - .9 * smooth(22, 9, hyp(p[0] - 57, p[1] - Y(214), p[2] + 13)))], [...(kind ? [0, 0] : extraT(row, u)), 10 + fix[i], 0], o); b.n.splice(h * 3, 3, s * p.n[0], p.n[1], p.n[2]); map.set(k, h); return h }
    for (const t of tri) { const kind = (P[t[0]].m + P[t[1]].m + P[t[2]].m) / 3 > 0 ? 1 : 0, [A, B, C] = t.map(i => put(i, kind)); mirror ? b.ix.push(A, C, B) : b.ix.push(A, B, C) } }
}
