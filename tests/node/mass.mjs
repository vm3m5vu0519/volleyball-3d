// 大量模擬統計：無畫面跑 AI 對 AI 幾萬分，整理攻防數據，找玩法問題。
// 用法：node --no-warnings tests/node/mass.mjs [--points N] [--seed S] [--diff normal] [--team 4|6] [--json out.json]
// 看的東西：
//   回合：每分過網幾次、得分原因
//   扣球：扣球當下對方幾人起跳攔網、扣球結果（得分／被攔／被防起）
//   攔網：每種結果（攔死、攔回、撐起、打手出界、打穿…）的出手速度、仰角、往側邊的角度、落點，
//         以及有沒有人追得到（最近的人跑到落點要多久 vs 球落地時間）、實際有沒有被救起來、這一分最後誰得
//   一傳：各種發球的一傳評分分布
import fs from 'node:fs';
import { createSim, reseed } from './headless.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--points', 5000), seed = +opt('--seed', 1), diff = opt('--diff', 'normal'), teamSize = +opt('--team', 4), out = opt('--json', null);

const sim = await createSim({ seed, diff, teamSize });
const { W, HOOKS } = sim;
const AB = await sim.imp('sim/duel/attackBlock.js'), BSTAT = AB.BSTAT || {};
const { stepB } = await sim.imp('sim/ball/physics.js');
const landOf = AB.landOf || (b0 => { const b = { ...b0 }; for (let i = 0; i < 600; i++) { stepB(b, 1 / 60); if (b.y <= .105) return { x: b.x, z: b.z }; } return null; }); // 舊版沒有 landOf
const { spd } = await sim.imp('sim/player/motion.js');
const { M } = await sim.imp('data/court.js');

// ── 收集 ──
const R = { points: 0, why: {}, crossHist: {}, rallies: 0, spikes: 0, spk: { b0: 0, b1: 0, b2: 0, b3: 0, kill: 0, blocked: 0, dug: 0, err: 0 }, blockAir: { b0: 0, b1: 0, b2: 0, b3: 0 }, blocks: {}, pass: {}, digs: { tries: 0, up: 0 }, ends: { kill: 0, stuff: 0, ace: 0, srvErr: 0, err: 0, other: 0 } };
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
let rally = null, lastSerial = -1, lastState = '', bPrev = {}, pend = null, spikePend = null;
const deg = r => Math.round(r * 180 / Math.PI);

HOOKS.point = (orig => (w, why) => { if (W.state === 'play' && rally) { rally.why = why || '落地得分'; rally.w = w; } return orig(w, why); })(HOOKS.point);

function blockDiff() { for (const k in BSTAT) if ((BSTAT[k] || 0) !== (bPrev[k] || 0)) { bPrev = { ...BSTAT }; return k; } return null; }
// 誰追得到：對方（球要落下那一邊）最近的人跑到落點的時間 vs 球落地時間
function chase(L, side) {
  if (!L) return null; const b = W.ball; let t = 0; { const c = { ...b }; for (let i = 0; i < 600 && c.y > .3; i++) { c.vy -= 9.8 / 60; c.x += c.vx / 60; c.y += c.vy / 60; c.z += c.vz / 60; t += 1 / 60; } }
  const team = W.players.filter(p => Math.sign(p.x) === side || (Math.abs(p.x) < .3 && (p.team ? 1 : -1) === side));
  let best = 99; for (const p of team) best = Math.min(best, Math.hypot(p.x - L.x, p.z - L.z) / spd(p) + (p.y > 0 ? .4 : 0));
  return { t, need: best, margin: t - best };
}

