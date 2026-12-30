// 模擬一格（固定步長）
import { clamp, rnd } from '../core/math.js';
import { BR, G, HANDUP, M, SRVY } from '../data/court.js';
import { D } from '../data/difficulty.js';
import { aiJumpServeChance } from '../model/mechanics.js';
import { S, saveS } from '../model/settings.js';
import { bodyTouch, missChance, touch, zoneOf } from './actions/pass.js';
import { doServe, jumpSrv, placeHeld, srvContact, startToss } from './actions/serve.js';
import { brain } from './ai/brain.js';
import { skAI } from './ai/skillAI.js';
import { pwStep } from './ai/powerAI.js';
import { BALL_E, BRV, ballCollide, ballSnd, deadBall, spinRoll } from './ball/collide.js';
import { bodyBounce, bodyHitTest } from './ball/body.js';
import { stepB } from './ball/physics.js';
import { doShake, say } from './feedback.js';
import { HOOKS } from './hooks.js';
import { INTENT, withIntent } from './intent.js';
import { endMatch } from './modes/match.js';
import { setOver, setStart } from './modes/tour.js';
import { trainTick } from './modes/training.js';
import { humanAir, humanInput } from './player/control.js';
import { keepApart, updatePlayer } from './player/motor.js';
import { IO } from './ports.js';
import { PRES } from './pres.js';
import { crossNet, gameOver, setupServe } from './rules/rally.js';
import { kTick } from './skills/kit.js';
import { WORLD, sd, tnet } from './world.js';
import { hasT } from './traits.js';
import { psOf } from '../data/playstyles.js';
import { jsrvMul } from './ai/mood.js';
import { featSrv } from './feats/state.js';
import { learnOn, learnSrvKind } from './ai/learned.js';
import { realMatch } from './modes/config.js';
import { COVERR, PACE } from '../data/balance.js';
import { isCover } from './ai/cover.js';
// 電腦發球：大家站好了就發（以前固定等 2.6 秒）；有人還沒站好最多等 PACE.srvMax
function srvReady(){const T=WORLD.stT;return T>PACE.srvMax||T>PACE.srvMin&&WORLD.players.every(p=>p.human||p===WORLD.server||Math.hypot(p.x-p.tx,p.z-p.tz)<PACE.spot);}
export const SRV_WAIT=12; // 玩家拿球超過幾秒沒發就自動發
import { tg } from '../model/tune.js';
// 飄球變向：t＝落到接球高度前幾秒開始；side＝飄度 1 時橫移幾公尺；drop／stall＝下墜型多掉、少飛的量
export const FLOAT_BRK={t:.5,side:.75,drop:.35,stall:.6};

