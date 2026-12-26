// 扣球對攔網的博弈：固定位置，一次只改一個條件，看打穿和攔下的機率。node tests/node/duel-check.mjs
import { createSim } from './headless.mjs';
const sim = await createSim({ seed: 7 }), { W, imp } = sim;
const { newGame } = await imp('sim/rules/rally.js'), A = await imp('sim/duel/attackBlock.js');
const N = 1500, run = o => { let thru = 0, stop = 0; for (let i = 0; i < N; i++) { if (i % 300 === 0) newGame();
    const p = W.players.find(q => q.team === 0 && !q.human) , b = W.players.find(q => q.team === 1 && !q.human); for (const q of W.players) { q.y = 0; q.stun = 0; q.sp = {}; q.skS = {}; }
    const s = Math.sign(p.x) || -1; p.st = { ...p.st, pow: o.pow ?? 6 }; p.app = o.app ?? .7; p.jumpH = .9; p.y = .9 * (o.jf ?? .9); b.st = { ...b.st, blk: o.blk ?? 6 }; b.x = -s * .35; b.z = 0; b.y = .7; b.vy = o.late ?? 0;
    Object.assign(W.ball, { x: 0, y: 3, z: 0, vx: -s * 20, vy: -4, vz: 0, spS: 0, spT: 0, atk: true, tip: false, attacker: p, lastP: p, lastTeam: 0, perfect: false, touches: 3, cool: 0, toolAim: false }); W.ball.power = A.attackPower(p, o.q ?? .7, null);
    W.state = 'play'; const v0 = 20, hit = A.blockResolve(.1, b.y + 2.3, 0, 1); if (!hit) { thru++; continue; } const f = -s * W.ball.vx; if (f > 0) thru++; else stop++; }
  return `過網 ${(100 * thru / N).toFixed(0)}%　擋下 ${(100 * stop / N).toFixed(0)}%`; };
for (const [n, L] of [['一般對一般', [['', {}]]], ['助跑', [['沒助跑', { app: 0 }], ['全速助跑', { app: 1 }]]], ['擊球時機', [['差', { q: .2 }], ['完美', { q: 1 }]]], ['扣球者力量', [['3', { pow: 3 }], ['10', { pow: 10 }]]], ['攔網者屬性', [['3', { blk: 3 }], ['10', { blk: 10 }]]], ['攔網起跳', [['跳太早／太晚', { late: 3 }], ['剛好在最高點', { late: 0 }]]]]) for (const [t, o] of L) console.log(n, t, run(o));
process.exit(0);
