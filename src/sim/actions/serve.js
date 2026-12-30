// 發球：拋球、跳發、跳飄、站飄、平飄
import { SRV_ULT } from '../../data/skilltree.js';
import { clamp, rnd } from '../../core/math.js';
import { BR, G, HANDUP, M, NETH, SRVY } from '../../data/court.js';
import { TS } from '../../model/loadout.js';
import { floatServeSpeedBase, jumpFloatBase, jumpServeSpeedBase, servePower } from '../../model/mechanics.js';
import { humanAim } from './aim.js';
import { openAt, openSpot } from '../ai/react.js';
import { driveTo, lobTo, predict, stepB } from '../ball/physics.js';
import { doShake, pop, say, sayTo, sigFx } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { ms, pfx } from '../modes/stats.js';
import { IO } from '../ports.js';
import { K, KP, kDone } from '../skills/kit.js';
import { pwGain } from '../modes/power.js';
import { WORLD, sd, team, tnet } from '../world.js';
import { hasT } from '../traits.js';
import { SKY_APEX, skyKind } from '../feats/effects.js';
import { featHas } from '../feats/state.js';
import { FEAT, SRV_FEATS } from '../../data/feats.js';
import { psOf } from '../../data/playstyles.js';
import { learnOn, learnSrvAim } from '../ai/learned.js';
import { POLICY, polOn } from '../ai/policy.js';

// 發球前球拿在拋球手的掌心（位置從角色骨架讀，上一格算好的）
export function placeHeld(){const s=WORLD.ball.held,h=s.holdP;if(h&&Math.hypot(h.x-s.x,h.z-s.z)<1.2){WORLD.ball.x=h.x;WORLD.ball.y=h.y+BR*.85;WORLD.ball.z=h.z;}else{WORLD.ball.x=s.x+tnet(s.team)*.32;WORLD.ball.y=1.05;WORLD.ball.z=s.z+.22;}WORLD.ball.vx=WORLD.ball.vy=WORLD.ball.vz=0;}
// 拋球：從手上拋起，算好水平速度，讓球落到擊球手的正上方（站發）或身體前方約 1.5 公尺（跳發，人會助跑跟上）
// 解鎖的旋球跳發（右旋、左旋、下墜）：拋球、助跑、擊球點都跟跳發一樣
export const spinSrv=k=>!!(FEAT[k]&&FEAT[k].srv&&FEAT[k].base==='jump');
const isJ=k=>k==='jump'||spinSrv(k);
export const jumpSrv=k=>isJ(k)||k==='jf'; // 跳起來發的球：跳發（大力）、跳飄（不旋、會飄）
export function srvContact(p,kind){const f=tnet(p.team),side=p.hitS&&Math.abs(p.hitS.z-p.z)>.03?Math.sign(p.hitS.z-p.z):-f;if(kind==='jf')return{x:p.x+f*1.05,y:HANDUP+.12+p.jumpH*.6,z:p.z+side*.3};return{x:p.x+f*(isJ(kind)?1.75:.3),y:isJ(kind)?HANDUP+.15+p.jumpH*.85:SRVY,z:p.z+side*.3};}
// 這一刻手打得到球的高度（離腳底）：跳起來照空中的擊球點，站著照站直搆得到的高度
export const srvHand=(p,kind)=>jumpSrv(kind)&&p.y>.2?HANDUP+.12:SRVY;
// 玩家按下擊球：手臂先揮 SRV_SWING 秒、球順勢進到手掌才打出去（以前按下去那一格球就飛走，手還在拋球的位置）。時機的好壞還是照按下去那一刻算
//   2026-12-26 使用者要以前的手感：設 0＝按下去那一格就打出去（中間有一版是 .075，按下到球離手慢 5 格）
export const SRV_SWING=0;
export function srvReqStep(p,dt){const r=p.srvReq,B=WORLD.ball;if(!r)return;if(!B.toss||WORLD.server!==p){p.srvReq=null;return;}const c=srvContact(p,'stand'),left=r.t-WORLD.time,k=clamp(dt/Math.max(left,dt),0,1)*.9;
  B.x+=(p.x+tnet(p.team)*.3-B.x)*k;B.y+=(p.y+srvHand(p,r.tk)-B.y)*k;B.z+=(c.z-B.z)*k;if(left<=dt*.5){p.srvReq=null;doServe(p,jumpSrv(r.tk)?(p.y>.2?r.tk:'stand'):r.tk,r.q);}}
