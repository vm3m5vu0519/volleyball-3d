// 接球、一傳品質
import { tg } from '../../model/tune.js';
import { TS } from '../../model/loadout.js';
import { SRV_ULT } from '../../data/skilltree.js';
import { syncReady, syncUse, syncers } from '../skills/team.js';
import { COL } from '../../data/court.js';
import { clamp, rnd } from '../../core/math.js';
import { featRecv, pressSet, skyMiss } from '../feats/effects.js';
import { featSnap, featTouch } from '../feats/state.js';
import { BR, BUMPY, HANDUP, M, NETH, OVERY } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { SPOT } from '../../data/roles.js';
import { aiTouchSkill, digAbsorb, diveReachMul, floatResist, passMissMul, passReach, passReachUp } from '../../model/mechanics.js';
import { doOver, doSpike, doTip } from './attack.js';
import { BUMP_P, doSet, planSet, setPhase } from './set.js';
import { isFastT, isQ } from '../../data/sets.js';
import { lobTo } from '../ball/physics.js';
import { doShake, freeze, pop, say, sayTo, sigFx, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { blame, ms, perf, pfx } from '../modes/stats.js';
import { trainEv } from '../modes/training.js';
import { IO } from '../ports.js';
import { PRES } from '../pres.js';
import { fault } from '../rules/rally.js';
import { skTake, skTouch } from '../skills/runtime.js';
import { K, KP, KR, KZ, kAtkEnd, kDone, kEv, kIn, kNext, kSync, kTeam, kTouch } from '../skills/kit.js';
import { WORLD, sd, team, tnet, zm } from '../world.js';
import { pwBall, pwBurn, pwGain, pwMiss, pwReach } from '../modes/power.js';


// 發球壓力：一傳品質直接扣的量（再乘上發球時機、接球的人的站位和調整面板的「發球影響力」）
export const SRV_PRESS={jump:.2,jf:.12,jfloat:.08,stand:.05,sky:.05};
export function zoneOf(p){
  if(p.stun>0||p.rec>0)return null;
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),by=WORLD.ball.y-p.y,hd=Math.hypot(WORLD.ball.x-p.x,WORLD.ball.z-p.z);
  // 撲球：判定範圍和品質都下修；來球越快越難撲好（g2 touch 另外依球速再扣）
  if(p.dive>0){if((p.diveT||0)-p.dive<.1)return null; /* 剛撲出去的前 0.1 秒手還沒伸出去，碰不到球（以前一撲出去、人還在 2 公尺外就算救到） */const r=diveReachMul(p)*(1+(KP(p,'div',kIn()).range||0)),d=Math.hypot(WORLD.ball.x-(p.x+fx*.9),WORLD.ball.z-(p.z+fz*.9));if(d<r&&WORLD.ball.y<.95){const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz),B=WORLD.ball,dt=1/60,ny=B.y+B.vy*dt,
      d3=Math.hypot(d,B.y-p.y-.4),dn=Math.hypot(B.x+B.vx*dt-(p.x+p.vx*dt+fx*.9),B.z+B.vz*dt-(p.z+p.vz*dt+fz*.9),ny-p.y-.4);
      // closer：球還在往伸出去的手臂（身體前面 0.9 公尺、離地 0.4 公尺）靠近、而且下一格還不會落地
      return{k:'dig',q:clamp(1-d/r,0,1)*.6*clamp(1.25-v/30,.45,1)+.04,closer:dn<d3-.002&&ny>.3};}return null;}
  if(p.y>.2){const hx=p.x+fx*.3,hz=p.z+fz*.3,hy=p.y+HANDUP+.05,d=Math.hypot(WORLD.ball.x-hx,WORLD.ball.z-hz,(WORLD.ball.y-hy)*.9),r=passReachUp(p);
    if(d<r){const apex=clamp(1-Math.abs(p.vy)/2.4,0,1),dt=1/60,B=WORLD.ball,dn=Math.hypot(B.x+B.vx*dt-hx-p.vx*dt,B.z+B.vz*dt-hz-p.vz*dt,(B.y+B.vy*dt-hy-p.vy*dt)*.9);
      // closer：下一格球會更靠近手（而且人還在空中）。AI 等到最靠近的那一刻才打，擊球點才會在手搆得到的地方（見 step.js）
      return{k:'air',q:clamp(1-d/r,0,1)*.55+apex*.45,closer:dn<d-.002&&p.y+p.vy*dt>.22};}return null;}
  if(p.human&&setPhase(p)){if(by>1.25&&by<2.95&&hd<1.2){const d=Math.hypot(hd,(by-OVERY)*.8),dt=1/60,B=WORLD.ball,ny=B.y+B.vy*dt-p.y,nh=Math.hypot(B.x+B.vx*dt-p.x-p.vx*dt,B.z+B.vz*dt-p.z-p.vz*dt),dn=Math.hypot(nh,(ny-OVERY)*.8);
    // closer：球還在往額頭前上方靠近（按了舉球鍵之後等到最近的那一刻才碰，手才搆得到；見 step.js）
    return{k:'over',q:clamp(1-d/1.25,0,1),closer:dn<d-.002&&ny>1.27&&nh<1.2};}}
  else if(by>1.55&&by<2.7&&hd<.8&&!(WORLD.ball.bumpSet&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team)){ /* 低手舉球：讓球掉到腰的高度再墊 */const d=Math.hypot(hd,(by-OVERY)*.8),dt=1/60,B=WORLD.ball,ny=B.y+B.vy*dt-p.y,dn=Math.hypot(B.x+B.vx*dt-p.x-p.vx*dt,B.z+B.vz*dt-p.z-p.vz*dt,(ny-OVERY)*.8);return{k:'over',q:clamp(1-d/.85,0,1),closer:dn<d-.002&&ny>1.57};}
  const rr=passReach(p)*(1+(WORLD.ball.lastTeam!==null&&(WORLD.ball.lastTeam!==p.team||WORLD.ball.blockTouch)?KR(p,kEv(),kIn(),true).reach||0:0))+(WORLD.pw?pwReach():0); // 角色技能：接球範圍
  // 快球一幀會飛 0.5 公尺以上：用這一幀球路上離手臂最近的點判定，球不會「穿過」人
  let bx=WORLD.ball.x,byy=WORLD.ball.y,bz=WORLD.ball.z;
  if(WORLD.ball.px!==undefined){const ax=p.x+fx*.35,ay=p.y+BUMPY,az=p.z+fz*.35,sx=WORLD.ball.x-WORLD.ball.px,sy=WORLD.ball.y-WORLD.ball.py,sz=WORLD.ball.z-WORLD.ball.pz,L2=sx*sx+sy*sy+sz*sz;
    if(L2>.04){const k=clamp(((ax-WORLD.ball.px)*sx+(ay-WORLD.ball.py)*sy+(az-WORLD.ball.pz)*sz)/L2,0,1);bx=WORLD.ball.px+sx*k;byy=WORLD.ball.py+sy*k;bz=WORLD.ball.pz+sz*k;}}
  const by2=byy-p.y,hd2=Math.hypot(bx-p.x,bz-p.z);
  if(by2>.2&&by2<1.35&&hd2<rr){const ax=p.x+fx*.35,az=p.z+fz*.35,d=Math.hypot(bx-ax,bz-az,(by2-BUMPY)*.8),dt=1/60,
      nx=WORLD.ball.x+WORLD.ball.vx*dt,ny=WORLD.ball.y+WORLD.ball.vy*dt-4.9*dt*dt-p.y,nz=WORLD.ball.z+WORLD.ball.vz*dt,dn=Math.hypot(nx-ax,nz-az,(ny-BUMPY)*.8);
    // closer：球下一幀會更靠近手臂平台（還在掉進來）。玩家等到最靠近的那一刻才碰（不然球一進判定區邊緣就接，站得再準品質也只有 0.5 左右）
    return{k:'bump',q:clamp(1-d/(rr+.05),0,1),closer:dn<d-.002&&ny>.2};}
  return null;}
