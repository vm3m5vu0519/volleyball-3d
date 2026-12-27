// 「我的球隊 → 我的技能卡」選卡介面的測試＋截圖（2026-12-05 重做的版面）：桌機 1280 寬、手機 390 寬
//   只列目前角色的 49 招、三套組合、篩選（種類、分支複選、推薦、已帶上、剋這個對手）、排序、搜尋、卡片上的標記、說明欄、
//   滑鼠點一下帶上（點已帶的只看說明）、手指點卡只看說明、拿下、格子滿了換卡（點格子或說明欄那一行）、復原、換角色、從大賽進來的對手推薦、鍵盤
// 用法：npm run build && node tests/node/skill-cards.mjs [pc｜m｜wall]   （截圖存到 out/skill-cards/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'out', 'skill-cards');
const ONLY = process.argv[2] || '';   // pc 桌機、m 手機、wall 整面卡片牆；不寫＝全部
if (!ONLY) fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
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

// 測試要用的卡全部從資料挑（這位角色自己的 49 招）：不寫死名稱，改招不用改測試
const data = page => page.evaluate(() => { const ch = profCh(profCur()), l = profLo(profCur()), on = [l.act, l.act2, ...l.pas], f = s => ({ id: s.id, name: s.name, br: s.br }), K = kitsOf(ch).map(k => ({ name: k.name, act: k.lo.act, act2: k.lo.act2 || '', pas: k.lo.pas.slice() }));
  return { ch, name: findChar(ch).name, n: SKC[ch].length, act: SKC[ch].filter(s => s.act && !on.includes(s.id)).map(f), pas: SKC[ch].filter(s => !s.act && !on.includes(s.id)).map(f), kits: K, fit: SKC[ch].filter(cardFits).length }; });
const same = (l, k) => l.act === k.act && l.act2 === k.act2 && JSON.stringify(l.pas) === JSON.stringify(k.pas), C = id => '#loCards [data-sk="' + id + '"]', nameOf = (page, id) => page.evaluate(id => TS[id].name, id);

