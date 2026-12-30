import { clamp, smooth, lerp } from './geo.js'
import { LID, CREASE, MOUTH, NOSE, BLUSH, MARKS, FACE, IRIS } from './facelook.js'
// 臉上的線條和顏色。座標就是臉的 (x, h)，y 往上；數字都從 look.js 來，這裡只有畫法
export const hexA = (h, a) => `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join()},${a})`
export const blob = (ctx, x, y, rx, ry, c, a, core = 0) => { ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(core, hexA(c, a)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore() }
export const spline = (P, n) => { const o = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const f = i / n * m, k = Math.min(m - 1, Math.floor(f)), t = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(m, k + 2)]; o.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))) } return o }
// 粗細會變的一筆：[x, y, 粗細]
export function stroke(ctx, pts, c) { const P = spline(pts, 48), A = [], B = []; P.forEach(([x, y, w], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = Math.max(0, w) / 2, nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; A.push([x - nx, y - ny]); B.unshift([x + nx, y + ny]) }); ctx.fillStyle = c; ctx.beginPath(); for (const p of [...A, ...B]) ctx.lineTo(...p); ctx.closePath(); ctx.fill() }
const both = (ctx, f) => { for (const s of [1, -1]) { ctx.save(); ctx.scale(s, 1); f(s); ctx.restore() } }, area = (ctx, P, c) => { ctx.fillStyle = c; ctx.beginPath(); for (const p of P) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill() }
// 兩頭淡掉的一筆：照 x 方向漸層
const fadeStroke = (ctx, pts, c, a0 = .18, a1 = .82) => { const g = ctx.createLinearGradient(pts[0][0], 0, pts.at(-1)[0], 0); g.addColorStop(0, hexA(c, 0)); g.addColorStop(a0, hexA(c, 1)); g.addColorStop(a1, hexA(c, 1)); g.addColorStop(1, hexA(c, 0)); stroke(ctx, pts, g) }
const fadeX = (ctx, x0, x1, c, a) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, hexA(c, 0)); g.addColorStop(.25, hexA(c, a)); g.addColorStop(.72, hexA(c, a)); g.addColorStop(1, hexA(c, 0)); return g }
export function paintLines(ctx, e, H) {
  const K = H.lid, closed = Math.max(e.blinkL || 0, e.blinkR || 0, smooth(.6, 1, e.joy || 0)) > .75, C = CREASE
  both(ctx, () => {
    // 眼窩影：緊貼眼線帶上緣最深，往上淡掉；外側比內側重
    const n = 24, edge = up => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(.03, .96, i / n), u = i / n; return K.top(t, up * Math.sin(Math.PI * lerp(.12, .8, u)) ** .6) })
    for (let k = 6; k > 0; k--) area(ctx, [...edge(C.shadeUp * k / 6), ...edge(-.6).reverse()], fadeX(ctx, K.top(.03)[0], K.top(.96)[0], C.shade, (closed ? .35 : 1) * C.shadeA / 3.2))
    // 眼線帶底下墊一層同色，皮膚和薄片之間不會露縫；內側不墊，不然側面會從眼皮後面看到一段捲起來的黑線（閉眼時不墊，皮膚皺起來會露出鋸齒）
    if (!closed) area(ctx, [...K.cols.filter(c => c.s > .42 && c.s < .84).map(c => c.hi.map((v, k) => lerp(v, c.lo[k], .25))), ...K.cols.filter(c => c.s > .42 && c.s < .84).map(c => c.lo).reverse()], LID.color[1])
    // 下眼瞼：眼睛下面一抹淡紅，內側那段用淡線交代
    fadeStroke(ctx, Array.from({ length: 13 }, (_, i) => { const p = K.D[Math.round(lerp(3, 26, i / 12))]; return [p[0], p[1] - .14, LID.low.inW] }), LID.low.inColor)
    for (let k = 4; k > 0; k--) stroke(ctx, Array.from({ length: 13 }, (_, i) => { const p = K.D[Math.round(lerp(12, 39, i / 12))]; return [p[0], p[1] - .35, 2 * k / 4 * Math.sin(Math.PI * lerp(.1, .85, i / 12))] }), fadeX(ctx, K.D[12][0], K.D[39][0], C.shade, closed ? .02 : .11))
    // 紅暈
    const j = clamp(e.joy || 0), R = BLUSH; blob(ctx, R.x, R.h, R.rx, R.ry, R.color, R.a + R.joy * j, R.core)
  })
  // 鼻：樑上一點亮、暗的那邊一抹淡影、鼻尖底下一筆斜的短線
  const N = NOSE, ns = N.side || 1; if (N.side) blob(ctx, -1.1 * ns, 23.4, 1.5, 2.3, N.shade, .36, .1)
  if (N.light) { ctx.save(); ctx.translate(.35 * ns, 25.3); ctx.rotate(-.12 * ns); blob(ctx, 0, 0, .55, 1.3, N.light, .75, .3); ctx.restore() }
  if (N.tip) stroke(ctx, [[-.85 * ns, 22.2, .03], [-.45 * ns, 21.98, N.tip * .8], [.05 * ns, 21.9, N.tip], [.75 * ns, 22.02, .04]], N.color)
  const M = MOUTH, m = H.mouth.up.filter((_, i) => i % 2 === 0) // 口裂線是網格（lashes.js），這裡只畫旁邊的東西
  // 虎牙：嘴閉著時從口裂線露出來的一小顆（張嘴就不畫）
  if (!M.grin && M.fang && (e.open || 0) < .15) { const { x, w, h } = M.fang, y = m.reduce((a, p) => Math.abs(p[0] - x) < Math.abs(a[0] - x) ? p : a)[1] - .05, T = [[x - w / 2, y], [x, y - h], [x + w / 2, y]]; area(ctx, T, FACE.teeth); for (const [a, b] of [[T[0], T[1]], [T[2], T[1]]]) stroke(ctx, [[...a, .16], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .2], [...b, .12]], M.color) }
  // 下唇底下一筆淡影
  if (M.lipW) { const y = m[0][1] - 2.3; area(ctx, spline([[-2.6, y + .1], [0, y - .35], [2.6, y + .1], [1.3, y - M.lipW], [0, y - M.lipW * 1.35], [-1.3, y - M.lipW], [-2.6, y + .1]], 40), M.lip) }
  for (const k of MARKS) { ctx.save(); ctx.translate(k.x, k.h); ctx.rotate((k.a || 0) * Math.PI / 180)
    if (k.kind === 'mole') { ctx.fillStyle = k.color || '#5a2e28'; ctx.beginPath(); ctx.arc(0, 0, k.r || .45, 0, 7); ctx.fill() }
    if (k.kind === 'tape') { const { w, l } = k, box = (a, b, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-a / 2, -b / 2, a, b, r); ctx.fill() }; box(l + .3, w + .3, w / 2, k.edge || '#b98a68'); box(l, w, w / 2, k.color || '#efc9a4'); box(l * .32, w * .72, .2, k.pad || '#f8dfc4') }
    if (k.kind === 'gauze') { const s = k.s, box = (a, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-a / 2, -a / 2, a, a, .4); ctx.fill() }; box(s + .3, k.edge || '#b9bcc8'); box(s, k.color || '#fbfbfd'); ctx.fillStyle = k.grid || 'rgba(150,158,182,.5)'; for (const g of [-.25, 0, .25]) { ctx.fillRect(g * s - .07, -s * .42, .14, s * .84); ctx.fillRect(-s * .42, g * s - .07, s * .84, .14) } } // 紗布的格紋
    ctx.restore() }
}
// 眼白：上緣一道眼皮的影子（邊清楚），再往下一層淡的；眼角微微帶紅
export const paintWhite = (ctx, H, at) => { const L = H.lid.cols.filter(c => c.s >= .05 && c.s <= .82).map(c => c.lo), W = LID.white, band = (d, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-9, 8); L.forEach((p, i) => { const [x, y] = at(p); ctx.lineTo(x, y - d * lerp(.55, 1.15, i / L.length) * .8) }); ctx.lineTo(9, 8); ctx.closePath(); ctx.fill() }
  for (const [p, r] of [[H.lid.I, 2.2], [H.lid.O, 2.6]]) { const [x, y] = at(p); blob(ctx, x, y, r, r, W.corner, .55, .1) }
  for (let k = 5; k > 0; k--) band(W.drop + .35 * k, hexA(W.shade, .10)); band(W.drop, W.shade) }
