// 超能力排球（暫時版）的檢查，不開瀏覽器：電腦對打有沒有當掉、卡球、穿過冰牆，四種能力有沒有用出來、強弱差多少
//   node tests/node/power.mjs [每種能力打幾場=60]
import { createSim, reseed } from './headless.mjs';
const N = +process.argv[2] || 60, sim = await createSim({ seed: 1 }), { W, MATCH } = sim;
const { PWR, PWR_IDS, PWE_IDS, PWC } = await sim.imp('data/powers.js'), court = await sim.imp('data/court.js');
const { predict } = await sim.imp('sim/ball/physics.js'), { pwIce } = await sim.imp('sim/modes/power.js');
let bad = 0; const check = (ok, m) => { console.log((ok ? '✓ ' : '✗ ') + m); if (!ok) bad++; };
const pct = (a, b) => (100 * a / (b || 1)).toFixed(0) + '%';

// 打一場：only＝{t, k} 那一隊四個人都帶 k
const tot = { use: {}, ev: {}, touch: 0, rally: 0, time: 0, play: 0, stuck: 0, thru: 0, nan: 0, long: 0, burn: 0, guard: 0, iceHit: 0, iceBreak: 0, split: 0, fool: 0 }, has = {}, scores = [];
function game(seed, diff, only) {
  reseed(seed); sim.newMatch({ mode: 'power', diff });
  if (only) for (const p of W.players) if (p.team === only.t) p.pw = only.k;
  const kinds = [0, 1].map(t => new Set(W.players.filter(p => p.team === t).map(p => p.pw)));
  let i = 0, ps = -1, st = 0, rs = 0, px = 0, py = 0, pz = 0, was = '';
  for (; i < 60 * 60 * 30; i++) {
    const c = W.pw.ice.map(o => o && { ...o }), B0 = W.ball; if (B0) { px = B0.x; py = B0.y; pz = B0.z; }
    const go = sim.step(), B = W.ball;
    if (B && ![B.x, B.y, B.z].every(Number.isFinite)) { tot.nan++; break; }
    if (B && B0 === B && W.state === 'play' && was === 'play') {
      tot.play++; if (B.serial !== ps) { ps = B.serial; tot.touch++; st = W.time; } else if (W.time - st > 9) { tot.stuck++; st = W.time; }
      // 球穿過立著的冰牆（打碎的那一下不算）
      if (px * B.x < 0) { const f = px / (px - B.x), z = pz + (B.z - pz) * f, y = py + (B.y - py) * f; for (const o of c) if (o && o.up && o.h > .6 && W.pw.ice[o.t] && Math.abs(z - o.z) < o.hw && y > court.NETH && y < PWC.iceTop) tot.thru++; }
    }
    if (W.state === 'play' && was !== 'play') { rs = W.time; tot.rally++; } if (W.state === 'play' && W.time - rs > 90) { tot.long++; rs = W.time; }
    was = W.state; if (!go) break;
  }
  const S = W.pw.st; for (const k in S.use) tot.use[k] = (tot.use[k] || 0) + S.use[k]; for (const k in S.ev) tot.ev[k] = (tot.ev[k] || 0) + S.ev[k];
  for (const k of ['burn', 'guard', 'iceHit', 'iceBreak', 'split', 'fool']) tot[k] += S[k];
  tot.time += i / 60; const w = W.score[0] > W.score[1] ? 0 : 1; scores.push(W.score.join('-'));
  if (!only) for (const t of [0, 1]) for (const k of kinds[t]) { if (kinds[1 - t].has(k)) continue; const h = has[k] || (has[k] = [0, 0]); h[1]++; if (w === t) h[0]++; }
  return { w, over: W.state === 'over', s: i / 60 };
}

