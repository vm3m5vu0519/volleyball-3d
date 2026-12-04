// 把「照使用者打法的腳本」練到能贏修羅：多核心不斷對修羅打，每一輪試幾組改過的參數，留下平均分差最好的。
// 2026-12-04 使用者：「你要訓練到能用這個腳本打贏修羅電腦，打完之後要能將修羅電腦分差打到跟我一樣 25:8」。
//   node tests/node/bot-train.mjs [--min 分鐘] [--workers 核心數] [--n 每組打幾場] [--diff god] [--resume 參數檔]
//   輸出：out/rl/bot-best.json（參數＋成績）、out/rl/bot-train.log
import fs from 'node:fs';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { MIMIC_P } from './bots/mimic.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const MIN = +opt('--min', 60), NW = +opt('--workers', Math.max(2, os.cpus().length - 2)), N = +opt('--n', 10), DIFF = opt('--diff', 'god'), RES = opt('--resume', null);
fs.mkdirSync('out/rl', { recursive: true }); const LOG = 'out/rl/bot-train.log', BEST = 'out/rl/bot-best.json', log = s => { fs.appendFileSync(LOG, s + '\n'); console.log(s); };
// 可以調的東西和範圍（srvD／srvZ／dw0／dw1 會換算成腳本的 srvDepth／srvSide／depthW）
const SPACE = { srvD: [7.6, 9.1], srvZ: [3, 4.55], srvJF: [0, 1], srvSmart: [0, 1], dw0: [0, 1], dw1: [0, 1], crossP: [0, 1], aimTau: [.2, 3], preRun: [.15, .8], jumpD: [1.2, 3.6], runK: [.45, 1], runC: [0, .5], jSlack: [0, .35], jumpToHit: [.3, .65],
  waitD: [3.8, 6.2], rcvD: [4.4, 7.4], defD: [3, 7.5], defMix: [0, 1], rcvLead: [.08, .3], greedy: [0, 4], diveEarly: [0, 1], block: [0, 1], callP: [0, 1] };
const BIN = { srvSmart: 1, diveEarly: 1 }, keys = Object.keys(SPACE);
const toP = t => { const P = {}; for (const k of keys) if (!['srvD', 'srvZ', 'dw0', 'dw1'].includes(k)) P[k] = BIN[k] ? (t[k] > .5 ? 1 : 0) : t[k];
  P.srvDepth = [t.srvD - .1, t.srvD + .1]; P.srvSide = [t.srvZ - .1, t.srvZ + .1]; const a = t.dw0, b = t.dw1 * (1 - a); P.depthW = [a, b, 1 - a - b]; return P; };
let cur = RES ? JSON.parse(fs.readFileSync(RES, 'utf8')).theta : { srvD: 8.95, srvZ: 4.4, srvJF: 1, srvSmart: 0, dw0: MIMIC_P.depthW[0], dw1: MIMIC_P.depthW[1] / (1 - MIMIC_P.depthW[0]), crossP: MIMIC_P.crossP, aimTau: MIMIC_P.aimTau, preRun: MIMIC_P.preRun, jumpD: MIMIC_P.jumpD, runK: MIMIC_P.runK, runC: MIMIC_P.runC, jSlack: MIMIC_P.jSlack, jumpToHit: MIMIC_P.jumpToHit,
  waitD: MIMIC_P.waitD, rcvD: MIMIC_P.rcvD, defD: MIMIC_P.defD, defMix: .5, rcvLead: MIMIC_P.rcvLead, greedy: 1.5, diveEarly: 0, block: 0, callP: MIMIC_P.callP };
const mutate = t => { const o = { ...t }, n = 1 + (Math.random() < .5) + (Math.random() < .2); for (let i = 0; i < n; i++) { const k = keys[Math.floor(Math.random() * keys.length)], [lo, hi] = SPACE[k];
    o[k] = BIN[k] ? (o[k] > .5 ? 0 : 1) : +Math.min(hi, Math.max(lo, o[k] + (Math.random() * 2 - 1) * (hi - lo) * (Math.random() < .3 ? .4 : .15))).toFixed(3); } return o; };
