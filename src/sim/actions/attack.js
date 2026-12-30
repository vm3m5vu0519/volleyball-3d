// 扣球、吊球、過網球
import { tg } from '../../model/tune.js';
import { clamp, rnd } from '../../core/math.js';
import { BLKR, TIPR } from '../../data/balance.js';
import { LINES, M, NETH } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { heavySpike, spikeSpeedBase } from '../../model/mechanics.js';
import { aiAim, humanAim } from './aim.js';
import { blockRead } from './block.js';
import { spinFrom } from './spin.js';
import { aiPlan, planAim, replan, softShot } from '../ai/planner.js';
import { habCell, noteAtk } from '../ai/react.js';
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
import { K, kAtk, kCalm, kHasNow, kOk } from '../skills/kit.js';
import { TS } from '../../model/loadout.js';
import { WORLD, sd, team } from '../world.js';
import { pwHit, pwHitSpd, pwTipApex } from '../modes/power.js';
import { pwPlan } from '../ai/powerAI.js';

// 技能看的情況：這一下是什麼球路、面前幾個人攔（sim/skills/kit.js 的條件用）
const kSpk=(p,t,d,z,late=0)=>{const B=WORLD.ball,I=B.setInfo;return{type:I&&I.hitter===p?I.type:'',nb:team(1-t).filter(b=>b.stun<=0&&b.y>.05&&Math.abs(b.x)<1.3&&Math.abs(b.z-B.z)<1.5).length,d,z,bz:B.z,ovr:B.touches===1,cell:habCell(d,z),late};};
// 發動中的扣球技能，這一球的球路、起跳條件對得上（電腦才會照著打重扣，不改成吊球）
const kHold=(p,t)=>kHasNow(p,'spk')&&Object.keys(p.skS).some(id=>{const s=TS[id];return s&&s.ev&&s.ev.spk&&(!s.if||kOk(p,s.if.filter(c=>!/^!?(line|cross|deep|short|edge|same|other)$/.test(c)),kSpk(p,t)));});
export function doSpike(p,q,late=0){WORLD.ball.hitK='atk';ms(p,'atk');pfx(p,'pow',1.5+2*q);if(p.y>.3)pfx(p,'jmp',1.5);
  const t=p.team,so=sd(1-t);let plan=null;
  const SK=!p.human&&kHold(p,t);
  if(!p.human&&!SK&&lockDodge(p)){doTip(p,q);return;} // 場上解鎖：被鎖死的電腦攻手有一半機率改吊球來解開
  if(!p.human&&!SK){plan=replan(p,p.plan||aiPlan(p));if(WORLD.pw)plan=pwPlan(p,plan);p.plan=null;if(softShot(plan.k)){p.tipAim=plan.aim;doTip(p,q,plan.k==='roll');return;}}else if(!p.human){plan=p.plan&&!softShot(p.plan.k)?p.plan:{k:'power',B:blockRead(t)};p.plan=null;}
  const a=p.human?humanAim(t):plan.aim||planAim(p,plan.k,plan.B);let d=a.d,zz=a.z;
  if(!p.human&&plan&&plan.k!=='deep'){const rb=aiReadBlock(p,d,zz,t);d=rb.d;zz=rb.z;if(rb.k)RSTAT[rb.k]=(RSTAT[rb.k]||0)+1;}
  // 角色技能（sim/skills/kit.js）：這一下的加成；身上沒有技能時 X 是空的、每一項都是「不改變」
  const X=K(p,'spk',kSpk(p,t,d,zz,late));if(X.floor)q=Math.max(q,X.floor);if(X.q)q=clamp(q+X.q,0,1);
  const err=((1-q)*(p.human?.5:1.6*D(p).err)+(X.wild||0))*Math.max(0,1-(X.aim||0));d+=(rnd()-.5)*err;zz+=(rnd()-.5)*err*1.3;
  if(!p.human&&!SK&&rnd()<.22*(1-q)*(1-q)*D(p).err)d+=2.4;
  // 晚打：擊球點低、錯過揮臂時機 → 球速和攻擊力下降，只能打平一點、深一點（才不會掛網）
  if(late>0)d=Math.min(M.half-.4,d+late*2.2);
  // 攔網人數：時機好的時候，沒人攔／只有一人攔可以全力打（空中等球後才打的不算）
  const nb=team(1-t).filter(b=>b.stun<=0&&b.y>.05&&Math.abs(b.x)<1.3&&Math.abs(b.z-WORLD.ball.z)<1.5).length,open=late<.3?(nb===0?1:nb===1?.5:0):0;
  const speed=(1-.25*late)*(1+.1*open)*spikeSpeedBase(p)*(.72+.42*q)*(.88+.22*(p.app||0))*(p.human?1:.9)*(1+(X.spd||0)+setK(p,'hs'));
  // 左撇子：打右攻（對角）是順手邊，球速 +6%；其他位置 +3%
  const lf=hasT(p,'lefty')?(p.role==='op'?1.06:1.03):1;
  noteAtk(p,d,zz);kAtk(p,'spk',habCell(d,zz));tipForget(p);const surge=WORLD.surge&&WORLD.surge[t]>0,FT=featSpike(p); /* 場上解鎖：超快攻連動、被鎖死（sim/feats/effects.js） */driveTo(so*d,zz,speed*lf*FT.spd*(p.zone?1.25:surge?SURGE_SPK:1)*(WORLD.pw?pwHitSpd(p):1));p.hangT=.08; /* 覺醒：球速 ×1.25 */
  WORLD.ball.atk=true;WORLD.ball.attacker=p;WORLD.ball.reactT=WORLD.time+Math.max(.03,.07+rnd()*.08+BLKR.read[Math.min(3,nb)])*tg('react')*(D(team(1-t).find(q=>!q.human)).react??1); /* 對方 AI 看到扣球出手後要一點反應時間才起步（以前球一出手就知道落點） */WORLD.ball.toolAim=!!(plan&&plan.k==='tool');WORLD.ball.kPow=(X.pow||0)+setK(p,'hp');WORLD.ball.power=attackPower(p,q)-3*late+1.5*open+WORLD.ball.kPow;
  // 完美擊球：完整助跑＋時機 PERFECT＋接近最高點 → 碰到攔網時有機會把手撞開（見 duel/attackBlock.js）
  WORLD.ball.perfect=(p.app||0)>=.8&&q>=.85&&late<.15;WORLD.ball.kSmash=!WORLD.ball.perfect&&!!X.smash;if(X.smash)WORLD.ball.perfect=true;WORLD.ball.kTool=!!X.tool;const AK=X.act&&TS[X.act[0]];WORLD.ball.skPower=!!(AK&&(X.spd||X.pow||X.smash));WORLD.ball.trailC=AK?AK.col:null;
  {const lt=(X.late||0)+setK(p,'hl');if(lt)WORLD.ball.reactT+=lt*(lt>0&&kCalm(1-t,{v:speed,att:p,type:WORLD.ball.setInfo?WORLD.ball.setInfo.type:''})?.3:1);}
  WORLD.ball.power+=FT.pow;WORLD.ball.reactT=FT.react<0?WORLD.time:WORLD.ball.reactT+FT.react;if(FT.col)WORLD.ball.trailC=FT.col;// 場上解鎖：攻擊力、對方反應時間、尾跡顏色
  if(p.zone){WORLD.ball.perfect=true;WORLD.ball.power+=8;WORLD.ball.trailC='#ffd23f';WORLD.ball.reactT+=.3;} // 覺醒的扣球：一定是完美擊球（撞得開攔網）、攻擊力大增、金色尾跡
  else if(surge){WORLD.ball.power+=3;if(!WORLD.ball.trailC)WORLD.ball.trailC='#ff9a3c';} // 氣勢爆發：全隊（包含玩家）扣球變快變重、橘色尾跡
  if(WORLD.pw)pwHit(p);   // 超能力排球：準備好的火球、分身球在這裡帶出去
  if(q>.5)sigFx(p,p.sig&&p.sig.spk?'spk':'pen',WORLD.ball);
  {const sp=spinFrom(p,t);WORLD.ball.spS=sp.s;WORLD.ball.spT=sp.t+(X.drop?.9:0);WORLD.ball.spX=Math.sign(WORLD.ball.x)||sd(t);if(p.human&&Math.abs(sp.s)>.35)pop(p,sp.s>0?'右旋':'左旋','#c9bde0');
    // 迴旋扣球：自動帶強烈側旋，過網位置往離最近攔網手遠的那一邊偏（duel/attackBlock.js 的 BLK.spinZ）
    if(X.spin){const nb=team(1-t).filter(b=>b.stun<=0&&Math.abs(b.x)<1.6).sort((a,b)=>Math.abs(a.z-WORLD.ball.z)-Math.abs(b.z-WORLD.ball.z))[0],away=nb?Math.sign(WORLD.ball.z-nb.z)||1:(zz>WORLD.ball.z?1:-1);WORLD.ball.spS=away*(Math.sign(WORLD.ball.vx)||1)*1.25;pop(p,'迴旋！','#c9bde0');}}
  if(AK)IO.skillFx(p,AK.id);WORLD.ball.heavy=q>.85&&heavySpike(p)||!!X.heavy;
  if(q>.82||p.zone){slowmo(p.zone?.22:.1);doShake(.35);IO.SFX.sup();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,5);}else{doShake(.12);IO.SFX.spike();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffffff',10,3);}
  talk(p,LINES.spike);}
