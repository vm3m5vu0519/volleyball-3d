// 照曲率挑取樣位置：每一片（loft／strand）本來是固定密度取樣，平的地方跟彎的地方一樣密。這裡把「拿掉也看不出來」的整列、整行取樣點省掉。
//   不是減面演算法：留下的點就是原本取樣的點，位置、法線、顏色、貼圖座標、骨頭權重一個都沒動，格子還是整齊的格子。
//   拿掉一列的條件：中間每一點到「前後兩個留下的點連成的直線」距離小於 eps（單位＝1/746 身高，0.3 約 0.7 公釐）；格子的 tol(點) 可以把某些地方收緊（臉的正面是 0.23 倍），而且法線、貼圖座標、描邊粗細、權重照直線內插也幾乎一樣。
// 用法一（臉，face.js 已經自己呼叫，五個角色共用）：thin(b, { only: [頭那一片格子], protect })
// 用法二（全身，嵐、澪）：fit.js 的 fitMesh 一開始呼叫 thin(b, { eps: BODY })。geo.js 的 loft 要先記下格子（b.grids）。
//   keep：哪些套件整塊不動（預設手和手套）；protect(格子, 列, 行) 回傳 true 的點附近不動（臉的眼眶）
export const EPS = { pos: .3, nor: .12, hairNor: .3, uv: .003, ex: .15, line: .3, shade: .08, w: .12, row: 3, col: .02 }
// 全身用的門檻（用法二）：fitMesh 裡寫 thin(b, { eps: BODY })
export const BODY = { pos: .4, nor: .15, hairNor: .6, row: 20, ex: .4, shade: .2, line: .6, w: .25 }
// 表面貼著薄片（花紋、縫線、鞋帶）的套件收緊一點，底下的面變粗薄片才不會陷進去
export const PART = { band: .3, shoes: .75, top: .6, shorts: .42, knee: .55, coat: .65, arm: .3, gloves: .5, elbow: .6, strap: .6, chain: .6, hair: .8, ear: .08, clip: .3 }
// 會彎的套件：骨頭權重照直線內插最多差多少。太鬆的話鼠蹊、膝蓋的環狀線會被拿光，抬腿時大腿變方、護膝裂開
export const BEND = { base: .08, shorts: .08, knee: .1, gloves: .12 }
export function thin(b, { eps = {}, part = PART, keep = ['hand'], protect, only } = {}) {
  const G = only || b.grids; if (!G || !G.length || !only && b.thinned) return; if (!only) b.thinned = true
  const E = { ...EPS, ...eps }, { p, n, c, t, a, b: x, si, sw, ix } = b, R = b.runs || [], out = [], runs = [], runAt = f => { let k = -1; while (k + 1 < R.length && R[k + 1][0] <= f) k++; return k < 0 ? null : R[k][1] }
  let last = null; const put = (T, f) => { const g = runAt(f); if (g !== last) { runs.push([out.length, g]); last = g } out.push(...T) }
  // i、k 兩個點之間的 m 可不可以不取
  let tol = null, WT = E.w; const flat = (i, k, m) => { const T = tol ? tol(m) : 1; let l = 0, s = 0; const d = [0, 0, 0]; for (let q = 0; q < 3; q++) { d[q] = p[k * 3 + q] - p[i * 3 + q]; l += d[q] ** 2; s += d[q] * (p[m * 3 + q] - p[i * 3 + q]) } const f = l > 1e-12 ? Math.min(1, Math.max(0, s / l)) : 0
    let e = 0; for (let q = 0; q < 3; q++) e += (p[i * 3 + q] + d[q] * f - p[m * 3 + q]) ** 2; if (e > (E.pos * T) ** 2) return false
    const kind = a[m * 4], hair = kind > 1.5 && kind < 2.5, paint = kind > 2.5 && kind < 3.5 || kind > 4.5 && kind < 5.5, mix = (A, z, q) => A[i * z + q] + (A[k * z + q] - A[i * z + q]) * f - A[m * z + q]
    if (a[i * 4] !== kind || a[k * 4] !== kind) return false; e = 0; for (let q = 0; q < 3; q++) { e += mix(n, 3, q) ** 2; if (Math.abs(mix(c, 3, q)) + Math.abs(mix(t, 3, q)) > E.col) return false } if (e > ((hair ? E.hairNor : E.nor) * (T < .5 ? .5 : T > 1 ? Math.sqrt(T) : 1)) ** 2) return false
    if (Math.abs(mix(a, 4, 2)) > E.shade || Math.abs(mix(a, 4, 3)) > E.line || hair && Math.abs(mix(a, 4, 1)) > E.row) return false
    for (let q = 0; q < 4; q++) if (Math.abs(mix(x, 4, q)) > (paint && q < 2 ? E.uv : E.ex)) return false
    const W = {}; for (let q = 0; q < 4; q++) { W[si[i * 4 + q]] = (W[si[i * 4 + q]] || 0) + sw[i * 4 + q] * (1 - f); W[si[k * 4 + q]] = (W[si[k * 4 + q]] || 0) + sw[k * 4 + q] * f; W[si[m * 4 + q]] = (W[si[m * 4 + q]] || 0) - sw[m * 4 + q] } for (const q in W) if (Math.abs(W[q]) > WT) return false
    return true }
  let at = 0; for (const g of [...G].sort((u, v) => u.f0 - v.f0)) {
    for (; at < g.f0; at += 3) put([ix[at], ix[at + 1], ix[at + 2]], at)
    const pt = part[runAt(g.f0)] ?? 1; WT = only ? E.w : Math.min(E.w, BEND[runAt(g.f0)] ?? 9); tol = g.tol || (() => pt); const M = g.rows.length, id = (i, j) => g.start + i * g.N + j % g.N, tag = runAt(g.f0)
    if (keep.includes(tag) || g.keep) { for (; at < g.f1; at += 3) put([ix[at], ix[at + 1], ix[at + 2]], at); continue }
    // 兩個方向都試，取面數少的：先整條挑「主方向」，再讓留下的每一條自己挑點；相鄰兩條點數不同，用拉鍊方式接，不會有裂縫
    const lock = new Set(); if (protect) for (let i = 0; i < M; i++) for (let j = 0; j < g.N; j++) if (protect(g, id(i, j))) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (i + u >= 0 && i + u < M) { lock.add((i + u) * 4096 + (j + v + g.nA) % g.nA); if (g.closed && (j + v + g.nA) % g.nA === 0) lock.add((i + u) * 4096 + g.nA) }
    const jump = new Uint8Array(M + 1); for (let i = 0; i < M; i++) if (g.rows[i][2]) jump[i] = jump[i + 1] = 1
    const plan = turned => { const A = turned ? g.nA + 1 : M, L = turned ? M : g.nA + 1, at2 = turned ? (u, v) => id(v, u) : (u, v) => id(u, v), held = turned ? (u, v) => lock.has(v * 4096 + u) || jump[v] : (u, v) => lock.has(u * 4096 + v), line = u => { for (let v = 0; v < L; v++) if (held(u, v)) return true; return !turned && jump[u] }
      const major = [0]; for (let i = 0; i < A - 1;) { let k = i + 1; while (k < A - 1 && k - i < (turned && g.closed ? Math.max(1, Math.floor(g.nA / 4)) : 16) && !line(k)) { let ok = true; for (let m = i + 1; m <= k && ok; m++) for (let v = 0; v < L; v++) if (!flat(at2(i, v), at2(k + 1, v), at2(m, v))) { ok = false; break } if (!ok) break; k++ } major.push(k); i = k }
      let prev = null; const most = !turned && g.closed ? Math.max(1, Math.floor(g.nA / 4)) : 16, pts = major.map(u => { const K = [0]; for (let i = 0; i < L - 1;) { let k = i + 1; while (k < L - 1 && k - i < most && !held(u, k)) { let ok = true; for (let m = i + 1; m <= k && ok; m++) if (!flat(at2(u, i), at2(u, k + 1), at2(u, m))) ok = false; if (!ok) break; k++ }
          if (prev) for (let q = k; q > i + (k - i) * .6; q--) if (prev.has(q)) { k = q; break } // 跟上一條對齊，三角形才不會太斜
          K.push(k); i = k } prev = new Set(K); return K })
      if (turned && g.closed) pts[pts.length - 1] = pts[0].slice() // 繞一圈回來是同一條線
      let cnt = 0; for (let r = 0; r + 1 < major.length; r++) cnt += pts[r].length + pts[r + 1].length - 2
      return { turned, major, pts, at2, cnt } }
    const P0 = plan(false), P1 = plan(true), P = P1.cnt < P0.cnt ? P1 : P0
    // 眼眶挖掉的面：原本的面還在才畫
    const live = new Set(), cut = g.f1 - g.f0 < g.full, key = (u, v, w) => { const q = [u, v, w].sort((x, y) => x - y); return q.join() }; if (cut) for (let f = g.f0; f < g.f1; f += 3) live.add(key(ix[f], ix[f + 1], ix[f + 2]))
    const seg = []; { let cell = 0; for (let i = 0; i < M; i++) { seg[i] = g.f0 + cell; if (i + 1 < M && !g.rows[i][2]) cell += g.nA * 6 } }
    const tri = (u, v, w, f, one) => { if (u === v || v === w || u === w || one && cut && !live.has(key(u, v, w))) return; put(g.inv ? [u, w, v] : [u, v, w], Math.min(g.f1 - 3, Math.max(g.f0, f))) }
    const quad = (A, B, C, D, f, one) => { tri(A, C, B, f, one); tri(B, C, D, f, one) }
    for (let r = 0; r + 1 < P.major.length; r++) { const u = P.major[r], w = P.major[r + 1], X = P.pts[r], Y = P.pts[r + 1]; if (!P.turned && g.rows[u][2]) continue; let i = 0, k = 0
      while (i < X.length - 1 || k < Y.length - 1) { const x0 = X[i], y0 = Y[k], x1 = X[i + 1] ?? 1e9, y1 = Y[k + 1] ?? 1e9, row = P.turned ? Math.min(x0, y0) : u; if (P.turned && g.rows[row][2]) { i++; k++; continue }
        const f = cut ? g.f0 : seg[row], one = w === u + 1 && x0 === y0 && x1 === y1 && x1 === x0 + 1
        if (x0 === y0 && x1 === y1) { P.turned ? quad(P.at2(u, x0), P.at2(w, x0), P.at2(u, x1), P.at2(w, x1), f, one) : quad(P.at2(u, x0), P.at2(u, x1), P.at2(w, x0), P.at2(w, x1), f, one); i++; k++; continue }
        if (x1 <= y1) { const T = [P.at2(u, x0), P.at2(w, y0), P.at2(u, x1)]; P.turned ? tri(T[0], T[2], T[1], f) : tri(...T, f); i++ } else { const T = [P.at2(u, x0), P.at2(w, y0), P.at2(w, y1)]; P.turned ? tri(T[0], T[2], T[1], f) : tri(...T, f); k++ } } }
    for (const [e, v] of g.caps) { const i = e ? M - 1 : 0, K = P.turned ? P.major : P.pts[e ? P.pts.length - 1 : 0]; for (let q = 0; q + 1 < K.length; q++) { const j = id(i, K[q]), k = id(i, K[q + 1]); e ? tri(j, v, k, g.f1 - 3) : tri(k, v, j, g.f1 - 3) } }
    at = g.f1 }
  for (; at < ix.length; at += 3) put([ix[at], ix[at + 1], ix[at + 2]], at)
  // 沒用到的點拿掉
  const map = new Int32Array(p.length / 3).fill(-1), use = []; if (only) { const gone = v => only.some(g => v >= g.start && v < g.start + g.rows.length * g.N), hit = new Set(out); for (let v = 0; v < map.length; v++) if (!gone(v) || hit.has(v)) { map[v] = use.length; use.push(v) } } // only：只動指定的那幾片，別的點照原順序留著
  for (const v of out) if (map[v] < 0) { map[v] = use.length; use.push(v) }
  if (only) { const d = out.length - ix.length, end = only[0].f1; b.grids &&= b.grids.filter(g => !only.some(o => o.start === g.start)); for (const g of b.grids || []) { g.start = map[g.start]; if (g.f0 >= end) { g.f0 += d; g.f1 += d } for (const q of g.caps) q[1] = map[q[1]] } }
  const take = (A, z) => { const o = new Array(use.length * z); use.forEach((v, i) => { for (let q = 0; q < z; q++) o[i * z + q] = A[v * z + q] }); return o }
  b.p = take(p, 3); b.n = take(n, 3); b.c = take(c, 3); b.t = take(t, 3); b.a = take(a, 4); b.b = take(x, 4); b.si = take(si, 4); b.sw = take(sw, 4); b.ix = out.map(v => map[v]); if (R.length) b.runs = runs.filter(r => r[1] !== null)
}
