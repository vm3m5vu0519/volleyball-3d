import { thin } from './thin.js'
import { table, range, Y, lerp, clamp, smooth, MAT } from './geo.js'
import { FACE as LK, BANGS, EYE, IRIS } from './look.js'
import { ART } from './art-tex.js'
import { ROW0, STEP, HALF_WIDTH, DEPTH } from './face-depth.js'
import { HEAD } from './fit.js'
const fitShift = () => [0, 0, 0]   // 小桃的頭是等比放大，形狀不變，不用反扣
// The head sheet is drawn 1/0.208 times larger than the body sheet
export const S = .208, bodyRow = r => 59.5 + (r - 76) * S
const low = r => r > 340 ? 340 + (r - 340) * LK.chin : r, FY = r => Y(bodyRow(low(r))), FX = r => S * (LK.jaw === 1 ? 1 : lerp(1, LK.jaw, smooth(380, 500, r)))
const DZ = 2, MAPW = 452, MAP0 = 230
// 下巴尖端放圓：最下面一段的半寬照橢圓收，不照原始資料的 V 字
// 臉的正面輪廓：look.js 的 contour 直接寫 [列, 半寬]（從耳朵下緣到下巴尖），不用猜好幾個參數加起來會變成什麼形狀
const LINE = LK.contour && table(LK.contour), hw = r => { const o = hwA(r); if (LINE && LK.temple) /* 太陽穴也跟著輪廓收窄（0～1） */ return r < 376 ? o * lerp(1, LINE(376)[0] / S / hwA(376), LK.temple * smooth(290, 376, r)) : lerp(o * lerp(1, LINE(376)[0] / S / hwA(376), LK.temple), LINE(r)[0] / S, smooth(376, 408, r)); if (!LINE || r < 376) return o; return lerp(o, LINE(r)[0] / S, smooth(376, 408, r)) }
const hwA = r => Math.max(r > 533 ? 0 : hw0(r), r > 500 ? 64 * Math.max(.0004, 1 - ((r - 492) / 54) ** 2) ** .5 : 0)
const hw0 = r => { const f = clamp((r - ROW0) / STEP, 0, HALF_WIDTH.length - 1), i = Math.min(HALF_WIDTH.length - 2, Math.floor(f)); return lerp(HALF_WIDTH[i], HALF_WIDTH[i + 1], f - i) + 11.5 * Math.exp(-(((r - 486) / 36) ** 2)) + (LK.cheek || 0) * Math.exp(-(((r - 462) / 36) ** 2)) }
// 臉的深度：原始資料是每 3 格一個整數，直接連線側臉會一折一折。先抹平，再用平滑曲面（三次 B 樣條）取值
const BLUR = [-3, -2, -1, 0, 1, 2, 3].map(i => Math.exp(-i * i / 3.4)), pick = (a, i) => a[clamp(i, 0, a.length - 1)]
const run = (n, get) => Array.from({ length: n }, (_, i) => { let s = 0, w = 0; BLUR.forEach((k, q) => { s += k * get(i + q - 3); w += k }); return s / w })
const SOFT = (() => { const V = DEPTH.map((R, i) => R.map((_, j) => run1(i, j))); return V.map(R => run(R.length, j => R[clamp(Math.abs(j), 0, R.length - 1)])) })()
function run1(i, j) { let s = 0, w = 0; for (let q = -3; q <= 3; q++) { const k = Math.exp(-q * q / 3.4); s += k * pick(DEPTH, i + q)[j]; w += k } return s / w }
const B3 = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
const grid = (x, r) => { const f = clamp((r - ROW0) / STEP, 0, SOFT.length - 1.001), g = clamp(Math.abs(x) / STEP, 0, SOFT[0].length - 1.001), i = Math.floor(f), j = Math.floor(g), a = B3(f - i), c = B3(g - j); let s = 0; for (let p = 0; p < 4; p++) { const R = pick(SOFT, i + p - 1); for (let q = 0; q < 4; q++) s += a[p] * c[q] * R[clamp(Math.abs(j + q - 1), 0, R.length - 1)] } return s }
// 側面中線：[高度, 深度, 往兩旁影響多寬]。下唇寫在微張的位置（493 列），閉嘴時會跟著下唇骨頭往上到 487。額頭 → 鼻樑 → 圓的鼻尖 → 嘴唇 → 往前一點的圓下巴
const SIDE = [[284, 186.4, 60], [312, 182, 50], [336, 175.5, 34], [354, 172, 26], [368, 171.4, 22], [382, 174.6, 15], [396, 182, 11.5], [406, 190, 11.5], [414, 195.8, 12], [422, 191.6, 12.5], [432, 182.4, 15], [442, 175.8, 20], [452, 172.2, 23], [463, 174.6, 17], [471, 169, 18], [481, 166.2, 19], [493, 169.4, 20], [503, 162.6, 28], [510, 160.6, 38], [517, 160, 42], [526, 156.4, 45], [534, 149, 46], [541, 140, 46], [546, 130, 46]]
const side = r => side0(r + (LK.noseUp || 0) * smooth(346, 398, r) * (1 - smooth(428, 470, r)))
const side0 = r => { const n = SIDE.length - 1; let i = 0; while (i < n - 1 && SIDE[i + 1][0] < r) i++; const [r0, v0, w0] = SIDE[i], [r1, v1, w1] = SIDE[i + 1], h = r1 - r0, t = clamp((r - r0) / h), m = k => k < 1 ? (SIDE[1][1] - SIDE[0][1]) / (SIDE[1][0] - SIDE[0][0]) : k >= n ? (SIDE[n][1] - SIDE[n - 1][1]) / (SIDE[n][0] - SIDE[n - 1][0]) : (SIDE[k + 1][1] - SIDE[k - 1][1]) / (SIDE[k + 1][0] - SIDE[k - 1][0]); return [(2 * t ** 3 - 3 * t * t + 1) * v0 + (t ** 3 - 2 * t * t + t) * h * m(i) + (3 * t * t - 2 * t ** 3) * v1 + (t ** 3 - t * t) * h * m(i + 1), lerp(w0, w1, t)] }
// 嘴比較高或低的人（look.js 的 mouthY），側面的上下唇跟著移，不然嘴線會懸在唇的前面
const lipAt = r => r - (LK.mouthY || 0) * smooth(422, 454, r) * (1 - smooth(494, 534, r))
const lip = (x, r) => LK.mouthY ? (side(lipAt(r))[0] - side(r)[0]) * Math.exp(-((x / 17) ** 2)) : 0 /* 最後才加（calm）：放圓那步會拿中線去撐整個切面，先加的話臉頰會跟著起伏 */
const depth = (x, r) => { const k = smooth(270, 300, r); if (!k) return grid(x, r); const [v0, w] = side(r), v = v0 - (LK.chinBack || 0) * smooth(472, 505, r); return grid(x, r) + k * (v - grid(0, r)) * Math.exp(-((x / w) ** 2)) }
// fullness that a front and a side drawing do not show: seen from three quarters the outline dips at the eye, rounds out over the cheek and runs softly to the chin
const g2 = (x, r, cx, cr, sx, sr) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - ((r - cr) / sr) ** 2)
const full = (x, r) => 21 * g2(x, r, 122, 400, 46, 42) + 6 * g2(x, r, 116, 346, 34, 24) + (LK.jowl ?? 4) * g2(x, r, 92, 446, 36, 30)
// 下半臉的橫切面放圓：原始資料的切面是三角形（中間高、兩邊直直斜下去），正面看不出來，但從上往下看、斜著看時下巴就是尖的。往橢圓靠
// 越靠近下巴尖，切面從橢圓慢慢變成菱形（look.js 的 point：2＝圓、1.4＝尖），俯視時下巴才是一個點、不是一條平線
// 輪廓改窄時，深度表也照同樣比例往中間擠，臉頰的弧度才會跟著輪廓走
const squeeze = r => (r < 376 && !LK.temple) || r > 533 ? 1 : clamp(hwA(r) / Math.max(hw(r), 1), 1, 1.6), calm1 = (x, r) => { const X = x * squeeze(r), v = calm0(X, r) + full(X, r), k = smooth(412, 484, r); if (!k || r > 545) return v; const e = edge(r), q = calm0(0, r), t = clamp(Math.abs(x) / Math.max(hw(r), 1)), p = lerp(2, LK.point ?? 2, smooth(424, 500, r)), o = e + (q - e) * (1 - t ** p) ** (1 / p); return p < 1.99 ? lerp(v, Math.max(v, o), k) + k * smooth(424, 490, r) * Math.min(0, o - v) : v + k * Math.max(0, o - v) }
const calm0 = (x, r) => { const e = Math.exp(-(((Math.abs(x) - 82) / 50) ** 2) - ((r - 360) / 42) ** 2), k = clamp(e * 1.5); if (k < .02) return depth(x, r); let s = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const w = Math.exp(-(i * i + j * j) / 9); s += w * depth(x + i * 9, r + j * 9); n += w } return lerp(depth(x, r), s / n, k) }
// 口鼻往後收：鼻尖不動，鼻下到下唇整塊（連兩邊臉頰）往後退臉寬的 2～3%，下巴只退一點，所以下巴前緣大約跟下唇齊。
// 只收中線的話嘴會變成一條窄的凸脊，45 度時嘴自己變成輪廓線；連臉頰一起收，輪廓才是臉頰圍出來的一道斜弧，嘴落在輪廓裡面。look.js 的 muzzle 是後收量（臉的單位，臉寬約 250），0＝不收
// 45 度遠側的輪廓要是一條順線（臉頰一路斜到下巴）：嘴的高度兩邊臉頰再收一點，嘴下面補一點，才不會在上唇旁邊折進去、嘴下面又鼓出來。只動 |x| 20 以外，正面看不出來。look.js 的 sweep 是倍率
const SWEEP = table([[430, 0], [436, -0.5], [442, -1.4], [448, -3.1], [454, -5.3], [460, -8.6], [466, -9], [472, -7.1], [478, -5.1], [484, -3.8], [490, -4], [496, -2.1], [502, 1.8], [508, 2.9], [514, 3], [520, 1.3], [526, .6], [532, 0], [538, 0]])
const BACK = table([[412, 0], [422, .34], [432, .7], [444, 1], [463, 1], [480, 1], [490, .93], [500, .78], [512, .5], [522, .42], [534, .2], [540, 0]]), calm = (x, r) => r < 412 || r > 540 ? calm1(x, r) : calm1(x, r) + lip(x, r) - corner(x, r) + (r > 430 && r < 538 ? (LK.sweep ?? 1) * SWEEP(r)[0] * smooth(20, 44, Math.abs(x)) * (1 - smooth(.75, 1, Math.abs(x) / Math.max(hw(r), 1))) : 0) - (LK.muzzle ?? 7) * BACK(r)[0] * (1 - smooth(.6, .98, Math.abs(x) / Math.max(hw(r), 1)))
const CK = clamp((LK.mouth ?? .78) / .78, 1, 1.6) /* 嘴寬的人，凹的位置跟著往外 */, corner = (x, r) => (LK.corner ?? 3.2) * smooth(10 * CK, 24 * CK, Math.abs(x)) * (1 - smooth(27 * CK, 44 + 2 * CK, Math.abs(x))) * Math.exp(-(((r - 473 - LK.mouthY) / 15) ** 2)) /* 嘴角往裡凹一點，側面看閉嘴線才有長度 */, surf = (x, r, out = 0) => [x * FX(r), FY(r), calm(x, r) * S + DZ + out]
const jaw = table([[418, -6], [440, -1], [462, 6], [482, 15], [500, 29], [514, 48], [525, 70], [534, 93], [545, 114]]), edge = r => jaw(r)[0]
const back = table([[76, 20], [88, 87], [100, 112], [124, 146], [148, 165], [184, 185], [220, 196], [256, 200], [292, 198], [328, 189], [364, 172], [390, 145], [410, 60], [430, -14], [455, -6], [480, 14], [505, 36], [526, 52], [538, 88], [546, 124]].map(([r, v]) => [r, r < 420 ? -v : v]))

