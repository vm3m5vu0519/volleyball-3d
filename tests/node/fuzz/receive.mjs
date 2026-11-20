// 接發球壓力測試：腳本玩家照真的輸入流程接對方 AI 的發球，刻意亂試站位偏差、接球姿勢（一直按著／晚按／點一下／不按）、面向，
// 記下判定區品質 z.q、最後一傳品質、評分、舉球員托出的球路（看「接得很好卻被舉成修正球」是哪一步扣掉的）。
//   node tests/node/fuzz/receive.mjs [--team 4|6] [--n 次數] [--seed 種子] [--only 條件JSON]
import { createSim } from '../headless.mjs';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const TEAM = +opt('--team', 4), NT = +opt('--n', 400), SEED = +opt('--seed', 3), ONLY = JSON.parse(opt('--only', '{}'));
const sim = await createSim({ seed: SEED, teamSize: TEAM });
const { W, imp, HOOKS } = sim;
const { INTENT } = await imp('sim/intent.js');
const { predict } = await imp('sim/ball/physics.js');
const { setupServe } = await imp('sim/rules/rally.js');
const { BUMPY } = await imp('data/court.js');
const { team, sd } = await imp('sim/world.js');
const { backRow } = await imp('sim/rules/rotation.js');

const bot = { keys: new Set(), trig: new Set(), yaw: 0, pitch: .3, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spin: 0,
  A: k => bot.keys.has(k), T: k => bot.trig.has(k), spinNow: () => [0, 0], spinBtn: () => 0, consume() { bot.trig.clear(); } };
INTENT.local = INTENT.cur = bot;
const moveToward = (p, x, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); bot.keys.delete('fwd'); if (l < .1) return true; bot.fwd = { x: dx / l, z: dz / l }; bot.keys.add('fwd'); return false; };
const SPACE = { err: [0, .15, .3, .5, .8], ready: ['hold', 'late', 'tap', 'none'], face: ['net', 'ball', 'setter'] };
const pick = a => a[Math.floor(Math.random() * a.length)];
let QL = null; HOOKS.qlog = (p, z, q, x) => { if (p.human && x.fresh) QL = { k: z.k, zq: +z.q.toFixed(2), q: +q.toFixed(2), v: +x.v.toFixed(1), srv: x.srvK }; };
const rows = [];
sim.newMatch({ teamSize: TEAM });
for (let n = 0; n < NT; n++) {
  const cfg = { ...Object.fromEntries(Object.entries(SPACE).map(([k, v]) => [k, pick(v)])), ...ONLY };
  const ME = W.ME, O = 1 - ME;
  setupServe(O); for (const q of W.players) { q.human = false; q.stun = 0; }
  const mine = team(ME), p = mine.filter(q => q.role !== 'set' && (TEAM === 4 || backRow(q)))[n % 2] || mine.find(q => q.role !== 'set');
  p.human = true; W.human = p; bot.keys.clear(); bot.trig.clear();
  const ea = Math.random() * Math.PI * 2, R = { cfg, role: p.role }; QL = null;
  for (let f = 0; f < 60 * 8; f++) {
    const b = W.ball;
    if (W.state === 'play' && b && b.serve && b.lastTeam === O) {
      const L = predict(BUMPY);
      if (L && Math.sign(L.x) === sd(ME)) {
        const st = mine.find(q => q.role === 'set'), toNet = ME ? -Math.PI / 2 : Math.PI / 2;
        bot.yaw = cfg.face === 'net' ? toNet : cfg.face === 'ball' ? Math.atan2(b.x - p.x, b.z - p.z) : Math.atan2(st.x - p.x, st.z - p.z);
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        moveToward(p, L.x - fx * .35 + Math.cos(ea) * cfg.err, L.z - fz * .35 + Math.sin(ea) * cfg.err);
        if (cfg.ready === 'hold' || cfg.ready === 'late' && L.t < .3) bot.keys.add('rcv'); else bot.keys.delete('rcv');
        if (cfg.ready === 'tap' && L.t < .2 && !R.tapped) { bot.trig.add('rcv'); R.tapped = 1; }
      }
    } else bot.keys.delete('fwd');
    const ok = sim.step();
    if (b && b.touches === 1 && b.lastTeam === ME && !R.pass) { R.pass = { by: b.lastP === p ? 'me' : b.lastP.role, g: b.passG, pq: +(b.passQ ?? 0).toFixed(2), plan: b.setPlan?.type, bump: !!b.bumpSet }; if (b.lastP === p) R.q = QL; bot.keys.clear(); }
    if (R.pass && b && b.touches === 2 && b.lastTeam === ME && b.setInfo && !R.set) { R.set = { type: b.setInfo.type, bump: !!b.setInfo.bump, by: b.lastP.role }; break; }
    if (!ok || W.state !== 'play' && f > 30 && W.state !== 'serve') { R.end = W.state + ':' + (W.ball ? (W.ball.lastTeam === O ? (Math.hypot(W.ball.x - p.x, W.ball.z - p.z) < 1.2 ? '落在身邊' : '落地遠') : 'other') : '-'); break; }
  }
  rows.push(R);
}
const me = rows.filter(r => r.pass?.by === 'me' && r.q);
console.log(`== ${TEAM} 人制 ${NT} 球：自己接到 ${me.length}、隊友接 ${rows.filter(r => r.pass && r.pass.by !== 'me').length}、沒接到 ${rows.filter(r => !r.pass).length}`);
const avg = (a, f) => a.length ? (a.reduce((s, r) => s + f(r), 0) / a.length) : NaN;
const g = (f) => { const m = {}; for (const r of me) (m[f(r)] ||= []).push(r); return m; };
const line = (k, a) => `  ${String(k).padEnd(10)} n=${String(a.length).padStart(3)}  判定 ${avg(a, r => r.q.zq).toFixed(2)} → 一傳 ${avg(a, r => r.q.q).toFixed(2)}  ` +
  ['A', 'B', 'C', 'D'].map(x => x + (100 * a.filter(r => r.pass.g === x).length / a.length).toFixed(0)).join(' ') + `  修正球 ${(100 * avg(a, r => r.set?.type === 'safe' ? 1 : 0)).toFixed(0)}%  低手 ${(100 * avg(a, r => r.set?.bump ? 1 : 0)).toFixed(0)}%`;
for (const k of ['err', 'ready', 'face']) { console.log(k); const m = g(r => r.cfg[k]); for (const v of Object.keys(m)) console.log(line(v, m[v])); }
console.log('srv'); { const m = g(r => r.q.srv); for (const v of Object.keys(m)) console.log(line(v, m[v])); }
console.log('判定區品質 ≥0.8 的球'); { const a = me.filter(r => r.q.zq >= .8); console.log(line('zq≥.8', a)); const m = {}; for (const r of a) (m[r.q.srv + '·' + r.cfg.ready] ||= []).push(r); for (const v of Object.keys(m).sort()) console.log(line(v, m[v])); }
{ const no = rows.filter(r => !r.pass); console.log('沒接到', no.length); for (const k of ['err', 'ready']) { const m = {}; for (const r of no) m[r.cfg[k]] = (m[r.cfg[k]] || 0) + 1; console.log(' ', k, JSON.stringify(m)); }
  const m = {}; for (const r of no) m[r.end] = (m[r.end] || 0) + 1; console.log('  結束', JSON.stringify(m)); }
