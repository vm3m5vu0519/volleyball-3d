// 2026-12-05 新增的 10 張技能卡（sim/skills/cards.js）逐張驗證：帶上之後效果真的發生（用數字），沒帶時沒有任何影響。
//   node tests/node/new-cards.mjs            （不用先 build、不開瀏覽器，約 1 分鐘）
// 三段：
//   A. 沒帶新卡：把 git HEAD 的 src 取出來放暫存資料夾，跟現在的 src 用同樣的種子各打幾場全電腦比賽，
//      每一格把所有球員、球、比分的欄位算成雜湊，逐格比對（欄位名稱也要一樣）→ 必須完全相同
//   B. 單張效果：把球員和球擺成固定的情況，同一個亂數種子，帶卡／沒帶各算一次，直接比數字
//   C. 整場：一位電腦球員帶上新卡打整場（測試腳本在能量滿的時候幫他按發動），
//      數每張卡實際用掉幾次；同一個種子跟沒帶的那一場逐格比，要在某一格開始不一樣（＝效果真的進到比賽裡）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ME = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ME), '..', '..');
const argv = process.argv.slice(2);

// ── 子程序：打一場，印出每 60 格的雜湊和計數（每個程序只能有一個模擬世界，所以一場一個程序）──
if (argv[0] === '--run') {
  const o = JSON.parse(argv[1]), { createSim } = await import(pathToFileURL(o.headless).href);
  const sim = await createSim({ seed: o.seed, teamSize: o.team }), { W, HOOKS, imp } = sim;
  sim.newMatch({ teamSize: o.team, win: 25, diff: 'normal' });
  const rt = await imp('sim/skills/runtime.js');
  const used = {}, cnt = { transF: 0, stkMax: 0, vengeN: 0, act: {} };
  HOOKS.skillUse = (p, k) => { used[k] = (used[k] | 0) + 1; };
  const carriers = [];
  for (const c of o.cards || []) for (const p of W.players.filter(q => q.team === 0 && q.role === c.role)) { for (const k in c.tree) p.tree[k] = c.tree[k]; if (c.eq) p.eq = c.eq; if (c.eq2) p.eq2 = c.eq2; carriers.push(p); }
  const val = (v, d) => v === null || v === undefined ? '~' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(6)) : typeof v === 'string' || typeof v === 'boolean' ? String(v)
    : typeof v === 'function' ? '' : 'id' in v && 'team' in v && 'role' in v ? '#' + v.id : d > 2 ? '' : Array.isArray(v) ? '[' + v.map(x => val(x, d + 1)).join(',') + ']' : '{' + Object.keys(v).sort().map(k => k + ':' + val(v[k], d + 1)).join(',') + '}';
  const keys = new Set(), bkeys = new Set(), hs = []; let H = crypto.createHash('md5'), venge0 = 0;
  for (let f = 0; f < o.frames; f++) {
    for (const p of carriers) { if ((p.sk || 0) >= 100 && !rt.skHas(p, p.eq)) rt.skActivate(p, 0); else if (p.eq2 && (p.sk || 0) >= 100 && !rt.skHas(p, p.eq2)) rt.skActivate(p, 1); }
    const go = sim.step();
    let s = W.state + '|' + W.score.join(':') + '|';
    for (const p of W.players) { for (const k in p) keys.add(k); s += val(p, 0) + ';'; if (p.trans) cnt.transF++; if (p.stk > cnt.stkMax) cnt.stkMax = p.stk; }
    const v = W.players.filter(p => p.venge).length; if (v > venge0) cnt.vengeN += v - venge0; venge0 = v;
    if (W.ball) { for (const k in W.ball) bkeys.add(k); s += val(W.ball, 0); }
    H.update(s); if (f % 60 === 59) { hs.push(H.digest('hex').slice(0, 10)); H = crypto.createHash('md5'); H.update(hs[hs.length - 1]); }
    if (!go) break;
  }
  for (const p of carriers) for (const k in p.skN || {}) cnt.act[k] = (cnt.act[k] | 0) + p.skN[k];
  console.log(JSON.stringify({ hs, keys: [...keys].sort().join(','), bkeys: [...bkeys].sort().join(','), score: W.score.join(':'), used, cnt }));
  process.exit(0);
}

