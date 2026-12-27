import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
import { soften, egg } from './cloth.js'
// 嵐的頭髮：貼著頭往上梳的一層、瀏海、兩側鬢髮、頭帶、高馬尾。馬尾和鬢髮切成很多束，每束有自己的一串骨頭
// 貼頭那一層的大小：[列, 半寬, 前, 後]
const vol = table([[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 25, 31], [64, 29, 29, 35], [70, 33.4, 33.8, 39.4], [80, 37.2, 38, 43.6], [90, 39.2, 39.6, 45.8], [100, 40, 39.6, 46.8], [110, 40, 38.6, 46.6], [120, 39.4, 37, 45], [130, 37.4, 35, 42], [140, 34, 32, 38], [150, 30, 29, 34]])
const N = 2.1, RAD = Math.PI / 180
// 後頸的頭髮往內收、貼著脖子，不會像一頂碗懸在外面
const tuck = (row, c) => 1 - .43 * smooth(105, 137, row) * smooth(.05, .75, -c)
const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
// 耳朵後面的髮際往外墊一點，後腦的皮膚才不會從頭髮裡露出來
const puffy = (a, row) => 3 * smooth(109, 116.5, row) * smooth(66, 28, Math.abs(Math.abs(((a % 360) + 540) % 360 - 180) - 128))
const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
// 髮際線：[角度, 列]。0＝正前、90＝她的左邊、180＝後面
const HEM = [[0, 82], [20, 83], [40, 88], [58, 97], [74, 108], [84, 112], [96, 113], [106, 116], [120, 121], [140, 127.5], [160, 133], [180, 135], [200, 133], [220, 127.5], [240, 121], [254, 116], [264, 113], [276, 112], [286, 108], [302, 97], [320, 88], [340, 83], [360, 82]]
const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
const TIE = [0, Y(55), -32], TD = [0, .74, -.673] // 馬尾綁的位置（頭頂偏後）和方向（往後上方斜）
// ---- 黑到薄荷綠的漸層：k＝0 黑、1 綠
const DARK = [[0x3b, 0x3a, 0x45], [0x22, 0x21, 0x2a]], MINT = [[0x8b, 0xdb, 0xc0], [0x57, 0xa8, 0x92]]
const SHEEN = [0x74, 0x73, 0x84]
function gloss(b, from, k) { for (let i = from; i < b.p.length / 3; i++) { const t = k(i - from); if (t > 0) for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], SHEEN[q] / 255, t); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], SHEEN[q] / 255 * .62, t * .6) } } }
function dye(b, from, k) { for (let i = from; i < b.p.length / 3; i++) { const t = k(i - from); for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(DARK[0][q], MINT[0][q], t) / 255; b.t[i * 3 + q] = lerp(DARK[1][q], MINT[1][q], t) / 255 } } }

// 髮尾打勾：走到 t1 之後改走一段圓弧，總共轉 th 弧度、往 out 那邊勾
const hook = (F, t, t1, th, out) => { if (t <= t1 || Math.abs(th) < .05) return F(t); const A = F(t1), d = unit(add(A, F(t1 - .02), -1)), k = out[0] * d[0] + out[1] * d[1] + out[2] * d[2], o = unit(add(out, d, -k)), R = Math.hypot(...add(F(1), A, -1)) / th, q = th * (t - t1) / (1 - t1); return add(add(A, d, R * Math.sin(q)), o, R * (1 - Math.cos(q))) }
// 亮紋：貼在一束頭髮表面的細長亮片，兩頭收尖。off＝偏左右（-1～1）、wid＝佔這一束多寬、kind＝顏色
const GLOW = { hi: [[0xa9, 0xa7, 0xb8], [0x62, 0x60, 0x70]], soft: [[0x66, 0x64, 0x74], [0x3c, 0x3b, 0x48]], mid: [[0x52, 0x50, 0x5f], [0x32, 0x31, 0x3d]], mint: [[0xa6, 0xe9, 0xd2], [0x74, 0xc6, 0xac]] }
function glint(b, pts, skin, t0, t1, off, wid, kind = 'hi') {
  const m = pts.length - 1, P0 = t => { const f = clamp(t) * m, i = Math.min(m - 1, Math.floor(f)), k = f - i, A = pts[i], B = pts[i + 1]; return { p: mixv(A.p, B.p, k), n: unit(mixv(A.n, B.n, k)), w: lerp(A.w, B.w, k), th: lerp(A.th, B.th, k), q: k < .5 ? A : B } }
  const g0 = b.p.length / 3, n = 7; b.strand({ id: 0, mat: 'hair', nA: 3, line: 0, calm: .97, skin: q => skin(q.q), more: (q, i) => [i / n, 0], pts: range(0, 1, 1 / n).map(k => { const t = lerp(t0, t1, k), a = P0(t), d = unit(add(P0(Math.min(1, t + .02)).p, P0(Math.max(0, t - .02)).p, -1)), h = a.n[0] * d[0] + a.n[1] * d[1] + a.n[2] * d[2], nn = unit(add(a.n, d, -h)), s = [d[1] * nn[2] - d[2] * nn[1], d[2] * nn[0] - d[0] * nn[2], d[0] * nn[1] - d[1] * nn[0]]; return { p: add(add(a.p, s, off * a.w * .8), nn, a.th * Math.sqrt(1 - (off * .8) ** 2) + .12), n: nn, w: Math.max(.05, a.w * wid * Math.sin(Math.PI * lerp(.04, .96, k)) ** 1.3), th: .1, row: a.q.row ?? 0, q: a.q } }) })
  const [A, B] = GLOW[kind]; for (let i = g0; i < b.p.length / 3; i++) for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = A[q] / 255; b.t[i * 3 + q] = B[q] / 255 }
}
// ---- 分束：每束一條路徑 [{p,n,w,th}]；bones＝幾節，tint＝[開始變綠, 全綠]（路徑長度的比例）
const LOCKS = []
function lock(name, path, { bones = 3, stiff = 120, limit = .5, line = 1.2, calm = .8, tint = null, shine = null, root = 0, nA = 10, side = .0001, parent = 'head' } = {}) {
  const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].p.map((v, k) => v - path[i - 1].p[k]))); const L = arc[arc.length - 1]
  path.forEach((q, i) => { q.t = arc[i] / L; q.row = 200 + i }); const J = range(root, 1, (1 - root) / bones)
  const where = t => { let i = 0; while (i < path.length - 2 && path[i + 1].t < t) i++; return mixv(path[i].p, path[i + 1].p, clamp((t - path[i].t) / (path[i + 1].t - path[i].t || 1))) }
  LOCKS.push({ name, path, bones, stiff, limit, line, calm, tint, shine, J, nA, side, parent, pts: J.map(where), id: .02 + .28 * rnd() })
}
const lockSkin = (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }
const taper = (t, a = .55) => { const e = clamp((1 - t) / a); return .012 + .988 * e ** .75 * (1 + .1 * Math.sin(Math.PI * clamp(e * 1.1))) }