// 輕打：把球輕輕推過攔網，落在準星位置（AI：攔網後方的空檔）
// long＝長吊（AI）：弧線越過攔網，落在中後場沒人的地方
// 舉球員用技能舉的球（set.js finishSet 記在 setInfo.k）：接到這球的攻手才有
const setK=(p,k)=>{const I=WORLD.ball.setInfo;return I&&I.k&&I.hitter===p&&I.k[k]||0;};
export function doTip(p,q=.6,long){WORLD.ball.hitK='atk';ms(p,'atk');pfx(p,'pow',1);
  const t=p.team,so=sd(1-t);let d,z;
  if(p.human){const a=humanAim(t);d=clamp(a.d,1,M.half-.6);z=clamp(a.z,-M.wid+.4,M.wid-.4);}else if(p.tipAim){d=p.tipAim.d;z=p.tipAim.z;p.tipAim=null;}else{d=1.2+rnd()*2.4;z=(rnd()-.5)*2*(M.wid-.8);}
  const X=K(p,'tip',kSpk(p,t,d,z)),AK=X.act&&TS[X.act[0]];if(X.floor)q=Math.max(q,X.floor);if(X.late)WORLD.ball.reactT=WORLD.time+X.late*(kCalm(1-t,{tip:true,att:p})?.3:1);if(AK){WORLD.ball.trailC=AK.col;IO.skillFx(p,AK.id);}
  featTip(p); /* 場上解鎖：吊球解開鎖死／看穿、舉球員的二次進攻（sim/feats/effects.js） */d+=(rnd()-.5)*(1-q)*.8*Math.max(0,1-(X.aim||0));noteAtk(p,d,z,TIPR.hab);kAtk(p,'tip');{const a=X.fast?Math.max(WORLD.ball.y+.2,NETH+.5):Math.max(WORLD.ball.y+.45,NETH+.8);lobTo(so*d,0,z,WORLD.pw?pwTipApex(p,d,z,a):a);}/* 超能力排球：吊球會從冰牆上面過 */WORLD.ball.tip=true;tipSeen(p);pop(p,long?'長吊':'輕打','#ffffff');IO.SFX.tip();}
export function doOver(p,q){const so=sd(1-p.team),a=!p.human&&rnd()<.5?aiAim(p.team,true):null; /* AI 推過網：一半會找對方後場沒人的地方 */lobTo(so*(a?Math.min(a.d,7.6):4+rnd()*3.5),0,a?a.z:(rnd()-.5)*2*(M.wid-1),4.0);WORLD.ball.free=true;talk(p,'過去！');IO.SFX.hit();}