// 連線的其他玩家碰球：瞄準用他自己的意圖（準星、鏡頭），不是房主的
function touchAs(p,z,k){const it=INTENT.remoteOf&&INTENT.remoteOf(p);if(!it)return touch(p,z,k);const c=INTENT.cur;INTENT.cur=it;try{return touch(p,z,k);}finally{INTENT.cur=c;}}
export function update(dt){try{update0(dt);}finally{INTENT.remoteConsume();}}
export function update0(dt){
  WORLD.time+=dt;WORLD.PC={};
  if(PRES.flash>0)PRES.flash-=dt;if(PRES.shake>0)PRES.shake=Math.max(0,PRES.shake-dt*1.5);
  PRES.msgs.forEach(m=>m.t-=dt);PRES.msgs=PRES.msgs.filter(m=>m.t>0);
  PRES.parts.forEach(q=>{q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.big){q.vx*=.94;q.vz*=.94;q.vy=q.vy*.94-.6*dt;}else q.vy-=9*dt;q.t-=dt;});PRES.parts=PRES.parts.filter(q=>q.t>0&&q.y>-.2);
  if(WORLD.state==='menu'||WORLD.state==='over')return;
  if(INTENT.cur.T('cam')){S.cam=((S.cam|0)+1)%IO.CAMN.length;saveS();IO.syncSeg();say('鏡頭：'+IO.CAMN[S.cam],'#c9bde0');}
  humanInput(dt);INTENT.eachRemote(()=>humanInput(dt));kTick(dt);skAI();if(WORLD.pw)pwStep(dt);trainTick(dt);brain(0);brain(1);
  WORLD.players.forEach(p=>{const it=INTENT.remoteOf(p);it?withIntent(p,it,()=>updatePlayer(p,dt)):updatePlayer(p,dt);});keepApart();
  for(let i=0;i<WORLD.players.length;i++)for(let j=i+1;j<WORLD.players.length;j++){const a=WORLD.players[i],b=WORLD.players[j];if(a.team!==b.team)continue;
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>0&&d<.55){const k=(.55-d)/2/d;a.x-=dx*k;a.z-=dz*k;b.x+=dx*k;b.z+=dz*k;}}
  WORLD.stT+=dt;
  if(WORLD.state==='serve'){const s=WORLD.server;
    if(!WORLD.ball.toss)placeHeld();
    // 玩家拿著球一直不發（離開座位、連線時掛著）：SRV_WAIT 秒後自動幫他發一顆飄球，比賽不會卡住（正式規則是 8 秒要發出去）
    if(s.human&&!WORLD.ball.toss&&WORLD.stT<=SRV_WAIT)s.autoSrv=0;
    if(s.human&&!WORLD.ball.toss&&WORLD.stT>SRV_WAIT&&realMatch()){startToss(s,'stand');s.autoSrv=WORLD.time+WORLD.ball.tossT;}
    if(s.human&&WORLD.ball.toss&&s.autoSrv&&WORLD.time>=s.autoSrv-.02){s.autoSrv=0;doServe(s,WORLD.ball.tossKind==='stand'?'stand':WORLD.ball.tossKind,.5);return;}
    if(!s.human&&!WORLD.ball.toss&&WORLD.ball.aiK&&(Math.abs(s.x-s.tx)<.12||WORLD.stT>4.6)){s.tk=WORLD.ball.aiK;startToss(s,s.tk);if(jumpSrv(s.tk)){s.tx=srvContact(s,s.tk).x-tnet(s.team)*.3;}}
    else if(!s.human&&!WORLD.ball.toss&&!WORLD.ball.aiK&&srvReady()){s.tk=featSrv(s)||(learnOn(s)?learnSrvKind():hasT(s,'floater')?(rnd()<.6?'jf':'jfloat'):rnd()<aiJumpServeChance(s)*(hasT(s,'server')?2.2:1)*(psOf(s).jsrv||1)*jsrvMul(s)*(WORLD.tac&&WORLD.tac[s.team].srv==='bomb'?1.8:1)?'jump':rnd()<.35?'jf':rnd()<.35?'jfloat':'stand');WORLD.ball.aiK=s.tk;   /* 先決定發哪一種；大力跳發要先退後再拋（上一行等他走到位） */
      if(jumpSrv(s.tk)&&s.tk!=='jf')s.tx=sd(s.team)*(M.half+2.4);
      // 跳發：一路跑到拋球的落點下面（以前助跑 0.4 秒後就往回走，擊球時人離球還有 1.3 公尺）
      else{startToss(s,s.tk);if(jumpSrv(s.tk))s.tx=srvContact(s,s.tk).x-tnet(s.team)*.3;}}
    if(WORLD.ball.toss){WORLD.ball.vy-=G*dt;WORLD.ball.y+=WORLD.ball.vy*dt;WORLD.ball.x+=WORLD.ball.vx*dt;WORLD.ball.z+=WORLD.ball.vz*dt;
      if(!s.human){if(jumpSrv(s.tk)&&s.y===0){if(WORLD.time-s.tossAt>.12&&WORLD.ball.vy>2.4){s.vx=tnet(s.team)*(s.tk==='jf'?1.5:2.6);s.vz=0;s.lungeT=.05;}if(WORLD.ball.vy<2.6&&WORLD.ball.vy>0&&s.loadT<=0){s.loadT=.1;s.loadApp=.6;}}
        if(WORLD.ball.vy<0&&WORLD.ball.y<=s.y+(jumpSrv(s.tk)?HANDUP+.2:SRVY+.04)&&(!jumpSrv(s.tk)||s.y>.3))doServe(s,s.tk,clamp(.5+rnd()*.45+D(s).q,0,1));}
      if(WORLD.state==='serve'&&WORLD.ball.y<.7){WORLD.ball.toss=false;WORLD.ball.held=s;placeHeld();say('重新拋球','#a9b0cc');}}
    INTENT.local.consume();return;}
  if(WORLD.state==='point'){deadBall(dt);if(WORLD.stT>(gameOver()?3:PACE.point)){if(gameOver()&&setOver())endMatch();else{if(WORLD.setNo>1&&WORLD.score[0]+WORLD.score[1]===0)setStart();setupServe(WORLD.serveTeam);}}INTENT.local.consume();return;}
  if(WORLD.ball.cool>0)WORLD.ball.cool-=dt;
  const px=WORLD.ball.x,py=WORLD.ball.y,pz=WORLD.ball.z;WORLD.ball.px=px;WORLD.ball.py=py;WORLD.ball.pz=pz;
  if(WORLD.ball.float>0&&WORLD.ball.y>1){const B=WORLD.ball,F=B.float;B.vz+=Math.sin(WORLD.time*9+B.fseed)*F*4.2*dt;B.vy+=Math.cos(WORLD.time*6+B.fseed)*F*1.2*dt;
    // 飄球最後才變向（2026-11-28 使用者：跳飄看起來沒有飄，軌跡和落點應該到最後一刻都看不出來）：
    //   過網之後、落到接球高度前 FLOAT_BRK.t 秒才開始橫移或下墜；預測落點（predict）不知道這件事，所以落點圈也是最後才跟著跑
    if(B.serve&&B.fbk&&B.lastTeam!==null&&Math.sign(B.x)===sd(1-B.lastTeam)){const rem=(B.vy+Math.sqrt(Math.max(0,B.vy*B.vy+2*G*(B.y-.9))))/G;
      if(rem<FLOAT_BRK.t){if(!B.fbk.on){B.fbk.on=1;if(Math.abs(B.z+B.vz*rem+B.fbk.s*F*FLOAT_BRK.side)>M.wid-.25)B.fbk.s=-B.fbk.s;} /* 會飄出邊線就往另一邊 */
        const a=2*F/(FLOAT_BRK.t*FLOAT_BRK.t)*tg('srv');B.vz+=B.fbk.s*FLOAT_BRK.side*(1-B.fbk.drop)*a*dt;B.vy-=FLOAT_BRK.drop*B.fbk.drop*a*dt;B.vx-=Math.sign(B.vx)*FLOAT_BRK.stall*B.fbk.drop*a*dt;}}}
  stepB(WORLD.ball,dt);WORLD.PC={};
  WORLD.ball.trail.push({x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z});if(WORLD.ball.trail.length>30)WORLD.ball.trail.shift();
  if(px*WORLD.ball.x<=0&&px!==WORLD.ball.x)crossNet(px,py,pz);
  if(WORLD.state!=='play'){INTENT.local.consume();return;}
  if(WORLD.human)humanAir(WORLD.human);INTENT.eachRemote(()=>humanAir(WORLD.human));
  if(WORLD.state!=='play'){INTENT.local.consume();return;}
  const ser0=WORLD.ball.serial,defer=new Set();
  const order=WORLD.players.slice().sort((a,b)=>(WORLD.ball.call[b.team]===b)-(WORLD.ball.call[a.team]===a));
  for(const p of order){
    if(Math.sign(WORLD.ball.x)!==sd(p.team)&&Math.abs(WORLD.ball.x)>BR)continue; /* 整顆球過到對方上空就不能碰（攔網另外判定） */
    if(WORLD.ball.cool>0&&p.team===WORLD.ball.lastTeam)continue;
    if(WORLD.ball.serve&&p.team===WORLD.ball.lastTeam)continue; /* 同隊發球不能碰（現實也是犯規） */
    if(WORLD.ball.lastTeam===p.team&&WORLD.ball.lastP===p&&!WORLD.ball.blockTouch)continue;
    if(p.human&&p.y>.15)continue;
    const z=zoneOf(p);if(!z)continue;
    if(p.human){
      if(z.closer&&z.k==='bump'){defer.add(p);continue;} // 球還在掉向手臂：下一幀再接（接在最靠近的位置）
      if(z.closer&&z.k==='over'&&p.arm){p.armT=Math.max(p.armT,.08);defer.add(p);continue;} // 舉球：按了之後等球到額頭前上方最近的那一刻才碰（跟接球一樣），按鍵的有效時間跟著延長
      if(p.arm&&!(p.arm==='rcv'&&z.k==='bump'&&p.ready)){const it=p.arm;p.arm=null;touchAs(p,z,it==='rcv'?'rcv':it);break;}
      // 擺好接球姿勢：球掉進手臂平台就自動墊起，擺得越早越準
      if(p.ready&&z.k!=='air'&&WORLD.ball.vy<.5){p.arm=null;touchAs(p,{k:z.k,q:clamp(z.q*.65+.35*Math.min(1,p.readyT/.3),0,1)},'rcv');break;}
      // 舉球手把球托給你、你卻沒跳：球掉到身邊時自動接（只會變成過網球）
      continue;}
    if(WORLD.ball.lastTeam===p.team&&WORLD.ball.touches>=3&&!WORLD.ball.blockTouch)continue; /* 自己隊已經碰滿三次（例如玩家第三下把球推過去）：AI 隊友不能再碰，不然會四次擊球 */
    if(WORLD.ball.lastTeam!==p.team&&p.rolls[WORLD.ball.serial]===undefined)p.rolls[WORLD.ball.serial]=rnd()<missChance(p);
    // 判定這球會失誤：不是呆站讓球落地，而是去接、但接壞（球亂飛）
    if(p.rolls[WORLD.ball.serial]){if(p.rolls[WORLD.ball.serial]===true&&z.k!=='air'&&WORLD.ball.y<1.3&&WORLD.ball.vy<0&&!z.closer){ /* 接壞也是等球到手邊才碰 */p.rolls[WORLD.ball.serial]='done';touch(p,{k:z.k,q:z.q,shank:true},'rcv');break;}continue;}
    if(WORLD.ball.lastTeam!==p.team&&WORLD.ball.letGo&&WORLD.ball.letGo[p.team])continue;
    // 怪招（ai/brain.js TRICK）：nkP 這位要在網前把對方送過來的球打掉
    const BB=WORLD.ball,nkP=!!(BB.nk&&BB.nk.s===BB.serial&&BB.nk.p[p.team]===p&&BB.lastTeam!==p.team&&z.k==='air');
    if(WORLD.ball.lastTeam!==p.team&&WORLD.ball.call[p.team]&&WORLD.ball.call[p.team]!==p&&WORLD.ball.call[p.team].stun<=0&&WORLD.ball.y>.6&&!nkP)continue;
    if(z.k==='air'&&WORLD.ball.lastTeam===p.team&&WORLD.ball.touches===1&&WORLD.ball.setter===p&&!p.jset)continue;
    if(z.k==='air'&&!(WORLD.ball.lastTeam===p.team&&WORLD.ball.touches===2)&&!(p.jset&&WORLD.ball.setter===p&&WORLD.ball.touches===1)&&!nkP)continue;
    if(z.k!=='air'&&z.q<.45&&WORLD.ball.y>.6&&WORLD.ball.vy<0&&z.k!=='dig'){defer.add(p);continue;} /* 等球掉進比較好的位置再接：這一格球碰到身體也不算 */
    const cvr=isCover(p)&&z.k!=='air';if(cvr&&WORLD.ball.y>COVERR.low&&WORLD.players.some(h=>h.human&&h.team===p.team)){defer.add(p);continue;} /* 補位（ai/cover.js）：球掉得夠低、玩家還是沒動，隊友才碰 */
    if(!cvr&&WORLD.ball.lastTeam===p.team&&WORLD.ball.touches===2&&WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter===WORLD.human&&WORLD.human.human&&p!==WORLD.human&&WORLD.human.stun<=0&&WORLD.ball.y>.6)continue;
    if(!cvr&&WORLD.ball.lastTeam===p.team&&WORLD.ball.touches===1&&WORLD.ball.setter&&WORLD.ball.setter!==p&&WORLD.ball.setter.stun<=0&&WORLD.ball.y>.6)continue;
    // AI 等球到離手（手臂平台）最近的那一刻才碰：擊球點在手真的搆得到的位置，畫面上手和球才對得起來。品質沿用球剛進判定區時的值（AI 的接球、扣球品質分布不變）
    // 舉球員太快舉球（使用者回報；實測約一成的球在一傳後 0.22～0.48 秒、球還在往上飛時就被舉出去）：一傳從低處彈起來、舉球員就在旁邊時，
    // 球往上經過手的高度那一刻就是「離手最近」，所以在上升途中就舉了。同隊第二球還在上升、而且掉回這個高度時水平只會偏 1.3 公尺以內（走得到）→ 等它過頂點掉下來再舉
    if(z.k==='over'&&WORLD.ball.vy>.8&&WORLD.ball.lastTeam===p.team&&WORLD.ball.touches===1&&Math.hypot(WORLD.ball.vx,WORLD.ball.vz)*(2*WORLD.ball.vy/9.8)<1.3){defer.add(p);continue;}
    if(z.closer){if(!p.zq||p.zq.s!==WORLD.ball.serial)p.zq={s:WORLD.ball.serial,q:z.q};defer.add(p);continue;}
    if(p.zq&&p.zq.s===WORLD.ball.serial)z.q=p.zq.q;
    touch(p,z,z.k==='air'?(p.jset&&WORLD.ball.setter===p&&WORLD.ball.touches===1?(p.jset==='dump'?'tip':'jset'):'atk'):'rcv');break;}
  // 球撞到身體（這一格沒有人碰球）：彈開、算那個人碰了一次（見 ball/body.js）。剛碰過球的那一隊在冷卻時間內不算（球從手上出去會先經過自己身邊）；玩家正在等球掉到手臂上的那一格也不算
  if(WORLD.state==='play'&&WORLD.ball.serial===ser0){const B=WORLD.ball,h=bodyHitTest(B,BR,p=>B.cool>0&&p.team===B.lastTeam||defer.has(p)||B.lastTeam===p.team&&(B.lastP===p||B.touches===1&&B.setter===p)); /* 用球的物理半徑（擦邊不算）；準備舉第二球的人正在等球掉下來、剛碰過球的人自己，不算 */
    if(h){if(HOOKS.bodyLog)HOOKS.bodyLog(h,B); /* 測試用 */const v=bodyBounce(B,h,BR);ballSnd(v,'body');WORLD.PC={};if(bodyTouch(h.p,h.part)){HOOKS.burst(B.x,B.y,B.z,'#ffffff',6,1.5);if(v>8)doShake(.1);}if(WORLD.state!=='play'){INTENT.local.consume();return;}}}
  // 比賽中撞到廣告牆、網柱：算出界
  if(WORLD.state==='play'){const ev=ballCollide(WORLD.ball,dt,false);if(ev==='wall'){WORLD.lastLand={x:WORLD.ball.x,z:WORLD.ball.z};HOOKS.point(WORLD.ball.lastTeam===null?1-WORLD.serveTeam:1-WORLD.ball.lastTeam,'出界！');INTENT.local.consume();return;}}
  if(WORLD.state==='play'&&WORLD.ball.y<=BRV){
    const v=-WORLD.ball.vy;WORLD.ball.y=BRV;WORLD.lastLand={x:WORLD.ball.x,z:WORLD.ball.z};IO.SFX.floor();if(typeof HOOKS.landFx==='function')HOOKS.landFx(WORLD.ball.x,WORLD.ball.z,Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz),!!(WORLD.ball.atk||WORLD.ball.heavy||WORLD.ball.serve&&WORLD.ball.drive));HOOKS.burst(WORLD.ball.x,0,WORLD.ball.z,'#e8f4f2',14,3);doShake(WORLD.ball.atk||WORLD.ball.heavy?.25:.12);/* 重球砸地震得明顯一點，輕球不變 */
    // 落地後照真實反彈繼續動（得分鏡頭裡看得到球彈起、滾走）
    WORLD.ball.vy=v*BALL_E;WORLD.ball.vx*=.85;WORLD.ball.vz*=.85;spinRoll(WORLD.ball);PRES.bounceSnd=WORLD.time;
    const inside=Math.abs(WORLD.ball.x)<=M.half+BR&&Math.abs(WORLD.ball.z)<=M.wid+BR;
    if(inside)HOOKS.point(WORLD.ball.x<0?1:0,WORLD.ball.netLive===WORLD.ball.serial&&Math.sign(WORLD.ball.x)===sd(WORLD.ball.lastTeam)?'掛網！':undefined);else HOOKS.point(WORLD.ball.lastTeam===null?1-WORLD.serveTeam:1-WORLD.ball.lastTeam,'出界！');}
  INTENT.local.consume();}
