// 腳本玩家打完整比賽：照真人的輸入流程（移動、接球、舉球、起跳、扣球、攔網、發球、技能）打整場，
// 每個位置跑很多場，每場換一種「玩法」（正常、只打直線、只吊球、早跳、晚按、亂瞄、搶球、站著不動、亂按…），
// 找出問題：例外、NaN、卡住、球速異常、舉給倒地的人、沒人接的球、各玩法的勝率和數據。
//   node tests/node/playbot.mjs --role oh [--n 100] [--seed 1] [--out out/playbot/oh.json]
import { createSim, reseed } from './headless.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const ROLE = opt('--role', 'oh'), N = +opt('--n', 100), SEED = +opt('--seed', 1), OUT = opt('--out', `out/playbot/${ROLE}.json`), ONLY = opt('--style', '');
// --bal：另外印攻防平衡統計（balance-collect.mjs）；--diff、--team 固定難度和人數；--win 打到幾分
const BAL = argv.includes('--bal'), FD = opt('--diff', ''), FT = +opt('--team', 0), WIN = +opt('--win', 25);
const sim = await createSim({ seed: SEED });
const { W, imp, HOOKS, S, MATCH } = sim;
const BC = BAL ? await import('./balance-collect.mjs') : null, COL = BC ? await BC.makeCollector(sim) : null;
const { INTENT } = await imp('sim/intent.js');
const { predict } = await imp('sim/ball/physics.js');
const { newGame } = await imp('sim/rules/rally.js');
const { jumpProf, timeToApex } = await imp('sim/player/motion.js');
const { HANDUP, BUMPY, OVERY, M } = await imp('data/court.js');
const { team, sd } = await imp('sim/world.js');
const { backRow } = await imp('sim/rules/rotation.js');
const { laneFor, setPhase, hitNeed } = await imp('sim/actions/set.js');
const { spot } = await imp('sim/rules/rally.js');
const lineup = await imp('model/lineup.js');
const FLY = { quick: .62, bq: .7, bkq: .66, fast: .75, half: .9, high: 1.15 };

// ---------- 腳本玩家的輸入 ----------
const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
  A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => bot.spin, consume() { bot.trig.clear(); } };
INTENT.local = INTENT.cur = bot;
const press = k => bot.trig.add(k);
const rnd = () => Math.random(), pick = a => a[Math.floor(rnd() * a.length)];
function goTo(p, x, z, stop = .15) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < stop) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; }

