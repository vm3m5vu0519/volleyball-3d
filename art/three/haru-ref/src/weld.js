// 身體和手臂接成一整片皮膚：把兩個形狀合成一個實心體，再從外面取一層皮。
// 手臂和身體各做一塊再插在一起的話，舉手時一定看得到接縫（同事原版也是）。
import { Y, lerp, clamp, smooth } from './geo.js'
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
// K＝兩個形狀相接處抹多圓：肩頭上方很圓，腋下只留窄縫
const smin = (a, b, K) => { const h = clamp(.5 + .5 * (b - a) / K); return lerp(b, a, h) - K * h * (1 - h) }
const cache = new Map()
// torso／arm 是量好的表；r0～r1 是身體的範圍，rA 是手臂做到哪一列
function build(T, arm, r0, r1, rA, slim) {
  const A = []; for (let r = 181; r <= rA + 8; r += .75) { const [x, z, rx, rz] = arm(r), x0 = arm(r - 3)[0], x1 = arm(r + 3)[0], k = smooth(188, 202, r), l0 = hyp(x1 - x0, 6); let ax = lerp(.52, (x1 - x0) / l0, k), ay = lerp(-.85, -6 / l0, k); const l = hyp(ax, ay); A.push({ x, y: Y(r), z, rx, rz, ax: ax / l, ay: ay / l, r, fit: lerp(.3, 1, smooth(190, 256, r)) }) }
  const last = A.findIndex(q => q.r >= rA), E = A[last], endD = (x, y) => (x - E.x) * E.ax + (y - E.y) * E.ay
  const both = (x, y, z) => [torsoD(T, x, 746 - y, z) + slim, armD(A, x, y, z)], F = (x, y, z) => { const [a, b] = both(x, y, z); return smin(a, b, lerp(12, 2, smooth(196, 214, 746 - y))) }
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
  return { P, tri, N: N.map(s => [...s]), yTop, yLow }
}
// skinT(row, u, p)、skinA(row)：身體和手臂各自的跟動；mid：兩邊交接處跟的骨頭
export function weldTorso(b, { torso, arm, r0 = 168, r1 = 332, rA = 244, slim = 0, skinT, skinA, mid, matT, extraT, width = 12, iter = 150 }) {
  const key = [r0, r1, rA, slim].join(), M = cache.get(key) || build(torso, arm, r0, r1, rA, slim); cache.set(key, M)
  const { P, tri, N } = M, used = new Uint8Array(P.length); for (const t of tri) for (const i of t) used[i] = 1
  // 跟誰動：先照離誰近分，再沿著皮膚抹開，腋下和肩頭才會平均拉開
  //   越靠近關節轉得越少（上限），舉高時根部才會彎過去，不會整坨垂下來；領口附近固定跟身體
  const J = [51, Y(192)], cap = P.map(p => .68 + .32 * smooth(-4, 34, (p[0] - J[0]) * .47 + (p[1] - J[1]) * -.88)); // 側胸到腋下那片也跟著拉開一點，舉手時手臂外緣和身體才接成斜線，不會鼓一坨
  const lat = P.map(p => p.m < 0 ? .36 * smooth(262, 208, 746 - p[1]) * smooth(-36, -5, p.m) * smooth(30, 44, p[0]) : 0); let w = P.map((p, i) => Math.max(lat[i], Math.min(cap[i], smooth(-width, width, p.m)))); const hold = P.map(p => p[1] >= M.yTop - .1 || p[1] <= M.yLow + .1 || p[0] < 27 ? 1 : 0); w = w.map((v, i) => hold[i] ? 0 : v)
  for (let k = 0; k < iter; k++) w = w.map((v, i) => !used[i] || hold[i] || !N[i].length ? v : lerp(v, N[i].reduce((s, j) => s + w[j], 0) / N[i].length, .7))
  const armRow = p => { let lo = 181, hi = 262; for (let k = 0; k < 14; k++) { const r = (lo + hi) / 2, [x] = arm(r), x0 = arm(r - 3)[0], x1 = arm(r + 3)[0]; (p[0] - x) * (x1 - x0) + (p[1] - Y(r)) * -6 > 0 ? lo = r : hi = r } return (lo + hi) / 2 }
  const mix = (L, k, o) => { for (const [n, v] of L) o.set(n, (o.get(n) || 0) + v * k) }
  for (const mirror of [false, true]) { const s = mirror ? -1 : 1, map = new Map(), side = n => mirror ? n.replace(/L$/, 'R') : n
    const put = (i, kind) => { const k = i * 2 + kind; if (map.has(k)) return map.get(k); const p = P[i], row = 746 - p[1], a = Math.atan2(Math.abs(p[0]) / torso(row)[0], p[2] / (p[2] > 0 ? torso(row)[1] : torso(row)[2])), q = n => Math.sign(n) * Math.abs(n) ** 1.1, u0 = clamp(Math.atan2(q(Math.sin(a)), q(Math.cos(a))) / (Math.PI * 2), 0, .5), u = mirror ? 1 - u0 : u0, v = w[i], o = new Map(), ar = armRow(p)
      if (v < .5) mix(skinT(row, u, [s * p[0], p[1], p[2]]), 1 - 2 * v, o), mix(mid.map(([n, e]) => [side(n), e]), 2 * v, o); else mix(mid.map(([n, e]) => [side(n), e]), 2 - 2 * v, o), mix(skinA(ar).map(([n, e]) => [side(n), e]), 2 * v - 1, o)
      const h = b.vert([s * p[0], p[1], p[2]], kind ? 'skin' : matT(row), [kind ? ar : row, 0, 1], kind ? [0, 0] : extraT(row, u), [...o]); b.n.splice(h * 3, 3, s * p.n[0], p.n[1], p.n[2]); map.set(k, h); return h }
    for (const t of tri) { const kind = (P[t[0]].m + P[t[1]].m + P[t[2]].m) / 3 > 0 ? 1 : 0, [A, B, C] = t.map(i => put(i, kind)); mirror ? b.ix.push(A, C, B) : b.ix.push(A, B, C) } }
}
