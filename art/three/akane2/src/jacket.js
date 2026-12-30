import { fitPaint } from './hair.js'
import { table, range, section, Y, lerp, clamp, smooth } from './geo.js'
import { armPoint, armSkin } from './body.js'
import { chainSkin, JACKET } from './rig.js'
// Body of the jacket: [row, half width, front, back, half gap of the open front in turns]
const shell = table([[236, 108, 24, 58, .165], [262, 101, 26, 63, .160], [290, 95, 28, 66, .142], [310, 90, 29, 65, .128], [330, 89, 29, 63, .120], [350, 92, 28, 67, .118], [366, 96, 26, 73, .118], [382, 99, 24, 77, .121], [398, 97, 23, 75, .127], [412, 94, 22, 72, .133], [424, 96, 22, 73, .150], [440, 90, 19, 66, .165]])
// v runs 0..1 from her right front edge round the back to the left front edge
const turn = (v, g) => g + (1 - 2 * g) * v
const rim = v => { const e = Math.min(v, 1 - v) * 2; return lerp(256, 238, smooth(0, .16, e)) + 24 * smooth(.45, 1, e) } // the slipped-down neckline
const hem = v => 440 - 3 * smooth(0, .2, Math.min(v, 1 - v) * 2)
export function jacketAt(row, v) { const [w, f, k, g] = shell(row), u = turn(v, g), puff = 1 + .035 * Math.sin(u * 6.283 * 7 + row * .04) * smooth(280, 380, row) * (1 - smooth(405, 412, row)), [x, z] = section(u, w * puff, f, k * puff, 2.2); return [x, Y(row), z - 2] }
const side = v => { const u = turn(v, .15), s = Math.sin(u * Math.PI * 2); return [s, Math.abs(s)] }
const skinAt = (row, v) => { const [s, a] = side(v), k = .72 * smooth(.45, .95, a) * (1 - smooth(262, 312, row)), L = s > 0 ? 'L' : 'R', m = smooth(262, 296, row); return chainSkin('jacket', JACKET, v * (JACKET.n - 1), row, [['spine2', (1 - k) * .75], ['chest', (1 - k) * .25], ['shoulder' + L, k * (1 - m * .6)], ['elbow' + L, k * m * .6]], 46) }
// extra chains: lapels, hood, zip pull and the slack of the sleeves
const SL = [.10, .32, .55, .80]
export const jacketChains = () => { const out = [], lap = v => { const p = jacketAt(rim(v), v), s = Math.sign(p[0]); return [[p[0], p[1] - 2, p[2]], [p[0] + s * 12, p[1] + 1, p[2] + 2], [p[0] + s * 26, p[1] - 6, p[2] + 3]] }
  out.push({ name: 'lapelL', parent: 'upperArmL', pts: lap(.0301), stiff: 60 }, { name: 'lapelR', parent: 'upperArmR', pts: lap(.97), stiff: 60 })
  { const p = jacketAt(438, 1); out.push({ name: 'pull', parent: 'jacket' + (JACKET.n - 1) + '_4', pts: [0, 8, 18].map(d => [p[0] - 1, p[1] + 2 - d, p[2] + 1.5]), stiff: 14, grav: 26 }) }
  for (const s of ['L', 'R']) SL.forEach((u, i) => out.push({ name: `sleeve${i}${s}`, parent: 'lowerArm' + s, pts: [286, 304, 326].map(r => { const p = armPoint(r, u, 12); return [s === 'L' ? p[0] : -p[0], p[1], p[2]] }), stiff: 75, grav: 6 })); return out }