// ---------- 玩法 ----------
// aim：扣球瞄哪裡；jOff：起跳早晚；pOff：按扣球早晚；tip：吊球機率；rcv：接球積極度（0 不接、1 正常、2 搶隊友的球）；blk：攔不攔；srv：發球種類；sk：用不用技能
const STYLES = {
  正常: { aim: ['lineDeep', 'crossDeep', 'mid'], jOff: 0, pOff: 0, tip: .1, rcv: 1, blk: 1, srv: ['stand', 'jump', 'jf'], sk: 1 },
  只打直線: { aim: ['lineDeep'], jOff: 0, pOff: 0, tip: 0, rcv: 1, blk: 1, srv: ['jump'], sk: 1 },
  只打斜線: { aim: ['crossDeep', 'sharp'], jOff: 0, pOff: 0, tip: 0, rcv: 1, blk: 1, srv: ['jf'], sk: 1 },
  只吊球: { aim: ['short', 'sharp'], jOff: 0, pOff: 0, tip: 1, rcv: 1, blk: 1, srv: ['stand'], sk: 0 },
  早跳: { aim: ['crossDeep'], jOff: -.3, pOff: 0, tip: 0, rcv: 1, blk: 1, srv: ['jump'], sk: 1 },
  晚跳晚按: { aim: ['lineDeep'], jOff: .2, pOff: .3, tip: 0, rcv: 1, blk: 1, srv: ['jump'], sk: 1 },
  起跳就按: { aim: ['mid'], jOff: 0, pOff: 'jump', tip: 0, rcv: 1, blk: 1, srv: ['stand'], sk: 1 },
  亂瞄: { aim: ['outLong', 'outSide', 'own', 'antenna', 'lineDeep', 'short'], jOff: 0, pOff: 0, tip: .3, rcv: 1, blk: 1, srv: ['jump', 'jf', 'stand'], sk: 1, wildSrv: 1 },
  搶球: { aim: ['crossDeep', 'lineDeep'], jOff: 0, pOff: 0, tip: .1, rcv: 2, blk: 1, srv: ['jf'], sk: 1 },
  不接球只攻擊: { aim: ['crossDeep', 'lineDeep'], jOff: 0, pOff: 0, tip: .1, rcv: 0, blk: 0, srv: ['stand'], sk: 1 },
  只防守不攻擊: { aim: ['mid'], jOff: 0, pOff: 0, tip: 0, rcv: 1, blk: 1, srv: ['stand'], sk: 0, noAtk: 1 },
  一直跳攔網: { aim: ['mid'], jOff: 0, pOff: 0, tip: 0, rcv: 1, blk: 2, srv: ['stand'], sk: 1 },
  站著不動: { afk: 1, srv: ['stand'] },
  亂按: { spam: 1, srv: ['stand', 'jump', 'jf'] },
  要快攻: { aim: ['crossDeep', 'lineDeep'], jOff: 0, pOff: 0, tip: .1, rcv: 1, blk: 1, srv: ['jump'], sk: 1, req: ['quick', 'bq', 'fast'] },
  看攔網吊: { aim: ['lineDeep', 'crossDeep', 'mid'], jOff: 0, pOff: 0, tip: 0, smart: 1, rcv: 1, blk: 1, srv: ['stand', 'jump', 'jf'], sk: 0 },   // 面前兩人以上跳起來攔才吊到攔網手後面，不然就扣
  混著吊: { aim: ['lineDeep', 'crossDeep', 'mid'], jOff: 0, pOff: 0, tip: 0, smart: .35, rcv: 1, blk: 1, srv: ['stand', 'jump', 'jf'], sk: 0 },   // 有兩人攔時大約三次吊一次
  技能全開: { aim: ['lineDeep', 'crossDeep'], jOff: 0, pOff: 0, tip: 0, rcv: 1, blk: 1, srv: ['jump', 'jf'], sk: 2 },
};
const AIMS = (O, hz) => { const g = Math.sign(hz || 1), A = { lineDeep: [8.3, g * 3.9], crossDeep: [8.3, -g * 3.9], sharp: [1.8, -g * 3.9], short: [1.5, hz], behind: [2.2, hz * .7], mid: [5, 0], outLong: [11, 0], outSide: [5, g * 7], own: [-4, 0], antenna: [2, g * 4.6] }; return k => ({ x: sd(O) * A[k][0], z: A[k][1], ok: true }); };

// ---------- 一場比賽 ----------
let lastWhy = null, curStat = null;
const origPoint = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play' && curStat) curStat.onPoint(w, why || '落地'); return origPoint(w, why); };
const bad = v => !Number.isFinite(v);

