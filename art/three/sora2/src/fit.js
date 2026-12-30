// 沒有貼合過（原本就是照設計圖量的），形狀不變
import { table, smooth } from './geo.js'
const UP = table([[250, 0], [310, 6], [360, 10], [396, 13], [531, 13], [600, 9], [684, 0]])
const bake = () => { const s = 16, lo = [-208, -8, -192], dim = [27, 49, 20], v = new Int16Array(dim[0] * dim[1] * dim[2] * 3); let i = 0; for (let x = 0; x < dim[0]; x++) for (let y = 0; y < dim[1]; y++) for (let z = 0; z < dim[2]; z++) { const X = Math.abs(lo[0] + x * s), r = 746 - (lo[1] + y * s); v[i + 1] = Math.round(200 * UP(r)[0] * (1 - smooth(92, 118, X))); i += 3 } const u = new Uint8Array(v.buffer); let q = ''; for (let k = 0; k < u.length; k += 8192) q += String.fromCharCode(...u.subarray(k, k + 8192)); return { s, lo, dim, d: btoa(q) } }
export const GRID = { body: bake() }
const DEC = {}, dec = k => { if (DEC[k] !== undefined) return DEC[k]; const G = GRID[k]; if (!G) return DEC[k] = null; const s = atob(G.d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return DEC[k] = { ...G, v: new Int16Array(u.buffer) } }
// 這一點要移動多少；k＝body 或 pony（馬尾自己一個格子，才不會被背和外套拉到）
export function fitShift(p, k = 'body') { const G = dec(k) || dec('body'); if (!G) return [0, 0, 0]; const q = p.map((v, i) => Math.min(G.dim[i] - 1.001, Math.max(0, (v - G.lo[i]) / G.s))), b = q.map(Math.floor), f = q.map((v, i) => v - b[i]), o = [0, 0, 0]
  for (let c = 0; c < 8; c++) { const x = c & 1, y = c >> 1 & 1, z = c >> 2, w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]), n = (((b[0] + x) * G.dim[1] + b[1] + y) * G.dim[2] + b[2] + z) * 3; for (let i = 0; i < 3; i++) o[i] += w * G.v[n + i] / 200 } return o }
const st = (x, y, v) => { const t = Math.min(1, Math.max(0, (v - x) / (y - x))); return t * t * (3 - 2 * t) }
// w＝這一點有多屬於馬尾（0～1）。馬尾根部跟著頭走，離開頭之後才換成馬尾自己的格子，兩邊才不會斷開
const mixShift = (p, w) => { const g = GRID.pony ? w * Math.max(st(28, 60, -p[2]), st(690, 655, p[1])) : 0; if (g <= 0) return fitShift(p); const B = fitShift(p, 'pony'); if (g >= 1) return B; const A = fitShift(p); return A.map((v, m) => v + (B[m] - v) * g) }
// 脖子縮短：整顆頭往下 DROP。154 列以上（頭、臉）整組平移，174 列以下（領口、肩膀）不動，中間的脖子平均收短；頭髮跟頭走，只有垂到下巴以下的髮尾少降一點（原本的高度留 KEEP），才不會插進脖子根部和領口
const DROP = 6, KEEP = 0.15
export const dropAt = (p, k) => k === 'head' ? DROP * (KEEP + (1 - KEEP) * st(746 - 164, 746 - 122, p[1])) : DROP * st(746 - 174, 746 - 154, p[1])
export const fitPoint = (p, k) => { const d = mixShift(p, k === 'pony' ? 1 : 0); return [p[0] + d[0], p[1] + d[1] - dropAt(p, k), p[2] + d[2]] }
// 一整塊網格：頂點照格子移動，法線照格子的變形轉。part＝body、hair、jacket
import { calmShoulder } from './armmesh.js'
export function fitMesh(b, part) { fitMesh0(b, part); if (part === 'body') calmShoulder(b) }
function fitMesh0(b, part) { if (!GRID.body) return; const set = new Set(Object.entries(b.bi).filter(([n]) => /^(pony|wisp)/.test(n)).map(([, i]) => i)), n = b.p.length / 3
  for (let i = 0; i < n; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]]; let w = 0; for (let k = 0; k < 4; k++) if (set.has(b.si[i * 4 + k])) w += b.sw[i * 4 + k]; w = part === 'hair' ? Math.max(st(0, .4, w), p[2] < -8 ? st(693, 705, p[1]) : 0) : 0
    const d = mixShift(p, w), N = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], e = 3, J = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; const A = mixShift(u, w), B = mixShift(v, w); return A.map((x, m) => (x - B[m]) / (2 * e)) })
    const m = [0, 1, 2].map(a => N[a] - J[a][0] * N[0] - J[a][1] * N[1] - J[a][2] * N[2]), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) { b.p[i * 3 + a] = p[a] + d[a]; b.n[i * 3 + a] = m[a] / l } if (part !== 'jacket') b.p[i * 3 + 1] -= dropAt(p, part === 'hair' ? 'head' : 'body') } }
