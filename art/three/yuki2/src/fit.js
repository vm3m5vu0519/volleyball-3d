import { thin, BODY, PART } from './thin.js'
// 沒有貼合過：GRID 是空的，形狀不變（雪的尺寸直接照影片量，寫在 body.js、hair.js）
export const GRID = {}
const DEC = {}, dec = k => { if (DEC[k] !== undefined) return DEC[k]; const G = GRID[k]; if (!G) return DEC[k] = null; const s = atob(G.d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return DEC[k] = { ...G, v: new Int16Array(u.buffer) } }
// 這一點要移動多少；k＝body 或 pony（馬尾自己一個格子，才不會被背和外套拉到）
export function fitShift(p, k = 'body') { const G = dec(k) || dec('body'); if (!G) return [0, 0, 0]; const q = p.map((v, i) => Math.min(G.dim[i] - 1.001, Math.max(0, (v - G.lo[i]) / G.s))), b = q.map(Math.floor), f = q.map((v, i) => v - b[i]), o = [0, 0, 0]
  for (let c = 0; c < 8; c++) { const x = c & 1, y = c >> 1 & 1, z = c >> 2, w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]), n = (((b[0] + x) * G.dim[1] + b[1] + y) * G.dim[2] + b[2] + z) * 3; for (let i = 0; i < 3; i++) o[i] += w * G.v[n + i] / 200 } return o }
const st = (x, y, v) => { const t = Math.min(1, Math.max(0, (v - x) / (y - x))); return t * t * (3 - 2 * t) }
// w＝這一點有多屬於馬尾（0～1）。馬尾整條跟著髮圈平移（fit_bake.py 算的）
const mixShift = (p, w) => { const g = GRID.pony ? w : 0; if (g <= 0) return fitShift(p); const B = fitShift(p, 'pony'); if (g >= 1) return B; const A = fitShift(p); return A.map((v, m) => v + (B[m] - v) * g) }
// 直長髮從頭側面接下來：GRID.pony.top＝[高, 低]，在這段高度慢慢從身體格子換到頭髮格子，才不會折一圈
const hang = y => { const t = GRID.pony && GRID.pony.top; return t ? 1 - st(t[1], t[0], y) : 1 }
export const fitPoint = (p, k) => { const d = mixShift(p, k === 'pony' ? hang(p[1]) : 0); return [p[0] + d[0], p[1] + d[1], p[2] + d[2]] }
// 一整塊網格：頂點照格子移動，法線照格子的變形轉。part＝body、hair、jacket
// 頭那一張面只降後腦和頭頂（都在頭髮底下），正面整片不動：face.js 自己的 headThin 會讓鼻樑多一條細線、虹膜上有灰斑，先關掉
function headBack(b) {
  const i = (b.grids || []).findIndex(g => g.N === 216); if (i < 0) return; const g = b.grids[i], f1 = g.f1 < b.grids[i + 1].f0 ? g.f1 : b.grids[i + 1].f0, z = v => b.p[v * 3 + 2], r = v => b.a[v * 4 + 1]
  thin(b, { only: [{ ...g, f1, keep: false, full: 1e9 /* 眼眶已挖掉：只畫原本還在的面 */, tol: () => 1.6 }], protect: (_, v) => z(v) > -8 && r(v) > 200 }); b.grids = b.grids.filter(q => q.N !== 216)
}
import { calmShoulder } from './armmesh.js'
export function fitMesh(b, part) { fitMesh0(b, part); if (part === 'body') calmShoulder(b) }
function fitMesh0(b, part) { headBack(b)
  thin(b, { eps: BODY, part: { ...PART, top: .3, base: .5, knee: .4 } }); if (!GRID.body) return; const set = new Set(Object.entries(b.bi).filter(([n]) => /^(pony|wisp)/.test(n)).map(([, i]) => i)), n = b.p.length / 3
  for (let i = 0; i < n; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]]; let w = 0; for (let k = 0; k < 4; k++) if (set.has(b.si[i * 4 + k])) w += b.sw[i * 4 + k]; w = part === 'hair' ? GRID.pony && GRID.pony.top ? st(0, .4, w) * hang(p[1]) : Math.max(st(0, .4, w), p[2] < -8 ? st(693, 705, p[1]) : 0) : 0
    const d = mixShift(p, w), N = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], e = 3, J = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; const A = mixShift(u, w), B = mixShift(v, w); return A.map((x, m) => (x - B[m]) / (2 * e)) })
    const m = [0, 1, 2].map(a => N[a] - J[a][0] * N[0] - J[a][1] * N[1] - J[a][2] * N[2]), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) { b.p[i * 3 + a] = p[a] + d[a]; b.n[i * 3 + a] = m[a] / l } } }
