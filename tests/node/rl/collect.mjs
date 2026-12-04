// 收集經驗：照使用者打法的腳本（bots/mimic.mjs）當真人，對面電腦的扣球和發球落點由網路決定（sim/ai/policy.js 插座），
// 每一分結束時，這一分裡網路做過的每個決定都記下「贏了沒」。給 train.mjs（單執行緒）和 worker.mjs（多核心）用。
import { reseed } from '../headless.mjs';
import { mimicEnv } from '../mimic-play.mjs';
import { makeMimic, MIMIC_P } from '../bots/mimic.mjs';
import { forward, sample, netFromJSON } from './nn.mjs';
import { atkFeat, atkAct, srvFeat, srvAct } from './feat.mjs';
export async function rlEnv(TEAM = 4) {
  const env = await mimicEnv(TEAM), { sim } = env, { POLICY } = await sim.imp('sim/ai/policy.js');
  return { ...env, POLICY };
}
// nets：{atk, srv}（JSON 或已還原的）；opts.greedy：每次挑機率最高的（評估用）；opts.diff：電腦難度
export function collect(env, netsIn, { N = 2, seed0 = 1, diff = 'normal', greedy = false, gamma = .85 } = {}) {
  const { sim, G, newGame, lineup, POLICY } = env, { W, S, MATCH, HOOKS } = sim;
  const nets = { atk: netsIn.atk && (netsIn.atk.L[0].W instanceof Float64Array ? netsIn.atk : netFromJSON(netsIn.atk)), srv: netsIn.srv && (netsIn.srv.L[0].W instanceof Float64Array ? netsIn.srv : netFromJSON(netsIn.srv)) };
  const rnd = Math.random, out = { atk: [], srv: [] }, st = { pts: 0, aiPts: 0, matches: 0, aiWins: 0, atkN: 0, srvN: 0, acts: new Array(18).fill(0) };
  let rally = [];
  const pick = (net, x) => { const { p } = forward(net, x); let a; if (greedy) { a = 0; for (let j = 1; j < p.length; j++) if (p[j] > p[a]) a = j; } else a = sample(p, rnd); return a; };
  POLICY.who = p => p.team !== W.ME;
  POLICY.atk = nets.atk ? (p, B) => { const x = atkFeat(G, p, B), a = pick(nets.atk, x); rally.push({ k: 'atk', x, a }); st.atkN++; st.acts[a]++; return atkAct(G, p, a, rnd); } : null;
  POLICY.srv = nets.srv ? p => { const x = srvFeat(G, p), a = pick(nets.srv, x); rally.push({ k: 'srv', x, a }); st.srvN++; return srvAct(G, p, a, rnd); } : null;
  const orig = HOOKS.point;
  HOOKS.point = (w, why) => { if (W.state === 'play') { const r = w !== W.ME ? 1 : -1; st.pts++; if (r > 0) st.aiPts++;
      for (let i = rally.length - 1, g = 1; i >= 0; i--, g *= gamma) { const s = rally[i]; out[s.k].push({ x: s.x, a: s.a, R: r * g }); } rally = []; } return orig(w, why); };
  try {
    for (let m = 0; m < N; m++) {
      reseed(seed0 + m); MATCH.mode = 'free'; S.diff = diff; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame(); rally = [];
      const MB = makeMimic(G, MIMIC_P);
      for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; if (W.state !== 'play' && rally.length && W.state !== 'point') rally = []; }
      st.matches++; if (W.score[1 - W.ME] > W.score[W.ME]) st.aiWins++;
    }
  } finally { HOOKS.point = orig; POLICY.atk = POLICY.srv = POLICY.who = null; }
  return { out, st };
}
