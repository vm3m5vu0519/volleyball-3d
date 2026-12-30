import { table, range, lerp, clamp, smooth, Y } from './geo.js'
// 頭髮的「畫」法，八位共用（2026-12-28）。這裡不放任何角色的數字，顏色和密度都從 SETS、strip 的設定來；用法看 頭髮用法.md
// 每一片照自己真正的長寬攤平成一張圖，像賽璐璐那樣一層一層畫，全部硬邊：
//   底色（髮根深、中段亮、髮尾深紅橘）→ 一大片亮面 → 只在束壓住束的地方有硬陰影 → 交界的主線（髮根粗、髮尾細）→ 一條順頭形的光帶
// 下筆的粗細都用模型的單位（1 單位約 0.24 公分），會自己換算成貼圖的畫素；片子越收越窄的地方也不會跟著變細
const RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i])
// ---- 小工具（跟舊 panel.js 同名同用法）
export const H1 = (i, k = 0) => { const v = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return v - Math.floor(v) } // 照編號固定的亂數
export const cutUp = (a, z, W) => { const s = W.reduce((q, w) => q + w, 0); let c = a; return W.map(w => { const e = c + (z - a) * w / s, r = [c, e]; c = e; return r }) } // 照比例切成幾段
// 瀏海貼著額頭：骨頭只帶 k 成，其餘跟著頭走，跑動時才不會整片陷進額頭
export const nearHead = (S, k = .2) => { const o = { head: 1 - k }; for (const [n, w] of S) o[n] = (o[n] || 0) + w * k; return Object.entries(o) }
export function lockAt(Y, Q, W, v0, v1, hub0 = [0, 0, -4]) {
  const m = Q.length - 1, cr = (A, t) => { const f = clamp(t) * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, g = j => A[clamp(j, 0, m)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = (a, b, c, d) => .5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q ** 3); return Array.isArray(b) ? b.map((_, k) => h(a[k], b[k], c[k], d[k])) : h(a, b, c, d) }
  const C = t => { const [x, r, z] = cr(Q, t), e = t > 1 ? t - 1 : 0; return [x, Y(r) - e * 3, z] }
  return (x, v) => { const s = clamp((v - v0) / (v1 - v0)), a = C(Math.max(0, s - .02)), b = C(Math.min(1, s + .02)), T = unit(b.map((q, k) => q - a[k])), c = C(s), hub = typeof hub0 === 'function' ? hub0(s) : hub0, o = unit([c[0] - hub[0], (hub[1] ? c[1] - hub[1] : 0) + 6, c[2] - hub[2]]), side = unit(cross(T, o)), n = unit(cross(side, T)), w = Math.max(.02, cr(W, s)); return { p: c.map((q, k) => q + side[k] * x * w), n, s } }
}
const PAD = 5
// SIZE：布料圖邊長（放左上角）；W、H：整張圖。頭髮放右上角和下半
// 高光弧的強弱：正面一段最亮，往兩側淡掉；spots 是側面、背面另外留的幾塊 [角度, 半寬, 多亮]
export const arcAmp = ({ at = 0, wide = 34, fade = 34, spots = [] } = {}) => a => { const d = c => Math.abs(((a - c + 540) % 360 + 360) % 360 - 180); return Math.max(1 - smooth(wide, wide + fade, d(at)), ...spots.map(([c, w, k]) => k * (1 - smooth(w * .6, w, d(c))))) }
export function inkKit({ RES = 0, SIZE, W, H, SETS, hiRow, hiAmp }) {
  const HB = { W, H }, fitPaint = b => { for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) { b.b[i * 4] *= SIZE / W; b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * SIZE / H } }
  const STRIPS = [], strip = o => { STRIPS.push(o); return STRIPS.length - 1 }
  // ---- 量每一片攤平的長寬
  const measure = o => { const T = STRIPS[o.tile]; if (T.S) return; const tip = Math.max(...o.fingers.map(f => f[1])), r0 = o.r0 || 51.5, R = range(r0, tip, (tip - r0) / 60), q = { tip, dx: 0, h: 1, c: 0, l: 0, k: 0 }, at = (x, r) => o.at(x, r, clamp((r - o.rs) / (tip - o.rs)), q).p, L = []; let s = 0, p0 = null
    for (const r of R) { const p = at(0, r); if (p0) s += Math.hypot(...sub(p, p0)); p0 = p; let w = 0, a = at(-1, r); for (let k = 1; k <= 8; k++) { const b = at(-1 + k / 4, r); w += Math.hypot(...sub(b, a)); a = b } L.push([r, s, w]) }
    const mw = Math.max(...L.map(l => l[2])); T.S = s; T.sOf = table(L.map(l => [l[0], l[1]])); T.wOf = table(L.filter((l, i) => !i || l[1] > L[i - 1][1] + 1e-4).map(l => [l[1], Math.max(l[2], mw * .06)])); T.fingers = o.fingers; T.rs = T.sOf(o.rs)[0]; T.pw = o.pw ?? 1.55; T.sharp = o.sharp ?? .85; T.mw = mw
    T.w = Math.ceil(Math.min(T.maxW || 1100, mw * (T.den || 8))) + PAD * 2; T.h = Math.min(2030, Math.ceil(s * (T.den || 8)))
    // 光圈：角度→高度，找出落在這一片的哪裡
    if (hiRow && !T.noRing) { const G = []; for (let i = 0; i <= 12; i++) { let lo = r0 + 1, hi = r0 ? tip : Math.min(tip, 108); const f = r => { const p = at((i / 6 - 1) * .98, r), A = Math.atan2(p[0], p[2] + 4) / RAD; return (Y(0) - p[1]) - hiRow(A) }; if (f(lo) > 0 || f(hi) < 0) { G.push([i / 12, null]); continue } for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; f(m) < 0 ? lo = m : hi = m } G.push([i / 12, T.sOf((lo + hi) / 2)[0], hiAmp ? hiAmp(Math.atan2(at((i / 6 - 1) * .98, (lo + hi) / 2)[0], at((i / 6 - 1) * .98, (lo + hi) / 2)[2] + 4) / RAD) : 1]) } if (hiAmp) T.amp = u => { const f = clamp(u) * 12, i = Math.min(11, Math.floor(f)); return G[i][1] == null || G[i + 1][1] == null ? 0 : lerp(G[i][2], G[i + 1][2], f - i) }; T.ring = u => { const f = clamp(u) * 12, i = Math.min(11, Math.floor(f)), a = G[i][1], b = G[i + 1][1]; return a == null || b == null ? null : lerp(a, b, f - i) } } }
  let packed = false; const fit = PANELS => { for (const o of PANELS) measure(o); if (packed) return; packed = true
    // 沒有掛在片子上的格子（細管、背面用的）：給一格固定大小，直向照列數平均分
    for (const s of STRIPS) if (!s.flat && !s.S) { const [a, z] = s.rows || [50, 200]; s.loose = 1; s.S = z - a; s.sOf = r => [clamp(r - a, 0, z - a)]; s.wOf = () => [s.wide || 14]; s.fingers = [[1, z]]; s.rs = s.S; s.pw = 1.55; s.sharp = .85; s.mw = s.wide || 14; s.w = Math.ceil(s.mw * (s.den || 8)) + PAD * 2; s.h = Math.min(900, Math.ceil(s.S * (s.den || 8))); s.shine ??= 0 }
    const W0 = STRIPS.map(s => [s.w, s.h]); for (let k = 1; ; k *= .94) { try { place(); if (k < 1) console.log('頭髮貼圖放不下，密度降到', k.toFixed(2)); return } catch (e) { if (k < .3) throw e; STRIPS.forEach((s, i) => { if (!s.flat) { s.w = Math.max(PAD * 2 + 6, Math.ceil(W0[i][0] * k * .94)); s.h = Math.max(12, Math.ceil(W0[i][1] * k * .94)) } }) } } }
  const place = () => {
    const Z = [{ x: SIZE + 16, y: 0, w: W - SIZE - 16, h: SIZE }, { x: 0, y: SIZE + 8, w: W, h: H - SIZE - 8 - RES }], shelf = Z.map(z => [])
    for (const s of [...STRIPS].filter(s => s.S || s.flat).sort((a, b) => (b.h || 40) - (a.h || 40))) { if (s.flat) { s.w = s.h = 40; s.S = 1 } let ok = false
      for (let k = 0; k < 2 && !ok; k++) { const z = Z[k]; for (const L of shelf[k]) if (s.h <= L.h && L.x + s.w <= z.x + z.w) { s.x = L.x; s.y = L.y; L.x += s.w; ok = true; break } if (ok) break; const y = shelf[k].reduce((q, L) => q + L.h, z.y); if (y + s.h <= z.y + z.h && s.w <= z.w) { shelf[k].push({ x: z.x + s.w, y, h: s.h }); s.x = z.x; s.y = y; ok = true } }
      if (!ok) throw Error('頭髮貼圖放不下 ' + s.w + 'x' + s.h) }
    HB.used = shelf.map((l, k) => l.reduce((q, L) => q + L.h, 0) + '/' + Z[k].h).join(' ') }
  const uvAt = (k, u, r) => { const s = STRIPS[k]; if (s.flat) return [(s.x + 20) / W, 1 - (s.y + 20) / H]; return [(s.x + PAD + clamp((u + 1) / 2) * (s.w - PAD * 2)) / W, 1 - (s.y + 2 + clamp(s.sOf(r)[0] / s.S) * (s.h - 4)) / H] }

  // ---- 一片髮束（外形跟 panel.js 同一套，貼圖座標換成攤平的長度）
  const TOP = range(3.5, 74, 4.7).map(d => 51.5 + 43.5 * (1 - Math.cos(d * RAD)))
  function panel(b, { at, fingers, rs, r0 = 0, tile, back, skin, lift = 0, bulge = 1, th = 1.6, over = .05, nX = 8, n1, n2, line = 1, l0, sharp = .85, pw = 1.55, vb, b0, ib = b0 ?? 88, blunt, square }) {
    const sum = fingers.reduce((q, f) => q + f[0], 0), cols = []; let acc = 0
    fingers.forEach((f, k) => { const m = Math.max(2, Math.round(nX * f[0] / sum)), c = (acc + f[0] / 2) / sum * 2 - 1, h = f[0] / sum; for (let j = 0; j <= m; j++) cols.push({ x: (acc + f[0] * j / m) / sum * 2 - 1, k, c, h, tip: f[1], dx: f[2] || 0, sl: f[3] || 0, l: j / m * 2 - 1 }); acc += f[0] })
    const start = r0 ? range(r0, Math.max(r0 + 1, Math.min(rs - .5, r0 + 8)), 5) : TOP.filter(r => r < rs - 2), last = start[start.length - 1], up = [...start, ...range(1, n1, 1).map(i => lerp(last, rs, i / n1))], M = up.length - 1 + n2
    if (blunt) sharp = Math.min(sharp, .3)
    const cell = (q, i) => { const t = i < up.length ? 0 : (i - up.length + 1) / n2, r = t ? lerp(rs, q.tip + q.sl * q.l * t, t) : up[i], K = .002 + .998 * (1 - t ** pw) ** sharp, o = 1 + over * smooth(rs, rs - 30, r)
      const x = (q.c + (q.x - q.c) * (square ? 1 - square * t ** 3 : K)) * o + q.dx * t ** 1.8, open = smooth(0, .35, t), lx = lerp(q.x, q.l, open), ramp = r0 ? 1 : smooth(53, 72, r), full = 1 - Math.abs(lx) ** 2.6
      return { x, r, t, K, h: ramp * (lift + bulge * lerp(1, Math.sqrt(q.h) * K ** .5, open) * full - .55 * Math.min(1, K * 1.8) * Math.abs(lx) ** 6), full } }
    const F = [], B = [], iB = up.findIndex(r => r >= ib), rl = r => r0 ? 90 : r, put = (s, c, q, i, inner) => { const { p, n } = at(c.x, c.r, c.t, q), d = c.h - (inner ? (th * c.K ** .6 * (.35 + .65 * c.full)) * (r0 ? 1 : smooth(ib - 4, ib + 12, c.r)) + (square ? .4 : .12 * Math.min(1, c.K * 3)) : 0), z = p.map((v, k) => v + n[k] * d), e = Math.sign(q.l) * Math.abs(q.l) ** 3 * .6, id = b.vert(z, 'paint', [c.r, -3, inner ? 0 : line * smooth(51, 56, rl(c.r)) * lerp(.75, 1, smooth(60, 90, rl(c.r))) * lerp(1, .55, c.t) * (1 - c.t ** 5) * (l0 != null || r0 >= 99 ? smooth(l0 ?? 100, (l0 ?? 100) + 22, c.r) : 1)], uvAt(s, square && c.t > .8 ? q.x * .9 : q.x, inner && vb ? rs : square && c.t ? Math.min(c.r, lerp(rs, q.tip, .74)) : c.r), skin(c.x, c.r)); const s0 = at(c.x + .02, c.r, c.t, q).p, sx = unit(s0.map((v, k) => v - p[k])); b.n.splice(id * 3, 3, ...unit(n.map((v, k) => (inner ? -v : v) + sx[k] * e))); return id }
    for (let i = 0; i <= M; i++) { const C = cols.map(q => cell(q, i)); F.push(C.map((c, j) => put(tile, c, cols[j], i, false))); B.push(i >= iB ? C.map((c, j) => put(back ?? tile, c, cols[j], i, true)) : null) }
    const V = i => b.p.slice(i * 3, i * 3 + 3), im = Math.min(up.length - 1, 6), e1 = sub(V(F[im][1]), V(F[im][0])), e2 = sub(V(F[im + 1][0]), V(F[im][0])), nn = at(cols[0].x, up[im]).n, f = cross(e1, e2), flip = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0
    const T = (a, c, d) => flip ? b.ix.push(a, d, c) : b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) }
    const Wl = {}, G = (i, j) => Wl[i + '_' + j] ??= (() => { const { x, r } = cell(cols[j], i), o = B[i][j], id = b.vert(V(o), 'paint', [r, -3, 0], uvAt(tile, cols[j].x * (square ? .86 : .98), square && r > rs ? Math.min(r, lerp(rs, cols[j].tip, .74)) : r), skin(x, r)); b.n.splice(id * 3, 3, ...b.n.slice(F[i][j] * 3, F[i][j] * 3 + 3)); return id })()
    for (let i = 0; i < M; i++) for (let j = 0; j + 1 < cols.length; j++) { if (cols[j].k !== cols[j + 1].k) continue
      Q(F[i][j], F[i][j + 1], F[i + 1][j], F[i + 1][j + 1]); if (!B[i]) continue; Q(B[i][j + 1], B[i][j], B[i + 1][j + 1], B[i + 1][j])
      const cut = i >= up.length - 1, L = j === 0 || cut && cols[j - 1].k !== cols[j].k, R = j + 2 === cols.length || cut && cols[j + 2].k !== cols[j + 1].k
      if (L) Q(G(i, j), F[i][j], G(i + 1, j), F[i + 1][j]); if (R) Q(F[i][j + 1], G(i, j + 1), F[i + 1][j + 1], G(i + 1, j + 1)); if (i === M - 1) Q(F[M][j], F[M][j + 1], G(M, j), G(M, j + 1)) }
  }

  // ---- 畫一片
  function draw(x, s, id, again) {
    const C = SETS[s.pal]; x.save(); x.beginPath(); x.rect(s.x, s.y, s.w, s.h); x.clip(); if (s.flat) { x.fillStyle = C.s2; x.fillRect(s.x, s.y, s.w, s.h); x.restore(); return }
    let q0 = (id * 131 + (s.seed || 0) * 17 + 7) * 7919 % 2147483647; const rnd = (a = 0, b = 1) => a + (b - a) * ((q0 = q0 * 16807 % 2147483647) / 2147483647), pick = a => a[Math.floor(rnd() * a.length)]
    const IW = s.w - PAD * 2, S = s.S, X = u => s.x + PAD + u * IW, V = t => s.y + 2 + t / S * (s.h - 4), dn = (s.h - 4) / S
    const sum = s.fingers.reduce((q, f) => q + f[0], 0); let acc = 0; const F = s.fingers.map(f => { const a = acc / sum, z = (acc + f[0]) / sum; acc += f[0]; return { a, z, tip: s.sOf(f[1])[0] } })
    // 橫的一單位在這個高度是多少 u：片子越窄，u 要越大
    const KT = (f, t) => t <= s.rs ? 1 : .012 + .988 * (1 - clamp((t - s.rs) / (f.tip - s.rs)) ** s.pw) ** s.sharp, one = (f, t) => 1 / Math.max(.5, s.wOf(clamp(t, 0, S))[0] * Math.max(.22, KT(f, t)))
    const fill = (P, c, a = 1) => { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); for (const [u, t] of P) x.lineTo(X(u), V(t)); x.fill(); x.globalAlpha = 1 }
    // 一筆：兩頭收尖。w＝最粗處幾單位，peak＝最粗的地方在哪
    const pen = (f, u, t0, t1, w, c, a = 1, peak = .5, tail = .02) => { const n = Math.max(10, Math.ceil((t1 - t0) / 2)), L = [], R = []; for (let i = 0; i <= n; i++) { const k = i / n, t = lerp(t0, t1, k), h = Math.max(tail, w / 2 * (k < peak ? Math.sin(Math.PI / 2 * k / peak) ** .9 : Math.cos(Math.PI / 2 * (k - peak) / (1 - peak)) ** .9)) * one(f, t), m = typeof u === 'function' ? u(t) : u; L.push([m - h, t]); R.push([m + h, t]) } fill([...L, ...R.reverse()], c, a) }
    // 尖齒狀的一塊：從 ub(t) 這條線往 dir 那邊長出去，寬 wd(t) 單位；齒尖往 way（1 下、-1 上）
    const LL = clamp(S * .22, 12, 80), saw = (f, ub, dir, t0, t1, wd, c, a = 1, way = 1, m0 = .55, m1 = 1.5) => { const P = [], e = 24; if (t1 - t0 < 2) return; const U = v => ub(clamp(v, t0, t1)), at = (v, k) => { v = clamp(v, t0, t1); return [U(v) + dir * wd((v - t0) / (t1 - t0), v) * k * one(f, v), v] }, seq = []; let t = t0
      while (t < t1 - .5) { let L = rnd(m0, m1) * LL; if (t1 - t - L < LL * .4) L = t1 - t; seq.push([t, L, rnd(.34, .6), rnd(.8, 1.15), rnd(.35, .62)]); t += L }
      const one1 = (t, L, a0, a1, b) => way > 0 ? [[t, a0], [t + L * .3, lerp(a0, a1, .28)], [t + L * .62, lerp(a0, a1, .62)], [t + L * 1.04, a1], [t + L * .8, lerp(a0, a1, .42)], [t + L * b, a0 * .8]] : [[t + L * (1 - b), a0 * .8], [t + L * .2, lerp(a0, a1, .42)], [t - L * .04, a1], [t + L * .38, lerp(a0, a1, .62)], [t + L * .7, lerp(a0, a1, .28)], [t + L, a0]]
      for (const q of seq) for (const [v, k] of one1(...q)) P.push(at(v, k)); P.unshift([U(t0), t0]); for (let i = e; i >= 0; i--) { const v = lerp(t0, t1, i / e); P.push([ub(v), v]) } fill(P, c, a) }
    // 橫的尖齒：從髮根往下（或從髮尾往上）的一塊，邊緣是長短不一的長齒
    const comb = (a, z, t0, dir, len, c, al = 1, n = 6) => { const P = [[a, t0]]; let u = a; while (u < z - 1e-4) { const w = Math.min(z - u, (z - a) / n * rnd(.45, 1.7)), l = len * rnd(.45, 1.15), v = len * rnd(.05, .4); P.push([u, t0 + dir * v]); P.push([u + w * rnd(.35, .65), t0 + dir * l]); P.push([u + w, t0 + dir * v * .8]); u += w } P.push([z, t0]); fill(P, c, al) }

    // 底色：照長度換色
    const g = x.createLinearGradient(0, V(0), 0, V(S)); if (C.rowRamp) { for (const [r, c] of C.rowRamp) g.addColorStop(clamp((s.sOf(r)[0]) / S), C[c] || c) } else for (const [k, c] of C.ramp) g.addColorStop(k, C[c] || c); x.fillStyle = g; x.fillRect(s.x, s.y, s.w, s.h)
    // 每一指再切成幾束：寬窄差很多
    const LK = []; F.forEach((f, fi) => { const wide = (f.z - f.a) * s.mw, n = Math.max(1, Math.round(wide / (s.lock || 13))), K4 = [.32, .5, .74, 1], ws = s.mixW ? (p => Array.from({ length: n }, () => { let k = Math.floor(rnd() * 4); if (k === p) k = (k + 2) % 4; p = k; return K4[k] }))(-1) : Array.from({ length: n }, () => s.vary ? (rnd() < .4 ? rnd(.22, .5) : rnd(.9, 2)) : rnd(.5, 1.7)), W0 = ws.reduce((a, b) => a + b, 0); let u = f.a; ws.forEach((w, k) => { const z = u + (f.z - f.a) * w / W0; LK.push({ f, a: u, z, first: k === 0, last: k === n - 1, fi, w: wide * w / W0, h: rnd(), up: rnd() > .45 }); u = z }) })
    const wob = LK.map(() => [rnd(-.16, .16), rnd(0, 6.3), rnd(-.1, .1)]), edge = i => { if (i <= 0) return () => 0; if (i >= LK.length) return () => 1; const l = LK[i], u = l.a; if (l.first) return () => u; const w = Math.min(LK[i - 1].z - LK[i - 1].a, l.z - l.a), [m, p, d] = wob[i]; return t => u + w * (s.wob ?? 1) * (m * Math.sin(p + t / S * 5) + d * (t / S - .5) * 2) }
    const bow = s.mixW ? [rnd(.35, .8) * (rnd() < .5 ? -1 : 1), rnd(-.5, .5)] : 0, dp = s.mixW ? LK.map(() => { const k = rnd(); return k < .34 ? 1 : k < .68 ? .55 : .25 }) : null
    const curve = i => { if (i <= 0) return () => 0; if (i >= LK.length) return () => 1; const l = LK[i], u = l.a; if (l.first) return () => u; const room = Math.min(u - l.f.a, l.f.z - u), w = Math.min(LK[i - 1].z - LK[i - 1].a, l.z - l.a), a = rnd(-.38, .38), z = rnd(-.38, .38), F = s.flow ?? .6; return t => { const k = t / S; return u + F * (room * (bow[0] * .42 * Math.sin(Math.PI * Math.min(1, k * 1.15)) + bow[1] * .3 * (k - .4)) + w * lerp(a, z, smooth(.05, .8, k))) } }
    const E = LK.map((_, i) => s.mixW ? curve(i) : edge(i)).concat(() => 1), shine = u => s.ring ? s.ring(u) : s.shineAt ? s.shineAt * S : null
    const soft = u => { x.filter = u ? 'blur(' + Math.max(.6, u * dn).toFixed(1) + 'px)' : 'none' }
    // 一條長帶子：從 ub 往 dir 長出去，寬 wd(k) 單位，邊緣是順的弧線，兩頭收尖
    const band = (f, ub, dir, t0, t1, wd, c, al = 1) => { const n = 28, P = []; for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n); P.push([ub(t) + dir * wd(i / n, t) * one(f, t), t]) } for (let i = n; i >= 0; i--) { const t = lerp(t0, t1, i / n); P.push([ub(t) - dir * .3 * one(f, t), t]) } fill(P, c, al) }
    const lens = (k, p = .5) => Math.sin(Math.PI / 2 * (k < p ? k / p : (1 - k) / (1 - p))) ** .85
    const R0 = s.rootAt ?? 0, D = s.deep ?? 1
    LK.forEach((l, i) => { const { f } = l, A = E[i], Z = E[i + 1], T = f.tip, W0 = l.w, at = v => t => lerp(A(t), Z(t), v)
      // 受光面：一大片乾淨的亮，邊緣很柔
      if (W0 > 4) { soft(1.4); band(f, at(.12), 1, lerp(R0, T, .16), lerp(R0, T, .86), k => W0 * .5 * lens(k, .45), C.lite, s.lit ?? .7) }
      // 硬陰影：只在這一束被隔壁壓住的那一側，髮根寬、往下收尖
      if (s.mixW) { if (s.shade !== 0) for (const [e, dir, nb] of [[i, 1, LK[i - 1]], [i + 1, -1, LK[i + 1]]]) { const own = !nb || nb.fi !== l.fi, d = own ? .8 : dp[Math.min(e, LK.length - 1)]; if (own ? dir > 0 : nb.w < W0) continue; const len = lerp(R0, T, (own ? .8 : .72) * lerp(.45, 1, d)); soft(.12); band(f, E[e], dir, R0, len, k => Math.min(W0 * .3, 4.2) * (s.shade ?? 1) * lerp(.4, 1, d) * (1 - k) ** .8, C.s1, 1); soft(0); if (d > .5) band(f, E[e], dir, R0, lerp(R0, T, .5 * d), k => Math.min(W0 * .1, 1.5) * d * (1 - k) ** .8, C.s2, 1) } }
      const press = !s.mixW && (l.last || W0 > 9); if (press && s.shade !== 0) { soft(.12); band(f, Z, -1, R0, lerp(R0, T, l.last ? .8 : .6), k => W0 * (l.last ? .2 : .13) * (s.shade ?? 1) * (1 - k) ** .8, C.s1, 1); soft(0); band(f, Z, -1, R0, lerp(R0, T, .5), k => Math.min(W0 * .07, 1.5) * (1 - k) ** .8, C.s2, 1) }
    })
    // 靠臉、靠耳後的內側壓深：順著片子的一邊往裡淡掉
    if (s.inner) { const I = x.createLinearGradient(X(s.inner < 0 ? 0 : 1), 0, X(s.inner < 0 ? .38 : .62), 0); I.addColorStop(0, C.s2); I.addColorStop(1, C.s2 + '00'); x.globalAlpha = .6; x.fillStyle = I; x.fillRect(s.x, s.y, s.w, s.h); x.globalAlpha = 1 }
    // 髮根：幾個寬的長尖，不是一排細齒
    if (s.root !== 0) { const n = Math.max(2, Math.round(s.mw / 15)), L = s.root ?? 12; soft(.3); comb(0, 1, 0, 1, L * 1.2, C.s1, .9 * D, n); soft(.1); comb(0, 1, 0, 1, L * .5, C.s2, .8 * D, n); soft(0) }
    // 主線：只畫在束和束的交界，髮根粗、往髮尾收細；大束裡面最多一條淡的
    LK.forEach((l, i) => { const u = E[i], { f } = l; if (i && s.mixW && !l.first) { const d = dp[i], T = Math.min(f.tip, LK[i - 1].f.tip), a = d < .4 && rnd() < .5 ? rnd(.28, .42) : rnd(.03, .09); pen(f, u, T * a, T * Math.min(.9, a + (d > .9 ? rnd(.62, .8) : d > .5 ? rnd(.4, .55) : rnd(.22, .35))), lerp(.26, .54, d) * (s.lineK || 1), d > .4 ? C.s2 : C.s1, 1, .2, .03) } else if (i) { const T = Math.min(f.tip, LK[i - 1].f.tip), main = l.first; pen(f, u, T * rnd(.03, .09), main ? (s.short ? s.rs * rnd(.35, .85) : s.rs + 2) : T * rnd(.62, .86), (main ? .62 : .46) * (s.lineK || 1), main ? C.s3 || C.ink : C.s2, 1, .16, .03) }
      if (l.w > 10 && rnd() < (s.fine ?? .5)) { const T = f.tip, v = rnd(.36, .56), a = lerp(R0, T, rnd(.12, .3)); pen(f, t => lerp(E[i](t), E[i + 1](t), v), a, a + (T - R0) * rnd(.3, .45), .32 * (s.lineK || 1), C.s1, 1, .25, .03) } })
    if (s.edge) for (const f of F) for (const [u, k] of [[f.a + .012, 1], [f.z - .012, 1]]) pen(f, u, S * .04, S * .97, s.edge * k, C.s3 || C.ink, 1, .55, .03)
    // 高光：全頭同一種畫法——順著頭形的一條弧帶，束的交界斷開，上下緣各收成一兩個尖角，中間一層更亮
    if (s.shine !== 0 && s.amp) LK.forEach((l, i) => { const { f } = l; if (l.w < 1.6) return; const gap = clamp(.5 / l.w, .02, .12), n = Math.max(2, Math.round(l.w / (s.tooth || 3))), H0 = s.shineL || 9, cut = []; let c = 0; const ws = Array.from({ length: n }, () => rnd(.5, 1.5)), S0 = ws.reduce((p, q) => p + q, 0); for (const w of ws) cut.push([c, c += w / S0, rnd(.1, 1), rnd(.35, 1.2), rnd(.3, .7)])
      const at = (v, t) => [lerp(E[i](t), E[i + 1](t), v), t], K = s.amp((l.a + l.z) / 2); if (K < .06 && s.amp(l.a) < .06 && s.amp(l.z) < .06) return
      const shape = w => { const top = [], low = []; for (const [p, q, hu, hd, m] of cut) for (let j = 0; j <= 12; j++) { const e = j / 12, y = (e < m ? e / m : (1 - e) / (1 - m)) ** 1.7, g = lerp(p, q, e), v = lerp(gap, 1 - gap, g), u = lerp(l.a, l.z, v), h0 = shine(u); if (h0 == null || h0 > f.tip * .95) return null; const A = s.amp(u), side = .72 + .28 * Math.sin(Math.PI * g), z = H0 * w * side * A; top.push(at(v, h0 - z * (.26 + (s.arcTop ?? .16) * hu * y))); low.push(at(v, h0 + z * (.2 + .5 * hd * y))) } return [...top, ...low.reverse()] }
      if (s.hl === 'band') { const p0 = rnd(0, 6), p1 = rnd(0, 6), kk = lerp(.3, 1, K) * (s.calm || 1), sf = s.shineSoft ?? 1
        const belt = w => { const top = [], low = []; for (let j = 0; j <= 40; j++) { const g = j / 40, v = lerp(gap * .6, 1 - gap * .6, g), u = lerp(l.a, l.z, v), h0 = shine(u); if (h0 == null || h0 > f.tip * .95) return null; const d = Math.min(g, 1 - g) * l.w, z = H0 * s.amp(u) * w * (.35 + .65 * smooth(0, 3.2, d)); top.push(at(v, h0 - z * (.36 + .05 * Math.sin(g * l.w * .55 + p0)))); low.push(at(v, h0 + z * (.4 + .09 * Math.sin(g * l.w * .8 + p1) + .05 * Math.sin(g * l.w * 2.1 + p0)))) } return [...top, ...low.reverse()] }
        for (const [w, c, al, q] of [[1, C.gl1, .7, 1.25], [.62, C.gl1, .5, .9], [.4, C.gl2, .85 * smooth(.25, .8, K), .8]]) { const B = belt(w); if (B && al > .05) { soft(sf * q); fill(B, c, al * kk) } } soft(0); return }
      if (s.hl === 'block') { const m = Math.max(1, Math.round(l.w / (s.seg || 5))), ww = Array.from({ length: m }, () => rnd(.35, 1.7)), W1 = ww.reduce((p, q) => p + q, 0), run = []; let e0 = 0
        ww.forEach((w, j) => { const g = { a: e0, z: e0 += w / W1, y: rnd(.3, .75), t: rnd(.28, .36) }; if (j && rnd() < (s.join ?? .75)) run[run.length - 1].push(g); else run.push([g]) })
        // 一段連著的亮面：兩端是圓角，中間換高低的地方慢慢過去
        const blob = (R, k, kh) => { const A = R[0].a, Z = R[R.length - 1].z, wd = (Z - A) * l.w, o = Math.min(.45, (A ? .35 : .5) / wd + (1 - k) * .3), top = [], low = []; for (let j = 0; j <= 48; j++) { const e = lerp(o, 1 - o, j / 48), g = lerp(A, Z, e), v = lerp(gap, 1 - gap, g), u = lerp(l.a, l.z, v), h0 = shine(u); if (h0 == null || h0 > f.tip * .95) return null
            let y = R[0].y, t = R[0].t; for (let q = 1; q < R.length; q++) { const r = Math.min(R[q].z - R[q].a, R[q - 1].z - R[q - 1].a) * .45, c = smooth(R[q].a - r, R[q].a + r, g); y = lerp(y, R[q].y, c); t = lerp(t, R[q].t, c) } const c = (1 - Math.abs(j / 24 - 1) ** 3.2) ** .5, z = H0 * s.amp(u) * kh * smooth(0, 3.5, wd) ** .5; const ct = (1 - Math.abs(j / 24 - 1) ** 8) ** .5; top.push(at(v, h0 - H0 * s.amp(u) * smooth(0, 3.5, wd) ** .5 * t * ct * (k < 1 ? .8 : 1))); low.push(at(v, h0 + z * y * c * (k < 1 ? .55 : 1))) } return [...top, ...low.reverse()] }
        const kk = lerp(.3, 1, K) * (s.calm || 1); for (const R of run) { const a1 = blob(R, 1, 1); if (!a1) continue; soft(s.shineSoft ?? .4); fill(a1, C.gl1, .8 * kk); const a2 = blob(R, .55, 1); if (a2 && K > .3) { soft((s.shineSoft ?? .4) * .8); fill(a2, C.gl2, .85 * kk * smooth(.3, .8, K)) } } soft(0); return }
      const O = shape(1), M = shape(.52), k = lerp(.35, 1, K) * (s.calm || 1); if (!O) return; soft(s.shineSoft ?? .3); fill(O, C.gl1, .85 * k); if (M && K > .3) { soft(s.shineSoft ?? .3); fill(M, C.gl2, .9 * k * smooth(.3, .8, K)) } soft(0) })
    else if (s.shine !== 0) LK.forEach((l, i) => { const { f } = l; if (l.w < 2.2) return; const hv = s.hiVar || 0, drop = rnd(), up = rnd(-1, 1) * Math.min(2.6 + 2.4 * hv, (s.shineL || 9) * (.2 + .2 * hv)), big = rnd(.7 - .32 * hv, 1.2 + .3 * hv), nar = hv ? [rnd(0, .3) * hv, rnd(0, .3) * hv] : [0, 0]; if (drop < (s.skipK || 0)) return; const at = (v, t) => [lerp(E[i](t), E[i + 1](t), v), t], n = Math.max(1, Math.round(l.w / (s.tooth || 8))), Hh = (s.shineL || 9) * smooth(1, 7, l.w) ** .5 * big, gap = clamp(.8 / l.w, .05, .14)
      const cut = []; let c = 0; const ws = Array.from({ length: n }, () => rnd(.55, 1.45)), S0 = ws.reduce((p, q) => p + q, 0); for (const w of ws) { cut.push([c, c += w / S0, rnd(.1, 1), rnd(.45, 1.2), rnd(.3, .7)]) }
      const shape = (k, w) => { const top = [], low = [], v0 = gap + (1 - k) * .1 + nar[0], v1 = 1 - gap - (1 - k) * .1 - nar[1]; for (const [p, q, hu, hd, m] of cut) for (let j = 0; j <= 12; j++) { const e = j / 12, y = e < m ? e / m : (1 - e) / (1 - m), g = lerp(p, q, e), v = lerp(v0, v1, g), h0 = shine(lerp(l.a, l.z, v)), hs = h0 == null ? null : h0 + up; if (hs == null || hs > f.tip * .95) return null; const side = Math.sin(Math.PI * clamp(g * .92 + .04)) ** .85, y2 = y ** 1.7; top.push(at(v, hs - Hh * w * side * (.3 + .2 * hu * y2))); low.push(at(v, hs + Hh * w * side * (.16 + .5 * hd * y2))) } return [...top, ...low.reverse()] }
      const O = shape(1, 1), M = shape(.8, .5); if (!O) return; soft(.3); fill(O, C.gl1, .85 * (s.calm || 1)); if (M && l.w > 4) { soft(.35); fill(M, C.gl2, .85 * (s.calm || 1)) } soft(0) })
    // 換色區（挑染、髮尾換色）：同一片、同樣的筆觸，換一組顏色再畫一次，只露出指定的範圍；邊緣是順髮流的硬邊，兩頭是長短不一的尖
    if (s.mix && !again) for (const m of s.mix) { const u0 = m.u?.[0] ?? -.02, u1 = m.u?.[1] ?? 1.02, a = m.rows ? s.sOf(m.rows[0])[0] : -2, z = m.rows ? s.sOf(m.rows[1] ?? 1e4)[0] : S + 2, n = m.teeth ?? Math.max(2, Math.round((u1 - u0) * s.mw / 5)), L = m.len ?? 14, top = [], low = []; let g = ((m.seed || 3) * 7919 + id * 31) % 2147483647; const q = (p, r) => p + (r - p) * ((g = g * 16807 % 2147483647) / 2147483647), wv = q(-.03, .03)
      for (let k = 0; k <= n; k++) { const c = k / n; top.push([c, a <= 0 ? -2 : a + q(-.15, .15) * L]); if (k < n) top.push([c + q(.35, .65) / n, a <= 0 ? -2 : a - q(.5, 1.1) * L]); low.push([c, z >= S ? S + 2 : z - q(-.15, .15) * L]); if (k < n) low.push([c + q(.35, .65) / n, z >= S ? S + 2 : z + q(.5, 1.1) * L]) }
      const ed = (c, t) => { const v = lerp(u0, u1, c); return v + (v > 0 && v < 1 ? wv * Math.sin(t / S * 4) : 0) }; x.save(); x.beginPath(); for (const [c, t] of top) x.lineTo(X(ed(c, t)), V(t)); for (let k = 0; k <= 12; k++) { const t = lerp(a, z, k / 12); x.lineTo(X(ed(1, t)), V(t)) } for (const [c, t] of low.reverse()) x.lineTo(X(ed(c, t)), V(t)); for (let k = 12; k >= 0; k--) { const t = lerp(a, z, k / 12); x.lineTo(X(ed(0, t)), V(t)) } x.closePath(); x.clip(); draw(x, { ...s, pal: m.pal }, id, 1); x.restore() }
    // 大片柔和的亮區（長髮、馬尾）：每一條畫在一束的中間，順著束走，兩頭淡掉
    if (s.glow && !again) for (const g of [s.glow].flat()) { const m = Math.min(g.n ?? 3, LK.length); for (let k = 0; k < m; k++) { const i = Math.min(LK.length - 1, Math.floor((k + rnd(.2, .8)) / m * LK.length)), l = LK[i], T = l.f.tip, a = Math.max(0, s.sOf(g.rows[0] + rnd(-.12, .12) * (g.rows[1] - g.rows[0]))[0]), z = Math.min(T * .97, s.sOf(g.rows[1])[0]); if (z - a < 6) continue; const c = v => t => lerp(E[i](t), E[i + 1](t), v), w = Math.min(l.w * .7, g.w ?? 8), v0 = rnd(.15, .4); soft(g.soft ?? 2); band(l.f, c(v0), 1, a, z, q => w * lens(q, .55), g.c, g.al ?? .5); soft(g.soft ? g.soft * .5 : 1); band(l.f, c(v0 + .1), 1, lerp(a, z, .2), lerp(a, z, .85), q => w * .45 * lens(q, .5), g.c, (g.al ?? .5) * .8) } soft(0) }
    x.restore()
  }
  // 衣服那一格的右邊和下邊往外延伸幾格同色，縮小取樣時才不會沾到頭髮（胸前接縫會多一條線）
  const paintHair = x => { x.globalAlpha = 1; x.filter = 'none'; x.clearRect(SIZE, 0, W - SIZE, H); x.clearRect(0, SIZE, W, H - SIZE); const c = x.canvas; x.drawImage(c, SIZE - 2, 0, 1, SIZE, SIZE - 1, 0, 14, SIZE); x.drawImage(c, 0, SIZE - 2, SIZE + 13, 1, 0, SIZE - 1, SIZE + 13, 8); STRIPS.forEach((s, i) => { if (s.S) draw(x, s, i) }) }
  return { HB, SETS, strip, fit, uvAt, panel, paintHair, fitPaint, STRIPS }
}
