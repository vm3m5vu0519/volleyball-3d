// 真人玩家的輸入 → 動作（地面、空中）
import { clamp, lerp } from '../../core/math.js';
import { BR, BUMPY, G, HANDUP, OVERY, PG } from '../../data/court.js';
import { touch } from '../actions/pass.js';
import { REQ_N, reqStep } from '../actions/request.js';
import { SERVEN, SRV_SWING, jumpSrv, srvContact, srvHand, srvReqStep, srvStep, startToss } from '../actions/serve.js';
import { setPhase, setTypeStep } from '../actions/set.js';
import { predict } from '../ball/physics.js';
import { sayTo, talk } from '../feedback.js';
import { INTENT, moveOf } from '../intent.js';
import { diveCan, humanDive, tryDive } from './dive.js';
import { MAGNET, MAGNET_STEAL, doJump } from './jump.js';
import { pGravK } from './motion.js';
import { IO } from '../ports.js';
import { skActivate } from '../skills/runtime.js';
import { pwPress } from '../ai/powerAI.js';
import { WORLD, sd, tnet } from '../world.js';

function pickSet(p){if(setPhase(p)||(p.role==='set'&&(WORLD.state==='play'||WORLD.state==='serve'))){const now=setPhase(p);if(INTENT.cur.T('stype'))setTypeStep(p,1);for(const [k,r] of [['s1','oh'],['s2','mb'],['s3','op']])if(INTENT.cur.T(k)){p.setPick={s:now?WORLD.ball.passSer:-1,r};IO.SFX.call&&IO.SFX.call();}}}
// 玩家扣球：符合擊球條件的那一刻先算好品質和早晚，手臂揮完（從按下算起 AIR_SWING 秒，早就按了的最少 AIR_MIN 秒）才真的打出去，這段時間球順著進到手上。以前按下去同一格球就瞬間吸到手上
//   2026-12-26 使用者：「扣球變了很多，參考以前的」→ 兩個都設 0＝跟以前一樣，條件符合的那一格就打出去
export const AIR_SWING=0,AIR_MIN=0;
function airReqStep(p){const r=p.airReq,B=WORLD.ball,dt=1/60;if(!p.swingReq||p.hitDone||WORLD.state!=='play'||!B||B.serial!==r.ser||B.lastP!==r.lp||B.touches!==r.n){p.airReq=null;return;}
  p.hangT=Math.max(p.hangT,.04);p.vy=Math.max(p.vy,p.y<.35?0:-.6);const left=r.t-WORLD.time,k=(left<=dt*.5?1:clamp(1-left/r.d,0,1))*r.pull,hx=p.x+Math.sin(p.yaw)*.3,hy=p.y+HANDUP+.05,hz=p.z+Math.cos(p.yaw)*.3;
  B.x=lerp(r.x,hx,k);B.y=lerp(r.y,hy,k);B.z=lerp(r.z,hz,k);WORLD.PC={};if(left>dt*.5)return;p.airReq=null;p.hitDone=true;p.charging=false;const it=p.swingReq;p.swingReq=null;touch(p,{k:'air',q:r.q,late:r.late},it);}
