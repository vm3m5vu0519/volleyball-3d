// 每一格更新球員：移動、跳躍、硬直
import { angDiff, angLerp, clamp } from '../../core/math.js';
import { SPACE } from '../../data/balance.js';
import { M, PG } from '../../data/court.js';
import { INTENT, moveOf } from '../intent.js';
import { doJump } from './jump.js';
import { pGravK, spd } from './motion.js';
import { IO } from '../ports.js';
import { KP } from '../skills/kit.js';
import { pfRun } from '../modes/stats.js';
import { WORLD, sd, tnet } from '../world.js';
import { pwHeld } from '../modes/power.js';


export function updatePlayer(p,dt){
  for(const k of ['swing','talkT','touchFx'])if(p[k]>0)p[k]-=dt;
  if(p.pop&&(p.pop.t-=dt)<=0)p.pop=null;
  if(p.armT>0&&(p.armT-=dt)<=0)p.arm=null;
  if(p.jumpAt&&WORLD.time>=p.jumpAt){p.jumpAt=0;doJump(p,false,0);}
  if(p.loadT>0){p.loadT-=dt;if(p.loadT<=0&&p.y===0){p.run=p.loadApp||0;doJump(p,true);}}
  if(p.landT>0)p.landT-=dt;
  let dvx=0,dvz=0;
  if(p.stun>0)p.stun-=dt;
  else if(p.dive>0){const kp=p.diveT-p.dive>.22&&(p.kGet||KP(p,'div').getup);p.dive-=dt*(kp?3:1);if(p.dive<=0){if(p.kGet)p.kGet=0;p.rec=kp?.04:.15;p.vx=p.vz=0;}} /* 技能「撲完馬上起身」：撲出去 0.22 秒後（球已經碰到了）剩下的倒地時間快兩倍 */
  else if(p.rec>0){p.rec-=dt;p.vx*=.8;p.vz*=.8;}
  else if(WORLD.pw&&pwHeld(p))p.lungeT=0;   // 超能力排球：瞬間移動之後停一下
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
  // 打到球之後照樣滯空、慢慢落下（2026-12-26 使用者：「扣球變了很多，參考以前的」；中間有一版打到球就加快落下，人在空中從 39 格變 23 格，已還原）
  if(p.y>0&&p.jk!=='blk'&&WORLD.state!=='serve'&&(p.hitDone||WORLD.ball&&WORLD.ball.lastP===p&&!WORLD.ball.toss))p.airHit=true;else if(p.y<=0)p.airHit=false;
  if(p.y>0||p.vy>0){p.vy-=PG*pGravK(p.vy,p.hangT,p.jk)*dt;p.y+=p.vy*dt;
    if(p.y<=0){p.y=0;p.vy=0;p.app=0;p.plan=null;p.jset=null;p.assist=false;p.landT=p.jk==='blk'?.1:.2;p.jk='';p.charging=false;p.swingReq=null;if(!p.act||['jump','spike','block','serve'].includes(p.act.slot))IO.actKey(p,'land',.02);}}
  else{const toward=p.vx*tnet(p.team);p.run=toward>1.6?Math.min(1,p.run+dt*2.2):Math.max(0,p.run-dt*3);}
  const ux=p.x,uz=p.z,lim=M.half+M.gx-1,s=sd(p.team),zl=M.wid+M.gz-1;   /* 牆在 |x|=half+7、|z|=wid+6：以前可以走到牆上甚至穿過去（z 到 wid+6.5），鏡頭跟到牆外就看到牆的背面，整個畫面全黑 */p.x=s<0?clamp(p.x,-lim,-.3):clamp(p.x,.3,lim);p.z=clamp(p.z,-zl,zl);
  if(WORLD.state==='serve'&&p===WORLD.server&&(!WORLD.ball.toss||p.y<=0)){const lx=M.half+(WORLD.ball.toss?.15:.4);p.x=s<0?Math.min(p.x,-lx):Math.max(p.x,lx);}   /* 拋球後：腳還在地上就不能踩進場內（.15＝身體中心，腳尖剛好在線後）；跳起來之後落進場內是合法的 */
  if(p.y<=0){if(Math.abs(p.x-ux)>1e-5)p.vx=0;if(Math.abs(p.z-uz)>1e-5)p.vz=0;}   // 被底線、球網、牆擋住：速度歸零，腳不會原地空跑
  const toNet=p.team?-Math.PI/2:Math.PI/2,sp=Math.hypot(p.vx,p.vz);let want=toNet;
  if(p.dive>0)want=Math.atan2(p.vx,p.vz);
  else if(WORLD.state==='play'&&Math.sign(WORLD.ball.x)===s&&Math.hypot(WORLD.ball.x-p.x,WORLD.ball.z-p.z)<3.5&&p.y===0)want=Math.atan2(WORLD.ball.x-p.x,WORLD.ball.z-p.z);
  else if(sp>2.5&&p.y===0&&(p.vx*tnet(p.team))>-sp*.3)want=Math.atan2(p.vx,p.vz);
  if(!p.human&&p.y>0&&p.plan&&p.plan.aim){p.airT=(p.airT||0)+dt;want=Math.atan2(sd(1-p.team)*p.plan.aim.d-p.x,p.plan.aim.z-p.z);}
  if(p.human&&p.dive<=0){if(p.y>0)want=INTENT.cur.yaw;else if(p.ready&&WORLD.state==='play')want=Math.atan2(WORLD.ball.x-p.x,WORLD.ball.z-p.z);else if(sp>.5)want=Math.atan2(p.vx,p.vz);else want=p.yaw;}
  else if(Math.abs(angDiff(toNet,want))>1.7)want=toNet+Math.sign(angDiff(toNet,want))*1.7;
  p.yaw=angLerp(p.yaw,want,Math.min(1,dt*(p.dive>0?20:p.human?16:12)));}
