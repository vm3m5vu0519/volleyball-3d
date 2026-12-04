// 畫面清晰度檢查：用這台電腦的顯示卡開一場，記下實際的繪圖解析度（動態解析度 DRS、畫質、每格毫秒），拍全圖和角色放大圖（out/sharp/）。
// 2026-12-04 使用者：「優化角色模型的邊框…畫面看起來糊糊的」。要先有本機伺服器（8787）。
//   node tests/node/sharp-shots.mjs [標籤] [網址]
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const PA = process.argv.slice(2).filter((a, i, A) => !a.startsWith('--') && A[i - 1] !== '--gfx'), TAG = PA[0] || 'now', URL = PA[1] || 'http://localhost:8787/';
fs.mkdirSync('out/sharp', { recursive: true });
const browser = await chromium.launch({ headless: false, args: ['--window-size=1920,1080', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: null }), page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(URL); await page.waitForTimeout(2500);
const info0 = await page.evaluate(() => ({ dpr: devicePixelRatio, w: innerWidth, h: innerHeight, gfx: S.gfx, gl: (() => { try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })() }));
console.log('開始：', JSON.stringify(info0));
await page.click('#mStart'); await page.waitForTimeout(600); await page.click('#pGo'); await page.waitForTimeout(800);
const GI = process.argv.indexOf('--gfx'), GFX = GI > 0 ? +process.argv[GI + 1] : -1;   // --gfx 0～2：固定畫質（自動降畫質降下去就調回來再拍）
const snap = async name => { if (GFX >= 0 && await page.evaluate(g => { if (+S.gfx === g) return false; S.gfx = g; applyGfx(); rebuildRigs(); return true; }, GFX)) await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ gfx: S.gfx, drs: DRS.k, pr: +renderer.getPixelRatio().toFixed(2), buf: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray(), ft: +(window.__ftEMA || 0).toFixed(1) }));
  await page.screenshot({ path: `out/sharp/${TAG}-${name}.png` });
  // 找離鏡頭最近的球員，放大拍
  const boxes = await page.evaluate(() => { const out = [], ps = WORLD.players.slice().sort((a, b) => cam.position.distanceTo(new THREE.Vector3(a.x, 1, a.z)) - cam.position.distanceTo(new THREE.Vector3(b.x, 1, b.z))); for (const p of ps) { const a = new THREE.Vector3(p.x, 1.75, p.z).project(cam), b = new THREE.Vector3(p.x, 0, p.z).project(cam); if (a.z > 1 || Math.abs(a.x) > .9) continue; const x = (a.x + 1) / 2 * innerWidth, y0 = (1 - a.y) / 2 * innerHeight, y1 = (1 - b.y) / 2 * innerHeight, h = y1 - y0; if (h < 60) continue; out.push({ x: Math.max(0, x - h * .45), y: Math.max(0, y0 - h * .12), width: h * .9, height: Math.min(innerHeight - Math.max(0, y0 - h * .12), h * 1.2) }); } return out; });
  for (let i = 0; i < Math.min(4, boxes.length); i++) await page.screenshot({ path: `out/sharp/${TAG}-${name}-zoom${i || ''}.png`, clip: boxes[i] }); const box = boxes[0];
  console.log(name, JSON.stringify(st), box ? `放大圖 ${Math.round(box.width)}×${Math.round(box.height)}` : '（沒有夠近的球員）'); };
if (process.argv.includes('--lock')) await page.evaluate(() => { DRS.k = 1; DRS.t = 1e12; });   // --lock：動態解析度鎖在 100%，看原本解析度要幾毫秒
await page.waitForTimeout(2500); await snap('2s');
await page.waitForTimeout(10000); await snap('12s');
await page.waitForTimeout(12000); await snap('24s');
if (errs.length) console.log('頁面錯誤：' + errs.slice(0, 3).join(' | '));
await browser.close();
