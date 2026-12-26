// 得分原因的句子（view/pointLine.js）：無畫面跑幾場真的比賽，列出每一種句子出現幾次、有沒有空的，並抽幾分印出事實對照。
//   node tests/node/point-line.mjs [場數]
import { mimicEnv } from './mimic-play.mjs';
import { MIMIC_P } from './bots/mimic.mjs';
import { pointLine } from '../../src/view/pointLine.js';
import { jumpProf } from '../../src/sim/player/motion.js';
import { WORLD } from '../../src/sim/world.js';
import { PRES } from '../../src/sim/pres.js';
const N = +process.argv[2] || 4, env = await mimicEnv(4), C = {}, ex = []; let bad = 0, pts = 0, last = null;
const orig = env.sim.HOOKS.point;
env.sim.HOOKS.point = (w, why) => { const was = WORLD.state, r = orig(w, why); if (was === 'play') { pts++; const m = PRES.msgs.find(x => x.pt && x !== last); last = m;
  if (!m) { bad++; return r; } const L = pointLine(m.pt, WORLD.ME, WORLD.human), k = L.tx + '｜' + L.res; C[k] = (C[k] || 0) + 1; if (!L.tx || /undefined|null|NaN/.test(k) || L.win !== (w === WORLD.ME)) bad++; if (ex.length < 14) ex.push(k + '　' + JSON.stringify(m.pt)); } return r; };
import { playMimic } from './mimic-play.mjs';
import { hitCue } from '../../src/sim/actions/set.js';
import { predict } from '../../src/sim/ball/physics.js';
import { HANDUP } from '../../src/data/court.js';
// 順便量：球舉給玩家時，該按跳的那一刻，畫面上球旁邊的倒數數字是多少（教學裡叫玩家看這個數字）
const NUM = {}, st = env.sim.step; let ser = -1;
env.sim.step = (...a) => { const r = st(...a), h = WORLD.human, c = h && h.y === 0 && hitCue(h); if (c && WORLD.ball.serial !== ser) for (const app of [0]) { const J = jumpProf(h, app), L = predict(HANDUP + J.hApex - .05); if (L && L.t - J.tApex - .03 - .12 <= .01) { ser = WORLD.ball.serial; (NUM[c.type] = NUM[c.type] || []).push(c.t); } } return r; };
const R = playMimic(env, MIMIC_P, { N, DIFF: 'normal' });
console.log(`${N} 場，每場平均 ${R.ptsF.toFixed(1)}：${R.ptsA.toFixed(1)}`); console.log('總分數', pts, '　沒寫出句子或判錯邊', bad);
for (const [k, v] of Object.entries(C).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(4), k);
for (const [k, v] of Object.entries(NUM)) { v.sort((a, b) => a - b); console.log('該按跳的時候數字：', k, v.length + ' 球', '中位', v[v.length >> 1].toFixed(2), '範圍', v[0].toFixed(2) + '～' + v[v.length - 1].toFixed(2)); }
console.log(ex.join('\n')); process.exit(bad ? 1 : 0);
