// 新規格角色慢在哪裡：同一場比賽停在同一段，一次關掉一樣東西重跑，看每格少幾毫秒（中位數）
// 用法：node tests/node/skin-profile.mjs [新角色人數，預設 6] [格數，預設 90] ；PAGE=別的測試網頁；NEAR=1 不用省面版（全部畫完整版）；MODES=full,x 只跑指定的
import { chromium } from '@playwright/test'; import { serve } from './serve.mjs'; import { INIT } from './trace.mjs';
const N = +(process.argv[2] || 6), K = +(process.argv[3] || 90), S0 = await serve([process.cwd(), process.cwd() + '/newfiles']), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.addInitScript(INIT); await p.addInitScript('Object.defineProperty(window,"__skinOnlyUsed",{get:()=>false,set(){}})'); await p.goto(`http://127.0.0.1:${S0.port}/${process.env.PAGE || 'test.html'}`);
await p.waitForFunction(() => typeof TEMP_SKINS !== 'undefined' && TEMP_SKINS.filter(b => b.ch).every(b => SKINS[b.id]), null, { timeout: 120000 });
await p.evaluate(() => { try { STP.off = true; } catch {} try { MD.on = false; } catch {} S.team = 6; prep.role = 'oh'; }); await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForTimeout(800);
const r = await p.evaluate(({ N, K, near, only }) => {
  const perf = Object.getPrototypeOf(performance).now, now = () => perf.call(performance), gl = renderer.getContext(), px = new Uint8Array(4), med = a => +a.slice().sort((x, y) => x - y)[a.length >> 1].toFixed(2);
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), ids = TEMP_SKINS.filter(b => b.ch).map(b => b.id); if (near) window.__noLod = 1;
  if (window.human || typeof human !== 'undefined' && human) try { human.human = false; } catch {}
  const wear = n => { let i = 0; for (const q of players) { q.skinId = q.team === ME && i < n ? ids[i++ % ids.length] : null; if (!q.skinId) q.skinId = Object.keys(SKINS).filter(k => SKINS[k].gltf && !SKINS[k].temp)[players.indexOf(q) % 8]; } rebuildRigs(); };
  // 函式計時：包起來累計（只算最外層）
  const T = {}, wrap = (o, k, n) => { const f = o[k]; T[n] = 0; let d = 0; o[k] = function (...a) { if (d) return f.apply(this, a); d++; const t = now(); try { return f.apply(this, a); } finally { T[n] += now() - t; d--; } }; };
  for (const k of ['applySprings', 'applyCons', 'retarget', 'bodyDrive', 'contactIK', 'bodyLimit', 'armClear', 'poseRig']) if (typeof window[k] === 'function') wrap(window, k, k); wrap(THREE.Skeleton.prototype, 'update', '骨頭矩陣');
  const step = () => { snap(); update(1 / 60); __vt(1000 / 60); ALPHA = 1; };
  const go = (name, on, off) => { if (only && !only.includes(name)) return null; const st = []; const cel = []; for (const R of rigs) if (R.glb && R.glb.body) R.g.traverse(o => { if (o.isMesh && o.material && o.material.userData.cel) cel.push(o); }); on && on(cel, st); const A = [], C = []; for (const k in T) T[k] = 0; let tri = 0, call = 0;
    // 動作接著演，但畫面每格照樣重畫；最後 readPixels 逼顯示卡真的畫完
    for (let i = 0; i < K; i++) { step(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.info.autoReset = false; renderer.info.reset(); const a = now(); render(1 / 60); const c = now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const d = now(); if (i > 8) { A.push(d - a); C.push(c - a); } tri = renderer.info.render.triangles; call = renderer.info.render.calls; }
    const o = { 項目: name, 整格: med(A), 處理器: med(C), 萬面: +(tri / 1e4).toFixed(1), 次: call, ...Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +(v / K).toFixed(2)])) }; off && off(cel, st); return o; };
  const out = [], put = x => x && out.push(x), rec = (cel, f) => cel.map(o => [o, f(o)]);
  __seed(3); wear(0); for (let i = 0; i < 90; i++) { step(); if (i % 3 === 0) render(1 / 60); } put(go('全部原本角色'));
  __seed(3); wear(N); for (let i = 0; i < 40; i++) { step(); render(1 / 60); } put(go('完整')); let s;
  const L = c => c.filter(o => o.userData.outline), M = c => c.filter(o => !o.userData.outline);
  put(go('不畫描邊', c => L(c).forEach(o => o.material.visible = false), c => L(c).forEach(o => o.material.visible = true)));
  put(go('不投影子', c => M(c).forEach(o => o.castShadow = false), c => M(c).forEach(o => o.castShadow = true)));
  put(go('只剩本體', c => { L(c).forEach(o => o.material.visible = false); M(c).forEach(o => o.castShadow = false); }, c => { L(c).forEach(o => o.material.visible = true); M(c).forEach(o => o.castShadow = true); }));
  put(go('整個不畫', c => c.forEach(o => o.material.visible = false), c => c.forEach(o => o.material.visible = true)));
  put(go('頭髮不畫', c => c.filter(o => /1$|_1/.test(o.name)).forEach(o => o.material.visible = false), c => c.forEach(o => o.material.visible = true)));
  put(go('著色器換最簡單的', c => { s = rec(M(c), o => o.material); s.forEach(([o]) => o.material = new THREE.MeshBasicMaterial({ color: '#ccc', skinning: true, side: 2 })); }, () => s.forEach(([o, m]) => o.material = m)));
  { const f = window.applySprings; put(go('頭髮不搖', () => { window.applySprings = () => {}; }, () => { window.applySprings = f; })); }
  { const f = THREE.Skeleton.prototype.update; put(go('骨頭矩陣不更新', () => { THREE.Skeleton.prototype.update = () => {}; }, () => { THREE.Skeleton.prototype.update = f; })); }
  { const f = window.poseRig; put(go('動作全部不算', () => { window.poseRig = () => {}; }, () => { window.poseRig = f; })); }
  { const w = innerWidth; put(go('畫面縮一半', () => { RS *= .5; }, () => { RS *= 2; })); }
  put(go('完整（再量一次）')); return { gpu, out, names: rigs[0].glb ? [...new Set(rigs.flatMap(R => { const a = []; R.glb && R.glb.body && R.g.traverse(o => o.isMesh && o.material.userData && o.material.userData.cel && a.push(o.name)); return a; }))] : [] };
}, { N, K, near: !!process.env.NEAR, only: process.env.MODES && process.env.MODES.split(',') });
console.log(r.gpu, r.names.join(' ')); console.table(r.out); await b.close(); process.exit(0);