// ---- facial bones. Eye space: x toward the outer corner, y down, in pixels of the enlarged eye study
const EX = LK.eyeX, EY = LK.eyeY, Z = 1 / 4.533, EZX = Z * 1.03 * LK.eye * (LK.eyeW ?? 1), EZY = Z * 1.03 * LK.eye, SHUT = 58, TC = Math.cos(LK.tilt), TS = Math.sin(LK.tilt)
// 眼睛的形狀全部寫在 look.js 的 EYE（控制點，自動連成平滑曲線）。座標：原點＝眼睛中心、x 往眼尾、y 往下，虹膜半寬 112
const CR = (P, n) => { const m = P.length - 1; return range(0, 1, 1 / n).map(t => { const f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(m, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }) }
const UP = CR(EYE.up, 26), DOWN = CR(EYE.low, 30), X0 = UP[0][0], X1 = UP[UP.length - 1][0], LX = [0, .2, .45, .72, 1].map(t => lerp(X0, X1, t))
const eyeAt = (lx, ly, out) => surf(EX + (lx * TC + ly * TS) * EZX, EY + (ly * TC - lx * TS) * EZY, out)
// 眼眶：照座標圍一圈，臉的網格沿這一圈挖開；眼白內凹、虹膜、睫毛、眉毛都是獨立的面（以前整顆眼睛畫在臉皮上，一轉角度就穿幫）
const LU = LK.lidUp ?? 1, LL = LK.lidLow ?? 1
const RIM = [...UP, ...DOWN.slice(1, -1).reverse()], along = L => x => { let i = 0; while (i < L.length - 2 && L[i + 1][0] < x) i++; const [a, b] = [L[i], L[i + 1]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1))) }, topY = along(UP), lowY = along(DOWN)
const toEye = (x, r) => { const dx = (x - EX) / EZX, dy = (r - EY) / EZY; return [dx * TC - dy * TS, dx * TS + dy * TC] }
const LID = LX.map(x => [x, topY(x)])
const inRim = (x, y) => x > X0 && x < X1 && y > topY(x) && y < lowY(x)
const onRim = (x, y) => { let b = 1e9, o; for (let i = 0; i < RIM.length; i++) { const p = RIM[i], q = RIM[(i + 1) % RIM.length], d = [q[0] - p[0], q[1] - p[1]], t = clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)), e = [p[0] + d[0] * t, p[1] + d[1] * t], l = (e[0] - x) ** 2 + (e[1] - y) ** 2; if (l < b) { b = l; o = e } } return o }
// 閉眼：上眼皮落到 EYE.shut 那條線（笑瞇眼落到 EYE.joy），下眼皮抬起來躲在它後面，所以兩條線不用完全重合、也不會露眼白。五根骨頭之間用直線內插會有折角，權重照「這一點該移動多少」反過來算
const RISE = EYE.rise ?? 66, SMILE = EYE.smile ?? 150, shutY = along(CR(EYE.shut, 24)), joyY = along(CR(EYE.joy, 24)), drop = x => shutY(clamp(x, X0, X1)) - topY(clamp(x, X0, X1))
const lidW = x => { let i = 0; while (i < 3 && x > LX[i + 1]) i++; let t = clamp((x - LX[i]) / (LX[i + 1] - LX[i])); const a = drop(LX[i]), b = drop(LX[i + 1]); if (Math.abs(a - b) > 12) t = clamp((a - drop(clamp(x, X0, X1))) / (a - b)); return [[`lid${i}`, 1 - t], [`lid${i + 1}`, t]] }
// 睫毛超出內眼角的那一截（尖端）不動，閉眼時才會跟閉眼線接成一條弧
const lashW = x => { const k = clamp((X0 - x) / (X0 - EYE.lashLow[0][0])); return k ? [['lid0', 1 - k], ['HEAD', k]] : lidW(x) }
// 眼皮附近的皮膚跟著眼皮骨頭走，越遠越少
const lidSkinAt = (x, y) => { if (x < X0 - 55 || x > X1 + 52) return []; const f = smooth(X0 - 55, X0, x) * smooth(X1 + 52, X1, x), up = topY(clamp(x, X0, X1)) - y, dn = y - lowY(clamp(x, X0, X1)); if (up >= -1) return lidW(x).map(([n, w]) => [n, w * f * Math.exp(-((Math.max(0, up) / 36) ** 2))]); const g = x > X0 + 14 ? 0 : (1 - smooth(X0 - 8, X0 + 14, x)) * f * Math.exp(-((Math.max(0, dn) / 64) ** 2)) // 內眼角：眼眶下面的皮膚也跟著上眼皮往下，不然上下兩塊會擠在一起、翻面露出一條虛線
  if (dn >= -1) return [...(g > .004 ? lidW(x).map(([n, w]) => [n, w * g]) : []), ['lidLow', (1 - g) * f * clamp((lowY(clamp(x, X0, X1)) + 20) / 122) * Math.exp(-((Math.max(0, dn) / 32) ** 2))]]; return [] }
