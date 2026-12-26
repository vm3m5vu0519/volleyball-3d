// 動作總表：跑一場 AI 對 AI，每種動作開始時跟拍那位球員，連續影格排成一張長條圖。
// 給人眼和獨立複查檢查動作自不自然用（docs/studio-design.md 第 3 期）。
// 用法：node build.mjs && node tests/node/motions.mjs [輸出資料夾] [種子]   （預設 out/motions/）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'motions'));
const SEED = +(process.argv[3] || 5);
const ANG = +(process.argv[4] || .9);                       // 鏡頭在球員面向的哪一邊（弧度；0＝正前方、1.57＝正側面、3.14＝正後方）
const ONLY = process.argv[5] ? process.argv[5].split(',') : null;   // 只拍這幾種
fs.mkdirSync(OUT, { recursive: true });

// 動作：名稱 → [影格數, 每幾格拍一張, 要拍幾次]
const WANT = { jump: [24, 3, 3], bump: [10, 2, 2], over: [10, 2, 1], dive: [20, 3, 1], serve: [24, 3, 2], run: [16, 2, 1], ready: [8, 4, 1], point: [16, 8, 2], spike: [40, 1, 2], block: [16, 3, 1], lose: [16, 7, 1], stun: [24, 4, 1] };   // spike＝扣球逐格（起跳離地後每一格都拍）
if (ONLY) for (const k in WANT) if (!ONLY.includes(k)) delete WANT[k];

const DRIVER = `async (o)=>{
  const CELL=280,COLS=8,out={},left={};for(const k in o.want)left[k]=o.want[k][2];
  const tagOf=p=>p.stun>0?'stun':p.dive>0?'dive':p.rec>0?'getup':p.swing>0?p.pose:p.loadT>0?'load':p.landT>0?'land':p.y>0?'air':p.ready?'ready':Math.hypot(p.vx,p.vz)>.12?'run':'idle';
  const trig=p=>{const sp=Math.hypot(p.vx,p.vz),po=p.swing>0?p.pose:'';
    if(o.want.spike&&left.spike>0&&p.y>.3&&p.vy<2.6&&ball&&ball.setInfo&&ball.setInfo.hitter===p)return 'spike';
    if(o.want.block&&left.block>0&&p.y>.02&&p.vy>2&&Math.abs(p.x)<1.4&&state==='play'&&ball&&ball.lastTeam!==p.team&&Math.sign(ball.x)!==sd(p.team))return 'block';if(o.want.stun&&p.stun>0)return 'stun';if(o.want.lose&&state==='point'&&stT>.3&&stT<.4&&p.team!==window.ptWin&&p.y<=0&&p.dive<=0&&p.rec<=0)return 'lose';
    if(p.loadT>0&&p.y<=0)return 'jump';if(p.dive>0)return 'dive';if(po==='bump'||po==='dig')return 'bump';if(po==='over')return 'over';
    if(state==='serve'&&server===p&&ball&&ball.toss)return 'serve';if(state==='point'&&stT>.4&&stT<.55&&p.team===window.ptWin&&p.y<=0&&p.dive<=0&&p.rec<=0)return 'point';/* 得分慶祝：等撲球、落地這些收完才開始拍，只拍贏的那一隊 */
    if(p.y<=0&&sp>3.2&&state==='play')return 'run';if(p.ready&&p.y<=0&&sp<.3&&state==='play')return 'ready';return null;};
  let cap=null;
  const shoot=()=>{const p=players[cap.j],a=cap.yaw+o.ang;render(0);
    const cd=cap.t==='spike'?3.1:4.7,ch=cap.t==='spike'?.35:0;cam.position.set(p.x+Math.sin(a)*cd,1.15+ch+p.y*.8,p.z+Math.cos(a)*cd);cam.fov=42;cam.updateProjectionMatrix();cam.lookAt(p.x,1.05+ch+p.y,p.z);/* 2026-12-02：拉遠、跟著跳躍高度，扣球最高點手臂才不會出鏡 */fxRender(0);
    const i=cap.n,x=(i%COLS)*CELL,y=(i/COLS|0)*CELL,c=cap.ctx,s=Math.min(g3.width,g3.height);
    c.drawImage(g3,(g3.width-s)/2,(g3.height-s)/2,s,s,x,y,CELL,CELL);
    c.fillStyle='#000a';c.fillRect(x,y,CELL,16);c.fillStyle='#fff';c.font='12px sans-serif';c.fillText((i*cap.step/60).toFixed(2)+'s '+tagOf(p),x+4,y+12);cap.n++;};
  __seed(o.seed);
  for(let i=0;i<o.steps;i++){
    if(hitstop>0)hitstop-=1/60;else{snap();update(1/60);}
    __vt(1000/60);ALPHA=1;players.forEach((p,j)=>{if(rigs[j])poseRig(p,rigs[j],1/60);});
    if(!cap){for(let j=0;j<players.length&&!cap;j++){const p=players[j];if(p.team!==0||!rigs[j])continue;const t=trig(p);
        if(t&&left[t]>0){const [n,step]=o.want[t],cv=document.createElement('canvas');cv.width=CELL*COLS;cv.height=CELL*Math.ceil(n/COLS);
          cap={j,t,n:0,max:n,step,tick:0,cv,ctx:cv.getContext('2d'),yaw:p.yaw};}}}
    if(cap){if(cap.tick%cap.step===0)shoot();cap.tick++;
      if(cap.n>=cap.max){left[cap.t]--;out[cap.t+(o.want[cap.t][2]-left[cap.t])]=cap.cv.toDataURL('image/jpeg',.88);cap=null;}}
    if(Object.values(left).every(v=>v<=0))break;
    if(state==='over')break;
  }
  return {out,left};
}`;

const S = await serve([ROOT]);
const browser = await chromium.launch({ args: [...(process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 560, height: 560 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(INIT);
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForTimeout(2000);
for (let k = 0; k < 90; k++) {
  if (await page.evaluate('Object.values(OPP_SKIN).concat(Object.values(prep.skins)).every(i=>SKINS[i]&&SKINS[i].gltf)')) break;
  await page.waitForTimeout(1000);
}
await page.evaluate('S.gfx=1;applyGfx()');
await page.click('#mStart'); await page.click('#pGo'); await page.waitForTimeout(300);
await page.evaluate('human.human=false');
// 環境變數 SKIN＝角色代號：我方全部換成這個角色再拍（例：SKIN=b-t-haru）
if (process.env.SKIN) await page.evaluate(async id => { if (!SKINS[id] || !SKINS[id].gltf) { const b = [...BUILTIN, ...TEMP_SKINS].find(x => x.id === id); SKINS[id] = Object.assign(await loadOne(b), { builtin: 1, flatHair: b.flatHair, tall: b.tall }); } for (const p of players) if (p.team === 0) { p.skinId = id; p.noSkin = false; } rebuildRigs(); }, process.env.SKIN);
const r = await page.evaluate(`(${DRIVER})(${JSON.stringify({ want: WANT, ang: ANG, seed: SEED, steps: 60 * 60 * 6 })})`);
for (const k in r.out) fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(r.out[k].split(',')[1], 'base64'));
console.log('已拍：' + Object.keys(r.out).join('、'));
const miss = Object.entries(r.left).filter(([, v]) => v > 0).map(([k]) => k);
if (miss.length) console.log('沒拍到：' + miss.join('、'));
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
