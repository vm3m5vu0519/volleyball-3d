// 「模型與動作」頁：開頁、右邊抽屜、每一格要做的事
import { onAcc } from '../../view/character/accessories.js';
import { $ } from '../../core/dom.js';
import { TH } from '../../view/renderer.js';
import { show } from '../screens.js';
import { lbAccInit, lbAccPanel } from './acc.js';
import { lbHead, lbRestand, lbStale, lbStand } from './actor.js';
import { lbDrive, lbDriveAt, lbDriveOff } from './drive.js';
import { lbHitDraw, lbKnock } from './hit.js';
import { lbKeysClear, lbKeysInit, lbKeysOpen, lbOnEsc } from './keys.js';
import { lbBoneStep, lbLookInit } from './look.js';
import { lbModelStep, lbModels, lbModelsInit } from './models.js';
import { lbPaint, lbPlayerInit, lbStep } from './player.js';
import { lbCamera, lbCamHome, lbStage } from './stage.js';
import { LB, LBH, lbOn, lbSet } from './state.js';
import { lbVideoInit, lbVideoOpen } from './video.js';

const LB_DRAWERS={lbTools:'lbToolB',lbModels:'lbModelB',lbVideo:'lbVideoB'};let lbHv=null,lbFirst=true;
// 右邊一次只開一個抽屜
export function lbDrawer(id,on){for(const k in LB_DRAWERS){const v=k===id&&on;$(k).hidden=!v;$(LB_DRAWERS[k]).setAttribute('aria-expanded',String(v));lbSet(LB_DRAWERS[k],v);}$('vLab').classList.toggle('drw',!!(id&&on));if(on&&id==='lbModels'){lbModels();lbAccPanel();}if(on&&id==='lbVideo')lbVideoOpen();}
const lbTouchUi=()=>matchMedia('(max-height:480px)').matches;   // 手機橫向的版面（跟 shell.html 的樣式同一個條件）
export function openLab(d){show('vLab');const ok=lbStage();$('lbNo3d').hidden=ok;if(!ok)return;LB.near=false;lbSet('lbNear',false);lbCamHome();if(lbFirst||lbStale())lbStand();lbDrawer(d||'',!!d);if(lbFirst){lbFirst=false;lbKeysOpen(!lbTouchUi()&&!d&&innerWidth>=1100,false);}lbPaint();if(document.activeElement)document.activeElement.blur();}
// 從別的地方進來：直接開到對應的抽屜
export const openSkin=()=>openLab('lbModels'),openMocap=()=>openLab('lbVideo');
function lbLeave(){lbKeysClear();if(lbDrive.on){lbDriveOff();}show('vMenu');}
// 沒被面板蓋住的範圍（每半秒量一次就好；開關面板時馬上量）
const lbBx={l:0,r:0,b:0,t:0,k:''};function lbBox(){const v=$('vLab'),k=v.className+innerWidth+'x'+innerHeight,n=performance.now();if(k===lbBx.k&&n-lbBx.t<400)return lbBx;lbBx.k=k;lbBx.t=n;const W=innerWidth,H=innerHeight,R=id=>{const r=$(id).getBoundingClientRect();return r.width?r:null;};
  let d=null;for(const x in LB_DRAWERS)d=d||R(x);lbBx.r=d&&d.width<W*.7?W-d.left:0;const ks=R('lbKeys'),pad=lbTouchUi();lbBx.l=!pad&&ks&&W-lbBx.r<1180?ks.right:0;
  const b=R('lbBottom'),nv=R('lbNav');lbBx.b=b?H-b.top:0;if(!pad)v.style.setProperty('--bb',(nv?H-nv.top:0)+'px');else v.style.removeProperty('--bb');if(pad&&ks)lbBx.b=20;return lbBx;}
export function labFrame(dt){if(!lbOn()||!LB.rend)return;if(lbStale())lbStand();if(!LB.rig)return;lbModelStep(dt);const wide=lbStep(dt);if(!lbHv)lbHv=new TH.Vector3();
  if(lbCamera(dt,lbBox(),lbDriveAt(),lbHead(lbHv),wide,lbKnock())){lbBoneStep();lbHitDraw();LB.rend.render(LB.sc,LB.cam);}}
export function init_ui_lab(){lbPlayerInit();lbKeysInit();lbLookInit();lbModelsInit();onAcc(lbRestand);lbAccInit();lbVideoInit();
  for(const k in LB_DRAWERS)$(LB_DRAWERS[k]).onclick=()=>lbDrawer(k,$(k).hidden);
  $('lbNear').onclick=()=>{LB.near=!LB.near;lbSet('lbNear',LB.near);lbCamHome();};$('lbBack').onclick=lbLeave;
  lbOnEsc(()=>{const d=Object.keys(LB_DRAWERS).find(k=>!$(k).hidden);if(lbDrive.on)lbKeysOpen(false);else if(d)lbDrawer(d,false);else lbLeave();});}
LBH.drawer=lbDrawer;
