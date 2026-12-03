// 上傳的角色（server-skins/ → out/play/skins/extra/）的基本姿勢並排：站著（正面、側面、背面）、準備接球、跑步、起跳，一個角色一張。
// 找「身體斜斜的、站起來不自然」用。先 npm run stage，再 node tests/node/motion-extra.mjs [輸出資料夾]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { INIT } from './trace.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out', 'motion-extra'));
fs.mkdirSync(OUT, { recursive: true });
const DRIVER = `async ()=>{
  const CELL=300,out={},ids=['','b-girl'].concat(Object.keys(SKINS).filter(k=>/^b-x-/.test(k)&&SKINS[k].gltf));
  const shot=(c,p,col,ang,lab)=>{render(0);const a=p.yaw+ang;cam.position.set(p.x+Math.sin(a)*3.3,1.0,p.z+Math.cos(a)*3.3);cam.fov=40;cam.updateProjectionMatrix();cam.lookAt(p.x,.95,p.z);fxRender(0);
    const s=Math.min(g3.width,g3.height);c.drawImage(g3,(g3.width-s)/2,(g3.height-s)/2,s,s,col*CELL,0,CELL,CELL);c.fillStyle='#000a';c.fillRect(col*CELL,0,CELL,16);c.fillStyle='#fff';c.font='12px sans-serif';c.fillText(lab,col*CELL+4,12);
    c.strokeStyle='#f00';c.lineWidth=1;c.beginPath();c.moveTo(col*CELL+CELL/2,16);c.lineTo(col*CELL+CELL/2,CELL);c.stroke();};   // 紅線＝球員位置的鉛直線，看身體有沒有歪
  for(const id of ids){const nm=id?SKINS[id].name.slice(0,10):'預設人偶';
    for(const p of players){if(p.team===0){p.skinId=id||null;p.noSkin=!id;}}rebuildRigs();
    WORLD.state='play';const p=players[0];
    const reset=()=>{p.y=0;p.vy=0;p.dive=0;p.stun=0;p.rec=0;p.swing=0;p.ready=false;p.loadT=0;p.landT=0;p.x=-6;p.z=3;p.yaw=Math.PI;p.vx=0;p.vz=0;p.tx=p.x;p.tz=p.z;p.pose='idle';};
    const stepP=()=>{p.z+=p.vz/60;p.y=Math.max(0,p.y+p.vy/60);if(p.y>0)p.vy-=9.8/60;else p.vy=0;if(p.px!==undefined){p.px=p.x;p.pz=p.z;p.py=p.y;}__vt(1000/60);ALPHA=1;poseRig(p,rigs[0],1/60);};
    const cv=document.createElement('canvas');cv.width=CELL*9;cv.height=CELL;const c=cv.getContext('2d');
    reset();for(let i=0;i<60;i++)stepP();
    shot(c,p,0,0,nm+' 站著 正面');shot(c,p,1,Math.PI/2,nm+' 站著 側面');shot(c,p,2,Math.PI,nm+' 站著 背面');
    p.ready=true;p.readyT=.5;for(let i=0;i<40;i++)stepP();shot(c,p,3,0,nm+' 準備 正面');shot(c,p,4,Math.PI/2,nm+' 準備 側面');
    reset();p.vz=-5.2;for(let i=0;i<54;i++)stepP();shot(c,p,5,Math.PI/2,nm+' 跑步 側面');for(let i=0;i<7;i++)stepP();shot(c,p,6,0,nm+' 跑步 正面');
    reset();for(let i=0;i<20;i++)stepP();p.y=.01;p.vy=3.6;for(let i=0;i<20;i++)stepP();shot(c,p,7,Math.PI/2,nm+' 起跳 側面');
    for(let i=0;i<40;i++)stepP();for(let i=0;i<6;i++)stepP();shot(c,p,8,Math.PI/2,nm+' 落地後 側面');
    out[(id||'mannequin')]=cv.toDataURL('image/jpeg',.92);}
  return out;}`;
const S = await serve([ROOT, path.join(ROOT, 'out', 'play')]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(INIT);
await page.goto(`http://127.0.0.1:${S.port}/test.html`);
await page.waitForTimeout(2000);
for (let k = 0; k < 240; k++) { if (await page.evaluate(`BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)&&Object.keys(SKINS).filter(k=>/^b-x-/.test(k)).length>0&&Object.keys(SKINS).filter(k=>/^b-x-/.test(k)).every(k=>SKINS[k].gltf||SKINS[k].fail)`)) break; await page.waitForTimeout(1000); }
console.log('額外角色：' + await page.evaluate(`Object.keys(SKINS).filter(k=>/^b-x-/.test(k)).map(k=>SKINS[k].name+(SKINS[k].gltf?'':'（沒載到）')).join('、')`));
await page.evaluate('S.gfx=1;applyGfx()');
await page.click('#mStart'); await page.click('#pGo'); await page.waitForTimeout(300);
await page.evaluate('human.human=false');
const r = await page.evaluate(`(${DRIVER})()`);
for (const k in r) fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(r[k].split(',')[1], 'base64'));
console.log('已拍：' + Object.keys(r).length + ' 張 → ' + OUT);
if (errs.length) console.log('頁面錯誤：\n  ' + errs.slice(0, 5).join('\n  '));
await browser.close(); await S.close();
