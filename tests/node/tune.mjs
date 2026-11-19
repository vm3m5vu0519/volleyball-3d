// 調整面板檢查：(1) 開面板截圖 (2) 對手 AI 風格設成消極／原本／積極各跑一段 AI 對 AI，統計對手的跳發次數和攔網起跳次數
// 用法：node build.mjs && node tests/node/tune.mjs   （截圖存 out/tune/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'tune'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
async function open(manual) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  page.on('pageerror', e => errs.push(e.message));
  if (manual) await page.addInitScript(INIT);
  await page.goto(`http://127.0.0.1:${S.port}/test.html`);
  await page.waitForTimeout(1500);
  for (let k = 0; k < 90; k++) { if (await page.evaluate('Object.values(OPP_SKIN).concat(Object.values(prep.skins)).every(i=>SKINS[i]&&SKINS[i].gltf)')) break; await page.waitForTimeout(1000); }
  await page.evaluate('localStorage.removeItem("v3d-tune");S.gfx=1;applyGfx()');
  await page.click('#mStart'); await page.click('#pGo'); await page.waitForTimeout(300);
  return page;
}
// (1) 面板截圖
{ const page = await open(false); await page.waitForTimeout(1500); await page.keyboard.press('F2'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'panel.png') }); await page.close(); }
// (2) 風格統計
const RUN = `(o)=>{__seed(7);human.human=false;const t=1-(o.me||0);for(const k in TUNE.ai[t])TUNE.ai[t][k]=o.v;
  const st={serve:{},blockJump:0,serves:0};let lastSerial=-1;const up=new Map();
  for(let i=0;i<o.steps;i++){if(hitstop>0)hitstop-=1/60;else{snap();update(1/60);}__vt(1000/60);
    if(ball&&ball.serve&&ball.serial!==lastSerial&&ball.lastTeam===t){lastSerial=ball.serial;st.serve[ball.srvKind]=(st.serve[ball.srvKind]||0)+1;st.serves++;}
    for(const p of players){if(p.team!==t)continue;const a=p.y>0,w=up.get(p)||false;if(a&&!w&&Math.abs(p.x)<1.4&&state==='play'&&ball.lastTeam!==t)st.blockJump++;up.set(p,a);}
    if(state==='over')break;}
  return st;}`;
for (const v of [0, .5, 1]) { const page = await open(true);
  const r = await page.evaluate(`(${RUN})(${JSON.stringify({ v, steps: 60 * 60 * 4 })})`);
  console.log(`對手風格 ${v * 100}%：發球 ${JSON.stringify(r.serve)}，攔網起跳 ${r.blockJump} 次`); await page.close(); }
if (errs.length) console.log('頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 5).join('\n  '));
await browser.close(); await S.close();
