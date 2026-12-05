// 每一格更新球員：移動、跳躍、硬直
import { angDiff, angLerp, clamp } from '../../core/math.js';
import { M, PG } from '../../data/court.js';
import { INTENT, moveOf } from '../intent.js';
import { doJump } from './jump.js';
import { pGravK, spd } from './motion.js';
import { IO } from '../ports.js';
import { pfRun } from '../modes/stats.js';
import { WORLD, sd, tnet } from '../world.js';


export function updatePlayer(p,dt){
  for(const k of ['swing','talkT','touchFx'])if(p[k]>0)p[k]-=dt;
  if(p.pop&&(p.pop.t-=dt)<=0)p.pop=null;
  if(p.armT>0&&(p.armT-=dt)<=0)p.arm=null;
  if(p.jumpAt&&WORLD.time>=p.jumpAt){p.jumpAt=0;doJump(p,false,0);}
  if(p.loadT>0){p.loadT-=dt;if(p.loadT<=0&&p.y===0){p.run=p.loadApp||0;doJump(p,true);}}
  if(p.landT>0)p.landT-=dt;
  let dvx=0,dvz=0;
  if(p.stun>0)p.stun-=dt;
  else if(p.dive>0){const kp=p.skS&&p.skS.kipup&&p.diveT-p.dive>.3;p.dive-=dt*(kp?2:1);if(p.dive<=0){p.rec=kp?.04:.15;p.vx=p.vz=0;}} /* 鯉魚打挺：撲出去 0.3 秒後（球已經碰到了）剩下的倒地時間快一倍 */
  else if(p.rec>0){p.rec-=dt;p.vx*=.8;p.vz*=.8;}
  else if(p.lungeT>0){p.lungeT-=dt;dvx=p.vx;dvz=p.vz;}
  else if(p.human){if(WORLD.state==='point')dvx=dvz=0;else{const iv=moveOf(INTENT.cur),s=spd(p)*(p.ready?.62:1)*(p.loadT>0?.3:1)*(p.landT>0?.45:1);dvx=iv.x*s;dvz=iv.z*s;}}
  else{const dx=p.tx-p.x,dz=p.tz-p.z,l=Math.hypot(dx,dz),s=spd(p);if(l>.06){dvx=dx/l*Math.min(s,l*5);dvz=dz/l*Math.min(s,l*5);}}
  if(p.dive<=0&&p.stun<=0){
    if(p.y>0){if(p.human){const iv=moveOf(INTENT.cur);p.vx+=iv.x*3.2*dt;p.vz+=iv.z*3.2*dt;}}
    else{const k=Math.min(1,dt*(p.human?24:16));p.vx+=(dvx-p.vx)*k;p.vz+=(dvz-p.vz)*k;}}
  if(p.stun>0||p.dive>0){p.vx*=1-dt*1.2;p.vz*=1-dt*1.2;}
  if(p.y>0&&p.dive<=0&&p.stun<=0&&(p.vy<0||p.hitDone)){const k=Math.max(0,1-dt*4);p.vx*=k;p.vz*=k;} // 落下、擊球後：水平速度很快減掉，不會一路往前滑
  p.x+=p.vx*dt;p.z+=p.vz*dt;if(p.y<=0&&WORLD.state==='play')pfRun(p,Math.hypot(p.vx,p.vz)*dt);
  if(p.hangT>0)p.hangT-=dt;
  if(p.y>0||p.vy>0){p.vy-=PG*pGravK(p.vy,p.hangT,p.jk)*dt;p.y+=p.vy*dt;
    if(p.y<=0){p.y=0;p.vy=0;p.app=0;p.plan=null;p.jset=null;p.assist=false;p.landT=p.jk==='blk'?.1:.2;p.jk='';p.charging=false;p.swingReq=null;if(!p.act||['jump','spike','block','serve'].includes(p.act.slot))IO.actKey(p,'land',.02);}}
  else{const toward=p.vx*tnet(p.team);p.run=toward>1.6?Math.min(1,p.run+dt*2.2):Math.max(0,p.run-dt*3);}
  const lim=M.half+M.gx-1,s=sd(p.team),zl=M.wid+M.gz-1;   /* 牆在 |x|=half+7、|z|=wid+6：以前可以走到牆上甚至穿過去（z 到 wid+6.5），鏡頭跟到牆外就看到牆的背面，整個畫面全黑 */p.x=s<0?clamp(p.x,-lim,-.3):clamp(p.x,.3,lim);p.z=clamp(p.z,-zl,zl);
  if(WORLD.state==='serve'&&p===WORLD.server&&(!WORLD.ball.toss||p.y<=0)){const lx=M.half+(WORLD.ball.toss?.15:.4);p.x=s<0?Math.min(p.x,-lx):Math.max(p.x,lx);}   /* 拋球後：腳還在地上就不能踩進場內（.15＝身體中心，腳尖剛好在線後）；跳起來之後落進場內是合法的 */
  const toNet=p.team?-Math.PI/2:Math.PI/2,sp=Math.hypot(p.vx,p.vz);let want=toNet;
  if(p.dive>0)want=Math.atan2(p.vx,p.vz);
  else if(WORLD.state==='play'&&Math.sign(WORLD.ball.x)===s&&Math.hypot(WORLD.ball.x-p.x,WORLD.ball.z-p.z)<3.5&&p.y===0)want=Math.atan2(WORLD.ball.x-p.x,WORLD.ball.z-p.z);
  else if(sp>2.5&&p.y===0&&(p.vx*tnet(p.team))>-sp*.3)want=Math.atan2(p.vx,p.vz);
  if(!p.human&&p.y>0&&p.plan&&p.plan.aim){p.airT=(p.airT||0)+dt;want=Math.atan2(sd(1-p.team)*p.plan.aim.d-p.x,p.plan.aim.z-p.z);}
  if(p.human&&p.dive<=0){if(p.y>0)want=INTENT.cur.yaw;else if(p.ready&&WORLD.state==='play')want=Math.atan2(WORLD.ball.x-p.x,WORLD.ball.z-p.z);else if(sp>.5)want=Math.atan2(p.vx,p.vz);else want=p.yaw;}
  else if(Math.abs(angDiff(toNet,want))>1.7)want=toNet+Math.sign(angDiff(toNet,want))*1.7;
  p.yaw=angLerp(p.yaw,want,Math.min(1,dt*(p.dive>0?20:p.human?16:12)));}
