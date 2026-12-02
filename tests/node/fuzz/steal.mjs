// 搶球／假跳測試：球不是舉給腳本玩家，他照樣跑去起跳。
//   steal＝跑到擊球點起跳、把球搶來扣；fake＝在自己的位置空跳、不打（球由原本的攻手打）。
//   同一位球員連續做很多次，看對方攔網有沒有跟他跳、跟的機率有沒有隨次數改變（對方會學）。
//   2026-12-02 使用者：「如果舉球沒有要舉給我，我中途跑去扣了敵人好像都防不住」「如果我起跳了，對面 AI 會被騙跳，但這是有機率的，做太多次他就會反應過來」
//   node tests/node/fuzz/steal.mjs [--mode steal|fake|mix] [--team 4|6] [--n 次數] [--seed 種子] [--role mb|oh|op] [--type high|half|fast]
import { createSim, reseed } from '../headless.mjs';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const TEAM = +opt('--team', 4), NT = +opt('--n', 300), SEED = +opt('--seed', 3), MODE = opt('--mode', 'steal'), ROLE = opt('--role', 'mb'), OFF = +opt('--off', 1.2), LATE = +opt('--late', .12), RUN = +opt('--run', 0), SMART = argv.includes('--smart'), SIDE = +opt('--side', 0)   /* early：離球路橫向幾公尺（往自己後場那一側）＝靠吸球才打得到 */, TYPE = opt('--type', 'high'), DIFF = opt('--diff', 'normal');

const sim = await createSim({ seed: SEED, teamSize: TEAM });
const { W, imp, HOOKS } = sim;
const { INTENT } = await imp('sim/intent.js');
const { newBall, predict } = await imp('sim/ball/physics.js');
const { doPass } = await imp('sim/actions/pass.js');
const { setupServe } = await imp('sim/rules/rally.js');
const { jumpProf, timeToApex } = await imp('sim/player/motion.js');
const { HANDUP, OVERY } = await imp('data/court.js');
const { blockRects, BSTAT } = await imp('sim/duel/attackBlock.js');
const { team, sd } = await imp('sim/world.js');
const { backRow } = await imp('sim/rules/rotation.js');
const { laneFor } = await imp('sim/actions/set.js');
const RX = await imp('sim/ai/react.js'), RSTAT2 = RX.RSTAT2, jbOf = RX.jbOf || (() => 0);   // 舊版沒有 jbOf、bite（拿舊版程式來比的時候）

const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
  A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => 0, consume() { bot.trig.clear(); } };
INTENT.local = INTENT.cur = bot;
const press = k => bot.trig.add(k);
const moveToward = (p, x, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < .12) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; };

const FAT = argv.includes('--fat') ? +opt('--fat', 0) : null, FX = argv.includes('--fx') ? +opt('--fx', 1) : null;
let lastPoint = null;
const origPoint = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play') lastPoint = { w, why: why || '落地' }; return origPoint(w, why); };

