// 地獄／困難的新東西有沒有真的出現：對手王牌的特質、全員進攻（次數、幾個人起跳、得分率）、發球影響力對一傳的影響
// 用法：node --no-warnings tests/node/hell-check.mjs [分數=600] [難度=hell]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 600, DIFF = process.argv[3] || 'hell';
const sim = await createSim({ seed: 9 }), { W, HOOKS } = sim, { TUNE } = await sim.imp('model/tune.js');
function run(serve) { TUNE.g.serve = serve; const R = { pts: [0, 0], traits: {}, sync: 0, air: [], syncKill: 0, syncDug: 0, syncBlk: 0, syncOther: 0, pass: [{}, {}], srv: [0, 0], ace: [0, 0], atk: [0, 0], kill: [0, 0], quick: [0, 0] };
  let done = 0, last = -1, pend = null, lastSrv = null;
  const orig = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play') { R.pts[w]++; done++; const b = W.ball; if (b && b.serve && lastSrv !== null && w === lastSrv) R.ace[w]++; if (pend && pend.t === w) { R.syncKill++; pend = null; } else if (pend) { R.syncOther++; pend = null; } if (b && b.atk && b.lastTeam === w) R.kill[w]++; } return orig(w, why); };
  while (done < N) { sim.newMatch({ diff: DIFF }); for (const p of W.players) if (p.team === 1 && p.traits) for (const k of p.traits) R.traits[k] = (R.traits[k] || 0) + 1;
    let sy = null, lastSS = 0;
    for (let i = 0; i < 400000 && sim.step() && done < N; i++) { const b = W.ball; if (!b || W.state !== 'play') continue;
      if (b.sync && b.sync !== sy) { sy = b.sync; R.sync++; }
      if (b.serial === last) continue; last = b.serial;
      if (b.serve) { R.srv[b.lastTeam]++; lastSrv = b.lastTeam; }
      if (b.touches === 1 && b.passG && b.prevHit && b.prevHit.k === 'ace') { const t = b.lastTeam; R.pass[t][b.passG] = (R.pass[t][b.passG] || 0) + 1; }
      if (b.touches === 2 && b.setInfo) { if (pend) { pend = null; } if (b.syncSet && b.syncSet !== lastSS) { lastSS = b.syncSet; R.air.push(W.players.filter(p => p.team === b.lastTeam && p.y > .25 && p.role !== 'set').length); pend = { t: b.lastTeam }; } if (/quick|bq|bkq|fast|half/.test(b.setInfo.type)) R.quick[b.lastTeam]++; }
      if (b.atk) R.atk[b.lastTeam]++; } }
  HOOKS.point = orig; return R; }
const pc = (a, b) => (a / Math.max(1, b) * 100).toFixed(0) + '%', dist = o => { const n = Object.values(o).reduce((a, b) => a + b, 0); return 'ABCD'.split('').map(k => `${k} ${pc(o[k] || 0, n)}`).join(' '); };
for (const sv of [1, 1.4]) { const R = run(sv); console.log(`\n== ${DIFF}、發球影響力 ${sv}（${N} 分）：我方拿 ${pc(R.pts[0], N)} 的分數`);
  console.log('對手王牌的特質（出現次數）：', JSON.stringify(R.traits));
  console.log(`接發球評分　我方 ${dist(R.pass[0])}｜對手 ${dist(R.pass[1])}`);
  console.log(`發球直接得分　我方 ${pc(R.ace[0], R.srv[0])}｜對手 ${pc(R.ace[1], R.srv[1])}　　扣球得分率　我方 ${pc(R.kill[0], R.atk[0])}｜對手 ${pc(R.kill[1], R.atk[1])}　　快的球路（次）我方 ${R.quick[0]}｜對手 ${R.quick[1]}`);
  const a = R.air; console.log(`全員進攻 ${R.sync} 次發動、${a.length} 次真的送到空中的人手上（同時在空中平均 ${(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1)} 人）、這一波拿分 ${R.syncKill} 次`); }
process.exit(0);
