// 全員進攻（主動技能，我方）：發動後有沒有真的全員起跳、球有沒有送到人手上、得分率
// 用法：node --no-warnings tests/node/allout.mjs [幾分=300]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 300, sim = await createSim({ seed: 11 }), { W } = sim; sim.newMatch({ diff: 'hard' });
let pts = 0, armed = 0, fired = 0, hit = 0, kill = 0, last = -1, cur = null, sc = 0, norm = 0, normK = 0, curN = null;
for (let i = 0; i < 2e7 && pts < N; i++) { if (!sim.step()) { sim.newMatch({ diff: 'hard' }); continue; } const b = W.ball, tot = W.score[0] + W.score[1];
  if (W.state === 'serve') { const p = W.players.find(x => x.team === W.ME && x.role === 'oh'); if (p && !(p.skS && p.skS.allout)) { p.skS = Object.assign(p.skS || {}, { allout: 1 }); armed++; } }
  if (tot !== sc) { sc = tot; pts++; if (cur && cur.hit) { if (W.serveTeam === W.ME && cur.last) kill++; } if (curN && W.serveTeam === W.ME && curN.last) normK++; cur = null; curN = null; }
  if (W.state !== 'play' || b.serial === last) continue; last = b.serial;
  if (b.sync && b.sync.t === W.ME && b.touches === 1 && b.lastTeam === W.ME && !cur) { cur = { hit: false, last: false }; fired++; }
  if (b.lastTeam === W.ME && b.atk) { if (cur && b.syncSet || cur && !cur.hit && b.touches === 3) { if (!cur.hit) hit++; cur.hit = true; cur.last = true; } else if (!cur) { curN = { last: true }; norm++; } }
  else { if (cur) cur.last = false; if (curN) curN.last = false; } }
const pc = (a, c) => (a / Math.max(1, c) * 100).toFixed(0) + '%';
console.log(`${pts} 分：全員進攻發動 ${fired} 次，有人扣到 ${hit} 次（${pc(hit, fired)}），直接得分 ${kill}（${pc(kill, hit)}）｜平常的扣球 ${norm} 次，直接得分 ${pc(normK, norm)}`);
process.exit(0);
