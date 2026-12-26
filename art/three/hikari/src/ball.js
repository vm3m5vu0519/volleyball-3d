import * as THREE from 'three'
import { cel, outline, floorShadow } from './cel.js'
import { MAT } from './geo.js'
export const R = 37
// a cube blown up to a sphere: six faces of three panels, like a real volleyball
export function makeBall() {
  const n = 18, pos = [], ex = [], ix = [], ax = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 1, 0], [0, 0, -1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, 1], [-1, 0, 0], [0, -1, 0]]]
  for (const [a, b, c] of ax) { const o = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const s = i / n * 2 - 1, t = j / n * 2 - 1, p = [0, 1, 2].map(k => a[k] * Math.tan(s * .7854) + b[k] * Math.tan(t * .7854) + c[k]), l = Math.hypot(...p); pos.push(...p.map(v => v / l * R)); ex.push(s, t) }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = o + i * (n + 1) + j; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2) } }
  const N = pos.length / 3, g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)), rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], fill = v => Array.from({ length: N }, () => v).flat()
  f('position', pos, 3); f('normal', pos.map(v => v / R), 3); f('aCol', fill(rgb(MAT.ball[0])), 3); f('aTint', fill(rgb(MAT.ball[1])), 3); f('aAux', fill([6, 0, 0, 1]), 4); f('aEx', ex, 2); g.setIndex(ix)
  const group = new THREE.Group(); for (const m of [cel(), outline(), floorShadow()]) { const s = new THREE.Mesh(g, m); s.frustumCulled = false; group.add(s) } return group
}
