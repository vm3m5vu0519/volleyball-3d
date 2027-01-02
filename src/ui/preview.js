// 選角 3D 預覽、縮圖
import { artOfChar } from '../data/lobbyArt.js';
import { $ } from '../core/dom.js';
import { ROLE, ROLES } from '../data/roles.js';
import { st100 } from '../data/proficiency.js';
import { CHAR_SKIN, TEMP_SKINS } from '../data/skins.js';
import { charOf, mateId, mateSkin, prep, savePrep } from '../model/lineup.js';
import { mkP } from '../sim/player/factory.js';
import { WORLD } from '../sim/world.js';
import { TS } from '../model/loadout.js';
import { findChar, profCur, profLo, profStats } from '../model/profile.js';
import { statBars } from './settings.js';
import { liveArt, liveSet } from '../view/liveArt.js';
import { ballGeo, bTex } from '../view/ball.js';
import { BODYV } from '../view/size.js';
import { poseRig } from '../view/character/animator.js';
import { buildRig, dropRig } from '../view/character/rig.js';
import { SKINS } from '../view/character/skins.js';
import { OUTM, TH, renderer } from '../view/renderer.js';

// 選了某個球員：場上的外觀換成他的樣貌
// 在「角色外觀」頁自己指定過外觀（例如上傳的 VRM）就鎖住，換球員不會蓋掉；選「跟著球員」才解除
export function pickChar(r,cid){prep.chars[r]=cid;(prep.pick=prep.pick||{})[r]=1;   /* 自己點選的：就算跟自己同一位也照他的（lineup.js mateId） */if(!(prep.skinPin&&prep.skinPin[r])&&CHAR_SKIN[cid])prep.skins[r]=CHAR_SKIN[cid];savePrep();}
export const PV={rend:null,sc:null,cam:null,rig:null,p:null,role:null,cid:null,orbit:0,drag:null,thumbs:{},tq:[],tT:0,rt:null};
export function pvInit(){if(PV.rend||!renderer)return;const c=$('pView');try{PV.rend=new TH.WebGLRenderer({canvas:c,antialias:true,alpha:true});}catch(e){return;}PV.rend.setClearColor(0,0);
  PV.rend.setPixelRatio(Math.min(devicePixelRatio||1,2));PV.sc=new TH.Scene();PV.bg=new TH.Color('#1b2233');   // 舞台背景是網頁的漸層（畫布透明）；做頭像時才用 PV.bg
  PV.sc.add(new TH.HemisphereLight('#f6faff','#4a5670',.8));const dl=new TH.DirectionalLight('#fff4e6',.7);dl.position.set(2,5,3);PV.sc.add(dl);
  {const rl=new TH.DirectionalLight('#6fb6ff',.9);rl.position.set(-3,2.5,-3);PV.sc.add(rl);const r2=new TH.DirectionalLight('#ff8a3a',.55);r2.position.set(3,1.5,-3);PV.sc.add(r2);}   // 背後兩盞輪廓光（藍、橘）
  const fl=new TH.Group();{const top=new TH.Mesh(new TH.CylinderGeometry(.82,.9,.09,56),new TH.MeshLambertMaterial({color:'#1c2536'}));top.position.y=-.045;fl.add(top);
    const ring=new TH.Mesh(new TH.TorusGeometry(.83,.014,8,72),new TH.MeshBasicMaterial({color:'#ff8a3a'}));ring.rotation.x=Math.PI/2;ring.position.y=.004;fl.add(ring);
    const r2=new TH.Mesh(new TH.RingGeometry(.5,.515,56),new TH.MeshBasicMaterial({color:'#4fa3ff',transparent:true,opacity:.6,side:TH.DoubleSide}));r2.rotation.x=-Math.PI/2;r2.position.y=.006;fl.add(r2);}PV.sc.add(fl);PV.fl=fl;   // 展示台：圓台＋兩圈光
  PV.cam=new TH.PerspectiveCamera(PV_FOV,1,.05,50);PV.rt=new TH.WebGLRenderTarget(512,512);
  c.addEventListener('pointerdown',e=>{PV.drag=e.clientX;PV.far=0;c.setPointerCapture(e.pointerId);});c.addEventListener('pointermove',e=>{if(PV.drag!==null){PV.far+=Math.abs(e.clientX-PV.drag);PV.orbit-=(e.clientX-PV.drag)*.01;PV.drag=e.clientX;}});
  c.addEventListener('pointerup',()=>{if(PV.drag!==null&&PV.far<6&&PV.act)PV.act.pick();PV.drag=null;});c.addEventListener('pointercancel',()=>PV.drag=null);}   // 沒有拖動＝點了一下模型：他有反應
