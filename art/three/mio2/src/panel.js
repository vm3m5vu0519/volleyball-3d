import { table, range, lerp, clamp, smooth, Y } from './geo.js'
// 大塊柔和的明暗（strip 上寫了才有，不寫跟原本一樣）：照整顆頭的角度連續上色，跨過相鄰兩片也接得起來
//   zone: true 大面深淺，hairKit 的 zone(角度) 給 -1（暗）～1（亮）；tone [[u, 從哪列, 到哪列, 佔片寬多少, 正亮負暗], …] 寬的髮束明暗
//   calm 片與片交界的壓暗乘多少；seam 片縫畫到哪一列
//   nape: 0 不要耳後那道橫的壓暗；nl 細線幾條；flow [[u, 從哪列, 到哪列, 寬, 濃度], …] 柔的髮流
// 高光（畫法跟光、凪、空、茜、小桃、雪同一份）
//   長相照立繪：一群沿著髮流的直筆觸，上下兩端收尖，長短寬窄都不同，筆和筆之間露出髮色；上緣淡進髮色、下緣清楚；顏色是髮色往亮提，只有正中間幾筆接近白
//   1. hairKit 給兩樣東西：
//        hiRow: 角度 => 列     這群筆觸的中心在哪一列（角度 0＝正前、90＝她的左邊、180＝後面；正面最低、往兩側升，笑臉一樣的弧）
//        glow: { h, step, groups }
//          h       前額正中一筆大約幾列長
//          step    平均幾度一筆（1.5～2.5）；小＝細密、大＝大筆
//          fill    最窄的一筆佔一格的幾成（不寫 .2；要連成一條弧就 .6 左右）；even 長短多齊 0～1（不寫 0）
//          groups  一群一群 [從幾度, 到幾度, 長度倍數, 濃度 0～1, 多密 0～1, 提亮 0～1]。前額一群最大最密，兩側各一小群，頭側和後腦只留很淡的幾筆
//   馬尾那種不在頭上的片：PANELS 那一項寫 nohalo: 1，strip 寫 band: [[左 u, 右 u, 列, 長, 濃度], …] 指定一小群
//   2. 顏色組的 hi：[2] 提亮的顏色、[3] 最亮的那幾筆；其他筆是 mid 和 hi[2] 混出來的
//   3. PANELS 都排好以後、export hairChains 之前叫一次 halo(PANELS)。筆觸照角度排，跨片接得起來；r0 開頭的片（髮尾、底層；瀏海要畫就寫 halo: 1）和 set 是 inner／dark 的不畫
// 大片髮束的共用工具（2026-12-28，從澪的新頭髮抽出來）。每個角色複製到自己的 src/，內容不要改；用法看 git 紀錄（2026-12-31 停用）
// 做法：整頂一個光滑的外形，切成大片；相鄰兩片上半段共用同一條邊、下半段才分開收尖；髮縫、漸層、高光畫在貼圖上
const RAD = Math.PI / 180, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const H1 = (i, k = 0) => { const v = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return v - Math.floor(v) } // 照編號固定的亂數
// 瀏海貼著額頭：骨頭只帶 k 成，其餘跟著頭走。跑動時頭往前衝，瀏海往後甩太多會整片陷進額頭看不見
export const nearHead = (S, k = .2) => { const o = { head: 1 - k }; for (const [n, w] of S) o[n] = (o[n] || 0) + w * k; return Object.entries(o) }
export const cutUp = (a, z, W) => { const s = W.reduce((q, w) => q + w, 0); let c = a; return W.map(w => { const e = c + (z - a) * w / s, r = [c, e]; c = e; return r }) } // 照比例切成幾段
// HB：貼圖裡放頭髮的那塊 { x, y 從布料圖的下緣開始, w, h, rows 幾排, H 整張圖加高到多少 }；SETS：顏色組；gvRows：列→貼圖直向位置（可不給）；hiRow：角度→高光在哪一列（可不給）
export function hairKit({ HB, SETS, gvRows, hiRow, glow, zone }) {
const gv = table(gvRows || [[50, 0], [60, .09], [80, .27], [100, .43], [120, .55], [160, .66], [240, .8], [440, 1]]), PADX = 4
const fitPaint = b => { const K = HB.y / HB.H; for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * K }
const STRIPS = [], strip = (w, o) => { STRIPS.push({ w, ...o }); return STRIPS.length - 1 }
let packed = false; const pack = () => { if (packed) return; packed = true; let x = 0, row = 0; for (const s of STRIPS) { if (x + s.w > HB.w) { x = 0; row++ } if (row >= HB.rows) throw Error('頭髮貼圖放不下'); s.x = x; s.y = HB.y + row * HB.h / HB.rows; x += s.w } }
const uvAt = (k, u, r) => { const s = STRIPS[k], H = HB.h / HB.rows; return [(s.x + PADX + clamp((u + 1) / 2) * (s.w - PADX * 2)) / HB.w, 1 - (s.y + 3 + gv(r)[0] * (H - 6)) / HB.H] }

// ---- 一片髮束。at(x, r)：x 從 -1（左）到 1（右），回傳 { p, n }。rs＝從哪一列開始分開，fingers＝[寬的比例, 髮尾列, 往旁邊偏多少]
const TOP = range(3.5, 74, 4.7).map(d => 51.5 + 43.5 * (1 - Math.cos(d * RAD)))
function panel(b, { at, fingers, rs, r0 = 0, tile, back, skin, lift = 0, bulge = 1, th = 1.6, over = .05, nX = 8, n1, n2, blunt = 0, line = 1, sharp = .85, vb, b0 = 88, gap = .12 }) {
  const sum = fingers.reduce((q, f) => q + f[0], 0), cols = []; let acc = 0
  fingers.forEach((f, k) => { const m = Math.max(2, Math.round(nX * f[0] / sum)), c = (acc + f[0] / 2) / sum * 2 - 1, h = f[0] / sum; for (let j = 0; j <= m; j++) cols.push({ x: (acc + f[0] * j / m) / sum * 2 - 1, k, c, h, tip: f[1], dx: f[2] || 0, sl: f[3] || 0, bl: f[4] ?? blunt, l: j / m * 2 - 1 }); acc += f[0] })
  const start = r0 ? range(r0, Math.min(rs, 83), 5) : TOP.filter(r => r < rs - 2), last = start[start.length - 1], up = [...start, ...range(1, n1, 1).map(i => lerp(last, rs, i / n1))], M = up.length - 1 + n2
  const cell = (q, i) => { const t = i < up.length ? 0 : (i - up.length + 1) / n2, r = t ? lerp(rs, q.tip + q.sl * q.l * t, t) : up[i], K = blunt ? 1 - q.bl * t ** (q.bl > .5 ? 1.6 : 3.2) : .012 + .988 * (1 - t ** 1.55) ** sharp, o = 1 + over * smooth(rs, rs - 30, r)
    const x = (q.c + (q.x - q.c) * K) * o + q.dx * t ** 1.8, open = smooth(0, .35, t), lx = lerp(q.x, q.l, open), ramp = smooth(53, 72, r), full = 1 - Math.abs(lx) ** 2.6
    return { x, r, t, K, h: ramp * (lift + bulge * lerp(1, blunt ? 1 : Math.sqrt(q.h) * K ** .5, open) * full - .55 * Math.abs(lx) ** 6), full } }
  const F = [], B = [], iB = up.findIndex(r => r >= b0), put = (s, c, q, i, inner) => { const { p, n } = at(c.x, c.r), d = c.h - (inner ? (th * c.K ** .6 * (.35 + .65 * c.full)) * smooth(84, 100, c.r) + gap : 0), z = p.map((v, k) => v + n[k] * d), e = Math.sign(q.l) * Math.abs(q.l) ** 3 * .6, id = b.vert(z, 'paint', [c.r, -3, inner ? 0 : line * lerp(.75, 1, smooth(60, 90, c.r)) * lerp(1, .45, c.t)], uvAt(s, q.x, inner ? vb === 'r' ? c.r : vb ? 108 : lerp(150, 430, i / M) : c.r), skin(c.x, c.r)); const s0 = at(c.x + .02, c.r).p, sx = unit(s0.map((v, k) => v - p[k])); b.n.splice(id * 3, 3, ...unit(n.map((v, k) => (inner ? -v : v) + sx[k] * e))); return id }
  for (let i = 0; i <= M; i++) { const C = cols.map(q => cell(q, i)); F.push(C.map((c, j) => put(tile, c, cols[j], i, false))); B.push(i >= iB ? C.map((c, j) => put(back ?? tile, c, cols[j], i, true)) : null) }
  // 左右方向（面朝外）由第一格決定
  const V = i => b.p.slice(i * 3, i * 3 + 3), sub = (a, c) => a.map((v, k) => v - c[k]); const im = Math.min(up.length - 1, 6), e1 = sub(V(F[im][1]), V(F[im][0])), e2 = sub(V(F[im + 1][0]), V(F[im][0])), nn = at(cols[0].x, up[im]).n, f = cross(e1, e2), flip = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0
  const T = (a, c, d) => flip ? b.ix.push(a, d, c) : b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) } // a c／d e：上排左右、下排左右
  for (let i = 0; i < M; i++) for (let j = 0; j + 1 < cols.length; j++) { if (cols[j].k !== cols[j + 1].k) continue
    Q(F[i][j], F[i][j + 1], F[i + 1][j], F[i + 1][j + 1]); if (!B[i]) continue; Q(B[i][j + 1], B[i][j], B[i + 1][j + 1], B[i + 1][j])
    const W = (i, j) => { const q = B[i][j] * 3, s = F[i][j] * 4, k = b.vert(b.p.slice(q, q + 3), 'paint', b.a.slice(s + 1, s + 4), b.b.slice(s, s + 4), (({ x, r }) => skin(x, r))(cell(cols[j], i))); b.n.splice(k * 3, 3, ...b.n.slice(F[i][j] * 3, F[i][j] * 3 + 3)); return k } // 側邊的牆：貼圖座標跟著正面走，才不會跨過整張圖取到別的顏色
    const cut = i >= up.length - 1, L = j === 0 || cut && cols[j - 1].k !== cols[j].k, R = j + 2 === cols.length || cut && cols[j + 2].k !== cols[j + 1].k
    if (L) Q(W(i, j), F[i][j], W(i + 1, j), F[i + 1][j]); if (R) Q(F[i][j + 1], W(i, j + 1), F[i + 1][j + 1], W(i + 1, j + 1)); if (i === M - 1) Q(F[M][j], F[M][j + 1], W(M, j), W(M, j + 1)) }
}
// 亮帶：角度→在哪一列（hiRow）。每一片取 13 個點，找出那一圈落在這一片的第幾列；離太遠（被壓在下面、或在髮尾）就不畫
const halo = PANELS => { for (const o of PANELS) { const s = STRIPS[o.tile]; if (o.r0 && !o.halo || o.nohalo || s.set === 'inner' || s.set === 'dark' || s.halo) continue; const L = [], G = { tip: o.fingers[0][1], dx: 0, h: 1, c: 0, l: 0, k: 0 }; for (let i = 0; i <= 12; i++) { const x = i / 6 - 1; let lo = 54, hi = 104, A = 0; const f = r => { const p = o.at(x * .999, r, 0, G).p; A = Math.atan2(p[0], p[2] + 4) / RAD; return (Y(0) - p[1]) - hiRow(A) }; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; f(m) < 0 ? lo = m : hi = m } if (L.length && Math.abs(A - L[i - 1][2]) > 180) A += A < 0 ? 360 : -360; L.push([i / 12, (lo + hi) / 2, A]) } s.halo = L } }
const mixc = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')
// 這一片上有哪幾筆：{ u, w 半寬（u）, r0, r1, a 濃度, c 顏色 }
const strokesOf = s => { const C = SETS[s.pal || (s.set === 'inner' ? 'inner' : 'hair')], out = []; if (!C.hi) return out; const base = C.glowBase || C.mid, tone = k => k > .97 ? C.hi[3] : k > .8 ? mixc(C.hi[2], C.hi[3], (k - .8) / .3) : mixc(base, C.hi[2], k / .8)
  if (s.halo && glow) { const L = s.halo, ang = i => (L[i][2] + 540) % 360 - 180, st = glow.step ?? 2.4
    for (const [a0, a1, hh, al, den = 1, li = .7] of glow.groups) for (const turn of [0, 360, -360]) for (let i = 0; i < 12; i++) { let A = L[i][2], B = L[i + 1][2]; const m = Math.round((A + B) / 720) * 360; A += turn - m; B += turn - m; const d = B - A; if (Math.abs(d) < .05 || Math.abs(d) > 90) continue
      for (let j = Math.ceil(Math.min(A, B) / st) - 1; j <= Math.max(A, B) / st + 1; j++) { const id = ((j * st + 720) % 360) / st | 0, a = (j + .5 + .6 * (H1(id, 1) - .5)) * st, f = (a - A) / d; if (f < 0 || f >= 1 || a < a0 || a > a1) continue; const t = (a - a0) / (a1 - a0), env = Math.sin(Math.PI * clamp(t)) ** .7, r = lerp(L[i][1], L[i + 1][1], f) + glow.h * .16 * (H1(id >> 1, 15) - .5); if (r < 57 || r > 102 || H1(id, 2) > den * lerp(.72, 1, env)) continue
        const len = glow.h * hh * lerp(.4, 1, env) * lerp(lerp(.42, .85, glow.even ?? 0), 1.15, .55 * H1(id >> 2, 13) + .45 * H1(id, 3)), up = lerp(.46, .68, .5 * H1(id >> 2, 14) + .5 * H1(id, 4)), w = st * lerp(glow.fill ?? .2, .95, H1(id, 5) ** 1.7) * lerp(.7, 1, env) / 12 / Math.abs(d); out.push({ u: (i + f) / 12, w, r0: r - len * up, r1: r + len * (1 - up), a: al * lerp(.55, 1, H1(id, 6)) * lerp(.55, 1, env), c: tone(clamp(li + .26 * (env - .7) + .3 * (H1(id, 7) - .5))) }) } } }
  for (const [u0, u1, r, h, al] of s.band || []) { const n = Math.max(3, Math.round((u1 - u0) * s.w / 13)); for (let j = 0; j < n; j++) { const e = s.seed * 31 + j, t = (j + .5 + .6 * (H1(e, 1) - .5)) / n, env = Math.sin(Math.PI * t) ** .7, len = h * lerp(.45, 1, env) * lerp(.55, 1.2, H1(e, 3)); if (H1(e, 2) > .86) continue; out.push({ u: lerp(u0, u1, t), w: (u1 - u0) / n * lerp(.32, .72, H1(e, 5)), r0: r - len * .6, r1: r + len * .4, a: al * lerp(.5, .95, H1(e, 6)), c: tone(clamp(.5 + .35 * env * H1(e, 7))) }) } }
  return out }
