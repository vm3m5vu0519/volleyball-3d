import { table, range, Y, lerp, clamp, smooth } from './geo.js'
import { ROW0, STEP, HALF_WIDTH, DEPTH } from './face-depth.js'
// The head sheet is drawn 1/0.208 times larger than the body sheet
export const S = .208, bodyRow = r => 59.5 + (r - 76) * S
const DZ = 2, MAPW = 352, MAP0 = 230
const hw = r => r > 533 ? 29.7 * Math.max(.02, 1 - (r - 533) / 13) ** .5 : hw0(r)
const hw0 = r => { const f = clamp((r - ROW0) / STEP, 0, HALF_WIDTH.length - 1), i = Math.min(HALF_WIDTH.length - 2, Math.floor(f)); return lerp(HALF_WIDTH[i], HALF_WIDTH[i + 1], f - i) }
const depth = (x, r) => { const f = clamp((r - ROW0) / STEP, 0, DEPTH.length - 1.001), i = Math.floor(f), g = clamp(Math.abs(x) / STEP, 0, DEPTH[0].length - 1.001), j = Math.floor(g), a = f - i, c = g - j, D = DEPTH; return lerp(lerp(D[i][j], D[i][j + 1], c), lerp(D[i + 1][j], D[i + 1][j + 1], c), a) }
// fullness that a front and a side drawing do not show: seen from three quarters the outline dips at the eye, rounds out over the cheek and runs softly to the chin
const g2 = (x, r, cx, cr, sx, sr) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - ((r - cr) / sr) ** 2)
const full = (x, r) => 21 * g2(x, r, 122, 400, 46, 42) + 6 * g2(x, r, 116, 346, 34, 24) + 14 * g2(x, r, 86, 460, 38, 34) + 5 * g2(x, r, 52, 502, 26, 24)
const calm = (x, r) => calm0(x, r) + full(x, r) - 3.5 * Math.exp(-(((r - 414) / 12) ** 2) - (x / 10) ** 2)
const calm0 = (x, r) => { const e = Math.exp(-(((Math.abs(x) - 82) / 50) ** 2) - ((r - 360) / 42) ** 2), k = clamp(e * 1.5); if (k < .02) return depth(x, r); let s = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const w = Math.exp(-(i * i + j * j) / 9); s += w * depth(x + i * 9, r + j * 9); n += w } return lerp(depth(x, r), s / n, k) }
const surf = (x, r, out = 0) => [x * S, Y(bodyRow(r)), calm(x, r) * S + DZ + out]
const jaw = table([[418, -6], [440, -1], [462, 6], [482, 15], [500, 29], [514, 48], [525, 70], [534, 93], [545, 114]]), edge = r => jaw(r)[0]
const back = table([[76, 20], [88, 87], [100, 112], [124, 146], [148, 165], [184, 185], [220, 196], [256, 200], [292, 198], [328, 189], [364, 172], [390, 145], [410, 60], [430, -14], [455, -6], [480, 14], [505, 36], [526, 52], [538, 88], [546, 124]].map(([r, v]) => [r, r < 420 ? -v : v]))