// ---- 一般的：每個人隨機一種 ----
let red = 0, fin = 0; const M0 = Math.max(60, N);
for (let i = 0; i < M0; i++) { const r = game(100 + i, 'normal'); red += r.w === 0; fin += r.over; }
const U = PWR_IDS.map(k => `${PWR[k].name} ${((tot.use[k] || 0) / M0).toFixed(1)}`).join('、');
console.log(`隨機能力 ${M0} 場：每局平均 ${(tot.time / M0 / 60).toFixed(1)} 分、${(tot.rally / M0).toFixed(1)} 球、每球碰 ${(tot.touch / tot.rally).toFixed(1)} 次；我方贏 ${pct(red, M0)}`);
console.log(`每局用幾次：${U}`);
console.log(`接火球 ${tot.burn + tot.guard} 次、兩人一起頂住 ${pct(tot.guard, tot.burn + tot.guard)}；冰牆擋到 ${tot.iceHit}、碎 ${tot.iceBreak}；分身 ${tot.split}、電腦被騙 ${pct(tot.fool, tot.split)}；事件 ${PWE_IDS.map(k => k + ' ' + (tot.ev[k] || 0)).join('、')}`);
console.log(`只有一隊帶的時候的勝率：${PWR_IDS.map(k => `${PWR[k].name} ${has[k] ? pct(...has[k]) + `（${has[k][1]} 場）` : '－'}`).join('、')}；比分 ${scores.slice(0, 12).join(' ')}`);
check(fin === M0, `${M0} 場都打完`); check(PWR_IDS.every(k => tot.use[k] > 0), '四種能力都有用出來'); check(PWE_IDS.every(k => tot.ev[k] > 0), '三種場地事件都有出現');
const uses = Object.values(tot.use).reduce((a, b) => a + b, 0); console.log(`平均 ${(tot.rally * 1 / uses * 8).toFixed(1)} 球（來回）每人放一次`);

// ---- 強弱：一隊四個人都帶同一種，對隨機的隊，兩邊各打一半、難度一樣 ----
for (const k of PWR_IDS) { let w = 0; for (let i = 0; i < N; i++) { const t = i & 1; w += game(5000 + i, 'normal', { t, k }).w === t; } const r = w / N; check(r >= .35 && r <= .65, `全隊${PWR[k].name}的勝率 ${pct(w, N)}（${N} 場，要在 35～65%）`); }
check(!tot.nan, '球的位置沒有壞掉'); check(!tot.stuck, `沒有卡住的球（${tot.stuck}）`); check(tot.long <= tot.rally * .01, `超過 90 秒的來回 ${tot.long} 個／共 ${tot.rally} 個（真的一直打來打去，不是卡球；要在 1% 以內）`); check(!tot.thru, `球沒有穿過冰牆（${tot.thru}）`);

// ---- 冰牆：預測的落點跟真的落點一樣 ----
{ reseed(9); sim.newMatch({ mode: 'power' }); let n = 0, worst = 0, back = 0;
  for (let i = 0; i < 40; i++) {
    for (const p of W.players) { p.x = p.ox = p.team ? 30 : -30; p.stun = 9; p.pe = 0; }
    const B = W.ball, a = W.players.find(p => p.team === 0), d = W.players.find(p => p.team === 1); W.state = 'play'; W.pw.ice = [null, null]; pwIce(d, 0); W.pw.ice[1].h = 1; W.pw.ice[1].hp = 1 + (i % 2); W.pw.ice[1].up = true;
    const v = 12 + i * .45; Object.assign(B, { x: -1, y: 2.95, z: (i % 5) * .5 - 1, vx: v, vy: 0, vz: (i % 3 - 1) * 1.5, held: null, toss: false, serve: false, drive: true, float: 0, spS: 0, spT: 0, lastTeam: 0, lastP: a, touches: 3, serial: ++W.SERIAL, cool: .1, atk: true, power: 5, blockTouch: false, pwK: null }); W.PC = {};
    const L = predict(court.BR); let k = 0; while (W.state === 'play' && k++ < 400) { sim.step(); for (const p of W.players) { p.x = p.team ? 30 : -30; p.stun = 9; } }
    if (!L) { worst = 99; continue; } n++; back += L.x < 0; worst = Math.max(worst, Math.hypot(W.ball.x - L.x, W.ball.z - L.z)); }
  check(n === 40 && worst < .6, `冰牆前後的落點預測跟實際差最多 ${worst.toFixed(2)} 公尺（40 球，${back} 球被擋回去）`); }

// ---- 收掉以後不留東西 ----
sim.newMatch({ mode: 'free' }); check(W.pw === null && court.G === 9.8 && court.PG === 14 && W.players.every(p => p.pw === undefined), '回到別的模式：重力還原、沒有超能力');
console.log(bad ? `\n${bad} 項沒過` : '\n全部通過'); process.exit(bad ? 1 : 0);
