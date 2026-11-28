// 我方 AI 和對手 AI 的強弱差距：無畫面全 AI 對打，看我方（紅隊）拿幾成的分數、兩隊各自送出幾分（失誤）、各有幾位王牌
// 用法：node --no-warnings tests/node/team-gap.mjs [每種設定幾分=400] [6＝六人制]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 400, TS = +process.argv[3] === 6 ? 6 : 4;
const sim = await createSim({ seed: 7, teamSize: TS }), { W, HOOKS } = sim;
const ERR = /失誤|出界|掛網|觸網|過線|犯規|沒過|四次|連擊/;
let cur = null; HOOKS.point = (orig => (w, why) => { if (cur && W.state === 'play') { cur.pts[w]++; if (ERR.test(why || '')) cur.gift[1 - w]++; cur.why[why || '落地'] = (cur.why[why || '落地'] || 0) + 1; } return orig(w, why); })(HOOKS.point);
const CFG = [{ diff: 'normal' }, { diff: 'hard' }, { diff: 'hell' }, ...['hedi', 'gangdu', 'beichen', 'tiebi', 'cangqiong', 'wangzhe'].map(school => ({ mode: 'tour', school }))];
for (const c of CFG) { cur = { pts: [0, 0], gift: [0, 0], why: {} }; let aces = [0, 0], avg = [0, 0], g = 0;
  while (cur.pts[0] + cur.pts[1] < N) { sim.newMatch({ ...c, teamSize: TS }); g++; aces = [0, 1].map(t => W.players.filter(p => p.team === t && p.ace).length);
    avg = [0, 1].map(t => { const a = W.players.filter(p => p.team === t); return a.reduce((s, p) => s + Object.values(p.st).reduce((x, y) => x + y, 0) / Object.keys(p.st).length, 0) / a.length; });
    for (let i = 0; i < 400000 && sim.step(); i++); if (g > 200) break; }
  const n = cur.pts[0] + cur.pts[1];
  console.log(`${c.school || c.diff}｜王牌 我方 ${aces[0]}／對手 ${aces[1]}｜平均能力 ${avg[0].toFixed(1)}／${avg[1].toFixed(1)}｜我方拿 ${(cur.pts[0] / n * 100).toFixed(0)}% 的分數（${n} 分）｜送分（失誤）我方 ${(cur.gift[0] / n * 100).toFixed(0)}%／對手 ${(cur.gift[1] / n * 100).toFixed(0)}%`);
  if (process.argv.includes('why')) console.log('   ', JSON.stringify(cur.why)); }
process.exit(0);