// ---- 做法跟晴一樣：先做一整片連續的頭髮（外面、收邊、裡面），上面再疊一束一束有自己髮尖的髮束，都跟著同一排骨頭動，才不會看到縫
const CHAINS = [], SHEETS = [], ON = []
// 一排骨頭的權重：at＝橫向位置、v＝往下的位置；C＝[{name, at, J}]
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; if (v <= J[0]) { o.head = (o.head || 0) + w; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }

// 瀏海：[往她左邊的距離, 髮尾在第幾列]，照立繪量的。中間最長、她的左邊斜開露出額頭，兩端接到臉旁的頭髮底下
const BANG = [[-37, 133], [-34, 125], [-30, 116], [-26, 111], [-22, 110], [-17, 111], [-12, 113], [-7, 115], [-2.5, 117], [0, 116.5], [3, 111], [6.5, 103], [10, 94.5], [12.5, 89], [14.5, 84.5], [16.5, 84.5], [19, 91], [22.5, 100], [26, 110], [30, 120], [34, 129], [37, 133]]
const bangAt = (x, r, up = 0) => { const { p, n } = P(ang(clamp(x, -38, 38), Math.min(r, 116)), Math.min(r, 124), lerp(-1.2, 3.6, smooth(84, 104, r)) + up * smooth(85, 96, r)); return { p: [p[0], Y(r), p[2]], n } }
const BC = [-32, -22, -12, -2, 10, 22, 33].map((x, i) => { const h = across(BANG, x), J = [h - 24, h - 12, h]; const c = { name: 'fringe' + i, at: x, J }; CHAINS.push({ name: c.name, stiff: 190, limit: .12, pts: J.map(r => bangAt(x, Math.max(80, r)).p) }); return c })
SHEETS.push({ cols: [...range(-37, 37, 2), ...BANG.map(q => q[0])].sort((a, b) => a - b).filter((v, i, L) => !i || v - L[i - 1] > .6), n: 14, at: (x, v) => { const h = across(BANG, x) - 7 * smooth(32, 26, Math.abs(x)), r = lerp(76, h, v), q = bangAt(x, r, -1.4 * smooth(.7, 1, v)); return { ...q, row: r, skin: rowSkin(BC, x, r) } } })
// 疊在瀏海上的髮束：[根部位置, 髮尖位置, 髮尖列, 半寬, 高低, 收尖從多早開始]
for (const [x0, x1, tip, w, up, a = .45] of [[-33, -32.8, 131, 5, .6, .6], [-27.5, -23.4, 115.6, 8.8, 1.3, .5], [-18.4, -12, 116.4, 9.6, .7, .52], [-9, -2.2, 121, 10, 1.6, .56], [-.8, 4, 115.6, 6.4, .8, .7], [6.4, 7.6, 107, 4.4, 1.5, .7], [20.4, 23.4, 107, 2.6, .7], [24.6, 28.8, 121, 3.6, 1.2], [30, 33.6, 131, 3.8, .7],
  // 夾在中間的細毛，每一根彎的方向不一樣
  [-24.4, -20, 118.5, 1.3, 2, .85], [-15, -8.6, 120, 1.3, 2.1, .85], [-6, .6, 123.5, 1.2, 2.2, .85], [1.4, 5.4, 118, 1, 2, .85], [22.6, 26.6, 115, .9, 1.7, .8]])
  ON.push({ id: .02 + .28 * rnd(), side: rnd() < .5 ? 1 : -1, line: w > 2 ? 1.35 : .6, nA: w > 2 ? 9 : 5, fringe: w > 2, pts: range(0, 1, 1 / 24).map(t => { const r = lerp(77, tip, t), x = lerp(x0, x1, smooth(0, 1, t)) + .5 * Math.sin(t * 4 + x0) * smooth(.4, 1, t), q = bangAt(x, r, up - .7 * smooth(.7, 1, t)); return { ...q, row: r, w: w * (.8 + .2 * smooth(0, .3, t)) * taper(t, a), th: (w > 2 ? 1.1 : .5) * Math.sqrt(taper(t, .7)), skin: rowSkin(BC, x, r) } }) })

