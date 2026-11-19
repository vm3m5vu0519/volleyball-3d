// 舉球品質 vs 一傳品質：AI 對 AI 打幾場，每次舉球記下一傳評分、上手／低手、球路、舉球飛行時間、落點偏差、這波攻擊結果
//   node tests/node/fuzz/set-quality.mjs [--team 4|6] [--games 6] [--seed 1]
import { createSim } from '../headless.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const team = +arg('team', 4), games = +arg('games', 6);
const sim = await createSim({ seed: +arg('seed', 1), teamSize: team });
const { W } = sim;
const { laneFor } = await sim.imp('sim/actions/set.js');
const { predict } = await sim.imp('sim/ball/physics.js');
const { sd } = await sim.imp('sim/world.js');
const { HANDUP } = await sim.imp('data/court.js');
const { jumpProf } = await sim.imp('sim/player/motion.js');
const rows = [];
let cur = null, lastSer = -1, score0 = null;
for (let g = 0; g < games; g++) {
  sim.newMatch({ teamSize: team });
  let n = 0;
  while (sim.step() && n++ < 60 * 60 * 40) {
    const b = W.ball; if (!b) continue;
    const sc = W.score ? W.score.join(':') : '';
    // 這次舉球的攻擊直接得分？（對方碰到球就算沒有直接得分；攔網碰到不算）
    if (cur && sc !== score0) { cur.win = W.score[cur.t] > +score0.split(':')[cur.t] ? 1 : 0; rows.push(cur); cur = null; }
    else if (cur && b.lastTeam === 1 - cur.t && !b.blockTouch && b.touches >= 1 && b.lastP && b.lastP.y < .3) { cur.win = 0; rows.push(cur); cur = null; }
    const I = b.setInfo;
    if (I && b.touches === 2 && b.serial !== lastSer && b.lastTeam !== null) {
      lastSer = b.serial; if (cur) rows.push(cur);
      const h = I.hitter, hy = HANDUP + jumpProf(h, .6).hApex - .1, L = predict(hy), ln = laneFor(h, I.type);
      const err = L ? Math.hypot(L.x - sd(b.lastTeam) * ln.d, L.z - ln.z) : 9;
      cur = { t: b.lastTeam, t0: W.time, pg: b.passG || '?', pq: b.passQ, bump: !!I.bump, type: I.type, fly: L ? L.t : 0, apex: b.y + b.vy * b.vy / 19.6, err, pro: b.lastP.role === 'set' };
      score0 = sc;
    }
  }
}
const grp = (f) => { const m = {}; for (const r of rows) (m[f(r)] ||= []).push(r); return m; };
const avg = (a, f) => a.reduce((s, r) => s + f(r), 0) / a.length;
const show = (title, m) => { console.log('\n' + title); for (const k of Object.keys(m).sort()) { const a = m[k];
  console.log(`  ${k.padEnd(14)} n=${String(a.length).padStart(4)}  低手 ${(100 * avg(a, r => r.bump)).toFixed(0).padStart(3)}%  飛行 ${avg(a, r => r.fly).toFixed(2)}s  最高 ${avg(a, r => r.apex).toFixed(2)}m  偏差 ${avg(a, r => r.err).toFixed(2)}m  直接得分 ${(100 * avg(a.filter(r => r.win !== undefined), r => r.win)).toFixed(0)}%  ` +
    Object.entries(a.reduce((o, r) => (o[r.type] = (o[r.type] || 0) + 1, o), {})).map(([t, c]) => `${t}${(100 * c / a.length).toFixed(0)}%`).join(' ')); } };
console.log(`${team} 人制 ${games} 場，舉球 ${rows.length} 次`);
show('依一傳評分（舉球員舉）', grp(r => (r.pro ? '' : '非舉球員·') + r.pg));
show('依上手／低手', grp(r => r.bump ? '低手' : '上手'));
show('依球路·一傳·上手／低手', grp(r => r.type + '·' + r.pg + (r.bump ? '·低手' : '')));
