// 每個角色的同一個動作並排比較：跑步（側面、正面）和拍手慶祝（正面），一個角色一列。
// 找「同一套動作套到不同身材的模型上哪裡走樣」用。 node build.mjs && node tests/node/motion-skins.mjs [輸出資料夾]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'motion-skins'));
fs.mkdirSync(OUT, { recursive: true });
const DRIVER = `async ()=>{
  const CELL=260,out={},ids=[''].concat(Object.keys(SKINS).filter(k=>SKINS[k].gltf));
  const shot=(c,p,col,row,ang,lab)=>{render(0);const a=p.yaw+ang;cam.position.set(p.x+Math.sin(a)*3.1,1.05,p.z+Math.cos(a)*3.1);cam.fov=40;cam.updateProjectionMatrix();cam.lookAt(p.x,.9,p.z);fxRender(0);
    const s=Math.min(g3.width,g3.height);c.drawImage(g3,(g3.width-s)/2,(g3.height-s)/2,s,s,col*CELL,row*CELL,CELL,CELL);c.fillStyle='#000a';c.fillRect(col*CELL,row*CELL,CELL,16);c.fillStyle='#fff';c.font='12px sans-serif';c.fillText(lab,col*CELL+4,row*CELL+12);};
  const mk=n=>{const cv=document.createElement('canvas');cv.width=CELL*n;cv.height=CELL;return cv;};
  for(const id of ids){const nm=id?SKINS[id].name:'預設人偶';
    for(const p of players){if(p.team===0){p.skinId=id||null;p.noSkin=!id;}}rebuildRigs();
    // 跑步：2 號球員往 -z 方向（自己的左邊）直線跑，先跑 50 格讓步伐穩定，再每 4 格拍一張
    WORLD.state='play';const p=players[0],j=0;p.y=0;p.vy=0;p.dive=0;p.stun=0;p.rec=0;p.swing=0;p.ready=false;p.loadT=0;p.landT=0;p.x=-6;p.z=3;p.yaw=Math.PI;p.vx=0;p.vz=-5.2;
    const stepP=()=>{p.z+=p.vz/60;if(p.px!==undefined){p.px=p.x;p.pz=p.z;}__vt(1000/60);ALPHA=1;poseRig(p,rigs[j],1/60);};
    for(let i=0;i<50;i++)stepP();
    const cv=mk(8),c=cv.getContext('2d');
    for(let k=0;k<5;k++){for(let i=0;i<4;i++)stepP();shot(c,p,k,0,Math.PI/2,nm+' 跑步 側面 '+k);}
    for(let k=0;k<3;k++){for(let i=0;i<5;i++)stepP();shot(c,p,5+k,0,0,nm+' 跑步 正面 '+k);}
    out[(id||'mannequin')+'-run']=cv.toDataURL('image/jpeg',.9);
    // 拍手：得分那一隊的第 3 位（編號除以 4 餘 2 的是拍手）
    const q=players[2];q.vx=q.vz=0;q.y=0;q.x=-4;q.z=0;q.yaw=Math.PI/2;q.dive=q.stun=q.rec=q.swing=0;WORLD.state='point';WORLD.serveTeam=0;WORLD.stT=0;
    const cv2=mk(8),c2=cv2.getContext('2d');let n=0;
    for(let i=0;i<64;i++){WORLD.stT+=1/60;__vt(1000/60);ALPHA=1;poseRig(q,rigs[2],1/60);if(i>=32&&i%4===0){shot(c2,q,n,0,n<5?0:.9,nm+' 拍手 '+(n<5?'正面 ':'斜側 ')+n);n++;}}
    out[(id||'mannequin')+'-clap']=cv2.toDataURL('image/jpeg',.9);}
  return out;}`;
const S = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 520, height: 520 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(INIT);
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForTimeout(2000);
for (let k = 0; k < 120; k++) { if (await page.evaluate('BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)')) break; await page.waitForTimeout(1000); }
await page.evaluate('S.gfx=1;applyGfx()');
await page.click('#mStart'); await page.click('#pGo'); await page.waitForTimeout(300);
await page.evaluate('human.human=false');
const r = await page.evaluate(`(${DRIVER})()`);
for (const k in r) fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(r[k].split(',')[1], 'base64'));
console.log('已拍：' + Object.keys(r).length + ' 張 → ' + OUT);
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
