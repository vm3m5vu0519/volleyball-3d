// 劇情編輯器：打開、選場景、改文字、檢查、存到遊戲 → 遊戲端用 #story=… 試播看到改過的台詞；寫錯會被檢查抓到；新增場景、還原
//   node tests/node/story-editor.mjs [網址，預設 http://localhost:8787/]　截圖存 out/story/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const URL0 = process.argv.find(a => a.startsWith('http')) || 'http://localhost:8787/'; fs.mkdirSync('out/story', { recursive: true });
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(URL0 + 'studio.html'); await p.waitForTimeout(2500);
await p.click('#seOpen'); await p.waitForTimeout(300); ok(await p.evaluate(() => !document.getElementById('seWrap').hidden && document.querySelectorAll('#seList button').length >= 32), '打開編輯器，左邊列出 32 段以上');
await p.click('#seList [data-id="hedi.pre"]'); ok((await p.inputValue('#seText')).includes('河堤的大砲'), '選「河堤高中・賽前」：載入內建劇本');
await p.screenshot({ path: 'out/story/editor-1.png' });
await p.fill('#seText', '@bg gym\n@show haru left\nharu: 這是測試改過的台詞。\n? 好 => t1\n? 不好 => t2\n[t1] mio: 你選了好。\n');
await p.click('#seCheck'); ok((await p.textContent('#seMsg')).includes('沒有問題'), '檢查：沒有問題');
await p.click('#seSave'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('v3d-story-custom'))['hedi.pre'].includes('測試改過')), '存到遊戲：寫進瀏覽器');
ok(await p.evaluate(() => !!document.querySelector('#seList [data-id="hedi.pre"] i')), '改過的場景有標記');
await p.fill('#seText', '@bgg gym\n@show nobody left\n'); await p.click('#seCheck'); const m = await p.textContent('#seMsg'); ok(m.includes('不認得的指令') && m.includes('沒有任何台詞'), '寫錯會被檢查抓到');
await p.fill('#seNewId', 'side.test1'); await p.click('#seNew'); ok((await p.inputValue('#seText')).includes('在這裡寫台詞') && await p.evaluate(() => !!document.querySelector('#seList [data-id="side.test1"]')), '新增場景');
await p.screenshot({ path: 'out/story/editor-2.png' });
// 遊戲端：試播改過的那一段
const g = await ctx.newPage(); g.on('pageerror', e => errs.push(e.message)); await g.goto(URL0 + '#story=hedi.pre'); await g.waitForTimeout(6000);
ok(await g.evaluate(() => !!document.getElementById('story')), '遊戲用 #story=hedi.pre 開起來會直接播');
for (let i = 0; i < 6 && !await g.evaluate(() => document.querySelectorAll('.stOpt').length); i++) { await g.keyboard.press('Space'); await g.waitForTimeout(400); }   // 按到出現選項為止
const t = await g.evaluate(() => (document.querySelector('.stTxt') || {}).textContent || ''), opts = await g.evaluate(() => document.querySelectorAll('.stOpt').length);
ok(t.includes('測試改過') && opts === 2, `遊戲播的是改過的版本（${t}，選項 ${opts} 個）`); await g.screenshot({ path: 'out/story/editor-3.png' }); await g.close();
// 還原
await p.click('#seList [data-id="hedi.pre"]'); await p.click('#seReset'); ok((await p.inputValue('#seText')).includes('河堤的大砲') && await p.evaluate(() => !JSON.parse(localStorage.getItem('v3d-story-custom'))['hedi.pre']), '還原這段：回到內建');
ok(errs.length === 0, '沒有頁面錯誤 ' + errs.slice(0, 2).join(' | ')); await b.close(); console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
