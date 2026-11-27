// 跑步動作量測：固定速度／方向驅動一名球員，逐格記錄腳的世界座標和關節角度
//   腳滑＝腳貼地時在地上移動的距離；跳動＝關節角速度一格之內的變化；放開＝腳步鎖定因為拉太遠而放開的次數
// 用法：npm run build && node tests/node/run-probe.mjs [shots]   （加 shots 會拍側面連續截圖到 out/run/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'run'), SHOTS = process.argv.includes('shots');
if (SHOTS) { fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); }
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(2500);
// 情境：v(t) 回傳 [前進速度, 側向速度]（相對於一開始面對的方向 +z）；face＝'vel' 臉朝移動方向、'fix' 臉固定朝 +z
const SC = {
  '往前 2.0': { v: '()=>[2,0]', face: 'vel' }, '往前 3.5': { v: '()=>[3.5,0]', face: 'vel' }, '往前 5.0': { v: '()=>[5,0]', face: 'vel' },
  '側移 3.0（臉朝前）': { v: '()=>[0,3]', face: 'fix', front: 1 }, '倒退 2.5（臉朝前）': { v: '()=>[-2.5,0]', face: 'fix' },
  '起步→急停（4.5）': { v: 't=>t<.3?[0,0]:t<1.8?[4.5,0]:[0,0]', face: 'vel' }, '折返（4.5）': { v: 't=>t<1.2?[4.5,0]:[-4.5,0]', face: 'vel' },
  '慢慢加速 0→5': { v: 't=>[Math.min(5,t*1.7),0]', face: 'vel', ramp: 1 },
};
const res = {};
for (const [name, sc] of Object.entries(SC)) {
  const r = await p.evaluate(async ({ sc, shots }) => {
    window.__nofl = sc.nofl; PRES.paused = true; const pl = WORLD.players.find(q => q !== WORLD.human && q !== WORLD.server), R = rigs[WORLD.players.indexOf(pl)], vf = eval(sc.v), dt = 1 / 60;
    Object.assign(pl, { x: sd(pl.team) * 12, z: -4, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, ready: false, swing: 0, dive: 0, stun: 0, rec: 0, loadT: 0, landT: 0, act: null }); pl.ox = pl.x; pl.oz = pl.z; pl.oy = 0; pl.oyaw = 0; PRES.ALPHA = 1;
    for (const k of ['fl', 'c', 'o', 'ov', 'tp', 'cv', 'cp', 'tv']) delete R[k]; R.ph = 0; R.phr = undefined; R.rwv = 0;
    for (let i = 0; i < 30; i++) poseRig(pl, R, dt);
    const F = [], v3 = new THREE.Vector3(), frames = [];
    for (let i = 0; i < 180; i++) { const t = i * dt, [f, s] = vf(t), k = sc.ramp ? 1 : Math.min(1, dt * 24);   // 速度照遊戲的方式追目標（玩家 24／秒）
      pl.vz += (f - pl.vz) * k; pl.vx += (s - pl.vx) * k; pl.ox = pl.x; pl.oz = pl.z; pl.oyaw = pl.yaw; pl.x += pl.vx * dt; pl.z += pl.vz * dt;
      const sp = Math.hypot(pl.vx, pl.vz); if (sc.face === 'vel' && sp > .5) pl.yaw = angLerp(pl.yaw, Math.atan2(pl.vx, pl.vz), Math.min(1, dt * 16));
      poseRig(pl, R, dt); R.g.updateMatrixWorld(true);
      const row = { sp, px: pl.x, pz: pl.z, hip: R.hips.position.y, ft: [], j: [R.legs[0].th.rotation.x, R.legs[0].kn.rotation.x, R.legs[1].th.rotation.x, R.legs[1].kn.rotation.x, R.arms[0].sh.rotation.x, R.arms[1].sh.rotation.x, R.spine.rotation.x], lk: R.fl ? R.fl.map(f => f.on) : [0, 0], ph: R.ph };
      for (const g of R.legs) { g.ft.getWorldPosition(v3); row.ft.push([v3.x, v3.y, v3.z]); } F.push(row);
      if (shots && i % 3 === 0 && i >= 60 && i < 132) { if (sc.front) cam.position.set(pl.x, 1.1, pl.z + 2.6); else cam.position.set(pl.x + 2.6, 1.1, pl.z); cam.lookAt(pl.x, .95, pl.z); renderer.render(scene, cam); frames.push(renderer.domElement.toDataURL('image/jpeg', .7)); } }
    return { F, frames };
  }, { sc: { ...sc, nofl: process.argv.includes('nofl') }, shots: SHOTS });   // 加 nofl＝關掉腳步鎖定（比較用）
  const F = r.F, dt = 1 / 60, gnd = Math.min(...F.flatMap(f => [f.ft[0][1], f.ft[1][1]])); let slide = 0, along = 0, planted = 0, rel = 0, maxJ = 0, maxJk = '', dist = 0, steps = 0, minFy = 9;
  const JN = ['左大腿', '左膝', '右大腿', '右膝', '左上臂', '右上臂', '上身'], jump = JN.map(() => 0);
  for (let i = 1; i < F.length; i++) { const a = F[i - 1], c = F[i]; dist += c.sp * dt;
    for (let k = 0; k < 2; k++) if (a.ft[k][1] < gnd + .012 && c.ft[k][1] < gnd + .012) { const dx = c.ft[k][0] - a.ft[k][0], dz = c.ft[k][2] - a.ft[k][2]; slide += Math.hypot(dx, dz); planted++; if (c.sp > .5) along += (dx * (c.px - a.px) + dz * (c.pz - a.pz)) / (c.sp * dt); }   // 踩在地上＝腳踝離最低點 1.2 公分以內；along＝腳順著移動方向被帶著走（正＝步頻太慢）
    for (let k = 0; k < 2; k++) { minFy = Math.min(minFy, c.ft[k][1]); if (a.lk[k] && !c.lk[k] && c.ft[k][1] < .13) rel++; if (!a.lk[k] && c.lk[k]) steps++; }
    if (i > 1) { const z = F[i - 2]; for (let j = 0; j < 7; j++) { const dw = Math.abs((c.j[j] - a.j[j]) - (a.j[j] - z.j[j])) / dt; if (dw > jump[j]) jump[j] = dw; } } }
  const hips = F.map(f => f.hip), hv = hips.slice(1).map((h, i) => (h - hips[i]) / dt), hj = Math.max(...hv.slice(1).map((v, i) => Math.abs(v - hv[i])));
  const worst = jump.map((v, i) => [v, JN[i]]).sort((x, y) => y[0] - x[0]).slice(0, 2).map(([v, n]) => `${n} ${v.toFixed(1)}`).join('、');
  res[name] = { slide, dist };
  console.log(`${name}｜走了 ${dist.toFixed(1)} 公尺、踩 ${steps} 步（每步 ${(dist / Math.max(1, steps)).toFixed(2)} 公尺）｜支撐腳在地上滑 ${(slide * 100).toFixed(0)} 公分（每公尺滑 ${(slide / Math.max(.1, dist) * 100).toFixed(0)} 公分，其中順著移動方向 ${(along / Math.max(.1, dist) * 100).toFixed(0)}），貼地 ${(planted / 2 / F.length * 100).toFixed(0)}% 的時間｜鎖定被拉開 ${rel} 次｜關節角速度一格最大跳動（弧度/秒）：${worst}｜骨盆上下速度一格最大跳動 ${(hj * 100).toFixed(0)} 公分/秒，起伏 ${((Math.max(...hips) - Math.min(...hips)) * 100).toFixed(1)} 公分｜腳最低 ${(minFy * 100).toFixed(0)} 公分`);
  if (SHOTS) { const pg = await b.newPage({ viewport: { width: 1600, height: 900 } }); await pg.setContent('<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(8,200px);gap:0">' + r.frames.map(d => `<div style="width:200px;height:270px;background:url(${d}) center/auto 270px"></div>`).join('') + '</body>'); await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(OUT, String(Object.keys(SC).indexOf(name)) + '.png'), clip: { x: 0, y: 0, width: 1600, height: 810 } }); await pg.close(); }   // 第 1 秒起每 3 格一張（0.05 秒），共 24 張，由左到右、由上到下
}
await b.close(); S.close && S.close(); process.exit(0);
