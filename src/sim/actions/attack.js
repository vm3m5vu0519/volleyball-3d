// 扣球、吊球、過網球
import { tg } from '../../model/tune.js';
import { clamp, rnd } from '../../core/math.js';
import { BLKR, TIPR } from '../../data/balance.js';
import { LINES, M, NETH } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { pr, skM, skRk } from '../../model/loadout.js';
import { heavySpike, spikeSpeedBase } from '../../model/mechanics.js';
import { aiAim, humanAim } from './aim.js';
import { blockRead } from './block.js';
import { spinFrom } from './spin.js';
import { aiPlan, planAim, replan, softShot } from '../ai/planner.js';
import { noteAtk } from '../ai/react.js';
import { tipForget, tipSeen } from '../ai/tipRead.js';
import { SURGE_SPK } from '../ai/mood.js';
import { featSpike, featTip, lockDodge } from '../feats/effects.js';
import { aiReadBlock } from '../ai/readBlock.js';
import { driveTo, lobTo } from '../ball/physics.js';
import { attackPower } from '../duel/attackBlock.js';
import { RSTAT } from '../duel/netTouch.js';
import { doShake, pop, sigFx, slowmo, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { ms, pfx } from '../modes/stats.js';
import { hasT } from '../traits.js';
import { IO } from '../ports.js';
import { skTake } from '../skills/runtime.js';
import { ncSpike, ncSpikeTake } from '../skills/cards.js';
import { DEF6, backRow, is6 } from '../rules/rotation.js';
import { WORLD, sd, team } from '../world.js';

export function doSpike(p,q,late=0){WORLD.ball.hitK='atk';ms(p,'atk');pfx(p,'pow',1.5+2*q);if(p.y>.3)pfx(p,'jmp',1.5);
  const t=p.team,so=sd(1-t);let plan=null;
  const SK=skTake(p,['power','precise','pierce','curve']);if(SK)q=Math.max(q,SK==='power'||SK==='curve'?.85:.8);
  const NS=ncSpikeTake(p,SK),NX=ncSpike(p,NS);if(NS==='pipe')q=Math.max(q,.8); // 新卡（sim/skills/cards.js）：後排強襲、搏命重扣、連莊；沒帶的人 NS＝null、NX 全部是「不改變」
  if(!p.human&&!SK&&!NS&&lockDodge(p)){doTip(p,q);return;} // 場上解鎖：被鎖死的電腦攻手有一半機率改吊球來解開
  if(!p.human&&!SK&&!NS){plan=replan(p,p.plan||aiPlan(p));p.plan=null;if(softShot(plan.k)){p.tipAim=plan.aim;doTip(p,q,plan.k==='roll');return;}}else if(!p.human){plan=p.plan&&!softShot(p.plan.k)?p.plan:{k:'power',B:blockRead(t)};p.plan=null;}
  const a=p.human?humanAim(t):plan.aim||planAim(p,plan.k,plan.B);let d=a.d,zz=a.z;
  if(!p.human&&SK!=='precise'&&plan&&plan.k!=='deep'){const rb=aiReadBlock(p,d,zz,t);d=rb.d;zz=rb.z;if(rb.k)RSTAT[rb.k]=(RSTAT[rb.k]||0)+1;}
  const err=SK==='precise'?0:((1-q)*(p.human?.5:1.6*D(p).err)*NX.errK+NX.err0)*(1-.1*pr(p,'a_aim')); /* 新卡：搏命重扣落點會偏（errK＝1、err0＝0 時跟原本一樣） */d+=(rnd()-.5)*err;zz+=(rnd()-.5)*err*1.3;
  if(!p.human&&!SK&&!NS&&rnd()<.22*(1-q)*(1-q)*D(p).err)d+=2.4;
  // 晚打：擊球點低、錯過揮臂時機 → 球速和攻擊力下降，只能打平一點、深一點（才不會掛網）
  if(late>0)d=Math.min(M.half-.4,d+late*2.2);
  // 後排攻擊（AI）：從三公尺線後打，瞄短球的話要放慢才過得了網 → 跟真實一樣打深（6～8 公尺）
  //   深區有三個人守 → 找深區裡離防守最遠的縫
  if(!p.human&&backRow(p)){const a2=aiAim(t,true);d=Math.max(a2.d,5.8);zz=a2.z;}
  // 攔網人數：時機好的時候，沒人攔／只有一人攔可以全力打（空中等球後才打的不算）
  const nb=team(1-t).filter(b=>b.stun<=0&&b.y>.05&&Math.abs(b.x)<1.3&&Math.abs(b.z-WORLD.ball.z)<1.5).length,open=late<.3?(nb===0?1:nb===1?.5:0):0;
  const speed=(is6()?DEF6.spk:1)*(1-.25*late)*(1+.1*open)*spikeSpeedBase(p)*(.72+.42*q)*(.88+.22*(p.app||0))*(p.human?1:.9)*(SK==='power'?1+(.05+.02*skRk(p,'power'))*skM(p,'power'):1)*(1+.03*pr(p,'a_pow'))*NX.spd;
  // 左撇子：打右攻（對角）是順手邊，球速 +6%；其他位置 +3%
  const lf=hasT(p,'lefty')?(p.role==='op'?1.06:1.03):1;
  noteAtk(p,d,zz);tipForget(p);const surge=WORLD.surge&&WORLD.surge[t]>0,FT=featSpike(p); /* 場上解鎖：超快攻連動、被鎖死（sim/feats/effects.js） */driveTo(so*d,zz,speed*lf*FT.spd*(p.zone?1.25:surge?SURGE_SPK:1));p.hangT=.08; /* 覺醒：球速 ×1.25 */
  WORLD.ball.atk=true;WORLD.ball.attacker=p;WORLD.ball.reactT=WORLD.time+Math.max(.03,(is6()?DEF6.react+rnd()*.12:.07+rnd()*.08)+BLKR.read[Math.min(3,nb)]+(is6()?BLKR.read6:0))*tg('react')*(D(team(1-t).find(q=>!q.human)).react??1); /* 對方 AI 看到扣球出手後要一點反應時間才起步（以前球一出手就知道落點） */WORLD.ball.toolAim=!!(plan&&plan.k==='tool');WORLD.ball.power=attackPower(p,q,SK)-3*late+1.5*open;
  // 完美擊球：完整助跑＋時機 PERFECT＋接近最高點 → 碰到攔網時有機會把手撞開（見 duel/attackBlock.js）
  WORLD.ball.perfect=(p.app||0)>=.8&&q>=.85&&late<.15||SK==='pierce';WORLD.ball.skPower=SK==='power'||SK==='pierce';WORLD.ball.trailC=SK==='power'?'#ff9a3c':SK==='precise'?'#5ad1ff':SK==='pierce'?'#ff4f6a':SK==='curve'?'#c9bde0':null;
  WORLD.ball.power+=FT.pow;WORLD.ball.reactT=FT.react<0?WORLD.time:WORLD.ball.reactT+FT.react;if(FT.col)WORLD.ball.trailC=FT.col;if(NX!==null&&(NS||NX.pow)){WORLD.ball.power+=NX.pow;WORLD.ball.reactT+=NX.react;if(NS&&!WORLD.ball.trailC)WORLD.ball.trailC=NS==='pipe'?'#ff7b54':'#e04bff';} /* 新卡 */ // 場上解鎖：攻擊力、對方反應時間、尾跡顏色
  if(p.zone){WORLD.ball.perfect=true;WORLD.ball.power+=8;WORLD.ball.trailC='#ffd23f';WORLD.ball.reactT+=.3;} // 覺醒的扣球：一定是完美擊球（撞得開攔網）、攻擊力大增、金色尾跡
  else if(surge){WORLD.ball.power+=3;if(!WORLD.ball.trailC)WORLD.ball.trailC='#ff9a3c';} // 氣勢爆發：全隊（包含玩家）扣球變快變重、橘色尾跡
  if(q>.5)sigFx(p,p.sig&&p.sig.spk?'spk':'pen',WORLD.ball);
  {const sp=spinFrom(p,t);WORLD.ball.spS=sp.s;WORLD.ball.spT=sp.t;WORLD.ball.spX=Math.sign(WORLD.ball.x)||sd(t);if(p.human&&Math.abs(sp.s)>.35)pop(p,sp.s>0?'右旋':'左旋','#c9bde0');
    // 迴旋扣球：自動帶強烈側旋，過網位置往離最近攔網手遠的那一邊偏（duel/attackBlock.js 的 BLK.spinZ）
    if(SK==='curve'){const nb=team(1-t).filter(b=>b.stun<=0&&Math.abs(b.x)<1.6).sort((a,b)=>Math.abs(a.z-WORLD.ball.z)-Math.abs(b.z-WORLD.ball.z))[0],away=nb?Math.sign(WORLD.ball.z-nb.z)||1:(zz>WORLD.ball.z?1:-1);WORLD.ball.spS=away*(Math.sign(WORLD.ball.vx)||1)*1.25;pop(p,'迴旋！','#c9bde0');}}
  IO.skillFx(p,SK||NS);WORLD.ball.heavy=q>.85&&heavySpike(p);
  if(q>.82||p.zone){slowmo(p.zone?.22:.1);doShake(.35);IO.SFX.sup();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,5);}else{doShake(.12);IO.SFX.spike();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffffff',10,3);}
  talk(p,LINES.spike);}
// 輕打：把球輕輕推過攔網，落在準星位置（AI：攔網後方的空檔）
// long＝長吊（AI）：弧線越過攔網，落在中後場沒人的地方
export function doTip(p,q=.6,long){WORLD.ball.hitK='atk';ms(p,'atk');pfx(p,'pow',1);
  const t=p.team,so=sd(1-t);let d,z;
  if(p.human){const a=humanAim(t);d=clamp(a.d,1,M.half-.6);z=clamp(a.z,-M.wid+.4,M.wid-.4);}else if(p.tipAim){d=p.tipAim.d;z=p.tipAim.z;p.tipAim=null;}else{d=1.2+rnd()*2.4;z=(rnd()-.5)*2*(M.wid-.8);}
  const FE=skTake(p,['feint']);if(FE){q=1;WORLD.ball.reactT=WORLD.time+(.28+.1*skRk(p,'feint'))*skM(p,'feint');WORLD.ball.trailC='#ffb3e6';pop(p,'假扣真吊！','#ffb3e6');IO.skillFx(p,'feint');}
  featTip(p); /* 場上解鎖：吊球解開鎖死／看穿、舉球員的二次進攻（sim/feats/effects.js） */d+=(rnd()-.5)*(1-q)*.8;noteAtk(p,d,z,TIPR.hab);lobTo(so*d,0,z,Math.max(WORLD.ball.y+.45,NETH+.8));WORLD.ball.tip=true;tipSeen(p);pop(p,long?'長吊':'輕打','#ffffff');IO.SFX.hit();}
export function doOver(p,q){const so=sd(1-p.team),a=!p.human&&rnd()<.5?aiAim(p.team,true):null; /* AI 推過網：一半會找對方後場沒人的地方 */lobTo(so*(a?Math.min(a.d,7.6):4+rnd()*3.5),0,a?a.z:(rnd()-.5)*2*(M.wid-1),4.0);WORLD.ball.free=true;talk(p,'過去！');IO.SFX.hit();}
