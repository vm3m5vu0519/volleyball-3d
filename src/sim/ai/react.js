// AI 讀人：看對手的習慣和當下的動作做反應。隊友和對手的 AI 用同一套，對象是真人或 AI 都一樣。
//   攻擊習慣：記住每位攻手最近幾次打到哪裡，老是打同一個地方，攔網和防守會慢慢往那邊收
//   看肩膀：攻手起跳後身體朝哪邊，攔網手往那條球路靠
//   看起跳：球快到了攻手還站在地上＝打不了重扣，攔網不跳、防守往前收
//   提早起跳：舉球前就有攻手起跳（快攻或假動作），網前的攔網手有時會跟著跳
import { clamp, rnd } from '../../core/math.js';
import { D } from '../../data/difficulty.js';
import { HANDUP, M, PG } from '../../data/court.js';
import { aiBlockJumpMul, aiBlockTimingSpread } from '../../model/mechanics.js';
import { tg } from '../../model/tune.js';
import { predict } from '../ball/physics.js';
import { jumpProf } from '../player/motion.js';
import { WORLD, sd, team } from '../world.js';
import { hasT } from '../../data/traits.js';

export const RSTAT2={commit:0,free:0,replan:0,setRead:0}; // 測試用：各種反應發生的次數
// 攻擊習慣（指數平均）：d 離網距離、z 左右、sp 落點分散的程度；n 次數
export function noteAtk(p,d,z){const T=p.tend||(p.tend={n:0,d,z,sp:3});
  if(T.n>0){T.sp+=(Math.hypot(d-T.d,z-T.z)-T.sp)*.35;T.d+=(d-T.d)*.35;T.z+=(z-T.z)*.35;}T.n++;}
// 有把握的程度 c（0～1）：至少看過 3 球，而且落點集中（分散超過 2.5 公尺就當作沒有固定習慣）
export function tendOf(h){const T=h&&h.tend;if(!T||T.n<3)return null;const c=clamp((T.n-2)/3,0,1)*clamp(1.15-T.sp/2.2,0,1);return c>.05?{c,d:T.d,z:T.z}:null;}
// 攻手站在 hz、打向習慣落點時，球大約從網子的哪裡過
export const tendCross=(h,T)=>{const hx=Math.max(.6,Math.abs(h.x));return h.z+(T.z-h.z)*hx/(hx+T.d);};
// 看肩膀：空中的攻手身體朝向延伸到網子的位置（真人＝鏡頭方向，AI＝起跳時決定的落點方向）
export function shoulderZ(h){const sx=Math.sin(h.yaw),cz=Math.cos(h.yaw);if(sx*-sd(h.team)<.25)return null; /* 沒有朝對面 */
  return clamp(h.z+cz/Math.abs(sx)*Math.abs(h.x),h.z-1.3,h.z+1.3);}
// 看起跳：球已經在往下掉、馬上就到站著伸手的高度，攻手還在地上 → 這球跳不起來扣，是推過來的球（每一球每隊判斷一次，八成看得出來）
export function freeRead(t,h){const B=WORLD.ball;if(!h||h.y>.05||h.jumpAt>0||h.loadT>0||B.vy>=0)return false;
  const L=predict(HANDUP+.2);if(L&&L.t>jumpProf(h,.6).tApex*.55)return false;
  if(!B.freeRd||B.freeRd.s!==B.serial)B.freeRd={s:B.serial};if(B.freeRd[t]===undefined){B.freeRd[t]=rnd()<.8;if(B.freeRd[t])RSTAT2.free++;}return B.freeRd[t];}
// 提早起跳：一傳還在飛、對方攻手（不是舉球員）已經在網前起跳 → 離他最近的攔網手有時跟著跳（跟錯了就來不及攔真正的攻手）
export function commitBlock(t,front){const B=WORLD.ball,o=1-t,fk=team(o).find(q=>q!==B.setter&&q.role!=='set'&&q.y>.05&&q.vy>0&&Math.abs(q.x)<2.8);if(!fk)return;
  const b=front.filter(b=>!b.human&&!hasT(b,'reader')&&b.y===0&&!(b.jumpAt>0)&&b.stun<=0&&Math.abs(b.x)<1.4&&b.commitS!==B.passSer&&Math.abs(b.z-fk.z)<1.8).sort((a,c)=>Math.abs(a.z-fk.z)-Math.abs(c.z-fk.z))[0];if(!b)return;
  b.commitS=B.passSer;if(rnd()>.42*tg('fake')*D(b).blk*aiBlockJumpMul(b))return;RSTAT2.commit++;
  const th=fk.vy/PG,tb=jumpProf(b,0,'blk').tApex;b.jumpAt=WORLD.time+Math.max(.02,th-tb+.2+(rnd()-.5)*aiBlockTimingSpread(b));}
// 場上某個落點有多空：離最近的防守者幾公尺（站在網前跳起來攔網的人不算）
export function openAt(t,d,z){const x=sd(1-t)*d;let m=9;for(const q of team(1-t)){if(q.stun>0||q.y>.3&&Math.abs(q.x)<1.5)continue;m=Math.min(m,Math.hypot(q.x-x,q.z-z));}return m;}
// 在一塊區域裡找最空的點（試 n 個）
export function openSpot(t,d0,d1,n=4,zw=M.wid-.8){let best=null,bs=-1;for(let i=0;i<n;i++){const d=d0+rnd()*(d1-d0),z=(rnd()-.5)*2*zw,s=openAt(t,d,z)+rnd()*.6;if(s>bs){bs=s;best={d,z};}}return best;}
