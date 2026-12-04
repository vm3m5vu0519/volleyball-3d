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
// 獎勵（2026-12-04 第一次試跑：只看這一分輸贏，一下子就變成 91% 打同一格、得分率沒上升）：
//   這一球的直接結果（imm）：扣完／發完直接得分 +1；對方碰到但沒辦法反攻、球送回來 +.3；對方反攻 −.3；自己失誤或這一球之後就輸了 −1
//   ＋ 這一分最後的輸贏 × wFinal（越前面的決定打越多折）
//   − 重複：這一隊最近 HN 次用了幾成同一個動作 × wRep（逼它換招）
export const RW = { wFinal: .3, wRep: .6, HN: 8 };
export function collect(env, netsIn, { N = 2, seed0 = 1, diff = 'normal', greedy = false, gamma = .85 } = {}) {
  const { sim, G, newGame, lineup, POLICY } = env, { W, S, MATCH, HOOKS } = sim;
  const nets = { atk: netsIn.atk && (netsIn.atk.L[0].W instanceof Float64Array ? netsIn.atk : netFromJSON(netsIn.atk)), srv: netsIn.srv && (netsIn.srv.L[0].W instanceof Float64Array ? netsIn.srv : netFromJSON(netsIn.srv)) };
  const rnd = Math.random, out = { atk: [], srv: [] }, st = { pts: 0, aiPts: 0, matches: 0, aiWins: 0, atkN: 0, srvN: 0, acts: new Array(19).fill(0) };
  let rally = [], pd = null, hist = { atk: [], srv: [] };
  const freq = (k, n) => { const h = hist[k], f = new Array(n).fill(0); for (const a of h) f[a] += 1 / RW.HN; return f; };
  const note = (k, a) => { const h = hist[k]; const rep = h.filter(x => x === a).length / RW.HN; h.push(a); if (h.length > RW.HN) h.shift(); return rep; };
  const pick = (net, x) => { const { p } = forward(net, x); let a; if (greedy) { a = 0; for (let j = 1; j < p.length; j++) if (p[j] > p[a]) a = j; } else a = sample(p, rnd); return a; };
  POLICY.who = p => p.team !== W.ME;
  POLICY.atk = nets.atk ? (p, B) => { const x = atkFeat(G, p, B, freq('atk', 19)), a = pick(nets.atk, x), s = { k: 'atk', x, a, rep: note('atk', a), imm: null }; close(); pd = s; rally.push(s); st.atkN++; st.acts[a]++; return atkAct(G, p, a, rnd); } : null;
  POLICY.srv = nets.srv ? p => { const x = srvFeat(G, p, freq('srv', 10)), a = pick(nets.srv, x), s = { k: 'srv', x, a, rep: note('srv', a), imm: null }; close(); pd = s; rally.push(s); st.srvN++; return srvAct(G, p, a, rnd); } : null;
  const close = v => { if (pd && pd.imm === null) pd.imm = v === undefined ? (pd.ctr ? -.3 : .3) : v; pd = null; };
  const orig = HOOKS.point;
  HOOKS.point = (w, why) => { if (W.state === 'play') { const r = w !== W.ME ? 1 : -1; st.pts++; if (r > 0) st.aiPts++; close(r);
      for (let i = rally.length - 1, g = 1; i >= 0; i--, g *= gamma) { const s = rally[i]; out[s.k].push({ x: s.x, a: s.a, R: (s.imm ?? 0) + RW.wFinal * r * g - RW.wRep * s.rep }); } rally = []; } return orig(w, why); };
  try {
    for (let m = 0; m < N; m++) {
      reseed(seed0 + m); MATCH.mode = 'free'; S.diff = diff; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame(); rally = [];
      const MB = makeMimic(G, MIMIC_P);
      hist = { atk: [], srv: [] };
      for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; if (W.state !== 'play' && rally.length && W.state !== 'point') { rally = []; pd = null; }
        const B = W.ball; if (pd && B && W.state === 'play') { if (B.lastTeam === W.ME && (B.atk || B.tip)) pd.ctr = 1; else if (B.lastTeam !== W.ME && B.lastTeam !== null && B.touches >= 1 && B.lastP && !B.lastP.human && Math.sign(B.x) === Math.sign(B.lastP.x) && B.serial !== pd.ser0) { if (pd.ser0 === undefined) pd.ser0 = B.serial; else close(); } } }
      st.matches++; if (W.score[1 - W.ME] > W.score[W.ME]) st.aiWins++;
    }
  } finally { HOOKS.point = orig; POLICY.atk = POLICY.srv = POLICY.who = null; }
  return { out, st };
}