// ---- facial bones. Eye space: x toward the outer corner, y down, in pixels of the enlarged eye study
const EX = 80, EY = 359, Z = 1 / 4.533, EZX = Z * 1.03, EZY = Z * 1.03, SHUT = 58
const LID = [[-152, 0], [-78, -92], [10, -124], [104, -128], [205, -82]], LX = LID.map(l => l[0])
const eyeAt = (lx, ly, out) => surf(EX + lx * EZX, EY + ly * EZY, out)
export const faceBones = [['jaw', [0, Y(bodyRow(425)), -3]], ['lipUp', surf(0, 466)], ['lipLow', surf(0, 488)], ['mouthL', surf(37, 472)], ['cheekL', surf(96, 408)], ['browInL', surf(38, 308)], ['browMidL', surf(82, 294)], ['browOutL', surf(126, 294)], ['eyeL', surf(EX, EY, -7)], ['lidLowL', eyeAt(10, 104, 0)], ...LID.map(([x, y], i) => [`lid${i}L`, eyeAt(x, y, .3)])]
const FEEL = [['mouth', 37, 472, 17, .7], ['cheek', 96, 408, 34, .75], ['browIn', 38, 308, 24, .7], ['browMid', 82, 294, 24, .7], ['browOut', 126, 294, 24, .6]]
function faceSkin(r, u) {
  const [x, z] = pt(r, u), out = [], L = x > 0 ? 'L' : 'R', a = Math.abs(x), g = (cx, cy, rad) => Math.exp(-(((a - cx) / rad) ** 2) - ((r - cy) / (rad * .8)) ** 2)
  const jaw = smooth(474, 512, r) * smooth(-10, 70, z); if (jaw > .01) out.push(['jaw', jaw]); let left = 1 - jaw
  for (const [n, cx, cy, rad, k] of FEEL) { const w = Math.min(left, g(cx, cy, rad) * k * (1 - jaw)); if (w > .02) { out.push([n + L, w]); left -= w } }
  for (const [n, cy] of [['lipUp', 464], ['lipLow', 490]]) { const w = Math.min(left, g(0, cy, 15) * .6); if (w > .02) { out.push([n, w]); left -= w } }
  out.push(['head', left]); return out
}
// expression -> bones. Positions are offsets from the rest pose, in head space
export function moveFace(rig, e) {
  const put = (n, dx, dy, dz) => { const b = rig.get(n), r = rig.rest[n], h = rig.rest.head; b.position.set(r[0] - h[0] + dx, r[1] - h[1] + dy, r[2] - h[2] + dz) }
  const open = clamp(Math.max(e.open || 0, (e.joy || 0) * .9, (e.round || 0) * .6)), up = clamp((e.smile || 0) * .5 + (e.joy || 0)); rig.get('jaw').rotation.x = .12 * open
  put('lipUp', 0, .25 * open, 0); put('lipLow', 0, -.6 * open, 0)
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    put('mouth' + q, s * .35 * up, .55 * up - .5 * (e.frown || 0), 0); put('cheek' + q, s * .2 * up, 1.0 * up, .7 * up)
    const bu = e.browUp || 0, bs = e.browSad || 0, bf = e.frown || 0, j = e.joy || 0; put('browIn' + q, -s * .4 * bf, .6 * bu + .7 * bs - .8 * bf + .3 * j, 0); put('browMid' + q, 0, .8 * bu + .2 * bs - .3 * bf + .4 * j, 0); put('browOut' + q, 0, .6 * bu - .5 * bs + .2 * bf + .3 * j, 0)
    const [shut, joy] = closing(e, s), o = 1 - shut; rig.get('eye' + q).rotation.set(-.45 * (e.lookY || 0) * -1, .5 * (e.lookX || 0), 0)
    LID.forEach(([lx, ly], i) => { const t = 1 - (lx / 215) ** 2, end = joy ? 40 - 74 * t : 50 + 20 * t, y = lerp(end - (joy ? 18 : -8), ly, o), b = rig.get(`lid${i}${q}`); put(`lid${i}${q}`, 0, -(y - ly) * EZY * S, 0); b.rotation.x = shut * (joy ? .35 : 1.9) })
    put('lidLow' + q, 0, .35 * joy, 0)
  }
}
const closing = (e, s) => { const blink = clamp(Math.max((s > 0 ? e.blinkL : e.blinkR) || 0, 0)), joy = clamp(e.joy || 0); return [clamp(Math.max(blink, joy * 1.05, (e.sly || 0) * .20)), joy > blink ? joy : 0] }

