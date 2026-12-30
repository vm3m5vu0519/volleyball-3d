// 全隊共用的手：整隻手是一張連著的面。手掌的環狀面直接分進四根手指，相鄰兩指共用指蹼的點；拇指從手掌側面的一圈接出去。
// 八個人同一份（茜先定案）：手指細、由根部收到指尖、關節起伏、指縫有深一階的線和影子、拇指根的肉厚。各角色只在 hand.js 給位置和大小
// 手掌座標：[t 從手腕往指尖, x 手背＋／掌心－, y 拇指那一側＋]，單位跟模型一樣（乘 k）
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
const G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]
// 依照節點做平滑內插：[[位置, 值…], …]
const curve = K => v => { const n = K.length; if (v <= K[0][0]) return K[0].slice(1); if (v >= K[n - 1][0]) return K[n - 1].slice(1); let i = 0; while (K[i + 1][0] < v) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], h = c[0] - b[0], t = (v - b[0]) / h, o = []
  for (let k = 1; k < b.length; k++) { const m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h; o.push((2 * t ** 3 - 3 * t * t + 1) * b[k] + (t ** 3 - 2 * t * t + t) * m0 + (-2 * t ** 3 + 3 * t * t) * c[k] + (t ** 3 - t * t) * m1) } return o }
const D = [.553, -.828, .09], O = [.832, .555, 0], F_ = [0, .1, 1] // 靜止姿勢時手的三個方向：往指尖、往手背、往拇指
const NP = 36, NT = 14 // 手掌一圈、拇指一圈的點數；手指一圈 12 點

