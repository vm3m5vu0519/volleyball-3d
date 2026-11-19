// 攔網值不值得：AI 對 AI 打 8 場，看扣球過網時起跳攔網人數 vs 攻方得分率；加 NOBLK=1 讓兩隊都不攔網比較
//   node tests/node/fuzz/block-value.mjs [4|6]      NOBLK=1 node tests/node/fuzz/block-value.mjs 6
//   正常情況：有攔網的得分率應該比不攔網低（攔網要對防守有幫助）
import { createSim } from '../headless.mjs';
const N = +(process.argv[2] || 4);
const sim = await createSim({ seed: 11, teamSize: N }); const { W, imp, HOOKS } = sim;
const { blockRects, BSTAT } = await imp('sim/duel/attackBlock.js');const bsum=()=>Object.values(BSTAT).reduce((a,b)=>a+b,0);
let cur = null; const out = {};
const op = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play' && cur && !cur.done) { cur.done = true; cur.res = w === cur.atkT ? 'kill' : 'lose'; } return op(w, why); };
for (let g = 0; g < 8; g++) { sim.newMatch({ win: 25 });
  while (true) { const B0 = bsum(), b = W.ball, pre = b ? b.x : 0, atk = b && b.atk, lt = b && b.lastTeam;
    if (process.env.NOBLK) for (const q of W.players) { if (W.ball) q.blockTried = W.ball.serial; if (q.y === 0) q.jumpAt = 0; } if (!sim.step()) break; const nb = W.ball; if (!nb || W.state !== 'play') { if (cur && !cur.done) { cur.done = true; cur.res = 'other'; } continue; }
    if (atk && pre * nb.x <= 0 && pre !== nb.x && lt !== null && (!cur || cur.done || cur.serial !== nb.serial)) { if (cur && !cur.done) cur.res = 'other';
      const defT = 1 - lt; cur = { b0: B0, atkT: lt, n: blockRects(defT).length, serial: nb.serial, v: Math.hypot(nb.vx, nb.vy, nb.vz) }; (out[cur.n] = out[cur.n] || []).push(cur); }
    if (cur && !cur.done && cur.touch === undefined && Math.abs(nb.x) > 1.5) { cur.touch = bsum() > cur.b0; const L = W.players.filter(q => q.team !== cur.atkT && q.y < .1 && Math.abs(q.x) > 1.6); cur.dig = L.length; }
    if (cur && !cur.done && nb.lastTeam === 1 - cur.atkT && nb.touches >= 2) { cur.done = true; cur.res = 'dug'; }
  } }
const all = Object.values(out).flat(); console.log(N + '人制', process.env.NOBLK ? '不攔網' : '正常攔網', '扣球過網', all.length, '得分', (all.filter(c => c.res === 'kill').length / all.length * 100).toFixed(1) + '%', '被救起', (all.filter(c => c.res === 'dug').length / all.length * 100).toFixed(1) + '%');
if (!process.env.NOBLK) for (const [k, a] of Object.entries(out)) for (const t of [false, true]) { const b = a.filter(c => !!c.touch === t); if (b.length) console.log('  攔網', k, '人', t ? '碰到手' : '沒碰到', 'n', b.length, '得分', (b.filter(c => c.res === 'kill').length / b.length * 100).toFixed(0) + '%', '後場防守', (b.reduce((s, c) => s + (c.dig || 0), 0) / b.length).toFixed(1) + ' 人'); }
