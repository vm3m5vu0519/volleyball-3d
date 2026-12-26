import { CLIPS, mix, place } from './motion.js'
import { clamp, lerp, smooth } from './geo.js'
import { R as BALL } from './ball.js'
// Keyboard mode. She walks and runs over the floor herself: every clip knows how far its feet travel, and that distance moves her.
const M = 408, G = 9.81 * M, WALK = 534, RUN = 1056 // units per metre, gravity, measured ground speed of the two gaits
export const COURT = { w: 9 * M, l: 18 * M, z: 4.5 * M }, EDGE = 1.4 * M // she starts in the middle of the back half
// go: moving away is allowed from here on; out: the skill is over; at: first frame used; hold: goes on while the key is down
const ACTS = {
  dig: { fade: .3, go: .25, out: 3.55, hold: true }, toss: { fade: .3, go: .25, out: 3.3, hold: true }, spike: { fade: .22, go: 2.24, out: 2.52, loose: 1.55 }, serve: { fade: .3, go: 2.2, out: 2.5, loose: 1.86 },
  spin: { fade: .35, go: .3, out: 5.3 }, cheer: { fade: .2, at: .15, go: 1.45, out: 2.25 }, pose: { fade: .45, go: .25, out: 1e9 }, jump: { fade: .16, at: .2, go: 1.32, out: 1.55 }, leap: { fade: .14, go: .92, out: 1.25 }
}
const turn = a => Math.atan2(Math.sin(a), Math.cos(a))
export class Drive {
  constructor() { this.on = false; this.home() }
  home() { this.x = this.z = this.yaw = this.v = this.phase = this.time = 0; this.act = this.prev = this.next = this.loose = this.last = this.shot = null; this.fade = 1; this.len = .3 }
  enter(from) { this.home(); this.on = true; this.prev = { f: from }; this.fade = 0; this.len = .4 }
  do(name) { if (this.act && this.act.t < ACTS[this.act.n].go) this.next = name; else this.begin(name) }
  begin(name) {
    this.next = null; let at = ACTS[name]?.at || 0
    // on the move she takes off from whichever foot comes down next
    if (name === 'jump' && this.v > 330 && !this.act) { name = 'leap'; const p = this.phase % 1; at = p > .5 && p < .8 ? 0 : p < .3 ? .27 : p < .5 ? 0 : .2 }
    this.swap({ n: name, t: at }, ACTS[name].fade)
  }
  swap(a, len) { this.prev = this.act || { loco: 1 }; this.act = a; this.fade = 0; this.len = len }
  stride(dt) { const v = this.v, k = clamp((v - WALK) / (RUN - WALK)); this.phase += lerp(.9775, 1.3115, k) * dt }
  loco() {
    const v = this.v, st = CLIPS.stand.pose(this.time); if (v < 4) return st
    const w = CLIPS.stride.pose(this.phase * CLIPS.stride.dur), a = v < WALK ? mix(st, w, v / WALK) : mix(w, CLIPS.run.pose(this.phase * CLIPS.run.dur), clamp((v - WALK) / (RUN - WALK))); a.speed = v; return a
  }
  pose(s) { return s.f ? s.f() : s.loco ? this.loco() : CLIPS[s.n].pose(Math.min(s.t, CLIPS[s.n].loop ? 1e9 : CLIPS[s.n].dur - .001)) }
  // want: { x, z } wished direction on the floor (length 0 or 1), run, held(name)
  update(dt, want) {
    this.time += dt; const moving = want.x || want.z, A = this.act && ACTS[this.act.n]
    if (A) {
      this.act.t += dt; const t = this.act.t, keep = A.hold && want.held(this.act.n) && !moving
      if (t >= A.go && this.next) this.begin(this.next)
      else if (t >= A.go && moving || t >= A.out && !keep) { const fast = this.act.n === 'leap' && moving; this.v = fast ? RUN * .85 : 0; if (fast) this.phase = .02; this.swap(null, fast ? .22 : moving ? .28 : .42) }
    }
    if (this.prev?.t !== undefined) this.prev.t += dt
    // speed and heading follow the keys; she slows down for a sharp turn
    let goal = 0; if (!this.act && moving) { const d = turn(Math.atan2(want.x, want.z) - this.yaw); this.yaw += d * (1 - Math.exp(-dt * 9)); goal = (want.run ? RUN : WALK) * Math.max(.15, Math.cos(Math.min(1.5, Math.abs(d)))) * (this.wall ? 0 : 1) }
    this.v += clamp(goal - this.v, -2400 * dt, 1500 * dt); if (!goal && this.v < 4) this.v = 0; if (goal && this.v < 30) this.phase = .02; this.stride(dt)
    this.fade = Math.min(1, this.fade + dt / this.len); if (this.fade >= 1) this.prev = null
    let p = this.pose(this.act || { loco: 1 }); const own = this.act ? p.ball.s : 0; if (this.prev) p = mix(this.pose(this.prev), p, smooth(0, 1, this.fade))
    // root motion, kept inside the free zone around the court
    const nx = this.x + Math.sin(this.yaw) * p.speed * dt, nz = this.z + Math.cos(this.yaw) * p.speed * dt, X = COURT.w / 2 + EDGE, Z0 = COURT.z - COURT.l / 2 - EDGE, Z1 = COURT.z + COURT.l / 2 + EDGE, ox = this.x, oz = this.z
    this.x = clamp(nx, -X, X); this.z = clamp(nz, Z0, Z1); this.wall = moving && (this.x !== nx || this.z !== nz) && Math.hypot(this.x - ox, this.z - oz) < .35 * Math.abs(p.speed) * dt
    this.local = { ...p, jacket: 0 }; p = { ...place(p, this.x, this.z, this.yaw), jacket: 0 }
    this.fly(dt, p, own); return p
  }
  // after a serve or a spike, or when she walks off in the middle of a rally, the ball is on its own: gravity, bounces, then it is gone
  fly(dt, p, own) {
    const A = this.act && ACTS[this.act.n], b = p.ball
    if (A?.loose && this.act.t >= A.loose && this.shot !== this.act) { const f = CLIPS[this.act.n], at = t => place(f.pose(t), this.x, this.z, this.yaw).ball.p, a = at(A.loose), c = at(A.loose + .05); this.shot = this.act; this.loose = { p: [...b.p], v: a.map((n, i) => (c[i] - n) / .05), t: 0, spin: b.spin } }
    else if (this.loose && this.act !== this.shot && own > .6) this.loose = null
    const last = this.last; this.last = { p: b.p, v: last && dt ? b.p.map((n, i) => (n - last.p[i]) / dt) : [0, 0, 0], s: own }
    if (!this.loose && last && last.s > .9 && !own) this.loose = { p: [...last.p], v: last.v.map(n => clamp(n, -1500, 1500)), t: .6, spin: b.spin }
    const L = this.loose; if (!L) return
    L.t += dt; L.v[1] -= G * dt; L.p = L.p.map((n, i) => n + L.v[i] * dt); if (L.p[1] < BALL) { L.p[1] = BALL; L.v[1] = Math.abs(L.v[1]) * .66; if (L.v[1] < 160) L.v[1] = 0; L.v[0] *= .74; L.v[2] *= .74 }
    L.spin -= Math.hypot(L.v[0], L.v[2]) * dt / BALL * .5; p.ball = { p: L.p, spin: L.spin, s: 1 - smooth(2.6, 3.1, L.t) }; if (L.t > 3.1) this.loose = null
  }
}
