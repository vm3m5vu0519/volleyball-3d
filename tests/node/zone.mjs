// 覺醒（偶發事件）：一場出現幾次、覺醒那一球的得分率、結束後能力有沒有還原（無畫面）
//   node tests/node/zone.mjs [--n 幾場]
import { createSim, reseed } from './headless.mjs';
const ni = process.argv.indexOf('--n'), N = ni > 0 ? +process.argv[ni + 1] : 16;
const sim = await createSim({ seed: 5 }); const { W } = sim;
let zones = 0, zWin = 0, zPts = 0, pts = 0, leak = 0, who = { ace: 0, other: 0 };
for (let i = 0; i < N; i++) { reseed(300 + i); sim.newMatch({ diff: 'hard' }); const base = new Map(W.players.map(p => [p, [JSON.stringify(p.sp || null), p.jumpH]]));
  let cur = null; const seen = new Set(); let last = W.score[0] + W.score[1];
  for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const tot = W.score[0] + W.score[1];
    if (tot !== last) { if (cur) for (const c of cur) { zPts++; if (W.score[c.team] > c.sc) zWin++; } pts++; last = tot; const Z = W.players.filter(p => p.zone); for (const z of Z) if (!seen.has(z.zone)) { seen.add(z.zone); zones++; who[z.ace ? 'ace' : 'other']++; } cur = [...new Set(Z.map(z => z.team))].map(t => ({ team: t, sc: W.score[t] })); } }
  for (const p of W.players) { if (p.zone) { p.sp = p.zone.sp; p.jumpH -= 3.5 * .045; } const b = base.get(p); if (JSON.stringify(p.sp || null) !== b[0] || Math.abs(p.jumpH - b[1]) > 1e-6) leak++; } }
console.log(`${N} 場：覺醒 ${zones} 次（每場 ${(zones / N).toFixed(1)} 次，每 ${(pts / (zones || 1)).toFixed(0)} 分一次；王牌 ${who.ace}、其他 ${who.other}）　覺醒期間 ${zPts} 球的得分率 ${Math.round(zWin * 100 / (zPts || 1))}%　沒還原的球員 ${leak}`);
console.log(leak ? '✘ 覺醒結束後能力沒有還原' : '✔ 覺醒結束後能力都還原'); process.exit(leak ? 1 : 0);