export function missChance(p){
  if(p.human||WORLD.ball.lastTeam===p.team||WORLD.ball.lastTeam===null)return 0;
  const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);let s;
  if(WORLD.ball.serve)s=(WORLD.ball.float>0?.05:WORLD.ball.drive?.08:.03)+skyMiss(p);
  else if(WORLD.ball.atk)s=clamp((v-17)/26,0,.3)+(WORLD.ball.heavy?.06:0);
  else if(WORLD.ball.tip)s=.14;else s=.04;
  return clamp(s*D(p).miss*passMissMul(p)*(WORLD.pw?pwMiss():1),0,.9);}
export function touch(p,z,intent){
  const t=p.team;let q=z.q;const fresh=WORLD.ball.lastTeam!==t,pwF=WORLD.pw&&fresh&&pwBall('fire')?{x:WORLD.ball.vx,z:WORLD.ball.vz}:null; /* 超能力排球：接到火球 */if(fresh)featSnap(); // 場上解鎖：記下這一球（sim/feats/state.js）
  // 角色技能（sim/skills/kit.js）：接對方打過來的第一下。沒有技能時 X 是空的
  const kE=kEv(),kC=(fresh||WORLD.ball.blockTouch&&!WORLD.ball.touches)&&z.k!=='air'?kIn():null/* 自己人攔網碰到的球也算對方打過來的 */,kD=kC&&p.dive>0;
  {let b=0;if(WORLD.surge&&WORLD.surge[t]>0)b+=.04;if(p.zone)b+=.45; /* 覺醒：什麼球都接得到位 */if(b)q=Math.min(1,q+b);q=clamp(q+featRecv(p,fresh),0,1); /* 場上解鎖（sim/feats/effects.js）：天花板發球比較難接、沒被攔到的破牆球和被看穿的扣球比較好接 */}
  if(!fresh&&WORLD.ball.lastP===p&&!WORLD.ball.blockTouch){blame(p);fault(1-t,'連擊犯規');return;}
  const srvK=fresh&&WORLD.ball.serve?WORLD.ball.srvKind:null,srvP=srvK?WORLD.ball.lastP:null,wasAtk=fresh&&(WORLD.ball.atk||WORLD.ball.serve),heavy=fresh&&WORLD.ball.heavy,v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);
  // 攻擊發球犯規（正式規則）：人在前區（離網 3 公尺內），整顆球高於網頂時直接扣或吊對方的發球；後區跳起來扣、球低於網頂打過去都合法
  if(fresh&&WORLD.ball.serve&&z.k==='air'&&(intent==='atk'||intent==='tip')&&Math.abs(p.x)<3&&WORLD.ball.y-BR>NETH){blame(p);fault(1-t,'攻擊發球犯規');return;}
  {const B=WORLD.ball,k=B.hitK; /* 賽後數據：記下這球是誰打過來的（第一下沒接起來就算他的分）、上一個碰球的隊友（助攻） */
    B.kBa=k==='blk'&&B.blkAtk&&B.blkAtk.team!==t?B.blkAtk:null; /* 碰過攔網的手才來的：原本是誰扣的（技能「被接起來」「得分」用） */
    if(fresh){B.prevHit=B.lastP&&B.lastTeam!==null&&(k==='atk'||k==='srv'||k==='blk'&&B.atk)?{p:B.lastP,k:k==='atk'?'kill':k==='srv'?'ace':'blk',a:k==='blk'?B.blkAtk:null,s:k==='atk'?B.prevP:null}:null;B.prevP=null;if(k==='atk'||k==='blk'&&B.atk)ms(p,'dig');}
    else{B.prevHit=null;B.prevP=B.lastP;}B.hitK='oth';B.blkAtk=null;B.blkSet=null;}
  if(fresh){WORLD.ball.touches=0;WORLD.ball.setInfo=null;WORLD.ball.setter=null;WORLD.ball.quickMB=null;WORLD.ball.setPlan=null;WORLD.ball.sync=null;WORLD.ball.bumpSet=false;}
  WORLD.ball.touches++;if(WORLD.ball.touches>3){blame(p);fault(1-t,'四次擊球');return;}
  WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.spS=0;WORLD.ball.spT=0;WORLD.ball.trailC=null;WORLD.ball.mark=null;WORLD.ball.trail=[]; /* 拖尾只畫這次碰球之後的軌跡（不然會連到上一段，變成空中一條白線） */WORLD.ball.lastTeam=t;WORLD.ball.lastP=p;WORLD.ball.blockTouch=false;WORLD.ball.cool=.2;WORLD.ball.letGo=null;if(WORLD.ball.touches===1){WORLD.ball.passSer=WORLD.ball.serial;for(const hs of team(t))if(hs.human&&hs.setPick&&hs.setPick.s===-1)hs.setPick.s=WORLD.ball.serial;}
  const flt=fresh?(WORLD.ball.float||0):0; /* 跳飄球：飄得越兇越難接 */
  WORLD.ball.serve=false;WORLD.ball.atk=false;WORLD.ball.perfect=false;WORLD.ball.heavy=false;WORLD.ball.float=0;WORLD.ball.tip=false;
  p.touchFx=.8;p.touchN=String(WORLD.ball.touches);
  if(wasAtk)q*=clamp(1.15-(v-13)/26+digAbsorb(p),.3,1);
  // AI 品質：來球難度（z.q、球速）＋能力＋比較大的隨機起伏（讓一傳有好有壞，後面的節奏才會不同）
  if(!p.human)q=clamp(q*.5+.19+aiTouchSkill(p,z.k)+(rnd()-.5)*.6+D(p).q+kTeam(p.team,'q',p),0,1);
  kNext(p);const X=kC?KR(p,kE,kC):KZ,XD=kD?K(p,'div',kC):KZ;kTouch(p,fresh||WORLD.ball.touches===1);if(XD.getup)p.kGet=1;if(XD!==KZ&&!z.shank){if(XD.q)q=clamp(q+XD.q,0,1);}
  if(fresh||WORLD.ball.kBa){const h=WORLD.ball.prevHit;WORLD.ball.kDig=h&&h.k==='kill'?{a:h.p,by:p}:WORLD.ball.kBa?{a:WORLD.ball.kBa,by:p}:null; /* 先碰到攔網的手再被接起來也算 */}else if(WORLD.ball.touches===2&&WORLD.ball.kDig){const k=WORLD.ball.kDig;WORLD.ball.kDig=null;kAtkEnd(k.a,'dug',k.by);} /* 第二下碰到了＝真的被接起來（第一下飛掉的還算對方得分） */
  // 接跳發、跳飄：沒站到好位置（球沒到身體正前方）、還在移動、沒擺接球姿勢，接球品質下降得比接一般發球多
  if(srvK&&z.k!=='air'){const SV=tg('srv'),hard=Math.min(.6,(srvK==='jump'?.2:srvK==='jf'?.24:.08)*(p.human?1:.6)*SV),mv=Math.hypot(p.vx,p.vz); /* AI 站位是自動的，影響打六折 */
    // 發球影響力（調整面板，預設 1.4）：超過 1 的部分照「發球時機多準」再扣一傳品質，發得好對方就打不出快攻
    //   2026-11-28 使用者：發球影響力太弱；跳發不是站在完美的位置就很難給到好一傳 → 每種發球有固定的壓力（SRV_PRESS），發得越準越大；
    //   玩家照站位加減（球到身體正前方 ×0.45，勉強碰到 ×1.6）、還在跑再加；AI 看接球能力和有沒有在跑
    const zq=clamp(z.q,0,1),pos=p.human?1.6-1.15*zq:1.15-.03*(p.st.rcv-5)+(mv>2.5?.25:0),press=SRV_PRESS[srvK]*SV*clamp(.45+.6*(WORLD.ball.srvQ??.6),.6,1)*pos*(p.human&&mv>2.5?1.2:1);
    q=Math.max(0,q)-(press+(WORLD.ball.kPress||0))*Math.max(0,1-(X.press||0));
    q*=1-hard*(1-zq);if(mv>2.5)q*=1-hard*.35;if(p.human&&!p.ready&&hard>.15)q*=.95;} /* kPress：對方發球技能加的壓力 */
  // 發球大招（data/skilltree.js SRV_ULT）：接球的人有「抵銷發球大招」的技能就擋掉；沒抵銷就照發球類型破壞一傳
  let ultCancel=false;WORLD.ball.ultHit=null;if(srvK&&WORLD.ball.srvUlt&&z.k!=='air'){const U=SRV_ULT[WORLD.ball.srvUlt.k];
    if(X.ult){ultCancel=true;pop(p,'抵銷！','#3ee0a0');say(`${p.ch.name} 抵銷了${U.name}！`,'#3ee0a0',true);HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#3ee0a0',26,5);HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,U.col,18,4);doShake(.3);}
    else{q*=U.q;WORLD.ball.ultHit=WORLD.ball.srvUlt.k;pop(p,U.name+'！',U.col);HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,U.col,22,5);doShake(.35);}
    WORLD.ball.srvUlt=null;WORLD.ball.trailC=null;}
  if(ultCancel)q=Math.max(q,.55); // 抵銷：飄球的晃動也不算，至少 B
  if(flt>1.05&&!ultCancel)q*=clamp(1.08-(flt-1)*.75*Math.max(0,1-(X.flt||0))+floatResist(p),.5,1);
  if(X!==KZ&&!z.shank){if(X.q)q=clamp(q+X.q,0,1);if(X.floor)q=Math.max(q,X.floor);}if(XD.floor&&!z.shank)q=Math.max(q,XD.floor);
  // 玩家站對位置（判定品質 z.q 夠好）接一傳：最差也是 C，不會因為球速、跳發等扣分一路掉到接壞過網
  if(p.human&&fresh&&z.k==='bump'&&!z.shank)q=Math.max(q,clamp(.25+(z.q-.45)*.6,.1,.4)*(srvK==='jump'||srvK==='jf'?.6:1));
  if(z.shank){q=.03+rnd()*.15;pop(p,'接壞了','#a9b0cc');}
  if(HOOKS.qlog)HOOKS.qlog(p,z,q,{v,srvK,flt,wasAtk,fresh}); // 測試用：最後的接球品質（tests/node/fuzz/receive.mjs）
  if(z.k==='air'&&WORLD.ball.setInfo&&WORLD.ball.setInfo.boost&&WORLD.ball.setInfo.hitter===p)q=Math.min(1,q+WORLD.ball.setInfo.boost); // 神準舉球：攻手品質加一點
  p.swing=.35;WORLD.ball.kSafe=!!X.safe;WORLD.ball.kUp=X.up||0;
  if(pwF&&pwBurn(p,pwF)){p.hit={k:z.k==='dig'?'dig':'bump',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,t:WORLD.time};p.pose='stun';return;}   // 超能力排球：一個人接火球，人往後滑、球亂飛
  if(heavy&&q<.55&&!X.safe){p.stun=.8;p.hit={k:z.k==='dig'?'dig':'bump',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,t:WORLD.time};p.vx=-tnet(t)*2.6;p.vz=0;p.vy=2.6;p.pose='stun';
    WORLD.ball.vy=4.5+rnd()*1.5;WORLD.ball.vx=-tnet(t)*(.8+rnd()*1.5);WORLD.ball.vz=(rnd()-.5)*2.5;WORLD.ball.drive=false;WORLD.PC={};
    pop(p,'被打飛！','#ff8a2a');HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ff8a2a',16,4);doShake(.3);IO.SFX.knock();return;}
  let act;
  // 跳舉：舉球手在空中碰第二球＝舉球（按輕打鍵＝吊二次球）
  if(z.k==='air'&&!fresh&&WORLD.ball.touches===2&&p===WORLD.ball.setter&&intent!=='tip'&&(intent==='jset'||p.human&&p.role==='set'&&intent!=='atk'))act='set';
  else if(intent==='tip'&&(z.k==='air'||WORLD.ball.touches===3||fresh===false&&WORLD.ball.touches>=2))act='tip';
  else if(z.k==='air'&&(intent==='atk'||intent==='tip'||(!p.human&&WORLD.ball.touches>=2&&p!==WORLD.ball.setter)))act=intent==='tip'?'tip':'spike';
  else act=WORLD.ball.touches===1?'pass':WORLD.ball.touches===2?'set':'over';
  if(act==='set'&&!KP(p,'set',{bump:z.k==='bump'||z.k==='dig'}).guard){const q0=q;q=clamp(q+pressSet(p),0,1);p._pr=q0-q;}else p._pr=0; // 場上解鎖：對方中間手的「壓迫」讓這一次舉球舉歪（sim/feats/effects.js）
  p.pose=act==='spike'||act==='tip'&&z.k==='air'?'spike':z.k==='over'||act==='set'&&z.k!=='bump'?'over':z.k==='dig'?'dig':'bump';
  p.hit={k:p.pose,x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,t:WORLD.time}; // 碰球的種類、位置、時間：畫面用來把手（前臂）對到球上（view/character/contact.js）
  if(p.pose==='bump')IO.actKey(p,'bump',.06);else if(p.pose==='over')IO.actKey(p,'set',.08);
  else if(p.pose==='spike'&&!(p.act&&p.act.slot==='spike'))IO.actKey(p,'spike',.08);
  if(act==='pass')doPass(p,q,wasAtk,z);else if(act==='set')doSet(p,q,z);else if(act==='spike')doSpike(p,q,z.late||0);else if(act==='tip')doTip(p,q);else doOver(p,q);
  skTouch(p,act,q);if(WORLD.pw)pwGain(p);if(kC){if(kE)kDone(p,kE,{q,foe:kC.att});kDone(p,'any',{q,foe:kC.att});if(kD)kDone(p,'div',{q,foe:kC.att});}else{const e={set:'set',spike:'spk',tip:'tip'}[act],I=WORLD.ball.setInfo;if(e)kDone(p,e,{q,h:I&&I.hitter});} /* 角色技能：做完這一下之後的事 */featTouch(p,act,q,fresh&&WORLD.ball.touches===1,srvP,wasAtk&&!srvK); /* 場上解鎖的計數（sim/feats/state.js） */if(WORLD.ball.touches===1&&fresh){if(wasAtk)perf(p,'dig');else if(q>.7)perf(p,'goodPass');if(WORLD.ball.serve||wasAtk)trainEv('pass',p,q);}if(act==='set')perf(p,'set');
  if(WORLD.state==='play'&&act!=='pass'&&(p.human||act==='spike')){const lab=q>.82?['PERFECT','#ffd23f']:q>.5?['GOOD','#3ee0a0']:['BAD','#a9b0cc'];pop(p,lab[0],lab[1]);}
  // 頓點：接到、扣到的瞬間整場停一下，你自己的動作停得比較明顯
  freeze(act==='spike'?(p.human?(q>.82?.13:.09):.05):p.human?(z.k==='over'?.03:.07):wasAtk?.035:0); // 舉球的頓點縮短：手貼著球停太久看起來像持球if(p.human)doShake(act==='spike'?.25:.08);
  if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,act,q,z.k,v,wasAtk);
  PRES.ballPop=act==='spike'?1:.6;if(p.human){if(act==='spike'||act==='tip')PRES.fovKick=act==='spike'?(q>.82?7:4.5):2;else PRES.camKick=z.k==='over'?.05:.11;}}
