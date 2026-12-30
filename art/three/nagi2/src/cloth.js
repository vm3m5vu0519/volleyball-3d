// 衣服工具：貼圖上的皺褶筆刷＋有厚度的邊、滾邊、內裡、拉鍊、扣環、釦子。只用到 geo.js，整個檔複製到別的角色的 src/ 就能用
// 說明和用法：out/team/chara/hair-cloth-guide.md（正本：out/team/chara/cloth-kit.js）
import { range, lerp, clamp, smooth, table } from './geo.js'
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const pick = (skin, q) => typeof skin === 'function' ? skin(q) : skin

// ===== 一、畫在貼圖上的（ctx 是貼圖的畫布，座標都是像素）=====
export function brush(ctx) {
  const area = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.fill() }
  const line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke() }
  const curve = (pts, n = 28) => { const T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1; return Array.from({ length: n + 1 }, (_, i) => T(i / n * m)) }
  // 沿著曲線的一片，寬度兩頭收尖；a、b＝離曲線多遠（正的在行進方向的右手邊，畫布 y 往下）
  const strip = (C, a, b, c, pow = .8) => { const n = C.length - 1, L = [], R = []; C.forEach((p, i) => { const d = unit(sub(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)])), k = Math.sin(Math.PI * lerp(.015, .985, i / n)) ** pow; L.push([p[0] - d[1] * a * k, p[1] + d[0] * a * k]); R.unshift([p[0] - d[1] * b * k, p[1] + d[0] * b * k]) }); area([...L, ...R], c) }
  // 一道皺褶＝淺一階的大塊（一邊俐落、一邊散開）＋深一階的細線＋旁邊一條亮邊。w＝大塊多寬；正負決定陰影在線的哪一側
  const fold = (pts, w, { soft = 'rgba(24,22,32,A)', deep = 'rgba(14,13,20,.85)', lite = 'rgba(168,162,178,.6)', a = .5, core = .16, edge = .09 } = {}) => {
    const C = curve(pts), N = 9; for (let i = 1; i <= N; i++) strip(C, 0, w * i / N, soft.replace('A', (a / N * 1.7).toFixed(3)))
    strip(C, 0, w * core, deep); strip(C, -w * edge * .4, -w * (edge + .06), lite)
  }
  // 大塊陰影：外框一圈，邊緣可以柔（blur 像素）
  const shade = (pts, c, blur = 0) => { ctx.save(); if (blur) ctx.filter = `blur(${blur}px)`; area(pts, c); ctx.restore() }
  const glow = (x, y, rx, ry, c, a, rot = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c.replace('A', a)); g.addColorStop(1, c.replace('A', 0)); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore() }
  // 整塊布的底：上亮下暗（下面帶冷色）＋很淡的布紋。stops＝[[0～1, 顏色]…]
  const cloth = (x, y, w, h, stops, weave = .035) => { const g = ctx.createLinearGradient(0, y, 0, y + h); stops.forEach(([k, c]) => g.addColorStop(k, c)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); if (weave) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); for (let i = 0; i < w; i += 5) { ctx.fillStyle = `rgba(255,255,255,${weave * (i % 10 ? .5 : 1)})`; ctx.fillRect(x + i, y, 2, h) } for (let j = 0; j < h; j += 5) { ctx.fillStyle = `rgba(0,0,0,${weave * (j % 10 ? .6 : 1.1)})`; ctx.fillRect(x, y + j, w, 2) } ctx.restore() } }
  // 車縫線：一條壓出來的暗溝，上面一針一針
  const stitch = (pts, c = '#8d8996', w = 2.4, dash = [8, 6], groove = 'rgba(12,11,18,.35)') => { if (groove) line(pts, groove, w * 2.2); ctx.save(); ctx.setLineDash(dash); line(pts, c, w); ctx.restore() }
  // 剪接線（兩片布接起來的地方）：深線＋一側亮邊
  const joint = (pts, w = 5, deep = 'rgba(14,13,20,.9)', lite = 'rgba(168,162,178,.45)', side = 1) => { const C = curve(pts); line(C, deep, w); line(C.map((p, i) => { const d = unit(sub(C[Math.min(C.length - 1, i + 1)], C[Math.max(0, i - 1)])); return [p[0] - d[1] * w * .8 * side, p[1] + d[0] * w * .8 * side] }), lite, w * .4) }
  return { area, line, curve, strip, fold, shade, glow, cloth, stitch, joint }
}

