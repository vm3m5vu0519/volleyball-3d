import { table, range, section, Y, FLOOR, lerp, clamp, smooth } from './geo.js'
// 頭髮貼新頭骨（八位共用，2026-12-28）。新頭骨＝乙組的 skull.js（後腦加深 1.19、頭寬變窄、耳朵往前），八位的頭殼一樣，所以大小表也共用
// 座標：x 她的左邊為正；列往下加，Y(列)＝746－列；角度 0 正前、90 她的左邊、180 後面。1 單位約 0.237 公分
const N = 2.1, RAD = Math.PI / 180
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export { unit, mixv, add, cross, N, RAD }
// ---- 共用的大小表：[列, 半寬, 前, 後]。綁起來的＝貼著頭皮；放下來的＝外面再厚一層，耳朵以下直直垂，不往脖子收
export const VOL = {
  tied: [[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14, 14, 19], [57, 20.5, 20.5, 26], [60, 25, 26, 31.5], [64, 29, 30.8, 36], [70, 32.8, 35.8, 41.2], [80, 36.2, 40.2, 46], [90, 37.8, 41.9, 48.4], [100, 38.4, 41.4, 49.4], [110, 38.2, 40, 49.4], [120, 38, 38, 48], [130, 36, 35.6, 44], [140, 33, 32, 33], [150, 30, 29, 30]],
  loose: [[51.5, 2, 2, 2], [52.3, 8, 8, 11], [54, 14.5, 14, 19], [57, 21, 20.7, 26.5], [60, 26, 26.4, 32], [64, 30.4, 31.4, 36.8], [70, 34.6, 36, 42.2], [80, 38.4, 41, 47.2], [90, 40.4, 43, 49.8], [100, 41.4, 42.8, 51], [110, 41.8, 41.6, 51.2], [120, 41.8, 40, 50.6], [130, 41, 38, 49.4], [140, 40, 36, 48], [150, 38.6, 33.4, 46.6]],
}
// 頭皮上的髮際線：[角度, 列]。先用這個，再照立繪調前面幾格
export const HEMS = {
  tied: [[0, 82], [20, 83], [40, 88], [58, 97], [74, 106], [84, 109], [96, 110], [106, 114], [120, 122], [140, 130], [160, 135], [180, 136], [200, 135], [220, 130], [240, 122], [254, 114], [264, 110], [276, 109], [286, 106], [302, 97], [320, 88], [340, 83], [360, 82]],
  loose: [[0, 84], [20, 86], [38, 93], [55, 101], [70, 106], [84, 109], [96, 111], [106, 114], [116, 117], [140, 120], [180, 122], [220, 120], [244, 117], [254, 114], [264, 111], [276, 109], [290, 106], [305, 101], [322, 93], [340, 86], [360, 84]],
}
export const across = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const p = T[i], q = T[i + 1]; return lerp(p[1], q[1], clamp((x - p[0]) / (q[0] - p[0]))) }
// ---- onHead({ vol, tuck, HEM, TIE })：回傳這顆頭上所有「哪個角度、哪一列 → 位置和朝向」的工具
//   vol 大小表（VOL.tied／VOL.loose 或自己的）；tuck (列, 朝前 1～朝後 -1) => 縮幾倍，綁髮的後頸要往內收；放下來的不用給
export const TUCK = (row, c) => 1 - .42 * smooth(97, 141, row) * smooth(.05, .75, -c)
export function onHead({ vol: VT, tuck = () => 1, HEM = HEMS.tied, TIE, CH, whorl = [0, 55.4, 1] }) {
  const vol = typeof VT === 'function' ? VT : table(VT)
  const at = (row, u, k0 = 1) => { const [w, f, b] = vol(row), k = k0 * tuck(row, Math.cos(u * 2 * Math.PI)), [x, z] = section(((u % 1) + 1) % 1, w * k, f * k, b * k, N); return [x, Y(row), z] }
  const level = p => { const r = FLOOR - p[1], v = vol(r), k = tuck(r, p[2] / (p[2] > 0 ? v[1] : v[2])), [w, f, b] = v.map(x => x * k); return (Math.abs(p[0]) / w) ** N + (Math.abs(p[2]) / (p[2] > 0 ? f : b)) ** N }
  const normal = p => { const e = .8, c = q => { const r = FLOOR - q[1]; return r < 52.4 ? 1.2 + (52.4 - r) * .15 : level(q) }; return unit([0, 1, 2].map(i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return c(a) - c(b) })) }
  const ang = (x, row) => { const s = clamp(Math.abs(x) / vol(row)[0], 0, .999) ** (N / 2), a = Math.asin(s) / RAD; return 360 + Math.sign(x) * a }
  const P = (a, row, out = 0) => { const p = at(row, a / 360), n = normal(p); return { p: add(p, n, out), n } }
  const hem = a => { let i = 0; while (i < HEM.length - 2 && HEM[i + 1][0] < a) i++; const p = HEM[i], q = HEM[i + 1]; return lerp(p[1], q[1], clamp((a - p[0]) / (q[0] - p[0]))) }
  const WHORL = P(...whorl)
  // 髮根往髮旋收：v 0～z 之間慢慢靠過去
  const toWhorl = (q, v, k = 1, z = .2) => { const e = (1 - smooth(0, z, v)) * k; if (!e) return q; const p = mixv(q.p, WHORL.p, e); return { p: add(p, q.n, 3 * e * (1 - e)), n: unit(mixv(q.n, WHORL.n, e)) } }
  // 綁髮用：從髮圈 TIE 放射到髮際線 CH 的貼頭片。r 是假的列數，52 在髮圈、118 在髮際線
  let chem, capAt; if (TIE) {
    const C0 = [0, Y(92), -2], dir = p => unit(add(p, C0, -1)), from = dir(TIE), cast = d => { let a = 4, e = 90; for (let i = 0; i < 26; i++) { const m = (a + e) / 2, p = add(C0, d, m); if (FLOOR - p[1] > 51.7 && level(p) < 1) a = m; else e = m } return add(C0, d, a) }
    chem = a => across(CH, Math.abs(((a + 540) % 360) - 180))
    capAt = (a, r, out = 0) => { const v = clamp((r - 52) / 66, 0, 1.12), p = cast(unit(mixv(from, dir(P(a, chem(a)).p), v))), n = normal(p); return { p: add(p, n, out + 1 * smooth(0, .15, v) - lerp(2.4, 5, smooth(100, 150, Math.abs(((a + 540) % 360) - 180))) * smooth(.6, 1.04, v) ** 1.3), n } }
  }
  return { vol, tuck, at, level, normal, ang, P, HEM, hem, WHORL, toWhorl, chem, capAt }
}
// ---- 骨頭：每串一條路徑。chains() 開一組新的；CHAINS 給 hairChains() 輸出
export function chains() {
  const CHAINS = [], LOCKS = {}
  const lock = (name, path, { bones = 3, stiff = 120, limit = .5, root = 0, parent = 'head' }) => { const arc = [0]; for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(...path[i].map((v, k) => v - path[i - 1][k]))); const L = arc[arc.length - 1], T = arc.map(v => v / L), J = range(root, 1, (1 - root) / bones)
    const pts = J.map(t => { let i = 0; while (i < path.length - 2 && T[i + 1] < t) i++; return mixv(path[i], path[i + 1], clamp((t - T[i]) / (T[i + 1] - T[i] || 1))) }); CHAINS.push({ name, stiff, limit, pts }); return LOCKS[name] = { name, bones, J, parent } }
  return { CHAINS, LOCKS, lock, lockSkin: (L, t) => { if (!L.bones) return [['head', 1]]; const J = L.J, m = L.bones; if (t <= J[0]) return [[L.parent, 1]]; let k = 0; while (k < m - 1 && t > J[k + 1]) k++; const s = (t - J[k]) / (J[k + 1] - J[k]), p = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, o = [[`${L.name}_${k}`, 1 - p - n]]; if (p) o.push(k ? [`${L.name}_${k - 1}`, p] : [L.parent, p]); if (n) o.push([`${L.name}_${k + 1}`, n]); return o }, rowSkin }
}
const rowSkin = (C, at, v) => { let i = 0; while (i < C.length - 2 && at > C[i + 1].at) i++; const p = C[i], q = C[i + 1], t = smooth(0, 1, (at - p.at) / (q.at - p.at)), o = {}
  for (const [c, w] of [[p, 1 - t], [q, t]]) if (w > .001) { const J = c.J, m = J.length - 1; const D0 = J[1] - J[0]; if (v < J[0] + .5 * D0) { const h = smooth(0, 1, clamp((v - J[0] + .95 * D0) / (1.45 * D0)) ** 1.7); o.head = (o.head || 0) + w * (1 - h); if (h > 1e-4) o[c.name + '_0'] = (o[c.name + '_0'] || 0) + w * h; continue } let k = 0; while (k < m - 1 && v > J[k + 1]) k++; const s = clamp((v - J[k]) / (J[k + 1] - J[k])), a = clamp(.5 - s), n = k < m - 1 ? clamp(s - .5) : 0, A = (b, x) => { if (x > 1e-4) o[b] = (o[b] || 0) + x * w }
    A(`${c.name}_${k}`, 1 - a - n); A(k ? `${c.name}_${k - 1}` : 'head', a); A(`${c.name}_${k + 1}`, n) } return Object.entries(o) }
