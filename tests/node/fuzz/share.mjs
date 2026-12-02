// 第一球輪到誰：對方打過來的球（發球、扣球、其他），我方由誰去接。看玩家那一位被分到的比例是不是比電腦隊友高。
//   2026-12-02 使用者：「玩家接球頻率太高，不要把這個遊戲變成這樣，什麼都要玩家自己來」
//   腳本玩家：輪到他（球會落在他那裡、隊友不會去）就跑去接，其他時候走回自己的位置。--ai：那一位也交給電腦（對照組）。
//   node tests/node/fuzz/share.mjs [--team 4|6] [--pts 幾分] [--role oh|mb|op|set] [--ai] [--diff normal]
import { createSim, reseed } from '../headless.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const TEAM = +opt('--team', 4), PTS = +opt('--pts', 400), ROLE = opt('--role', 'oh'), AI = argv.includes('--ai'), DIFF = opt('--diff', 'normal'), STAY = argv.includes('--stay'), LAZY = argv.includes('--lazy');   // --lazy：輪到他也不去接（站著），看隊友會不會補
const sim = await createSim({ seed: 11, teamSize: TEAM }); const { W, imp } = sim;
const { INTENT } = await imp('sim/intent.js'); const { predict } = await imp('sim/ball/physics.js'); const { BUMPY } = await imp('data/court.js');
const { team, sd } = await imp('sim/world.js'); const { spot } = await imp('sim/rules/rally.js');
const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0, A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => 0, consume() { bot.trig.clear(); } };
INTENT.local = INTENT.cur = bot;
const go = (p, x, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < .15) return; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); };
const C = {}, T = {}; let WIN = 0, pts = 0, seen = -1, lastTouch = -1, m = 0;
const cnt = (o, k, id) => { (o[k] = o[k] || {})[id] = (o[k][id] || 0) + 1; };
while (pts < PTS) {
  reseed(900 + m++); sim.newMatch({ win: 25, diff: DIFF, teamSize: TEAM });
  const ME = W.ME; globalThis.ME = ME; const p = team(ME).find(q => q.role === ROLE) || W.human; W.human = p; p.human = !AI; let sc = 0;
  for (let f = 0; f < 60 * 60 * 30; f++) {
    const b = W.ball; bot.keys.clear();
    if (!AI && b) {
      if (W.state === 'serve' && W.server === p) { if (f % 40 === 0) bot.trig.add('atk'); }
      else if (W.state === 'play') { const mine = b.call && !LAZY && b.call[ME] === p && b.lastTeam !== ME, L = mine ? predict(BUMPY) : null;
        if (L) { go(p, L.x + sd(ME) * .3, L.z); bot.keys.add('rcv'); bot.yaw = ME ? Math.PI / 2 : -Math.PI / 2; } else if (!STAY) { const s = spot(p, b.lastTeam === ME ? 'a' : 'r'); go(p, sd(ME) * s.d, s.z); } }
    }
    // 對方打過來的球：第一次有人被指定去接的時候記一筆
    if (W.state === 'play' && b && b.lastTeam === 1 - ME && b.serial !== seen && b.call && b.call[ME] && Math.sign(b.x) === sd(ME)) { seen = b.serial; cnt(C, b.serve ? '發球' : b.atk ? '扣球' : '其他', b.call[ME].id === p.id ? 'ME' : b.call[ME].role); }
    // 實際第一下是誰碰的
    if (W.state === 'play' && b && b.lastTeam === ME && b.touches === 1 && b.serial !== lastTouch) { lastTouch = b.serial; cnt(T, '第一下', b.lastP.id === p.id ? 'ME' : b.lastP.role); }
    if (!sim.step()) break;
  }
  pts += W.score[0] + W.score[1]; WIN += W.score[globalThis.ME];
}
const pc = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
console.log(`${TEAM} 人制　${ROLE}　${AI ? '全電腦（對照）' : STAY ? '腳本玩家（不回位）' : '腳本玩家'}　${pts} 分`);
console.log(`  我方得分率 ${pc(WIN, pts)}`);
for (const [o, name] of [[C, '輪到誰去接'], [T, '實際碰到']]) for (const k in o) { const tot = Object.values(o[k]).reduce((a, b) => a + b, 0); console.log(`  ${name}・${k}（${tot}）：` + Object.entries(o[k]).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id === 'ME' ? '玩家那位' : id} ${pc(n, tot)}`).join('　')); }
