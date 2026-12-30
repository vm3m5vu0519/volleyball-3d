// 超能力排球（暫時版）的規則和狀態。只有 MATCH.mode==='power' 時 WORLD.pw 才有東西，其他模式一律是 null；別的檔案都先問 WORLD.pw 才呼叫這裡
//   這個檔只依賴資料和 WORLD（physics、rally 都要用它，不能反過來 import 它們）；電腦怎麼用、怎麼防在 sim/ai/powerAI.js
//   WORLD.pw：ev 現在的場地事件、ice[隊] 冰牆、fk 分身球的假球、fx 給畫面看的事件（n 編號往上加，view/fx/power.js 只讀）、st 統計（測試用）
//   球員身上（只有這個模式才有）：pw 哪一種超能力、pe 能量 0～100、pwA 已經準備好（火球、分身球等下一次扣球）、pwH 停在原地到幾秒、pwN 用了幾次
import { rnd } from '../../core/math.js';
import { G, M, NETH, setGrav } from '../../data/court.js';
import { PWC, PWE, PWE_IDS, PWR, PWR_IDS } from '../../data/powers.js';
import { prep } from '../../model/lineup.js';
import { say } from '../feedback.js';
import { IO } from '../ports.js';
import { WORLD, sd, team } from '../world.js';
import { MATCH } from './config.js';

export const pwMode=()=>MATCH.mode==='power';
// 給畫面看的事件
export function pwFx(k,o){const W=WORLD.pw;W.fx.push({n:++W.n,k,...o});if(W.fx.length>30)W.fx.shift();}

// ---- 開賽、收掉 ----
export function pwEnd(){WORLD.pw=null;setGrav(1,1);}
// 每場開始都會叫（sim/rules/rally.js matchBegin）：不是這個模式就只把重力還原
export function pwBegin(){pwEnd();if(!pwMode())return;
  WORLD.pw={ev:null,evN:0,ice:[null,null],fk:null,fx:[],n:0,st:{use:{},ev:{},burn:0,guard:0,iceHit:0,iceBreak:0,split:0,fool:0}};
  WORLD.mom=null;   // 氣勢爆發、覺醒不用（會再加一層顏色和字）
  for(const t of [0,1]){const n={};for(const p of team(t)){p.tree={};p.eq='';p.eq2='';if(p.ft)p.ft.list=[];p.pe=40;p.pwA=0;p.pwH=0;p.pwN=0;p.pwJ=p.jumpH;
      p.pw=p===WORLD.human&&PWR[prep.pw]?prep.pw:'';if(p.pw)n[p.pw]=1;}
    // 隊友和對手隨機，同一隊同一種最多兩個人
    for(const p of team(t)){if(p.pw)continue;const L=PWR_IDS.filter(k=>(n[k]|0)<2);p.pw=L[Math.floor(rnd()*L.length)];n[p.pw]=(n[p.pw]|0)+1;}}}

// ---- 能量 ----
export function pwGain(p,n=PWC.gain){if(p&&p.pw)p.pe=Math.min(PWC.full,p.pe+n);}
export const pwFull=p=>p.pe>=PWC.full;
export function pwSpend(p){p.pe=0;p.pwN++;const U=WORLD.pw.st.use;U[p.pw]=(U[p.pw]|0)+1;}

// ---- 得分、每一球開始 ----
export const pwPts=()=>WORLD.pw.ev==='dbl'?PWC.pts:1;
function setEv(k){const W=WORLD.pw,low=k==='low';W.ev=k;setGrav(low?PWC.grav:1,low?PWC.pgrav:1);for(const p of WORLD.players)p.jumpH=p.pwJ*(low?PWC.jump:1);
  if(k){W.st.ev[k]=(W.st.ev[k]|0)+1;say(PWE[k].name,PWE[k].col,true);pwFx('ev',{id:k});}}
export function pwServe(){const W=WORLD.pw,n=Math.floor((WORLD.score[0]+WORLD.score[1])/PWC.evN);W.ice=[null,null];W.fk=null;for(const p of WORLD.players)p.pwH=0;
  if(n>W.evN){W.evN=n;const L=PWE_IDS.filter(k=>k!==W.ev);setEv(L[Math.floor(rnd()*L.length)]);}}