export function startToss(p,kind){p.srvReq=null;WORLD.ball.held=p;placeHeld();WORLD.ball.held=null;WORLD.ball.toss=true;WORLD.ball.tossKind=kind;
  const vy=isJ(kind)?7.2:kind==='jf'?6.3:5.4,c=srvContact(p,kind),y0=WORLD.ball.y,a=.5*G,b=-vy,cc=c.y-y0,disc=b*b-4*a*cc,t=disc>0?(-b+Math.sqrt(disc))/(2*a):.9;
  WORLD.ball.vy=vy;WORLD.ball.vx=(c.x-WORLD.ball.x)/t;WORLD.ball.vz=(c.z-WORLD.ball.z)/t;WORLD.ball.tossT=t;p.tossAt=WORLD.time;}
export const SERVEN={stand:'飄球',jump:'跳發',jfloat:'平飄',jf:'跳飄',sky:'天花板',hookR:'右旋跳發',hookL:'左旋跳發',drop:'下墜跳發'};
// 帶旋轉的平打：照旋轉會彎多少反推瞄準點，讓球最後還是落在 (tx,tz)（旋轉在 WORLD.ball.spS／spT，先設好再呼叫）
function spinDrive(tx,tz,speed){const B=WORLD.ball;let ax=tx,az=tz;for(let i=0;i<6;i++){driveTo(ax,az,speed);if(!B.spS&&!B.spT)return;
  const b={x:B.x,y:B.y,z:B.z,vx:B.vx,vy:B.vy,vz:B.vz,spS:B.spS,spT:B.spT,spX:B.spX};for(let k=0;k<400&&b.y>BR;k++)stepB(b,1/60);ax+=(tx-b.x)*.9;az+=(tz-b.z)*.9;}}
const setSpin=(fx,t)=>{const B=WORLD.ball,S=fx&&FEAT[fx].spin;B.spS=S?S.s:0;B.spT=S?S.t:0;B.spX=sd(t);}; /* spX＝發球這一邊：下墜的上旋過網之後才作用 */
// 站著發的三種球的弧頂高度（doServe 和輔助線 srvPreview 共用）
const srvApex=(kind,y)=>kind==='sky'?SKY_APEX:kind==='jf'?Math.max(y+.08,NETH+.75):kind==='jfloat'?Math.max(y+.25,3.15):Math.max(y+.5,3.7);
// 這個人現在選得到哪幾種發球：解鎖了「天花板發球」（sim/feats）才多一種
export const srvOrder=p=>{const L=SRV_FEATS.filter(k=>featHas(p,k));return L.length?[...SRV_ORDER,...L]:SRV_ORDER;};
// 玩家發球類型：輪到你發球時用 R／滾輪切換，發球鍵就發這一種（Shift＋發球鍵＝跳發、接球鍵＝跳飄 的舊按法照樣能用）
export const SRV_ORDER=['stand','jump','jfloat','jf'];
export function srvStep(p,dir){const L=srvOrder(p),i=Math.max(0,L.indexOf(p.srvType||'stand'));p.srvType=L[(i+dir+L.length)%L.length];
  sayTo(p,'發球：'+SERVEN[p.srvType],'#c9f0ff');IO.SFX.call&&IO.SFX.call();}
