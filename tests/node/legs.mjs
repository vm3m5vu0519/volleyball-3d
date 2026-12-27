// 下半身不會不見（2026-12-27）：同一個網頁連打幾場（自由 → 大賽），每一格檢查全部球員的腿骨是不是有效數字
//   原因：人剛出現的第一格常常是停著的（dt＝0），個人的晃動進度還沒有值，腳的位置算成無效數字，之後一路壞下去。只打第一場看不出來
// 用法：npm run build && node tests/node/legs.mjs [學校代號…]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), L = process.argv.slice(2), LIST = L.length ? L : ['hedi', 'wangzhe'];
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 900, height: 520 } });
let fail = 0;
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForFunction(() => typeof newGame === 'function' && document.getElementById('vMenu'), null, { timeout: 60000 }); await page.waitForTimeout(3000);
await page.evaluate(() => { STP.off = true; window.__bad = {}; window.__fr = 0; const seen = new Map();
  (function f() { window.__fr++; WORLD.players.forEach((q, i) => { const R = rigs[i], b = R && R.glb && (R.glb.RB || R.glb.B), o = b && (b.LeftUpLeg || b.LeftLeg); if (!o) return; const good = isFinite(o.matrixWorld.elements[0]), n = seen.get(R) || 0; if (good) seen.set(R, n + 1); else if (n > 2 || seen.has(R + 'x')) window.__bad[q.ch.name] = (window.__bad[q.ch.name] || 0) + 1; else seen.set(R, n); }); requestAnimationFrame(f); })(); });
for (const s of [null, ...LIST]) {
  await page.evaluate(s => { toMenu('vMenu'); MATCH.mode = s ? 'tour' : 'free'; if (s) MATCH.school = s; show(null); newGame(); window.__bad = {}; window.__fr = 0; }, s);
  await page.waitForTimeout(4000); await page.evaluate(() => { WORLD.human.human = false; }); await page.waitForTimeout(9000);
  const r = await page.evaluate(() => ({ bad: window.__bad, fr: window.__fr })), ok = !Object.keys(r.bad).length && r.fr > 20; if (!ok) fail++;
  console.log((ok ? '✓ ' : '✗ ') + (s || '自由比賽') + `：${r.fr} 格` + (ok ? '，腿都在' : '，壞掉 ' + JSON.stringify(r.bad)));
}
await browser.close(); S.close && S.close(); process.exit(fail ? 1 : 0);
