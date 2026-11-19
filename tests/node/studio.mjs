// 角色工作室煙霧測試：開 studio.html，逐一載入內建角色，印出相容檢查結果並截圖。
// 用法：node build.mjs && node tests/node/studio.mjs   （截圖存到 out/studio/）
// 任何內建角色出現 ✗（bad）或頁面錯誤 → 結束碼 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'studio');
fs.mkdirSync(OUT, { recursive: true });

const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/studio.html`);
await page.waitForFunction(() => window.__studio);
const n = await page.evaluate(() => window.__studio.BUILTIN.length);
let fail = 0;
for (let i = 0; i < n; i++) {
  const name = await page.evaluate(i => window.__studio.BUILTIN[i].name, i);
  await page.locator('#list .row').nth(i).click();
  await page.waitForFunction(n => document.getElementById('msg').textContent === n || /失敗/.test(document.getElementById('msg').textContent), name, { timeout: 60000 });
  const res = await page.evaluate(() => ({
    msg: document.getElementById('msg').textContent,
    checks: [...document.querySelectorAll('#check .ck')].map(e => e.className.split(' ')[1] + ' ' + e.textContent),
  }));
  const bad = /失敗/.test(res.msg) || res.checks.some(c => c.startsWith('bad'));
  if (bad) fail++;
  console.log((bad ? '✗ ' : '✓ ') + name + (/失敗/.test(res.msg) ? '：' + res.msg : ''));
  for (const c of res.checks) console.log('    ' + c.replace(/^(ok|warn|bad) /, ''));
  await page.screenshot({ path: path.join(OUT, `${String(i).padStart(2, '0')}.png`) });
}
if (errs.length) { console.log('頁面錯誤：\n  ' + errs.join('\n  ')); fail++; }
await browser.close(); await S.close();
process.exit(fail ? 1 : 0);
