// 自動把「照使用者打法寫的腳本」調到像使用者：不斷模擬、比打法指標（bots/style-metrics.mjs），留下最像的參數。
// 2026-12-04 使用者：「測到他像我…不斷模擬打看看」。
//   node tests/node/mimic-tune.mjs [使用者的記錄檔] [--min 跑幾分鐘] [--n 每次試幾場]
//   結果：out/recordings/mimic-best.json（參數＋指標）、out/recordings/mimic-tune.log（每一步）
import fs from 'node:fs';
import path from 'node:path';
import { mimicEnv, playMimic } from './mimic-play.mjs';
import { MIMIC_P } from './bots/mimic.mjs';
import { styleMetrics, styleDist } from './bots/style-metrics.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const REC = pos[0] || path.join('out/recordings', fs.readdirSync('out/recordings').filter(f => /^\d{8}-\d{4}\.jsonl$/.test(f) && fs.statSync(path.join('out/recordings', f)).size > 0).sort().pop());
const MIN = +opt('--min', 30), N = +opt('--n', 3);
const user = styleMetrics(fs.readFileSync(REC, 'utf8')), info = (fs.readFileSync(REC, 'utf8').split('\n').find(l => l.includes('"k":"match"')) || '');
const m = /"info":"[^/]*\/([^,]*),[^/]*\/(\d)\/(\w+)"/.exec(info) || [], DIFF = m[1] || 'normal', TEAM = +(m[2] || 4), ROLE = m[3] || 'oh';
const LOG = 'out/recordings/mimic-tune.log', BEST = 'out/recordings/mimic-best.json';
const log = s => { fs.appendFileSync(LOG, s + '\n'); console.log(s); };
const f2 = v => Number.isFinite(v) ? v.toFixed(2) : '—';
// 可以調的參數和範圍
const SPACE = { preRun: [.15, .8], jumpD: [1.6, 3.6], runK: [.45, 1], runC: [0, .5], jSlack: [0, .35], jumpToHit: [.3, .65], aimTau: [.25, 2.5], crossP: [.15, .7], waitD: [3.8, 6.2], rcvD: [4.4, 6.6], defD: [3, 5.5], srvJF: [.5, .95], rcvLead: [.1, .3] };
const env = await mimicEnv(TEAM);
const evalP = P => { const r = playMimic(env, P, { N, DIFF, ROLE, TEAM, seed0: 500 }), mt = styleMetrics(r.lines), d = styleDist(mt, user); return { mt, d, r }; };
fs.writeFileSync(LOG, `使用者：${REC}（${DIFF}、${TEAM} 人制、${ROLE}）\n使用者指標 ${JSON.stringify(user, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)}\n`);
let best = { ...MIMIC_P }, cur = evalP(best), step = 0; const t0 = Date.now();
log(`起點　分數 ${cur.d.score}　${JSON.stringify(cur.d.parts)}`);
const keys = Object.keys(SPACE);
while (Date.now() - t0 < MIN * 60000) {
  step++; const P = { ...best }, k1 = keys[Math.floor(Math.random() * keys.length)], k2 = Math.random() < .35 ? keys[Math.floor(Math.random() * keys.length)] : null;
  for (const k of [k1, k2].filter(Boolean)) { const [lo, hi] = SPACE[k], w = (hi - lo) * (Math.random() < .3 ? .35 : .12); P[k] = +Math.min(hi, Math.max(lo, P[k] + (Math.random() * 2 - 1) * w)).toFixed(3); }
  const e = evalP(P), ok = e.d.score < cur.d.score;
  log(`#${step} ${ok ? '✓' : '　'} ${k1}${k2 ? '+' + k2 : ''} → 分數 ${e.d.score}（目前最好 ${cur.d.score}）　比數 ${f2(e.r.ptsF)}:${f2(e.r.ptsA)}`);
  if (ok) { best = P; cur = e; fs.writeFileSync(BEST, JSON.stringify({ score: cur.d.score, parts: cur.d.parts, params: best, metrics: cur.mt, user, rec: REC, steps: step }, null, 1)); }
}
log(`\n結束：${step} 步，最好分數 ${cur.d.score}\n各項（使用者／腳本）：` + Object.keys(cur.d.parts).map(k => `${k} ${f2(user[k])}/${f2(cur.mt[k])}`).join('　'));
log('參數 ' + JSON.stringify(best));
