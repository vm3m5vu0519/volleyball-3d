// 氣勢、手感、個性有沒有真的發生、真的改變電腦的行為（無畫面）
//   node tests/node/mood.mjs [--n 每種幾場]
import { createSim, reseed } from './headless.mjs';
const ni = process.argv.indexOf('--n'), N = ni > 0 ? +process.argv[ni + 1] : 10;
const sim = await createSim({ seed: 5 }); const { W, imp } = sim;
const { PERS } = await imp('data/playstyles.js');
// 冒險的球路（扣球計畫 p.plan.k 的種類，跟技能代號無關）
const RISKY = new Set(['power', 'line', 'cut', 'tool']);
function run(label, pers) { let shots = 0, risky = 0, jsrv = 0, srv = 0, bj = 0, surge = 0, hotN = 0, coldN = 0, pts = [0, 0], maxMom = 0, errs = 0, games = 0;
  for (let i = 0; i < N; i++) { reseed(700 + i); sim.newMatch({ diff: 'hard' }); if (pers) for (const p of W.players) if (p.team === 1) p.pers = pers;
    let lastSer = -1, lastSrv = -1, wasS = [0, 0];
    for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const b = W.ball; if (!b) continue;
      const H = b.setInfo && b.setInfo.hitter; if (H && H.team === 1 && b.touches === 2 && H.plan && H.y > 0 && b.serial !== lastSer) { lastSer = b.serial; shots++; if (RISKY.has(H.plan.k)) risky++; }
      if (b.serve && b.lastTeam === 1 && b.serial !== lastSrv) { lastSrv = b.serial; srv++; if (b.srvKind === 'jump') jsrv++; }
      for (const t of [0, 1]) { if (W.surge[t] > 0 && !wasS[t]) surge++; wasS[t] = W.surge[t] > 0; maxMom = Math.max(maxMom, W.mom[t]); if (!(W.mom[t] >= 0 && W.mom[t] <= 100)) errs++; }
      if (f % 600 === 0) for (const p of W.players) { if (p.hot >= 2) hotN++; if (p.hot <= -2) coldN++; if (!(p.hot >= -3 && p.hot <= 3)) errs++; } }
    games++; pts[0] += W.score[0]; pts[1] += W.score[1]; for (const p of W.players) if (p.team === 1) bj += (p.ms && p.ms.bj) || 0; }
  console.log(`${label.padEnd(8, '　')} 冒險球路 ${Math.round(risky * 100 / (shots || 1))}%（${shots} 次）　跳發 ${Math.round(jsrv * 100 / (srv || 1))}%　攔網起跳 ${(bj / N).toFixed(0)}／場　氣勢爆發 ${(surge / N).toFixed(1)} 次／場　發燙 ${hotN}・縮手 ${coldN}（取樣次數）　比數 ${(pts[0] / N).toFixed(1)}:${(pts[1] / N).toFixed(1)}　數值異常 ${errs}`); return errs; }
let bad = run('隨機個性', null); for (const k of Object.keys(PERS)) bad += run(PERS[k].name, k);
console.log(bad ? '✘ 有數值異常' : '✔ 氣勢 0～100、手感 −3～3 都在範圍內'); process.exit(bad ? 1 : 0);
