// 技能特效截圖：真的顯示卡跑 AI 比賽，玩家角色輪流換成每種主動技能、發動，拍「發動那一刻」和「用掉那一刻」
// 240 招主動太多：每種「時機＋用法」（下一次扣球、到這一球結束的攔網⋯）各挑第一招；參數寫角色（例如 oh1）就拍那位角色的 20 招
// 用法：伺服器開在 8787（npm run stage 後 out/play 裡 node server.js），再 node tests/node/skill-fx-shots.mjs [角色，全部種類寫 all] [從第幾個] [幾個]   → out/skill-fx/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const OUT = 'out/skill-fx'; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { localStorage.setItem('fb-set', JSON.stringify({ gfx: 2, cutin: 1, pace: 1 })); } catch (e) {} });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded' });
for (let k = 0; k < 25; k++) { await p.waitForTimeout(1000); if (k > 4 && await p.evaluate(`typeof SKINS==='object'&&Object.values(SKINS).filter(s=>s.remote).length===0`)) break; }
await p.click('#mStart'); await p.waitForTimeout(600); await p.click('#pGo'); await p.waitForTimeout(2500);
await p.evaluate(() => { human.human = false; });
const ids = await p.evaluate(ch => { const seen = new Set(); return TSK.filter(s => { if (!s.act) return false; if (ch) return s.ch === ch; const k = s.a + '|' + Object.keys(s.ev || {}); return !seen.has(k) && seen.add(k); }).map(s => s.id); }, process.argv[2] === 'all' ? '' : process.argv[2] || '');
const from = +process.argv[3] || 0, todo = ids.slice(from, from + (+process.argv[4] || ids.length)); console.log(`共 ${ids.length} 招，這次拍 ${todo.length} 招`);
for (const id of todo) {
  // 等到在打球（不是得分後的空檔）再發動
  for (let i = 0; i < 40 && await p.evaluate(() => state !== 'play' && state !== 'serve'); i++) await p.waitForTimeout(250);
  await p.evaluate(id => { const s = TS[id]; human.skOn = null; human.skS = {}; human.tree = { [id]: 1 }; human.eq = id; human.sk = 300; if (s.a === 3) s.if = null; /* 馬上生效的招：條件不成立不會發動，拍照時拿掉 */ skActivate(human); }, id);
  await p.waitForTimeout(180); await p.screenshot({ path: `${OUT}/${id}-1發動.png` });
  // 等它被用掉（持續型的就等 1.5 秒拍持續效果）
  const a = await p.evaluate(id => TS[id].a, id);   // 1 留到用掉、2 到這一球結束、3 馬上生效
  if (a === 3) { /* 沒有「用掉」這一刻 */ }
  else if (a === 2) { await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${id}-2持續中.png` }); }
  else { let used = false; for (let i = 0; i < 120; i++) { await p.waitForTimeout(100); if (await p.evaluate(() => !human.skOn)) { used = true; break; } }
    if (used) { await p.waitForTimeout(120); await p.screenshot({ path: `${OUT}/${id}-2用掉.png` }); } else console.log(`${id}：12 秒內沒有用掉（這段時間玩家沒碰到對應的球）`); }
  await p.evaluate(() => { human.skOn = null; human.skS = {}; human.skT = 0; });
}
console.log('截圖：', fs.readdirSync(OUT).join(' '));
console.log(errs.length ? '頁面錯誤：' + errs.join(' / ') : '沒有頁面錯誤');
await b.close();
