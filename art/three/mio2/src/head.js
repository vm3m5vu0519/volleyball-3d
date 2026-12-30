import { BASE } from './basehead.js'
import { clamp, smooth, lerp } from './geo.js'
import { skullAt } from './skull.js'
import { FORM, BROW } from './facelook.js'
import { MOUTH, PROFILE } from './facelook.js'
import { LID, CREASE } from './facelook.js'
import { shapeEye, addLids, roundIris } from './eye.js'
import { cave, cup, grinTeeth, gritTeeth, mouthLine } from './mouth.js'
import { spline } from './facepaint.js'
// 基礎頭＋捏臉滑桿。座標：x 往旁、h 從下巴最低點往上、z 往前，單位跟身體一樣（1＝2.5 公釐的基礎頭）
// 滑桿的值直接寫「量出來的數字」：長度都除以「瞳孔線到下巴最低點」，角度用度。沒寫＝基礎頭原樣，一個點都不動
export const CHIN = 595.2 // 下巴最低點在身體的哪個高度
const K = .4, Y0 = 1352.3, Z0 = 9.6, D = 36.4
export const UNIT = p => [p[0] * K, (p[1] - Y0) * K, p[2] * K + Z0]
// 名稱: [基礎頭的值, 最小, 最大]。最小、最大＝標準表（out/measure/heads.md）十一顆正常頭的範圍，超過會被擋下來
export const SLIDERS = {
  faceW: [1.637, 1.347, 1.679], jawW: [1.165, 1.057, 1.335], jawLow: [.813, .730, 1.036], chinLen: [.173, .173, .306], chinW: [.484, .405, .649],
  eyeW: [.401, .388, .435], eyeH: [.277, .101, .393], eyeGap: [.912, .781, .978], eyeTilt: [2.745, .64, 10.89], lidUp: [.132, .021, .201], irisW: [.253, .248, .320],
  noseY: [.621, .610, .729], noseOut: [.082, .071, .110], noseW: [.104, .104, .138], mouthY: [.352, .344, .407], mouthW: [.270, .228, .402], mouthEnd: [.007, .006, .023],
  lidOut: [0, -.06, .06], // 外側的上眼皮往上或往下（標準表沒有這項；做下垂眼、挑眼用）
}
const EC = [18.06, 36.2], IRIS0 = [16.62, 36.36], g = (v, r) => Math.exp(-((v / r) ** 2))
// 眼睛、嘴的影響範圍：裡面整塊一起動，外面慢慢退到 0
const eyeWin = (a, h) => 1 - smooth(1.2, 2.3, Math.hypot((a - EC[0]) / 7.4, (h - EC[1]) / 5.2)), mouthWin = (x, h) => 1 - smooth(1.2, 2.6, Math.hypot(x / 5.5, (h - 12.8) / 4))
// 每根滑桿動多少。d＝跟基礎頭差多少（長度已換成單位、角度是弧度）；eyeball＝虹膜，只跟著眼距走，不變形
const FIELD = {
  faceW: (x, h, z, d, ball) => ball ? 0 : [Math.sign(x) * d / 2 * smooth(20, 29.5, Math.abs(x)) * smooth(4, 22, h), 0, 0], // 只動臉頰外側：虹膜、眼球不動，眼眶外角只跟著一點點,
  jawW: (x, h, z, d, ball) => ball ? 0 : [Math.sign(x) * d / 2 * smooth(8, 19, Math.abs(x)) * (h > 13 ? g(h - 13, 14) : g(h - 13, 9)), 0, 0],
  jawLow: (x, h, z, d) => [Math.sign(x) * d / 2 * smooth(4, 13, Math.abs(x)) * g(h - 7.3, h > 7.3 ? 7 : 4), 0, 0],
  chinLen: (x, h, z, d) => [0, -d * smooth(11, 2, h) * smooth(-8, 14, z), 0],
  chinW: (x, h, z, d) => [Math.sign(x) * d / 2 * smooth(0, 7, Math.abs(x)) * g(h - 3.5, 5) * smooth(-8, 14, z), 0, 0],
  eyeW: (x, h, z, d, ball) => ball ? 0 : [Math.sign(x) * (Math.abs(x) - EC[0]) * d / 14.6 * eyeWin(Math.abs(x), h), 0, 0],
  eyeH: (x, h, z, d, ball) => ball ? 0 : [0, (h - EC[1]) * d / 10.1 * eyeWin(Math.abs(x), h), 0],
  irisW: (x, h, z, d, ball) => ball ? [(x - Math.sign(x) * IRIS0[0]) * d / 9.2, (h - IRIS0[1]) * d / 9.2, 0] : 0,
  eyeGap: (x, h, z, d, ball) => [Math.sign(x) * d / 2 * (ball ? 1 : eyeWin(Math.abs(x), h)), 0, 0],
  eyeTilt: (x, h, z, d, ball) => { if (ball) return 0; const w = eyeWin(Math.abs(x), h); return [-Math.sign(x) * (h - EC[1]) * d * w, (Math.abs(x) - EC[0]) * d * w, 0] },
  lidUp: (x, h, z, d, ball) => ball ? 0 : [0, d * eyeWin(Math.abs(x), h) * smooth(37.6, 41, h), 0],
  lidOut: (x, h, z, d, ball) => ball ? 0 : [0, d * eyeWin(Math.abs(x), h) * smooth(36.6, 40, h) * smooth(EC[0] - 1, EC[0] + 7, Math.abs(x)), 0],
  noseY: (x, h, z, d) => [0, d * g(x, 5) * g(h - 23, h > 23 ? 7 : 3.2), 0],
  noseOut: (x, h, z, d) => [0, 0, d * g(x, 4) * g(h - 21.8, 5) * smooth(14.5, 18, h)],
  noseW: (x, h, z, d) => [Math.sign(x) * d / 2 * smooth(0, 1.8, Math.abs(x)) * g(x, 5) * g(h - 21, 4), 0, 0],
  mouthY: (x, h, z, d) => [0, d * mouthWin(x, h), 0],
  mouthW: (x, h, z, d) => [x * d / 9.83 * mouthWin(x, h), 0, 0],
  mouthEnd: (x, h, z, d) => [0, d * Math.min(1.6, (x / 4.9) ** 2) * mouthWin(x, h), 0],
}
const useOf = (set, tilt = 1) => Object.entries(set).map(([k, v]) => { const s = SLIDERS[k]; if (!s) throw Error('沒有這根滑桿 ' + k); const c = clamp(v, s[1], s[2]); if (c !== v) console.warn('滑桿超出範圍', k, v, '→', c); return [FIELD[k], (c - s[0]) * (k === 'eyeTilt' ? Math.PI / 180 * tilt : D)] }).filter(q => q[1]), SET = globalThis.FACE_FORM || FORM, USE = useOf(SET), FLAT = useOf(SET, .45)
export const slide = (p, ball, L = USE) => { if (!L.length) return p; const o = [...p]; for (const [f, d] of L) { const q = f(p[0], p[1], p[2], d, ball); if (q) for (let k = 0; k < 3; k++) o[k] += q[k] } return o }
const bin = (s, T) => { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new T(u.buffer) }
const triples = A => { const o = []; for (let i = 0; i < A.length; i += 3) o.push([A[i], A[i + 1], A[i + 2]]); return o }
const solve = (A, B) => { const n = A.length, M = A.map((r, i) => [...r, ...B[i]]), m = M[0].length; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const w = M[r][c] / M[c][c]; if (w) for (let k = c; k < m; k++) M[r][k] -= w * M[c][k] } } return M.map((r, i) => r.slice(n).map(v => v / r[i])) }
// 臉皮正面某一點的深度
const depthOf = S => (x, h) => { let z = -99; for (const [i, j, k] of S.F) { const a = S.P[i], b = S.P[j], c = S.P[k]; if (a[2] < 0 || Math.min(a[0], b[0], c[0]) > x || Math.max(a[0], b[0], c[0]) < x || Math.min(a[1], b[1], c[1]) > h || Math.max(a[1], b[1], c[1]) < h) continue; const q = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(q) < 1e-9) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (h - a[1])) / q, v = ((b[0] - a[0]) * (h - a[1]) - (x - a[0]) * (b[1] - a[1])) / q; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; z = Math.max(z, a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])) } return z }
// 基礎頭本來的小毛病，每個人都修：虹膜正後面的眼白往裡退一點（不然會把虹膜下緣切平）；鼻尖磨圓一點點（側面才不會像尖角）；嘴縫閉緊（本來留一條 .4 公釐的縫，會看到裡面的牙齦和牙齒，口裂線就變成有白點的雙線）
// 側臉：指定一條從鼻根到下巴的曲線（look.js 的 PROFILE.line），整條貼過去，兩旁慢慢淡掉。line 每點＝[高度, 深度]，都以「瞳孔線到下巴」為 1；高度用鼻尖 .643、口裂 .357 當記號，會自己對到這個人的鼻尖和嘴
function profile(parts) {
  const S = parts.skin, d0 = depthOf(S), mid = S.P.filter(p => Math.abs(p[0]) < 1.2 && p[1] > 19 && p[1] < 29), nh = mid.reduce((a, p) => p[2] > a[2] ? p : a)[1], lh = loopHalf(BASE.loops.mouth, S.P, 1).up, mh = lh[Math.floor(lh.length / 2)][1]
  const remap = (v, A, B) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; return B[i] + (B[i + 1] - B[i]) * (v - A[i]) / (A[i + 1] - A[i]) }, std = [0, 13, 23.4, 34.4], own = [0, mh, nh, 34.4], root = d0(.02, 34.4), L = spline(PROFILE.line.map(([h, z]) => [h * D, z * D]), 120)
  const aim = h => { const v = remap(h, own, std); let i = 0; while (i < L.length - 2 && v > L[i + 1][1 - 1]) i++; const [h0, z0] = L[i], [h1, z1] = L[i + 1]; return root + lerp(z0, z1, clamp((v - h0) / (h1 - h0 || 1))) }
  // 現在的中線先抹平一點再比，嘴縫那一階才不會被磨掉
  const N = 140, raw = Array.from({ length: N }, (_, i) => d0(.02, .5 + i * .25)), cur = raw.map((_, i) => { let t = 0, w = 0; for (let k = -6; k <= 6; k++) { const v = raw[i + k]; if (v > 0) { const f = Math.exp(-((k / 3.5) ** 2)); t += v * f; w += f } } return t / w }), want = cur.map((v, i) => { const h = .5 + i * .25, w = aim(h) - v, k = Math.exp(-(((h - mh) / 1.3) ** 2)); return raw[i] > 0 ? lerp(w, Math.max(w, aim(h) - .3 - raw[i]), k) : w }) /* 嘴縫那一格往前補平，側面才不會是鋸齒 */
  const push = (x, h) => { const f = clamp((h - .5) / .25, 0, N - 1.001), i = Math.floor(f), w = h > nh ? lerp(4.6, 3.4, smooth(nh, nh + 5, h)) : lerp(8.5, 4.6, smooth(mh + 2, nh - 1, h)); return lerp(want[i], want[i + 1], f - i) * g(x, w) * smooth(.5, 4, h) * smooth(34.6, 32, h) * PROFILE.amount }
  for (const id of ['skin', 'mouth']) for (const p of parts[id].P) if (p[2] > 22) p[2] += push(p[0], p[1]) * smooth(22, 30, p[2])
}
function repair(parts) {
  for (const p of parts.white.P) p[2] -= .7 * g(Math.abs(p[0]) - 16.6, 5) * g(p[1] - 32, 4)
  { const S = parts.skin.P, { up, low } = loopHalf(BASE.loops.mouth, S, 1), hAt = (L, x) => { let k = 1; while (k < L.length - 1 && L[k][0] < x) k++; const a = L[k - 1], b = L[k]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1))) }, U = up.map(p => [...p]), D = low.map(p => [...p]), end = U.at(-1)[0]
    for (const p of S) { if (Math.abs(p[0]) >= end || p[2] < 33) continue; const u = hAt(U, p[0]), d = hAt(D, p[0]); if (p[1] < u - .01 && p[1] > d - 1.5) p[1] += (u - d - .008) * (p[1] >= d ? clamp((u - p[1]) / (u - d || 1)) : smooth(d - 1.5, d, p[1])) } }
  { const S = parts.skin.P, t = S.reduce((a, p) => p[2] > a[2] ? p : a, [0, 0, -99]), [, y, z] = t; for (const p of S) p[2] -= .25 * g(Math.hypot(p[0], p[1] - y, p[2] - z), 1.1) }
}
// 正面輪廓：臉頰到下巴尖不准往內凹。量出每個高度的半寬，凹的地方補到「外包線」，再加一點點往外的弧；五官不動
function contour(parts) {
  const S = parts.skin, P = S.P, ear = p => Math.abs(p[0]) > 29 && p[2] < 2 && p[1] > 16 && p[1] < 48, T = S.F.filter(t => t.every(i => P[i][2] > -8 && P[i][1] < 24 && !ear(P[i]))), LO = 1.4, HI = 17, dh = .4, n = Math.round((HI - LO) / dh)
  const W = Array.from({ length: n + 1 }, (_, k) => { const h = LO + k * dh; let m = 0; for (const t of T) for (let e = 0; e < 3; e++) { const a = P[t[e]], b = P[t[(e + 1) % 3]]; if ((a[1] - h) * (b[1] - h) > 0 || a[1] === b[1]) continue; m = Math.max(m, a[0] + (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1])) } return m })
  const hull = [0]; for (let k = 1; k <= n; k++) { while (hull.length > 1) { const a = hull.at(-2), b = hull.at(-1); if ((W[b] - W[a]) * (k - a) >= (W[k] - W[a]) * (b - a)) break; hull.pop() } hull.push(k) }
  let E = W.map((_, k) => { const i = Math.max(1, hull.findIndex(v => v >= k)), a = hull[i - 1], b = hull[i]; return lerp(W[a], W[b], (k - a) / (b - a)) + .3 * Math.sin(Math.PI * k / n) }); for (let r = 0; r < 3; r++) E = E.map((v, k) => k && k < n ? (E[k - 1] + 2 * v + E[k + 1]) / 4 : v)
  for (const p of P) { if (p[1] < LO || p[1] > HI || p[2] < -10) continue; const f = (p[1] - LO) / dh, k = Math.min(n - 1, Math.floor(f)), w = lerp(W[k], W[k + 1], f - k), e = lerp(E[k], E[k + 1], f - k); p[0] *= 1 + (e / w - 1) * smooth(.4, 1, Math.abs(p[0]) / w) * smooth(-10, -2, p[2]) }
}
// 眉：BROW.pts 有寫就沿著那幾個點重排，沒寫就把基礎頭的眉換角度。離皮膚的距離跟原本一樣
function brows(P, d) { const B = BROW
  if (B.pts) { const xs = P.map(p => Math.abs(p[0])), a0 = Math.min(...xs), a1 = Math.max(...xs), mid = x => { const q = P0.filter(p => Math.abs(Math.abs(p[0]) - x) < .9); return q.reduce((s, p) => s + p[1], 0) / q.length }, P0 = P.map(p => [...p]), C = spline(B.pts.map(p => p.map(v => v * D)), 60)
    P0.forEach((p, i) => { const s = Math.sign(p[0]), a = Math.abs(p[0]), t = (a - a0) / (a1 - a0), f = t * 60, k = Math.min(59, Math.floor(f)), c = C[k].map((v, j) => lerp(v, C[k + 1][j], f - k)); P[i][0] = s * c[0]; P[i][1] = c[1] + (p[1] - mid(a)) * B.thick + (s > 0 ? B.leftUp : 0); const z0 = d(a, p[1]), z1 = d(c[0], P[i][1]); if (z0 > 0 && z1 > 0) P[i][2] = p[2] - z0 + z1 })
    return }
  for (const p of P) { const s = Math.sign(p[0]), a = Math.abs(p[0]) - 18, y = p[1] - 51.4; p[1] = B.at + y * B.thick + a * B.tilt + B.bend * a * a + (s > 0 ? B.leftUp : 0) }
}
// 眼睛的薄片（eye.js）、嘴的薄片（mouth.js）
let LIDS
function lines(parts, reg) { const S = parts.skin, N = S.P.map((p, i) => [...p, i]), d = depthOf(S); { const q = eyeIdx(S.P); LIDS = addLids(parts, q.up, q.low, LID, CREASE, depthOf, reg); roundIris(parts, LIDS, d) } cup(reg); cave(parts.mouth, reg); parts.grit = gritTeeth(S, loopHalf(BASE.loops.mouth, N, 1).up, reg, d); const Q = loopHalf(BASE.loops.mouth, N, 1); if (MOUTH.grin) for (const p of parts.mouth.P) p[2] -= .8 /* 嘴裡退到牙齒後面 */; if (MOUTH.grin) parts.grin = grinTeeth(S, Q, reg); parts.ink = mouthLine(S, Q.up, d, MOUTH.grin && Q.low, reg, depthOf) }
const loopHalf = (L, A, sg) => { const q = L.map(i => A[i]); let a = 0, b = 0; q.forEach((v, i) => { if (v[0] * sg < q[a][0] * sg) a = i; if (v[0] * sg > q[b][0] * sg) b = i }); const go = (i, j) => { const o = [q[i]]; while (i !== j) { i = (i + 1) % q.length; o.push(q[i]) } return o }, X = go(a, b), Z = go(b, a).reverse(), m = A => A.reduce((s, v) => s + v[1], 0) / A.length; return m(X) > m(Z) ? { up: X, low: Z } : { up: Z, low: X } }
// 眼眶從內到外排好，記得是第幾個點
const eyeIdx = P => { const L = BASE.loops.eyes.find(l => P[l[0]][0] > 0); return loopHalf(L.map((_, k) => k), L.map(i => Object.assign([...P[i]], { i })), 1) }
const eyeLoop = P => loopHalf(BASE.loops.eyes.find(l => P[l[0]][0] > 0), P, 1)
function build() {
  const parts = {}, orig = {}
  for (const [id, q] of Object.entries(BASE.parts)) { const P0 = triples(bin(q.p, Float32Array)).map(UNIT), ball = id === 'iris'; orig[id] = P0
    parts[id] = { P: P0.map(p => slide(p, ball)), F: triples(bin(q.f, Uint16Array)), U: bin(q.u, Float32Array), mir: bin(q.mir, Uint16Array), n0: q.n0, W: P0.map(() => null) } }
  if (!globalThis.FACE_BARE) { { const q = eyeIdx(parts.skin.P), mv = shapeEye(parts.skin.P, q.up, q.low, LID.shape), S = parts.skin.P.map(mv); parts.skin.P.forEach((p, i) => { p[0] += S[i][0]; p[1] += S[i][1] }) } /* 眼眶改成乾淨的杏仁形，寬、高、傾斜不變 */ profile(parts) }
  // 表情：把基礎頭自己的表情也過一次滑桿，再換算成骨頭要走多少
  const reg = {}, RIM = new Set(BASE.loops.eyes.flat())
  for (const [name, G] of Object.entries(BASE.reg)) { const n = G.nC + G.nS, mo = {}; for (const id of new Set(G.rows.map(r => r[0]))) mo[id] = G.keys.map(k => { const m = BASE.parts[id].mo[k], H = new Map(); if (m) { const I = bin(m[0], Uint16Array), V = bin(m[1], Int16Array); I.forEach((v, i) => H.set(v, [0, 1, 2].map(c => V[i * 3 + c] / 200 * K))) } return H })
    const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => a === b ? 1e-4 : 0)), B = Array.from({ length: n }, () => new Array(G.keys.length * 3).fill(0)), C = Array.from({ length: n }, () => [0, 0, 0, 0])
    for (const [id, i, w] of G.rows) { const p = orig[id][i], r = parts[id].P[i]; const m = parts[id].mir[i], W = parts[id].W; W[i] = [...(W[i] || []), ...w.map(([b, v]) => [name, b, 'L', v])]; if (m !== i) W[m] = [...(W[m] || []), ...w.map(([b, v]) => [name, b, 'R', v])]
      const d = G.keys.flatMap((k, q) => { const v = mo[id][q].get(i); if (!v && k !== 'e_shut' && k !== 'e_joy') return [0, 0, 0]; if (!v) { const f = slide(p, false, FLAT), w = eyeWin(Math.abs(p[0]), p[1]); return r.map((x, c) => (f[c] - x) * w) } const q0 = [p[0] + v[0], p[1] + v[1], p[2] + v[2]]; const s0 = slide(p, id === 'iris'); let e = slide(q0, id === 'iris').map((x, c) => x + r[c] - s0[c]); if (k === 'e_shut' || k === 'e_joy') { const f = slide(q0, false, FLAT), w = eyeWin(Math.abs(q0[0]), q0[1]); e = e.map((x, c) => lerp(x, f[c], w)) } /* 閉眼時眼尾不要還吊那麼高 */ if (k === 'e_shut' || k === 'e_joy') { const a = Math.abs(q0[0]); e[1] += LID.close[k === 'e_joy' ? 'joy' : 'shut'] * (1 - ((a - EC[0]) / 7.6) ** 2) * eyeWin(a, q0[1]) } /* 笑眼往上彎、閉眼往下彎多少 */ return e.map((x, c) => x - r[c]) })
      const lam = id === 'skin' && RIM.has(i) ? 40 : 1 /* 眼皮邊緣優先對準，閉眼才閉得緊 */; for (const [a, x] of w) { for (const [b, y] of w) A[a][b] += lam * x * y; d.forEach((v, k) => B[a][k] += lam * x * v); for (let c = 0; c < 3; c++) C[a][c] += r[c] * x; C[a][3] += x } }
    const T = solve(A, B); reg[name] = { nC: G.nC, nS: G.nS, keys: G.keys, at: C.map((c, a) => [a < G.nC ? 0 : c[0] / c[3], c[1] / c[3], c[2] / c[3]]), move: Object.fromEntries(G.keys.map((k, q) => [k, T.map((t, a) => [a < G.nC ? 0 : t[q * 3], t[q * 3 + 1], t[q * 3 + 2]])])) } }
  if (!globalThis.FACE_BARE) { repair(parts); contour(parts); brows(parts.brow.P, depthOf(parts.skin)); for (const p of parts.brow.P) p[2] += .9 * smooth(24, 14, Math.abs(p[0])) /* 眉頭離皮膚遠一點，挑眉時才不會陷進額頭 */; lines(parts, reg) } // FACE_BARE：檢查用，只看基礎頭＋滑桿
  // 後腦：臉皮外圍那一圈往後收成球，頭髮底下和脖子裡面
  const S = parts.skin, P = S.P, F = S.F, front = P.length, C = [0, 49, -2], pole = [0, .12, -1], N = 14, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, pl = unit(pole), R = BASE.loops.rim, sub = (a, b) => a.map((v, i) => v - b[i]); let prev = R
  const cast = d => { let a = 5, b = 90; for (let i = 0; i < 26; i++) { const m = (a + b) / 2, q = C.map((v, k) => v + d[k] * m); if (skullAt([q[0], q[1] + 2, q[2]]) < 1) a = m; else b = m } return a }
  const B0 = R.map(v => { const e = sub(P[v], C), l = Math.hypot(...e); return { d: e.map(x => x / l), l } })
  for (let i = 1; i < N; i++) { const t = i / N, ring = B0.map(({ d, l }) => { const om = Math.acos(clamp(d[0] * pl[0] + d[1] * pl[1] + d[2] * pl[2], -1, 1)), s = Math.sin(om), q = unit(d.map((v, k) => (v * Math.sin((1 - t) * om) + pl[k] * Math.sin(t * om)) / s)), rr = lerp(l, cast(q), smooth(0, .35, t)); P.push(C.map((v, k) => v + q[k] * rr)); return P.length - 1 })
    for (let j = 0; j < R.length; j++) { const k = (j + 1) % R.length, a = prev[j], b = prev[k], c = ring[j], d = ring[k]; F.push([a, b, c], [b, d, c]) } prev = ring }
  { const q = cast(pl); P.push(C.map((v, k) => v + pl[k] * q)); const c = P.length - 1; for (let j = 0; j < R.length; j++) F.push([prev[j], prev[(j + 1) % R.length], c]) }
  let NB = P.map(() => new Set()); for (const t of F) for (let e = 0; e < 3; e++) { NB[t[e]].add(t[(e + 1) % 3]); NB[t[(e + 1) % 3]].add(t[e]) }
  const relax = (A, ids, k) => { for (; k--;) { const o = ids.map(i => { const q = [0, 0, 0]; for (const j of NB[i]) for (let m = 0; m < 3; m++) q[m] += A[j][m]; return q.map(v => v / NB[i].size) }); ids.forEach((i, m) => { A[i] = o[m] }) } return A }
  relax(P, Array.from({ length: P.length - front }, (_, i) => front + i), 25)
  // 髮際線：遊戲會把後腦塗成髮色（耳後、耳垂以上那塊）。在塗色範圍的邊上把網格切齊，邊才是一條直線，不會有漸層；耳後再斜切一刀，像真的髮際
  const nape = new Set(), CUTS = [p => p[1] - 25.3, p => -12.7 - p[2], p => -14.5 - p[2] - 1.15 * (34 - p[1])], isEar = i => i < front && Math.abs(P[i][0]) > 29 && P[i][2] < 2 && P[i][1] > 16 && P[i][1] < 48
  for (const cut of CUTS) { const at = new Map(), mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!at.has(k)) { const u = cut(P[a]), t = u / (u - cut(P[b])); P.push(P[a].map((q, i) => lerp(q, P[b][i], t))); at.set(k, P.length - 1) } return at.get(k) }, hair = i => cut(P[i]) > 0, G = F.splice(0)
    for (const t of G) { if (nape.has(t) || t.some(isEar) || t.every(i => i < front) && (cut === CUTS[0] || t.some(i => P[i][2] > -2))) { F.push(t); continue } const n = t.filter(hair).length; if (n === 3) { F.push(t); continue } if (!n) { if (t.some(i => i >= front)) nape.add(t); F.push(t); continue }
      const k = t.findIndex(i => hair(i) === (n === 1)), [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], x = mid(a, b), y = mid(c, a), one = [a, x, y], two = [[x, b, c], [x, c, y]]; F.push(one, ...two); for (const q of n === 1 ? two : [one]) nape.add(q) } }
  P.forEach((p, i) => { const a = Math.abs(p[0]); if (isEar(i) && a > 31) p[0] = Math.sign(p[0]) * (31 + (a - 31) * .7) }) // 耳朵往頭側貼：正面看才不會像招風耳
  NB = P.map(() => new Set()); for (const t of F) for (let e = 0; e < 3; e++) { NB[t[e]].add(t[(e + 1) % 3]); NB[t[(e + 1) % 3]].add(t[e]) }
  const nr = P.map(() => [0, 0, 0]); for (const [a, b, c] of F) { const e = sub(P[b], P[a]), q = sub(P[c], P[a]), m = [e[1] * q[2] - e[2] * q[1], e[2] * q[0] - e[0] * q[2], e[0] * q[1] - e[1] * q[0]]; for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nr[v][k] += m[k] }
  const normal = nr.map(unit), earIds = P.map((v, i) => i).filter(i => i < front && Math.abs(P[i][0]) > 29 && P[i][2] < 2 && P[i][1] > 16 && P[i][1] < 48), soft = relax(P.slice(), earIds, 10), dent0 = P.map((v, i) => sub(soft[i], v).reduce((q, x, k) => q + x * normal[i][k], 0)), dent = relax(dent0.map(v => [v, 0, 0]), earIds, 3).map(v => v[0])
  const earOrig = new Map(); for (const i of earIds) { const p = P[i], x = Math.abs(p[0]), w = smooth(29.2, 32, x); earOrig.set(i, [...p]); p[1] += (45 - p[1]) * 0.160 * w; p[2] += (-3 - p[2]) * 0.000 * w; if (x > 31) p[0] = Math.sign(p[0]) * (31 + (x - 31) * 0.85) }
  // 眼眶、嘴縫的線（給畫線用）：從內到外排好，分上下
  const eye = eyeLoop(P), mouth = loopHalf(BASE.loops.mouth, P, 1)
  return { parts, reg, nape, normal, dent, ears: new Set(earIds), earOrig, front, eye, mouth, orig, lid: LIDS, rims: { eye: new Set(BASE.loops.eyes.flat()), mouth: new Set(BASE.loops.mouth) } }
}
let HD = null
export const depth = (x, h) => depthOf(head().parts.skin)(x, h)
export const head = () => HD ||= build()
// 耳垂最外面那一點（身體座標），耳釘、耳環掛這裡；捏臉之後會跟著走
export const lobe = (up = 2.6) => { const H = head(), P = H.parts.skin.P, E = [...H.ears].map(i => P[i]).filter(p => p[0] > 0), lo = Math.min(...E.map(p => p[1])), q = E.filter(p => Math.abs(p[1] - lo - up) < .8).reduce((a, p) => p[0] > a[0] ? p : a, [0, 0, 0]); return [q[0], q[1] + CHIN, q[2]] }
