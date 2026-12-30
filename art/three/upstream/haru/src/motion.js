import * as THREE from 'three'
import { lerp, clamp, smooth } from './geo.js'
import { HALF } from './rig.js'
import SHOW, { W } from './clips.js'
import MOVES from './moves.js'
import DIVES from './dives.js'
import FILM from './film.js'
const DATA = { ...SHOW, ...MOVES, ...DIVES, ...FILM }
// Motion is baked offline: walk, run and jump from motion capture, volleyball skills from filmed players.
// Each frame holds world targets (pelvis, chest, head, wrists, balls of the feet); this file turns them into bone rotations.
const { PI, max } = Math, T = PI * 2, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), SIDES = [['L', 1], ['R', -1]]
// serve, dig and set each come in four filmed versions; the spike in one arranged and three filmed ones; the block in three directions, seen from herself
const FOUR = { M1: '男 1', M2: '男 2', F1: '女 1', F2: '女 2' }; export const SKILLS = { toss: '托球', dig: '墊球', serve: '發球', spike: '扣球', block: '攔網' }, FORMS = { toss: FOUR, dig: FOUR, serve: FOUR, spike: { '': '原版', A: '強攻', B: '沙灘', C: '後排' }, block: { C: '中間', L: '偏左', R: '偏右' } }
const KINDS = Object.fromEntries(Object.entries(SKILLS).flatMap(([k, n]) => Object.entries(FORMS[k]).map(([f, m]) => [k + f, n + ' ' + m])))
const NAMES = { pose: '招牌姿勢', idle: '站立', walk: '走路', run: '跑步', spin: '指尖轉球', ...KINDS, dive: '雙手魚躍', roll: '魚躍滾翻', pancake: '單手貼地', cheer: '歡呼' }, BARE = ['run', ...Object.keys(KINDS), 'dive', 'roll', 'pancake', 'cheer'], EX = ['smile', 'joy', 'round', 'frown', 'browUp', 'sly', 'open', 'lookX', 'lookY']
const unpack = c => { const b = atob(c.d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const a = new Int16Array(u.buffer); for (let i = W; i < a.length; i++) a[i] += a[i - W]; return a }
const nq = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l) }
function sampler(key) {
  const c = DATA[key]; let a = null; const f = new Float32Array(W)
  return t => {
    a ||= unpack(c); let x = t * c.fps, i, j, wrap = 0; if (c.loop) { wrap = Math.floor(x / c.n); x -= wrap * c.n; i = Math.floor(x); j = (i + 1) % c.n } else { x = clamp(x, 0, c.n - 1); i = Math.min(c.n - 2, Math.floor(x)); j = i + 1 } const k = x - i
    for (let n = 0; n < W; n++) f[n] = lerp(a[i * W + n], a[j * W + n], k)
    // quaternions that change sign over the seam of a loop
    if (j < i) for (const o of [3, 7, 11, 30, 55]) { let d = 0; for (let n = 0; n < 4; n++) d += a[i * W + o + n] * a[j * W + o + n]; if (d < 0) for (let n = 0; n < 4; n++) f[o + n] = lerp(a[i * W + o + n], -a[j * W + o + n], k) }
    let o = 0; const g = (n, s) => { const r = []; for (let m = 0; m < n; m++) r.push(f[o++] / s); return r }, p = { hp: g(3, 20), hq: nq(g(4, 3e4)), cq: nq(g(4, 3e4)), nq: nq(g(4, 3e4)) }
    for (const s of 'LR') p[s] = { w: g(3, 20), e: g(3, 1e4), d: g(3, 1e4), n: g(3, 1e4), b: g(3, 20), fq: nq(g(4, 3e4)), k: g(3, 1e4), curl: g(1, 1e4)[0], fan: g(1, 1e4)[0], pt: g(1, 1e4)[0] }
    p.ball = { p: g(3, 16), s: g(1, 1e4)[0], spin: g(1, 400)[0] }; p.expr = {}; for (const e of EX) p.expr[e] = g(1, 1e4)[0]
    p.speed = ((j < i ? c.tr[j] + c.trl : c.tr[j]) - c.tr[i]) * c.fps; p.jacket = BARE.includes(key) ? 0 : 1; p.cam = c.cam; return p
  }
}
export const MOTIONS = Object.fromEntries(Object.keys(NAMES).filter(k => DATA[k]).map(k => [k, { name: NAMES[k], dur: k === 'walk' || k === 'run' ? 4 : DATA[k].n / DATA[k].fps, loop: !!DATA[k].loop, pose: sampler(k) }]))
// clips of the keyboard mode: free stance, walk and run without the ball, standing jump, running leap
export const CLIPS = Object.fromEntries(Object.keys(DATA).map(k => [k, { dur: DATA[k].n / DATA[k].fps, loop: !!DATA[k].loop, pose: sampler(k) }]))
const mv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), mq = (a, b, k) => { const s = a.reduce((d, v, i) => d + v * b[i], 0) < 0 ? -1 : 1; return nq(a.map((v, i) => lerp(v, b[i] * s, k))) }
export function mix(a, b, k) {
  const o = { hp: mv(a.hp, b.hp, k), hq: mq(a.hq, b.hq, k), cq: mq(a.cq, b.cq, k), nq: mq(a.nq, b.nq, k), expr: {}, speed: lerp(a.speed, b.speed, k), jacket: k > .5 ? b.jacket : a.jacket, cam: b.cam }
  for (const [s] of SIDES) { const x = a[s], y = b[s], r = {}
    for (const n of ['e', 'd', 'n', 'k']) r[n] = mv(x[n], y[n], k); r.w = mv(x.w, y.w, k).map((v, i) => v); for (const n of ['curl', 'fan', 'pt']) r[n] = lerp(x[n], y[n], k)
    // the feet step over one after the other instead of sliding
    const far = Math.hypot(x.b[0] - y.b[0], x.b[2] - y.b[2]), still = Math.abs(a.speed) + Math.abs(b.speed) < 30, q = still ? (s === 'L' ? smooth(.02, .52, k) : smooth(.48, .98, k)) : k; r.b = mv(x.b, y.b, q); r.b[1] += Math.sin(q * PI) * Math.min(30, far * .4); r.fq = mq(x.fq, y.fq, q); o[s] = r }
  const x = a.ball, y = b.ball, q = x.s < .05 ? 1 : y.s < .05 ? 0 : k; o.ball = { p: mv(x.p, y.p, q), spin: lerp(x.spin, y.spin, q), s: lerp(x.s, y.s, k) }
  for (const e of EX) o.expr[e] = lerp(a.expr[e], b.expr[e], k); return o
}
// stand a pose somewhere else on the floor: turned by yaw about the vertical axis, then moved
export function place(p, x, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw), hs = Math.sin(yaw / 2), hc = Math.cos(yaw / 2), dir = a => [a[0] * c + a[2] * s, a[1], a[2] * c - a[0] * s], at = a => { const d = dir(a); d[0] += x; d[2] += z; return d }, rot = q => [hc * q[0] + hs * q[2], hc * q[1] + hs * q[3], hc * q[2] - hs * q[0], hc * q[3] - hs * q[1]]
  const o = { ...p, hp: at(p.hp), hq: rot(p.hq), cq: rot(p.cq), nq: rot(p.nq), ball: { ...p.ball, p: at(p.ball.p) } }
  for (const [n] of SIDES) { const g = p[n]; o[n] = { ...g, w: at(g.w), b: at(g.b), e: dir(g.e), d: dir(g.d), n: dir(g.n), k: dir(g.k), fq: rot(g.fq) } } return o
}
const [A, B, C, D, E, P, X, Z, ru, rl, tmp] = Array.from({ length: 11 }, V), [qa, qb, qc, qd, H, K, N] = Array.from({ length: 7 }, Q), ONE = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4()
// two-bone limb: rotates `up` and `lo` so the end of `lo` reaches `goal`, bending toward `pole`; leaves the world rotation of `lo` in qa
function limb(up, lo, end, goal, pole, mem, most) {
  up.updateWorldMatrix(true, false); A.setFromMatrixPosition(up.matrixWorld); ru.copy(lo.position); rl.copy(end.position); const a = ru.length(), b = rl.length(); ru.normalize(); rl.normalize()
  D.copy(goal).sub(A); const d = clamp(D.length(), Math.abs(a - b) + 2, (a + b) * .998); D.normalize(); P.copy(pole).addScaledVector(D, -P.dot(D)).normalize();
  // an elbow may swing round quickly but never flips over from one frame to the next
  if (mem) { if (most) { C.copy(mem).addScaledVector(D, -mem.dot(D)); if (C.lengthSq() > .04) { C.normalize(); const an = Math.atan2(E.crossVectors(C, P).dot(D), C.dot(P)); if (Math.abs(an) > most) P.copy(C).applyAxisAngle(D, Math.sign(an) * most) } } mem.copy(P) } const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(max(0, a * a - x * x))
  E.copy(A).addScaledVector(D, x).addScaledVector(P, y); C.copy(A).addScaledVector(D, d)
  qa.setFromRotationMatrix(up.parent.matrixWorld); X.copy(E).sub(A).normalize().applyQuaternion(qb.copy(qa).invert()); up.quaternion.setFromUnitVectors(ru, X); qa.multiply(up.quaternion)
  X.copy(C).sub(E).normalize().applyQuaternion(qb.copy(qa).invert()); lo.quaternion.setFromUnitVectors(rl, X); qa.multiply(lo.quaternion)
}
const HEELS = [[0, -62, -26], [2, -62, 14]], TOES = [[0, -7, 4], [1, -7, 32]]
const basis = (m, d, n) => { X.set(...d).normalize(); Z.set(...n); Z.addScaledVector(X, -Z.dot(X)).normalize(); P.crossVectors(Z, X); return m.makeBasis(X, P, Z) }
// joints between the main ones: they spread each bend and twist so nothing folds at a single point
function helpers(rig) {
  for (const [s] of SIDES) {
    for (const [h, j] of HALF) rig.get(h + s).quaternion.identity().slerp(rig.get(j + s).quaternion, .5)
    const hd = rig.get('hand' + s), q = hd.quaternion; rl.copy(hd.position).normalize(); let ang = 2 * Math.atan2(q.x * rl.x + q.y * rl.y + q.z * rl.z, q.w); if (ang > PI) ang -= T; if (ang < -PI) ang += T
    rig.get('foTw1' + s).quaternion.setFromAxisAngle(rl, ang * .33); rig.get('foTw2' + s).quaternion.setFromAxisAngle(rl, ang * .72)
    const up = rig.get('upperArm' + s), u = up.quaternion; ru.copy(rig.get('lowerArm' + s).position).normalize(); ang = 2 * Math.atan2(u.x * ru.x + u.y * ru.y + u.z * ru.z, u.w); if (ang > PI) ang -= T; if (ang < -PI) ang += T; rig.get('upTw' + s).quaternion.setFromAxisAngle(ru, -ang * .25)
  }
}
// an extra S-curve: the waist gives one way and the upper chest the other, so the back is never one straight board
const curve = (rig, [lo, up], base) => { for (const [n, a, k] of [['spine', lo, 1], ['spine2', lo, .4], ['chest', up, -.5], ['chest2', up, -.9]]) { X.set(...a).multiplyScalar(k * .8).applyQuaternion(qb.copy(base).invert()); const l = X.length(); if (l > 1e-5) rig.get(n).quaternion.premultiply(qc.setFromAxisAngle(X.divideScalar(l), l)) } }
const spread = (rig, rel, list) => { for (const [n, k] of list) rig.get(n).quaternion.copy(ONE).slerp(rel, k) }
export function apply(rig, p, v, ball) {
  const root = rig.root; root.position.set(...p.hp); H.set(...p.hq); K.set(...p.cq); N.set(...p.nq); root.quaternion.copy(H)
  // the bend between pelvis, chest and head is shared out along the spine and the neck
  spread(rig, qb.copy(H).invert().multiply(K), [['spine', .25], ['spine2', .30], ['chest', .25], ['chest2', .20]]); if (p.bend) curve(rig, p.bend, H); spread(rig, qb.copy(K).invert().multiply(N), [['neck', .30], ['neck2', .25], ['head', .45]])
  root.updateWorldMatrix(true, false); for (const n of ['spine', 'spine2', 'chest', 'chest2']) rig.get(n).updateWorldMatrix(false, false)
  for (const [s, m] of SIDES) {
    const g = p[s], F = rig.get('foot' + s), toe = rig.get('toe' + s), hd = rig.get('hand' + s)
    // leg: from the ball of the foot back to the ankle, then up to the hip
    qc.set(...g.fq); let low = 0; { const pitch = Math.asin(clamp(-v.set(0, 0, 1).applyQuaternion(qc).y, -1, 1)); toe.rotation.set(-clamp(pitch, 0, 1) * (1 - .75 * clamp((g.b[1] - 9) / 14)), 0, 0)
      for (const q of HEELS) low = Math.min(low, v.set(...q).sub(toe.position).applyQuaternion(qc).y + g.b[1]); for (const q of TOES) low = Math.min(low, v.set(...q).applyQuaternion(toe.quaternion).applyQuaternion(qc).y + g.b[1]) }
    B.copy(toe.position).applyQuaternion(qc); C.set(...g.b).sub(B); C.y -= low; limb(rig.get('upperLeg' + s), rig.get('lowerLeg' + s), F, tmp.copy(C), v.set(...g.k)); F.quaternion.copy(qa).invert().multiply(qc)
    // collarbone rises with the arm
    const cl = rig.get('clavicle' + s), sh = rig.rest['upperArm' + s], c2 = rig.get('chest2'), r2 = rig.rest.chest2; A.set(sh[0] - r2[0], sh[1] - r2[1], sh[2] - r2[2]).applyMatrix4(c2.matrixWorld); D.set(...g.w).sub(A).normalize().applyQuaternion(qb.setFromRotationMatrix(c2.matrixWorld).invert())
    cl.rotation.set(0, -m * .24 * clamp(D.z, -.7, 1), m * .34 * clamp((D.y + .25) / 1.2), 'YZX'); if (p.shrug) { cl.rotation.z += m * p.shrug[0]; cl.rotation.y -= m * p.shrug[1] + p.shrug[2] } limb(rig.get('upperArm' + s), rig.get('lowerArm' + s), hd, tmp.set(...g.w), v.set(...g.e), (rig.elbow ||= { L: V(), R: V() })[s], p.dt ? p.dt * 17 : 0)
    basis(m1, [.553 * m, -.828, .09], [-.832 * m, -.555, 0]); basis(m2, g.d, g.n); m2.multiply(m1.invert()); qd.setFromRotationMatrix(m2); hd.quaternion.copy(qa).invert().multiply(qd)
    // fingers: curl, spread, and a straight index finger when she points or spins the ball
    const fan = g.fan; for (let i = 0; i < 4; i++) { const c = i ? lerp(g.curl, 1.25, g.pt) : lerp(g.curl, .02, g.pt); rig.get(`f${i}a${s}`).rotation.set((1.5 - i) * -(.03 + .13 * fan), 0, -m * (c * (.80 + .13 * i) + .035 * i * (1 - fan))); rig.get(`f${i}b${s}`).rotation.z = -m * (c * (.95 + .08 * i) + .03 * i * (1 - fan)); rig.get(`f${i}c${s}`).rotation.z = -m * (c * .62 + .05 * (1 - fan)) }
    rig.get('f4a' + s).rotation.set(-.10 * fan, 0, 0); rig.get('f4b' + s).rotation.z = -m * (.12 * (1 - fan) + .5 * g.pt); rig.get('f4c' + s).rotation.z = -m * (.10 * (1 - fan) + .4 * g.pt)
  }
  helpers(rig); root.updateWorldMatrix(true, true)
  ball.visible = p.ball.s > .02; ball.position.set(...p.ball.p); ball.scale.setScalar(max(.001, p.ball.s)); ball.rotation.set(.35 + (p.ball.spin < 0 ? -p.ball.spin : 0), p.ball.spin > 0 ? p.ball.spin : .5, .25); ball.updateWorldMatrix(true, true)
}
