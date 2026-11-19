// 訓練模式
import { $ } from '../../core/dom.js';
import { rnd } from '../../core/math.js';
import { DRILLS, TRAIN_T } from '../../data/drills.js';
import { STAT_N, gAddXp, gOf, gSave, gStatXp } from '../../model/growth.js';
import { prep } from '../../model/lineup.js';
import { lobTo, newBall } from '../ball/physics.js';
import { MATCH } from './config.js';
import { endMatch } from './match.js';
import { IO } from '../ports.js';
import { newGame, spot } from '../rules/rally.js';
import { WORLD, sd } from '../world.js';

export function trainStart(k){const D2=DRILLS[k];MATCH.mode='train';MATCH.drill=k;MATCH.trainT=TRAIN_T;MATCH.trainN=0;MATCH.trainTry=0;
  const keep=prep.role;prep.role=D2.role(prep.role);MATCH.trainRole=prep.role;IO.show(null);newGame();prep.role=keep;
  IO.g3.focus();try{const r=IO.g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
// setupServe 會呼叫這個：訓練模式下每一球怎麼開始
export function trainSetup(t){if(MATCH.drill==='recv'){WORLD.serveTeam=1-WORLD.ME;return false;}   // 接發：照正常流程，但一律對方發球
  const atk=MATCH.drill==='spike'?WORLD.ME:1-WORLD.ME,from=1-atk;   // 扣球：球送到我方；攔網：球送到對方
  WORLD.ball=newBall();WORLD.ball.x=sd(from)*5;WORLD.ball.y=2.6;WORLD.ball.z=(rnd()-.5)*4;WORLD.ball.lastTeam=from;WORLD.ball.touches=0;WORLD.ball.free=true;WORLD.ball.serial=++WORLD.SERIAL;
  WORLD.players.forEach(p=>{const s=spot(p,'r');p.x=p.ox=sd(p.team)*s.d;p.z=p.oz=s.z;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=0;p.jumpAt=0;});
  lobTo(sd(atk)*(4.5+rnd()*1.5),0,(rnd()-.5)*4,5);WORLD.state='play';WORLD.stT=0;WORLD.server=null;WORLD.PC={};MATCH.trainTry++;return true;}
export function trainEv(k,p,v){if(MATCH.mode!=='train'||!WORLD.human)return;const d=MATCH.drill;
  if(d==='spike'&&k==='kill'&&p===WORLD.human)MATCH.trainN++;
  else if(d==='recv'&&k==='pass'&&p===WORLD.human&&v>.6)MATCH.trainN++;
  else if(d==='block'&&k==='block'&&p===WORLD.human)MATCH.trainN+=v==='stuff'?2:1;
  if(d==='recv'&&k==='serve')MATCH.trainTry++;}
export function trainTick(dt){if(MATCH.mode!=='train'||WORLD.state==='over'||WORLD.state==='menu')return;MATCH.trainT-=dt;if(MATCH.trainT<=0){MATCH.trainT=0;WORLD.state='over';endMatch();}}
export function trainEnd(){const D2=DRILLS[MATCH.drill],cid=WORLD.human.ch.id,xp=MATCH.trainN*14+5;let up=gStatXp(cid,D2.stat,xp);if(D2.stat2)up+=gStatXp(cid,D2.stat2,Math.round(xp*.4));gAddXp(cid,Math.round(xp*.5));gSave();
  $('resT').textContent=D2.name+' 結束';$('resS').textContent=`${MATCH.trainN} 次${D2.unit}`;
  $('resN').textContent=`${WORLD.human.ch.name}：${STAT_N[D2.stat]}經驗 +${xp}${D2.stat2?`、${STAT_N[D2.stat2]} +${Math.round(xp*.4)}`:''}${up?`　能力提升 ${up} 點！`:''}`;
  {const rs=$('resStat');if(rs){rs.innerHTML='';rs.hidden=true;rs.closest('.res')?.classList.remove('wide');}}$('resG').innerHTML=`<span>${STAT_N[D2.stat]}：${(gOf(cid).sx[D2.stat]||0)}/100</span>`;$('bNext').hidden=true;$('bAgain').textContent='再練一次';IO.show('vOver');}
