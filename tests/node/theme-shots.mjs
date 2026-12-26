// 每個畫面各拍一張（電腦 1280×800、手機 390×844），檢查整體風格用。截圖存 out/ui/th-*.png
//   node build.mjs && node tests/node/theme-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
  const shot = async n => { await page.waitForTimeout(500); const h = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?Math.ceil(p.scrollHeight):0;})()');
    if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h, 3200) }); await page.waitForTimeout(250); } await page.screenshot({ path: path.join(OUT, `th-${tag}-${n}.png`) }); await page.setViewportSize(vp);
    const over = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?[...p.querySelectorAll("*")].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1&&getComputedStyle(e).position!=="fixed";}).length:0;})()'); console.log(`${tag} ${n}` + (over ? `  ⚠ ${over} 個元素超出右邊` : '')); };
  await shot('1-menu');
  await page.click('#mStart'); await page.waitForTimeout(4000); await shot('2-prep'); await page.locator('.page:not([hidden]) .head .tb').first().click(); await page.waitForTimeout(300);
  await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await shot('3-team'); await page.click('#trTabs [data-pg=cards]'); await shot('4-cards'); await page.locator('.page:not([hidden]) .head .tb').first().click(); await page.waitForTimeout(300);
  await page.click('#mNet'); await page.waitForTimeout(1200); await shot('5-net'); await page.locator('.page:not([hidden]) .head .tb').first().click(); await page.waitForTimeout(300);
  await page.click('#mTour'); await shot('6-tour'); await page.locator('.page:not([hidden]) .head .tb').first().click(); await page.waitForTimeout(300);
  await page.click('#mTrain'); await shot('7-train'); await page.locator('.page:not([hidden]) .head .tb').first().click(); await page.waitForTimeout(300);
  await page.click('#mSettings'); await shot('8-settings'); await page.click('#bBack'); await page.waitForTimeout(300);
  await page.click('#mMore'); await page.click('#mHelp'); await shot('9-help'); await page.close(); }
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 5).join(' | ') : '沒有頁面錯誤'); await browser.close(); await S.close();
