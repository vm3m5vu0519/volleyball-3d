// 照使用者打法寫的自動遊玩腳本（2026-12-04 使用者：「讓我打一把學習我的玩法去寫自動遊玩腳本」）。
// 參數來自 tests/node/record-analyze.mjs 分析 out/recordings/20261204-1545.jsonl（4 人制主攻手、普通難度、25:8）：
//   發球：跳飄 73%、站發 27%，專打對方底線兩個角（離網 7.5～8.9、離邊線 0.3～1.6 公尺），15 球直接得分 8 球。
//   扣球：等在離網約 5.2 公尺，舉球後全速助跑（約 5.5 m/s），離網約 3.1 公尺就起跳往前飛，在離網約 0.6 公尺扣到球；不吊球；按跳之後約 0.5 秒按扣球；打離對手最遠的空檔（離最近的對手中位 2.8 公尺），
//         短球（離網 3 公尺內）約三成、中段四成、深球三成；斜線約四成；對方送過來的第一球靠網就直接扣。
//   要球：不換球種（開球前按的「換」是在換自己的發球種類）；叫球偶爾開、偶爾關。
//   站位：對方發球時站離網約 5.2 公尺。接球：最近的人才去接；球到之前約 0.17 秒按接球鍵（一直按住）。
//   攔網：幾乎不攔（一場 0 次），對方要扣球時退到離網約 4 公尺防守。
//   技能：集滿就用。
// 這個函式要能整段轉成字串丟進瀏覽器執行（tests/node/watch-bot.mjs），所以不能用外面的變數，全部從 G（遊戲的東西）和 P（參數）拿。
// 參數是 tests/node/mimic-tune.mjs 自動調出來的（2026-12-04，319 輪，跟使用者的打法指標差距 40 → 14）
export const MIMIC_P = {srvJF: 0.73, srvDepth: [7.5,8.9], srvSide: [2.9,4.2], depthW: [0.32,0.42,0.26], crossP: 0.37, aimTau: 1.07, preRun: 0.361, runK: 0.72, runC: 0.271, jSlack: 0.18, rcvLead: 0.17, defD: 4.1, rcvD: 5.451, waitD: 5.2, runV: 5.5, jumpD: 1.859, jumpToHit: 0.562, callP: 0.3, skill: 1, block: 0};
export function makeMimic(G, P) {
  const { W, INTENT, predict, team, sd, spot, jumpProf, laneFor, setPhase, timeToApex, backRow, BUMPY, OVERY, HANDUP, M, rnd } = G;
  const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
    A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => bot.spin, consume() { bot.trig.clear(); } };
  const press = k => bot.trig.add(k), pick = a => a[Math.floor(rnd() * a.length)], U = (a, b) => a + (b - a) * rnd();
  const goTo = (p, x, z, stop = .15) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < stop) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; };
  const FLY = { quick: .62, fast: .75, half: .9, high: 1.15 };
  // 扣球瞄準：對方場地切格子，先照使用者的遠近比例抽一段，再挑那一段裡離對手最遠的格子（再加一點誤差）
  const openSpot = (p, O) => { const so = sd(O), opp = team(O).filter(q => q.y < .3 && Math.abs(q.x) > 1.2), band = (() => { const r = rnd(); return r < P.depthW[0] ? [1, 3] : r < P.depthW[0] + P.depthW[1] ? [3, 6] : [6, M.half - .6]; })();
    const wantCross = rnd() < P.crossP, refZ = hitP ? hitP.z : p.z, C = [];   // 直線／斜線照「會在哪裡碰到球」算
    for (let d = band[0]; d <= band[1] + 1e-6; d += .5) for (let z = -M.wid + .5; z <= M.wid - .5 + 1e-6; z += .5) {
      const cross = Math.abs(z - refZ) > 1.5; /* 斜線＝打到離自己這條直線 1.5 公尺以外（跟 record-analyze.mjs 一樣） */ if (cross !== wantCross) continue;
      const dist = Math.min(9, ...opp.map(q => Math.hypot(q.x - so * d, q.z - z))); C.push({ x: so * d, z, ok: true, w: Math.exp(dist / P.aimTau) }); }
    if (!C.length) return { x: so * 5, z: 0, ok: true };
    let r = rnd() * C.reduce((a, c) => a + c.w, 0); for (const c of C) { r -= c.w; if (r <= 0) return c; } return C[C.length - 1]; };   // 照「離對手多遠」抽籤：越空越常被選，但不是每次都挑最空的（使用者瞄的點離最近的對手中位 2.8 公尺）
  let phase = 'idle', tJump = 0, tPress = 0, takeoff = null, aimT = null, tossed = false, setSeen = -1, rcvPressed = -1, setPressed = -1, f = 0, rallyK = '', skSer = -1, srvWant = 'stand', tJ = 0, hitP = null;
  const S = { rcv: 0, hit: 0, srv: 0, blk: 0, sk: 0, req: 0 };
  function think() {
    f++; const p = W.human, b = W.ball; if (!p || !p.human) return; const ME = W.ME, O = 1 - ME, s = sd(ME); bot.keys.clear();
    if (INTENT.local !== bot) { INTENT.local = INTENT.cur = bot; bot.yaw = ME ? -Math.PI / 2 : Math.PI / 2; }
    if (!b) return;
    if (P.skill && (p.sk || 0) >= 200 && W.state === 'play' && b.lastTeam === ME && b.touches === 2 && b.setInfo && b.setInfo.hitter === p && skSer !== b.serial) { skSer = b.serial; press(rnd() < .5 ? 'skill' : 'skill2'); S.sk++; }   // 技能：集滿、球舉給自己的時候用（一場約 7 次）
    // 每一分開始：偶爾切換叫球；輪到自己發球就先決定發什麼（跳飄或站發）
    if (W.state === 'serve') { const k = W.score.join(); if (rallyK !== k) { rallyK = k; if (p.role !== 'set' && rnd() < P.callP) { press('call'); S.req++; } srvWant = rnd() < P.srvJF ? 'jf' : 'stand'; } }
    if (W.state === 'serve' && W.server === p) {
      if (!b.toss) { if ((p.srvType || 'stand') !== srvWant) { if (f % 6 === 0) press('stype'); return; }   // 跟使用者一樣用「換」把發球換成想要的那種
        if (!tossed || W.time - (p.tossAt || -9) > 1.2) { const side = pick([-1, 1]); bot.aim = { x: sd(O) * U(P.srvDepth[0], P.srvDepth[1]), z: side * U(P.srvSide[0], P.srvSide[1]), ok: true }; bot.yaw = Math.atan2(bot.aim.x - p.x, bot.aim.z - p.z);
          press('atk'); tossed = true; S.srv++; } }
      else { const hy = p.y + HANDUP + .12; if (b.vy < 0 && b.y < hy + .3) press('atk'); }
      return; }
    if (W.state === 'serve' && W.server && W.server.team !== ME) { const g = spot(p, 'r'); goTo(p, s * P.rcvD, g.z, .3); }   // 對方發球前：站到使用者習慣的接發位置
    if (W.state !== 'play') { tossed = false; phase = 'idle'; hitP = null; return; }
    tossed = false;
    const mine = team(ME), myBall = b.lastTeam === ME, Lb = predict(BUMPY), toMe = Lb && Math.sign(Lb.x) === s;
    if (!myBall || (b.serve && b.lastTeam !== ME)) { if (phase !== 'over') phase = 'idle';
      // 對方送過來、會掉在網前的球：直接跳起來扣（錄到 2 次）
      const Lh = predict(HANDUP + jumpProf(p, .6).hApex - .1);
      if (b.lastTeam === O && !b.atk && !b.tip && !b.serve && Lh && Math.sign(Lh.x) === s && Math.abs(Lh.x) < 2.2 && !backRow(p) && Math.hypot(Lh.x - p.x, Lh.z - p.z) < 2.5 && phase !== 'air' && phase !== 'load') {
        goTo(p, Lh.x + s * .3, Lh.z, .1); const j = jumpProf(p, .6); if (Lh.t - j.tApex < .14 && p.y === 0) { press('jump'); phase = 'load'; aimT = openSpot(p, O); } }
      else if (toMe && !(b.lastTeam === O && b.touches < 3 && !b.atk && !b.tip && !b.serve && Math.sign(b.x) !== s && Math.abs(b.vx) < 1)) {
        const dMe = Math.hypot(Lb.x - p.x, Lb.z - p.z), near = !mine.some(q => q !== p && Math.hypot(Lb.x - q.x, Lb.z - q.z) < dMe - .2);
        if (near) { goTo(p, Lb.x, Lb.z, .2); if (Lb.t < .45) bot.keys.add('rcv'); const k = b.serial + b.touches * .1; if (Lb.t < P.rcvLead + .05 && rcvPressed !== k) { press('rcv'); rcvPressed = k; S.rcv++; } }
        else { const g = spot(p, 'g'); goTo(p, s * g.d, g.z, .4); } }
      else if (b.lastTeam === O && b.touches === 2 && Math.sign(b.x) !== s) {
        // 對方要扣球：不攔網，退到離網約 4 公尺、對著攻手那一側防守
        const h = b.setInfo && b.setInfo.hitter, hz = h ? h.z : 0; goTo(p, s * P.defD, Math.max(-M.wid + .6, Math.min(M.wid - .6, (spot(p, 'g').z + hz) / 2)), .4); }
      else { const g = spot(p, b.serve ? 'r' : 'g'); goTo(p, s * (b.serve ? P.rcvD : g.d), g.z, .4); } }
    else if (b.lastP === p && b.touches < 3 && !(b.touches === 1 && p.role !== 'set')) { const c = spot(p, 'c'); goTo(p, s * c.d, c.z, .5); }
    else if (setPhase(p)) { const L = predict(OVERY); if (L) { goTo(p, L.x, L.z, .15); if (setPressed !== b.serial) { if (rnd() < .5) press(pick(['s1', 's2', 's3'])); setPressed = b.serial; }
        bot.aim = { x: sd(O) * 5, z: 0, ok: true }; if (L.t < .28 && Math.hypot(L.x - p.x, L.z - p.z) < 1.2 && f % 4 === 0) press('atk'); } }
    else if (b.touches === 1 && p.role !== 'set') {
      if (phase === 'idle' || phase === 'done') { const ln = laneFor(p, 'high'); takeoff = { x: s * P.waitD, z: ln.z }; phase = 'pre'; }
      // 一傳後：退到離網約 5.2 公尺等；球快到舉球員手上（preRun 秒內）就先往攻擊點衝，舉球出手時已經在跑（使用者舉球後 0.49 秒就起跳）
      const Ls = predict(OVERY), ln = laneFor(p, 'high');
      if (Ls && Ls.t < P.preRun) { const tx = s * (ln.d + P.jumpD), dd = Math.hypot(tx - p.x, ln.z - p.z); if (dd > .35) { bot.fwd = { x: (tx - p.x) / dd, z: (ln.z - p.z) / dd }; bot.keys.add('fwd'); } }
      else if (takeoff) goTo(p, takeoff.x, takeoff.z, .25); }
    else if (b.touches === 2 && b.setInfo && b.setInfo.hitter === p) {
      if (setSeen !== b.serial) { setSeen = b.serial; phase = 'pre'; }
      if (phase === 'pre') { const j = jumpProf(p, .6), L = predict(HANDUP + j.hApex - .1);
        if (L) { hitP = L; tJ = W.time + L.t - P.jumpToHit; const jx = L.x + s * P.jumpD, far = Math.hypot(jx - p.x, L.z - p.z), runT = far / (P.runV * P.runK) + P.runC;   /* 起步要加速，平均速度約跑步速度的八成 */
          if (W.time >= tJ - runT || Math.hypot(p.vx, p.vz) > 2.5) { bot.fwd = { x: (L.x - p.x) / Math.hypot(L.x - p.x, L.z - p.z), z: (L.z - p.z) / Math.hypot(L.x - p.x, L.z - p.z) }; bot.keys.add('fwd'); }   // 全速衝向擊球點
          else goTo(p, jx + s * Math.min(3, P.runV * (tJ - W.time) * .9), L.z, .3);   // 還早：退到助跑起點
          if (p.y === 0 && (W.time >= tJ + .06 || Math.hypot(L.x - p.x, L.z - p.z) <= P.jumpD && W.time >= tJ - P.jSlack)) { press('jump'); phase = 'load'; tPress = W.time + P.jumpToHit - .04; } } } }
    else { const c = spot(p, b.touches >= 2 ? 'c' : 'a'); goTo(p, s * c.d, c.z, .5); }
    if (phase === 'load' && p.y > 0) { phase = 'air'; if (!(tPress > W.time - 1)) tPress = W.time + timeToApex(p); }
    if (phase === 'air' || phase === 'load') { if (phase === 'air') bot.keys.delete('fwd'); if (phase === 'air' && (!aimT || W.time > tPress - .12 && !aimT.fresh)) { aimT = openSpot(p, O); aimT.fresh = 1; }   // 快打之前再看一次對手站哪
      if (aimT) { bot.yaw = Math.atan2(aimT.x - p.x, aimT.z - p.z); bot.aim = aimT; }
      if (phase === 'air' && W.time >= tPress && !p.hitDone && !p.swingReq) press('atk');
      if (phase === 'air' && p.y === 0) { phase = 'done'; aimT = null; } }
    if (phase === 'air' && p.hitDone && b.lastP === p) { S.hit++; phase = 'done'; aimT = null; }
  }
  return { bot, think, S };
}