function playMatch(i, styleName, diff, teamSize) {
  const st = STYLES[styleName];
  MATCH.mode = 'free'; S.diff = diff; S.win = WIN; S.team = teamSize; lineup.prep.side = 0; lineup.prep.role = ROLE; MATCH.noProf = false; newGame();
  const p = W.human, ME = W.ME, O = 1 - ME, s = sd(ME);
  const R = { i, style: styleName, diff, team: teamSize, flags: {}, why: {}, rallies: 0, longRally: 0, simT: 0, me: { setToMe: 0, hit: 0, noHit: 0, setWhenDown: 0, rcvTry: 0, srv: 0, blkJump: 0, sk: 0 }, holes: 0, score: null, win: null };
  const flag = (k, d) => { const o = R.flags[k] || (R.flags[k] = { n: 0, ex: [] }); o.n++; if (o.ex.length < 2 && d) o.ex.push(d); };
  let rallyT0 = W.time, lastState = W.state, stateT = 0, cross = 0, lastSide = 0; const T0 = W.time;
  curStat = { onPoint(w, why) { R.rallies++; const k = (w === ME ? '得:' : '失:') + String(why).slice(0, 14); R.why[k] = (R.why[k] || 0) + 1; const len = W.time - rallyT0; if (len > R.longRally) R.longRally = +len.toFixed(1);
      // 球落在我方場內，落地時 2.2 公尺內沒有任何我方球員：防守漏洞
      const b = W.ball; if (w !== ME && b && Math.sign(b.x) === s && b.y < .5 && Math.abs(b.z) < M.wid && Math.abs(b.x) < M.len && !team(ME).some(q => Math.hypot(q.x - b.x, q.z - b.z) < 2.2)) R.holes++; } };
  // 每一球的狀態
  let ser = -1, plan = null, phase = 'idle', tJump = 0, tPress = 0, takeoff = null, aimT = null, useTip = false, srvKind = 'stand', tossed = false, setSeen = -1, blkSer = -1, rcvPressed = -1, setPressed = -1;
  bot.keys.clear(); bot.trig.clear(); bot.yaw = ME ? -Math.PI / 2 : Math.PI / 2;
  const MAXF = 60 * 60 * 40; // 一場最多模擬 40 分鐘
  for (let f = 0; f < MAXF; f++) {
    const b = W.ball; bot.keys.clear();
    if (st.afk) { /* 完全不動：連發球都不發，看遊戲會不會卡住 */ }
    else if (st.spam) { for (const k of ['fwd', 'back', 'left', 'right', 'rcv', 'mod']) if (rnd() < .3) bot.keys.add(k); for (const k of ['jump', 'atk', 'rcv', 'tip', 'block', 'call', 'stype', 's1', 's2', 's3', 'skill', 'skill2']) if (rnd() < .04) press(k);
      if (f % 30 === 0) { bot.yaw = rnd() * 6.28; bot.fwd = { x: Math.sin(bot.yaw), z: Math.cos(bot.yaw) }; bot.aim = { x: (rnd() - .5) * 24, z: (rnd() - .5) * 14, ok: rnd() < .8 }; } }
    else if (b) {
      if (st.sk && (p.sk || 0) >= (st.sk > 1 ? 100 : 200) && f % 20 === 0) { press(rnd() < .5 ? 'skill' : 'skill2'); R.me.sk++; }
      if (W.state === 'serve' && W.server === p) {
        if (!b.toss) { if (!tossed || W.time - (p.tossAt || -9) > 1.2) { srvKind = pick(st.srv); const A = AIMS(O, pick([-1, 1])); bot.aim = st.wildSrv ? A(pick(['outLong', 'outSide', 'own', 'short', 'lineDeep'])) : A(pick(['lineDeep', 'crossDeep', 'mid', 'short'])); bot.yaw = Math.atan2(bot.aim.x - p.x, bot.aim.z - p.z);
            if (srvKind === 'jf') press('rcv'); else { if (srvKind === 'jump') bot.keys.add('mod'); press('atk'); } tossed = true; R.me.srv++; } }
        else { if (srvKind === 'jump') bot.keys.add('mod'); const hy = p.y + HANDUP + .12; if (b.vy < 0 && b.y < hy + .3 + (st.pOff === 'jump' ? .8 : (st.pOff || 0) * -1)) press('atk'); }
      } else if (W.state === 'play') {
        tossed = false;
        if (W.state !== 'play') { phase = 'idle'; plan = null; }
        const mine = team(ME), front = !backRow(p), myBall = b.lastTeam === ME, Lb = predict(BUMPY), toMe = Lb && Math.sign(Lb.x) === s;
        // --- 對方的球 ---
        if (!myBall || (b.serve && b.lastTeam !== ME)) {
          phase = 'idle';
          const oppAtk = b.lastTeam === O && b.touches === 2 && b.setInfo && Math.sign(b.x) !== s;
          if (toMe && !(b.lastTeam === O && b.touches < 3 && !b.atk && !b.tip && !b.serve && Math.sign(b.x) !== s && Math.abs(b.vx) < 1)) {
            // 球要過來了：最近的人去接（搶球玩法：不管多遠都去）
            const dMe = Math.hypot(Lb.x - p.x, Lb.z - p.z), near = !mine.some(q => q !== p && Math.hypot(Lb.x - q.x, Lb.z - q.z) < dMe - .2);
            if (st.rcv && (near || st.rcv > 1)) { goTo(p, Lb.x, Lb.z, .2); bot.keys.add('rcv'); if (Lb.t < .32 && rcvPressed !== b.serial + b.touches * .1) { press('rcv'); rcvPressed = b.serial + b.touches * .1; R.me.rcvTry++; } }
            else { const g = spot(p, 'g'); goTo(p, s * g.d, g.z, .4); }
          } else if (oppAtk && st.blk && front) {
            // 對方舉球了：到網前對位，算好時間跳
            const h = b.setInfo.hitter, L = predict(2.7), bz = L && Math.sign(L.x) !== s ? L.z : h ? h.z : 0;
            if (Math.abs(bz - spot(p, 'c').z) < 3.6 || st.blk > 1) { goTo(p, s * .55, Math.max(-M.wid + .3, Math.min(M.wid - .3, bz)), .12); const tb = jumpProf(p, 0, 'blk').tApex;
              if (p.y === 0 && blkSer !== b.serial && L && L.t - tb < .06) { press('block'); blkSer = b.serial; R.me.blkJump++; } }
            else { const g = spot(p, 'g'); goTo(p, s * g.d, g.z, .4); }
          } else { const g = spot(p, W.state === 'play' && b.serve ? 'r' : 'g'); goTo(p, s * g.d, g.z, .4); if (st.blk > 1 && front && p.y === 0 && f % 50 === 0) { press('block'); R.me.blkJump++; } }
        }
        // --- 我方的球 ---
        else if (b.lastP === p && b.touches < 3 && !(b.touches === 1 && ROLE !== 'set')) { const c = spot(p, 'c'); goTo(p, s * c.d, c.z, .5); }
        else if (setPhase(p)) {
          // 輪到我舉球（我是舉球員，或別人指定我舉）
          const L = predict(OVERY); if (L) { goTo(p, L.x, L.z, .15); if (setPressed !== b.serial) { if (rnd() < .7) press(pick(['s1', 's2', 's3'])); if (rnd() < .3) press('stype'); setPressed = b.serial; }
            const A = AIMS(O, 1); bot.aim = A('mid'); if (L.t < .28 && Math.hypot(L.x - p.x, L.z - p.z) < 1.2 && f % 4 === 0) press(st.tip && rnd() < st.tip * .3 ? 'tip' : 'atk'); }
        }
        else if (b.touches === 1 && ROLE !== 'set' && !st.noAtk && st.aim) {
          // 一傳出去了：照我要的球種估起跳點，先就位
          if (phase === 'idle') { const type = st.req ? pick(st.req) : 'high'; p.reqType = type; if (st.req && !p.callOn) press('call'); const ln = laneFor(p, type), Ls = predict(2.3), j = jumpProf(p, .6);
            takeoff = { x: s * (ln.d + .3), z: ln.z }; tJump = W.time + (Ls ? Ls.t : .9) + FLY[type] - .12 - j.tApex + st.jOff; aimT = AIMS(O, ln.z)(pick(st.aim)); useTip = rnd() < st.tip; plan = { type, quick: /quick|bq|bkq/.test(type) }; phase = 'pre'; }
          const far = Math.hypot(takeoff.x - p.x, takeoff.z - p.z); if (W.time >= tJump - far / 5.2 - .3) goTo(p, takeoff.x + s * 1.6 * Math.min(1, Math.max(0, (tJump - W.time) / .6)), takeoff.z, .1);
          if (plan.quick && phase === 'pre' && W.time >= tJump && p.y === 0) { press('jump'); phase = 'load'; }
        }
        else if (b.touches === 2 && b.setInfo && b.setInfo.hitter === p && !st.noAtk && st.aim) {
          if (setSeen !== b.serial) { setSeen = b.serial; R.me.setToMe++; if (p.dive > 0 || p.rec > 0 || p.stun > 0) { R.me.setWhenDown++; flag('舉給倒地的我', { dive: +(p.dive || 0).toFixed(2), rec: +(p.rec || 0).toFixed(2), need: +hitNeed(p).toFixed(2), type: b.setInfo.type }); }
            const j = jumpProf(p, .6), L = predict(HANDUP + j.hApex - .1); if (!aimT) { aimT = AIMS(O, p.z)(pick(st.aim)); useTip = rnd() < st.tip; }
            if (L && (phase === 'idle' || phase === 'pre')) { takeoff = { x: L.x + s * .3, z: L.z }; tJump = W.time + L.t - .12 - j.tApex + st.jOff; phase = 'pre'; } }
          if (phase === 'pre') { const far = Math.hypot(takeoff.x - p.x, takeoff.z - p.z); if (W.time >= tJump - far / 5.2 - .05) goTo(p, takeoff.x, takeoff.z, .1); if (W.time >= tJump && p.y === 0) { press('jump'); phase = 'load'; } }
        }
        else { const c = spot(p, b.touches >= 2 ? 'c' : 'a'); goTo(p, s * c.d, c.z, .5); }
        // 空中：轉向目標、按扣球／吊球
        if (phase === 'load' && p.y > 0) { phase = 'air'; tPress = st.pOff === 'jump' ? W.time : W.time + timeToApex(p) + (st.pOff || 0); }
        if ((phase === 'air' || phase === 'load') && aimT) { bot.keys.delete('fwd'); bot.yaw = Math.atan2(aimT.x - p.x, aimT.z - p.z); bot.aim = aimT;
          if (st.smart && phase === 'air' && W.time >= tPress && !p.hitDone && !p.swingReq) { const nb = team(O).filter(q => q.y > .3 && Math.abs(q.x) < 1.2 && Math.abs(q.z - b.z) < 1.3).length; useTip = nb >= 2 && !backRow(p) && rnd() < st.smart; if (useTip) { // 看得到對方站哪：攔網手後面幾個點挑離人最遠的
            const g = Math.sign(p.z || 1), open = c => Math.min(...team(O).filter(q => !(q.y > .3)).map(q => Math.hypot(q.x - sd(O) * c[0], q.z - c[1]))), c = [[2, p.z * .7], [2.2, p.z * .2], [2.6, -g * 1.5], [3.8, g * 3.4], [5, 0]].sort((a, b) => open(b) - open(a))[0]; aimT = { x: sd(O) * c[0], z: c[1], ok: true }; } }
          if (phase === 'air' && W.time >= tPress && !p.hitDone && !p.swingReq) press(useTip ? 'tip' : 'atk');
          if (phase === 'air' && p.y === 0) { if (setSeen === b.serial && b.lastP !== p) R.me.noHit++; phase = 'done'; aimT = null; } }
        if (phase === 'air' && p.hitDone && b.lastP === p) { R.me.hit++; phase = 'done'; aimT = null; }
      } else tossed = false;
    }
    let ok; try { ok = sim.step(); if (COL) COL.tick(); } catch (e) { flag('例外', String(e && e.stack || e).slice(0, 400)); break; }
    // --- 不變量 ---
    const nb = W.ball;
    if (nb && [nb.x, nb.y, nb.z, nb.vx, nb.vy, nb.vz].some(bad)) { flag('NaN球'); break; }
    if (W.players.some(q => [q.x, q.y, q.z].some(bad))) { flag('NaN人'); break; }
    if (nb && Math.hypot(nb.vx, nb.vy, nb.vz) > 42) flag('球速>42', +Math.hypot(nb.vx, nb.vy, nb.vz).toFixed(1));
    if (W.players.some(q => Math.abs(q.x) > 30 || Math.abs(q.z) > 30 || q.y > 6 || q.y < -.01)) flag('人跑出範圍', W.players.filter(q => Math.abs(q.x) > 30 || Math.abs(q.z) > 30 || q.y > 6 || q.y < -.01).map(q => q.role + q.team + ':' + [q.x, q.y, q.z].map(v => v.toFixed(1)))[0]);
    if (W.state !== lastState) { lastState = W.state; stateT = 0; if (W.state === 'serve') { rallyT0 = W.time; cross = 0; phase = 'idle'; aimT = null; } } else stateT += 1 / 60;
    if (nb && W.state === 'play') { const sdn = Math.sign(nb.x); if (sdn && sdn !== lastSide) { lastSide = sdn; cross++; } }
    if (W.state === 'play' && W.time - rallyT0 > 60 && !R.long60) { R.long60 = 1; flag('一球超過60秒', { cross, touches: nb.touches, lastTeam: nb.lastTeam, y: +nb.y.toFixed(2), v: +Math.hypot(nb.vx, nb.vy, nb.vz).toFixed(1) }); }
    if (stateT > 150 && !st.afk) { flag('狀態卡住150秒', { state: W.state, server: W.server && W.server.role + W.server.team, human: W.server === p }); break; }
    if (st.afk && stateT > 40) { R.afkStuck = { state: W.state, serverIsMe: W.server === p }; break; }
    if (!ok) break;
  }
  R.simT = +(W.time - T0).toFixed(0); R.score = W.score.slice(); R.win = W.state === 'over' ? W.score[ME] > W.score[O] : null; if (W.state !== 'over' && !R.afkStuck && !Object.keys(R.flags).length) flag('沒打完');
  R.ms = Object.assign({}, p.ms || {}); R.mates = team(ME).filter(q => q !== p).map(q => ({ r: q.role, ms: Object.assign({}, q.ms || {}) }));
  return R;
}

