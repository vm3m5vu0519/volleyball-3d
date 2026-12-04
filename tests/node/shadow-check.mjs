// 影子王牌檢查：全國大賽打白鷺學院，影子王牌（白鳥雅）有沒有裝上網路、每次扣球和發球是不是照網路決定、舉球員給她幾成的球、落點分得多散。
//   node tests/node/shadow-check.mjs [--n 場數] [--school bailu]
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--n', 4), SCH = opt('--school', 'bailu');
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH } = sim, { POLICY } = await sim.imp('sim/ai/policy.js');
const cnt = { atk: 0, srv: 0, sets: 0, toShadow: 0 }, cells = {}, wins = [];
for (let m = 0; m < N; m++) {
  reseed(77 + m); MATCH.mode = 'tour'; MATCH.school = SCH; S.team = 4; lineup.prep.side = 0; lineup.prep.role = 'oh'; newGame();
  const sh = W.players.find(p => p.traits && p.traits.includes('shadow'));
  if (m === 0) console.log('影子王牌：' + (sh ? `${sh.ch.name}（${sh.role}）` : '沒有') + '　插座：' + (POLICY.atk ? '已裝上' : '空的'));
  const A = POLICY.atk, Sv = POLICY.srv;
  if (A) { POLICY.atk = (p, B) => { const r = A(p, B); cnt.atk++; const k = r ? (r.k === 'tip' ? '吊' : '扣') + (r.d < 3.2 ? '短' : r.d < 6 ? '中' : '深') : '原本'; cells[k] = (cells[k] || 0) + 1; return r; }; POLICY.srv = p => { cnt.srv++; return Sv(p); }; }
  const MB = makeMimic(G, MIMIC_P); let ls = -1;
  for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break;
    const B = W.ball; if (B && B.setInfo && B.serial !== ls && B.lastTeam !== W.ME) { ls = B.serial; cnt.sets++; if (B.setInfo.hitter === sh) cnt.toShadow++; } }
  wins.push(W.score[W.ME] + ':' + W.score[1 - W.ME]);
}
console.log(`${N} 場 ${wins.join(' ')}　影子扣球照網路 ${cnt.atk} 次、發球 ${cnt.srv} 次；對方舉球 ${cnt.sets} 次，給影子 ${Math.round(cnt.toShadow * 100 / Math.max(1, cnt.sets))}%`);
console.log('影子扣球的分布：' + Object.entries(cells).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v * 100 / cnt.atk)}%`).join('、'));
