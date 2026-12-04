// 沉到地板裡的量測：跑一場 AI 對 AI（含 server-skins/ 的上傳角色），每一格量每位球員模型的腳踝、腳尖、膝蓋、骨盆、手、頭的高度，
// 照動作分類列出最低到哪裡（跟這個角色站著不動時的腳踝高度比；負的＝比站著時更低＝陷進地板）。
// 2026-12-04 使用者：「目前還看到人物會沉到地板裡面」。先 npm run stage，再 node tests/node/ground-probe.mjs [幾秒] [種子]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SEC = +(process.argv[2] || 240), SEED = +(process.argv[3] || 5);
const DRIVER = `async (o)=>{
  const tagOf=p=>state==='point'?'point':p.stun>0?'stun':p.dive>0?'dive':p.rec>0?'getup':p.swing>0?(p.y>0?'air-':'')+p.pose:p.loadT>0?'load':p.landT>0?'land':p.y>0?'air':p.ready?'ready':Math.hypot(p.vx,p.vz)>.12?'run':'idle';
  const V=new THREE.Vector3(),BN={ankle:['LeftFoot','RightFoot'],toe:['LeftToeBase','RightToeBase'],knee:['LeftLeg','RightLeg'],hips:['Hips'],hand:['LeftHand','RightHand'],head:['Head']};
  const yOf=(G,ns)=>{let m=9;for(const n of ns){const b=G.B[n];if(!b)continue;b.updateWorldMatrix(true,false);m=Math.min(m,V.setFromMatrixPosition(b.matrixWorld).y);}return m;};
  const A={},base={};   // A[tag][part]={min,sum,n,who}；base[模型]=站著時腳踝、腳尖的高度
  __seed(o.seed);
  for(let i=0;i<o.steps;i++){
    if(hitstop>0)hitstop-=1/60;else{snap();update(1/60);}
    __vt(1000/60);ALPHA=1;players.forEach((p,j)=>{if(rigs[j])poseRig(p,rigs[j],1/60);});
    players.forEach((p,j)=>{const R=rigs[j],G=R&&R.glb;if(!G||!G.B)return;const nm=(SKINS[p.skinId]||{}).name||'人偶',t=tagOf(p);
      const y={};for(const k in BN)y[k]=yOf(G,BN[k]);
      if(t==='idle'&&state==='play'){const b=base[nm]||(base[nm]={a:0,t:0,n:0});b.a+=y.ankle;b.t+=y.toe;b.n++;}
      const T=A[t]||(A[t]={});for(const k in y){if(y[k]>8)continue;const c=T[k]||(T[k]={min:9,sum:0,n:0,who:''});c.sum+=y[k];c.n++;if(y[k]<c.min){c.min=y[k];c.who=nm+' 骨架骨盆'+R.hips.position.y.toFixed(2)+' y'+p.y.toFixed(2);}}
      // 每個模型自己的腳踝最低點（跟站著時比）
      const M=A['@'+nm]||(A['@'+nm]={});const c=M[t]||(M[t]={min:9,n:0});c.n++;c.min=Math.min(c.min,Math.min(y.ankle,y.toe));});
    if(state==='over')break;}
  return {A,base};}`;
const S = await serve([ROOT, path.join(ROOT, 'out', 'play')]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 560, height: 560 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(INIT);
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2000);
const XQ = `Object.keys(SKINS).filter(k=>/^b-x-/.test(k))`;
for (let k = 0; k < 240; k++) { if (await page.evaluate(`BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)&&${XQ}.every(k=>SKINS[k].gltf||SKINS[k].fail)`)) break; await page.waitForTimeout(1000); }
await page.evaluate('S.gfx=0;applyGfx()');
await page.click('#mStart'); await page.click('#pGo'); await page.waitForTimeout(300);
await page.evaluate('human.human=false');
console.log('場上角色：' + await page.evaluate(`players.map(p=>(SKINS[p.skinId]||{}).name||'人偶').join('、')`));
const r = await page.evaluate(`(${DRIVER})(${JSON.stringify({ seed: SEED, steps: 60 * SEC })})`);
const f = v => (v * 100).toFixed(0).padStart(4);
console.log('站著時腳踝／腳尖高度（公分）：' + Object.entries(r.base).map(([k, b]) => `${k.slice(0, 8)} ${f(b.a / b.n)}/${f(b.t / b.n)}`).join('　'));
console.log('\n各動作各部位的最低高度（公分；括號是平均）　　誰');
for (const t of Object.keys(r.A).filter(k => k[0] !== '@').sort()) { const T = r.A[t];
  console.log(t.padEnd(10) + ['ankle', 'toe', 'knee', 'hips', 'hand', 'head'].map(k => T[k] ? `${k} ${f(T[k].min)}(${f(T[k].sum / T[k].n)})` : '').join('  ') + '　｜腳尖最低：' + (T.toe || T.ankle).who + '　｜骨盆最低：' + (T.hips || {}).who); }
console.log('\n每個角色各動作「腳最低點 − 站著時」（公分，負的＝陷下去）');
for (const k of Object.keys(r.A).filter(k => k[0] === '@')) { const nm = k.slice(1), b = r.base[nm]; if (!b) continue; const b0 = Math.min(b.a, b.t) / b.n;
  console.log(nm.slice(0, 10).padEnd(11) + Object.entries(r.A[k]).map(([t, c]) => `${t} ${f(c.min - b0)}`).join('  ')); }
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
