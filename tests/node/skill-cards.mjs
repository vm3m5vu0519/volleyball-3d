// 「我的球隊 → 我的技能卡」選卡介面的測試＋截圖（2026-12-05 重做的版面）：桌機 1280 寬、手機 390 寬
//   篩選（種類、分支複選、適合這個位置、新卡、已帶上、剋這個對手）、排序、搜尋、卡片上的標記、說明欄、
//   一步帶上／拿下、格子滿了換卡（點格子或說明欄的按鈕）、復原、一鍵帶位置推薦、從大賽進來的對手推薦、鍵盤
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
const T0 = Date.now(); let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + (process.env.TS ? '[' + ((Date.now() - T0) / 1000).toFixed(0) + 's] ' : '') + m); if (!c) fail++; };
const errs = [];

async function open(ctxOpt) {
  const ctx = await browser.newContext(ctxOpt), page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${S.port}/test.html`);
  await page.waitForFunction(() => typeof openProfile === 'function' && document.getElementById('vMenu'), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__manual = true; openProfile({ tab: 'cards' }); }); // 先停背景 3D 再開頁：視窗很高時畫一格要十幾秒，會等到逾時
  await page.waitForSelector('.loBar');
  await page.evaluate(() => { window.__manual = true; }); // 背景的 3D 畫面停掉（app/loop.js）：沒有顯示卡時每畫一格要很久，每點一下都要等好幾秒
  return { ctx, page };
}
const shotOf = (page, pre) => async n => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT, pre + n + '.png') }); };
// 卡片牆現在的樣子
const wall = page => page.evaluate(() => [...document.querySelectorAll('#loCards .loCard')].map(c => ({ id: c.dataset.sk, on: c.classList.contains('on'), act: c.classList.contains('act'), nw: !!c.querySelector('.tcNew'), name: c.querySelector('.tcNm').textContent, br: TS[c.dataset.sk].br, lv: c.querySelector('.tcLv').textContent, kind: c.querySelector('.tcTop i').textContent, why: (c.querySelector('.tcWhy') || {}).textContent || '', badge: (c.querySelector('.tcBadge') || {}).textContent || '' })));
const lo = page => page.evaluate(() => { const l = profLo(profCur()); return { act: l.act, act2: l.act2 || '', pas: l.pas.slice() }; });
// 版面檢查：沒有 undefined／NaN；卡片頂端三段字（種類、編號、分支）左右不重疊；沒有水平捲動
const layout = page => page.evaluate(() => { const bad = []; const txt = document.getElementById('pgCards').innerText; if (/undefined|NaN|\[object/.test(txt)) bad.push('文字裡有 undefined／NaN');
  for (const c of document.querySelectorAll('#loCards .loCard')) { const r = [...c.querySelectorAll('.tcTop i')].filter(i => i.getClientRects().length && getComputedStyle(i).visibility !== 'hidden')/* 收起來的不算 */.map(i => { const g = document.createRange(); g.selectNodeContents(i); return g.getBoundingClientRect(); }), cr = c.getBoundingClientRect();
    if (r.some((x, i) => i && r[i - 1].right > x.left + .5)) bad.push(c.dataset.sk + ' 頂端的字重疊');
    if (r.length && (r[0].left < cr.left - .5 || r[r.length - 1].right > cr.right + .5)) bad.push(c.dataset.sk + ' 頂端的字超出卡片');
    const nm = c.querySelector('.tcNm'); if (nm.scrollWidth > nm.clientWidth + 1) bad.push(c.dataset.sk + ' 名字放不下'); }
  const pg = document.getElementById('vTree'); if (pg.scrollWidth > pg.clientWidth + 1) bad.push('整頁可以左右捲（' + pg.scrollWidth + ' > ' + pg.clientWidth + '）');
  return bad; });
const inView = (page, sel) => page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= -1 && r.bottom <= innerHeight + 1; }, sel);

// ══ 桌機 1280 ══
{ console.log('── 桌機 1280×900 ──');
  const { ctx, page } = await open({ viewport: { width: 1280, height: 900 } }), shot = shotOf(page, 'pc-');
  const N = await page.evaluate(() => TSK.length), role = await page.evaluate(() => ROLE[prep.role].name);
  let W = await wall(page); ok(W.length === 10 && await page.isVisible('[data-loall]'), '一開始先列最推薦的 10 張，有「看全部」');
  await page.click('[data-loall]'); W = await wall(page);
  ok(await page.locator('.loSlot').count() === 6 && await page.locator('.loSlot.lock').count() === 0, '上面 6 格（主動 2、被動 4），都開著');
  ok(W.length === N && (await page.textContent('#loCnt')).includes(`${N}／${N}`), `一開始全部 ${N} 張都在（${await page.textContent('#loCnt')}）`);
  ok(W.every(c => /主動|被動/.test(c.kind) && /^Lv \d$/.test(c.lv)) && W.filter(c => c.nw).length === 10, `每張卡都有 主動／被動、分支、等級；標「新」的 ${W.filter(c => c.nw).length} 張`);
  ok(W.filter(c => c.on).length === 4 && W.filter(c => c.on).every(c => c.badge.includes('已帶')), `已帶上的 ${W.filter(c => c.on).length} 張有「✔ 已帶」`);
  const st = W.filter(c => c.why); ok(st.length >= 4 && st.slice(0, 4).every(c => c.why.includes(role)) && W.slice(0, st.length).every(c => c.why), `推薦度排序：有一句推薦理由的 ${st.length} 張排在最前面（例：${st[0].name}「${st[0].why}」、${st[st.length - 1].name}「${st[st.length - 1].why}」）`);
  let bad = await layout(page); ok(!bad.length, '版面：沒有 undefined／NaN、頂端的字不重疊、不能左右捲' + (bad.length ? '：' + bad.slice(0, 5).join('；') : ''));
  await shot('1-一開始');

  // 搜尋
  await page.keyboard.press('/'); ok(await page.evaluate(() => document.activeElement.id === 'loQ'), '按 / 跳到搜尋框');
  await page.keyboard.type('攔網'); W = await wall(page);
  ok(W.length > 0 && W.length < N && await page.evaluate(() => document.activeElement.id === 'loQ' && document.activeElement.value === '攔網'), `搜尋「攔網」剩 ${W.length} 張（${W.slice(0, 6).map(c => c.name).join('、')}…），輸入框沒有被重畫打斷`);
  await shot('2-搜尋攔網');
  await page.fill('#loQ', '能量'); W = await wall(page); ok(W.some(c => c.id === 'cheer') && W.some(c => c.id === 'd_charge') && W.some(c => c.id === 'timeout'), `搜尋「能量」找得到說明裡提到的卡：${W.map(c => c.name).join('、')}`);
  await page.fill('#loQ', 'zzz'); ok(await page.locator('.loNone').count() === 1 && await page.locator('#loCards .loCard').count() === 0, '找不到時顯示「沒有符合的卡」和清除篩選');
  await page.click('.loNone [data-loclr]'); ok((await wall(page)).length === N && await page.inputValue('#loQ') === '', '清除篩選 → 回到全部');
  // 種類、分支（複選）
  await page.click('[data-lotab=act]'); W = await wall(page); ok(W.length > 0 && W.every(c => c.act), `只看主動：${W.length} 張`);
  await page.click('[data-lotab=pas]'); W = await wall(page); ok(W.length > 0 && W.every(c => !c.act), `切到被動：${W.length} 張`);
  await page.click('[data-lotab=pas]'); await page.click('[data-lotab=blk]'); const nb = (await wall(page)).length; await page.click('[data-lotab=def]'); W = await wall(page);
  ok(nb > 0 && W.length > nb && W.every(c => c.br === 'blk' || c.br === 'def'), `分支複選：攔網 ${nb} 張，再加防守 ${W.length} 張`);
  await shot('3-分支複選');
  await page.click('.loCnt [data-loclr]');
  // 快速篩選
  await page.click('[data-lof=fit]'); W = await wall(page); const fitN = W.length, fitOk = await page.evaluate(() => [...document.querySelectorAll('#loCards .loCard')].every(c => cardFits(TS[c.dataset.sk], prep.role)));
  ok(fitN > 0 && fitN < N && fitOk, `★ 適合${role}：${fitN} 張，全部是適合這個位置的`);
  await page.click('[data-lof=nw]'); W = await wall(page); ok(W.length > 0 && W.every(c => c.nw), `再加「新卡」：${W.length} 張（${W.map(c => c.name).join('、')}）`);
  await shot('4-適合這個位置的新卡');
  await page.click('[data-lof=fit]'); ok((await wall(page)).length === 10, '只看新卡：10 張');
  await page.click('.loCnt [data-loclr]'); await page.click('[data-lof=eqd]'); W = await wall(page); ok(W.length === 4 && W.every(c => c.on), '已帶上：4 張'); await page.click('[data-lof=eqd]');
  // 排序
  await page.selectOption('#loSort', 'name'); W = await wall(page); const sorted = await page.evaluate(() => { const n = [...document.querySelectorAll('#loCards .tcNm')].map(e => e.textContent); return n.every((x, i) => !i || n[i - 1].localeCompare(x, 'zh-Hant') <= 0); });
  ok(sorted && W.length === N, `照名稱排序（前三張：${W.slice(0, 3).map(c => c.name).join('、')}）`);
  await page.evaluate(() => { const pf = profCur(); pf.cards = { kill: 30, d_dive: 13, softblk: 5 }; profSave(); }); await page.selectOption('#loSort', 'lv'); W = await wall(page);
  ok(W[0].id === 'kill' && W[1].id === 'd_dive' && W[2].id === 'softblk' && W[0].lv === 'Lv 4', `照熟練度等級排序：${W.slice(0, 3).map(c => c.name + ' ' + c.lv).join('、')}`);
  await page.selectOption('#loSort', 'reco');

  // 說明欄：滑鼠指著就有完整說明，而且就在畫面上
  await page.hover('[data-sk=softblk]'); const info = await page.textContent('#trInfo');
  ok(info.includes('軟手攔網') && info.includes('不會被打手出界') && info.includes('帶上場') && await inView(page, '#trInfo'), '滑鼠指著卡片：旁邊的說明欄出現完整說明和「帶上場」，不用捲');
  await shot('5-滑鼠指著看說明');
  // 一步帶上／拿下
  const l0 = await lo(page); await page.click('[data-sk=d_dive]'); let l1 = await lo(page);
  ok(l1.pas.length === l0.pas.length + 1 && l1.pas.includes('d_dive') && (await page.textContent('.loBar')).includes('飛撲') && await page.locator('[data-sk=d_dive].on').count() === 1, '點「飛撲」一下 → 帶上（格子裡出現、卡片變成已帶）');
  await page.click('[data-sk=d_dive]'); ok(!(await lo(page)).pas.includes('d_dive'), '再點一下 → 拿下');
  await page.click('[data-sk=d_dive]'); await shot('6-被動帶滿');
  // 滿了：不報錯，問要換掉哪一張
  l1 = await lo(page); await page.click('[data-sk=p_streak]');
  ok(await page.locator('.loSlot.swap').count() === 4 && await page.locator('#trInfo [data-loswap]').count() === 4 && !(await lo(page)).pas.includes('p_streak') && /換/.test(await page.textContent('.loMsg')), '被動滿了再點「連莊」：4 個被動格亮起來、說明欄列出 4 個「換掉…」，提示：' + await page.textContent('.loMsg'));
  ok(await inView(page, '#trInfo [data-loswap]'), '換掉哪一張的按鈕就在畫面上');
  await shot('7-滿了選要換掉哪一張');
  await page.click('.loSlot.swap[data-slot="1"]'); let l2 = await lo(page);
  ok(l2.pas[1] === 'p_streak' && l2.pas.length === 4 && !l2.pas.includes(l1.pas[1]) && await page.locator('[data-undo]').count() === 1, `點亮起來的第 2 格 → 「${await page.evaluate(id => TS[id].name, l1.pas[1])}」換成「連莊」，出現「復原」`);
  await page.click('[data-undo]'); ok(JSON.stringify(await lo(page)) === JSON.stringify(l1), '按復原 → 換回來');
  await page.click('[data-sk=b_venge]'); await page.click(`#trInfo [data-loswap="${l1.pas[3]}"]`); l2 = await lo(page);
  ok(l2.pas[3] === 'b_venge' && l2.pas.length === 4, '從說明欄按「換掉…」也可以');
  // 主動卡
  await page.click('[data-sk=pipe]'); l2 = await lo(page); ok(l2.act2 === 'pipe', '主動第 2 格空著：點「後排強襲」直接放進去');
  await page.click('[data-sk=softblk]'); ok(await page.locator('.loSlot.swap').count() === 2 && await page.locator('#trInfo [data-loswap]').count() === 2, '主動兩格都滿了再點「軟手攔網」：2 個主動格亮起來');
  await page.click(`#trInfo [data-loswap="${l2.act}"]`); let l3 = await lo(page); ok(l3.act === 'softblk' && l3.act2 === 'pipe', '換掉第 1 張主動卡');
  await page.click('.loSlot[data-slot=a]'); l3 = await lo(page); ok(l3.act === 'pipe' && !l3.act2, '點第 1 格拿下 → 第 2 張補到第 1 格');
  await page.click('.loSlot[data-slot=a]'); ok((await lo(page)).act === 'pipe' && /至少/.test(await page.textContent('.loMsg')), '只剩 1 張主動卡時拿不下來，有說明：' + await page.textContent('.loMsg'));
  const tr = await page.evaluate(() => { const L = loTree(profLo(profCur())); return { eq: L.eq, keys: Object.keys(L.tree) }; });
  ok(tr.eq === 'pipe' && tr.keys.includes('b_venge'), `上場用的技能：主動 ${tr.eq}，一共 ${tr.keys.join('、')}`);
  // 鍵盤
  await page.focus('[data-sk=gamble]'); ok((await page.textContent('#trInfo')).includes('搏命重扣'), '鍵盤焦點停在卡片上：說明欄跟著換');
  await page.keyboard.press('Enter'); ok((await lo(page)).act2 === 'gamble' && await page.evaluate(() => document.activeElement && document.activeElement.dataset.sk === 'gamble'), '按 Enter 帶上，焦點還留在同一張卡');
  await page.keyboard.press('Escape'); ok(await page.locator('.loCard.sel').count() === 0, '按 Esc 取消選中');
  // 一鍵帶位置推薦
  await page.click('[data-rolereco]'); const want = await page.evaluate(() => roleLoadout(prep.role, slotsOf(profCur()))); l3 = await lo(page);
  ok(l3.act === want.act && l3.act2 === (want.act2 || '') && JSON.stringify(l3.pas) === JSON.stringify(want.pas) && l3.pas.length === 4, `一鍵帶「${role}」推薦：主動 ${await page.evaluate(l => [l.act, l.act2].filter(Boolean).map(i => TS[i].name).join('、'), l3)}；被動 ${await page.evaluate(l => l.pas.map(i => TS[i].name).join('、'), l3)}`);
  await shot('8-一鍵帶位置推薦');
  await page.click('[data-undo]'); ok((await lo(page)).act2 === 'gamble', '復原 → 回到剛剛自己配的');

  // 從大賽（雷霆學院）打開
  await page.evaluate(() => { show('vTour'); openProfile({ school: 'leiting' }); }); await page.waitForSelector('.loReco');
  W = await wall(page); const rc = W.filter(c => c.badge.includes('剋對手') || c.why.includes('對手王牌')), reco = await page.locator('.loReco em').count();
  ok(reco > 0 && rc.length === reco && W.slice(0, reco).every(c => c.why.includes('對手王牌')), `從大賽進來：推薦 ${reco} 張排在最前面，每張寫了理由（${rc.slice(0, 3).map(c => c.name + '「' + c.why + '」').join('、')}）`);
  await shot('9-大賽對手推薦');
  await page.click('[data-lof=opp]'); ok((await wall(page)).length === reco, `「剋這個對手」篩選：只剩 ${reco} 張`);
  await page.click('[data-reco]'); const got = await page.locator('.loReco em.got').count();
  ok(got >= Math.min(3, reco) && await page.locator('[data-undo]').count() === 1, `一鍵帶推薦：推薦 ${reco} 張、帶上 ${got} 張，可以復原`);
  await shot('10-一鍵帶對手推薦之後');
  bad = await layout(page); ok(!bad.length, '版面（操作完之後）沒問題' + (bad.length ? '：' + bad.slice(0, 5).join('；') : ''));
  await ctx.close(); }

