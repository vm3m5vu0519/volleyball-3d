// 扣球、吊球、過網球
import { clamp, rnd } from '../../core/math.js';
import { LINES, M, NETH } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { pr, skM, skRk } from '../../model/loadout.js';
import { heavySpike, spikeSpeedBase } from '../../model/mechanics.js';
import { humanAim } from './aim.js';
import { blockRead } from './block.js';
import { spinFrom } from './spin.js';
import { aiPlan, planAim } from '../ai/planner.js';
import { aiReadBlock } from '../ai/readBlock.js';
import { driveTo, lobTo } from '../ball/physics.js';
import { attackPower } from '../duel/attackBlock.js';
import { RSTAT } from '../duel/netTouch.js';
import { doShake, pop, slowmo, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { IO } from '../ports.js';
import { skTake } from '../skills/runtime.js';
import { WORLD, sd } from '../world.js';

export function doSpike(p,q){
  const t=p.team,so=sd(1-t);let plan=null;
  const SK=skTake(p,['power','precise']);if(SK)q=Math.max(q,SK==='power'?.85:.8);
  if(!p.human&&!SK){plan=p.plan||aiPlan(p);p.plan=null;if(plan.k==='tip'){p.tipAim=plan.aim;doTip(p,q);return;}}else if(!p.human){plan=p.plan&&p.plan.k!=='tip'?p.plan:{k:'power',B:blockRead(t)};p.plan=null;}
  const a=p.human?humanAim(t):plan.aim||planAim(p,plan.k,plan.B);let d=a.d,zz=a.z;
  if(!p.human&&SK!=='precise'&&plan&&plan.k!=='deep'){const rb=aiReadBlock(p,d,zz,t);d=rb.d;zz=rb.z;if(rb.k)RSTAT[rb.k]=(RSTAT[rb.k]||0)+1;}
  const err=SK==='precise'?0:(1-q)*(p.human?.5:1.6*D(p).err)*(1-.1*pr(p,'a_aim'));d+=(rnd()-.5)*err;zz+=(rnd()-.5)*err*1.3;
  if(!p.human&&!SK&&rnd()<.22*(1-q)*(1-q)*D(p).err)d+=2.4;
  const speed=spikeSpeedBase(p)*(.72+.42*q)*(.88+.22*(p.app||0))*(p.human?1:.9)*(SK==='power'?1+(.05+.02*skRk(p,'power'))*skM(p,'power'):1)*(1+.03*pr(p,'a_pow'));
  driveTo(so*d,zz,speed);p.hangT=.08;
  WORLD.ball.atk=true;WORLD.ball.attacker=p;WORLD.ball.toolAim=!!(plan&&plan.k==='tool');WORLD.ball.power=attackPower(p,q,SK);WORLD.ball.skPower=SK==='power';WORLD.ball.trailC=SK==='power'?'#ff9a3c':SK==='precise'?'#5ad1ff':null;
  {const sp=spinFrom(p,t);WORLD.ball.spS=sp.s;WORLD.ball.spT=sp.t;WORLD.ball.spX=Math.sign(WORLD.ball.x)||sd(t);if(p.human&&Math.abs(sp.s)>.35)pop(p,sp.s>0?'右旋':'左旋','#c9bde0');}
  IO.skillFx(p,SK);WORLD.ball.heavy=q>.85&&heavySpike(p);
  if(q>.82){slowmo(.1);doShake(.35);IO.SFX.sup();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,5);}else{doShake(.12);IO.SFX.spike();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffffff',10,3);}
  talk(p,LINES.spike);}
// 輕打：把球輕輕推過攔網，落在準星位置（AI：攔網後方的空檔）
export function doTip(p,q=.6){
  const t=p.team,so=sd(1-t);let d,z;
  if(p.human){const a=humanAim(t);d=clamp(a.d,1,M.half-.6);z=clamp(a.z,-M.wid+.4,M.wid-.4);}else if(p.tipAim){d=p.tipAim.d;z=p.tipAim.z;p.tipAim=null;}else{d=1.2+rnd()*2.4;z=(rnd()-.5)*2*(M.wid-.8);}
  d+=(rnd()-.5)*(1-q)*.8;lobTo(so*d,0,z,Math.max(WORLD.ball.y+.45,NETH+.8));WORLD.ball.tip=true;pop(p,'輕打','#ffffff');IO.SFX.hit();}
export function doOver(p,q){const so=sd(1-p.team);lobTo(so*(4+rnd()*3.5),0,(rnd()-.5)*2*(M.wid-1),4.0);WORLD.ball.free=true;talk(p,'過去！');IO.SFX.hit();}