// 球撞到身體（不是去接，是被打到）：算這個人碰了一次球，彈開的方向由 ball/body.js 的物理決定。
// 網前起跳的攔網手被對方的攻擊打到身體＝攔網觸球（不算一次）。之後出界算他這一隊的（例如扣球打到防守者身上飛出去＝攻方得分）。
export function bodyTouch(p,part){const B=WORLD.ball,t=p.team,fresh=B.lastTeam!==t;
  if(!fresh&&B.serve){blame(p);fault(1-t,'發球打到隊友');return false;}
  if(!fresh&&B.lastP===p&&!B.blockTouch){blame(p);fault(1-t,'連擊犯規');return false;}
  const blk=fresh&&p.y>.05&&Math.abs(p.x)<1.4&&(B.atk||B.tip)&&B.lastTeam!==null;
  {const k=B.hitK;if(fresh){B.prevHit=B.lastP&&B.lastTeam!==null&&(k==='atk'||k==='srv'||k==='blk'&&B.atk)?{p:B.lastP,k:k==='atk'?'kill':k==='srv'?'ace':'blk',a:k==='blk'?B.blkAtk:null,s:k==='atk'?B.prevP:null}:null;B.prevP=null;}
    else{B.prevHit=null;B.prevP=B.lastP;}B.hitK=blk?'blk':'oth';B.blkAtk=blk?B.lastP:null;B.blkSet=null;}
  if(fresh){B.touches=0;B.setInfo=null;B.setter=null;B.quickMB=null;B.setPlan=null;B.sync=null;B.fastPlan=false;B.bumpSet=false;B.kDig=null;B.kQuick=false;}
  if(!blk){B.touches++;if(B.touches>3){blame(p);fault(1-t,'四次擊球');return false;}}
  B.serial=++WORLD.SERIAL;B.spS=0;B.spT=0;B.trailC=null;B.mark=null;B.trail=[];B.lastTeam=t;B.lastP=p;B.blockTouch=blk;B.cool=.2;B.letGo=null;
  if(B.touches===1&&!blk){B.passSer=B.serial;B.passQ=.1;B.passG='D';for(const hs of team(t))if(hs.human&&hs.setPick&&hs.setPick.s===-1)hs.setPick.s=B.serial;}
  if(blk)B.reactT=WORLD.time+.24*tg('react');
  B.serve=false;B.atk=false;B.perfect=false;B.heavy=false;B.float=0;B.tip=false;B.drive=false;WORLD.PC={};
  p.touchFx=.8;p.touchN=blk?'攔':String(B.touches);pop(p,part==='head'?'打到頭！':'打到身體','#a9b0cc');
  return true;}
