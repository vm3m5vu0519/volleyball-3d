import { table, range, lerp, clamp, smooth } from './geo.js'
// 大片髮束的共用工具（2026-12-28，從澪的新頭髮抽出來）。每個角色複製到自己的 src/，內容不要改；用法看 git 紀錄（2026-12-31 停用）
// 做法：整頂一個光滑的外形，切成大片；相鄰兩片上半段共用同一條邊、下半段才分開收尖；髮縫、漸層、高光畫在貼圖上
const RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const H1 = (i, k = 0) => { const v = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return v - Math.floor(v) } // 照編號固定的亂數
export const cutUp = (a, z, W) => { const s = W.reduce((q, w) => q + w, 0); let c = a; return W.map(w => { const e = c + (z - a) * w / s, r = [c, e]; c = e; return r }) } // 照比例切成幾段
// HB：貼圖裡放頭髮的那塊 { x, y 從布料圖的下緣開始, w, h, rows 幾排, H 整張圖加高到多少 }；SETS：顏色組；gvRows：列→貼圖直向位置（可不給）；hiRow：角度→高光在哪一列（可不給）
export function hairKit({ HB, SETS, gvRows, hiRow }) {
const gv = table(gvRows || [[50, 0], [60, .09], [80, .27], [100, .43], [120, .55], [160, .66], [240, .8], [440, 1]]), PADX = 4
const fitPaint = b => { const K = HB.y / HB.H; for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * K }
const STRIPS = [], strip = (w, o) => { STRIPS.push({ w, ...o }); return STRIPS.length - 1 }
let packed = false; const pack = () => { if (packed) return; packed = true; let x = 0, row = 0; for (const s of STRIPS) { if (x + s.w > HB.w) { x = 0; row++ } if (row >= HB.rows) throw Error('頭髮貼圖放不下'); s.x = x; s.y = HB.y + row * HB.h / HB.rows; x += s.w } }
const uvAt = (k, u, r) => { const s = STRIPS[k], H = HB.h / HB.rows; return [(s.x + PADX + clamp((u + 1) / 2) * (s.w - PADX * 2)) / HB.w, 1 - (s.y + 3 + gv(r)[0] * (H - 6)) / HB.H] }

// ---- 一片髮束。at(x, r)：x 從 -1（左）到 1（右），回傳 { p, n }。rs＝從哪一列開始分開，fingers＝[寬的比例, 髮尾列, 往旁邊偏多少]
const TOP = range(3.5, 74, 4.7).map(d => 51.5 + 43.5 * (1 - Math.cos(d * RAD)))
function panel(b, { at, fingers, rs, r0 = 0, tile, back, skin, lift = 0, bulge = 1, th = 1.6, over = .05, nX = 8, n1, n2, blunt = 0, line = 1, sharp = .85, vb }) {
  const sum = fingers.reduce((q, f) => q + f[0], 0), cols = []; let acc = 0
  fingers.forEach((f, k) => { const m = Math.max(2, Math.round(nX * f[0] / sum)), c = (acc + f[0] / 2) / sum * 2 - 1, h = f[0] / sum; for (let j = 0; j <= m; j++) cols.push({ x: (acc + f[0] * j / m) / sum * 2 - 1, k, c, h, tip: f[1], dx: f[2] || 0, sl: f[3] || 0, bl: f[4] ?? blunt, l: j / m * 2 - 1 }); acc += f[0] })
  const start = r0 ? range(r0, Math.min(rs, 83), 5) : TOP.filter(r => r < rs - 2), last = start[start.length - 1], up = [...start, ...range(1, n1, 1).map(i => lerp(last, rs, i / n1))], M = up.length - 1 + n2
  const cell = (q, i) => { const t = i < up.length ? 0 : (i - up.length + 1) / n2, r = t ? lerp(rs, q.tip + q.sl * q.l * t, t) : up[i], K = blunt ? 1 - q.bl * t ** (q.bl > .5 ? 1.6 : 3.2) : .012 + .988 * (1 - t ** 1.55) ** sharp, o = 1 + over * smooth(rs, rs - 30, r)
    const x = (q.c + (q.x - q.c) * K) * o + q.dx * t ** 1.8, open = smooth(0, .35, t), lx = lerp(q.x, q.l, open), ramp = smooth(53, 72, r), full = 1 - Math.abs(lx) ** 2.6
    return { x, r, t, K, h: ramp * (lift + bulge * lerp(1, blunt ? 1 : Math.sqrt(q.h) * K ** .5, open) * full - .55 * Math.abs(lx) ** 6), full } }
  const F = [], B = [], iB = up.findIndex(r => r >= 88), put = (s, c, q, i, inner) => { const { p, n } = at(c.x, c.r), d = c.h - (inner ? (th * c.K ** .6 * (.35 + .65 * c.full)) * smooth(84, 100, c.r) + .12 : 0), z = p.map((v, k) => v + n[k] * d), e = Math.sign(q.l) * Math.abs(q.l) ** 3 * .6, id = b.vert(z, 'paint', [c.r, -3, inner ? 0 : line * lerp(.75, 1, smooth(60, 90, c.r)) * lerp(1, .45, c.t)], uvAt(s, q.x, inner ? vb ? 108 : lerp(150, 430, i / M) : c.r), skin(c.x, c.r)); const s0 = at(c.x + .02, c.r).p, sx = unit(s0.map((v, k) => v - p[k])); b.n.splice(id * 3, 3, ...unit(n.map((v, k) => (inner ? -v : v) + sx[k] * e))); return id }
  for (let i = 0; i <= M; i++) { const C = cols.map(q => cell(q, i)); F.push(C.map((c, j) => put(tile, c, cols[j], i, false))); B.push(i >= iB ? C.map((c, j) => put(back ?? tile, c, cols[j], i, true)) : null) }
  // 左右方向（面朝外）由第一格決定
  const V = i => b.p.slice(i * 3, i * 3 + 3), sub = (a, c) => a.map((v, k) => v - c[k]); const im = Math.min(up.length - 1, 6), e1 = sub(V(F[im][1]), V(F[im][0])), e2 = sub(V(F[im + 1][0]), V(F[im][0])), nn = at(cols[0].x, up[im]).n, f = cross(e1, e2), flip = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0
  const T = (a, c, d) => flip ? b.ix.push(a, d, c) : b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) } // a c／d e：上排左右、下排左右
  for (let i = 0; i < M; i++) for (let j = 0; j + 1 < cols.length; j++) { if (cols[j].k !== cols[j + 1].k) continue
    Q(F[i][j], F[i][j + 1], F[i + 1][j], F[i + 1][j + 1]); if (!B[i]) continue; Q(B[i][j + 1], B[i][j], B[i + 1][j + 1], B[i + 1][j])
    const cut = i >= up.length - 1, L = j === 0 || cut && cols[j - 1].k !== cols[j].k, R = j + 2 === cols.length || cut && cols[j + 2].k !== cols[j + 1].k
    if (L) Q(B[i][j], F[i][j], B[i + 1][j], F[i + 1][j]); if (R) Q(F[i][j + 1], B[i][j + 1], F[i + 1][j + 1], B[i + 1][j + 1]); if (i === M - 1) Q(F[M][j], F[M][j + 1], B[M][j], B[M][j + 1]) }
}
function paintHair(x) {
  pack(); const H = HB.h / HB.rows, rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`
  for (const s of STRIPS) { let q = (s.seed + 3) * 7919 % 2147483647; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, C = SETS[s.pal || (s.set === 'inner' ? 'inner' : 'hair')], U = u => s.x + PADX + u * (s.w - PADX * 2), V = r => s.y + 3 + gv(r)[0] * (H - 6), W = s.w
    x.save(); x.beginPath(); x.rect(s.x, s.y, s.w, H); x.clip(); const g = x.createLinearGradient(0, s.y, 0, s.y + H), st = (r, c) => g.addColorStop(gv(r)[0], c)
    if (s.set === 'inner') { for (const [r, k] of C.ramp || [[50, 'top'], [146, 'top'], [178, 'mid'], [300, 'low'], [440, 'tip']]) st(r, C[k] || k) } else { for (const [r, k] of C.ramp || [[50, 'top'], [66, 'top'], [84, 'mid'], [106, 'mid'], [150, 'low'], [290, 'low'], [440, 'tip']]) st(r, C[k] || k) } x.fillStyle = g; x.fillRect(s.x, s.y, s.w, H)
    // 一筆：兩端尖、中間粗，順著髮流往下
    const pen = (u0, u1, r0, r1, w, c, a, blur = 0, peak = .5) => { const L = [], R = [], n = 30; for (let i = 0; i <= n; i++) { const t = i / n, h = w / 2 * (t < peak ? (t / peak) ** .8 : 1 - ((t - peak) / (1 - peak)) ** 2), X = U(lerp(u0, u1, t * t * (3 - 2 * t))), y = V(lerp(r0, r1, t)); L.push([X - h, y]); R.push([X + h, y]) } x.fillStyle = rgba(c, a); x.filter = blur ? `blur(${blur}px)` : 'none'; x.beginPath(); for (const p of [...L, ...R.reverse()]) x.lineTo(...p); x.fill(); x.filter = 'none' }
    // 大塊柔的明暗：束的中間亮、兩側暗
    if (s.set !== 'dark') { const f = s.set === 'back' ? .5 : 1, e = x.createLinearGradient(U(0), 0, U(1), 0); e.addColorStop(0, rgba(C.dark, .7 * f)); e.addColorStop(.16, rgba(C.dark, .12 * f)); e.addColorStop(.4, rgba(C.lite, .15 * f)); e.addColorStop(.62, rgba(C.lite, .1 * f)); e.addColorStop(.86, rgba(C.dark, .16 * f)); e.addColorStop(1, rgba(C.dark, .75 * f)); x.save(); for (const [a, r0, r1] of [[.25, 50, 56], [.5, 56, 62], [.75, 62, 68], [1, 68, 460]]) { x.globalAlpha = a; x.fillStyle = e; x.fillRect(s.x, V(r0), s.w, (r1 > 440 ? s.y + H : V(r1)) - V(r0)) } x.restore() }
    if (s.set === 'dark') { x.fillStyle = C.shell || C.dark; x.fillRect(s.x, s.y, s.w, H); x.restore(); continue }
    const long = s.set !== 'fringe' && s.set !== 'side', soft = s.set === 'back' ? .55 : 1, end = long ? 430 : 126
    for (let i = 0; i < 3; i++) { const u = .15 + .7 * rnd(); pen(u, u + .1 * (rnd() - .5), 66 + 20 * rnd(), lerp(110, end, .4 + .6 * rnd()), W * (.1 + .1 * rnd()), i % 2 ? C.dark : C.lite, (i % 2 ? .38 : .24) * soft, 6) }
    // 髮縫：少、細、有長有短
    // 耳後、頸後大面積壓暗，頭才是圓的
    if (s.a0 != null) { const d = Math.abs(((s.a0 + s.a1) / 2 + 540) % 360 - 180), k = .8 * smooth(60, 100, d); if (k > 0) { const f = x.createLinearGradient(0, V(92), 0, V(190)); f.addColorStop(0, rgba(C.dark, 0)); f.addColorStop(.42, rgba(C.dark, k)); f.addColorStop(.7, rgba(C.dark, k * .75)); f.addColorStop(1, rgba(C.dark, k * .2)); x.fillStyle = f; x.fillRect(s.x, V(92), s.w, H) } }
    const nl = s.set === 'fringe' ? 2 : s.set === 'back' ? 2 : 2; for (let i = 0; i < nl; i++) { const u = (i + .3 + .5 * rnd()) / nl, a = 58 + 26 * rnd(); pen(u, u + .05 * (rnd() - .5), a, Math.min(end + 10, a + (long ? 120 + 220 * rnd() : 30 + 34 * rnd())), 2.2 + 2.4 * rnd(), C.line, .85) } for (let i = 0; i < 2; i++) { const u = .15 + .7 * rnd(), a = 88 + 60 * rnd(); pen(u, u + .03, a, a + (long ? 160 : 24), 1.6, C.lite, .45 * soft) }
    // 片和片之間的縫：由細到粗再收
    if (s.set !== 'inner') for (const [u, w] of [[.012, 7], [.988, 5]]) pen(u, u, 56, long ? 330 : 130, w * lerp(1, soft, .7), C.line, .95, 0, .45); else pen(.01, .01, 90, 430, 4, C.line, .45)
    // 高光：整顆頭共用一條弧，每片只畫自己那一段；上下緣各有幾根尖
    if (s.a0 != null) { const hi = C.hi, mid = hiRow || (a => { const d = Math.abs(((a + 540) % 360) - 180); return d < 95 ? 85 - 8.5 * smooth(0, 75, d) : 77 + 2 * smooth(95, 180, d) }), front = d => smooth(98, 60, Math.abs(((d + 540) % 360) - 180)), am = (s.a0 + s.a1) / 2, k = lerp(.62, 1, front(am)), up = [], dn = [], n = 90, m = Math.max(4, Math.round(W / 26)), spk = Array.from({ length: m }, (_, i) => [(i + .2 + .6 * rnd()) / m, .1 + .75 * rnd() ** 1.6, .035 + .05 * rnd()]), sp = (t, f) => spk.reduce((z, [c, l, w], i) => Math.max(z, l * Math.max(0, 1 - Math.abs(t - ((c + i * f) % 1)) / w)), 0)
      const h = (s.set === 'fringe' ? 4.4 : 3.8) * k * lerp(.45, 1.3, rnd()) * lerp(.7, 1, front(am)), segs = (() => { const w = 1 - .45 * (1 - front(am)), c = .5 + .1 * (rnd() - .5); if (front(am) < .3 && rnd() < .45) return []; if (W < 130 || rnd() < .65) return [[c - .49 * w, c + .49 * w, 1.6 * (rnd() - .5)]]; const g = .42 + .16 * rnd(); return [[.05 + .2 * (1 - w), g - .03, 1.4 * (rnd() - .5)], [g + .04, .95 - .2 * (1 - w), 1.4 * (rnd() - .5)]] })(); for (let i = 0; i <= n; i++) { const t = i / n, an = lerp(s.a0, s.a1, t), sg = segs.find(q => t >= q[0] && t <= q[1]), q = sg ? Math.sin(Math.PI * (t - sg[0]) / (sg[1] - sg[0])) : 0, e = lerp(.6, 1, front(an)) * Math.min(1, q * 1.7) ** .7, y = mid(an) + (sg ? sg[2] : 0); up.push([U(t), V(y - e * h * (.42 + .28 * sp(t, .37)))]); dn.push([U(t), V(y + e * h * (.22 + .95 * sp(t, 0)))]) }
      const shape = () => { x.beginPath(); for (const p of up) x.lineTo(...p); for (const p of [...dn].reverse()) x.lineTo(...p); x.closePath() }, ym = mid(am); x.filter = 'blur(9px)'; x.fillStyle = rgba(hi[0], .6 * k); shape(); x.fill(); x.lineWidth = 14; x.strokeStyle = rgba(hi[0], .3 * k); x.stroke(); x.filter = 'none'
      const f = x.createLinearGradient(0, V(ym - h * 1.5), 0, V(ym + h * 1.8)); f.addColorStop(0, rgba(hi[1], .25 * k)); f.addColorStop(.3, rgba(hi[2], .9 * k)); f.addColorStop(.6, rgba(hi[3], k)); f.addColorStop(.8, rgba(hi[4], k)); f.addColorStop(1, rgba(hi[1], k)); x.fillStyle = f; shape(); x.fill()
      // 髮絲把高光切成幾段
      for (let i = 0; i < 4; i++) { const u = .1 + .8 * rnd(); pen(u, u + .01, ym - 9 + 3 * rnd(), ym + 7 + 5 * rnd(), 1.4 + 2.6 * rnd() ** 2, C.mid, .95) }
      // 腰附近的第二道，淡一點、只有幾片有
      if (s.set === 'back' && s.seed % 3 !== 1) for (let i = 0; i < 4; i++) { const u = .2 + .5 * rnd(); pen(u, u, 262 + 14 * rnd(), 300 + 26 * rnd(), 5 + 5 * rnd(), hi[1], .75, .6) } }
    // 瀏海往下透出膚色
    if (s.set === 'fringe') { const f = x.createLinearGradient(0, V(s.tip - 17), 0, V(s.tip + 1)); for (const [t, c] of C.fade || []) f.addColorStop(t, c); x.fillStyle = f; x.fillRect(s.x, V(s.tip - 17), s.w, H) }
    x.restore() }
}

  return { HB, strip, pack, uvAt, panel, paintHair, fitPaint, STRIPS }
}
