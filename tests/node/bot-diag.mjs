// 腳本（照使用者打法的 bots/mimic.mjs）打電腦時，每一分是怎麼贏、怎麼輸的：誰打的最後一球、腳本自己的發球／扣球結果、對方打下來的球落在誰附近。
// 2026-12-04 使用者：「訓練到能用這個腳本打贏修羅電腦」→ 先看輸在哪。
//   node tests/node/bot-diag.mjs [--n 場數] [--diff god] [--params 參數檔.json] [--seed 起始種子]
import fs from 'node:fs';
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--n', 6), DIFF = opt('--diff', 'god'), PF = opt('--params', null), SEED = +opt('--seed', 900);
const P = PF ? { ...MIMIC_P, ...(j => j.params || j)(JSON.parse(fs.readFileSync(PF, 'utf8'))) } : MIMIC_P;
const env = await mimicEnv(4), { sim, G, newGame, lineup } = env, { W, S, MATCH, HOOKS } = sim;
const C = {}, inc = k => C[k] = (C[k] || 0) + 1, sc = [];
let last = null, botAtk = null, ME = 0, lastSer = -1, botTouch = 0;
const orig = HOOKS.point;
HOOKS.point = (w, why) => { if (W.state === 'play') { const win = w === ME, y = String(why || '落地').slice(0, 6), B = W.ball, h = W.human;
    if (!last) inc('（沒有紀錄）');
    else { const who = last.team !== ME ? '對方' : last.bot ? '腳本' : '隊友', kind = last.serve ? '發球' : last.atk ? '扣球' : last.tip ? '吊球' : '其他';
      const mine = last.team === ME, ok = mine === win;
      let tag = `${who}${kind}${ok ? '得分' : '失誤'}(${y})`;
      if (!mine && !win && B) { const mates = W.players.filter(p => p.team === ME), near = mates.slice().sort((a, b) => Math.hypot(a.x - B.x, a.z - B.z) - Math.hypot(b.x - B.x, b.z - B.z))[0];
        const lt = B.lastTeam === ME ? (B.lastP === h ? '腳本碰到沒救起來' : '隊友碰到沒救起來') : (near === h ? '落在腳本附近沒碰到' : '落在隊友附近沒碰到'); tag = `對方${kind}得分：${lt}`; }
      if (mine && !ok && B && B.lastTeam !== ME) tag = `${who}${kind}被擋回來或救起後輸`;
      inc(tag); }
    if (botAtk) { inc(win && last && last.bot ? '腳本扣球→直接得分' : last && last.bot && !win ? '腳本扣球→失誤/被攔死' : '腳本扣球→被救起'); botAtk = null; }
    last = null; } return orig(w, why); };
for (let m = 0; m < N; m++) {
  reseed(SEED + m); MATCH.mode = 'free'; S.diff = DIFF; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame(); ME = W.ME;
  const MB = makeMimic(G, P);
  for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; const B = W.ball; if (!B || W.state !== 'play') continue;
    if (B.serial !== lastSer) { lastSer = B.serial; const p = B.lastP; if (p && (B.atk || B.tip || B.serve)) { if (botAtk && !(p === W.human)) { inc('腳本扣球→被救起'); botAtk = null; }
        last = { team: p.team, bot: p === W.human, serve: !!B.serve, atk: !!B.atk, tip: !!B.tip }; if (p === W.human && !B.serve) { botAtk = 1; inc('腳本扣球總數'); } if (p === W.human && B.serve) inc('腳本發球總數'); if (p.team === ME && p !== W.human && !B.serve) inc('隊友扣球總數'); if (p.team !== ME && !B.serve) inc('對方扣球總數'); } } }
  sc.push(W.score[ME] + ':' + W.score[1 - ME]);
}
console.log(`對手 ${DIFF}　${N} 場：${sc.join('　')}`);
for (const [k, v] of Object.entries(C).sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(4)}  ${k}`);