// 臉旁：從頭頂中分的地方往兩側撥，蓋過頭帶和耳朵前面，順著臉頰垂到胸口。u＝0 靠臉、1 靠耳朵；t＝0 頭頂、12 髮尾
const IN = table([[0, 1, 61], [1, 10, 62.5], [2, 18, 66], [3, 23.4, 73], [4, 27, 82], [5, 31, 92], [6, 34, 103], [7, 35.4, 114]]), EX = table([[0, 60, 54.5], [1, 62, 58], [2, 70, 64], [3, 79, 74], [4, 83, 84], [5, 82, 94], [6, 80.5, 104], [7, 79, 114]])
const INL = table([[8, 32.4, 129, 20.5], [9, 29.8, 145, 25], [10, 27.8, 161, 31], [11, 27.4, 181, 38], [12, 30, 210, 42]]), EXL = table([[8, 39.4, 128, 9], [9, 37.4, 144, 14.5], [10, 36.6, 161, 20], [11, 36, 181, 27], [12, 35, 208, 33]])
const GU = 16, GT = 72, grid = (() => { const G = range(0, 1, 1 / GU).map(u => range(0, 12, 12 / GT).map(t => { const bow = Math.sin(Math.PI * u)
    if (t <= 7) { const [x, r0] = IN(t), [a1, r1] = EX(t), a = lerp(ang(x, r0) - 360, a1, u), r = lerp(r0, r1, u); return P(a, r, lerp(-1.4, 5.2 - 1.6 * smooth(.7, 1, u), smooth(-.3, 3.1, t)) + bow * .8 * smooth(0, 1.5, t)).p }
    const k = Math.max(8, t), A = INL(k), B = EXL(k), q = [0, 1, 2].map(i => lerp(A[i], B[i], u)); const sw = smooth(7.5, 9, k) * Math.sin((k - 7.5) * 1.75); return [q[0] + 3 * bow + .8 * sw, Y(q[1]), q[2] + 3 * bow - 3.4 * sw] }))
  for (let k = 0; k < 14; k++) for (const c of G) for (let i = 1; i < c.length - 1; i++) c[i] = c[i].map((v, m) => (c[i - 1][m] + 2 * v + c[i + 1][m]) / 4); return G })()
const side = (u, t) => { const f = clamp(u) * GU, g = clamp(t, 0, 12) / 12 * GT, i = Math.min(GU - 1, Math.floor(f)), j = Math.min(GT - 1, Math.floor(g)), at = (a, b) => mixv(mixv(grid[i][b], grid[i + 1][b], a), mixv(grid[i][b + 1], grid[i + 1][b + 1], a), g - j); return at(f - i, j) }
const sideAt = (s, u, t, up = 0) => { const e = .04, p = side(u, t), a = add(side(Math.min(1, u + e), t), side(Math.max(0, u - e), t), -1), d = add(side(u, Math.min(12, t + .1)), side(u, Math.max(0, t - .1)), -1); let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]); if (n[0] * .7 + n[1] * .5 * (t < 3) + n[2] * .5 < 0) n = n.map(v => -v); const q = add(p, n, up); return { p: [s * q[0], q[1], q[2]], n: [s * n[0], n[1], n[2]] } }
const TIP = [[0, 7.4], [.12, 9.2], [.22, 8.6], [.36, 10], [.48, 9], [.62, 10], [.76, 8.8], [.88, 9.4], [1, 7.4]]
for (const s of [1, -1]) { const S = s > 0 ? 'A' : 'B', C = [.08, .36, .64, .92].map((u, i) => { const J = range(6.4, 12, .8); CHAINS.push({ name: 'lock' + S + i, stiff: 90, limit: .42, pts: J.map(t => sideAt(s, u, t).p) }); return { name: 'lock' + S + i, at: u, J } })
  SHEETS.push({ flip: s < 0, dye: 1, cols: [...range(0, 1, 1 / 14), ...TIP.map(q => q[0])].sort((a, b) => a - b).filter((v, i, L) => !i || v - L[i - 1] > .02), n: 34, at: (u, v) => { const t = across(TIP, u) * v, q = sideAt(s, u, t, -.6 * smooth(.9, 1, v)); return { ...q, row: FLOOR - q.p[1], skin: rowSkin(C, u, t) } } })
  // [上面的位置, 下面的位置, 起點, 髮尖, 半寬, 高低, 髮尾轉幾弧度, 勾的方向 x（負的往臉）, z]
  for (const [u0, u1, t0, tip, w, up, th0 = 0, ox = 1, oz = 0] of [[.08, .1, 0, 11.2, 5, 1, 1, -1, .3], [.32, .3, .2, 12, 7.6, .7, .9, -.6, .7], [.62, .6, .3, 11.9, 7.8, 1.3, 1.2, -.5, .6], [.9, .88, .4, 11.5, 5.6, .8, 1.4, 1, -.1],
    [.46, .44, 2, 12, 1.7, 2, 1.6, -1, .3], [.78, .84, 1.4, 12, 1.6, 2, 1.8, 1, .2]]) {
    const th = th0 * .7, F = v => sideAt(s, lerp(u0, u1, v), lerp(t0, tip, v), up * smooth(-.02, .12, v)).p, out = [s * ox, .1, oz]
    const pts = range(0, 1, 1 / 54).map(v => { const t = lerp(t0, tip, v), u = lerp(u0, u1, v), q = sideAt(s, u, t, up); return { ...q, p: hook(F, v, .86, th, out), row: FLOOR - q.p[1], w: w * lerp(1, .86, smooth(5, 9, t)) * (.03 + .97 * smooth(0, .2, v)) * taper(v, w > 2 ? .4 : .6), th: (w > 2 ? 1.2 : .5) * Math.sqrt(taper(v, .35)), skin: rowSkin(C, u, t) } })
    ON.push({ id: .02 + .28 * rnd(), side: rnd() < .5 ? s : -s, dye: 1, sideLock: w > 2, line: w > 2 ? 1.4 : .6, nA: w > 2 ? 9 : 5, pts })
  }
  // 裡面那一層：擋住臉頰和外層頭髮之間的空隙
  for (const [k, w, E] of [[0, 6.5, [[35.6, 96, 6], [35.4, 112, 7], [34.8, 128, 8], [33.2, 145, 12], [31.6, 162, 20], [31, 180, 30]]], [1, 5.5, [[36.4, 96, -1], [36.6, 112, -1], [36.6, 130, 0], [35.6, 150, 4], [34, 170, 14], [33.6, 190, 26]]]]) { const T = table(E.map((q, i) => [i, ...q]))
    ON.push({ id: .02 + .28 * rnd(), side: s, dye: 1, line: .8, nA: 8, pts: range(0, 5, 5 / 24).map(i => { const [x, r, z] = T(i); return { p: [s * x, Y(r), z], n: unit([s * .9, .05, .42]), row: r, w: w * taper(i / 5, .5), th: .9 * Math.sqrt(taper(i / 5, .5)), skin: rowSkin(C, .1 + .1 * k, clamp(7 + (r - 114) / 15, 6, 12)) } }) }) }
  // 貼著臉頰往內勾的細束：根部在這一片裡面，所以看不到接點
  for (const [k, u, E, w] of s > 0 ? [[0, .06, [[34, 127, 21], [32.4, 137, 24], [29.4, 147, 27], [26, 155, 29]], 3], [1, .12, [[34.8, 129, 17], [33.8, 141, 19.5], [31.4, 153, 22.5], [28.6, 163, 24.5]], 2.4]] : [[0, .06, [[34, 128, 21], [32.8, 139, 23.6], [30, 150, 26.4], [27, 159, 28.4]], 3.2], [1, .12, [[34.8, 127, 17], [34, 137, 19], [32, 147, 21.5], [29.4, 155, 23.5]], 2.4]]) {
    const pts = [4.6, 5.2, 5.8, 6.4, 7].map(t => sideAt(1, u, t, .6).p).concat(E.map(([x, r, z]) => [x, Y(r), z])), T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1
    lock(`cheek${S}${k}`, range(0, m, m / 26).map(i => { const p = T(i), t = i / m; return { p: [s * p[0], p[1], p[2]], n: unit([s * .55, .05, .8]), w: w * (.4 + .6 * smooth(0, .3, t)) * taper(t, .6), th: 1.2 * Math.sqrt(taper(t, .7)) } }), { bones: 4, root: .4, stiff: 150, limit: .24, line: .85, side: s })
  } }
