// 介面截圖檢查：主選單、選角、全國大賽（路線圖→對手情報→賽前準備→打完一場的結算）、大招演出
// 用法：node build.mjs && node tests/node/ui-shots.mjs   （截圖存 out/ui/）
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
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForTimeout(1500);
for (let k = 0; k < 90; k++) { if (await page.evaluate('Object.values(OPP_SKIN).concat(Object.values(prep.skins)).every(i=>SKINS[i]&&SKINS[i].gltf)')) break; await page.waitForTimeout(1000); }
const shot = async n => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, n + '.png') }); console.log('截圖 ' + n); };

await shot('1-menu');
await page.click('#mStart'); await page.waitForTimeout(6000); await shot('2-select');
await page.click('#pRole button[data-v=set]'); await page.click('#pChars .line:nth-child(2) .cc:nth-child(2)'); await shot('3-select-changed');
await page.evaluate('toMenu("vMenu")'); await page.click('#mTour'); await shot('4-tour-map');
await page.click('[data-tu=hedi]'); await shot('5-tour-intel');
await page.click('#tuScout'); await page.click('#tuGo'); await shot('6-tour-select');
// 進比賽：先拍大招演出（直接把技能量表灌滿、發動），再把比分調到快結束讓 AI 打完
await page.click('#pGo'); await page.waitForTimeout(2500);
await page.evaluate('human.sk=100;skActivate(human)'); await page.waitForTimeout(420); await page.screenshot({ path: path.join(OUT, '7-cutin.png') }); console.log('截圖 7-cutin');
await page.waitForTimeout(1500);
console.log('對手發動：' + await page.evaluate('(()=>{const o=players.find(p=>p.team!==ME&&skOf(p)&&!p.skOn);if(!o)return "沒有對手可發動";o.sk=100;return skActivate(o)+" "+state;})()')); await page.waitForTimeout(420); await page.screenshot({ path: path.join(OUT, '8-cutin-opp.png') }); console.log('截圖 8-cutin-opp');
await page.evaluate('human.human=false;score[ME]=winPts()-1;score[1-ME]=0;TUNE.speed=1;S.pace=1');
for (let k = 0; k < 120; k++) { if (await page.evaluate('state==="over"')) break; await page.waitForTimeout(1000); }
await shot('9-tour-result');
console.log('大賽進度：' + await page.evaluate('JSON.stringify(profCur().tour)'));
await page.click('#bMenu'); await shot('10-tour-map-after');
// 第二所學校的情報（解鎖了）、最後一所（決賽，三局兩勝）的情報
await page.click('[data-tu=nanmen]'); await shot('11-tour-intel-2');
await page.evaluate('SCHOOL_ORDER.forEach(id=>profCur().tour.clear[id]=profCur().tour.clear[id]||{score:"25-20",tries:1});delete profCur().tour.clear.wangzhe;renderTour()');
await page.click('[data-tu=wangzhe]'); await shot('12-tour-intel-final');
if (errs.length) console.log('頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 8).join('\n  '));
await browser.close(); await S.close();
