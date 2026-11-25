// 地面標記圈不能蓋過人物：把打點圈放在玩家腳下拍一張（out/marker/），並檢查材質有開深度測試
// 用法：npm run build && node tests/node/marker-shot.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'marker');
fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(3000);
const ok = await p.evaluate(() => [ring, ring2, disc, cueM, aimM].every(m => m.material.depthTest));
// 暫停後每格把藍色打點圈擺在玩家腳下（render 會先把它關掉，所以掛在畫面更新之後）
await p.evaluate(() => { PRES.paused = true; const f = () => { const h = WORLD.human; cueM.visible = true; cueM.position.set(h.x, .035, h.z); cueM.material.color.set('#46c8ff'); cueM.scale.setScalar(2); renderer.render(scene, cam); requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, '打點圈在腳下.png') });
console.log((ok ? '✓ ' : '✗ ') + '地面標記都有開深度測試（會被人物擋住）');
await b.close(); S.close && S.close(); process.exit(ok ? 0 : 1);
