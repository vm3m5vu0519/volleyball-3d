// 單一角色、乾淨背景的動作逐格：飛撲→起身、下落→落地、托球、墊球後。上排正面、下排側面，一個角色一張（存 out/pose-seq/）。
// 比賽長條圖（motions.mjs）裡球員小、常被擋住，這支用來看清楚姿勢本身。先 npm run stage，再 node tests/node/pose-seq.mjs [輸出資料夾] [只拍哪幾個 id]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'pose-seq')); fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[3] ? process.argv[3].split(',') : ['__none', 'b-girl', 'b-x-8385614449951240169', 'b-x-3930719021866106395'];
const S = await serve([ROOT, path.join(ROOT, 'out', 'play')]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2000);
const XQ = `Object.keys(SKINS).filter(k=>/^b-x-/.test(k))`;
for (let k = 0; k < 240; k++) { if (await page.evaluate(`BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)&&${XQ}.every(k=>SKINS[k].gltf||SKINS[k].fail)`)) break; await page.waitForTimeout(1000); }
await page.click('#mMore'); await page.click('#mSkin'); await page.waitForTimeout(500);
for (const id of only) {
  const r = await page.evaluate(async (id) => {
    const CELL = 360, cells = [], v = document.getElementById('skView');
    SKX.sel = id; SKX.mode = 'stand'; SKX.t = 0; skRig(); SKX.drag = 0; skFrame(1 / 60);
    const p = SKX.p, R = SKX.rig, st0 = WORLD.state, dt = 1 / 60;
    const base = () => { p.ready = false; p.charging = false; p.y = p.oy = 0; p.vy = 0; p.swing = 0; p.pose = ''; p.vx = p.vz = 0; p.dive = 0; p.rec = 0; p.stun = 0; p.loadT = 0; p.landT = 0; };
    let ST = 'play'; const step = n => { for (let i = 0; i < n; i++) { p.oy = p.y; WORLD.state = ST; WORLD.time += dt; try { poseRig(p, R, dt); } catch (e) { cells.err = String(e); } WORLD.state = st0; } };
    const snap = lab => { const row = []; for (const ang of [0, Math.PI / 2]) { SKX.cam.position.set(Math.sin(ang) * 4.6, 1.3, Math.cos(ang) * 4.6); SKX.cam.lookAt(0, .95 + p.y * .6, 0); SKX.rend.render(SKX.sc, SKX.cam);
        const c = document.createElement('canvas'); c.width = c.height = CELL; const s0 = Math.min(v.width, v.height), s = s0 * .72; c.getContext('2d').drawImage(v, (v.width - s) / 2, (v.height - s0) / 2 + s0 * .2, s, s, 0, 0, CELL, CELL); row.push(c); } cells.push({ lab, row }); };
    // 待機 → 備戰 → 起跑 → 停下
    { const sv = WORLD.server; WORLD.server = null; ST = 'serve'; base(); step(90); snap('待機'); step(40); snap('待機（呼吸）'); ST = 'play'; step(8); snap('轉備戰 0.13s'); step(50); snap('備戰');
      p.vz = 4.5; step(4); snap('起跑 0.07s'); step(8); snap('起跑 0.2s'); step(14); snap('跑步'); p.vz = 0; step(6); snap('停下 0.1s'); step(24); snap('停下 0.5s'); WORLD.server = sv; }
    // 飛撲 → 起身
    base(); step(30); p.dive = .5; p.diveT = .5; for (let i = 0; i < 24; i++) { p.dive -= dt; step(1); } snap('飛撲趴地');
    p.dive = 0; p.rec = .15; for (const [n, lab] of [[3, '起身 0.05s'], [6, '起身 0.15s'], [6, '起身 0.25s'], [6, '起身 0.35s'], [9, '起身 0.5s'], [12, '起身 0.7s']]) { for (let i = 0; i < n; i++) { p.rec = Math.max(0, p.rec - dt); step(1); } snap(lab); }
    // 下落 → 落地
    base(); step(30); p.y = 1.0; p.vy = 0; for (const [yT, lab] of [[.75, '下落 高'], [.35, '下落 中'], [.08, '下落 快落地']]) { while (p.y > yT) { p.vy -= 9.8 * dt; p.y = Math.max(0, p.y + p.vy * dt); step(1); } snap(lab); }
    p.y = 0; p.vy = 0; p.landT = .18; for (const [n, lab] of [[3, '落地 0.05s'], [6, '落地 0.15s'], [12, '落地後 0.35s']]) { for (let i = 0; i < n; i++) { p.landT = Math.max(0, p.landT - dt); step(1); } snap(lab); }
    // 托球
    base(); step(30); p.pose = 'over'; p.swing = .35; for (const [n, lab] of [[1, '托球 碰球'], [6, '托球 0.1s'], [6, '托球 0.2s'], [7, '托球 0.32s'], [9, '托球後 0.5s']]) { for (let i = 0; i < n; i++) { p.swing = Math.max(0, p.swing - dt); step(1); } snap(lab); }
    // 墊球
    base(); p.ready = true; step(30); p.ready = false; p.pose = 'bump'; p.swing = .35; for (const [n, lab] of [[1, '墊球 碰球'], [9, '墊球 0.15s'], [9, '墊球 0.3s'], [12, '墊球後 0.5s']]) { for (let i = 0; i < n; i++) { p.swing = Math.max(0, p.swing - dt); step(1); } snap(lab); }
    base();
    const cv = document.createElement('canvas'); cv.width = CELL * cells.length; cv.height = CELL * 2; const c = cv.getContext('2d');
    cells.forEach((q, i) => q.row.forEach((im, r) => { c.drawImage(im, i * CELL, r * CELL); c.strokeStyle = '#f00'; c.beginPath(); c.moveTo(i * CELL + CELL / 2, r * CELL + 16); c.lineTo(i * CELL + CELL / 2, r * CELL + CELL); c.stroke();
      c.fillStyle = '#000a'; c.fillRect(i * CELL, r * CELL, CELL, 16); c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText(q.lab + (r ? ' 側面' : ' 正面'), i * CELL + 4, r * CELL + 12); }));
    return { img: cv.toDataURL('image/jpeg', .9), err: cells.err || '' };
  }, id);
  fs.writeFileSync(path.join(OUT, id + '.jpg'), Buffer.from(r.img.split(',')[1], 'base64')); console.log(id, r.err);
}
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
