// 攻擊壓力測試：用「腳本玩家」照真的輸入流程（移動、起跳、按扣球鍵、轉鏡頭、準星）去扣球，
// 刻意亂試：助跑長短／角度、早跳晚跳、早按晚按、面向（對網、側身、背對）、準星（場內各角落、出界、貼網、自己場地）、
// 旋球、一傳好壞、球種、強制 0～3 人攔網，記下每一球的結果和可疑的地方（吸球距離太遠、從網下穿過、穿過攔網沒判定…）。
//   node tests/node/fuzz/attack.mjs [--team 4|6] [--n 次數] [--seed 種子] [--only 條件JSON] [--dump 檔名]
import { createSim, reseed } from '../headless.mjs';
import { writeFileSync } from 'node:fs';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const TEAM = +opt('--team', 4), NT = +opt('--n', 600), SEED = +opt('--seed', 3), ONLY = JSON.parse(opt('--only', '{}')), DUMP = opt('--dump', ''), AIMSEL = opt('--aims', '') ? opt('--aims', '').split(',') : null, REP = +opt('--rep', 0),   /* --rep N：每 N 球重開一場（對方從頭學起） */ FROM = +opt('--from', 0);

const sim = await createSim({ seed: SEED, teamSize: TEAM });
const { W, imp, HOOKS } = sim;
const { INTENT } = await imp('sim/intent.js');
const { newBall, predict } = await imp('sim/ball/physics.js');
const { doPass } = await imp('sim/actions/pass.js');
const { setupServe } = await imp('sim/rules/rally.js');
const { jumpProf, timeToApex } = await imp('sim/player/motion.js');
const { HANDUP, NETH, M, BR } = await imp('data/court.js');
const { blockRects, BSTAT } = await imp('sim/duel/attackBlock.js');
const { team, sd } = await imp('sim/world.js');
const { backRow } = await imp('sim/rules/rotation.js');
const { laneFor } = await imp('sim/actions/set.js');
const { QB_H, qbK } = await imp('sim/player/jump.js');
const { isQ } = await imp('data/sets.js');
const { PG } = await imp('data/court.js');
// 跟真人看擊球點提示一樣：快攻一傳好會多跳（jump.js quickBoost），擊球高度和到最高點的時間都要算進去
const prof = (p, t, pq) => { const j = jumpProf(p, .6), qb = isQ(t) ? qbK(pq) : 0; if (!qb) return { hy: HANDUP + j.hApex - .1, tA: j.tApex };
  return { hy: HANDUP + j.hApex - .1 + QB_H * qb, tA: timeToApex({ vy: Math.sqrt(j.v * j.v + 2 * PG * QB_H * qb), jk: '' }) }; };
const FLY = { quick: .62, bq: .7, bkq: .66, fast: .75, half: .9, high: 1.15 }; // 舉球到擊球點的時間（大約）

// ---------- 腳本玩家（跟 input/local.js 的意圖物件一樣的介面） ----------
const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
  A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => bot.spin, consume() { bot.trig.clear(); } };
INTENT.local = INTENT.cur = bot;
const press = k => bot.trig.add(k);
const moveToward = (p, x, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < .12) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; };