export function humanAir(p){
  if(p.airReq)return airReqStep(p);
  if(p.y<=.15||p.hitDone||!p.swingReq||WORLD.state!=='play')return;
  if(WORLD.ball.lastTeam===p.team&&WORLD.ball.lastP===p)return;
  if(WORLD.ball.serve&&WORLD.ball.lastTeam===p.team)return; /* 自己隊發的球還沒過網：隊友不能碰 */
  if(Math.sign(WORLD.ball.x)!==sd(p.team)&&Math.abs(WORLD.ball.x)>BR)return; /* 球已經整顆過到對方場地上空：不能再打（以前 0.3 公尺內都算，會把已經過網的球從對方那邊吸回來扣） */
  if(WORLD.ball.lastTeam===p.team&&WORLD.ball.touches>=3)return;
  // 對方扣過來、吊過來的球交給攔網判定（手臂矩形），不能在空中把球吸到手上再扣回去；對方其他的球（過網球、發球）吸球範圍也縮小
  const opp=WORLD.ball.lastTeam!==p.team;if(opp&&(WORLD.ball.atk||WORLD.ball.tip))return;
  const B0=WORLD.ball,steal=!opp&&(B0.touches===2?!!(B0.setInfo&&B0.setInfo.hitter&&B0.setInfo.hitter!==p):B0.touches===1&&!!B0.setter&&B0.setter!==p&&B0.setter.stun<=0),MG=opp?1:steal?MAGNET_STEAL:MAGNET; /* steal：這球不是給你的 */
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),hx=p.x+fx*.3,hy=p.y+HANDUP+.05,hz=p.z+fz*.3,d=Math.hypot(WORLD.ball.x-hx,WORLD.ball.y-hy,WORLD.ball.z-hz);
  // 按晚了（球已經掉到手下面）也照樣打得到，只是比較弱
  // 球已經掉過擊球點（比手低、往下掉）：不管什麼時候按的都算晚打
  const passed=WORLD.ball.vy<0&&WORLD.ball.y<hy-.15,leaving=d>p.prevD+.002,landing=p.vy<0&&p.y<.35,late=passed;p.prevD=d;
  // 出手後球還在飛過來：人在空中多停一下等球（最多約 0.2 秒，而且只在剛過最高點時；以前 0.5 秒，可以等對方攔網掉下來才扣）
  if(!leaving&&p.vy<.3&&p.vy>-1.2&&d<(opp||steal?MG+.4:3)&&(p.hoverT||0)<.2){p.hangT=Math.max(p.hangT,.04);p.vy=Math.max(p.vy,-.6);p.hoverT=(p.hoverT||0)+1/60;}
  // 球掉到胸口以下才真的打不到。以前頭的高度以下就打不到：球往下掉很快，手到頭之間只有約 0.1 秒，過了擊球點幾乎都揮空
  //   現在頭到胸口之間算「救球」：一定打得過網，但球速、攻擊力大降、打得深（晚打 late 拉到 0.75～1）
  const low=WORLD.ball.y<p.y+1.6;if(WORLD.ball.y<p.y+1.0)return;
  // 吸球範圍：正常 MAGNET；晚打不變；救球（頭以下）只剩 1.1 公尺，而且只把球拉過來一半（不要整顆瞬間吸到手上）
  const lateR=low?Math.min(1.1,MG):p.pressLate?MG+.4:MG;
  if(d<.5||(d<MG&&(leaving||landing)&&!late)||(late&&d<lateR)){
    const apex=clamp(1-Math.abs(p.vy)/2.6,0,1),close=clamp(1-(d-.35)/(MG-.35),0,1),q=clamp((apex*.55+close*.45)*(low?.35:late?.6:1),0,1),pull=low?.5:.9;
    // 晚打：已經在往下掉（或在空中等過球）才擊球，0＝最高點、1＝很晚
    const lt=clamp(Math.max(p.vy<0?-p.vy/3.5:0,(p.hoverT||0)/.2*.4,low?.75+(p.y+1.6-WORLD.ball.y)*.4:late?.5:0),0,1);const wait=Math.max(AIR_MIN,AIR_SWING-(WORLD.time-(p.swingAt??-9)));
    if(wait<=0){const B=WORLD.ball;B.x=lerp(B.x,hx,pull);B.y=lerp(B.y,hy,pull);B.z=lerp(B.z,hz,pull);WORLD.PC={};p.hitDone=true;p.charging=false;const it=p.swingReq;p.swingReq=null;   // 當格就打：跟以前同一套（「多晚」用球拉到手邊之後的高度算，也不改下墜速度）
      touch(p,{k:'air',q,late:clamp(Math.max(p.vy<0?-p.vy/3.5:0,(p.hoverT||0)/.2*.4,low?.75+(p.y+1.6-B.y)*.4:late?.5:0),0,1)},it);return;}
    p.airReq={t:WORLD.time+wait,d:Math.max(wait,1e-3),x:B0.x,y:B0.y,z:B0.z,q,late:lt,pull,ser:B0.serial,lp:B0.lastP,n:B0.touches};}}
