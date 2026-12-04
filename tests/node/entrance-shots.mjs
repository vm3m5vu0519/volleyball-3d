// 王牌登場演出截圖：全國大賽打白鷺學院（影子王牌），開賽後每隔一段時間拍一張（out/entrance/）。
//   先 npm run stage，再 node tests/node/entrance-shots.mjs [學校]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'entrance'), SCH = process.argv[2] || 'bailu';
fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT, path.join(ROOT, 'out', 'play')]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2000);
for (let k = 0; k < 90; k++) { if (await page.evaluate('BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)')) break; await page.waitForTimeout(1000); }
await page.evaluate(sch => { S.gfx = 1; applyGfx(); S.roster = 0; MATCH.mode = 'tour'; MATCH.school = sch; show('vPrep'); }, SCH);
await page.waitForTimeout(600);
// 軟體繪圖截一張要好幾秒，所以把時間定住：performance.now 換成可以指定的值（演出照它算秒數），CSS 動畫也停在同一秒
await page.evaluate(() => { const real = performance.now.bind(performance); window.__fakeAt = null; performance.now = () => window.__fakeAt === null ? real() : window.__fakeAt; });
await page.click('#pGo');
await page.evaluate(() => { window.__t0 = performance.now(); });
for (const at of [.3, .9, 1.4, 1.75, 2.3, 3.0, 4.2, 6.2]) {
  await page.evaluate(at => { window.__fakeAt = null; const base = window.__entBase ?? (window.__entBase = performance.now() - (PRES.intro ? PRES.intro.t * 1000 : 0)); window.__fakeAt = base + at * 1000;
    const el = document.getElementById('entr'); if (el) for (const an of el.getAnimations({ subtree: true })) { an.pause(); an.currentTime = at * 1000; } }, at);
  await page.waitForTimeout(700);
  const real = await page.evaluate(() => PRES.intro ? PRES.intro.t.toFixed(2) : 'none'); await page.screenshot({ path: path.join(OUT, `t${String(at).replace('.', '_')}.png`) }); console.log(at, '演出時間', real); }
await page.evaluate(() => { window.__fakeAt = null; });
await page.waitForTimeout(1500);
console.log('演出結束後：', await page.evaluate(() => ({ intro: !!PRES.intro, paused: PRES.paused, state: WORLD.state, overlay: !!document.getElementById('entr') })));
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
