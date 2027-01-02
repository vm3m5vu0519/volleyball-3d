import * as THREE from 'three'
import { Y, lerp, clamp, smooth } from './geo.js'
import { fingerPoint, FINGERS } from './hand.js'
import { fitPoint } from './fit.js'
export const JACKET = { n: 18, rows: [300, 326, 354, 382, 410, 438] }
// name, parent, x, row, z (left side is mirrored). half: follows its joint half-way, which keeps the bend round
const CORE = [['hips', null, 0, 378, 0], ['spine', 'hips', 0, 326, -2], ['spine2', 'spine', 0, 290, -3], ['chest', 'spine2', 0, 252, -4], ['chest2', 'chest', 0, 214, -6], ['neck', 'chest2', 0, 178, -9], ['neck2', 'neck', 0, 167, -8], ['head', 'neck2', 0, 156, -6], ['crown', 'head', 0, 88, -2],
  ['clavicleL', 'chest2', 13, 181, -3], ['shoulderL', 'clavicleL', 51, 192, -9], ['upperArmL', 'clavicleL', 51, 192, -9],
  // 腋下的輔助骨：跟上臂轉四分之一、四分之三（shoulder 轉一半）。手舉高時上臂轉 150 度，只有三級的話每級差 75 度，腋下會擠出台階
  ['pitL', 'clavicleL', 51, 192, -9], ['brachL', 'clavicleL', 51, 192, -9], ['upT0L', 'upperArmL', 51, 192, -9], ['upT1L', 'upperArmL', 62, 214, -10.5], ['upTwL', 'upperArmL', 74, 236, -12], ['elbowL', 'upperArmL', 98, 279, -15], ['lowerArmL', 'upperArmL', 98, 279, -15], ['foTw1L', 'lowerArmL', 113, 303, -11], ['foTw2L', 'lowerArmL', 130, 330, -6], ['handL', 'lowerArmL', 143, 351, -3],
  ['hipL', 'hips', 35, 398, 0], ['upperLegL', 'hips', 35, 398, 0], ['kneeL', 'upperLegL', 34, 531, -2], ['lowerLegL', 'upperLegL', 34, 531, -2], ['ankleL', 'lowerLegL', 36, 684, -11], ['footL', 'lowerLegL', 36, 684, -11], ['toeL', 'footL', 39.5, 739, 30]]
