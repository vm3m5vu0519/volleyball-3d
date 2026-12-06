// 「我的角色」畫面＋熟練度結算的煙霧測試：建角色、換技能組合、賽前準備、打完一場看熟練度有沒有漲
// 用法：node build.mjs && node tests/node/profile-ui.mjs   （截圖存 out/ui/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForTimeout(2500);
const shot = async n => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true }); console.log('截圖 ' + n); };
const ev = s => page.evaluate(s);
await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await shot('p1-profile');
// 換技能：切到技能卡分頁，點一下＝帶上場（格子滿了會問要換哪一張，這裡不處理）
await page.click('[data-pg=cards]');
for (const k of ['precise', 'd_dive', 'a_tool']) await page.click('#trTree .loCard[data-sk=' + k + ']');
console.log('組合：' + await ev('JSON.stringify(profCur().sets[profCur().set])'));
await page.click('#trTree [data-pset="1"]'); await page.click('[data-pg=me]'); await page.click('[data-pslot="1"]'); await page.fill('#pfName', '第二號'); await page.press('#pfName', 'Enter'); await page.click('body');
await shot('p2-profile-new');
console.log('角色：' + await ev('JSON.stringify(PROF.slots.map(p=>p&&p.name))') + ' 目前 ' + await ev('PROF.cur'));
await page.click('[data-pslot="0"]');
await page.click('#trBack'); await page.evaluate(() => toMenu('vMenu'));   /* 現在從生涯頁進我的球隊，返回會回生涯頁 */ await page.click('#mStart'); await page.waitForTimeout(4000); await shot('p3-prep');
await page.click('#pGo'); await page.waitForTimeout(2500);
console.log('場上：' + await ev('JSON.stringify({name:human.name,st:human.st,eq:human.eq,tree:human.tree})'));
await ev('human.human=false;score[ME]=winPts()-1;score[1-ME]=0;TUNE.speed=1;S.pace=1');
for (let k = 0; k < 150; k++) { if (await ev('state==="over"')) break; await page.waitForTimeout(1000); }
await shot('p4-result');
console.log('結算：' + await ev('document.getElementById("resG").textContent'));
console.log('熟練度：' + await ev('JSON.stringify({lv:profCur().lv,xp:profCur().xp,games:profCur().games})'));
if (errs.length) console.log('頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 8).join('\n  ')); else console.log('沒有頁面錯誤');
await browser.close(); await S.close();
