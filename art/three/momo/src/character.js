import * as THREE from 'three'
import { Builder } from './geo.js'
import { fitMesh } from './fit.js'
import { buildRig, Springs } from './rig.js'
import { skin, hands, outfit, neck } from './body.js'
import { jacket, jacketAt, jacketChains } from './jacket.js'
import { hair, hairChains, HAIRSETS } from './hair.js'
import { hairAtlas } from './strand.js'
import { face, faceBones, moveFace, paintFace, EXPR } from './face.js'
import { paintAtlas, SIZE, PX } from './paint.js'
import { makeBall } from './ball.js'
import { cel, outline, floorShadow, shared } from './cel.js'
export function makeCharacter() {
  const rig = buildRig({ hair: hairChains(), face: faceBones, extra: jacketChains(), jacket: jacketAt }), group = new THREE.Group(); group.add(rig.root); group.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(rig.bones), mats = [cel(), outline(), floorShadow()], layers = {}
  const add = (name, ...fns) => { const b = new Builder(rig.index); for (const f of fns) f(b); fitMesh(b, name); const g = b.geometry(), set = new THREE.Group(); for (const m of mats) { const s = new THREE.SkinnedMesh(g, m); s.frustumCulled = false; s.bind(skeleton, new THREE.Matrix4()); set.add(s) } group.add(set); layers[name] = set; set.userData.tris = g.index.count / 3 }
  add('body', face, neck, skin, hands, outfit); add('hair', hair); add('jacket', jacket)
  const ball = makeBall(); group.add(ball)
  const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c }, texture = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t }
  const pc = canvas(PX), pcx = pc.getContext('2d'); pcx.scale(PX / SIZE, PX / SIZE); paintAtlas(pcx); shared.paint.value = texture(hairAtlas(pc, HAIRSETS))
  const fc = canvas(3164), ctx = fc.getContext('2d'), tex = texture(fc); shared.face.value = tex
  let last = ''
  const express = (e, hairOn = true) => { const o = { ...EXPR, ...e }; moveFace(rig, o); const k = JSON.stringify(Object.values(o).map(v => Math.round(v * 50))) + hairOn; if (k === last) return; last = k; paintFace(ctx, o, hairOn ? 1 : 0); tex.needsUpdate = true }
  express({}); const springs = new Springs(rig)
  return { group, rig, springs, layers, ball, express, tris: () => Object.values(layers).filter(l => l.visible).reduce((s, l) => s + l.userData.tris, 0) }
}