export function pwPoint(){for(const p of WORLD.players)pwGain(p,PWC.point);}

// ---- 瞬間移動之後停住 ----
export const pwHeld=p=>p.pwH>WORLD.time;

// ---- 火球、分身球：準備好之後，下一次扣球帶出去 ----
// 這一次扣球會帶什麼：自己準備好的；沒有的話，舉這顆球的舉球員準備好的（舉球員很少自己扣，他的能力交給接到球的攻手）
export function pwArmed(p){if(p.pwA)return p;const B=WORLD.ball,s=B&&B.touches>=2&&B.lastTeam===p.team?(B.lastP===p?B.prevP:B.lastP):null;return s&&s!==p&&s.role==='set'&&s.pwA?s:null;}
export const pwHitSpd=p=>{const a=pwArmed(p);return a&&a.pw==='fire'?PWC.fireSpd:1;};
export function pwHit(p){const a=pwArmed(p),B=WORLD.ball;if(!a)return;a.pwA=0;const k=a.pw;B.pwK={k,s:B.serial,t:p.team};B.trailC=PWR[k].col;if(k==='fire')B.power+=PWC.firePow;pwFx('hit',{id:k,p:p.id,x:B.x,y:B.y,z:B.z});}
// 飛著的球現在是不是火球／分身球（有人再碰到、碰到攔網就不是了）
export const pwBall=k=>{const B=WORLD.ball,K=B&&B.pwK;return!!(K&&K.k===k&&K.s===B.serial);};
// 接火球：旁邊有隊友一起頂就沒事（回傳 false，照平常接）；自己一個人接會被推著往後滑，球往後亂彈，隊友還救得到
export function pwBurn(p,v){const W=WORLD.pw,m=team(p.team).find(o=>o!==p&&o.y<.3&&o.stun<=0&&Math.hypot(o.x-p.x,o.z-p.z)<PWC.pair);
  if(m){W.st.guard++;pwFx('guard',{p:p.id,q:m.id});return false;}
  const l=Math.hypot(v.x,v.z)||1;p.stun=PWC.burnT;p.vx=v.x/l*PWC.push;p.vz=v.z/l*PWC.push;p.dive=0;W.st.burn++;pwFx('burn',{p:p.id});if(IO.SFX.knock)IO.SFX.knock();
  const B=WORLD.ball,a=sd(p.team);B.vx=a*(PWC.popV[0]+rnd()*PWC.popV[1]);B.vy=PWC.popY[0]+rnd()*PWC.popY[1];B.vz=(rnd()-.5)*PWC.popZ;B.drive=false;WORLD.PC={};pwGain(p);return true;}

// ---- 冰牆 ----
export function pwIce(p,z){const t=p.team;WORLD.pw.ice[t]={t,z:Math.max(-M.wid+PWC.iceW-.3,Math.min(M.wid-PWC.iceW+.3,z)),hw:PWC.iceW,hp:PWC.iceHp,until:WORLD.time+PWC.iceT,by:p,h:0,up:true};pwFx('ice',{t,z:WORLD.pw.ice[t].z});}
// 什麼時候立著：自己這隊拿著球（要打過去）和發球的時候自動降下去，不會擋到自己
const iceWant=(c,B)=>!!B&&WORLD.state==='play'&&!B.serve&&!(B.lastTeam===c.t&&Math.sign(B.x)===sd(c.t));
export function pwIceStep(dt){const I=WORLD.pw.ice;for(const t of [0,1]){const c=I[t];if(!c)continue;if(WORLD.time>c.until||WORLD.state!=='play'){pwFx('melt',{t,z:c.z});I[t]=null;continue;}
    c.up=iceWant(c,WORLD.ball);c.h=Math.max(0,Math.min(1,c.h+(c.up?1:-1)*PWC.iceUp*dt));}}
