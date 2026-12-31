import { table, range, lerp, clamp, smooth, Y } from './geo.js'
// 大片髮束的共用工具（2026-12-28，從澪的新頭髮抽出來）。每個角色複製到自己的 src/，用法看 git 紀錄（2026-12-31 停用）
// 光、凪、空的版本（2026-12-28 第三、四輪）：表面要乾淨。大片為主，不畫細髮縫、不放碎高光；大小差異靠髮束外形，片和片之間只有一道柔的暗邊
// 茜、小桃、雪加的（strip 上設）：grad [髮根哪一側 0／1, 顏色, 到哪一列] 斜斜的漸層；deep [[從哪列, 到哪列, 多深]] 往下（反過來寫就往上）壓暗；crease [[u, 從哪列, 到哪列, 粗, 往旁, 濃]] 收攏處的柔縫；span [從哪列, 到哪列] 片邊的縫和中間那道柔亮有多長（馬尾要長）
// panel 的 ib 從哪一列開始有內面、pw 收尖的快慢（越大越像葉子）；strip 的 under [哪一側 0／1, 寬]（可以給好幾組）被上一片壓住那側的柔影、cast [從哪列, 到哪列, 幾個圓齒] 上層落在這一片的影子；顏色組的 edge 片邊明暗倍數、seam 片邊縫線粗細
//
// 高光（光、凪、空、茜、小桃、雪共用）
//   長相照立繪：一群沿著髮流的直筆觸，上下兩端收尖，長短寬窄都不同，筆和筆之間露出髮色；上緣淡進髮色、下緣清楚；顏色是髮色往亮提，只有正中間幾筆接近白
//   1. hairKit 給兩樣東西：
//        hiRow: 角度 => 列     這群筆觸的中心在哪一列（角度 0＝正前、90＝她的左邊、180＝後面；正面最低、往兩側升，笑臉一樣的弧）
//        glow: { h, step, groups }
//          h       前額正中一筆大約幾列長
//          step    平均幾度一筆（1.5～2.5）；小＝細密、大＝大筆
//          groups  一群一群 [從幾度, 到幾度, 長度倍數, 濃度 0～1, 多密 0～1, 提亮 0～1]。前額一群最大最密，兩側各一小群，頭側和後腦只留很淡的幾筆
//   馬尾那種不在頭上的片：PANELS 那一項寫 nohalo: 1，strip 寫 band: [[左 u, 右 u, 列, 長, 濃度], …] 指定一小群
//   2. 顏色組的 hi：[2] 提亮的顏色、[3] 最亮的那幾筆；其他筆是 mid 和 hi[2] 混出來的
//   3. PANELS 都排好以後、export hairChains 之前叫一次 halo(PANELS)。筆觸照角度排，跨片接得起來；r0 開頭的片（髮尾、底層）和 set 是 inner／dark 的不畫
// strip 的 wash [[u, 髮根色, 中段色, 髮尾色], …]：整片的底色改成照橫向位置漸變，相鄰兩片在共用的邊給一樣的顏色就看不出接縫；edge 只改這一片的邊緣明暗
const RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const H1 = (i, k = 0) => { const v = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return v - Math.floor(v) } // 照編號固定的亂數
export const cutUp = (a, z, W) => { const s = W.reduce((q, w) => q + w, 0); let c = a; return W.map(w => { const e = c + (z - a) * w / s, r = [c, e]; c = e; return r }) } // 照比例切成幾段
// HB：貼圖裡放頭髮的那塊 { x, y 從布料圖的下緣開始, w, h, rows 幾排, H 整張圖加高到多少 }；SETS：顏色組；gvRows：列→貼圖直向位置（可不給）；hiRow：角度→高光在哪一列（可不給）
// 瀏海貼著額頭：骨頭只帶 k 成，其餘跟著頭走。跑動時頭往前衝，瀏海往後甩太多會整片陷進額頭看不見
export const nearHead = (S, k = .2) => { const o = { head: 1 - k }; for (const [n, w] of S) o[n] = (o[n] || 0) + w * k; return Object.entries(o) }
export function hairKit({ HB, SETS, gvRows, hiRow, glow }) {
const gv = table(gvRows || [[50, 0], [60, .09], [80, .27], [100, .43], [120, .55], [160, .66], [240, .8], [440, 1]]), PADX = 4
const fitPaint = b => { const K = HB.y / HB.H; for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * K }
const STRIPS = [], strip = (w, o) => { STRIPS.push({ w, ...o }); return STRIPS.length - 1 }
let packed = false; const pack = () => { if (packed) return; packed = true; let x = 0, row = 0; for (const s of STRIPS) { if (x + s.w > HB.w) { x = 0; row++ } if (row >= HB.rows) throw Error('頭髮貼圖放不下'); s.x = x; s.y = HB.y + row * HB.h / HB.rows; x += s.w } }
const uvAt = (k, u, r) => { const s = STRIPS[k], H = HB.h / HB.rows; return [(s.x + PADX + clamp((u + 1) / 2) * (s.w - PADX * 2)) / HB.w, 1 - (s.y + 3 + gv(r)[0] * (H - 6)) / HB.H] }

// ---- 一片髮束。at(x, r)：x 從 -1（左）到 1（右），回傳 { p, n }。rs＝從哪一列開始分開，fingers＝[寬的比例, 髮尾列, 往旁邊偏多少]
const TOP = range(3.5, 74, 4.7).map(d => 51.5 + 43.5 * (1 - Math.cos(d * RAD)))
function panel(b, { at, fingers, rs, r0 = 0, tile, back, skin, lift = 0, bulge = 1, th = 1.6, over = .05, nX = 8, n1, n2, blunt = 0, line = 1, sharp = .85, pw = 1.55, vb, ib = 88 }) {
  const sum = fingers.reduce((q, f) => q + f[0], 0), cols = []; let acc = 0
  fingers.forEach((f, k) => { const m = Math.max(2, Math.round(nX * f[0] / sum)), c = (acc + f[0] / 2) / sum * 2 - 1, h = f[0] / sum; for (let j = 0; j <= m; j++) cols.push({ x: (acc + f[0] * j / m) / sum * 2 - 1, k, c, h, tip: f[1], dx: f[2] || 0, sl: f[3] || 0, bl: f[4] ?? blunt, l: j / m * 2 - 1 }); acc += f[0] })
  const start = r0 ? range(r0, Math.min(rs, 83), 5) : TOP.filter(r => r < rs - 2), last = start[start.length - 1], up = [...start, ...range(1, n1, 1).map(i => lerp(last, rs, i / n1))], M = up.length - 1 + n2
  const cell = (q, i) => { const t = i < up.length ? 0 : (i - up.length + 1) / n2, r = t ? lerp(rs, q.tip + q.sl * q.l * t, t) : up[i], K = blunt ? 1 - q.bl * t ** (q.bl > .5 ? 1.6 : 3.2) : .012 + .988 * (1 - t ** pw) ** sharp, o = 1 + over * smooth(rs, rs - 30, r)
    const x = (q.c + (q.x - q.c) * K) * o + q.dx * t ** 1.8, open = smooth(0, .35, t), lx = lerp(q.x, q.l, open), ramp = smooth(53, 72, r), full = 1 - Math.abs(lx) ** 2.6
    return { x, r, t, K, h: ramp * (lift + bulge * lerp(1, blunt ? 1 : Math.sqrt(q.h) * K ** .5, open) * full - .55 * Math.abs(lx) ** 6), full } }
  const F = [], B = [], iB = up.findIndex(r => r >= ib), put = (s, c, q, i, inner) => { const { p, n } = at(c.x, c.r, c.t, q), d = c.h - (inner ? (th * c.K ** .6 * (.35 + .65 * c.full)) * smooth(ib - 4, ib + 12, c.r) + .12 : 0), z = p.map((v, k) => v + n[k] * d), e = Math.sign(q.l) * Math.abs(q.l) ** 3 * .6, id = b.vert(z, 'paint', [c.r, -3, inner ? 0 : line * smooth(51, 56, c.r) * lerp(.75, 1, smooth(60, 90, c.r)) * lerp(1, blunt ? .45 : .05, c.t ** (blunt ? 1 : 2.2))], uvAt(s, q.x, inner ? vb ? 108 : lerp(150, 430, i / M) : c.r), skin(c.x, c.r)); const s0 = at(c.x + .02, c.r, c.t, q).p, sx = unit(s0.map((v, k) => v - p[k])); b.n.splice(id * 3, 3, ...unit(n.map((v, k) => (inner ? -v : v) + sx[k] * e))); return id }
  for (let i = 0; i <= M; i++) { const C = cols.map(q => cell(q, i)); F.push(C.map((c, j) => put(tile, c, cols[j], i, false))); B.push(i >= iB ? C.map((c, j) => put(back ?? tile, c, cols[j], i, true)) : null) }
  // 左右方向（面朝外）由第一格決定
  const V = i => b.p.slice(i * 3, i * 3 + 3), sub = (a, c) => a.map((v, k) => v - c[k]); const im = Math.min(up.length - 1, 6), e1 = sub(V(F[im][1]), V(F[im][0])), e2 = sub(V(F[im + 1][0]), V(F[im][0])), nn = at(cols[0].x, up[im]).n, f = cross(e1, e2), flip = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0
  const T = (a, c, d) => flip ? b.ix.push(a, d, c) : b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) } // a c／d e：上排左右、下排左右
  // 側牆自己一份內緣頂點，貼圖沿用外面那塊；不然牆會橫跨兩塊貼圖，露出一條別的顏色
  const W = {}, G = (i, j) => W[i + '_' + j] ??= (() => { const { x, r } = cell(cols[j], i), o = B[i][j], id = b.vert(V(o), 'paint', [r, -3, 0], uvAt(tile, cols[j].x * .98, r), skin(x, r)); b.n.splice(id * 3, 3, ...b.n.slice(F[i][j] * 3, F[i][j] * 3 + 3)); return id })()
  for (let i = 0; i < M; i++) for (let j = 0; j + 1 < cols.length; j++) { if (cols[j].k !== cols[j + 1].k) continue
    Q(F[i][j], F[i][j + 1], F[i + 1][j], F[i + 1][j + 1]); if (!B[i]) continue; Q(B[i][j + 1], B[i][j], B[i + 1][j + 1], B[i + 1][j])
    const cut = i >= up.length - 1, L = j === 0 || cut && cols[j - 1].k !== cols[j].k, R = j + 2 === cols.length || cut && cols[j + 2].k !== cols[j + 1].k
    if (L) Q(G(i, j), F[i][j], G(i + 1, j), F[i + 1][j]); if (R) Q(F[i][j + 1], G(i, j + 1), F[i + 1][j + 1], G(i + 1, j + 1)); if (i === M - 1) Q(F[M][j], F[M][j + 1], G(M, j), G(M, j + 1)) }
}
// 亮帶：角度→在哪一列（hiRow）。每一片取 13 個點，找出那一圈落在這一片的第幾列；離太遠（被壓在下面、或在髮尾）就不畫
const halo = PANELS => { for (const o of PANELS) { const s = STRIPS[o.tile]; if (o.r0 || o.nohalo || s.set === 'inner' || s.set === 'dark' || s.halo) continue; const L = [], G = { tip: o.fingers[0][1], dx: 0, h: 1, c: 0, l: 0, k: 0 }; for (let i = 0; i <= 12; i++) { const x = i / 6 - 1; let lo = 54, hi = 104, A = 0; const f = r => { const p = o.at(x * .999, r, 0, G).p; A = Math.atan2(p[0], p[2] + 4) / RAD; return (Y(0) - p[1]) - hiRow(A) }; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; f(m) < 0 ? lo = m : hi = m } if (L.length && Math.abs(A - L[i - 1][2]) > 180) A += A < 0 ? 360 : -360; L.push([i / 12, (lo + hi) / 2, A]) } s.halo = L } }
const mixc = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')
// 這一片上有哪幾筆：{ u, w 半寬（u）, r0, r1, a 濃度, c 顏色 }
const strokesOf = s => { const C = SETS[s.pal || (s.set === 'inner' ? 'inner' : 'hair')], out = []; if (!C.hi) return out; const base = C.glowBase || C.mid, tone = k => k > .97 ? C.hi[3] : k > .8 ? mixc(C.hi[2], C.hi[3], (k - .8) / .3) : mixc(base, C.hi[2], k / .8)
  if (s.halo && glow) { const L = s.halo, ang = i => (L[i][2] + 540) % 360 - 180, st = glow.step ?? 2.4
    for (const [a0, a1, hh, al, den = 1, li = .7] of glow.groups) for (const turn of [0, 360, -360]) for (let i = 0; i < 12; i++) { let A = L[i][2], B = L[i + 1][2]; const m = Math.round((A + B) / 720) * 360; A += turn - m; B += turn - m; const d = B - A; if (Math.abs(d) < .05 || Math.abs(d) > 90) continue
      for (let j = Math.ceil(Math.min(A, B) / st) - 1; j <= Math.max(A, B) / st + 1; j++) { const id = ((j * st + 720) % 360) / st | 0, a = (j + .5 + .6 * (H1(id, 1) - .5)) * st, f = (a - A) / d; if (f < 0 || f >= 1 || a < a0 || a > a1) continue; const t = (a - a0) / (a1 - a0), env = Math.sin(Math.PI * clamp(t)) ** .7, r = lerp(L[i][1], L[i + 1][1], f) + glow.h * .16 * (H1(id >> 1, 15) - .5); if (r < 57 || r > 102 || H1(id, 2) > den * lerp(.72, 1, env)) continue
        const len = glow.h * hh * lerp(.4, 1, env) * lerp(.42, 1.15, .55 * H1(id >> 2, 13) + .45 * H1(id, 3)), up = lerp(.46, .68, .5 * H1(id >> 2, 14) + .5 * H1(id, 4)), w = st * lerp(.2, .95, H1(id, 5) ** 1.7) * lerp(.7, 1, env) / 12 / Math.abs(d); out.push({ u: (i + f) / 12, w, r0: r - len * up, r1: r + len * (1 - up), a: al * lerp(.55, 1, H1(id, 6)) * lerp(.55, 1, env), c: tone(clamp(li + .26 * (env - .7) + .3 * (H1(id, 7) - .5))) }) } } }
  for (const [u0, u1, r, h, al] of s.band || []) { const n = Math.max(3, Math.round((u1 - u0) * s.w / 13)); for (let j = 0; j < n; j++) { const e = s.seed * 31 + j, t = (j + .5 + .6 * (H1(e, 1) - .5)) / n, env = Math.sin(Math.PI * t) ** .7, len = h * lerp(.45, 1, env) * lerp(.55, 1.2, H1(e, 3)); if (H1(e, 2) > .86) continue; out.push({ u: lerp(u0, u1, t), w: (u1 - u0) / n * lerp(.32, .72, H1(e, 5)), r0: r - len * .6, r1: r + len * .4, a: al * lerp(.5, .95, H1(e, 6)), c: tone(clamp(.5 + .35 * env * H1(e, 7))) }) } }
  return out }
