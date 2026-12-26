// 劇情：①每一段劇本都過檢查（指令、場景、立繪代號），十所學校都有賽前／贏／輸三段 ②開網頁實際播序章：會出現、能往下、能選選項、能跳過、播過不再自動播
//   node tests/node/story.mjs [網址，預設 http://localhost:8787/]　截圖存 out/story/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { STORY, storyCheck, storyParse } from '../../src/data/story.js';
import { LOBBY_ART } from '../../src/data/lobbyArt.js';
import { SCHOOL_ORDER } from '../../src/data/tournament.js';
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const arts = LOBBY_ART.map(a => a.id); let lines = 0;
for (const id in STORY) { const e = storyCheck(STORY[id], arts); lines += storyParse(STORY[id]).filter(s => s.t === 'say').length; if (e.length) ok(false, `${id}：${e.join('；')}`); }
ok(true, `劇本共 ${Object.keys(STORY).length} 段、${lines} 句台詞`);
for (const s of SCHOOL_ORDER) for (const k of ['pre', 'win', 'lose']) if (!STORY[s + '.' + k]) ok(false, `缺 ${s}.${k}`);
ok(!!STORY.prologue && !!STORY.ending, '有序章和尾聲');
if (process.argv.includes('--data')) process.exit(bad ? 1 : 0);
const URL = process.argv.find(a => a.startsWith('http')) || `http://127.0.0.1:${(await serve([process.cwd()])).port}/test.html`; fs.mkdirSync('out/story', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [tag, vp] of [['pc', { width: 1280, height: 720 }], ['ph', { width: 844, height: 390 }]].filter(x => !process.argv.some(a => a === 'pc' || a === 'ph') || process.argv.includes(x[0]))) {
  const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1500); await p.keyboard.press('Shift'); await p.waitForTimeout(2200);
  await p.evaluate(() => document.getElementById('mTour').click()); await p.waitForTimeout(3000);
  ok(await p.evaluate(() => !!document.getElementById('story') && STY.on), `[${tag}] 第一次進全國大賽會播序章`);
  await p.screenshot({ path: `out/story/${tag}-1.png` });
  const t1 = await p.evaluate(() => document.querySelector('.stTxt').textContent);
  for (let i = 0; i < 6; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(250); }
  await p.waitForTimeout(700); const t2 = await p.evaluate(() => document.querySelector('.stTxt').textContent); ok(t1 !== t2 && t2.length > 0, `[${tag}] 按空白鍵會往下（${t2.slice(0, 12)}…）`);
  for (let i = 0; i < 60 && !(await p.evaluate(() => !!STY.wait)); i++) { await p.keyboard.press('Space'); await p.waitForTimeout(200); }
  ok(await p.evaluate(() => !!STY.wait && document.querySelectorAll('.stOpt').length >= 2), `[${tag}] 走到選項`); await p.waitForTimeout(500); await p.screenshot({ path: `out/story/${tag}-2.png` });
  await p.evaluate(() => document.querySelector('.stOpt').click()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => STP.flags.brave === 1 && !STY.wait), `[${tag}] 選了之後旗標有立、繼續播`);
  for (let i = 0; i < 6; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(250); } await p.waitForTimeout(500); await p.screenshot({ path: `out/story/${tag}-3.png` });
  await p.evaluate(() => document.querySelector('[data-a=log]').click()); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelectorAll('.stLog p').length >= 5), `[${tag}] 紀錄看得到前面的對話`);
  await p.evaluate(() => document.querySelector('.stLog').click()); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.getElementById('story') && !STY.on && STP.seen.prologue === 1), `[${tag}] Esc 跳過後收掉，記為看過`);
  await p.evaluate(() => { toMenu('vMenu'); document.getElementById('mTour').click(); }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !STY.on), `[${tag}] 看過之後再進大賽不會重播`);
  // 賽前劇情（決賽場景，角色最多）
  await p.evaluate(() => playStory('wangzhe.pre', null, { nosave: true })); for (let i = 0; i < 16; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(180); } await p.waitForTimeout(600); await p.screenshot({ path: `out/story/${tag}-4.png` });
  await p.evaluate(() => storyStop());
  ok(errs.length === 0, `[${tag}] 沒有頁面錯誤 ${errs.slice(0, 2).join(' | ')}`); await p.close(); }
await b.close(); console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
