import { table, range, Y, lerp, clamp, smooth, MAT } from './geo.js'
import { FACE as LK, BANGS } from './look.js'
import { ROW0, STEP, HALF_WIDTH, DEPTH } from './face-depth.js'
// The head sheet is drawn 1/0.208 times larger than the body sheet
export const S = .208, bodyRow = r => 59.5 + (r - 76) * S
const low = r => r > 340 ? 340 + (r - 340) * LK.chin : r, FY = r => Y(bodyRow(low(r))), // 下巴：照正面參考圖量的半寬（高度, 半寬），收成尖的
  CHIN = table([[122, 30.2], [130, 28.2], [138, 24.4], [144, 19.8], [149, 14.2], [152.5, 9.2], [155.3, 5], [156.5, 3], [157, 1.2]]),
  FX = r => { const k = smooth(440, 480, r), j = lerp(1, LK.jaw, smooth(380, 500, r)); return S * (k ? lerp(j, clamp(CHIN(bodyRow(low(r)))[0] / (S * Math.max(hw(r), 1)), .35, 1.1), k) : j) }
const DZ = 2, MAPW = 352, MAP0 = 230
// 下巴尖端放圓：最下面一段的半寬照橢圓收，不照原始資料的 V 字
const hw = r => Math.max(r > 533 ? 0 : hw0(r), r > 500 ? 64 * Math.max(.0004, 1 - ((r - 492) / 54) ** 2) ** .5 : 0)
const hw0 = r => { const f = clamp((r - ROW0) / STEP, 0, HALF_WIDTH.length - 1), i = Math.min(HALF_WIDTH.length - 2, Math.floor(f)); return lerp(HALF_WIDTH[i], HALF_WIDTH[i + 1], f - i) + 11.5 * Math.exp(-(((r - 486) / 36) ** 2)) + (LK.cheek || 0) * Math.exp(-(((r - 462) / 36) ** 2)) }
// 臉的深度：原始資料是每 3 格一個整數，直接連線側臉會一折一折。先抹平，再用平滑曲面（三次 B 樣條）取值
const BLUR = [-3, -2, -1, 0, 1, 2, 3].map(i => Math.exp(-i * i / 3.4)), pick = (a, i) => a[clamp(i, 0, a.length - 1)]
const run = (n, get) => Array.from({ length: n }, (_, i) => { let s = 0, w = 0; BLUR.forEach((k, q) => { s += k * get(i + q - 3); w += k }); return s / w })
const SOFT = (() => { const V = DEPTH.map((R, i) => R.map((_, j) => run1(i, j))); return V.map(R => run(R.length, j => R[clamp(Math.abs(j), 0, R.length - 1)])) })()
function run1(i, j) { let s = 0, w = 0; for (let q = -3; q <= 3; q++) { const k = Math.exp(-q * q / 3.4); s += k * pick(DEPTH, i + q)[j]; w += k } return s / w }
const B3 = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
const grid = (x, r) => { const f = clamp((r - ROW0) / STEP, 0, SOFT.length - 1.001), g = clamp(Math.abs(x) / STEP, 0, SOFT[0].length - 1.001), i = Math.floor(f), j = Math.floor(g), a = B3(f - i), c = B3(g - j); let s = 0; for (let p = 0; p < 4; p++) { const R = pick(SOFT, i + p - 1); for (let q = 0; q < 4; q++) s += a[p] * c[q] * R[clamp(Math.abs(j + q - 1), 0, R.length - 1)] } return s }
// 側面中線：[高度, 深度, 往兩旁影響多寬]。額頭 → 鼻樑 → 圓的鼻尖 → 嘴唇 → 往前一點的圓下巴
const SIDE = [[284, 186.4, 60], [312, 182, 50], [336, 175.5, 34], [354, 172, 26], [368, 171.4, 22], [382, 174.6, 20], [396, 184, 18], [406, 193, 16], [415, 199, 14], [423, 195.5, 14], [432, 186, 17], [442, 175.8, 22], [451, 170.2, 26], [460, 170.4, 28], [467, 170.2, 28], [473, 163.4, 30], [479, 162.6, 30], [486, 159.4, 32], [494, 151.6, 36], [502, 149.4, 40], [508, 149.6, 42], [516, 147, 44], [526, 142, 46], [534, 135.5, 46], [541, 127.5, 46], [546, 119, 46]]
const side = r => { const n = SIDE.length - 1; let i = 0; while (i < n - 1 && SIDE[i + 1][0] < r) i++; const [r0, v0, w0] = SIDE[i], [r1, v1, w1] = SIDE[i + 1], h = r1 - r0, t = clamp((r - r0) / h), m = k => k < 1 ? (SIDE[1][1] - SIDE[0][1]) / (SIDE[1][0] - SIDE[0][0]) : k >= n ? (SIDE[n][1] - SIDE[n - 1][1]) / (SIDE[n][0] - SIDE[n - 1][0]) : (SIDE[k + 1][1] - SIDE[k - 1][1]) / (SIDE[k + 1][0] - SIDE[k - 1][0]); return [(2 * t ** 3 - 3 * t * t + 1) * v0 + (t ** 3 - 2 * t * t + t) * h * m(i) + (3 * t * t - 2 * t ** 3) * v1 + (t ** 3 - t * t) * h * m(i + 1), lerp(w0, w1, t)] }
const depth = (x, r) => { const k = smooth(270, 300, r); if (!k) return grid(x, r); const [v, w] = side(r); return grid(x, r) + k * (v - grid(0, r)) * Math.exp(-((x / w) ** 2)) }
// fullness that a front and a side drawing do not show: seen from three quarters the outline dips at the eye, rounds out over the cheek and runs softly to the chin
const g2 = (x, r, cx, cr, sx, sr) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - ((r - cr) / sr) ** 2)
const full = (x, r) => 21 * g2(x, r, 122, 400, 46, 42) + 6 * g2(x, r, 116, 346, 34, 24) + 14 * g2(x, r, 86, 460, 38, 34) + 5 * g2(x, r, 52, 502, 26, 24)
// 嘴角往後收，側面才看得到嘴在笑。要在下半臉放圓之後才減，不然會被填回去
const nook = (x, r) => 15 * g2(x, r, 44, 470, 24, 15)
// 下半臉的橫切面放圓：原始資料的切面是三角形（中間高、兩邊直直斜下去），正面看不出來，但從上往下看、斜著看時下巴就是尖的。往橢圓靠；嘴以下再比橢圓更飽滿（P 越大越方），不然每一層都圓、疊起來的外框往下看還是 V 字
const calm = (x, r) => { const v = calm0(x, r) + full(x, r), k = smooth(412, 484, r); if (!k || r > 545) return v - nook(x, r); const e = edge(r), q = calm0(0, r), t = clamp(Math.abs(x) / Math.max(hw(r), 1)), P = 2 + .25 * smooth(425, 462, r) + .7 * smooth(478, 518, r); return v + k * Math.max(0, e + (q - e) * (1 - t ** P) ** (1 / P) - v) - nook(x, r) }
const calm0 = (x, r) => { const e = Math.exp(-(((Math.abs(x) - 82) / 50) ** 2) - ((r - 360) / 42) ** 2), k = clamp(e * 1.5); if (k < .02) return depth(x, r); let s = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const w = Math.exp(-(i * i + j * j) / 9); s += w * depth(x + i * 9, r + j * 9); n += w } return lerp(depth(x, r), s / n, k) }
const surf = (x, r, out = 0) => [x * FX(r), FY(r), calm(x, r) * S + DZ + out]
const jaw = table([[418, -6], [440, -1], [462, 6], [482, 15], [500, 33], [514, 56], [525, 82], [534, 104], [545, 118]]), edge = r => jaw(r)[0]
const back = table([[76, 20], [88, 87], [100, 112], [124, 146], [148, 165], [184, 185], [220, 196], [256, 200], [292, 198], [328, 189], [364, 172], [390, 145], [410, 60], [430, -14], [455, -6], [480, 14], [505, 36], [526, 52], [538, 88], [546, 124]].map(([r, v]) => [r, r < 420 ? -v : v]))

