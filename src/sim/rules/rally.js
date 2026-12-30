// 回合流程：開賽、發球輪轉、得分、犯規、比賽結束
import { clamp, pick, rnd } from '../../core/math.js';
import { shadowSetup } from '../ai/shadow.js';
import { CHARS } from '../../data/characters.js';
import { BR, COL, LINES, M, NETH, teamNames } from '../../data/court.js';
import { ROLE, ROLES, SPOT } from '../../data/roles.js';
import { charOf, prep, teamChars } from '../../model/lineup.js';
import { profCur } from '../../model/profile.js';
import { placeHeld } from '../actions/serve.js';
import { newBall } from '../ball/physics.js';
import { blockResolve } from '../duel/attackBlock.js';
import { netCord } from '../duel/netTouch.js';
import { ptFacts } from './pointFacts.js';
import { say, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { MATCH, ownProf } from '../modes/config.js';
import { aceSay, applyBonus, applyBoost, diffApply, matchSetup, pickAces, winPts } from '../modes/match.js';
import { applyProfile, applyStyles, treeApply, oppVary } from '../modes/roster.js';
import { applySchool, school } from '../modes/tour.js';
import { initMood, moodPoint } from '../ai/mood.js';
import { featInit, featPoint, featSkyOf, featWin } from '../feats/state.js';
import { perf, perfReset, statPoint } from '../modes/stats.js';
import { trainEv, trainSetup } from '../modes/training.js';
import { mkP } from '../player/factory.js';
import { IO } from '../ports.js';
import { PRES } from '../pres.js';
import { skPoint } from '../skills/runtime.js';
import { kInit, kRally } from '../skills/kit.js';
import { pwBegin, pwPoint, pwPts, pwServe, pwSplit, pwWall } from '../modes/power.js';
import { artOfChar } from '../../data/lobbyArt.js';
import { WORLD, sd, team } from '../world.js';


// 接發球時玩家站後排中間；原本站中間的人換到玩家的位置
// 站位：每個人照自己位置站（左攻左、右攻右、中間中、舉球員網前）。以前玩家會跟中間手換到中間接球，玩家選右攻也站中間，已取消
// 回傳的 z 是場地座標（藍隊已經左右鏡射，見 world.js zm）
export const spot=(p,k)=>{const s=SPOT[p.role][k];return p.team?{d:s.d,z:-s.z}:s;};
// 背號：球員用名冊上的號碼（data/lobbyArt.js 的 no）；對手的電腦球員固定分配。同隊重複（同一個人選了兩次）就往後找沒人用的，一律 1～18
const OPP_NUMS=[12,9,15,11];
export function giveNums(rosterFor){for(const t of [0,1]){const used=new Set(),L=WORLD.players.filter(p=>p.team===t);L.forEach((p,i)=>{const a=rosterFor(p)&&p.ch&&artOfChar(p.ch.id);let n=a?a.no:OPP_NUMS[i];while(used.has(n)||n<1||n>18)n=n%18+1;used.add(n);p.num=n;});}}
// 排四個位置的球員：有指定（mine）就用指定的；沒有就抽一位，避開 avoid（另一隊用的）
export function pickChars(mine,avoid){return ROLES.map(r=>{if(mine)return charOf(r,mine[r]);const pool=CHARS[r].filter(x=>!(avoid&&avoid[r]===x.id));return pick(pool.length?pool:CHARS[r]);});}
// 開賽歸零：單機（下面的 newGame）和連線（net/session.js 的 netStartLocal）都用這一份，球員排好之後呼叫。開賽要多做一件事就加在這裡，兩邊才不會漏
//   sim＝這台電腦真的在跑比賽（單機、房主）；連線的成員只歸零，王牌、打法、技能這些等房主的快照。順序會影響亂數，不要調換
export function matchBegin(sim){
  perfReset();if(sim){pickAces();applyStyles();initMood();featInit(winPts());treeApply();}
  kInit();WORLD.rage=[0,0];WORLD.tipTm=[0,0];if(sim)diffApply(true);WORLD.profDone=false;WORLD.sets=[0,0];WORLD.setNo=1;WORLD.setLog=[];
  WORLD.score=[0,0];WORLD.served=[false,false];WORLD.serverIdx=[0,0];PRES.msgs=[];PRES.parts=[];pwBegin(); /* 超能力排球：不是這個模式只會把 WORLD.pw 清成空的 */if(sim)shadowSetup(); /* 影子王牌：有的話裝上訓練出來的網路（ai/shadow.js） */}
export function newGame(){
  WORLD.players=[];WORLD.PID=0;WORLD.ME=prep.side;matchSetup();
  const pf=!ownProf()||MATCH.noProf?null:profCur(); // 自己就是某位球員時，隊友不要再有同一個人
  for(const t of [0,1]){const cs=t===WORLD.ME?pickChars(pf?teamChars():prep.chars):pickChars(null,prep.chars);let me=false;
    ROLES.forEach((r,i)=>{const hu=t===WORLD.ME&&!me&&r===prep.role;if(hu)me=true;const p=mkP(t,r,cs[i],hu);if(hu)WORLD.human=p;WORLD.players.push(p);});}
  WORLD.look=1+Math.floor(rnd()*1e9);oppVary();applyBonus();applySchool();{const S=school(),n=[null,null];if(S){n[1-WORLD.ME]=S.name;n[WORLD.ME]='我方';}teamNames(n[0],n[1]);}applyProfile();giveNums(p=>p.team===WORLD.ME);applyBoost();for(const p of WORLD.players)if(p.team!==WORLD.ME&&!p.star&&p.ch)p.ch={...p.ch,name:'對方'+ROLE[p.role].name}; /* 一般對手不是我們那十二個人：訊息寫位置，不要寫成「凪」「光」 */matchBegin(true);
  WORLD.serveTeam=rnd()<.5?0:1;WORLD.served[WORLD.serveTeam]=true;IO.rebuildRigs();
  IO.CAMC.camYaw=IO.CAMC.camYawT=WORLD.ME?-Math.PI/2:Math.PI/2;IO.CAMC.camPitch=IO.CAMC.camPitchT=.3;setupServe(WORLD.serveTeam);say(`${COL[WORLD.serveTeam].name}先發球`,COL[WORLD.serveTeam].ui,true);aceSay();IO.SFX.whistle();}
export function setupServe(t){if(MATCH.mode==='train'){if(trainSetup(t))return;t=WORLD.serveTeam;}
  WORLD.state='serve';WORLD.stT=0;
  const first=!WORLD.players.some(p=>p.placed);WORLD.players.forEach(p=>{const s=spot(p,'r');if(first||p.human){p.x=sd(p.team)*s.d;p.z=s.z;}p.placed=1;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=p.swing=p.loadT=p.landT=0;p.diveQ=null;p.jk='';p.arm=null;p.jumpAt=0;p.pose='';p.run=0;p.app=0;p.ready=false;p.readyT=0;
    p.yaw=p.team?-Math.PI/2:Math.PI/2;p.tx=sd(p.team)*s.d;p.tz=s.z;p.blockTried=-1;p.act=null;p.swingReq=null;p.charging=false;p.approach=false;});
  // 輪發：四個人照順序輪流發球（舉球員也要發；他發球時由別人代舉）
  {const order=team(t);WORLD.server=order[WORLD.serverIdx[t]%order.length];}
  (WORLD.ftLastSrv||(WORLD.ftLastSrv=[-1,-1]))[t]=WORLD.server.id;
  WORLD.server.x=sd(t)*(M.half+1.4);WORLD.server.z=WORLD.server.human?0:(rnd()-.5)*3;WORLD.server.tx=WORLD.server.x;WORLD.server.tz=WORLD.server.z;
  WORLD.ball=newBall();WORLD.ball.held=WORLD.server;placeHeld();WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;
  WORLD.players.forEach(p=>{p.ox=p.x;p.oy=p.y;p.oz=p.z;});WORLD.PC={};kRally();if(WORLD.pw)pwServe();} /* 角色技能：起跳高度、發球前的偵察提示（sim/skills/kit.js） */
export function point$fn(w,why){
  statPoint(w);if(WORLD.state!=='play')return;WORLD.state='point';WORLD.stT=0;WORLD.score[w]+=WORLD.pw?pwPts():1;if(WORLD.pw)pwPoint();skPoint(w);moodPoint(w);featPoint(w);diffApply();
  if(WORLD.ball.lastTeam===w&&!WORLD.ball.blockTouch){if(WORLD.ball.atk&&WORLD.ball.attacker){perf(WORLD.ball.attacker,'kill');featWin(WORLD.ball.attacker,'kill'); /* 場上解鎖：扣球得分 */trainEv('kill',WORLD.ball.attacker);}else if(WORLD.ball.serve&&WORLD.ball.lastP){perf(WORLD.ball.lastP,'ace');featWin(WORLD.ball.lastP,'ace');trainEv('ace',WORLD.ball.lastP);}else if(WORLD.ball.tip&&WORLD.ball.lastP)featWin(WORLD.ball.lastP,'tipk');}
  else if(WORLD.ball.lastTeam!==w){const ph=WORLD.ball.prevHit,k=WORLD.ball.hitK;if(WORLD.ball.touches===1&&ph&&ph.p&&ph.p.team===w&&k!=='atk'&&k!=='srv'&&(ph.k==='kill'||ph.k==='ace'))featWin(ph.p,ph.k,null,WORLD.ball.ftSnap);} // 場上解鎖：對方第一下碰到但沒接起來，也算扣球／發球得分（跟賽後數據同一個算法）
  say(why||`${COL[w].name}得分！`,COL[w].ui,true);{const m=PRES.msgs[PRES.msgs.length-1];m.pt=ptFacts(w,why);m.t=2.4;} /* 原因寫成一句話：view/pointLine.js */IO.SFX.point();PRES.flash=.12;
  if(w!==WORLD.serveTeam){if(WORLD.served[w])WORLD.serverIdx[w]++;WORLD.served[w]=true;{const k=team(w).indexOf(featSkyOf(w,(WORLD.ftLastSrv||[])[w]));if(k>=0)WORLD.serverIdx[w]=k;} /* 拿到天花板發球的人，這次發球權直接換他發（2026-12-01 使用者：整場只輪到一次，拿到也用不到） */}WORLD.serveTeam=w; /* 得分那段時間（state＝point）serveTeam 就是得分的隊伍：慶祝動作、表情看這個，連線成員也收得到 */
  talk(pick(team(w)),LINES.win);}
export const fault=(w,why)=>HOOKS.point(w,why);
export const gameOver=()=>(WORLD.score[0]>=winPts()||WORLD.score[1]>=winPts())&&Math.abs(WORLD.score[0]-WORLD.score[1])>=2;
// 攔網對決：吞下、攔回、撐起、打手出界、打穿
export function crossNet(px,py,pz){
  const f=(0-px)/(WORLD.ball.x-px),yc=py+(WORLD.ball.y-py)*f,zc=pz+(WORLD.ball.z-pz)*f;
  if(Math.abs(zc)>M.wid+.1&&yc>NETH-.3){if(WORLD.ball.lastTeam!==null)fault(1-WORLD.ball.lastTeam,'從標竿外過網');return;}
  const atkT=px<0?0:1,defT=1-atkT;
  if(WORLD.pw&&pwWall(px,zc,yc))return;   // 超能力排球：冰牆擋住了
  // 攔網判定交給攻防核心（g15.js）：攔網手的手臂矩形 × 球過網的位置 × 力量差
  if(WORLD.ball.lastTeam===atkT&&yc>NETH-.15&&(WORLD.ball.atk||WORLD.ball.tip)&&blockResolve(zc,yc,atkT,defT))return;
  const vx0=WORLD.ball.vx,nc=netCord(yc,zc);if(nc==='over'){if(typeof IO.netHit==='function')IO.netHit(zc,yc-.12,clamp(vx0,-14,14)*.55);return;} /* 擦網掉過去：網子上緣也要晃 */
  if(nc==='back'||yc<NETH+BR){if(typeof IO.netHit==='function')IO.netHit(zc,yc,clamp(WORLD.ball.vx,-14,14)*.9);WORLD.ball.x=px;WORLD.ball.vx*=-.25;WORLD.ball.vy=Math.min(WORLD.ball.vy,0)*.4;WORLD.ball.vz*=.5;WORLD.ball.atk=false;WORLD.ball.heavy=false;WORLD.PC={};HOOKS.burst(0,Math.max(.3,yc),zc,'#ffffff',6,2);IO.SFX.net();
    // 掛網：發球掛網、已經碰滿三次才掛網＝直接失分；還有次數的話球是活的，從網上掉下來可以救（真實規則）。
    //   2026-12-01 使用者：「有時候掛網球，ai 是可以救到的吧，可以盡力去救看看」——以前一律當場判失分。
    //   netLive＝掛網那一刻的球序號（有人再碰到球序號就變，自動失效）；AI 怎麼救在 ai/brain.js，沒救到落地照一般落地判（step.js 顯示「掛網！」）
    const B=WORLD.ball;if(B.lastTeam===null){say('掛網！','#a9b0cc');return;}
    if(B.serve||B.touches>=3){fault(1-B.lastTeam,'掛網！');return;}
    B.netLive=B.serial;B.serve=false;B.tip=false;B.reactT=WORLD.time+.12;say('碰到網子，還可以救！','#ffe08a');}
  else if(WORLD.pw)pwSplit();}   // 超能力排球：分身球過網後變三顆