// ---------- 測試條件 ----------
const pick = a => a[Math.floor(Math.random() * a.length)];
const SPACE = {
  role: ['oh', 'op', 'mb'],
  type: ['high', 'fast', 'half', 'quick', 'bq', 'bkq'],
  pq: [.95, .7, .45, .2],                  // 一傳品質
  dist: [0, 1, 2.5, 4, 6],                 // 舉球時離起跳點多遠（公尺）
  ang: [0, 45, -45, 90],                   // 助跑方向：0＝垂直網子、+45 從邊線外斜切進來、-45 從場中往外、90 沿著網子橫跑
  jOff: [-.45, -.2, 0, .15, .35],          // 起跳時間比理想早(-)／晚(+)幾秒
  pOff: ['jump', -.15, 0, .15, .35, .6],   // 按扣球的時間：起跳就按、或相對最高點早／晚
  face: ['aim', 'net', 'side', 'back'],    // 空中面向
  aim: ['lineDeep', 'crossDeep', 'sharp', 'short', 'mid', 'outLong', 'outSide', 'own', 'antenna'],
  spin: [0, 1, -1],
  nb: ['ai', 0, 1, 2, 3],                  // 攔網人數（ai＝照 AI 自己判斷）
};
const AIMS = (hz) => ({ lineDeep: { d: 8.3, z: Math.sign(hz || 1) * 3.9 }, crossDeep: { d: 8.3, z: -Math.sign(hz || 1) * 3.9 }, sharp: { d: 1.6, z: -Math.sign(hz || 1) * 3.9 },
  short: { d: 1.5, z: hz }, mid: { d: 5, z: 0 }, outLong: { d: 11, z: 0 }, outSide: { d: 5, z: Math.sign(hz || 1) * 7 }, own: { d: -4, z: 0 }, antenna: { d: 2, z: Math.sign(hz || 1) * 4.6 } });

// ---------- 結果紀錄 ----------
let lastPoint = null;
const origPoint = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play') lastPoint = { w, why: why || '落地', hitK: W.ball.hitK, lastTeam: W.ball.lastTeam, touches: W.ball.touches, x: W.ball.x, z: W.ball.z }; return origPoint(w, why); };
const bad = (v) => !Number.isFinite(v);