// 玩家已經按了扣球：照 humanAir 同一套規則往前推，幾秒後會碰到球（畫面用它把揮臂對準碰球那一格）。打不到回傳 null。只算不改狀態
export function humanEta(p,far=60,ask){const B=WORLD.ball;if(p.airReq&&p.swingReq)return Math.max(0,p.airReq.t-WORLD.time);if(!(p.swingReq||ask)||p.hitDone||!B||WORLD.state!=='play')return null;const dt=1/60,opp=B.lastTeam!==p.team,steal=!opp&&(B.touches===2?!!(B.setInfo&&B.setInfo.hitter&&B.setInfo.hitter!==p):B.touches===1&&!!B.setter&&B.setter!==p&&B.setter.stun<=0),MG=opp?1:steal?MAGNET_STEAL:MAGNET,fx=Math.sin(p.yaw)*.3,fz=Math.cos(p.yaw)*.3;
  let bx=B.x,by=B.y,bz=B.z,bv=B.vy,x=p.x,y=p.y,z=p.z,v=p.vy,hang=p.hangT||0,hov=p.hoverT||0,pd=p.prevD??9;
  for(let i=0;i<=far;i++){const hy=y+HANDUP+.05,d=Math.hypot(bx-x-fx,by-hy,bz-z-fz),late=bv<0&&by<hy-.15,leaving=d>pd+.002,landing=v<0&&y<.35,low=by<y+1.6;pd=d;if(by<y+1||i&&y<=.15&&v<0)return null;
    if(!leaving&&v<.3&&v>-1.2&&d<(opp||steal?MG+.4:3)&&hov<.2){hang=Math.max(hang,.04);v=Math.max(v,-.6);hov+=dt;}
    if(y>.15&&(d<.5||(d<MG&&(leaving||landing)&&!late)||(late&&d<(low?Math.min(1.1,MG):p.pressLate?MG+.4:MG))))return i*dt+Math.max(AIR_MIN,AIR_SWING-(p.swingReq?WORLD.time-(p.swingAt??-9):0)-i*dt);
    if(hang>0)hang-=dt;v-=PG*pGravK(v,hang,p.jk)*dt;y+=v*dt;x+=p.vx*dt;z+=p.vz*dt;bv-=G*dt;bx+=B.vx*dt;by+=bv*dt;bz+=B.vz*dt;}
  return null;}
