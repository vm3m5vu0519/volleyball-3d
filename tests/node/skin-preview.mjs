// 「角色外觀」頁的預覽：每個角色、每個動作（站姿、跑步、接球、扣球、墊球）拍正面和側面，一個角色一張。
// 找「預覽裡身體斜斜的、站起來不自然」用。先 npm run stage，再 node tests/node/skin-preview.mjs [輸出資料夾] [只拍哪幾個 id，逗號分隔]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'skin-preview')); fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[3] ? process.argv[3].split(',') : null;
const S = await serve([ROOT, path.join(ROOT, 'out', 'play')]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2000);
const XQ = `Object.keys(SKINS).filter(k=>/^b-x-/.test(k))`;
for (let k = 0; k < 240; k++) { if (await page.evaluate(`BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)&&${XQ}.length>0&&${XQ}.every(k=>SKINS[k].gltf||SKINS[k].fail)`)) break; await page.waitForTimeout(1000); }
await page.click('#mMore'); await page.click('#mSkin'); await page.waitForTimeout(500);
// 拍的時刻（SKX.t 秒）：每個動作挑幾個有代表性的瞬間
const SHOTS = [['stand', 1.0], ['run', 1.0], ['run', 1.15], ['ready', 1.0], ['spike', .35], ['spike', .75], ['spike', 1.0], ['spike', 1.3], ['spike', 1.7], ['bump', 1.0], ['bump', 1.6]];
const ids = (await page.evaluate(`['__none','b-girl'].concat(${XQ})`)).filter(id => !only || only.includes(id));
for (const id of ids) {
  const r = await page.evaluate(async ({ id, SHOTS }) => {
    const CELL = 420, cv = document.createElement('canvas'); cv.width = CELL * SHOTS.length; cv.height = CELL * 2; const c = cv.getContext('2d'), v = document.getElementById('skView');
    SKX.sel = id; skRig(); SKX.drag = 0;
    for (let i = 0; i < SHOTS.length; i++) { const [m, t] = SHOTS[i]; SKX.mode = m; SKX.t = 0; skRig();
      for (let k = 0; k < Math.round(t * 60); k++) { SKX.orbit = 0; skFrame(1 / 60); }
      for (const [row, ang] of [[0, 0], [1, Math.PI / 2]]) { SKX.orbit = ang; SKX.t -= 1e-6; skFrame(1e-6);
        const s0 = Math.min(v.width, v.height), z = m === 'spike' ? 1 : .62, s = s0 * z; c.drawImage(v, (v.width - s) / 2, (v.height - s0) / 2 + s0 * (m === 'spike' ? 0 : .26), s, s, i * CELL, row * CELL, CELL, CELL);   // 不跳的動作放大 1.6 倍
        c.strokeStyle = '#f00'; c.beginPath(); c.moveTo(i * CELL + CELL / 2, row * CELL + 16); c.lineTo(i * CELL + CELL / 2, row * CELL + CELL); c.stroke();
        c.fillStyle = '#000a'; c.fillRect(i * CELL, row * CELL, CELL, 16); c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText(m + ' ' + t + 's ' + (row ? '側面' : '正面'), i * CELL + 4, row * CELL + 12); } }
    return { name: id === '__none' ? '預設人偶' : SKINS[id].name, img: cv.toDataURL('image/jpeg', .92) };
  }, { id, SHOTS });
  fs.writeFileSync(path.join(OUT, id + '.jpg'), Buffer.from(r.img.split(',')[1], 'base64')); console.log(id, r.name);
}
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
