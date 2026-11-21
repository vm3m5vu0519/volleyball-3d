// 技能卡畫面截圖：一般打開、從大賽（雷霆學院）打開看推薦、一鍵帶推薦、被動滿了再點
// 用法：npm run build && node tests/node/skill-cards.mjs   （截圖存到 out/skill-cards/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'skill-cards');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForFunction(() => typeof openProfile === 'function' && document.getElementById('vMenu'), null, { timeout: 60000 });
await page.waitForTimeout(1500);
const shot = async n => { await page.locator('#trBody').screenshot({ path: path.join(OUT, n + '.png') }); };
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };

await page.evaluate(() => openProfile());
await page.waitForSelector('.loBar');
await shot('1-一般');
ok(await page.locator('.loSlot').count() === 6 && await page.locator('.loSlot.lock').count() === 2, '上面 6 格（主動 2、被動 4），還沒練的時候 2 格鎖著');
// 點被動分頁的卡片 → 放進空格／拿下來
await page.click('[data-lotab="atk"]');
const hadEmpty = await page.locator('.loSlot.empty').count() > 0;
const first = page.locator('.loCard:not(.on)').first(); const nm = (await first.locator('b').textContent()).replace(/^[◆●]\s*/, '');
await first.click();
const txt = await page.locator('.loBar').textContent();
ok(hadEmpty ? txt.includes(nm) : /滿了/.test(await page.locator('.loMsg').textContent()), hadEmpty ? `點「${nm}」卡片 → 出現在上面的格子` : '被動本來就滿了 → 點卡片出現「滿了」提示');
await shot('2-點卡片之後');
// 從大賽打開
await page.evaluate(() => { show('vTour'); openProfile({ school: 'leiting' }); });
await page.waitForSelector('.loReco');
await shot('3-大賽推薦');
await page.click('[data-reco]');
const reco = await page.locator('.loReco em').count(), got = await page.locator('.loReco em.got').count();
ok(got >= Math.min(3, reco), `一鍵帶推薦：推薦 ${reco} 個、帶上 ${got} 個`);
await shot('4-一鍵帶推薦之後');
// 被動滿了再點沒帶的
await page.click('[data-lotab="def"]');
await page.locator('.loCard:not(.on)').first().click();
const msg = await page.locator('.loMsg').textContent();
ok(/滿了/.test(msg), '被動滿了有提示：' + msg);
await page.locator('.loCard').first().hover();
await shot('5-滿了的提示與說明');
// 點格子拿下來
const n0 = await page.locator('.loSlot.empty').count();
await page.locator('.loSlot[data-sid]:not([data-sid=""])').first().click();
ok(await page.locator('.loSlot.empty').count() === n0 + 1, '點格子 → 拿下來變空格');
// 練到熟練度加總 60 級：兩格都開
await page.evaluate(() => { const pf = profCur(); for (const k in pf.lv) pf.lv[k] = 10; profSave(); openProfile(); });
ok(await page.locator('.loSlot.lock').count() === 0 && await page.locator('.loSlot').count() === 6, '熟練度加總 60 級：主動 2、被動 4 格都開了');
await page.click('[data-lotab="act"]');
const a2 = page.locator('.loCard.act:not(.on)').first(); const a2n = (await a2.locator('b').textContent()).replace(/^[◆●]\s*/, '');
await a2.click();
ok((await page.locator('.loSlot[data-slot="a2"]').textContent()).includes(a2n), '第 2 張主動卡放進第 2 格：' + a2n);
const tr = await page.evaluate(() => loTree(profLo(profCur())));
ok(tr.eq2 && tr.eq2 !== tr.eq, '上場時有第 2 張主動技能（eq2＝' + tr.eq2 + '）');
await shot('6-全部開放');
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await browser.close(); S.close && S.close();
console.log(fail ? `${fail} 項失敗` : '全部通過');
process.exit(fail ? 1 : 0);