// 用真正的飛行模擬（含空氣阻力、飄球晃動）算球過網時的高度
export function netY(){const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz,float:WORLD.ball.float,fseed:WORLD.ball.fseed};let px=b.x;for(let i=0;i<360;i++){px=b.x;stepB(b,1/60);if(Math.sign(px)!==Math.sign(b.x)&&px!==0)return b.y;if(b.y<0)return -1;}return 9;}
export function doServe(p,kind,q){kind=skyKind(p,kind);if(FEAT[p.srvType]&&!featHas(p,p.srvType))p.srvType='stand';const fx=spinSrv(kind)?kind:null;if(fx)kind='jump'; /* 旋球跳發：其餘照跳發算，多帶旋轉（fx） */ /* 天花板發球：有解鎖才發得出來，發完就用掉（sim/feats/effects.js） */p.hit={k:'serve',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,t:WORLD.time};
  const t=p.team,so=sd(1-t);WORLD.ball.toss=false;WORLD.ball.held=null;WORLD.ball.serve=true;WORLD.ball.srvKind=kind;WORLD.ball.srvQ=q;WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.serveTag=null;WORLD.ball.trail=[];
  let d=4.5+rnd()*3.8,z=(rnd()-.5)*2*(M.wid-.6);
  if(p.human){const a=humanAim(t);d=a.d;z=a.z;}
  else{// AI 發球落點策略：深角、短球、兩人中間的縫、指定接球比較差的人、隨便發
    const TS2=WORLD.tac&&WORLD.tac[t].srv,mon=(hasT(p,'server')||psOf(p).hunt||TS2==='hunt')&&rnd()<.7,rc=team(1-t).filter(x=>x.role!=='set'),r=mon?.7:TS2==='deep'&&rnd()<.6?.1:TS2==='short'&&rnd()<.55?.3:rnd(); // 打法「發球獵人」、戰術「追著弱點／壓深／短球搶攻」 // 發球怪物：七成專挑一傳最差的人
    //   會看接球的人站哪：深角挑比較空的那一角、短球只在對方都站得深時才發、其餘找離接球的人最遠的空檔
    if(r<.26){WORLD.ball.serveTag='深角';d=7.4+rnd()*1.1;z=(rnd()<.5?-1:1)*(M.wid-.5-rnd()*.7);if(rnd()<.7&&openAt(t,d,-z)>openAt(t,d,z)+.4)z=-z;}
    else if(r<.4&&kind!=='jump'&&rc.every(x=>Math.abs(x.x)>4.4)){WORLD.ball.serveTag='短球';d=2.3+rnd()*1.3;z=(rnd()-.5)*5.5;}
    else if(r<.66&&rc.length>1){WORLD.ball.serveTag='兩人中間';const a=rc[Math.floor(rnd()*rc.length)],b=rc.filter(x=>x!==a).reduce((m,x)=>Math.hypot(x.x-a.x,x.z-a.z)<Math.hypot(m.x-a.x,m.z-a.z)?x:m);d=clamp((Math.abs(a.x)+Math.abs(b.x))/2,2.5,8.4);z=clamp((a.z+b.z)/2,-M.wid+.5,M.wid-.5);}
    else if(r<.82&&rc.length){WORLD.ball.serveTag='追人';const nz=mon?.4:3,w=rc.reduce((m,x)=>x.st.rcv+rnd()*nz<m.st.rcv+rnd()*nz?x:m);d=clamp(Math.abs(w.x)+(rnd()-.5),2.5,8.5);z=clamp(w.z+(rnd()-.5)*.8,-M.wid+.4,M.wid-.4);}
    else if(r<.93){WORLD.ball.serveTag='空檔';const a=openSpot(t,4.6,7.7,5,M.wid-1);d=a.d;z=a.z;}
    else WORLD.ball.serveTag='一般';
    if(polOn(p,'srv')){const a=POLICY.srv(p);if(a){d=a.d;z=a.z;WORLD.ball.serveTag='學出來';}}   // 學出來的決策（ai/policy.js）
    else if(learnOn(p)){const a=learnSrvAim(t);d=a.d;z=a.z;WORLD.ball.serveTag='學你：深角';}   // 電腦學我的打法（sim/ai/learned.js）：專打底線兩角
    if(kind==='jump')d=Math.max(d,5.6); // 跳發球速快，太短的落點會直接打網
  }
  // 時機越差，落點散得越開：PERFECT 幾乎打在準星上，BAD 可能偏 1.5 公尺以上
  if(hasT(p,'server'))q=Math.max(q,.85); // 發球怪物：發球時機幾乎都很好
  const kC={kind,d,z,bz:WORLD.ball.z};WORLD.ball.srvUlt=KP(p,'srv',kC).ult&&SRV_ULT[kind]?{k:kind,p}:null; /* 要在用掉技能（K）之前設好：畫面特效（HOOKS.skillUse）照這個決定顏色和樣子 */
  if(p.zone)q=Math.max(q,.96); // 覺醒：發球品質拉滿
  const X=K(p,'srv',kC),AK=X.act&&TS[X.act[0]],SKa=!!X.ult;if(X.floor)q=Math.max(q,X.floor);if(SKa)q=Math.max(q,.92);if(AK)WORLD.ball.trailC=AK.col;
  if(SKa&&SRV_ULT[kind]){const U=SRV_ULT[kind];pop(p,U.name+'！',U.col);WORLD.ball.trailC=U.col;say(`${p.ch.name}：${AK?AK.name+'・':''}${U.name}！`,U.col,true);}WORLD.ball.kPress=(X.press||0)+(X.spd||0)*.5; /* 球速快也比較難接：弧線要過網，球速本身加不了多少 */
  const sc=Math.pow(1-q,1.5)*(kind==='jump'?3:2.4)*Math.max(0,1-(X.aim||0));d+=(rnd()-.5)*sc;z+=(rnd()-.5)*sc*.8;
  const sv=(1+(X.spd||0))*(hasT(p,'server')?1.07:1);
  WORLD.ball.srvFx=fx;if(fx){d=clamp(d,4,8.2);z=clamp(z,-M.wid+.7,M.wid-.7);say(`${p.ch.name}：${FEAT[fx].name}！`,FEAT[fx].col,true);WORLD.ball.trailC=FEAT[fx].col;}
  if(kind==='jump'){let spd=jumpServeSpeedBase(p)*(.85+.25*q)*sv*(fx?.92:1);setSpin(fx,t);if(X.spd&&!fx)WORLD.ball.spT=X.spd*3; /* 發得更快：加上旋，過網才往下掉，才能打得又快又不出界 */if(X.bend&&!fx){WORLD.ball.spS=(z>WORLD.ball.z?-1:1)*so*.7;WORLD.ball.spX=sd(t);} /* 技能「過網後往旁邊彎」：落點還是瞄準的地方，路線是弧線 */spinDrive(so*d,z,spd);if(!p.human)for(let i=0;i<6&&netY()<NETH+.3;i++){spd*=.95;d=Math.min(d+.25,8.6);spinDrive(so*d,z,spd);} /* AI 跳發：過網太低就稍微放慢、打深一點 */WORLD.ball.power=servePower(p);HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',12,3);doShake(.2);IO.SFX.spike();if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,'spike',q,'air',0,false);}
  else{if(typeof IO.fxSpawn==='function'){IO.fxSpawn({tex:'ring',col:'#ffffff',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,s0:.15,s1:1.2,life:.28,a:.8});IO.fxSpawn({tex:'glow',col:'#ffffff',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,s0:.7,s1:.2,life:.12,depth:false});}
    d=Math.max(d,2.5);driveTo(so*d,z,floatServeSpeedBase(p)*sv);WORLD.ball.drive=false;
    // 弧度至少要高過網子 0.35 公尺：落點很近網時自動把弧線拉高
    // 跳飄：跳起來在高點打，弧線最平、飄得最兇；平飄：站著打，弧度低；一般飄球：弧度高
    let ap=srvApex(kind,WORLD.ball.y);if(X.spd&&kind!=='sky')ap=WORLD.ball.y+Math.max(.08,(ap-WORLD.ball.y)/((1+X.spd)*(1+X.spd))); /* 飄球的快慢看弧度：弧線壓平就更快到（過不了網下面會自己抬高） */if(kind==='sky'){d=clamp(d,3.5,8);say(`${p.ch.name}：天花板發球！`,'#7ad7ff',true);WORLD.ball.trailC='#7ad7ff';}const fl=kind==='sky'?0:((kind==='jf'?jumpFloatBase(p):1)+(SKa?.3:0)+(X.flt||0))*(hasT(p,'floater')?1.12:1)*(SKa&&kind==='stand'?1.25:SKa&&kind==='jf'?1.12:1);
    if(kind==='jf')d=Math.max(d,5.2);
    WORLD.ball.spS=WORLD.ball.spT=0;if(X.bend&&kind!=='sky'){WORLD.ball.spS=(z>WORLD.ball.z?-1:1)*so*.4;WORLD.ball.spX=sd(t);}
    for(let i=0;i<(X.spd?40:14);i++){lobTo(so*d,0,z,ap);if(WORLD.ball.spS){let ax=so*d,az=z;for(let j=0;j<5;j++){const L=predict(BR);if(!L)break;ax+=(so*d-L.x)*.9;az+=(z-L.z)*.9;lobTo(ax,0,az,ap);}}WORLD.ball.float=fl;if(kind==='sky'||netY()>NETH+(X.spd?.3-Math.min(.14,X.spd):.3))break;ap+=X.spd?.05:.2;}
    WORLD.ball.float=fl;WORLD.ball.fbk={s:rnd()<.5?-1:1,drop:rnd()<.3?1:rnd()<.5?.5:0};IO.SFX.palm();if(kind==='jf'){doShake(.08);if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,'spike',q*.6,'air',0,false);}}
  WORLD.ball.lastTeam=t;WORLD.ball.lastP=p;WORLD.ball.touches=0;WORLD.ball.cool=.3;WORLD.state='play';WORLD.ball.hitK='srv';WORLD.ball.prevHit=null;WORLD.ball.prevP=null;ms(p,'srv');pfx(p,'pow',1);if(kind==='jump'||kind==='jf')pfx(p,'jmp',1.5);p.swing=jumpSrv(kind)?.35:.5;p.pose=jumpSrv(kind)?'spike':'serve';IO.actKey(p,'serve',.1);
  if(q>.5)sigFx(p,'srv',WORLD.ball);
  const lab=q>.82?['PERFECT','#ffd23f']:q>.5?['GOOD','#3ee0a0']:['BAD','#a9b0cc'];pop(p,SERVEN[fx||kind]+' '+lab[0],lab[1]);kDone(p,'srv',{q});if(WORLD.pw)pwGain(p);}


