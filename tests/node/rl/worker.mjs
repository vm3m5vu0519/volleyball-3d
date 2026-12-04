// 多核心收集經驗：每個 worker 自己開一份模擬，收到網路權重就打幾場，把經驗送回 train.mjs。
import { parentPort } from 'node:worker_threads';
import { rlEnv, collect } from './collect.mjs';
const env = await rlEnv(4);
parentPort.on('message', m => {
  if (m.type !== 'run') return;
  const r = collect(env, m.nets, m.opts);
  const pack = arr => arr.map(s => ({ x: Array.from(s.x), a: s.a, R: s.R }));
  parentPort.postMessage({ type: 'done', out: { atk: pack(r.out.atk), srv: pack(r.out.srv) }, st: r.st });
});
parentPort.postMessage({ type: 'ready' });