// 一筆的外形：v 0 上端～1 下端，回傳寬度 0～1；上半慢慢變寬，下面收成尖
const nib = v => v < .62 ? Math.sin(Math.PI / 2 * clamp(v / .62)) ** 1.35 : (1 - ((v - .62) / .38) ** 1.75)
function paintHair(x) {
  pack(); const H = HB.h / HB.rows, rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`
  for (const s of STRIPS) { let q = (s.seed + 3) * 7919 % 2147483647; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, C = SETS[s.pal || (s.set === 'inner' ? 'inner' : 'hair')], U = u => s.x + PADX + u * (s.w - PADX * 2), V = r => s.y + 3 + gv(r)[0] * (H - 6), W = s.w
    x.save(); x.beginPath(); x.rect(s.x, s.y, s.w, H); x.clip()
    if (s.set === 'dark') { x.fillStyle = C.shell || C.dark; x.fillRect(s.x, s.y, s.w, H); x.restore(); continue }
    const g = x.createLinearGradient(0, s.y, 0, s.y + H); for (const [r, k] of C.ramp || [[50, 'top'], [66, 'top'], [84, 'mid'], [106, 'mid'], [150, 'low'], [290, 'low'], [440, 'tip']]) g.addColorStop(gv(r)[0], C[k] || k); x.fillStyle = g; x.fillRect(s.x, s.y, s.w, H)
    if (s.wash) { const T = s.wash, n = 64; for (let i = 0; i < n; i++) { const u = (i + .5) / n; let k = 0; while (k < T.length - 2 && T[k + 1][0] < u) k++; const t = clamp((u - T[k][0]) / (T[k + 1][0] - T[k][0])), f = x.createLinearGradient(0, V(50), 0, V(135)); [0, .42, 1].forEach((q, m) => f.addColorStop(q, mixc(T[k][m + 1], T[k + 1][m + 1], t))); x.fillStyle = f; x.fillRect(s.x + i * W / n - .5, s.y, W / n + 1, H) } }
    // 一筆：兩端尖、中間粗，順著髮流往下
    const pen = (u0, u1, r0, r1, w, c, a, blur = 0, peak = .5) => { const L = [], R = [], n = 30; for (let i = 0; i <= n; i++) { const t = i / n, h = w / 2 * (t < peak ? (t / peak) ** .8 : 1 - ((t - peak) / (1 - peak)) ** 2), X = U(lerp(u0, u1, t * t * (3 - 2 * t))), y = V(lerp(r0, r1, t)); L.push([X - h, y]); R.push([X + h, y]) } x.fillStyle = rgba(c, a); x.filter = blur ? `blur(${blur}px)` : 'none'; x.beginPath(); for (const p of [...L, ...R.reverse()]) x.lineTo(...p); x.fill(); x.filter = 'none' }
    // 大塊柔的明暗：束的中間亮、兩側暗；頭頂中心收掉，不然會變成放射狀的直條
    { const f = s.edge ?? C.edge ?? 1, e = x.createLinearGradient(U(0), 0, U(1), 0); for (const [t, c, a] of [[0, 'dark', .62], [.14, 'dark', .16], [.36, 'lite', .2], [.6, 'lite', .16], [.86, 'dark', .16], [1, 'dark', .62]]) e.addColorStop(t, rgba(C[c], a * f)); for (const [a, r0, r1] of [[.2, 50, 56], [.4, 56, 62], [.7, 62, 68], [1, 68, 460]]) { x.globalAlpha = a; x.fillStyle = e; x.fillRect(s.x, V(r0), s.w, (r1 > 440 ? s.y + H : V(r1)) - V(r0)) } x.globalAlpha = 1 }
    // 一道很寬、很淡的亮，讓大片不會平
    if (W > 120) { const u = .36 + .22 * rnd(); pen(u, u + .06 * (rnd() - .5), ...(s.span || C.span || [70, 142]), W * .3, C.lite, .3, 10) }
    // 斜斜的漸層、由上往下（或由下往上）壓暗、收攏處的柔縫
    if (s.grad) { const [u, c, r] = s.grad, f = x.createLinearGradient(U(u), V(50), U(.5), V(r)); f.addColorStop(0, rgba(c, .95)); f.addColorStop(1, rgba(c, 0)); x.fillStyle = f; x.fillRect(s.x, s.y, s.w, H) }
    for (const [r0, r1, k] of s.deep || []) { const up = r0 > r1, f = x.createLinearGradient(0, V(Math.min(r0, r1)), 0, V(Math.max(r0, r1))), G = C.deep || C.dark; f.addColorStop(up ? 1 : 0, rgba(G, 0)); f.addColorStop(up ? 0 : 1, rgba(G, k)); x.fillStyle = f; if (up) x.fillRect(s.x, s.y, s.w, V(r0) - s.y); else x.fillRect(s.x, V(r0), s.w, H) }
    for (const [u, r0, r1, w, du = 0, a = .55] of s.crease || []) pen(u, u + du, r0, r1, w, C.line, a, 1.2, .55)
    if (s.cast) { const [a, z, k = 3] = s.cast; x.save(); x.filter = 'blur(5px)'; x.fillStyle = rgba(C.dark, .62); x.beginPath(); x.moveTo(s.x - 9, V(a) - 20); x.lineTo(s.x + s.w + 9, V(a) - 20); for (let i = k * 10; i >= 0; i--) { const t = i / (k * 10), f = t * k; x.lineTo(U(t * 1.1 - .05), V(z - 6 * (1 - Math.abs(Math.sin(Math.PI * f))))) } x.fill(); x.restore() }
    for (const [u, w] of !s.under ? [] : Array.isArray(s.under[0]) ? s.under : [s.under]) { const f = x.createLinearGradient(U(u), 0, U(u ? 1 - w : w), 0); f.addColorStop(0, rgba(C.dark, .9)); f.addColorStop(.35, rgba(C.dark, .6)); f.addColorStop(1, rgba(C.dark, 0)); x.fillStyle = f; x.fillRect(s.x, s.y, s.w, H) }
    // 片和片之間的縫：一道就好，兩端收尖
    for (const [u, w] of [[.012, 7], [.988, 5]]) pen(u, u, ...(s.span || C.span || [58, 150]), w * (s.seam ?? C.seam ?? 1), C.line, s.set === 'inner' ? .4 : .7, 1, .45)
    // 高光：先一層很淡的暈，再一筆一筆
    { const S = strokesOf(s); for (const pass of [0, 1]) { x.filter = pass ? 'blur(.5px)' : 'blur(5px)'; for (const k of S) { const L = [], Q = [], n = 16, g = pass ? 1 : 2.2, top = V(k.r0), bot = V(k.r1); for (let i = 0; i <= n; i++) { const v = i / n, h = k.w * nib(v) * g, y = lerp(top, bot, v); L.push([U(k.u - h), y]); Q.push([U(k.u + h), y]) }
      const f = x.createLinearGradient(0, top, 0, bot); for (const [q, a] of [[0, 0], [.2, .3], [.5, .85], [.72, 1], [1, .95]]) f.addColorStop(q, rgba(k.c, a * k.a * (pass ? 1 : .34))); x.fillStyle = f; x.beginPath(); for (const p of [...L, ...Q.reverse()]) x.lineTo(...p); x.fill() } } x.filter = 'none' }
    // 瀏海往下透出膚色
    if (s.set === 'fringe') { const f = x.createLinearGradient(0, V(s.tip - 17), 0, V(s.tip + 1)); for (const [t, c] of C.fade || []) f.addColorStop(t, c); x.fillStyle = f; x.fillRect(s.x, V(s.tip - 17), s.w, H) }
    x.restore() }
}

  return { HB, strip, halo, pack, uvAt, panel, paintHair, fitPaint, STRIPS, strokesOf }
}
// 沿著一條線做的髮束，給往外翹、垂下來的用。Q：[[x, 列, z], …] 由髮根到髮尾；W：每一點的半寬；v0～v1：貼圖用哪一段列；hub：從哪裡往外算是朝外；可以給函數（0 髮根～1 髮尾），髮根貼著頭側、髮尾再轉向正面，才不會像插上去的
export function lockAt(Y, Q, W, v0, v1, hub0 = [0, 0, -4]) {
  const m = Q.length - 1, cr = (A, t) => { const f = clamp(t) * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, g = j => A[clamp(j, 0, m)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = (a, b, c, d) => .5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q ** 3); return Array.isArray(b) ? b.map((_, k) => h(a[k], b[k], c[k], d[k])) : h(a, b, c, d) }
  const C = t => { const [x, r, z] = cr(Q, t), e = t > 1 ? t - 1 : 0; return [x, Y(r) - e * 3, z] }
  return (x, v) => { const s = clamp((v - v0) / (v1 - v0)), a = C(Math.max(0, s - .02)), b = C(Math.min(1, s + .02)), T = unit(b.map((q, k) => q - a[k])), c = C(s), hub = typeof hub0 === 'function' ? hub0(s) : hub0, o = unit([c[0] - hub[0], (hub[1] ? c[1] - hub[1] : 0) + 6, c[2] - hub[2]]), side = unit(cross(T, o)), n = unit(cross(side, T)), w = Math.max(.02, cr(W, s)); return { p: c.map((q, k) => q + side[k] * x * w), n, s } }
}