export { rowSkin }
export const HEAD = () => [['head', 1]]
// 位置寫成函數 G，法線用差分算；o 給大概朝外的方向，只用來決定正反
export const facet = (G, o) => (x, r, t = 0, q = null) => { const e = .04, h = .7, dt = t > 0 ? h / 60 : 0, p = G(x, r, t, q), a = add(G(x + e, r, t, q), G(x - e, r, t, q), -1), d = add(G(x, r + h, Math.min(1, t + dt), q), G(x, r - h, Math.max(0, t - dt), q), -1), m = o(x, r); let n = cross(a, d); if (Math.hypot(...n) < 1e-3) return { p, n: m }; n = unit(n); return { p, n: n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? n.map(v => -v) : n } }
export const soft = (T, k) => { let q = range(0, 1, .01).map(t => T(t)); while (k--) q = q.map((v, i) => i && i < 100 ? v.map((x, m) => (q[i - 1][m] + 2 * x + q[i + 1][m]) / 4) : v); return table(q.map((v, i) => [i / 100, ...v])) } // 把曲線磨順，拱起的內側才不會擠出階梯
// ---- 一束髮：沿著 Q（[[x, 列, z], …] 髮根到髮尾）、W 每點半寬，產生 at(x, v)。hub＝朝外的方向從哪一點往外
export { lockAt } from './ink.js'
// 細葉形髮束：髮根沉進底下，不會看到平頭的根。回傳可以直接丟進 PANELS 的一片
export const leafOf = ({ lockAt, back }) => (Q, W, o) => { const { tile, hub = [0, 0, -4], skin, th = .9, lift = .2, bulge = .9, n = 14, nX = 5, dx = 0, pw = 1.35, sharp = .95, line = .8, l0 } = o, sink = o.sink ?? 1.1, A = lockAt(Y, Q, W.map((w, i) => i ? w : .04), 100, 200, hub)
  return { at: (x, r) => { const q = A(x, r), d = sink * (1 - smooth(100, 116, r)); return d ? { ...q, p: add(q.p, q.n, -d) } : q }, r0: 100, rs: 112, ib: 100, vb: 1, tile, back, n1: 2, n2: n, nX, lift, bulge, th, over: 0, pw, sharp, line, l0, fingers: [[1, 200, dx]], skin: (x, r) => skin(clamp((r - 100) / 100)) } }
