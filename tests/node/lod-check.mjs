// 省面版檢查：①同一格畫面，完整版和省面版差多少像素 ②剛好在切換距離時換一級差多少（跟人移動一格的差比） ③切換那一格會不會頓
// 用法：node tests/node/lod-check.mjs [輸出資料夾 shots/lod]   （newfiles/ 底下的模型也讀得到；IDS=代號,代號,代號 指定看哪三個）
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs'; import { INIT } from './trace.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..');   // 不管從哪個資料夾執行，都用這支測試所在專案的檔案
const OUT = path.resolve(process.argv[2] || 'shots/lod'); fs.mkdirSync(OUT, { recursive: true }); const S0 = await serve([ROOT, ROOT + '/newfiles']), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/404/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
await p.addInitScript(INIT); await p.addInitScript('Object.defineProperty(window,"__skinOnlyUsed",{get:()=>false,set(){}})'); await p.goto(`http://127.0.0.1:${S0.port}/test.html`);
await p.waitForFunction(() => typeof TEMP_SKINS !== 'undefined' && TEMP_SKINS.filter(b => b.ch).every(b => SKINS[b.id]), null, { timeout: 120000 });
await p.evaluate(() => { try { STP.off = true; } catch {} try { MD.on = false; } catch {} prep.role = 'oh'; }); await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForTimeout(800);
const r = await p.evaluate(want => {
  const perf = Object.getPrototypeOf(performance).now, now = () => perf.call(performance), gl = renderer.getContext(), ids = want ? want.split(',') : TEMP_SKINS.filter(b => b.ch).map(b => b.id); human.human = false; let i = 0; for (const q of players) if (q.team === ME) q.skinId = ids[i++ % 3]; __seed(3); rebuildRigs();
  render(1 / 60); const W = renderer.domElement.width, H = renderer.domElement.height, grab = () => { const u = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, u); return u; }, url = () => renderer.domElement.toDataURL('image/png');
  const diff = (a, c) => { let n = 0, big = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])); if (d > 12) n++; if (d > 60) big++; if (d > mx) mx = d; } return { 差一點: n, 差很多: big, 最大: mx }; };
  const step = () => { snap(); update(1 / 60); __vt(1000 / 60); ALPHA = 1; render(1 / 60); }, out = { game: [], edge: [], hitch: [] }, img = [];
  // ① 比賽畫面：每隔一段停下來，同一格畫三次（完整、完整再一次、省面）
  for (let f = 0; f < 900; f++) { step(); if (f % 90 !== 45) continue; window.__noLod = 1; render(0); render(0); const a = grab(), ua = url(); render(0); const a2 = grab(); window.__noLod = 0; render(0); const c = grab(), uc = url(); const lv = rigs.filter(R => R.lod && R.glb.m.visible).map(R => R.lod.now); out.game.push({ 格: f, 級: lv.join(''), 同一版重畫: diff(a, a2).差一點, ...diff(a, c) }); if (img.length < 8) img.push([ua, uc]); }
  // ② 每個角色：鏡頭放在剛好要換級的距離，換級前後差多少；對照：同一級、鏡頭不動、人往旁邊走一格（8 公分）
  // 擋到鏡頭的人會變半透明，差異會小得不像話（2026-12-29 澪量到 0 就是這樣）：先跑到三個人都是實心的那一格再量
  const solid = () => rigs.filter(R => R.lod).slice(0, 3).every(R => (R.op ?? 1) >= 1); for (let f = 0; f < 1800 && !solid(); f++) step();
  const P = cam.position.clone(), Q = cam.quaternion.clone(), v = new THREE.Vector3(), edge = [];
  for (const R of rigs.filter(R => R.lod).slice(0, 3)) for (const k of [1, 2]) { const fov = cam.projectionMatrix.elements[5], d = R.lod.err[k - 1] * H * fov / 2 / LOD_PX[k - 1] + .9; R.glb.B.Hips.getWorldPosition(v); const others = rigs.filter(q => q !== R); others.forEach(q => q.g.visible = false); cam.position.set(v.x + d * .8, v.y + .35, v.z + d * .6); cam.lookAt(v); cam.updateMatrixWorld(true);
    const at = l => { window.__lodAt = l; renderer.render(scene, cam); return grab(); }; const x = at(k - 1), u0 = url(), y = at(k), u1 = url(), X = R.g.position.clone(); R.g.position.x += .03; const z = at(k - 1); R.g.position.copy(X); delete window.__lodAt; others.forEach(q => q.g.visible = true); out.edge.push({ 角色: skinOf(R.pl).name, 實心: (R.op ?? 1) >= 1, 換到: k, 距離: +d.toFixed(2), ...diff(x, y), 走一格差很多: diff(x, z).差很多, 走一格差一點: diff(x, z).差一點 }); edge.push([u0, u1]); }
  cam.position.copy(P); cam.quaternion.copy(Q); cam.updateMatrixWorld(true);
  // ③ 換場後第一次切換的那一格花多久
  rebuildRigs(); for (let i = 0; i < 30; i++) step(); for (const k of [2, 2, 2, 1, 1, 1, 0, 0, 0, 2, 0]) { window.__lodAt = k; const a = now(); render(1 / 60); grab(); out.hitch.push(k + '級 ' + (now() - a).toFixed(1)); } delete window.__lodAt;
  return { out, img, edge };
}, process.env.IDS || '');
console.table(r.out.game); console.table(r.out.edge); console.log('依序切換每格毫秒', r.out.hitch.join('｜'));
r.img.forEach(([a, c], i) => { fs.writeFileSync(path.join(OUT, `game${i}-full.png`), Buffer.from(a.split(',')[1], 'base64')); fs.writeFileSync(path.join(OUT, `game${i}-lod.png`), Buffer.from(c.split(',')[1], 'base64')); });
const q = await b.newPage({ viewport: { width: 1280, height: 100 } }); await q.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(4,320px);background:#222;color:#fff;font:14px sans-serif">' + r.edge.map(([a, c], i) => [a, c].map((u, k) => `<div style="position:relative;width:320px;height:420px;overflow:hidden"><img src="${u}" style="position:absolute;left:-480px;top:-150px"><b style="position:absolute;left:4px;top:2px;color:#000">${r.out.edge[i].角色} ${k ? '換後 第' + r.out.edge[i].換到 : '換前 第' + (r.out.edge[i].換到 - 1)}級 ${r.out.edge[i].距離}m</b></div>`).join('')).join('')); await q.screenshot({ path: path.join(OUT, 'edge.png'), fullPage: true });
await b.close(); process.exit(0);