// 球從網子上方 (zc,yc) 過去，會不會撞到立著的冰牆（b 有沒有發球旗標由 iceWant 看）
const iceAt=(zc,yc)=>WORLD.pw.ice.find(c=>c&&c.up&&c.h>.5&&yc>NETH-.05&&yc<PWC.iceTop+.1&&Math.abs(zc-c.z)<c.hw+.1)||null;
// 碰過冰牆的球一定掉在場內：照落地時間把水平速度收小（離網最多 d 公尺），不會因為冰牆改了球路而出界
function pwKeepIn(b,d){const t=(b.vy+Math.sqrt(b.vy*b.vy+2*G*Math.max(0,b.y-.1)))/G,w=M.wid-.5;b.vx=Math.sign(b.vx)*Math.min(Math.abs(b.vx),d/t);b.vz=Math.max((-w-b.z)/t,Math.min((w-b.z)/t,b.vz));}
// 撞上去之後球怎麼走：實際撞到和落點預測用同一個算法，兩邊才會一致。回傳 'out' 彈回去、'crack' 彈回去而且裂了、'thru' 打碎了穿過去
function iceBounce(b,c,side){const v=Math.hypot(b.vx,b.vy,b.vz),fire=pwBall('fire'),hard=v>=PWC.iceHeavy||fire,left=c.hp-(fire?PWC.iceHp:hard?1:0);
  if(left<=0){const k=fire?PWC.fireIce:PWC.icePass;b.vx*=k;b.vy=Math.max(b.vy*.4,-1);b.vz*=k;b.spS=0;b.spT=0;pwKeepIn(b,8.3);return'thru';}
  b.x=side*.17;b.vy=PWC.iceBack[hard?1:0];b.spS=0;b.spT=0;
  b.vx=side*Math.max(1.5,Math.abs(b.vx)*.3);b.vz*=.35;pwKeepIn(b,7);
  return hard?'crack':'out';}
// 球這一格從 (px,py,pz) 飛到 b：落點預測、軌跡線用（只算，不改比賽狀態）
export function pwPredHit(b,px,py,pz){if(px*b.x>0||px===b.x||px===0)return;const f=(0-px)/(b.x-px),c=iceAt(pz+(b.z-pz)*f,py+(b.y-py)*f);if(c)iceBounce(b,c,Math.sign(px));}
// 真的過網那一格（sim/rules/rally.js crossNet）：回傳 true＝被擋回去了
export function pwWall(px,zc,yc){const c=iceAt(zc,yc),B=WORLD.ball,W=WORLD.pw;if(!c)return false;const side=Math.sign(px),fire=pwBall('fire'),r=iceBounce(B,c,side),by=c.by;W.st.iceHit++;
  B.serial=++WORLD.SERIAL;B.trail=[];B.trailC=null;B.letGo=null;B.cool=.12;B.reactT=WORLD.time+.2;B.atk=false;B.tip=false;B.perfect=false;B.heavy=false;B.drive=false;WORLD.PC={};
  if(r==='thru'){if(fire){B.pwK.s=B.serial;B.trailC=PWR.fire.col;}   // 火球一下就燒穿冰牆，還在燒但是變慢了，後面的人有時間靠過來一起頂
    W.st.iceBreak++;W.ice[c.t]=null;pwFx('shatter',{fire,t:c.t,z:c.z,y:yc,bz:zc});if(IO.SFX.stuff)IO.SFX.stuff();return false;}
  if(r==='crack')c.hp--;
  // 算冰牆那個人攔到球：掉在對方場內＝我方得分，對方還可以再碰三次
  if(B.lastTeam!==c.t){const a=B.lastP;if(a&&B.hitK==='atk'){a.stun=Math.max(a.stun,PWC.iceNumb);pwFx('numb',{p:a.id});}B.blkAtk=B.lastP;B.blkSet=B.prevP;B.prevP=null;B.hitK='blk';B.lastTeam=c.t;B.lastP=by;B.touches=0;B.blockTouch=true;}
  pwFx('icehit',{t:c.t,z:zc,y:yc,crack:r==='crack',side});if(IO.SFX.block)IO.SFX.block();return true;}
// 這條球路（網前 x 公尺、z 起點 → 對方場地 d、z）會不會撞牆；吊球要多高才過得去
export function pwIceOn(t,x,z,d,zz){const c=WORLD.pw.ice[t];if(!c||c.until-WORLD.time<.1)return null;const zc=z+(zz-z)*x/(x+d);return Math.abs(zc-c.z)<c.hw+.15?c:null;}
export function pwTipApex(p,d,z,a){return pwIceOn(1-p.team,Math.abs(WORLD.ball.x),WORLD.ball.z,d,z)?Math.max(a,PWC.iceTop+.55):a;}

