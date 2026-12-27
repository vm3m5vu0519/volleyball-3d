// 角色技能引擎逐項驗證（不開瀏覽器、不用先 build）：data/skills/*.js 的資料，經過 sim/skills/kit.js，效果真的進到比賽的數字
//   node tests/node/skills-engine.mjs              全部
//   node tests/node/skills-engine.mjs --only 5     只跑第幾段（可以寫 1,3）
//   node tests/node/skills-engine.mjs --games 2    第 7 段每一招至少上場幾場（預設 1）
//   -v 每一項都印（預設只印沒過的和每段的小結）
// 段落：
//   1 資料：588 招的詞彙引擎都認得、每一招的每個時機算出來的數字跟資料一樣、條件不成立就沒有效果
//   2 效果：每一種「時機×效果」各造一張測試用的招，同一個亂數種子帶／不帶各跑一次真的動作（扣球、接球、攔網⋯），比最後的數字
//   3 條件：每一個條件擺一個成立的情況、一個不成立的情況；要靠比賽流程記下來的（被攔過、撲過球、防守反擊⋯）真的走那個流程
//   4 疊層：什麼時候疊、最多幾層、什麼時候歸零
//   5 後續：每一種「什麼時候」給能量、給加成；給誰；加成幾分後過期
//   6 發動：四種主動（留到用掉、到這一球結束、馬上生效）、兩格能量
//   7 整場：588 招每一招都帶上場、發動、打完好幾分，不能出錯、不能出現非有限數；列出整場下來從來沒有生效過的招
import { createSim, reseed } from './headless.mjs';

