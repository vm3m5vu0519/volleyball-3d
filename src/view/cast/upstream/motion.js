// 同事 2026-12-29 編輯器的內容，由 tools/chara/three/sync_upstream.mjs 原樣搬來（只包一層函式），不要手改
export function castLib(THREE, { W, HIT, DATA }) {
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const HALF = [['shoulder', 'upperArm'], ['elbow', 'lowerArm'], ['hip', 'upperLeg'], ['knee', 'lowerLeg'], ['ankle', 'foot']]
// The new way of moving. Every joint has its own turn (collarbone and shoulder blade, the upper arm about its own length, forearm, wrist, lower and upper back, toes),
// solved beforehand for a body of real weights. This file only puts the joints in place, sets the feet on the floor and keeps the arms out of the trunk of figures of other proportions.
const { PI } = Math, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), SIDES = [['L', 1], ['R', -1]], EX = ['smile', 'joy', 'round', 'frown', 'browUp', 'sly', 'open', 'lookX', 'lookY'], HIP0 = 387.7
const unpack = c => { const b = atob(c.d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const a = new Int16Array(u.buffer); for (let i = W; i < a.length; i++) a[i] += a[i - W]; return a }
const nq = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l) }
function sampler(key) {
  const c = DATA[key]; let a = null
  return t => {
    a ||= unpack(c); let x = t * c.fps, i, j; if (c.loop) { x -= Math.floor(x / c.n) * c.n; i = Math.min(c.n - 1, Math.floor(x)); j = (i + 1) % c.n } else { x = clamp(x, 0, c.n - 1); i = Math.min(c.n - 2, Math.floor(x)); j = i + 1 } const k = x - i
    // between the frames the joints run on smoothly through four of them, not along straight lines
    const h = c.loop ? (i + c.n - 1) % c.n : Math.max(0, i - 1), l = c.loop ? (j + 1) % c.n : Math.min(c.n - 1, j + 1), k2 = k * k, k3 = k2 * k, c0 = -.5 * k3 + k2 - .5 * k, c1 = 1.5 * k3 - 2.5 * k2 + 1, c2 = -1.5 * k3 + 2 * k2 + .5 * k, c3 = .5 * k3 - .5 * k2
    let o = 0; const g = (n, s) => { const r = []; for (let m = 0; m < n; m++, o++) r.push((a[h * W + o] * c0 + a[i * W + o] * c1 + a[j * W + o] * c2 + a[l * W + o] * c3) / s); return r }
    const gq = () => { const r = [0, 0, 0, 0]; for (const [f, w] of [[i, c1], [h, c0], [j, c2], [l, c3]]) { let d = 0; for (let m = 0; m < 4; m++) d += a[i * W + o + m] * a[f * W + o + m]; for (let m = 0; m < 4; m++) r[m] += a[f * W + o + m] * (d < 0 ? -w : w) } o += 4; return nq(r) }
    const p = { hp: g(3, 20), hq: gq(), cq: gq(), nq: gq() }; for (const s of 'LR') p[s] = { w: g(3, 20), e: g(3, 1e4), d: g(3, 1e4), n: g(3, 1e4), b: g(3, 20), fq: gq(), k: g(3, 1e4), curl: g(1, 1e4)[0], fan: g(1, 1e4)[0], pt: g(1, 1e4)[0] }
    p.ball = { p: g(3, 16), s: clamp(g(1, 1e4)[0]), spin: g(1, 400)[0] }; p.expr = {}; for (const e of EX) p.expr[e] = g(1, 1e4)[0]
    p.lq = gq(); for (const s of 'LR') { const q = p[s]; q.cl = g(2, 1e4); q.uq = gq(); q.el = g(4, 1e4); q.to = g(1, 1e4)[0] }
    p.speed = ((c.loop && j < i ? c.tr[j] + c.trl : c.tr[j]) - c.tr[i]) * c.fps; p.cam = c.cam; return p
  }
}
const CLIPS = Object.fromEntries(Object.keys(DATA).map(k => [k, { dur: DATA[k].n / DATA[k].fps, loop: !!DATA[k].loop, pose: sampler(k) }]))
const mv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), qa_ = Q(), qb_ = Q(), mq = (a, b, k) => qa_.set(...a).slerp(qb_.set(...b), k).toArray()
function mix(a, b, k) {
  const o = { hp: mv(a.hp, b.hp, k), hq: mq(a.hq, b.hq, k), cq: mq(a.cq, b.cq, k), nq: mq(a.nq, b.nq, k), lq: mq(a.lq, b.lq, k), expr: {}, speed: lerp(a.speed, b.speed, k), cam: b.cam }
  for (const [s] of SIDES) { const x = a[s], y = b[s], r = {}; for (const n of ['w', 'e', 'd', 'n', 'k', 'cl', 'el']) r[n] = mv(x[n], y[n], k); r.uq = mq(x.uq, y.uq, k); for (const n of ['curl', 'fan', 'pt', 'to']) r[n] = lerp(x[n], y[n], k)
    const far = Math.hypot(x.b[0] - y.b[0], x.b[2] - y.b[2]), still = Math.abs(a.speed) + Math.abs(b.speed) < 30, q = still ? (s === 'L' ? smooth(.02, .52, k) : smooth(.48, .98, k)) : k; r.b = mv(x.b, y.b, q); r.b[1] += Math.sin(q * PI) * Math.min(30, far * .4); r.fq = mq(x.fq, y.fq, q); o[s] = r }
  const x = a.ball, y = b.ball, q = x.s < .05 ? 1 : y.s < .05 ? 0 : k; o.ball = { p: mv(x.p, y.p, q), at: mv(x.at || x.p, y.at || y.p, q), spin: lerp(x.spin, y.spin, q), s: lerp(x.s, y.s, k) }; for (const e of EX) o.expr[e] = lerp(a.expr[e], b.expr[e], k); return o
}
const [A, B, C, D, E, P, X, ru, rl, tmp] = Array.from({ length: 10 }, V), [qa, qb, qc, qd, H, K, N, L_] = Array.from({ length: 8 }, Q), ONE = Q()
// leg: the thigh keeps the turn that brings the kneecap to the pole, the knee only bends
function leg(rig, s, goal, pole) {
  const up = rig.get('upperLeg' + s), lo = rig.get('lowerLeg' + s), F = rig.get('foot' + s); up.updateWorldMatrix(true, false); A.setFromMatrixPosition(up.matrixWorld); const a = lo.position.length(), b = F.position.length()
  D.copy(goal).sub(A); const d = clamp(D.length(), Math.abs(a - b) + 2, (a + b) * .9985); D.normalize(); P.copy(pole).addScaledVector(D, -P.dot(D)).normalize(); const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)); E.copy(D).multiplyScalar(x).addScaledVector(P, y); C.copy(D).multiplyScalar(d)
  const base = (u, f, q) => { X.crossVectors(u, f).normalize(); B.crossVectors(X, u).normalize(); return q.setFromRotationMatrix(m1.makeBasis(X, u, B)) } // x: axis of the knee
  // plain pose and wanted pose of the thigh, each as (axis of the knee, direction of the bone)
  ru.copy(lo.position).normalize(); rl.set(0, 0, 1); base(ru, rl, qc); ru.copy(E).normalize(); P.copy(X.crossVectors(D, P)).cross(ru).normalize(); base(ru, P, qa); qa.multiply(qc.invert()); qb.setFromRotationMatrix(up.parent.matrixWorld).invert(); up.quaternion.copy(qb).multiply(qa)
  rl.copy(F.position).normalize(); X.copy(C).sub(E).normalize().applyQuaternion(qb.copy(qa).invert()); lo.quaternion.setFromUnitVectors(rl, X); qa.multiply(lo.quaternion)
}
const m1 = new THREE.Matrix4(), HEELS = [[0, -62, -26], [2, -62, 14]], TOES = [[0, -7, 4], [1, -7, 32]]
// the hinges of a figure, read off its plain pose
const hinges = rig => { const o = {}; for (const [s, m] of SIDES) { const g = n => new THREE.Vector3(...rig.rest[n + s]), u = g('lowerArm').sub(g('upperArm')).normalize(), f = g('hand').sub(g('lowerArm')).normalize(), z = new THREE.Vector3(0, 0, 1).addScaledVector(u, -u.z).normalize(), n = new THREE.Vector3(-.832 * m, -.555, 0), wf = new THREE.Vector3().crossVectors(f, n).normalize(); o[s] = { u, f, e: new THREE.Vector3().crossVectors(u, z).normalize(), e0: Math.atan2(f.dot(z), f.dot(u)), wf, wd: new THREE.Vector3().crossVectors(wf, f), reach: g('hand').distanceTo(g('upperArm')) } } return o }
function helpers(rig) {
  for (const [s, m] of SIDES) {
    for (const [h, j] of HALF) rig.get(h + s).quaternion.identity().slerp(rig.get(j + s).quaternion, .5)
    const hd = rig.get('hand' + s), q = hd.quaternion; rl.copy(hd.position).normalize(); let an = 2 * Math.atan2(q.x * rl.x + q.y * rl.y + q.z * rl.z, q.w); if (an > PI) an -= 2 * PI; if (an < -PI) an += 2 * PI; rig.get('foTw1' + s).quaternion.setFromAxisAngle(rl, an * .33); rig.get('foTw2' + s).quaternion.setFromAxisAngle(rl, an * .72)
    // the cap of the shoulder does not turn with the arm's own turn, the elbow does wholly
    const u = rig.get('upperArm' + s).quaternion; ru.copy(rig.get('lowerArm' + s).position).normalize(); an = 2 * Math.atan2(u.x * ru.x + u.y * ru.y + u.z * ru.z, u.w); if (an > PI) an -= 2 * PI; if (an < -PI) an += 2 * PI
    const sh = rig.get('shoulder' + s); qc.setFromAxisAngle(ru, -an); qd.copy(u).multiply(qc); sh.quaternion.identity().slerp(qd, .5).multiply(qc.setFromAxisAngle(ru, an * .22)); rig.get('upTw' + s).quaternion.setFromAxisAngle(ru, -an * .34)
    blade(rig, s, m)
  }
}
// shoulder blade: glides round the rib cage with the collarbone, turns upward by about a third of the arm's rise and tips back
function blade(rig, s, m) {
  const b = rig.index['scapula' + s] !== undefined && rig.get('scapula' + s); if (!b) return; const u = rig.get('upperArm' + s), c = rig.get('clavicle' + s); ru.copy(rig.get('lowerArm' + s).position).normalize().applyQuaternion(qc.copy(c.quaternion).multiply(u.quaternion)); const el = Math.acos(clamp(-ru.y, -1, 1)), up = .62 * smooth(.5, 2.7, el), back = c.rotation.y * m
  b.rotation.set(-.22 * smooth(1.2, 2.8, el), m * .55 * back, m * up, 'YZX'); b.position.set(...rig.rest['scapula' + s]).sub(tmp.set(...rig.rest.chest2)); b.position.x -= m * 9 * back; b.position.x += m * 6 * up; b.position.y += 10 * Math.max(0, c.rotation.z * m) + 5 * up; b.position.z += 5 * back
}
// moves the hand by turning the whole arm in the shoulder: the bend and the turn of the arm stay what they were
const w0 = V(), w1 = V(), ax = V(), qw = Q(), qp = Q()
function carry(up, from, to) { w0.setFromMatrixPosition(up.matrixWorld); const a = B.copy(from).sub(w0).normalize(), b = w1.copy(to).sub(w0).normalize(); qw.setFromUnitVectors(a, b); qp.setFromRotationMatrix(up.parent.matrixWorld); up.quaternion.premultiply(qw.premultiply(qa.copy(qp).invert()).multiply(qp)); up.updateWorldMatrix(false, true) }
const TRUNK = [['hips', -10, 60, 46, 34], ['hips', 22, 52, 40, 32], ['spine', 8, 43, 42, 29], ['chest', -8, 44, 44, 31], ['chest2', -14, 46, 34, 29]], G1 = V(), G2 = V(), G5 = V(), G6 = V()
function clear(rig, s, m, dt) {
  const up = rig.get('upperArm' + s), lo = rig.get('lowerArm' + s), hd = rig.get('hand' + s), fi = rig.get('f1b' + s), wide = rig.girth ? rig.girth[1] / 62 : 1, mem = (rig.push ||= { L: Q(), R: Q() })[s], start = qd.copy(up.quaternion).clone(), arms = rig.touch && rig.touch.arms, room = arms && arms.coat ? arms.room || 0 : 0, worn = arms && arms.coat && !rig.thick // a coat: the sleeve is thicker than the arm and the cloth of its body hangs in between
  for (let r = 0; r < 10; r++) {
    G1.setFromMatrixPosition(lo.matrixWorld); G2.setFromMatrixPosition(hd.matrixWorld); G6.setFromMatrixPosition(fi.matrixWorld); let most = 1.2, at = null
    for (const [bone, y, a, b, c] of TRUNK) { const e = rig.get(bone).matrixWorld.elements
      for (let i = 0; i <= 9; i++) { const q = i < 7 ? tmp.lerpVectors(G1, G2, i / 6) : tmp.lerpVectors(G2, G6, (i - 6) / 3), R = i > 6 ? (worn ? 11 : 6) : worn ? Math.max(9, arms.thick(s, 1, i / 6) * .9 + 5) : 9, X_ = q.x - e[12], Y_ = q.y - e[13], Z_ = q.z - e[14], x = X_ * e[0] + Y_ * e[1] + Z_ * e[2], h = X_ * e[4] + Y_ * e[5] + Z_ * e[6] - y, z = X_ * e[8] + Y_ * e[9] + Z_ * e[10], AA = a * wide + R + (rig.thick || 0) + room, BB = b + R, CC = c + R + (rig.thick || 0) * .6 + room * .6, k = 1 - (h / BB) ** 2; if (k <= 0) continue; const w = Math.sqrt(k), l = Math.hypot(x / AA, z / CC); if (l >= w) continue
        let nx = x / AA / AA, nz = z / CC / CC; if (l < .6) nx += m * (.6 - l) / AA; const n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n; const d = (w - l) / Math.hypot(nx / AA, nz / CC); if (d > most) { most = d; at = q.clone(); G5.set(e[0] * nx + e[8] * nz, e[1] * nx + e[9] * nz, e[2] * nx + e[10] * nz) } } }
    if (!at) break; carry(up, at, C.copy(at).addScaledVector(G5, Math.min(most, 22) * .9))
  }
  // taken up and left softly
  if (dt) { const want = up.quaternion.clone().multiply(start.clone().invert()); mem.slerp(want, 1 - Math.exp(-dt * 40)); up.quaternion.copy(mem).multiply(start); up.updateWorldMatrix(false, true) }
}
const spread = (rig, rel, list) => { for (const [n, k] of list) rig.get(n).quaternion.copy(ONE).slerp(rel, k) }, near = V(), mid = V()
function apply(rig, p, v) {
  const root = rig.root, hip = rig.rest.hips[1], J = rig.hinge && rig.hinge.v === rig.version ? rig.hinge.o : (rig.hinge = { v: rig.version, o: hinges(rig) }).o; root.position.set(p.hp[0], p.hp[1] * lerp(1, hip / HIP0, smooth(120, 330, p.hp[1])), p.hp[2]); H.set(...p.hq); K.set(...p.cq); N.set(...p.nq); L_.set(...p.lq); root.quaternion.copy(H)
  // lower back, then upper back: the first bends more, the second turns more
  spread(rig, L_, [['spine', .5], ['spine2', .5]]); spread(rig, qb.copy(H).multiply(L_).invert().multiply(K), [['chest', .5], ['chest2', .5]]); spread(rig, qb.copy(K).invert().multiply(N), [['neck', .28], ['neck2', .27], ['head', .45]])
  rig.toe0 ??= rig.rest.toeL[1]; rig.ankle0 ??= rig.rest.footL[1]; const ak = rig.rest.footL[1] / rig.ankle0, sole = rig.rest.toeL[1] - rig.toe0, fk = rig.rest.toeL[1] / rig.toe0; let miss = 0
  root.updateWorldMatrix(true, false); for (const [s] of SIDES) { const g = p[s]; if (g.b[1] > 12) continue; const U = rig.get('upperLeg' + s), Lw = rig.get('lowerLeg' + s), F = rig.get('foot' + s); A.copy(U.position).applyMatrix4(root.matrixWorld); C.set(g.b[0], g.b[1] + sole, g.b[2]).sub(B.copy(rig.get('toe' + s).position).applyQuaternion(qc.set(...g.fq))).sub(A); const R = (Lw.position.length() + F.position.length()) * .996, flat = Math.hypot(C.x, C.z), drop = flat < R ? -C.y - Math.sqrt(R * R - flat * flat) : 0; miss = Math.max(miss, drop) }
  if (miss > 0) root.position.y -= Math.min(miss, 40); root.updateWorldMatrix(true, false); for (const n of ['spine', 'spine2', 'chest', 'chest2']) rig.get(n).updateWorldMatrix(false, false)
  for (const [s, m] of SIDES) {
    const g = p[s], F = rig.get('foot' + s), toe = rig.get('toe' + s), hd = rig.get('hand' + s), h = J[s]; qd.set(...g.fq); let low = 0; toe.rotation.set(-clamp(g.to, -.3, 1), 0, 0)
    for (const q of HEELS) low = Math.min(low, v.set(...q).multiplyScalar(ak).sub(toe.position).applyQuaternion(qd).y + g.b[1] + sole); for (const q of TOES) low = Math.min(low, v.set(...q).multiplyScalar(fk).applyQuaternion(toe.quaternion).applyQuaternion(qd).y + g.b[1] + sole)
    B.copy(toe.position).applyQuaternion(qd); tmp.set(...g.b).sub(B); tmp.y += sole - low; leg(rig, s, tmp.clone(), v.set(...g.k)); F.quaternion.copy(qa).invert().multiply(qd)
    // collarbone, upper arm, elbow, forearm and wrist
    const sg = p.shrug || [0, 0, 0]; rig.get('clavicle' + s).rotation.set(0, m * g.cl[1], m * (g.cl[0] + sg[0]), 'YZX'); rig.get('upperArm' + s).quaternion.set(...g.uq); rig.get('lowerArm' + s).quaternion.setFromAxisAngle(h.e, g.el[0] - h.e0); hd.quaternion.setFromAxisAngle(h.f, m * g.el[1]).multiply(qb.setFromAxisAngle(h.wf, g.el[2])).multiply(qb.setFromAxisAngle(h.wd, g.el[3]))
    const fan = g.fan; for (let i = 0; i < 4; i++) { const c = i ? lerp(g.curl, 1.25, g.pt) : lerp(g.curl, .02, g.pt); rig.get(`f${i}a${s}`).rotation.set((1.5 - i) * -(.03 + .13 * fan), 0, -m * (c * (.80 + .13 * i) + .035 * i * (1 - fan))); rig.get(`f${i}b${s}`).rotation.z = -m * (c * (.95 + .08 * i) + .03 * i * (1 - fan)); rig.get(`f${i}c${s}`).rotation.z = -m * (c * .62 + .05 * (1 - fan)) }
    rig.get('f4a' + s).rotation.set(-.10 * fan, 0, 0); rig.get('f4b' + s).rotation.z = -m * (.12 * (1 - fan) + .5 * g.pt); rig.get('f4c' + s).rotation.z = -m * (.10 * (1 - fan) + .4 * g.pt)
  }
  root.updateWorldMatrix(true, true)
  // two hands on one task keep their distance, a hand on the floor stays on it
  const hL = rig.get('handL'), hR = rig.get('handR'), gap = near.set(...p.L.w).sub(tmp.set(...p.R.w)), k = smooth(120, 60, gap.length())
  if (k > .01) for (let r = 0; r < 2; r++) { G1.setFromMatrixPosition(hL.matrixWorld); G2.setFromMatrixPosition(hR.matrixWorld); mid.copy(G1).add(G2).multiplyScalar(.5); const a = mid.clone().addScaledVector(gap, .5).lerp(G1, 1 - k), b = mid.clone().addScaledVector(gap, -.5).lerp(G2, 1 - k); carry(rig.get('upperArmL'), G1.clone(), a); carry(rig.get('upperArmR'), G2.clone(), b) }
  for (const [s, m] of SIDES) { const y = p[s].w[1], q = smooth(62, 26, y), hd = rig.get('hand' + s); if (q > .01) for (let r = 0; r < 2; r++) { G1.setFromMatrixPosition(hd.matrixWorld); G2.copy(G1); G2.y = lerp(G1.y, y, q); carry(rig.get('upperArm' + s), G1.clone(), G2.clone()) } if (k < .5) clear(rig, s, m, p.dt) }
  helpers(rig); root.updateWorldMatrix(true, true)
}
// the ball goes with the hand of the figure that plays it, however long her arms: in between touches its path is moved evenly
const paths = new WeakMap(), at3 = V(), tv = V()
function ballAt(rig, key, t, p) {
  if (p.ball.s < .02) return p; let m = paths.get(rig); if (!m || m.v !== rig.version) paths.set(rig, m = { v: rig.version }); const c = DATA[key]
  if (!m[key]) { const f = CLIPS[key].pose, on = [], low = [], n = c.n, sh = new Float32Array(n * 3), keep = rig.push; rig.push = null
    for (let i = 0; i < n; i++) { const q = f(i / c.fps), b = q.ball; if (b.s < .05) continue; if (b.p[1] < 41) low.push(i); let sum = 0, d = [0, 0, 0]; const ks = SIDES.map(([s]) => { const g = q[s], r = Math.min(Math.hypot(...b.p.map((x, a) => x - g.w[a] - g.d[a] * 38)), Math.hypot(...b.p.map((x, a) => x - g.w[a] + g.d[a] * 45))); return smooth(104, 80, r) }); if (Math.max(...ks) < .02) continue; apply(rig, q, tv); SIDES.forEach(([s], j) => { rig.get('hand' + s).getWorldPosition(at3); const w = q[s].w; d[0] += (at3.x - w[0]) * ks[j]; d[1] += (at3.y - w[1]) * ks[j]; d[2] += (at3.z - w[2]) * ks[j]; sum += ks[j] }); on.push([i, d.map(x => x / sum)]) }
    rig.push = keep; const fill = (L, a) => { if (!L.length) return; let j = 0; for (let i = 0; i < n; i++) { while (j < L.length - 1 && L[j + 1][0] <= i) j++; const [i0, v0] = L[j], q = L[j + 1]; sh[i * 3 + a] = i <= i0 || !q ? v0 : lerp(v0, q[1], (i - i0) / (q[0] - i0)) } }
    for (const a of [0, 2]) fill(on.map(([i, d]) => [i, d[a]]), a); fill([...on.map(([i, d]) => [i, d[1]]), ...low.filter(i => !on.some(([j]) => Math.abs(j - i) < 3)).map(i => [i, 0])].sort((x, y) => x[0] - y[0]), 1); m[key] = sh }
  const sh = m[key]; let x = t * c.fps; x = c.loop ? x % c.n : clamp(x, 0, c.n - 1); const i = Math.min(c.n - 1, Math.floor(x)), j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1), k = x - i; p.ball.at = p.ball.p.map((q, a) => q + lerp(sh[i * 3 + a], sh[j * 3 + a], k)); return p
}
// What the solved motion does not hold: she breathes, deeper and faster after effort
class Flex {
  constructor() { this.br = 0; this.effort = 0; this.amount = 1 }
  reset() {}
  update(dt, p) {
    if (dt <= 0) return; const up = smooth(95, 210, p.hp[1]); this.effort += ((Math.min(1, Math.abs(p.speed) / 1300 + Math.max(0, p.hp[1] - 410) / 160)) - this.effort) * (1 - Math.exp(-dt * (p.speed > 300 ? .5 : .12))); this.br += dt * 6.2832 * (.25 + .45 * this.effort)
    const b = Math.sin(this.br), deep = (.012 + .024 * this.effort) * up * this.amount; qa.set(...p.cq); X.set(1, 0, 0).applyQuaternion(qa); p.cq = qa.premultiply(qb.setFromAxisAngle(X, -b * deep)).toArray(); p.nq = qb.setFromAxisAngle(X, b * deep * .3).multiply(qc.set(...p.nq)).toArray(); p.shrug = [b * (.014 + .030 * this.effort) * up, 0, 0]
  }
}

return { HIT, CLIPS, mix, helpers, apply, ballAt, Flex };
}
