// 第一人稱視角測試：鏡頭位置、只藏頭（看得到手）、自動看球（防守看球、進攻朝對方場地）、手動可以抬頭、4 種鏡頭輪流
// 用法：npm run build && node tests/node/first-person.mjs   （截圖 out/first-person/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'first-person');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
ok(await p.locator('.seg[data-k="cam"] .opt').count() === 4 && await p.locator('.seg[data-k="fpTrack"] .opt').count() === 3, '設定頁有「第一人稱」鏡頭和「第一人稱自動看球」開關');
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(3000);
await shot('0-原本的動作視角');
await p.evaluate(() => { S.cam = 3; }); await p.waitForTimeout(900);
if (await p.evaluate(() => WORLD.state === 'serve' && WORLD.server === WORLD.human && !WORLD.ball.toss)) await shot('1a-拿球準備發球');
const st = await p.evaluate(() => { const h = WORLD.human, i = WORLD.players.indexOf(h), R = rigs[i], hb = R.glb && R.glb.B && R.glb.B.Head; return { vis: R.g.visible, head: hb ? hb.scale.x : null, others: rigs.every((r, j) => j === i || !r || !r.glb || !r.glb.B.Head || !r.glb.B.Head.userData.fpHide) }; });
ok(st.head === null ? !st.vis : (st.vis && st.head < .01), `自己只藏頭、身體和手照畫（頭的縮放 ${st.head}，身體顯示 ${st.vis}）`);
ok(st.others, '其他人的頭正常');
// 手動：關掉自動看球，確認可以抬頭、低頭
await p.evaluate(() => { S.fpTrack = 0; CAMC.camPitchT = -1.0; }); await p.waitForTimeout(700);
ok(await p.evaluate(() => { const d = new THREE.Vector3(); cam.getWorldDirection(d); return d.y > .7; }), '關掉自動看球：可以自己抬頭往上看');
await p.evaluate(() => { CAMC.camPitchT = .95; }); await p.waitForTimeout(700); await shot('3-低頭看自己的身體');
await p.evaluate(() => { S.fpTrack = 2; CAMC.camPitchT = .1; WORLD.human.human = false; });   // 之後讓 AI 代打，設成「全程」看防守和進攻兩種
// 30 秒：每 50 毫秒記一次——模式、球離畫面中央幾度、鏡頭有沒有朝對方場地；順便在接球、扣球、攔網時截圖
const R = await p.evaluate(() => new Promise(done => { const out = { ball: 0, ballIn: 0, atk: 0, atkIn: 0, atkOpp: 0, moved: null, worst: 0, eye: [], want: {} }; const t0 = performance.now(); const d = new THREE.Vector3();
  const iv = setInterval(() => { const h = WORLD.human, B = WORLD.ball; if (!h || !B) return; const m = fpMode(h); cam.getWorldDirection(d);
    out.eye.push(Math.hypot(cam.position.x - h.x, cam.position.z - h.z));
    if (m === 'ball') { const v = new THREE.Vector3(B.x - cam.position.x, B.y - cam.position.y, B.z - cam.position.z); if (v.length() > .8) { const a = v.normalize().angleTo(d) * 57.3; out.ball++; if (a < 35) out.ballIn++; out.worst = Math.max(out.worst, a); } }
    else if (m === 'atk') { const v = new THREE.Vector3(B.x - cam.position.x, B.y - cam.position.y, B.z - cam.position.z); if (v.length() > .8) { out.atk++; if (FPT.free || v.normalize().angleTo(d) * 57.3 < 35) out.atkIn++; if (!FPT.on || (FPT.ax * -sd(h.team) > .5 && cursorG.x === FPT.ax)) out.atkOpp++;
        if (out.moved === null && FPT.on && h.y > .3) { const y0 = CAMC.camYawT; CAMC.camYawT += .5; out.moved = 0; setTimeout(() => { out.moved = { air: h.y > .12, free: !!FPT.free, on: FPT.on, kept: +Math.abs(CAMC.camYawT - y0 - .5).toFixed(2) }; }, 80); } } }
    const pose = h.swing > 0 ? h.pose : ''; const tag = m === 'atk' && h.y > .3 ? 'spike' : (pose === 'bump' || pose === 'dig') ? 'recv' : (h.y > .3 && m === 'ball') ? 'block' : '';
    if (tag && !out.want[tag]) { out.want[tag] = 1; window.__shoot = tag; }
    if (performance.now() - t0 > 30000) { clearInterval(iv); out.eye = Math.max(...out.eye); done(out); } }, 50); }));
// （截圖要從外面拍：再跑一小段，看到姿勢就拍）
for (const tag of ['recv', 'spike', 'block']) { try { await p.waitForFunction(t => { const h = WORLD.human, m = fpMode(h), pose = h.swing > 0 ? h.pose : ''; return t === 'spike' ? (m === 'atk' && h.y > .4) : t === 'recv' ? (pose === 'bump' || pose === 'dig') : (h.y > .35 && m === 'ball'); }, tag, { timeout: 25000, polling: 30 }); await shot({ recv: '4-接球（看得到手）', spike: '5-跳起來扣球（鏡頭鎖在球上）', block: '6-跳起來攔網（看球）' }[tag]); } catch (e) { console.log('  25 秒內沒遇到：' + tag); } }
console.log('  統計：', JSON.stringify(R));
ok(R.eye < 1.6, `鏡頭一直跟著自己（最遠 ${R.eye.toFixed(2)} 公尺；發球前會退到 1.1）`);
ok(R.ball > 50 && R.ballIn / R.ball > .9, `防守時球在畫面裡：${R.ballIn}／${R.ball} 次在中央 35 度內（最偏 ${R.worst.toFixed(0)} 度）`);
ok(R.atk === 0 || R.atkIn / R.atk > .9, R.atk ? `進攻時（玩家還沒接手）鏡頭鎖在球上：${R.atkIn}／${R.atk} 次在中央 35 度內` : '這 30 秒沒有輪到自己進攻（略過）');
ok(R.atk === 0 || R.atkOpp / R.atk > .9, R.atk ? `進攻時準星落點＝對方場地上的標記：${R.atkOpp}／${R.atk} 次` : '（略過）');
ok(!R.moved || !R.moved.air || (R.moved.free && !R.moved.on && R.moved.kept < .05), R.moved ? `空中轉滑鼠＝鏡頭交給玩家、不再鎖球、準星回到畫面中央：${JSON.stringify(R.moved)}` : '（沒遇到空中進攻，略過）');
// 手動轉鏡頭之後 0.8 秒內不搶
await p.evaluate(() => { WORLD.human.human = true; CAMC.manT = performance.now(); CAMC.camYawT += 1.2; window.__y = CAMC.camYawT; }); await p.waitForTimeout(300);
ok(await p.evaluate(() => Math.abs(CAMC.camYawT - window.__y) < .01), '自己轉鏡頭之後，自動看球不會馬上搶回去');
const seq = []; for (let i = 0; i < 4; i++) { await p.keyboard.press('KeyC'); await p.waitForTimeout(200); seq.push(await p.evaluate(() => S.cam)); }
ok(seq.join() === '0,1,2,3', '按鏡頭鍵 4 種輪流：' + seq.join(' → '));
await p.evaluate(() => { S.cam = 0; }); await p.waitForTimeout(600);
ok(await p.evaluate(() => { const R2 = rigs[WORLD.players.indexOf(WORLD.human)], hb = R2.glb && R2.glb.B && R2.glb.B.Head; return R2.g.visible && (!hb || hb.scale.x === 1); }), '切回動作視角：自己的頭有回來');
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await b.close(); S.close && S.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