// ---- facial bones. Eye space: x toward the outer corner, y down, in pixels of the enlarged eye study
const EX = LK.eyeX, EY = LK.eyeY, Z = 1 / 4.533, EZX = Z * 1.03 * LK.eye, EZY = Z * 1.03 * LK.eye, SHUT = 58, TC = Math.cos(LK.tilt), TS = Math.sin(LK.tilt)
const LID = [[-152, 0], [-78, -92], [10, -124], [104, -128], [205, -82]], LX = LID.map(l => l[0])
const eyeAt = (lx, ly, out) => surf(EX + (lx * TC + ly * TS) * EZX, EY + (ly * TC - lx * TS) * EZY, out)
// 眼眶：照座標圍一圈，臉的網格沿這一圈挖開；眼白內凹、虹膜、睫毛、眉毛都是獨立的面（以前整顆眼睛畫在臉皮上，一轉角度就穿幫）
const LU = LK.lidUp ?? 1, LL = LK.lidLow ?? 1, bez = (P, n) => range(0, 1, 1 / n).map(t => { let q = P; while (q.length > 1) q = q.slice(1).map((v, i) => [lerp(q[i][0], v[0], t), lerp(q[i][1], v[1], t)]); return q[0] })
const UP = [...bez([[-157, 6], [-140, -40 * LU], [-100, -62 * LU]], 6), ...bez([[-100, -62 * LU], [-50, -90 * LU], [20, -102 * LU], [104, -93 * LU]], 12).slice(1), ...bez([[104, -93 * LU], [170, -76 * LU], [208, -50 * LU]], 6).slice(1)]
const DOWN = [...bez([[-157, 6], [-152, 50 * LL], [-110, 90 * LL], [-40, 100 * LL]], 10), ...bez([[-40, 100 * LL], [60, 102 * LL], [130, 96 * LL], [168, 58 * LL]], 10).slice(1), ...bez([[168, 58 * LL], [190, 30 * LL], [206, 0], [208, -50 * LU]], 6).slice(1)]
const RIM = [...UP, ...DOWN.slice(1, -1).reverse()], along = L => x => { let i = 0; while (i < L.length - 2 && L[i + 1][0] < x) i++; const [a, b] = [L[i], L[i + 1]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1))) }, topY = along(UP), lowY = along(DOWN)
const toEye = (x, r) => { const dx = (x - EX) / EZX, dy = (r - EY) / EZY; return [dx * TC - dy * TS, dx * TS + dy * TC] }
const inRim = (x, y) => x > -157 && x < 208 && y > topY(x) && y < lowY(x)
const onRim = (x, y) => { let b = 1e9, o; for (let i = 0; i < RIM.length; i++) { const p = RIM[i], q = RIM[(i + 1) % RIM.length], d = [q[0] - p[0], q[1] - p[1]], t = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)), e = [p[0] + d[0] * t, p[1] + d[1] * t], l = (e[0] - x) ** 2 + (e[1] - y) ** 2; if (l < b) { b = l; o = e } } return o }
// 閉眼：下眼皮抬起來一半、變平，上眼皮落到同一條線。五根骨頭之間用直線內插會跟眼眶的弧線對不上（露眼白、線有折角），所以權重照「這一點該移動多少」反過來算
const RISE = 62, shutY = x => { const y = lowY(clamp(x, -157, 208)); return y - RISE * clamp((y + 20) / 122) }, drop = x => shutY(x) - topY(clamp(x, -157, 208))
const lidW = x => { let i = 0; while (i < 3 && x > LX[i + 1]) i++; let t = clamp((x - LX[i]) / (LX[i + 1] - LX[i])); const a = drop(LX[i]), b = drop(LX[i + 1]); if (Math.abs(a - b) > 12) t = clamp((a - drop(clamp(x, LX[0], LX[4]))) / (a - b)); return [[`lid${i}`, 1 - t], [`lid${i + 1}`, t]] }
// 眼皮附近的皮膚跟著眼皮骨頭走，越遠越少
const lidSkinAt = (x, y) => { if (x < -200 || x > 260) return []; const f = smooth(-200, -150, x) * smooth(260, 208, x), up = topY(clamp(x, -157, 208)) - y, dn = y - lowY(clamp(x, -157, 208)); if (up >= -1) return lidW(x).map(([n, w]) => [n, w * f * Math.exp(-((Math.max(0, up) / 36) ** 2))]); if (dn >= -1) return [['lidLow', f * clamp((lowY(clamp(x, -157, 208)) + 20) / 122) * Math.exp(-((Math.max(0, dn) / 32) ** 2))]]; return [] }
const normalOf = p => { const q = [p[0] / 36, (p[1] - Y(108)) / 58, p[2] / 40 * (p[2] > 0 ? LK.flat : 1)], l = Math.hypot(...q); return q.map(v => v / l) }
MAT.brow ||= [0x8f8790, 0x6d6670, 8]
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
  const open = clamp(Math.max(e.open || 0, (e.joy || 0) * .9, (e.round || 0) * .6)), up = clamp((e.smile || 0) * .5 + (e.joy || 0)); rig.get('jaw').rotation.x = .09 * open
  put('lipUp', 0, .25 * open, 0); put('lipLow', 0, -.6 * open, 0)
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    put('mouth' + q, s * .35 * up, .55 * up - .5 * (e.frown || 0), 0); put('cheek' + q, s * .2 * up, 1.0 * up, .7 * up)
    const bu = e.browUp || 0, bs = e.browSad || 0, bf = e.frown || 0, j = e.joy || 0; put('browIn' + q, -s * .5 * bf, 1.6 * bu + 1.7 * bs - 2.1 * bf + .6 * j, .2 * bf); put('browMid' + q, 0, 2 * bu + .1 * bs - .9 * bf + .9 * j, 0); put('browOut' + q, 0, 1.6 * bu - 1.5 * bs + .5 * bf + .5 * j, 0)
    const [shut, joy] = closing(e, s), o = 1 - shut; rig.get('eye' + q).rotation.set(-.45 * (e.lookY || 0) * -1, .5 * (e.lookX || 0), 0)
    LID.forEach(([lx], i) => { const t = 1 - (lx / 215) ** 2, y0 = topY(lx), end = joy ? 56 - 66 * t + 40 * smooth(-50, -150, lx) : shutY(lx) + 17, y = lerp(end, y0, o), b = rig.get(`lid${i}${q}`); put(`lid${i}${q}`, 0, -(y - y0) * EZY * S, .5 * shut); b.rotation.x = 0 })
    put('lidLow' + q, 0, joy ? shut * 120 * EZY * S : shut * RISE * EZY * S, 0)
  }
}
const closing = (e, s) => { const blink = clamp(Math.max((s > 0 ? e.blinkL : e.blinkR) || 0, 0)), joy = clamp(e.joy || 0); return [clamp(Math.max(blink, joy * 1.05, (e.sly || 0) * .20)), joy > blink ? joy : 0] }

