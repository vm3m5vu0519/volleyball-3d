// 全隊共用的頭髮做法：髮片本身平滑、有厚度、互相疊壓；漸層、暗部、髮縫、高光全部畫在貼圖上，不吃場景的陰影（著色器的陰影是灰褐色，會髒）。
// 每個角色把這個檔複製到自己的 src/（網頁只讀得到自己的資料夾），內容不要改，更新時整個檔換掉。用法寫在 out/team/chara/hair-cloth-guide.md
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const rand = s => { let x = (s * 48271 + 11) % 2147483647; return () => (x = x * 16807 % 2147483647) / 2147483647 }
// 照編號固定的亂數（0～1）：同一束每次都一樣，隔壁束一定不一樣
export const hash = (i, k = 0) => { const v = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return v - Math.floor(v) }
// ---- 圖集：布料圖（w×h）裡哪一塊給頭髮。box＝[左, 上, 寬, 高]，cols×rows 格；box 超出布料圖的下緣就把圖加高
const AT = { w: 2048, h: 2048, H: 2688, box: [0, 2048, 2048, 640], cols: 8, rows: 2 }
export const BAND = [.2, .4] // 高光在一格裡的位置（髮根 0、髮尾 1）
export function setAtlas(o) { Object.assign(AT, o); if (o.w && !o.box) AT.box = [0, AT.h, AT.w, AT.w * .3125]; AT.H = Math.max(AT.h, AT.box[1] + AT.box[3]) }
const PAD = 5, cell = i => { const [x, y, w, h] = AT.box, W = w / AT.cols, H = h / AT.rows; return [x + (i % AT.cols) * W, y + Math.floor(i / AT.cols) * H, W, H] }
const uvOf = (tile, u, v) => { const [x, y, W, H] = cell(tile); return [(x + PAD + clamp(u) * (W - PAD * 2)) / AT.w, 1 - (y + PAD + clamp(v) * (H - PAD * 2)) / AT.H] }
// 圖變高時，把布料原本的直向座標縮回上面那一塊。身體、外套建好之後各呼叫一次（圖沒變高就什麼都不做）
export const fitAtlas = b => { const K = AT.h / AT.H; if (K !== 1) for (let i = 0; i < b.p.length / 3; i++) if (b.a[i * 4] === 5) b.b[i * 4 + 1] = 1 - (1 - b.b[i * 4 + 1]) * K }
// 一組顏色 sets[k]：{ name, n 佔幾格, root／mid／tip 髮根、中段、髮尾的顏色, fade 從哪裡開始變髮尾色, shade 暗部, line 髮縫, hi 高光, glow 亮帶,
//   band 高光：0 沒有、.5 只有兩三根細短的、1 中段那幾束的一叢, half 1＝一側有順著髮流的暗面, flat 1＝墊在底下的（只有漸層） }
export function hairAtlas(base, sets, seed = 5) {
  const c = document.createElement('canvas'), k = base.width / AT.w; c.width = base.width; c.height = Math.round(AT.H * k); const x = c.getContext('2d'); x.drawImage(base, 0, 0); x.scale(k, k); x.fillStyle = sets[0].mid; x.fillRect(...AT.box)
  let i = 0; for (const s of sets) for (let j = 0; j < s.n; j++) paint(x, i++, s, rand(seed + i * 7), j, k); if (i > AT.cols * AT.rows) throw Error('髮束貼圖放不下 ' + i + ' 格'); return c
}
export const tileOf = (sets, name, i) => { let k = 0; for (const s of sets) { if (s.name === name) return k + ((i % s.n) + s.n) % s.n; k += s.n } throw Error('沒有這組髮束貼圖 ' + name) }
const hexA = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`
function paint(x, i, s, r, no, K) {
  const [X, Y, W, H] = cell(i), U = u => X + PAD + u * (W - PAD * 2), V = v => Y + PAD + v * (H - PAD * 2), q = W / 160; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip()
  const soft = n => { x.filter = n ? `blur(${n * q * K}px)` : 'none' }, across = L => { const g = x.createLinearGradient(U(0), 0, U(1), 0); for (const [t, c, a] of L) g.addColorStop(t, hexA(c, a)); return g }
  // 髮根稍深、髮尾漸變
  let g = x.createLinearGradient(0, V(0), 0, V(1)); for (const [t, c] of [[0, s.root], [.24, s.mid], [s.fade ?? .55, s.mid], [1, s.tip]]) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(X, Y, W, H)
  // 一道：兩端尖，最粗的地方在 peak（0 髮根、1 髮尾），靠髮根那一端淡出
  const streak = (P, w, c, a0, { peak = .62, blur = 0, fade = .3 } = {}) => { const N = 36, L = [], R = []; for (let j = 0; j <= N; j++) { const t = j / N, f = t * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), z = f - k, e = z * z * (3 - 2 * z), px = U(lerp(P[k][0], P[k + 1][0], e)), py = V(lerp(P[k][1], P[k + 1][1], z)), h = w * q / 2 * (t < peak ? smooth(0, peak, t) ** .8 : 1 - ((t - peak) / (1 - peak)) ** 2); L.push([px - h, py]); R.push([px + h, py]) }
    const l = x.createLinearGradient(0, V(P[0][1]), 0, V(P[P.length - 1][1])); l.addColorStop(0, hexA(c, 0)); l.addColorStop(fade, hexA(c, a0)); l.addColorStop(1, hexA(c, a0)); x.fillStyle = l; soft(blur); x.beginPath(); for (const p of [...L, ...R.reverse()]) x.lineTo(...p); x.fill(); soft(0) }
  if (!s.flat) {
    // 大塊柔和的亮帶、暗帶各一條：像兩三縷併成一束
    const m = .36 + .22 * r(); streak([[m, .1], [m + .04, .5], [m - .02, .97]], 46 + 18 * r(), s.glow, .5, { peak: .5, blur: 9 }); const d = m > .47 ? .2 : .78; streak([[d, .16], [d + .03, .6], [d, 1]], 30 + 12 * r(), s.shade, .3, { peak: .7, blur: 6 })
    // 暗面：一側整片是暗部，邊界順著髮流起伏，邊緣清楚
    if (s.half) { const a = .5 + .12 * r(), w = .05 + .04 * r(), f = r() * 6; x.fillStyle = x.createLinearGradient(0, V(.04), 0, V(.4)); x.fillStyle.addColorStop(0, hexA(s.shade, .35)); x.fillStyle.addColorStop(1, hexA(s.shade, .95)); soft(.8); x.beginPath(); x.moveTo(U(1.1), V(-.1)); for (let j = 0; j <= 30; j++) { const t = j / 30; x.lineTo(U(a + .16 * (1 - t) ** 3 + w * Math.sin(t * 7 + f) + .05 * Math.sin(t * 15 + f * 2) - .14 * t * t), V(lerp(-.02, 1.02, t))) } x.lineTo(U(1.1), V(1.1)); x.fill(); soft(0) }
    // 兩側往下收的一點暗，髮片才有圓度
    x.fillStyle = across([[0, s.shade, .5], [.1, s.shade, .16], [.24, s.shade, 0], [.8, s.shade, 0], [1, s.shade, .42]]); x.fillRect(X, Y, W, H)
    // 髮縫：一條由細到粗再收尖的深色縫，加一條短的細線；髮根那一端淡出
    const u = [.3, .7, .42, .6][no % 4] + .06 * (r() - .5), v0 = .4 + .12 * r(); streak([[u - .02, v0], [u + .03 * (r() - .5), .72], [u + .04, .98]], 6 + 2.5 * r(), s.line, .9, { peak: .7 }); if (no % 2) { const e = u > .5 ? .24 : .8; streak([[e, .26], [e + .02, .45], [e, .64]], 2.6, s.line, .55, { peak: .5 }) }
    // 束的邊：只畫一側，根部沒有、越往下越明確
    streak([[.03, .1], [.028, .45], [.03, .75], [.045, 1.02]], 9, s.line, .92, { peak: .72, fade: .22 })
  }
  // 高光：一段弧形的亮帶，中間厚兩端尖，上下緣各有一兩根長短差很多的尖；每一格的寬窄、尖的位置都不同
  if (s.band) { const c = lerp(...BAND, .5), h = (BAND[1] - BAND[0]) / 2, big = s.band > .7, a = (big ? .08 : .3) + .08 * r(), z = (big ? .9 : .66) - .08 * r(), n = big ? 2 + no % 2 : 0, T = Array.from({ length: n }, (_, j) => [(j + .5 + .5 * (r() - .5)) / n, .35 + .65 * r(), .05 + .05 * r()]), up = [], dn = [], N = 48
    for (let j = 0; j <= N; j++) { const t = j / N, e = Math.sin(Math.PI * t) ** .7, sp = (L, k) => L.reduce((m, [p, l, w]) => Math.max(m, l * k * Math.max(0, 1 - Math.abs(t - p) / w)), 0), bow = -h * .12 * Math.sin(Math.PI * t); up.push([U(lerp(a, z, t)), V(c + bow - h * e * (.16 + sp(T.map(([p, l, w]) => [p + .09, l * .6, w]), .5)) )]); dn.push([U(lerp(a, z, t)), V(c + bow + h * e * (.2 + sp(T, .8)))]) }
    x.fillStyle = hexA(s.glow, .55); soft(5); x.beginPath(); for (const p of [...up, ...[...dn].reverse()]) x.lineTo(...p); x.fill(); soft(0); x.fillStyle = hexA(s.hi, 1); x.beginPath(); for (const p of [...up, ...dn.reverse()]) x.lineTo(...p); x.fill() }
  x.restore()
}
// 縱向座標：讓貼圖裡的高光落在這一束的 at（0～1）那裡，實際高度是 tall（單位跟模型一樣）
export function bandMap(len, at, tall) { if (at == null) return t => BAND[1] + .02 + t * (.98 - BAND[1]); const d = clamp(tall / len / 2, .01, .45), a = Math.max(.02, at - d), z = Math.min(.97, at + d); return t => t < a ? BAND[0] * t / a : t < z ? lerp(BAND[0], BAND[1], (t - a) / (z - a)) : lerp(BAND[1], 1, (t - z) / (1 - z)) }
// 寬度：中間寬、兩端收尖。root＝髮根剩幾成、peak＝最寬在哪裡、end＝從哪裡開始收尖
export const width = (t, { root = .4, peak = .42, end = .55, sharp = .85 } = {}) => lerp(root, 1, smooth(0, peak, t)) * (.015 + .985 * clamp((1 - t) / (1 - end)) ** sharp)
const LIT = -3 // 固定陰影給負的：永遠是亮面，暗部只由貼圖決定
// 一束：pts＝[{ p 中心線, n 朝外, w 半寬, th 厚, skin, row }]。tile 第幾格、band 高光在哪（0～1，null＝沒有）、tall 高光多高、nF 橫向幾格、cup 兩側往內包多少、flip 左右對調、line 外框粗細、
// span 橫向只用貼圖的哪一段（很細的髮絲用 [.3, .7]，不然兩側的暗邊會佔滿整根）、id 第幾束（有給就照編號決定左右對調、高光的高低和長短）
export function lockMesh(b, { pts, tile = 0, band = null, tall = 9, nF = 6, cup = .25, flip = false, nor = null, line = 1, skin, span = [0, 1], id = null }) {
  const m = pts.length - 1, arc = [0]; for (let i = 1; i <= m; i++) arc.push(arc[i - 1] + Math.hypot(...sub(pts[i].p, pts[i - 1].p))); const L = arc[m] || 1, rows = []
  if (id != null) { if (hash(id) < .5) flip = !flip; if (band != null) { band = clamp(band + (hash(id, 1) - .5) * tall * .5 / L); tall *= .75 + .5 * hash(id, 2) } }
  const V = bandMap(L, band, tall), put = (p, n, u, v, q, ln) => { const i = b.vert(p, 'paint', [q.row ?? 0, LIT, ln], uvOf(tile, lerp(...span, flip ? 1 - u : u), v), q.skin || skin(q)); b.n.splice(i * 3, 3, ...n); return i }
  for (let i = 0; i <= m; i++) { const q = pts[i], t = arc[i] / L, d = unit(sub(pts[Math.min(m, i + 1)].p, pts[Math.max(0, i - 1)].p)), n = unit(add(q.n, d, -dot(q.n, d))), s = cross(d, n), R = { f: [], k: [] }, ln = line * smooth(0, .3, t) * lerp(.35, 1, smooth(1, .75, t))
    const pos = (u, h) => { const x = u * 2 - 1; return add(add(q.p, s, x * q.w), n, h * q.th * (1 - x * x) - cup * q.w * x * x) }
    for (let j = 0; j <= nF; j++) { const u = j / nF, p = pos(u, 1), nn = nor ? nor(p, { ...q, n }) : unit(add(n, s, (u * 2 - 1) * .5)); R.f.push(put(p, nn, u, V(t), q, ln)); if (j === nF >> 1) R.k.push(put(pos(u, -.45), nn.map(v => -v), .08, V(t), q, ln * .6)) }
    rows.push(R) }
  const T = (a, c, d) => b.ix.push(a, c, d), Q = (a, c, d, e) => { T(a, d, c); T(c, d, e) }
  for (let i = 0; i < m; i++) { const A = rows[i], B = rows[i + 1]; for (let j = 0; j < nF; j++) Q(A.f[j + 1], A.f[j], B.f[j + 1], B.f[j]); Q(A.f[0], A.k[0], B.f[0], B.k[0]); Q(A.k[0], A.f[nF], B.k[0], B.f[nF]) }
  { const A = rows[0]; for (let j = 0; j < nF; j++) T(A.k[0], A.f[j + 1], A.f[j]) }
}
// 墊在底下的一整片：at(c, v) 給 { p, n, row, skin }，c 橫向、v 髮根到髮尾。tile 用 flat 那一組
export function sheetMesh(b, { cols, n, at, tile, flip = false, nor = null, line = 1, reps = 1, thick = 1.4 }) {
  const O = [], I = [], M = cols.length - 1, put = (p, nn, u, v, q, ln) => { const i = b.vert(p, 'paint', [q.row ?? 0, LIT, ln], uvOf(tile, u, v), q.skin); b.n.splice(i * 3, 3, ...nn); return i }
  cols.forEach((c, j) => { const f = j / M * reps, u = Math.abs(f - 2 * Math.round(f / 2)), o = [], k = []; for (let i = 0; i <= n; i++) { const v = i / n, q = at(c, v), nn = nor ? nor(q.p, q) : q.n, V = BAND[1] + .02 + v * (.96 - BAND[1]); o.push(put(q.p, nn, u, V, q, line * smooth(.1, .3, v))); if (i > n * .4 || i === n) k.push(put(add(q.p, q.n, -(i === n ? thick * .5 : thick)), nn.map(z => -z), u, V, q, 0)) } O.push(o); I.push(k) })
  const T = (a, c, d) => flip ? b.ix.push(a, c, d) : b.ix.push(a, d, c), Q = (a, c, d, e) => { T(a, c, d); T(c, e, d) }
  for (let j = 0; j < M; j++) { for (let i = 0; i < n; i++) Q(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); const K = I[j].length; for (let i = 0; i + 1 < K; i++) Q(I[j + 1][i], I[j][i], I[j + 1][i + 1], I[j][i + 1]); Q(O[j][n], O[j + 1][n], I[j][K - 1], I[j + 1][K - 1]) }
}
