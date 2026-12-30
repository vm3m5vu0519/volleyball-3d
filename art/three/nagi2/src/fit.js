import { table, smooth, lerp } from './geo.js'
import { thin, BODY, PART } from './thin.js'
// 凪的身材：身體的做法跟雪同一份，這裡把每一點移到照站姿圖量的位置。骨架、皮膚、衣服走同一個函式，所以不會錯開
const ROW = table([[0, 0], [150, 150], [177, 175.5], [221, 221], [276, 276], [302, 311], [321, 332.5], [345, 361], [372, 390], [420, 438], [515, 537], [600, 611], [684, 682], [702, 701], [746, 746]])
// 每一列橫向放大多少；手臂整條平移 ARM
const WIDE = table([[150, 0], [166, .03], [178, .17], [200, .12], [224, .07], [250, .15], [276, .2], [300, .15], [330, .17], [372, .2], [420, .18], [500, .16], [560, .06], [640, .06], [684, .12], [702, .08], [746, .06]]), DEEP = table([[150, 0], [178, .06], [226, .04], [276, .12], [330, .08], [420, .1], [520, .08], [640, .03], [746, .03]])
const X0 = table([[170, 14], [195, 20], [222, 44], [250, 50], [300, 62], [360, 72], [420, 80]]), X1 = table([[170, 42], [195, 45], [222, 60], [250, 68], [300, 82], [360, 92], [420, 100]]), ARM = 9
export const fitShift = p => { const r = 746 - p[1], x = Math.abs(p[0]), s = Math.sign(p[0]); if (r < 150) return [0, 0, 0]
  const w = r > 470 ? 0 : smooth(X0(r)[0], X1(r)[0], x) * smooth(158, 172, r), z0 = r > 560 ? -13 : 0
  return [s * lerp(WIDE(r)[0] * x, ARM, w), -lerp(ROW(r)[0] - r, -1.5 * smooth(150, 177, r), w), (p[2] - z0) * DEEP(r)[0] * (1 - w)] }
export const GRID = { body: 1 }
export const fitPoint = (p, k) => { const d = k === 'pony' ? [0, 0, 0] : fitShift(p); return p.map((v, i) => v + d[i]) }
// 頭那一張面只降後腦和頭頂（都在頭髮底下），正面整片不動
function headBack(b) {
  const i = (b.grids || []).findIndex(g => g.N === 216); if (i < 0) return; const g = b.grids[i], f1 = Math.min(g.f1, b.grids[i + 1].f0), z = v => b.p[v * 3 + 2], r = v => b.a[v * 4 + 1]
  thin(b, { only: [{ ...g, f1, keep: false, full: 1e9, tol: () => 1.6 }], protect: (_, v) => z(v) > -8 && r(v) > 200 }); b.grids = b.grids.filter(q => q.N !== 216)
}
import { calmShoulder } from './armmesh.js'
export function fitMesh(b, part) { fitMesh0(b, part); if (part === 'body') calmShoulder(b) }
function fitMesh0(b, part) { headBack(b)
  thin(b, { eps: BODY, part: { ...PART, top: .3, base: .5, knee: .4 } }); if (part === 'hair') return; const n = b.p.length / 3
  for (let i = 0; i < n; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]]; if (746 - p[1] < 150) continue
    const d = fitShift(p), N = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], e = 1.5, J = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; const A = fitShift(u), B = fitShift(v); return A.map((x, m) => (x - B[m]) / (2 * e)) })
    const m = [0, 1, 2].map(a => N[a] - J[a][0] * N[0] - J[a][1] * N[1] - J[a][2] * N[2]), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) { b.p[i * 3 + a] = p[a] + d[a]; b.n[i * 3 + a] = m[a] / l } } }
