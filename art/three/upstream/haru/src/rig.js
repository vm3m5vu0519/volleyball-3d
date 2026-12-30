import * as THREE from 'three'
import { Y, lerp, clamp, smooth } from './geo.js'
import { fingerPoint, FINGERS } from './hand.js'
export const JACKET = { n: 18, rows: [300, 326, 354, 382, 410, 438] }
// name, parent, x, row, z (left side is mirrored). half: follows its joint half-way, which keeps the bend round
const CORE = [['hips', null, 0, 378, 0], ['spine', 'hips', 0, 326, -2], ['spine2', 'spine', 0, 290, -3], ['chest', 'spine2', 0, 252, -4], ['chest2', 'chest', 0, 214, -6], ['neck', 'chest2', 0, 178, -9], ['neck2', 'neck', 0, 167, -8], ['head', 'neck2', 0, 156, -6], ['crown', 'head', 0, 88, -2],
  ['clavicleL', 'chest2', 13, 181, -3], ['shoulderL', 'clavicleL', 51, 192, -9], ['upperArmL', 'clavicleL', 51, 192, -9], ['upTwL', 'upperArmL', 74, 236, -12], ['elbowL', 'upperArmL', 98, 279, -15], ['lowerArmL', 'upperArmL', 98, 279, -15], ['foTw1L', 'lowerArmL', 113, 303, -11], ['foTw2L', 'lowerArmL', 130, 330, -6], ['handL', 'lowerArmL', 143, 351, -3],
  ['hipL', 'hips', 35, 398, 0], ['upperLegL', 'hips', 35, 398, 0], ['kneeL', 'upperLegL', 34, 531, -2], ['lowerLegL', 'upperLegL', 34, 531, -2], ['ankleL', 'lowerLegL', 36, 684, -11], ['footL', 'lowerLegL', 36, 684, -11], ['toeL', 'footL', 39.5, 739, 30]]
