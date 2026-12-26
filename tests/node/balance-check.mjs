// 攻防平衡量測：電腦對電腦、不開瀏覽器、固定種子。各攻擊方式的得分率照攔網人數分、攔網結果、吊球、回合長度、死球時間。
//   node --no-warnings tests/node/balance-check.mjs --team 4 --diff normal --points 600 [--seed 1] [--side opp|me|all] [--json 檔]
//   VB_SRC=<資料夾> 可以換成別份 src（量改之前的版本）
import fs from 'node:fs';
import { createSim } from './headless.mjs';
import { makeCollector, report } from './balance-collect.mjs';
const av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf(k); return i < 0 ? d : av[i + 1]; };
const N = +opt('--points', 600), team = +opt('--team', 4), diff = opt('--diff', 'normal'), seed = +opt('--seed', 1);
const sim = await createSim({ seed, diff, teamSize: team }), C = await makeCollector(sim), t0 = Date.now(); let steps = 0, wins = [0, 0], sc = [0, 0], g = 0;
sim.newMatch();
while (C.pts < N && Date.now() - t0 < +opt('--max', 540) * 1000) {
  steps++; const ok = sim.step(), r = C.tick();
  if (!ok || r === 'stuck') { g++; const s = sim.W.score; wins[s[0] > s[1] ? 0 : 1]++; sc[0] += s[0]; sc[1] += s[1]; sim.newMatch(); }
}
const side = opt('--side', 'all'), all = C.atk; if (side !== 'all') C.atk = all.filter(a => a.team === (side === 'me' ? 0 : 1));
console.log(report(C, `${team} 人制 ${diff}（種子 ${seed}）${side === 'all' ? '' : side === 'me' ? '紅隊' : '藍隊（對手）'}`));
console.log(`  ${g} 場 紅:藍 勝 ${wins.join(':')}　平均 ${(sc[0] / Math.max(1, g)).toFixed(1)}:${(sc[1] / Math.max(1, g)).toFixed(1)}　跑了 ${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify({ ...C, atk: all }));
