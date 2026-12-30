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
  sole: [0x2950b8, 0x1a3480, 0],
  shell: [0x8f929f, 0x646777, 0], shellHi: [0xc9ccd6, 0x9699a8, 8], silver: [0xe3e5ec, 0xa9adbd, 0], shoeLine: [0x9ba4c8, 0x7f89b2, 8], navy: [0x263c80, 0x1a2858, 0],
  tie: [0x2e2d38, 0x1a1922, 0], under2: [0x2b2b35, 0x191922, 0], under: [0xaeb4c2, 0x838a9c, 0], skin: [0xfde8df, 0xe3b4a9, 1], hair: [0x232a5c, 0x141838, 2], inner: [0x2563ee, 0x1746b4, 2], black: [0x2b2b35, 0x191922, 0], pad: [0x3a3b47, 0x22232d, 0], orange: [0x2f6fe8, 0x1f4bb0, 0], teal: [0x27407e, 0x1a2a58, 0],
  white: [0xfbfbfc, 0xc3c4dc, 0], grey: [0xdfe2ec, 0xaeb3ca, 0], metal: [0xb4b7c0, 0x74767f, 4], paint: [0xffffff, 0xffffff, 5], coat: [0x2c2d3a, 0x1a1a25, 0], coatIn: [0x1f6ff0, 0x1748b8, 0], rib: [0x30313e, 0x1c1c27, 0], face: [0xfde8df, 0xe3b4a9, 3], nail: [0xfbc9b8, 0xdfa295, 1], lash: [0x2a1418, 0x1f0f14, 8], ink: [0x16151c, 0x16151c, 8], soft: [0x2b2a33, 0x24232b, 8], throat: [0xfde8df, 0xcf9a8f, 1], jaw: [0x9a5a50, 0x82463f, 8], fold: [0xbd8074, 0xb87c72, 8], gloss: [0xfffaf7, 0xf6d6cb, 8], blackLo: [0x4b4c60, 0x33334a, 8], blackHi: [0x7f8198, 0x4a4b5e, 8], coatFold: [0x3d4056, 0x2a2c3e, 8], coatLine: [0x14141c, 0x0d0d14, 8], tealLine: [0x173a86, 0x12295e, 8], lace: [0x2f6fe6, 0x1f4cb0, 0], seam: [0x232226, 0x18171a, 8], stitch: [0xb2b6cc, 0x9095b4, 8], ball: [0xfcfcfb, 0xc3c6d4, 6]
}
// 套件：穿上這一件時，底下素體的哪一塊要收起來（才不會穿出來）
export const COVER = { top: ['under.top'], shorts: ['under.hip'], gloves: ['hand'], shoes: ['foot'] }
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
  // 取樣密度 den = [直向, 橫向]，1 是原本；一開始就少取幾排，頭尾兩排一定留著（不是事後減面）
  sparse(L) { const k = this.den?.[0] ?? 1, n = Math.max(Math.min(L.length, 4), Math.ceil((L.length - 1) * k) + 1); return n >= L.length ? L : Array.from({ length: n }, (_, i) => L[Math.round(i * (L.length - 1) / (n - 1))]) }
  around(n) { return n <= 8 ? Math.max(4, Math.round(n * (this.den ? .8 : 1))) : Math.max(10, Math.round(n * (this.den?.[1] ?? 1) / 2) * 2) }
  // A grid of cross-sections. bands: [[t, material], ...] switches colour exactly at t.
  loft({ ts, nA, closed = true, point, bands, skin, shade = () => 0, line = 1, extra = () => [0, 0], mirror = false, normalFrom, caps = [false, false], flip = false, tags, raw }) {
    if (this.den && !raw) { ts = this.sparse(ts); nA = this.around(nA) }
    const rows = []
    const cuts = bands.slice(1).map(b => b[0]).filter(t => t > ts[0] && t < ts[ts.length - 1])
    const all = [...new Set([...ts, ...cuts])].sort((a, b) => a - b), matAt = (t, before) => { let m = bands[0][1]; for (const b of bands) if (before ? t > b[0] : t >= b[0]) m = b[1]; return m }
    for (const t of all) { if (cuts.includes(t)) rows.push([t, matAt(t, true), 'end']); rows.push([t, matAt(t, false)]) }
    const start = this.p.length / 3, mx = mirror ? -1 : 1, sk = mirror ? s => s.map(([b, w]) => [b.replace(/L(_\d+)?$/, 'R$1'), w]) : s => s
    const pts = [], N = closed ? nA : nA + 1
    for (const [t, m] of rows) for (let j = 0; j < N; j++) {
      const u = j / nA, p = point(t, u); pts.push(p)
      this.vert([p[0] * mx, p[1], p[2]], m, [t, shade(t, u, p), (typeof line === 'function' ? line(t, u) : line) * (m === 'face' ? 1 : 1.35)], extra(t, u), sk(skin(t, u, p)))
    }
    const f0 = this.ix.length, inv = mirror !== flip
    const tri = (a, b, c) => inv ? this.ix.push(a, c, b) : this.ix.push(a, b, c)
    let tg; for (let i = 0; i + 1 < rows.length; i++) { if (rows[i][2]) continue
      if (tags) { const n = tags.filter(q => rows[i][0] >= q[0]).pop() || tags[0]; if (n !== tg) this.tag((tg = n)[1]) }
      for (let j = 0; j < nA; j++) { const k = closed ? (j + 1) % nA : j + 1, a = start + i * N + j, b = start + i * N + k, c = a + N, d = b + N; tri(a, c, b); tri(b, c, d) } }
    for (const e of [0, 1]) if (caps[e]) {
      const i = e ? rows.length - 1 : 0, o = start + i * N; let q = [0, 0, 0]; for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) q[k] += this.p[(o + j) * 3 + k] / N
      const u = .5, t = rows[i][0], v = this.vert(q, rows[i][1], [t, shade(t, u, pts[i * N]), 1], extra(t, u), sk(skin(t, u, pts[i * N])))
      for (let j = 0; j < nA; j++) { const k = closed ? (j + 1) % nA : j + 1; e ? tri(o + j, v, o + k) : tri(o + k, v, o + j) }
    }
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
    // 沒有外框線的是貼在表面的細片（反光、皺褶、車線），長度方向不能減，不然會陷進衣服裡變成一段一段
    if (this.den) { if (line !== 0) pts = this.sparse(pts); nA = this.around(nA) }
    const m0 = this.p.length / 3; const V = (a, b) => a.map((v, i) => v - b[i]), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], U = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }
    const fr = pts.map((q, i) => { const d = U(V(pts[Math.min(i + 1, pts.length - 1)].p, pts[Math.max(i - 1, 0)].p)); let n = q.n; const k = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; n = U(n.map((v, j) => v - k * d[j])); return { ...q, n, b: X(d, n) } })
    this.loft({ raw: true, ts: pts.map((_, i) => i), nA, mirror, caps: [true, blunt], bands: [[0, mat]], line: t => (typeof line === 'function' ? line(fr[t].row) : line) * (mat === 'hair' ? lerp(.2, 1, smooth(1, .72, t / (pts.length - 1))) : 1), extra: (t, u) => [id, Math.cos(u * Math.PI * 2), ...(more ? more(fr[t], t, pts.length - 1) : [0, 0])],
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
