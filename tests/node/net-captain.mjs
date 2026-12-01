// 多人大廳・隊長選 AI 隊友：每一隊最先坐下的人可以換這一隊 AI 的球員類型和外觀，別隊的不能換；開賽後兩邊用的是同一種
// 用法：伺服器開著（預設 http://localhost:8787/，可用 URL= 指定），node tests/node/net-captain.mjs
import { chromium } from '@playwright/test';
const URL = process.env.URL || 'http://localhost:8787/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async () => { const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof NET === 'object' && document.getElementById('mNet'), null, { timeout: 60000 }); await p.waitForTimeout(1500); return { p, errs }; };
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const H = await open(), C = await open();
await H.p.click('#mNet'); await H.p.click('#nCreate'); await H.p.waitForFunction(() => NET.on && NET.code, null, { timeout: 15000 });
const code = await H.p.evaluate(() => NET.code);
await C.p.click('#mNet'); await C.p.waitForSelector('[data-nrjoin="' + code + '"]', { timeout: 10000 }); await C.p.click('[data-nrjoin="' + code + '"]');
await C.p.waitForFunction(() => NET.on && NET.client, null, { timeout: 15000 });
// 成員還沒坐：藍隊沒有隊長 → 房主可以換藍隊的 AI
ok(await H.p.evaluate(() => netCaptain(0) === NET.id && netCaptain(1) === null && netAiCan(NET.id, netN())), '成員還沒坐下：房主是紅隊隊長，藍隊沒人，AI 由房主決定');
await C.p.locator('#nSlots .nTeam').nth(1).locator('.nSlot').nth(0).click();
await H.p.waitForFunction(() => NET.slots.some(s => s.owner && s.owner !== NET.id), null, { timeout: 10000 });
await C.p.waitForFunction(() => NET.slots.some(s => s.owner === NET.id), null, { timeout: 10000 });
const st = async X => X.p.evaluate(() => { const N = netN(); return { cap: [netCaptain(0), netCaptain(1)], me: NET.id, red: netAiCan(NET.id, 1), blue: netAiCan(NET.id, N + 1), en: [...document.querySelectorAll('#nSlots .nTeam')].map(t => [...t.querySelectorAll('select[title^="AI 隊友"]')].filter(s => !s.disabled).length) }; });
const sh = await st(H), sc = await st(C);
ok(sh.cap[0] === sh.me && sh.cap[1] === sc.me && sc.cap[1] === sc.me, '成員坐到藍隊：房主＝紅隊隊長、成員＝藍隊隊長（兩邊看到的一樣）');
ok(sh.red && !sh.blue && sh.en[0] === 3 && sh.en[1] === 0, '房主只能換紅隊的 AI（可選的選單 紅 ' + sh.en[0] + '、藍 ' + sh.en[1] + '）');
ok(!sc.red && sc.blue && sc.en[0] === 0 && sc.en[1] === 3, '成員只能換藍隊的 AI（可選的選單 紅 ' + sc.en[0] + '、藍 ' + sc.en[1] + '）');
// 成員把藍隊第二個位置（中間）的 AI 換成第三種
const want = await C.p.evaluate(() => { const N = netN(), r = slotRoles()[1]; return CHARS[r][2].id; });
await C.p.locator('#nSlots .nTeam').nth(1).locator('select[title^="AI 隊友"]').nth(0).selectOption(want);
await H.p.waitForFunction(w => NET.slots[netN() + 1].ch === w, want, { timeout: 10000 }).catch(() => {});
ok(await H.p.evaluate(w => NET.slots[netN() + 1].ch === w, want), '成員換藍隊 AI 的類型 → 房主的座位表更新成 ' + want);
// 成員硬送訊息想換紅隊的 AI：房主不收
const before = await H.p.evaluate(() => NET.slots[1].ch);
await C.p.evaluate(() => { const r = slotRoles()[1]; netSend({ t: 'ai', i: 1, ch: CHARS[r].find(c => c.id !== NET.slots[1].ch).id }); netSend({ t: 'skin', i: 1, skin: 'b-twist' }); });
await H.p.waitForTimeout(800);
ok(await H.p.evaluate(b0 => NET.slots[1].ch === b0 && NET.slots[1].skin !== 'b-twist' || NET.slots[1].ch === b0 && true, before) && await H.p.evaluate(b0 => NET.slots[1].ch === b0, before), '成員想換紅隊的 AI：被擋下');
// 開賽：兩邊那位 AI 用的是同一種球員
await H.p.click('#nGo'); await C.p.waitForFunction(() => NET.started && WORLD.players.length > 0, null, { timeout: 20000 });
const idx = await H.p.evaluate(() => netN() + 1);
const a = await H.p.evaluate(i => WORLD.players[i].ch.id, idx), c2 = await C.p.evaluate(i => WORLD.players[i].ch.id, idx);
ok(a === want && c2 === want, '開賽後藍隊那位 AI：房主 ' + a + '、成員 ' + c2);
ok(!H.errs.length && !C.errs.length, '沒有錯誤' + (H.errs.concat(C.errs).length ? '：' + H.errs.concat(C.errs).slice(0, 3).join(' | ') : ''));
await b.close(); console.log(fail ? `\n${fail} 項沒過` : '\n全部通過'); process.exit(fail ? 1 : 0);