function trial(mode) {
  const ME = W.ME, O = 1 - ME;
  setupServe(O); W.state = 'play'; W.ball = newBall(); W.PC = {};
  const mine = team(ME), p = mine.find(q => q.role === ROLE && !backRow(q)) || mine.find(q => q.role === ROLE);
  for (const q of W.players) { q.human = false; q.stun = 0; }
  p.human = true; W.human = p;
  const setter = mine.find(q => q.role === 'set'), other = mine.find(q => q !== p && q !== setter && q.role !== 'set' && !backRow(q)) || mine.find(q => q !== p && q !== setter);
  const passer = mine.find(q => q !== p && q !== setter && q !== other) || setter;
  passer.x = sd(ME) * 6.5; passer.z = 0; W.ball.x = passer.x + sd(ME) * -.3; W.ball.y = 1; W.ball.z = 0; W.ball.lastTeam = ME; W.ball.lastP = passer; W.ball.touches = 1; W.ball.hitK = 'oth'; W.ball.cool = .25;
  doPass(passer, .9, false, null); W.ball.passSer = W.ball.serial; W.ball.setPlan = { h: other, type: TYPE };
  bot.keys.clear(); bot.trig.clear(); bot.yaw = ME ? -Math.PI / 2 : Math.PI / 2;
  const ln = laneFor(p, 'quick'); p.x = sd(ME) * (ln.d + 2.2); p.z = ln.z; p.vx = p.vz = 0; p.run = 0;
  const R = { mode, set: null, who: null, up: 0, bit: 0, result: null };
  const aimP = { x: sd(O) * (2.5 + Math.random() * 5.5), z: (Math.random() - .5) * 7.6 };   // 每球打不同落點（固定打同一點對方會記住、站過去）
  const J = jumpProf(p, .6), hy = HANDUP + J.hApex - .1;
  let phase = 'pre', takeoff = null, tJump = 1e9, tPress = 1e9, hitAt = null, st0 = { ...BSTAT }, t0 = W.time, oppTouched = false, jumpedB = new Set();
  lastPoint = null; const r0 = { ...RSTAT2 };
  for (let f = 0; f < 60 * 9; f++) {
    const b = W.ball;
    // early＝半路攔截：站在舉球員往攻手那條線上、離舉球員 OFF 公尺，舉球出手後 LATE 秒到最高點，球經過就打
    if (mode === 'early' && !takeoff && b.touches === 1 && b.lastTeam === ME) { const Ls = predict(OVERY), lo = laneFor(other, TYPE); if (Ls) { const dx = sd(ME) * lo.d - Ls.x, dz = lo.z - Ls.z, l = Math.hypot(dx, dz) || 1;
      takeoff = { x: Ls.x + dx / l * OFF + sd(ME) * (.3 + SIDE), z: Ls.z + dz / l * OFF }; if (Math.abs(takeoff.x) < .5) takeoff.x = sd(ME) * .5; tJump = W.time + Ls.t + LATE - J.tApex; } }
    // fake --fat 秒：假跳的時間改成相對於舉球員碰球（負＝球還沒到舉球員手上就按跳）；--fx：假跳的位置離網幾公尺
    if (mode === 'fake' && FAT !== null && !takeoff && b.touches === 1 && b.lastTeam === ME) { const Ls = predict(OVERY); if (Ls) { takeoff = { x: sd(ME) * (FX ?? ln.d + .3), z: ln.z }; p.x = takeoff.x; tJump = W.time + Ls.t + FAT; } }
    if (!R.set && b.touches === 2 && b.lastTeam === ME && b.setInfo) {
      if (b.setInfo.hitter === p) { R.result = 'mine'; break; }
      R.set = b.setInfo.type;
      const L = predict(hy); if (!L) { R.result = 'noPredict'; break; }
      if (mode === 'fake' && FAT !== null) { /* 時間已經排好 */ } else
      if (mode !== 'early') takeoff = mode === 'steal' ? { x: L.x + sd(ME) * .3, z: L.z } : { x: sd(ME) * (ln.d + .3), z: ln.z };
      if (mode !== 'early' && !(mode === 'fake' && FAT !== null)) tJump = W.time + L.t - .12 - J.tApex - (mode === 'fake' ? .15 : 0);
    }
    if (takeoff && phase === 'pre' && RUN > 0 && !R.placed) { R.placed = 1; p.x = takeoff.x + sd(ME) * RUN; p.z = takeoff.z; p.vx = p.vz = 0; p.run = 0; }
    if (takeoff && phase === 'pre') { if (W.time >= tJump - RUN / 5.6 - .05) moveToward(p, takeoff.x, takeoff.z); if (W.time >= tJump) { press('jump'); phase = 'load'; } }
    else if (phase === 'load') { if (p.y > 0) { phase = 'air'; tPress = W.time + timeToApex(p) - .05; } else if (W.time > tJump + .5) { R.result = 'noJump'; break; } }
    if (phase === 'air' || phase === 'load') { bot.keys.delete('fwd'); const ax = aimP.x, az = aimP.z; if (SMART && phase === 'air' && !R.aimed) { R.aimed = 1; let bs = -1; for (let i = 0; i < 14; i++) { const d = 2 + Math.random() * 6, z = (Math.random() - .5) * 8, o = RX.openAt(ME, d, z); if (o > bs) { bs = o; aimP.x = sd(O) * d; aimP.z = z; } } }
      bot.yaw = Math.atan2(aimP.x - p.x, aimP.z - p.z); bot.aim = { x: ax, z: az, ok: true };
      if ((mode === 'steal' && W.time >= tPress || mode === 'early' && R.set && (p.vy < 1.2 || Math.hypot(b.x - p.x, b.z - p.z) < .7)) && phase === 'air' && !p.hitDone && !p.swingReq) press('atk'); }
    // 腳本玩家在空中的時候，他正面有沒有對方攔網手也在空中（＝被他騙起來／跟著他跳）
    if (p.y > .05) for (const q of team(O)) if (q.y > .05 && Math.abs(q.x) < 1.4 && Math.abs(q.z - p.z) < 1.3) jumpedB.add(q.id);
    const pb = { x: b.x + b.vx / 60, y: b.y + b.vy / 60, z: b.z + b.vz / 60 };
    const ok = sim.step(); const nb = W.ball;
    if (!hitAt && nb.touches === 3 && nb.lastTeam === ME) { hitAt = W.time; R.who = nb.lastP === p ? 'me' : 'other'; if (R.who === 'me') { R.v = Math.hypot(nb.vx, nb.vy, nb.vz); R.pq = nb.power; } if (R.who === 'me') R.snap = Math.hypot(pb.x - (p.x + Math.sin(p.yaw) * .3), pb.y - (p.y + HANDUP + .05), pb.z - (p.z + Math.cos(p.yaw) * .3)); R.up = blockRects(O).filter(r => Math.abs(r.cz - nb.lastP.z) < 1.3).length; }
    if (hitAt && nb.lastTeam === O && nb.hitK !== 'blk') oppTouched = true;
    if (!ok || W.state !== 'play') break;
    if (oppTouched && nb.touches >= 2) { R.result = 'dug'; break; }
    if (!hitAt && nb.lastTeam === O) { R.result = 'noHit'; break; }
    if (W.time - t0 > 20) { R.result = 'timeout'; break; }
  }
  R.bit = ((RSTAT2.bite || 0) - (r0.bite || 0)) + (RSTAT2.commit - r0.commit) > 0 ? 1 : 0; R.mark = (RSTAT2.mark || 0) - (r0.mark || 0) > 0 ? 1 : 0; R.jb = jbOf(p);   // 這一球有沒有攔網手被他的起跳帶走、有沒有在他起跳前就先盯上；打完之後對手對他的可信度
  const bd = Object.keys(BSTAT).filter(k => (BSTAT[k] || 0) !== (st0[k] || 0)); R.block = bd.join(',') || null;
  if (!R.result) R.result = !hitAt ? 'noHit' : lastPoint ? (lastPoint.w === W.ME ? 'WIN' : 'LOSE') : 'other';
  return R;
}

