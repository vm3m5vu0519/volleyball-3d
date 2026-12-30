import { lerp, clamp, smooth, range } from './geo.js'
// 手繪感的柔和陰影：直接改頂點顏色（受光色和背光色一起改），所以在平塗著色器下也有皺褶、漸層和淡淡的冷色。
// 皺褶是一條立體空間裡的折線：離線越近越深、兩頭收掉；比較深的那幾條再壓一根細線（兩階陰影）
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255)
const seg = (p, a, b) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l); return [Math.hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1], a[2] + d[2] * t - p[2]), t] }
export class Folds {
  constructor() { this.L = [] }
  // P＝折線的點（已經在表面上）、W＝半寬、k＝深淺
  add(P, W, k = 1) { const lo = [0, 1, 2].map(i => Math.min(...P.map(p => p[i])) - W), hi = [0, 1, 2].map(i => Math.max(...P.map(p => p[i])) + W); this.L.push({ P, W, k, lo, hi }); return this }
  at(p) { let m = 0; for (const { P, W, k, lo, hi } of this.L) { if (p[0] < lo[0] || p[1] < lo[1] || p[2] < lo[2] || p[0] > hi[0] || p[1] > hi[1] || p[2] > hi[2]) continue; const n = P.length - 1; let b = 1e9, s = 0; for (let i = 0; i < n; i++) { const [d, t] = seg(p, P[i], P[i + 1]); if (d < b) { b = d; s = (i + t) / n } } const w = W * Math.sin(Math.PI * clamp(s * .94 + .03)) ** .6; m = Math.max(m, k * (.5 * smooth(w, w * .35, b) + .5 * smooth(w * .6, w * .32, b))) } return m }
}
// 從第 from 個頂點起上色；pick＝只上原本是這個顏色的面（受光色），fn(p, n, i) 回傳 0～1，A＝[受光色, 背光色]
export function tone(b, from, pick, A, fn, to = b.p.length / 3) {
  const q = pick && hex(pick), a = hex(A[0]), d = hex(A[1])
  for (let i = from; i < to; i++) { if (q && Math.abs(b.c[i * 3] - q[0]) + Math.abs(b.c[i * 3 + 1] - q[1]) + Math.abs(b.c[i * 3 + 2] - q[2]) > .004) continue
    const k = clamp(fn([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], i)); if (k <= 0) continue
    for (let j = 0; j < 3; j++) { b.c[i * 3 + j] = lerp(b.c[i * 3 + j], a[j], k); b.t[i * 3 + j] = lerp(b.t[i * 3 + j], d[j], k) } }
}
// 沿著控制點取平滑的點
export const curve = (K, n, f) => { const m = K.length - 1; return range(0, 1, 1 / n).map(t => { const x = t * m, i = Math.min(m - 1, Math.floor(x)), q = x - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(m, i + 2)]; return f(...b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)), t) }) }
// 把法線拉向整件衣服的大方向：明暗交界只留一條大的，細節交給貼圖
export function soften(b, from, dir, k, to = b.p.length / 3) { for (let i = from; i < to; i++) { let d = dir([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], i - from); const l = Math.hypot(...d) || 1, n = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]]; d = d.map(v => v / l); if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] < 0) d = d.map(v => -v); const q = n.map((v, m) => v * (1 - k) + d[m] * k), h = Math.hypot(...q) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = q[m] / h } }
// 貼在曲面上的圓角方塊：P(s, t, 高度)，s、t 都是 -1～1；少幾圈、邊角利落
export function slab(b, P, h, mat, skin, { nA = 16, mirror = false, line = .9, pow = .42, dome = 0, flip = false, lite = false, uv } = {}) {
  const K = lite ? [[1, -.5], [1, h], [0, h]] : [[1, -.6], [1, h * .72], [.94, h], [.5, h + dome * .8], [0, h + dome]], q = v => Math.sign(v) * Math.abs(v) ** pow, pos = (i, u) => { const [k, o] = K[i], a = (u + .5 / nA) * Math.PI * 2; return [q(Math.sin(a)) * k, -q(Math.cos(a)) * k, o] }
  b.loft({ ts: K.map((_, i) => i), nA, mirror, flip, bands: [[-1, mat]], line: i => i < 3 ? line : 0, skin: (i, u) => { const [s, t] = pos(Math.round(i), u); return skin(s, t) }, ...(uv ? { extra: (i, u) => { const [x, y] = pos(Math.round(i), u); return uv(x, y) } } : {}), point: (i, u) => P(...pos(Math.round(i), u)) })
}