function trial(cfg) {
  const ME = W.ME, O = 1 - ME;
  setupServe(O); W.state = 'play'; W.ball = newBall(); W.PC = {}; // 對方發球、我方接發（發球的人站在底線外，不能是我方舉球員）
  const mine = team(ME), p = mine.find(q => q.role === cfg.role && !backRow(q)) || mine.find(q => q.role === cfg.role);
  for (const q of W.players) { q.human = false; q.stun = 0; }
  p.human = true; W.human = p; p.reqType = cfg.type;
  const setter = mine.find(q => q.role === 'set'), passer = mine.find(q => q !== p && q !== setter) || setter;
  // 一傳：從後場傳給舉球員
  passer.x = sd(ME) * 6.5; passer.z = 0; W.ball.x = passer.x + sd(ME) * -.3; W.ball.y = 1; W.ball.z = 0; W.ball.lastTeam = ME; W.ball.lastP = passer; W.ball.touches = 1; W.ball.hitK = 'oth'; W.ball.cool = .25;
  doPass(passer, cfg.pq, false, null); W.ball.setPlan = { h: p, type: cfg.type };
  bot.keys.clear(); bot.trig.clear(); bot.spin = cfg.spin; bot.yaw = ME ? -Math.PI / 2 : Math.PI / 2;
  const R = { cfg, set: null, contact: null, cross: null, result: null, flags: [], blockers: 0 };
  let phase = 'wait', tJump = 0, tPress = 0, takeoff = null, jumpT = 0, hitAt = null, aimT = null, st0 = { ...BSTAT }, prevBall = null, t0 = W.time, oppTouched = false, forced = null, stillT = 0;
  lastPoint = null;
  for (let f = 0; f < 60 * 9; f++) {
    const b = W.ball;
    // --- 腳本玩家 ---
    // 像真人：一傳出去就照球種的固定攻擊點（laneFor）估計什麼時候該起跳，提早助跑；舉出來之後再照實際的球修正
    if (phase === 'wait') {
      const ln = laneFor(p, cfg.type), Ls = predict(2.3), pf = prof(p, cfg.type, cfg.pq);
      takeoff = { x: sd(ME) * (ln.d + .3), z: ln.z };
      tJump = W.time + (Ls ? Ls.t : .9) + FLY[cfg.type] - .12 - pf.tA + cfg.jOff;
      const a = cfg.ang * Math.PI / 180, sx = takeoff.x + sd(ME) * Math.cos(a) * cfg.dist, sz = takeoff.z + Math.sign(ln.z || 1) * Math.sin(a) * cfg.dist;
      p.x = Math.max(.35, Math.abs(sx)) * sd(ME); p.z = Math.max(-M.wid - 3, Math.min(M.wid + 3, sz)); p.vx = p.vz = 0; p.run = 0;
      aimT = (A => ({ x: sd(O) * A.d, z: A.z }))(AIMS(ln.z)[cfg.aim]);
      phase = 'pre';
    }
    if ((phase === 'pre' || phase === 'run' || phase === 'load' || phase === 'air') && !R.set && b.touches === 2 && b.lastTeam === ME && b.setInfo) {
      if (b.setInfo.hitter !== p) { R.result = 'notMe:' + (b.setInfo.hitter?.role); break; }
      R.set = { type: b.setInfo.type, at: phase };
      const pf = prof(p, b.setInfo.type, b.passQ), L = predict(pf.hy);
      if (L) { R.set.hit = { x: +L.x.toFixed(2), z: +L.z.toFixed(2), t: +L.t.toFixed(2) };
        if (phase === 'pre' || phase === 'run') { takeoff = { x: L.x + sd(ME) * .3, z: L.z }; tJump = W.time + L.t - .12 - pf.tA + cfg.jOff; } }
    }
    if (phase === 'pre' || phase === 'run') {
      if (W.time >= tJump - cfg.dist / 5.6 - .05) { phase = 'run'; moveToward(p, takeoff.x, takeoff.z); } // 算好時間起跑，跑到起跳點剛好起跳
      if (W.time >= tJump) { press('jump'); phase = 'load'; }
    } else if (phase === 'load') {
      if (p.y > 0) { phase = 'air'; jumpT = W.time; tPress = cfg.pOff === 'jump' ? W.time : W.time + timeToApex(p) + cfg.pOff; R.jump = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), app: +(p.app || 0).toFixed(2) }; }
      else if (W.time > tJump + .5) { R.result = 'noJump'; break; }
    }
    if (phase === 'air' || phase === 'load') {
      bot.keys.delete('fwd');
      const toAim = Math.atan2(aimT.x - p.x, aimT.z - p.z), toNet = ME ? -Math.PI / 2 : Math.PI / 2;
      bot.yaw = cfg.face === 'aim' ? toAim : cfg.face === 'net' ? toNet : cfg.face === 'side' ? toNet + Math.PI / 2 : toNet + Math.PI;
      bot.aim = { x: aimT.x, z: aimT.z, ok: true };
      if (phase === 'air' && W.time >= tPress && !p.hitDone && !p.swingReq) press('atk');
    }
    // --- 強制攔網人數 ---
    if (cfg.nb !== 'ai' && b.lastTeam === ME && b.touches === 2 && !hitAt && takeoff) {
      const opp = team(O).filter(q => !backRow(q)).sort((a, c) => Math.abs(a.z - takeoff.z) - Math.abs(c.z - takeoff.z));
      const all = TEAM === 6 ? opp : team(O).slice().sort((a, c) => (a.role === 'set') - (c.role === 'set') || Math.abs(a.z - takeoff.z) - Math.abs(c.z - takeoff.z));
      const use = all.slice(0, cfg.nb), rest = team(O).filter(q => !use.includes(q));
      const fz = takeoff.z + (aimT.z - takeoff.z) * (Math.abs(takeoff.x) / (Math.abs(takeoff.x) + Math.abs(aimT.x)));
      forced = use;
      for (const q of rest) if (q.y === 0) { q.blockTried = b.serial; q.jumpAt = 0; if (Math.abs(q.x) < 3) { q.x = sd(O) * 4; q.vx = 0; } }
      use.forEach((q, i) => { q.blockTried = b.serial; if (q.y === 0 && !q.jumpAt) { q.x = sd(O) * .5; q.z = Math.max(-M.wid + .3, Math.min(M.wid - .3, fz + (i - (use.length - 1) / 2) * .84)); q.vx = q.vz = 0; q.tx = q.x; q.tz = q.z;
        if (b.touches === 2) { const Lc = predict(HANDUP + jumpProf(p, .6).hApex - .1), tb = jumpProf(q, 0, 'blk').tApex; if (Lc && Lc.t - tb < .05) q.jumpAt = W.time + Math.max(.02, Lc.t - tb + .04); } } }); // 完美判斷：攔網最高點對準球到擊球點的時間
    }
    prevBall = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
    const handPre = { x: p.x + Math.sin(p.yaw) * .3, y: p.y + HANDUP + .05, z: p.z + Math.cos(p.yaw) * .3 };
    const ok = sim.step();
    // --- 不變量 ---
    const nb = W.ball;
    if (nb && [nb.x, nb.y, nb.z, nb.vx, nb.vy, nb.vz].some(bad)) R.flags.push('NaN球');
    if (W.players.some(q => [q.x, q.y, q.z].some(bad))) R.flags.push('NaN人');
    if (nb && Math.hypot(nb.vx, nb.vy, nb.vz) > 42) R.flags.push('球速>42:' + Math.hypot(nb.vx, nb.vy, nb.vz).toFixed(1));
    // 擊球
    if (!hitAt && p.hitDone && nb.lastP === p && nb.touches === 3) {
      hitAt = W.time;
      const exp = { x: prevBall.x + prevBall.vx / 60, y: prevBall.y + prevBall.vy / 60, z: prevBall.z + prevBall.vz / 60 };
      const snap = Math.hypot(exp.x - handPre.x, exp.y - handPre.y, exp.z - handPre.z);
      R.contact = { snap: +snap.toFixed(2), bx: +exp.x.toFixed(2), by: +exp.y.toFixed(2), bz: +exp.z.toFixed(2), py: +p.y.toFixed(2), pvy: +p.vy.toFixed(2), px: +p.x.toFixed(2), pz: +p.z.toFixed(2),
        v: +Math.hypot(nb.vx, nb.vy, nb.vz).toFixed(1), k: nb.hitK, tip: !!nb.tip, atk: !!nb.atk, dt: +(W.time - jumpT).toFixed(2), yawErr: +(Math.abs(((p.yaw - Math.atan2(aimT.x - p.x, aimT.z - p.z)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI)).toFixed(2) };
      if (Math.sign(exp.x) === sd(O) && Math.abs(exp.x) > .05) R.flags.push('過網擊球');
      if (snap > 1.5) R.flags.push('吸球>' + snap.toFixed(1));
      R.blockers = blockRects(O).length;
    }
    // 過網
    if (hitAt && !R.cross && prevBall && prevBall.x * nb.x <= 0 && prevBall.x !== nb.x) {
      const f2 = (0 - prevBall.x) / (nb.x - prevBall.x), yc = prevBall.y + (nb.y - prevBall.y) * f2, zc = prevBall.z + (nb.z - prevBall.z) * f2;
      R.cross = { y: +yc.toFixed(2), z: +zc.toFixed(2), blockers: blockRects(O).length };
    }
    if (hitAt && nb.lastTeam === O && nb.hitK !== 'blk') oppTouched = true;
    if (!ok || W.state !== 'play') break;
    if (oppTouched && nb.touches >= 2) { R.result = 'dug'; break; }
    if (!hitAt && nb.lastTeam === O) { R.result = 'noHit:球到對方'; break; }
    if (Math.hypot(nb.vx, nb.vy, nb.vz) < .05 && nb.y > .3) { stillT += 1 / 60; if (stillT > 1) R.flags.push('球停在空中'); } else stillT = 0;
    if (W.time - t0 > 20) { R.result = 'timeout'; R.flags.push('卡住20秒'); const B = W.ball; R.stuck = { st: W.state, ball: [B.x, B.y, B.z, B.vx, B.vy, B.vz].map(v => +v.toFixed(2)), touches: B.touches, lastTeam: B.lastTeam, lastP: B.lastP && B.lastP.role + B.lastP.team, held: B.held && B.held.role, cool: B.cool, near: W.players.map(q => ({ r: q.role + q.team, h: q.human, d: +Math.hypot(q.x - B.x, q.z - B.z).toFixed(2), y: +q.y.toFixed(2), x: +q.x.toFixed(2), z: +q.z.toFixed(2), stun: q.stun, sw: q.swingReq, hd: q.hitDone, hov: q.hoverT })).sort((a, b) => a.d - b.d).slice(0, 3) }; break; }
  }
  // 結果分類
  const bd = {}; for (const k in BSTAT) if ((BSTAT[k] || 0) !== (st0[k] || 0)) bd[k] = BSTAT[k] - (st0[k] || 0);
  R.block = Object.keys(bd).join(',') || null;
  if (!R.result) {
    if (!hitAt) R.result = lastPoint ? 'noHit:' + lastPoint.why : 'noHit';
    else if (lastPoint) R.result = (lastPoint.w === W.ME ? 'WIN:' : 'LOSE:') + lastPoint.why + (R.block ? '/' + R.block : '');
    else R.result = 'other';
  }
  if (lastPoint) R.land = { x: +lastPoint.x.toFixed(2), z: +lastPoint.z.toFixed(2) };
  // 可疑：過網高度低於網、從標竿外過去卻沒判、背對網扣得跟正面一樣
  if (R.cross && R.cross.y < NETH + BR - .02 && /WIN/.test(R.result) && !R.block) R.flags.push('網下穿過得分');
  if (R.cross && Math.abs(R.cross.z) > M.wid + .15 && R.cross.y > NETH && /WIN/.test(R.result)) R.flags.push('標竿外得分');
  return R;
}

