// 第一人稱視角測試：開賽、切到第一人稱，檢查鏡頭在自己眼睛的位置、自己的身體不畫、可以抬頭、按鏡頭鍵 4 種輪流；截圖 out/first-person/
// 用法：npm run build && node tests/node/first-person.mjs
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
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
ok(await p.locator('.seg[data-k="cam"] .opt').count() === 4 && (await p.locator('.seg[data-k="cam"]').textContent()).includes('第一人稱'), '設定頁的鏡頭有「第一人稱」');
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(3000);
await p.screenshot({ path: path.join(OUT, '0-原本的動作視角.png') });
await p.evaluate(() => { S.cam = 3; CAMC.camPitchT = .1; }); await p.waitForTimeout(800);
if (await p.evaluate(() => WORLD.state === 'serve' && WORLD.server === WORLD.human && !WORLD.ball.toss)) { await p.screenshot({ path: path.join(OUT, '1a-拿球準備發球.png') }); await p.evaluate(() => { WORLD.human.human = false; }); await p.waitForFunction(() => WORLD.state === 'play', null, { timeout: 20000 }); await p.evaluate(() => { WORLD.human.human = true; }); await p.waitForTimeout(700); }
const st = await p.evaluate(() => { const h = WORLD.human, i = WORLD.players.indexOf(h); return { d: Math.hypot(cam.position.x - h.x, cam.position.z - h.z), y: cam.position.y - h.y, selfVisible: rigs[i].g.visible, others: rigs.filter((r, j) => j !== i && r).every(r => r.g.visible), fov: cam.fov, shot: camShot }; });
ok(st.d < .4 && st.y > 1.3 && st.y < 1.9, `鏡頭在自己眼睛的位置（水平距離 ${st.d.toFixed(2)}、高 ${st.y.toFixed(2)} 公尺）`);
ok(!st.selfVisible && st.others, '自己的身體不畫，其他人照常');
await p.screenshot({ path: path.join(OUT, '1-第一人稱-平視.png') });
// 抬頭（看高球）、低頭
await p.evaluate(() => { CAMC.camPitchT = -1.0; }); await p.waitForTimeout(700);
ok(await p.evaluate(() => { const d = new THREE.Vector3(); cam.getWorldDirection(d); return d.y > .7; }), '可以抬頭往上看');
await p.screenshot({ path: path.join(OUT, '2-第一人稱-抬頭.png') });
await p.evaluate(() => { CAMC.camPitchT = .9; }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, '3-第一人稱-低頭.png') });
// 讓 AI 代打一段，拍幾張比賽中的樣子（接球、扣球時）
await p.evaluate(() => { CAMC.camPitchT = -.05; WORLD.human.human = false; });
for (let i = 0; i < 5; i++) { await p.waitForTimeout(2500); await p.evaluate(() => { const h = WORLD.human, B = WORLD.ball; if (B) { CAMC.camYawT = Math.atan2(B.x - h.x, B.z - h.z); CAMC.camPitchT = Math.max(-1.2, Math.min(.9, -Math.atan2(B.y - (1.6 + h.y), Math.hypot(B.x - h.x, B.z - h.z)))); } }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `4-比賽中-${i + 1}.png`) }); }
await p.evaluate(() => { WORLD.human.human = true; });
// 鏡頭鍵輪流 4 種；切回動作視角後自己的身體要出現
const seq = []; for (let i = 0; i < 4; i++) { await p.keyboard.press('KeyC'); await p.waitForTimeout(200); seq.push(await p.evaluate(() => S.cam)); }
ok(seq.join() === '0,1,2,3', '按鏡頭鍵 4 種輪流：' + seq.join(' → '));
await p.evaluate(() => { S.cam = 0; }); await p.waitForTimeout(600);
ok(await p.evaluate(() => rigs[WORLD.players.indexOf(WORLD.human)].g.visible), '切回動作視角，自己的身體有出現');
await p.screenshot({ path: path.join(OUT, '5-切回動作視角.png') });
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await b.close(); S.close && S.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