export const HALF = [['shoulder', 'upperArm'], ['elbow', 'lowerArm'], ['hip', 'upperLeg'], ['knee', 'lowerLeg'], ['ankle', 'foot']]
export function buildRig(shape) {
  const bones = [], index = {}, rest = {}, chains = []
  const add = (name, parent, p) => { if (index[name] !== undefined) throw Error('twice ' + name); const b = new THREE.Bone(); b.name = name; rest[name] = p; index[name] = bones.length; bones.push(b); const q = parent ? rest[parent] : [0, 0, 0]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (parent) bones[index[parent]].add(b); return b }
  const pair = (n, par, p) => { add(n, par, p); if (n.endsWith('L')) add(n.slice(0, -1) + 'R', par.endsWith('L') ? par.slice(0, -1) + 'R' : par, [-p[0], p[1], p[2]]) }
  for (const [n, par, x, r, z] of CORE) pair(n, par, [x, Y(r), z])
  FINGERS.forEach((F, i) => F.joints.forEach((s, j) => pair(`f${i}${'abc'[j]}L`, j ? `f${i}${'abc'[j - 1]}L` : 'handL', fingerPoint(F, s))))
  for (const [n, p] of shape.face) pair(n, 'head', p)
  const chain = (id, parent, pts, opt) => { const names = pts.slice(0, -1).map((_, i) => id + '_' + i), list = names.map((n, i) => add(n, i ? names[i - 1] : parent, pts[i])); chains.push({ list, tails: pts.slice(1).map((p, i) => new THREE.Vector3(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])), ...opt }) }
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
    // hair: every lock is one soft pendulum with a tip that lags behind its root. Swings per second, how fast it dies down, how far root, middle and tip may bend away from the head, and toward it
    this.locks = rig.chains.filter(c => c.limit).map(c => {
      const n = c.list[0].name, a = +(n.match(/\d+/) || [0])[0], h = Math.sin(a * 91.7 + n.length * 7.3), J = this.j.filter(s => s.c === c), m = J.length
      const [f, z, top, inn, len, wind] = n.startsWith('fringe') ? [2.5, .30, .62, .10, 30, .8] : n.startsWith('side') ? [1.95, .22, .74, .20, 46, 1] : n.startsWith('in') ? [2.0, .23, .74, .20, 45, .85] : n.startsWith('tress') ? [1.8, .20, .75, .16, 46, 1] : [2.6, .11, .95, .9, 34, 1.1]
      const near = n.startsWith('side') ? smooth(98, 135, a) * .7 + .3 : 1, mid = J.reduce((p, s) => p.add(v().fromArray(rig.rest[s.b.name])), v()).divideScalar(m).add(J[m - 1].dir.clone().multiplyScalar(J[m - 1].len)).sub(v().fromArray(rig.rest.head))
      return { c, J, m, w: 6.2832 * f * (1 + .05 * h), z, top: top * near, inn, len, wind, sag: c.kind === 'ahoge' ? .12 : 1.15, ph: h * 3 + a * .11, mid, th: J.map(v), vel: J.map(v), at: v(), av: v(), acc: v(), fresh: true, rest: J.map(s => s.dir.clone()), out: v().set(J[0].rx, 0, J[0].rz) } })
    this.legs = [['upperLegL', 'lowerLegL', 36], ['upperLegR', 'lowerLegR', 36]]; this.trunk = [['hips', 'spine', 62]]
    this.t = [v(), v(), v(), v(), v(), v()]; this.pq = q(); this.reset()
  }
  reset() { for (const s of this.j) s.b.quaternion.identity(); this.rig.root.updateWorldMatrix(true, true); for (const s of this.j) { s.cur.copy(s.dir).multiplyScalar(s.len).applyMatrix4(s.b.matrixWorld); s.prev.copy(s.cur) } for (const k of this.locks) { k.fresh = true; for (const x of [...k.th, ...k.vel, k.acc]) x.set(0, 0, 0) } }
  // the whole scene is moved, hair included
  move(m) { const e = new THREE.Matrix3().setFromMatrix4(m); for (const s of this.j) { s.cur.applyMatrix4(m); s.prev.applyMatrix4(m) } for (const k of this.locks) { k.at.applyMatrix4(m); for (const x of [...k.th, ...k.vel, k.av, k.acc]) x.applyMatrix3(e) } }
  // push outward along the direction the panel faces, so a fast limb can not tunnel through
  clear(p, R, list, gap) {
    const [a, b, d] = this.t; let out = 0
    for (const [x, y, rad] of list) { a.setFromMatrixPosition(this.rig.get(x).matrixWorld); b.setFromMatrixPosition(this.rig.get(y).matrixWorld)
      for (let i = 0; i <= 5; i++) { d.copy(p).addScaledVector(a, i / 5 - 1).addScaledVector(b, -i / 5); const alongR = d.x * R.x + d.z * R.z, lat = d.x * R.z - d.z * R.x, h = rad * rad - d.y * d.y * .8 - lat * lat * .5; if (h > 0) out = Math.max(out, Math.sqrt(h) - alongR + gap) } }
    if (out > 0) p.addScaledVector(R, out)
  }
  // the force on a lock is real gravity (as far as the head is tilted), its own inertia and the air; the root answers first, the tip follows it
  hair(dt, air, time) {
    const hd = this.rig.get('head').matrixWorld, [a, b, pos, f, up, out] = this.t, dir = this._d ||= v(), l = this._l2 ||= v(), hq = this.hq, pq = this.pq; hq.setFromRotationMatrix(hd); up.set(0, 1, 0).applyQuaternion(hq)
    for (const k of this.locks) {
      a.copy(k.mid).applyMatrix4(hd); if (k.fresh || a.distanceToSquared(k.at) > 1e4) { k.at.copy(a); k.av.set(0, 0, 0); k.acc.set(0, 0, 0); k.fresh = false }
      b.copy(a).sub(k.at).divideScalar(dt); k.acc.lerp(f.copy(b).sub(k.av).divideScalar(dt).clampLength(0, 24000), 1 - Math.exp(-dt * 40)); k.av.copy(b); k.at.copy(a)
      const g = 4003 * k.sag, ww = k.w * k.w, rel = l.copy(air).sub(b), sp = rel.length(); out.copy(k.out).applyQuaternion(hq); dir.copy(k.rest[k.m - 1]).applyQuaternion(hq)
      const gust = (70 + sp * .55) * k.wind; f.copy(k.acc).multiplyScalar(-.44).addScaledVector(up, g).addScaledVector(rel, 1.35 * k.wind); f.y -= g; f.x += gust * Math.sin(time * 2.3 + k.ph) + gust * .5 * Math.sin(time * 7.1 + k.ph * 2.3); f.z += gust * .8 * Math.sin(time * 3.1 + k.ph * 1.7)
      // pulled along the lock it only opens or closes: weightless in a jump it spreads, on landing it is pressed down
      const along = f.dot(dir); f.addScaledVector(dir, -along); if (k.c.kind === 'hair') f.addScaledVector(out, -.7 * clamp(along, -4000, 4000)); f.divideScalar(ww * k.len)
      for (let i = 0; i < k.m; i++) { const w = i ? k.w * 1.75 : k.w, z = i ? .42 : k.z, th = k.th[i], ve = k.vel[i], to = i ? k.th[i - 1] : f; ve.addScaledVector(b.copy(to).sub(th), w * w * dt).multiplyScalar(1 / (1 + 2 * z * w * dt)); th.addScaledVector(ve, dt); const n = th.length(); if (n > 1.5) th.multiplyScalar(1.5 / n) }
      for (let i = 0; i < k.m; i++) {
        const s = k.J[i], par = s.b.parent, share = (i + 1) / k.m; s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix); pos.setFromMatrixPosition(s.b.matrixWorld)
        dir.copy(k.rest[i]).applyQuaternion(hq); l.copy(k.th[i]).multiplyScalar(.12 + 1.0 * share); l.addScaledVector(dir, -l.dot(dir)); const n = l.length()
        if (n > 1e-5) { l.divideScalar(n); const t = l.dot(out), far = k.top * (.10 + .90 * share ** 1.4), top = t < 0 ? 1 / Math.sqrt((t / (k.inn * (.4 + .6 * share))) ** 2 + (1 - t * t) / far ** 2) : far, x = top * Math.tanh(n / top); dir.multiplyScalar(Math.cos(x)).addScaledVector(l, Math.sin(x)) }
        a.copy(pos).addScaledVector(dir, s.len); if (a.y < 3) { a.y = 3; dir.copy(a).sub(pos).normalize() } s.prev.copy(s.cur); s.cur.copy(pos).addScaledVector(dir, s.len)
        dir.applyQuaternion(pq.setFromRotationMatrix(par.matrixWorld).invert()); s.b.quaternion.setFromUnitVectors(s.dir, dir); s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix)
      }
    }
  }
  // air: velocity of the wind around her
  step(dt, wind = 0, time = 0, coat = true, air = this._z ||= v()) {
    const [, , , , pos, next] = this.t, pq = this.pq, dir = this._d ||= v(), dl = this._l ||= v(), R = this._r ||= v(); this.hq ||= q(); this.hair(dt, air, time); if (!coat) return
    for (const s of this.j) {
      const c = s.c; if (c.limit) continue
      const par = s.b.parent; s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix); pos.setFromMatrixPosition(s.b.matrixWorld); pq.setFromRotationMatrix(par.matrixWorld)
      dir.copy(s.dir).applyQuaternion(pq)
      next.copy(s.cur).addScaledVector(dl.copy(s.cur).sub(s.prev), 1 - c.drag).addScaledVector(dir, c.stiff * s.len * dt * .28)
      next.y -= c.grav * s.len * dt * .28; next.x += wind * Math.sin(time * 1.7 + s.i * .7 + pos.x * .02) * s.len * dt * .8
      const fix = () => { dl.copy(next).sub(pos); next.copy(pos).addScaledVector(dl, s.len / (dl.length() || 1)) }; fix()
      if (c.kind === 'jacket') { R.set(s.rx, 0, s.rz).transformDirection(this.rig.get('spine').matrixWorld); R.y = 0; R.normalize(); this.clear(next, R, this.legs, 6); this.clear(next, R, this.trunk, 0); fix() }
      s.prev.copy(s.cur); s.cur.copy(next)
      dl.copy(next).sub(pos).normalize().applyQuaternion(pq.invert()); s.b.quaternion.setFromUnitVectors(s.dir, dl); s.b.updateMatrix(); s.b.matrixWorld.multiplyMatrices(par.matrixWorld, s.b.matrix)
    }
  }
}