// ══ 桌機 1280 ══
if (!ONLY || ONLY === 'pc') { console.log('── 桌機 1280×900 ──');
  const { ctx, page } = await open({ viewport: { width: 1280, height: 900 } }), shot = shotOf(page, 'pc-');
  const D = await data(page), N = D.n, [P1, P2, P3] = D.pas, [A1, A2, A3] = D.act;
  let W = await wall(page); ok(W.length === 10 && await page.isVisible('[data-loall]'), '一開始先列最推薦的 10 張，有「看全部」');
  await page.click('[data-loall]'); W = await wall(page);
  ok(N === 49 && W.length === N && W.every(c => c.id.startsWith(D.ch + '-')) && (await page.textContent('.loWho')).includes(D.name) && (await page.textContent('#loCnt')).includes(N + '／' + N), '只列目前角色「' + D.name + '」自己的 ' + W.length + ' 招（' + await page.textContent('#loCnt') + '）');
  ok(!W.some(c => c.nw) && await page.locator('[data-lof=nw]').count() === 0, '沒有「新卡」標記和篩選');
  ok(await page.locator('.loSlot').count() === 6 && await page.locator('.loSlot.lock').count() === 0, '上面 6 格（主動 2、被動 4），都開著');
  ok(W.every(c => /主動|被動/.test(c.kind) && /^Lv \d$/.test(c.lv)) && W.filter(c => c.act).length === 20, '每張卡都有 主動／被動、分支、等級；主動 20 張');
  ok(W.filter(c => c.on).length === 6 && W.filter(c => c.on).every(c => c.badge.includes('已帶')) && same(await lo(page), D.kits[0]), '新角色帶的是自己的預設組合「' + D.kits[0].name + '」，6 張都有「✔ 已帶」');
  { const k = [D.kits[0].act, D.kits[0].act2, ...D.kits[0].pas]; ok(W.slice(0, 6).every(c => k.includes(c.id) && c.why.includes(D.kits[0].name)) && W.slice(0, D.fit).every(c => c.why) && !W.slice(D.fit).some(c => c.why), '推薦度排序：預設組合的 6 張最前面，三套組合用到的 ' + D.fit + ' 張都有理由（例：' + W[0].name + '「' + W[0].why + '」）'); }
  let bad = await layout(page); ok(!bad.length, '版面：沒有 undefined／NaN、頂端的字不重疊、不能左右捲' + (bad.length ? '：' + bad.slice(0, 5).join('；') : ''));
  await shot('1-一開始');

  // 三套組合
  ok(await page.locator('.kit').count() === 3 && await page.getAttribute('.kit[data-kit="0"]', 'aria-pressed') === 'true', '三套組合：' + D.kits.map(k => k.name).join('、') + '；第 1 套是現在帶的');
  for (const i of [1, 2]) { await page.click('.kit[data-kit="' + i + '"]'); ok(same(await lo(page), D.kits[i]) && await page.getAttribute('.kit[data-kit="' + i + '"]', 'aria-pressed') === 'true' && await page.locator('.loHd [data-undo]').count() === 1, '點「' + D.kits[i].name + '」→ 整套換上，可以復原'); }
  await shot('2-換一套組合'); await page.click('.loHd [data-undo]'); ok(same(await lo(page), D.kits[1]), '復原 → 回到上一套'); await page.click('[data-rolereco]'); ok(same(await lo(page), D.kits[0]), '「用預設組合」→ 換回第 1 套');

  // 搜尋：結果跟資料算的一樣
  await page.keyboard.press('/'); ok(await page.evaluate(() => document.activeElement.id === 'loQ'), '按 / 跳到搜尋框');
  await page.keyboard.type('攔網'); W = await wall(page); const want = q => page.evaluate(q => SKC[profCh(profCur())].filter(s => cardText(s).includes(q)).map(s => s.id).sort().join(), q);
  ok(W.length > 0 && W.length < N && W.map(c => c.id).sort().join() === await want('攔網') && await page.evaluate(() => document.activeElement.id === 'loQ' && document.activeElement.value === '攔網'), '搜尋「攔網」剩 ' + W.length + ' 張，輸入框沒有被重畫打斷');
  await shot('3-搜尋攔網');
  await page.fill('#loQ', '能量'); W = await wall(page); ok(W.length > 0 && W.map(c => c.id).sort().join() === await want('能量'), '搜尋「能量」找得到說明裡提到的 ' + W.length + ' 張');
  await page.fill('#loQ', P1.name); W = await wall(page); ok(W[0].id === P1.id, '搜尋名稱「' + P1.name + '」：排第一張');
  await page.fill('#loQ', 'zzz'); ok(await page.locator('.loNone').count() === 1 && await page.locator('#loCards .loCard').count() === 0, '找不到時顯示「沒有符合的卡」和清除篩選');
  await page.click('.loNone [data-loclr]'); ok((await wall(page)).length === N && await page.inputValue('#loQ') === '', '清除篩選 → 回到全部');
  // 種類、分支（複選）
  await page.click('[data-lotab=act]'); W = await wall(page); ok(W.length === 20 && W.every(c => c.act), '只看主動：' + W.length + ' 張');
  await page.click('[data-lotab=pas]'); W = await wall(page); ok(W.length === 29 && W.every(c => !c.act), '切到被動：' + W.length + ' 張');
  await page.click('[data-lotab=pas]'); await page.click('[data-lotab=blk]'); const nb = (await wall(page)).length; await page.click('[data-lotab=def]'); W = await wall(page);
  ok(nb > 0 && W.length > nb && W.every(c => c.br === 'blk' || c.br === 'def'), '分支複選：攔網 ' + nb + ' 張，再加防守 ' + W.length + ' 張');
  await shot('4-分支複選'); await page.click('.loCnt [data-loclr]');
  await page.click('[data-lof=fit]'); W = await wall(page); ok(W.length === D.fit && W.every(c => c.why), '★ 推薦：三套組合用到的 ' + W.length + ' 張'); await page.click('[data-lof=fit]');
  await page.click('[data-lof=eqd]'); W = await wall(page); ok(W.length === 6 && W.every(c => c.on), '已帶上：6 張'); await page.click('[data-lof=eqd]');
  // 排序
  await page.selectOption('#loSort', 'name'); W = await wall(page); ok(W.length === N && await page.evaluate(() => { const n = [...document.querySelectorAll('#loCards .tcNm')].map(e => e.textContent); return n.every((x, i) => !i || n[i - 1].localeCompare(x, 'zh-Hant') <= 0); }), '照名稱排序（前三張：' + W.slice(0, 3).map(c => c.name).join('、') + '）');
  await page.selectOption('#loSort', 'no'); W = await wall(page); ok(W.every((c, i) => c.id === D.ch + '-' + (i + 1)), '照編號排序：第 1 招到第 49 招');
  await page.evaluate(L => { profCur().cards = { [L[0]]: 30, [L[1]]: 13, [L[2]]: 5 }; profSave(); }, [P1.id, P2.id, A1.id]); await page.selectOption('#loSort', 'lv'); W = await wall(page);
  ok(W[0].id === P1.id && W[1].id === P2.id && W[2].id === A1.id && W[0].lv > W[1].lv && W[1].lv > W[2].lv, '照熟練度等級排序：' + W.slice(0, 3).map(c => c.name + ' ' + c.lv).join('、'));
  await page.selectOption('#loSort', 'reco');

  // 說明欄：滑鼠指著就有完整說明，而且就在畫面上
  await page.hover(C(A1.id)); const info = await page.textContent('#trInfo');
  ok(info.includes(A1.name) && (await page.textContent('#trInfo .tiE')).length > 8 && !/undefined|NaN/.test(info) && await inView(page, '#trInfo'), '滑鼠指著「' + A1.name + '」：旁邊的說明欄出現完整說明，不用捲（' + (await page.textContent('#trInfo .tiE')).slice(0, 40) + '…）');
  await shot('5-滑鼠指著看說明');
  // 一步帶上／拿下
  const l0 = await lo(page), old = l0.pas[0]; await page.click(C(old)); ok(JSON.stringify(await lo(page)) === JSON.stringify(l0), '點已經帶的卡：只看說明，不會直接拿下'); await page.click('#trInfo [data-loeq="' + old + '"]'); ok((await lo(page)).pas.length === 3, '說明欄按「拿下來」'); await page.click('.loHd [data-undo]'); ok(JSON.stringify(await lo(page)) === JSON.stringify(l0), '拿下也可以復原'); await page.click('.loSlot .loX[data-rm="' + old + '"]'); let l1 = await lo(page); ok(l1.pas.length === 3 && !l1.pas.includes(old), '格子右上角的 ×：「' + await nameOf(page, old) + '」→ 拿下');
  await page.click(C(P1.id)); l1 = await lo(page); ok(l1.pas.length === 4 && l1.pas.includes(P1.id) && (await page.textContent('.loBar')).includes(P1.name) && await page.locator(C(P1.id) + '.on').count() === 1, '點「' + P1.name + '」一下 → 帶上（格子裡出現、卡片變成已帶）');
  // 滿了：不報錯，問要換掉哪一張
  await page.click(C(P2.id));
  ok(await page.locator('.loSlot.swap').count() === 4 && await page.locator('#trInfo [data-loswap]').count() === 4 && !(await lo(page)).pas.includes(P2.id) && /換掉/.test(await page.textContent('#trInfo')) && await page.locator('#trInfo .swR small').evaluateAll(L => L.every(e => e.textContent.length > 3)), '被動滿了再點「' + P2.name + '」：4 個被動格亮起來、說明欄一張一行（名字＋效果）列出 4 張');
  ok(await inView(page, '#trInfo [data-loswap]'), '換掉哪一張的按鈕就在畫面上'); await shot('6-滿了選要換掉哪一張');
  await page.click('.loSlot.swap[data-slot="1"]'); let l2 = await lo(page);
  ok(l2.pas[1] === P2.id && l2.pas.length === 4 && !l2.pas.includes(l1.pas[1]) && await page.locator('.loHd [data-undo]').count() === 1, '點亮起來的第 2 格 → 「' + await nameOf(page, l1.pas[1]) + '」換成「' + P2.name + '」，出現「復原」');
  await page.click('.loHd [data-undo]'); ok(JSON.stringify(await lo(page)) === JSON.stringify(l1), '按復原 → 換回來');
  await page.click(C(P3.id)); await page.click('#trInfo [data-loswap="' + l1.pas[3] + '"]'); l2 = await lo(page); ok(l2.pas[3] === P3.id && l2.pas.length === 4, '從說明欄按那一行也可以');
  // 主動卡
  await page.click('.loSlot[data-slot=a2] .loX'); ok(!(await lo(page)).act2, '主動第 2 格的 × → 拿下'); await page.click(C(A1.id)); l2 = await lo(page); ok(l2.act2 === A1.id, '主動第 2 格空著：點「' + A1.name + '」直接放進去');
  await page.click(C(A2.id)); ok(await page.locator('.loSlot.swap').count() === 2 && await page.locator('#trInfo [data-loswap]').count() === 2, '主動兩格都滿了再點「' + A2.name + '」：2 個主動格亮起來');
  await page.click('#trInfo [data-loswap="' + l2.act + '"]'); let l3 = await lo(page); ok(l3.act === A2.id && l3.act2 === A1.id, '換掉第 1 張主動卡');
  await page.click('.loSlot[data-slot=a] .loX'); l3 = await lo(page); ok(l3.act === A1.id && !l3.act2, '第 1 格的 × 拿下 → 第 2 張補到第 1 格');
  await page.click('.loSlot[data-slot=a]'); ok((await lo(page)).act === A1.id && await page.locator('.loSlot[data-slot=a] .loX').count() === 0 && /至少/.test(await page.textContent('#trInfo .tiNote')), '只剩 1 張主動卡時拿不下來，有說明：' + await page.textContent('#trInfo .tiNote'));
  const tr = await page.evaluate(() => { const L = loTree(profLo(profCur())); return { eq: L.eq, keys: Object.keys(L.tree) }; }); ok(tr.eq === A1.id && tr.keys.includes(P3.id) && tr.keys.length === 5, '上場用的技能：主動 ' + tr.eq + '，一共 ' + tr.keys.join('、'));
  // 鍵盤
  if (await page.locator('.loCnt [data-loclr]').isVisible()) await page.click('.loCnt [data-loclr]');
  await page.focus(C(A3.id)); ok((await page.textContent('#trInfo')).includes(A3.name), '鍵盤焦點停在卡片上：說明欄跟著換');
  await page.keyboard.press('Enter'); ok((await lo(page)).act2 === A3.id && await page.evaluate(id => document.activeElement && document.activeElement.dataset.sk === id, A3.id), '按 Enter 帶上，焦點還留在同一張卡');
  await page.keyboard.press('Escape'); ok(await page.locator('.loCard.sel').count() === 0, '按 Esc 取消選中'); const mine = await lo(page);

  // 換角色：技能跟著換，換回來還記得
  const O = await page.evaluate(ch => Object.keys(SKC).find(k => k !== ch), D.ch); await page.click('.loWho [data-pg=look]'); await page.click('[data-look="' + O + '"]'); await page.click('#trTabs [data-pg=cards]'); W = await wall(page);
  ok(W.length && W.every(c => c.id.startsWith(O + '-')) && same(await lo(page), (await data(page)).kits[0]), '換成別的角色（' + O + '）：只列他的招，帶他的預設組合'); await shot('7-換角色');
  await page.click('.loWho [data-pg=look]'); await page.click('[data-look="' + D.ch + '"]'); await page.click('#trTabs [data-pg=cards]'); ok(JSON.stringify(await lo(page)) === JSON.stringify(mine), '換回原本的角色：剛剛自己配的還在');

  // 從大賽（雷霆學院）打開
  await page.evaluate(() => { show('vTour'); openProfile({ school: 'leiting' }); }); await page.waitForSelector('.loReco');
  W = await wall(page); const reco = await page.locator('.loReco em').count();
  ok(reco > 0 && W.slice(0, reco).every(c => c.why.includes('對手王牌')) && !W.slice(reco).some(c => c.why.includes('對手王牌')), '從大賽進來：推薦 ' + reco + ' 張排在最前面，每張寫了理由（' + W.slice(0, 3).map(c => c.name + '「' + c.why + '」').join('、') + '）'); await shot('8-大賽對手推薦');
  await page.click('[data-lof=opp]'); ok((await wall(page)).length === reco, '「剋這個對手」篩選：只剩 ' + reco + ' 張');
  await page.click('[data-reco]'); const got = await page.locator('.loReco em.got').count(); ok(got >= Math.min(3, reco) && await page.locator('.loHd [data-undo]').count() === 1, '一鍵帶推薦：推薦 ' + reco + ' 張、帶上 ' + got + ' 張，可以復原'); await shot('9-一鍵帶對手推薦之後');
  bad = await layout(page); ok(!bad.length, '版面（操作完之後）沒問題' + (bad.length ? '：' + bad.slice(0, 5).join('；') : ''));
  await ctx.close(); }

