// 場館外觀和邊界檢查：木質地板、球的拖尾；把玩家推到四個最角落（一直往牆走），確認不會穿牆、鏡頭不會到牆外、畫面不會變黑
// 用法：npm run build && node tests/node/gym-shots.mjs   （截圖 out/gym/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'gym');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
// 畫面平均亮度（0～255）：全黑會接近 0
const bright = async () => { const buf = await p.screenshot({ clip: { x: 0, y: 60, width: 1280, height: 480 } }); return p.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 60; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 160, 60); const d = g.getImageData(0, 0, 160, 60).data; let s = 0, dark = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; if (v < 12) dark++; } return { avg: s / (d.length / 4), dark: dark / (d.length / 4) }; }, buf.toString('base64')); };
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.screenshot({ path: path.join(OUT, '0-主選單.png') });
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(3000);
await p.screenshot({ path: path.join(OUT, '1-發球前.png') });
await p.evaluate(() => { WORLD.human.human = false; });
// 比賽中：球在飛的時候拍（看拖尾）
for (let i = 1; i <= 3; i++) { await p.waitForFunction(() => WORLD.state === 'play' && WORLD.ball.trail.length > 8 && Math.hypot(WORLD.ball.vx, WORLD.ball.vy, WORLD.ball.vz) > 6, null, { timeout: 30000, polling: 30 }).catch(() => {}); await p.screenshot({ path: path.join(OUT, `2-比賽中-${i}.png`) }); await p.waitForTimeout(2500); }
ok(await p.evaluate(() => typeof ribbon === 'object' && ribbon.material.blending === THREE.NormalBlending), '球的拖尾用一般混色（淺色地板上看得到）');
await p.evaluate(() => { S.cam = 2; }); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, '3-轉播視角.png') }); await p.evaluate(() => { S.cam = 0; });
// 邊界：把玩家放到四個角落外面很遠的地方，模擬會把他夾回來；鏡頭朝四個方向各拍一張
await p.evaluate(() => { WORLD.human.human = true; });
const G = await p.evaluate(() => ({ L: M.half + 7, W: M.wid + 6 }));
let worstP = 9, worstC = 9, minAvg = 999, maxDark = 0, n = 0;
for (const sz of [-1, 1]) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  await p.evaluate(([sz, yaw]) => { const h = WORLD.human, s = sd(h.team); h.x = s * 40; h.z = sz * 40; h.vx = h.vz = 0; CAMC.camYaw = CAMC.camYawT = yaw; CAMC.camPitch = CAMC.camPitchT = .3; }, [sz, yaw]);
  await p.waitForTimeout(700);
  const st = await p.evaluate(() => ({ hx: WORLD.human.x, hz: WORLD.human.z, cx: cam.position.x, cy: cam.position.y, cz: cam.position.z }));
  worstP = Math.min(worstP, G.L - Math.abs(st.hx), G.W - Math.abs(st.hz)); worstC = Math.min(worstC, G.L - Math.abs(st.cx), G.W - Math.abs(st.cz));
  const br = await bright(); minAvg = Math.min(minAvg, br.avg); maxDark = Math.max(maxDark, br.dark);
  if (n++ % 2 === 0) await p.screenshot({ path: path.join(OUT, `4-角落-${sz > 0 ? '右' : '左'}-${Math.round(yaw * 57.3)}度.png`) });
}
ok(worstP >= .9, `玩家最靠近牆時還離牆 ${worstP.toFixed(2)} 公尺（不會走進牆裡）`);
ok(worstC >= .4, `鏡頭最靠近牆時還離牆 ${worstC.toFixed(2)} 公尺（不會到牆外）`);
ok(minAvg > 25 && maxDark < .6, `在角落朝各方向看，畫面都不是黑的（最暗的一張平均亮度 ${minAvg.toFixed(0)}／255，幾乎全黑的像素最多 ${(maxDark * 100).toFixed(0)}%）`);
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await b.close(); S.close && S.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
