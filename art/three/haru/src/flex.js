import * as THREE from 'three'
import { clamp, smooth } from './geo.js'
// Give in the upper body. The clips say where the chest, head and hands should be; this adds what a real body does on top:
// the spine bends late and overshoots, the shoulders sink and bounce, loose arms and hands trail behind, and she breathes.
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), D = 1 / 120
const a = V(), b = V(), c = V(), d = V(), q = Q(), r = Q()
const turn = (now, was, out) => { r.copy(was).invert().premultiply(now); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); return out.set(r.x, r.y, r.z).multiplyScalar(2) }
const spring = (x, v, w, z, f, dt, top) => { v.addScaledVector(x, -w * w * dt).multiplyScalar(1 / (1 + 2 * z * w * dt)).addScaledVector(f, dt); x.addScaledVector(v, dt); const l = x.length(); if (l > top) { x.multiplyScalar(top / l); v.multiplyScalar(.6) } }
export class Flex {
  constructor() { this.low = V(); this.lowV = V(); this.up = V(); this.upV = V(); this.head = V(); this.headV = V(); this.sh = V(); this.shV = V(); this.arm = { L: [V(), V()], R: [V(), V()] }; this.free = { L: 0, R: 0 }; this.hand = { L: V(), R: V() }; this.last = null; this.effort = 0; this.br = 0; this.acc = V(); this.spin = V(); this.amount = 1 }
  reset() { this.last = null; for (const x of [this.low, this.lowV, this.up, this.upV, this.head, this.headV, this.sh, this.shV, this.acc, this.spin, ...this.arm.L, ...this.arm.R, this.hand.L, this.hand.R]) x.set(0, 0, 0) }
  // p: the pose in the world, run: true where the floor stands still and she moves
  update(dt, p, run) {
    if (dt <= 0) return
    const hp = a.set(...p.hp), hq = new THREE.Quaternion(...p.hq), cq = new THREE.Quaternion(...p.cq), L = this.last, yaw = Math.atan2(2 * (hq.w * hq.y + hq.x * hq.z), 1 - 2 * (hq.y * hq.y + hq.x * hq.x))
    const w = { L: V().set(...p.L.w), R: V().set(...p.R.w) }; if (!L || hp.distanceTo(L.hp) > 90) { this.reset(); this.last = { hp: hp.clone(), hv: V(), hq, cq: cq.clone(), cs: V(), w, wv: { L: V(), R: V() } }; return }
    const hv = hp.clone().sub(L.hp).divideScalar(dt); if (!run) hv.z += p.speed; const cs = turn(cq, L.cq, V()).divideScalar(dt), soft = 1 - Math.exp(-dt * 45)
    this.acc.lerp(b.copy(hv).sub(L.hv).divideScalar(dt).clampLength(0, 16000), soft); this.spin.lerp(b.copy(cs).sub(L.cs).divideScalar(dt).clampLength(0, 420), soft)
    // lying down there is nothing left to swing freely
    const up = smooth(95, 210, p.hp[1]), amt = this.amount * (.25 + .75 * up), side = b.set(Math.cos(yaw), 0, -Math.sin(yaw)).clone(), fwd = c.set(Math.sin(yaw), 0, Math.cos(yaw)).clone(), A = this.acc, f = d
    this.effort += ((Math.min(1, Math.abs(p.speed) / 1100 + Math.max(0, p.hp[1] - 400) / 160)) - this.effort) * (1 - Math.exp(-dt * (p.speed > 300 ? .5 : .12))); this.br += dt * 6.2832 * (.27 + .5 * this.effort)
    // pitch: folds when the feet push up under her, stays behind when she speeds up; roll: leans out of sideways pushes
    const pitch = A.y * .0044 - A.dot(fwd) * .0030, roll = A.dot(side) * .0030
    for (let left = dt; left > 1e-6; left -= D) { const h = Math.min(D, left)
      f.copy(this.spin).multiplyScalar(-.42).addScaledVector(side, pitch * .8).addScaledVector(fwd, roll); spring(this.low, this.lowV, 14, .30, f, h, .22)
      f.copy(this.spin).multiplyScalar(-.55).addScaledVector(side, pitch).addScaledVector(fwd, roll * 1.2).addScaledVector(this.low, -40); spring(this.up, this.upV, 17, .26, f, h, .24)
      f.copy(this.spin).multiplyScalar(-.55).addScaledVector(side, pitch * .7).addScaledVector(this.upV, -4); spring(this.head, this.headV, 14, .36, f, h, .26)
      f.set(A.dot(fwd) * -.0022 - this.spin.y * .10, -A.y * .0046, this.spin.y * .10); spring(this.sh, this.shV, 19, .24, f, h, .20)
    }
    const dv = this.wv ||= { L: V(), R: V() };
    for (const s of ['L', 'R']) {
      const g = p[s], B = p.ball, near = B.s > .25 ? smooth(150, 85, Math.hypot(g.w[0] + g.d[0] * 38 - B.p[0], g.w[1] + g.d[1] * 38 - B.p[1], g.w[2] + g.d[2] * 38 - B.p[2])) : 0, floor = smooth(70, 24, g.w[1]), other = smooth(52, 30, w.L.distanceTo(w.R)), hip = Math.hypot(...V().copy(w[s]).sub(hp).applyQuaternion(q.copy(hq).invert()).sub(b.set(s === 'L' ? 100 : -78, 62, 30)).toArray()) < 38 ? 1 : 0
      const free = (1 - Math.max(near, floor, other)) * (1 - .8 * hip); this.free[s] += (free - this.free[s]) * (1 - Math.exp(-dt * (free < this.free[s] ? 30 : 7)))
      const wv = w[s].clone().sub(L.w[s]).divideScalar(dt); if (!run) wv.z += p.speed; const [x, xv] = this.arm[s]
      f.copy(wv).sub(L.wv[s]).divideScalar(dt).clampLength(0, 20000).multiplyScalar(-.16).addScaledVector(A, -.35); for (let left = dt; left > 1e-6; left -= D) spring(x, xv, 16, .30, f, Math.min(D, left), 26)
      // the hand trails the wrist
      const rel = b.copy(wv).sub(hv); this.hand[s].lerp(rel.multiplyScalar(-.00052).clampLength(0, .62), 1 - Math.exp(-dt * 16)); L.wv[s].copy(wv)
    }
    Object.assign(L, { hp: hp.clone(), hv, hq, cq: cq.clone(), cs, w })
    // ---- put it into the pose
    const breath = Math.sin(this.br), deep = .016 + .030 * this.effort, tilt = (o, n, k) => { a.copy(o).multiplyScalar(k * amt); const l = a.length(); if (l > 1e-5) n.premultiply(q.setFromAxisAngle(a.divideScalar(l), l)) }
    tilt(this.low, cq, .45); tilt(this.up, cq, .75); cq.premultiply(q.setFromAxisAngle(side, -breath * deep * up)); p.cq = cq.toArray()
    const n = new THREE.Quaternion(...p.nq); tilt(this.low, n, .25); tilt(this.up, n, .45); tilt(this.head, n, .75); n.premultiply(q.setFromAxisAngle(side, breath * deep * .35 * up)); p.nq = n.toArray()
    p.shrug = [clamp(this.sh.y * amt + breath * (.018 + .035 * this.effort), -.22, .22), clamp(this.sh.x * amt, -.2, .2), clamp(this.sh.z * amt, -.2, .2)]
    p.bend = [a.copy(this.low).multiplyScalar(.5 * amt).toArray(), a.copy(this.up).multiplyScalar(.5 * amt).toArray()]
    for (const s of ['L', 'R']) { const g = p[s], k = this.free[s] * amt, [x] = this.arm[s]; p[s] = { ...g, w: g.w.map((o, i) => o + x.getComponent(i) * k), e: g.e.map((o, i) => o + x.getComponent(i) * .012 * k), d: b.set(...g.d).addScaledVector(this.hand[s], k).normalize().toArray(), curl: clamp(g.curl + .10 * k * Math.sin(this.br * .5 + (s === 'L' ? 0 : 2)) * .5, 0, 1.6) } }
  }
}
