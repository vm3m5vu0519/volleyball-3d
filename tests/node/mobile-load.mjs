// 手機一開遊戲下載了多少角色模型（閃退的主因是記憶體）：模擬手機和電腦各開一次，進比賽，統計 /skins/ 下載量
// 用法：伺服器開在 8787（npm run stage 後 out/play 裡 node server.js），再 node tests/node/mobile-load.mjs
import { chromium } from '@playwright/test';
const URL = process.env.URL || 'http://localhost:8787/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function run(name, opt) {
  const ctx = await b.newContext(opt), p = await ctx.newPage(); let bytes = 0, n = 0, big = 0; const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('response', r => { if (/\/skins\//.test(r.url()) && r.status() === 200) { const l = +(r.headers()['content-length'] || 0); bytes += l; n++; big = Math.max(big, l); } });
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 });
  await p.waitForTimeout(25000);
  const menu = bytes;
  await p.click('#mStart'); await p.waitForTimeout(800); await p.evaluate(() => document.getElementById('pGo').click());
  await p.waitForFunction(() => inMatch(), null, { timeout: 30000 }); await p.waitForTimeout(20000);
  const st = await p.evaluate(() => ({ roster: S.roster, gfx: S.gfx, touch: TCH.on, loaded: Object.values(SKINS).filter(s => s.gltf).length, total: Object.keys(SKINS).length }));
  console.log(`${name}：選單階段 ${(menu / 1048576).toFixed(0)} MB，進比賽後共 ${(bytes / 1048576).toFixed(0)} MB（${n} 個模型，最大 ${(big / 1048576).toFixed(0)} MB）；設定 ${JSON.stringify(st)}；錯誤 ${errs.length ? errs.join(' / ') : '沒有'}`);
  await ctx.close(); return bytes;
}
const m = await run('手機', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
const d = await run('電腦', { viewport: { width: 1280, height: 720 } });
await b.close(); process.exit(0);