// ══ 手機 390 ══
if (!ONLY || ONLY === 'm') { console.log('── 手機 390×844（觸控）──');
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), shot = shotOf(page, 'm-'), D = await data(page), [P1] = D.pas;
  await page.tap('[data-loall]'); let bad = await layout(page); ok(!bad.length, '版面：沒有 undefined／NaN、頂端的字不重疊、不能左右捲' + (bad.length ? '：' + bad.slice(0, 6).join('；') : ''));
  const small = await page.evaluate(() => [...document.querySelectorAll('#pgCards .loChip,#pgCards .loTab,#pgCards .loSlot,#pgCards .loBarB .tb,#pgCards .kit,#loQ,#loSort')].filter(e => e.getBoundingClientRect().height < 40).map(e => e.textContent.trim().slice(0, 8)));
  ok(!small.length, '按鈕、輸入框高度都有 40 以上（手指點得到）' + (small.length ? '：太小的 ' + small.join('、') : '')); await shot('1-一開始');
  await page.tap('.kit[data-kit="1"]'); ok(same(await lo(page), D.kits[1]), '點第 2 套組合「' + D.kits[1].name + '」→ 整套換上'); await page.tap('.kit[data-kit="0"]');
  await page.evaluate(() => document.querySelector('.loTools').scrollIntoView({ block: 'start' })); await shot('2-工具列和卡片');
  await page.tap('[data-lof=fit]'); ok(await page.locator('#loCards .loCard').count() === D.fit, '點「★ 推薦」：' + D.fit + ' 張'); await page.tap('.loCnt [data-loclr]'); await page.tap('[data-lotab=pas]');
  // 點卡片：說明貼在畫面下緣
  let l = await lo(page); const old = l.pas[0], at = v => page.evaluate(([q, v]) => document.querySelector(q).scrollIntoView({ block: v }), [C(P1.id), v]);
  //   卡片在畫面下半部時：說明欄會從手指底下冒出來，同一下不能順便按到「換掉…」
  await at('end'); await page.tap(C(P1.id)); await page.waitForTimeout(300); ok(JSON.stringify(await lo(page)) === JSON.stringify(l), '被動滿了，點畫面下半部的卡：只問要換哪一張，不能同一下就換掉（現在 ' + (await lo(page)).pas.join('、') + '，原本 ' + l.pas.join('、') + '）');
  await page.evaluate(o => { profCur().sets[profCur().set] = o; profSave(); }, l); if (await page.locator('#trInfo [data-loclose]').first().isVisible()) await page.tap('#trInfo [data-loclose]');
  await at('start'); await page.tap(C(P1.id)); ok(await page.locator('#trInfo [data-loswap]').count() === 4 && await inView(page, '#trInfo') && (await page.textContent('#trInfo')).includes(P1.name), '被動滿了點「' + P1.name + '」：完整說明貼在畫面下緣，列出 4 個「換掉…」'); await shot('3-滿了選要換掉哪一張');
  await page.tap('#trInfo [data-loswap="' + old + '"]'); l = await lo(page); ok(l.pas[0] === P1.id && !l.pas.includes(old), '點「換掉…」→ 換好了');
  const has = async () => (await lo(page)).pas.includes(P1.id), tapB = async q => { await page.waitForTimeout(400); /* 說明欄剛出來的 0.35 秒不收點擊 */ await page.tap(q); };
  await at('start'); await page.tap(C(P1.id)); ok(await has(), '點已經帶的卡 → 只看說明，不會拿下'); await tapB('#trInfo [data-loeq="' + P1.id + '"]'); ok(!await has(), '說明欄按「拿下來」→ 拿下'); await tapB('.loMsg [data-undo]'); ok(await has(), '拿下也可以復原');
  await at('start'); await page.tap(C(P1.id)); await tapB('#trInfo [data-loeq="' + P1.id + '"]'); await at('start'); await page.tap(C(P1.id)); ok(!await has() && await page.locator('#trInfo .tb.pri').count() === 1, '有空格時點卡 → 先看說明，有「帶上場」'); await tapB('#trInfo .tb.pri'); ok(await has(), '按「帶上場」→ 帶上'); await at('start'); await page.tap(C(P1.id));
  { await tapB('#trInfo [data-loclose]'); await page.tap('.kit[data-kit="2"]'); const S0 = await page.evaluate(() => JSON.stringify(profCur().sets)); await page.tap('[data-pset="1"]'); ok(await page.locator('[data-undo]').count() === 0 && await page.evaluate(() => JSON.stringify(profCur().sets)) === S0, '切到別組：「復原」和訊息都清掉，不會改到別組'); await page.tap('[data-pset="0"]'); await at('start'); await page.tap(C(P1.id)); } await shot('4-點卡片之後的說明');
  await tapB('#trInfo [data-loclose]'); ok(await page.evaluate(() => document.getElementById('trInfo').classList.contains('none')), '按 × 把說明收起來');
  await page.tap('.loCnt [data-loclr]'); await page.fill('#loQ', '發球'); const n = await page.locator('#loCards .loCard').count(); ok(n > 0 && n < 49, '搜尋「發球」：' + n + ' 張'); await shot('5-搜尋發球');
  await page.fill('#loQ', ''); await page.evaluate(() => { show('vTour'); openProfile({ school: 'leiting' }); }); await page.waitForSelector('.loReco'); await shot('6-大賽對手推薦');
  bad = await layout(page); ok(!bad.length, '版面（操作完之後）沒問題' + (bad.length ? '：' + bad.slice(0, 6).join('；') : ''));
  await ctx.close(); }

// 整面卡片牆各拍一張（視窗拉很高；放最後、各開一個分頁：視窗一變大，背景的 3D 畫面跟著變大，之後每一步都會變很慢）
if (!ONLY || ONLY === 'wall') for (const [pre, o] of [['pc-', { viewport: { width: 1280, height: 4300 } }], ['m-', { viewport: { width: 390, height: 9000 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]]) {
  const { ctx, page } = await open(o); await page.waitForTimeout(300); await page.locator('#pgCards').screenshot({ path: path.join(OUT, pre + '0-整面卡片牆.png') }); await ctx.close(); }
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + [...new Set(errs)].join(' / ') : ''));
await browser.close(); S.close && S.close();
console.log(fail ? `${fail} 項失敗` : '全部通過');
process.exit(fail ? 1 : 0);
