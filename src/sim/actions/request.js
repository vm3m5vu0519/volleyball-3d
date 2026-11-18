// 攻手要球
import { SFX } from '../../audio/synth.js';
import { say } from '../feedback.js';
import { WORLD } from '../world.js';

export const REQ_T=['auto','high','fast','quick'];export const REQ_N={auto:'自動',high:'高球',fast:'平快',quick:'快攻'};
export function reqStep(p,dir){const i=REQ_T.indexOf(p.reqType||'auto');p.reqType=REQ_T[(i+dir+REQ_T.length)%REQ_T.length];
  if(p===WORLD.human)say('要球：'+REQ_N[p.reqType]+(p.reqType==='quick'?'（快攻要先衝到網前、早一點起跳）':''),'#c9f0ff');SFX.call&&SFX.call();}
