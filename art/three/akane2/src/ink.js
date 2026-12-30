import { table, range, lerp, clamp, smooth, Y } from './geo.js'
import { H1 } from './panel.js'
// 頭髮的「畫」法（2026-12-28 重寫）：每一片照自己真正的長寬攤平成一張圖，像賽璐璐那樣一層一層畫，全部硬邊：
//   底色（髮根深、中段亮、髮尾深紅橘）→ 一大片亮面 → 只在束壓住束的地方有硬陰影 → 交界的主線（髮根粗、髮尾細）→ 一條順頭形的光帶
// 下筆的粗細都用模型的單位（1 單位約 0.24 公分），會自己換算成貼圖的畫素；片子越收越窄的地方也不會跟著變細
const RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i])
const PAD = 5
// SIZE：布料圖邊長（放左上角）；W、H：整張圖。頭髮放右上角和下半
export function inkKit({ SIZE, W, H, SETS, hiRow }) {
  const HB = { W, H }, fitPaint = b => { for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) { b.b[i * 4] *= SIZE / W; b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * SIZE / H } }
  const STRIPS = [], strip = o => { STRIPS.push(o); return STRIPS.length - 1 }
  // ---- 量每一片攤平的長寬
  const measure = o => { const T = STRIPS[o.tile]; if (T.S) return; const tip = Math.max(...o.fingers.map(f => f[1])), r0 = o.r0 || 51.5, R = range(r0, tip, (tip - r0) / 60), q = { tip, dx: 0, h: 1, c: 0, l: 0, k: 0 }, at = (x, r) => o.at(x, r, clamp((r - o.rs) / (tip - o.rs)), q).p, L = []; let s = 0, p0 = null
    for (const r of R) { const p = at(0, r); if (p0) s += Math.hypot(...sub(p, p0)); p0 = p; let w = 0, a = at(-1, r); for (let k = 1; k <= 8; k++) { const b = at(-1 + k / 4, r); w += Math.hypot(...sub(b, a)); a = b } L.push([r, s, w]) }
    const mw = Math.max(...L.map(l => l[2])); T.S = s; T.sOf = table(L.map(l => [l[0], l[1]])); T.wOf = table(L.filter((l, i) => !i || l[1] > L[i - 1][1] + 1e-4).map(l => [l[1], Math.max(l[2], mw * .06)])); T.fingers = o.fingers; T.rs = T.sOf(o.rs)[0]; T.pw = o.pw ?? 1.55; T.sharp = o.sharp ?? .85; T.mw = mw
    T.w = Math.ceil(Math.min(T.maxW || 1100, mw * (T.den || 8))) + PAD * 2; T.h = Math.min(2030, Math.ceil(s * (T.den || 8)))
    // 光圈：角度→高度，找出落在這一片的哪裡
    if (hiRow && !T.noRing) { const G = []; for (let i = 0; i <= 12; i++) { let lo = r0 + 1, hi = r0 ? tip : Math.min(tip, 108); const f = r => { const p = at((i / 6 - 1) * .98, r), A = Math.atan2(p[0], p[2] + 4) / RAD; return (Y(0) - p[1]) - hiRow(A) }; if (f(lo) > 0 || f(hi) < 0) { G.push([i / 12, null]); continue } for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; f(m) < 0 ? lo = m : hi = m } G.push([i / 12, T.sOf((lo + hi) / 2)[0]]) } T.ring = u => { const f = clamp(u) * 12, i = Math.min(11, Math.floor(f)), a = G[i][1], b = G[i + 1][1]; return a == null || b == null ? null : lerp(a, b, f - i) } } }
  let packed = false; const fit = PANELS => { for (const o of PANELS) measure(o); if (packed) return; packed = true
    const Z = [{ x: SIZE + 16, y: 0, w: W - SIZE - 16, h: SIZE }, { x: 0, y: SIZE + 8, w: W, h: H - SIZE - 8 }], shelf = Z.map(z => [])
    for (const s of [...STRIPS].filter(s => s.S || s.flat).sort((a, b) => (b.h || 40) - (a.h || 40))) { if (s.flat) { s.w = s.h = 40; s.S = 1 } let ok = false
      for (let k = 0; k < 2 && !ok; k++) { const z = Z[k]; for (const L of shelf[k]) if (s.h <= L.h && L.x + s.w <= z.x + z.w) { s.x = L.x; s.y = L.y; L.x += s.w; ok = true; break } if (ok) break; const y = shelf[k].reduce((q, L) => q + L.h, z.y); if (y + s.h <= z.y + z.h && s.w <= z.w) { shelf[k].push({ x: z.x + s.w, y, h: s.h }); s.x = z.x; s.y = y; ok = true } }
      if (!ok) throw Error('頭髮貼圖放不下 ' + s.w + 'x' + s.h) }
    HB.used = shelf.map((l, k) => l.reduce((q, L) => q + L.h, 0) + '/' + Z[k].h).join(' ') }
  const uvAt = (k, u, r) => { const s = STRIPS[k]; if (s.flat) return [(s.x + 20) / W, 1 - (s.y + 20) / H]; return [(s.x + PAD + clamp((u + 1) / 2) * (s.w - PAD * 2)) / W, 1 - (s.y + 2 + clamp(s.sOf(r)[0] / s.S) * (s.h - 4)) / H] }

  // ---- 一片髮束（外形跟 panel.js 同一套，貼圖座標換成攤平的長度）
  const TOP = range(3.5, 74, 4.7).map(d => 51.5 + 43.5 * (1 - Math.cos(d * RAD)))
  function panel(b, { at, fingers, rs, r0 = 0, tile, back, skin, lift = 0, bulge = 1, th = 1.6, over = .05, nX = 8, n1, n2, line = 1, l0 = 100, sharp = .85, pw = 1.55, vb, ib = 88 }) {
    const sum = fingers.reduce((q, f) => q + f[0], 0), cols = []; let acc = 0
    fingers.forEach((f, k) => { const m = Math.max(2, Math.round(nX * f[0] / sum)), c = (acc + f[0] / 2) / sum * 2 - 1, h = f[0] / sum; for (let j = 0; j <= m; j++) cols.push({ x: (acc + f[0] * j / m) / sum * 2 - 1, k, c, h, tip: f[1], dx: f[2] || 0, sl: f[3] || 0, l: j / m * 2 - 1 }); acc += f[0] })
    const start = r0 ? range(r0, Math.max(r0 + 1, Math.min(rs - .5, r0 + 8)), 5) : TOP.filter(r => r < rs - 2), last = start[start.length - 1], up = [...start, ...range(1, n1, 1).map(i => lerp(last, rs, i / n1))], M = up.length - 1 + n2
    const cell = (q, i) => { const t = i < up.length ? 0 : (i - up.length + 1) / n2, r = t ? lerp(rs, q.tip + q.sl * q.l * t, t) : up[i], K = .002 + .998 * (1 - t ** pw) ** sharp, o = 1 + over * smooth(rs, rs - 30, r)
      const x = (q.c + (q.x - q.c) * K) * o + q.dx * t ** 1.8, open = smooth(0, .35, t), lx = lerp(q.x, q.l, open), ramp = r0 ? 1 : smooth(53, 72, r), full = 1 - Math.abs(lx) ** 2.6
      return { x, r, t, K, h: ramp * (lift + bulge * lerp(1, Math.sqrt(q.h) * K ** .5, open) * full - .55 * Math.min(1, K * 1.8) * Math.abs(lx) ** 6), full } }
    const F = [], B = [], iB = up.findIndex(r => r >= ib), rl = r => r0 ? 90 : r, put = (s, c, q, i, inner) => { const { p, n } = at(c.x, c.r, c.t, q), d = c.h - (inner ? (th * c.K ** .6 * (.35 + .65 * c.full)) * (r0 ? 1 : smooth(ib - 4, ib + 12, c.r)) + .12 * Math.min(1, c.K * 3) : 0), z = p.map((v, k) => v + n[k] * d), e = Math.sign(q.l) * Math.abs(q.l) ** 3 * .6, id = b.vert(z, 'paint', [c.r, -3, inner ? 0 : line * smooth(51, 56, rl(c.r)) * lerp(.75, 1, smooth(60, 90, rl(c.r))) * lerp(1, .55, c.t) * (1 - c.t ** 5) * (r0 >= 99 ? smooth(l0, l0 + 22, c.r) : 1)], uvAt(s, q.x, inner ? vb ? rs : c.r : c.r), skin(c.x, c.r)); const s0 = at(c.x + .02, c.r, c.t, q).p, sx = unit(s0.map((v, k) => v - p[k])); b.n.splice(id * 3, 3, ...unit(n.map((v, k) => (inner ? -v : v) + sx[k] * e))); return id }
    for (let i = 0; i <= M; i++) { const C = cols.map(q => cell(q, i)); F.push(C.map((c, j) => put(tile, c, cols[j], i, false))); B.push(i >= iB ? C.map((c, j) => put(back ?? tile, c, cols[j], i, true)) : null) }
    const V = i => b.p.slice(i * 3, i * 3 + 3), im = Math.min(up.length - 1, 6), e1 = sub(V(F[im][1]), V(F[im][0])), e2 = sub(V(F[im + 1][0]), V(F[im][0])), nn = at(cols[0].x, up[im]).n, f = cross(e1, e2), flip = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0
    const T = (a, c, d) => flip ? b.ix.push(a, d, c) : b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) }
    const Wl = {}, G = (i, j) => Wl[i + '_' + j] ??= (() => { const { x, r } = cell(cols[j], i), o = B[i][j], id = b.vert(V(o), 'paint', [r, -3, 0], uvAt(tile, cols[j].x * .98, r), skin(x, r)); b.n.splice(id * 3, 3, ...b.n.slice(F[i][j] * 3, F[i][j] * 3 + 3)); return id })()
    for (let i = 0; i < M; i++) for (let j = 0; j + 1 < cols.length; j++) { if (cols[j].k !== cols[j + 1].k) continue
      Q(F[i][j], F[i][j + 1], F[i + 1][j], F[i + 1][j + 1]); if (!B[i]) continue; Q(B[i][j + 1], B[i][j], B[i + 1][j + 1], B[i + 1][j])
      const cut = i >= up.length - 1, L = j === 0 || cut && cols[j - 1].k !== cols[j].k, R = j + 2 === cols.length || cut && cols[j + 2].k !== cols[j + 1].k
      if (L) Q(G(i, j), F[i][j], G(i + 1, j), F[i + 1][j]); if (R) Q(F[i][j + 1], G(i, j + 1), F[i + 1][j + 1], G(i + 1, j + 1)); if (i === M - 1) Q(F[M][j], F[M][j + 1], G(M, j), G(M, j + 1)) }
  }

  // ---- 畫一片
  function draw(x, s, id) {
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
    const g = x.createLinearGradient(0, V(0), 0, V(S)); for (const [k, c] of C.ramp) g.addColorStop(k, C[c] || c); x.fillStyle = g; x.fillRect(s.x, s.y, s.w, s.h)
    // 每一指再切成幾束：寬窄差很多
    const LK = []; F.forEach((f, fi) => { const wide = (f.z - f.a) * s.mw, n = Math.max(1, Math.round(wide / (s.lock || 13))), ws = Array.from({ length: n }, () => s.vary ? (rnd() < .4 ? rnd(.22, .5) : rnd(.9, 2)) : rnd(.5, 1.7)), W0 = ws.reduce((a, b) => a + b, 0); let u = f.a; ws.forEach((w, k) => { const z = u + (f.z - f.a) * w / W0; LK.push({ f, a: u, z, first: k === 0, last: k === n - 1, fi, w: wide * w / W0, h: rnd(), up: rnd() > .45 }); u = z }) })
    const wob = LK.map(() => [rnd(-.16, .16), rnd(0, 6.3), rnd(-.1, .1)]), edge = i => { if (i <= 0) return () => 0; if (i >= LK.length) return () => 1; const l = LK[i], u = l.a; if (l.first) return () => u; const w = Math.min(LK[i - 1].z - LK[i - 1].a, l.z - l.a), [m, p, d] = wob[i]; return t => u + w * (s.wob ?? 1) * (m * Math.sin(p + t / S * 5) + d * (t / S - .5) * 2) }
    const E = LK.map((_, i) => edge(i)).concat(() => 1), shine = u => s.ring ? s.ring(u) : s.shineAt ? s.shineAt * S : null
    const soft = u => { x.filter = u ? 'blur(' + Math.max(.6, u * dn).toFixed(1) + 'px)' : 'none' }
    // 一條長帶子：從 ub 往 dir 長出去，寬 wd(k) 單位，邊緣是順的弧線，兩頭收尖
    const band = (f, ub, dir, t0, t1, wd, c, al = 1) => { const n = 28, P = []; for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n); P.push([ub(t) + dir * wd(i / n, t) * one(f, t), t]) } for (let i = n; i >= 0; i--) { const t = lerp(t0, t1, i / n); P.push([ub(t) - dir * .3 * one(f, t), t]) } fill(P, c, al) }
    const lens = (k, p = .5) => Math.sin(Math.PI / 2 * (k < p ? k / p : (1 - k) / (1 - p))) ** .85
    const R0 = s.rootAt ?? 0, D = s.deep ?? 1
    LK.forEach((l, i) => { const { f } = l, A = E[i], Z = E[i + 1], T = f.tip, W0 = l.w, at = v => t => lerp(A(t), Z(t), v)
      // 受光面：一大片乾淨的亮，邊緣很柔
      if (W0 > 4) { soft(1.4); band(f, at(.12), 1, lerp(R0, T, .16), lerp(R0, T, .86), k => W0 * .5 * lens(k, .45), C.lite, .7) }
      // 硬陰影：只在這一束被隔壁壓住的那一側，髮根寬、往下收尖
      const press = l.last || W0 > 9; if (press && s.shade !== 0) { soft(s.mild ? .6 : .12); band(f, Z, -1, R0, lerp(R0, T, s.mild && !(l.last && i === LK.length - 1) ? .3 : l.last ? .8 : .6), k => W0 * (l.last ? .2 : .13) * (s.shade ?? 1) * (1 - k) ** .8, C.s1, 1); soft(0); if (!s.mild) band(f, Z, -1, R0, lerp(R0, T, .5), k => Math.min(W0 * .07, 1.5) * (1 - k) ** .8, C.s2, 1) }
    })
    // 靠臉、靠耳後的內側壓深：順著片子的一邊往裡淡掉
    if (s.inner) { const I = x.createLinearGradient(X(s.inner < 0 ? 0 : 1), 0, X(s.inner < 0 ? .38 : .62), 0); I.addColorStop(0, C.s2); I.addColorStop(1, C.s2 + '00'); x.globalAlpha = .6; x.fillStyle = I; x.fillRect(s.x, s.y, s.w, s.h); x.globalAlpha = 1 }
    // 髮根：幾個寬的長尖，不是一排細齒
    if (s.root !== 0) { const n = Math.max(2, Math.round(s.mw / 15)), L = s.root ?? 12; soft(.3); comb(0, 1, 0, 1, L * 1.2, C.s1, .9 * D, n); soft(.1); comb(0, 1, 0, 1, L * .5, C.s2, .8 * D, n); soft(0) }
    // 主線：只畫在束和束的交界，髮根粗、往髮尾收細；大束裡面最多一條淡的
    LK.forEach((l, i) => { const u = E[i], { f } = l; if (i) { const T = Math.min(f.tip, LK[i - 1].f.tip), main = l.first; if (s.mild) { pen(f, u, T * .04, T * rnd(.2, .27), .4, C.s1, 1, .3, .03); if (main) pen(f, u, s.rs * .72, s.rs + 2, .5, C.s2, 1, .8, .03) } else pen(f, u, T * rnd(.03, .09), main ? (s.short ? s.rs * rnd(.35, .85) : s.rs + 2) : T * rnd(.62, .86), (main ? .62 : .46) * (s.lineK || 1), main ? C.s3 || C.ink : C.s2, 1, .16, .03) }
      if (l.w > 10 && rnd() < (s.fine ?? .5)) { const T = f.tip, v = rnd(.36, .56), a = lerp(R0, T, rnd(.12, .3)); pen(f, t => lerp(E[i](t), E[i + 1](t), v), a, a + (T - R0) * rnd(.3, .45), .32 * (s.lineK || 1), C.s1, 1, .25, .03) } })
    if (s.edge) for (const f of F) for (const [u, k] of [[f.a + .012, 1], [f.z - .012, 1]]) pen(f, u, S * .04, S * .97, s.edge * k, C.s3 || C.ink, 1, .55, .03)
    // 高光：全頭同一種畫法——順著頭形的一條弧帶，束的交界斷開，上下緣各收成一兩個尖角，中間一層更亮
    if (s.shine !== 0) LK.forEach((l, i) => { const { f } = l; if (l.w < (s.arc ? 1 : 2.2)) return; const arc = s.arc || 0, hv = (s.hiVar || 0) * (1 - arc), drop = rnd(), up = (1 - .7 * arc) * rnd(-1, 1) * Math.min(2.6 + 2.4 * hv, (s.shineL || 9) * (.2 + .2 * hv)), big = arc ? rnd(.55, 1.6) : rnd(.7 - .32 * hv, 1.2 + .3 * hv), nar = hv ? [rnd(0, .3) * hv, rnd(0, .3) * hv] : [0, 0]; if (drop < (s.skipK || 0) * (1 - arc)) return; const at = (v, t) => [lerp(E[i](t), E[i + 1](t), v), t], n = Math.max(1, Math.round(l.w / (s.tooth || 8))), Hh = (s.shineL || 9) * smooth(1, 7, l.w) ** .5 * big, gap = arc ? 0 : clamp(.8 / l.w, .05, .14)
      const cut = []; let c = 0; const ws = Array.from({ length: n }, () => rnd(.55, 1.45)), S0 = ws.reduce((p, q) => p + q, 0); for (const w of ws) { cut.push([c, c += w / S0, rnd(.1, 1), rnd(.45, 1.2), rnd(.3, .7)]) }
      const shape = (k, w) => { const top = [], low = [], kk = arc ? 0 : (1 - k) * .1, v0 = gap + kk + nar[0], v1 = 1 - gap - kk - nar[1]; for (const [p, q, hu, hd, m] of cut) for (let j = 0; j <= 12; j++) { const e = j / 12, y = e < m ? e / m : (1 - e) / (1 - m), g = lerp(p, q, e), v = lerp(v0, v1, g), h0 = shine(lerp(l.a, l.z, v)), hs = h0 == null ? null : h0 + up; if (hs == null || hs > f.tip * .95) return null; const side0 = Math.sin(Math.PI * clamp(g * .92 + .04)) ** .85, eL = arc && i ? s.join ?? .2 : 0, eR = arc && i < LK.length - 1 ? s.join ?? .2 : 0, side = Math.max(side0, g < .5 ? eL : eR), y2 = y ** 1.7; top.push(at(v, hs - Hh * w * side * (.3 + .2 * hu * y2))); low.push(at(v, hs + Hh * w * side * (.16 + .5 * hd * y2))) } return [...top, ...low.reverse()] }
      const O = shape(1, 1), M = shape(.8, .5); if (!O) return; soft(arc ? .95 * (s.crisp ?? 1) : .3); fill(O, C.gl1, .85 * (s.calm || 1)); if (M && l.w > 4) { soft(arc ? 1.05 * (s.crisp ?? 1) : .35); fill(M, C.gl2, .85 * (s.calm || 1)) } soft(0) })
    x.restore()
  }
  // 衣服那一格的右邊和下邊往外延伸幾格同色，縮小取樣時才不會沾到頭髮（胸前接縫會多一條線）
  const paintHair = x => { x.globalAlpha = 1; x.filter = 'none'; x.clearRect(SIZE, 0, W - SIZE, H); x.clearRect(0, SIZE, W, H - SIZE); const c = x.canvas; x.drawImage(c, SIZE - 2, 0, 1, SIZE, SIZE - 1, 0, 14, SIZE); x.drawImage(c, 0, SIZE - 2, SIZE + 13, 1, 0, SIZE - 1, SIZE + 13, 8); STRIPS.forEach((s, i) => { if (s.S) draw(x, s, i) }) }
  return { HB, strip, fit, uvAt, panel, paintHair, fitPaint, STRIPS }
}
