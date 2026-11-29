// 真的多人連線測試：兩個瀏覽器經過真的伺服器（WebSocket＋WebRTC）開房、加入、開賽，成員按住方向鍵，
// 確認「房主那邊看到成員的球員有移動」。行為比對的 net 情境是把訊息直接餵進去，不經過伺服器，測不到這一段。
// 用法：伺服器開在 8787（npm run stage 後 out/play 裡 node server.js），再 node tests/node/net-real.mjs
import { chromium } from '@playwright/test';
const URL = process.env.URL || 'http://localhost:8787/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async name => { const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof NET === 'object' && document.getElementById('mNet'), null, { timeout: 60000 }); await p.waitForTimeout(1500); return { p, errs, name }; };
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const H = await open('房主'), C = await open('成員');
await H.p.click('#mNet'); await H.p.click('#nCreate');
await H.p.waitForFunction(() => NET.on && NET.code, null, { timeout: 15000 });
const code = await H.p.evaluate(() => NET.code);
await C.p.click('#mNet'); await C.p.waitForSelector('[data-nrjoin="' + code + '"]', { timeout: 10000 }); ok((await C.p.textContent('#nRooms')).includes('的房間'), '成員在大廳直接看到房間列表：' + (await C.p.textContent('#nRooms')).trim().slice(0, 60)); await C.p.screenshot({ path: 'out/ui/net-rooms.png' }); await C.p.click('[data-nrjoin="' + code + '"]');
await C.p.waitForFunction(() => NET.on && NET.client, null, { timeout: 15000 });
ok(true, '開房 ' + code + '，成員加入');
// 成員選位置（紅隊外攻以外的一格），房主開賽
// 跟真人一樣：房主和成員各自點一個座位（會把角色檔案和技能卡一起送出去）
await H.p.locator('#nSlots .nTeam').nth(0).locator('.nSlot').nth(0).click();
await C.p.locator('#nSlots .nTeam').nth(0).locator('.nSlot:not([disabled])').nth(1).click();
await H.p.waitForFunction(() => NET.slots.some(s => s.owner && s.owner !== NET.id), null, { timeout: 10000 }).catch(() => {});
ok(await H.p.evaluate(() => NET.slots.some(s => s.owner && s.owner !== NET.id)), '房主看到成員坐下');
// 等直連（WebRTC）建立，最多 10 秒；真實環境通常連得上，成員的輸入會改走這條
await H.p.waitForFunction(() => rtcCount() > 0, null, { timeout: 10000 }).catch(() => {});
console.log('  開賽前直連數：', await H.p.evaluate(() => rtcCount()));
await H.p.evaluate(() => netStart());
await C.p.waitForFunction(() => NET.started && WORLD.human, null, { timeout: 30000 }).catch(() => {});
ok(await C.p.evaluate(() => !!(NET.started && WORLD.human)), '成員收到開賽');
await H.p.waitForTimeout(4000);
const rtc = await H.p.evaluate(() => rtcCount());
const before = await H.p.evaluate(() => { const q = WORLD.players.find(x => x.rc); return q ? { x: q.x, z: q.z, held: [...q.rc.held], n: q.rc.n } : null; });
console.log('  房主端球員：', await H.p.evaluate(() => JSON.stringify(WORLD.players.map(q => ({ t: q.team, r: q.role, owner: q.owner || 0, rc: !!q.rc, human: !!q.human, eq: q.eq })))));
console.log('  成員端：', await C.p.evaluate(() => JSON.stringify({ id: NET.id, humanOwner: WORLD.human && WORLD.human.owner, humanIdx: WORLD.players.indexOf(WORLD.human), n: WORLD.players.length })));
ok(!!before, '房主那邊有成員控制的球員');
await C.p.bringToFront(); await C.p.mouse.click(480, 270);
await C.p.keyboard.down('KeyW'); await C.p.waitForTimeout(600);
const cinfo = await C.p.evaluate(() => ({ held: ACTS.filter(a => INP.A(a)), seq: NET.seq, state: WORLD.state, paused: PRES.paused, frozen: NET.frozen, menu: NET.menu, lock: !!document.pointerLockElement, mx: WORLD.human.x, mz: WORLD.human.z }));
const during = await H.p.evaluate(() => { const q = WORLD.players.find(x => x.rc); return { held: [...q.rc.held], n: q.rc.n, state: WORLD.state }; });
await C.p.keyboard.down('KeyA'); await C.p.waitForTimeout(1500);
await C.p.keyboard.up('KeyW'); await C.p.keyboard.up('KeyA');
const after = await H.p.evaluate(() => { const q = WORLD.players.find(x => x.rc); return { x: q.x, z: q.z, n: q.rc.n }; });
const moved = before && Math.hypot(after.x - before.x, after.z - before.z);
console.log('  直連數', rtc, '成員端', JSON.stringify(cinfo));
console.log('  房主端：按住時收到', JSON.stringify(during), '；輸入編號', before && before.n, '→', after.n, '；位移', moved && moved.toFixed(2), '公尺');
ok(cinfo.held.includes('fwd'), '成員端有讀到按鍵');
ok(during.held.includes('fwd'), '房主收到成員按住的鍵');
ok(moved > .3, '成員的球員在房主那邊有移動');
for (const x of [H, C]) console.log('  ' + x.name + ' 錯誤：', x.errs.length ? x.errs.slice(0, 5).join(' | ') : '沒有');
await b.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
