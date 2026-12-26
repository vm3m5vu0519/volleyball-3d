// 新規格角色跟原本角色的畫面成本比較：同一場、同一段時間，各自量每格的動作計算和畫圖時間（毫秒）
// 用法：node tests/node/skin-cost.mjs   （PAGE=別的測試網頁）
import { chromium } from '@playwright/test'; import { serve } from './serve.mjs'; import { INIT } from './trace.mjs';
const S = await serve([process.cwd(), process.cwd() + '/newfiles']), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const mode of ['old', 'new', 'old', 'new']) { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message));
  await p.addInitScript(INIT); await p.addInitScript('Object.defineProperty(window,"__skinOnlyUsed",{get:()=>false,set(){}});window.__pn=performance.now.bind(performance)'); await p.goto(`http://127.0.0.1:${S.port}/${process.env.PAGE || 'test.html'}`);
  await p.waitForFunction(() => typeof TEMP_SKINS !== 'undefined' && TEMP_SKINS.filter(b => b.ch).every(b => SKINS[b.id]), null, { timeout: 90000 }).catch(() => console.log('角色沒有全部載入'));
  await p.evaluate(mode => { try { STP.off = true; } catch {} try { MD.on = false; } catch {} if (mode === 'old') for (const k in CHAR_SKIN) if (/^b-t-/.test(CHAR_SKIN[k])) delete CHAR_SKIN[k]; prep.role = 'oh'; pickChar('oh', 'oh1'); if (mode === 'old') prep.skins = {}; }, mode); await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => { __seed(3); const gl = renderer.getContext(), px = new Uint8Array(4), A = [], B = [], C = []; const perf = Object.getPrototypeOf(performance).now, now = () => perf.call(performance);
    const real = () => { const t = new Date(); return +t; }; let t0;
    for (let i = 0; i < 240; i++) { const a = now(); snap(); update(1 / 60); const b1 = now(); __vt(1000 / 60); ALPHA = 1; const b2 = now(); players.forEach((q, j) => rigs[j] && poseRig(q, rigs[j], 1 / 60)); const c = now(); render(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const d = now(); if (i > 60) { A.push(b1 - a); B.push(c - b2); C.push(d - c); } }
    const m = a => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2); return { 新規格人數: rigs.filter(r => r.glb && r.glb.body).length, 全部: rigs.length, 規則: m(A), 動作: m(B), 畫圖: m(C), 面: renderer.info.render.triangles, 次: renderer.info.render.calls }; });
  console.log(mode === 'old' ? '原本角色' : '新角色', JSON.stringify(r)); await p.close(); }
await b.close(); process.exit(0);
