// 半透明＋省面版檢查：擋到鏡頭的人變半透明時，換成第 1、2 級省面版不能碎成一片片
// 用法：node tests/node/fade-lod.mjs [輸出資料夾 shots/fade]   印出每個情況跟完整版差多少像素，附並排圖（左到右：完整版、第 1 級、第 2 級）
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs'; import { INIT } from './trace.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..'), OUT = path.resolve(process.argv[2] || 'shots/fade'); fs.mkdirSync(OUT, { recursive: true });
const S0 = await serve([ROOT]), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.addInitScript(INIT); await p.addInitScript('Object.defineProperty(window,"__skinOnlyUsed",{get:()=>false,set(){}})'); await p.goto(`http://127.0.0.1:${S0.port}/test.html`);
await p.waitForFunction(() => typeof TEMP_SKINS !== 'undefined' && TEMP_SKINS.filter(b => b.ch).every(b => SKINS[b.id]), null, { timeout: 120000 });
await p.evaluate(() => { try { STP.off = true; } catch {} try { MD.on = false; } catch {} prep.role = 'oh'; }); await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForTimeout(800);
const r = await p.evaluate(() => {
  __seed(3); rebuildRigs(); render(1 / 60); const gl = renderer.getContext(), W = renderer.domElement.width, H = renderer.domElement.height, grab = () => { const u = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, u); return u; };
  const diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])) > 12) n++; return n; }, out = [], img = []; let next = 0;
  for (let f = 0; f < 3600 && out.length < 4; f++) { snap(); update(1 / 60); __vt(1000 / 60); ALPHA = 1; render(1 / 60); if (f < next) continue; const R = rigs.find(R => R.lod && R.op < .6 && R.glb.m.visible); if (!R) continue; next = f + 200;
    const P = cam.position.clone(), Q = cam.quaternion.clone(), v = R.glb.B.Hips.getWorldPosition(new THREE.Vector3()), others = rigs.filter(q => q !== R); others.forEach(q => q.g.visible = false); cam.position.set(v.x + 2.4, v.y + .35, v.z + 1.8); cam.lookAt(v); cam.updateMatrixWorld(true);
    const at = l => { window.__lodAt = l; renderer.render(scene, cam); renderer.render(scene, cam); return [grab(), renderer.domElement.toDataURL('image/png')]; }, s = [0, 1, 2].map(at); delete window.__lodAt; others.forEach(q => q.g.visible = true); cam.position.copy(P); cam.quaternion.copy(Q); cam.updateMatrixWorld(true);
    out.push({ 格: f, 角色: skinOf(R.pl).name, 透明: +R.op.toFixed(2), 第1級差: diff(s[0][0], s[1][0]), 第2級差: diff(s[0][0], s[2][0]) }); img.push(s.map(x => x[1])); }
  return { out, img }; });
console.table(r.out); const q = await b.newPage({ viewport: { width: 1260, height: 100 } });
await q.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,420px)">' + r.img.flat().map(u => `<div style="width:420px;height:500px;overflow:hidden;position:relative"><img src="${u}" style="position:absolute;left:-430px;top:-110px"></div>`).join('')); await q.screenshot({ path: path.join(OUT, 'fade.png'), fullPage: true });
await b.close(); process.exit(0);
