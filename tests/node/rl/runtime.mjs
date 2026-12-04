// 把訓練好的網路裝進遊戲的插座（sim/ai/policy.js），照機率抽（不是每次挑最好的，保持多變）。評估、觀看用。
import { forward, sample, netFromJSON } from './nn.mjs';
import { atkFeat, atkAct, srvFeat, srvAct, ATK_N, SRV_N } from './feat.mjs';
export function installPolicy(G, POLICY, json, { who = p => p.team !== G.W.ME, HN = 8, temp = 1, rnd = Math.random } = {}) {
  const nets = { atk: netFromJSON(json.atk), srv: netFromJSON(json.srv) }, hist = { atk: [], srv: [] }, used = { atk: new Array(ATK_N).fill(0), srv: new Array(SRV_N).fill(0) };
  const freq = (k, n) => { const f = new Array(n).fill(0); for (const a of hist[k]) f[a] += 1 / HN; return f; };
  const pick = (k, x) => { let { p } = forward(nets[k], x); if (temp !== 1) { p = p.map(v => Math.pow(v, 1 / temp)); const s = p.reduce((a, b) => a + b, 0); p = p.map(v => v / s); } const a = sample(p, rnd); hist[k].push(a); if (hist[k].length > HN) hist[k].shift(); used[k][a]++; return a; };
  POLICY.who = who;
  POLICY.atk = (p, B) => atkAct(G, p, pick('atk', atkFeat(G, p, B, freq('atk', ATK_N))), rnd);
  POLICY.srv = p => srvAct(G, p, pick('srv', srvFeat(G, p, freq('srv', SRV_N))), rnd);
  return { used, reset() { hist.atk = []; hist.srv = []; }, remove() { POLICY.atk = POLICY.srv = POLICY.who = null; } };
}
