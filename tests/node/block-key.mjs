// 攔網跳起來後按接球鍵，手不能收回去揮臂；球已經到我方時照樣可以扣。不用瀏覽器：node tests/node/block-key.mjs
import { createSim } from './headless.mjs';
const sim = await createSim({ seed: 3 }), { W, imp } = sim;
const { INTENT } = await imp('sim/intent.js'), { newGame } = await imp('sim/rules/rally.js'), { human: H } = await imp('sim/world.js').catch(() => ({}));
const keys = new Set(), trig = new Set();
INTENT.local = INTENT.cur = { yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, A: k => keys.has(k), T: k => trig.has(k), spinNow: () => [0, 0], spinBtn: () => 0, consume() { trig.clear(); } };
let bad = 0; const ok = (c, t) => { console.log(c ? '✓' : '✗', t); if (!c) bad++; };
const { update } = await imp('sim/step.js');
const run = (mine, key, jk) => {
  newGame(); const p = W.players.find(q => q.human) || W.human; if (!p) throw new Error('沒有玩家');
  W.state = 'play'; const s = p.team ? -1 : 1, sg = Math.sign(p.x) || s;
  Object.assign(W.ball, { x: mine ? sg * 4 : -sg * 6, y: 3.5, z: 0, vx: 0, vy: 2, vz: 0, lastTeam: mine ? p.team : 1 - p.team, touches: 1, lastP: W.players.find(q => q.team === (mine ? p.team : 1 - p.team) && q !== p), toss: false, serve: false, dead: false });
  Object.assign(p, { y: .4, oy: .4, vy: 3, jk, swingReq: null, hitDone: false, charging: false, dive: 0, rec: 0, stun: 0 });
  trig.add(key); update(1 / 60); return p.swingReq; };
ok(!run(false, 'rcv', 'blk'), '攔網中、球在對方：按接球鍵不會變成扣球');
ok(!!run(false, 'atk', 'blk'), '攔網中、球在對方：按扣球鍵照樣可以揮（探頭球）');
ok(!!run(false, 'rcv', ''), '一般起跳：按接球鍵（右鍵右旋）照舊是扣球');
ok(!!run(true, 'rcv', 'blk'), '攔網後球到我方：按接球鍵照舊可以打');
console.log(bad ? bad + ' 項失敗' : '全部通過'); process.exit(bad ? 1 : 0);
