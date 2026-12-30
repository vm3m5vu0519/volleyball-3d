// 起跳、跳躍輔助
import { clamp } from '../../core/math.js';
import { HANDUP, NETH, PG } from '../../data/court.js';
import { isQ } from '../../data/sets.js';
import { predict } from '../ball/physics.js';
import { heightAfter, jumpProf, timeToApex } from './motion.js';
import { ms } from '../modes/stats.js';
import { sigFx } from '../feedback.js';
import { IO } from '../ports.js';
import { WORLD, sd } from '../world.js';
import { pwHeld } from '../modes/power.js';

// 一傳好的快攻：中間手（或打快攻的人）跳得比較高，打點高一點比較不容易被攔、可以打的角度多（玩家和 AI 同一條規則）
//   一傳 A（>0.72）多 QB_H 公尺，0.6～0.72 七成，0.45～0.6（還能打快攻）三成五；看這球的暗號（一傳在飛）或已經舉出的球路
export const QB_H=.3;
export const qbK=pq=>(pq??0)>.72?1:(pq??0)>.6?.7:(pq??0)>.45?.35:0;
export function quickBoost(p,pq){const B=WORLD.ball;if(!B||WORLD.state!=='play'||B.lastTeam!==p.team)return 0;pq=pq??B.passQ??0;
  const q=B.touches===1?(B.setPlan&&B.setPlan.h===p&&isQ(B.setPlan.type)||B.quickMB===p):B.touches===2&&B.setInfo&&B.setInfo.hitter===p&&isQ(B.setInfo.type);
  return q?qbK(pq):0;}
export function doJump(p,keepV,app){if(p.y>0||p.dive>0||p.rec>0||p.stun>0||WORLD.pw&&pwHeld(p))return;p.jumpN=(p.jumpN||0)+1;
  // 攔網跳：網前、球不是自己隊的（或按的是攔網鍵）→ 不滯空、落得快
  const blkJ=WORLD.state==='play'&&Math.abs(p.x)<1.6&&WORLD.ball&&(p.blkKey||WORLD.ball.lastTeam!==p.team&&Math.sign(WORLD.ball.x)!==sd(p.team));p.jk=blkJ?'blk':'';if(blkJ)sigFx(p,p.sig&&p.sig.stuff?'stuff':'wall');else if(WORLD.state==='play')sigFx(p,'vert');p.blkKey=false;if(blkJ&&WORLD.ball.lastTeam!==null&&WORLD.ball.lastTeam!==p.team)ms(p,'bj');
  if(blkJ&&IO.MOCAP.block){const c=IO.MOCAP.block;IO.playAct(p,'block',Math.max(0,IO.clipKey(c)-.3),{hold:IO.clipKey(c),until:()=>p.y<=0&&p.vy<=0});}
  else if(!(p.act&&p.act.slot==='jump'))IO.actKey(p,'jump',.02);
  p.app=blkJ?0:app??p.run;p.run=0;p.jx=p.x; /* 起跳位置（技能的「離網幾公尺起跳」條件看這個，sim/skills/kit.js） */p.vy=jumpProf(p,p.app,p.jk).v;if(!blkJ){const qb=quickBoost(p);if(qb){p.vy=Math.sqrt(p.vy*p.vy+2*PG*QB_H*qb);p.qBoost=qb;}else p.qBoost=0;}if(!keepV){p.vx=0;p.vz=0;}else{p.vx*=.5;p.vz*=.5;}p.hitDone=false;p.swingReq=null;p.prevD=9;p.hoverT=0;jumpAssist(p);}
// 起跳自動修正：攻手對準擊球點、攔網對準球過網的位置；起跳後玩家還能用方向鍵微調
export function jumpAssist(p){const tA=timeToApex(p)||.3;
  // 一傳還在飛（還沒舉）時起跳的攻手（快攻提早跳、假跳）不往一傳的球修正，不然會在空中被拉到舉球員那邊、離網 3 公尺才打；跳舉的舉球員照舊
  if(WORLD.state==='play'&&WORLD.ball.lastTeam===p.team&&WORLD.ball.touches>=1&&Math.sign(WORLD.ball.x)===sd(p.team)&&!(WORLD.ball.touches===1&&WORLD.ball.setter!==p)){
    const Lh=predict(heightAfter(p,tA)+HANDUP-.05);if(!Lh)return;const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),tx=Lh.x-fx*.3,tz=Lh.z-fz*.3,tt=Math.max(.2,Math.min(tA+.08,Lh.t));
    let vx=(tx-p.x)/tt,vz=(tz-p.z)/tt;const l=Math.hypot(vx,vz),mx=p.human?5.5:5;if(l>mx){vx*=mx/l;vz*=mx/l;}p.vx=vx;p.vz=vz;p.assist=true;}
  else if(WORLD.state==='play'&&WORLD.ball.lastTeam!==p.team&&Math.abs(p.x)<1.6){const L=predict(NETH+.3),tz=L?L.z:WORLD.ball.z;p.vz=clamp((tz-p.z)/tA,p.human?-1.3:-2.5,p.human?1.3:2.5);p.vx=0;p.assist=true;}}

// 空中按攻擊＝出手。球已經在手邊就馬上打；還沒到就等球過來，在球最靠近手的那一刻自動打到（球會被吸到手上）。
export const b0read={s:-1,e:{}};export const JSTAT={};
// 擊球品質看「時機」：在跳躍最高點、球剛好到手邊最好。
export const MAGNET=2.4;
// 不是給你的球（隊友舉給別人的、一傳正要到舉球員手上的）：吸球範圍縮到手真的搆得到的距離，跟對方打過來的球一樣。
//   2026-12-02 使用者：「球到舉球員手上的時候我就可以跑到舉球員附近吸球然後扣殺」「舉的球不是給我，我也可以在一定範圍內把他吸過來扣」
export const MAGNET_STEAL=1;