const warp = u => { const s = u < .5 ? 1 : -1, a = (u < .5 ? u : 1 - u) * 2, w = a < .72 ? a / .72 * .52 : .52 + (a - .72) / .28 * .48; return s > 0 ? w / 2 : 1 - w / 2 } // most columns go to the face
export function face(b) {
  b.loft({ ts: [76, 77.5, 80, 84, ...range(88, 330, 5), ...range(333, 531, 3), ...range(532.5, 543, 1.5), 544, 544.9, 545.5, 545.85], nA: 150, caps: [true, true], bands: [[0, 'face']], line: r => lerp(1.35, 0, smooth(529, 534, r)), skin: (r, u) => faceSkin(r, warp(u)),
    extra: (r, q) => { const u = warp(q), [x] = pt(r, u); return [.5 + x / MAPW, u > .27 && u < .73 ? -1 : 1 - (r - MAP0) / MAPW] },
    point: (r, q) => { const u = warp(q), [x, z] = pt(r, u), under = 5 * smooth(503, 530, r) * smooth(545.5, 534, r) * Math.max(0, -Math.cos(u * Math.PI * 2)); return [x * S, Y(bodyRow(r - under)), z * S + DZ] },
    normalFrom: (p, n) => { const q = [p[0] / 36, (p[1] - Y(108)) / 58, p[2] / 40], l = Math.hypot(...q), m = q.map((v, i) => v / l * .88 + n[i] * .12), k = Math.hypot(...m); return m.map(v => v / k) } })
  // drawn line of the jaw, from under the ear to the chin
  for (const mirror of [false, true]) b.strand({ id: 0, mat: 'jaw', nA: 5, mirror, line: 0, calm: .9, skin: q => faceSkin(q.r, .25), pts: range(0, 1, .04).map(t => { const r = lerp(440, 528, t), [x, z] = pt(r, .252); return { r, p: [x * S + .1, Y(bodyRow(r)), z * S + DZ], n: [.9, -.35, .1], w: .25 * Math.sin(Math.PI * lerp(.04, .96, t ** .8)), th: .22, row: 0 } }) })
  // ear: helix, inner fold and concha
  const E = table([[0, 1, 31, 0], [.16, 1.06, 36.2, 0], [.30, .98, 38.3, 0], [.42, .86, 37.6, .3], [.52, .76, 35.6, .75], [.64, .62, 36.6, 0], [.76, .46, 35.2, .8], [.9, .22, 33.6, .9], [1, .02, 33.2, .9]])
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .04), nA: 30, mirror, bands: [[-1, 'skin']], line: t => t < .35 ? .9 : 0, shade: t => E(t)[2], skin: () => [['head', 1]],
    point: (t, u) => { const a = u * Math.PI * 2, [k, x] = E(t), c = Math.cos(a), s = Math.sin(a), low = clamp(-c), y = 12 * c * k, z = -(6.6 - 2.3 * low) * s * k - .16 * y; return [x - .16 * (z + 2) - (1.6 + 2.6 * low) * low * (1 - t) - 1.6 * clamp(c) ** 2 * (1 - t), Y(120.5) + y, -8.5 + z] } })
  // eyelashes stand off the lid, so they also read from the side
  const lash = [[-152, -24, -190, -26, 6], [-126, -64, -166, -76, 7], [120, -138, 168, -184, 10], [146, -134, 196, -166, 9], [186, -120, 262, -150, 12], [214, -98, 316, -112, 14], [232, -68, 330, -70, 12], [216, -32, 270, -18, 8]]
  const lidSkin = x => { let i = 0; while (i < 3 && x > LX[i + 1]) i++; const t = clamp((x - LX[i]) / (LX[i + 1] - LX[i])); return [[`lid${i}L`, 1 - t], [`lid${i + 1}L`, t]] }
  for (const mirror of [false, true]) {
    lash.forEach(([x0, y0, x1, y1, w]) => b.strand({ id: 0, mat: 'lash', nA: 6, mirror, line: 0, calm: .3, skin: () => lidSkin(x0), pts: range(0, 1, .2).map(t => { const x = lerp(x0, x1, t), y = lerp(y0, y1, t ** 1.25) + (y1 < y0 ? 10 : 4) * Math.sin(t * Math.PI), p = eyeAt(x, y, .15 + 2.1 * Math.sin(t * 1.5)); return { p, n: [.25, .25, 1], w: w * EZX * S * 1.25 * (1 - t) ** .8 + .03, th: .18, row: 0 } }) }))
    // the lid edge itself has thickness
    b.strand({ id: 0, mat: 'lash', nA: 6, mirror, line: 0, calm: .3, skin: q => lidSkin(q.x), pts: range(0, 1, .06).map(t => { const T = table([[0, -160, -8], [.18, -112, -70], [.45, 0, -112], [.72, 112, -116], [.9, 196, -86], [1, 226, -58]]), [x, y] = T(t); return { x, p: eyeAt(x, y, .2), n: [.1, .3, 1], w: (6 + 12 * Math.sin(t * 2.6)) * EZX * S, th: .42 * Math.sin(Math.PI * lerp(.08, .92, t)), row: 0 } }) })
  }
}
// below row 533 the chin closes to a small rounded end
const pt = (r, u) => { const [x, z] = pt0(r, u); return r > 533 ? [x, lerp(122, z, Math.max(.02, 1 - (r - 533) / 13) ** .56)] : [x, z] }
function pt0(r, u) {
  const w = hw(r), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = edge(r)
  if (c > -1e-9) { const x = w * s, k = smooth(.0, .3, c); return [x, lerp(e + (calm(x * .97, r) - e) * Math.min(1, c * 3.2), calm(x, r), k)] }
  return [w * s, e + (Math.min(e, back(r)[0]) - e) * -c]
}
export const EXPR = { smile: .5, joy: 0, round: 0, frown: 0, browUp: 0, browSad: 0, blinkL: 0, blinkR: 0, open: 0, lookX: 0, lookY: 0, sly: 0 }
const SKIN = '#fde8da', LASH = '#33141a'
const blob = (ctx, x, y, r, c, a, sy = 1) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore() }
const taper = (ctx, pts, w, color) => { ctx.fillStyle = color; const n = 26, P = t => { const m = pts.length - 1, f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(m, i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }, L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, p = P(t), q = P(Math.min(1, t + .01)), o = P(Math.max(0, t - .01)), l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, h = w * Math.sin(Math.PI * lerp(.04, .96, t)) ** .7 / 2; L.push([p[0] - (q[1] - o[1]) / l * h, p[1] + (q[0] - o[0]) / l * h]); R.unshift([p[0] + (q[1] - o[1]) / l * h, p[1] - (q[0] - o[0]) / l * h]) } ctx.beginPath(); for (const p of [...L, ...R]) ctx.lineTo(...p); ctx.fill() }
export function paintFace(ctx, e, hairShadow = 1) {
  const W = ctx.canvas.width, k = W / MAPW; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = SKIN; ctx.fillRect(0, 0, W, W); ctx.setTransform(k, 0, 0, k, W / 2, -MAP0 * k)
  for (const s of [-1, 1]) { blob(ctx, s * 100, 410, 40, '250,150,122', .30 + .28 * e.joy, .72); blob(ctx, s * 118, 372, 46, '244,150,120', .22, .8); blob(ctx, s * 44, 338, 34, '232,150,132', .20, 1.1)
    for (const i of [-1, 0, 1]) taper(ctx, [[s * (100 + i * 11) + 5, 402], [s * (100 + i * 11) - 4, 414]], 2, `rgba(222,104,86,${.18 + .5 * e.joy})`) }
  blob(ctx, 0, 520, 40, '240,170,150', .22, .5)
  if (hairShadow) { // shadow of the swept fringe, one step off its real tips
    const f = c => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-180, 200); for (const [x, y] of [[-180, 440], [-152, 430], [-146, 372], [-140, 340], [-128, 366], [-122, 326], [-106, 362], [-96, 322], [-82, 358], [-74, 318], [-60, 356], [-46, 318], [-24, 372], [-12, 372], [6, 318], [26, 344], [42, 262], [60, 250], [98, 276], [136, 312], [152, 352], [150, 420], [158, 424], [166, 340], [180, 340], [180, 200]]) ctx.lineTo(x, y); ctx.closePath(); ctx.fill() }; f('rgba(216,150,138,.62)') }
  for (const s of [-1, 1]) eye(ctx, e, s); for (const s of [-1, 1]) brow(ctx, e, s)
  nose(ctx); mouth(ctx, e)
}
function nose(ctx) {
  blob(ctx, -3, 410, 13, '246,168,146', .42, 1.2); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(3.4, 404, 1.7, 3.6, .15, 0, 7); ctx.fill()
  ctx.fillStyle = 'rgba(214,132,116,.75)'; ctx.beginPath(); ctx.moveTo(-1.5, 416); ctx.quadraticCurveTo(-8, 427, -7, 430); ctx.quadraticCurveTo(-3, 433.5, 1.5, 431.5); ctx.quadraticCurveTo(-1, 425, -1.5, 416); ctx.fill(); taper(ctx, [[-2.4, 422], [-1.6, 427], [-1.8, 432.5]], 2.3, '#7a3f36'); taper(ctx, [[5, 432.5], [8, 431]], 1.2, 'rgba(150,84,72,.6)')
}
function eye(ctx, e, s) {
  const [shut, joy] = closing(e, s), o = 1 - shut
  ctx.save(); ctx.translate(s * EX, EY); ctx.scale(s * EZX, EZY * (1 + .14 * e.round * o)); const yb = SHUT, L = y => lerp(yb, y, o)
  if (o > .06) {
    ctx.save(); ctx.beginPath(); ctx.moveTo(-157, L(6)); ctx.quadraticCurveTo(-140, L(-40), -100, L(-60)); ctx.bezierCurveTo(-50, L(-88), 20, L(-100), 104, L(-92)); ctx.quadraticCurveTo(170, L(-76), 208, L(-54)); ctx.bezierCurveTo(206, L(0), 190, 30, 168, 58); ctx.bezierCurveTo(130, 96, 60, 102, -40, 100); ctx.bezierCurveTo(-110, 90, -152, 50, -157, L(6)); ctx.closePath()
    const w = ctx.createLinearGradient(0, L(-90), 0, 100); w.addColorStop(0, '#dfe0ec'); w.addColorStop(.5, '#fbfafb'); w.addColorStop(1, '#ffffff'); ctx.fillStyle = w; ctx.fill(); ctx.clip()
    blob(ctx, -146, 26, 34, '240,140,124', .55); blob(ctx, 196, -10, 40, '240,150,130', .35)
    ctx.save(); ctx.translate(e.lookX * s * 40, e.lookY * 26); const q = 1 - .12 * e.round; ctx.scale(q, q); const el = (x, y, a, b, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill() }
    el(0, -10, 113, 115, '#3f120f'); el(0, -9, 104, 107, '#8c2c0c'); const g = ctx.createLinearGradient(0, -104, 0, 94); g.addColorStop(0, '#a2300a'); g.addColorStop(.36, '#d8560e'); g.addColorStop(.58, '#f28a1f'); g.addColorStop(1, '#ffb546'); el(0, -9, 97, 100, g)
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, -9, 97, 100, 0, 0, 7); ctx.clip()
    for (let i = 0; i < 56; i++) { const a = i / 56 * 6.283, r0 = 40 + 9 * Math.sin(i * 5.3), r1 = 74 + 18 * Math.abs(Math.sin(i * 2.7)), dn = Math.sin(a) > -.1; ctx.strokeStyle = i % 2 ? `rgba(120,34,6,${dn ? .20 : .28})` : `rgba(255,216,130,${dn ? .55 : .16})`; ctx.lineWidth = i % 3 ? 2.6 : 4.2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, -9 + Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, -9 + Math.sin(a) * r1); ctx.stroke() }
    blob(ctx, 4, 66, 66, '255,214,120', .95, .72); ctx.strokeStyle = 'rgba(255,238,184,.75)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(2, -9, 80, 84, 0, .55, 2.35); ctx.stroke()
    ctx.strokeStyle = 'rgba(110,30,8,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -12, 43, 52, 0, 0, 7); ctx.stroke(); el(0, -12, 32, 42, '#5a160c'); el(0, -12, 24, 34, '#8f2c0f'); el(0, -2, 15, 20, '#c4511a')
    ctx.fillStyle = 'rgba(66,14,8,.50)'; ctx.beginPath(); ctx.moveTo(-130, -130); ctx.lineTo(130, -130); ctx.lineTo(130, L(-34) + 0); ctx.quadraticCurveTo(0, L(-66), -130, L(-22)); ctx.fill(); el(38 * s, -58, 30, 13, 'rgba(255,190,150,.55)', .25 * s); ctx.restore()
    el(-74 * s, -14, 35, 21, '#fff', -.24 * s); el(-44 * s, 18, 9, 9, '#fff'); el(66 * s, 34, 12, 19, 'rgba(255,246,220,.95)', -.35 * s); ctx.restore()
    ctx.fillStyle = 'rgba(96,84,128,.36)'; ctx.beginPath(); ctx.moveTo(-170, L(-120)); ctx.lineTo(220, L(-120)); ctx.lineTo(214, L(-14)); ctx.quadraticCurveTo(140, L(-42), 40, L(-58)); ctx.quadraticCurveTo(-70, L(-46), -165, L(16)); ctx.fill(); ctx.restore()
    taper(ctx, [[-100, 92], [-40, 104], [20, 108], [84, 103], [140, 82]], 9, LASH); taper(ctx, [[-60, 96], [10, 100], [70, 96]], 3, 'rgba(255,226,214,.9)'); for (const [x, y, d] of [[96, 100, 16], [124, 90, 20], [150, 74, 22], [-84, 97, 10]]) taper(ctx, [[x, y], [x + (x > 0 ? d * .5 : -4), y + d * .5], [x + (x > 0 ? d : -9), y + d * .7]], 7, LASH)
    taper(ctx, [[-70, 122], [10, 130], [110, 118]], 3, 'rgba(206,124,108,.5)')
  }
  if (shut < .94) {
    const g = ctx.createLinearGradient(-170, 0, 250, 0); g.addColorStop(0, '#4a1a1c'); g.addColorStop(.25, '#26101a'); g.addColorStop(.72, '#2c1119'); g.addColorStop(1, '#7a2417'); ctx.fillStyle = g; ctx.beginPath()
    ctx.moveTo(-176, L(6) + 2); ctx.quadraticCurveTo(-156, L(-44), -110, L(-90)); ctx.bezierCurveTo(-50, L(-132), 40, L(-150), 124, L(-140)); ctx.quadraticCurveTo(190, L(-126), 230, L(-96)); ctx.quadraticCurveTo(262, L(-80), 292, L(-78)); ctx.quadraticCurveTo(258, L(-60), 246, L(-46)); ctx.quadraticCurveTo(220, L(10), 174, L(50)); ctx.quadraticCurveTo(204, L(0), 207, L(-54)); ctx.bezierCurveTo(150, L(-86), 100, L(-94), 20, L(-93)); ctx.bezierCurveTo(-70, L(-84), -120, L(-52), -176, L(6) + 4); ctx.fill()
    if (o > .5) { for (const [x, y, d] of [[-60, -112, 26], [0, -126, 30], [70, -130, 34], [130, -122, 30]]) taper(ctx, [[x, L(y)], [x + d, L(y + 6)], [x + d * 2, L(y + 18)]], 3.5, 'rgba(150,84,84,.55)')
      taper(ctx, [[-168, L(-96)], [-130, L(-146)], [-50, L(-176)], [40, L(-186)], [120, L(-178)]], 9, 'rgba(170,86,76,.85)'); taper(ctx, [[-150, L(-128)], [-90, L(-172)], [0, L(-196)]], 12, 'rgba(238,170,150,.55)') }
  } else {
    const up = joy ? 1 : -1, y = up > 0 ? 40 : 50, h = up > 0 ? -74 : 20; ctx.fillStyle = LASH; ctx.beginPath(); ctx.moveTo(-166, y + 14); ctx.quadraticCurveTo(0, y + h * 2, 204, y - 2); ctx.quadraticCurveTo(236, y + 6, 262, y + (up > 0 ? 18 : -16)); ctx.quadraticCurveTo(230, y + 32, 192, y + 26); ctx.quadraticCurveTo(0, y + h * 2 + 42, -166, y + 14); ctx.fill()
    taper(ctx, [[-130, y + h - 34], [0, y + h * 1.2 - 44], [140, y + h * .7 - 34]], 6, 'rgba(190,104,92,.6)')
  }
  ctx.restore()
}
function brow(ctx, e, s) {
  ctx.save(); ctx.translate(s * 81, 302 - 10 * e.browUp - 4 * e.joy + 5 * e.frown - (s > 0 ? 8 : 0) * e.sly); ctx.scale(s, 1); ctx.rotate(.26 * e.browSad - .22 * e.frown + .05 * e.joy)
  ctx.beginPath(); ctx.moveTo(-49, 13); ctx.quadraticCurveTo(-34, -5, 0, -10); ctx.quadraticCurveTo(28, -14, 52, -10); ctx.quadraticCurveTo(14, -6, -10, 0); ctx.quadraticCurveTo(-30, 6, -49, 13); ctx.closePath(); ctx.fillStyle = '#aeb1bd'; ctx.strokeStyle = '#4b4c57'; ctx.lineWidth = 1.7; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke()
  ctx.clip(); for (let i = 0; i < 13; i++) { const x = -46 + i * 7; taper(ctx, [[x, 12 - i * .9], [x + 7, 0 - i * .7], [x + 15, -9 - i * .1]], 1.3, i % 2 ? 'rgba(110,112,126,.45)' : 'rgba(226,227,235,.6)') } ctx.restore()
}
function mouth(ctx, e) {
  const open = clamp(Math.max(e.open, e.joy * .95, e.round * .55)), r = e.round, w = lerp(lerp(28, 38, clamp(e.smile + e.joy)), 13, r * (1 - e.joy)), c = lerp(1, 11, clamp(e.smile + e.joy * .5)) - 11 * e.frown, y = 473, k = 4 * e.sly
  const lip = (ly, a) => { blob(ctx, 0, ly, 20, '236,128,112', a, .34); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-3, ly - 1.4, 6, 1.3, 0, 0, 7); ctx.fill() }
  if (open < .08) { const a = [-w, y - c * .35 + k * .5], z = [w, y - c * .35 - k]; blob(ctx, 0, y - 4 + c * .3, 17, '236,140,122', .4, .3); lip(y + 10 + c * .4, .62); taper(ctx, [a, [-w * .5, y + c * .30], [-3, y + c * .46], [0, y + c * .40], [3, y + c * .46], [w * .5, y + c * .30 - k * .4], z], 3.4, '#7a322f'); for (const [p, s] of [[a, -1], [z, 1]]) taper(ctx, [[p[0] - s * 1.5, p[1] - 3], [p[0] + s * 1.5, p[1]], [p[0] - s * .5, p[1] + 3.5]], 1.9, 'rgba(160,84,74,.8)'); taper(ctx, [[-7, y + 18 + c * .4], [0, y + 19.5 + c * .4], [7, y + 18 + c * .4]], 1.5, 'rgba(206,120,104,.7)'); return }
  const h = open * lerp(27, 23, r), top = y - 4 - c * .2; blob(ctx, 0, y + h + 4, 20, '236,128,112', .5, .34); ctx.save(); ctx.beginPath(); ctx.moveTo(-w, top); ctx.quadraticCurveTo(-w * .4, y + c * .2 - r * 10, 0, y + c * .22 - r * 11); ctx.quadraticCurveTo(w * .4, y + c * .2 - r * 10, w, top); ctx.bezierCurveTo(w * .95, y + h * .85, w * .45, y + h, 0, y + h); ctx.bezierCurveTo(-w * .45, y + h, -w * .95, y + h * .85, -w, top); ctx.closePath()
  const g = ctx.createLinearGradient(0, y - 6, 0, y + h); g.addColorStop(0, '#5e1622'); g.addColorStop(1, '#a23a40'); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#f0837c'; ctx.beginPath(); ctx.ellipse(0, y + h * 1.04, w * .62, h * .50, 0, 0, 7); ctx.fill(); taper(ctx, [[0, y + h * .62], [0, y + h]], 2.4, 'rgba(200,84,82,.8)'); if (e.joy > .3 || e.open > .4) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-w * .86, top); ctx.lineTo(w * .86, top); ctx.quadraticCurveTo(w * .5, y + 6.5 + c * .3, 0, y + 7 + c * .3); ctx.quadraticCurveTo(-w * .5, y + 6.5 + c * .3, -w * .86, top); ctx.fill() } ctx.restore()
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#7a322f'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); taper(ctx, [[-10, y + h + 5], [0, y + h + 6.5], [10, y + h + 5]], 1.8, 'rgba(206,110,96,.7)')
}
