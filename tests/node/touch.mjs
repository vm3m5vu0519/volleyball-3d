// 觸控操作測試：模擬手機（有觸控、橫的 844×390）開遊戲、開賽，用真的觸控事件推搖桿、滑鏡頭、按按鈕；
// 再確認電腦（沒有觸控）不會出現觸控按鈕。截圖在 out/touch/
// 用法：npm run build && node tests/node/touch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'touch');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), URL = `http://127.0.0.1:${S.port}/test.html`;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const start = async (ctx) => { const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1200); return { p, errs }; };
// CDP 送真的多點觸控
const touch = async (cdp, type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });

// ---------- 手機 ----------
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const { p, errs } = await start(ctx); const cdp = await ctx.newCDPSession(p);
ok(await p.evaluate(() => TCH.on && document.body.classList.contains('touch')), '手機：一開網頁就偵測到觸控');
await p.screenshot({ path: path.join(OUT, '1-主選單.png') });
await p.tap('#mStart'); await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, '2-賽前準備.png') });
await p.tap('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(1500);
ok(await p.evaluate(() => !document.getElementById('tc').hidden), '開賽後出現觸控按鈕');
await p.screenshot({ path: path.join(OUT, '3-比賽中.png') });
// 讓自己不是發球的人時測移動：直接等到 play 或用目前狀態；搖桿往右上推
const pos0 = await p.evaluate(() => ({ x: WORLD.human.x, z: WORLD.human.z, yaw: CAMC.camYawT }));
await touch(cdp, 'touchStart', [[150, 300, 1]]); await touch(cdp, 'touchMove', [[150, 240, 1]]); await p.waitForTimeout(150);
const heldF = await p.evaluate(() => ({ fwd: INP.A('fwd'), back: INP.A('back'), left: INP.A('left'), right: INP.A('right') }));
ok(heldF.fwd && !heldF.back && !heldF.left && !heldF.right, '搖桿往上推＝往前：' + JSON.stringify(heldF));
// 同時第二根手指滑鏡頭（多點觸控）
await touch(cdp, 'touchMove', [[150, 240, 1]]); await touch(cdp, 'touchStart', [[150, 240, 1], [520, 150, 2]]);
for (let i = 1; i <= 6; i++) await touch(cdp, 'touchMove', [[150, 240, 1], [520 + i * 15, 150, 2]]);
await p.waitForTimeout(900);
await p.screenshot({ path: path.join(OUT, '4-搖桿和轉鏡頭.png') });
const pos1 = await p.evaluate(() => ({ x: WORLD.human.x, z: WORLD.human.z, yaw: CAMC.camYawT, st: WORLD.state, fwd: INP.A('fwd') }));
ok(Math.abs(pos1.yaw - pos0.yaw) > .1, `另一根手指滑動＝轉鏡頭（${(pos1.yaw - pos0.yaw).toFixed(2)} 弧度）`);
ok(pos1.fwd, '轉鏡頭的時候搖桿還按著');
const moved = Math.hypot(pos1.x - pos0.x, pos1.z - pos0.z);
ok(moved > .3 || pos1.st === 'serve', `球員有移動（${moved.toFixed(2)} 公尺，狀態 ${pos1.st}${moved > .3 ? '' : '：發球前不能走，略過'}）`);
await touch(cdp, 'touchEnd', []); await p.waitForTimeout(100);
ok(await p.evaluate(() => !INP.A('fwd')), '手指放開＝停');
// 按鈕：按下去那一格 T 是 true，放開後 A 是 false
const btn = async sel => { const r = await p.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
await p.evaluate(() => { S.tcm = 1; }); await p.waitForTimeout(400);   // 這支測的是完整排法；預設的簡單排法由 touch-simple.mjs 測
const vis = await p.evaluate(() => [...document.querySelectorAll('#tc .tcBtn')].filter(x => !x.hidden).map(x => x.textContent));
console.log('  現在看得到的按鈕：', vis.join(' '));
const aSel = vis.includes('發球') ? '.tcBtn[data-w="serve"].tcA' : '.tcBtn[data-w="play"].tcA';
await p.evaluate(() => { window.__t = 0; const o = INP.T; window.__poll = setInterval(() => { if (o('atk')) window.__t++; }, 1); });
const [ax, ay] = await btn(aSel); await touch(cdp, 'touchStart', [[ax, ay, 5]]); await p.waitForTimeout(60);
ok(await p.evaluate(() => INP.A('atk')), '按住扣球／發球鈕＝按住 atk');
await touch(cdp, 'touchEnd', []); await p.waitForTimeout(120);
const rel = await p.evaluate(() => { clearInterval(window.__poll); return { held: INP.A('atk'), seenT: window.__t, toss: !!(WORLD.ball && WORLD.ball.toss), st: WORLD.state, server: WORLD.server === WORLD.human }; });
console.log('  放開後：', JSON.stringify(rel));
ok(!rel.held, '放開就不按了');
ok(rel.seenT > 0 || rel.toss || rel.st !== 'serve', '模擬有收到「剛按下」（發球的話球拋起來了）');
// 暫停鈕
const [px, py] = await btn('#tcPause'); await touch(cdp, 'touchStart', [[px, py, 6]]); await touch(cdp, 'touchEnd', []); await p.waitForTimeout(300);
ok(await p.evaluate(() => PRES.paused && document.getElementById('tc').hidden), '暫停鈕：暫停，觸控按鈕收起來');
await p.screenshot({ path: path.join(OUT, '5-暫停.png') });
// 直的
await p.evaluate(() => togglePause()); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
ok(await p.evaluate(() => PRES.paused), '手機拿直的：單機自動暫停');
await p.screenshot({ path: path.join(OUT, '6-直的.png') });
ok(!errs.length, '手機沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await ctx.close();

// ---------- 電腦 ----------
const dctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const d = await start(dctx);
await d.p.click('#mStart'); await d.p.waitForTimeout(500); await d.p.click('#pGo'); await d.p.waitForFunction(() => inMatch(), null, { timeout: 30000 }); await d.p.waitForTimeout(500);
ok(await d.p.evaluate(() => !TCH.on && !document.getElementById('tc') && !document.body.classList.contains('touch')), '電腦：沒有觸控，不會建立觸控按鈕');
ok(!d.errs.length, '電腦沒有頁面錯誤'); await dctx.close();
await b.close(); S.close && S.close();
console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