export function humanInput(dt){
  const p=WORLD.human;if(!p)return;
  if(INTENT.cur.T('call')&&p.role!=='set'){p.callOn=!p.callOn;p.calledAt=WORLD.time; /* 叫球是切換的：按一下開、再按一下關，開著就一直叫（見 set.js calling） */
    if(p.callOn){talk(p,'給我！');sayTo(p,'叫球中'+(p.reqType&&p.reqType!=='auto'?'：'+REQ_N[p.reqType]:''),'#c9f0ff');}else sayTo(p,'叫球關掉了：照舉球員判斷','#a9b0cc');IO.SFX.call();} /* 頭上只喊「給我！」，要的球路只有自己看得到 */
  if(p.role!=='set'&&INTENT.cur.T('stype')&&!(WORLD.state==='serve'&&WORLD.server===p))reqStep(p,1); // 攻擊手：R／滾輪 決定要哪種球
  if(WORLD.pw){if(INTENT.cur.T('skill')||INTENT.cur.T('skill2'))pwPress(p);}   // 超能力排球：同一顆鍵放超能力
  else for(const sl of [0,1]){if(sl&&!p.eq2||!INTENT.cur.T(sl?'skill2':'skill'))continue;const r=skActivate(p,sl);
    if(r==='on')sayTo(p,'這張技能已經發動了，還沒用掉','#a9b0cc');else if(!r)sayTo(p,'技能能量還不夠一格（'+Math.floor((p.sk||0)%100)+'%）','#a9b0cc');}
  if(WORLD.state==='serve'&&WORLD.server===p){
    if(!WORLD.ball.toss&&INTENT.cur.T('stype'))srvStep(p,1);
    if(!WORLD.ball.toss&&(INTENT.cur.T('atk')||INTENT.cur.T('rcv'))&&WORLD.time-(p.tossAt||-9)>.35){startToss(p,INTENT.cur.T('rcv')&&!INTENT.cur.T('atk')?'jf':INTENT.cur.A('mod')?'jump':(p.srvType||'stand'));const tk=WORLD.ball.tossKind;if(tk!=='stand')sayTo(p,(tk==='jf'?'跳飄球':SERVEN[tk])+'！','#fff');}
    else if(WORLD.ball.toss&&!p.srvReq&&(INTENT.cur.T('atk')||INTENT.cur.T('rcv'))&&WORLD.time-p.tossAt>.15){const tk=WORLD.ball.tossKind,c=srvContact(p,'stand'),d=Math.hypot(WORLD.ball.y-p.y-srvHand(p,tk),(WORLD.ball.x-p.x-tnet(p.team)*.3)*.7,(WORLD.ball.z-c.z)*.5);
      // 發球判定：球在擊球手附近 1.4 公尺內都打得到，越接近手（球在最佳高度）越好
      if(d<1.4)p.srvReq={t:WORLD.time+SRV_SWING,tk,q:clamp(1-d/1.4,0,1)};}
    if(p.srvReq)srvReqStep(p,dt);
    // 跳發：拋出後自動助跑兩步、起跳
    if(WORLD.ball.toss&&jumpSrv(WORLD.ball.tossKind)&&p.y===0){const ta=WORLD.time-p.tossAt;if(ta>.12&&WORLD.ball.vy>2.4){p.vx=tnet(p.team)*(WORLD.ball.tossKind==='jf'?1.5:2.6);p.vz=0;p.lungeT=.05;}if(WORLD.ball.vy<2.6&&WORLD.ball.vy>0&&p.loadT<=0){p.loadT=.1;p.loadApp=.6;}}
    return;}
  if(WORLD.state==='serve')pickSet(p);   // 對方發球前就能先決定托給誰、打什麼
  if(WORLD.state!=='play')return;
  // 起跳：先在地上蹲一下（0.12 秒），再離地
  if(INTENT.cur.T('jump')&&p.y===0&&p.loadT<=0){const blk=Math.abs(p.x)<1.6&&WORLD.ball.lastTeam!==p.team;if(blk&&p.landT<=.06){p.landT=0;p.vx=p.vz=0;doJump(p,false,0);}else if(!blk&&p.landT<=0){p.loadT=.12;p.loadApp=p.run;IO.actKey(p,'jump',.14);}}
  // 攔網：原地立刻起跳，往球過網的位置橫移，手自動舉高
  if(INTENT.cur.T('block')&&p.y===0&&p.landT<=.06&&p.loadT<=0){p.landT=0;p.vx=p.vz=0;p.blkKey=true;doJump(p,false,0);}
  if(p.diveQ){if(p.diveQ.s!==WORLD.ball.serial||WORLD.time>p.diveQ.until||!diveCan(p)||p.y>0)p.diveQ=null;else if(p.dive<=0&&p.rec<=0){const L=predict(.45);if(!L||Math.sign(L.x)!==sd(p.team))p.diveQ=null;else if(L.t<=.66)humanDive(p,L);}}
  // 撲出去的前 0.2 秒還能跟著球微調方向（球被碰到改變路線時不會撲空）
  if(p.dive>0&&p.diveT-p.dive<.22&&p.diveAim){const L=predict(.45);if(L&&Math.sign(L.x)===sd(p.team)){const fx=Math.sin(p.yaw)*.85,fz=Math.cos(p.yaw)*.85,ex=L.x-(p.x+fx),ez=L.z-(p.z+fz),tt=Math.max(.12,L.t);
    p.vx+=clamp(ex/tt,-4,4)*dt*3;p.vz+=clamp(ez/tt,-4,4)*dt*3;}}
  p.ready=INTENT.cur.A('rcv')&&p.y===0&&p.dive<=0;p.readyT=p.ready?p.readyT+dt:0;
  // 擺著接球姿勢時，球快到了但偏一點：自動跨一步過去
  if(p.ready&&!(p.lungeT>0)&&WORLD.ball.lastTeam!==p.team&&p.lunged!==WORLD.ball.serial){const Lb=predict(BUMPY);
    if(Lb&&Math.sign(Lb.x)===sd(p.team)&&Lb.t<.42&&Lb.t>.06){const ax=Lb.x-Math.sin(p.yaw)*.3,az=Lb.z-Math.cos(p.yaw)*.3,dd=Math.hypot(ax-p.x,az-p.z);
      if(dd>.45&&dd<2.6){const tt=Math.max(.1,Lb.t-.05);p.vx=(ax-p.x)/tt;p.vz=(az-p.z)/tt;const v=Math.hypot(p.vx,p.vz);if(v>9){p.vx*=9/v;p.vz*=9/v;}p.lungeT=tt;p.lunged=WORLD.ball.serial;}}}
  // 空中：左鍵＝左旋扣球、右鍵＝右旋扣球、鍵盤扣球鍵＝不旋（滑鼠甩動另外加旋轉）
  // 舉球員跳起來、輪到他托第二球：右鍵＝跳舉（托球）、左鍵＝直接扣過去（不旋）、輕打鍵＝吊二次球
  const _jsP=setPhase(p);
  // 攔網跳起來、球還在對方手上時，接球鍵（右鍵）不算扣球：很多人攔網時就先按著接球等落地，以前手會馬上收回來揮臂，等於沒攔
  const _blkUp=p.jk==='blk'&&WORLD.ball.lastTeam!==p.team;
  if(p.y>0&&!p.hitDone&&(INTENT.cur.T('atk')||INTENT.cur.T('tip')||INTENT.cur.T('rcv')&&!_blkUp)&&!p.swingReq){p.swingReq=INTENT.cur.T('tip')?'tip':_jsP?(INTENT.cur.T('rcv')&&!INTENT.cur.T('atk')?'jset':'atk'):'atk';p.swingAt=WORLD.time;p.spinReq=INTENT.cur.T('tip')||_jsP?0:INTENT.cur.spinBtn();p.pressLate=WORLD.ball.vy<0&&WORLD.ball.y<p.y+HANDUP-.1;p.charging=true;p.chargeT=0;p.prevD=9;
    const c=IO.MOCAP.spike;if(c)IO.playAct(p,'spike',Math.max(0,IO.clipKey(c)-.4),{hold:IO.clipKey(c)-.12});}
  if(p.charging){p.chargeT+=dt;p.power=Math.min(1,p.chargeT/.3);}
  // 舉球：1／2／3 直接指定托給誰（不按就看準星），R 或滾輪切換攻擊方式
  // 舉球員可以提早決定（對方發球／進攻時就先選好下一球給誰、打什麼）
  pickSet(p);
  if(p.y===0&&(INTENT.cur.T('atk')||INTENT.cur.T('tip'))){p.arm=INTENT.cur.T('tip')?'tip':'atk';p.armT=.3;
    if(setPhase(p)&&!(p.lungeT>0)){const L=predict(OVERY);if(L&&Math.sign(L.x)===sd(p.team)&&L.t<.55&&L.t>.05){const dd=Math.hypot(L.x-p.x,L.z-p.z);
      if(dd>.35&&dd<2.6){const tt=Math.max(.1,L.t-.04);p.vx=(L.x-p.x)/tt;p.vz=(L.z-p.z)/tt;const v=Math.hypot(p.vx,p.vz);if(v>9){p.vx*=9/v;p.vz*=9/v;}p.lungeT=tt;}}}}
  if(INTENT.cur.T('rcv')){
    const L=predict(.5),iv=moveOf(INTENT.cur);
    if(p.y===0&&iv.mag>.5&&p.dive<=0&&p.rec<=0&&tryDive(p))return;
    const Lb=predict(BUMPY);
    if(p.y===0&&Lb&&Math.sign(Lb.x)===sd(p.team)&&Lb.t<.55){const ax=Lb.x-Math.sin(p.yaw)*.3,az=Lb.z-Math.cos(p.yaw)*.3,dd=Math.hypot(ax-p.x,az-p.z);
      if(dd>.5&&dd<2.4){const tt=Math.max(.12,Math.min(.3,Lb.t-.04));p.vx=(ax-p.x)/tt;p.vz=(az-p.z)/tt;const v=Math.hypot(p.vx,p.vz);if(v>9){p.vx*=9/v;p.vz*=9/v;}p.lungeT=tt;}}
    p.arm='rcv';p.armT=.42;}}