// ===== 二、上色 =====
// 從第 g0 個點開始把顏色調亮調暗：f(點, 第幾個)＝倍數
export function tone(b, g0, f) { for (let i = g0; i < b.p.length / 3; i++) { const k = f([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], i - g0); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = Math.min(1, b.c[i * 3 + q] * k); b.t[i * 3 + q] = Math.min(1, b.t[i * 3 + q] * lerp(1, k, .7)) } } }
// 往某個顏色靠：皮膚在膝蓋、手肘、肩頭、指節帶粉紅，布的下襬帶冷色。f＝0～1
export function tint(b, g0, col, f, dark = col.map(v => v * .8)) { for (let i = g0; i < b.p.length / 3; i++) { if (b.c[i * 3] < .5 && b.c[i * 3 + 2] < .5) continue; const k = f([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], i - g0); if (k > 0) for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], col[q] / 255, k); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], dark[q] / 255, k) } } }

// ===== 三、立體零件（skin 可以是固定的權重，也可以是 點 => 權重）=====
// 一塊有厚度、邊緣有倒角的硬片。pts＝外框 [x, y]，surf(x, y, 高)＝貼在哪個面上，h＝厚度，rim＝邊框多寬（0～1）
export function plate(b, { pts, surf, h, mat, mirror = false, skin, line = 1, rim = .16, dome = 0, n = 40, flip = false }) {
  const m = pts.length, L = pts.map((p, i) => Math.hypot(pts[(i + 1) % m][0] - p[0], pts[(i + 1) % m][1] - p[1])), S = L.reduce((x, y) => x + y, 0), c = [0, 1].map(k => pts.reduce((x, p) => x + p[k], 0) / m)
  const at = u => { let d = ((u % 1) + 1) % 1 * S, i = 0; while (i < m - 1 && d > L[i]) d -= L[i++]; const p = pts[i], q = pts[(i + 1) % m], k = d / L[i]; return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)] }, soft = u => { let x = 0, y = 0; for (const e of [-.012, 0, .012]) { const p = at(u + e); x += p[0] / 3; y += p[1] / 3 } return [x, y] }
  const K = [[0, 1, -.6], [.1, 1, h * .55], [.2, 1 - rim * .35, h], [.32, 1 - rim, h], [.4, 1 - rim * 1.12, h * .86], [.6, .55, h * .9 + dome * .6], [.8, .28, h * .9 + dome * .9], [1, .001, h * .9 + dome]]
  b.loft({ ts: K.map(q => q[0]), nA: n, mirror, flip, bands: [[-1, mat]], line: t => t < .3 ? line : t < .45 ? .5 : 0, skin: typeof skin === "function" ? skin : () => skin, point: (t, u) => { const [, k, g] = K.find(q => Math.abs(q[0] - t) < 1e-6), p = soft(u); return surf(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, g) } })
}
// 貼在面上的細線（車縫、壓線、掌紋）：pts 是 [點, 法線]
export const seam = (b, pts, w, mat, skin, mirror, th = .22) => b.strand({ id: 0, mat, nA: 3, mirror, line: 0, calm: .9, skin: () => skin, pts: pts.map(([p, n], i) => ({ p, n, w: w * Math.sin(Math.PI * lerp(.08, .92, i / (pts.length - 1))) ** .5, th, row: 0 })) })
// 布邊的厚度＋翻進去的內裡：edge(u)＝布邊的點、out(u)＝往外的方向、into(u)＝往布裡面的方向。th＝布多厚、depth＝內裡翻進去多深
export function rim(b, { edge, out, into, th = 1.2, depth = 9, mat, lining, nA = 64, closed = true, skin, mirror = false, flip = false, line = 1.1, shade = 1 }) {
  const K = [[0, .3, .9], [.12, .25, 0], [.25, -.35, -.35], [.38, -1, 0], [.6, -1.15, depth * .4], [1, -1.3, depth]]
  b.loft({ ts: K.map(k => k[0]), nA, closed, mirror, flip, bands: [[-1, mat], [.38, lining]], line: t => t < .3 ? line : t < .5 ? .4 : 0, shade: t => t < .39 ? 0 : shade, skin: (t, u, p) => pick(skin, { u, p }), point: (t, u) => { const [, o, d] = K.find(k => Math.abs(k[0] - t) < 1e-6); return add(add(edge(u), out(u), o * th), into(u), d) } })
}
// 滾邊、繩子：沿著點走的圓管（r＝粗細；flat＝壓扁）。closed 的時候把第一點再放一次到最後
export const cord = (b, { pts, r = .8, flat = 1, mat, skin, mirror = false, line = .8, nA = 6, blunt = true }) => b.strand({ id: 0, mat, nA, mirror, blunt, line, calm: .15, skin: q => pick(skin, q), pts: pts.map(q => ({ row: 0, ...q, w: q.w ?? r, th: q.th ?? r * flat })) })
// 織帶、皮帶：扁的、邊緣有兩道壓線
export function webbing(b, { pts, w, th = .8, mat, edge, skin, mirror = false, line = 1 }) {
  b.strand({ id: 0, mat, nA: 8, blunt: true, mirror, line, calm: .5, skin: q => pick(skin, q), pts: pts.map(q => ({ row: 0, w, th, ...q })) })
  if (edge) for (const s of [1, -1]) b.strand({ id: 0, mat: edge, nA: 3, mirror, line: 0, calm: .95, skin: q => pick(skin, q), pts: pts.slice(1, -1).map((q, i) => { const d = unit(sub(pts[i + 2].p, pts[i].p)), n = unit(q.n), x = unit(cross(d, n)); return { row: 0, ...q, p: add(add(q.p, x, s * (q.w ?? w) * .74), n, (q.th ?? th) * .8), w: .16 * Math.sqrt(w), th: .12 } }) })
}
// 任意形狀的環：c＝中心、x／y＝平面上的兩個方向、rx／ry＝半徑、e＝方的程度（1 圓、.35 圓角方形）、r＝粗細
export const ring = (b, { c, x, y, rx, ry = rx, e = 1, r = .5, mat = 'metal', skin, mirror = false, line = .7, n = 20, nA = 7 }) => { const z = unit(cross(x, y)), q = v => Math.sign(v) * Math.abs(v) ** e; b.loft({ ts: range(0, 1, 1 / n), nA, mirror, bands: [[-1, mat]], line, skin: (t, u, p) => pick(skin, { p }), point: (t, u) => { const a = t * Math.PI * 2, k = u * Math.PI * 2, o = r * Math.cos(k); return add(add(add(c, unit(x), q(Math.sin(a)) * (rx + o)), unit(y), q(Math.cos(a)) * (ry + o)), z, r * Math.sin(k)) } }) }
// 皮帶扣：方框＋中間的針＋兩邊的帶環
export function buckle(b, { c, x, y, w, h, r = .55, mat = 'metal', loop, skin, mirror = false }) {
  const X = unit(x), Yv = unit(y), z = unit(cross(X, Yv)); ring(b, { c: add(c, z, r), x: X, y: Yv, rx: w, ry: h, e: .45, r, mat, skin, mirror })
  cord(b, { pts: range(0, 1, .25).map(t => ({ p: add(add(c, X, lerp(-w, w, t)), z, r * 1.9), n: z })), r: r * .7, mat, skin, mirror, line: .5 })
  if (loop) for (const s of [-1.55, 1.55]) ring(b, { c: add(add(c, X, s * w), z, .3), x: Yv, y: z, rx: h * .95, ry: r * 1.6, e: .4, r: r * .8, mat: loop, skin, mirror })
}
// 鈕扣、壓釦、鉚釘：外圈＋凹下去一階＋中間鼓起。n＝朝外的方向
export function button(b, { c, n, r, h = .9, mat = 'metal', rimMat, skin, mirror = false, line = .7 }) {
  const N = unit(n), x = unit(Math.abs(N[1]) < .9 ? cross([0, 1, 0], N) : [1, 0, 0]), y = cross(N, x), K = [[0, 1, -.3], [.15, 1.02, h * .5], [.3, .9, h], [.45, .72, h * .85], [.55, .62, h * .5], [.75, .4, h * .75], [1, .01, h * .95]]
  b.loft({ ts: K.map(k => k[0]), nA: 16, mirror, bands: [[-1, rimMat || mat], [.55, mat]], line: t => t < .3 ? line : t < .5 ? .35 : 0, skin: (t, u, p) => pick(skin, { p }), point: (t, u) => { const [, k, g] = K.find(q => Math.abs(q[0] - t) < 1e-6), a = u * Math.PI * 2; return add(add(add(c, x, Math.sin(a) * r * k), y, Math.cos(a) * r * k), N, g) } })
}
// 拉鍊：at(t)＝{ p, n }（0～1 一路往上）；teeth＝幾對牙；拉頭停在 stop，拉片往下垂
export function zipper(b, { at, w = 1, teeth = 24, mat = 'metal', tape = 'seam', skin, mirror = false, stop = .85, pull = 6, pullMat = 'metal' }) {
  const D = t => unit(sub(at(Math.min(1, t + .02)).p, at(Math.max(0, t - .02)).p)), S = t => { const q = at(t); return unit(cross(D(t), unit(q.n))) }, K = t => pick(skin, at(t))
  b.strand({ id: 0, mat: tape, nA: 4, blunt: true, mirror, line: .5, calm: .8, skin: q => pick(skin, q), pts: range(0, 1, 1 / 16).map(t => ({ row: 0, ...at(t), w: w * 1.25, th: .18 })) })
  for (let i = 0; i < teeth; i++) { const t = (i + .5) / teeth, q = at(t), n = unit(q.n), s = S(t), sg = i % 2 ? 1 : -1, c = add(q.p, n, .25); b.strand({ id: 0, mat, nA: 4, blunt: true, mirror, line: 0, calm: .3, skin: () => K(t), pts: [-.15, .75].map(e => ({ p: add(c, s, sg * e * w), n, w: .3 * w, th: .24, row: 0 })) }) }
  { const q = at(stop), n = unit(q.n), d = D(stop), s = S(stop), c = add(q.p, n, .7), sk = K(stop); b.strand({ id: 0, mat, nA: 8, blunt: true, mirror, line: .8, calm: .3, skin: () => sk, pts: [[-1.3, .7], [-.7, 1.15], [.3, 1.3], [1.1, .9]].map(([k, z]) => ({ p: add(c, d, k * w), n, w: z * w, th: .55 * w, row: 0 })) })
    ring(b, { c: add(add(c, n, .55 * w), d, -.9 * w), x: s, y: d, rx: .55 * w, r: .2 * w, mat, skin: sk, mirror, n: 10, nA: 5, line: .4 }); const top = add(add(c, n, .7 * w), d, -1.3 * w), dn = unit(add(d.map(v => -v), n, .12))
    b.strand({ id: 0, mat: pullMat, nA: 8, blunt: true, mirror, line: .8, calm: .3, skin: () => sk, pts: [[0, .45], [.15, .8], [.55, .75], [.8, .95], [1, .7]].map(([k, z]) => ({ p: add(top, dn, k * pull), n, w: z * w, th: .32 * w, row: 0 })) }) }
}
// 蝴蝶結：兩個有厚度的環＋兩條帶尾＋中間的結。c＝中心、x＝橫向、y＝往上、s＝大小
export function bow(b, { c, x, y, s = 1, mat, knot = mat, skin, mirror = false, tails = 1 }) {
  const X = unit(x), Yv = unit(y), z = unit(cross(X, Yv)), P = (a, k, g) => add(add(add(c, X, a * s), Yv, k * s), z, g * s)
  for (const e of [1, -1]) { const T = table([[0, 0, 0, .6, .5], [1, 3, 2.2, 1.4, 1.3], [2, 7, 2.8, 1.8, 1.7], [3, 9.2, .2, 1.4, 1.8], [4, 7, -2, .8, 1.6], [5, 3, -1, .5, 1.2], [6, 0, 0, .4, .5]]); b.strand({ id: 0, mat, nA: 8, mirror, blunt: true, line: .8, calm: .3, skin: () => pick(skin, { p: c }), pts: range(0, 6, .4).map(i => { const [a, k, g, w] = T(i); return { p: P(a * e, k, g), n: add(z, Yv, .4), w: w * s, th: .3 * s, row: 0 } }) })
    if (tails) { const Q = table([[0, 0, 0, .5, .5], [1, 2.4, -3, 1.2, 1.1], [2, 4.4, -7, 1.1, 1.3], [3, 5.4, -11.5, .7, 1.5]]); b.strand({ id: 0, mat, nA: 8, mirror, blunt: true, line: .8, calm: .3, skin: () => pick(skin, { p: c }), pts: range(0, 3, .3).map(i => { const [a, k, g, w] = Q(i); return { p: P(a * e, k * tails, g), n: z, w: w * s, th: .28 * s, row: 0 } }) }) } }
  button(b, { c: P(0, 0, .3), n: z, r: 1.5 * s, h: 1.4 * s, mat: knot, skin: pick(skin, { p: c }), mirror, line: .8 })
}

