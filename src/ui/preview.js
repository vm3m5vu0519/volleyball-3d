// 選角 3D 預覽、縮圖
import { $ } from '../core/dom.js';
import { CHARS } from '../data/characters.js';
import { ROLE, ROLES } from '../data/roles.js';
import { st100 } from '../data/proficiency.js';
import { CHAR_SKIN } from '../data/skins.js';
import { charOf, prep, savePrep } from '../model/lineup.js';
import { mkP } from '../sim/player/factory.js';
import { WORLD } from '../sim/world.js';
import { TS } from '../model/loadout.js';
import { findChar, profCur, profLo, profStats } from '../model/profile.js';
import { statBars } from './settings.js';
import { poseRig } from '../view/character/animator.js';
import { buildRig } from '../view/character/rig.js';
import { SKINS } from '../view/character/skins.js';
import { TH, renderer } from '../view/renderer.js';

// 選了某個球員：場上的外觀換成他的樣貌
// 在「角色外觀」頁自己指定過外觀（例如上傳的 VRM）就鎖住，換球員不會蓋掉；選「跟著球員」才解除
export function pickChar(r,cid){prep.chars[r]=cid;if(!(prep.skinPin&&prep.skinPin[r])&&CHAR_SKIN[cid])prep.skins[r]=CHAR_SKIN[cid];savePrep();}
export const PV={rend:null,sc:null,cam:null,rig:null,p:null,role:null,cid:null,orbit:0,drag:null,thumbs:{},tq:[],tT:0,rt:null};
export function pvInit(){if(PV.rend||!renderer)return;const c=$('pView');try{PV.rend=new TH.WebGLRenderer({canvas:c,antialias:true,alpha:true});}catch(e){return;}PV.rend.setClearColor(0,0);
  PV.rend.setPixelRatio(Math.min(devicePixelRatio||1,2));PV.sc=new TH.Scene();PV.bg=new TH.Color('#1b2233');   // 舞台背景是網頁的漸層（畫布透明）；做頭像時才用 PV.bg
  PV.sc.add(new TH.HemisphereLight('#f6faff','#4a5670',.8));const dl=new TH.DirectionalLight('#fff4e6',.7);dl.position.set(2,5,3);PV.sc.add(dl);
  {const rl=new TH.DirectionalLight('#6fb6ff',.9);rl.position.set(-3,2.5,-3);PV.sc.add(rl);const r2=new TH.DirectionalLight('#ff8a3a',.55);r2.position.set(3,1.5,-3);PV.sc.add(r2);}   // 背後兩盞輪廓光（藍、橘）
  const fl=new TH.Group();{const top=new TH.Mesh(new TH.CylinderGeometry(.82,.9,.09,56),new TH.MeshLambertMaterial({color:'#1c2536'}));top.position.y=-.045;fl.add(top);
    const ring=new TH.Mesh(new TH.TorusGeometry(.83,.014,8,72),new TH.MeshBasicMaterial({color:'#ff8a3a'}));ring.rotation.x=Math.PI/2;ring.position.y=.004;fl.add(ring);
    const r2=new TH.Mesh(new TH.RingGeometry(.5,.515,56),new TH.MeshBasicMaterial({color:'#4fa3ff',transparent:true,opacity:.6,side:TH.DoubleSide}));r2.rotation.x=-Math.PI/2;r2.position.y=.006;fl.add(r2);}PV.sc.add(fl);PV.fl=fl;   // 展示台：圓台＋兩圈光
  PV.cam=new TH.PerspectiveCamera(30,1,.05,50);PV.rt=new TH.WebGLRenderTarget(160,160);
  c.addEventListener('pointerdown',e=>{PV.drag=e.clientX;c.setPointerCapture(e.pointerId);});c.addEventListener('pointermove',e=>{if(PV.drag!==null){PV.orbit-=(e.clientX-PV.drag)*.01;PV.drag=e.clientX;}});
  c.addEventListener('pointerup',()=>PV.drag=null);}
// 自己的位置：顯示自己的角色檔案（外型、模型、能力）
const mine=(r,cid)=>r===prep.role&&cid==='__me'&&profCur();
// 這個位置現在的外觀（頭像用）：自己的位置看角色檔案，其他看隊友設定
export const pvFace=r=>{const pf=profCur(),id=r===prep.role&&pf?(pf.skin||CHAR_SKIN[pf.look]):(prep.skins[r]||CHAR_SKIN[prep.chars[r]]);return id&&SKINS[id]?id:'';};
export function pvSkinOf(r,cid){const pf=mine(r,cid);if(pf)return pf.skin||CHAR_SKIN[pf.look]||'__none';return(cid===prep.chars[r]&&prep.skins[r])||CHAR_SKIN[cid]||'__none';}
export function pvMakeP(r,cid){const pf=mine(r,cid),p=mkP(WORLD.ME||0,r,pf?findChar(pf.look):charOf(r,cid),false);p.x=p.z=p.y=p.ox=p.oz=p.oy=0;p.yaw=p.oyaw=0;p.skinId=pvSkinOf(r,cid);p.num=[4,1,7,3][ROLES.indexOf(r)]+(WORLD.ME?8:0);return p;}
export function pvShow(r,cid){pvInit();PV.role=r;PV.cid=cid;const pf=mine(r,cid),lo=pf&&profLo(pf);
  const c=pf?{name:pf.name,type:'自訂角色',st:profStats(pf),note:`帶上場：${TS[lo.act].name}（Q）＋${lo.pas.map(x=>TS[x].name).join('、')||'沒有被動'}`}:charOf(r,cid);
  $('pvInfo').innerHTML=`<div class="pvR"></div><div class="pvN"><b></b><span></span></div><div class="pvO"><b>${st100(Object.values(c.st).reduce((n,v)=>n+v,0)/6)}</b><small>綜合能力</small></div><div class="stats">${statBars(c.st)}</div>`;
  $('pvInfo').querySelector('b').textContent=c.name;$('pvInfo').querySelector('.pvN span').textContent=c.type;
  $('pvInfo').querySelector('.pvR').textContent=`${ROLE[r].name}${r===prep.role?'・你':''}${PV.sc?'':'（這個瀏覽器無法顯示 3D）'}`;
  pvRig();}
