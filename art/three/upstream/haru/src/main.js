import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeCharacter } from './character.js'
import { makeStage } from './stage.js'
import { shared } from './cel.js'
import { MOTIONS, FORMS, SKILLS, mix, apply } from './motion.js'
import { clamp, smooth } from './geo.js'
import { Drive } from './drive.js'
import { makeKeys } from './keys.js'
import { Flex } from './flex.js'
import { makeHit } from './hit.js'
const $ = id => document.getElementById(id)
const btn = (label, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = on; return b }
function start() {
  THREE.ColorManagement.enabled = false // colours below are the sheet's own sRGB values
  const canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = THREE.LinearSRGBColorSpace
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 30, 14000), ctl = new OrbitControls(cam, canvas)
  ctl.enableDamping = true; ctl.enablePan = false; ctl.minDistance = 260; ctl.maxDistance = 3000; ctl.maxPolarAngle = 1.55; ctl.minPolarAngle = .5
  const stage = makeStage(scene), ch = makeCharacter(), rig = ch.rig, v = new THREE.Vector3(), hit = makeHit(scene, ch.ball), flex = new Flex(), air = new THREE.Vector3(); scene.add(ch.group)
  // skeleton overlay: white for the body, orange for hair and jacket
  const FACE = /^(jaw|lip|mouth|cheek|brow|eye|lid)/, pairs = rig.bones.filter(b => b.parent && b.parent.isBone && !b.name.endsWith('_0') && !FACE.test(b.name)).map(b => [b.parent, b]); for (const c of rig.chains) pairs.push([c.list[c.list.length - 1], c.tails[c.tails.length - 1]])
  const bp = new Float32Array(pairs.length * 6), bc = new Float32Array(pairs.length * 6), bones = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false })); pairs.forEach(([a, b], i) => { const k = (b.isVector3 ? a.name : b.name).includes('_') ? [1, .55, .15] : [1, 1, 1]; bc.set([...k, ...k], i * 6) })
  bones.geometry.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bones.geometry.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bones.renderOrder = 9; bones.frustumCulled = false; bones.visible = false; scene.add(bones)
  // a dot on every joint; the facial ones are red
  const jp = new Float32Array(rig.bones.length * 3), jc = new Float32Array(rig.bones.length * 3), dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, depthTest: false })); rig.bones.forEach((b, i) => jc.set(FACE.test(b.name) ? [1, .25, .22] : b.name.includes('_') ? [1, .66, .30] : [1, 1, 1], i * 3)); dots.geometry.setAttribute('position', new THREE.BufferAttribute(jp, 3)); dots.geometry.setAttribute('color', new THREE.BufferAttribute(jc, 3)); dots.renderOrder = 10; dots.frustumCulled = false; bones.add(dots)
  const drawBones = () => { pairs.forEach(([a, b], i) => { v.setFromMatrixPosition(a.matrixWorld); bp.set([v.x, v.y, v.z], i * 6); if (b.isVector3) v.copy(b).applyMatrix4(a.matrixWorld); else v.setFromMatrixPosition(b.matrixWorld); bp.set([v.x, v.y, v.z], i * 6 + 3) }); bones.geometry.attributes.position.needsUpdate = true; rig.bones.forEach((b, i) => { v.setFromMatrixPosition(b.matrixWorld); jp.set([v.x, v.y, v.z], i * 3) }); dots.geometry.attributes.position.needsUpdate = true }

  // ---- state
  let cur = { m: 'pose', t: 0 }, old = null, fade = 1, show = false, queue = [], over = {}, coat = true, wide = 0, time = 0, nextBlink = 2, blink = 9
  const order = Object.keys(MOTIONS), mBtns = {}; let keys
  const play = (m, byShow) => { if (drive.on) leave(); if (!byShow) { show = false; showBtn.setAttribute('aria-pressed', false) } old = cur; cur = { m, t: 0 }; fade = 0; light(m) }
  // serve, dig, set, spike and block have several versions: the first press plays the one shown, every further press the next one
  const form = {}, used = {}, KEY = { toss: 'KeyK', dig: 'KeyJ', serve: 'KeyU', spike: 'KeyL', block: 'KeyH' }, kindOf = m => Object.keys(SKILLS).find(k => m && m.startsWith(k))
  const choose = (k, f) => { form[k] = f; keys?.name(KEY[k], SKILLS[k] + ' ' + FORMS[k][f]) }, turnTo = k => { const F = Object.keys(FORMS[k]); if (used[k]) choose(k, F[(F.indexOf(form[k]) + 1) % F.length]); used[k] = true; return k + form[k] }
  const light = m => { const k = kindOf(m); if (k) { choose(k, m.slice(k.length)); used[k] = true; $('forms').replaceChildren(...Object.entries(FORMS[k]).map(([f, n]) => { const b = btn(n, () => play(k + f)); b.setAttribute('aria-pressed', k + f === m); return b })) } $('forms').hidden = !k; for (const b in mBtns) mBtns[b].setAttribute('aria-pressed', b === (k || m)) }
  for (const m of order) { const k = kindOf(m); if (!k) $('motions').append(mBtns[m] = btn(MOTIONS[m].name, () => play(m))); else if (!mBtns[k]) $('motions').append(mBtns[k] = btn(SKILLS[k], () => play(turnTo(k)))) }
  const showBtn = btn('連續播放', () => { show = !show; showBtn.setAttribute('aria-pressed', show); if (show) { queue = order.slice(0); play(queue.shift(), true) } else play('pose') }); showBtn.setAttribute('aria-pressed', false); $('motions').append(showBtn)
  // ---- keyboard mode: she moves over a court of her own, the camera goes along
  const drive = new Drive(), up = new THREE.Vector3(0, 1, 0); let slow = false, camTurn = 0
  const shiftCam = (dx, dz) => { ctl.target.x += dx; ctl.target.z += dz; cam.position.x += dx; cam.position.z += dz; if (near) { seen.x += dx; seen.z += dz } }
  const enter = () => { if (drive.on) return; show = false; showBtn.setAttribute('aria-pressed', false); light(null); const s = cur; drive.enter(() => MOTIONS[s.m].pose(s.t)); if (MOTIONS[s.m].pose(s.t).speed > 300) drive.v = 534 }
  // back to the lane: turn the whole picture so that nothing jumps
  const leave = () => {
    const { x, z, yaw, local } = drive, m = new THREE.Matrix4().makeRotationY(-yaw).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)); drive.on = false; cur = { f: local }; for (const q of [ctl.target, cam.position, seen]) q.applyMatrix4(m); ch.springs.move(m); flex.reset()
  }
  const ACT = { KeyJ: 'dig', KeyK: 'toss', KeyL: 'spike', KeyU: 'serve', KeyH: 'block', KeyN: 'dive', KeyM: 'roll', KeyB: 'pancake', KeyI: 'spin', KeyO: 'cheer', KeyP: 'pose', Space: 'jump' }
  keys = makeKeys($('keys'), $('kbd'), code => {
    if (ACT[code]) { enter(); drive.do(SKILLS[ACT[code]] ? turnTo(ACT[code]) : ACT[code]) } else if (/^(Key[WASD]|Arrow)/.test(code)) enter(); else if (code === 'KeyT') { slow = !slow; return slow } else if (code === 'KeyR' && drive.on) { drive.enter(drive.local ? (l => () => l)(drive.local) : () => MOTIONS.idle.pose(0)); near && $('near').click(); first = true; size(); ch.springs.reset() } else if (code === 'Escape' && drive.on) play('pose')
  })
  for (const k in SKILLS) choose(k, Object.keys(FORMS[k])[0])
  const wish = () => { const f = (keys.on('KeyW', 'ArrowUp') ? 1 : 0) - (keys.on('KeyS', 'ArrowDown') ? 1 : 0), r = (keys.on('KeyD', 'ArrowRight') ? 1 : 0) - (keys.on('KeyA', 'ArrowLeft') ? 1 : 0); let x = 0, z = 0; if (f || r) { const a = Math.atan2(ctl.target.x - cam.position.x, ctl.target.z - cam.position.z) + Math.atan2(-r, f); x = Math.sin(a); z = Math.cos(a) } return { x, z, run: keys.on('ShiftLeft', 'ShiftRight'), held: n => Object.keys(ACT).some(c => n.startsWith(ACT[c]) && keys.on(c)) } }
  const modes = [['上色', 0], ['素模', 1], ['法線', 2], ['骨架', 3]], modeBtns = modes.map(([n, i]) => btn(n, () => setMode(i))); $('modes').append(...modeBtns)
  const setMode = i => { shared.mode.value = i === 3 ? 1 : i; bones.visible = i === 3; shared.ghost.value = i === 3 ? 1 : 0; modeBtns.forEach((b, j) => b.setAttribute('aria-pressed', i === j)) }; setMode(0)
  const layer = (n, f) => { const b = btn(n, () => b.setAttribute('aria-pressed', f())); b.setAttribute('aria-pressed', true); return b }
  $('layers').append(layer('頭髮', () => ch.layers.hair.visible = !ch.layers.hair.visible), layer('外套', () => coat = !coat), layer('影子', () => { let on; ch.group.traverse(o => { if (o.isMesh && o.material.name === 'shadow') on = o.visible = !o.visible }); return on }))
  const sliders = [['微笑', 'smile'], ['開心', 'joy'], ['驚訝', 'round'], ['皺眉', 'frown'], ['難過', 'browSad'], ['挑眉', 'browUp'], ['得意', 'sly'], ['閉眼', 'blink']], inputs = {}
  for (const [n, k] of sliders) { const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'); l.append(n, i, o); Object.assign(i, { type: 'range', min: 0, max: 100, value: 0, id: 'x-' + k }); o.textContent = '0'; i.oninput = () => { over[k] = i.value / 100; o.textContent = i.value }; inputs[k] = [i, o]; $('faces').append(l) }
  $('reset').onclick = () => { over = {}; for (const [i, o] of Object.values(inputs)) { i.value = 0; o.textContent = '0' } }
  $('toggle').onclick = () => { const t = $('tools'); t.hidden = !t.hidden; $('toggle').setAttribute('aria-expanded', !t.hidden); $('toggle').textContent = t.hidden ? '調整' : '收起'; size() }
  // close-up of the face; the view follows her head while it is on
  let near = false; const headAt = new THREE.Vector3(), seen = new THREE.Vector3(); $('near').onclick = () => { near = !near; $('near').setAttribute('aria-pressed', near); if (near) { headAt.setFromMatrixPosition(rig.get('crown').matrixWorld); headAt.y -= 24; seen.copy(headAt); const d = Math.max(560, 330 / cam.aspect); ctl.target.copy(headAt); cam.position.set(headAt.x + d * .26, headAt.y + d * .05, headAt.z + d * .96) } else { first = true; size() } }
  $('open').onclick = () => $('sheets').showModal(); $('close').onclick = () => $('sheets').close()

  // ---- size and camera
  let W = 0, H = 0, first = true
  function size() {
    W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2); gl.setPixelRatio(d); gl.setSize(W, H, false); shared.view.value.set(W, H); shared.lineScale.value = clamp(H / 820, .7, 1.25);
    cam.aspect = W / H; const bar = 90 / H; cam.setViewOffset(W, H, W > 900 && !$('tools').hidden ? 130 : W > 700 && W < 1150 && !$('keys').hidden ? (W - 1150) * .3 : 0, 0, W, H); cam.updateProjectionMatrix()
    if (first) { const dist = Math.max(1950, 1950 * .62 / cam.aspect) * (1 + bar * .6); ctl.target.set(drive.x, 352 - 260 * bar, drive.z); cam.position.set(drive.x + dist * .22, 352 + dist * .10, drive.z + dist * .97); ctl.update(); first = false }
  }
  addEventListener('resize', size); $('kbd').addEventListener('click', size); size()

  const poseAt = s => { if (s.f) return s.f; return MOTIONS[s.m].pose(s.t) }
  function advance(dt) {
    if (!slow) dt *= hit.rate(); time += dt; cur.t += dt; if (old) old.t += dt; fade = Math.min(1, fade + dt / .5)
    const M = MOTIONS[cur.m]; if (!drive.on && cur.t > (show && M.loop ? M.dur : M.loop ? 1e9 : M.dur)) { if (show) { if (!queue.length) queue = order.slice(0); play(queue.shift(), true) } else play('pose') }
    let p; if (drive.on) { p = drive.update(dt, wish()); if (!near) { const f = 1 - Math.exp(-dt * 7); shiftCam((drive.x - ctl.target.x) * f, (drive.z - ctl.target.z) * f) } old = null }
    else { p = poseAt(cur); if (fade < 1 && old) p = mix(poseAt(old), p, smooth(0, 1, fade)); else old = null }
    camTurn += ((keys.on('KeyE') ? 1 : 0) - (keys.on('KeyQ') ? 1 : 0) - camTurn) * Math.min(1, dt * 10); if (Math.abs(camTurn) > .001) { v.copy(cam.position).sub(ctl.target).applyAxisAngle(up, camTurn * dt * 1.9); cam.position.copy(ctl.target).add(v) }
    p = { ...p, dt }; flex.update(dt, p, drive.on); apply(rig, p, v, ch.ball); hit.step(dt, drive.on ? drive.act?.n : cur.m, drive.on ? drive.act?.t : cur.t); ch.layers.jacket.visible = coat && p.jacket > .5
    for (let left = dt; left > 1e-5; left -= 1 / 60) ch.springs.step(Math.min(1 / 60, left), .35 + Math.min(700, Math.abs(p.speed)) * (drive.on ? .0010 : .003), time, ch.layers.jacket.visible, air.set(0, 0, drive.on ? 0 : -p.speed))
    // blinking and small eye movements, then the viewer's own sliders on top
    if (time > nextBlink) { blink = 0; nextBlink = time + 2.2 + Math.random() * 3.5 } blink += dt; const b = blink < .2 ? Math.sin(blink / .2 * Math.PI) ** .7 : 0
    const e = { ...p.expr }; e.lookX = (e.lookX || 0) + .22 * Math.sin(time * .5) * (Math.sin(time * .23) > 0 ? 1 : 0); e.blinkL = Math.max(e.blinkL || 0, b * (1 - (e.joy || 0))); e.blinkR = Math.max(e.blinkR || 0, b * (1 - (e.joy || 0)))
    for (const k in over) if (k === 'blink') e.blinkL = e.blinkR = over[k]; else e[k] = over[k]; ch.express(e, ch.layers.hair.visible)
    stage.update(dt, p, drive.on)
    // step back and look up while the ball is in the air
    if (near) { headAt.setFromMatrixPosition(rig.get('crown').matrixWorld); headAt.y -= 24; const f = Math.min(1, dt * 7); v.copy(headAt).sub(seen).multiplyScalar(f); seen.add(v); ctl.target.add(v); cam.position.add(v) }
    const want = near ? 0 : p.cam[1], was = wide; wide += (want - wide) * Math.min(1, dt * 3.6); cam.zoom = 1 - .20 * wide; cam.updateProjectionMatrix(); ctl.target.y += 88 * (wide - was); cam.position.y += 88 * (wide - was)
  }
  const draw = () => {
    ctl.update(); const yaw = Math.atan2(cam.position.x, cam.position.z) * .7; shared.light.value.set(-.42, .5, .76).applyAxisAngle(v.set(0, 1, 0), yaw).normalize(); shared.ringShift.value = -(cam.position.y - ctl.target.y) / cam.position.distanceTo(ctl.target) * 16
    if (bones.visible) drawBones(); const k = hit.knock(); cam.position.y += k; cam.position.x += k * .5; cam.updateMatrixWorld(); hit.draw(cam); gl.render(scene, cam); cam.position.y -= k; cam.position.x -= k * .5
  }
  ch.springs.reset(); for (let i = 0; i < 40; i++) advance(1 / 60)
  $('msg').hidden = true; play('pose')
  if (new URLSearchParams(location.search).has('still')) { window.lab = { flex, drive, keys, play, advance, draw, cam, ctl, setMode, ch, gl, canvas, show: () => showBtn.click(), over: o => over = o }; return }
  let last = performance.now(); gl.setAnimationLoop(n => { const dt = Math.min(.05, (n - last) / 1000); last = n; if (dt > 0) advance(dt * (slow ? .25 : 1)); draw() })
}
try { start() } catch (e) { console.error(e); $('msg').hidden = false; $('msg').textContent = '這個瀏覽器無法顯示 3D 畫面，請改用支援 WebGL 2 的瀏覽器。' }
