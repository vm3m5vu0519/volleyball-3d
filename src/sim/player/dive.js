// 飛撲救球
import { skHas } from '../skills/runtime.js';
import { clamp } from '../../core/math.js';
import { LINES } from '../../data/court.js';
import { pr } from '../../model/loadout.js';
import { diveRange, diveSpeedCap } from '../../model/mechanics.js';
import { predict } from '../ball/physics.js';
import { sigFx, talk } from '../feedback.js';
import { pfx } from '../modes/stats.js';
import { IO } from '../ports.js';
import { WORLD, sd } from '../world.js';

export function startDive(p,L,sp){pfx(p,'spd',2);sigFx(p,'dive');IO.actKey(p,'dive',.25);if(p.human||Math.hypot(p.x-WORLD.human.x,p.z-WORLD.human.z)<6)IO.SFX.squeak();const dx=L.x-p.x,dz=L.z-p.z,l=Math.hypot(dx,dz)||1;sp=sp||Math.min(8,l/.35);p.vx=dx/l*sp;p.vz=dz/l*sp;p.dive=.4;p.diveT=.4;p.yaw=Math.atan2(dx,dz);talk(p,LINES.dive);}
// 玩家飛撲：照球到達的時間算速度，身體滑到「手剛好在球下面」的位置；球還太遠時先記下來，時機到了自動撲出去
export function diveCan(p){return WORLD.state==='play'&&WORLD.ball&&!(WORLD.ball.lastTeam===p.team&&(WORLD.ball.lastP===p||WORLD.ball.touches>=3));}
export function tryDive(p){if(!diveCan(p))return false;const L=predict(.45);if(!L||Math.sign(L.x)!==sd(p.team))return false;const dd=Math.hypot(L.x-p.x,L.z-p.z);
  if(dd<1.0||dd>diveRange(p)*(1+.06*pr(p,'d_dive'))*(skHas(p,'guard')?1.35:1)*(skHas(p,'step')?1.25:skHas(p,'kipup')?1.15:1))return false;if(L.t>.72){p.diveQ={s:WORLD.ball.serial,until:WORLD.time+1.6};return true;}humanDive(p,L);return true;}
export function humanDive(p,L){const dx=L.x-p.x,dz=L.z-p.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,reach=.85,dist=Math.max(0,l-reach),t=Math.max(.16,L.t-.04),k=1.2;
  let v=dist*k/(1-Math.exp(-k*t));v=Math.min(diveSpeedCap(p),Math.max(3,v));p.diveQ=null;startDive(p,L,v);p.vx=ux*v;p.vz=uz*v;p.dive=p.diveT=clamp(L.t+.18,.45,.95);p.diveAim=L;p.arm='rcv';p.armT=p.dive+.05;}
