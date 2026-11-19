// 候選角色檢查：把本機的 VRM 檔逐一丟進角色工作室，印出相容檢查結果，截圖並排成一張總表。
// 用法：node build.mjs && node tests/node/studio-check.mjs <輸出資料夾> <檔案.vrm>…
// 輸出：<輸出資料夾>/<名稱>.png（單張）、sheet.png（總表）、report.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [outArg, ...files] = process.argv.slice(2);
if (!outArg || !files.length) { console.log('用法：node tests/node/studio-check.mjs <輸出資料夾> <檔案.vrm>…'); process.exit(2); }
const OUT = path.resolve(outArg);
fs.mkdirSync(OUT, { recursive: true });

const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/studio.html`);
await page.waitForFunction(() => window.__studio);
const report = [];
for (const f of files) {
  const name = path.basename(f);
  await page.setInputFiles('#file', f);
  await page.waitForFunction(n => { const t = document.getElementById('msg').textContent; return t === n || /失敗/.test(t); }, name, { timeout: 120000 });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({
    msg: document.getElementById('msg').textContent,
    info: document.getElementById('info').innerText,
    checks: [...document.querySelectorAll('#check .ck')].map(e => ({ lv: e.className.split(' ')[1], t: e.querySelector('span').textContent })),
  }));
  const lv = /失敗/.test(r.msg) || r.checks.some(c => c.lv === 'bad') ? 'bad' : r.checks.some(c => c.lv === 'warn') ? 'warn' : 'ok';
  const png = name.replace(/\.[^.]+$/, '') + '.png';
  await page.locator('#view').screenshot({ path: path.join(OUT, png) });
  report.push({ name, png, lv, ...r });
  console.log({ ok: '✓', warn: '⚠', bad: '✗' }[lv] + ' ' + name);
  for (const c of r.checks) if (c.lv !== 'ok') console.log('    ' + c.lv + '：' + c.t);
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));

// 總表
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const col = { ok: '#6fdc8c', warn: '#ffcf5a', bad: '#ff7a6a' }, ic = { ok: '✓', warn: '⚠', bad: '✗' };
const html = `<body style="margin:0;background:#10141c;color:#e8eef8;font:13px system-ui,'Microsoft JhengHei'"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:10px">${report.map((r, i) =>
  `<div style="background:#182030;border-radius:8px;overflow:hidden"><img src="data:image/png;base64,${fs.readFileSync(path.join(OUT, r.png)).toString('base64')}" style="width:100%;display:block">
  <div style="padding:8px"><b style="font-size:15px">${i + 1}. ${esc(r.name)}</b>${r.checks.map(c => `<div style="color:${col[c.lv]}">${ic[c.lv]} ${esc(c.t)}</div>`).join('')}</div></div>`).join('')}</div></body>`;
const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await sheet.setContent(html);
await sheet.screenshot({ path: path.join(OUT, 'sheet.png'), fullPage: true });
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
