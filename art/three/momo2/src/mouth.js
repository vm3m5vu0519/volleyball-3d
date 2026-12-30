import { clamp, smooth, lerp } from './geo.js'
import { MOUTH } from './facelook.js'
// 嘴：口裂線、咬牙、平常的露齒笑。都是網格，跟著嘴唇走。顏色在 look 的 MOUTH 和 FACE
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function curve(L, n, soften = 10) {
  const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + dist(L[i], L[i - 1])); const all = S.at(-1)
  let C = Array.from({ length: n + 1 }, (_, j) => { const s = all * j / n; let i = 0; while (i < L.length - 2 && s > S[i + 1]) i++; const f = clamp((s - S[i]) / (S[i + 1] - S[i] || 1)); return { p: [0, 1, 2].map(k => lerp(L[i][k], L[i + 1][k], f)), w: [[L[i][3], 1 - f], [L[i + 1][3], f]], u: j / n } })
  for (; soften--;) C = C.map((c, j) => j && j < n ? { ...c, p: c.p.map((v, k) => (C[j - 1].p[k] + 2 * v + C[j + 1].p[k]) / 4) } : c)
  return C.map((c, j) => { const a = C[Math.max(0, j - 1)].p, b = C[Math.min(n, j + 1)].p, l = dist(a, b) || 1; return { ...c, t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] } }) // t：往眼尾的方向
}
const mid3 = P => [0, 1, 2].map(k => k ? P.reduce((a, p) => a + p[k], 0) / P.length : 0)
const part = () => ({ P: [], F: [], U: [], W: [], mir: [], n0: 0 })
const strip = (q, n, cols, rows, flip) => { for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < cols; j++) { const a = n + i * cols + j, b = a + 1, c = a + cols, d = c + 1; flip ? q.F.push([a, c, b], [b, c, d]) : q.F.push([a, b, c], [b, d, c]) } }
const hang = (g, K, u) => { const f = clamp(u) * (K - 1), k = Math.min(K - 2, Math.floor(f)); return [[g, k, 1 - f + k], [g, k + 1, f - k]] }
// 咬牙用的一排牙：平常收在嘴巴裡面看不到，用力時往前推到嘴唇後面
export function gritTeeth(skin, up, reg, depth) {
  const q = part(), half = up.at(-1)[0] * 1.3, y0 = up[Math.floor(up.length / 2)][1], N = 14, back = 15
  for (const r of [0, .5, 1]) for (let j = 0; j <= N; j++) { const u = j / N, x = (u * 2 - 1) * half, y = y0 + 1.7 - r * (1.7 + 3.9 * Math.min(1, half / 6.6) ** 1.6) + .9 * (u * 2 - 1) ** 2; q.P.push([x, y, depth(x, y) - .75 - back]); q.U.push(u, 1 - r); q.W.push([['grit', 0, 'L', 1]]) }
  strip(q, 0, N + 1, 3, true); q.mir = q.P.map((_, i) => i); reg.teeth = { ...reg.teeth, keys: [...reg.teeth.keys, 'grit'], move: { ...reg.teeth.move, grit: reg.teeth.at.map(() => [0, 0, -9]) } }; reg.grit = { nC: 1, nS: 0, keys: ['grit'], at: [mid3(q.P)], move: { grit: [[0, 0, back - 1.9]] } }; return q
}
// 平常就露齒笑的人（MOUTH.grin）：先算出笑開以後上下唇在哪，牙齒照那個開口長，是一整塊乾淨的白。平常推到嘴唇後面，其他表情收進嘴裡
export const grinPose = i => ({ m_laugh: MOUTH.grin.open, m_smile: MOUTH.grin.smile[i], m_down: 0, m_i: MOUTH.grin.wide || 0, m_a: 0, m_cup: MOUTH.grin.cup ?? 1 })
export function grinTeeth(skin, { up, low }, reg, depthOf) {
  const q = part(), back = 15, R = reg.mouth, G = [grinPose(0), grinPose(1)], N = 28
  const go = ([x, y, z, i]) => { const o = [x, y, z]; for (const [g, b, s, v] of [...(skin.W[i] || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) if (g === 'mouth') for (const k of R.keys) { const w = b < R.nC ? ((G[0][k] || 0) + (G[1][k] || 0)) / 2 : G[+(s === 'R')][k] || 0; R.move[k][b].forEach((d, c) => { o[c] += d * v * w * (c || s !== 'R' ? 1 : -1) }) } return [...o, i] }
  const U = curve(up.map(go), N, 6), D = curve(low.map(go), N, 9), put = (x, y, z, u, v) => { q.P.push([x, y, z - back]); q.U.push(u, v); q.W.push([['grin', 0, 'L', 1]]) }
  for (const r of [0, .1, .2, .35, .55, .78, 1]) for (let j = 0; j <= N; j++) { const a = U[j].p, b = D[j].p, e = .1 * Math.sin(Math.PI * j / N) ** .5, mid = .25 * (1 - smooth(0, .25, r)) - (0.15 + .75 * Math.sin(Math.PI * Math.min(1, .12 + r))) * smooth(0, .25, r) * Math.exp(-((a[0] / 6) ** 2)) * (1 - .55 * r) + lerp(.9, .5, r) * smooth(.8, 1, Math.abs(j / N * 2 - 1)) /* 中間往內收，側面看牙齒才不會凸出嘴唇 */; put(lerp(a[0], b[0], r), lerp(a[1] + e - .22, b[1] - e * 2.2, r), lerp(a[2], b[2], r) + .2 - mid, j / N, 1 - r) }
  strip(q, 0, N + 1, 7, true)
  // 虎牙：畫在牙齒貼圖上（face.js），不另外長出來
  { const pose = (p, W) => { const o = [...p]; for (const [h, b, s, v] of [...(W || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) if (h === 'mouth') for (const k of R.keys) { const c = b < R.nC ? ((G[0][k] || 0) + (G[1][k] || 0)) / 2 : G[+(s === 'R')][k] || 0; R.move[k][b].forEach((d, n) => { o[n] += d * v * c * (n || s !== 'R' ? 1 : -1) }) } return o }
    const near = p => Math.abs(p[0]) < 18 && p[1] > 2 && p[1] < 28 && p[2] > 0, sk = depthOf({ P: skin.P.map((p, i) => near(p) ? pose(p, skin.W[i]) : p), F: skin.F.filter(t => t.every(i => near(skin.P[i]))) })
    const v0 = q.P.length, L = D.map((d, j) => [d.p, 1 - smooth(.2, .82, Math.abs(j / N * 2 - 1))]).filter(l => l[1] > .02) // 下唇邊緣（笑開以後的位置）
    L.forEach(([p, k]) => { for (const f of [.3, -.7]) { const y = p[1] + 0.26 * k * f, d = sk(p[0], y); q.P.push([p[0], y, Math.max(d > 20 ? d : -99, p[2]) + .22 - back]); q.U.push(.5, 0); q.W.push([['grin', 0, 'L', 1]]) } })
    for (let k = 0; k + 1 < L.length; k++) { const a = v0 + k * 2; q.F.push([a, a + 1, a + 2], [a + 1, a + 3, a + 2]) } }
  q.mir = q.P.map((_, i) => i); reg.grin = { nC: 1, nS: 0, keys: ['grin'], at: [mid3(q.P)], move: { grin: [[0, 0, back]] } }; return q
}
// 口裂線：沿著上唇緣的一條帶子，中間細、靠嘴角重、兩頭收尖往上帶
export function mouthLine(skin, up, depth, low, reg, depthOf) {
  // 口裂線自己的一排控制點（中間 1 個、左右各 KM-1 個）。微笑時從中間到嘴角是一條弧，不會折成 V；其他表情照嘴唇實際走的量
  const KM = 6, R = reg.mouth, C0 = curve(up, 36, 6), H0 = C0.filter(c => c.u >= .5 - 1e-6), us = Array.from({ length: KM }, (_, k) => k / (KM - 1)), move = {}
  const go = (key, w) => { const d = [0, 0, 0]; for (const [i, f] of w) for (const [g, b, , v] of [...(skin.W[i] || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) if (g === 'mouth') R.move[key][b].forEach((x, c) => d[c] += x * v * f); return d }
  for (const key of R.keys) { const all = H0.map(c => go(key, c.w)), at = u => { const f = u * (all.length - 1), k = Math.min(all.length - 2, Math.floor(f)); return all[k].map((v, c) => lerp(v, all[k + 1][c], f - k)) }, M = us.map(at); if (key === 'm_smile') M.forEach((d, k) => { d[1] = lerp(M[0][1], M[KM - 1][1], us[k] ** (MOUTH.flat ?? 1.9)) }); M[0][0] = 0; move[key] = M }
  reg.ink = { nC: 1, nS: KM - 1, keys: R.keys, at: us.map(u => { const p = H0[Math.round(u * (H0.length - 1))].p; return [u ? p[0] : 0, p[1], p[2]] }), move }
  // 露齒笑：把線的上緣收成一條順的弧（中間平、往嘴角慢慢翹），不會折成 V
  if (MOUTH.grin && move.m_cup) { const g = grinPose(0), P = reg.ink.at.map((p, k) => { const o = [...p]; for (const key of R.keys) move[key][k].forEach((d, c) => { o[c] += d * (g[key] || 0) }); return o }), y0 = P[0][1], xE = P[KM - 1][0], yE = P[KM - 1][1]; P.forEach((p, k) => { move.m_cup[k][1] += (lerp(y0, yE, (p[0] / xE) ** 1.8) - p[1]) / (g.m_cup || 1) }) }
  const own = c => hang('ink', KM, Math.abs(c.u * 2 - 1)).map(([g, k, v]) => [g, k, c.u < .5 ? 'R' : 'L', v])
  const q = part(), C = C0.map(c => ({ ...c, w: own(c) })), [mid, side, end] = MOUTH.w, [ex, ey] = MOUTH.end, a = C[0], b = C.at(-1), N = 5
  const tip = (c, s) => Array.from({ length: N }, (_, k) => { const f = (k + 1) / N; return { ...c, p: [c.p[0] + s * ex * f, c.p[1] + ey * f ** 1.3, c.p[2] - .35 * ex * f], h: end * (1 - f) ** .8 } })
  const L = [...tip(a, -1).reverse(), ...C.map(c => { const e = Math.abs(c.u * 2 - 1); return { ...c, h: lerp(lerp(mid, side, smooth(.2, .8, e)), end, smooth(.85, 1, e)) } }), ...tip(b, 1)]
  for (const c of L) for (const r of [.5, -.5]) { const y = c.p[1] + c.h * r, d = depth(c.p[0], y); q.P.push([c.p[0], y, Math.max(d > -50 ? d : -99, c.p[2]) + lerp(.17, .42, smooth(1, 4.5, Math.abs(c.p[0])))]); q.U.push(.5, .5); q.W.push(c.w) }
  strip(q, 0, 2, L.length, false)
  // 笑到底時皮膚會鼓起來把線蓋掉：先算出那時的皮膚表面，線的每一段往前推到皮膚前面
  if (depthOf) { const big = 1.1, near = p => Math.abs(p[0]) < 16 && p[1] > 3 && p[1] < 26 && p[2] > 0, pose = (p, W) => { const o = [...p]; for (const [g, b, s, v] of [...(W || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) { const m = g === 'mouth' ? R.move.m_smile[b] : g === 'ink' ? move.m_smile[b] : null; if (m) m.forEach((d, c) => { o[c] += d * v * big * (c || s !== 'R' ? 1 : -1) }) } return o }
    const at = depthOf({ P: skin.P.map((p, i) => near(p) ? pose(p, skin.W[i]) : p), F: skin.F.filter(t => t.every(i => near(skin.P[i]))) }), need = us.map(() => 0)
    q.P.forEach((p, i) => { const o = pose(p, q.W[i]), z = at(o[0], o[1]); if (z > 0) for (const [, k, , v] of q.W[i]) if (v > .15) need[k] = Math.max(need[k], (z + lerp(.12, .34, smooth(1, 4.5, Math.abs(o[0]))) - o[2]) / big) })
    need.forEach((v, k) => { move.m_smile[k][2] += v })
    if (MOUTH.grin && move.m_cup) { const g = grinPose(0), sum = (M, b) => [0, 1, 2].map(c => R.keys.reduce((a, k) => a + M[k][b][c] * (g[k] || 0), 0)), ps = (p, W) => { const o = [...p]; for (const [h, b, s, v] of [...(W || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) if (h === 'mouth' || h === 'ink') sum(h === 'ink' ? move : R.move, b).forEach((d, c) => { o[c] += d * v * (c || s !== 'R' ? 1 : -1) }); return o }
      const sk = depthOf({ P: skin.P.map((p, i) => near(p) ? ps(p, skin.W[i]) : p), F: skin.F.filter(t => t.every(i => near(skin.P[i]))) }), fw = us.map(() => null)
      q.P.forEach((p, i) => { if (i % 2) return; const o = ps(p, q.W[i]), m = smooth(1, 4, Math.abs(o[0])), z = Math.max(...[-.1, .15 * m, .3 * m].map(e => sk(o[0], o[1] + e))); if (z > 25) for (const [, k, , v] of q.W[i]) if (v > .15) fw[k] = Math.max(fw[k] ?? -99, z + lerp(.02, .2, m) - o[2]) })
      fw.forEach((v, k) => { if (v !== null) move.m_cup[k][2] += v / (g.m_cup || 1) }) } }
  q.mir = q.P.map((_, i) => i); return q
}

// 嘴裡沒有綁骨頭的點（下排牙齦、舌頭）：掛一根「口腔」骨頭，咬牙和露齒笑時整塊往後收，不會跑到牙齒前面
// 「笑彎」：上唇中間往下、嘴角往上，露齒笑時上緣才是一條往下彎的弧，不會像在齜牙
const CUP = { 0: .5, 1: -1.35, 3: -1, 14: -1.65, 8: -1, 11: -.7, 9: 1, 5: .55, 12: .3, 13: 1.1 }
// 露齒笑是咬著牙笑：下唇不能跟著張嘴往後縮，側面看才不會缺一口
const CUPZ = { 0: 1.7, 4: 1.2, 5: -0.68, 7: -0.54, 9: 0.08, 10: 1.2, 11: 1.6, 12: -0.9, 13: -0.32 }
export function cup(reg) { const R = reg.mouth; reg.mouth = { ...R, keys: [...R.keys, 'm_cup'], move: { ...R.move, m_cup: R.at.map((_, b) => [0, CUP[b] || 0, CUPZ[b] || 0]) } } }
export function cave(M, reg) { reg.cave = { nC: 1, nS: 0, keys: ['grit'], at: [[0, 13, 30]], move: { grit: [[0, 0, -9]] } }; M.W = M.W.map(w => { const t = (w || []).reduce((q, v) => q + v[3], 0); return t < .98 ? [...(w || []), ['cave', 0, 'L', 1 - t]] : w }) }
// 曲線上一點的骨頭權重＝兩邊的點照距離混
function weights(skin, w) { const m = new Map(); for (const [i, f] of w) for (const [g, b, q, v] of skin.W[i] || []) { const k = g + '|' + b + '|' + q; m.set(k, (m.get(k) || 0) + v * f) } return [...m].map(([k, v]) => { const [g, b, q] = k.split('|'); return [g, +b, q, v] }) }
