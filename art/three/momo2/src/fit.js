import { thin, BODY, PART } from './thin.js'
// 小桃的頭身比例：她是全隊最矮的一個，立繪量起來約 5.5 頭身，範本是 6.7 頭身。
// 做法：頭（臉、頭髮、五官骨頭）整顆等比放大、不變形，身體往下讓出位置，肩膀收窄一點。網格和骨頭走同一個函式，所以不會分開
export const GRID = {}   // 沒有用自動貼合
export const HEAD = 1.17   // 頭放大幾倍（face.js 眨眼的位移也要乘它）
const FL = 746, TOP = 51, NECK = 156, KNEE = 531
const st = (x, y, v) => { const t = Math.min(1, Math.max(0, (v - x) / (y - x))); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a + (b - a) * t
const NR = TOP + (NECK - TOP) * HEAD, SL = (533 - NR) / (KNEE - NECK)
const headAt = p => [p[0] * HEAD, FL - (TOP + (FL - p[1] - TOP) * HEAD), (p[2] + 6) * HEAD - 6]
function bodyAt(p) {
  const r = FL - p[1], row = r < KNEE ? NR + (r - NECK) * SL : mix(533, 746, (r - KNEE) / (746 - KNEE)), a = Math.abs(p[0]), k = .06 * st(372, 318, r)
  return [Math.sign(p[0]) * (a < 60 ? a * (1 - k) : a - 60 * k), FL - row, p[2]]
}
// kind：hair 整個跟著頭；其他的在下巴以下換成身體
export function warp(p, kind = 'body') { if (kind === 'hair') return headAt(p); const r = FL - p[1], k = st(171, 155.5, r); if (k >= 1) return headAt(p); const B = bodyAt(p); if (k <= 0) return B; const H = headAt(p); return B.map((v, i) => mix(v, H[i], k)) }
export const fitPoint = (p, k) => warp(p, k)
export const fitShift = (p, k) => warp(p, k).map((v, i) => v - p[i])
// 一整塊網格：頂點照函式移動，法線照變形轉。part＝body、hair、jacket
import { calmShoulder } from './armmesh.js'
export function fitMesh(b, part) { fitMesh0(b, part); if (part === 'body') calmShoulder(b) }
function fitMesh0(b, part) {
  thin(b, { eps: BODY, part: { ...PART, base: .5 } })
  const kind = part === 'hair' ? 'hair' : 'body', n = b.p.length / 3, inv3 = (a, x) => { // 解 J^T n' = n
    const [A, B, C] = a, X = [B[1] * C[2] - B[2] * C[1], B[2] * C[0] - B[0] * C[2], B[0] * C[1] - B[1] * C[0]], Y = [C[1] * A[2] - C[2] * A[1], C[2] * A[0] - C[0] * A[2], C[0] * A[1] - C[1] * A[0]], Z = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; return [0, 1, 2].map(i => X[i] * x[0] + Y[i] * x[1] + Z[i] * x[2]) }
  for (let i = 0; i < n; i++) {
    const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], q = warp(p, kind), r = FL - p[1]
    if (kind === 'body' && r > 155.5) { const e = 1.5, J = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; const A = warp(u, kind), B = warp(v, kind); return A.map((x, m) => (x - B[m]) / (2 * e)) }), m = inv3(J, [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]]), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) b.n[i * 3 + a] = m[a] / l }
    for (let a = 0; a < 3; a++) b.p[i * 3 + a] = q[a]
  }
}
