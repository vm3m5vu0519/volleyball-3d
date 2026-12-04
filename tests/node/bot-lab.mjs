// 實驗：腳本對電腦亂試各種發球（種類、落點）和扣球（落點、吊球、旋球），記下每一球的結果，找出對手守不住的打法。
// 2026-12-04 使用者：「訓練到能用這個腳本打贏修羅電腦」。
//   node tests/node/bot-lab.mjs [--n 場數] [--diff god] [--seed 種子] [--allsrv 1（我方的發球都讓腳本發，資料比較快）] [--out 檔名]
import fs from 'node:fs';
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--n', 10), DIFF = opt('--diff', 'god'), SEED = +opt('--seed', 3000), ALL = +opt('--allsrv', 0), OUT = opt('--out', 'out/rl/lab.jsonl');
const BOX = opt('--srvbox', null), SB = BOX && BOX.split(','), NOATK = +opt('--noatk', 0);   // --srvbox 種類,最淺,最深,離中線最近,最遠：只試這一塊；--noatk 1：扣球照腳本原本的打法
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH, HOOKS } = sim, M = G.M, sd = G.sd;
const rows = [], r2 = v => Math.round(v * 100) / 100, rnd = Math.random;
let pend = null, cur = null;   // cur：這一球腳本選了什麼；pend：已經打出去、等結果
const opps = () => W.players.filter(p => p.team !== W.ME).map(p => [r2(Math.abs(p.x)), r2(p.z * (W.ME ? -1 : 1)), p.role, r2(p.y)]);
G.hook = {
  srv: p => { const kind = SB ? SB[0] : ['stand', 'jf', 'jump'][rnd() * 3 | 0], d = SB ? +SB[1] + rnd() * (SB[2] - SB[1]) : 1.5 + rnd() * 7.4, z = SB ? (rnd() < .5 ? -1 : 1) * (+SB[3] + rnd() * (SB[4] - SB[3])) : (rnd() * 2 - 1) * (M.wid - .2); cur = { k: 'srv', kind, d: r2(d), z: r2(z * (W.ME ? -1 : 1)) }; return { kind, d, z }; },
  atk: NOATK ? null : (p, hitP) => { const tip = rnd() < .25, spin = tip ? 0 : [0, 0, 1, -1][rnd() * 4 | 0], d = (tip ? 1 : 1.2) + rnd() * (tip ? 5 : 7.6), z = (rnd() * 2 - 1) * (M.wid - .2), so = sd(1 - W.ME);
    cur = { k: 'atk', tip: tip ? 1 : 0, spin, d: r2(d), z: r2(z * (W.ME ? -1 : 1)), hx: r2(Math.abs(hitP ? hitP.x : p.x)), hz: r2((hitP ? hitP.z : p.z) * (W.ME ? -1 : 1)), opp: opps() }; return { x: so * d, z, tip, spin }; } };
const orig = HOOKS.point;
HOOKS.point = (w, why) => { if (W.state === 'play' && pend) { pend.res = pend.live ? (w === W.ME ? 'kill' : 'err') : (w === W.ME ? 'win' : 'lose'); pend.why = String(why || '').slice(0, 8); rows.push(pend); pend = null; } return orig(w, why); };
let lastSer = -1;
for (let m = 0; m < N; m++) {
  reseed(SEED + m); MATCH.mode = 'free'; S.diff = DIFF; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame();
  const MB = makeMimic(G, MIMIC_P), h = W.human;
  for (let f = 0; f < 60 * 60 * 30; f++) {
    if (ALL && W.state === 'serve' && W.server && W.server.team === W.ME && W.server !== h && W.ball && W.ball.held === W.server && !W.ball.toss) { const o = W.server, s = G.spot(o, 'r'); o.x = sd(o.team) * s.d; o.z = s.z; W.server = h; h.x = sd(h.team) * (M.half + 1.4); h.z = 0; W.ball.held = h; }
    MB.think(); if (!sim.step() || W.state === 'over') break; const B = W.ball; if (!B || W.state !== 'play') continue;
    if (B.serial !== lastSer) { lastSer = B.serial; const p = B.lastP;
      if (p === h && (B.serve || B.atk || B.tip) && cur) { if (pend) { pend.res = 'dug'; rows.push(pend); } pend = { ...cur, q: r2(B.srvQ ?? B.q ?? -1), v: r2(Math.hypot(B.vx, B.vy, B.vz)), live: 1, sc: W.score.join(':') }; cur = null; }
      else if (pend && p && (B.atk || B.tip) && pend.live) pend.live = 0;   // 之後有人再進攻：這一球沒有直接分出勝負
    } }
  process.stdout.write(`${W.score[W.ME]}:${W.score[1 - W.ME]} `);
}
fs.mkdirSync('out/rl', { recursive: true }); fs.appendFileSync(OUT, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(`\n記下 ${rows.length} 球（發球 ${rows.filter(r => r.k === 'srv').length}、扣球 ${rows.filter(r => r.k === 'atk').length}）→ ${OUT}`);
