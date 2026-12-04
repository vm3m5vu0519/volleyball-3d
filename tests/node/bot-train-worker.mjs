// bot-train.mjs 的工人：用一組參數讓腳本對電腦打幾場，回報得分、失分、勝場。
import { parentPort } from 'node:worker_threads';
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH } = sim;
export function evalBot(P, { N = 8, seed0 = 1, diff = 'god' } = {}) { let f = 0, a = 0, won = 0; const sc = [];
  for (let m = 0; m < N; m++) { reseed(seed0 + m); MATCH.mode = 'free'; S.diff = diff; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame();
    const MB = makeMimic(G, { ...MIMIC_P, ...P }); for (let i = 0; i < 60 * 60 * 30; i++) { MB.think(); if (!sim.step() || W.state === 'over') break; }
    const x = W.score[W.ME], y = W.score[1 - W.ME]; f += x; a += y; if (x > y) won++; sc.push(x + ':' + y); }
  return { f: f / N, a: a / N, won, N, sc }; }
if (parentPort) { parentPort.on('message', m => { if (m.type === 'run') parentPort.postMessage({ type: 'res', id: m.id, r: evalBot(m.P, m.opts) }); }); parentPort.postMessage({ type: 'ready' }); }