// ══ 手機 390 ══
{ console.log('── 手機 390×844（觸控）──');
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), shot = shotOf(page, 'm-');
  let bad = await layout(page); ok(!bad.length, '版面：沒有 undefined／NaN、頂端的字不重疊（含 XLVIII 這種長編號）、不能左右捲' + (bad.length ? '：' + bad.slice(0, 6).join('；') : ''));
  const small = await page.evaluate(() => [...document.querySelectorAll('#pgCards .loChip,#pgCards .loTab,#pgCards .loSlot,#pgCards .loBarB .tb,#loQ,#loSort')].filter(e => e.getBoundingClientRect().height < 32).map(e => e.textContent.trim().slice(0, 8)));
  ok(!small.length, '按鈕、輸入框高度都有 32 以上（手指點得到）' + (small.length ? '：太小的 ' + small.join('、') : ''));
  await shot('1-一開始');
  await page.locator('.loTools').scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('.loTools').scrollIntoView({ block: 'start' })); await shot('2-工具列和卡片');
  await page.tap('[data-lof=nw]'); ok(await page.locator('#loCards .loCard').count() === 10, '點「新卡」：10 張'); await shot('3-新卡');
  // 點卡片：帶上，說明貼在畫面下緣
  await page.tap('[data-sk=d_charge]'); let l = await lo(page);
  ok(l.pas.includes('d_charge') && await inView(page, '#trInfo') && (await page.textContent('#trInfo')).includes('越救越勇') && await page.locator('#trInfo [data-loeq=d_charge]').count() === 1, '點「越救越勇」：一步帶上，完整說明貼在畫面下緣（有「拿下來」）');
  await shot('4-點卡片之後的說明');
  await page.tap('[data-sk=b_venge]'); ok(await page.locator('#trInfo [data-loswap]').count() === 4 && await inView(page, '#trInfo'), '被動滿了點「還以顏色」：下緣列出 4 個「換掉…」');
  await shot('5-滿了選要換掉哪一張');
  const old = l.pas[0]; await page.tap(`#trInfo [data-loswap="${old}"]`); l = await lo(page); ok(l.pas[0] === 'b_venge' && !l.pas.includes(old), '點「換掉…」→ 換好了');
  await page.tap('#trInfo [data-loclose]'); ok(await page.evaluate(() => document.getElementById('trInfo').classList.contains('none')), '按 × 把說明收起來');
  await page.tap('.loCnt [data-loclr]'); await page.fill('#loQ', '發球'); const n = await page.locator('#loCards .loCard').count(); ok(n > 0 && n < 49, `搜尋「發球」：${n} 張`); await shot('6-搜尋發球');
  await page.fill('#loQ', ''); await page.evaluate(() => { show('vTour'); openProfile({ school: 'leiting' }); }); await page.waitForSelector('.loReco'); await shot('7-大賽對手推薦');
  await page.evaluate(() => document.querySelector('.loTools').scrollIntoView({ block: 'start' })); await shot('8-大賽推薦的卡排最前面');
  bad = await layout(page); ok(!bad.length, '版面（操作完之後）沒問題' + (bad.length ? '：' + bad.slice(0, 6).join('；') : ''));
  await ctx.close(); }

// 整面卡片牆各拍一張（視窗拉很高；放最後、各開一個分頁：視窗一變大，背景的 3D 畫面跟著變大，之後每一步都會變很慢）
for (const [pre, o] of [['pc-', { viewport: { width: 1280, height: 4300 } }], ['m-', { viewport: { width: 390, height: 9000 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]]) {
  const { ctx, page } = await open(o); await page.waitForTimeout(300); await page.locator('#pgCards').screenshot({ path: path.join(OUT, pre + '0-整面卡片牆.png') }); await ctx.close(); }
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + [...new Set(errs)].join(' / ') : ''));
await browser.close(); S.close && S.close();
console.log(fail ? `${fail} 項失敗` : '全部通過');
process.exit(fail ? 1 : 0);
