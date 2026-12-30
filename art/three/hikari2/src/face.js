import { Y, FLOOR, lerp, clamp, smooth, range } from './geo.js'
import { FACE as LK, BROW, MOUTH, BANGS } from './facelook.js'
import { grinPose } from './mouth.js'
import { area, stroke, blob, spline, paintLines, paintWhite, paintLash, paintEar, irisPaint } from './facepaint.js'
import { fitPoint } from './fit.js'
import { head, UNIT, CHIN } from './head.js'
// 臉：基礎頭（head.js）的網格接上我們的骨頭、著色器和貼圖
const at = p => [p[0], p[1] + CHIN, p[2]], H = head()
// ---- 骨頭：眼皮、嘴、眉各一組（只平移），眼珠一根（轉）
const NAME = { lid: b => 'lid' + b, mouth: b => b < 5 ? 'lip' + b : b === 5 ? 'cheek' : 'mouth' + b, teeth: b => b < 3 ? 'lipT' + b : 'mouthT' + b, brow: b => 'brow' + b, band: b => 'lidB' + b, ball: () => 'lidBall', ink: b => 'mouthInk' + b, cave: () => 'mouthCave', grit: () => 'mouthGrit', grin: () => 'mouthGrin' } /* 開頭要是 lid、mouth、brow…，匯出程式靠名字認表情骨 */, bone = (g, b, s) => NAME[g](b) + (b < H.reg[g].nC ? '' : s)
export const faceBones = [...Object.entries(H.reg).flatMap(([g, R]) => R.at.map((p, b) => [bone(g, b, 'L'), at(p)])), ['eyeL', at(UNIT([17.3 + EYEX(), 1443.2, 21]))]]
function EYEX() { const P = H.parts.iris.P, O = H.orig.iris; return (P[0][0] - O[0][0]) / .4 * Math.sign(P[0][0]) }
const skinOf = (id, i) => { const w = H.parts[id].W[i], s = w ? w.reduce((q, v) => q + v[3], 0) : 0, k = s > 1 ? 1 / s : 1, m = new Map(); for (const [g, b, q, v] of w || []) { const n = bone(g, b, q); m.set(n, (m.get(n) || 0) + v * k) } const L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 3), t0 = L.reduce((q, v) => q + v[1], 0), full = id === 'skin' && H.rims.eye.has(i) && t0 > .5 ? Math.min(1, s) / t0 : 1; /* 只留三根骨頭；眼皮邊緣把切掉的重量補回去，大眼睛才閉得緊 */ if (full > 1) for (const v of L) v[1] *= full; const t = t0 * full; return t < .999 ? [...L, ['head', 1 - t]] : L }
// 表情 → 每組骨頭走多少。數字是基礎頭自己的表情各用幾成
export const EXPR = { smile: .5, joy: 0, round: 0, frown: 0, browUp: 0, browSad: 0, blinkL: 0, blinkR: 0, open: 0, lookX: 0, lookY: 0, sly: 0 }
// 眉毛本來就壓得低的人，皺眉、難過時少往下走，才不會掉到眼睛上
const browRoom = clamp((Math.min(BROW.pts[0][1], BROW.pts[1][1] - .03) - .98) / .24, .3, 1)
export function moveFace(rig, e) {
  const j = e.joy || 0, f = e.frown || 0, sad = e.browSad || 0, big = smooth(.6, 1, j), set = { lid: {}, mouth: {}, brow: {} }; set.teeth = set.mouth
  for (const [s, i] of [['L', 0], ['R', 1]]) { const b = clamp(e['blink' + s] || 0), o = (1 - b) * (1 - big)
    set.lid[s] = { e_shut: b * (1 - big), e_joy: big, e_angry: f * o, e_fun: clamp(j * 1.2 + (e.sly || 0) * .4) * o, e_sad: sad * .7 * o }
    set.brow[s] = { b_angry: f * (1 - sad) * browRoom, b_sad: sad * .75 * browRoom, b_up: e.browUp || 0, b_joy: j * .4 }
    const op = e.open || 0, sm = clamp(e.smile || 0), G = j > 0 ? op : 0
    set.mouth[s] = { m_laugh: G * lerp(1.05, 1.3, big), m_smile: Math.min(1.1, sm * lerp(MOUTH.smile[i], .8, clamp(j * 2))) * (1 - G) /* 笑到底就好，再多嘴角會被扯出毛邊 */, m_i: j > 0 ? 0 : op * 1.5, m_down: (f * .35 * (sad ? 0 : 1) + sad * .55 + (sad || j ? 0 : MOUTH.down)) * (1 - op), m_small: 0, m_a: (e.round || 0) + (j > 0 ? 0 : op * .3) } }
  set.ball = Object.fromEntries(['L', 'R'].map(s => [s, { back: smooth(.6, .95, Math.max(e['blink' + s] || 0, big)) }])); set.ink = set.cave = set.mouth; set.grit = { L: { grit: 0 }, R: { grit: 0 } }; set.grin = { L: { grin: 0 }, R: { grin: 0 } }
  // 平常露齒笑：跟著 smile 走，專注、用力、難過（smile 0）就收起來；大笑、開口用原本的
  { const g = MOUTH.grin ? smooth(.1, .35, e.smile || 0) * (1 - smooth(0, .3, Math.max(j, e.open || 0, e.round || 0))) : 0; if (g) [['L', 0], ['R', 1]].forEach(([s, i]) => { const m = set.mouth[s], to = grinPose(i); for (const k in to) m[k] = lerp(m[k] || 0, to[k], g); set.grin[s].grin = m.grit = g }) }
  set.band = { L: { ...set.lid.L, ...set.brow.L }, R: { ...set.lid.R, ...set.brow.R } }
  // 用力：咬牙。嘴往兩邊拉開、露出咬住的牙，跟專注（抿著）分得開
  { const grit = smooth(.6, .8, f) * smooth(.2, .5, e.open || 0) * (j > 0 ? 0 : 1); if (grit) for (const s of ['L', 'R']) { const m = set.mouth[s], to = { m_laugh: .3, m_i: .9, m_down: .55, m_a: 0, m_smile: 0 }; for (const k in to) m[k] = lerp(m[k] || 0, to[k], grit); set.grit[s].grit = m.grit = grit /* m.grit：嘴裡的舌頭往後收 */ } }
  const h = rig.rest.head, big1 = (() => { const R = H.reg.mouth, b = R.at.findIndex((_, i) => i >= R.nC && Math.abs(R.at[i][0]) > 3); return Math.abs(rig.rest[bone('mouth', b, 'L')][0] / R.at[b][0]) })() // 有的角色身體程式會把整顆頭放大，表情走的距離要一起放大，眼睛才閉得緊、牙齒才貼得到嘴唇
  for (const [g, R] of Object.entries(H.reg)) R.at.forEach((_, b) => { const mid = b < R.nC; for (const s of mid ? ['M'] : ['L', 'R']) { const d = [0, 0, 0]; for (const k of R.keys) { const w = mid ? ((set[g].L[k] || 0) + (set[g].R[k] || 0)) / 2 : set[g][s][k] || 0; if (w && (g === 'grit' || g === 'grin')) { const A = R.at[b], a = fitPoint(at(A)), t = fitPoint(at(A.map((v, c) => v + R.move[k][b][c]))); t.forEach((v, c) => d[c] += (v - a[c]) * w) } else if (w) R.move[k][b].forEach((v, c) => d[c] += v * w * big1) }
    const n = bone(g, b, s), r = rig.rest[n]; rig.get(n).position.set(r[0] - h[0] + (s === 'R' ? -1 : 1) * d[0], r[1] - h[1] + d[1], r[2] - h[2] + d[2]) } })
  for (const s of ['L', 'R']) { { const n = 'eye' + s, r = rig.rest[n], b = s === 'L' ? e.blinkL : e.blinkR, inw = clamp((s === 'L' ? -1 : 1) * (e.lookX || 0)); rig.get(n).position.set(r[0] - h[0], r[1] - h[1], r[2] - h[2] - big1 * (3 * smooth(.6, .95, Math.max(b || 0, big)) + .7 * inw)) } /* 閉眼時眼珠往裡收，不會從睫毛縫露出來 */ rig.get('eye' + s).rotation.set(-.09 * (e.lookY || 0), .11 * (e.lookX || 0) * ((s === 'L' ? -1 : 1) * (e.lookX || 0) > 0 ? .72 : 1), 0) /* 往鼻子那邊轉少一點、往裡收，虹膜才不會壓到眼角的皮膚 */ }
}
// ---- 貼圖：1 格＝身體 1 單位。臉照正面投影（x, h）；下面一排放虹膜、眼白、睫毛、口腔，最上面放眉毛的顏色
const SPAN = 94, LOWH = -17, uvAt = (x, h) => [.5 + x / SPAN, (h - LOWH) / SPAN], TY = -9.5, IC = H.parts.iris.P.reduce((o, p) => p[0] > 0 ? [Math.min(o[0], p[0]), Math.max(o[1], p[0]), Math.min(o[2], p[1]), Math.max(o[3], p[1])] : o, [99, -99, 99, -99])
const earXY = (z, h) => [2 + (h - 19) * 1.5, 64.6 + (z + 13.5) * .76], lineAt = h => { const T = LK.lineAt; let i = 0; while (i < T.length - 2 && h > T[i + 1][0]) i++; return lerp(T[i][1], T[i + 1][1], smooth(T[i][0], T[i + 1][0], h)) }
const TILE = {
  skin: p => uvAt(p[0], clamp(p[1], -1.5, 63)),
  iris: p => { const s = Math.sign(p[0]); return uvAt(s * 38 + s * (Math.abs(p[0]) - (IC[0] + IC[1]) / 2) / (IC[1] - IC[0]) * 13, TY + (p[1] - (IC[2] + IC[3]) / 2) / (IC[3] - IC[2]) * 13) },
  white: p => uvAt(-21 + (Math.abs(p[0]) - 18.1) * .8, TY + (p[1] - 36.5) * .8),
  lash: (p, u, v) => v > 4 ? uvAt(p[0], p[1]) : uvAt(v > 3 ? 11 : -8 + 16 * u, TY + (v > 3 ? 0 : v <= 1 ? .4 + 6 * v : v <= 2 ? -2.7 + 2.5 * (v - 1) : -6.5 + 3.2 * (v - 2))), // 三排：眼線帶、下眼線、雙眼皮線；4＝膚色、5＝照皮膚原來的畫
  grin: (p, u, v) => v > 50 ? uvAt(u, v - 100) : uvAt(-42.5 + (u - .5) * 8, 17 + (v - .5) * 5), // 露齒笑的牙
  grit: (p, u, v) => uvAt(-42.5 + (u - .5) * 8, 4 + (v - .5) * 5), // 咬牙的牙，在另一邊的角落
  ink: () => uvAt(42, 4), // 口裂線的顏色，放在臉旁邊用不到的角落
  mouth: (p, u, v) => uvAt(20 + (u - .5) * 13.4, TY - (v - .5) * 13.4),
  ear: p => uvAt(...earXY(p[2], p[1])), // 耳朵外側：從旁邊看的樣子，橫過來放在最上面右半
  brow: p => uvAt(-20 + (Math.abs(p[0]) - 18) * .8, 70),
}
const noseInk = (x, h, z) => z < 30 || h < 17 || Math.abs(x) > 11 ? 1 : lerp(lerp(.5, .15, smooth(24, 27, h) * smooth(37, 33, h)), 0, smooth(.1, .5, Math.abs(x)) * smooth(11, 9, Math.abs(x)) * smooth(17, 18.5, h)) // 正側面的鼻子輪廓（x 靠近 0）照留
export function face(b) {
  b.tag('base'); const S = H.parts.skin, isFront = i => i < H.front && S.P[i][2] > 1 && Math.abs(S.P[i][0]) < 33
  const MG = MOUTH.grin ? 1 : 0, MW = 8.5 + 6.5 * MG + 3 * Math.max(0, H.mouth.up.at(-1)[0] - 4.5) // 嘴邊不描邊的範圍跟著嘴寬走，笑起來的摺痕才不會變成黑線
  // 每一點朝下的程度，跟鄰居抹平幾次，下巴陰影的邊才不會鋸齒
  let DOWN = H.normal.map(n => (-n[1] - .83) / .16); { const N = DOWN.map(() => new Set()); for (const t of S.F) for (const a of t) for (const c of t) if (a !== c) N[a].add(c); for (let k = 0; k < 4; k++) DOWN = DOWN.map((v, i) => N[i].size ? (v + [...N[i]].reduce((s, j) => s + DOWN[j], 0) / N[i].size) / 2 : v) }
  // 露齒笑時嘴邊的皮膚會摺在一起：先算出笑開以後的臉，摺到的點不描邊（不然會冒碎點），嘴以外的臉頰照常描
  let FOLD = null, PO = null; if (MG) { const R = H.reg.mouth, g = grinPose(0); PO = S.P.map((p, i) => { const o = [...p]; if (i < H.front) for (const [h, b, s, v] of [...(S.W[i] || [])].sort((a, b) => b[3] - a[3]).slice(0, 3)) if (h === 'mouth') for (const k of R.keys) R.move[k][b].forEach((d, n) => { o[n] += d * v * (g[k] || 0) * (n || s !== 'R' ? 1 : -1) }); return o })
    const E = new Map(), A = S.P.map(() => 1), nr = t => { const [a, b, c] = t.map(i => PO[i]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l) }
    for (const t of S.F) { if (!t.every(i => i < H.front && Math.abs(PO[i][0]) < 20 && PO[i][1] < 25 && PO[i][2] > 24)) continue; const n = nr(t); for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], K = Math.min(a, b) + '_' + Math.max(a, b), m = E.get(K); if (m) { const d = m.reduce((s, v, q) => s + v * n[q], 0); A[a] = Math.min(A[a], d); A[b] = Math.min(A[b], d) } else E.set(K, n) } }
    FOLD = A.map(d => smooth(.45, .8, d)); for (let k = 0; k < 4; k++) { const B = [...FOLD]; for (const t of S.F) { const m = Math.min(...t.map(i => FOLD[i])); for (const i of t) B[i] = Math.min(B[i], m) } FOLD = B } }
  const cheek = i => smooth(1, 1.15, Math.hypot(PO[i][0] / 14.2, (PO[i][1] - 14.5) / (PO[i][1] > 14.5 ? 6.8 : 10)))
  const make = (i, f) => { const [x, h, z] = S.P[i], n = H.normal[i], front = isFront(i), ear = f >= 2 && H.ears.has(i), rim = H.rims.eye.has(i) || H.rims.mouth.has(i), Q = Math.hypot((Math.abs(x) - 18) / 7.4, (h - 36.2) / 5.2)
    // 描邊：下巴和臉頰最重，眼眶、嘴邊沒有；鼻樑側面重一點
    const line = rim || Math.abs(x) > 4 && Math.abs(x) < 15 && h > 38 && h < 60 && z > 20 ? 0 : noseInk(x, h, z) * (ear ? LK.earLine : lineAt(h)) * (front ? (h > 38 ? smooth(3, 4, Q) : smooth(1.3, 2.8, Q)) : 1) * (z > 25 ? Math.max(smooth(16, 20, Math.abs(x)), MG ? Math.max(cheek(i), h < 14.5 ? smooth(1.2, 2.1, Math.hypot(x / MW, (h - 14.5) / 4.5)) : 0) : smooth(1.2, 2.1, Math.hypot(x / MW, (h - 14.5) / (h > 14.5 ? lerp(3.3, 6 + 2 * MG, smooth(2, 5, Math.abs(x))) : 3.3 + 1.2 * MG))), .25 * smooth(1.1, .3, Math.abs(x))) : 1) * (FOLD ? Math.max(FOLD[i], smooth(9.6, 8.6, PO[i][1]), smooth(.9, .3, Math.abs(x)) * smooth(15, 13, h)) : 1) * (i < H.front ? 1 : .6)
    // 陰影分界＝到一條線的距離（正面、後腦用同一條算式，邊才會是平滑的線）：下巴底，加上耳後和後頸
    const under = Math.min(DOWN[i], (19 - h) / 5) - 2.5 * smooth(1.4, .8, Math.hypot(x / 8, (h - 14) / 3.4)), behind = Math.min((lerp(8, -3, smooth(16, 24, h)) - z) / 4, (33 - h) / 4), dk = Math.max(under, behind), shade = ear && f === 2 ? -1 : clamp(ear ? Math.min(dk, (-.1 - n[0] * Math.sign(x)) / .3) : dk, -1, 1)
    const uv = f === 2 ? TILE.ear([x, h, z]) : TILE.skin([x, h]), id = b.vert(at(S.P[i]), f === 3 ? 'skin' : 'face', [h, shade, line], [uv[0], f === true || f === 2 ? uv[1] : -1], i < H.front ? skinOf('skin', i) : [['head', 1]]); for (let k = 0; k < 3; k++) b.n[id * 3 + k] = n[k]; return id }
  // 四份：正面、後腦（遊戲會塗成髮色）、耳朵外側（有貼圖）、耳背和後頸（一般皮膚）
  const M = [new Map(), new Map(), new Map(), new Map()], out = t => t.reduce((s, i) => s + H.normal[i][0] * Math.sign(S.P[i][0]), 0) > .15, get = (i, f) => { const m = M[+f]; if (!m.has(i)) m.set(i, make(i, f)); return m.get(i) }
  for (const t of S.F) { const f = t.some(isFront) || (t.every(i => H.ears.has(i)) ? (out(t) ? 2 : 3) : H.nape.has(t) ? 3 : false); b.ix.push(get(t[0], f), get(t[1], f), get(t[2], f)) }
  for (const id of ['mouth', 'white', 'iris', 'lash', 'brow', 'grit', 'grin', 'ink']) { if (!H.parts[id]) continue; const q = H.parts[id], v0 = b.p.length / 3; q.P.forEach((p, i) => { const e = TILE[id](p, q.U[i * 2], q.U[i * 2 + 1]), k = b.vert(at(p), 'face', [p[1], -1, id === 'grin' && i < 203 ? 0.28 * smooth(2.6, 1, Math.abs(p[0])) : 0], e, id === 'iris' ? [[p[0] > 0 ? 'eyeL' : 'eyeR', 1]] : skinOf(id, i)); b.n[k * 3 + 2] = 1 }); for (const t of q.F) b.ix.push(...t.map(i => v0 + i)) }
}
// ---- 畫圖。座標就是 (x, h)，y 往上
const clipTo = (ctx, x, y, w, h, f) => { ctx.save(); ctx.beginPath(); ctx.rect(x - w, y - h, w * 2, h * 2); ctx.clip(); ctx.translate(x, y); f(); ctx.restore() }
export function paintFace(ctx, e, hairShadow = 1) {
  const W = ctx.canvas.width, k = W / SPAN; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = LK.skin; ctx.fillRect(0, 0, W, W); ctx.setTransform(k, 0, 0, -k, W / 2, W * (1 + LOWH / SPAN))
  // 臉中間比脖子白一點，到邊緣淡回身體的膚色
  blob(ctx, 0, 30, 34, 36, LK.pale, 1, .6)
  paintLines(ctx, e, H)
  if (hairShadow && BANGS.length) { ctx.fillStyle = LK.shadow; ctx.beginPath(); ctx.moveTo(-37, 63.5); const Q = BANGS.map(([x, r]) => [x * .208, 71.6 - ((r > 340 ? 340 + (r - 340) * .895 : r) - 76) * .208 + 1.2 + 22.4]); Q.forEach((p, i) => { const q = Q[Math.min(i + 1, Q.length - 1)]; ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) }) /* 轉角收圓，影子才不會是硬邊鋸齒 */; ctx.closePath(); ctx.fill() }
  ctx.fillStyle = LK.skin; ctx.fillRect(-47, -17, 94, 15); ctx.fillRect(-47, 63.6, 94, 14)
  { ctx.save(); ctx.beginPath(); ctx.rect(1, 63.8, 45, 13); ctx.clip(); paintEar(ctx, earXY); ctx.restore() }
  for (const s of [-1, 1]) clipTo(ctx, s * 38, TY, 7, 7, () => irisPaint(ctx, s, H))
  clipTo(ctx, -21, TY, 8.6, 7, () => { const g = ctx.createLinearGradient(0, 5, 0, -5); LK.white.forEach((c, i) => g.addColorStop(i / (LK.white.length - 1), c)); ctx.fillStyle = g; ctx.fillRect(-9, -8, 18, 16); paintWhite(ctx, H, p => [(p[0] - 18.1) * .8, (p[1] - 36.5) * .8]) })
  clipTo(ctx, 0, TY, 9, 7, () => paintLash(ctx))
  clipTo(ctx, 20, TY, 6.9, 6.9, () => { ctx.fillStyle = LK.gum; ctx.fillRect(-7, -7, 14, 14); const g = ctx.createLinearGradient(0, 0, 0, -6.7); g.addColorStop(0, LK.lipIn); g.addColorStop(1, LK.gum); ctx.fillStyle = g; ctx.fillRect(-7, -7, 14, 7); ctx.fillStyle = LK.teeth; ctx.fillRect(-7, 0, 6.8, 7); ctx.fillStyle = LK.gum; ctx.fillRect(-.1, 0, 7.1, 7); blob(ctx, 2.6, 2.4, 3.2, 3, LK.tongue, 1, .55) })
  ctx.fillStyle = MOUTH.color; ctx.fillRect(40, 2, 5, 4)
  clipTo(ctx, -42.5, 17, 4.3, 5, () => { ctx.fillStyle = LK.teeth; ctx.fillRect(-5, -3, 10, 6); const g = ctx.createLinearGradient(0, 2.5, 0, .9); g.addColorStop(0, LK.toothShade); g.addColorStop(.6, LK.toothShade); g.addColorStop(1, LK.teeth); ctx.fillStyle = g; ctx.fillRect(-5, .1, 10, 3.6); ctx.fillStyle = MOUTH.color; ctx.fillRect(-5, -5, 10, 2.68) // 最下面一條＝下唇的線
    if (MOUTH.grin && MOUTH.grin.bite) stroke(ctx, [[-3.7, -.35, .02], [-2.6, -.4, MOUTH.grin.bite], [0, -.42, MOUTH.grin.bite * 1.15], [2.6, -.4, MOUTH.grin.bite], [3.7, -.35, .02]], LK.toothLine || '#dcb4ae') // 上下排牙咬合的淡線
    if (MOUTH.grin) for (const m of [1, -1]) { const s = ctx.createLinearGradient(m * 2.1, 0, m * 3.7, 0); s.addColorStop(0, 'rgba(205,186,200,0)'); s.addColorStop(1, 'rgba(205,186,200,.8)'); ctx.fillStyle = s; ctx.fillRect(m > 0 ? 2.1 : -5, -2.3, 2.9, 5) }
    // 虎牙：從上排牙垂下來的一個尖，兩邊細線，尖下面一小塊深色
    if (MOUTH.grin) { for (const m of [1, -1]) { area(ctx, [[m * 3.72, 2.6], [m * 3.5, .6], [m * 3.3, -1], [m * 3.22, -2.5], [m * 5, -2.5], [m * 5, 2.6]], '#7d4540'); stroke(ctx, [[m * 2.35, .8, .02], [m * 2.38, -.3, .07], [m * 2.32, -1.5, .02]], '#c9b4b0') } stroke(ctx, [[0, 2, .02], [0, .2, .05], [0, -2, .02]], '#e4d0cb') } })
  clipTo(ctx, -42.5, 4, 4.3, 2.9, () => { ctx.fillStyle = LK.teeth; ctx.fillRect(-5, -3, 10, 6); ctx.fillStyle = LK.toothLine || '#c9a0a0'; for (let i = -3; i <= 3; i++) ctx.fillRect(i * .95 - .03, -3, .06, 6); ctx.fillStyle = MOUTH.color; ctx.fillRect(-5, -.12, 10, .3) })
  { const g = ctx.createLinearGradient(-27, 0, -12, 0); g.addColorStop(0, LK.brow); g.addColorStop(1, LK.brow); ctx.fillStyle = g; ctx.fillRect(-30, 66, 20, 8) }
}