// 陰影放平：網格保留小起伏，但明暗只照「大形狀」算，明暗交界才會是一條乾淨的弧線，不會一塊一塊像污漬
// dir(p)＝這一點大形狀朝哪裡；k＝放平多少（0～1，布 .7、皮膚和頭皮 .9）。要在同一塊網格做完後馬上呼叫
// 有用 fit.js 貼合的角色：先呼叫 fitAware(fitShift)，把等一下格子會造成的扭曲先抵銷，不然放平的陰影又會被折出角
let warp = null
export const fitAware = f => { warp = f }
const undo = (p, n) => { if (!warp) return n; const e = 14, J = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; const A = warp(u), B = warp(v); return A.map((x, m) => (x - B[m]) / (2 * e)) }); let q = n; for (let i = 0; i < 4; i++) q = n.map((v, a) => v + J[a][0] * q[0] + J[a][1] * q[1] + J[a][2] * q[2]); return q }
export function soften(b, g0, dir, k = .75, g1 = b.p.length / 3) { for (let i = g0; i < g1; i++) { const p = [0, 1, 2].map(m => b.p[i * 3 + m]), n = [0, 1, 2].map(m => b.n[i * 3 + m]); let d = dir(p, i - g0); const l = Math.hypot(...d) || 1; d = d.map(v => v / l); if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] < -.2) d = d.map(v => -v); const q = undo(p, n.map((v, m) => v * (1 - k) + d[m] * k)), h = Math.hypot(...q) || 1; for (let m = 0; m < 3; m++) b.n[i * 3 + m] = q[m] / h } }
// 蛋形的方向：中心 c、三個半徑 r
export const egg = (c, r) => p => p.map((v, m) => (v - c[m]) / r[m] ** 2)