const Wk = []; for (let i = 0; i < NW; i++) Wk.push(new Worker(new URL('./bot-train-worker.mjs', import.meta.url)));
await Promise.all(Wk.map(w => new Promise(r => w.once('message', m => m.type === 'ready' && r()))));
const run = (w, t, seed0) => new Promise(r => { w.once('message', m => r(m.r)); w.postMessage({ type: 'run', P: toP(t), opts: { N, seed0, diff: DIFF } }); });
log(`開始：${new Date().toLocaleString()}　${NW} 個核心、每組 ${N} 場、對手 ${DIFF}${RES ? '　接續 ' + RES : ''}`);
const t0 = Date.now(); let gen = 0, seed = 20000, sum = 0, cnt = 0, wonS = 0, fS = 0, aS = 0;   // 目前這組參數累積打過的成績
const save = () => fs.writeFileSync(BEST, JSON.stringify({ theta: cur, params: toP(cur), margin: sum / cnt, f: fS / cnt, a: aS / cnt, winRate: wonS / cnt, matches: cnt, gen, at: new Date().toISOString() }, null, 1));
while (Date.now() - t0 < MIN * 60000) {
  gen++; seed += N; const cands = Wk.slice(1).map(() => mutate(cur)), res = await Promise.all([run(Wk[0], cur, seed), ...cands.map((c, i) => run(Wk[i + 1], c, seed))]);
  const m = r => r.f - r.a, base = res[0]; sum += m(base) * N; cnt += N; wonS += base.won; fS += base.f * N; aS += base.a * N;
  let bi = -1; for (let i = 1; i < res.length; i++) if (bi < 0 || m(res[i]) > m(res[bi])) bi = i;
  const avg = sum / cnt, ok = m(res[bi]) > m(base) + 1 && m(res[bi]) > avg + 1.5;
  log(`#${gen}　${Math.round((Date.now() - t0) / 60000)} 分　目前 ${base.f.toFixed(1)}:${base.a.toFixed(1)}（累積 ${cnt} 場平均分差 ${avg.toFixed(2)}、勝率 ${Math.round(wonS / cnt * 100)}%）　最好的候選 ${res[bi].f.toFixed(1)}:${res[bi].a.toFixed(1)}${ok ? '　✓ 換：' + keys.filter(k => cands[bi - 1][k] !== cur[k]).map(k => `${k} ${cur[k]}→${cands[bi - 1][k]}`).join('、') : ''}`);
  if (ok) { // 候選要再打一輪不同的球確認（運氣好的不算）
    seed += N; const [c2, b2] = await Promise.all([run(Wk[0], cands[bi - 1], seed), run(Wk[1], cur, seed)]); sum += m(b2) * N; cnt += N; wonS += b2.won; fS += b2.f * N; aS += b2.a * N;
    const cm = (m(res[bi]) + m(c2)) / 2; if (cm > sum / cnt + .8) { log(`　　確認 ${c2.f.toFixed(1)}:${c2.a.toFixed(1)}（兩輪平均分差 ${cm.toFixed(2)}）→ 採用`); cur = cands[bi - 1]; sum = (m(res[bi]) + m(c2)) * N; cnt = 2 * N; wonS = res[bi].won + c2.won; fS = (res[bi].f + c2.f) * N; aS = (res[bi].a + c2.a) * N; } else log(`　　確認 ${c2.f.toFixed(1)}:${c2.a.toFixed(1)} → 不夠好，不換`); }
  save();
}
log(`結束：${gen} 輪，平均 ${(fS / cnt).toFixed(1)}:${(aS / cnt).toFixed(1)}（${cnt} 場，分差 ${(sum / cnt).toFixed(2)}、勝率 ${Math.round(wonS / cnt * 100)}%）\n參數 ${JSON.stringify(toP(cur))}`);
for (const w of Wk) await w.terminate();