const normalOf = p => { const q = [p[0] / 36, (p[1] - Y(108)) / 58, p[2] / 40 * (p[2] > 0 ? LK.flat : 1)], l = Math.hypot(...q); return q.map(v => v / l) }
MAT.lash = [EYE.ink, EYE.inkDark ?? EYE.ink, 8]; MAT.lash2 = [EYE.ink2 ?? EYE.ink, EYE.ink2 ?? EYE.ink, 8]
// 貼合（fit.js）會把整顆頭拉寬、拉歪。臉要照這裡畫的比例，所以先反過來扣掉，只留下整塊的平移；耳朵、後腦照舊，跟頭髮才接得起來
const HOLD = fitShift([0, Y(130), 26]), unfit = p => { const k = Math.max(smooth(-4, 12, p[2]), smooth(Y(104), Y(140), p[1])) * smooth(Y(80), Y(98), p[1]); if (k <= 0) return p; let q = p; for (let i = 0; i < 6; i++) { const s = fitShift(q); q = p.map((v, a) => v + (a ? HOLD[a] : 0) + (a === 1 ? LK.up || 0 : 0) - s[a]) } return p.map((v, a) => lerp(v, q[a], k)) }
// ---- 嘴：獨立的面，貼著臉、高一點點。上唇線、下唇線、口腔三片，用原本的四根骨頭（lipUp、lipLow、mouthL、mouthR）開合，所以遊戲那邊不用改
//   綁定姿勢是微張（MH），閉嘴是把下唇骨頭往上收，上下兩條線重疊成一條。越靠嘴角越跟著嘴角骨頭（MC），上下用同一套權重，閉起來才會完全貼合
const MW = LK.mouthBase ?? 22 * CK /* 基準寬度＝這個角色的嘴寬，拉寬時才不會陷進臉裡 */, MH = 14, MY = 473 + LK.mouthY, MC = s => Math.min(1, Math.abs(s)) ** (LK.mouthU ?? 3.1) /* 嘴線彎法 */, dip = s => .5 * Math.exp(-((s / .17) ** 2))
const mouthPose = e => {
  const joy = e.joy || 0, r = e.round || 0, sm = e.smile || 0, grin = LK.grin && !(e.frown > 0) ? smooth(.5, .72, sm) * (1 - joy) : 0; let open = clamp(Math.max(e.open || 0, joy * .95, r * .55)); if (open < .08) open = 0
  const c = lerp(1, 11, clamp(sm + joy * .5)) - 11 * (e.frown || 0) * (LK.mouthDroop ?? 1) - 9 * (e.browSad || 0), k = 4 * (e.sly || 0) + (LK.mouthTilt || 0) * (1 - clamp(joy + open)), w = lerp(lerp(28, 38 - 5 * open, clamp(sm + joy)), 13, r * (1 - joy)) * lerp(LK.mouth, 1, .5 * joy)
  if (!open && grin > .02) return { open: 0, grin, w: lerp(w, LK.grin[0], grin), l: -LK.grin[2], r: -LK.grin[2], up: lerp(c * .42, LK.grin[3] ?? 5 - LK.grin[2], grin), low: lerp(c * .42, LK.grin[1] - LK.grin[2], grin) }
  if (!open) return { open, grin: 0, w, l: -c * .35 - k, r: -c * .35 + k * .5, up: c * .42, low: c * .42 }
  return { open, grin: 0, w: clamp(w, 16, LK.mouthMax ?? 28), l: -4 - c * .1, r: -4 - c * .1, up: -2 + c * .1 - r * 9, low: open * lerp(LK.mouthTall ?? 25, 22, r) }
}
export const faceBones = [['jaw', [0, Y(bodyRow(425)), -3]], ['lipUp', surf(0, MY)], ['lipLow', surf(0, MY + MH)], ['mouthL', surf(MW, MY)], ['cheekL', surf(96, 408)], ['browInL', surf(38, 308)], ['browMidL', surf(82, 294)], ['browOutL', surf(126, 294)], ['eyeL', surf(EX, EY, -7)], ['lidLowL', eyeAt(10, 104, 0)], ...LID.map(([x, y], i) => [`lid${i}L`, eyeAt(x, y, .3)])].map(([n, p]) => [n, unfit(p)])
const FEEL = [['mouth', 37, 472, 17, .25], ['cheek', 96, 408, 34, .75], ['browIn', 38, 308, 24, .7], ['browMid', 82, 294, 24, .7], ['browOut', 126, 294, 24, .6]]
function faceSkin(r, u) {
  const [x, z] = pt(r, u), out = [], L = x > 0 ? 'L' : 'R', a = Math.abs(x), g = (cx, cy, rad) => Math.exp(-(((a - cx) / rad) ** 2) - ((r - cy) / (rad * .8)) ** 2)
  const jaw = smooth(474, 512, r) * smooth(-10, 70, z); if (jaw > .01) out.push(['jaw', jaw]); let left = 1 - jaw
  for (const [n, cx, cy, rad, k] of FEEL) { const w = Math.min(left, g(cx, cy, rad) * k * (1 - jaw)); if (w > .02) { out.push([n + L, w]); left -= w } }
  // 下唇那塊皮膚跟著下唇骨頭走：張嘴時下唇的隆起往下移，才不會穿進口腔
  for (const [n, cy, q] of [['lipUp', 464, .1], ['lipLow', 494, .55 * smooth(476, 486, r)]]) { const w = Math.min(left, g(0, cy, 18) * q); if (w > .02) { out.push([n, w]); left -= w } }
  out.push(['head', left]); return out
}
// expression -> bones. Positions are offsets from the rest pose, in head space
export function moveFace(rig, e) {
  const put = (n, dx, dy, dz) => { const b = rig.get(n), r = rig.rest[n], h = rig.rest.head; b.position.set(r[0] - h[0] + dx * HEAD, r[1] - h[1] + dy * HEAD, r[2] - h[2] + dz * HEAD) }
  const open = clamp(Math.max(e.open || 0, (e.joy || 0) * .9, (e.round || 0) * .6)), up = clamp((e.smile || 0) * .5 + (e.joy || 0)); rig.get('jaw').rotation.x = (LK.jawOpen ?? .12) * open
  // 嘴的骨頭沿著臉的表面走（z 也照臉的深度），張開時才不會陷進下巴或浮起來
  const M = mouthPose(e), go = (n, x0, r0, x, r, out = 0) => { const a = surf(x0, r0), q = surf(x, r); put(n, q[0] - a[0], q[1] - a[1], q[2] - a[2] + out) }; go('lipUp', 0, MY, 0, MY + M.up, (LK.grinOut ?? 0) * M.grin); go('lipLow', 0, MY + MH, 0, MY + M.low, .62 * Math.max(M.open, M.grin) - .55 * (1 - smooth(.02, .2, Math.max(M.open, M.grin))) /* 閉嘴時往裡沉，口腔和下唇線藏進去，只留上唇線 */); go('mouthL', MW, MY, M.w, MY + M.l); go('mouthR', -MW, MY, -M.w, MY + M.r)
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    put('cheek' + q, s * .2 * up, 1.0 * up, .7 * up)
    const bu = e.browUp || 0, bs = e.browSad || 0, bf = e.frown || 0, j = e.joy || 0; put('browIn' + q, -s * .5 * bf, 1.6 * bu + 1.7 * bs - 2.1 * bf + .6 * j, .2 * bf); put('browMid' + q, 0, 2 * bu + .1 * bs - .9 * bf + .9 * j, 0); put('browOut' + q, 0, 1.6 * bu - 1.5 * bs + .5 * bf + .5 * j, 0)
    const [shut, joy] = closing(e, s), o = 1 - shut; const sink = joy ? 0 : smooth(.2, .5, shut) * smooth(.95, .6, shut); put('eye' + q, 0, -(EYE.sink ?? 26) * sink * EZY * S, -.22 * sink - (EYE.hide ?? 0) * smooth(.55, .95, shut) /* 閉眼時虹膜往裡收 */); rig.get('eye' + q).rotation.set(-.45 * (e.lookY || 0) * -1 - (EYE.sinkTilt ?? .04) * sink, .5 * (e.lookX || 0), 0)
    LID.forEach(([lx], i) => { const y0 = topY(lx), end = joy ? joyY(lx) : shutY(lx), y = lerp(end, y0 + (EYE.sad ?? [-8, -30, -10, 32, 54])[i] * bs, o), b = rig.get(`lid${i}${q}`); put(`lid${i}${q}`, 0, -(y - y0) * EZY * S, .5 * shut); b.rotation.x = 0 })
    put('lidLow' + q, s * .25 * shut, joy ? shut * SMILE * EZY * S : lerp((EYE.sadLow ?? 13) * bs, RISE, shut) * EZY * S, .2 * shut)
  }
}
const closing = (e, s) => { const blink = clamp(Math.max((s > 0 ? e.blinkL : e.blinkR) || 0, 0)), joy = clamp((e.joy || 0) * 1.6); return [clamp(Math.max(blink, joy * 1.05, (e.sly || 0) * .20)), joy > blink ? joy : 0] }

