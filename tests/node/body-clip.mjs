// 動作擷取轉全身格式的來回檢查：把內建片段擺到角色上 → 讀出 33 個人體點（假裝是影片偵測的結果）→ 轉回全身片段 → 再擺一次，量關節差幾公分
// 用法：npm run build && node tests/node/body-clip.mjs [角色代號]
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const S = await serve([process.cwd()]), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('頁面錯誤', e.stack.slice(0, 400)));
await p.addInitScript('window.__skinOnlyUsed=1'); await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForTimeout(2500); await p.click('#mMore'); await p.click('#mSkin'); await p.waitForTimeout(400);
const r = await p.evaluate(async id => {
  const e = [...BUILTIN, ...TEMP_SKINS].find(x => x.id === id); SKINS[id] = await loadOne(e); SKX.sel = id; skRig(); SKX.rig.g.rotation.set(0, 0, 0); SKX.rig.g.position.set(0, 0, 0); SKX.rig.g.updateMatrixWorld(true);
  const R = SKX.rig, Y = R.glb.body, v = new THREE.Vector3(), out = {}; if (!Y) return '這個角色不是新骨架規格';
  const W = (k, x = 0, y = 0, z = 0) => { v.set(x, y, z).multiplyScalar(Y.u).applyMatrix4(Y.b[k].matrixWorld); return [v.x, v.y, v.z]; };
  const pts = () => { const P = Array.from({ length: 33 }, () => [0, 0, 0]); P[0] = W('head', 0, 38, 47); for (const [s, m, d] of [['L', 1, 0], ['R', -1, 1]]) { P[7 + d] = W('head', m * 33, 50, 0); P[11 + d] = W('upperArm' + s); P[13 + d] = W('lowerArm' + s); P[15 + d] = W('hand' + s); P[17 + d] = W('f3b' + s); P[19 + d] = W('f0b' + s); P[23 + d] = W('upperLeg' + s); P[25 + d] = W('lowerLeg' + s); P[27 + d] = W('foot' + s); P[29 + d] = W('foot' + s, 0, -55, -26); P[31 + d] = W('toe' + s, 0, 0, 30); } return P; };
  for (const k of ['spike', 'serve', 'bump', 'set', 'run', 'cheer']) { const c = BODY_CLIPS[k], N = Math.floor(bodyDur(c) * 30), A = [], hip = P => [(P[23][0] + P[24][0]) / 2, (P[23][1] + P[24][1]) / 2, (P[23][2] + P[24][2]) / 2];
    for (let i = 0; i < N; i++) { bodyPlay(R, c, i / 30); A.push(pts()); } const w = A.map(P => P.map(q => [q[0], -q[1], -q[2], 1])), cl = buildClip(w, 0, Math.floor(N / 2), N - 1, 30, 'spike', false); if (!cl || !cl.body) { out[k] = '轉換失敗'; continue; }
    // buildClip 以第一格的身體方向當正面：量之前把原本的點也轉過去
    const L = [A[0][23][0] - A[0][24][0], A[0][23][2] - A[0][24][2]], a = Math.atan2(L[1], L[0]), rot = q => [q[0] * Math.cos(a) + q[2] * Math.sin(a), q[1], q[2] * Math.cos(a) - q[0] * Math.sin(a)], E = { 手腕: [15, 16], 手肘: [13, 14], 膝蓋: [25, 26], 腳踝: [27, 28], 鼻子: [0], 肩膀: [11, 12] }, sum = {}; for (const n in E) sum[n] = [];
    for (let i = 1; i < N - 1; i++) { bodyPlay(R, cl.body, i / 30); const B = pts(), ha = hip(A[i]), hb = hip(B); for (const n in E) for (const j of E[n]) { const x = rot([0, 1, 2].map(q => A[i][j][q] - ha[q])), y = [0, 1, 2].map(q => B[j][q] - hb[q]); sum[n].push(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100); } }
    out[k] = Object.fromEntries(Object.entries(sum).map(([n, l]) => [n, +(l.reduce((s, x) => s + x, 0) / l.length).toFixed(1)])); }
  return out; }, process.argv[2] || 'b-t-haru');
console.log('平均誤差（公分）'); console.log(typeof r === 'string' ? r : Object.entries(r).map(([k, v]) => k.padEnd(6) + JSON.stringify(v)).join('\n')); await b.close(); await S.close();
