// 隊友補位（2026-12-26 高手試玩：舉給我的球我不打，隊友站在 1 公尺旁邊看它落地）。參數在 data/balance.js COVERR。
//   自己隊碰過一次或兩次、球快掉下來了：該打的人（舉球員、被舉到的攻手）沒在動作或來不及 → 最近、可以碰的電腦隊友去救。
//   玩家只要有動作（按鍵、起跳、往球跑、擺接球姿勢）就算他要打，隊友不搶；就算派了人，球沒掉到 COVERR.low 以下隊友也不會碰（sim/step.js）
import { COVERR } from '../../data/balance.js';
import { BUMPY, M } from '../../data/court.js';
import { predict } from '../ball/physics.js';
import { spd } from '../player/motion.js';
import { WORLD, sd, team } from '../world.js';

// 該打的人還會不會去打
function willPlay(o,L){const B=WORLD.ball,dd=Math.hypot(o.x-L.x,o.z-L.z);if(o.stun>0)return false;
  if(o.y>0)return !o.hitDone&&B.y>o.y+(o.human?1:1.6);
  if(o.human){if(o.arm||o.loadT>0||o.lungeT>0||o.dive>0||o.swingReq||o.airReq||o.diveQ)return true;if(o.ready&&dd<1.6)return true;
    const go=((o.vx||0)*(L.x-o.x)+(o.vz||0)*(L.z-o.z))/(dd||1),mv=Math.hypot(o.vx||0,o.vz||0);
    return dd<COVERR.near?mv>.8:go>1.2&&(dd-.7)/spd(o)<L.t+.25;}
  return dd<.9||!(o.rec>0)&&(dd-.8)/spd(o)<L.t+.05;}
// 要派誰去救：回傳 {p,L} 或 null
export function coverBy(t){const B=WORLD.ball;if(B.lastTeam!==t||B.blockTouch||B.touches<1||B.touches>2)return null;
  const L=predict(BUMPY);if(!L||L.t>COVERR.look||Math.sign(L.x)!==sd(t)||Math.abs(L.x)>M.half+2.5||Math.abs(L.z)>M.wid+2.5)return null;
  const o=B.touches===1?B.setter:B.setInfo&&B.setInfo.hitter;if(o&&o!==B.lastP&&willPlay(o,L))return null;
  const arr=p=>Math.max(0,Math.hypot(p.x-L.x,p.z-L.z)-.7)/spd(p),C=team(t).filter(p=>!p.human&&p!==B.lastP&&p.y===0&&p.stun<=0&&!(p.rec>0)&&!(p.dive>0));
  const c=B.cov&&B.cov.s===B.serial&&C.includes(B.cov.p)?B.cov.p:C.length?C.reduce((a,b)=>arr(a)<=arr(b)?a:b):null;
  return c&&arr(c)<L.t+COVERR.late+.5?{p:c,L}:null;}
export const isCover=p=>{const c=WORLD.ball&&WORLD.ball.cov;return !!c&&c.s===WORLD.ball.serial&&c.p===p;};
