// 把 rig_glb.py 綁好的 VRM 用遊戲實際的載入程式讀進來，在「角色外觀」預覽裡擺動作截圖（不改遊戲程式，從測試頁把模型塞進 SKINS）
// 用法：node tools/chara/vrm/game_check.mjs [輸出資料夾] [模型網址,逗號分隔]
//   環境變數 FLAT_HAIR=1：把模型標成髮片頭髮（遊戲清單裡的 flatHair：頭髮不算光、不描邊、不換髮色）
//   預設讀 skins/_temp/rigtest.vrm.wasm 和 out/chara3d/rigtest/standin_dirty.vrm，圖存 out/chara3d/rigtest/game-<名字>.jpg
//   每張圖：上排正面、下排側面；欄位是 站姿、跑步、準備、扣球（5 個時刻）、墊球（2 個時刻）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from '../../../tests/node/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'chara3d', 'rigtest')); fs.mkdirSync(OUT, { recursive: true });
const urls = (process.argv[3] || 'skins/_temp/rigtest.vrm.wasm,out/chara3d/rigtest/standin_dirty.vrm').split(',').filter(u => fs.existsSync(path.join(ROOT, u)));
const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2500);
await page.evaluate(() => { window.__skinOnlyUsed = 1; });
await page.click('#mSkin'); await page.waitForTimeout(500);
const SHOTS = [['stand', 1.0], ['run', 1.0], ['ready', 1.0], ['spike', .35], ['spike', .75], ['spike', 1.0], ['spike', 1.3], ['spike', 1.7], ['bump', 1.0], ['bump', 1.6]];
let bad = 0;
for (const u of urls) {
  const id = 't-' + path.basename(u).split('.')[0];
  const info = await page.evaluate(async ({ id, u, flat }) => {
    const data = await (await fetch(u)).arrayBuffer();
    const s = await parseSkin({ id, name: id, data }); if (flat) s.flatHair = 1; SKINS[id] = s;
    const out = { ok: !!s.gltf, miss: s.miss, vrm: s.vrm, size: s.size, hmap: s.gltf ? Object.keys(s.gltf.scene.userData.hmap || {}).length : 0, mats: [], meshes: 0 };
    if (s.gltf) s.gltf.scene.traverse(o => { if (o.isMesh) { out.meshes++; for (const m of [].concat(o.material)) out.mats.push(m.name + ':' + toonKind(m.name, o.name) + (m.map ? ':' + m.map.image.width + 'x' + m.map.image.height : ':無貼圖') + (m.transparent ? ':半透明' : '') + (m.alphaTest ? ':裁切' : '')); } });
    return out;
  }, { id, u, flat: !!process.env.FLAT_HAIR });
  console.log(id, JSON.stringify(info));
  if (!info.ok) { bad++; continue; }
  const r = await page.evaluate(async ({ id, SHOTS }) => {
    const CELL = 380, cv = document.createElement('canvas'); cv.width = CELL * SHOTS.length; cv.height = CELL * 2; const c = cv.getContext('2d'), v = document.getElementById('skView');
    SKX.sel = id; skRig(); SKX.drag = 0;
    const glb = !!(SKX.rig && SKX.rig.glb), B = glb ? Object.keys(SKX.rig.glb.B).filter(k => SKX.rig.glb.B[k]) : [];
    for (let i = 0; i < SHOTS.length; i++) { const [m, t] = SHOTS[i]; SKX.mode = m; SKX.t = 0; skRig();
      for (let k = 0; k < Math.round(t * 60); k++) { SKX.orbit = 0; skFrame(1 / 60); }
      for (const [row, ang] of [[0, 0], [1, Math.PI / 2]]) { SKX.orbit = ang; SKX.t -= 1e-6; skFrame(1e-6);
        const s0 = Math.min(v.width, v.height), z = m === 'spike' ? 1 : .62, s = s0 * z; c.drawImage(v, (v.width - s) / 2, (v.height - s0) / 2 + s0 * (m === 'spike' ? 0 : .26), s, s, i * CELL, row * CELL, CELL, CELL);
        c.fillStyle = '#000a'; c.fillRect(i * CELL, row * CELL, CELL, 16); c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText(m + ' ' + t + 's ' + (row ? '側面' : '正面'), i * CELL + 4, row * CELL + 12); } }
    return { glb, B, hand: glb ? Object.keys(SKX.rig.glb.hand) : [], fing: glb ? SKX.rig.glb.fing.length : 0, chest: glb ? SKX.rig.glb.chest.length : 0, clav: glb ? Object.keys(SKX.rig.glb.clav) : [], img: cv.toDataURL('image/jpeg', .9) };
  }, { id, SHOTS });
  console.log('  套上遊戲骨架：' + r.glb + '；找到的骨頭 ' + r.B.length + '（' + r.B.join(' ') + '）；手掌控制 ' + r.hand.join('/') + '；手指節數 ' + r.fing + '；胸椎節數 ' + r.chest + '；鎖骨 ' + r.clav.join('/'));
  if (!r.glb) bad++;
  fs.writeFileSync(path.join(OUT, 'game-' + id.slice(2) + '.jpg'), Buffer.from(r.img.split(',')[1], 'base64'));
}
console.log(errs.length ? '頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 6).join('\n  ') : '沒有頁面錯誤');
await browser.close(); await S.close(); process.exit(bad ? 1 : 0);
