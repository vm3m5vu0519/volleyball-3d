// 檢查「學你」：倒影王牌（特質 mirror）和徒弟隊友（mateLv>0）真的照網路出手，沒有這些球員時決策不會被呼叫。
//   node tests/node/shadow-me.mjs
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH } = sim, { POLICY } = await sim.imp('sim/ai/policy.js');
function run(label, setup) {
  reseed(77); MATCH.mode = 'free'; S.diff = 'normal'; S.win = 15; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame(); setup();
  const c = { 倒影扣: 0, 倒影發: 0, 徒弟扣: 0, 徒弟照原本: 0, 徒弟發: 0, 其他: 0 }, a0 = POLICY.atk, s0 = POLICY.srv;
  POLICY.atk = (p, B) => { const r = a0(p, B); if (p.team !== W.ME) c.倒影扣++; else if (r) c.徒弟扣++; else c.徒弟照原本++; return r; };
  POLICY.srv = p => { const r = s0(p); if (p.team !== W.ME) c.倒影發++; else if (r) c.徒弟發++; return r; };
  const MB = makeMimic(G, MIMIC_P); for (let f = 0; f < 60 * 60 * 20; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; }
  POLICY.atk = a0; POLICY.srv = s0; console.log(label, W.score.join(':'), JSON.stringify(c)); return c;
}
const none = run('沒有人用', () => {});
const mir = run('對面右攻是倒影', () => { const p = W.players.find(q => q.team !== W.ME && q.role === 'op'); p.traits = ['mirror']; });
const app = run('隊友 5 級', () => { for (const p of W.players) if (p.team === W.ME && !p.human) p.mateLv = 5; });
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const ok = sum(none) === 0 && mir.倒影扣 > 0 && mir.倒影發 > 0 && app.徒弟扣 > 0 && app.徒弟照原本 > 0;
console.log(ok ? '通過' : '失敗'); process.exit(ok ? 0 : 1);
