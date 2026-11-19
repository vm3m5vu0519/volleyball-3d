// 截圖：AI 代打一場，每隔幾格截一張（看角色模型、動作有沒有跑掉）
// 用法：node tests/node/shots.mjs <輸出前綴> [--team 4|6] [--n 張數] [--every 格數] [--role oh] [--human]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const team = +opt('--team', 4), N = +opt('--n', 8), every = +opt('--every', 45), role = opt('--role', 'oh'), human = argv.includes('--human');
const out = argv.filter(a => !a.startsWith('--'))[0] || 'shot';
const srv = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.route(u => !u.href.startsWith('http://127.0.0.1:'), r => r.abort());
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(INIT);
await page.goto(`http://127.0.0.1:${srv.port}/test.html`);
await page.click('#mStart');
await page.evaluate(`prep.role=${JSON.stringify(role)};S.team=${team};try{savePrep();renderPrep();}catch(e){}`);
await page.click('#pGo');
try { await page.waitForFunction(() => { if (!GLBSRC) return false; const use = new Set([...Object.values(prep.skins || {}), ...Object.values(OPP_SKIN)]); return [...use].every(id => SKINS[id]); }, null, { timeout: 40000, polling: 200 }); } catch { console.log('skins timeout'); }
await page.waitForTimeout(800);
await page.evaluate(`S.win=999;${human ? '' : 'human.human=false;'}`);
for (let n = 0; n < N; n++) {
  const st = await page.evaluate(`(()=>{for(let i=0;i<${every};i++){if(hitstop>0)hitstop-=1/60;else{snap();update(1/60);}__vt(1000/60);render(1/60);}drawHUD();return state+' '+players.length+' rigs='+rigs.length;})()`);
  await page.screenshot({ path: `${out}_${n}.png` });
  console.log(n, st);
}
console.log('errors', [...new Set(errs)]);
await browser.close(); await srv.close();