const warp = u => { const s = u < .5 ? 1 : -1, a = (u < .5 ? u : 1 - u) * 2, w = a < .72 ? a / .72 * .52 : .52 + (a - .72) / .28 * .48; return s > 0 ? w / 2 : 1 - w / 2 } // most columns go to the face
export function face(b) {
  b.tag('base'); const V0 = b.p.length / 3, I0 = b.ix.length
  b.loft({ ts: [76, 77.5, 80, 84, ...range(88, 328, 4), ...range(330, 531, 2), ...range(532, 543, 1), 544, 544.9, 545.5, 545.85], nA: 216, caps: [true, true], bands: [[0, 'face']], shade: r => -1.2 * smooth(496, 514, r), line: r => lerp(1.35, 1, smooth(500, 520, r)) * (1 - .7 * smooth(537, 543, r)), skin: (r, u) => faceSkin(r, warp(u)),
    extra: (r, q) => { const u = warp(q), [x] = pt(r, u); const back = u > .27 && u < .73; return [.5 + x / MAPW, back ? -1 : 1 - (r - MAP0) / MAPW, back ? -1 : 0] },
    point: (r, q) => { const u = warp(q), [x, z] = pt(r, u), under = 5 * smooth(503, 530, r) * smooth(545.5, 534, r) * Math.max(0, -Math.cos(u * Math.PI * 2)); return [x * FX(r), FY(r - under), z * S + DZ] },
    // 下顎線以上的嘴和下巴當成朝前、不朝下，側面看時影子才不會爬到嘴邊；下顎線以下照舊
    normalFrom: (p, n) => { const low = p[2] > 0 ? smooth(118, 132, 746 - p[1]) * smooth(157, 153, 746 - p[1]) : 0, q = [p[0] / 36 * (1 + .8 * low), (p[1] - Y(108)) / 58 * (1 - 1.15 * low), p[2] / 40 * (p[2] > 0 ? LK.flat * (1 - .6 * low) : 1)], l = Math.hypot(...q), w = .12 * (1 - .9 * low), under = smooth(-.78, -.9, n[1]) * smooth(128, 142, 746 - p[1]), w1 = Math.max(w, under), m = q.map((v, i) => v / l * (1 - w1) + n[i] * w1), k = Math.hypot(...m); return m.map(v => v / k) } })
  eyes(b, V0, I0)
  // ear: helix, inner fold and concha
  const E = table([[0, 1, 31, 0], [.16, 1.06, 36.2, 0], [.30, .98, 38.3, 0], [.42, .86, 37.6, 0], [.52, .76, 36.6, 0], [.64, .62, 36.4, 0], [.76, .46, 35.2, .8], [.9, .22, 33.6, .9], [1, .02, 33.2, .9]])
  // 右耳整個在頭髮底下，做小一點、貼近頭，仰視時才不會從髮片下緣露出半截
  const earAt = (t, a, mirror) => { const [k0, x0] = E(t), k = mirror ? k0 * .6 : k0, x = mirror ? x0 - 3 : x0, c = Math.cos(a), s = Math.sin(a), low = clamp(-c), y = 12 * c * k * (1 - .3 * low * smooth(.04, .3, t)), z = -(6.6 - 2.3 * low) * s * k - .16 * y; return [x - .16 * (z + 2) - (1.6 + 2.6 * low) * low * (1 - t) - 1.6 * clamp(c) ** 2 * (1 - t), Y(120.5) + y, -8.5 + z] }
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .04), nA: 30, mirror, bands: [[-1, 'skin']], line: t => t < .35 ? .9 : 0, shade: (t, u) => E(t)[2] + .8 * smooth(.4, .5, t) * smooth(.62, .54, t) * smooth(-.1, .5, Math.cos(u * Math.PI * 2 + .7)), skin: () => [['head', 1]],
    point: (t, u) => earAt(t, u * Math.PI * 2, mirror) })
  // 正面看得到的耳廓線：少了它，耳朵跟臉頰同色會像臉多出一塊方角
  { const P = range(0, 1, .05).map(q => { const p = earAt(.13, lerp(325, 205, q) / 57.3, false); return { p: [p[0], p[1], p[2] + .25], n: [.3, 0, .95], w: .3 * Math.sin(Math.PI * lerp(.06, .94, q)) ** .6, th: .14, row: 0 } }); b.strand({ id: 0, mat: 'fold', nA: 5, line: 0, calm: .9, skin: () => [['head', 1]], pts: P }) }
  // 左耳的內折線，照左側面原圖描：[前後 0～1, 上下 0～1]。外圈內緣、下方收線、中間的「)」、耳屏
  const EAR = []; for (let t = .1; t <= 1; t += .02) for (let a = 0; a < 360; a += 4) { const p = earAt(t, a / 57.3, false); EAR.push(p) } const lim = k => [Math.min(...EAR.map(p => p[k])), Math.max(...EAR.map(p => p[k]))], [y0, y1] = lim(1), [z0, z1] = lim(2)
  const onEar = (u, v) => { const y = lerp(y1, y0, v), z = lerp(z1, z0, u), q = EAR.reduce((m, p) => { const d = (p[1] - y) ** 2 + (p[2] - z) ** 2 - p[0] * .02; return d < m[0] ? [d, p] : m }, [1e9])[1]; return [q[0], y, z] }
  for (const [w, ...q] of [[.3, [.32, .24], [.38, .14], [.57, .08], [.70, .10], [.84, .21], [.89, .27], [.82, .37], [.84, .45], [.74, .56]], [.24, [.86, .49], [.68, .62], [.41, .67], [.13, .75]], [.3, [.21, .34], [.33, .34], [.49, .37], [.58, .45], [.57, .54], [.46, .63], [.40, .66]], [.24, [.22, .37], [.30, .52], [.28, .60], [.15, .74]]]) { const T = table(q.map(([u, v], i) => [i, u, v])), m = q.length - 1, X = range(0, m, .2).map(i => onEar(...T(i))), sx = X.map((_, i) => { const S = X.slice(Math.max(0, i - 3), i + 4); return S.reduce((a, p) => a + p[0], 0) / S.length })
    b.strand({ id: 0, mat: 'fold', nA: 5, line: 0, calm: .9, skin: () => [['head', 1]], pts: X.map((p, i) => ({ p: [Math.max(sx[i], p[0]) + .2, p[1], p[2]], n: [1, 0, 0], w: w * Math.sin(Math.PI * lerp(.08, .92, i / (X.length - 1))) ** .6, th: .14, row: 0 })) }) }
}
// 挖開眼眶、補上眼白、虹膜、睫毛、眉毛
function eyes(b, V0, I0) {
  const n = b.p.length / 3, E = new Array(n), IN = new Uint8Array(n), set = (i, L) => { const w = L.filter(q => q[1] > 1e-3).sort((x, y) => y[1] - x[1]).slice(0, 4), t = w.reduce((q, v) => q + v[1], 0); for (let k = 0; k < 4; k++) { b.si[i * 4 + k] = w[k] ? b.bi[w[k][0]] : 0; b.sw[i * 4 + k] = w[k] ? w[k][1] / t : 0 } }, name = Object.fromEntries(Object.entries(b.bi).map(([k, v]) => [v, k]))
  for (let i = V0; i < n; i++) { const r = b.a[i * 4 + 1], z = b.p[i * 3 + 2]; if (z < 0 || r < 270 || r > 460) continue; const x = b.p[i * 3] / FX(r); E[i] = [...toEye(Math.abs(x), r), x < 0 ? -1 : 1]; IN[i] = inRim(E[i][0], E[i][1]) ? 1 : 0 }
  const keep = [], snap = new Set(); for (let f = I0; f < b.ix.length; f += 3) { const T = [b.ix[f], b.ix[f + 1], b.ix[f + 2]], k = IN[T[0]] + IN[T[1]] + IN[T[2]]; if (k === 3) continue; keep.push(...T); if (k) T.forEach(i => IN[i] && snap.add(i)) } b.ix.length = I0; for (const i of keep) b.ix.push(i)
  for (const i of snap) { const [x, y, s] = E[i], q = onRim(x, y), p = eyeAt(q[0], q[1], 0); p[0] *= s; const R = EY + (q[1] * TC - q[0] * TS) * EZY, X = (EX + (q[0] * TC + q[1] * TS) * EZX) * s; for (let k = 0; k < 3; k++) b.p[i * 3 + k] = p[k]; b.a[i * 4 + 1] = R; b.b[i * 4] = .5 + X / MAPW; b.b[i * 4 + 1] = 1 - (R - MAP0) / MAPW; const m = normalOf(p); for (let k = 0; k < 3; k++) b.n[i * 3 + k] = m[k]; E[i] = [q[0], q[1], s] }
  for (let i = V0; i < n; i++) if (E[i]) { const L = lidSkinAt(E[i][0], E[i][1]).filter(q => q[1] > .004); if (!L.length) continue; const t = L.reduce((q, v) => q + v[1], 0), old = []; for (let k = 0; k < 4; k++) if (b.sw[i * 4 + k] > 0) old.push([name[b.si[i * 4 + k]], b.sw[i * 4 + k] * (1 - t)]); set(i, [...L.map(([m, w]) => [m + (E[i][2] < 0 ? 'R' : 'L'), w]), ...old]) }
  for (const mirror of [false, true]) { const s = mirror ? -1 : 1, Q = mirror ? 'R' : 'L', fix = p => normalOf(p), CX = 25, CY = 4
    // 眼白：從眼眶邊往裡凹的一片，比眼眶大一圈，斜著看不會露縫
    b.loft({ ts: range(0, 1, .125), nA: 40, mirror, caps: [true, false], flip: true, bands: [[-1, 'face']], line: 0, shade: () => -1, skin: () => [['head', 1]], normalFrom: fix, extra: (t, u) => { const p = ring(t * 1.1, u, CX, CY); return uvAt((p[0] - CX) / 215 * 56, 568 + (p[1] - CY) / 125 * 11) }, point: (t, u) => { const p = ring(t * 1.1, u, CX, CY); return eyeAt(p[0], p[1], -.3 - .55 * (1 - Math.min(1, t) ** 2)) } })
    // 虹膜：獨立的一片，跟著眼球骨頭轉
    b.loft({ ts: range(0, 1, .125), nA: 36, mirror, caps: [true, false], flip: true, bands: [[-1, 'face']], line: 0, shade: () => -1, skin: () => [['eyeL', 1]], normalFrom: fix, extra: (t, u) => { const a = u * Math.PI * 2; return uvAt(s * 138 + s * Math.cos(a) * t * 35, 543 + Math.sin(a) * t * 35) }, point: (t, u) => { const a = u * Math.PI * 2, x = 4 + Math.cos(a) * t * IRX, y = -6 + Math.sin(a) * t * IRY, k = Math.min(1, Math.hypot((x - CX) / 182, (y - CY) / 104)); return eyeAt(x, y, -.05 - .55 * (1 - k * k) + .12 * (1 - t)) } })
    // 上睫毛：沿著上眼眶的一條，中間到眼尾變粗，眼尾挑出去；另外三根尖的
    const T = [...UP.map(([x, y]) => [x, y]), [236, -60 * LU], [268, -82 * LU]], m = T.length - 1
    b.strand({ id: 0, mat: 'lash', nA: 8, mirror, line: 0, calm: .3, skin: q => lidW(q.x).map(([a, w]) => [a + 'L', w]), pts: T.filter((_, i) => i / m >= .1).map(([x, y], i0) => { const i = i0 + Math.ceil(.1 * m - 1e-9), t = i / m, h = (7 + 13 * Math.sin(Math.PI * clamp(t * .78 + .1))) * smooth(1.03, .8, t) * smooth(.02, .26, t) * (LK.lash ?? 1); return { x, p: eyeAt(x - .1 * h, y - h * .62, .28 + .5 * smooth(.5, 1, t)), n: [.1, .3, 1], w: Math.max(.05, h * EZY * S), th: (.3 * smooth(1.02, .7, t) + .04) * smooth(.02, .26, t) + .005, row: 0 } }) })
    for (const [x0, x1, y1, w] of [[148, 196, -132, 8], [178, 244, -122, 9], [200, 276, -100, 9]]) b.strand({ id: 0, mat: 'lash', nA: 6, mirror, line: 0, calm: .3, skin: () => lidW(x0).map(([a, v]) => [a + 'L', v]), pts: range(0, 1, .2).map(t => ({ p: eyeAt(lerp(x0, x1, t), lerp(topY(x0) - 10, y1 * LU, t ** 1.3), .3 + 1.3 * Math.sin(t * 1.5)), n: [.25, .25, 1], w: w * EZX * S * (1 - t) ** .8 + .03, th: .16, row: 0 })) })
    // 下睫毛：眼尾一小段細線
    // 整條下眼皮的淡棕色細線（原圖有）：仰視、斜看時眼白跟皮膚分得開，瞳孔的深色邊才不會像多出來的一條線
    b.strand({ id: 0, mat: 'fold', nA: 5, mirror, line: 0, calm: .3, skin: q => [['lidLowL', clamp((lowY(q.x) + 20) / 122)], ['head', 1 - clamp((lowY(q.x) + 20) / 122)]], pts: DOWN.filter(q => q[0] > -152 && q[0] < 200).map(([x, y], i, L) => ({ x, p: eyeAt(x, y + 2, .12), n: [.1, 0, 1], w: 2.6 * Math.sin(Math.PI * clamp(i / (L.length - 1), .05, .95)) * EZY * S, th: .12, row: 0 })) })
    b.strand({ id: 0, mat: 'lash', nA: 5, mirror, line: 0, calm: .3, skin: q => [['lidLowL', clamp((lowY(q.x) + 20) / 122)], ['head', 1 - clamp((lowY(q.x) + 20) / 122)]], pts: DOWN.filter(q => q[0] > 40).map(([x, y], i, L) => ({ x, p: eyeAt(x, y + 2, .12), n: [.1, 0, 1], w: 3.4 * Math.sin(Math.PI * clamp(i / (L.length - 1), .05, .95)) * EZY * S, th: .12, row: 0 })) })
    // 眉毛：浮在額頭上的一片
    const BR = [[-50, 11], [-30, -1], [0, -9], [28, -13], [54, -8]], bt = LK.browTilt, by = EY - 57 * lerp(1, LU, .5) + LK.browY; b.strand({ id: 0, mat: 'brow', nA: 6, mirror, line: 0, calm: .2, skin: q => { const x = q.x; return x < 0 ? [['browInL', clamp(-x / 44)], ['browMidL', 1 - clamp(-x / 44)]] : [['browOutL', clamp(x / 44)], ['browMidL', 1 - clamp(x / 44)]] }, pts: range(0, 4, .25).map(t => { const i = Math.min(3, Math.floor(t)), f = t - i, a = BR[Math.max(0, i - 1)], c = BR[i], d = BR[i + 1], e = BR[Math.min(4, i + 2)], g = k => .5 * (2 * c[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * c[k] + 4 * d[k] - e[k]) * f * f + (3 * c[k] - a[k] - 3 * d[k] + e[k]) * f ** 3), x = g(0), y = g(1) * .8 + x * -bt; return { x, p: surf(EX + 1 + x, by + y, .35), n: [.1, 0, 1], w: 4.2 * LK.browThin * S * Math.sin(Math.PI * lerp(.12, .97, t / 4)) ** .7, th: .16, row: 0 } }) })
  }
}
const IRX = 112, IRY = 122, uvAt = (x, r) => [.5 + x / MAPW, 1 - (r - MAP0) / MAPW]
const ring = (k, u, cx, cy) => { const f = u * RIM.length, i = Math.floor(f) % RIM.length, p = RIM[i], q = RIM[(i + 1) % RIM.length], t = f - Math.floor(f); return [cx + (lerp(p[0], q[0], t) - cx) * k, cy + (lerp(p[1], q[1], t) - cy) * k] }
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
  for (const s of [-1, 1]) { blob(ctx, s * 100, 410, 40, '250,150,122', (.30 + .28 * e.joy) * LK.blush, .72); blob(ctx, s * 118, 372, 46, '244,150,120', .22, .8); blob(ctx, s * 44, 338, 34, '232,150,132', .20, 1.1)
    if (e.joy > .3) for (const i of [-1, 0, 1]) taper(ctx, [[s * (100 + i * 11) + 5, 402], [s * (100 + i * 11) - 4, 414]], 2, `rgba(222,104,86,${(.18 + .5 * e.joy) * LK.blush})`) }
  blob(ctx, 0, 520, 40, '240,170,150', .22, .5)
  if (hairShadow) { // shadow of the swept fringe, one step off its real tips
    const f = c => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-180, 200); for (const [x, y] of BANGS) ctx.lineTo(x, y); ctx.closePath(); ctx.fill() }; f('rgba(232,172,156,.28)') }
  for (const s of [-1, 1]) { fold(ctx, e, s); iris(ctx, e, s) } white(ctx)
  ctx.save(); ctx.translate(0, LK.nose); nose(ctx); ctx.restore(); ctx.save(); ctx.translate(0, LK.mouthY); mouth(ctx, e); ctx.restore()
}
function nose(ctx) {
  blob(ctx, -3, 410, 13, '246,168,146', .42 * LK.noseInk, 1.2); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(3.4, 404, 1.7, 3.6, .15, 0, 7); ctx.fill()
  ctx.fillStyle = `rgba(214,132,116,${.75 * LK.noseInk})`; ctx.beginPath(); ctx.moveTo(-1.5, 416); ctx.quadraticCurveTo(-8, 427, -7, 430); ctx.quadraticCurveTo(-3, 433.5, 1.5, 431.5); ctx.quadraticCurveTo(-1, 425, -1.5, 416); ctx.fill(); taper(ctx, [[-2.4, 422], [-1.6, 427], [-1.8, 432.5]], 2.3, `rgba(122,63,54,${LK.noseInk})`); taper(ctx, [[5, 432.5], [8, 431]], 1.2, `rgba(150,84,72,${.6 * LK.noseInk})`)
}
// 雙眼皮線和眼眶周圍的淡色，畫在臉皮上
function fold(ctx, e, s) {
  ctx.save(); ctx.translate(s * EX, EY); ctx.scale(s * EZX, EZY); ctx.rotate(-LK.tilt); const k = LU
  blob(ctx, 60, -96 * k, 120, '222,120,104', .30, .42); blob(ctx, 190, -30, 60, '232,120,104', .38, .8); blob(ctx, 60, 108 * LL, 110, '236,140,122', .20, .3)
  taper(ctx, [[-128, -84 * k], [-60, -122 * k], [30, -140 * k], [120, -130 * k], [190, -104 * k]], 7, 'rgba(170,86,80,.8)'); ctx.restore()
}
function white(ctx) {
  ctx.save(); ctx.beginPath(); ctx.rect(-66, 555, 132, 27); ctx.clip(); const g = ctx.createLinearGradient(0, 557, 0, 579); g.addColorStop(0, '#b9b4cc'); g.addColorStop(.34, '#dcdae8'); g.addColorStop(.6, '#fbfafc'); g.addColorStop(1, '#ffffff'); ctx.fillStyle = g; ctx.fillRect(-66, 555, 132, 27); blob(ctx, -56, 568, 14, '240,150,136', .5); ctx.restore()
}
function iris(ctx, e, s) {
  ctx.save(); ctx.beginPath(); ctx.rect(s > 0 ? 102 : -174, 507, 72, 72); ctx.clip(); ctx.translate(s * 138, 543); ctx.scale(s * 35 / 113, 35 / 115); ctx.translate(0, 10); const el = (x, y, a, b, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill() }
    el(0, -10, 113, 115, '#3f120f'); el(0, -9, 104, 107, '#8c2c0c'); const g = ctx.createLinearGradient(0, -104, 0, 94); g.addColorStop(0, '#b43c0a'); g.addColorStop(.36, '#dc5c0e'); g.addColorStop(.62, '#f07c1a'); g.addColorStop(1, '#fd9c34'); el(0, -9, 97, 100, g)
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, -9, 97, 100, 0, 0, 7); ctx.clip()
    for (let i = 0; i < 56; i++) { const a = i / 56 * 6.283, r0 = 40 + 9 * Math.sin(i * 5.3), r1 = 74 + 18 * Math.abs(Math.sin(i * 2.7)), dn = Math.sin(a) > -.1; ctx.strokeStyle = i % 2 ? `rgba(120,34,6,${dn ? .10 : .14})` : `rgba(255,206,120,${dn ? .2 : .08})`; ctx.lineWidth = i % 3 ? 2.6 : 4.2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, -9 + Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, -9 + Math.sin(a) * r1); ctx.stroke() }
    blob(ctx, 4, 66, 66, '255,190,90', .5, .72); ctx.strokeStyle = 'rgba(255,238,184,.75)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(2, -9, 80, 84, 0, .55, 2.35); ctx.stroke()
    ctx.strokeStyle = 'rgba(110,30,8,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -8, 30, 56, 0, 0, 7); ctx.stroke(); el(0, -8, 17, 40, '#94300c'); el(0, 4, 9, 22, '#b84a12')
    ctx.fillStyle = 'rgba(66,14,8,.50)'; { const u = ctx.createLinearGradient(0, -109, 0, 30); u.addColorStop(0, 'rgba(150,40,6,.85)'); u.addColorStop(.55, 'rgba(150,40,6,.28)'); u.addColorStop(1, 'rgba(150,40,6,0)'); ctx.save(); ctx.fillStyle = u; ctx.fillRect(-130, -130, 260, 200); ctx.restore(); blob(ctx, 0, 72, 74, '255,200,100', .4, .5) } ctx.beginPath(); ctx.moveTo(-130, -130); ctx.lineTo(130, -130); ctx.lineTo(130, -52); ctx.quadraticCurveTo(0, -84, -130, -40); ctx.fill(); el(38 * s, -58, 30, 13, 'rgba(255,190,150,.55)', .25 * s); ctx.restore()
    el(-10, -62, 17, 15, '#fff'); el(-40, 38, 7, 7, 'rgba(255,240,214,.8)'); ctx.restore()
}
function mouth(ctx, e) {
  const open = clamp(Math.max(e.open, e.joy * .95, e.round * .55)), r = e.round, w = lerp(lerp(33, 38, clamp(e.smile + e.joy)), 13, r * (1 - e.joy)) * lerp(LK.mouth, 1, .5 * e.joy), c = lerp(1, 11, clamp(e.smile + e.joy * .5)) - 11 * e.frown, y = 473, k = 4 * e.sly
  const lip = (ly, a) => { blob(ctx, 0, ly, 20 * LK.mouth, '236,128,112', a * LK.lips, .34); ctx.fillStyle = `rgba(255,255,255,${.75 * LK.lips})`; ctx.beginPath(); ctx.ellipse(-3, ly - 1.4, 6, 1.3, 0, 0, 7); ctx.fill() }
  if (open < .08) { const a = [-w, y - 4 - c * .35 + k * .5], z = [w, y - 4 - c * .35 - k]; blob(ctx, 0, y - 4 + c * .3, 17 * LK.mouth, '236,140,122', .4 * LK.lips, .3); lip(y + 10 + c * .4, .62); taper(ctx, [a, [-w * .5, y + c * .30], [-3, y + c * .46], [0, y + c * .40], [3, y + c * .46], [w * .5, y + c * .30 - k * .4], z], 2.5, '#9a4a44'); for (const [p, s] of [[a, -1], [z, 1]]) taper(ctx, [[p[0] - s * 1.5, p[1] - 3], [p[0] + s * 1.5, p[1]], [p[0] - s * .5, p[1] + .8]], 1.2, 'rgba(170,96,84,.55)'); taper(ctx, [[-7, y + 18 + c * .4], [0, y + 19.5 + c * .4], [7, y + 18 + c * .4]], 1.3, `rgba(214,136,120,${.25 + .4 * LK.lips})`); return }
  const h = open * lerp(27, 23, r), top = y - 4 - c * .2; blob(ctx, 0, y + h + 4, 20, '236,128,112', .5, .34); ctx.save(); ctx.beginPath(); ctx.moveTo(-w, top); ctx.quadraticCurveTo(-w * .4, y + c * .2 - r * 10, 0, y + c * .22 - r * 11); ctx.quadraticCurveTo(w * .4, y + c * .2 - r * 10, w, top); ctx.bezierCurveTo(w * .95, y + h * .85, w * .45, y + h, 0, y + h); ctx.bezierCurveTo(-w * .45, y + h, -w * .95, y + h * .85, -w, top); ctx.closePath()
  const g = ctx.createLinearGradient(0, y - 6, 0, y + h); g.addColorStop(0, '#5e1622'); g.addColorStop(1, '#a23a40'); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#f0837c'; ctx.beginPath(); ctx.ellipse(0, y + h * 1.04, w * .62, h * .50, 0, 0, 7); ctx.fill(); taper(ctx, [[0, y + h * .62], [0, y + h]], 2.4, 'rgba(200,84,82,.8)'); if (e.joy > .3 || e.open > .4) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-w * .86, top); ctx.lineTo(w * .86, top); ctx.quadraticCurveTo(w * .5, y + 6.5 + c * .3, 0, y + 7 + c * .3); ctx.quadraticCurveTo(-w * .5, y + 6.5 + c * .3, -w * .86, top); ctx.fill() } ctx.restore()
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#7a322f'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); taper(ctx, [[-10, y + h + 5], [0, y + h + 6.5], [10, y + h + 5]], 1.8, 'rgba(206,110,96,.7)')
}