// origin＝手腕中心（世界座標）、k 整體大小、palm 手掌寬、finger 指長、thumb 拇指長、thick 手指粗細。回傳的 at、FINGERS、fingerAxis、fingerPoint、handSpace 跟舊的 hand.js 同名同義，rig.js 不用改
export function makeHand({ origin = [143, 395, -2], k = 1.08, palm = 1, finger = 1, thumb = 1, thick = 1 } = {}) {
  const at = (t, x, y) => origin.map((v, i) => v + k * (D[i] * t + O[i] * x + F_[i] * y))
  const handSpace = p => { const q = sub(p, origin).map(v => v / k); return [dot(D, q), dot(O, q), dot(F_, q) / 1.01] }
  const FINGERS = [{ y0: 8.9, len: 32.4, r: 2.92, sp: 5, t0: 23.4, c: 6.6 }, { y0: 3, len: 36.6, r: 3.02, sp: 1.5, t0: 24.6, c: 7.8 }, { y0: -2.8, len: 34, r: 2.9, sp: -2.4, t0: 24, c: 9.2 }, { y0: -8.1, len: 27, r: 2.52, sp: -6.4, t0: 22, c: 9.6 }].map(F => ({ ...F, y0: F.y0 * palm, len: F.len * finger, r: F.r * thick, joints: [0, .42, .70] })).concat([{ thumb: true, len: 33 * thumb, r: 3.25 * thick, joints: [.05, .42, .72] }])
  const TH = curve([[-.1, 1.5, -2, 4.5], [0, 4, -2.7, 6.2], [.2, 8.6, -4.1, 10.6], [.42, 14.6, -5.3, 16], [.72, 24.2, -6.9, 22.4], [1, 33, -7.6, 26.6], [1.1, 36.1, -7.7, 28]].map(([s, t, x, y]) => [s, 4 + (t - 4) * thumb, x, (6.2 + (y - 6.2) * thumb) * palm]))
  // 手指放鬆時往掌心彎，越到指尖越彎，四指彎的程度不同
  const fingerAxis = (F, s) => F.thumb ? TH(s) : [F.t0 + s * F.len - 1.9 * Math.max(0, s) ** 3, -F.c * Math.max(0, s) ** 1.8, F.y0 + F.sp * (s - .35 * s * s)]
  const fingerPoint = (F, s) => at(...fingerAxis(F, s))
  // 一根手指在 s 的方向：d 往指尖、n 指背、e 拇指那一側
  const NAILDIR = unit([-.1, .62, .78]) // 拇指的指甲朝外上方，不跟另外四指同一面
  const frame = (F, s) => { const d = unit(sub(fingerAxis(F, Math.min(1, s) + .02), fingerAxis(F, Math.min(1, s) - .02))), o = F.thumb ? NAILDIR : [0, 1, 0], n = unit(add(o, d, -dot(o, d))); return { d, n, e: cross(d, n) } }
  // 粗細 [兩側, 指背, 指腹]：關節略粗、中間收、指腹有肉、指尖圓
  const size = (F, s) => { const [, j1, j2] = F.joints, tip = Math.sqrt(Math.max(.0004, 1 - clamp((s - .87) / .135) ** 2.3)), T = F.thumb
    const w = T ? curve([[0, 1.75], [.2, 1.58], [.34, 1.36], [.42, 1.27], [.56, .95], [.72, 1.12], [.84, 1.04], [.93, .9], [1, .74]])(s)[0] : (1.1 - .43 * s) * (1 + .1 * G(s, j1, .075) + .075 * G(s, j2, .05) - .06 * G(s, .56, .08) - .06 * G(s, .25, .1))
    const up = T ? w * .84 : w * (.95 + .04 * G(s, j1, .06)), dn = T ? w * (.86 + .1 * G(s, .86, .1)) : w * (.94 + .07 * G(s, .25, .09) - .07 * G(s, j1, .05) + .06 * G(s, .56, .07) - .06 * G(s, j2, .04) + .1 * G(s, .86, .08))
    return [w, up, dn].map(v => v * F.r * tip).concat(F.r * w * (1 - tip) * .42) }
  // 手指表面：a 角度（0 拇指側、90° 指背、180° 小指側、270° 指腹）
  const surf = (F, s, a, up = 0) => { const { n, e } = frame(F, s), [w, hi, lo, sh] = size(F, s), c = Math.cos(a), S = Math.sin(a), q = v => Math.sign(v) * Math.abs(v) ** .92; return add(add(fingerAxis(F, Math.min(1, s)), e, q(c) * (w + up)), n, q(S) * ((S > 0 ? hi : lo) + up) + sh) }

  // ---- 手掌：[t, 半寬, 中心, 手背厚, 掌心厚]
  const PALM = curve([[-14, 8.6, -.1, 7.2, 7.2], [-8, 8, -.2, 6.7, 6.5], [-2, 8, 0, 6.1, 6.1], [4, 9, .3, 5.6, 6], [10, 10.3, .6, 5.3, 5.8], [17, 11.4, .6, 4.7, 5.2], [22, 11.9, .5, 3.9, 4.5], [26, 12, .4, 3.2, 3.9], [30, 11.9, .3, 2.7, 3.4]])
  const ROWS = [-9, -4, 1, 6.5, 12, 17, 20.5, 23, 25.5, 28], HOLE = { r0: 2, r1: 5, cols: [1, 0, 35, 34, 33] } // 拇指從第 r0～r1 列、這幾欄接出去
  // 第 j 欄：0 食指外側、1～17 手背、18 小指外側、19～35 掌心
  const palmAt = (t, a) => { const [w, c, hi, lo] = PALM(t), C = Math.cos(a), S = Math.sin(a), y = Math.sign(C) * Math.abs(C) ** .9 * w + c; let x = Math.sign(S) * Math.abs(S) ** .86 * (S > 0 ? hi : lo)
    if (S > 0) { x += S * (.5 * G(y, 2.4, 3.2) * smooth(6, 20, t) + .42 * Math.cos(((a / Math.PI * 18 - 1) % 4 - 2) / 2 * Math.PI) * smooth(4, 14, t) * smooth(25, 20, t) - .9 * smooth(1, -10, y) * smooth(4, 18, t)) } // 手背：食指和中指的掌骨最高，往小指那邊斜下去
    else x += -S * (-7 * G(t, 8.5, 8) * G(y, 6.4, 4.4) - 2.6 * G(t, 8, 9.5) * G(y, -6.4, 3.8) + 1.7 * G(t, 14, 7) * G(y, -1, 4) - 1.2 * G(t, 25.5, 3.6)) // 掌心：拇指根的肉、小指根的肉、中間凹、指根的墊子
    return [t, x, y * (1 + (palm - 1) * smooth(-6, 12, t))] }

  // ring＝前臂最後一圈 [{ p 世界座標, skin }]，順序從 u＝0（朝前）往手背走，點數不限。glove＝{ mat, to: 每根手指包到哪（0～1，1.2＝整根）, grow 布的厚度, edge 收邊的材質 }
  function build(b, { ring, mirror = false, skin = 'skin', nail = null, nailDark = null, pink = 0xf9b9ab, pinkDark = 0xd48d80, crease = 0xc98476, line = 1.75, glove = null, nails = true, lines = true, wrist = 'foTw2L', tone = 1 }) {
    const P = [], W = [], T = [], E = [], face = [], id = (p, w, e = {}) => { P.push(p); W.push(w); E.push(e); return P.length - 1 }, quad = (a, c, d, e, m) => { face.push([a, c, d, m], [a, d, e, m]) }
    const f = (i, s) => `f${i}${'abc'[s]}L`, blend = (A, B, t) => { const o = {}; for (const [n, w] of Object.entries(A)) o[n] = (o[n] || 0) + w * (1 - t); for (const [n, w] of Object.entries(B)) o[n] = (o[n] || 0) + w * t; return o }
    const fw = (i, s) => { const [j0, j1, j2] = FINGERS[i].joints, H = { handL: 1 }, a = { [f(i, 0)]: 1 }, c = { [f(i, 1)]: 1 }, d = { [f(i, 2)]: 1 }; return s < j1 - .1 ? blend(H, a, smooth(j0 - .13, j0 + .15, s)) : s < (j1 + j2) / 2 ? blend(a, c, smooth(j1 - .09, j1 + .08, s)) : blend(c, d, smooth(j2 - .08, j2 + .07, s)) }
    const handW = t => { const q = smooth(-23.5, 3, t); return { [wrist]: 1 - q, handL: q } }
    // 手掌的欄 → 哪一根手指
    const colF = j => { const v = j >= 1 && j <= 17 ? (j - 1) / 4 : j >= 19 ? (35 - j) / 4 : j === 18 ? 3.99 : 0; return v }
    const ang = (i, s) => { const [w] = [i], v = j => j; return v }
    // 指根那一圈：每根手指 12 點，相鄰兩指共用
    const R0 = .19, root = [], webs = [], fingerRing = (i, s) => Array.from({ length: 12 }, (_, m) => surf(FINGERS[i], s, m * Math.PI / 6)), FR = [0, 1, 2, 3].map(i => fingerRing(i, R0 + (i === 3 ? .03 : 0)))
    const Lp = Array(NP); Lp[0] = FR[0][0]; Lp[18] = FR[3][6]
    for (let i = 0; i < 4; i++) for (let m = 0; m <= 4; m++) { const jb = 1 + 4 * i + m, jp = 35 - 4 * i - m, B = FR[i][m + 1], Q = FR[i][11 - m]; Lp[jb] = Lp[jb] ? mix(Lp[jb], B, .5) : B; Lp[jp] = Lp[jp] ? mix(Lp[jp], Q, .5) : Q }
    for (const j of [5, 9, 13]) { Lp[j] = add(Lp[j], [-.7, 0, 0]); Lp[36 - j] = add(Lp[36 - j], [.5, .3, 0]) } // 指縫：手背那側往回退、掌心那側往前
    // 手掌的格子
    const grid = [], rows = [...ROWS, null], nr = rows.length
    rows.forEach((t, r) => { const L = []; for (let j = 0; j < NP; j++) { const ev = palmAt(t ?? 30, j / NP * Math.PI * 2), k0 = r === nr - 1 ? 1 : [0, 0, 0, 0, 0, 0, .08, .26, .52, .8][r]; let p = k0 ? mix(ev, [lerp(ev[0], Lp[j][0], k0), Lp[j][1], Lp[j][2]], k0) : ev; if (k0 && k0 < 1) p[0] = lerp(t, Lp[j][0], k0 * .55)
        if (r >= nr - 4 && r <= nr - 2 && j >= 1 && j <= 17) p = add(p, [0, [.6, .95, .5][r - nr + 4] * Math.cos(((j - 1) % 4 - 2) / 2 * Math.PI) * (j % 4 === 1 ? 1.2 : 1), 0]) // 指節：凸起和中間的谷
        const inHole = r > HOLE.r0 && r < HOLE.r1 && HOLE.cols.slice(1, -1).includes(j), v = colF(j), i = Math.min(3, Math.floor(v)), m = v - i, tip = (p[0] - FINGERS[i].t0) / FINGERS[i].len; let w = handW(p[0]); if (p[0] > 18) { w = fw(i, tip); if (m === 0 && i > 0 && j !== 0) w = blend(w, fw(i - 1, (p[0] - FINGERS[i - 1].t0) / FINGERS[i - 1].len), .5) }
        L.push(inHole ? -1 : id(p, w, { r, j, finger: p[0] > 18 ? i : -1 })) } grid.push(L) })
    const same = HOLE.cols
    for (let r = 0; r + 1 < nr; r++) for (let j = 0; j < NP; j++) { const n = (j + 1) % NP; if (r >= HOLE.r0 && r < HOLE.r1 && (same.includes(j) && same.includes(n))) continue; quad(grid[r][j], grid[r + 1][j], grid[r + 1][n], grid[r][n], 'p') }
    // 手指
    const last = grid[nr - 1], mid = [5, 9, 13].map((j, i) => { const p = add(mix(FR[i][6], FR[i + 1][0], .5), [1.3, -.4, 0]), F = FINGERS[i], F2 = FINGERS[i + 1]; return id(p, blend(fw(i, (p[0] - F.t0) / F.len), fw(i + 1, (p[0] - F2.t0) / F2.len), .5), { web: 1 }) })
    const S = [.24, .3, .34, .37, .4, .43, .46, .51, .6, .655, .69, .725, .77, .85, .91, .95, .977, .994], tubes = []
    for (let i = 0; i < 4; i++) { let prev = [i ? mid[i - 1] : last[0], ...[0, 1, 2, 3, 4].map(m => last[1 + 4 * i + m]), i < 3 ? mid[i] : last[18], ...[4, 3, 2, 1, 0].map(m => last[35 - 4 * i - m])]; const tube = [[R0, prev]]
      for (const s of S) { const cur = Array.from({ length: 12 }, (_, m) => id(surf(FINGERS[i], s, m * Math.PI / 6), fw(i, s), { f: i, s, m })); for (let m = 0; m < 12; m++) quad(prev[m], cur[m], cur[(m + 1) % 12], prev[(m + 1) % 12], i + ':' + s); prev = cur; tube.push([s, cur]) }
      const c = id(surf(FINGERS[i], .999, 0).map((v, q) => { const A = surf(FINGERS[i], .999, 0), B = surf(FINGERS[i], .999, Math.PI); return (A[q] + B[q]) / 2 }), fw(i, 1), { f: i, s: 1, m: -1 }); for (let m = 0; m < 12; m++) face.push([prev[m], c, prev[(m + 1) % 12], i + ':1']); tubes.push(tube) }
    // 拇指：孔的邊 14 點 → 圓管
    { const F = FINGERS[4], [r0, r1, C] = [HOLE.r0, HOLE.r1, HOLE.cols], loop = []; for (const j of C) loop.push(grid[r1][j]); for (let r = r1 - 1; r > r0; r--) loop.push(grid[r][C[4]]); for (const j of [...C].reverse()) loop.push(grid[r0][j]); for (let r = r0 + 1; r < r1; r++) loop.push(grid[r][C[0]])
      // 孔的每一點對到圓管的哪個角度：扭轉最少的那個
      const { n, e } = frame(F, .3), o = loop.map(q => P[q]).reduce((a, p) => add(a, p, 1 / NT), [0, 0, 0]), A = loop.map(q => { const v = sub(P[q], o); return Math.atan2(dot(v, n), dot(v, e)) }), dir = (() => { let s = 0; for (let m = 0; m < NT; m++) { let d = A[(m + 1) % NT] - A[m]; d -= Math.round(d / 6.28318) * 6.28318; s += d } return Math.sign(s) })()
      let sx = 0, sy = 0; A.forEach((a, m) => { const d = a - dir * m / NT * 6.28318; sx += Math.cos(d); sy += Math.sin(d) }); const off = Math.atan2(sy, sx), TA = m => off + dir * m / NT * 6.28318
      const TS = [[.26, .3], [.33, .66], [.39, .92], [.44, 1], [.5, 1], [.57, 1], [.64, 1], [.69, 1], [.735, 1], [.79, 1], [.85, 1], [.905, 1], [.94, 1], [.965, 1], [.984, 1], [.995, 1]], tube = []; let prev = loop
      for (const [s, q] of TS) { const cur = loop.map((v, m) => { const p = mix(P[v], surf(F, s, TA(m)), q); return id(p, blend(blend({ handL: 1 }, { [f(4, 0)]: 1 }, lerp(.35, 1, smooth(.2, .4, s))), fw(4, s), smooth(.3, .4, s)), { f: 4, s, m: TA(m), j: q < 1 }) }); for (let m = 0; m < NT; m++) { const z = (m + 1) % NT; dir > 0 ? quad(prev[m], cur[m], cur[z], prev[z], '4:' + s) : quad(prev[z], cur[z], cur[m], prev[m], '4:' + s) } prev = cur; tube.push([s, cur]) }
      const c = id(mix(surf(F, .999, 0), surf(F, .999, Math.PI), .5), fw(4, 1), { f: 4, s: 1 }); for (let m = 0; m < NT; m++) { const z = (m + 1) % NT; face.push(dir > 0 ? [prev[m], c, prev[z], '4:1'] : [prev[z], c, prev[m], '4:1']) } tubes.push(tube)
      // 拇指根的肉跟著拇指動一部分
      for (let v = 0; v < P.length; v++) if (E[v].r !== undefined) { const [t, x, y] = P[v], g = .5 * smooth(-3, 9, y) * G(t, 11, 9) * (x < 1 ? 1 : .55); if (g > .02) W[v] = blend(W[v], { [f(4, 0)]: 1 }, g) } }
    // 接縫附近抹平：虎口、指蹼、拇指根
    const nb = P.map(() => new Set()); for (const [a, c, d] of face) { nb[a].add(c).add(d); nb[c].add(a).add(d); nb[d].add(a).add(c) }
    const soft = E.map((e, v) => e.r !== undefined ? (e.r >= 1 ? (e.r >= nr - 2 ? (e.j > 18 ? .3 : e.r === nr - 1 ? .26 : .2) : .4) : 0) : e.web ? 0 : e.f === 4 ? (e.s < .5 ? .75 : 0) : e.s < .3 ? .06 : 0)
    for (let q = 0; q < 6; q++) { const N = P.map((p, v) => { if (!soft[v]) return p; const L = [...nb[v]], c = [0, 0, 0]; for (const z of L) for (let m = 0; m < 3; m++) c[m] += P[z][m] / L.length; return mix(p, c, soft[v] * (q % 2 ? .52 : .5)) }); N.forEach((p, v) => { P[v] = p }) }
    for (let q = 0; q < 4; q++) { const N = W.map((w, v) => { if (!soft[v]) return w; const L = [...nb[v]]; let o = {}; for (const z of L) for (const [n, x] of Object.entries(W[z])) o[n] = (o[n] || 0) + x / L.length; return blend(w, o, .5) }); N.forEach((w, v) => { W[v] = w }) }
    // 前臂那一圈接過來
    const world = P.map(p => at(...p)), RI = ring.map(q => { P.push(handSpace(q.p)); world.push(q.p); W.push(Object.fromEntries(q.skin)); E.push({ ring: 1 }); return P.length - 1 }), nR = RI.length
    { let a = 0, c = 0; while (a < nR || c < NP) { const A0 = RI[a % nR], B0 = grid[0][c % NP]; if (c >= NP || (a < nR && (a + 1) / nR <= (c + 1) / NP)) { face.push([A0, B0, RI[(a + 1) % nR], 'p']); a++ } else { face.push([A0, B0, grid[0][(c + 1) % NP], 'p']); c++ } } }
    // 法線：整張面一起算，指根和虎口再跟旁邊平均，明暗邊界才不會碎
    const N = P.map(() => [0, 0, 0]); for (const [a, c, d] of face) { const n = cross(sub(world[c], world[a]), sub(world[d], world[a])); for (const v of [a, c, d]) for (let m = 0; m < 3; m++) N[v][m] += n[m] } N.forEach((n, v) => { N[v] = unit(n) }); { const g = E.map(e => e.web ? .8 : e.r !== undefined ? (e.r >= nr - 4 ? .8 : .45) : e.f === 4 ? (e.s < .5 ? .6 : .2) : e.s < .4 ? .8 * (1 - smooth(.3, .42, e.s)) + .15 : e.s ? .15 : 0); for (let q = 0; q < 6; q++) { const M = N.map((n, v) => { if (!g[v]) return n; const c = [0, 0, 0]; for (const z of nb[v]) for (let m = 0; m < 3; m++) c[m] += N[z][m]; return unit(mix(n, unit(c), g[v] * .7)) }); M.forEach((n, v) => { N[v] = n }) } }
    let sg = 0; for (let j = 0; j < NP; j++) sg += dot(N[grid[3][j] < 0 ? grid[1][j] : grid[3][j]], O) * Math.sign(P[grid[3][j] < 0 ? grid[1][j] : grid[3][j]][1]); if (sg < 0) { N.forEach((n, v) => { N[v] = n.map(q => -q) }); face.forEach(q => { [q[1], q[2]] = [q[2], q[1]] }) }

    // ---- 寫進 Builder
    const mx = mirror ? -1 : 1, side = L => Object.entries(L).map(([n, w]) => [mirror ? n.replace(/L(_\d+)?$/, 'R$1') : n, w]), v0 = b.p.length / 3
    const put = (p, n, w, mat, aux, col) => { const i = b.vert([p[0] * mx, p[1], p[2]], mat, aux, [0, 0], side(w)); b.n.splice(i * 3, 3, n[0] * mx, n[1], n[2]); if (col) { b.c.splice(i * 3, 3, ...col[0]); b.t.splice(i * 3, 3, ...col[1]) } return i }, tri = (a, c, d) => mirror ? b.ix.push(a, d, c) : b.ix.push(a, c, d)
    const base = [null, null], pk = [rgb(pink), rgb(pinkDark)]
    // 哪裡帶粉紅：指尖、指節、掌心的肉墊、手的側邊
    const pinkAt = v => { const e = E[v], [t, x, y] = P[v], up = dot(N[v], O); if (e.ring) return 0; if (e.f !== undefined) { const [, j1, j2] = FINGERS[e.f].joints; return tone * (.42 * smooth(.76, 1, e.s) + smooth(-.1, .7, up) * (.26 * G(e.s, j1, .06) + .17 * G(e.s, j2, .045)) + .12 * smooth(.2, -.6, up)) } return tone * (up > 0 ? (.2 * G(t, 9, 9) * smooth(2, -8, y) + .24 * G(t, 25.5, 3.4) + (e.j % 4 === 1 && e.j > 1 && e.j < 17 ? [0, 0, 0, 0, .05, .13, .2, .28, .35, .4, .42][e.r] : 0)) * up : -up * (.2 * G(t, 8, 7) * smooth(1, 7, y) + .2 * G(t, 27, 4) + .16 * G(t, 8, 9) * smooth(-3, -8, y))) }
    const SIDE = ({ f: i, s, m }) => { const d = Math.min(i > 0 ? Math.min(m, 12 - m) : 9, i < 3 ? Math.abs(m - 6) : 9); return d > 1 ? 0 : (d ? .22 : .62) * (1 - smooth(.42, .7, s)) }
    const gl = glove && { grow: .5, edge: glove.mat, ...glove }, inGlove = m => { if (!gl) return false; if (m === 'p') return true; const [i, s] = m.split(':').map(Number); return s <= gl.to[i] + 1e-6 }
    const key = new Map(), emit = (v, g) => { const q = v * 2 + (g ? 1 : 0); if (key.has(q)) return key.get(q); const e = E[v], ln = line * (e.f !== undefined ? lerp(1, .72, smooth(.35, 1, e.s)) : e.web ? .7 : e.ring ? .9 : 1), sh = e.web ? .5 : e.f < 4 && e.s < .7 && e.m >= 0 ? SIDE(e) : e.r !== undefined && !e.ring && dot(N[v], O) < 0 ? (([t, , y]) => -.6 * G(t, 9, 7) * G(y, 6, 4) - .3 * G(t, 8, 7.5) * G(y, -6.6, 3) + .1 * G(t, 14, 5) * G(y, -.5, 3))(P[v]) : e.r !== undefined && !e.ring && [5, 9, 13].includes(e.j) ? [0, 0, 0, 0, 0, 0, .05, .2, .38, .46, .5][e.r] : 0; let i
      if (g) i = put(add(world[v], N[v], e.ring ? 0 : gl.grow * k), N[v], W[v], gl.mat, [P[v][0], 0, ln]); else { i = put(world[v], N[v], W[v], skin, [P[v][0], sh, ln]); const q2 = pinkAt(v); if (q2 > .004) for (let m = 0; m < 3; m++) { b.c[i * 3 + m] = lerp(b.c[i * 3 + m], pk[0][m], q2); b.t[i * 3 + m] = lerp(b.t[i * 3 + m], pk[1][m], q2) } } key.set(q, i); return i }
    const hidden = m => { if (!gl || m === 'p') return false; const [i, s] = m.split(':').map(Number), S1 = tubes[i].map(q => q[0]), n = S1.findIndex(q => q > gl.to[i] + 1e-6); return n > 1 && s < S1[n - 1] - 1e-6 }
    for (const [a, c, d, m] of face) { const g = inGlove(m); tri(emit(a, g), emit(c, g), emit(d, g)) }
    // 手套的收邊：一圈有厚度的唇
    if (gl) tubes.forEach((tube, i) => { let q = -1; tube.forEach(([s], n) => { if (s <= gl.to[i] + 1e-6) q = n }); if (q < 0 || q === tube.length - 1) return; const R = tube[q][1], n = R.length, c = R.reduce((o, v) => add(o, world[v], 1 / n), [0, 0, 0]), { d } = frame(FINGERS[i], tube[q][0]), dw = unit([0, 1, 2].map(m => D[m] * d[0] + O[m] * d[1] + F_[m] * d[2]))
      const prof = [[gl.grow - .05, -1.1, 0], [gl.grow + .5, -.9, 1], [gl.grow + .55, .1, 1], [-.15, .35, .3]].map(([h, z, o]) => R.map(v => put(add(add(world[v], N[v], h * k), dw, z * k), unit(add(N[v], dw, o === 1 ? 0 : z)), W[v], gl.edge, [0, 0, o === 1 ? line * .7 : 0])))
      const s0 = Math.sign(dot(cross(sub(world[R[1]], world[R[0]]), dw), N[R[0]])); for (let m = 0; m + 1 < prof.length; m++) for (let j = 0; j < n; j++) { const z = (j + 1) % n, Q = [prof[m][j], prof[m + 1][j], prof[m + 1][z], prof[m][z]]; s0 > 0 ? (tri(Q[0], Q[2], Q[1]), tri(Q[0], Q[3], Q[2])) : (tri(Q[0], Q[1], Q[2]), tri(Q[0], Q[2], Q[3])) } })
    // 指甲：有厚度的一片，甲根圓、兩側順著手指彎、前端比指尖多一點點
    const toW = v => unit([0, 1, 2].map(m => D[m] * v[0] + O[m] * v[1] + F_[m] * v[2])), nc = nail === null ? [rgb(0xfccfc6), rgb(0xe5a89c)] : [rgb(nail), nailDark === null ? rgb(nail).map(v => v * .86) : rgb(nailDark)], shineC = [rgb(0xfffaf5), rgb(0xf6d6cc)]
    if (nails) FINGERS.forEach((F, i) => { if (gl && gl.to[i] > .8) return; const s0 = F.thumb ? .905 : .9, half = (F.thumb ? .107 : .092), hw = F.thumb ? .82 : .8, M = 14, [w1, h1] = size(F, .86), w = { [f(i, 2)]: 1 }, fr = frame(F, .88), nW = toW(fr.n)
      const pt = (a, q, h) => { const c = Math.cos(a), S = Math.sin(a), s = s0 + half * q * Math.sign(c) * Math.abs(c) ** (c > 0 ? .8 : .72) * (c > 0 ? 1 : 1), z = hw * q * Math.sign(S) * Math.abs(S) ** .78 * (1 - .1 * Math.max(0, c)), o = fingerAxis(F, Math.min(1, s)), ov = Math.max(0, s - 1) * F.len; return add(add(add(o, fr.d, ov), fr.e, z * w1 * .94), fr.n, h1 * (Math.sqrt(1 - (z * .93) ** 2) - .2 * smooth(.88, 1.0, s)) + h) }
      const R = [[1.02, -.3, 0], [1.05, .1, 1.35], [.96, .3, 1.2], [.6, .4, 0]].map(([q, h, ln], r) => Array.from({ length: M }, (_, m) => { const a = m / M * Math.PI * 2, p = pt(a, q, h), out = sub(p, pt(a, .5, h)); return put(at(...p), unit(add(toW(add(fr.n, fr.e, Math.sin(a) * .35 * q)), toW(out), r < 2 ? .9 : .1)), w, skin, [0, r < 1 ? .3 : 0, line * .5 * ln], r === 1 ? [nc[0].map(v => v * .93), nc[1]] : nc) })), c0 = put(at(...pt(0, 0, .42)), nW, w, skin, [0, 0, 0], nc)
      const a = pt(0, .5, .3), e = pt(Math.PI / 2, .5, .3), o = pt(0, 0, .3), ok = dot(cross(sub(a, o), sub(e, o)), fr.n) > 0; for (let r = 0; r < 3; r++) for (let m = 0; m < M; m++) { const z = (m + 1) % M, Q = [R[r][m], R[r + 1][m], R[r + 1][z], R[r][z]]; ok === false ? (tri(Q[0], Q[1], Q[2]), tri(Q[0], Q[2], Q[3])) : (tri(Q[0], Q[2], Q[1]), tri(Q[0], Q[3], Q[2])) } for (let m = 0; m < M; m++) { const z = (m + 1) % M; ok === false ? tri(R[3][m], c0, R[3][z]) : tri(R[3][m], R[3][z], c0) }
      // 一小道反光
      const B = [[-.6, .02], [.5, .06], [.56, .36], [-.52, .34]].map(([c, z]) => { const a = Math.atan2(z, c), q = Math.hypot(c, z), p = pt(a, q, .56); return put(at(...p), nW, w, skin, [0, 0, 0], shineC) }); ok === false ? (tri(B[0], B[2], B[1]), tri(B[0], B[3], B[2])) : (tri(B[0], B[1], B[2]), tri(B[0], B[2], B[3])) })
    // ---- 細線：貼在表面的扁帶，兩端尖
    const cc = [rgb(crease), rgb(crease).map(v => v * .86)], ribbon = (L, wd, col = cc) => { const n = L.length - 1; let pa = null; L.forEach(({ p, n: nn, w }, m) => { const d = unit(sub(L[Math.min(n, m + 1)].p, L[Math.max(0, m - 1)].p)), s = unit(cross(d, nn)), h = wd * k / 2 * Math.sin(Math.PI * lerp(.06, .94, m / n)) ** .8, a = put(add(add(p, s, h), nn, .22), nn, w, skin, [0, 0, 0], col), c = put(add(add(p, s, -h), nn, .22), nn, w, skin, [0, 0, 0], col); if (pa) { tri(pa[0], pa[1], a); tri(a, pa[1], c) } pa = [a, c] }) }
    const lift = (o, gv) => gv ? add(o.p, o.n, gl.grow * k) : o.p, bary = (A, u) => { const p = [0, 0, 0], n = [0, 0, 0], w = {}; for (const [v, q] of A) { for (let m = 0; m < 3; m++) { p[m] += world[v][m] * q; n[m] += N[v][m] * q } for (const [b2, x] of Object.entries(W[v])) w[b2] = (w[b2] || 0) + x * q } return { p, n: unit(n), w } }
    const onPalm = (r, j) => { const a = Math.min(nr - 2, Math.floor(r)), u = r - a, c = Math.floor(j), z = j - c, q = [[a, c, (1 - u) * (1 - z)], [a + 1, c, u * (1 - z)], [a, c + 1, (1 - u) * z], [a + 1, c + 1, u * z]].filter(o => o[2] > 1e-6); if (q.some(o => grid[o[0]][o[1] % NP] < 0)) return null; return bary(q.map(o => [grid[o[0]][o[1] % NP], o[2]])) }
    const onTube = (i, s, m) => { const T2 = tubes[i], n = T2[0][1].length; let q = 0; while (q < T2.length - 2 && T2[q + 1][0] < s) q++; const u = clamp((s - T2[q][0]) / (T2[q + 1][0] - T2[q][0])), c = Math.floor(m), z = m - c, V = (r, j) => T2[r][1][((j % n) + n) % n]; return bary([[V(q, c), (1 - u) * (1 - z)], [V(q + 1, c), u * (1 - z)], [V(q, c + 1), (1 - u) * z], [V(q + 1, c + 1), u * z]]) }
    const seq = (K, n) => { const C = curve(K.map((q, i) => [i / (K.length - 1), ...q])); return Array.from({ length: n + 1 }, (_, i) => C(i / n)) }
    if (lines && !gl) {
      for (const [K, wd] of [[[[6.6, 32.7], [6.2, 31.2], [5, 30], [3, 29.6], [1.6, 30.2]], .34], [[[6.7, 32.4], [6.1, 29], [5.2, 25.6], [4.6, 23.6]], .3], [[[7.1, 19.8], [7, 23], [7.3, 26.6], [8.2, 29.6]], .32]]) ribbon(seq(K, 18).map(q => onPalm(...q)).filter(Boolean), wd)
    }
    if (lines) for (let i = 0; i < 4; i++) { const F = FINGERS[i], [, j1, j2] = F.joints; for (const [s, m0, m1, bow, wd] of [[j1 - .014, 1.9, 4.1, -.012, .22], [j1 + .016, 2.1, 3.9, .012, .2], [j2, 2.1, 3.9, .006, .18], [j1, 7.4, 10.6, .006, .24], [j2, 7.6, 10.4, .006, .2]]) { if (gl && s < gl.to[i] + .03) continue; ribbon(Array.from({ length: 6 }, (_, q) => { const u = q / 5; return onTube(i, s + bow * (1 - (u * 2 - 1) ** 2), lerp(m0, m1, u)) }), wd) } }
    if (lines && !gl) for (const [j, w] of [[5, .34], [9, .38], [13, .34]]) ribbon(Array.from({ length: 8 }, (_, q) => onPalm(lerp(7.5, 9.98, q / 7), j)).filter(Boolean), w, [rgb(0xcf8f84), rgb(0xb3756c)])
    // 拇指的關節紋：指背兩條、指腹一條
    if (lines && !(gl && gl.to[4] > .7)) { const F = FINGERS[4], R = tubes[4][1][1], n = R.length, near = a => { let k = 0, m = 9; R.forEach((v, i) => { let d = E[v].m - a; d = Math.abs(d - Math.round(d / 6.28318) * 6.28318); if (d < m) { m = d; k = i } }); return k }; for (const [s, a, h, bow, wd] of [[.712, Math.PI / 2, 1.5, -.012, .24], [.74, Math.PI / 2, 1.2, .012, .2], [.72, -Math.PI / 2, 2, .006, .24]]) { const m = near(a) + n; ribbon(Array.from({ length: 6 }, (_, q) => { const u = q / 5; return onTube(4, s + bow * (1 - (u * 2 - 1) ** 2), m + lerp(-h, h, u)) }), wd) } }
    // 前臂最後一圈的法線跟手對齊，接口才沒有線
    const inRing = new Map(ring.map((q, i) => [q.p.map(v => Math.round(v * 50)).join(), N[RI[i]]])); for (let i = 0; i < v0; i++) { const n = inRing.get([b.p[i * 3] * mx, b.p[i * 3 + 1], b.p[i * 3 + 2]].map(v => Math.round(v * 50)).join()); if (n) { const o = unit(add([b.n[i * 3] * mx, b.n[i * 3 + 1], b.n[i * 3 + 2]], n)); b.n.splice(i * 3, 3, o[0] * mx, o[1], o[2]); const g = key.get(RI[[...inRing.keys()].indexOf([b.p[i * 3] * mx, b.p[i * 3 + 1], b.p[i * 3 + 2]].map(v => Math.round(v * 50)).join())] * 2); if (g !== undefined) b.n.splice(g * 3, 3, o[0] * mx, o[1], o[2]) } }
    return { onPalm, onTube, tubes, grid }
  }
  return { at, FINGERS, fingerAxis, fingerPoint, handSpace, surf, build }
}
