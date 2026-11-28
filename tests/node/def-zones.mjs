// 防守站位（sim/ai/defense.js）：對方左右攻要扣球時，沒攔網的人各守哪一塊；玩家站的地方電腦不會重複去守，玩家不攔網電腦會補上
// 用法：node --no-warnings tests/node/def-zones.mjs
import { createSim } from './headless.mjs';
const sim = await createSim({ seed: 11 }), { W } = sim, { sd, team } = await sim.imp('sim/world.js');
const R = { n: 0, keys: {}, dup: 0, blk: [0, 0, 0], humBack: 0, humBackBlk: [0, 0, 0], near: 0 };
function run(mode, pts) { let last = -1, n = 0; sim.newMatch();
  for (let i = 0; i < 2e6 && n < pts; i++) { if (!sim.step()) sim.newMatch(); const b = W.ball; if (W.state !== 'play' || !b) continue;
    // 玩家情境：我方（0 隊）的左攻當成玩家，對方組織進攻時釘在後場斜線的位置不動
    if (mode === 'hum') { const h = team(0).find(p => p.role === 'oh'); h.human = b.lastTeam === 1 && b.touches >= 1 && b.touches <= 2; if (h.human) { h.x = sd(0) * 6.3; h.z = b.setInfo && b.setInfo.hitter ? -Math.sign(b.setInfo.hitter.z || 1) * 2.7 : h.z; h.vx = h.vz = 0; h.tx = h.x; h.tz = h.z; } }
    if (b.touches !== 3 || b.serial === last || !b.atk) continue; last = b.serial; const t = 1 - b.lastTeam, h = b.lastP; if (Math.abs(h.z) < 1.2 || mode === 'hum' && t !== 0) continue; n++;
    const mine = team(t), s = sd(t), atNet = mine.filter(p => Math.abs(p.x) < 1.4), back = mine.filter(p => Math.abs(p.x) >= 1.4);
    if (mode === 'ai') { R.n++; const k = (b.defz && b.defz.m[t] || []).slice().sort().join('＋'); R.keys[k] = (R.keys[k] || 0) + 1; R.blk[Math.min(2, atNet.length)]++;
      if (back.length === 2 && Math.hypot(back[0].x - back[1].x, back[0].z - back[1].z) < 1.5) R.dup++; }
    else { R.humBack++; R.humBackBlk[Math.min(2, atNet.length)]++; const hu = mine.find(p => p.role === 'oh'); if (back.some(p => p !== hu && Math.hypot(p.x - hu.x, p.z - hu.z) < 1.5)) R.near++; } } }
run('ai', 400); run('hum', 200);
const pc = (a, b) => (a / Math.max(1, b) * 100).toFixed(0) + '%';
console.log(`全電腦、邊線攻手扣球 ${R.n} 次：網前 2 人 ${pc(R.blk[2], R.n)}、1 人 ${pc(R.blk[1], R.n)}｜兩位防守者擠在一起（1.5 公尺內）${pc(R.dup, R.n)}`);
console.log('  守的區域：', Object.entries(R.keys).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v, R.n)}`).join('、'), '（cross 斜線、line 直線、tip 三公尺小球、cut 小斜線、mid 後場中間）');
console.log(`玩家（左攻）留在後場斜線不去攔網 ${R.humBack} 次：電腦補到網前 2 人 ${pc(R.humBackBlk[2], R.humBack)}、1 人 ${pc(R.humBackBlk[1], R.humBack)}、0 人 ${pc(R.humBackBlk[0], R.humBack)}｜電腦跑去跟玩家守同一塊 ${pc(R.near, R.humBack)}`);
process.exit(0);
