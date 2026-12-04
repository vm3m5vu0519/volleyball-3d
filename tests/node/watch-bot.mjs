// 開一個看得到的瀏覽器視窗，腳本玩家照真人的輸入（移動、接球、起跳、扣球、攔網、發球）打一場給人看。
// 2026-12-04 使用者：「你在本機開網頁 我要看你玩一次」。要先有本機伺服器（out/play 裡 node server.js 8787）。
//   node tests/node/watch-bot.mjs [網址] [難度 easy|normal|hard|hell|god] [最多幾分鐘] [--mimic 用照使用者打法寫的腳本（tests/node/bots/mimic.mjs）]
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const MIMIC = process.argv.includes('--mimic');
const PA = process.argv.slice(2).filter((a, i, A) => !a.startsWith('--') && A[i - 1] !== '--learn'), URL = PA[0] || 'http://localhost:8787/', DIFF = PA[1] || 'normal', MAXMIN = +(PA[2] || 15);
const browser = await chromium.launch({ headless: false, args: ['--start-maximized', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: null }), page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(URL); await page.waitForTimeout(2500);
const LI = process.argv.indexOf('--learn'), LEARN = LI > 0 ? +process.argv[LI + 1] : 0;   // --learn 0～3：設定「電腦學我的打法」（關／對手／隊友／全部）
await page.evaluate(([d, l]) => { S.diff = d; S.learnAI = l; }, [DIFF, LEARN]);
await page.click('#mStart'); await page.waitForTimeout(600);
await page.click(`#pDiff [data-v="${DIFF}"]`).catch(() => {});
await page.click('#pGo'); await page.waitForTimeout(800);
const miss = await page.evaluate(() => ['WORLD', 'INTENT', 'predict', 'team', 'sd', 'spot', 'jumpProf', 'laneFor', 'setPhase', 'timeToApex', 'backRow', 'BUMPY', 'OVERY', 'HANDUP', 'M', 'PRES'].filter(n => { try { return eval('typeof ' + n) === 'undefined'; } catch (e) { return true; } }));
if (miss.length) { console.log('頁面上找不到：' + miss.join('、')); await browser.close(); process.exit(1); }
if (MIMIC) await page.evaluate(({ src, P }) => {   // 照使用者打法寫的腳本：同一個函式整段丟進頁面
  const G = { W: WORLD, INTENT, predict, team, sd, spot, jumpProf, laneFor, setPhase, timeToApex, backRow, BUMPY, OVERY, HANDUP, M, rnd: Math.random };
  const MB = (0, eval)('(' + src + ')')(G, P); window.__botStat = MB.S;
  const loop = () => { try { if (PRES.paused) PRES.paused = false; MB.think(); } catch (e) { window.__botErr = String(e && e.stack || e).slice(0, 300); } requestAnimationFrame(loop); }; loop();
}, { src: makeMimic.toString(), P: MIMIC_P });
// 腳本玩家（照 tests/node/playbot.mjs 的「正常」玩法簡化）：每一格先決定按什麼，遊戲照一般輸入流程讀
else await page.evaluate(() => {
  const W = WORLD, bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
    A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => bot.spin, consume() { bot.trig.clear(); } };
  const press = k => bot.trig.add(k), rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)];
  const goTo = (p, x, z, stop = .15) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < stop) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; };
  const FLY = { high: 1.15 }, AIMK = ['lineDeep', 'crossDeep', 'mid'];
  const AIMS = (O, hz) => { const g = Math.sign(hz || 1), A = { lineDeep: [8.3, g * 3.9], crossDeep: [8.3, -g * 3.9], mid: [5, 0], short: [1.5, hz] }; return k => ({ x: sd(O) * A[k][0], z: A[k][1], ok: true }); };
  let phase = 'idle', tJump = 0, tPress = 0, takeoff = null, aimT = null, useTip = false, srvKind = 'stand', tossed = false, setSeen = -1, blkSer = -1, rcvPressed = -1, setPressed = -1, f = 0;
  window.__bot = bot; window.__botStat = { rcv: 0, hit: 0, srv: 0, blk: 0 };
  const think = () => { f++; const p = W.human, b = W.ball; if (!p || !p.human) return; const ME = W.ME, O = 1 - ME, s = sd(ME), ROLE = p.role; bot.keys.clear();
    if (INTENT.local !== bot) { INTENT.local = INTENT.cur = bot; bot.yaw = ME ? -Math.PI / 2 : Math.PI / 2; }
    if (PRES.paused) PRES.paused = false;
    if (!b) return;
    if (W.state === 'serve' && W.server === p) {
      if (!b.toss) { if (!tossed || W.time - (p.tossAt || -9) > 1.2) { srvKind = pick(['stand', 'jump', 'jf']); bot.aim = AIMS(O, pick([-1, 1]))(pick(['lineDeep', 'crossDeep', 'mid'])); bot.yaw = Math.atan2(bot.aim.x - p.x, bot.aim.z - p.z);
          if (srvKind === 'jf') press('rcv'); else { if (srvKind === 'jump') bot.keys.add('mod'); press('atk'); } tossed = true; __botStat.srv++; } }
      else { if (srvKind === 'jump') bot.keys.add('mod'); const hy = p.y + HANDUP + .12; if (b.vy < 0 && b.y < hy + .3) press('atk'); }
      return; }
    if (W.state !== 'play') { tossed = false; phase = 'idle'; return; }
    tossed = false;
    const mine = team(ME), front = !backRow(p), myBall = b.lastTeam === ME, Lb = predict(BUMPY), toMe = Lb && Math.sign(Lb.x) === s;
    if (!myBall || (b.serve && b.lastTeam !== ME)) { phase = 'idle';
      const oppAtk = b.lastTeam === O && b.touches === 2 && b.setInfo && Math.sign(b.x) !== s;
      if (toMe && !(b.lastTeam === O && b.touches < 3 && !b.atk && !b.tip && !b.serve && Math.sign(b.x) !== s && Math.abs(b.vx) < 1)) {
        const dMe = Math.hypot(Lb.x - p.x, Lb.z - p.z), near = !mine.some(q => q !== p && Math.hypot(Lb.x - q.x, Lb.z - q.z) < dMe - .2);
        if (near) { goTo(p, Lb.x, Lb.z, .2); bot.keys.add('rcv'); const k = b.serial + b.touches * .1; if (Lb.t < .32 && rcvPressed !== k) { press('rcv'); rcvPressed = k; __botStat.rcv++; } }
        else { const g = spot(p, 'g'); goTo(p, s * g.d, g.z, .4); } }
      else if (oppAtk && front) { const h = b.setInfo.hitter, L = predict(2.7), bz = L && Math.sign(L.x) !== s ? L.z : h ? h.z : 0;
        if (Math.abs(bz - spot(p, 'c').z) < 3.6) { goTo(p, s * .55, Math.max(-M.wid + .3, Math.min(M.wid - .3, bz)), .12); const tb = jumpProf(p, 0, 'blk').tApex;
          if (p.y === 0 && blkSer !== b.serial && L && L.t - tb < .06) { press('block'); blkSer = b.serial; __botStat.blk++; } }
        else { const g = spot(p, 'g'); goTo(p, s * g.d, g.z, .4); } }
      else { const g = spot(p, b.serve ? 'r' : 'g'); goTo(p, s * g.d, g.z, .4); } }
    else if (b.lastP === p && b.touches < 3 && !(b.touches === 1 && ROLE !== 'set')) { const c = spot(p, 'c'); goTo(p, s * c.d, c.z, .5); }
    else if (setPhase(p)) { const L = predict(OVERY); if (L) { goTo(p, L.x, L.z, .15); if (setPressed !== b.serial) { if (rnd() < .7) press(pick(['s1', 's2', 's3'])); setPressed = b.serial; }
        bot.aim = AIMS(O, 1)('mid'); if (L.t < .28 && Math.hypot(L.x - p.x, L.z - p.z) < 1.2 && f % 4 === 0) press('atk'); } }
    else if (b.touches === 1 && ROLE !== 'set') {
      if (phase === 'idle') { const ln = laneFor(p, 'high'), Ls = predict(2.3), j = jumpProf(p, .6); takeoff = { x: s * (ln.d + .3), z: ln.z }; tJump = W.time + (Ls ? Ls.t : .9) + FLY.high - .12 - j.tApex; aimT = AIMS(O, ln.z)(pick(AIMK)); useTip = rnd() < .1; phase = 'pre'; }
      const far = Math.hypot(takeoff.x - p.x, takeoff.z - p.z); if (W.time >= tJump - far / 5.2 - .3) goTo(p, takeoff.x + s * 1.6 * Math.min(1, Math.max(0, (tJump - W.time) / .6)), takeoff.z, .1); }
    else if (b.touches === 2 && b.setInfo && b.setInfo.hitter === p) {
      if (setSeen !== b.serial) { setSeen = b.serial; const j = jumpProf(p, .6), L = predict(HANDUP + j.hApex - .1); if (!aimT) { aimT = AIMS(O, p.z)(pick(AIMK)); useTip = rnd() < .1; }
        if (L && (phase === 'idle' || phase === 'pre')) { takeoff = { x: L.x + s * .3, z: L.z }; tJump = W.time + L.t - .12 - j.tApex; phase = 'pre'; } }
      if (phase === 'pre') { const far = Math.hypot(takeoff.x - p.x, takeoff.z - p.z); if (W.time >= tJump - far / 5.2 - .05) goTo(p, takeoff.x, takeoff.z, .1); if (W.time >= tJump && p.y === 0) { press('jump'); phase = 'load'; } } }
    else { const c = spot(p, b.touches >= 2 ? 'c' : 'a'); goTo(p, s * c.d, c.z, .5); }
    if (phase === 'load' && p.y > 0) { phase = 'air'; tPress = W.time + timeToApex(p); }
    if ((phase === 'air' || phase === 'load') && aimT) { bot.keys.delete('fwd'); bot.yaw = Math.atan2(aimT.x - p.x, aimT.z - p.z); bot.aim = aimT;
      if (phase === 'air' && W.time >= tPress && !p.hitDone && !p.swingReq) press(useTip ? 'tip' : 'atk');
      if (phase === 'air' && p.y === 0) { phase = 'done'; aimT = null; } }
    if (phase === 'air' && p.hitDone && b.lastP === p) { __botStat.hit++; phase = 'done'; aimT = null; } };
  const loop = () => { try { think(); } catch (e) { window.__botErr = String(e && e.stack || e).slice(0, 300); } requestAnimationFrame(loop); }; loop();
});
const t0 = Date.now(); let shot = false;
while (Date.now() - t0 < MAXMIN * 60000) { await page.waitForTimeout(5000);
  const st = await page.evaluate(() => ({ state: WORLD.state, sc: WORLD.score && WORLD.score.join(':'), paused: PRES.paused, stat: window.__botStat, err: window.__botErr || '', role: WORLD.human && WORLD.human.role })).catch(() => null);
  if (!st) break; console.log(new Date().toLocaleTimeString(), JSON.stringify(st));
  if (!shot && Date.now() - t0 > 20000) { fs.mkdirSync('out', { recursive: true }); await page.screenshot({ path: 'out/watch-bot.png' }).catch(() => {}); shot = true; }
  if (st.state === 'over') { await page.waitForTimeout(8000); break; } }
if (errs.length) console.log('頁面錯誤：' + errs.slice(0, 3).join(' | '));
await browser.close();
