import * as THREE from 'three'
import { COURT } from './drive.js'
// The plain grey ground of the drawing, with an orange running lane and white court lines; the keyboard mode swaps the lane for a full volleyball court
export const GREY = 0xdededd
export function makeStage(scene) {
  scene.background = new THREE.Color(GREY)
  const flat = (w, l, c, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m }
  const lane = new THREE.Group(); lane.add(flat(1240, 7000, 0xf0802e, 0, -1.6)); for (const s of [1, -1]) { lane.add(flat(20, 7000, 0xffffff, s * 560, -1.0)); lane.add(flat(90, 7000, 0x2a292e, s * 665, -1.6)) } scene.add(lane)
  const cross = new THREE.Group(); for (let i = -6; i <= 6; i++) cross.add(flat(1100, 18, 0xffffff, 0, -.9, i * 620 + 250)); lane.add(cross)
  // 9 x 18 m, centre line and attack lines 3 m from it
  const court = new THREE.Group(), { w, l, z } = COURT, B = 110, T = 22; court.position.z = z; court.visible = false; scene.add(court)
  // frame, floor, seams of the floor tiles every 1.5 m (they show how fast she moves), lines
  for (const s of [1, -1]) court.add(flat(w + 2 * B, B, 0x2a292e, 0, -1.5, s * (l + B) / 2), flat(B, l, 0x2a292e, s * (w + B) / 2, -1.5))
  court.add(flat(w, l, 0xf0802e, 0, -1.1)); for (let i = 1; i < 12; i++) court.add(flat(w, 7, 0xdf7224, 0, -.85, l * (i / 12 - .5))); for (let i = 1; i < 6; i++) court.add(flat(7, l, 0xdf7224, w * (i / 6 - .5), -.85))
  for (const y of [-l / 2 + T / 2, -l / 6, 0, l / 6, l / 2 - T / 2]) court.add(flat(w, T, 0xffffff, 0, -.6, y)); for (const s of [1, -1]) court.add(flat(T, l, 0xffffff, s * (w - T) / 2, -.6))
  court.children.forEach((m, i) => { m.renderOrder = 1 + i * .01 })
  let off = 0, k = 0; return { court: () => k, update(dt, p, drive) {
    if (!drive) { off = (off + p.speed * dt) % 620; cross.position.z = -off }
    const to = drive ? 1 : 0; if (k !== to) { k = to > k ? Math.min(1, k + dt / .45) : Math.max(0, k - dt / .45); court.visible = k > 0; lane.visible = k < 1; for (const m of court.children) { m.material.opacity = k; m.material.transparent = k < 1 } }
  } }
}
