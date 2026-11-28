// 托給已經起跳的攻手：人貼在網前、還帶著往前的速度時，球不能被送過網（2026-11-28 使用者回報）
// 用法：node --no-warnings tests/node/air-set.mjs
import { createSim } from './headless.mjs';
const sim = await createSim({ seed: 3 }), { W } = sim, { doSet, airQuickT } = await sim.imp('sim/actions/set.js'), { sd, team } = await sim.imp('sim/world.js'), { timeToApex } = await sim.imp('sim/player/motion.js');
let bad = 0, n = 0;
for (let k = 0; k < 40; k++) { sim.newMatch(); let ok = false;
  for (let i = 0; i < 6000 && sim.step(); i++) { const b = W.ball; if (W.state === 'play' && b && b.touches === 1 && b.setter && b.setter.role === 'set' && b.y > 2) { ok = true; break; } }
  if (!ok) continue; const b = W.ball, s = b.setter, t = s.team, h = team(t).find(p => p.role === 'mb'), d = sd(t);
  Object.assign(h, { x: d * (.3 + .4 * Math.random()), z: s.z - .8, y: .5, vy: 2.2, vx: -d * (1 + 2 * Math.random()), vz: 0, yaw: Math.atan2(-d, 0), stun: 0, human: k % 2 === 0 });
  Object.assign(b, { x: s.x, z: s.z, y: 2.3, setPlan: { h, type: 'quick' }, passQ: .9, bumpSet: false });
  const old = h.x + h.vx * airQuickT(h, timeToApex(h)) + Math.sin(h.yaw) * .3; doSet(s, .9); if (!b.setInfo || b.setInfo.hitter !== h) continue;
  const tt = airQuickT(h, timeToApex(h)), x = b.x + b.vx * tt; n++; if (x * d < .44) { bad++; console.log(`✗ 球送到 x=${x.toFixed(2)}（${t} 隊，自己這邊是 ${d > 0 ? '正' : '負'}）`); }
  else if (k < 6) console.log(`攻手 x=${h.x.toFixed(2)}、速度 ${h.vx.toFixed(1)}｜以前會送到 ${old.toFixed(2)}${old * d < 0 ? '（過網）' : old * d < .2 ? '（掛網）' : ''} → 現在 ${x.toFixed(2)}`); }
console.log(bad ? `✗ ${bad}／${n} 次送過網或貼網` : `✓ ${n} 次都留在自己這邊（離網至少 0.45 公尺）`); process.exit(bad ? 1 : 0);
