// 訓練模式
import { $ } from '../../core/dom.js';
import { rnd } from '../../core/math.js';
import { M } from '../../data/court.js';
import { DRILLS, TRAIN_T, TUT } from '../../data/drills.js';
import { DIFF } from '../../data/difficulty.js';
import { pfx, settleProf } from './stats.js';
import { prep } from '../../model/lineup.js';
import { lobTo, newBall } from '../ball/physics.js';
import { MATCH } from './config.js';
import { endMatch } from './match.js';
import { IO } from '../ports.js';
import { PRES } from '../pres.js';
import { newGame, setupServe, spot } from '../rules/rally.js';
import { WORLD, sd, team } from '../world.js';

export function trainStart(k){const D2=DRILLS[k];MATCH.tut=null;MATCH.mode='train';MATCH.drill=k;MATCH.trainT=TRAIN_T;MATCH.trainN=0;MATCH.trainTry=0;
  const keep=prep.role;prep.role=D2.role(prep.role);MATCH.trainRole=prep.role;IO.show(null);newGame();prep.role=keep;
  IO.g3.focus();try{const r=IO.g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
// setupServe 會呼叫這個：訓練模式下每一球怎麼開始
export function trainSetup(t){if(MATCH.tut)return tutSetup();   // 首次遊玩教學：每一球怎麼開始（見下面）
  if(MATCH.drill==='serve'){const me=WORLD.ME;MATCH.trainHit=false;WORLD.serveTeam=me;WORLD.serverIdx[me]=Math.max(0,team(me).indexOf(WORLD.human));return false;}   // 發球練習：照正常流程，但一律輪到你發
  if(MATCH.drill==='recv'){WORLD.serveTeam=1-WORLD.ME;return false;}   // 接發：照正常流程，但一律對方發球
  const atk=MATCH.drill==='spike'?WORLD.ME:1-WORLD.ME,from=1-atk;   // 扣球：球送到我方；攔網：球送到對方
  WORLD.ball=newBall();WORLD.ball.x=sd(from)*5;WORLD.ball.y=2.6;WORLD.ball.z=(rnd()-.5)*4;WORLD.ball.lastTeam=from;WORLD.ball.touches=0;WORLD.ball.free=true;WORLD.ball.serial=++WORLD.SERIAL;
  WORLD.players.forEach(p=>{const s=spot(p,'r');p.x=p.ox=sd(p.team)*s.d;p.z=p.oz=s.z;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=0;p.jumpAt=0;});
  lobTo(sd(atk)*(4.5+rnd()*1.5),0,(rnd()-.5)*4,5);WORLD.state='play';WORLD.stT=0;WORLD.server=null;WORLD.PC={};MATCH.trainTry++;return true;}
export function trainEv(k,p,v){if(MATCH.mode!=='train'||!WORLD.human)return;if(MATCH.tut){tutEv(k,p);return;}const d=MATCH.drill;
  if(d==='serve'){if(!MATCH.trainHit&&(k==='ace'&&p===WORLD.human||k==='pass'&&p.team!==WORLD.ME)){MATCH.trainHit=true;MATCH.trainN++;}return;}   // 發球練習：對方接到（球進場）或直接得分，一球只算一次
  if(d==='spike'&&k==='kill'&&p===WORLD.human)MATCH.trainN++;
  else if(d==='recv'&&k==='pass'&&p===WORLD.human&&v>.6)MATCH.trainN++;
  else if(d==='block'&&k==='block'&&p===WORLD.human)MATCH.trainN+=v==='stuff'?2:1;
  if(d==='recv'&&k==='serve')MATCH.trainTry++;}
export function trainTick(dt){if(MATCH.mode!=='train'||WORLD.state==='over'||WORLD.state==='menu')return;if(MATCH.tut){tutTick(dt);return;}MATCH.trainT-=dt;if(MATCH.trainT<=0){MATCH.trainT=0;WORLD.state='over';endMatch();}}
// 訓練結束：練習中做的動作本來就會累積熟練度，成功次數再加在這個項目的熟練度上
export function trainEnd(){const D2=DRILLS[MATCH.drill];pfx(WORLD.human,D2.stat,MATCH.trainN*3);const R=settleProf(false);
  $('resT').textContent=D2.name+' 結束';$('resS').textContent=`${MATCH.trainN} 次${D2.unit}`;$('resN').textContent=R?`${R.name} 的熟練度`:'';
  {const rs=$('resStat');if(rs){rs.innerHTML='';rs.hidden=true;rs.closest('.res')?.classList.remove('wide');}}IO.profHTML&&($('resG').innerHTML=IO.profHTML(R));$('bNext').hidden=true;$('bAgain').textContent='再練一次';IO.show('vOver');}

// ── 首次遊玩教學（2026-12-07，暫時版）──
// 沿用訓練模式的做法（MATCH.mode='train'、每一球由 trainSetup 開始），差別：一關只練一個動作、做對 need 次就自動換下一關、不計時。
// 關卡資料在 data/drills.js 的 TUT；畫面（按鍵圖示、角色講話、提示、完成畫面）在 ui/tutorial.js，它只讀 MATCH.tut。
//   MATCH.tut：i 第幾關　k 情境　n 做對幾次　need 要幾次　rep 第幾球　okN／whyN 做對／做錯的次數（畫面看它有沒有變）　why 最近一次做錯的原因
//   first：從開始教學到第一次扣到球的遊戲秒數　over：迷你賽打完了
// 為了一關只教一件事，教學裡電腦幫忙做掉其他的事（只在教學裡）：扣球關把你放在助跑的位置、舉球一定給你高球；接球關球直接送到你身上；攔網關幫你貼網、對準攻手。
export const tutOn=()=>MATCH.mode==='train'&&!!MATCH.tut;
const TUT_NETX=.8;                                   // 攔網關：幫玩家站在離網這麼遠（要在 BLK.netX 以內手才算數）
const TUT_END={spike:1.3,recv:1,serve:.9,block:1.1};  // 做對之後再看幾秒才換下一球
export function tutStart(){MATCH.mode='train';MATCH.tut={i:0,k:TUT[0].k,n:0,need:TUT[0].need,rep:0,okN:0,whyN:0,why:'',first:null,over:false,t0:0};MATCH.drill=TUT[0].k;MATCH.trainT=TRAIN_T;MATCH.trainN=0;MATCH.trainTry=0;
  const keep=prep.role;prep.role='oh';MATCH.trainRole='oh';IO.show(null);newGame();prep.role=keep;MATCH.tut.t0=WORLD.time;PRES.msgs=[];IO.g3.focus();}   // 滑鼠先不鎖：開頭有一張講話的卡片，卡片收掉才鎖（ui/tutorial.js）
export function tutStop(){MATCH.tut=null;MATCH.mode='free';}
// 換到第 i 關：比分歸零，馬上開始那一關的第一球
export function tutGo(i){const T=MATCH.tut,me=WORLD.ME;if(!T||!TUT[i]||!WORLD.human)return;T.i=i;T.k=MATCH.drill=TUT[i].k;T.need=TUT[i].need;T.n=0;T.rep=0;T.why='';
  WORLD.score=[0,0];if(T.k==='mini'){WORLD.serveTeam=me;WORLD.served=[false,false];WORLD.served[me]=true;WORLD.serverIdx=[0,0];WORLD.serverIdx[me]=Math.max(0,team(me).indexOf(WORLD.human));
    team(1-me).forEach(p=>p.dk=DIFF.easy);}   // 迷你賽的對手用「簡單」的電腦參數（訓練模式平常不套難度）
  setupServe(WORLD.serveTeam);}
// 送一顆高球到 (x,z)（跟 trainSetup 同一個做法），所有人回到接發球的位置
function tutFeed(atk,x,z,apex){const from=1-atk,B=WORLD.ball=newBall();B.x=sd(from)*5;B.y=2.6;B.z=z*.4;B.lastTeam=from;B.touches=0;B.free=true;B.serial=++WORLD.SERIAL;
  WORLD.players.forEach(p=>{const s=spot(p,'r');p.x=p.ox=sd(p.team)*s.d;p.z=p.oz=s.z;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=p.swing=p.loadT=p.landT=0;p.diveQ=null;p.jk='';p.arm=null;p.jumpAt=0;p.pose='';p.run=0;p.app=0;p.blockTried=-1;p.act=null;p.swingReq=null;p.charging=false;p.approach=false;p.hitDone=false;p.placed=1;});
  lobTo(x,0,z,apex);WORLD.state='play';WORLD.stT=0;WORLD.server=null;WORLD.PC={};}
function tutSetup(){const T=MATCH.tut,h=WORLD.human,me=WORLD.ME;if(!h)return false;
  T.rep++;T.cred=false;T.end=0;T.repT=0;T.pt=false;T.set=false;T.jumped=false;T.swung=false;T.held=false;T.toss=false;T.served=false;T.jump0=h.jumpN||0;T.hit0=h.hit?h.hit.t:-1;T.sc0=WORLD.score[me];
  if(T.k==='mini')return false;
  if(T.k==='serve'){WORLD.serveTeam=me;WORLD.serverIdx[me]=Math.max(0,team(me).indexOf(h));return false;}
  const hs=spot(h,'r'),ha=spot(h,'a');
  if(T.k==='spike'){tutFeed(me,sd(me)*(5.2+rnd()*.6),-Math.sign(ha.z||1)*(1.6+rnd()*1.2),5);h.x=h.ox=sd(me)*2.9;h.z=h.oz=ha.z;h.reqType='high';}   // 球送到另一邊給隊友接；你站在助跑的位置等舉球
  else if(T.k==='recv'){tutFeed(me,sd(me)*hs.d+(rnd()-.5)*.5,hs.z+(rnd()-.5)*.7,4.6);}                                                              // 球直接送到你站的地方
  else{tutFeed(1-me,sd(1-me)*(4.8+rnd()*1.2),(rnd()-.5)*3,5);h.x=h.ox=sd(me)*TUT_NETX;h.z=h.oz=0;}                                                   // 球送到對面，等他們打過來；你站在網前
  return true;}
function tutOk(){const T=MATCH.tut;if(T.cred)return;T.cred=true;T.n++;T.okN++;if(!T.end)T.end=WORLD.time+(TUT_END[T.k]||1);if(T.k==='spike'&&T.first===null)T.first=WORLD.time-T.t0;}
function tutMiss(){const T=MATCH.tut,k=T.k;T.why=k==='spike'?(!T.set?'noset':!T.jumped?'nojump':!T.swung?'noswing':'miss'):k==='recv'?(T.held?'miss':'nohold'):k==='serve'?'out':!T.jumped?'nojump':'miss';T.whyN++;}
function tutNext(){const T=MATCH.tut;if(T.n>=T.need&&TUT[T.i+1])tutGo(T.i+1);else setupServe(WORLD.serveTeam);}
function tutEv(k,p){const T=MATCH.tut;if(T.k==='block'&&k==='block'&&p===WORLD.human)tutOk();}   // 攔網碰到球
// 攔網關的另一種過關方式：照提示的時機起跳（畫面的攔網時機提示判「剛好」，由 ui/tutorial.js 告訴這裡）。照提示跳也只有三成碰得到球，所以時機對就算
export function tutCredit(){const T=MATCH.tut;if(tutOn()&&T.k==='block'&&WORLD.state==='play')tutOk();}
function tutTick(dt){const T=MATCH.tut,h=WORLD.human,B=WORLD.ball,me=WORLD.ME,k=T.k;if(!h||!B)return;
  if(k==='mini'){T.n=WORLD.score[me];if(WORLD.state==='point'&&WORLD.stT>2.2&&Math.max(WORLD.score[0],WORLD.score[1])>=T.need){T.over=true;WORLD.state='over';IO.releasePointer();}return;}
  if(WORLD.state==='play')T.repT+=dt;   // 這一球打了多久（等玩家發球的時間不算）
  if((h.jumpN||0)!==T.jump0)T.jumped=true;if(h.swingReq||h.hitDone&&h.y>0)T.swung=true;if(h.ready||h.arm==='rcv')T.held=true;
  const touched=h.hit&&h.hit.t>T.hit0&&B.lastP===h;
  if(k==='spike'){if(B.touches===2&&B.setInfo&&B.setInfo.hitter===h&&B.lastTeam===me)T.set=true;if(touched&&h.hit.k==='spike')tutOk();}
  else if(k==='recv'){if(touched&&h.hit.k!=='spike')tutOk();}
  else if(k==='serve'){if(WORLD.state==='serve'){if(B.toss)T.toss=true;else if(T.toss){T.toss=false;T.why='drop';T.whyN++;}}   // 拋了沒打，球掉到地上
    else if(WORLD.state==='play'){if(B.serve&&B.lastP===h)T.served=true;if(T.served&&B.lastTeam===1-me)tutOk();}}             // 對方碰到球＝發進去了
  else if(k==='block'){
    // 幫玩家貼網、左右對準攻手（這一關只教什麼時候按）
    if(h.y===0&&WORLD.state==='play'){const a=B.setInfo&&B.touches===2&&B.lastTeam===1-me?B.setInfo.hitter:null,tz=Math.max(-M.wid+.5,Math.min(M.wid-.5,a?a.z:Math.sign(B.x)!==sd(me)?B.z:h.z)),dz=tz-h.z,st=4.5*dt;
      h.x=sd(me)*TUT_NETX;h.vx=0;h.z+=Math.abs(dz)<st?dz:Math.sign(dz)*st;}
    if(!T.end&&B.lastTeam===1-me&&Math.sign(B.x)===sd(me)&&Math.abs(B.x)>.5)T.end=WORLD.time+.9;}   // 對方的球已經過來了：這一球結束
  if(WORLD.state==='point'){if(!T.pt){T.pt=true;if(k==='serve'&&WORLD.score[me]>T.sc0)tutOk();if(!T.cred)tutMiss();}if(WORLD.stT>(T.cred?.8:1.3))tutNext();return;}
  if(T.end&&WORLD.time>=T.end){if(!T.cred)tutMiss();tutNext();return;}
  if(T.repT>18)tutNext();}