sim.newMatch({ win: 9999, diff: DIFF });
const out = [];
const REP = +opt('--rep', 1), PER = Math.ceil(NT / REP);   // --rep：重開幾場（每場對手從頭學起），統計同一場裡第幾次
for (let i = 0; i < NT; i++) {
  reseed(SEED * 100000 + i);
  if (W.state === 'over' || i && i % PER === 0) sim.newMatch({ win: 9999, diff: DIFF });
  W.score = [0, 0];
  const mode = MODE === 'mix' ? (i % 2 ? 'fake' : 'steal') : MODE;
  try { const r = trial(mode); r.k = i % PER; out.push(r); } catch (e) { out.push({ mode, result: 'EXC', err: String(e && e.stack || e).slice(0, 300) }); }
}
process.on('exit', () => console.log('看見起跳 ' + RSTAT2.seen + '　沒有空的攔網手 ' + RSTAT2.noB + '　跟跳 ' + RSTAT2.bite));
const pc = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
const sum = (L, tag) => { const hit = L.filter(r => r.who), me = L.filter(r => r.who === 'me'), ot = L.filter(r => r.who === 'other');
  const cnt = {}; for (const r of L) cnt[r.result] = (cnt[r.result] || 0) + 1;
  console.log(`${tag}（${L.length} 球）　他自己打到 ${pc(me.length, L.length)}（得分 ${pc(me.filter(r => r.result === 'WIN').length, me.length)}、球速 ${(me.reduce((a, r) => a + (r.v || 0), 0) / (me.length || 1)).toFixed(1)}、吸球距離平均 ${(me.reduce((a, r) => a + (r.snap || 0), 0) / (me.length || 1)).toFixed(2)} 最遠 ${Math.max(0, ...me.map(r => r.snap || 0)).toFixed(2)}、擊球時正面攔網平均 ${(me.reduce((a, r) => a + r.up, 0) / (me.length || 1)).toFixed(2)} 人）` +
    `　隊友打 ${pc(ot.length, L.length)}（得分 ${pc(ot.filter(r => r.result === 'WIN').length, ot.length)}、正面攔網 ${(ot.reduce((a, r) => a + r.up, 0) / (ot.length || 1)).toFixed(2)} 人）　攔網手跟他跳 ${pc(L.filter(r => r.bit > 0).length, L.length)}　起跳前就被盯 ${pc(L.filter(r => r.mark > 0).length, L.length)}　可信度 ${(L.reduce((a, r) => a + (r.jb || 0), 0) / (L.length || 1)).toFixed(2)}　${JSON.stringify(cnt)}`); };
console.log(`== 搶球／假跳　${TEAM} 人制　${MODE}　${ROLE}　舉 ${TYPE}　${DIFF} ==`);
for (const m of ['steal', 'early', 'fake']) { const L = out.filter(r => r.mode === m && r.result !== 'mine').sort((a, b) => a.k - b.k); if (!L.length) continue; sum(L, m + ' 全部');
  for (const [a, b] of [[0, 2], [2, 5], [5, 10], [10, 20], [20, L.length]]) if (L.some(r => r.k >= a)) sum(L.filter(r => r.k >= a && r.k < b), `  同一場第 ${a + 1}${b > 20 ? " 球之後" : "～" + b + " 球"}`); }
const ex = out.find(r => r.result === 'EXC'); if (ex) console.log(ex.err);