// 一整片：外面、收邊、裡面。法線照形狀算好的，不用再平均
// 一片頭髮上下怎麼取樣：平均分，但髮尾最後一段密一點
const VS = (S, c) => range(0, 1, 1 / S.n)
function sheet(b, S) {
  const O = [], I = [], n = S.n, dn = S.dye ? i => (r => smooth(140, 182, r))(i) : null, put = (p, nn, q, shade, line) => { const i = b.vert(p, 'hair', [q.row, shade, line], [.31, 0, .5, 0], q.skin); b.n.splice(i * 3, 3, ...nn); return i }, g0 = b.p.length / 3
  for (const c of S.cols) { const o = [], k = [], q = VS(S, c).map(v => S.at(c, v)); q.forEach((z, i) => o.push(put(z.p, z.n, z, 0, smooth(0, .12, i / n) * 1.1))); for (let i = n; i >= 0; i--) k.push(put(add(q[i].p, q[i].n, i === n ? -.7 : -1.5), q[i].n.map(v => -v), q[i], 2, 0)); O.push(o); I.push(k) }
  const quad = (a, c, d, e) => S.flip ? b.ix.push(a, c, d, c, e, d) : b.ix.push(a, d, c, c, d, e), m = S.cols.length - 1
  for (let j = 0; j < m; j++) { for (let i = 0; i < n; i++) { quad(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); quad(I[j][i], I[j + 1][i], I[j][i + 1], I[j + 1][i + 1]) } quad(O[j][n], O[j + 1][n], I[j][0], I[j + 1][0]) }
  for (const [j, f] of [[0, 1], [m, 0]]) for (let i = 0; i < n; i++) { const a = O[j][i], c = O[j][i + 1], d = I[j][n - i], e = I[j][n - i - 1]; f !== +!!S.flip ? b.ix.push(a, d, c, c, d, e) : b.ix.push(a, c, d, c, e, d) }
  if (dn) dye(b, g0, i => dn(FLOOR - b.p[(g0 + i) * 3 + 1]))
}
for (const [i, a, len] of [[7, 62, 20], [8, 69, 16], [10, 298, 20], [11, 291, 16], ...range(0, 3, 1).map(k => [20 + k, 142 + k * 25 + 5 * Math.sin(k * 5), 11 + 8 * Math.abs(Math.sin(k * 2.3))])]) { const h = hem(a); LOCKS.push({ name: 'nape' + i, path: range(0, 1, .125).map(t => { const { p, n } = P(a + (i >= 20 ? 9 * Math.sin(i * 2.7) * t * t : 0), h - 5 + t * len, puffy(a, h - 5 + t * len) * (1 - t) + .7 - (i >= 20 ? 3.4 : 1.6) * t * t); return { p, n, w: (i >= 20 ? 1.05 - .2 * (i % 3) : 4.2) * taper(t, .9), th: i >= 20 ? .3 : .6, t, row: 0 } }), bones: 0, line: i >= 20 ? 0 : .7, calm: .95, nA: 6, side: .0001, id: .1, J: [1], pts: null }) }
// 高馬尾：綁起來後先往上拱再垂下，一圈 13 束加中間 4 束，每束 8 節
const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
const SPINE = soft(table([[0, 56, -31], [.05, 43, -40], [.10, 35, -48], [.16, 34, -57], [.23, 46, -67], [.32, 80, -74], [.44, 130, -83], [.58, 190, -104], [.72, 254, -130], [.86, 324, -148], [1, 392, -156]]), 24), GIRTH = soft(table([[0, 6, 5.5], [.035, 6.6, 6.2], [.08, 14, 11.5], [.13, 21.5, 14], [.2, 25, 15.5], [.32, 28, 17.5], [.46, 36, 20], [.64, 50, 25], [.82, 63, 31], [1, 70, 34]]), 6)
const pony = (t, a, k) => { const [r, z] = SPINE(t), [r2, z2] = SPINE(Math.min(1, t + .01)), [r1, z1] = SPINE(Math.max(0, t - .01)), d = unit([0, r1 - r2, z2 - z1]), out = [0, d[2], -d[1]], [w, h0] = GIRTH(t), c = Math.cos(a), s = Math.sin(a), h = c > 0 ? h0 * (1 - .62 * smooth(.02, .1, t) * smooth(.42, .22, t)) : h0 /* 拱起的內側壓薄，髮束才不會折在一起 */, n = unit([s * h, out[1] * c * w, out[2] * c * w]); return { p: [s * w * k + 26 * smooth(.08, 1, t), Y(r) + out[1] * c * h * k, z + out[2] * c * h * k], n } }
const PN = 18, PB = 10   // 外圈幾束、每束幾節
const STRAY = [] // 跟著某一束的骨頭走的分岔和細髮：不另外做骨頭，所以不會自己飄出去變成一條孤單的線
for (let i = 0; i < PN + 5; i++) {
  const ring = i < PN, a = ring ? i / PN * Math.PI * 2 + .2 : (i - PN) / 5 * Math.PI * 2 + .6, k = ring ? 1 + .12 * ((i % 3) - 1) : .5, end = ring ? [1, .8, .9, .97, .84, .93][i % 6] : lerp(.88, .97, rnd()), w = ring ? [11.6, 7, 13, 8.4, 6, 10.4][i % 6] + 1.4 * rnd() : 12, ph = rnd() * 6.28, fr = 6 + 3 * rnd(), t0 = lerp(.42, .56, rnd()), tA = lerp(.7, .84, rnd()), sx = Math.abs(Math.sin(a)) > .35 ? Math.sign(Math.sin(a)) : rnd() < .5 ? 1 : -1
  const base = (t, off = 0, ex = 0) => { const { p, n } = pony(t * end, a + .22 * Math.sin(ph) * t, k), sw = Math.sin(t * fr * .92 + ph) * (4 + 11 * smooth(.3, .85, t)) * smooth(.14, .5, t); return add(add(p, [Math.cos(a), 0, Math.sin(a) * .6], sw + off), unit(n), ex) }, norm = t => pony(t * end, a + .22 * Math.sin(ph) * t, k).n
  const way = (t, th, sg = 1, off = 0, ex = 0, t1 = tA) => hook(v => base(v, off * v ** 2, ex), t, t1, th, [sx * sg, .5, -Math.cos(a) * .35]), th0 = ring ? lerp(1.2, 2.2, rnd()) * lerp(.6, 1, smooth(.74, .86, tA)) : .4, sg0 = rnd() < .12 ? -1 : 1
  lock('pony' + i, range(0, 1, 1 / 50).map(q => 1 - (1 - q) ** 1.35).map(t => ({ p: way(t, th0, sg0), n: norm(t), g: t * end, w: w * (.42 + .58 * smooth(0, .16, t)) * (1 + .3 * smooth(.35, .75, t)) * taper(t, .58), th: 3.2 * Math.sqrt(taper(t, .4)) })), { bones: PB, root: .12, stiff: 52, limit: .7, calm: .45, shine: ring ? [.13 + .02 * Math.sin(i * 2.1), .04 + .012 * Math.sin(i * 3.7), 1.15] : null, tint: [t0, t0 + .36], line: 1.5, side: i % 2 ? 1 : -1, nA: 10 })
  const host = LOCKS[LOCKS.length - 1]; host.pony = 1; host.deep = !ring; if (!ring) continue
  // 分岔：從這一束中段分出去，髮尾各自捲；寬的兩條、細的一條
  for (let j = 0; j < 3; j++) { if (j === 2) continue; const sg = j % 2 ? 1 : -1, s0 = lerp(.34, .56, rnd()), far = sg * (7 + 10 * rnd()), tB = lerp(.72, .9, rnd()), th = lerp(1.1, 2.4, rnd()) * lerp(.55, 1, smooth(.72, .88, tB)), wd = j ? 2.4 + 1.6 * rnd() : 4.6 + 2.2 * rnd(), up = 1.4 + 1.8 * rnd(), q1 = rnd() < .2 ? -1 : 1
    STRAY.push({ host, line: j < 2 ? 1.25 : .55, nA: j < 2 ? 8 : 5, id: .02 + .28 * rnd(), tint: [t0 - .06 * rnd(), t0 + .3], hi: j < 2 ? rnd() : 0, pts: range(0, 1, 1 / 34).map(v => { const t = lerp(s0, 1, v); return { p: way(t, th, q1, far, up * smooth(0, .3, v), tB), n: norm(t), t, g: t * end, w: wd * (.15 + .85 * smooth(0, .35, v)) * taper(v, .42), th: (j < 2 ? 1.7 : .5) * Math.sqrt(taper(v, .5)) } }) }) }
  // 從綁的地方就鬆開、順著外面垂下來的細長髮
  if (i % 6 === 0 && Math.cos(a) < .3) { const bow = 3 + 5 * rnd(), sg = rnd() < .5 ? 1 : -1; STRAY.push({ host, line: .5, nA: 5, id: .02 + .28 * rnd(), tint: [t0, t0 + .34], pts: range(0, 1, 1 / 44).map(v => { const t = lerp(.1, 1, v); return { p: way(t, 1.1, 1, sg * bow, bow * Math.sin(Math.PI * Math.min(1, v * 1.15))), n: norm(t), t, g: t * end, w: 1.6 * (.3 + .7 * smooth(0, .2, v)) * taper(v, .5), th: .6 } }) }) }
}
// 髮圈上面翹起來的幾根短髮圈
const LOOPS = [[-1, 15, 13, .9], [1, 11, 17, 1.1], [.35, 19, 9, .8], [-.4, 9, 20, .9]].map(([x, h, back, w]) => range(0, 1, 1 / 16).map(t => { const a = Math.PI * t; return { p: [x * 9 * Math.sin(a * .9) + 6 * x * t, TIE[1] + 3 + h * Math.sin(a) ** .8, TIE[2] + 2 - back * (1 - Math.cos(a)) * .5 - 4 * t], n: unit([x * .4, .8, .6]), w: w * (.55 + .45 * Math.sin(a)), th: .5, row: 45 } }))
export const hairChains = () => [...CHAINS, ...LOCKS.filter(L => L.pts).map(L => ({ name: L.name, stiff: L.stiff, limit: L.limit, pts: L.pts }))]