function onTouch() {
  const b = W.ball, p = b.lastP;
  const bk = blockDiff();
  if (bk) {
    const sp = Math.hypot(b.vx, b.vy, b.vz), back = Math.sign(b.vx) !== Math.sign(rally.lastAtkDir || b.vx) ? 1 : 0;
    const L = landOf(b), side = Math.sign(b.vx) || 1, out = !L || Math.abs(L.x) > M.half || Math.abs(L.z) > M.wid;
    const ch = chase(L, side);
    const e = { t0: W.time, k: bk, sp, elev: deg(Math.atan2(b.vy, Math.hypot(b.vx, b.vz))), side: deg(Math.atan2(Math.abs(b.vz), Math.abs(b.vx))), out, depth: L ? Math.abs(L.x) : null, ch, saved: null, win: null, atkT: rally.atkT };
    (R.blocks[bk] = R.blocks[bk] || []).push(e); pend = e; spikePend = null; if (spikeEv) spikeEv.res = 'blocked'; return;
  }
  // 攔網之後第一次有人碰到球：記這球有沒有被救起來
  if (pend && pend.saved === null) { pend.saved = { team: p.team, isAtk: p.team === pend.atkT, self: p === rally.atkP, y: p.y, dt: W.time - pend.t0, land: p.landT > 0, dive: p.dive > 0 }; }
  if (b.touches === 1 && b.passG && b.lastTeam === p.team) { const k = rally.srvKind && rally.crossings === 1 ? 'srv_' + rally.srvKind : 'dig'; inc(R.pass[k] = R.pass[k] || {}, b.passG); }
  if (spikePend && p.team !== spikePend.team) { spikeEv.res = 'dug'; R.digs.up++; spikePend = null; }
  if (b.atk && p.y > .05) {
    R.spikes++; const opp = W.players.filter(q => q.team !== p.team);
    const near = opp.filter(q => Math.abs(q.x) < 1.6 && Math.abs(q.z - b.z) < 2.2).length, air = opp.filter(q => Math.abs(q.x) < 1.4 && (q.y > .02 || q.jumpAt > W.time)).length;
    inc(R.spk, 'b' + Math.min(3, air)); inc(R.blockAir, 'b' + Math.min(3, near));
    const L0 = landOf(b), dz = L0 ? L0.z - p.z : 0, cross = Math.sign(dz) === -Math.sign(p.z || 1) && Math.abs(dz) > 1.2;
    const reg = !L0 ? '?' : Math.abs(L0.x) > M.half || Math.abs(L0.z) > M.wid ? '出界' : (Math.abs(L0.x) < 3 ? '短' : Math.abs(L0.x) < 6 ? '中' : '深') + (cross ? '斜' : '直');
    spikeEv = { team: p.team, air, near, res: null, reg, sp: Math.hypot(b.vx, b.vy, b.vz), perfect: !!b.perfect, back: !!(p.pos && (p.pos === 1 || p.pos === 5 || p.pos === 6) && W.players.length > 8) }; spikePend = spikeEv; rally.lastAtkDir = b.vx; rally.atkT = p.team; rally.atkP = p; R.digs.tries++;
    spikeLog.push(spikeEv);
  }
}
let spikeEv = null; const spikeLog = [];

const t0 = Date.now(); let steps = 0;
sim.newMatch();
while (R.points < N) {
  if (!sim.step()) { sim.newMatch(); bPrev = { ...BSTAT }; lastSerial = -1; }
  steps++;
  const st = W.state;
  if (st === 'play' && lastState !== 'play') { rally = { crossings: 0, srvKind: W.ball.srvKind || null, why: null }; lastSerial = W.ball.serial; pend = null; spikePend = null; spikeEv = null; rally.lastX = W.ball.x; }
  if (st === 'play' && rally) {
    if (Math.sign(W.ball.x) !== Math.sign(rally.lastX) && Math.abs(W.ball.x) > .01) { rally.crossings++; rally.lastX = W.ball.x; }
    if (W.ball.serial !== lastSerial) { lastSerial = W.ball.serial; onTouch(); }
  }
  if (st === 'point' && lastState === 'play' && rally) {
    R.points++; const why = rally.why || '?'; inc(R.why, why); inc(R.crossHist, Math.min(8, rally.crossings));
    if (pend) pend.win = rally.w === pend.atkT ? 'atk' : 'def';
    if (spikeEv && spikeEv.res === null) spikeEv.res = rally.w === spikeEv.team ? 'kill' : 'err';
    rally = null;
  }
  lastState = st;
}
const secs = (Date.now() - t0) / 1000;