// 發球輔助線：照目前的準星和發球類型，算出「時機完美」時的球路和落點（不含飄球的晃動和時機誤差；實際發球會因為時機散開）
// 和 doServe 用同一套算法（driveTo／lobTo＋過網高度修正），算完把球的狀態還原
export function srvPreview(p,kind){const B=WORLD.ball;if(!B)return null;
  const sv={x:B.x,y:B.y,z:B.z,vx:B.vx,vy:B.vy,vz:B.vz,drive:B.drive,float:B.float,spS:B.spS,spT:B.spT},pc=WORLD.PC;
  const t=p.team,so=sd(1-t),a=humanAim(t),k=1+(KP(p,'srv',{kind,d:a.d,z:a.z,bz:p.z}).spd||0);let d=a.d,z=a.z,c=srvContact(p,kind);
  // 球已經拋出去：擊球點看球本身（拋的時候就決定了會落到哪裡），不能再用球員現在的位置推——跳發、跳飄的人會往前助跑，
  // 用人的位置算，輔助線的起點和落點會一路被帶著跑（實測跳發起點偏 1.4 公尺）。球已經低於擊球高度就從球現在的位置出發
  if(B.toss){const dd=B.vy*B.vy-2*G*(c.y-B.y);if(dd>0&&B.y<=c.y+3){const tt=(B.vy+Math.sqrt(dd))/G;c={x:B.x+B.vx*tt,y:c.y,z:B.z+B.vz*tt};}else c={x:B.x,y:B.y,z:B.z};}
  B.x=c.x;B.y=c.y;B.z=c.z;B.float=0;B.spS=0;B.spT=0;const fx=spinSrv(kind)&&featHas(p,kind)?kind:null,spX0=B.spX;if(spinSrv(kind))kind='jump';
  if(fx){d=clamp(d,4,8.2);z=clamp(z,-M.wid+.7,M.wid-.7);}
  if(kind==='jump'){setSpin(fx,t);spinDrive(so*d,z,jumpServeSpeedBase(p)*1.1*k*(fx?.92:1));}
  else{d=Math.max(d,2.5);driveTo(so*d,z,floatServeSpeedBase(p)*k);let ap=srvApex(kind,B.y);if(kind==='sky')d=clamp(d,3.5,8);
    if(kind==='jf')d=Math.max(d,5.2);for(let i=0;i<14;i++){lobTo(so*d,0,z,ap);if(kind==='sky'||netY()>NETH+.3)break;ap+=.2;}}
  const b={x:B.x,y:B.y,z:B.z,vx:B.vx,vy:B.vy,vz:B.vz,spS:B.spS,spT:B.spT,spX:B.spX},path=[];B.spX=spX0;
  for(let i=0;i<400;i++){stepB(b,1/60);if(i%2===0)path.push({x:b.x,y:b.y,z:b.z});if(b.y<=BR)break;}
  Object.assign(B,sv);WORLD.PC=pc;
  return{path,land:{x:b.x,z:b.z},out:Math.abs(b.z)>M.wid||Math.abs(b.x)>M.half};}