// 耳釘：貼在耳垂最外面那一點（從基礎頭量，耳朵捏了會跟著走）
export const studAt = (head, CHIN) => { const H = head(), P = H.parts.skin.P, E = [...H.ears].map(i => P[i]).filter(p => p[0] > 0), lo = Math.min(...E.map(p => p[1])), q = E.filter(p => Math.abs(p[1] - lo - 2.6) < .8).reduce((a, p) => p[0] > a[0] ? p : a, [0, 0, 0]); return [q[0] - .5, q[1] + CHIN, q[2] + .9] }
// ---- 舊頭的點搬到新頭：耳朵往前約 6 單位、中段頭寬變窄、後腦往後。只動頭部高度（列 50～150），往下慢慢回到原位（fade）；直接照同一角度、同一高度把半徑等比換過去
// from、to 都是 onHead 的回傳。離舊頭皮幾單位，搬過去還是離新頭皮幾單位；ear 耳朵高度再往前幾單位，out 整頂再往外幾單位（額頭陷進去時給 1～2）
export const mover = (from, to, { fade = [150, 210], ear = 0, out = 0 } = {}) => ([x, r, z]) => { const c = -4, d = Math.hypot(x, z - c); if (d < .5 || r < 51.6) return [x, r, z]
  const D = [x / d, 0, (z - c) / d], y0 = Y(Math.min(r, 149)), Rr = K => { let a = 0, e = 90; for (let i = 0; i < 22; i++) { const m = (a + e) / 2; K.level([D[0] * m, y0, c + D[2] * m]) < 1 ? a = m : e = m } return a }, k = (Rr(to) - Rr(from) + out) * (1 - smooth(fade[0], fade[1], r)); return [x + D[0] * k, r, z + D[2] * k + ear * smooth(.6, 1, Math.abs(D[0])) * smooth(92, 106, r) * (1 - smooth(fade[0], fade[1], r))] }
// 整頂一次搬：hair(b) 畫完以後，把這次加進去的點全部照 move 挪過去（n0＝畫之前的點數）；骨頭串也要用同一個 move 挪，髮飾才不會跟頭髮分開
export const refit = (b, n0, move) => { for (let i = n0; i < b.p.length / 3; i++) { const q = move([b.p[i * 3], FLOOR - b.p[i * 3 + 1], b.p[i * 3 + 2]]); b.p[i * 3] = q[0]; b.p[i * 3 + 1] = Y(q[1]); b.p[i * 3 + 2] = q[2] } }
export const refitChains = (C, move) => C.map(c => ({ ...c, pts: c.pts.map(p => { const q = move([p[0], FLOOR - p[1], p[2]]); return [q[0], Y(q[1]), q[2]] }) }))