// 一筆的外形：v 0 上端～1 下端，回傳寬度 0～1；上半慢慢變寬，下面收成尖
const nib = v => v < .62 ? Math.sin(Math.PI / 2 * clamp(v / .62)) ** 1.35 : (1 - ((v - .62) / .38) ** 1.75)
function paintHair(x) {
  pack(); const H = HB.h / HB.rows, rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`
  for (const s of STRIPS) { let q = (s.seed + 3) * 7919 % 2147483647; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, C = SETS[s.pal || (s.set === 'inner' ? 'inner' : 'hair')], U = u => s.x + PADX + u * (s.w - PADX * 2), V = r => s.y + 3 + gv(r)[0] * (H - 6), W = s.w
    const mixh = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join(''), ink = (c, a) => { const k = C.dye && ['dark', 'line', 'lite', 'mid'].find(q => C[q] === c && C[q + '2']); if (!k) return rgba(c, a); const e = x.createLinearGradient(0, V(C.dye[0]), 0, V(C.dye[1])); e.addColorStop(0, rgba(c, a)); e.addColorStop(1, rgba(C[k + '2'], a)); return e } // 髮尾換色：縫和亮線跟著換
    x.save(); x.beginPath(); x.rect(s.x, s.y, s.w, H); x.clip(); const g = x.createLinearGradient(0, s.y, 0, s.y + H), st = (r, c) => g.addColorStop(gv(r)[0], c)
    if (s.set === 'inner') { for (const [r, k] of C.ramp || [[50, 'top'], [146, 'top'], [178, 'mid'], [300, 'low'], [440, 'tip']]) st(r, C[k] || k) } else { for (const [r, k] of C.ramp || [[50, 'top'], [66, 'top'], [84, 'mid'], [106, 'mid'], [150, 'low'], [290, 'low'], [440, 'tip']]) st(r, C[k] || k) } x.fillStyle = g; x.fillRect(s.x, s.y, s.w, H)
    // 一筆：兩端尖、中間粗，順著髮流往下
    const pen = (u0, u1, r0, r1, w, c, a, blur = 0, peak = .5) => { const L = [], R = [], n = 30; for (let i = 0; i <= n; i++) { const t = i / n, h = w / 2 * (t < peak ? (t / peak) ** .8 : 1 - ((t - peak) / (1 - peak)) ** 2), X = U(lerp(u0, u1, t * t * (3 - 2 * t))), y = V(lerp(r0, r1, t)); L.push([X - h, y]); R.push([X + h, y]) } x.fillStyle = ink(c, a); x.filter = blur ? `blur(${blur}px)` : 'none'; x.beginPath(); for (const p of [...L, ...R.reverse()]) x.lineTo(...p); x.fill(); x.filter = 'none' }
    // 大塊柔的明暗：束的中間亮、兩側暗
    if (s.set !== 'dark') { const f = (s.set === 'back' ? .5 : 1) * (s.calm ?? 1), shadeAt = t => { const dk = t ? mixh(C.dark, C.dark2 || C.dark, t) : C.dark, lt = t ? mixh(C.lite, C.lite2 || C.lite, t) : C.lite, e = x.createLinearGradient(U(0), 0, U(1), 0); e.addColorStop(0, rgba(dk, .7 * f)); e.addColorStop(.16, rgba(dk, .12 * f)); e.addColorStop(.4, rgba(lt, .15 * f)); e.addColorStop(.62, rgba(lt, .1 * f)); e.addColorStop(.86, rgba(dk, .16 * f)); e.addColorStop(1, rgba(dk, .75 * f)); return e }, dy = C.dye; x.save(); for (const [a, r0, r1, t = 0] of [[.25, 50, 56], [.5, 56, 62], [.75, 62, 68], ...dy ? [[1, 68, dy[0]], ...range(0, 15, 1).map(i => [1, lerp(dy[0], dy[1], i / 16), lerp(dy[0], dy[1], (i + 1) / 16), (i + .5) / 16]), [1, dy[1], 460, 1]] : [[1, 68, 460]]]) { x.globalAlpha = a; x.fillStyle = shadeAt(t); x.fillRect(s.x, V(r0), s.w, (r1 > 440 ? s.y + H : V(r1)) - V(r0)) } x.restore() }
    if (s.set === 'dark') { x.fillStyle = C.shell || C.dark; x.fillRect(s.x, s.y, s.w, H); x.restore(); continue }
    const long = s.set !== 'fringe' && s.set !== 'side', soft = s.set === 'back' ? .55 : 1, end = long ? 430 : 126
    for (let i = 0; i < 3; i++) { const u = .15 + .7 * rnd(); pen(u, u + .1 * (rnd() - .5), 66 + 20 * rnd(), lerp(110, end, .4 + .6 * rnd()), W * (.1 + .1 * rnd()), i % 2 ? C.dark : C.lite, (i % 2 ? .38 : .24) * soft, 6) }
    // 大面深淺：邊界柔和，順著髮流往下
    const cols = fn => { for (let i = 0; i < s.w; i++) fn(lerp(s.a0, s.a1, (i + .5 - PADX) / (s.w - PADX * 2)), s.x + i) }
    if (s.zone) cols((a, X) => { const v = zone(a), c = v > 0 ? C.lite : C.dark, k = Math.abs(v), e = x.createLinearGradient(0, V(58), 0, s.y + H); const z0 = lerp(135, 88, k / .3), z1 = lerp(190, 370, k / .3); for (const [r, q] of v > 0 ? [[58, 0], [z0, .15], [lerp(z0, z1, .3), 1], [lerp(z0, z1, .6), .8], [z1, 0]] : [[58, 0], [100, .8], [170, 1], [300, .7], [430, 0]]) e.addColorStop(clamp((V(r) - V(58)) / (s.y + H - V(58))), rgba(c, k * q)); x.fillStyle = e; x.fillRect(X, V(58), 1, s.y + H - V(58)) })
    for (const [u, r0, r1, w, a] of s.flow || []) { pen(u, u + .04, r0, r1, w * 2.4, C.lite, a * .55, 5, .4); pen(u + .05, u + .09, r0, r1, w, C.dark, a, 1.5, .4) }
    for (const [u, r0, r1, w, a] of s.tone || []) pen(u, u + .04, r0, r1, W * w, a > 0 ? C.lite : C.dark, Math.abs(a), 5, .45)
    // 髮縫：少、細、有長有短
    // 耳後、頸後大面積壓暗，頭才是圓的
    if (s.a0 != null && s.nape !== 0) { const d = Math.abs(((s.a0 + s.a1) / 2 + 540) % 360 - 180), k = .8 * smooth(60, 100, d); if (k > 0) { const f = x.createLinearGradient(0, V(92), 0, V(190)); f.addColorStop(0, rgba(C.dark, 0)); f.addColorStop(.42, rgba(C.dark, k)); f.addColorStop(.7, rgba(C.dark, k * .75)); f.addColorStop(1, rgba(C.dark, k * .2)); x.fillStyle = f; x.fillRect(s.x, V(92), s.w, H) } }
    const nl = s.nl ?? 2; for (let i = 0; i < nl; i++) { const u = (i + .3 + .5 * rnd()) / nl, a = 58 + 26 * rnd(); pen(u, u + .05 * (rnd() - .5), a, Math.min(end + 10, a + (long ? 120 + 220 * rnd() : 30 + 34 * rnd())), 2.2 + 2.4 * rnd(), C.line, .85) } for (let i = 0; i < nl; i++) { const u = .15 + .7 * rnd(), a = 88 + 60 * rnd(); pen(u, u + .03, a, a + (long ? 160 : 24), 1.6, C.lite, .45 * soft) }
    // 片和片之間的縫：由細到粗再收
    if (s.set !== 'inner') for (const [u, w] of [[.012, 7], [.988, 5]]) pen(u, u, 56, s.seam ?? (long ? 330 : 130), w * lerp(1, soft, .7) * lerp(.55, 1, s.calm ?? 1), C.line, .95 * lerp(.6, 1, s.calm ?? 1), 0, .45); else pen(.01, .01, 90, 430, 4, C.line, .45)
    // 高光：先一層很淡的暈，再一筆一筆
    if (glow?.blob && s.halo && C.hi) { const L = s.halo, A0 = L[0][2], base = C.glowBase || C.mid, tone = k => k > .8 ? mixc(C.hi[2], C.hi[3], clamp((k - .8) / .2)) : mixc(base, C.hi[2], k / .8), at = A => { for (let i = 0; i < 12; i++) { const p = L[i][2], q = L[i + 1][2], f = (A - p) / (q - p); if (f >= 0 && f <= 1) return [(i + f) / 12, lerp(L[i][1], L[i + 1][1], f)] } return null }
      glow.groups.forEach(([a0, a1, hh, al, , li = .7], gi) => { const bd = glow.band && gi < glow.band, segs = []; let c = a0, j = 0; while (c < a1 - .5) { const id = gi * 37 + j++, w = Math.min(a1 - c, lerp(glow.blob[0], glow.blob[1], H1(id, 1) ** 1.3)); segs.push({ a: c, z: c + w, y: bd ? lerp(.42, .58, H1(id, 2)) : lerp(.25, .75, H1(id, 2)), t: bd ? lerp(.4, .5, H1(id, 3)) : lerp(.2, .28, H1(id, 3)), cut: !bd && H1(id, 4) < (glow.cut ?? .25) }); c += w }
        const run = []; segs.forEach((g, i) => i && !g.cut ? run[run.length - 1].push(g) : run.push([g]))
        for (const R of run) for (const pass of [0, 1]) for (const turn of [0, 360, -360]) { const A = R[0].a, Z = R[R.length - 1].z, o = bd ? (pass ? .35 : -.15) : .3 + (pass ? Math.min(1.6, .1 * (Z - A)) : 0), top = [], low = []; for (let k = 0; k <= 48; k++) { const e = k / 48, g = lerp(A + o, Z - o, e), q = at(g + turn); if (!q) continue; let y = R[0].y, t = R[0].t; for (let m = 1; m < R.length; m++) { const r = Math.min(R[m].z - R[m].a, R[m - 1].z - R[m - 1].a) * .45, v = smooth(R[m].a - r, R[m].a + r, g); y = lerp(y, R[m].y, v); t = lerp(t, R[m].t, v) }
            const env = Math.sin(Math.PI * clamp((g - a0) / (a1 - a0))) ** .5, z = glow.h * hh * lerp(bd ? .85 : .4, 1, env) * smooth(0, 5, Z - A) ** .5, ed = Math.abs(e * 2 - 1); top.push([U(q[0]), V(q[1] - z * t * (bd ? (.74 + .26 * smooth(0, .22, 1 - ed)) : (1 - ed ** 10) ** .5) * (pass ? .8 : 1))]); low.push([U(q[0]), V(q[1] + z * y * (bd ? (.74 + .26 * smooth(0, .22, 1 - ed)) : (1 - ed ** 5) ** .5) * (pass ? .55 : 1))]) } if (top.length < 3) continue
          x.filter = bd ? (pass ? 'blur(4px)' : 'blur(6px)') : pass ? 'blur(2px)' : 'blur(3px)'; x.fillStyle = rgba(tone(clamp(li + (pass ? .1 : -.22))), al * (pass ? .85 : .75)); x.beginPath(); for (const p of [...top, ...low.reverse()]) x.lineTo(...p); x.fill() } }); x.filter = 'none' }
    else { const S = strokesOf(s); for (const pass of [0, 1]) { x.filter = pass ? 'blur(.5px)' : 'blur(5px)'; for (const k of S) { const L = [], Q = [], n = 16, g = pass ? 1 : 2.2, top = V(k.r0), bot = V(k.r1); for (let i = 0; i <= n; i++) { const v = i / n, h = k.w * nib(v) * g, y = lerp(top, bot, v); L.push([U(k.u - h), y]); Q.push([U(k.u + h), y]) }
      const f = x.createLinearGradient(0, top, 0, bot); for (const [q, a] of [[0, 0], [.2, .3], [.5, .85], [.72, 1], [1, .95]]) f.addColorStop(q, rgba(k.c, a * k.a * (pass ? 1 : .34))); x.fillStyle = f; x.beginPath(); for (const p of [...L, ...Q.reverse()]) x.lineTo(...p); x.fill() } } x.filter = 'none' }
    // 瀏海往下透出膚色
    if (s.set === 'fringe') { const f = x.createLinearGradient(0, V(s.tip - 17), 0, V(s.tip + 1)); for (const [t, c] of C.fade || []) f.addColorStop(t, c); x.fillStyle = f; x.fillRect(s.x, V(s.tip - 17), s.w, H) }
    x.restore() }
}

  return { HB, strip, halo, pack, uvAt, panel, paintHair, fitPaint, STRIPS }
}
