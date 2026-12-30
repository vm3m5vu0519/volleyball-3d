import * as THREE from 'three'
// All sizes are pixels of the measured turnaround sheet: x from the centre line, row counted down, z toward the viewer.
export const FLOOR = 746
export const Y = row => FLOOR - row
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
// table([[row, value, value...], ...]) -> row => [values], monotone-ish cubic between the measured rows
export function table(rows) {
  const n = rows.length, cols = rows[0].length - 1
  return row => {
    if (row <= rows[0][0]) return rows[0].slice(1)
    if (row >= rows[n - 1][0]) return rows[n - 1].slice(1)
    let i = 0; while (rows[i + 1][0] < row) i++
    const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)]
    const h = c[0] - b[0], t = (row - b[0]) / h, t2 = t * t, t3 = t2 * t, out = []
    for (let k = 1; k <= cols; k++) {
      const s = (c[k] - b[k]) / h
      let m0 = (c[k] - a[k]) / (c[0] - a[0] || 1), m1 = (d[k] - b[k]) / (d[0] - b[0] || 1)
      const lim = 3 * Math.abs(s); m0 = s * m0 <= 0 ? 0 : Math.sign(s) * Math.min(Math.abs(m0), lim); m1 = s * m1 <= 0 ? 0 : Math.sign(s) * Math.min(Math.abs(m1), lim)
      out.push((2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * h * m1)
    }
    return out
  }
}
export function range(a, b, step) { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n) }
const rgb = hex => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]
// material = [lit colour, shadow colour, kind]; kind 0 cloth, 1 skin, 2 hair, 3 face, 4 metal, 5 painted cloth, 6 ball, 7 jacket (orange inside)
export const MAT = {
  under2: [0x3d3749, 0x211d2c, 0], under: [0xb3adc6, 0x877f9f, 0], skin: [0xfdeae1, 0xe6b8ad, 1], hair: [0xdccdf9, 0xae9ae2, 2], inner: [0x9f86d2, 0x7a5fb0, 2], black: [0x3d3749, 0x211d2c, 0], pad: [0x363043, 0x1d1928, 0], rim: [0x453f55, 0x231e2f, 0], gold: [0xd9a648, 0x94652a, 0], hemin: [0xcfc4e8, 0xa294c8, 0], orange: [0x6a33e0, 0x4720ac, 0], sheer: [0x3d3749, 0x211d2c, 0],
  white: [0xfafafd, 0xc6bddb, 0], gray: [0xe2deee, 0xaaa1c4, 0], metal: [0xe6bd74, 0xa87638, 4], steel: [0xa9a6b8, 0x6b6780, 4], paint: [0xffffff, 0xffffff, 5], jacket0: [0x3b3547, 0x201c2b, 0], slv: [0x3b3547, 0x201c2b, 0], trim: [0x7d25f2, 0x5214c4, 0], trim2: [0x4a15b6, 0x3a0f96, 0], jacket: [0x3b3547, 0x201c2b, 0], lining: [0x4a2ad6, 0x331a9e, 0], face: [0xfdeae1, 0xe6b8ad, 3], nail: [0xf6bfb4, 0xd99a94, 1], lash: [0x33163f, 0x230d2d, 8], ink: [0x281a3c, 0x281a3c, 8], tooth: [0x8d86a6, 0x575072, 0], glow: [0xfaf5ff, 0xc4b2ee, 8], brow: [0x8a72b2, 0x7a62a4, 8], soft: [0x7c66b4, 0x6a55a0, 8], throat: [0xfdeae1, 0xd3a099, 1], jaw: [0x9a5a58, 0x824650, 8], fold: [0xefc6ba, 0xdba99e, 8], seam: [0x1b1724, 0x15121c, 8], cloth: [0x716885, 0x4b445c, 8], shine: [0x9d94b4, 0x5c5470, 8], stitch: [0xb3a9cc, 0x9489b2, 8],
  sole: [0x5643e4, 0x3420b4, 0], sole2: [0x2a18a6, 0x1e1180, 0], lace: [0x7a3cf2, 0x4a18bd, 0], lace2: [0x5a22cf, 0x3a1096, 0], ball: [0xfcfcfb, 0xc3c6d4, 6]
}
// 套件：穿上這一件時，底下素體的哪一塊要收起來（才不會穿出來）
export const COVER = { top: ['under.top'], shorts: ['under.hip'], shoes: ['foot'] }
export class Builder {
  // 從這裡開始的面屬於哪一件（base 是素體）
  tag(name) { (this.runs ||= []).push([this.ix.length, name]) }
  // 照身上穿的挑出要畫的面；off＝要脫掉的部件
  worn(off = []) { const R = this.runs || [], on = new Set(R.map(r => r[1]).filter(n => !off.includes(n))), hide = new Set([...on].flatMap(n => COVER[n] || [])); return R.length ? this.ix.filter((_, i) => { let k = 0; while (k + 1 < R.length && R[k + 1][0] <= i) k++; const n = i < R[0][0] ? 'base' : R[k][1]; return on.has(n) && !hide.has(n) || n === 'base' }) : this.ix }
  constructor(boneIndex) { this.bi = boneIndex; this.p = []; this.n = []; this.c = []; this.t = []; this.a = []; this.b = []; this.si = []; this.sw = []; this.ix = [] }
  vert(p, mat, aux, extra, skin) {
    const m = MAT[mat], i = this.p.length / 3; if (m[2] === 0) extra = [-1, extra[1], 0, 0]; else if (m[2] === 5) extra = [extra[0], extra[1], -1, 0]   // 布料是霧面的，不要有一塊一塊的反光
    this.p.push(...p); this.n.push(0, 0, 0); this.c.push(...rgb(m[0])); this.t.push(...rgb(m[1])); this.a.push(m[2], ...aux); this.b.push(extra[0], extra[1], extra[2] || 0, extra[3] || 0)
    let s = skin.filter(w => w[1] > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4); const sum = s.reduce((q, w) => q + w[1], 0)
    for (let k = 0; k < 4; k++) { this.si.push(s[k] ? this.bi[s[k][0]] : 0); this.sw.push(s[k] ? s[k][1] / sum : 0); if (s[k] && this.bi[s[k][0]] === undefined) throw Error('bone ' + s[k][0]) }
    return i
  }
  // A grid of cross-sections. bands: [[t, material], ...] switches colour exactly at t.
  loft({ ts, nA, closed = true, point, bands, skin, shade = () => 0, line = 1, extra = () => [0, 0], mirror = false, normalFrom, caps = [false, false], flip = false, tags }) {
    const rows = []
    const cuts = bands.slice(1).map(b => b[0]).filter(t => t > ts[0] && t < ts[ts.length - 1])
    const all = [...new Set([...ts, ...cuts])].sort((a, b) => a - b), matAt = (t, before) => { let m = bands[0][1]; for (const b of bands) if (before ? t > b[0] : t >= b[0]) m = b[1]; return m }
    for (const t of all) { if (cuts.includes(t)) rows.push([t, matAt(t, true), 'end']); rows.push([t, matAt(t, false)]) }
    const start = this.p.length / 3, mx = mirror ? -1 : 1, sk = mirror ? s => s.map(([b, w]) => [b.replace(/L(_\d+)?$/, 'R$1'), w]) : s => s
    const pts = [], N = closed ? nA : nA + 1
    for (const [t, m] of rows) for (let j = 0; j < N; j++) {
      const u = j / nA, p = point(t, u); pts.push(p)
      this.vert([p[0] * mx, p[1], p[2]], m, [t, shade(t, u, p), typeof line === 'function' ? line(t, u) : line], extra(t, u), sk(skin(t, u, p)))
    }
    const f0 = this.ix.length, inv = mirror !== flip
    const tri = (a, b, c) => inv ? this.ix.push(a, c, b) : this.ix.push(a, b, c)
    let tg; for (let i = 0; i + 1 < rows.length; i++) { if (rows[i][2]) continue
      if (tags) { const n = tags.filter(q => rows[i][0] >= q[0]).pop() || tags[0]; if (n !== tg) this.tag((tg = n)[1]) }
      for (let j = 0; j < nA; j++) { const k = closed ? (j + 1) % nA : j + 1, a = start + i * N + j, b = start + i * N + k, c = a + N, d = b + N; tri(a, c, b); tri(b, c, d) } }
    const grid = { start, N, nA, closed, inv, rows, f0, caps: [] }; (this.grids ||= []).push(grid) // 記下格子，thin.js 挑取樣位置用
    for (const e of [0, 1]) if (caps[e]) {
      const i = e ? rows.length - 1 : 0, o = start + i * N; let q = [0, 0, 0]; for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) q[k] += this.p[(o + j) * 3 + k] / N
      const u = .5, t = rows[i][0], v = this.vert(q, rows[i][1], [t, shade(t, u, pts[i * N]), 1], extra(t, u), sk(skin(t, u, pts[i * N])))
      for (let j = 0; j < nA; j++) { const k = closed ? (j + 1) % nA : j + 1; e ? tri(o + j, v, o + k) : tri(o + k, v, o + j) }
      grid.caps.push([e, v])
    }
    grid.f1 = this.ix.length; grid.full = grid.f1 - f0
    this.weld(start, f0, normalFrom && ((p, n) => { const r = normalFrom([p[0] * mx, p[1], p[2]], [n[0] * mx, n[1], n[2]]); return [r[0] * mx, r[1], r[2]] }))
  }
  weld(start, f0, fix) {
    const acc = new Map(), P = this.p, key = i => Math.round(P[i * 3] * 50) + ',' + Math.round(P[i * 3 + 1] * 50) + ',' + Math.round(P[i * 3 + 2] * 50)
    for (let f = f0; f < this.ix.length; f += 3) {
      const [a, b, c] = [this.ix[f], this.ix[f + 1], this.ix[f + 2]], q = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = q(a), B = q(b), C = q(c)
      const e = B.map((v, k) => v - A[k]), g = C.map((v, k) => v - A[k]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]
      for (const i of [a, b, c]) { const k = key(i), s = acc.get(k) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; acc.set(k, s) }
    }
    for (let i = start; i < P.length / 3; i++) { let n = acc.get(key(i)) || [0, 1, 0], l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (fix) n = fix([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n); this.n.splice(i * 3, 3, ...n) }
  }
  // A flat-tipped or pointed lock of hair (also straps): pts = [{p, n, w, th, row}]
  strand({ pts, id, mat = 'hair', skin, nA = 10, shade = () => 0, line = 1, blunt = false, mirror = false, calm = .55, more }) {
    const m0 = this.p.length / 3; const V = (a, b) => a.map((v, i) => v - b[i]), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], U = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }
    const fr = pts.map((q, i) => { const d = U(V(pts[Math.min(i + 1, pts.length - 1)].p, pts[Math.max(i - 1, 0)].p)); let n = q.n; const k = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; n = U(n.map((v, j) => v - k * d[j])); return { ...q, n, b: X(d, n) } })
    this.loft({ ts: pts.map((_, i) => i), nA, mirror, caps: [true, blunt], bands: [[0, mat]], line: typeof line === 'function' ? t => line(fr[t].row) : line, extra: (t, u) => [id, Math.cos(u * Math.PI * 2), ...(more ? more(fr[t], t, pts.length - 1) : [0, 0])],
      point: (t, u) => { const f = fr[t], a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return f.p.map((v, i) => v + f.b[i] * c * f.w + f.n[i] * s * f.th) },
      skin: t => skin(fr[t]), shade: t => shade(fr[t]) })
    // the shader wants the sheet row, not the point number
    // locks shade like the hair mass they lie on, not like separate tubes
    for (let i = 0; i < pts.length * nA; i++) { const f = fr[Math.floor(i / nA)], k = (m0 + i) * 3, sx = mirror ? -1 : 1, up = this.n[k] * f.n[0] * sx + this.n[k + 1] * f.n[1] + this.n[k + 2] * f.n[2]; if (up > -.3) { const q = [f.n[0] * sx, f.n[1], f.n[2]].map((v, j) => v * calm + this.n[k + j] * (1 - calm)), l = Math.hypot(...q); for (let j = 0; j < 3; j++) this.n[k + j] = q[j] / l } }
    const m = this.a.length / 4, cnt = pts.length * nA + 1 + (blunt ? 1 : 0)
    for (let i = m - cnt, j = 0; i < m; i++, j++) this.a[i * 4 + 1] = j < pts.length * nA ? pts[Math.floor(j / nA)].row : (blunt && i === m - 1 ? pts[pts.length - 1].row : pts[0].row)
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s))
    f('position', this.p, 3); f('normal', this.n, 3); f('aCol', this.c, 3); f('aTint', this.t, 3); f('aAux', this.a, 4); f('aEx', this.b, 4)
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); g.setIndex(this.worn()); return g
  }
}
// superellipse section: u 0 = front, .25 = +x, .5 = back
export function section(u, w, front, back, n = 2) { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), p = 2 / n, q = v => Math.sign(v) * Math.abs(v) ** p; return [w * q(s), (c > 0 ? front : back) * q(c)] }
