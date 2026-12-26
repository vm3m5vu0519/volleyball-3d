// 長髮、馬尾不穿過身體：匯出之後改模型檔裡的搖擺設定和碰撞膠囊（不動網格、不動骨架、不動遊戲程式）。
// 用法：node art/three/shared/hair_springs.mjs <輸入.vrm.wasm> <輸出.vrm.wasm> '<JSON>'
// JSON：{ hair: 哪些骨頭鏈（名稱開頭，正規式）, unit: 一公尺有幾單位（預設自動算）,
//   pad: 髮束的半寬（單位），每顆膠囊都多加這麼多,  root: 前幾節加硬, stiff: [髮根, 髮尾], rootStiff, grav: [髮根, 髮尾], drag: [髮根, 髮尾], limit: 每節最多彎幾弧度,
//   caps: [[跟哪根骨頭, [x, 列, z], [x, 列, z], 半徑], …]  位置寫站姿（A 字）時的設計圖座標；骨頭名字結尾是 L 的會自動做左右兩邊 }
import fs from 'node:fs'
const [IN, OUT, J] = process.argv.slice(2), o = JSON.parse(J || '{}'), b = fs.readFileSync(IN), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), rest = b.subarray(20 + n), sb = g.extensions.VRMC_springBone
const par = {}; g.nodes.forEach((q, i) => (q.children || []).forEach(c => { par[c] = i })); const world = i => { const p = [0, 0, 0]; for (; i != null; i = par[i]) (g.nodes[i].translation || []).forEach((v, k) => { p[k] += v }); return p }, find = k => g.nodes.findIndex(q => q.name === k)
const NAME = { head: 'C_Head', neck: 'C_Neck', chest2: 'C_UpperChest', chest: 'C_Chest', hips: 'C_Hips', spine: 'C_Spine', clavicle: '_Shoulder', upperArm: '_UpperArm', lowerArm: '_LowerArm', upperLeg: '_UpperLeg' }
const K = 1 / (o.unit || 746 / 1.8), FLOOR = 746, pad = o.pad ?? 14 // 設計圖單位換成公尺
const kHead = (() => { const h = world(find('J_Bip_C_Head'))[1]; return h / (FLOOR - 156) })(), k0 = o.unit ? K : kHead
if (o.caps) { sb.colliders = []; for (const [bone, a, z, r] of o.caps) for (const s of /L$/.test(bone) ? [1, -1] : [1]) { const base = bone.replace(/L$/, ''), nm = 'J_Bip_' + (NAME[base][0] === 'C' ? NAME[base] : (s > 0 ? 'L' : 'R') + NAME[base]), i = find(nm); if (i < 0) throw Error('沒有骨頭 ' + nm); const w = world(i), at = p => [s * p[0] * k0 - w[0], (FLOOR - p[1]) * k0 - w[1], p[2] * k0 - w[2]].map(v => +v.toFixed(5)); sb.colliders.push({ node: i, shape: { capsule: { offset: at(a), tail: at(z), radius: +((r + pad) * k0).toFixed(5) } } }) }
  sb.colliderGroups = [{ name: 'body', colliders: sb.colliders.map((_, i) => i) }] }
const re = new RegExp('^(' + (o.hair || 'pony') + ')'), mix = (L, t) => L[0] + (L[1] - L[0]) * t; let m = 0
for (const s of sb.springs) if (re.test(s.name)) { m++; s.colliderGroups = [0]; if (o.limit) s.extras = { ...s.extras, limit: o.limit }; const N = s.joints.length - 1; s.joints.forEach((q, i) => { const t = Math.min(1, i / (N - 1)); if (o.stiff) q.stiffness = i < (o.root || 0) ? o.rootStiff : mix(o.stiff, t); if (o.grav) q.gravityPower = mix(o.grav, t); if (o.drag) q.dragForce = mix(o.drag, t) }) }
let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); const h = Buffer.from(b.subarray(0, 20)); h.writeUInt32LE(20 + j.length + rest.length, 8); h.writeUInt32LE(j.length, 12); fs.writeFileSync(OUT, Buffer.concat([h, j, rest])); console.log(`改了 ${m} 束、碰撞膠囊 ${sb.colliders.length} 顆，1 單位 = ${(k0 * 100).toFixed(3)} 公分`)