// ── 整理 ──
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 + '%' : '-';
const avg = (a, f) => a.length ? Math.round(a.reduce((s, x) => s + f(x), 0) / a.length * 10) / 10 : '-';
const q = (a, f, p) => { const v = a.map(f).filter(x => x != null).sort((x, y) => x - y); return v.length ? Math.round(v[Math.floor(p * (v.length - 1))] * 10) / 10 : '-'; };
console.log(`== ${teamSize}v${teamSize} 對手${diff}　${R.points} 分、${Math.round(steps / 3600)} 分鐘比賽時間、跑了 ${secs.toFixed(0)} 秒 ==`);
const totalCross = Object.entries(R.crossHist).reduce((s, [k, v]) => s + k * v, 0);
console.log(`每分平均過網 ${(totalCross / R.points).toFixed(2)} 次　分布 ${Object.entries(R.crossHist).map(([k, v]) => `${k}:${pct(v, R.points)}`).join(' ')}`);
console.log('得分原因：' + Object.entries(R.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, R.points)}`).join('、'));
const sl = spikeLog, sres = k => sl.filter(s => s.res === k).length;
console.log(`扣球 ${sl.length}：起跳攔網 0人 ${pct(R.spk.b0, sl.length)}、1人 ${pct(R.spk.b1, sl.length)}、2人 ${pct(R.spk.b2, sl.length)}、3人 ${pct(R.spk.b3, sl.length)}　（網前有人在位置：0人 ${pct(R.blockAir.b0, sl.length)}）`);
console.log(`扣球結果：直接得分 ${pct(sres('kill'), sl.length)}、碰到攔網 ${pct(sres('blocked'), sl.length)}、被防起 ${pct(sres('dug'), sl.length)}、其他（出界、掛網） ${pct(sres('err'), sl.length)}`);
for (const n of [0, 1, 2]) { const g = sl.filter(s => Math.min(2, s.air) === n); console.log(`  起跳 ${n} 人：${g.length} 球　得分 ${pct(g.filter(s => s.res === 'kill').length, g.length)}　碰攔網 ${pct(g.filter(s => s.res === 'blocked').length, g.length)}　被防起 ${pct(g.filter(s => s.res === 'dug').length, g.length)}　失誤 ${pct(g.filter(s => s.res === 'err').length, g.length)}`); }
console.log('攔網碰球後（速度 m/s、仰角、偏離網的垂直方向角度、追得到＝最近的人比球早到）：');
console.log('  結果        次數   速度(中位/90%)  仰角中位  側角中位  出界   追得到  被救起  攻方最後得分');
for (const [k, a] of Object.entries(R.blocks).sort((x, y) => y[1].length - x[1].length)) {
  const reach = a.filter(e => e.ch && e.ch.margin > 0).length;
  const touched = a.filter(e => e.saved).length;
  console.log(`  ${k.padEnd(9)} ${String(a.length).padStart(6)}   ${q(a, e => e.sp, .5)}/${q(a, e => e.sp, .9)}`.padEnd(42) + `${q(a, e => e.elev, .5)}°`.padEnd(10) + `${q(a, e => e.side, .5)}°`.padEnd(10) + pct(a.filter(e => e.out).length, a.length).padEnd(7) + pct(reach, a.length).padEnd(8) + pct(touched, a.length).padEnd(8) + pct(a.filter(e => e.win === 'atk').length, a.length));
}
console.log('一傳評分（A/B/C/D）：');
for (const [k, o] of Object.entries(R.pass)) { const n = Object.values(o).reduce((s, x) => s + x, 0); console.log(`  ${k.padEnd(10)} ${String(n).padStart(6)}  ` + ['A', 'B', 'C', 'D'].map(g => `${g} ${pct(o[g] || 0, n)}`).join('  ')); }
if (out) fs.writeFileSync(out, JSON.stringify({ R, spikeLog: sl.length }, null, 1));
if (argv.includes('--stuffWho')) { const a = (R.blocks.stuff || []).filter(e => e.saved); const c = {}; for (const e of a) { const k = (e.saved.isAtk ? '攻方' : '守方') + (e.saved.self ? '-攻手本人' : '') + (e.saved.land || e.saved.y > 0 ? '-落地中' : '') + (e.saved.dive ? '-飛撲' : ''); c[k] = (c[k] || 0) + 1; } console.log('攔死後誰碰到：', c, '平均反應時間', avg(a, e => e.saved.dt * 100) / 100); }
// 打哪裡比較好：照扣球的預測落點（短＜3 公尺、中 3～6、深＞6；直線／斜線）分組
{ const g = {}; for (const s of sl) (g[s.reg] = g[s.reg] || []).push(s);
  console.log('扣球落點（碰攔網前的預測）→ 結果：');
  for (const [k, a] of Object.entries(g).sort((x, y) => y[1].length - x[1].length)) console.log(`  ${k.padEnd(4)} ${String(a.length).padStart(6)} 球（${pct(a.length, sl.length)}）　得分 ${pct(a.filter(s => s.res === 'kill').length, a.length)}　碰攔網 ${pct(a.filter(s => s.res === 'blocked').length, a.length)}　被防起 ${pct(a.filter(s => s.res === 'dug').length, a.length)}`);
  const pf = sl.filter(s => s.perfect), np = sl.filter(s => !s.perfect);
  console.log(`完美擊球 ${pf.length} 球：得分 ${pct(pf.filter(s => s.res === 'kill').length, pf.length)}、碰攔網 ${pct(pf.filter(s => s.res === 'blocked').length, pf.length)}　（一般 得分 ${pct(np.filter(s => s.res === 'kill').length, np.length)}、碰攔網 ${pct(np.filter(s => s.res === 'blocked').length, np.length)}）`);
  const bk = sl.filter(s => s.back); if (bk.length) console.log(`後排攻擊 ${bk.length} 球（${pct(bk.length, sl.length)}）：得分 ${pct(bk.filter(s => s.res === 'kill').length, bk.length)}、碰攔網 ${pct(bk.filter(s => s.res === 'blocked').length, bk.length)}、被防起 ${pct(bk.filter(s => s.res === 'dug').length, bk.length)}`);
  const sp = sl.map(s => s.sp).sort((a, b) => a - b); console.log(`扣球球速 中位 ${sp[sp.length >> 1].toFixed(1)}　90% ${sp[Math.floor(sp.length * .9)].toFixed(1)} m/s`); }
// AI 讀人的各種反應發生幾次（ai/react.js）
try { const { RSTAT2 } = await sim.imp('sim/ai/react.js'); console.log('AI 反應次數：跟著提早起跳 ' + RSTAT2.commit + '、看出推球 ' + RSTAT2.free + '、空中變招 ' + RSTAT2.replan + '、看攔網改舉 ' + RSTAT2.setRead); } catch (e) {}