let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const child = o => new Promise((res, rej) => execFile(process.execPath, [ME, '--run', JSON.stringify(o)], { maxBuffer: 1 << 26 }, (e, out, err) => e ? rej(new Error(err || e.message)) : res(JSON.parse(out.trim().split('\n').pop()))));
const firstDiff = (a, b) => { const n = Math.max(a.hs.length, b.hs.length); for (let i = 0; i < n; i++) if (a.hs[i] !== b.hs[i]) return i; return -1; };
const HEADLESS = path.join(ROOT, 'tests', 'node', 'headless.mjs');

// ── A. 沒帶新卡：跟 git HEAD 逐格比 ──
console.log('── A. 沒帶新卡時跟 git HEAD 逐格相同 ──');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-cards-base-'));
{ const list = execFileSync('git', ['ls-tree', '-r', '--name-only', 'HEAD', 'src/core', 'src/data', 'src/model', 'src/sim', 'tests/node/headless.mjs'], { cwd: ROOT }).toString().trim().split('\n');
  for (const f of list) { const to = path.join(base, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, execFileSync('git', ['show', 'HEAD:' + f], { cwd: ROOT, maxBuffer: 1 << 26 })); }
  console.log(`  基準：git HEAD 的 ${list.length} 個檔 → ${base}`); }
const BASEH = path.join(base, 'tests', 'node', 'headless.mjs');
const CASES = [{ team: 4, seed: 11, frames: 60 * 60 * 6 }, { team: 4, seed: 12, frames: 60 * 60 * 6 }, { team: 6, seed: 21, frames: 60 * 60 * 6 }, { team: 6, seed: 22, frames: 60 * 60 * 6 }];
const [oldR, newR] = await Promise.all([Promise.all(CASES.map(c => child({ ...c, headless: BASEH }))), Promise.all(CASES.map(c => child({ ...c, headless: HEADLESS })))]);
CASES.forEach((c, i) => { const a = oldR[i], b = newR[i], d = firstDiff(a, b);
  ok(d < 0 && a.keys === b.keys && a.bkeys === b.bkeys && a.score === b.score, `${c.team} 人制 種子 ${c.seed}：${b.hs.length * 60} 格全部相同（比分 ${a.score} / ${b.score}，球員欄位 ${b.keys.split(',').length} 個、球 ${b.bkeys.split(',').length} 個，名稱一樣）` + (d >= 0 ? `　第 ${d * 60} 格附近開始不同` : ''));
  ok(!Object.keys(b.used).some(k => ['pipe', 'gamble', 'softblk', 'cheer'].includes(k)) && !b.cnt.transF && !b.cnt.stkMax && !b.cnt.vengeN, `　　電腦沒有用到新卡（用掉的技能：${Object.keys(b.used).join('、') || '無'}）`); });
fs.rmSync(base, { recursive: true, force: true });

// ── B. 單張效果 ──
console.log('── B. 單張效果（同一個種子，帶卡／沒帶）──');
const { createSim, reseed } = await import(pathToFileURL(HEADLESS).href);
const sim = await createSim({ seed: 3, teamSize: 4 }), { W, imp } = sim;
sim.newMatch({ teamSize: 4 }); for (let i = 0; i < 30; i++) sim.step();
sim.HOOKS.burst = () => {}; // 粒子會抽比賽的亂數（技能用掉時多噴一次）：這一段要「同一個種子、只差那張卡」，所以先關掉
const { NC, TSK } = await imp('data/skilltree.js'), { skM } = await imp('model/loadout.js'), { doSpike } = await imp('sim/actions/attack.js'), AB = await imp('sim/duel/attackBlock.js'),
  RT = await imp('sim/skills/runtime.js'), CD = await imp('sim/skills/cards.js'), { spd } = await imp('sim/player/motion.js');
