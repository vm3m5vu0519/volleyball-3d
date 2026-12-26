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
import { INTENT } from '../intent.js';
import { IO } from '../ports.js';
import { PRES } from '../pres.js';
import { newGame, setupServe, spot } from '../rules/rally.js';
import { WORLD, sd, team } from '../world.js';

export function trainStart(k){const D2=DRILLS[k];MATCH.tut=null;MATCH.mode='train';MATCH.drill=k;MATCH.trainT=TRAIN_T;MATCH.trainN=0;MATCH.trainTry=0;
  const keep=prep.role;prep.role=D2.role(prep.role);MATCH.trainRole=prep.role;IO.show(null);newGame();prep.role=keep;
  IO.g3.focus();try{const r=IO.g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
// 教學重開同一關：位置照教學的（主攻），不是玩家平常選的位置
export function trainAgain(){const keep=prep.role;prep.role=MATCH.trainRole||keep;newGame();prep.role=keep;}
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
  {const rh=$('resHero');if(rh)rh.hidden=true;const rs=$('resStat');if(rs){rs.innerHTML='';rs.hidden=true;rs.closest('.res')?.classList.remove('wide');}}IO.profHTML&&($('resG').innerHTML=IO.profHTML(R));$('bNext').hidden=true;if($('bPts'))$('bPts').hidden=true;$('bAgain').textContent='再練一次';$('bAgain').hidden=false;$('bMenu').textContent='回主選單';IO.show('vOver');}

// ── 首次遊玩教學（2026-12-07，暫時版）──
// 沿用訓練模式的做法（MATCH.mode='train'、每一球由 trainSetup 開始），差別：一關只練一個動作、做對 need 次就自動換下一關、不計時。
// 關卡資料在 data/drills.js 的 TUT；畫面（按鍵圖示、角色講話、提示、完成畫面）在 ui/tutorial.js，它只讀 MATCH.tut。
//   MATCH.tut：i 第幾關　k 情境　n 做對幾次　need 要幾次　rep 第幾球　okN／whyN 做對／做錯的次數（畫面看它有沒有變）　why 最近一次做錯的原因
//   first：從開始教學到第一次扣到球的遊戲秒數　over：迷你賽打完了
// 為了一關只教一件事，教學裡電腦幫忙做掉其他的事（只在教學裡）：扣球關把你放在助跑的位置、舉球一定給你高球；接球關球直接送到你身上；攔網關幫你貼網、對準攻手。
export const tutOn=()=>MATCH.mode==='train'&&!!MATCH.tut;
const TUT_NETX=.8;                                   // 攔網關：幫玩家站在離網這麼遠（要在 BLK.netX 以內手才算數）
const TUT_END={spike:.9,move:.8,recv:1,serve:.9,block:1.1};  // 做對之後再看幾秒才換下一球
const TUT_WALK=1.4;   // 攔網關自己走的那一球：起跳時左右離攻擊的人這麼近才算站對
// 起跳／攔網提示在這一球畫多少（view/jumpCue.js、blockCue.js）：2＝大字和圈　1＝只有圈　0＝都沒有（跟比賽一樣）
//   2026-12-26 新手試玩：教學每球都有「跳！」，比賽沒有，新手就站著看球掉。所以教學自己慢慢收掉：扣球三球 2→1→0、攔網兩球 2→1；連續做錯三次就退回上一段。迷你賽跟比賽一樣都沒有。
const cueLv=T=>{const b=T.miss>=3?1:0;return T.k==='spike'?Math.max(0,Math.min(2,2-T.n+b)):T.k==='block'?(T.n<1||b?2:1):0;};
export const tutCue=()=>tutOn()&&MATCH.tut.cue||0;
export const tutAim=()=>{const T=MATCH.tut;return tutOn()&&T.k==='move'&&T.n>=2&&T.n<T.need?T.aimSide||1:0;};   // 瞄準的目標是哪半邊（場地座標 z 的正負）；不是在瞄準就回傳 0
export function tutStart(){MATCH.mode='train';MATCH.tut={i:0,k:TUT[0].k,n:0,need:TUT[0].need,rep:0,okN:0,whyN:0,why:'',first:null,over:false,t0:0};MATCH.drill=TUT[0].k;MATCH.trainT=TRAIN_T;MATCH.trainN=0;MATCH.trainTry=0;
  const keep=prep.role;prep.role='oh';MATCH.trainRole='oh';IO.show(null);newGame();prep.role=keep;MATCH.tut.t0=WORLD.time;PRES.msgs=[];IO.g3.focus();}   // 滑鼠先不鎖：開頭有一張講話的卡片，卡片收掉才鎖（ui/tutorial.js）
export function tutStop(){MATCH.tut=null;MATCH.mode='free';}
// 換到第 i 關：比分歸零，馬上開始那一關的第一球
export function tutGo(i){const T=MATCH.tut,me=WORLD.ME;if(!T||!TUT[i]||!WORLD.human)return;T.i=i;T.k=MATCH.drill=TUT[i].k;T.goodLast=T.good|0;T.need=TUT[i].need;T.n=0;T.rep=0;T.why='';T.good=0;T.miss=0;
  WORLD.score=[0,0];if(T.k==='mini'){WORLD.serveTeam=me;WORLD.served=[false,false];WORLD.served[me]=true;WORLD.serverIdx=[0,0];WORLD.serverIdx[me]=Math.max(0,team(me).indexOf(WORLD.human));
    team(1-me).forEach(p=>p.dk=DIFF.easy);}   // 迷你賽的對手用「簡單」的電腦參數（訓練模式平常不套難度）
  setupServe(WORLD.serveTeam);}
// 送一顆高球到 (x,z)（跟 trainSetup 同一個做法），所有人回到接發球的位置
function tutFeed(atk,x,z,apex){const from=1-atk,B=WORLD.ball=newBall();B.x=sd(from)*5;B.y=2.6;B.z=z*.4;B.lastTeam=from;B.touches=0;B.free=true;B.serial=++WORLD.SERIAL;
  WORLD.players.forEach(p=>{const s=spot(p,'r');p.x=p.ox=sd(p.team)*s.d;p.z=p.oz=s.z;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=p.swing=p.loadT=p.landT=0;p.diveQ=null;p.jk='';p.arm=null;p.jumpAt=0;p.pose='';p.run=0;p.app=0;p.blockTried=-1;p.act=null;p.swingReq=null;p.charging=false;p.approach=false;p.hitDone=false;p.placed=1;});
  lobTo(x,0,z,apex);WORLD.state='play';WORLD.stT=0;WORLD.server=null;WORLD.PC={};}
function tutSetup(){const T=MATCH.tut,h=WORLD.human,me=WORLD.ME;if(!h)return false;
  T.rep++;T.cue=cueLv(T);T.walk=T.k==='block'&&T.n>=1&&!(T.miss>=3);T.off=false;T.cred=false;T.end=0;T.repT=0;T.pt=false;T.set=false;T.jumped=false;T.swung=false;T.held=false;T.toss=false;T.served=false;T.spk=false;T.goodRep=false;T.aimT=0;T.jump0=h.jumpN||0;T.hit0=h.hit?h.hit.t:-1;T.sc0=WORLD.score[me];
  if(T.k==='mini')return false;
  if(T.k==='serve'||T.k==='move'&&T.n>=2){T.aimSide=T.rep%2?1:-1;WORLD.serveTeam=me;WORLD.serverIdx[me]=Math.max(0,team(me).indexOf(h));return false;}   // 發球關；移動關的後半（瞄準）也用發球的站位：發球輔助線會跟著準星跑
  const hs=spot(h,'r'),ha=spot(h,'a');
  if(T.k==='move'){const dz=(T.rep%2?1:-1)*-Math.sign(hs.z||1)*(2.3+rnd()*.5);tutFeed(me,sd(me)*(hs.d+(T.rep%2?.5:-1.7)),hs.z+(Math.abs(hs.z+dz)<M.wid-.6?dz:-dz),7.5);WORLD.ball.letGo=[true,true];return true;}   // 球送到離你兩三公尺的地方，隊友不去接
  if(T.k==='spike'){tutFeed(me,sd(me)*(5.2+rnd()*.6),-Math.sign(ha.z||1)*(1.6+rnd()*1.2),5);h.x=h.ox=sd(me)*2.9;h.z=h.oz=ha.z;h.reqType='high';}   // 球送到另一邊給隊友接；你站在助跑的位置等舉球
  else if(T.k==='recv'){tutFeed(me,sd(me)*hs.d+(rnd()-.5)*.5,hs.z+(rnd()-.5)*.7,T.rep===1?8.5:5.6);}   // 第一球送高一點（約 2.4 秒才落地，以前 1.6 秒幾乎一定漏）                                                              // 球直接送到你站的地方
  else{tutFeed(1-me,sd(1-me)*(4.8+rnd()*1.2),(rnd()-.5)*3,5);h.x=h.ox=sd(me)*TUT_NETX;h.z=h.oz=0;}                                                   // 球送到對面，等他們打過來；你站在網前
  return true;}
function tutOk(by=''){const T=MATCH.tut;if(T.cred)return;T.cred=true;T.okBy=by;T.miss=0;T.n++;T.okN++;T.end=WORLD.time+(TUT_END[T.k]||1);}
function tutMiss(){const T=MATCH.tut,k=T.k,B=WORLD.ball,L=WORLD.lastLand||{x:0};
  // 攔網：過關標準只有一個——站在攻擊的人正前方、起跳時機剛好（手碰到球也算）。球會不會打到手有運氣，不拿來當標準
  if(k==='block'&&T.goodRep){T.good++;tutOk('time');return;}
  if(k==='block'&&T.off){T.miss=(T.miss|0)+1;T.why='side';T.whyN++;return;}
  // 扣球：有扣到但沒有成功（掛網、出界、被攔回來）
  T.why=k==='spike'?(T.spk?(B&&B.blockTouch?'blocked':WORLD.state==='point'&&Math.sign(L.x)!==sd(WORLD.ME)?'out':WORLD.state==='point'?'net':'blocked'):!T.set?'noset':!T.jumped?'nojump':!T.swung?'noswing':'miss'):k==='move'?'nomove':k==='recv'?(T.held?'miss':'nohold'):k==='serve'?'out':!T.jumped?'nojump':'miss';if(T.why!=='noset')T.miss=(T.miss|0)+1;T.whyN++;}
function tutNext(){const T=MATCH.tut;if(T.n>=T.need&&TUT[T.i+1])tutGo(T.i+1);else setupServe(WORLD.serveTeam);}
function tutEv(k,p){const T=MATCH.tut;if(T.k==='block'&&k==='block'&&p===WORLD.human)tutOk('touch');}   // 攔網碰到球
// 攔網關：這一跳的時機是「剛好」（畫面的攔網時機提示判的，由 ui/tutorial.js 告訴這裡）。這一球結束時算做對（見 tutMiss）。dz＝起跳時左右離球過網的位置幾公尺；自己走的那一球要站在正前方
export function tutCredit(dz=0){const T=MATCH.tut;if(!(tutOn()&&T.k==='block'&&WORLD.state==='play'))return;if(T.walk&&dz>TUT_WALK)T.off=true;else T.goodRep=true;}
function tutTick(dt){const T=MATCH.tut,h=WORLD.human,B=WORLD.ball,me=WORLD.ME,k=T.k;if(!h||!B)return;
  if(k==='mini'){T.n=WORLD.score[me];if(WORLD.state==='point'&&WORLD.stT>2.2&&Math.max(WORLD.score[0],WORLD.score[1])>=T.need){T.over=true;WORLD.state='over';IO.releasePointer();}return;}
  for(const p of WORLD.players)if(p.sk)p.sk=0;   // 前幾關不集氣：不會自動發動技能、不跳技能演出（迷你賽才開）
  if(WORLD.state==='play')T.repT+=dt;   // 這一球打了多久（等玩家發球的時間不算）
  if((h.jumpN||0)!==T.jump0)T.jumped=true;if(h.swingReq||h.hitDone&&h.y>0)T.swung=true;if(h.ready||h.arm==='rcv')T.held=true;
  const touched=h.hit&&h.hit.t>T.hit0&&B.lastP===h;
  if(k==='spike'){if(B.touches===2&&B.setInfo&&B.setInfo.hitter===h&&B.lastTeam===me)T.set=true;
    // 扣到球之後看結果：對方碰到（不是攔網）或球落在對方場內才算做對；掛網、出界、被攔回來不算
    if(touched&&h.hit.k==='spike'&&!T.spk){T.spk=true;T.end=WORLD.time+3.5;if(T.first===null)T.first=WORLD.time-T.t0;}
    if(T.spk&&!T.cred&&B.lastTeam===1-me&&!B.blockTouch)tutOk();}
  else if(k==='move'){if(T.n<2){if(touched)tutOk();}   // 前半：跑到落點（球落地時人在落點 1.1 公尺內；順手接起來也算）
    else if(WORLD.state==='serve'){const a=INTENT.cur.aim,s=T.aimSide||1,ok=a&&a.ok&&a.z*s>.6;   /* 只看左右。前後不管：站在底線時準星常落在自己這半場或底線後面，發球會自動換算到對面（actions/aim.js humanAim） */T.aimT=ok?T.aimT+dt:0;if(T.aimT>=.5)tutOk();}}   // 後半：準星停在發亮的那半邊半秒
  else if(k==='recv'){if(touched&&h.hit.k!=='spike')tutOk();}
  else if(k==='serve'){if(WORLD.state==='serve'){if(B.toss)T.toss=true;else if(T.toss){T.toss=false;T.why='drop';T.whyN++;}}   // 拋了沒打，球掉到地上
    else if(WORLD.state==='play'){if(B.serve&&B.lastP===h)T.served=true;if(T.served&&B.lastTeam===1-me)tutOk();}}             // 對方碰到球＝發進去了
  else if(k==='block'){
    // 幫玩家貼網；第一球連左右也幫忙對準攻手（只教什麼時候按），第二球換玩家自己左右走過去
    if(h.y===0&&WORLD.state==='play'){const a=B.setInfo&&B.touches===2&&B.lastTeam===1-me?B.setInfo.hitter:null,tz=Math.max(-M.wid+.5,Math.min(M.wid-.5,a?a.z:Math.sign(B.x)!==sd(me)?B.z:h.z)),dz=tz-h.z,st=4.5*dt;
      h.x=sd(me)*TUT_NETX;h.vx=0;if(!T.walk)h.z+=Math.abs(dz)<st?dz:Math.sign(dz)*st;}
    if(!T.end&&B.lastTeam===1-me&&Math.sign(B.x)===sd(me)&&Math.abs(B.x)>.5)T.end=WORLD.time+.9;}   // 對方的球已經過來了：這一球結束
  if(WORLD.state==='point'){if(!T.pt){T.pt=true;if((k==='serve'||k==='spike'&&T.spk)&&WORLD.score[me]>T.sc0)tutOk();
      if(k==='move'&&T.n<2&&Math.hypot(h.x-WORLD.lastLand.x,h.z-WORLD.lastLand.z)<1.1)tutOk();if(!T.cred&&!(k==='move'&&T.n>=2))tutMiss();}if(WORLD.stT>(T.cred?.8:1.3))tutNext();return;}
  if(T.end&&WORLD.time>=T.end){if(!T.cred){tutMiss();if(T.cred)return;}tutNext();return;}
  if(T.repT>18)tutNext();}
