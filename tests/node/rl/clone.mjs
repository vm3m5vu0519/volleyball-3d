// 「學你」的網路：讓照使用者打法的腳本（bots/mimic.mjs，參數是照使用者錄影調出來的 out/recordings/mimic-best.json）打很多場，
// 記下它每次扣球、發球時場上的狀況和它選的落點，用監督式學習（模仿）訓練跟影子王牌同一種網路。
// 跟 train.mjs 的差別：train.mjs 練的是「針對你」（贏你才有獎勵），這裡練的是「打得像你」。
// 真人錄影只有一場（約 30 次扣球），不夠直接訓練，所以用腳本當替身；最後拿真人那一場的落點分布來對照像不像。
//   node tests/node/rl/clone.mjs [--n 場數] [--epochs 輪數] [--diff normal]
//   輸出：out/rl/policy-me.json（之後用 tools/export-shadow.mjs 轉進遊戲）
import fs from 'node:fs';
import { reseed } from '../headless.mjs';
import { mimicEnv } from '../mimic-play.mjs';
import { makeMimic, MIMIC_P } from '../bots/mimic.mjs';
import { makeNet, netToJSON, grads, makeAdam, adamStep, forward } from './nn.mjs';
import { ATK_IN, ATK_N, SRV_IN, SRV_N, atkFeat, srvFeat, cellOf } from './feat.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--n', 120), EP = +opt('--epochs', 60), DIFF = opt('--diff', 'normal'), HN = 8;
const best = fs.existsSync('out/recordings/mimic-best.json') ? JSON.parse(fs.readFileSync('out/recordings/mimic-best.json', 'utf8')).params : {};
const P = { ...MIMIC_P, ...best };
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH } = sim, { blockRead } = await sim.imp('sim/actions/block.js');
const D = { atk: [], srv: [] }; let hist = { atk: [], srv: [] };
const freq = (k, n) => { const f = new Array(n).fill(0); for (const a of hist[k]) f[a] += 1 / HN; return f; };
const note = (k, a) => { hist[k].push(a); if (hist[k].length > HN) hist[k].shift(); };
G.hook = {
  onAtk(p, aim) { const m = G.zm(p.team), a = cellOf(Math.abs(aim.x), aim.z * m) + (aim.tip ? 9 : 0); D.atk.push({ x: atkFeat(G, p, blockRead(p.team), freq('atk', ATK_N)), a }); note('atk', a); },
  onSrv(p, aim) { const m = G.zm(p.team), a = cellOf(Math.abs(aim.x), aim.z * m); D.srv.push({ x: srvFeat(G, p, freq('srv', SRV_N)), a }); note('srv', a); },
};
const t0 = Date.now();
for (let m = 0; m < N; m++) {
  reseed(40000 + m); MATCH.mode = 'free'; S.diff = DIFF; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame(); hist = { atk: [], srv: [] };
  const MB = makeMimic(G, P); for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; }
  if ((m + 1) % 20 === 0) console.log(`收集 ${m + 1}/${N} 場　扣球 ${D.atk.length}　發球 ${D.srv.length}　${Math.round((Date.now() - t0) / 1000)} 秒`);
}
G.hook = null;
const dist = (S, n) => { const c = new Array(n).fill(0); for (const s of S) c[s.a]++; return c.map(v => +(v / S.length).toFixed(3)); };
function fit(k, nIn, nOut, hid, seed) {
  const all = D[k].map(s => ({ x: s.x, a: s.a, adv: 1 })), nv = Math.floor(all.length * .15), va = all.filter((_, i) => i % 7 === 3).slice(0, nv), tr = all.filter((_, i) => i % 7 !== 3);
  const net = makeNet(nIn, nOut, hid, seed), ad = makeAdam(net, 1e-3);
  const ev = S => { let ok = 0, ll = 0; for (const s of S) { const { p } = forward(net, s.x); let b = 0; for (let j = 1; j < p.length; j++) if (p[j] > p[b]) b = j; if (b === s.a) ok++; ll -= Math.log(Math.max(1e-9, p[s.a])); } return { acc: ok / S.length, nll: ll / S.length }; };
  let s = 12345; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let e = 0; e < EP; e++) { for (let i = tr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tr[i], tr[j]] = [tr[j], tr[i]]; }
    for (let i = 0; i < tr.length; i += 64) { const { G: g } = grads(net, tr.slice(i, i + 64), 0); adamStep(net, ad, g); }
    if ((e + 1) % 20 === 0 || e === EP - 1) { const a = ev(tr), b = ev(va); console.log(`${k} 第 ${e + 1} 輪　訓練：猜中 ${(a.acc * 100).toFixed(1)}%、損失 ${a.nll.toFixed(3)}　沒看過的：猜中 ${(b.acc * 100).toFixed(1)}%、損失 ${b.nll.toFixed(3)}`); } }
  // 網路自己抽樣時的落點分布（拿沒看過的那批狀況去抽）
  const c = new Array(nOut).fill(0); for (const s2 of va) forward(net, s2.x).p.forEach((v, j) => c[j] += v / va.length);
  return { net, val: ev(va), n: all.length, netDist: c.map(v => +v.toFixed(3)) };
}
const A = fit('atk', ATK_IN, ATK_N, [64, 64], 7), Sv = fit('srv', SRV_IN, SRV_N, [48, 48], 11);
console.log('腳本扣球落點分布（9 格重扣＋9 格吊球＋原本）', JSON.stringify(dist(D.atk, ATK_N)));
console.log('網路扣球落點分布', JSON.stringify(A.netDist));
console.log('腳本發球落點分布', JSON.stringify(dist(D.srv, SRV_N)));
console.log('網路發球落點分布', JSON.stringify(Sv.netDist));
fs.mkdirSync('out/rl', { recursive: true });
fs.writeFileSync('out/rl/policy-me.json', JSON.stringify({ atk: netToJSON(A.net), srv: netToJSON(Sv.net), it: N, share: A.val.acc, at: new Date().toISOString(), kind: 'me', samples: { atk: A.n, srv: Sv.n }, val: { atk: A.val, srv: Sv.val } }));
console.log(`寫出 out/rl/policy-me.json　扣球樣本 ${A.n}、發球樣本 ${Sv.n}`);