const PV_FOV=23,PV_MIN=1.8*BODYV;   // 展示台鏡頭：約 60 mm；人高 1.8 公尺以下都用同一個距離，矮的人看起來就是比較矮
// 人的展示動作（view/showcase.js，跟比賽的動作分開；app/wire.js 接上 PV.make，免得互相 import）、手上的球
function pvAct(){PV.act=null;if(!PV.rig)return;const a=PV.make&&PV.make(PV.rig,PV.p);if(!a||!a.ok)return;a.still=matchMedia('(prefers-reduced-motion:reduce)').matches;PV.act=a;a.pick();if(PV.ball)PV.ball.visible=false;}
// 球等真的要拿才建：比賽裡站著的人用 three.js 的物件編號錯開呼吸（R.g.id%7），選角時多建物件會讓編號位移
function pvMakeBall(){PV.ball=new TH.Mesh(ballGeo(1,10),new TH.MeshPhongMaterial({map:bTex,shininess:18,specular:new TH.Color('#2a2a2a'),emissive:new TH.Color('#2a2a2a')}));PV.ball.add(new TH.Mesh(ballGeo(1.05,8),OUTM));PV.sc.add(PV.ball);}
function pvBall(){const b=PV.act&&PV.act.ball;if(b&&b.on&&!PV.ball)pvMakeBall();const m=PV.ball;if(!m)return;m.visible=!!b&&b.on&&PV.rig.g.visible;if(!m.visible)return;m.position.copy(b.p);m.scale.setScalar(b.r);m.rotation.set(0,b.spin,.35,'ZYX');}
// 離開展示台、出賽頁：人和球收掉，下次進來重建（頭像小圖留著）
export function pvFree(){if(!PV.rend)return;if(PV.rig)dropRig(PV.rig,PV.sc);PV.rig=PV.act=PV.p=null;PV.role=null;if(PV.ball){PV.sc.remove(PV.ball);PV.ball.traverse(o=>{if(o.geometry)o.geometry.dispose();});PV.ball.material.dispose();PV.ball=null;}PV.rend.renderLists.dispose();}
// 自己的位置：顯示自己的角色檔案（外型、模型、能力）
const mine=(r,cid)=>r===prep.role&&cid==='__me'&&profCur();
// 這個位置現在的外觀（頭像用）：自己的位置看角色檔案，其他看隊友設定
export const pvFace=r=>{const pf=profCur(),id=r===prep.role&&pf?(pf.skin||CHAR_SKIN[pf.look]):(mateSkin(r)||CHAR_SKIN[mateId(r)]);return id&&SKINS[id]?id:'';};
export function pvSkinOf(r,cid){const pf=mine(r,cid);if(pf)return pf.skin||CHAR_SKIN[pf.look]||'__none';return(cid===mateId(r)&&mateSkin(r))||CHAR_SKIN[cid]||'__none';}
export function pvMakeP(r,cid){const pf=mine(r,cid),p=mkP(WORLD.ME||0,r,pf?findChar(pf.look):charOf(r,cid),false);p.x=p.z=p.y=p.ox=p.oz=p.oy=0;p.yaw=p.oyaw=0;p.skinId=pvSkinOf(r,cid);{const a=artOfChar(p.ch.id);p.num=a?a.no:1;}   /* 名冊上的背號 */return p;}
export function pvShow(r,cid){pvInit();PV.role=r;PV.cid=cid;const pf=mine(r,cid),lo=pf&&profLo(pf);
  const c=pf?{name:pf.name,type:'自訂角色',st:profStats(pf),note:`帶上場：${TS[lo.act].name}（Q）＋${lo.pas.map(x=>TS[x].name).join('、')||'沒有被動'}`}:charOf(r,cid);
  $('pvInfo').innerHTML=`<div class="pvR"></div><div class="pvN"><b></b><span></span></div><div class="pvO"><b>${st100(Object.values(c.st).reduce((n,v)=>n+v,0)/6)}</b><small>綜合能力</small></div><div class="stats">${statBars(c.st)}</div>`;
  $('pvInfo').querySelector('b').textContent=c.name;$('pvInfo').querySelector('.pvN span').textContent=c.type;
  $('pvInfo').querySelector('.pvR').textContent=`${ROLE[r].name}${r===prep.role?'・你':''}${PV.sc?'':'（這個瀏覽器無法顯示 3D）'}`;
  pvRig();}