const T0 = W.players.filter(p => p.team === 0), T1 = W.players.filter(p => p.team === 1), A = T0.find(p => p.role === 'op'), MB = T1.find(p => p.role === 'mb'), SET = T0.find(p => p.role === 'set');
const NEW = TSK.filter(s => s.nw); ok(NEW.length === 10 && NEW.every(s => s.noAI) && NEW.filter(s => s.act).length === 4, `新卡 ${NEW.length} 張（主動 ${NEW.filter(s => s.act).length}、被動 ${NEW.filter(s => !s.act).length}），全部標了電腦不會帶：${NEW.map(s => s.name).join('、')}`);
const r3 = v => Math.round(v * 1000) / 1000, clearCards = p => { for (const s of NEW) delete p.tree[s.id]; p.skS = {}; p.skOn = null; delete p.trans; delete p.stk; delete p.venge; };
// 扣球：攻手在空中、球在手邊、對方攔網手都拉走；回傳球速、攻擊力、對方反應延後、落點
function spike(seed, q, jx, prep) {
  reseed(seed); W.state = 'play'; W.time = 100; for (const p of T1) { p.x = 7; p.y = 0; p.z = (p.id % 4) - 1.5; p.stun = 0; }
  clearCards(A); A.human = true; A.x = -1.2; A.z = 0; A.y = .8; A.vy = 0; A.app = .8; A.jx = jx; A.plan = null; if (prep) prep(A);
  const B = W.ball; for (const k of Object.keys(B)) delete B[k]; Object.assign(B, { x: -.8, y: 3.3, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: 0, lastP: SET, touches: 2, serial: ++W.SERIAL, trail: [], call: [null, null] });
  doSpike(A, q, 0); A.human = false; const tt = (B.vy + Math.sqrt(B.vy * B.vy + 2 * 9.8 * B.y)) / 9.8, L = { x: B.x + B.vx * tt, z: B.z + B.vz * tt }; // 瞄的落點（不算旋轉；landOf 一格一格走，快球會差到半公尺）
  return { v: Math.hypot(B.vx, B.vz), pow: B.power, react: B.reactT - W.time, lx: L ? L.x : NaN, lz: L ? L.z : NaN, left: { ...A.skS } };
}
const on = id => p => { p.tree[id] = 1; p.skS = { [id]: 1 }; p.skOn = id; };
{ const m = skM(A, 'pipe'), a = spike(5, .9, -4), b = spike(5, .9, -4, on('pipe')), c = spike(5, .9, -2, on('pipe'));
  ok(Math.abs(b.v / a.v - (1 + NC.pipeSpd * m)) < .004 && Math.abs(b.pow - a.pow - NC.pipePow * m) < 1e-9 && Math.abs(b.react - a.react - NC.pipeReact) < 1e-9 && !b.left.pipe,
    `後排強襲（三公尺線後起跳）：球速 ${r3(a.v)} → ${r3(b.v)}（×${r3(b.v / a.v)}，應該 ×${r3(1 + NC.pipeSpd * m)}）、攻擊力 ${r3(a.pow)} → ${r3(b.pow)}、對方晚 ${r3(b.react - a.react)} 秒起步，卡用掉了`);
  ok(c.v === spike(5, .9, -2).v && c.pow === spike(5, .9, -2).pow && c.left.pipe === 1, `後排強襲（三公尺線前起跳）：球速、攻擊力跟沒帶完全一樣（${r3(c.v)}／${r3(c.pow)}），卡還留著`); }
{ const m = skM(A, 'gamble'), N = 300, st = f => { const xs = []; for (let i = 0; i < N; i++) xs.push(f(i)); const mu = xs.reduce((a, b) => a + b, 0) / N; return Math.sqrt(xs.reduce((a, b) => a + (b - mu) ** 2, 0) / N); };
  const a = spike(9, .7, -2), b = spike(9, .7, -2, on('gamble'));
  const sa = [st(i => spike(100 + i, .7, -2).lx), st(i => spike(100 + i, .7, -2).lz)], sb = [st(i => spike(100 + i, .7, -2, on('gamble')).lx), st(i => spike(100 + i, .7, -2, on('gamble')).lz)];
  ok(Math.abs(b.pow - a.pow - NC.gamPow * m) < 1e-9 && sb[0] > sa[0] * 3 && sb[1] > sa[1] * 3 && !b.left.gamble,
    `搏命重扣：攻擊力 ${r3(a.pow)} → ${r3(b.pow)}（+${r3(NC.gamPow * m)}）、球速倍率設定 ×${r3(1 + NC.gamSpd * m)}；同樣瞄對方場中央，落點散布（${N} 球標準差）前後 ${r3(sa[0])} → ${r3(sb[0])} 公尺、左右 ${r3(sa[1])} → ${r3(sb[1])} 公尺`); }
{ const a = spike(5, .9, -2), stk = p => { p.tree.p_streak = 2; p.stk = 3; }, b = spike(5, .9, -2, stk);
  ok(Math.abs(b.v / a.v - (1 + NC.stkSpd * 6)) < .004 && Math.abs(b.pow - a.pow - NC.stkPow * 6) < 1e-9, `連莊（3 層、卡 3 級）：球速 ×${r3(b.v / a.v)}（應該 ×${r3(1 + NC.stkSpd * 6)}）、攻擊力 +${r3(b.pow - a.pow)}`);
  // 層數怎麼來：連續得分 +1（最多 3），丟分歸零，被喊暫停歸零
  clearCards(A); A.tree.p_streak = 2; const B = W.ball; B.atk = false; B.prevHit = null; const seq = [];
  for (const w of [0, 0, 0, 0, 1, 0, 0]) { CD.ncPoint(w); seq.push(A.stk); }
  const opp = T1[0]; opp.tree.timeout = 1; opp.eq = 'timeout'; opp.sk = 100; RT.skActivate(opp, 0);
  ok(seq.join(',') === '1,2,3,3,0,1,2' && A.stk === 0, `連莊層數：我隊連得 4 分、丟 1 分、再得 2 分 → ${seq.join('、')}；對方喊暫停之後 → ${A.stk}`); clearCards(A); }