// 收尾上色：瀏海越靠近髮尾越透出底下的膚色（立繪的瀏海是半透明漸層）
const rnd2 = x => { const v = Math.sin(x * 127.1 + 3.7) * 43758.5; return v - Math.floor(v) }
function finish(b, g0, g1) {
  const mix = (i, c, d, t) => { for (let q = 0; q < 3; q++) { b.c[i * 3 + q] = lerp(b.c[i * 3 + q], c[q] / 255, t); b.t[i * 3 + q] = lerp(b.t[i * 3 + q], d[q] / 255, t) } }
  for (let i = g0; i < g1; i++) { const x = b.p[i * 3], r = FLOOR - b.p[i * 3 + 1], z = b.p[i * 3 + 2]; if (z < 0) continue
    { const c = 93 + 5 * (x / 34) ** 2 + .6 * Math.sin(x * 1.1), n = .72 + .2 * Math.sin(x * 1.1 + .6) + .08 * Math.sin(x * 2.6), dr = 5.4 + 3.2 * Math.abs(Math.sin(x * .62 + .5)) ** 2, q = (r < c ? smooth(5.5, 0, c - r) : smooth(dr, 0, r - c)) * smooth(37, 28, Math.abs(x)) * smooth(2, 14, z) * n; if (q > 0) mix(i, [168, 165, 182], [86, 84, 102], q * .85) }
    const ax = Math.abs(x), k = smooth(across(BANG, clamp(x, -37, 37)) - 18, across(BANG, clamp(x, -37, 37)) + 1, r) * smooth(37, 31, ax) * smooth(12, 24, z) * smooth(134, 124, r); if (k > 0) mix(i, [134, 104, 114], [96, 74, 90], k * .46); const e = smooth(across(BANG, clamp(x, -37, 37)) - 5, across(BANG, clamp(x, -37, 37)) + 3, r) * smooth(35, 28, ax) * smooth(12, 24, z) * smooth(130, 124, r); if (e > 0) mix(i, [204, 164, 156], [150, 112, 116], e * .24) }
}
export function hair(b) { hair0(b); for (let i = 3; i < b.a.length; i += 4) b.a[i] *= .78 } // 頭髮的描邊細一點
function hair0(b) {
  b.tag('hair'); const H0 = b.p.length / 3
  cap(b); soften(b, H0, egg([0, Y(94), -4], [40, 46, 46]), .92); for (const S of SHEETS) sheet(b, S)
  for (const L of ON) { const g0 = b.p.length / 3, nA = L.nA, R = i => L.pts[Math.min(L.pts.length - 1, Math.floor(i / nA))].row; b.strand({ id: L.id, mat: 'hair', pts: L.pts, nA, calm: .93, line: L.line, skin: q => q.skin, more: (q, i, n) => [i / n, L.side] }); if (L.dye) dye(b, g0, i => i >= L.pts.length * nA ? 0 : smooth(140, 182, R(i))); 
    // 瀏海的亮紋排成一圈、一長一短；臉旁的長髮在額頭旁邊有一段，綠色的髮尾也有幾條亮線
    const f = r => clamp((r - L.pts[0].row) / (L.pts[L.pts.length - 1].row - L.pts[0].row || 1)), h = rnd2(L.id), z = q => q.skin
    if (L.fringe) { glint(b, L.pts, z, .42, .86, .5 - h, .06, 'mid'); glint(b, L.pts, z, .36, .7, -.3 - .3 * h, .05, 'mid') }
    if (L.sideLock) { for (const [o, w] of [[-.3, .2], [.4, .14]]) { const a = .22 + .05 * rnd2(L.id + o); glint(b, L.pts, z, a, a + .1 + .08 * rnd2(L.id * 3 + o), o, w, o < 0 ? 'soft' : 'mid') } glint(b, L.pts, z, .3, .56, .2 - .5 * h, .08, 'mid'); glint(b, L.pts, z, .68, .97, .35 - .7 * h, .16, 'mint') } }
  finish(b, H0, b.p.length / 3)
  for (const L of LOCKS) { const from = b.p.length / 3, nA = L.nA; b.strand({ id: L.id, mat: 'hair', pts: L.path, calm: L.calm, nA, line: L.line, skin: q => lockSkin(L, q.t), more: (q, i, n) => [i / n, L.side] }); if (L.tint) dye(b, from, i => { if (i >= L.path.length * nA) return 0; const q = L.path[Math.min(L.path.length - 1, Math.floor(i / nA))]; return smooth(L.tint[0], L.tint[1], q.g ?? q.t) }); if (L.pony && !L.deep) { const k = [.94, 1.16, 1, 1.26, .9, 1.08][+L.name.slice(4) % 6]; for (let i = from * 3; i < b.p.length; i++) { b.c[i] = Math.min(1, b.c[i] * k); b.t[i] = Math.min(1, b.t[i] * k) } } if (L.deep) for (let i = from * 3; i < b.p.length; i++) { b.c[i] *= .8; b.t[i] *= .84 } if (L.shine) gloss(b, from, i => { const q = L.path[Math.min(L.path.length - 1, Math.floor(i / nA))], u = Math.cos((i % nA) / nA * Math.PI * 2); return L.shine[2] * Math.exp(-(((q.t - L.shine[0]) / L.shine[1]) ** 2)) * (.35 + .65 * Math.max(0, 1 - Math.abs(u - .2) * 1.3)) }) }
  // 分岔、細髮、短髮圈，和馬尾上的亮紋
  for (const L of STRAY) { const from = b.p.length / 3; b.strand({ id: L.id, mat: 'hair', pts: L.pts.map(q => ({ ...q, row: 200 })), calm: .6, nA: L.nA, line: L.line, skin: q => lockSkin(L.host, q.t), more: (q, i, n) => [i / n, 0] }); dye(b, from, i => { const q = L.pts[Math.min(L.pts.length - 1, Math.floor(i / L.nA))]; return smooth(L.tint[0], L.tint[1], q.g) }) }
  for (const pts of LOOPS) b.strand({ id: .1, mat: 'hair', pts, nA: 5, line: .5, calm: .6, skin: () => [['head', 1]], more: (q, i, n) => [i / n, 0] })
  for (const L of LOCKS) if (L.pony && !L.deep) { const h = rnd2(L.id), z = q => lockSkin(L, q.t); glint(b, L.path, z, .3, .52, .5 - h, .08, 'mid'); if (h > .5) glint(b, L.path, z, .64 + .08 * h, .93, .3 - .7 * h, .12, 'mint') }
  for (const L of STRAY) if (L.hi > .6) glint(b, L.pts, q => lockSkin(L.host, q.t), .3 + .2 * L.hi, .85, .5 - L.hi, .2, 'mint')
  // 馬尾裡面的實心：髮束之間才不會看到背面和破碎的陰影
  { const g0 = b.p.length / 3, N0 = 30; b.loft({ ts: range(0, .4, .02), nA: N0, caps: [true, true], bands: [[-1, 'hair']], line: 0, extra: () => [.31, 0, .5, 0], skin: t => { const f = clamp((t - .12) / .88) * PB; if (f <= 0) return [['head', 1]]; const k = Math.min(PB - 1, Math.floor(f)), r = f - k, o = []; for (const n of [PN, PN + 1, PN + 2, PN + 3]) { o.push([`pony${n}_${k}`, .25]) } return r < .5 && k === 0 ? [['head', 1 - r * 2], ...o.map(([x, w]) => [x, w * r * 2])].slice(0, 4) : o }, point: (t, u) => pony(t, u * Math.PI * 2, .78 * smooth(.4, .24, t) + .08).p }); void g0 }
  // 髮圈
  const H = [['head', 1]], ring = (r, w, m, y) => b.loft({ ts: range(0, 1, .125), nA: 26, bands: [[-1, m]], skin: () => H, line: .8, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = r + w * Math.cos(a), h = y + w * 1.5 * Math.sin(a), q = R * .95 * Math.cos(c); return [R * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] } })
  ring(11.2, 1.3, 'tie', 3.6); ring(11.9, .55, 'metal', 1.6); ring(11.9, .55, 'metal', 5.6)
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, pt = (c, h) => { const q = 12.75 * .95 * Math.cos(c); return [12.75 * Math.sin(c), TIE[1] + TD[1] * h - TD[2] * q, TIE[2] + TD[2] * h + TD[1] * q] }; b.strand({ id: 0, mat: 'seam', nA: 4, line: 0, skin: () => H, pts: range(0, 1, .2).map(t => ({ p: pt(a + .3 * t, lerp(2.4, 4.8, t)), n: [Math.sin(a), -TD[2] * Math.cos(a), TD[1] * Math.cos(a)], w: .35 * Math.sin(Math.PI * lerp(.1, .9, t)) + .05, th: .15, row: 0 })) }) }
  // 頭帶：前高後低，壓在頭髮外面；有幾道細白紋
  const band = (t, u, out) => { const c = Math.cos(u * Math.PI * 2), mid = lerp(98.5, 76.5, .5 + .5 * c), h = lerp(8.6, 8, (.5 + .5 * c) ** 2), r = mid + (t - .5) * 2 * h; return P(u * 360, r, out + 1.1 * Math.sin(Math.PI * clamp(t))).p }
  const wrap = u => 1.7 + 1.9 * smooth(-.1, .7, Math.cos(u * 6.2832))
  b.tag('band')
  b.loft({ ts: range(0, 1, .1), nA: 96, bands: [[-1, 'orange']], skin: () => H, line: 1.1, point: (t, u) => band(t, u, wrap(u)) })
  for (const e of [0, 1]) b.loft({ ts: [0, 1], nA: 96, flip: e === 0, bands: [[-1, 'orange']], skin: () => H, line: 0, shade: () => 1, point: (t, u) => band(e, u, lerp(wrap(u), .1, t)) })
  const draw = (pts, w, mat = 'white', o = 4.15) => { const T = table(pts.map((q, i) => [i, ...q])), m = pts.length - 1; b.strand({ id: 0, mat, nA: mat === 'white' ? 4 : 3, line: 0, calm: .95, skin: () => H, pts: range(0, m, m / (mat === 'white' ? 12 : 2)).map(k => { const [u, v] = T(k), p = band(v, u, o); return { p, n: normal(p), w: w * Math.sin(Math.PI * lerp(.05, .95, k / m)) ** .7, th: .18, row: 0 } }) }) }
  for (const [w, ...pts] of [[.6, [-.036, .1], [-.05, .35], [-.056, .7], [-.05, .95]], [.5, [-.05, .92], [-.064, .7], [-.068, .45], [-.062, .28]], [.55, [-.05, .92], [-.044, .72], [-.038, .56], [-.034, .5]], [.6, [-.054, .62], [-.044, .4], [-.032, .28], [-.018, .22]], [.5, [-.062, .28], [-.054, .16], [-.044, .12]], [.45, [-.07, .8], [-.076, .6], [-.076, .4]],
    [.55, [.036, .92], [.046, .6], [.06, .42], [.078, .38]], [.48, [.045, .95], [.054, .72], [.066, .58], [.08, .56]], [.5, [.054, .96], [.062, .82], [.071, .74], [.082, .73]], [.5, [.03, .5], [.038, .36], [.05, .26], [.066, .2]], [.42, [.04, .22], [.052, .12], [.064, .1]], [.4, [.026, .72], [.032, .58], [.04, .48]]]) { draw(pts, w * .72); draw(pts.map(([u, v], i) => [u + (u < 0 ? -.0045 : .0045), clamp(v + .07 - .05 * i, .06, .94)]), w * .42); draw(pts.map(([u, v], i) => [u * 1.04 + (u < 0 ? .011 : -.009), clamp(v * .84 + .03, .06, .94)]), w * .34) }
  for (const v of [.1, .9]) for (let k = 0; k < 64; k++) draw([[k / 64, v], [(k + .3) / 64, v], [(k + .58) / 64, v]], .2, 'orange2', wrap(k / 64) + .8)
  // 耳環
  b.tag('ear')
  for (const mirror of [false, true]) b.loft({ ts: range(0, 1, .0625), nA: 7, mirror, bands: [[-1, 'metal']], skin: () => H, line: .5, point: (t, u) => { const a = t * Math.PI * 2, c = u * Math.PI * 2, R = 2.7 + .55 * Math.cos(c); return [31.4 + .55 * Math.sin(c), Y(134) + R * Math.cos(a), -9 + R * Math.sin(a)] } })
}
// 貼頭那一層：從綁馬尾的地方往四周梳；上面再放一束一束的細條，才看得出往上梳的方向
function cap(b) {
  const H = () => [['head', 1]], n = 16, cols = range(0, 360, 6), O = [], I = []
  for (const a of cols) {
    const h = hem(a), o = [], q = []
    for (let i = 0; i <= n; i++) { const row = lerp(51.6, h, (i / n) ** 1.15), { p, n: nn } = P(a, row, puffy(a, row)); o.push(b.vert(p, 'hair', [row, 0, smooth(54, 66, row) * 1.1], [.31, 0, .5, 0], H())); b.n.splice(o[i] * 3, 3, ...nn) }
    for (let i = n; i >= 9; i--) { const row = lerp(51.6, h, (i / n) ** 1.15), { p, n: nn } = P(a, row, puffy(a, row) + (i === n ? -.6 : -2)), j = b.vert(p, 'hair', [row, 2, 0], [.31, 0, .5, 0], H()); b.n.splice(j * 3, 3, ...nn.map(v => -v)); q.push(j) }
    O.push(o); I.push(q)
  }
  const quad = (a, c, d, e) => b.ix.push(a, d, c, c, d, e)
  for (let j = 0; j + 1 < cols.length; j++) { for (let i = 0; i < n; i++) quad(O[j][i], O[j + 1][i], O[j][i + 1], O[j + 1][i + 1]); quad(O[j][n], O[j + 1][n], I[j][0], I[j + 1][0]); for (let i = 0; i + 1 < I[j].length; i++) quad(I[j][i], I[j + 1][i], I[j][i + 1], I[j + 1][i + 1]) }
  const top = b.vert([0, Y(51.2), 0], 'hair', [51, 0, 0], [.31, 0, .5, 0], H()); b.n.splice(top * 3, 3, 0, 1, 0); for (let j = 0; j + 1 < cols.length; j++) b.ix.push(top, O[j][0], O[j + 1][0])
  const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir([0, Y(55), -32]), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * 360 + 3 * rnd(), h = hem(a % 360), to = dir(P(a, h - (a > 95 && a < 265 ? 9 : 1)).p), id = .02 + .28 * rnd(), w = 3.4 + 1.6 * rnd(), up = .05 + .5 * (i % 3) / 2
    const pts = range(0, 1, 1 / 18).map(t => { const p = cast(unit(mixv(from, to, t))), nn = normal(p); return { p: add(p, nn, puffy(Math.atan2(p[0], p[2]) / RAD, FLOOR - p[1]) + up - .8 * smooth(.85, 1, t)), n: nn, row: FLOOR - p[1], w: w * lerp(.25, 1, smooth(0, .5, t)) * lerp(1, .5, smooth(.8, 1, t)), th: .5 } })
    const g0 = b.p.length / 3; b.strand({ id, mat: 'hair', pts, nA: 7, calm: .93, line: .75, skin: H, more: (q, k, m) => [k / m, i % 2 ? 1 : -1] }); const c0 = .26 + .12 * rnd(); gloss(b, g0, k => .7 * Math.exp(-(((Math.floor(k / 7) / 18 - c0) / .1) ** 2)) * (k % 7 < 4 ? 1 : .2))
  }
}