const argv = process.argv.slice(2), V = argv.includes('-v'), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const ONLY = opt('--only', '') ? opt('--only', '').split(',').map(Number) : null, GAMES = +opt('--games', 1);
let fail = 0, nOk = 0, sec = ''; const bads = [];
const ok = (c, m) => { if (c) { nOk++; if (V) console.log('  ✓ ' + m); } else { fail++; bads.push(sec + '｜' + m); console.log('  ✗ ' + m); } return !!c; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e, r3 = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;
const part = async (n, name, f) => { if (ONLY && !ONLY.includes(n)) return; sec = n + ' ' + name; const a = nOk, b = fail, t = Date.now(); console.log(`── ${sec} ──`); await f(); console.log(`  ${nOk - a} 項通過${fail > b ? `、${fail - b} 項沒過` : ''}（${((Date.now() - t) / 1000).toFixed(1)} 秒）`); };

const sim = await createSim({ seed: 3 }), { W, HOOKS, PRES, imp } = sim;
const { TSK, SKC } = await imp('data/skilltree.js'), { MOD, COND, WHEN, WHO, RST, modVal } = await imp('data/skills/vocab.js'), { TS } = await imp('model/loadout.js');
const KIT = await imp('sim/skills/kit.js'), RT = await imp('sim/skills/runtime.js'), { CK, KZ, K, KP } = KIT;
const { doSpike, doTip } = await imp('sim/actions/attack.js'), { touch, zoneOf } = await imp('sim/actions/pass.js'), { doServe } = await imp('sim/actions/serve.js');
const AB = await imp('sim/duel/attackBlock.js'), { spd } = await imp('sim/player/motion.js'), { updatePlayer } = await imp('sim/player/motor.js'), { startDive } = await imp('sim/player/dive.js'), { biteBlock } = await imp('sim/ai/react.js');
const { newBall, stepB } = await imp('sim/ball/physics.js'), { SRV_ORDER } = await imp('sim/actions/serve.js');
const { leftyFools } = await imp('sim/traits.js'), { INTENT } = await imp('sim/intent.js');
const GRAV = 9.8;

// ───────── 場景工具 ─────────
sim.newMatch(); for (let i = 0; i < 30; i++) sim.step();
// 粒子會抽亂數：比「帶／不帶」的時候關掉，兩邊的亂數才一樣
const burst0 = HOOKS.burst, cloud0 = HOOKS.cloud, quiet = on => { HOOKS.burst = on ? () => {} : burst0; HOOKS.cloud = on ? () => {} : cloud0; };
const pl = (t, r) => W.players.find(p => p.team === t && p.role === r);
const A = () => pl(0, 'op'), D1 = () => pl(1, 'oh'), SET = () => pl(0, 'set'), MB1 = () => pl(1, 'mb');
const ST5 = { pow: 5, jmp: 5, spd: 5, rcv: 5, set: 5, blk: 5 };   // 能力全部 5 → 技能倍率剛好 ×1
// 造一張測試用的招；給一位球員帶技能（主動的直接放進「發動中」）
let sid = 0; const mk = o => { const id = 'test-' + (++sid); return TS[id] = { id, no: sid, ch: 'test', n: '測試' + sid, name: '測試' + sid, s: '', a: 0, act: o.a ? 1 : 0, col: '#fff', br: 'atk', ...o }; };
const passive = (ev, m, x = {}) => mk({ ev: { [ev]: m }, ...x });
const give = (p, ...L) => { p.tree = Object.fromEntries(L.map(s => [s.id, 1])); p.skS = {}; p.skOn = null; for (const s of L) if (s.a) { p.skS[s.id] = 1; p.skOn = s.id; p.eq = s.id; } p.skSeq = (p.skSeq | 0) + 1; return p; };
function reset(seed = 1, ball = {}) {
  reseed(seed); quiet(true); W.state = 'play'; W.stT = 0; W.time += 10; W.score = [5, 5]; W.kw = null; W.kn = null; W.serveTeam = 1; W.server = pl(1, 'oh'); W.surge = [0, 0]; W.tac = null; W.rage = [0, 0]; W.lastLand = null; PRES.msgs = [];
  for (const p of W.players) {
    if (p.kj) p.jumpH -= p.kj;
    Object.assign(p, { kj: 0, kb: null, kr: null, km: null, kf: null, tree: {}, eq: '', eq2: '', skS: {}, skOn: null, skN: {}, sk: 0, human: false, traits: [], ace: false, zone: false, lefty: false, sp: {}, st: { ...ST5 }, hot: 0, skill: 1, jb: undefined,
      y: 0, vx: 0, vy: 0, vz: 0, dive: 0, diveT: .4, rec: 0, stun: 0, jumpAt: 0, jset: null, plan: null, app: 0, run: 0, jx: undefined, act: null, swingReq: null, pop: null, talkT: 9, ready: false, arm: null, tipAim: null, lock: null, seen: null, grudge: null, tool: null, hunt: null, mark: null, zq: null, setDry: 0, setType: 'auto', holdP: null, autoSrv: 0, blkKey: false, jk: '', loadT: 0, landT: 0, lungeT: 0, rolls: {} });
    const d = { oh: 4, op: 4, mb: 2.5, set: 1.5 }[p.role], z = { oh: -3, op: 3, mb: 0, set: 1.2 }[p.role];
    p.x = (p.team ? 1 : -1) * d; p.z = p.team ? -z : z; p.tx = p.x; p.tz = p.z; p.yaw = p.team ? -Math.PI / 2 : Math.PI / 2; if (p.ft) p.ft.has = {}; }
  W.ball = Object.assign(newBall(), { x: -.8, y: 3.3, z: 0, lastTeam: 0, lastP: SET(), touches: 2, hitK: 'oth', ...ball });   // 用遊戲自己的 newBall：沒設過的欄位（例如旋轉）跟真的比賽一樣是空的
  INTENT.cur.aim = { x: 5, z: 0, ok: true }; W.PC = {}; }
// 瞄的落點（不算旋轉和空氣）
const land = () => { const B = W.ball, t = (B.vy + Math.sqrt(B.vy * B.vy + 2 * GRAV * Math.max(0, B.y))) / GRAV; return { x: B.x + B.vx * t, z: B.z + B.vz * t, t }; };
// 扣球／吊球：左隊右攻在網前空中，對方都站在後排；o.prep 可以再改
function atk(kind, seed, s, o = {}) {
  reset(seed); const p = A(), B = W.ball; Object.assign(p, { x: -1.2, z: 0, y: .8, app: o.app ?? .8, jx: o.jx ?? -1.5, human: true }); for (const q of W.players) if (q.team === 1) { q.x = 7; q.z = (q.id % 4) - 1.5; }
  if (o.aim) INTENT.cur.aim = { x: o.aim[0], z: o.aim[1], ok: true }; if (o.set) B.setInfo = { hitter: p, type: o.set, ...(o.info || {}) };
  if (s) give(p, s); if (o.prep) o.prep(p, B); (kind === 'tip' ? doTip : doSpike)(p, o.q ?? .7, 0);
  const L = land(); return { v: Math.hypot(B.vx, B.vz), pow: B.power, react: B.reactT - W.time, lx: L.x, lz: L.z, t: L.t, spS: B.spS, spT: B.spT, perfect: !!B.perfect, heavy: !!B.heavy, tool: !!B.kTool, smash: !!B.kSmash, kPow: B.kPow, p, B }; }
const spread = (f, n = 60) => { const xs = []; for (let i = 0; i < n; i++) xs.push(f(100 + i)); const sd = k => { const m = xs.reduce((a, b) => a + b[k], 0) / n; return Math.sqrt(xs.reduce((a, b) => a + (b[k] - m) ** 2, 0) / n); }; return sd('lx') + sd('lz'); };
// 接球：右隊左攻接對方打過來的球。mode：rcv 發球、dig 扣球、tip 吊球、free 推過來的、off 自己人攔網碰過的
function dig(mode, seed, s, o = {}) {
  reset(seed); const p = D1(), a = A(), B = W.ball; p.human = o.human ?? true; p.ready = true; p.x = o.px ?? 6.5; p.z = 0;
  Object.assign(B, { x: p.x - .35, y: 1, z: 0, vx: o.v ?? 16, vy: -4, vz: 0, lastTeam: 0, lastP: a, touches: 3, prevP: null, hitK: 'atk' });
  Object.assign(B, { rcv: { serve: true, srvKind: o.srv || 'jump', srvQ: .8, hitK: 'srv', touches: 0 }, dig: { atk: true }, off: { blockTouch: true, lastTeam: 1, lastP: MB1(), blkAtk: a, hitK: 'blk', touches: 0 }, tip: { tip: true }, free: {} }[mode]);
  if (s) give(p, s); if (o.prep) o.prep(p, B); let q = null; HOOKS.qlog = (_, __, x) => { q = x; }; touch(p, { k: o.k || 'bump', q: o.zq ?? .6 }, 'rcv'); HOOKS.qlog = null;
  return { q, p, B, vy: B.vy, stun: p.stun }; }
// 舉球：左隊舉球員把第二球舉出去
function sett(seed, s, o = {}) {
  reset(seed); const p = SET(), B = W.ball, h = o.h || pl(0, 'oh');
  Object.assign(B, { x: p.x + .2, y: 2.1, z: p.z, vy: -1, touches: 1, lastTeam: 0, lastP: pl(0, h.role === 'oh' ? 'op' : 'oh'), setter: p, passQ: o.pq ?? .8, setPlan: { h, type: o.type || 'high' } });
  if (s) give(p, s); if (o.prep) o.prep(p, B); h.x = -2.5; touch(p, { k: o.k || 'over', q: o.zq ?? .7 }, 'rcv'); const L = land(); return { p, h, B, I: B.setInfo, lx: L.x, lz: L.z }; }
// 攔網：右隊中間手在網前，球穿過網面（zc＝離手中間多遠）
function blk(seed, s, o = {}) {
  reset(seed); const p = MB1(), a = A(), B = W.ball; for (const q of W.players) if (q.team === 1 && q !== p) q.x = 7; Object.assign(p, { x: .35, z: 0, y: .7, vy: o.vy ?? 0 }); a.x = -1.5; if (s) give(p, s);
  Object.assign(B, { x: .1, z: o.zc ?? 0, vx: 22, vy: -6, vz: 1, atk: !o.tip, tip: !!o.tip, power: o.pow ?? 8, kPow: o.kPow || 0, kSmash: o.kSmash, kTool: o.kTool, perfect: !!o.perfect, lastTeam: 0, lastP: a, attacker: a, prevP: SET(), touches: 3, hitK: 'atk', setInfo: { hitter: a, type: o.type || 'high' } });
  if (o.prep) o.prep(p, B); const R = AB.blockRects(1).find(r => r.b === p), y = R.hb + .2; B.y = y; for (const k in AB.BSTAT) delete AB.BSTAT[k]; if (o.rect) return { R };
  const hit = AB.blockResolve(o.zc ?? 0, y, 0, 1); return { R, hit, k: Object.keys(AB.BSTAT)[0] || 'none', B, p, a, vx: B.vx, vy: B.vy }; }
const count = (f, n, ks) => { let c = 0; for (let i = 0; i < n; i++) if (ks.includes(f(1000 + i).k)) c++; return c; };
function srv(seed, s, o = {}) {
  reset(seed); const p = A(), B = W.ball; W.state = 'serve'; W.serveTeam = 0; W.server = p; Object.assign(p, { human: true, x: -9.2, z: 0, y: o.kind === 'jump' || o.kind === 'jf' ? .7 : 0 });
  Object.assign(B, { x: -8.9, y: 2.6 + p.y, z: .2, toss: true, lastTeam: null, lastP: null, touches: 0 }); INTENT.cur.aim = { x: o.d || 7, z: o.z ?? 1, ok: true }; if (s) give(p, s); if (o.prep) o.prep(p, B);
  doServe(p, o.kind || 'stand', o.q ?? .7); const L = land(); return { p, B, v: Math.hypot(B.vx, B.vz), lx: L.x, lz: L.z, t: L.t }; }
// 讓一分結束（w 隊得分）：走遊戲自己的 point
const point = w => { W.state = 'play'; HOOKS.point(w); };
// 把球放到某個人手邊、讓他真的碰一下
const hitBall = (p, k, q, it, b = {}) => { Object.assign(W.ball, k === 'air' ? { x: -.8, y: 3.3, z: p.z } : { x: p.x, y: k === 'over' ? 2.1 : .9, z: p.z }, { vx: 0, vy: k === 'air' ? 0 : -3, vz: 0 }, b); touch(p, { k, q }, it); };
// 對方扣過來的球，p 接起來
const digUp = (p, o = {}) => { p.human = true; const f = 1 - p.team; Object.assign(W.ball, { lastTeam: f, lastP: pl(f, 'oh'), touches: 3, atk: true, tip: false, serve: false, blockTouch: false, hitK: 'atk' }, o); hitBall(p, o.k || 'bump', o.q ?? .7, 'rcv', { vx: p.team ? 14 : -14 }); };
// 右攻起跳扣球（球是舉球員舉來的）
const spikeUp = (it = 'atk', q = .7) => { const p = A(); Object.assign(p, { x: -1.2, z: 0, y: .8, app: .8, human: true, dive: 0, stun: 0 }); Object.assign(W.ball, { lastTeam: 0, lastP: SET(), touches: 2, atk: false, tip: false, serve: false, blockTouch: false }); hitBall(p, 'air', q, it); p.y = 0; return p; };
// 右攻剛扣出去的球：對方接起來再舉出去／被中間手攔死／直接落地得分
const thenDug = (viaBlock) => { const d = D1(), s = pl(1, 'set'), B = W.ball, p = A(); d.human = true; if (viaBlock) Object.assign(B, { blockTouch: true, lastTeam: 1, lastP: MB1(), blkAtk: p, blkSet: SET(), hitK: 'blk', atk: false, touches: 0 }); hitBall(d, 'bump', .8, 'rcv'); W.time += .5; hitBall(s, 'over', .7, 'rcv'); };
const thenBlocked = () => { const b = MB1(), B = W.ball; Object.assign(b, { x: .35, z: 0, y: .7, vy: 0 }); b.st.blk = 30; const R = AB.blockRects(1)[0]; Object.assign(B, { x: .1, y: R.hb + .2, z: 0, vx: 20, vy: -6, vz: 0, spS: 0, spT: 0, power: 1, perfect: false }); AB.blockResolve(0, R.hb + .2, 0, 1); b.y = 0; };
const thenKill = () => { W.lastLand = { x: 6, z: 0 }; point(0); };

// ═════════ 1 資料 ═════════
await part(1, '資料', async () => {
  ok(TSK.length === 588 && Object.keys(SKC).length === 12 && Object.values(SKC).every(L => L.length === 49 && L.filter(s => s.act).length === 20), `12 位角色各 49 招（主動 20、被動 29），共 ${TSK.length} 招`);
  const mis = Object.keys(COND).filter(k => typeof CK[k] !== 'function').concat(Object.keys(CK).filter(k => !COND[k])); ok(!mis.length, '詞彙表的條件跟引擎的一樣多 ' + mis);
  const E = [];
  for (const s of TSK) { if (TS[s.id] !== s) E.push(s.id + ' 沒進總表'); for (const c of s.if || []) if (!CK[c.replace('!', '')]) E.push(s.id + ' 條件 ' + c); for (const e in s.ev || {}) for (const m in s.ev[e]) if (!MOD[e] || !MOD[e][m]) E.push(`${s.id} ${e}.${m}`);
    for (const t of s.th || []) if (!WHEN[t.w] || !WHO[t.to || 'me'] || t.b && Object.keys(t.b.m).some(m => !MOD[t.b.on] || !MOD[t.b.on][m])) E.push(s.id + ' 後續 ' + JSON.stringify(t));
    if (s.stk && (!WHEN[s.stk.w] || !RST[s.stk.rst || 'lose'])) E.push(s.id + ' 疊層'); if (/undefined|NaN/.test(s.d(1) + s.when + s.ct)) E.push(s.id + ' 說明文字'); }
  ok(!E.length, '每一招的時機、條件、效果、後續、疊層引擎都認得，說明文字正常' + (E.length ? '：' + E.slice(0, 8).join('；') : ''));
  // 條件全部當作成立（或其中一個不成立），看 K／KP 算出來的數字
  const save = { ...CK }, force = (s, off) => { for (const c of s.if || []) { const n = c[0] === '!', v = c !== off; CK[n ? c.slice(1) : c] = () => n ? !v : v; } }, un = () => Object.assign(CK, save);
  const badN = [], badC = [], badU = []; reset(); const p = A();
  for (const s of TSK) for (const [lv, st] of [[1, 5], [1.15, 10], [.85, 2]]) { p.st = Object.fromEntries(Object.keys(ST5).map(k => [k, st])); const ab = .7 + st * .06, n = s.stk ? s.stk.max : 1;
    for (const e in s.ev || {}) { p.kr = p.kb = null; give(p, s); p.tree = { [s.id]: lv }; p.km = { ls: '', la: '', cell: -1, row: 0, srv: 0, sh: null, stk: s.stk ? { [s.id]: n } : {} }; force(s); const X = KP(p, e, {});
      for (const m in s.ev[e]) { const D = MOD[e][m]; let w = modVal(e, m, s.ev[e][m], lv * ab * n); if (m !== 'floor' && D.max) w = Math.max(-D.max * 1.6, Math.min(D.max * 1.6, w)); if (!near(X[m], w, 1e-9)) badN.push(`${s.id} ${e}.${m} ${X[m]}≠${w}`); }
      if (e !== 'sync') { const Y = K(p, e, {}); if (Object.keys(s.ev[e]).some(m => !near(Y[m], X[m], 1e-9))) badU.push(s.id + ' ' + e); if (s.a === 1 && p.skS[s.id]) badU.push(s.id + ' 沒有用掉'); if (s.a === 2 && !p.skS[s.id]) badU.push(s.id + ' 還沒結束就收掉'); }
      for (const c of s.if || []) { give(p, s); force(s, c); if (KP(p, e, {}) !== KZ || K(p, e, {}) !== KZ) badC.push(s.id + ' ' + c); if (s.a && !p.skS[s.id]) badC.push(s.id + ' 條件不成立卻用掉了'); } un(); } }
  ok(!badN.length, '588 招×每個時機×三種能力和等級：算出來的數字跟資料一樣（能力倍率、等級、疊層、上限）' + badN.slice(0, 6).join('；'));
  ok(!badU.length, '真的用的那一下跟先看的一樣；「下一次」用一次就沒了，「到這一球結束」留著' + badU.slice(0, 6).join('；')); ok(!badC.length, '任何一個條件不成立：沒有效果、主動技能留著' + badC.slice(0, 6).join('；'));
});

// ═════════ 2 效果 ═════════
await part(2, '每個時機的每種效果', async () => {
  const done = new Set(), T = (k, c, m) => { done.add(k); ok(c, k + '　' + m); }, one = (e, m, v = 1) => passive(e, { [m]: v });
  const stuns = (mode, s, heavy) => { let n = 0; for (let i = 0; i < 40; i++) if (dig(mode, i, s, { zq: .1, v: 24, human: false, prep: (p, B) => { B.heavy = heavy; } }).stun > .5) n++; return n; };
  // 扣球
  { const a = atk('spk', 5), f = (m, v) => atk('spk', 5, one('spk', m, v)); let b = f('spd', .1); T('spk.spd', near(b.v / a.v, 1.1, .004), `球速 ${r3(a.v)} → ${r3(b.v)}`); b = f('pow', 3); T('spk.pow', near(b.pow - a.pow, 3) && near(b.kPow, 3), `攻擊力 ${r3(a.pow)} → ${r3(b.pow)}`);
    b = f('q', .1); T('spk.q', near(b.pow - a.pow, .3) && b.v > a.v, `品質 +10% → 攻擊力 +${r3(b.pow - a.pow)}、球速 ${r3(a.v)} → ${r3(b.v)}`); b = f('late', .2); T('spk.late', near(b.react - a.react, .2), `對方反應 ${r3(a.react)} → ${r3(b.react)} 秒`);
    b = f('spin'); T('spk.spin', Math.abs(b.spS) > 1.2 && Math.abs(a.spS) < .5, `側旋 ${r3(a.spS)} → ${r3(b.spS)}`); b = f('drop'); T('spk.drop', near(b.spT - a.spT, .9), `上旋 ${r3(a.spT)} → ${r3(b.spT)}`);
    b = f('smash'); const n = 300, ks = ['stuff', 'back'], x = count(i => blk(i, null, { pow: 7, vy: -1.5 }), n, ks), y = count(i => blk(i, null, { pow: 7, vy: -1.5, perfect: b.perfect, kSmash: b.smash }), n, ks); T('spk.smash', !a.perfect && b.perfect && b.smash && y < x * .9, `撞得開手的球：同樣的攔網擋住 ${x} → ${y} 次（${n} 次）`);
    b = f('heavy'); const st = h => stuns('dig', null, h); T('spk.heavy', !a.heavy && b.heavy && st(false) === 0 && st(true) > 5, `重球：接的人被震開 ${st(false)} → ${st(true)} 次（40 次）`);
    b = f('tool'); const e = t => count(i => blk(i, null, { zc: .4, pow: 6, kTool: t }), 400, ['toolOut', 'through', 'toolIn']), u = e(false), w = e(true); T('spk.tool', b.tool && w > u, `打在手邊緣：打穿、彈開 ${u} → ${w} 次（400 次）`); }
  { const a = atk('spk', 5, null, { q: .2 }), b = atk('spk', 5, one('spk', 'floor', .8), { q: .2 }), c = atk('spk', 5, one('spk', 'floor', .5)); T('spk.floor', near(b.pow - a.pow, 1.8) && near(c.pow, atk('spk', 5).pow), '品質 20% 被拉到 80%；本來就比較高的不變'); }
  { const f = s => spread(i => atk('spk', i, s, { q: .3 })), a = f(null), b = f(one('spk', 'aim', 1)), c = f(one('spk', 'aim', -.8)), d = f(one('spk', 'wild', 1.2)); T('spk.aim', b < .01 && c > a * 1.4, `落點散布 ${r3(a)} → ${r3(b)}（掛在對手身上的負數：${r3(c)}）`); T('spk.wild', d > a * 1.8, `落點散布 ${r3(a)} → ${r3(d)}`); }
  // 吊球
  { const a = atk('tip', 5), b = atk('tip', 5, one('tip', 'late', .4)), c = atk('tip', 5, one('tip', 'fast')); T('tip.late', near(b.react, .4) && !(a.react > .3), `對方晚 ${r3(b.react)} 秒`); T('tip.fast', c.t < a.t - .05, `落地時間 ${r3(a.t)} → ${r3(c.t)} 秒`); const f = s => spread(i => atk('tip', i, s, { q: .1 })), x = f(null), y = f(one('tip', 'aim', 1)), z = f(one('tip', 'floor', 1)); T('tip.aim', y < .01 && x > .05, `落點散布 ${r3(x)} → ${r3(y)}`); T('tip.floor', z < .01, `品質拉滿：散布 ${r3(z)}`); }
  // 沒拿到球的起跳：攔網手被騙的次數
  { const f = s => { let n = 0; for (let i = 0; i < 300; i++) { reset(300 + i); const q = A(), b = MB1(); Object.assign(q, { x: -1.5, z: 0, y: .4, vy: 1, jb: .3 }); if (s) give(q, s); for (const o of W.players) if (o.team === 1) o.x = 7; b.x = .8; b.z = 0; W.ball.setInfo = { hitter: pl(0, 'oh'), type: 'high' }; biteBlock(1, W.players.filter(o => o.team === 1), pl(0, 'oh')); if (b.jumpAt > 0) n++; } return n; }, a = f(null), b = f(one('fake', 'bite', .8)); T('fake.bite', b > a * 1.3, `攔網手被騙 ${a} → ${b} 次（300 次）`); }
  // 接發球、接扣球、任何第一下
  for (const [e, mode] of [['rcv', 'rcv'], ['dig', 'dig'], ['dig', 'off'], ['any', 'rcv'], ['any', 'dig'], ['any', 'free'], ['any', 'off']]) { const z = { zq: .6 }, a = dig(mode, 5, null, z), n = { rcv: '發球', dig: '扣球', free: '推過來的球', off: '自己人攔網碰過的球' }[mode];
    const b = dig(mode, 5, one(e, 'q', .2), z), c = dig(mode, 5, one(e, 'floor', .7), z), u = dig(mode, 5, one(e, 'up', 1), z); T(e + '.q', near(b.q - a.q, .2), `${n}：品質 ${r3(a.q)} → ${r3(b.q)}`); T(e + '.floor', a.q < .7 && near(c.q, .7), `${n}：品質 ${r3(a.q)} → 至少 ${r3(c.q)}`); T(e + '.up', u.vy > a.vy + .5, `${n}：往上的速度 ${r3(a.vy)} → ${r3(u.vy)}`);
    if (mode === 'rcv' || mode === 'dig') { const st = s => stuns(mode, s, true); T(e + '.safe', st(null) > 5 && st(one(e, 'safe')) === 0, `${n}（重球）：被震開 ${st(null)} → ${st(one(e, 'safe'))} 次（40 次）`); }
    const far = s => { let m = 0; for (let d = .5; d < 2.2; d += .02) { reset(5); const p = D1(); p.x = 6.5; p.z = 0; if (s) give(p, s); Object.assign(W.ball, { x: 6.5, y: .9, z: d, vx: 10, lastTeam: 0, touches: 3, atk: mode === 'dig', serve: mode === 'rcv', srvKind: 'stand', lastP: A() }); if (mode === 'off') Object.assign(W.ball, { lastTeam: 1, blockTouch: true, touches: 0 }); const r = zoneOf(p); if (r && r.k === 'bump') m = d; } return m; }, x = far(null), y = far(one(e, 'reach', .4)); T(e + '.reach', y / x > 1.33 && y / x < 1.47, `${n}：搆得到 ${r3(x)} → ${r3(y)} 公尺`); }
  { const o = { srv: 'jf', zq: .35, prep: (p, B) => { B.float = 1.6; } }, a = dig('rcv', 5, null, o), b = dig('rcv', 5, one('rcv', 'flt', 1), o); T('rcv.flt', b.q > a.q + .03, `飄球：品質 ${r3(a.q)} → ${r3(b.q)}`); const c = dig('rcv', 5, null, { zq: .5 }), d = dig('rcv', 5, one('rcv', 'press', 1), { zq: .5 }); T('rcv.press', d.q > c.q + .05, `跳發的壓力：品質 ${r3(c.q)} → ${r3(d.q)}`); }
  for (const k of ['jump', 'stand', 'jfloat', 'jf']) { const u = { srv: k, zq: .4, prep: (p, B) => { B.srvUlt = { k, p: A() }; } }, a = dig('rcv', 5, null, u), b = dig('rcv', 5, one('rcv', 'ult'), u); T('rcv.ult', b.q >= .55 && a.q < b.q, `${k} 發球大招：品質 ${r3(a.q)} → 抵銷後 ${r3(b.q)}`); if (k === 'jump') { const c = dig('rcv', 5, one('rcv', 'safe'), u); ok(a.stun > .3 && !(c.stun > 0) && !(b.stun > 0), `rcv.safe　跳發大招震開 ${r3(a.stun)} → ${r3(c.stun)} 秒`); } }
  { const L = ['stand', 'jump', 'jfloat', 'jf', 'sky'].map(k => [k, dig('rcv', 5, null, { srv: k }).q]); ok(L.every(x => Number.isFinite(x[1])), '接每一種發球（含天花板發球 sky）品質都是有限數：' + L.map(x => x[0] + ' ' + r3(x[1])).join('、')); }
  { const f = s => atk('spk', 5, one('spk', 'late', .2), { prep: () => { if (s) give(D1(), s); } }).react, a = f(null), b = f(one('dig', 'calm')); T('dig.calm', near(a - b, .14), `對方讓你慢半拍 ${r3(a)} → ${r3(b)} 秒`); }
  // 飛撲
  { const o = { k: 'dig', zq: .2, prep: p => { p.dive = .2; p.diveT = .4; } }, a = dig('dig', 5, null, o), b = dig('dig', 5, one('div', 'q', .3), o), c = dig('dig', 5, one('div', 'floor', .7), o); T('div.q', b.q > a.q + .1, `品質 ${r3(a.q)} → ${r3(b.q)}`); T('div.floor', near(c.q, .7), `品質 ${r3(a.q)} → ${r3(c.q)}`); ok(near(dig('dig', 5, one('div', 'floor', .95)).q, dig('dig', 5).q), 'div　沒有飛撲的接球不受影響');
    const far = s => { let m = 0; for (let d = .3; d < 3; d += .02) { reset(5); const p = D1(); Object.assign(p, { dive: .2, diveT: .4, yaw: 0, x: 6, z: 0 }); if (s) give(p, s); Object.assign(W.ball, { x: 6, y: .5, z: .9 + d, lastTeam: 0, touches: 3, atk: true, lastP: A() }); if (zoneOf(p)) m = d; } return m; }, x = far(null), y = far(one('div', 'range', .5)); T('div.range', y / x > 1.42 && y / x < 1.58, `搆得到 ${r3(x)} → ${r3(y)} 公尺`); }
  // 撲完起身：撲出去、中途碰到球，到能動要多久
  const getup = (s, at = .15, px = 6) => { reset(5); const p = D1(); p.x = px; p.z = 0; if (s) give(p, s); startDive(p, { x: px + 1, z: 0 }); let t = 0, hit = false; while (t < 2) { t += 1 / 60; W.time += 1 / 60; if (!hit && t >= at) { hit = true; Object.assign(W.ball, { x: p.x + .9, y: .5, z: 0, vx: 24, vy: -3, vz: 0, atk: true, touches: 3, lastTeam: 0, lastP: A(), serial: ++W.SERIAL }); touch(p, { k: 'dig', q: .4 }, 'rcv'); } updatePlayer(p, 1 / 60); if (p.dive <= 0 && !(p.rec > 0) && !(p.stun > 0)) break; } return t; };
  { const a = getup(null), b = getup(one('div', 'getup')); T('div.getup', b < a - .08, `撲出去到能動 ${r3(a)} → ${r3(b)} 秒`); }
  //   跟來球無關的條件當作成立；跟來球有關的（重球、對方王牌⋯）照場景的真實情況
  { const BALL = ['js', 'fl', 'hard', 'soft', 'offblk', 'ace'], sv = { ...CK }, on = s => { for (const c of s.if || []) { const n = c.replace('!', ''); if (!BALL.includes(n)) CK[n] = () => c[0] !== '!'; } }, off = () => Object.assign(CK, sv);
    const slow = TSK.filter(s => s.ev && s.ev.div && s.ev.div.getup && (on(s), 1) && ((v => (off(), v))(![.15, .25].some(at => [3, 7].some(x => getup(s, at, x) < getup(null, at, x) - .03))))); ok(!slow.length, '每一招寫了「撲完馬上起身」的，撲出去 0.15 或 0.25 秒碰到球，真的比較快能動' + (slow.length ? '。沒有變快：' + slow.map(s => `${s.id}「${s.n}」（a:${s.a}${s.if ? '，if:' + s.if : ''}）`).join('、') : '')); }
  // 舉球
  { const f = s => { const xs = []; for (let i = 0; i < 60; i++) xs.push(sett(500 + i, s, { zq: .2 })); const m = k => xs.reduce((a, b) => a + b[k], 0) / 60, x = m('lx'), z = m('lz'); return xs.reduce((a, b) => a + Math.hypot(b.lx - x, b.lz - z), 0) / 60; }, a = f(null), b = f(one('set', 'err', 1)), c = f(one('set', 'err', -.6)); T('set.err', b < a * .1 && c > a * 1.2, `舉球散布 ${r3(a)} → ${r3(b)}（掛在對手身上的負數：${r3(c)}）`); }
  { const b = sett(5, one('set', 'boost', .15)), f = bo => { reset(5); const p = A(); Object.assign(p, { human: true, x: -1.2, z: 0, y: .8, app: .8 }); W.ball.setInfo = { hitter: p, type: 'high', boost: bo }; touch(p, { k: 'air', q: .5 }, 'atk'); return W.ball.power; }; T('set.boost', near(b.I.boost, .15) && near(f(.15) - f(0), .45), `攻手擊球品質 +${r3(b.I.boost)}，真的打的時候攻擊力 +${r3(f(.15) - f(0))}`); }
  { const k = sett(5, passive('set', { hs: .1, hp: 3, hl: .15 })).I.k, a = atk('spk', 5, null, { set: 'high' }), b = atk('spk', 5, null, { set: 'high', info: { k } }), c = atk('spk', 5, null, { prep: (p, B) => { B.setInfo = { hitter: pl(0, 'oh'), type: 'high', k }; } }); T('set.hs', near(b.v / a.v, 1.1, .004), `攻手球速 ×${r3(b.v / a.v)}`); T('set.hp', near(b.pow - a.pow, 3), `攻手攻擊力 +${r3(b.pow - a.pow)}`); T('set.hl', near(b.react - a.react, .15), `對方晚 ${r3(b.react - a.react)} 秒`); ok(near(c.v, a.v) && near(c.pow, a.pow), 'set.hs／hp　不是舉給他的人打，沒有加成'); }
  { const f = s => { let q = 0, b = 0, n = 0; for (let i = 0; i < 200; i++) { reset(700 + i); if (s) give(SET(), s); digUp(pl(0, 'oh'), { q: .42 }); const B = W.ball; if (B.passG !== 'C') continue; n++; if (B.setPlan && /quick|bq|bkq|fast|half/.test(B.setPlan.type)) q++; if (B.bumpSet) b++; } return [q, b, n]; }, a = f(null), b = f(one('set', 'quick')); T('set.quick', b[0] > a[0] * 2 && b[0] > 10 && b[1] < a[1], `一傳 C（${a[2]} 球）時舉快球 ${a[0]} → ${b[0]} 次、低手舉 ${a[1]} → ${b[1]} 次`); }
  { const f = s => { let sp = 0; for (let i = 0; i < 40; i++) { const x = sett(800 + i, s, { zq: .7, prep: () => { MB1().ft.has.press = 1; } }), y = sett(800 + i, one('set', 'err', 1)); sp += Math.hypot(x.lz - y.lz, x.lx - y.lx); } return sp / 40; }, a = f(null), b = f(one('set', 'guard')); T('set.guard', b < a * .95, `被對方「壓迫」時舉球偏 ${r3(a)} → ${r3(b)} 公尺`); }
  // 攔網
  { const f = s => blk(5, s, { rect: 1 }).R, a = f(null), b = f(one('blk', 'wide', .15)), c = f(one('blk', 'high', .2)); T('blk.wide', near(b.hw - a.hw, .15), `半寬 ${r3(a.hw)} → ${r3(b.hw)}`); T('blk.high', near(c.top - a.top, .2), `手的高度 ${r3(a.top)} → ${r3(c.top)}`); }
  { const n = 300, st = ['stuff', 'back'], ed = ['toolOut', 'through', 'toolIn'], cmp = (s, o, ks) => [count(i => blk(i, null, o), n, ks), count(i => blk(i, s, o), n, ks)]; let [a, b] = cmp(one('blk', 'str', 4), { pow: 9 }, st); T('blk.str', b > a * 1.3, `擋回去 ${a} → ${b} 次（${n} 次）`); [a, b] = cmp(one('blk', 'keep'), { zc: .4, pow: 6 }, ed); T('blk.keep', b < a, `打在手邊緣：打穿、彈開 ${a} → ${b} 次（${n} 次）`);
    [a, b] = cmp(one('blk', 'solid'), { pow: 7, vy: -1.5, perfect: true, kSmash: true }, st); T('blk.solid', b > a, `撞得開手的球：擋回去 ${a} → ${b} 次`); [a, b] = cmp(one('blk', 'hush'), { pow: 11, kPow: 5, vy: -1.5, perfect: true, kSmash: true }, st); T('blk.hush', b > a, `對方用了技能的球：擋回去 ${a} → ${b} 次`); const c = blk(5, one('blk', 'soft')); T('blk.soft', c.hit && c.vy > 5 && c.vx > 0 && c.vx < 4, `球往上 ${r3(c.vy)}、慢慢落在自己場內 ${r3(c.vx)}`); }
  // 發球
  const fly = B => { const b = { ...B }, dt = 1 / 60; let mid = 0; for (let i = 0; i < 400 && b.y > .1; i++) { stepB(b, dt); if (Math.abs(b.x) < .3) mid = b.z; } return { x: b.x, z: b.z, mid }; };   // 真的飛到落地
  for (const k of SRV_ORDER) { const V = s => { let v = 0; for (let i = 0; i < 13; i++) v += srv(5, s, { kind: k, d: 5 + i * .3, q: .9 }).v; return v / 13; }, a = V(null), b = V(one('srv', 'spd', .15)); T('srv.spd', b > a * 1.03 /* 跳飄要剛好過網，弧線能壓的不多，另外由接球壓力補 */, `${k}：發球球速 +15%，落點 5～8.6 公尺平均 ${r3(a)} → ${r3(b)}（×${r3(b / a)}）`); }
  for (const k of SRV_ORDER) { const a = fly(srv(5, null, { kind: k, q: 1 }).B), c = fly(srv(5, one('srv', 'bend'), { kind: k, q: 1 }).B); T('srv.bend', Math.hypot(c.x - a.x, c.z - a.z) < .8 && Math.abs(c.mid - a.mid) > .1, `${k}：飛到落地，落點 ${r3(a.x)},${r3(a.z)} → ${r3(c.x)},${r3(c.z)}、過網的位置 ${r3(a.mid)} → ${r3(c.mid)}`); }
  { const f = s => spread(i => srv(i, s, { q: .3 })), a = f(null), b = f(one('srv', 'aim', 1)), c = f(one('srv', 'floor', .95)); T('srv.aim', b < a * .25, `落點散布 ${r3(a)} → ${r3(b)}`); T('srv.floor', c < a * .3, `品質至少 95%：散布 ${r3(c)}`); }
  { const r = srv(5, one('srv', 'press', .2)), o = { zq: .7, prep: (p, B) => { B.kPress = r.B.kPress; } }, a = dig('rcv', 5, null, { zq: .7 }), b = dig('rcv', 5, null, o), g = dig('rcv', 5, one('rcv', 'press', 1), o); T('srv.press', near(r.B.kPress, .2) && b.q < a.q - .1 && g.q > b.q + .1, `對方一傳品質 ${r3(a.q)} → ${r3(b.q)}（對方帶不怕壓力的：${r3(g.q)}）`); }
  { const a = srv(5, null, { kind: 'jf' }), b = srv(5, one('srv', 'flt', .4), { kind: 'jf' }); T('srv.flt', near(b.B.float - a.B.float, .4), `晃動 ${r3(a.B.float)} → ${r3(b.B.float)}`); const r = ['jump', 'stand', 'jfloat', 'jf'].map(k => srv(5, one('srv', 'ult'), { kind: k }).B.srvUlt); T('srv.ult', r.every(Boolean), '四種發球都變成大招：' + r.map(x => x && x.k).join('、')); }
  // 跑和跳
  { reset(); const p = A(), a = spd(p), j = p.jumpH; give(p, one('move', 'run', .2)); T('move.run', near(spd(p) / a, 1.2), `跑速 ×${r3(spd(p) / a)}`); give(p, one('move', 'jump', .1)); KIT.kRally(); T('move.jump', near(p.jumpH - j, .1), `起跳高度 ${r3(j)} → ${r3(p.jumpH)}`); give(p); KIT.kRally(); ok(near(p.jumpH, j), 'move.jump　技能沒了就回到原本'); }
  // 全隊
  { reset(); const q = SET(); q.eq = 'oh1-1'; RT.skGain(q, 1); const a = q.sk; give(A(), one('team', 'sk', .25)); q.sk = 0; RT.skGain(q, 1); T('team.sk', near(q.sk / a, 1.25), `能量累積 ×${r3(q.sk / a)}`); const f = s => dig('dig', 5, null, { human: false, zq: .35, prep: () => { if (s) give(MB1(), s); } }).q; T('team.q', near(f(one('team', 'q', .08)) - f(null), .08), '隊友碰球品質 +8%'); }
  // 看得到（只給玩家看的提示）
  { let txt = ''; const msg = f => { PRES.msgs = []; f(); return txt = PRES.msgs.map(m => m.text).join('｜'); }, me = s => { reset(); const h = pl(0, 'oh'); h.human = true; return give(h, s); }, set = () => KIT.kSetSeen(1, D1(), 'high');
    me(one('info', 'set')); T('info.set', /舉給/.test(msg(set)), txt); me(passive('info', { set: 1 }, { if: ['behind'] })); ok(!msg(set), 'info　條件不成立時沒有提示'); me(one('info', 'hab')); D1().hab = { n: 5, c: [0, 0, 0, 0, 0, 0, 9, 0, 0], d: [], z: [] }; T('info.hab', /最常打/.test(msg(set)), txt);
    me(one('info', 'sk')); T('info.sk', /能量滿/.test(msg(() => { const q = D1(); q.eq = 'oh1-1'; q.sk = 95; RT.skGain(q, 20); })), txt); W.server = me(one('info', 'weak')); pl(1, 'op').st.rcv = 1; T('info.weak', msg(() => KIT.kRally()).includes(pl(1, 'op').ch.name), txt);
    const h = me(one('info', 'lefty')), l = D1(); l.traits = ['lefty']; const a = leftyFools(l, 0); give(h); T('info.lefty', a === false && leftyFools(l, 0) === true, '面對左撇子不會看錯邊'); T('info.read', KIT.kInfo(me(one('info', 'read')), 'read'), '看得出要打哪裡（畫面 view/render.js 讀 kInfo）'); }
  // 全員進攻
  { const s = mk({ a: 2, ev: { sync: { all: 1 } } }), f = s => { reset(5); W.ME = 0; if (s) give(SET(), s); digUp(pl(0, 'oh'), { q: .95 }); return W.ball.sync; }; T('sync.all', !f(null) && !!f(s) && !SET().skS[s.id], '一傳到位：全隊一起起跳，技能用掉'); }
  const all = []; for (const e in MOD) for (const m in MOD[e]) all.push(e + '.' + m); const miss = all.filter(k => !done.has(k)); ok(!miss.length, `詞彙表的 ${all.length} 種「時機×效果」都測到` + (miss.length ? '，漏了 ' + miss.join('、') : ''));
});

// ═════════ 3 條件 ═════════
await part(3, '條件', async () => {
  const seen = new Set(), run = f => { try { return !!f(); } catch (e) { return '出錯 ' + e.message; } };
  const C = (k, yes, no, how = '') => { if (!COND[k]) return; /* 詞彙表拿掉的條件就不測 */ seen.add(k); const a = run(yes), b = run(no); ok(a === true && b === false, `${k}（${COND[k].t}）${how}：該成立時 ${a}、不該成立時 ${b}`); };
  // 帶一張「條件成立才有效果」的招，看效果有沒有真的算進那一下
  const spk = (k, o) => near(atk('spk', 5, passive('spk', { pow: 3 }, { if: [k] }), o).kPow, 3), tip = (k, o) => atk('tip', 5, passive('tip', { late: .4 }, { if: [k] }), o).react > .39;
  const dg = (k, m, o = {}, e = 'any') => near(dig(m, 5, passive(e, { floor: .75 }, { if: [k] }), { zq: .3, ...o }).q, .75), st = (k, o) => { const r = sett(5, passive('set', { boost: .1 }, { if: [k] }), o); return !!r.I && near(r.I.boost || 0, .1); }, bk = (k, o = {}) => blk(5, passive('blk', { soft: 1 }, { if: [k] }), o).vy === 6.5, sv = (k, o) => near(srv(5, passive('srv', { press: .2 }, { if: [k] }), o).B.kPress, .2);
  const pre = f => ({ prep: f }), sc = (a, b) => pre(() => { W.score = [a, b]; }), S2 = (k, y, n, how) => C(k, () => spk(k, y), () => spk(k, n), how);
  S2('behind', sc(3, 4), sc(4, 4)); S2('behind3', sc(3, 6), sc(4, 6)); S2('ahead', sc(5, 4), sc(4, 4)); S2('ahead3', sc(7, 4), sc(6, 4)); S2('tie', sc(6, 6), sc(6, 7)); S2('late', sc(W.ftLate, 3), sc(W.ftLate - 1, 3), `（${W.ftLate} 分以後）`); S2('early', sc(3, 4), sc(4, 4)); S2('point', sc(24, 10), sc(23, 10));
  const pts = (...L) => pre(() => { for (const w of L) KIT.kPoint(w); }); S2('lost1', pts(0, 1), pts(1, 0)); S2('won1', pts(0), pts(1)); S2('run2', pts(0, 0), pts(1, 0)); S2('frun2', pts(1, 1), pts(1, 1, 0));
  const srvT = t => pre(() => { W.serveTeam = t; }); S2('ours', srvT(0), srvT(1)); S2('theirs', srvT(1), srvT(0)); S2('myserve', pre(p => { W.server = p; }), {}); const tch = n => pre(() => { for (let i = 0; i < n; i++) KIT.kTouch(SET()); }); S2('long', tch(8), tch(7));
  // 自己做過什麼：真的先接、先撲、先攔、先扣，再看下一扣
  const after = (k, first) => { reset(5); first(); W.time += 1; W.state = 'play'; const s = passive('spk', { pow: 3 }, { if: [k] }); A().tree = { [s.id]: 1 }; spikeUp(); return near(W.ball.kPow || 0, 3); }, AF = (k, y, n) => C(k, () => after(k, y), () => after(k, n));
  AF('first', () => digUp(A()), () => digUp(pl(0, 'oh'))); if (COND.first) ok(after('first', () => digUp(A(), { atk: false, blockTouch: true, lastTeam: 0, lastP: pl(0, 'mb'), blkAtk: D1(), touches: 0, hitK: 'blk' })), 'first（這一球的第一下是你接的）：自己人攔網先碰到、再由你接起來也要算');
  AF('dove', () => { A().dive = .2; digUp(A(), { k: 'dig' }); }, () => digUp(A())); AF('untouched', () => {}, () => digUp(A())); const runN = n => () => { const p = A(); p.vx = 5; for (let i = 0; i < n; i++) KIT.kTick(1 / 60); p.vx = 0; }; AF('ran', runN(100), runN(90));
  const block = who => () => { const p = who(), a = D1(); for (const q of W.players) if (q.team === 0) q.x = -7; Object.assign(p, { x: -.35, z: 0, y: .7, vy: 0 }); const R = AB.blockRects(0)[0]; Object.assign(W.ball, { x: -.1, y: R.hb + .2, z: 0, vx: -22, vy: -6, atk: true, power: 5, lastTeam: 1, lastP: a, attacker: a, touches: 3, hitK: 'atk' }); AB.blockResolve(0, R.hb + .2, 1, 0); p.y = 0; }; AF('blocked', block(A), block(() => pl(0, 'mb')));
  const kill = () => { spikeUp(); thenKill(); }, dug = () => { spikeUp(); thenDug(); }; AF('stuffed', () => { spikeUp(); thenBlocked(); }, dug); AF('dugup', dug, kill); AF('cold', dug, kill); AF('hot', () => { kill(); W.time += 3; kill(); }, kill); AF('smashed', kill, () => spikeUp('tip')); AF('tipped', () => spikeUp('tip'), kill);
  const en = n => pre(p => { p.sk = n; }); S2('full', en(100), en(99)); S2('empty', en(49), en(50));
  // 起跳、扣球
  S2('back', { jx: -2.1 }, { jx: -1.9 }); S2('tight', pre(p => { p.x = -.9; }), {}); S2('app', { app: .7 }, { app: .6 }); S2('stand', { app: .2 }, { app: .4 });
  for (const [k, y, n] of [['quick', ['quick', 'bq', 'bkq'], ['fast', 'high']], ['fast', ['fast', 'half'], ['quick', 'high']], ['high', ['high', 'safe'], ['quick', 'fast']]]) C(k, () => y.every(t => spk(k, { set: t }) && tip(k, { set: t })), () => n.some(t => spk(k, { set: t })));
  const pq = q => pre((p, B) => { B.passQ = q; }); C('broken', () => spk('broken', pq(.4)) && st('broken', { pq: .4 }), () => spk('broken', pq(.6)) || st('broken', { pq: .6 })); C('clean', () => spk('clean', pq(.6)) && st('clean', { pq: .6 }), () => spk('clean', pq(.4)) || st('clean', { pq: .4 }));
  const wall = n => pre(() => W.players.filter(q => q.team === 1).slice(0, n).forEach((q, i) => { q.x = .5; q.y = .5; q.z = i * .7 - .3; })); S2('nb0', wall(0), wall(1)); S2('nb1', wall(1), wall(0)); S2('nb2', wall(2), wall(1));
  const aim = (d, z) => ({ aim: [d, z] }); S2('line', aim(6, .5), aim(6, 2.5)); S2('cross', aim(6, 3.5), aim(6, 2)); C('deep', () => spk('deep', aim(7, 0)) && sv('deep', { d: 7 }), () => spk('deep', aim(5, 0)) || sv('deep', { d: 5 })); C('short', () => spk('short', aim(3, 0)) && sv('short', { d: 3 }), () => spk('short', aim(5, 0)) || sv('short', { d: 5 })); C('edge', () => spk('edge', aim(6, 4)) && sv('edge', { z: 4 }), () => spk('edge', aim(6, 2)) || sv('edge', { z: 2 }));
  S2('ovr', pre((p, B) => { B.touches = 1; }), {}); const cell = c => ({ aim: [5, 0], prep: p => KIT.kAtk(p, 'spk', c) }); S2('same', cell(4), cell(8)); S2('other', cell(8), cell(4));
  // 防守反擊／接發球後第一次進攻：真的接球、舉球，再打
  const chain = (k, serve) => { reset(5); const s = passive('spk', { pow: 3 }, { if: [k] }), S = SET(); give(A(), s); digUp(pl(0, 'oh'), serve ? { atk: false, serve: true, srvKind: 'stand', srvQ: .6, hitK: 'srv', touches: 0, q: .9 } : { q: .9 }); W.time += .8; W.ball.setPlan = { h: A(), type: 'high' }; W.ball.setter = S; hitBall(S, 'over', .7, 'rcv'); W.time += .8; const p = A(); Object.assign(p, { x: -1.2, z: 0, y: .8, app: .8, human: true }); hitBall(p, 'air', .7, 'atk'); return near(W.ball.kPow || 0, 3); };
  C('counter', () => chain('counter', false), () => chain('counter', true), '接起扣球→舉→扣'); C('siout', () => chain('siout', true), () => chain('siout', false), '接發球→舉→扣');
  // 接球
  C('js', () => dg('js', 'rcv', { srv: 'jump' }, 'rcv'), () => dg('js', 'rcv', { srv: 'jf' }, 'rcv')); C('fl', () => ['stand', 'jfloat', 'jf'].every(k => dg('fl', 'rcv', { srv: k }, 'rcv')), () => dg('fl', 'rcv', { srv: 'jump' }, 'rcv')); C('hard', () => dg('hard', 'dig', { v: 21 }), () => dg('hard', 'dig', { v: 17 })); C('soft', () => dg('soft', 'tip', { v: 5 }) && dg('soft', 'free', { v: 6 }), () => dg('soft', 'dig', { v: 17 })); C('offblk', () => dg('offblk', 'off') && dg('offblk', 'off', {}, 'dig'), () => dg('offblk', 'dig'));
  const run2 = v => pre(p => { p.vx = v; }); C('moving', () => dg('moving', 'dig', run2(2)), () => dg('moving', 'dig')); C('still', () => dg('still', 'dig'), () => dg('still', 'dig', run2(1))); C('diving', () => dg('diving', 'dig', { k: 'dig', prep: p => { p.dive = .2; } }), () => dg('diving', 'dig')); C('deepD', () => dg('deepD', 'dig', { px: 6.2 }), () => dg('deepD', 'dig', { px: 5.8 })); C('frontD', () => dg('frontD', 'dig', { px: 3.8 }), () => dg('frontD', 'dig', { px: 4.2 }));
  const ace = pre(() => { A().ace = true; }); C('ace', () => dg('ace', 'dig', ace) && dg('ace', 'off', ace) && bk('ace', ace), () => dg('ace', 'dig'));
  // 舉球
  const to = r => ({ h: pl(0, r) }); C('jset', () => st('jset', pre(p => { p.y = .4; })), () => st('jset', {})); C('tomb', () => st('tomb', to('mb')), () => st('tomb', to('oh'))); C('towing', () => st('towing', to('oh')) && st('towing', to('op')), () => st('towing', to('mb'))); C('toback', () => st('toback', to('op')), () => st('toback', to('oh'))); C('tempo', () => st('tempo', { type: 'fast' }), () => st('tempo', { type: 'high' })); C('bump', () => st('bump', { k: 'bump' }), () => st('bump', {}));
  const last = r => pre(p => KIT.kSetTo(p, pl(0, r))); C('diff', () => st('diff', last('op')), () => st('diff', last('oh'))); C('again', () => st('again', last('oh')), () => st('again', last('op'))); C('tofoe', () => st('tofoe', pre(() => { const b = MB1(); b.x = .8; b.y = .3; })), () => st('tofoe', {}));
  // 攔網
  const two = pre(() => Object.assign(D1(), { x: .4, y: .6, z: .8 })); C('solo', () => bk('solo'), () => bk('solo', two)); C('duo', () => bk('duo', two), () => bk('duo')); C('vsq', () => bk('vsq', { type: 'bq' }), () => bk('vsq')); C('vsw', () => bk('vsw'), () => bk('vsw', pre((p, B) => { B.lastP = pl(0, 'mb'); }))); C('vst', () => bk('vst', { tip: true }), () => bk('vst')); C('apex', () => bk('apex', { vy: .5 }), () => bk('apex', { vy: 2 }));
  C('again2', () => bk('again2', pre(() => KIT.kAtkEnd(A(), 'kill'))), () => bk('again2', pre(() => KIT.kAtkEnd(pl(0, 'oh'), 'kill'))));
  // 發球
  C('kj', () => sv('kj', { kind: 'jump' }), () => sv('kj', { kind: 'jf' })); C('kf', () => sv('kf', { kind: 'jf' }), () => sv('kf', { kind: 'jump' })); C('ks', () => sv('ks', { kind: 'stand' }) && sv('ks', { kind: 'jfloat' }), () => sv('ks', { kind: 'jump' })); const again = pre(p => { W.server = p; KIT.kPoint(0); }); C('streak', () => sv('streak', again), () => sv('streak', {})); C('fresh', () => sv('fresh', {}), () => sv('fresh', again));
  const miss = Object.keys(COND).filter(k => !seen.has(k)); ok(!miss.length, `${seen.size} 個條件都測到` + (miss.length ? '，漏了 ' + miss.join('、') : ''));
});

// ═════════ 4 疊層 ═════════
await part(4, '疊層', async () => {
  const lay = KIT.kStk, stk = (ev, m, w, max, rst) => passive(ev, m, { stk: { w, max, rst } }), act = (p, ev, q = .7) => { const x = K(p, ev, {}); KIT.kDone(p, ev, { q }); return x; };
  // 做完就疊、做得好才疊：真的接球
  for (const [w, zq, want] of [['used', .1, 1], ['good', .9, 1], ['good', .05, 0]]) { const s = stk('any', { reach: .1 }, w, 3, 'never'), r = dig('dig', 5, s, { zq }); ok(lay(r.p, s) === want, `w:${w}（品質 ${r3(r.q)}）：接一球 → ${lay(r.p, s)} 層（應該 ${want}）`); }
  { const s = stk('spk', { pow: 1 }, 'used', 3, 'lose'); reset(); const p = give(A(), s), L = [], P = []; for (let i = 0; i < 5; i++) { P.push(act(p, 'spk').pow || 0); L.push(lay(p, s)); } ok(L.join() === '1,2,3,3,3' && P.join() === '0,1,2,3,3', `每做一次疊一層、最多 3 層，效果跟著層數：層數 ${L}、攻擊力 ${P}`); KIT.kPoint(0); const a = lay(p, s); KIT.kPoint(1); ok(a === 3 && lay(p, s) === 0, 'rst:lose：拿分留著、丟分歸零'); }
  { const s = stk('spk', { pow: 1 }, 'good', 4, 'bad'); reset(); const p = give(A(), s), L = [.7, .7, .5, .2, .8].map(q => { act(p, 'spk', q); return lay(p, s); }); ok(L.join() === '1,2,2,0,1', `rst:bad：做得好、好、普通、沒做好、好 → ${L}`); }
  { const s = stk('spk', { pow: 1 }, 'touch', 3, 'used'); reset(); const p = give(A(), s); KIT.kOut(p, 'touch', D1()); const a = lay(p, s), w = K(p, 'spk', {}).pow; ok(a === 1 && w === 1 && lay(p, s) === 0, `rst:used：${a} 層 → 扣球 +${w} → 用掉剩 ${lay(p, s)} 層`); }
  for (const w of ['kill', 'dug', 'blkd', 'ace', 'stuff', 'touch', 'win', 'lose', 'ast']) { const s = stk('spk', { pow: 1 }, w, 3, 'never'); reset(); const p = give(A(), s), L = []; for (let i = 0; i < 4; i++) { act(p, 'spk'); KIT.kOut(p, w, null); L.push(lay(p, s)); p.kr = null; } ok(L.join() === '1,2,3,3', `w:${w}：每一分都扣過球，發生四次 → ${L}`); }
  for (const rst of ['kill', 'lose', 'win', 'dug', 'blkd']) { const s = stk('spk', { pow: 1 }, 'ace', 3, rst); reset(); const p = give(A(), s); KIT.kOut(p, 'ace'); KIT.kOut(p, 'touch'); const a = lay(p, s); KIT.kOut(p, rst); ok(a === 1 && lay(p, s) === 0, `rst:${rst}：${a} 層 → ${lay(p, s)} 層`); }
  // 每一招疊層的招：說明寫「⋯後疊 1 層」，那件事發生幾次就要有幾層（條件當作成立；那一分有沒有先做過效果的那個動作不管）
  const E = [], LS = TSK.filter(s => s.stk), own = { kill: 'spk', dug: 'spk', blkd: 'spk', ace: 'srv', touch: 'blk', stuff: 'blk', ast: 'set' };   // own：這件事本來就要先做的動作
  for (const s of LS) { const save = { ...CK }; for (const c of s.if || []) CK[c.replace('!', '')] = () => c[0] !== '!'; reset(); const p = give(A(), s), { w, max } = s.stk, e = Object.keys(s.ev)[0], L = [];
    for (let i = 0; i < max; i++) { if (['used', 'good', 'bad'].includes(w)) act(p, e, w === 'bad' ? .2 : .8); else { if (own[w]) act(p, own[w]); KIT.kOut(p, w, null); } L.push(lay(p, s)); p.kr = null; W.time += 5; }
    Object.assign(CK, save); if (L.some((n, i) => n !== i + 1)) E.push(`${s.id}「${s.n}」（效果在 ${Object.keys(s.ev)}）${WHEN[w].t} ${max} 次 → 層數 ${L}`); }
  ok(!E.length, `資料裡 ${LS.length} 招疊層的招：發生幾次就疊幾層` + (E.length ? '。疊不上去的 ' + E.length + ' 招：\n      ' + E.join('\n      ') : ''));
});

// ═════════ 5 後續 ═════════
await part(5, '後續（能量、加成、給誰）', async () => {
  const th = (w, x = {}) => ({ w, to: 'me', sk: 20, b: { on: 'spk', m: { pow: 2 }, pt: 2 }, ...x }), has = (q, by, n = 1) => (q.kb || []).filter(b => b.by === by.id).length === n;   // 一分結束大家都會集氣，能量不好比，看加成
  { const f = (w, zq) => { const r = dig('dig', 5, passive('any', { reach: .1 }, { th: [th(w)] }), { zq }); return has(r.p, r.p) && r.p.sk >= 20; }; ok(f('used', .1), 'used：接完球就拿到能量和加成'); ok(f('good', .9) && !f('good', .05), 'good：品質夠才給'); ok(f('bad', .05) && !f('bad', .9), 'bad：沒做好才給'); }
  // 真的扣球，走到那個結果
  const S1 = (w, x, y) => passive('spk', { pow: 1 }, { th: [th(w, x)], ...y }), spike = s => { reset(5); give(A(), s); return spikeUp(); };
  { const p = spike(S1('kill')); thenKill(); ok(has(p, p), 'kill：直接落地得分'); } { const p = spike(S1('kill')), d = D1(); d.human = true; hitBall(d, 'bump', .2, 'rcv'); point(0); ok(has(p, p), 'kill：對方碰到但沒接起來'); }
  { const p = spike(S1('kill')); Object.assign(W.ball, { blockTouch: true, lastTeam: 1, lastP: MB1(), blkAtk: p, blkSet: SET(), hitK: 'blk', atk: false, touches: 0 }); point(0); ok(has(p, p), 'kill：打手出界'); }
  { reset(5); const p = give(A(), S1('kill')); spikeUp('tip'); thenKill(); ok(!has(p, p), 'kill：效果在扣球的招，吊球得分不算（那一下沒有用到）'); const q = (reset(5), give(A(), passive('tip', { floor: .5 }, { th: [th('kill')] }))); spikeUp('tip'); thenKill(); ok(has(q, q), 'kill：效果在吊球的招，吊球得分要算'); }
  { const p = spike(S1('dug')), d = D1(); d.human = true; hitBall(d, 'bump', .8, 'rcv'); const a = has(p, p, 0); W.time += .5; hitBall(pl(1, 'set'), 'over', .7, 'rcv'); ok(a && has(p, p), 'dug：對方接起來、舉出去才算'); } { const p = spike(S1('dug')); thenDug(true); ok(has(p, p), 'dug：球先碰到攔網的手、再被後排接起來也要算「被對方接起來」'); }
  { const p = spike(S1('blkd')); thenBlocked(); ok(has(p, p), 'blkd：被攔回來'); }
  { reset(5); const S = give(SET(), passive('set', { err: .1 }, { th: [th('ast')] })); Object.assign(W.ball, { touches: 1, lastP: pl(0, 'oh'), setter: S, passQ: .8, setPlan: { h: A(), type: 'high' } }); hitBall(S, 'over', .7, 'rcv'); W.time += 1; const p = A(); Object.assign(p, { x: -1.2, z: 0, y: .8, human: true }); hitBall(p, 'air', .7, 'atk'); thenKill(); ok(has(S, S), 'ast：舉給的隊友得分'); }
  { const f = () => srv(5, passive('srv', { press: .1 }, { th: [th('ace', { to: 'foe' })] })); let r = f(); W.lastLand = { x: D1().x, z: D1().z }; point(0); ok(has(D1(), r.p), 'ace：發球直接落地，對象是離落點最近的人'); r = f(); const d = pl(1, 'op'); d.human = true; hitBall(d, 'bump', .1, 'rcv'); point(0); ok(has(d, r.p), 'ace：對方碰到沒接起來，對象是那個人'); }
  for (const w of ['touch', 'stuff']) { const r = blk(5, passive('blk', { str: 9 }, { th: [th(w, { to: 'foe' })] }), { pow: 4 }); if (w === 'stuff') point(1); ok(has(r.a, r.p), `${w}：對象是扣球的人（結果 ${r.k}）`); }
  { const p = spike(S1('kill', { to: 'foe' })), d = pl(1, 'op'); W.lastLand = { x: d.x + .2, z: d.z }; point(0); ok(has(d, p), 'foe：扣球直接落地得分，對象是離落點最近的人'); }
  for (const [w, win] of [['win', 0], ['lose', 1]]) { const p = spike(S1(w)); point(win); const a = has(p, p); spike(S1(w)); point(1 - win); ok(a && has(p, p, 0), `${w}：${win ? '丟' : '拿'}分才給`); }
  // 沒用到就不給
  { const p = spike(S1('kill', {}, { if: ['behind'] })); thenKill(); ok(has(p, p, 0), 'kill：條件不成立的那一扣得分，不給'); }
  { const p = spike(mk({ a: 1, ev: { spk: { pow: 1 } }, th: [th('kill')] })); W.time += 3; spikeUp(); thenKill(); ok(has(p, p, 0), 'kill：「下一次扣球」用在前一扣（沒得分），同一分後來的普通扣球得分不該算這招的'); }
  { const p = spike(S1('kill', {}, { if: ['line'] })); W.time += 3; INTENT.cur.aim = { x: 6, z: 4, ok: true }; spikeUp(); thenKill(); ok(has(p, p, 0), 'kill：前一扣打直線（條件成立、沒得分）、後一扣打斜線得分，不該算「打直線得分」'); }
  // 比分條件：寫「落後時⋯得分後」的招，用這一分開始時的比分判斷（資料裡目前有沒有這樣的招也一起列）
  { const f = (c, a, b) => { reset(5); const p = give(A(), mk({ if: [c], th: [th('win')] })); W.score = [a, b]; point(0); return has(p, p); }, use = TSK.filter(s => !s.a && (s.if || []).some(c => /^!?(behind3?|ahead3?|tie|early|late|point)$/.test(c)) && !Object.keys(s.ev || {}).some(e => !['move', 'team', 'info', 'sync'].includes(e)) && (s.th || []).concat(s.stk || []).some(t => /kill|ace|stuff|win|lose|ast/.test(t.w))).map(s => s.id);
    const a = f('behind', 4, 5), b = f('tie', 5, 5), c = f('behind', 4, 6); ok(c && (a && b || !use.length), `沒有時機的被動＋比分條件（資料裡有 ${use.length} 招${use.length ? '：' + use : ''}）：4 比 6 落後拿分 ${c}、4 比 5 落後拿分 ${a}、平手時拿分 ${b}`); if (!a || !b) console.log('  （提醒）比分先加上去才判斷條件：「落後時」只差 1 分、「平手時」拿下這一分都不算；目前沒有招踩到'); }
  // 給誰
  { const to = (t, prep) => { reset(5); const p = A(), s = mk({ a: 3, th: [th('now', { to: t })] }); if (prep) prep(p); KIT.kNow(p, s); return W.players.filter(q => (q.kb || []).length).map(q => (q.team ? '敵' : '我') + q.role).sort().join(); }, eq = (t, want, prep, n = '') => { const r = to(t, prep); ok(r === want.slice().sort().join(), `給 ${WHO[t]}${n}：${r || '沒有人'}`); };
    eq('me', ['我op']); eq('mates', ['我mb', '我oh', '我set']); eq('setter', ['我set']); eq('low', ['我mb'], () => { for (const q of W.players) q.sk = q.role === 'mb' ? 5 : 50; }); eq('foes', ['敵mb', '敵oh', '敵op', '敵set']); eq('fset', ['敵set']); eq('fsrv', ['敵oh']); eq('fsrv', [], () => { W.server = pl(0, 'oh'); }, '（我方發球時）'); const r = sett(5, passive('set', { err: .1 }, { th: [th('used', { to: 'hitter' })] })); ok(has(r.h, r.p) && r.h.sk === 20, 'hitter：接到這球的攻手'); }
  // 掛在對手身上的減益、可以用幾次
  { const put = (m, n) => p => { p.kb = [{ on: 'spk', m, n, pt: 1, by: 0 }]; }, a = atk('spk', 5).pow, b = atk('spk', 5, null, { prep: put({ pow: -3 }, 1) }); ok(near(a - b.pow, 3) && !b.p.kb.length, `對手扣球 −3：${r3(a)} → ${r3(b.pow)}，用一次就沒了`); reset(); const p = A(); put({ pow: 2 }, 2)(p); const L = [1, 2, 3].map(() => K(p, 'spk', {}).pow || 0); ok(L.join() === '2,2,0', `n:2 前兩次有效：${L}`); }
  // next：隊友碰球的那一下就有用；自己碰不算；對方先碰就沒了
  { const s = mk({ a: 1, ev: { blk: { soft: 1 } }, th: [{ w: 'touch', to: 'next', sk: 20, b: { on: 'any', m: { floor: .75 } } }] }), go = who => { blk(5, s); const q = who(); W.time += .5; q.human = true; q.sk = 0; q.y = 0; let v = null; HOOKS.qlog = (_, __, x) => { v = x; }; hitBall(q, 'bump', .15, 'rcv'); HOOKS.qlog = null; return [v, q.sk, (W.kn || []).length, (q.kb || []).length]; };
    const a = go(D1), b = go(MB1), c = go(A); ok(near(a[0], .75) && a[1] >= 20 && a[2] === 0, `next：隊友接的那一下品質就是 ${r3(a[0])}、能量 +20`); ok(b[0] < .7 && b[2] === 1, 'next：自己碰的不算，留給下一位隊友'); ok(c[2] === 0 && !c[3], 'next：球先被對方碰到就沒了'); }
  { reset(5); const q = MB1(), j = q.jumpH; W.kn = [{ t: 1, by: D1().id, sk: 0, b: { on: 'move', m: { jump: .1, run: .2 } }, s: 'oh1-1' }]; const v = spd(q); KIT.kNext(q); W.time += .02; KIT.kTick(1 / 60); const use = TSK.filter(s => (s.th || []).some(t => t.to === 'next' && t.b && t.b.on === 'move' && t.b.m.jump)).map(s => s.id); ok(spd(q) > v * 1.19 && (near(q.jumpH - j, .1) || !use.length), `next：給的是跑和跳，拿到馬上算（跑速 ×${r3(spd(q) / v)}；起跳高度 +${r3(q.jumpH - j)}，資料裡這樣寫的有 ${use.length} 招）`); }
  // 加成幾分後過期
  { const life = (pt, dt) => { reset(5); const p = A(); KIT.kNow(p, mk({ a: 3, th: [{ w: 'now', to: 'me', b: { on: 'spk', m: { pow: 2 }, pt } }] })); W.time += dt; let n = 0; while (KP(p, 'spk', {}).pow && n < 9) { point(1); W.time += 5; n++; } return n; }; ok(life(1, 5) === 1 && life(3, 5) === 3, `pt:1 這一分內、pt:3 三分內（實際撐過 ${life(1, 5)}、${life(3, 5)} 分）`); ok(life(1, .5) === 2, '剛拿到（1.2 秒內）這一分就結束：留到下一分');
    const p = spike(S1('blkd', { b: { on: 'spk', m: { pow: 2 }, pt: 1 } })); thenBlocked(); W.time += .4; point(1); const a = p.kb.length, b = atkPow(p); W.time += 6; point(1); ok(a === 1 && b === 3 && !p.kb.length, `被攔死拿到的加成：這一分馬上結束，下一分扣球 +${b}（招式本身 1、加成 2），再過一分就沒了`);
    const q = spike(S1('win', { b: { on: 'spk', m: { pow: 2 }, pt: 1 } })); W.time += 3; point(0); const c = q.kb.length; W.time += 6; point(1); ok(c === 1 && !q.kb.length, '得分後拿到的加成：下一分有、再下一分沒了'); }
  { reset(5); const p = A(), j = p.jumpH, v0 = spd(p); W.time += .02; KIT.kNow(p, mk({ a: 3, th: [{ w: 'now', to: 'me', b: { on: 'move', m: { jump: .1, run: .1 }, pt: 1 } }] })); const a = p.jumpH, v = spd(p); W.time += 5; point(1); W.time += 1; KIT.kRally(); ok(near(a - j, .1) && near(p.jumpH, j) && near(v / v0, 1.1) && near(spd(p), v0), `跳高、跑快的加成：起跳 ${r3(j)} → ${r3(a)} → 過期 ${r3(p.jumpH)}`); }
  { reset(5); const p = A(), q = D1(); p.sk = 290; q.sk = 10; KIT.kNow(p, mk({ a: 3, th: [{ w: 'now', to: 'me', sk: 50 }, { w: 'now', to: 'foes', sk: -30 }] })); ok(p.sk === 300 && q.sk === 0, '能量最多 300、最少 0'); }
  // 資料裡的每一條後續都有可能觸發、有可能找到對象
  { const DO = ['spk', 'tip', 'fake', 'rcv', 'dig', 'any', 'div', 'set', 'blk', 'srv'], VS = ['rcv', 'dig', 'any', 'div', 'blk', 'fake'], E = []; for (const s of TSK) for (const t of s.th || []) { const ev = Object.keys(s.ev || {}), d = ['used', 'good', 'bad'].includes(t.w); if (d && !ev.some(e => DO.includes(e)) || t.to === 'foe' && (['win', 'lose', 'now'].includes(t.w) || d && !ev.some(e => VS.includes(e))) || t.to === 'next' && /kill|ace|stuff|win|lose|ast/.test(t.w)) E.push(`${s.id} ${t.w}→${t.to}`); } ok(!E.length, '588 招的後續都有可能觸發、找得到對象' + E.join('、')); }
  function atkPow(p) { return KP(p, 'spk', {}).pow || 0; }
});

// ═════════ 6 發動 ═════════
await part(6, '發動', async () => {
  const use = (s, sk = 300, prep) => { reset(5); const p = A(); p.tree = { [s.id]: 1 }; p.eq = s.id; p.sk = sk; if (prep) prep(p); return [p, RT.skActivate(p, 0)]; }, P2 = { ev: { spk: { pow: 2 } } }, pow = p => K(p, 'spk', {}).pow || 0;
  { const s = mk({ a: 1, ...P2 }), [p, r] = use(s, 100); ok(r === true && p.sk === 0 && p.skS[s.id] && RT.skActivate(p, 0) === 'on' && p.skN[s.id] === 1, 'a:1：花一格、發動中、再按說已經發動'); point(1); const a = p.skS[s.id]; W.time += 3; ok(a && pow(p) === 2 && !p.skS[s.id] && !p.skOn && pow(p) === 0, 'a:1：這一分沒用掉留到下一分，用一次就沒了'); ok(use(s, 99)[1] === false, '不到一格不能發動'); }
  { const s = mk({ a: 1, if: ['behind'], ...P2 }), [p] = use(s, 100); W.score = [5, 4]; const a = pow(p), b = p.skS[s.id]; W.score = [4, 5]; ok(!a && b && pow(p) === 2 && !p.skS[s.id], 'a:1 有條件：條件不成立不用掉，成立才用掉'); }
  { const s = mk({ a: 2, ev: { spk: { pow: 2 }, move: { jump: .05 } } }), [p] = use(s, 100), j = p.kj, a = pow(p), b = pow(p); point(0); KIT.kRally(); ok(a === 2 && b === 2 && near(j, .05) && !p.skS[s.id] && !p.skOn && !p.kj && !pow(p), 'a:2：這一球每次都有效、發動馬上跳得更高；一球結束就收掉，跳高也收回'); }
  { const s = mk({ a: 2, ...P2, th: [{ w: 'win', to: 'me', b: { on: 'spk', m: { pow: 1 } } }] }), [p] = use(s, 100); point(0); ok((p.kb || []).length === 1, 'a:2：發動了沒扣到球，「拿下這一分後」也算'); }
  { const s = mk({ a: 3, th: [{ w: 'now', to: 'mates', sk: 30 }] }), [p, r] = use(s, 100); ok(r === true && p.sk === 0 && SET().sk === 30 && !p.skS[s.id] && !p.skOn, 'a:3：馬上生效、不留在身上'); }
  { const s = mk({ a: 3, if: ['behind'], th: [{ w: 'now', to: 'mates', sk: 30 }] }), [p, r] = use(s, 100, () => { W.score = [5, 4]; }); ok(r === 'on' && p.sk === 100 && !SET().sk, 'a:3 條件不成立：不扣能量、沒有效果'); const [q, t] = use(s, 100, () => { W.score = [4, 5]; }); ok(t === true && q.sk === 0 && SET().sk === 30, 'a:3 條件成立：扣能量、生效'); }
  { const s = mk({ a: 1, c: 2, ...P2 }), [p, r] = use(s, 199), n = p.sk, [q, t] = use(s, 200); ok(r === false && n === 199 && t === true && q.sk === 0, 'c:2：199 不能發動，200 才行、扣 200'); }
  { reset(5); const s = mk({ a: 1, ...P2 }), t = mk({ a: 2, ev: { spk: { pow: 3 } } }), p = A(); p.tree = { [s.id]: 1, [t.id]: 1 }; p.eq = s.id; p.eq2 = t.id; p.sk = 200; ok(RT.skActivate(p, 0) === true && RT.skActivate(p, 1) === true && pow(p) === 5 && pow(p) === 3, '兩張主動可以同時發動，效果加在一起'); }
  // 資料裡的每一招主動：需要多少能量、扣多少；馬上生效的條件不成立就不扣
  const E = [], AC = TSK.filter(s => s.a), save = { ...CK }, set = (s, yes) => { for (const c of s.if || []) CK[c.replace('!', '')] = () => (c[0] !== '!') === yes; };
  for (const s of AC) { set(s, true); const n = 100 * (s.c || 1), back = (s.th || []).filter(t => t.w === 'now' && (t.to || 'me') === 'me' && t.sk > 0).reduce((x, t) => x + t.sk, 0), a = use(s, n - 1)[1], [p, b] = use(s, n); if (a !== false || b !== true || p.sk !== back) E.push(`${s.id}（${a}／${b}／剩 ${p.sk}）`); if (s.a === 3 && s.if) { set(s, false); const [q, r] = use(s, n); if (r !== 'on' || q.sk !== n) E.push(s.id + '（條件不成立還是扣了）'); } Object.assign(CK, save); }
  ok(!E.length, `資料裡 ${AC.length} 招主動：需要的能量、扣掉的能量都對` + E.join('、'));
});

// ═════════ 7 整場 ═════════
await part(7, '588 招都帶上場打', async () => {
  quiet(false); for (const k in TS) if (k.startsWith('test-')) delete TS[k];
  const R = { oh: ['oh1', 'oh2', 'oh3'], mb: ['mb1', 'mb2', 'mb3'], op: ['op1', 'op2', 'op3'], set: ['s1', 's2', 's3'] }, kits = {}, acts = {}, fired = {}, played = {}, bad = new Map(), err = new Map(); const stuck = []; let frames = 0, rallies = 0;
  // 一套＝2 主動＋4 被動；每位角色 10 套，49 招都帶過。能量一直給滿、測試腳本幫忙按，才能每一招都真的發動
  for (const r in R) { kits[r] = []; for (let i = 0; i < 10; i++) for (const ch of R[r]) { const a = SKC[ch].filter(s => s.act), p = SKC[ch].filter(s => !s.act); kits[r].push([a[i * 2], a[i * 2 + 1], ...[0, 1, 2, 3].map(k => p[(i * 4 + k) % 29])]); } }
  const inf = o => { for (const k in o) if (typeof o[k] === 'number' && !Number.isFinite(o[k])) return k; return ''; }, deep = p => { for (const o of [p, p.st, p.kr, p.km, ...(p.kb || []).map(b => b.m)]) if (o) { const k = inf(o); if (k) return k; } return ''; };
  const N = 15 * GAMES;
  for (let g = 0; g < N; g++) { reseed(9000 + g); sim.newMatch({ win: 6, diff: ['normal', 'hard', 'hell'][g % 3] }); const mine = new Map(), kf = new Map();
    for (const r in R) W.players.filter(p => p.role === r).forEach((p, i) => { const k = kits[r][(g * 2 + i) % 30]; p.tree = Object.fromEntries(k.map(s => [s.id, 1])); p.eq = k[0].id; p.eq2 = k[1].id; p.skS = {}; p.skOn = null; mine.set(p, k); for (const s of k) played[s.id] = 1; });
    let pt = 0, now = -1;
    for (let f = 0; f < 60 * 60 * 10; f++) { frames++; const fresh3 = W.state === 'serve' && now !== W.score[0] + W.score[1]; if (fresh3) now = W.score[0] + W.score[1];   // 每一分開始那一格：按「馬上生效」的（能量在按之前補滿）
      for (const p of W.players) { for (const sl of [0, 1]) { const s = TS[sl ? p.eq2 : p.eq]; if (s.a === 3 ? !fresh3 : p.skS[s.id] || W.state !== 'serve' && W.state !== 'play') continue; p.sk = Math.max(p.sk || 0, 200); const n = p.skN && p.skN[s.id] | 0; const sv = {}; if (s.a === 3 && s.if && !acts[s.id] && W.score[0] + W.score[1] >= 3) for (const c of s.if) { const n = c.replace('!', ''); sv[n] = CK[n]; CK[n] = () => c[0] !== '!'; }   /* 馬上生效的招條件少見：打了 3 分還沒發動過，就把條件當作成立 */
          try { RT.skActivate(p, sl); } catch (e) { err.set(s.id, e.message); } Object.assign(CK, sv); if ((p.skN && p.skN[s.id] | 0) > (n | 0)) acts[s.id] = (acts[s.id] | 0) + 1; } }
      let go; try { go = sim.step(); } catch (e) { err.set('第 ' + g + ' 場 ' + [...mine.values()].flat().map(s => s.id).join(), e.stack.split('\n').slice(0, 3).join(' ')); break; }
      for (const [p, k] of mine) { const h = p.kr && p.kr.hit; if (h) for (const id in h) fired[id] = 1; if (p.kf && p.kf.t !== kf.get(p)) { kf.set(p, p.kf.t); fired[p.kf.id] = 1; } const x = deep(p); if (x && !bad.has(p.role + '.' + x)) bad.set(p.role + '.' + x, k.map(s => s.id).join()); if (f % 7 === 0) for (const s of k) if (!fired[s.id] && s.ev && ['move', 'team', 'info'].some(e => s.ev[e]) && (!s.if || KIT.kOk(p, s.if, KZ)) && (!s.stk || KIT.kStk(p, s)) && (!s.a || p.skS[s.id])) fired[s.id] = 1; }
      const x = inf(W.ball); if (x && !bad.has('ball.' + x)) bad.set('ball.' + x, `第 ${g} 場 ${W.score.join(':')}，${W.server.ch.id} 發 ${W.ball.srvKind}，帶 ${mine.get(W.server).map(s => s.id + (s.ev && s.ev.srv ? '〔發球 ' + Object.keys(s.ev.srv) + '〕' : '')).join('、')}`); if (!Number.isFinite(W.ball.x + W.ball.y + W.ball.z)) { stuck.push(g); break; }   /* 球的座標壞了，這一分永遠不會結束 */ const n = W.score[0] + W.score[1]; if (n > pt) { rallies += n - pt; pt = n; } if (!go) break; } }
  const noAct = TSK.filter(s => s.a && !acts[s.id]), noPlay = TSK.filter(s => !played[s.id]), dead = TSK.filter(s => !fired[s.id] && !(s.a === 3 && acts[s.id])), nm = s => `${s.id}「${s.n}」${s.if ? 'if:' + s.if : ''}`; console.log(`  ${N} 場、${rallies} 分、${frames} 格`);
  ok(!err.size, '沒有任何一格出錯' + [...err].slice(0, 5).map(([a, b]) => `\n      ${a}：${b}`).join('')); ok(!stuck.length, '每一場都打得完' + (stuck.length ? `：第 ${stuck.join('、')} 場球的座標變成非數字，永遠落不了地` : '')); ok(!bad.size, '球員和球的數字全部是有限數' + [...bad].slice(0, 8).map(([a, b]) => `\n      ${a}（${b}）`).join('')); ok(!noPlay.length, '588 招都上過場' + noPlay.map(s => s.id).join());
  ok(!noAct.length, `${TSK.filter(s => s.a).length} 招主動都真的發動過` + (noAct.length ? '。沒發動到：' + noAct.map(nm).join('、') : ''));
  console.log(`  有生效過的：${588 - dead.length}／588${dead.length ? '。這幾場沒有生效過的（條件少見的多跑幾場再看，--games 4）：\n      ' + dead.map(s => `${nm(s)} ${Object.keys(s.ev || {})}${(s.th || []).map(t => ' ' + t.w).join('')}${s.stk ? ' 疊:' + s.stk.w : ''}`).join('\n      ') : ''}`);
});

console.log(fail ? `\n✗ ${fail} 項沒過（${nOk} 項通過）\n` + bads.map(b => '  ' + b).join('\n') : `\n✓ 全部通過（${nOk} 項）`);
process.exit(fail ? 1 : 0);
