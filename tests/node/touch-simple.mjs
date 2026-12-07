// 手機的簡單按鈕排法（input/touch.js，S.tcm=0）：比賽中右下只有主鍵＋副鍵（＋技能），字跟著場上情況換；暫停選單可以換回完整排法
//   node tests/node/touch-simple.mjs [網址，預設 http://localhost:8787/]　截圖存 out/touch/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const URL = process.argv.find(a => a.startsWith('http')) || 'http://localhost:8787/'; fs.mkdirSync('out/touch', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const w = t => p.waitForTimeout(t);
await p.goto(URL); await w(2500); await p.touchscreen.tap(700, 20); await w(3500);
await p.evaluate(() => { toMenu('vMenu'); document.getElementById('mStart').click(); }); await w(2000);
await p.evaluate(() => document.getElementById('pGo').click());
for (let i = 0; i < 60 && !(await p.evaluate(() => inMatch() && !!WORLD.human && !document.getElementById('tc').hidden)); i++) await w(500);
const vis = () => p.evaluate(() => [...document.querySelectorAll('#tc .tcBtn')].filter(x => !x.hidden && getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden').map(x => x.id || x.textContent.trim()));
const v0 = await vis(); ok(await p.evaluate(() => TCH.on && document.getElementById('tc').classList.contains('sim')), '觸控模式預設是簡單排法');
ok(v0.length <= 5 && v0.includes('tcM') && v0.includes('tcPause'), `畫面上的按鈕不超過 5 顆（${v0.join('、')}）`);
// 各種情況下主鍵、副鍵是什麼
const ctx = await p.evaluate(() => { const h = WORLD.human, B = WORLD.ball, keep = { st: WORLD.state, sv: WORLD.server, y: h.y, jk: h.jk, x: h.x, lt: B.lastTeam, bx: B.x }, s = sd(h.team), R = {};
  const set = (o) => { WORLD.state = o.st || 'play'; WORLD.server = o.sv || null; h.y = o.y || 0; h.jk = o.jk || ''; h.x = s * (o.d || 5); B.lastTeam = o.lt; B.x = s * (o.bs || 1) * 3; };
  set({ st: 'serve', sv: h, lt: h.team }); R.serve = touchCtx(h).join();
  set({ y: 1, lt: h.team }); R.air = touchCtx(h).join();
  set({ y: 1, jk: 'blk', lt: 1 - h.team, bs: -1, d: 1 }); R.airBlk = touchCtx(h).join();
  set({ lt: h.team }); R.ours = touchCtx(h).join();
  set({ lt: 1 - h.team, bs: -1, d: 1 }); R.net = touchCtx(h).join();
  set({ lt: 1 - h.team, bs: -1, d: 5 }); R.back = touchCtx(h).join();
  set({ lt: 1 - h.team, bs: 1, d: 1 }); R.incoming = touchCtx(h).join();
  WORLD.state = keep.st; WORLD.server = keep.sv; h.y = keep.y; h.jk = keep.jk; h.x = keep.x; B.lastTeam = keep.lt; B.x = keep.bx; return R; });
const want = { serve: 'srv,stype', air: 'atk,tip', airBlk: 'block,', ours: 'jump,rcv', net: 'block,rcv', back: 'rcv,jump', incoming: 'rcv,jump' };
for (const k in want) ok(ctx[k] === want[k], `${k}：${ctx[k]}（應為 ${want[k]}）`);
// 按下主鍵：記到畫面上寫的那個動作，放開就放掉
const pr = await p.evaluate(() => { const m = document.getElementById('tcM'), a = m.dataset.a === 'srv' ? 'atk' : m.dataset.a; m.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'touch', bubbles: true }));
  const dn = TCH.held[a] === true; m.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch', bubbles: true })); return { a, dn, up: TCH.held[a] === false, tx: m.textContent }; });
ok(pr.dn && pr.up, `按主鍵「${pr.tx}」→ 動作 ${pr.a} 按住，放開後放掉`);
await p.screenshot({ path: 'out/touch/simple.png' });
// 暫停選單：多一排，可以換成完整排法
await p.evaluate(() => togglePause()); await w(500);
const fit = await p.evaluate(() => { const r = document.querySelector('#vPause .box').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && !!document.getElementById('tcPzM') && !document.getElementById('tcPz').hidden; });
ok(fit, '暫停選單整個在畫面內，有「按鈕」那一排'); await p.screenshot({ path: 'out/touch/pause.png' });
await p.evaluate(() => { document.getElementById('tcPzM').click(); togglePause(); }); await w(700);
const v1 = await vis(); ok(await p.evaluate(() => S.tcm === 1 && !document.getElementById('tc').classList.contains('sim')) && !v1.includes('tcM') && v1.length >= 7, `換成完整排法：每個動作各一顆（${v1.length} 顆）`);
await p.screenshot({ path: 'out/touch/full.png' });
await p.evaluate(() => { S.tcm = 0; saveS(); });
ok(errs.length === 0, `沒有頁面錯誤 ${errs.slice(0, 2).join(' | ')}`);
await b.close(); console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