// 同隊的人不能站進彼此的身體裡（2026-12-25 使用者：找穿模）：兩個人靠到 SPACE.body（data/balance.js）內就慢慢推開，每一格最多推 9 公分（跑步一格約 8 公分，推得比跑得慢會擋不住），看起來是側一步，不是瞬移
//   玩家不動、電腦讓開（不改玩家的操作）；要去碰球的人少讓；有人趴在地上時，站著的電腦從他身上讓開。推的量太小不影響打球，但兩個攔網的不會再疊在一起
export const APART=SPACE.body;
// 有人撲在地上（身體是一條 1.5 公尺的線）：站在旁邊的電腦球員往側邊讓開，不要踩在他身上；玩家自己控制的不動
function stepOff(d,p){if(p.human||p.y>.3)return;const fx=Math.sin(d.yaw),fz=Math.cos(d.yaw),rx=p.x-d.x,rz=p.z-d.z,u=clamp(rx*fx+rz*fz,-.8,.7);let sx=rx-fx*u,sz=rz-fz*u,l=Math.sqrt(sx*sx+sz*sz);if(l>=SPACE.lie)return;if(l<.02){sx=fz;sz=-fx;l=1;}
  const m=Math.min(.09,(SPACE.lie-l)*.5)/l;p.x+=sx*m;p.z+=sz*m;if(Math.abs(p.x)<.3)p.x=p.team===0?-.3:.3;}
export function keepApart(){const L=WORLD.players;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];if(a.team!==b.team||Math.abs(a.y-b.y)>1.4)continue;const la=a.dive>0||a.rec>0,lb=b.dive>0||b.rec>0;if(la&&lb)continue;if(la||lb){stepOff(la?a:b,la?b:a);continue;}if(a.stun>0||b.stun>0)continue;
    let dx=b.x-a.x,dz=b.z-a.z,d=Math.sqrt(dx*dx+dz*dz);if(d>=APART)continue;if(d<.02){dx=0;dz=i%2?1:-1;d=1;}
    const B=WORLD.ball,busy=p=>p.human?0:B&&(B.setter===p&&B.touches===1||B.setInfo&&B.setInfo.hitter===p&&B.touches===2||B.call&&B.call[p.team]===p&&B.lastTeam!==p.team||p===WORLD.server&&WORLD.state==='serve')?.25:1,wa=busy(a),wb=busy(b),w=wa+wb;if(!w)continue;
    const m=Math.min(.09,(APART-d)*.5);dx*=m/d/w;dz*=m/d/w;a.x-=dx*wa;a.z-=dz*wa;b.x+=dx*wb;b.z+=dz*wb;for(const p of [a,b])if(Math.abs(p.x)<.3)p.x=p.team===0?Math.min(p.x,-.3)||-.3:Math.max(p.x,.3);}}