export function pvRig(){if(!PV.sc)return;if(PV.rig)PV.sc.remove(PV.rig.g);PV.rig=null;if(!PV.role)return;PV.p=pvMakeP(PV.role,PV.cid);PV.rig=buildRig(PV.p,PV.sc);PV.rig.aura.visible=false;}
export function pvPose(p,R,dt){p.ready=false;p.charging=false;p.y=0;p.vy=0;p.swing=0;p.pose='';p.vx=0;p.vz=0;p.oy=0;const st=WORLD.state;WORLD.state='menu';try{poseRig(p,R,dt);}catch(e){}WORLD.state=st;}
// 頭像：用同一個畫布在 160×160 的畫面外渲染、讀回像素
export function pvThumb(r,cid,sid){sid=sid||CHAR_SKIN[cid];if(!PV.sc||!sid||!SKINS[sid]||!SKINS[sid].gltf)return false;
  const p=pvMakeP(r,cid);p.skinId=sid;const R=buildRig(p,PV.sc);R.aura.visible=false;if(PV.rig)PV.rig.g.visible=false;PV.fl.visible=false;PV.sc.background=PV.bg;
  for(let i=0;i<20;i++)pvPose(p,R,1/30);R.g.updateMatrixWorld(true);const hp=new TH.Vector3();(R.glb&&R.glb.B.Head?R.glb.B.Head:R.g).getWorldPosition(hp);
  const cam=new TH.PerspectiveCamera(30,1,.05,20);cam.position.set(.18,hp.y+.12,1.05);cam.lookAt(0,hp.y+.06,0);
  PV.rend.setRenderTarget(PV.rt);PV.rend.render(PV.sc,cam);const px=new Uint8Array(160*160*4);PV.rend.readRenderTargetPixels(PV.rt,0,0,160,160,px);PV.rend.setRenderTarget(null);PV.sc.background=null;
  PV.sc.remove(R.g);if(PV.rig)PV.rig.g.visible=true;PV.fl.visible=true;
  const cv=document.createElement('canvas');cv.width=cv.height=160;const g=cv.getContext('2d'),im=g.createImageData(160,160);
  for(let y=0;y<160;y++)im.data.set(px.subarray((159-y)*640,(160-y)*640),y*640);g.putImageData(im,0,0);
  PV.thumbs[sid]=cv.toDataURL('image/jpeg',.88);document.querySelectorAll(`img[data-th="${sid}"]`).forEach(img=>{img.src=PV.thumbs[sid];img.hidden=false;const sw=img.nextElementSibling;if(sw&&sw.classList.contains('sw'))sw.hidden=true;});return true;}
export function pvFrame(dt){if(!PV.rend||($('vPrep').hidden&&$('vStage').hidden))return;const c=$('pView'),w=c.clientWidth,h=c.clientHeight;if(!w)return;
  if(PV.rend._w!==w||PV.rend._h!==h){PV.rend._w=w;PV.rend._h=h;PV.rend.setSize(w,h,false);PV.cam.aspect=w/h;PV.cam.updateProjectionMatrix();}
  // 頭像一次做一張（模型還沒載好的晚點再試）
  PV.tT-=dt;if(PV.tT<=0){PV.tT=.12;const need=ROLES.map(r=>[r,prep.chars[r],pvFace(r)]).filter(x=>x[2]&&!PV.thumbs[x[2]]);for(const [r,id,sid] of need){if(pvThumb(r,id,sid))break;}}
  if(PV.rig&&PV.p&&PV.p.skinId!=='__none'&&SKINS[PV.p.skinId]&&!PV.rig.glb)pvRig();   // 模型剛載好
  if(!PV.rig)return;PV.t=(PV.t||0)+dt;if(PV.drag!==null)PV.idle=0;else{PV.idle=(PV.idle||0)+dt;if(PV.idle>2.5)PV.orbit+=(.38*Math.sin(PV.t*.45)-PV.orbit)*Math.min(1,dt*1.2);}   // 不拖的時候正面朝前、左右慢慢擺；拖曳可以轉一圈看
  const nar=w/h<.8,dd=nar?5.8:4.05;PV.cam.position.set(Math.sin(PV.orbit)*dd,1.12,Math.cos(PV.orbit)*dd);PV.cam.lookAt(0,.9,0);pvPose(PV.p,PV.rig,dt);PV.rend.render(PV.sc,PV.cam);}

