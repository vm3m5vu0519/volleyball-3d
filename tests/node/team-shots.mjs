// 「我的球隊」：隊員頁的五個分頁、自己、戰術頁，電腦和手機各拍一輪。截圖存 out/ui/tm-*.png
//   node build.mjs && node tests/node/team-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
  const shot = async n => { await page.waitForTimeout(400); const h = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?Math.ceil(p.scrollHeight):0;})()');
    if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h, 3200) }); await page.waitForTimeout(250); } await page.screenshot({ path: path.join(OUT, `tm-${tag}-${n}.png`) }); await page.setViewportSize(vp);
    const over = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?[...p.querySelectorAll("*")].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1&&getComputedStyle(e).position!=="fixed";}).length:0;})()'); ok(!over, `${tag} ${n}：沒有元素超出右邊` + (over ? `（${over} 個）` : '')); };
  await page.evaluate('(()=>{const pf=profCur();pf.mates.mb.lv=3;pf.mates.mb.xp=20;profSave();})()');
  await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await page.click('.ctTk[data-mtsel=mb]'); await shot('1-stats');
  await page.click('[data-mt=mb][data-k=jmp][data-d="1"]'); ok(await page.evaluate('profCur().mates.mb.al.jmp===1'), `${tag} 加點`);
  await page.click('[data-mtab=ps]'); await shot('2-style'); await page.click('[data-mtps=mb][data-v=wall]'); ok(await page.evaluate('profCur().mates.mb.ps==="wall"'), `${tag} 選打法`);
  await page.click('[data-mtab=sk]'); await shot('3-skill'); await page.click('[data-mtact=mb][data-v=kipup]'); ok(await page.evaluate('profCur().mates.mb.act==="kipup"') && (await page.textContent('.mtInfo')).includes('鯉魚打挺'), `${tag} 選技能，下面的說明跟著換`);
  await page.click('[data-mtab=tr]'); await shot('4-trait'); await page.click('[data-mtab=ch]'); await shot('5-char');
  await page.click('.ctTk.me'); await shot('6-me');
  await page.click('#trTabs [data-pg=tac]'); await shot('7-tactics'); await page.click('[data-tac=srv][data-v=hunt]'); ok(await page.evaluate('profCur().tac.srv==="hunt"'), `${tag} 選戰術`);
  await page.close(); }
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 5).join(' | ') : '沒有頁面錯誤'); await browser.close(); await S.close(); process.exit(bad || errs.length ? 1 : 0);
