// 訓練「針對你」的電腦：對手是照使用者打法的腳本，網路決定對面電腦的扣球、發球落點，贏一分 +1、輸 −1（越後面的決定算越多），加熵獎勵保持多變。
// 2026-12-04 使用者：要訓練「好玩的電腦」，之後做成全國大賽的影子王牌（學你、針對你都要）。
//   node tests/node/rl/train.mjs [--min 跑幾分鐘] [--workers 幾個核心] [--n 每個核心每輪打幾場] [--ent 熵係數] [--lr 學習率] [--resume 檔案]
//   輸出：out/rl/policy-latest.json、policy-best.json、train.log
import fs from 'node:fs';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { makeNet, netToJSON, netFromJSON, grads, makeAdam, adamStep } from './nn.mjs';
import { ATK_IN, ATK_N, SRV_IN, SRV_N } from './feat.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const MIN = +opt('--min', 60), NW = +opt('--workers', Math.max(1, os.cpus().length - 2)), NM = +opt('--n', 1), ENT = +opt('--ent', .02), LR = +opt('--lr', 2e-3), RES = opt('--resume', null);
fs.mkdirSync('out/rl', { recursive: true });
const LOG = 'out/rl/train.log', log = s => { fs.appendFileSync(LOG, s + '\n'); console.log(s); };
let nets = RES ? (o => ({ atk: netFromJSON(o.atk), srv: netFromJSON(o.srv) }))(JSON.parse(fs.readFileSync(RES, 'utf8'))) : { atk: makeNet(ATK_IN, ATK_N, [64, 64], 7), srv: makeNet(SRV_IN, SRV_N, [48, 48], 11) };
const opt2 = { atk: makeAdam(nets.atk, LR), srv: makeAdam(nets.srv, LR) };
const W = []; for (let i = 0; i < NW; i++) W.push(new Worker(new URL('./worker.mjs', import.meta.url)));
await Promise.all(W.map(w => new Promise(r => w.once('message', m => m.type === 'ready' && r()))));
log(`開始：${new Date().toLocaleString()}　${NW} 個核心、每輪每核 ${NM} 場、熵 ${ENT}、學習率 ${LR}${RES ? '　接續 ' + RES : ''}`);
const t0 = Date.now(); let it = 0, seed = 1000, best = -1, ema = null;
const runAll = () => Promise.all(W.map(w => new Promise(r => { w.once('message', m => r(m)); w.postMessage({ type: 'run', nets: { atk: netToJSON(nets.atk), srv: netToJSON(nets.srv) }, opts: { N: NM, seed0: seed += 37 } }); })));
const update = (k, S) => { if (S.length < 8) return { n: S.length, ent: NaN };
  const m = S.reduce((a, s) => a + s.R, 0) / S.length, sdv = Math.sqrt(S.reduce((a, s) => a + (s.R - m) ** 2, 0) / S.length) || 1;
  const B = S.map(s => ({ x: Float64Array.from(s.x), a: s.a, adv: (s.R - m) / sdv }));
  const { G, ent } = grads(nets[k], B, ENT); adamStep(nets[k], opt2[k], G); return { n: S.length, ent }; };
while (Date.now() - t0 < MIN * 60000) {
  it++; const res = await runAll(), A = [], Sv = [], st = { pts: 0, aiPts: 0, matches: 0, aiWins: 0, acts: new Array(19).fill(0) };
  for (const r of res) { A.push(...r.out.atk); Sv.push(...r.out.srv); for (const k of ['pts', 'aiPts', 'matches', 'aiWins']) st[k] += r.st[k]; r.st.acts.forEach((v, i) => st.acts[i] += v); }
  const ua = update('atk', A), us = update('srv', Sv), share = st.aiPts / st.pts; ema = ema === null ? share : ema * .9 + share * .1;
  const top = st.acts.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i, v]) => `${i >= 18 ? '原本' : (i >= 9 ? '吊' : '扣') + (i % 9)}:${Math.round(v * 100 / Math.max(1, A.length))}%`).join(' ');
  log(`#${it}　${Math.round((Date.now() - t0) / 60000)} 分　電腦得分率 ${(share * 100).toFixed(1)}%（平均 ${(ema * 100).toFixed(1)}%）　電腦勝 ${st.aiWins}/${st.matches}　扣球 ${ua.n}（熵 ${ua.ent.toFixed(2)}）發球 ${us.n}（熵 ${us.ent.toFixed(2)}）　最常用 ${top}`);
  const J = { atk: netToJSON(nets.atk), srv: netToJSON(nets.srv), it, share: ema, at: new Date().toISOString() };
  fs.writeFileSync('out/rl/policy-latest.json', JSON.stringify(J));
  if (it > 10 && ema > best) { best = ema; fs.writeFileSync('out/rl/policy-best.json', JSON.stringify(J)); }
}
log(`結束：${it} 輪，最好的平均電腦得分率 ${(best * 100).toFixed(1)}%`);
for (const w of W) await w.terminate();
