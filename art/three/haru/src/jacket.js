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
  for (const [i, v] of [.38, .5, .62].entries()) out.push({ name: 'hood' + i, parent: 'spine2', pts: [264, 284, 304, 324].map(r => { const p = jacketAt(r, v); return [p[0], p[1], p[2] - 8] }), stiff: 55 })
  { const p = jacketAt(438, 1); out.push({ name: 'pull', parent: 'jacket' + (JACKET.n - 1) + '_4', pts: [0, 8, 18].map(d => [p[0] - 1, p[1] + 2 - d, p[2] + 1.5]), stiff: 14, grav: 26 }) }
  for (const s of ['L', 'R']) SL.forEach((u, i) => out.push({ name: `sleeve${i}${s}`, parent: 'lowerArm' + s, pts: [286, 304, 326].map(r => { const p = armPoint(r, u, 12); return [s === 'L' ? p[0] : -p[0], p[1], p[2]] }), stiff: 75, grav: 6 })); return out }
const slack = (r, u) => { const w = armSkin(r), k = .75 * smooth(284, 304, r) * (1 - smooth(322, 338, r)); if (k < .01) return w; let i = 0; while (i < 3 && u > SL[i + 1]) i++; const a = SL[i], b = i < 3 ? SL[i + 1] : 1.10, t = clamp(((u < SL[0] ? u + 1 : u) - (u < SL[0] ? SL[3] : a)) / ((u < SL[0] ? 1.10 : b) - (u < SL[0] ? SL[3] : a))), A = u < SL[0] ? 3 : i, B = (A + 1) % 4, j = r < 305 ? 0 : 1; return [...w.map(([n, q]) => [n, q * (1 - k)]), [`sleeve${A}L_${j}`, k * (1 - t)], [`sleeve${B}L_${j}`, k * t]] }
export function jacket(b) {
  b.tag('coat')
  const rowOf = (t, v) => lerp(rim(v), hem(v), t), T412 = .862
  b.loft({ ts: [...range(0, T412, .043), .868, ...range(.89, 1, .022)], nA: 96, closed: false, bands: [[-1, 'jacket']], skin: (t, v) => skinAt(rowOf(t, v), v),
    point: (t, v) => { const r = rowOf(t, v), p = jacketAt(r, v), rib = t > .866 ? 1 + .005 * Math.cos(v * 6.283 * 34) : 1, n = t > .85 && t < .872 ? .965 : 1; return [p[0] * rib * n, p[1], p[2] * rib * n] } })
  // folded-back collar with the orange lining outside; it opens into wide lapels at the front
  const flap = (t, v) => { const e = Math.min(v, 1 - v) * 2, lap = 1 - smooth(.0, .2, e), p = jacketAt(rim(v), v), l = Math.hypot(p[0], p[2]) || 1, nx = p[0] / l, nz = p[2] / l, a = t * 2 - .7, out = t < .35 ? -4 * (1 - t / .35) - 1 : lerp(-1, 13 + 13 * lap, smooth(.35, 1, t)), up = t < .35 ? -26 * (1 - t / .35) : 7 * Math.sin(clamp((t - .35) / .65) * 2.9) - lerp(13, 9, lap) * smooth(.55, 1, t); return [p[0] + nx * out + Math.sign(p[0]) * lap * 5 * t, p[1] + up, p[2] + nz * out + lap * 6 * (1 - t)] }
  b.loft({ ts: range(0, 1, .071), nA: 80, closed: false, bands: [[-1, 'lining']], skin: (t, v) => { const e = Math.min(v, 1 - v) * 2, k = smooth(.4, .8, t) * (1 - smooth(.04, .2, e)), n = v > .5 ? 'lapelR_' : 'lapelL_', m = smooth(.65, .95, t); return [...skinAt(rim(v), v).map(([a, w]) => [a, w * (1 - k)]), [n + 0, k * (1 - m)], [n + 1, k * m]] }, point: flap })
  // hood lying on the back
  const hood = (t, u) => { const v = lerp(.29, .71, u), c = Math.sin(u * Math.PI), end = lerp(262, 326, c ** .8), r = lerp(rim(v) + 2, end, t), p = jacketAt(r, v), bulge = (3 + 15 * c ** .7) * Math.sin(Math.min(1, t * 1.06 + .1) * Math.PI) ** .6 + 1.2; return [p[0] * (1 + .05 * c), p[1], p[2] - bulge] }
  b.loft({ ts: range(0, 1, .083), nA: 44, closed: false, bands: [[-1, 'jacket']], skin: (t, u) => { const f = clamp((u - .2) / .6) * 2, i = Math.min(1, Math.floor(f)), q = f - i, k = smooth(.12, .5, t) * Math.sin(u * Math.PI) ** .5, j = Math.min(2, Math.floor(t * 3)); return [...skinAt(lerp(262, 300, t), lerp(.29, .71, u)).map(([a, w]) => [a, w * (1 - k)]), [`hood${i}_${j}`, k * (1 - q)], [`hood${i + 1}_${j}`, k * q]] }, point: hood })
  // zip: teeth on both edges and down from the lapels
  for (const v of [0, 1]) { const pts = [], s = v ? 1 : -1; for (const t of range(1, .35, .11)) pts.push({ p: flap(t, v), row: 256 }); for (const t of range(.03, 1, .045)) pts.push({ p: jacketAt(rowOf(t, v), v), row: rowOf(t, v) })
    b.strand({ id: 0, mat: 'metal', nA: 6, line: .9, calm: .3, skin: q => skinAt(q.row, v), pts: pts.map((q, i) => ({ ...q, n: [s * .3, .1, .95], w: 1.1 + (i % 2 ? .7 : 0), th: .9 })) }) }
  { const p = jacketAt(440, 1); b.strand({ id: 0, mat: 'metal', nA: 8, blunt: true, skin: q => q.t < 5 ? [['jacket' + (JACKET.n - 1) + '_4', 1]] : [[q.t < 10 ? 'pull_0' : 'pull_1', 1]], pts: range(0, 18, 3).map(t => ({ t, p: [p[0] - 1, p[1] + 2 - t, p[2] + 1.5], n: [0, 0, 1], w: 2.6 + (t > 10 ? 1.4 : 0), th: 1.4, row: 440 })) }) }
  // pocket welts
  for (const m of [0, 1]) b.strand({ id: 0, mat: 'orange', nA: 6, line: .7, calm: .7, skin: q => skinAt(q.row, q.v), pts: range(0, 1, .12).map(t => { const v = lerp(.075, .13, t), r = lerp(350, 378, t), V = m ? 1 - v : v, p = jacketAt(r, V), l = Math.hypot(p[0], p[2]); return { p: [p[0] * 1.012, p[1], p[2] * 1.02 + .6], n: [p[0] / l, 0, p[2] / l + .3], w: 2.5, th: 1, row: r, v: V } }) })
  // puffy sleeves, ribbed cuffs, orange patch
  const g = table([[240, 8], [250, 11.5], [262, 13], [276, 12.5], [290, 12], [304, 15], [318, 17.5], [328, 17], [334, 11], [338, 6.5]])
  const wave = (r, u) => 1.5 * Math.sin(r * .30 + 4 * Math.sin(u * 6.283 + 1)) * smooth(256, 290, r) * (1 - smooth(326, 336, r))
  for (const mirror of [false, true]) {
    b.loft({ ts: range(254, 338, 4), nA: 36, mirror, bands: [[0, 'jacket']], skin: slack, line: r => smooth(254, 270, r), point: (r, u) => armPoint(r, u, g(r)[0] + wave(r, u)) })
    b.loft({ ts: range(335, 353, 2.5), nA: 60, mirror, bands: [[0, 'jacket']], skin: armSkin, point: (r, u) => armPoint(r, u, 6.6 + .55 * Math.cos(u * 6.283 * 20)) })
    b.loft({ ts: range(272, 298, 4), nA: 8, closed: false, mirror, bands: [[0, 'orange']], line: .8, skin: (r, u) => slack(r, .19 + .11 * u), point: (r, u) => armPoint(r, .19 + .11 * u, g(r)[0] + wave(r, .19 + .11 * u) + 1.4) })
  }
}