// 選角和展示台：這個人有立繪、穿的是自己的外觀，就放會動的立繪；換成別的外觀（自己上傳的模型…）或展示台按了「3D 模型」才看 3D
export const pvArtNow=()=>{const pf=PV.role&&mine(PV.role,PV.cid);if(!PV.role)return null;const id=pvSkinOf(PV.role,PV.cid);return skinArt(id)||(id==='__none'||(pf?!pf.skin:!mateSkin(PV.role))?artOfChar(pf?pf.look:PV.cid):null);};
const pvLive=()=>PV.show3d&&!$('vStage').hidden?null:pvArtNow();
function pvLiveSync(){const e=$('pvLive'),a=pvLive();if(!e)return false;e.hidden=!a;$('pView').style.visibility=a?'hidden':'';if(a){let c=e.querySelector('canvas');if(!c||e.dataset.id!==a.id){e.innerHTML='';c=liveArt(a);e.dataset.id=a.id;e.style.setProperty('--fx',a.face[0]);e.style.setProperty('--ar',a.w/a.h);e.style.setProperty('--ac',a.color);e.appendChild(c);}else liveSet(c,a);const h=$('pvArt');if(h)h.classList.remove('on');}return!!a;}
// 這個 3D 模型是哪位原創角色（有立繪的才有）
export const skinArt=id=>{const s=TEMP_SKINS.find(x=>x.id===id),o=s&&(s.ch?s:TEMP_SKINS.find(x=>x.id===s.of));return o&&o.ch?artOfChar(o.ch):null;};
// 模型還沒載好：舞台上先放這個角色自己的立繪，不要出現別人或素色人偶；載好之後淡出
function pvHold(on){const e=$('pvArt');if(!e)return false;const pf=PV.role&&mine(PV.role,PV.cid),a=on&&PV.role?(pf?(pf.skin?skinArt(pf.skin):artOfChar(pf.look)):artOfChar(PV.cid)):null;if(a)e.style.backgroundImage=`url(${a.url})`;e.classList.toggle('on',!!a);return!!a;}
const pvWaits=id=>!!id&&id!=='__none'&&!(SKINS[id]&&(SKINS[id].gltf||SKINS[id].fail));
export function pvRig(){pvLiveSync();if(!PV.sc){pvHold(true);return;}dropRig(PV.rig,PV.sc);PV.rig=null;if(!PV.role)return;PV.p=pvMakeP(PV.role,PV.cid);PV.rig=buildRig(PV.p,PV.sc);PV.rig.aura.visible=false;{const w=pvWaits(PV.p.skinId),art=pvHold(w);PV.wait=w?art?40:6:0;PV.rig.g.visible=!PV.wait;}pvAct();   // 有立繪頂著最多等 40 秒，沒有立繪的等 6 秒
  PV.src=SKINS[PV.p.skinId]&&SKINS[PV.p.skinId].gltf||null;}
export function pvPose(p,R,dt){p.ready=false;p.charging=false;p.y=0;p.vy=0;p.swing=0;p.pose='';p.vx=0;p.vz=0;p.oy=0;const st=WORLD.state;WORLD.state='menu';try{poseRig(p,R,dt);}catch(e){}WORLD.state=st;}
// 頭像：在 512×512 的畫面外渲染、讀回像素，再縮成 256（邊緣才平滑）
export function pvThumb(r,cid,sid){sid=sid||CHAR_SKIN[cid];if(!PV.sc||!sid||!SKINS[sid]||!SKINS[sid].gltf)return false;
  const p=pvMakeP(r,cid);p.skinId=sid;const R=buildRig(p,PV.sc);R.aura.visible=false;if(PV.rig)PV.rig.g.visible=false;PV.fl.visible=false;PV.sc.background=PV.bg;
  for(let i=0;i<20;i++)pvPose(p,R,1/30);R.g.updateMatrixWorld(true);const hp=new TH.Vector3();(R.glb&&R.glb.B.Head?R.glb.B.Head:R.g).getWorldPosition(hp);
  const cam=new TH.PerspectiveCamera(30,1,.05,20);cam.position.set(.18,hp.y+.12,1.05);cam.lookAt(0,hp.y+.06,0);
  PV.rend.setRenderTarget(PV.rt);PV.rend.render(PV.sc,cam);const px=new Uint8Array(512*512*4);PV.rend.readRenderTargetPixels(PV.rt,0,0,512,512,px);PV.rend.setRenderTarget(null);PV.sc.background=null;
  dropRig(R,PV.sc);if(PV.rig)PV.rig.g.visible=!(PV.wait>0);PV.fl.visible=true;
  const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d'),im=g.createImageData(512,512);
  for(let y=0;y<512;y++)im.data.set(px.subarray((511-y)*2048,(512-y)*2048),y*2048);g.putImageData(im,0,0);
  const sm=document.createElement('canvas');sm.width=sm.height=256;{const q=sm.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(cv,0,0,256,256);}
  PV.thumbs[sid]=sm.toDataURL('image/jpeg',.9);document.querySelectorAll(`img[data-th="${sid}"]`).forEach(img=>{img.src=PV.thumbs[sid];img.hidden=false;const sw=img.nextElementSibling;if(sw&&sw.classList.contains('sw'))sw.hidden=true;});return true;}