// ---------- 跑 ----------
const names = ONLY ? ONLY.split(',') : Object.keys(STYLES), DIFFS = ['easy', 'normal', 'hard', 'hell'], out = [], t0 = Date.now();
for (let i = 0; i < N; i++) { reseed(SEED * 100000 + i * 7 + 1); const style = names[i % names.length], diff = DIFFS[Math.floor(i / names.length) % 4 === 0 ? i % 4 : (i + Math.floor(i / names.length)) % 4], ts = FT || (i % 5 === 4 ? 6 : 4);
  let R; try { R = playMatch(i, style, FD || diff, ts); } catch (e) { R = { i, style, diff, team: ts, flags: { 例外: { n: 1, ex: [String(e && e.stack || e).slice(0, 500)] } }, me: {}, why: {} }; }
  out.push(R); if (i % 10 === 9) console.error(`${ROLE} ${i + 1}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
mkdirSync(path.dirname(OUT), { recursive: true }); writeFileSync(OUT, JSON.stringify(out));

// ---------- 摘要 ----------
const sum = (a, f) => a.reduce((n, r) => n + (f(r) || 0), 0), pct = (a, b) => b ? (a / b * 100).toFixed(0) + '%' : '-';
console.log(`== 位置 ${ROLE}：${out.length} 場 ==`);
const done = out.filter(r => r.win !== null); console.log(`打完 ${done.length} 場，勝 ${done.filter(r => r.win).length}（${pct(done.filter(r => r.win).length, done.length)}）；平均一場 ${(sum(done, r => r.simT) / Math.max(1, done.length) / 60).toFixed(1)} 分鐘、${(sum(done, r => r.rallies) / Math.max(1, done.length)).toFixed(0)} 球`);
const FL = {}; for (const r of out) for (const k in r.flags) { const o = FL[k] || (FL[k] = { n: 0, m: 0, ex: [] }); o.n += r.flags[k].n; o.m++; if (o.ex.length < 3) o.ex.push({ i: r.i, style: r.style, diff: r.diff, team: r.team, d: r.flags[k].ex[0] }); }
console.log('可疑：' + (Object.keys(FL).map(k => `${k} ${FL[k].n} 次／${FL[k].m} 場`).join('、') || '無'));
for (const k in FL) console.log('  ' + k + ' 例：' + JSON.stringify(FL[k].ex).slice(0, 700));
console.log('玩法        場  勝率  舉給我 打到 沒打到 得分/出手  攔網跳→得分 接球(dig) 失誤 發球得分/失誤 倒地被舉 漏洞');
for (const n of names) { const a = out.filter(r => r.style === n), d = a.filter(r => r.win !== null); if (!a.length) continue; const m = k => sum(a, r => r.ms && r.ms[k]);
  console.log(n.padEnd(8, '　') + ` ${String(a.length).padStart(3)} ${pct(d.filter(r => r.win).length, d.length).padStart(5)} ${String(sum(a, r => r.me.setToMe)).padStart(6)} ${String(sum(a, r => r.me.hit)).padStart(5)} ${String(sum(a, r => r.me.noHit)).padStart(5)}   ${m('kill')}/${m('atk')}（${pct(m('kill'), m('atk'))}）  ${m('bj')}→${m('blk')}  ${m('dig')}  ${m('err') + m('atkE')}  ${m('ace')}/${m('srvE')}（發 ${m('srv')}）  ${sum(a, r => r.me.setWhenDown)}  ${sum(a, r => r.holes)}` + (a.some(r => r.afkStuck) ? '  卡住:' + JSON.stringify(a.find(r => r.afkStuck).afkStuck) : '')); }
for (const d of DIFFS) { const a = done.filter(r => r.diff === d); console.log(`對手 ${d}：${a.length} 場，勝率 ${pct(a.filter(r => r.win).length, a.length)}，平均比數 ${(sum(a, r => r.score[0]) / Math.max(1, a.length)).toFixed(1)}:${(sum(a, r => r.score[1]) / Math.max(1, a.length)).toFixed(1)}`); }
const WHY = {}; for (const r of out) for (const k in r.why) WHY[k] = (WHY[k] || 0) + r.why[k]; console.log('每球結束原因：' + Object.entries(WHY).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => k + ' ' + v).join('、'));
console.log('最長的一球：' + Math.max(...out.map(r => r.longRally || 0)) + ' 秒');

if (BAL) { const all = COL.atk; console.log(BC.report(COL, ROLE + ' 全場')); COL.atk = all.filter(a => a.me); console.log(BC.report(COL, '玩家自己的攻擊').split('\n').filter(l => !/攔網碰球|回合 中位/.test(l)).join('\n')); COL.atk = all.filter(a => a.team !== W.ME); console.log(BC.report(COL, '對手的攻擊').split('\n').filter(l => !/回合 中位/.test(l)).join('\n'));
  { const q = (f) => { const a = COL.sets.filter(f); return `${a.filter(x => x[0]).length}/${a.length}（${(a.filter(x => x[0]).length / Math.max(1, a.length) * 100).toFixed(0)}%）`; }, N = COL.near, u = v => (v / Math.max(1, N.f) * 1000).toFixed(1);
    console.log(`我方舉球給玩家 ${q(() => 1)}，玩家前排 ${q(x => x[1])}，玩家後排 ${q(x => !x[1])}，玩家自己接第一球 ${q(x => x[2])}`);
    console.log(`同隊靠太近（每千格、每一對合計）：50 公分內 ${u(N.p50)}（跟玩家 ${u(N.h50)}）、70 公分內 ${u(N.p70)}（跟玩家 ${u(N.h70)}）、最長連續 ${N.max} 格`); }
  console.log('舉給玩家 ' + COL.humanSet.n + ' 次，沒人碰就落地 ' + COL.humanSet.floor + '；比分 ' + names.map(n => n + ' ' + out.filter(r => r.style === n && r.score).map(r => r.score.join('-')).join(' ')).join('｜')); }