// 攔網：攔網手在網前最高點，同一顆扣球打在手掌中間
function block(seed, pow, prep) {
  reseed(seed); W.state = 'play'; W.time = 200; for (const p of T1) { p.x = 7; p.y = 0; p.stun = 0; } clearCards(MB); MB.x = .35; MB.z = 0; MB.y = .7; MB.vy = 0; if (prep) prep(MB);
  const R = AB.blockRects(1), top = R[0].top, B = W.ball; for (const k of Object.keys(B)) delete B[k];
  Object.assign(B, { x: .1, y: top - .2, z: 0, vx: 22, vy: -6, vz: 1, atk: true, power: pow, lastTeam: 0, lastP: A, attacker: A, prevP: SET, touches: 3, serial: ++W.SERIAL, trail: [], call: [null, null], hitK: 'atk' });
  for (const k in AB.BSTAT) delete AB.BSTAT[k]; AB.blockResolve(0, top - .2, 0, 1); const L = AB.landOf(B);
  return { k: Object.keys(AB.BSTAT)[0] || 'none', vy: B.vy, lx: L ? L.x : NaN, lz: L ? L.z : NaN, team: B.lastTeam, bt: B.blockTouch };
}
{ const N = 300, tally = prep => { const t = {}; let inCourt = 0, up = 0; for (let i = 0; i < N; i++) { const r = block(500 + i, 13, prep); t[r.k] = (t[r.k] | 0) + 1; if (r.lx > 0 && r.lx < 9 && Math.abs(r.lz) < 4.5) inCourt++; if (r.vy > 3) up++; } return { t, inCourt, up }; };
  const a = tally(), b = tally(on('softblk')), f = t => Object.keys(t).sort().map(k => k + ' ' + t[k]).join('、');
  ok(b.t.soft === N && b.inCourt === N && b.up === N && (a.t.soft | 0) < N, `軟手攔網（${N} 次、對方攻擊力 13 的重扣打在手上）：沒帶 → ${f(a.t)}；帶了 → ${f(b.t)}，球往上而且落在自己場內 ${b.inCourt}/${N} 次`);
  const r0 = block(7, 13), R0 = (reseed(7), AB.blockRects(1)), s0 = (reseed(8), AB.blockStrength(R0[0], R0, 0)); MB.tree.b_venge = 2; MB.venge = 1; const s1 = (reseed(8), AB.blockStrength(R0[0], R0, 0)); MB.venge = 0; const s2 = (reseed(8), AB.blockStrength(R0[0], R0, 0));
  ok(r0 && Math.abs(CD.ncBlockStr({ ...MB, venge: 1 }) - NC.venge * 2) < 1e-9 && s2 === s0, `還以顏色（卡 3 級）：攔網力量 +${r3(NC.venge * 2)}（生效中）；沒生效時攔網力量算出來跟沒帶一樣（${r3(s0)}）`);
  // 什麼時候生效：對方扣球得分 → 下一球生效 → 再下一分收掉
  const B = W.ball; Object.assign(B, { lastTeam: 0, blockTouch: false, atk: true, attacker: A, prevHit: null }); CD.ncPoint(0); const v1 = MB.venge; B.atk = false; CD.ncPoint(0); const v2 = MB.venge;
  ok(v1 === 1 && !v2, `還以顏色的時機：對方扣球得分之後 venge＝${v1}，那一球打完（不是扣球得分）之後 ＝${v2 | 0}`); clearCards(MB); }
{ // 精神喊話
  const mates = T0.filter(p => p !== SET); for (const p of W.players) p.sk = 50; clearCards(SET); SET.tree.cheer = 1; const eq0 = SET.eq; SET.eq = 'cheer'; SET.sk = 120; const n = Math.round(NC.cheer * skM(SET, 'cheer'));
  const r = RT.skActivate(SET, 0);
  ok(r === true && SET.sk === 20 && mates.every(p => p.sk === 50 + n) && T1.every(p => p.sk === 50) && !RT.skHas(SET, 'cheer'), `精神喊話：自己 120 → ${SET.sk}，隊友每人 50 → ${mates.map(p => p.sk).join('／')}（+${n}），對方不變 ${T1.map(p => p.sk).join('／')}`); SET.eq = eq0; clearCards(SET); }
{ // 攻守轉換、越救越勇
  clearCards(A); A.human = false; A.approach = false; const v0 = spd(A); A.tree.a_trans = 2; const v1 = spd(A); CD.ncTouch(A, .6, false, false); const v2 = spd(A); CD.ncTouch(A, .6, true, false); const v3 = spd(A); W.ball.atk = false; CD.ncPoint(1); const v4 = spd(A);
  ok(v1 === v0 && v2 === v0 && Math.abs(v3 / v0 - (1 + NC.trans * 2)) < 1e-9 && v4 === v0, `攻守轉換（卡 3 級）：跑速 ${r3(v0)}；不是自己接第一球 ${r3(v2)}；自己接了第一球 ${r3(v3)}（×${r3(v3 / v0)}）；這一球結束後 ${r3(v4)}`);
  clearCards(A); A.tree.d_charge = 2; A.sk = 10; CD.ncTouch(A, .5, true, true); const a = A.sk; CD.ncTouch(A, .2, true, true); const b = A.sk; CD.ncTouch(A, .9, true, false); const c = A.sk; CD.ncTouch(A, .9, false, true); const d = A.sk;
  ok(a === 10 + NC.charge * 2 && b === a && c === a && d === a, `越救越勇（卡 3 級）：接起扣球（品質 0.5）能量 10 → ${a}；接壞（0.2）、接發球、不是第一球都不加（${b}／${c}／${d}）`); clearCards(A); }
{ // 修正舉球、弱點偵察
  clearCards(SET); const B = W.ball; B.passQ = .3; const a0 = CD.ncSetErr(SET); SET.tree.s_fix = 2; const a1 = CD.ncSetErr(SET); B.passQ = .8; const a2 = CD.ncSetErr(SET);
  ok(a0 === 1 && Math.abs(a1 - (1 - NC.fix * 2)) < 1e-9 && a2 === 1, `修正舉球（卡 3 級）：一傳 C（0.3）舉球偏差 ×${r3(a1)}；一傳 A（0.8）×${a2}；沒帶 ×${a0}`); clearCards(SET);
  const weak = CD.ncWeak(1), other = T1.find(p => p !== weak && p.role !== 'set'); clearCards(A); const n0 = CD.ncRecv(weak, A); A.tree.s_scout = 1; const n1 = CD.ncRecv(weak, A), n2 = CD.ncRecv(other, A);
  ok(n0 === 0 && Math.abs(n1 - NC.scout) < 1e-9 && n2 === 0 && T1.filter(p => p.role !== 'set').every(p => p.st.rcv >= weak.st.rcv), `弱點偵察：對方接發最弱的是 ${weak.ch.name}（接球 ${Math.round(weak.st.rcv * 10)}）；他接我的發球一傳品質 −${r3(n1)}，別人接 −${n2}，沒帶 −${n0}`); clearCards(A); }