export function pvFrame(dt){if(!PV.rend)return;if($('vPrep').hidden&&$('vStage').hidden){if(PV.rig)pvFree();return;}const c=$('pView'),w=c.clientWidth,h=c.clientHeight;if(!w)return;
  if(PV.rend._w!==w||PV.rend._h!==h){PV.rend._w=w;PV.rend._h=h;PV.rend.setSize(w,h,false);PV.cam.aspect=w/h;PV.cam.updateProjectionMatrix();}
  // 頭像一次做一張（模型還沒載好的晚點再試）
  PV.tT-=dt;if(PV.tT<=0){PV.tT=.12;const need=ROLES.map(r=>[r,mateId(r),pvFace(r)]).filter(x=>x[2]&&!PV.thumbs[x[2]]);for(const [r,id,sid] of need){if(pvThumb(r,id,sid))break;}}
  if(PV.rig&&PV.p&&PV.p.skinId!=='__none'&&SKINS[PV.p.skinId]&&SKINS[PV.p.skinId].gltf&&PV.src!==SKINS[PV.p.skinId].gltf)pvRig();   // 模型剛載好
  if(pvLiveSync()||!PV.rig)return;if(PV.wait>0){PV.wait-=dt;if(PV.wait<=0){PV.rig.g.visible=true;pvHold(false);if(PV.act)PV.act.pick();}else if(pvSkinOf(PV.role,PV.cid)!==PV.p.skinId){pvRig();return;}}   // 等的時候對應換了人（載不到、退回別的模型）就重來
  PV.t=(PV.t||0)+dt;const A=PV.act,home=A&&A.S.cam||0;if(PV.drag!==null)PV.idle=0;else{PV.idle=(PV.idle||0)+dt;if(PV.idle>2.5&&!(A&&A.act))PV.orbit+=(home+.26*Math.sin(PV.t*.45)-PV.orbit)*Math.min(1,dt*1.2);}   // 不拖的時候左右慢慢擺、播小動作時停住；拖曳可以轉一圈看
  // 鏡頭：全身（頭髮、球、腳、手肘）都在畫面裡，上下各留一點；手機寬度時底下那排按鈕會蓋到腳，多讓出 60 像素
  const G=PV.rig.glb,H=G&&G.body?G.body.top*G.body.u*G.m.scale.x:1.78,hi=A&&A.ball.on?Math.max(H,A.ball.p.y+A.ball.r):H;PV.hi=PV.hs!==PV.rig?hi:PV.hi+(hi-PV.hi)*Math.min(1,dt*3);PV.hs=PV.rig;
  const T=Math.tan(PV_FOV*Math.PI/360),top=Math.max(PV_MIN,PV.hi)+.1,bf=w<640?60/h:.05,bot=-top*bf/(1-bf),dd=Math.max((top-bot)/2/T,.56/T/PV.cam.aspect),cy=(top+bot)/2;PV.cam.position.set(Math.sin(PV.orbit)*dd,cy+.1,Math.cos(PV.orbit)*dd);PV.cam.lookAt(0,cy,0);
  if(A){const o=Math.atan2(Math.sin(PV.orbit),Math.cos(PV.orbit)),k=Math.abs(o);A.lookTo=Math.max(-22,Math.min(22,o*57.3))*Math.max(0,Math.min(1,(2.2-k)/.9));A.update(Math.min(dt,.05));A.finish(dt);pvBall();}else pvPose(PV.p,PV.rig,dt);PV.rend.render(PV.sc,PV.cam);}