// ---- 分身球 ----
// 真的那顆過網之後（沒有碰到攔網、冰牆）：旁邊多兩顆，落地時間一樣、落點不一樣
export function pwSplit(){const W=WORLD.pw,B=WORLD.ball;if(!pwBall('clone')||W.fk&&W.fk.s===B.serial)return;B.spS=0;B.spT=0;WORLD.PC={};
  const vy=B.vy;let t=0;{const b={x:B.x,y:B.y,z:B.z,vx:B.vx,vy,vz:B.vz};while(b.y>.16&&t<3){stepF(b,1/60);t+=1/60;}}
  const so=Math.sign(B.vx),L=[{d:Math.abs(B.x+B.vx*t),z:B.z+B.vz*t}],list=[];
  for(let i=0;i<40&&list.length<2;i++){const d=2.6+rnd()*5.6,z=(rnd()-.5)*2*(M.wid-.5);if(L.some(o=>Math.hypot(o.d-d,o.z-z)<PWC.cloneGap))continue;L.push({d,z});list.push({x:B.x,y:B.y,z:B.z,vx:(so*d-B.x)/t,vy,vz:(z-B.z)/t});}
  // 電腦看錯：整隊一起判斷，接球能力越好越不容易被騙；過一會兒看到影子才發現
  const D=team(1-B.pwK.t),r=D.reduce((a,p)=>a+p.st.rcv,0)/(D.length||1),fool=list.length&&rnd()<PWC.cloneFool-.035*r;
  W.fk={s:B.serial,t0:WORLD.time,list,see:fool?1+Math.floor(rnd()*list.length):0,until:WORLD.time+.2+rnd()*.35};W.st.split++;if(fool)W.st.fool++;pwFx('split',{x:B.x,y:B.y,z:B.z});}
const stepF=(b,dt)=>{b.vy-=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;};
export const pwFakes=()=>{const W=WORLD.pw,F=W&&W.fk;return F&&F.list.length?F.list:null;};
// 對手的分身球還分不出真假：畫面要把落點圈、預測線、擊球圈收起來，不然一看就知道
export const pwHide=()=>!!pwFakes()&&!!WORLD.ball&&WORLD.ball.serial===WORLD.pw.fk.s&&WORLD.ball.lastTeam!==WORLD.ME;
// 每一格：假球照飛；落地、碰到人、真的那顆被碰到就散掉
export function pwFakeStep(dt){const W=WORLD.pw,F=W.fk,B=WORLD.ball;if(!F)return;const over=!B||WORLD.state!=='play'||B.serial!==F.s;
  F.list=F.list.filter((b,i)=>{if(b.gone)return false;b.ox=b.x;b.oy=b.y;b.oz=b.z;stepF(b,dt);const hit=over||b.y<.16||WORLD.players.some(p=>Math.sign(p.x)===Math.sign(b.x)&&b.y<p.y+1.7&&Math.hypot(p.x-b.x,p.z-b.z)<.5);
    if(hit){pwFx('poof',{x:b.x,y:Math.max(.16,b.y),z:b.z});if(F.see){F.see=0;}return false;}return true;});if(!F.list.length)W.fk=null;}
// 電腦眼裡球會掉到哪：被騙的時候看的是假的那顆（回傳 null＝沒被騙，照真的算）
export function pwSeen(t){const F=WORLD.pw.fk,B=WORLD.ball;if(!F||!F.see||!B||B.lastTeam===t||WORLD.time>F.until)return null;const f=F.list[F.see-1];if(!f)return null;
  const at=y0=>{const b={...f};let n=0;while(b.y>y0&&n++<200)stepF(b,1/60);return{x:b.x,z:b.z,t:n/60};};return{L:at(.82),L0:at(0)};}

// ---- 巨大球 ----
export const pwBig=()=>WORLD.pw.ev==='big';
export const pwReach=()=>pwBig()?PWC.reach:0;
export const pwMiss=()=>pwBig()?PWC.miss:1;
export const pwBlkW=()=>pwBig()?PWC.blkW:0;
export const pwBlkH=()=>pwBig()?PWC.blkH:0;