// ---------- 跑 ----------
sim.newMatch({ win: 9999 });
const out = [];
for (let i = FROM; i < FROM + NT; i++) {
  reseed(SEED * 100000 + i);
  const cfg = {}; for (const k in SPACE) cfg[k] = k in ONLY ? ONLY[k] : pick(SPACE[k]);
  if (AIMSEL) cfg.aim = pick(AIMSEL);   // --aims sharp,lineDeep：只在這幾個落點之間隨機挑（看對方學不學得起來）
  if (W.state === 'over' || REP && i && (i - FROM) % REP === 0) sim.newMatch({ win: 9999 });
  W.score = [0, 0];
  try { out.push(trial(cfg)); } catch (e) { out.push({ cfg, result: 'EXC', flags: ['例外:' + String(e && e.stack || e).slice(0, 300)] }); }
}
if (DUMP) writeFileSync(DUMP, JSON.stringify(out));

// ---------- 摘要 ----------
const cnt = (arr, f) => { const m = {}; for (const r of arr) { const k = f(r); m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const short = r => r.result.replace(/^(WIN|LOSE):.*/, (m, a) => a + (r.block ? '/' + r.block.split(',')[0] : '') + (/WIN/.test(m) ? '' : '') + ':' + r.result.split(':')[1].split('/')[0]);
console.log(`== ${TEAM} 人制，${out.length} 球 ==`);
console.log('結果', JSON.stringify(cnt(out, short).slice(0, 25)));
const flags = {}; for (const r of out) for (const f of new Set(r.flags || [])) { const k = f.split(':')[0].replace(/>.*/, '>'); (flags[k] = flags[k] || []).push(r); }
console.log('可疑', Object.entries(flags).map(([k, v]) => k + ' ' + v.length).join('、') || '無');
// 每個維度：得分率（WIN）、沒打到率
for (const dim of Object.keys(SPACE)) {
  const m = {}; for (const r of out) { const k = String(r.cfg[dim]); const o = m[k] || (m[k] = { n: 0, win: 0, nohit: 0, snap: 0, sn: 0 }); o.n++; if (/^WIN/.test(r.result)) o.win++; if (/^noHit|noJump/.test(r.result)) o.nohit++; if (r.contact) { o.snap += r.contact.snap; o.sn++; } }
  console.log(dim.padEnd(5), Object.entries(m).map(([k, o]) => `${k}: 得分${(o.win / o.n * 100).toFixed(0)}% 沒打到${(o.nohit / o.n * 100).toFixed(0)}% 吸${o.sn ? (o.snap / o.sn).toFixed(2) : '-'}`).join(' | '));
}
for (const [k, v] of Object.entries(flags)) { console.log('\n--', k, v.length, '例：'); for (const r of v.slice(0, 3)) console.log(JSON.stringify(r)); }
