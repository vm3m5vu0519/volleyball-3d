// 回合流程：開賽、發球輪轉、得分、犯規、比賽結束
import { HOOKS } from '../../app/hooks.js';
import { PRES } from '../../app/pres.js';
import { MATCH } from '../../app/settings.js';
import { SFX } from '../../audio/synth.js';
import { clamp, pick, rnd } from '../../core/math.js';
import { CHARS } from '../../data/characters.js';
import { BR, COL, LINES, M, NETH } from '../../data/court.js';
import { ROLES, SPOT } from '../../data/roles.js';
import { CAMC } from '../../input/camera.js';
import { applyGrowth } from '../../model/growth.js';
import { charOf, prep } from '../../model/lineup.js';
import { treeApply } from '../../model/loadout.js';
import { placeHeld } from '../actions/serve.js';
import { newBall } from '../ball/physics.js';
import { blockResolve } from '../duel/attackBlock.js';
import { netCord } from '../duel/netTouch.js';
import { say, talk } from '../feedback.js';
import { aceSay, applyBonus, matchSetup, pickAces, winPts } from '../modes/match.js';
import { perf, perfReset } from '../modes/stats.js';
import { trainEv, trainSetup } from '../modes/training.js';
import { mkP } from '../player/factory.js';
import { skPoint } from '../skills/runtime.js';
import { WORLD, sd, team } from '../world.js';
import { rebuildRigs } from '../../view/character/rig.js';
import { netHit } from '../../view/netMesh.js';


// Free Ball：接發球時玩家站後排中間；原本站中間的人換到玩家的位置
// 站位：每個人照自己位置站（左攻左、右攻右、中間中、舉球員網前）。以前玩家會跟中間手換到中間接球，玩家選右攻也站中間，已取消
export const spot=(p,k)=>SPOT[p.role][k];
export function newGame(){
  WORLD.players=[];WORLD.PID=0;WORLD.ME=prep.side;matchSetup();perfReset();
  for(const t of [0,1])for(const r of ROLES){
    if(t===WORLD.ME){const p=mkP(t,r,charOf(r,prep.chars[r]),r===prep.role);if(p.human)WORLD.human=p;WORLD.players.push(p);}
    else WORLD.players.push(mkP(t,r,pick(CHARS[r].filter(c=>c.id!==prep.chars[r])),false));}
  WORLD.players.forEach((p,i)=>p.num=[4,1,7,3][i%4]+(p.team?8:0));applyBonus();applyGrowth();pickAces();treeApply();
  WORLD.score=[0,0];WORLD.served=[false,false];WORLD.serverIdx=[0,0];PRES.msgs=[];PRES.parts=[];
  WORLD.serveTeam=rnd()<.5?0:1;WORLD.served[WORLD.serveTeam]=true;rebuildRigs();
  CAMC.camYaw=CAMC.camYawT=WORLD.ME?-Math.PI/2:Math.PI/2;CAMC.camPitch=CAMC.camPitchT=.3;setupServe(WORLD.serveTeam);say(`${COL[WORLD.serveTeam].name}先發球`,COL[WORLD.serveTeam].ui,true);aceSay();SFX.whistle();}
export function setupServe(t){if(MATCH.mode==='train'){if(trainSetup(t))return;t=WORLD.serveTeam;}
  WORLD.state='serve';WORLD.stT=0;
  const first=!WORLD.players.some(p=>p.placed);WORLD.players.forEach(p=>{const s=spot(p,'r');if(first||p.human){p.x=sd(p.team)*s.d;p.z=s.z;}p.placed=1;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=p.swing=p.loadT=p.landT=0;p.diveQ=null;p.jk='';p.arm=null;p.jumpAt=0;p.pose='';p.run=0;p.app=0;
    p.yaw=p.team?-Math.PI/2:Math.PI/2;p.tx=sd(p.team)*s.d;p.tz=s.z;p.blockTried=-1;p.act=null;p.swingReq=null;p.charging=false;p.approach=false;});
  // 輪發：四個人照順序輪流發球（舉球員也要發；他發球時由別人代舉）
  const order=team(t);WORLD.server=order[WORLD.serverIdx[t]%order.length];
  WORLD.server.x=sd(t)*(M.half+1.4);WORLD.server.z=WORLD.server.human?0:(rnd()-.5)*3;WORLD.server.tx=WORLD.server.x;WORLD.server.tz=WORLD.server.z;
  WORLD.ball=newBall();WORLD.ball.held=WORLD.server;placeHeld();WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;
  WORLD.players.forEach(p=>{p.ox=p.x;p.oy=p.y;p.oz=p.z;});WORLD.PC={};}
export function point$fn(w,why){
  if(WORLD.state!=='play')return;WORLD.state='point';WORLD.stT=0;WORLD.score[w]++;skPoint(w);
  if(WORLD.ball.lastTeam===w&&!WORLD.ball.blockTouch){if(WORLD.ball.atk&&WORLD.ball.attacker){perf(WORLD.ball.attacker,'kill');trainEv('kill',WORLD.ball.attacker);}else if(WORLD.ball.serve&&WORLD.ball.lastP)perf(WORLD.ball.lastP,'ace');}
  say(why||`${COL[w].name}得分！`,COL[w].ui,true);SFX.point();PRES.flash=.12;
  if(w!==WORLD.serveTeam){if(WORLD.served[w])WORLD.serverIdx[w]++;WORLD.served[w]=true;}WORLD.serveTeam=w;
  window.ptWin=w;
  talk(pick(team(w)),LINES.win);}
export const fault=(w,why)=>HOOKS.point(w,why);
export const gameOver=()=>(WORLD.score[0]>=winPts()||WORLD.score[1]>=winPts())&&Math.abs(WORLD.score[0]-WORLD.score[1])>=2;
// 攔網對決：吞下、攔回、撐起、打手出界、打穿
export function crossNet(px,py,pz){
  const f=(0-px)/(WORLD.ball.x-px),yc=py+(WORLD.ball.y-py)*f,zc=pz+(WORLD.ball.z-pz)*f;
  if(Math.abs(zc)>M.wid+.1&&yc>NETH-.3){if(WORLD.ball.lastTeam!==null)fault(1-WORLD.ball.lastTeam,'從標竿外過網');return;}
  const atkT=px<0?0:1,defT=1-atkT;
  // 攔網判定交給攻防核心（g15.js）：攔網手的手臂矩形 × 球過網的位置 × 力量差
  if(WORLD.ball.lastTeam===atkT&&yc>NETH-.15&&(WORLD.ball.atk||WORLD.ball.tip)&&blockResolve(zc,yc,atkT,defT))return;
  const nc=netCord(yc,zc);if(nc==='over')return;
  if(nc==='back'||yc<NETH+BR){if(typeof netHit==='function')netHit(zc,yc,clamp(WORLD.ball.vx,-14,14)*.9);WORLD.ball.x=px;WORLD.ball.vx*=-.25;WORLD.ball.vy=Math.min(WORLD.ball.vy,0)*.4;WORLD.ball.vz*=.5;WORLD.ball.atk=false;WORLD.ball.heavy=false;WORLD.PC={};HOOKS.burst(0,Math.max(.3,yc),zc,'#ffffff',6,2);SFX.net();
    // 掛網：球打到網沒過去，一律算打的那一隊失分（這個遊戲不讓網子上的球繼續打）
    if(WORLD.ball.lastTeam!==null)fault(1-WORLD.ball.lastTeam,'掛網！');else say('掛網！','#a9b0cc');}}
