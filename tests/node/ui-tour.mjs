// 介面巡覽：主選單、我的球隊每個分頁、隊友面板、生涯、出賽頁，電腦版和手機橫向各拍一張（看有沒有超出畫面、東西會不會太擠）
// 用法：node tests/node/ui-tour.mjs [輸出資料夾]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, process.argv[2] || 'out/ui-tour'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [tag, vp] of [['pc', { width: 1280, height: 720 }], ['ph', { width: 844, height: 390 }]]) {
  const p = await b.newPage({ viewport: vp }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForTimeout(2500); await p.evaluate(() => { STP.off = true; MD.on = false; });
  const shot = async n => { await p.waitForTimeout(500); const over = await p.evaluate(() => { const q = [...document.querySelectorAll('.page')].find(x => !x.hidden); return q ? { w: q.scrollWidth - q.clientWidth, h: +(q.scrollHeight / q.clientHeight).toFixed(1) } : null; }); await p.screenshot({ path: path.join(OUT, `${tag}-${n}.png`) }); console.log(tag, n, '要捲', over && over.h, '個畫面高', over && over.w > 1 ? '✗ 超出右邊 ' + over.w : ''); };
  await shot('0-主選單');
  for (const t of await p.evaluate(() => { openProfile(); return [...document.querySelectorAll('#trTabs [data-pg]')].map(x => x.dataset.pg); })) { await p.evaluate(k => document.querySelector(`#trTabs [data-pg=${k}]`).click(), t); await shot('1-球隊-' + t); }
  await p.evaluate(() => { document.querySelector('#trTabs [data-pg=team]').click(); });
  for (const t of await p.evaluate(() => [...document.querySelectorAll('.mtTabs [data-mtab]')].map(x => x.dataset.mtab))) { await p.evaluate(k => document.querySelector(`.mtTabs [data-mtab=${k}]`).click(), t); await shot('2-隊友-' + t); }
  await p.evaluate(() => { CAR.cur = null; show('vCareer'); }); await shot('3-生涯-開始'); await p.evaluate(() => document.getElementById('crNew').click()); await shot('3-生涯-第一週');
  for (const v of ['vPrep', 'vStage', 'vTour', 'vTrain', 'vRoster', 'vSet']) { await p.evaluate(v => show(v), v); await shot('4-' + v); }
  if (errs.length) console.log('✗ 網頁錯誤', errs.slice(0, 3)); await p.close(); }
await b.close(); S.close && S.close(); process.exit(0);