const slack = (r, u) => { const w = armSkin(r), k = .75 * smooth(284, 304, r) * (1 - smooth(322, 338, r)); if (k < .01) return w; let i = 0; while (i < 3 && u > SL[i + 1]) i++; const a = SL[i], b = i < 3 ? SL[i + 1] : 1.10, t = clamp(((u < SL[0] ? u + 1 : u) - (u < SL[0] ? SL[3] : a)) / ((u < SL[0] ? 1.10 : b) - (u < SL[0] ? SL[3] : a))), A = u < SL[0] ? 3 : i, B = (A + 1) % 4, j = r < 305 ? 0 : 1; return [...w.map(([n, q]) => [n, q * (1 - k)]), [`sleeve${A}L_${j}`, k * (1 - t)], [`sleeve${B}L_${j}`, k * t]] }
export const jacket = b => { b.den = [.5, .65]; jacketMesh(b); b.den = null; fitPaint(b) }
function jacketMesh(b) {
  b.tag('coat')
  const rowOf = (t, v) => lerp(rim(v), hem(v), t), T412 = .862
  b.loft({ ts: [...range(0, T412, .043), .868, ...range(.89, 1, .022)], nA: 96, closed: false, bands: [[-1, 'coat'], [.868, 'black']], skin: (t, v) => skinAt(rowOf(t, v), v), normalFrom: (p, n) => { const l = Math.hypot(p[0] / 96, p[2] / (p[2] > 0 ? 30 : 68)) || 1, q = [p[0] / 96 / l, .12, p[2] / (p[2] > 0 ? 30 : 68) / l], m = q.map((v, i) => v * .86 + n[i] * .14); m[0] -= smooth(5, -30, p[2]) * (.4 + .14 * Math.sin((746 - p[1]) / 24)); const k = Math.hypot(...m); return m.map(v => v / k) },
    point: (t, v) => { const r = rowOf(t, v), p = jacketAt(r, v), rib = t > .866 ? 1 + .005 * Math.cos(v * 6.283 * 34) : 1, n = t > .85 && t < .872 ? .985 : 1; return [p[0] * rib * n, p[1], p[2] * rib * n] } })
  b.loft({ ts: range(0, .99, .055), nA: 80, closed: false, flip: true, bands: [[-1, 'coatIn'], [.88, 'black']], line: .6, skin: (t, v) => skinAt(rowOf(t, v), v), point: (t, v) => { const p = jacketAt(rowOf(t, v), v), l = Math.hypot(p[0], p[2]) || 1, g = 2.8 * Math.min(1, Math.min(v, 1 - v) * 30); return [p[0] * (1 - g / l), p[1], p[2] * (1 - g / l)] } })
  // folded-back collar with the orange lining outside; it opens into wide lapels at the front
  const flap = (t, v) => { const e = Math.min(v, 1 - v) * 2, lap = 1 - smooth(.0, .2, e), p = jacketAt(rim(v), v), l = Math.hypot(p[0], p[2]) || 1, nx = p[0] / l, nz = p[2] / l, a = t * 2 - .7, out = t < .35 ? -4 * (1 - t / .35) - 1 : lerp(-1, 13 + 13 * lap, smooth(.35, 1, t)), up = t < .35 ? -26 * (1 - t / .35) : 7 * Math.sin(clamp((t - .35) / .65) * 2.9) - lerp(13, 9, lap) * smooth(.55, 1, t); return [p[0] + nx * out + Math.sign(p[0]) * lap * 5 * t, p[1] + up, p[2] + nz * out + lap * 6 * (1 - t)] }
  b.loft({ ts: range(0, 1, .071), nA: 80, closed: false, bands: [[-1, 'coat'], [.3, 'coatIn'], [.93, 'coat']], skin: (t, v) => { const e = Math.min(v, 1 - v) * 2, k = smooth(.4, .8, t) * (1 - smooth(.04, .2, e)), n = v > .5 ? 'lapelR_' : 'lapelL_', m = smooth(.65, .95, t); return [...skinAt(rim(v), v).map(([a, w]) => [a, w * (1 - k)]), [n + 0, k * (1 - m)], [n + 1, k * m]] }, point: flap })
  // zip: teeth on both edges and down from the lapels
  for (const v of [0, 1]) { const pts = [], s = v ? 1 : -1; for (const t of range(1, .35, .11)) pts.push({ p: flap(t, v), row: 256 }); for (const t of range(.03, 1, .045)) pts.push({ p: jacketAt(rowOf(t, v), v), row: rowOf(t, v) })
    b.strand({ id: 0, mat: 'metal', nA: 6, line: .9, calm: .3, skin: q => skinAt(q.row, v), pts: pts.map((q, i) => ({ ...q, n: [s * .3, .1, .95], w: 1.3 + (i % 2 ? .25 : 0), th: .9 })) }) }
  { const p = jacketAt(440, 1); b.strand({ id: 0, mat: 'metal', nA: 8, blunt: true, skin: q => q.t < 5 ? [['jacket' + (JACKET.n - 1) + '_4', 1]] : [[q.t < 10 ? 'pull_0' : 'pull_1', 1]], pts: range(0, 18, 3).map(t => ({ t, p: [p[0] - 1, p[1] + 2 - t, p[2] + 1.5], n: [0, 0, 1], w: 2.6 + (t > 10 ? 1.4 : 0), th: 1.4, row: 440 })) }) }
  // pocket welts
  for (const m of [0, 1]) b.strand({ id: 0, mat: 'grey', nA: 6, line: .7, calm: .7, skin: q => skinAt(q.row, q.v), pts: range(0, 1, .12).map(t => { const v = lerp(.075, .13, t), r = lerp(350, 378, t), V = m ? 1 - v : v, p = jacketAt(r, V), l = Math.hypot(p[0], p[2]); return { p: [p[0] * 1.012, p[1], p[2] * 1.02 + .6], n: [p[0] / l, 0, p[2] / l + .3], w: 2.5, th: 1, row: r, v: V } }) })
  // puffy sleeves, ribbed cuffs, orange patch
  const g = table([[240, 8], [250, 11.5], [262, 13], [276, 12.5], [290, 12], [304, 15], [318, 17.5], [328, 17], [334, 11], [338, 6.5]])
  const wave = (r, u) => 1.5 * Math.sin(r * .30 + 4 * Math.sin(u * 6.283 + 1)) * smooth(256, 290, r) * (1 - smooth(326, 336, r))
  for (const mirror of [false, true]) {
    b.loft({ ts: range(254, 338, 4), nA: 36, mirror, bands: [[0, 'coat']], skin: slack, line: r => smooth(254, 270, r), point: (r, u) => armPoint(r, u, g(r)[0] + wave(r, u)) })
    b.loft({ ts: range(335, 353, 2.5), nA: 60, mirror, bands: [[0, 'rib']], skin: armSkin, point: (r, u) => armPoint(r, u, 6.6 + .55 * Math.cos(u * 6.283 * 20)) })
  }
  // 褶子：衣身從下襬往上散、袖子在手肘和袖口擠成一圈一圈
  const dec = (L, w, m, skin, P, mirror = false) => b.strand({ id: 0, mat: m, mirror, nA: 5, line: 0, calm: .85, skin, pts: range(0, 1, 1 / 14).map(t => { const f = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)), k = f - i, G = j => L[clamp(j, 0, L.length - 1)], [a, r] = [0, 1].map(m => { const [A, B, C, D] = [G(i - 1)[m], G(i)[m], G(i + 1)[m], G(i + 2)[m]]; return .5 * (2 * B + (C - A) * k + (2 * A - 5 * B + 4 * C - D) * k * k + (3 * B - A - 3 * C + D) * k ** 3) }), { p, n } = P(r, a); return { p, n, w: Math.max(.05, w * (m === 'coatFold' ? 2.6 : 1.3) * Math.sin(Math.PI * lerp(.03, .97, t) ** .62) ** .9), th: .12, row: r, v: a } }) })
  const body = (r, v) => { const p = jacketAt(r, v), l = Math.hypot(p[0], p[2]) || 1; return { p: [p[0] * (1 + .35 / l), p[1], p[2] * (1 + .35 / l)], n: [p[0] / l, 0, p[2] / l] } }
  for (const [L, w] of [[[[.10, 408], [.12, 390], [.10, 368]], 2.4], [[[.17, 410], [.19, 380], [.23, 352]], 3], [[[.27, 409], [.28, 392], [.26, 372]], 2], [[[.36, 411], [.38, 378], [.36, 340]], 3], [[[.45, 409], [.46, 390], [.49, 366]], 2.2], [[[.56, 411], [.55, 384], [.58, 350]], 3], [[[.66, 409], [.67, 392], [.64, 374]], 2.2], [[[.76, 411], [.75, 380], [.71, 348]], 3], [[[.86, 409], [.85, 390], [.88, 368]], 2.4], [[[.14, 282], [.20, 300], [.28, 306]], 2.6], [[[.86, 282], [.80, 300], [.72, 306]], 2.6]]) { dec(L, w, 'coatFold', q => skinAt(q.row, q.v), body); dec(L.map(([v, r]) => [v + .003, r]), w * .22, 'coatLine', q => skinAt(q.row, q.v), body) }
  const arm = (r, u) => { const a = u * 6.283; return { p: armPoint(r, u, g(r)[0] + wave(r, u) + .4), n: [Math.sin(a) * .8, Math.sin(a) * .5, Math.cos(a)] } }
  for (const mirror of [false, true]) for (const [L, w] of [[[[-.02, 326], [.08, 319], [.18, 322]], 2], [[[.14, 328], [.26, 316], [.36, 312]], 2.6], [[[-.16, 322], [-.06, 311], [.06, 308]], 2.4], [[[.04, 298], [.14, 303], [.26, 300]], 2.2], [[[.30, 300], [.40, 292], [.50, 294]], 2.2], [[[-.10, 282], [.02, 288], [.12, 284]], 2], [[[.16, 276], [.26, 282], [.36, 278]], 2], [[[.44, 326], [.54, 315], [.64, 314]], 2.4]]) { dec(L, w, 'coatFold', q => slack(q.row, (q.v + 1) % 1), arm, mirror); dec(L.map(([u, r]) => [u, r + .8]), w * .22, 'coatLine', q => slack(q.row, (q.v + 1) % 1), arm, mirror) }
}
