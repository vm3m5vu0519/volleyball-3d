import * as THREE from 'three'
// The moment the hand meets the ball: a drawn star, a streak behind the ball, a blink of slow motion and a small knock on the camera
export const HITS = { spike: [1.528, 1], spikeA: [1.28, 1], spikeB: [1.37, .85], spikeC: [1.795, 1], blockC: [1.115, .75], blockL: [1.125, .75], blockR: [1.295, .75], serveM1: [1.71, .75], serveM2: [1.915, .55], serveF1: [1.285, .5], serveF2: [2.115, .8], digM1: [.945, .28], digM2: [.795, .32], digF1: [.945, .28], digF2: [1.045, .34], dive: [.895, .5], roll: [.795, .5], pancake: [.995, .45] }
export function makeHit(scene, ball) {
  const mat = (c, d) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthTest: d }), star = new THREE.Group(), n = 13
  // a flat jagged star in three sizes: ink, orange, white
  const burst = (inner, outer, c) => { const p = [], at = (i, r) => { const a = i / (2 * n) * 6.2832 + .16 * Math.sin(i * 5.7); return [Math.cos(a) * r, Math.sin(a) * r, 0] }, rad = i => (i %= 2 * n) % 2 ? inner : outer * (.72 + .28 * Math.abs(Math.sin(i * 2.3))); for (let i = 0; i < 2 * n; i++) p.push(0, 0, 0, ...at(i, rad(i)), ...at(i + 1, rad(i + 1))); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Mesh(g, mat(c, true)) }
  star.add(burst(98, 262, 0x1f1e22), burst(86, 232, 0xf0802e), burst(58, 158, 0xffffff)); star.children.forEach((m, i) => { m.position.z = i * 5; m.renderOrder = 6 + i; m.frustumCulled = false }); star.visible = false; scene.add(star)
  // streak: a long thin triangle that always faces the viewer
  const tail = [0x1f1e22, 0xffffff].map((c, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); const m = new THREE.Mesh(g, mat(c, true)); m.renderOrder = 2 + i; m.frustumCulled = false; m.visible = false; scene.add(m); return m })
  const last = new THREE.Vector3(), vel = new THREE.Vector3(), from = new THREE.Vector3(), a = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Vector3(); let t = 9, power = 0, seen = null, before = 0
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  return {
    // factor for the clock: nearly still for a moment right after the hit
    rate: () => !calm && t < .012 * power ? .16 : 1,
    // name and time of the clip that is playing
    step(dt, name, clip) {
      const h = HITS[name]; if (h && seen === name && before < h[0] && clip >= h[0]) { t = 0; power = h[1]; from.copy(ball.position); last.copy(ball.position); vel.set(0, 0, 0) } else t += dt; seen = name; before = clip
      if (t > 0 && dt) { vel.copy(ball.position).sub(last).divideScalar(dt); last.copy(ball.position) }
    },
    draw(cam) {
      const k = t / .13; star.visible = k < 1 && power > 0; if (star.visible) { star.position.copy(from).addScaledVector(s.subVectors(from, cam.position).normalize(), 85); star.quaternion.copy(cam.quaternion); star.scale.setScalar(power * (.38 + .44 * Math.min(1, k * 2.4))); const thin = 1 - Math.max(0, k - .35) / .65; star.scale.multiplyScalar(.35 + .65 * thin) }
      const on = t > .03 && t < .34 && ball.visible && power > 0 && vel.length() > 2500; tail.forEach((m, i) => {
        m.visible = on; if (!on) return; const len = Math.min(560, last.distanceTo(from) * .85) * (1 - Math.max(0, t - .16) / .18), w = i ? 24 : 32; a.copy(vel).normalize(); s.subVectors(cam.position, ball.position).cross(a).normalize(); e.copy(ball.position).addScaledVector(a, -len - (i ? 0 : 16)); const p = m.geometry.attributes.position; m.position.subVectors(ball.position, cam.position).normalize().multiplyScalar(i ? 2 : 14); p.setXYZ(0, ball.position.x + s.x * w, ball.position.y + s.y * w, ball.position.z + s.z * w); p.setXYZ(1, ball.position.x - s.x * w, ball.position.y - s.y * w, ball.position.z - s.z * w); p.setXYZ(2, e.x, e.y, e.z); p.needsUpdate = true })
    },
    knock: () => calm || t > .26 ? 0 : power * 13 * Math.sin(t * 62) * (1 - t / .26) ** 2
  }
}
