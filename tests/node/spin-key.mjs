// 滑鼠左鍵＝左旋扣球、右鍵＝右旋扣球：打出去的球要往相反方向彎。不用瀏覽器：node tests/node/spin-key.mjs（VB_SRC 換成別份 src 可以量舊版）
import { createSim } from './headless.mjs';
const sim = await createSim({ seed: 3 }), { W, imp } = sim;
const { INTENT } = await imp('sim/intent.js'), { newGame } = await imp('sim/rules/rally.js'), { update } = await imp('sim/step.js');
const trig = new Set();
const shot = key => { newGame(); const p = W.players.find(q => q.human), s = Math.sign(p.x), sgn = key === 'atk' ? -1 : 1;
  INTENT.local = INTENT.cur = { yaw: 0, pitch: .3, fwd: { x: -s, z: 0 }, aim: { x: -s * 6, z: 0, ok: true }, A: () => false, T: k => trig.has(k), spinNow: () => [0, 0], spinBtn: () => trig.has('rcv') && !trig.has('atk') ? 1 : -1, consume() { trig.clear(); } };
  const set = W.players.find(q => q.team === p.team && q !== p);
  for (const q of W.players) if (q.team !== p.team) { q.x = -s * 8.5; q.z = 4; q.stun = 9; }
  W.state = 'play'; Object.assign(p, { x: s * 1.6, ox: s * 1.6, z: 0, oz: 0, y: .75, oy: .75, vy: .4, vx: 0, vz: 0, yaw: Math.atan2(-s, 0), jk: 'atk', swingReq: null, hitDone: false, charging: false, dive: 0, rec: 0, stun: 0 });
  Object.assign(W.ball, { x: s * 1.35, y: 3.1, z: 0, vx: 0, vy: -.3, vz: 0, lastTeam: p.team, touches: 2, lastP: set, setInfo: { hitter: p, type: 'high' }, toss: false, serve: false, dead: false, atk: false, held: null });
  trig.add(key); let hit = false, vz0 = 0, z0 = 0, n = 0; for (let i = 0; i < 40; i++) { update(1 / 60); const b = W.ball; if (!hit && b.lastP === p) { hit = true; vz0 = b.vz; z0 = b.z; n = 0; } if (hit && ++n === 12) return { req: p.spinReq, 彎: +((b.vz - vz0)).toFixed(3), 側旋: b.spS, 球速: +Math.hypot(b.vx, b.vy, b.vz).toFixed(2) }; }
  return { req: p.spinReq, hit }; };
const L = shot('atk'), R = shot('rcv'); console.log('左鍵', L, '右鍵', R);
const good = L.彎 * R.彎 < 0; console.log(good ? '✓ 左右鍵往相反方向彎' : '✗ 左右鍵沒有相反'); process.exit(good ? 0 : 1);
