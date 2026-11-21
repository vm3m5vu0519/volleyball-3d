// 技能發動時會不會頓一下：用真的顯示卡跑一場 AI 比賽，常常把技能量表灌滿讓大家一直放技能，
// 量每一格的時間，抓出特別久的格子，看那一格裡哪些函式花了多少時間、有沒有編譯新的著色器。
// 用法：伺服器先開在 8787（npm run stage 後在 out/play 執行 node server.js），再 node tests/node/skill-hitch.mjs [秒數]
import { chromium } from '@playwright/test';
const SEC = +process.argv[2] || 60, URL = process.env.URL || 'http://localhost:8787/';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { localStorage.setItem('fb-set', JSON.stringify({ gfx: 2, cutin: 1, pace: 1 })); } catch (e) {} });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.goto(URL, { waitUntil: 'domcontentloaded' });
for (let k = 0; k < 120; k++) { await p.waitForTimeout(1000); if (k > 4 && await p.evaluate(`typeof SKINS==='object'&&Object.values(SKINS).filter(s=>s.remote).length===0`)) break; }
await p.click('#mStart'); await p.waitForTimeout(600); await p.click('#pGo'); await p.waitForTimeout(1500);
const gpu = await p.evaluate(() => { try { const g = renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; } catch (e) { return '?'; } });
console.log('顯示卡：', gpu);
await p.evaluate(() => {
  const R = window.__H = { frames: [], cur: {}, acts: 0 };
  const wrap = (obj, name, label) => { const f = obj[name]; if (typeof f !== 'function') return false;
    obj[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t; R.cur[label] = (R.cur[label] || 0) + d; } }; return true; };
  const W = window, ok = {};
  for (const n of ['cutinPortrait', 'cutinFor', 'playCutin', 'skillFx', 'skActivate', 'skTake', 'say', 'pop', 'talk', 'render', 'drawHUD']) ok[n] = wrap(W, n, n);
  if (W.HOOKS) for (const n of ['burst', 'hitFx', 'drawHUD']) ok['HOOKS.' + n] = wrap(W.HOOKS, n, 'HOOKS.' + n);
  R.wrapped = ok;
  const _a = W.skActivate; W.skActivate = function (...a) { const r = _a.apply(this, a); if (r) { R.acts++; R.cur.ACT = (R.cur.ACT || 0) + 1; } return r; };
  human.human = false;
  setInterval(() => { for (const q of players) if (!q.skOn && Math.random() < .5) q.sk = 100; }, 2500);   // 一直有人可以放技能
  // 玩家自己放（全螢幕演出只有玩家自己才有）：每 4 秒灌滿玩家的量表直接發動
  setInterval(() => { if (!human.skOn && (state === 'play' || state === 'serve')) { human.sk = 100; R.cur.HUMAN = 1; R.slowBefore = PRES.slowT; skActivate(human); R.slowAfter = PRES.slowT; } }, 4000);
  let last = performance.now(), progs = renderer.info.programs ? renderer.info.programs.length : 0;
  const tick = () => { const now = performance.now(), dt = now - last; last = now;
    const pg = renderer.info.programs ? renderer.info.programs.length : 0;
    R.frames.push({ dt, w: R.cur, newProg: pg - progs, st: state, slow: PRES.slowT > 0 }); progs = pg; R.cur = {}; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
await p.waitForTimeout(SEC * 1000);
const r = await p.evaluate(() => { const R = window.__H, F = R.frames.slice(5); const dts = F.map(f => f.dt).sort((a, b) => a - b);
  const pct = q => dts[Math.floor(dts.length * q)];
  const long = F.filter(f => f.dt > 40).sort((a, b) => b.dt - a.dt).slice(0, 25);
  const withAct = F.filter(f => f.w.ACT), actLong = withAct.filter(f => f.dt > 40).length;
  // 發動技能後 0.5 秒內最長的一格
  const after = []; F.forEach((f, i) => { if (f.w.ACT) { let m = 0; for (let k = i; k < Math.min(F.length, i + 30); k++) m = Math.max(m, F[k].dt); after.push(m); } });
  const hum = []; F.forEach((f, i) => { if (f.w.HUMAN) { let m = 0, sl = 0; for (let k = i; k < Math.min(F.length, i + 60); k++) { m = Math.max(m, F[k].dt); if (F[k].slow) sl += F[k].dt; } hum.push(m.toFixed(0) + '/慢動作' + sl.toFixed(0) + 'ms'); } });
  return { hum, n: F.length, p50: pct(.5), p95: pct(.95), p99: pct(.99), max: dts[dts.length - 1], acts: R.acts, withAct: withAct.length, actLong, after, long, wrapped: R.wrapped }; });
console.log(`格數 ${r.n}；每格中位數 ${r.p50.toFixed(1)} ms、95% ${r.p95.toFixed(1)}、99% ${r.p99.toFixed(1)}、最長 ${r.max.toFixed(1)}`);
console.log(`技能發動 ${r.acts} 次；發動那一格超過 40 ms 的有 ${r.actLong} 次`);
console.log('每次發動後 0.5 秒內最長的一格（ms）：', r.after.map(x => x.toFixed(0)).join(' '));
console.log('有包到的函式：', Object.entries(r.wrapped).filter(e => e[1]).map(e => e[0]).join(' '), '／沒找到：', Object.entries(r.wrapped).filter(e => !e[1]).map(e => e[0]).join(' '));
console.log('玩家自己發動後 1 秒內：最長一格／慢動作總長：', r.hum.join('  '));
console.log('\n最久的格子：');
for (const f of r.long) console.log(`  ${f.dt.toFixed(0).padStart(4)} ms  ${f.st}  新著色器 ${f.newProg}  ` + Object.entries(f.w).filter(e => e[0] === 'ACT' || e[1] > 2).map(e => e[0] === 'ACT' ? '★發動技能' : `${e[0]} ${e[1].toFixed(0)}`).join('、'));
await b.close();