export const HALF = [['shoulder', 'upperArm'], ['elbow', 'lowerArm'], ['hip', 'upperLeg'], ['knee', 'lowerLeg'], ['ankle', 'foot']]
export function buildRig(shape) {
  const bones = [], index = {}, rest = {}, chains = []
  const add = (name, parent, p) => { if (index[name] !== undefined) throw Error('twice ' + name); const b = new THREE.Bone(); b.name = name; rest[name] = p; index[name] = bones.length; bones.push(b); const q = parent ? rest[parent] : [0, 0, 0]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (parent) bones[index[parent]].add(b); return b }
  const pair = (n, par, p) => { const q = fitPoint(p); p = p[0] === 0 ? [0, q[1], q[2]] : q; add(n, par, p); if (n.endsWith('L')) add(n.slice(0, -1) + 'R', par.endsWith('L') ? par.slice(0, -1) + 'R' : par, [-p[0], p[1], p[2]]) }
  for (const [n, par, x, r, z] of CORE) pair(n, par, [x, Y(r), z])
  FINGERS.forEach((F, i) => F.joints.forEach((s, j) => pair(`f${i}${'abc'[j]}L`, j ? `f${i}${'abc'[j - 1]}L` : 'handL', fingerPoint(F, s))))
  for (const [n, p] of shape.face) pair(n, 'head', p)
  const chain = (id, parent, pts, opt) => { pts = pts.map(p => fitPoint(p, /^(pony|wisp)/.test(id) ? 'pony' : 'body')); const names = pts.slice(0, -1).map((_, i) => id + '_' + i), list = names.map((n, i) => add(n, i ? names[i - 1] : parent, pts[i])); chains.push({ list, tails: pts.slice(1).map((p, i) => new THREE.Vector3(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])), ...opt }) }
  for (const h of shape.hair) chain(h.name, 'head', h.pts, { kind: h.name === 'ahoge' ? 'ahoge' : 'hair', stiff: h.stiff, limit: h.limit, drag: h.name === 'ahoge' ? .12 : .30, grav: h.name === 'ahoge' ? 0 : 6, r: h.name.startsWith('in') ? 1 : 3 })
  for (let i = 0; i < JACKET.n; i++) chain('jacket' + i, 'spine2', JACKET.rows.map(r => shape.jacket(r, i / (JACKET.n - 1))), { kind: 'jacket', stiff: 44, drag: .2, grav: 7, r: 4 })
  for (const c of shape.extra) chain(c.name, c.parent, c.pts, { kind: 'free', stiff: c.stiff, drag: .16, grav: c.grav ?? 5, r: 0 })
  return { bones, index, rest, chains, root: bones[0], get: n => bones[index[n]] }
}
// piecewise-linear hand-over between bones along a limb: [[row, bone], ...]
export const along = seq => row => { let i = 0; while (i < seq.length - 2 && row > seq[i + 1][0]) i++; const [a, A] = seq[i], [b, B] = seq[i + 1], t = clamp((row - a) / (b - a)); return A === B ? [[A, 1]] : [[A, 1 - t], [B, t]] }
// weights for a surface that hangs on a row of chains; f = position along the row in chains
export function chainSkin(id, cfg, f, row, head, blend) {
  f = clamp(f, 0, cfg.n - 1); const i = Math.floor(f), t = f - i, B = Math.min(cfg.n - 1, i + 1), R = cfg.rows, m = R.length - 1; let k = 0; while (k < m - 1 && row > R[k + 1]) k++
  const s = clamp((row - R[k]) / (R[k + 1] - R[k])), prev = k ? clamp(.5 - s) : 0, nxt = k < m - 1 ? clamp(s - .5) : 0, hw = 1 - smooth(R[0] - blend * .4, R[0] + blend * .6, row), out = head.map(([b, w]) => [b, w * hw])
  if (hw < 1) for (const [c, w] of [[i, 1 - t], [B, t]]) { if (w < .001) continue; out.push([id + c + '_' + k, w * (1 - prev - nxt) * (1 - hw)]); if (prev) out.push([id + c + '_' + (k - 1), w * prev * (1 - hw)]); if (nxt) out.push([id + c + '_' + (k + 1), w * nxt * (1 - hw)]) }
  return out
}
const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion()
export class Springs {
  constructor(rig) {
    this.rig = rig; this.j = []
    for (const c of rig.chains) c.list.forEach((b, i) => { const h = rig.rest[c.list[c.list.length - 1].name], l = Math.hypot(h[0], h[2]) || 1; this.j.push({ rx: h[0] / l, rz: h[2] / l, b, c, i, len: c.tails[i].length(), dir: c.tails[i].clone().normalize(), cur: v(), prev: v() }) })
    this.legs = [['upperLegL', 'lowerLegL', 36], ['upperLegR', 'lowerLegR', 36]]; this.skull = [['head', 'crown', 33]]; this.trunk = [['hips', 'spine', 62]]
    this.t = [v(), v(), v(), v(), v(), v()]; this.pq = q(); this.reset()
  }
  reset() { for (const s of this.j) s.b.quaternion.identity(); this.rig.root.updateWorldMatrix(true, true); for (const s of this.j) { s.cur.copy(s.dir).multiplyScalar(s.len).applyMatrix4(s.b.matrixWorld); s.prev.copy(s.cur) } (this.hm ||= new THREE.Matrix4()).copy(this.rig.get('head').matrixWorld) }
  // the whole scene is moved, hair included
  move(m) { for (const s of this.j) { s.cur.applyMatrix4(m); s.prev.applyMatrix4(m) } this.hm.premultiply(m) }
  // push outward along the direction the panel faces, so a fast limb can not tunnel through
  clear(p, R, list, gap) {
    const [a, b, d] = this.t; let out = 0
    for (const [x, y, rad] of list) { a.setFromMatrixPosition(this.rig.get(x).matrixWorld); b.setFromMatrixPosition(this.rig.get(y).matrixWorld)
      for (let i = 0; i <= 5; i++) { d.copy(p).addScaledVector(a, i / 5 - 1).addScaledVector(b, -i / 5); const alongR = d.x * R.x + d.z * R.z, lat = d.x * R.z - d.z * R.x, h = rad * rad - d.y * d.y * .8 - lat * lat * .5; if (h > 0) out = Math.max(out, Math.sqrt(h) - alongR + gap) } }
    if (out > 0) p.addScaledVector(R, out)
  }
  push(p, list, r) { const [a, b, d, e] = this.t; for (const [x, y, R] of list) { a.setFromMatrixPosition(this.rig.get(x).matrixWorld); b.setFromMatrixPosition(this.rig.get(y).matrixWorld); d.copy(b).sub(a); const k = clamp(e.copy(p).sub(a).dot(d) / d.lengthSq()); a.addScaledVector(d, k); e.copy(p).sub(a); const l = e.length(), m = R + r; if (l < m && l > 1e-3) p.addScaledVector(e, (m - l) / l) } }
  step(dt, wind = 0, time = 0, coat = true) {
    const [, , , , pos, next] = this.t, pq = this.pq, dir = this._d ||= v(), dl = this._l ||= v(), R = this._r ||= v()
    // most of the head's own movement is handed to the hair directly, so a jump or a turn makes it sway instead of trail far behind
    const hd = this.rig.get('head').matrixWorld, D = (this._m ||= new THREE.Matrix4()).copy(this.hm).invert().premultiply(hd); this.hm.copy(hd)
    for (const s of this.j) {
      const c = s.c; if (!coat && c.kind !== 'hair' && c.kind !== 'ahoge') continue
      if (c.limit) { s.cur.lerp(dl.copy(s.cur).applyMatrix4(D), .8); s.prev.lerp(dl.copy(s.prev).applyMatrix4(D), .8) }
      const par = s.b.parent; s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix); pos.setFromMatrixPosition(s.b.matrixWorld); pq.setFromRotationMatrix(par.matrixWorld)
      dir.copy(s.dir).applyQuaternion(pq)
      next.copy(s.cur).addScaledVector(dl.copy(s.cur).sub(s.prev), 1 - c.drag).addScaledVector(dir, c.stiff * s.len * dt * .28)
      next.y -= c.grav * s.len * dt * .28; next.x += wind * Math.sin(time * 1.7 + s.i * .7 + pos.x * .02) * s.len * dt * .8
      const fix = () => { dl.copy(next).sub(pos); next.copy(pos).addScaledVector(dl, s.len / (dl.length() || 1)) }; fix()
      if (c.kind === 'jacket') { R.set(s.rx, 0, s.rz).transformDirection(this.rig.get('spine').matrixWorld); R.y = 0; R.normalize(); this.clear(next, R, this.legs, 6); this.clear(next, R, this.trunk, 0); fix() } else if (c.kind === 'hair') { this.push(next, this.skull, c.r); fix() }
      if (c.limit) { // never bend past the limit of the lock
        dl.copy(next).sub(pos).divideScalar(s.len); const k = dl.dot(dir), m = Math.cos(c.limit); if (k < m) { dl.addScaledVector(dir, -k).normalize().multiplyScalar(Math.sin(c.limit)).addScaledVector(dir, m); next.copy(pos).addScaledVector(dl, s.len) } }
      s.prev.copy(s.cur); s.cur.copy(next)
      dl.copy(next).sub(pos).normalize().applyQuaternion(pq.invert()); s.b.quaternion.setFromUnitVectors(s.dir, dl); s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix)
    }
  }
}
