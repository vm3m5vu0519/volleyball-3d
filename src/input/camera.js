// 鏡頭角度 CAMC 與滑鼠轉鏡頭
import { angDiff, clamp } from '../core/math.js';
import { g3, mouse } from './devices.js';
import { S } from '../model/settings.js';
import { PRES } from '../sim/pres.js';
import { inMatch } from '../sim/world.js';

export const CAMC={camYaw:Math.PI/2,camPitch:.3,camFwd:{x:1,z:0},camYawT:Math.PI/2,camPitchT:.3};
// 開放世界式視角：滑鼠直接轉鏡頭（點一下畫面會鎖定游標）；畫面中央的準星就是扣球、發球的落點
// 只在滑鼠鎖定時轉鏡頭（沒鎖定時游標會停在畫面邊緣，轉起來很怪）；忽略鎖定瞬間偶發的大跳動；用很短的平滑讓轉動不會太猛
export let lockT=0;
export function camLook(dt){const k=1-Math.exp(-dt*18);CAMC.camYaw+=angDiff(CAMC.camYaw,CAMC.camYawT)*k;CAMC.camPitch+=(CAMC.camPitchT-CAMC.camPitch)*k;}

export function init_input_camera(){
document.addEventListener('pointerlockchange',()=>{lockT=performance.now();CAMC.camYawT=CAMC.camYaw;CAMC.camPitchT=CAMC.camPitch;});
g3.addEventListener('mousemove',e=>{mouse.in=true;if(!inMatch()||PRES.paused||document.pointerLockElement!==g3)return;
  const mx=e.movementX||0,my=e.movementY||0;if(performance.now()-lockT<120||Math.abs(mx)>180||Math.abs(my)>180)return;
  if(mx||my)CAMC.manT=performance.now();CAMC.camYawT-=mx*.0017*S.sens;CAMC.camPitchT=clamp(CAMC.camPitchT+my*.0013*S.sens,(S.cam|0)===3?-1.3:-.2,1.05);/* 第一人稱可以抬頭看高球 */});
g3.addEventListener('mouseleave',()=>{mouse.in=false;});
}