// 一傳評分：A 到位（落在舉球位置）、B 偏一點（偏 1–2 公尺）、C 偏很多（偏 2–4 公尺，常到 3 公尺線附近）、D 接壞（亂飛，可能直接過網）
// 偏的方向大多往後場或兩側，偶爾太貼網；評分會顯示在接球的人頭上
export const PASS_G={A:['A 到位','#ffd23f'],B:['B 偏一點','#3ee0a0'],C:['C 偏很多','#ffb347'],D:['D 接壞了','#a9b0cc']};
// 舉球員的技能「一傳不好也舉得出快攻」：決定球路時把一傳當成 B 以上
export const passGrade=q=>q>.72?'A':q>.48?'B':q>.24?'C':'D';
export function doPass(p,q,wasAtk,z){
  pfx(p,'rcv',1.5+4*q+(wasAtk?2:0));if(wasAtk&&q>.45)sigFx(p,'dig');
  const t=p.team,sdt=sd(t),g=passGrade(q),ss=SPOT.set.a;
  const st=team(t).find(x=>x.role==='set'&&x!==p&&x.stun<=0);
  const off={A:.25*rnd(),B:1+rnd(),C:2.2+rnd()*1.8,D:3+rnd()*3}[g];
  const a=(g==='B'||g==='C')&&rnd()<.2?Math.PI*(.75+rnd()*.5):(rnd()-.5)*Math.PI*1.2; // 0＝往後場、±π/2＝往兩側、π＝貼網
  let tx=sdt*clamp(ss.d+off*Math.cos(a),.4,M.half+.5),tz=clamp(ss.z*zm(t)+off*Math.sin(a),-M.wid-(g==='D'?.8:-.3),M.wid+(g==='D'?.8:-.3));
  const UH=WORLD.ball.ultHit;WORLD.ball.ultHit=null;
  if(UH==='jf'){tz=clamp(tz+(tz>0?-1:1)*(1.6+rnd()*.8),-M.wid+.3,M.wid-.3);tx=sdt*clamp(Math.abs(tx)+.8,.4,M.half);} // 蛇行跳飄：一傳被帶歪
  if(UH==='jump'&&!WORLD.ball.kSafe){p.stun=Math.max(p.stun||0,.55);p.vx=-tnet(t)*1.6;} // 隕石跳發：接球的人被震開（帶「不會被打飛」的技能可以擋）
  let apex={A:2.85,B:3.05,C:3.4,D:3+rnd()*1.6}[g];if(st&&st.human)apex+=1.9;apex+=WORLD.ball.kUp||0; // 玩家舉球：一傳傳高，多一點判斷時間
  if(g==='D'&&q<.15&&rnd()<(p.human&&z&&z.q>.3?.08:.25)){ /* 接壞才可能直接過網；玩家有站到位幾乎不會 */tx=sd(1-t)*(1+rnd()*2);say('一傳直接過網！','#a9b0cc');}
  lobTo(tx,0,tz,apex);WORLD.ball.passQ=q;WORLD.ball.passG=g;WORLD.ball.kQuick=!!(st&&KP(st,'set').quick);IO.SFX.hit();HOOKS.cloud(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z);
  if(WORLD.state==='play')pop(p,PASS_G[g][0],PASS_G[g][1]);
  // 一傳太偏：AI 舉球員來不及到球下面，改用低手舉（球站在腰的高度接，見 brain 的站位、zoneOf）；玩家舉球看自己用哪種方式碰球
  WORLD.ball.bumpSet=!(st&&st.human)&&(UH==='jfloat'||rnd()*(WORLD.ball.kQuick?4:1)<BUMP_P['ABCD'.indexOf(g)]+(st?0:.25)); // 急墜平飄：一傳被壓低，只能低手舉
  // 舉球暗號：AI 舉球時，一傳出手就決定托給誰、什麼球路（快攻的中柱先衝、平快的邊攻提早往前站；托給玩家時只有他的畫面會顯示）
  WORLD.ball.sync=null;
  const AO=q>.48&&st&&kSync(t)||null; // 全員進攻的技能：一傳 B 以上才用掉
  if(AO&&syncers(t).filter(x=>x!==p).length>=2){skTake(AO,Object.keys(AO.skS).filter(id=>TS[id]&&TS[id].ev&&TS[id].ev.sync));WORLD.ball.bumpSet=false;WORLD.ball.sync={t,s:WORLD.ball.serial};say(`${COL[t].name}：全員進攻！`,'#ff5a7a',true);for(const h of team(t))if(h.human&&h.role!=='set')sayTo(h,'全員進攻！你也助跑起跳','#ff5a7a');}
  if(st&&st.human){WORLD.ball.setPlan=null;WORLD.ball.fastPlan=false;const mb=team(t).find(x=>x.role==='mb'&&!x.human&&x!==p&&x.stun<=0);if(mb&&q>.6&&rnd()<.35)WORLD.ball.quickMB=mb;}
  else{const P=planSet(t);WORLD.ball.setPlan=P;WORLD.ball.fastPlan=!!P&&isFastT(P.type);WORLD.ball.quickMB=P&&isQ(P.type)&&!P.h.human&&P.h!==p?P.h:null;
    if(P&&st&&!WORLD.ball.sync&&syncReady(t,q,st,p)){syncUse(t);WORLD.ball.sync={t,s:WORLD.ball.serial};say(`${COL[t].name}：全員進攻！`,'#ff5a7a',true);}}
  if(wasAtk&&q>.6)talk(p,'接到了！');}