// 眼線帶（上：眼尾黑、內側和上緣帶一點暖色）、下眼線、雙眼皮線的顏色
export function paintLash(ctx) {
  const row = (y0, y1, bottom, top) => { const g = ctx.createLinearGradient(0, y0, 0, y1); bottom.forEach(([t, c]) => g.addColorStop(t, c)); ctx.fillStyle = g; ctx.fillRect(-9, y0 - (top ? .3 : 0), 18, y1 - y0 + (top ? .8 : 0)) }, [a, b, c] = LID.color
  ctx.fillStyle = b; ctx.fillRect(-9, -7, 18, 14); row(.4, 6.4, [[0, a], [.42, b], [.78, b], [1, c]], 1)
  { const g = ctx.createLinearGradient(-8, 0, -1, 0); g.addColorStop(0, hexA(c, .75)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.fillRect(-9, .1, 10, 6.9) }
  { const g = ctx.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, LID.low.color[0]); g.addColorStop(.75, LID.low.color[1]); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(-9, -2.9, 18, 3) }
  ctx.fillStyle = CREASE.color; ctx.fillRect(-9, -7, 18, 4.1)
}
// 耳朵外側（[z 往前, h 往上]）：耳窩一塊影、耳輪內緣一條線、耳屏一條短線。耳朵八個人同一個形狀，所以放共用
export function paintEar(ctx, XY) {
  const line = (pts, c) => stroke(ctx, pts.map(([z, h, w]) => [...XY(z, h), w]), c), fill = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); for (const p of spline([...pts, pts[0]], 60)) ctx.lineTo(...XY(...p)); ctx.closePath(); ctx.fill() }, [a, b, c] = FACE.ear
  fill([[-1.6, 38.6], [-4.4, 40.6], [-7.4, 38.6], [-8, 35], [-7.6, 31.4], [-6.2, 28.4], [-4.2, 27.2], [-2.9, 28.4], [-3, 30.4], [-1.7, 32], [-1.2, 35]], a)
  fill([[-2.4, 34.6], [-4.4, 35.4], [-6.2, 33.6], [-6, 30.6], [-4.6, 28.8], [-3.5, 29.4], [-3.4, 31], [-2.2, 32.6]], b)
  line([[-2.6, 34.2, .1], [-.8, 36.4, .5], [-.7, 39.6, .6], [-2.4, 42.2, .7], [-5.2, 42.9, .75], [-8.2, 40.6, .75], [-10, 36.8, .75], [-10, 32.6, .65], [-8.8, 29, .45], [-7.4, 27, .05]], c)
  line([[-1.2, 33, .05], [-2.6, 31.2, .6], [-2.7, 29, .6], [-3.8, 27.2, .5], [-5, 27.4, .05]], c)
}
const rgba = (c, a) => `rgba(${c},${a})`
// 虹膜圖案和瞳孔形狀
function shapeOf(ctx, k, x, y, a, b, c, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.scale(a, b); ctx.fillStyle = c; ctx.beginPath()
  if (k === 'ring') { ctx.arc(0, 0, 1, 0, 7); ctx.arc(0, 0, .86, 7, 0, true) }
  else if (k === 'slit') { ctx.moveTo(0, -1); ctx.quadraticCurveTo(1.1, 0, 0, 1); ctx.quadraticCurveTo(-1.1, 0, 0, -1) }
  else if (k === 'star') for (let i = 0; i < 10; i++) { const r = i % 2 ? .45 : 1, t = i * Math.PI / 5; ctx.lineTo(Math.sin(t) * r, -Math.cos(t) * r) }
  else if (k === 'cross') for (let i = 0; i < 8; i++) { const r = i % 2 ? .26 : 1, t = i * Math.PI / 4; ctx.lineTo(Math.sin(t) * r, -Math.cos(t) * r) }
  else if (k === 'heart') { ctx.moveTo(0, .95); ctx.bezierCurveTo(-1.5, -.1, -.85, -1.15, 0, -.45); ctx.bezierCurveTo(.85, -1.15, 1.5, -.1, 0, .95) }
  else if (k === 'flower') for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; ctx.moveTo(0, 0); ctx.ellipse(Math.sin(t) * .58, -Math.cos(t) * .58, .24, .42, t, 0, 7) }
  else throw Error('沒有這種圖案 ' + k)
  ctx.closePath(); ctx.fill(); ctx.restore()
}
// 虹膜。半徑 100，(0,0)＝虹膜中心，y 往下。由下往上疊：
// 外圈（上粗深、下細淺）→ 底色上深下亮 → 下半一圈亮片（長短不一、邊清楚）→ 上半一塊深色（包著瞳孔）→ 內圈一道亮環 → 瞳孔 → 下方反光 → 眼皮影子（照眼線帶的位置算）→ 亮點
export function irisPaint(ctx, s, H) { const C = IRIS, el = (x, y, a, b, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill() }, rnd = i => Math.abs((Math.sin(i * 12.9898 + 4) * 43758.5453) % 1), lin = (y0, y1, T) => { const g = ctx.createLinearGradient(0, y0, 0, y1); T.forEach(([t, c]) => g.addColorStop(t, c)); return g }, [px, py, pa, pb] = C.pupil
  ctx.scale(s * .065, -.065)
  ctx.fillStyle = lin(-100, 100, [[0, C.rim], [.55, C.rim], [1, C.rimLow]]); ctx.fillRect(-112, -112, 224, 224)
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, -C.line * .15, 100 - C.line, 100 - C.line * .85, 0, 0, 7); ctx.clip()
  ctx.fillStyle = lin(-90, 95, [[0, C.deep], [.4, C.deep], [.58, C.main], [.8, C.light], [1, C.glow]]); ctx.fillRect(-112, -112, 224, 224)
  // 下半的亮片：從外往瞳孔收尖，一長一短
  for (let k = 0; k < 2; k++) for (let i = 0; i < 13; i++) { const a = lerp(-.08, 1.08, (i + .5 * k) / 12) * Math.PI, m = Math.sin(clamp(a / Math.PI) * Math.PI), r1 = lerp(66, 40, m) + 12 * rnd(i + 20 * k), w = .085 - .02 * k, p = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; ctx.fillStyle = hexA(k ? C.glow : C.light, k ? .55 : .75); ctx.beginPath(); ctx.moveTo(...p(r1 + 8 * k, 0)); ctx.lineTo(...p(98, w)); ctx.lineTo(...p(98, -w)); ctx.closePath(); ctx.fill() }
  // 另一種顏色的反光：她看出去的光從側邊進來
  if (C.accent) { ctx.save(); ctx.globalAlpha = .6; ctx.fillStyle = C.accent; for (const [a0, a1, d] of [[.05, .4, 24], [.66, .9, 14]]) { ctx.beginPath(); for (let i = 0; i <= 20; i++) { const a = lerp(a0, a1, i / 20) * Math.PI; ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 85) } for (let i = 20; i >= 0; i--) { const a = lerp(a0, a1, i / 20) * Math.PI, r = 86 - d * Math.sin(Math.PI * i / 20) ** .7; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill() } ctx.restore() }
  // 上半的深色：下緣是兩個圓弧，中間讓瞳孔接上去
  { ctx.fillStyle = hexA(C.top, .82); ctx.beginPath(); ctx.moveTo(-112, -112); ctx.lineTo(112, -112); ctx.lineTo(104, 4); ctx.quadraticCurveTo(66, -26, pa + 16, -4); ctx.quadraticCurveTo(px, pb * .5, px - pa - 16, -4); ctx.quadraticCurveTo(-66, -26, -104, 4); ctx.closePath(); ctx.fill() }
  // 內圈：瞳孔外一道亮環、再外面一道細的深環
  ctx.lineWidth = 3; ctx.strokeStyle = hexA(C.top, .28); ctx.beginPath(); ctx.ellipse(px, py + 2, pa + 27, pb + 21, 0, 0, 7); ctx.stroke()
  ctx.lineWidth = 5; ctx.strokeStyle = lin(py - pb, py + pb + 12, [[0, hexA(C.light, 0)], [.5, hexA(C.light, .5)], [1, C.glow]]); ctx.beginPath(); ctx.ellipse(px, py + 2, pa + 13, pb + 11, 0, 0, 7); ctx.stroke()
  for (const [k, x, y, r, c, rot = 0] of C.art) shapeOf(ctx, k, x, y, r, r, c, rot)
  if (C.pupilShape !== 'none') { const g = lin(py - pb, py + pb, [[0, C.pupilTop], [.55, C.pupilTop], [1, C.pupilLow]]); if (C.pupilShape === 'oval') el(px, py, pa, pb, g); else shapeOf(ctx, C.pupilShape, px, py, pa * 1.15, pb * 1.05, g) }
  // 最下面一道反光
  { const g = ctx.createRadialGradient(0, 96, 4, 0, 96, 62); g.addColorStop(0, hexA(C.glow, .95)); g.addColorStop(.5, hexA(C.glow, .45)); g.addColorStop(1, hexA(C.glow, 0)); ctx.save(); ctx.translate(0, 96); ctx.scale(1.35, .62); ctx.translate(0, -96); ctx.fillStyle = g; ctx.fillRect(-112, 0, 224, 170); ctx.restore() }
  // 眼皮的影子：照眼線帶下緣往下推，換眼型會自己跟著
  { const I = H.parts.iris.P.filter(p => p[0] > 0), m = k => [Math.min(...I.map(p => p[k])), Math.max(...I.map(p => p[k]))], [x0, x1] = m(0), [y0, y1] = m(1), L = H.lid.cols.filter(c => c.s >= .05 && c.s <= .82).map(c => [(c.lo[0] - (x0 + x1) / 2) / (x1 - x0) * 200, -(c.lo[1] - (y0 + y1) / 2) / (y1 - y0) * 200]), top = (d, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-140, -140); for (const [x, y] of L) ctx.lineTo(x, y + d); ctx.lineTo(140, -140); ctx.closePath(); ctx.fill() }; for (let k = 4; k > 0; k--) top(C.lidDrop + 5 * k, hexA(C.top, .10)); top(C.lidDrop, hexA(C.top, .62))
    ctx.restore()
    // 亮點：大的壓在瞳孔左上、貼著眼皮下緣；小的在右下。不左右翻，光從同一邊來
    const yL = x => { let q = L[0]; for (const p of L) if (Math.abs(p[0] - x) < Math.abs(q[0] - x)) q = p; return q[1] }, S = C.spark, bx = -30 * s, by = Math.max(yL(bx) + 17 * S, -58)
    el(bx, by, 21 * S, 15 * S, '#ffffff', -.3 * s); el(38 * s, 40, 9.5 * S, 9.5 * S, '#ffffff'); el(24 * s, 58, 4.5 * S, 4.5 * S, hexA('#ffffff', .85)) }
}
export { area }