// ── C. 整場 ──
console.log('── C. 整場比賽裡真的用到（同一個種子，跟沒帶的那一場比）──');
const FR = 60 * 60 * 8;
const RUNS = [
  ['後排強襲（6 人制左攻兩位＋右攻）', 6, 31, [{ role: 'op', eq: 'pipe', tree: { pipe: 1 } }, { role: 'oh', eq: 'pipe', tree: { pipe: 1 } }], r => r.used.pipe > 0, r => `用掉 ${r.used.pipe | 0} 次（發動 ${r.cnt.act.pipe | 0} 次；只有輪到後排、從三公尺線後起跳才會用掉）`],
  ['搏命重扣（4 人制左攻）', 4, 30, [{ role: 'oh', eq: 'gamble', tree: { gamble: 1 } }], r => r.used.gamble > 0, r => `用掉 ${r.used.gamble | 0} 次（發動 ${r.cnt.act.gamble | 0} 次）`],
  ['軟手攔網（4 人制中間）', 4, 32, [{ role: 'mb', eq: 'softblk', tree: { softblk: 1 } }], r => r.used.softblk > 0, r => `用掉 ${r.used.softblk | 0} 次（發動 ${r.cnt.act.softblk | 0} 次）`],
  ['精神喊話（4 人制舉球）', 4, 33, [{ role: 'set', eq: 'cheer', tree: { cheer: 1 } }], r => r.cnt.act.cheer > 0, r => `發動 ${r.cnt.act.cheer | 0} 次`],
  ['攻守轉換（4 人制左攻）', 4, 34, [{ role: 'oh', tree: { a_trans: 2 } }], r => r.cnt.transF > 0, r => `加速生效 ${r.cnt.transF} 格（約 ${(r.cnt.transF / 60).toFixed(0)} 秒）`],
  ['連莊（4 人制左攻）', 4, 35, [{ role: 'oh', tree: { p_streak: 2 } }], r => r.cnt.stkMax >= 2, r => `最多疊到 ${r.cnt.stkMax} 層`],
  ['越救越勇（4 人制左攻）', 4, 36, [{ role: 'oh', tree: { d_charge: 2 } }], () => true, () => '能量多加（看下面的分歧）'],
  ['還以顏色（4 人制中間）', 4, 37, [{ role: 'mb', tree: { b_venge: 2 } }], r => r.cnt.vengeN > 0, r => `生效 ${r.cnt.vengeN} 球`],
  ['修正舉球（4 人制舉球）', 4, 38, [{ role: 'set', tree: { s_fix: 2 } }], () => true, () => '舉球偏差變小（看下面的分歧）'],
  ['弱點偵察（4 人制右攻）', 4, 39, [{ role: 'op', tree: { s_scout: 1 } }], () => true, () => '對方最弱的人接發球多扣（看下面的分歧）'],
];
const res = await Promise.all(RUNS.map(([, team, seed, cards]) => Promise.all([child({ team, seed, frames: FR, headless: HEADLESS }), child({ team, seed, frames: FR, headless: HEADLESS, cards })])));
RUNS.forEach(([name, , , , test, say], i) => { const [a, b] = res[i], d = firstDiff(a, b);
  ok(test(b) && d >= 0, `${name}：${say(b)}；跟沒帶的那一場在第 ${d < 0 ? '—' : d * 60}～${d < 0 ? '—' : d * 60 + 59} 格開始不一樣（比分 ${a.score} → ${b.score}）`); });
console.log(fail ? `${fail} 項失敗` : '全部通過');
process.exit(fail ? 1 : 0);