const warp = u => { const s = u < .5 ? 1 : -1, a = (u < .5 ? u : 1 - u) * 2, w = a < .72 ? a / .72 * .52 : .52 + (a - .72) / .28 * .48; return s > 0 ? w / 2 : 1 - w / 2 } // most columns go to the face
export function face(b) {
  b.tag('base'); const V0 = b.p.length / 3, I0 = b.ix.length
  b.loft({ ts: [76, 77.5, 80, 84, ...range(88, 328, 4), ...range(330, 531, 2), ...range(532, 543, 1), 544, 544.9, 545.5, 545.85], nA: 216, caps: [true, true], bands: [[0, 'face']], line: (r, q) => { const u = warp(q), [x] = pt(r, u), wing = u < .25 || u > .75 ? smooth(7, 13, Math.abs(x)) * (1 - smooth(40, 60, Math.abs(x))) * smooth(422, 434, r) * (1 - smooth(446, 462, r)) : 0 /* 鼻翼旁：線收尖，斜看時不會分岔成毛刺 */; return (1 - wing) * (LK.lineW ?? 1) * (lerp(1.2, 1.9, smooth(400, 470, r)) + .6 * smooth(510, 532, r)) }, skin: (r, u) => faceSkin(r, warp(u)),
    extra: (r, q) => { const u = warp(q), [x] = pt(r, u); return [.5 + x / MAPW, u > .27 && u < .73 ? -1 : 1 - (r - MAP0) / MAPW] },
    point: (r, q) => { const u = warp(q), [x, z] = pt(r, u), under = 12 * smooth(496, 526, r) * smooth(545.5, 534, r) * Math.max(0, -Math.cos(u * Math.PI * 2)); return [x * FX(r), FY(r - under), z * S + DZ] },
    normalFrom: (p, n) => { const q = [p[0] / 36, (p[1] - Y(108)) / 58, p[2] / 40 * (p[2] > 0 ? LK.flat : 1)], l = Math.hypot(...q), m = q.map((v, i) => v / l * .88 + n[i] * .12), k = Math.hypot(...m); return m.map(v => v / k) } })
  const full = b.ix.length - I0, I1 = eyes(b, V0, I0); mouthMesh(b); if (LK.headThin !== 0) headThin(b, V0, I0, I1, full); else { const g = b.grids && b.grids.find(q => q.start === V0); if (g) { g.f1 = I1; g.keep = true } } // 不降密度時也要告訴全身的 thin：眼眶已經挖掉，這片不要動
  // drawn line of the jaw, from under the ear to the chin
  for (const mirror of [false, true]) b.strand({ id: 0, mat: 'jaw', nA: 5, mirror, line: 0, calm: .9, skin: q => faceSkin(q.r, .25), pts: range(0, 1, .04).map(t => { const r = lerp(440, 541, t), [x, z] = pt(r, .252); return { r, p: [x * FX(r) + .1, FY(r), z * S + DZ], n: [.9, -.35, .1], w: .25 * Math.sin(Math.PI * lerp(.04, .99, t ** .72)), th: .22, row: 0 } }) })
  if (b.grids) for (const q of b.grids) if (q.start > V0) q.keep = true // 眼睛、睫毛、嘴整塊不動
  for (let i = V0; i < b.p.length / 3; i++) { const q = unfit([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]]); for (let k = 0; k < 3; k++) b.p[i * 3 + k] = q[k] }
  // ear: helix, inner fold and concha
  const E = table([[0, 1, 31, 0], [.16, 1.06, 36.2, 0], [.30, .98, 38.3, 0], [.42, .86, 37.6, .3], [.52, .76, 35.6, .75], [.64, .62, 36.6, 0], [.76, .46, 35.2, .8], [.9, .22, 33.6, .9], [1, .02, 33.2, .9]])
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .04), nA: 30, mirror, bands: [[-1, 'skin']], line: t => t < .35 ? .9 : 0, shade: t => E(t)[2], skin: () => [['head', 1]],
    point: (t, u) => { const a = u * Math.PI * 2, [k, x] = E(t), c = Math.cos(a), s = Math.sin(a), low = clamp(-c), y = 12 * c * k, z = -(6.6 - 2.3 * low) * s * k - .16 * y; return [x - (LK.lobeIn || 0) * smooth(.4, -1, c) /* 耳垂往裡靠到下顎邊 */ - .16 * (z + 2) - (1.6 + 2.6 * low) * low * (1 - t) - 1.6 * clamp(c) ** 2 * (1 - t), Y(120.5) + y, -8.5 + z] } })
}
// 頭那一張面原本 7.9 萬面，大半在頭髮底下。照曲率挑取樣位置（thin.js）：眼睛、鼻子、嘴一點都不動；臉頰、額頭、下巴只省拿掉後差不到 0.07（0.16 公釐）的點；
//   耳後和髮際線往上、往後慢慢放寬到 0.3 × LK.headThin（預設 1.6）。耳朵是另一片，不動。LK.headThin 寫 0 就關掉
function headThin(b, V0, I0, I1, full) {
  const N = 216, M = Math.round(full / 6 / N) /* 側面 (M-1) 圈＋兩頭各半圈＝M 圈 */, back = LK.headThin ?? 1.6, P = i => [Math.abs(b.p[i * 3]), b.a[i * 4 + 1], b.p[i * 3 + 2]]
  thin(b, { only: [{ start: V0, N, nA: N, closed: true, inv: false, rows: Array.from({ length: M }, () => []), f0: I0, f1: I1, full, caps: [[0, V0 + M * N], [1, V0 + M * N + 1]],
    tol: i => { const [, r, z] = P(i); return lerp(.23, back, Math.max(smooth(-6, -16, z), smooth(300, 210, r))) } }],
    protect: (g, i) => { const [x, r, z] = P(i); if (z < 0) return false; if (r > 395 && r < 530 && x < 8) return true; if (r < 270 || r > 460) return false; const q = toEye(x / FX(r), r); return q[0] > X0 - 40 && q[0] < X1 + 40 && q[1] > -130 && q[1] < 150 } })
}
// 嘴的三片。顏色在臉的貼圖兩塊空位：口腔、牙、舌頭在 x -100～-46，唇線顏色在 x 46～101（都在 533～554 列，臉用不到）
function mouthMesh(b) {
  const fix = p => normalOf(p), side = s => s >= 0 ? 'mouthL' : 'mouthR', W = LK.mouthW ?? 3, slim = s => (1 - Math.abs(s) ** 9) ** .7 * (.74 + .42 * s * s)
  const at = (s, v, off, out) => surf(s * MW, MY + MH * (1 - MC(s)) * v + dip(s) + off, out + (LK.mouthOut ?? .08 + .16 * (CK - 1)) * smooth(.3, .65, Math.abs(s)) * (1 - smooth(.95, 1.1, Math.abs(s))) /* 嘴角那段抬高一點，嘴拉寬時不會被臉皮蓋住 */), skin = (s, v) => [[side(s), MC(s)], ['lipUp', (1 - MC(s)) * (1 - v)], ['lipLow', (1 - MC(s)) * v]]
  const sheet = (n, o) => b.loft({ ts: range(-1, 1, 1 / 16), nA: n, closed: false, flip: true, bands: [[-2, 'face']], line: 0, shade: () => -1, normalFrom: fix, ...o })
  sheet(8, { skin: (s, u) => skin(s, u), point: (s, u) => at(s, u, 0, .17 + .32 * Math.sin(Math.PI * u) * (1 - MC(s))), extra: (s, u) => uvAt(-73 + 25.5 * s, 535 + 17.5 * u) })
  const line = (v, w, out, ts, thick) => sheet(2, { ts, skin: s => skin(s, v), point: (s, u) => at(s, v, (u - .5) * w * thick(s) - (LK.mouthLift ?? .5) * Math.max(0, Math.abs(s) - 1) / .24 - (v ? W * .4 * smooth(.35, .6, Math.abs(s)) * (1 - smooth(.9, 1, Math.abs(s))) : 0) /* 靠嘴角的下唇線往上疊一點，閉嘴不留細縫 */, out), extra: s => uvAt(50 + 48 * Math.min(1, Math.abs(s)), v ? 549 : 538) /* 上唇線、下唇線各一條顏色 */ })
  line(1, W * .62, .19, range(-1, 1, 1 / 16), slim)
  // 上唇線：中間細、快到嘴角時最重，再往外拖一小段收成尖（收筆）
  const T = LK.mouthTail ?? 1.16; line(0, W * 1.3, .26, range(-T, T, T / 20), s => { const q = Math.abs(s); return (.66 + .5 * smooth(.45, .9, q)) * clamp((T - q) / (T - .9)) ** .8 })
  // 上下唇：跟臉同色的兩條圓邊，比口腔凸出來。斜看張嘴時輪廓在唇這裡鼓起、開口處凹進去，嘴才不像貼紙；閉嘴時合在一起，看不出來
  const L = LK.lipRim ?? .45 / CK; if (L) for (const [v, d] of [[0, -1], [1, 1]]) b.loft({ ts: range(-.8, .8, .8 / 10), nA: 8, flip: v === 1, bands: [[-2, 'face']], shade: () => -1, line: 0, normalFrom: fix, skin: s => skin(s, v),
    point: (s, u) => { const c = u * Math.PI * 2, k = (1 - Math.abs(s / .8) ** 2.2); return at(s, v, d * (W * .3 + (v ? 1.7 : 2.6) * k * (1 - Math.cos(c))), -.12 + L * k * Math.max(0, Math.sin(c))) },
    extra: (s, u) => { const k = 1 - Math.abs(s / .8) ** 2.2, q = (v ? 1.7 : 2.6) * k * (1 - Math.cos(u * Math.PI * 2)), r = MY + (v ? 12.5 + q : -1 - q); return uvAt(s * MW, r) /* 顏色取閉嘴時正下方那一點的臉色，合起來才看不出來 */ } })
}
// 挖開眼眶、補上眼白、虹膜、睫毛、眉毛
function eyes(b, V0, I0) {
  const n = b.p.length / 3, E = new Array(n), IN = new Uint8Array(n), set = (i, L) => { const w = L.filter(q => q[1] > 1e-3).sort((x, y) => y[1] - x[1]).slice(0, 4), t = w.reduce((q, v) => q + v[1], 0); for (let k = 0; k < 4; k++) { b.si[i * 4 + k] = w[k] ? b.bi[w[k][0]] : 0; b.sw[i * 4 + k] = w[k] ? w[k][1] / t : 0 } }, name = Object.fromEntries(Object.entries(b.bi).map(([k, v]) => [v, k]))
  for (let i = V0; i < n; i++) { const r = b.a[i * 4 + 1], z = b.p[i * 3 + 2]; if (z < 0 || r < 270 || r > 460) continue; const x = b.p[i * 3] / FX(r); E[i] = [...toEye(Math.abs(x), r), x < 0 ? -1 : 1]; IN[i] = inRim(E[i][0], E[i][1]) ? 1 : 0 }
  const keep = [], snap = new Set(); for (let f = I0; f < b.ix.length; f += 3) { const T = [b.ix[f], b.ix[f + 1], b.ix[f + 2]], k = IN[T[0]] + IN[T[1]] + IN[T[2]]; if (k === 3) continue; keep.push(...T); if (k) T.forEach(i => IN[i] && snap.add(i)) } b.ix.length = I0; for (const i of keep) b.ix.push(i); const I1 = b.ix.length
  for (const i of snap) { const [x, y, s] = E[i], q = onRim(x, y), p = eyeAt(q[0], q[1], 0); p[0] *= s; const R = EY + (q[1] * TC - q[0] * TS) * EZY, X = (EX + (q[0] * TC + q[1] * TS) * EZX) * s; for (let k = 0; k < 3; k++) b.p[i * 3 + k] = p[k]; b.a[i * 4 + 1] = R; b.b[i * 4] = .5 + X / MAPW; b.b[i * 4 + 1] = 1 - (R - MAP0) / MAPW; const m = normalOf(p); for (let k = 0; k < 3; k++) b.n[i * 3 + k] = m[k]; E[i] = [q[0], q[1], s] }
  for (let i = V0; i < n; i++) if (E[i]) { const L = lidSkinAt(E[i][0], E[i][1]).filter(q => q[1] > .004); if (!L.length) continue; if (E[i][0] < X0 + 70) b.a[i * 4 + 3] = 0 /* 內眼角的皮膚閉眼時會摺起來，描邊會從摺縫漏出一條虛線 */; const t = L.reduce((q, v) => q + v[1], 0), old = []; for (let k = 0; k < 4; k++) if (b.sw[i * 4 + k] > 0) old.push([name[b.si[i * 4 + k]], b.sw[i * 4 + k] * (1 - t)]); set(i, [...L.map(([m, w]) => [m + (E[i][2] < 0 ? 'R' : 'L'), w]), ...old]) }
  for (const mirror of [false, true]) { const s = mirror ? -1 : 1, Q = mirror ? 'R' : 'L', fix = p => normalOf(p), CX = 25, CY = 4
    // 眼白：從眼眶邊往裡凹的一片，比眼眶大一圈，斜著看不會露縫
    b.loft({ ts: range(0, 1, .125), nA: 40, mirror, caps: [true, false], flip: true, bands: [[-1, 'face']], line: 0, shade: () => -1, skin: () => [['head', 1]], normalFrom: fix, extra: (t, u) => { const p = ring(t * 1.045, u, CX, CY); return uvAt((p[0] - CX) / 215 * 56, 625 + (p[1] - CY) / 125 * 25) }, point: (t, u) => { const p = ring(t * 1.045, u, CX, CY); return eyeAt(p[0], p[1], -.45 - .8 * smooth(IRX * 1.26, IRX * .92, Math.abs(p[0])) /* 虹膜後面的眼白往裡收 */ - 1.15 * (1 - Math.min(1, t) ** 2) - (EYE.whiteIn ?? 0) * smooth(55, 150, p[0]) * smooth(-30, 30, p[1]) /* 眼睛又大又圓的人，閉眼時眼尾會露出眼白，往裡縮（小桃 1.9） */) } })
    // 虹膜：獨立的一片，跟著眼球骨頭轉
    b.loft({ ts: range(0, 1, .125), nA: 72, mirror, caps: [true, false], flip: true, bands: [[-1, 'face']], line: 0, shade: () => -1, skin: () => [['eyeL', 1]], normalFrom: fix, extra: (t, u) => { const a = u * Math.PI * 2; return uvAt(s * 138 + s * Math.cos(a) * t * 35, 543 + Math.sin(a) * t * 35) }, point: (t, u) => { const a = u * Math.PI * 2, x = Math.cos(a) * t * IRX, y = -6 + Math.sin(a) * t * IRY, k = Math.min(1, Math.hypot((x - CX) / 182, (y - CY) / 104)), over = Math.max(0, topY(clamp(x, X0, X1)) - y, y - lowY(clamp(x, X0, X1))); return eyeAt(x, y, -.05 - 1.15 * (1 - k * k) + .12 * (1 - t) - 1.1 * smooth(4, 34, over)) } })
    // 上睫毛：一整片，上緣和下緣各一條曲線（EYE.lashTop、lashLow），所以內眼角可以拉尖、眼尾可以加厚
    const LN = 48, A = CR(EYE.lashTop, LN), B = CR(EYE.lashLow, LN), GR = !!EYE.inkRamp, swatch = (q, k) => uvAt(70 + 28 * clamp(q), 577 - 19 * clamp(k)), lash = (b, ts, at, out, mat = 'lash', root, tone, tuck = 1) => b.loft({ ts, nA: 10, mirror, bands: [[-1, tone ? 'face' : mat]], line: 0, ...(tone ? { shade: () => -1, extra: tone } : {}), skin: (t, u) => { const k = mat === 'lash2' && root !== undefined ? tuck * smooth(0, .8, t) : 0; return [...lashW(root ?? at(t, u)[0]).map(([a, w]) => [a === 'HEAD' ? 'head' : a + 'L', w * (1 - k)]), ...(k ? [['lidLowL', k]] : [])] }, normalFrom: fix, point: (t, u) => { const p = at(t, u); return eyeAt(p[0], p[1], out(t) + .16 * Math.sin(u * Math.PI * 2)) } })
    const onLash = (t, u) => { const k = .5 - .5 * Math.cos(u * Math.PI * 2); return [lerp(B[t][0], A[t][0], k), lerp(B[t][1], A[t][1], k)] }
    lash(b, range(0, LN, 1), onLash, t => .3 + (EYE.lashOut ?? .45) * smooth(LN * .53, LN, t), 'lash', undefined, (t, u) => { const p = onLash(t, u); return uvAt((EX + (p[0] * TC + p[1] * TS) * EZX - LPX + 92) * s, EY + (p[1] * TC - p[0] * TS) * EZY - LPY + 584) })
    // 下眼線：下眼瞼外側一段細線（EYE.lowLine：[從哪個 x 開始, 粗細]），短睫毛從線上長出來（EYE.lowFlicks：[根部 x, 往外 dx, 往下 dy, 根部寬]）。都跟著下眼皮動
    if (EYE.lowLine) { const [x0, w0] = EYE.lowLine, x1 = X1 - 14, slim = (ts, nA, at, root) => b.loft({ ts, nA, mirror, bands: [[-1, 'lash2']], line: 0, normalFrom: fix, skin: (t, u) => { const p = root || at(t, u), q = lidSkinAt(clamp(p[0], X0, X1), Math.max(p[1], lowY(clamp(p[0], X0, X1)))), v = q.reduce((n, k) => n + k[1], 0); return [...q.map(([m, k]) => [m + 'L', k]), ['head', Math.max(0, 1 - v)]] }, point: (t, u) => { const p = at(t, u); return eyeAt(p[0], p[1], .2 + .07 * Math.sin(u * Math.PI * 2)) } })
      slim(range(0, 1, .05), 8, (t, u) => { const x = lerp(x0, x1, t), w = w0 * Math.sin(Math.PI * lerp(.02, .8, t)) ** .8; return [x, lowY(x) + 1 + w * .5 * Math.cos(u * Math.PI * 2)] })
      for (const [x, dx, dy, w] of EYE.lowFlicks || []) { const y = lowY(x), l = Math.hypot(dx, dy); slim(range(0, 1, .125), 8, (t, u) => { const h = w / 2 * (1 - t) ** .8 * Math.cos(u * Math.PI * 2), c = -4 * Math.sin(Math.PI * t); return [x + dx * t - dy / l * (h + c), y + dy * t + dx / l * (h + c)] }, [x, y]) } }
    // 睫毛片下緣墊一條淡一階的顏色（ink2），從內眼角到中段，黑色不會直接切在皮膚和眼白上
    if (EYE.under2) lash(b, range(0, 30, 1), (t, u) => { const k = .5 - .5 * Math.cos(u * Math.PI * 2), w = EYE.under2 * Math.sin(Math.PI * clamp(t / 30)) ** .6; return [B[t][0], B[t][1] - Math.min(6, w) + (Math.min(6, w) + w) * k] }, t => .24, 'lash2')
    // （最後的 tuck：往下那一筆，尖端離眼皮多遠就跟著下眼皮收多少，閉眼和笑的時候剛好收進眼線裡）
    // 一根一根的尖睫毛：[起點 x, y, 尖端 x, y, 根部寬, 彎多少, 1＝用淡色 ink2、貼著皮膚（眼尾往下那一筆）]
    for (const [x0, y0, x1, y1, w, c = 0, soft, tk] of EYE.flicks) { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l; lash(b, range(0, 1, .125), (t, u) => { const h = w / 2 * (1 - t) ** .85 * Math.cos(u * Math.PI * 2), q = c * Math.sin(Math.PI * t); return [lerp(x0, x1, t) + nx * (h + q), lerp(y0, y1, t) + ny * (h + q)] }, t => .4 + (soft ? -.06 : .9 * t * (EYE.lift ?? 1)), soft ? 'lash2' : 'lash', x0, GR && !soft && (() => swatch((x0 - B[0][0]) / (B[LN][0] - B[0][0]), 1)), tk ?? clamp((y1 + 85) / 240)) }
  }
  return I1
}
const LPX = EX - 50, LPY = EY - 62 /* 睫毛抄皮膚的那一塊：從這裡起 132 × 98，抄到貼圖的 (±92, 584) */
const IRX = EYE.irisW ?? 112, IRY = EYE.irisH ?? 122, uvAt = (x, r) => [.5 + x / MAPW, 1 - (r - MAP0) / MAPW]
const ring = (k, u, cx, cy) => { const f = u * RIM.length, i = Math.floor(f) % RIM.length, p = RIM[i], q = RIM[(i + 1) % RIM.length], t = f - Math.floor(f); return [cx + (lerp(p[0], q[0], t) - cx) * k, cy + (lerp(p[1], q[1], t) - cy) * k] }
// below row 533 the chin closes to a small rounded end
const pt = (r, u) => { const [x, z] = pt0(r, u); return r > 533 ? [x, lerp(LK.chinEnd ?? 104, z, Math.sqrt(Math.max(0, 1 - Math.min(.9995, (r - 533) / 13) ** 2)))] : [x, z] }
function pt0(r, u) {
  const w = hw(r), a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = edge(r)
  if (c > -1e-9) { const x = w * s, k = smooth(.0, .3, c); return [x, lerp(e + (calm(x * .97, r) - e) * Math.min(1, c * 3.2), calm(x, r), k)] }
  return [w * s, e + (Math.min(e, back(r)[0]) - e) * -c]
}
export const EXPR = { smile: .5, joy: 0, round: 0, frown: 0, browUp: 0, browSad: 0, blinkL: 0, blinkR: 0, open: 0, lookX: 0, lookY: 0, sly: 0 }
const SKIN = '#' + MAT.skin[0].toString(16).padStart(6, '0')
const blob = (ctx, x, y, r, c, a, sy = 1) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore() }
const taper = (ctx, pts, w, color) => { ctx.fillStyle = color; const n = 26, P = t => { const m = pts.length - 1, f = t * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(m, i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)) }, L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, p = P(t), q = P(Math.min(1, t + .01)), o = P(Math.max(0, t - .01)), l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, h = w * Math.sin(Math.PI * lerp(.006, .994, t)) ** .7 / 2; L.push([p[0] - (q[1] - o[1]) / l * h, p[1] + (q[0] - o[0]) / l * h]); R.unshift([p[0] + (q[1] - o[1]) / l * h, p[1] - (q[0] - o[0]) / l * h]) } ctx.beginPath(); for (const p of [...L, ...R]) ctx.lineTo(...p); ctx.fill() }
export function paintFace(ctx, e, hairShadow = 1) {
  const W = ctx.canvas.width, k = W / MAPW; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = SKIN; ctx.fillRect(0, 0, W, W); ctx.setTransform(k, 0, 0, k, W / 2, -MAP0 * k)
  // 立繪的臉中間比脖子白：中間提亮，到臉的邊緣淡回身體的膚色（不能整張換色，會跟脖子斷開）
  if (LK.pale) { ctx.save(); ctx.translate(0, 405); ctx.scale(1, 1.05); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 165); g.addColorStop(0, `rgba(${LK.pale},1)`); g.addColorStop(.62, `rgba(${LK.pale},.9)`); g.addColorStop(1, `rgba(${LK.pale},0)`); ctx.fillStyle = g; ctx.fillRect(-176, -180, 352, 350); ctx.restore() }
  for (const s of [-1, 1]) { blob(ctx, s * 100, 410, 40, LK.blushCol ?? '250,150,122', (.30 + .28 * e.joy) * LK.blush, .72); blob(ctx, s * 118, 372, 46, '244,150,120', .22, .8); blob(ctx, s * 44, 338, 34, '232,150,132', .20 * (LK.lidTint ?? 1), 1.1)
    if (LK.hatch || e.joy > .3) for (const i of [-1, 0, 1]) taper(ctx, [[s * (100 + i * 11) + 5, 402], [s * (100 + i * 11) - 4, 414]], 2, `rgba(222,104,86,${(.18 + .5 * e.joy) * LK.blush})`) }
  // 皮膚漸層畫在貼圖上：臉頰外側到下顎邊、鼻樑兩側到眼下帶一點血色，中間留白，臉才有立體感（不靠打光）
  if (LK.warm) { for (const s of [-1, 1]) { blob(ctx, s * 160, 442, 92, LK.warmCol ?? '244,166,142', LK.warm, 1.25); blob(ctx, s * 58, 398, 46, LK.warmCol ?? '244,166,142', LK.warm * .34, .55) } blob(ctx, 0, 556, 52, LK.warmCol ?? '244,166,142', LK.warm * .8, .55) }
  if (LK.chinTint) blob(ctx, 0, 520, 40, '240,170,150', LK.chinTint, .5)
  if (hairShadow) { // shadow of the swept fringe, one step off its real tips
    const f = c => { ctx.filter = 'blur(' + (LK.shadeSoft ?? 1.6) * k + 'px)'; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-180, 200); for (const [x, y] of BANGS) ctx.lineTo(x, y - (LK.shadeUp ?? 8)); ctx.closePath(); ctx.fill(); ctx.filter = 'none' }; f(LK.shadow ?? 'rgba(216,150,138,.62)') }
  plaster(ctx)
  for (const s of [-1, 1]) brow(ctx, e, s); artLayers(ctx, e); lashInk(ctx)
  ctx.save(); ctx.translate(0, LK.nose); nose(ctx); ctx.restore(); ctx.save(); ctx.translate(0, LK.mouthY); mouth(ctx, e); ctx.restore()
}
// 臉上的 OK 繃：她右臉一片膚色加一塊紗布，左臉一片膚色
function plaster(ctx) {
  const box = (x, y, a, w, h, r, fill, ink, lw) => { ctx.save(); ctx.translate(x, y); ctx.scale(.8, 1); ctx.rotate(a); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke() }
  const strip = (x, y, a, len) => { box(x + 1, y + 2.5, a, len, 21, 10, 'rgba(214,150,142,.4)', 'rgba(0,0,0,0)', .1); ctx.restore(); box(x, y, a, len, 21, 10, '#f3cba9', '#b98672', 1.3); ctx.fillStyle = '#edbf9a'; ctx.fillRect(-9, -9.4, 18, 18.8); ctx.fillStyle = 'rgba(255,240,222,.8)'; ctx.fillRect(-len / 2 + 7, -7.5, len - 14, 2.4); ctx.fillStyle = 'rgba(196,140,112,.55)'; for (const u of [-1, 1]) { ctx.fillRect(u * 9 - .5, -9.4, 1, 18.8); for (const [i, j] of [[0, -3.6], [0, 3.6], [4.4, 0]]) { ctx.beginPath(); ctx.arc(u * (14 + i), j, 1, 0, 7); ctx.fill() } } ctx.restore() }
  const G = LK.gauze; box(G[0] + 1, G[1] + 3, G[2], G[3], G[4], 9, 'rgba(214,150,142,.4)', 'rgba(0,0,0,0)', .1); ctx.restore(); box(...G, 9, '#fdfdff', '#a9a7bf', 1.4); ctx.clip(); ctx.strokeStyle = 'rgba(178,184,212,.6)'; ctx.lineWidth = 1.1; for (const i of [-3, -2, -1, 0, 1, 2, 3]) { ctx.beginPath(); ctx.moveTo(-60, i * 8.6 + 2); ctx.lineTo(60, i * 8.6 - 2); ctx.stroke() } ctx.lineWidth = 1.7; for (const x of [-10, 9]) { ctx.beginPath(); ctx.moveTo(x, -60); ctx.lineTo(x + 2, 60); ctx.stroke() } ctx.restore()
  for (const q of LK.strips) strip(...q)
}
// 立繪的五官一層一層貼上去：眼皮淡色和下眼線用「相乘」（不動膚色），睫毛、虹膜、眼白各自貼在自己那一片
function artLayers(ctx, e) {
  const on = s => { ctx.translate(s * EX, EY); ctx.scale(s * EZX, EZY); ctx.rotate(-LK.tilt * EZY / EZX) }, q = ctx.canvas.width / MAPW, C = ctx.canvas
  ctx.save(); ctx.globalCompositeOperation = 'multiply'
  for (const s of [-1, 1]) { ctx.save(); on(s); ctx.drawImage(ART.skin, -230, -190, 540, 330); ctx.restore() }
  // 睫毛片自己的一塊：先把眼睛附近的皮膚照抄過來，再疊睫毛（要在下眼線之前抄，閉眼時才不會帶著一塊深色）
  ctx.globalCompositeOperation = 'source-over'
  for (const s of [-1, 1]) { const x0 = s > 0 ? LPX : -LPX - 132, dx = s > 0 ? 92 : -224; ctx.drawImage(C, (x0 + MAPW / 2) * q, (LPY - MAP0) * q, 132 * q, 97 * q, dx, 584, 132, 97); ctx.save(); ctx.beginPath(); ctx.rect(dx, 584, 132, 97); ctx.clip(); ctx.translate(dx - x0, 584 - LPY); on(s); ctx.drawImage(closing(e, s)[0] > .6 ? ART.lashShut : ART.lash, -230, -190, 540, 330); ctx.restore() }
  ctx.globalCompositeOperation = 'multiply'
  for (const s of [-1, 1]) { ctx.save(); on(s); ctx.globalAlpha = 1 - smooth(.2, .5, closing(e, s)[0]); ctx.drawImage(ART.ink, -230, -190, 540, 330); ctx.restore() }
  ctx.restore()
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 138, 543); ctx.scale(s, 1); ctx.beginPath(); ctx.rect(-35.8, -35.8, 71.6, 71.6); ctx.clip(); ctx.drawImage(ART.iris, -36, -36, 72, 72); ctx.drawImage(ART.iris, -35, -35, 70, 70); ctx.restore() }
  { const X = x => (x - 25) / 215 * 56, Yy = y => 625 + (y - 4) / 125 * 25; ctx.drawImage(ART.white, X(-230), Yy(-190), X(310) - X(-230), Yy(140) - Yy(-190)) }
}
// 咧嘴笑的嘴（照立繪）：兩邊嘴角是深色，中間一整排白牙，牙上只有幾筆淡線（look.js 的 teethMarks：[點…], 粗細, 顏色）
function grinInk(ctx, M, x, y, X, Y0, w, h) {
  ctx.fillStyle = LK.grinInk; ctx.fillRect(X, Y0, w, h); const [a, m, b] = LK.teethEdge ?? [.95, .92, .84]
  ctx.beginPath(); ctx.moveTo(x(-a), Y0); ctx.lineTo(x(a), Y0); ctx.quadraticCurveTo(x(m), y(.6), x(b), y(1.1)); ctx.lineTo(x(-b), y(1.2)); ctx.quadraticCurveTo(x(-m), y(.55), x(-a), Y0); ctx.closePath()
  const g = ctx.createLinearGradient(0, y(0), 0, y(.5)); g.addColorStop(0, LK.teethTop ?? '#e6dce2'); g.addColorStop(.6, '#fffdfc'); ctx.fillStyle = g; ctx.fill()
  for (const [P, k, c] of LK.teethMarks) taper(ctx, P.map(([s, v]) => [x(s), y(v)]), k, c)
  // 下緣那條線畫在牙的面上：下唇線自己的面有一半會被臉皮蓋住，遊戲裡幾乎看不到
  ctx.fillStyle = LK.mouthLow; ctx.fillRect(X, y(LK.lowEdge ?? .93), w, 9)
  ctx.restore(); lipInk(ctx, M)
}
function nose(ctx) { const N = LK.noseInk
  if (LK.noseDot) { const [x, y, a, b] = LK.noseDot; blob(ctx, x, y, a * 2, '255,255,255', .7, b / a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, 7); ctx.fill() }
  if (LK.nosePt) { const [x, y, a, b, c] = LK.nosePt; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, .5, 0, 7); ctx.fill() }
  if (!N) return
  blob(ctx, -3, 410, 13, '246,168,146', .42 * N, 1.2); if (LK.noseTri) { ctx.fillStyle = `rgba(236,176,162,${LK.noseTri})`; ctx.beginPath(); ctx.moveTo(-4, 402); ctx.quadraticCurveTo(-10, 414, -9, 420); ctx.quadraticCurveTo(-4, 424, 3, 428); ctx.quadraticCurveTo(2, 414, -4, 402); ctx.fill() }
  const h = LK.noseHiY || 0; if (LK.noseHi) taper(ctx, [[6, 396 + h], [3, 402 + h], [0, 410 + h]], 4.2, `rgba(255,255,255,${LK.noseHi})`); taper(ctx, [[-3, 421], [-2, 425], [-2.4, 430]], 2.2, `rgba(150,84,72,${N})`)
}
// 雙眼皮線和眼眶周圍的淡色，畫在臉皮上
function fold(ctx, e, s) {
  ctx.save(); ctx.translate(s * EX, EY); ctx.scale(s * EZX, EZY); ctx.rotate(-LK.tilt); const F = EYE.tint
  blob(ctx, 60, -90, 120, F, .26, .42); blob(ctx, X1 - 10, 0, 62, F, .34, .9); blob(ctx, 40, 122, 110, F, .16, .3)
  for (const [P, w, c] of EYE.folds) taper(ctx, P, w, c)
  if (closing(e, s)[0] < .5) for (const [P, w, c] of EYE.under) taper(ctx, P, w, c)
  ctx.restore()
}
function brow(ctx, e, s) { const Q = LK.brow
  ctx.save(); ctx.translate(s * EX, EY + Q.y - 10 * e.browUp - 4 * e.joy + 5 * e.frown - (s > 0 ? 8 : 0) * e.sly); ctx.scale(s, 1); ctx.translate(0, -5 * e.browSad); ctx.rotate(.44 * e.browSad - .22 * e.frown + .05 * e.joy)
  // 一筆畫完：[距眼睛中心 x, y, 粗細]，粗細連續變化、兩頭收尖
  const P = CR(Q.line, 30), A = [], B = []; P.forEach(([x, y, w], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; A.push([x - nx, y - ny]); B.unshift([x + nx, y + ny]) })
  ctx.fillStyle = Q.ink; ctx.beginPath(); for (const p of [...A, ...B]) ctx.lineTo(...p); ctx.closePath(); ctx.fill(); ctx.restore()
}
// 上睫毛的顏色：左邊＝內眼角、右邊＝眼尾、下面＝貼著眼珠的那一緣。look.js 的 EYE.inkRamp 寫 [位置 0～1, 色]，沒寫就用單色
function lashInk(ctx) { if (!EYE.inkRamp) return
  ctx.save(); ctx.beginPath(); ctx.rect(66.5, 555, 35, 27); ctx.clip(); let g = ctx.createLinearGradient(70, 0, 98, 0); EYE.inkRamp.forEach(([t, c]) => g.addColorStop(t, c)); ctx.fillStyle = g; ctx.fillRect(66, 555, 36, 27)
  const c = '#' + (EYE.ink2 ?? EYE.ink).toString(16).padStart(6, '0'); g = ctx.createLinearGradient(0, 577, 0, 564); g.addColorStop(0, c); g.addColorStop(.35, c + 'aa'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(66, 555, 36, 27); ctx.restore()
}
function white(ctx) {
  ctx.save(); ctx.beginPath(); ctx.rect(-66, 555, 132, 27); ctx.clip(); const g = ctx.createLinearGradient(0, 557, 0, 579), W = EYE.white; g.addColorStop(0, W[0]); g.addColorStop(.42, W[0]); g.addColorStop(.6, W[1]); g.addColorStop(1, W[2]); ctx.fillStyle = g; ctx.fillRect(-66, 555, 132, 27)
  // 照眼睛的形狀畫：上眼皮的影子（一深一淺兩階）、內眼角的淚阜、下眼瞼邊的淡色
  if (EYE.lidShade) { const P = ([x, y]) => [(x - 25) / 215 * 56, 568 + (y - 4) / 125 * 11], poly = (L, c) => { ctx.fillStyle = c; ctx.beginPath(); for (const p of L) ctx.lineTo(...P(p)); ctx.closePath(); ctx.fill() }
    ctx.fillStyle = W[1]; ctx.fillRect(-66, 555, 132, 27); const top = [[X0 - 40, -130], [X1 + 40, -130]], under = (a, b) => UP.map(([x, y], i) => [x, y + lerp(a, b, i / (UP.length - 1))]).reverse()
    poly([...top, ...under(26, 58)], EYE.lidShade[0]); poly([...top, ...under(12, 40)], EYE.lidShade[1])
    poly([...DOWN, ...DOWN.map(([x, y]) => [x * .985, y - 9]).reverse()], EYE.tear[1]); { const [x, y] = P([X0 + 2, UP[0][1] + 10]); ctx.fillStyle = EYE.tear[0]; ctx.beginPath(); ctx.ellipse(x, y, 20 / 215 * 56, 26 / 125 * 11, 0, 0, 7); ctx.fill() } }
  ctx.restore()
}
// 虹膜。畫布上虹膜半徑 100，(0,0)＝虹膜中心。顏色全部在 look.js 的 IRIS
function iris(ctx, e, s) { const C = IRIS
  ctx.save(); ctx.beginPath(); ctx.rect(s > 0 ? 102 : -174, 507, 72, 72); ctx.clip(); ctx.translate(s * 138, 543); ctx.scale(s * .35, .35); const el = (x, y, a, b, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, 7); ctx.fill() }
  el(0, 0, 112, 112, C.rim); if (C.rimLow) { const q = ctx.createLinearGradient(-60, 10, 60, 90); q.addColorStop(0, C.rimLow); q.addColorStop(1, C.rim); ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 112, 112, 0, .15, Math.PI - .15); ctx.closePath(); ctx.clip(); ctx.fillStyle = q; ctx.fillRect(-120, 10, 240, 120); ctx.restore(); const h = ctx.createLinearGradient(0, 8, 0, 60); h.addColorStop(0, C.rim); h.addColorStop(1, C.rim + '00'); ctx.fillStyle = h; ctx.fillRect(-120, 8, 240, 60) } ctx.beginPath(); ctx.ellipse(C.lean ?? 0, -1, 100 - (C.line ?? 6), 100 - (C.line ?? 6), 0, 0, 7); ctx.save(); ctx.clip()
  const g = ctx.createLinearGradient(0, -100, 0, 100); C.ramp.forEach(([t, c]) => g.addColorStop(t, c)); ctx.fillStyle = g; ctx.fillRect(-120, -120, 240, 240)
  // 下半部透光，左右兩側收暗
  blob(ctx, 0, 74, 88, C.glow, .85, .62); blob(ctx, -104, 0, 58, C.side, .55, 1.5); blob(ctx, 104, 0, 50, C.side, .5, 1.5)
  // 放射細紋：長短粗細不一、兩頭收尖，上半暗、下半亮。畫得很淡，遠看只是顏色變豐富
  if (C.fibers) for (let i = 0; i < 34; i++) { const h = (Math.sin(i * 12.9898) * 43758.5453) % 1, j = Math.abs(h), a = i / 34 * Math.PI * 2 + h * .1, y = Math.sin(a), r0 = 34 + 12 * j, r1 = 66 + 24 * ((j * 7.3) % 1), c = Math.cos(a); taper(ctx, [[c * r0, y * r0], [c * (r0 + r1) / 2, y * (r0 + r1) / 2], [c * r1, y * r1]], 3 + 4 * ((j * 3.7) % 1), y > .05 ? C.fibers[1] : C.fibers[0]) }
  // 靠外框內側暗一圈，眼珠才有厚度
  if (C.inner) { const q = ctx.createRadialGradient(0, 0, 66, 0, 0, 98); q.addColorStop(0, `rgba(${C.inner},0)`); q.addColorStop(1, `rgba(${C.inner},.6)`); ctx.fillStyle = q; ctx.fillRect(-120, -120, 240, 240) }
  // 碎光：大小不一的斜面，不是等距的放射線
  for (const [x, y, a, b, r, c] of C.facets) el(x, y, a, b, c, r)
  // 瞳孔：直的、邊緣柔，下緣融進顏色裡
  const [px, py, pw, ph] = C.pupil; blob(ctx, px, py, ph * 1.25, C.pupilSoft, .75, 1); ctx.save(); ctx.translate(px, py); ctx.scale(pw / ph, 1); const q = ctx.createLinearGradient(0, -ph, 0, ph); q.addColorStop(0, C.pupilTop); q.addColorStop(1, C.pupilLow); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, ph, 0, 7); ctx.fill(); ctx.restore()
  // 上眼皮落在眼珠上的影子，下緣一高一低
  ctx.fillStyle = C.lid; ctx.beginPath(); ctx.moveTo(-130, -130); ctx.lineTo(130, -130); for (const [x, y] of CR(C.lidEdge, 40)) ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.restore()
  // 亮點不跟著左右翻轉：光從同一邊來
  for (const [x, y, a, b, r, c] of C.sparks) el(x * s, y, a, b, c, r * s); ctx.restore()
}
function mouth(ctx, e) {
  // 臉皮上只剩下唇的淡色（跟著下唇走）；嘴本身是 mouthMesh 的面
  const M = mouthPose(e), y = 473, low = y + M.low; if (LK.lipSoft) blob(ctx, 0, low + (M.open || M.grin ? 4 : 13.5), 15 * LK.mouth + 6, '232,128,118', LK.lipSoft * (M.open ? .7 : 1), .42)
  ctx.save(); ctx.translate(0, -LK.mouthY); mouthInk(ctx, M); ctx.restore()
}
// 嘴的顏色：口腔（上暗下亮）、舌頭、上排牙。高度會跟著張開的程度拉長，所以這裡畫成滿版的一塊
function mouthInk(ctx, M) {
  const X = -100.5, Y0 = 533.5, w = 55, h = 20.5, y = v => 535 + 17.5 * v, x = s => -73 + 25.5 * s, ink = LK.mouthInk ?? '#7a322f'
  ctx.save(); ctx.beginPath(); ctx.rect(X, Y0, w, h); ctx.clip(); let g = ctx.createLinearGradient(0, y(.1), 0, y(1)); g.addColorStop(0, '#5e1c28'); g.addColorStop(1, '#9c3f46'); ctx.fillStyle = g; ctx.fillRect(X, Y0, w, h)
  const el = (cx, v, a, q, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x(cx), y(v), a * 25.5, q * 17.5, 0, 0, 7); ctx.fill() }
  if (!M.grin) { el(0, 1.05, .8, .5, '#dc7674'); el(-.05, 1.1, .62, .42, '#ec908a'); taper(ctx, [[x(0), y(.72)], [x(.01), y(.85)], [x(0), y(1)]], .7, 'rgba(176,72,78,.55)') }
  // 上排牙：下緣中間低、兩邊往上收，牙下面一道影子
  if (M.grin && LK.teethMarks) return grinInk(ctx, M, x, y, X, Y0, w, h)
  const T = M.grin ? .9 : LK.teeth ?? .34, edge = (d, s0) => { ctx.beginPath(); ctx.moveTo(x(-s0), Y0); ctx.lineTo(x(s0), Y0); ctx.lineTo(x(s0), y(T * .72 + d)); ctx.quadraticCurveTo(x(s0 * .55), y(T + d), x(0), y(T + d)); ctx.quadraticCurveTo(x(-s0 * .55), y(T + d), x(-s0), y(T * .72 + d)); ctx.closePath() }
  edge(.08, 1); ctx.fillStyle = 'rgba(70,16,30,.45)'; ctx.fill(); edge(0, .97); g = ctx.createLinearGradient(0, y(0), 0, y(Math.max(.2, T * .6))); g.addColorStop(0, '#dccfd8'); g.addColorStop(.55, '#fffdfb'); ctx.fillStyle = g; ctx.fill()
  if (M.grin) for (const s of [-1, 1]) taper(ctx, [[x(s * .84), y(.42)], [x(s * .6), y(.5)], [x(s * .34), y(.52)]], .8, 'rgba(190,150,160,.7)')
  ctx.restore()
  lipInk(ctx, M)
}
// 唇線的顏色：上面一條給上唇線、下面一條給下唇線（mouthLow，咧嘴笑時下緣比上緣淡）
function lipInk(ctx, M) {
  const ink = LK.mouthInk ?? '#7a322f', end = LK.mouthEnd ?? ink, low = M.grin && LK.mouthLow
  for (const [y0, a, b] of [[533.5, ink, end], [543.7, low || ink, end]]) { const g = ctx.createLinearGradient(50, 0, 98, 0); g.addColorStop(0, a); g.addColorStop(low && y0 > 540 ? .35 : .55, a); g.addColorStop(low && y0 > 540 ? .82 : 1, b); ctx.fillStyle = g; ctx.fillRect(45.5, y0, 56, 10.3) }
}
