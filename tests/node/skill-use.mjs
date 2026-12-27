// 技能使用統計：全電腦對打，每張主動技能發動幾次、平均一場每人發動幾次、量表有沒有存起來
// 用法：node --no-warnings tests/node/skill-use.mjs [幾場=6] [難度=hell]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 6, diff = process.argv[3] || 'hell', sim = await createSim({ seed: 3 }), { W } = sim, { TS } = await sim.imp('model/loadout.js');
const use = {}, eq = {}; let acts = 0, pl = 0, pts = 0, maxSk = 0;
for (let m = 0; m < N; m++) { sim.newMatch({ diff }); for (const p of W.players) for (const k of [p.eq, p.eq2]) if (k) eq[k] = (eq[k] || 0) + 1; let ps = W.players;
  for (let i = 0; i < 4e6; i++) { if (!sim.step()) break; if (i % 600 === 0) for (const p of W.players) maxSk = Math.max(maxSk, p.sk || 0); }
  for (const p of ps) { pl++; for (const k in (p.skN || {})) { use[k] = (use[k] || 0) + p.skN[k]; acts += p.skN[k]; } } pts += W.score[0] + W.score[1]; }
console.log(`${N} 場（${diff}），共 ${pts} 分：每人每場發動 ${(acts / pl).toFixed(1)} 次；量表最高存到 ${Math.floor(maxSk)}`);
for (const k of Object.keys(eq)) console.log(`  ${k}「${TS[k] ? TS[k].name : '不認得'}」：帶上場 ${eq[k]} 人次，發動 ${use[k] || 0} 次`);
const no = Object.keys(eq).filter(k => !use[k] && eq[k] > 1); if (no.length) console.log(`帶了 2 人次以上卻從來沒發動：${no.map(k => k + '「' + TS[k].name + '」').join('、')}`);
process.exit(0);
