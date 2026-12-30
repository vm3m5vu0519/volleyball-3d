// 每一格把一個球員擺好：場上的位置和面向 → 這一格在做什麼 → 全身動作（bodyMotion.js，唯一的動作來源）→ 手貼到球上（contact.js）→ 頭髮、衣服
//   2026-12-26 使用者：「改完整新動作，上面不要有舊動作代碼疊在底下」→ 以前用角度公式擺隱形骨架、再跟片段混合的那一層整段刪掉
import { predict } from '../../sim/ball/physics.js';
import { BR, OVERY } from '../../data/court.js';
import { angLerp, clamp, lerp } from '../../core/math.js';
import { jumpSrv } from '../../sim/actions/serve.js';
import { TUNE, hitOff } from '../../model/tune.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, sd } from '../../sim/world.js';
import { bodyDrive, bodyLimit } from './bodyMotion.js';
import { castAux, castDrive, castSetup, castToss } from '../cast/cast.js';
import { tickAct } from './mocap.js';
import { RT, retarget } from './rig.js';
import { HIPY } from './skeleton.js';
import { vrmPost } from './vrmRuntime.js';
import { armClear } from './clear.js';
import { ballR, contactIK, predictRel, hitHand } from './contact.js';
import { TH } from '../renderer.js';
import { rigs } from './rig.js';

const GUP=1.15;   // 飛撲後畫面上的起身演多久（秒）；要跑的時候會加快，要碰球、起跳就馬上讓出來
// 得分之後大家停下來，常常兩個人站在同一點、疊成一個人：畫面上往旁邊讓開，發球前再慢慢走回模擬的位置（只動模型，不影響下一球）
const ROOM=.95;
function restRoom(p,R,dt){const O=R.rm||(R.rm=[0,0]),g=R.g.position;let tx=0,tz=0;
  if(WORLD.state==='point'&&!p.human&&!(p.y>0)&&!(p.dive>0)){const T=WORLD.players,i=T.indexOf(p);
    for(let j=0;j<T.length;j++){const q=T[j];if(q===p||q.team!==p.team||!q.human&&j>i&&!(q.dive>0))continue;   // 後面的人讓前面的人；玩家和趴在地上的人不動
      const m=rigs[j]&&rigs[j].rm||[0,0],dx=g.x+tx-q.x-m[0],dz=g.z+tz-q.z-m[1],d=Math.hypot(dx,dz);if(d>=ROOM)continue;const k=(ROOM-d)/(d>.05?d:1);tx+=(d>.05?dx:0)*k;tz+=(d>.05?dz:i%2?1:-1)*k;}
    if(Math.abs(g.x+tx)<.4)tx=Math.sign(p.x)*.4-g.x;}
  const ex=tx-O[0],ez=tz-O[1],e=Math.hypot(ex,ez),st=Math.min(e,(WORLD.state==='play'?2.4:1.3)*dt);if(e>1e-4){O[0]+=ex/e*st;O[1]+=ez/e*st;}else{O[0]=tx;O[1]=tz;}
  g.x+=O[0];g.z+=O[1];}
export function poseRig(p,R,dt){
  const a=PRES.ALPHA;
  R.g.position.set(lerp(p.ox,p.x,a),lerp(p.oy,p.y,a),lerp(p.oz,p.z,a));R.g.rotation.y=angLerp(p.oyaw??p.yaw,p.yaw,a);restRoom(p,R,dt);
  // 新規格的角色：趴著、剛要起身時身體不會一格轉 180 度（球賽裡的面向是瞬間換的），越站起來轉得越快，站好以後追上就照原本的
  if(R.glb&&R.glb.body){
    // 玩家發球：模擬的面向停在最後走路的方向，站定以後畫面上轉回來面對球網（發球本來就往那邊打）；發完一直到再走動、模擬的面向改變為止
    //   玩家托球：球再 0.5 秒就到手上、人已經慢下來時，先轉到面對球網；以前面向停在跑步的方向，碰球那一下才急轉身
    if(p.human){const sv=WORLD.state==='serve'&&WORLD.server===p,sb=WORLD.ball,su=!sv&&WORLD.state==='play'&&sb&&p.y<=0&&!(p.dive>0)&&!(p.rec>0)&&sb.setter===p&&sb.touches===1&&sb.lastTeam===p.team&&sb.lastP!==p&&Math.hypot(p.vx,p.vz)<2.5&&((L=>L&&L.t<.6&&Math.hypot(L.x-p.x,L.z-p.z)<1.3)(predict(OVERY))||predictRel(p,'over',30))||R.syw!==undefined&&p.hit&&p.hit.k==='over'&&WORLD.time-p.hit.t<.8&&p.y<=0&&Math.hypot(p.vx,p.vz)<1/* 托完先把手推完再轉身 */;if(sv||su)R.syw=p.yaw;else if(R.syw!==undefined&&(Math.abs(angLerp(R.syw,p.yaw,1)-R.syw)>.03||WORLD.state==='menu'))R.syw=undefined;if(R.syw!==undefined&&!(p.dive>0)&&(!sv||WORLD.ball&&WORLD.ball.toss||Math.hypot(p.vx,p.vz)<.4))R.g.rotation.y=p.team?-Math.PI/2:Math.PI/2;}
    const y=R.g.rotation.y,dn=p.dive>0||R.gup>0;if(R.glb.body.st&&R.glb.body.st.D){}/* 撲救整段的面向由 diveMotion.js 管 */else if(dn||R.yHold){const q=R.yHold??R.yv??y,/* 從上一格畫面的面向開始轉，不要一撲出去就跳成新的方向 */d=Math.atan2(Math.sin(y-q),Math.cos(y-q)),u=p.dive>0?0:clamp(1-(R.gup||0)/.72,0,1),m=(p.dive>0?R.glb&&R.glb.body?11:16:R.gup>0&&R.glb&&R.glb.body?lerp(1,4.5,u*u):lerp(1.5,16,u*u))*dt;R.yHold=q+clamp(d,-m,m);R.g.rotation.y=R.yHold;if(!dn&&Math.abs(d)<=m)R.yHold=null;R.yv=R.g.rotation.y;}
    // 站著、跑步時轉身：起頭和收尾都是緩的（同事原版的轉身速度）。以前跟著模擬的面向走，換方向幾乎是一格就轉過去；空中和擊球時跟緊一點，手才對得到球
    else{const d=Math.atan2(Math.sin(y-(R.yv??y)),Math.cos(y-(R.yv??y))),k=p.human&&p.swing>0&&p.y<=0&&p.pose==='over'?8/* 玩家托球中轉身慢一點（球到之前已經先轉好了）；電腦沒有先轉，要跟緊，手才對得到球 */:p.y>0||p.swing>0||WORLD.state==='serve'?26:R.glb.body.st&&R.glb.body.st.gk&&WORLD.time-R.glb.body.st.gt<.22?3:p.human?26/* 玩家轉向要跟手 */:13;/* 剛落地：先踩穩、手放下來，再轉身跑 */R.yv=Math.abs(d)>2.9&&!(dt>0)?y:(R.yv??y)+d*(1-Math.exp(-dt*k));R.g.rotation.y=R.yv;}}
  const air=p.y>0,sp=Math.hypot(p.vx,p.vz),run=sp>.12&&!air&&p.dive<=0&&p.stun<=0&&p.rec<=0;
  // 移動方向和臉的方向不一樣時（側移、倒退）：往後半邊＝步伐倒著播，腿擺動的平面轉向移動方向（最多 70 度）
  {const cy=Math.cos(p.yaw),sy=Math.sin(p.yaw),cf=p.vx*sy+p.vz*cy,cs=p.vx*cy-p.vz*sy;let ga=0;if(sp>.3&&run){const be=Math.atan2(cs,cf),ab=Math.abs(be);if(R.gb?ab<1.3:ab>1.9)R.gb=!R.gb;ga=clamp(R.gb?angLerp(Math.PI,be,1)-Math.PI:be,-1.22,1.22);}else if(sp<=.3)R.gb=false;
    const kq=1-Math.exp(-dt*10);R.ga=lerp(R.ga||0,ga,kq);R.gd=lerp(R.gd??1,R.gb?-1:1,kq);}
  // 死球、自己這隊發球時放鬆站著（1），對方要打過來時備戰（0）
  {const sv=WORLD.server,idle=WORLD.state!=='play'&&!(WORLD.state==='serve'&&sv&&sv.team!==p.team)?1:0;R.idw=lerp(R.idw??idle,idle,1-Math.exp(-dt*3));}
  // 起身：模擬只給 0.15 秒，畫面上多演一段；人已經可以移動，要碰球、起跳就馬上讓出來
  if(p.dive>0)R.gup=GUP;else if(R.gup>0)R.gup-=dt*(p.rec<=0?1+clamp(sp/2,0,.9):1);
  if(R.gup>0&&p.dive<=0&&(p.swing>0&&p.hit!==R.guh||p.loadT>0||air))R.gup=0;if(p.dive>0||p.rec>0)R.guh=p.hit;   // 撲球救起來那一下的揮臂計時還沒到，不算「起身到一半又去碰球」
  const pose=p.stun>0?'stun':p.dive>0?'dive':p.rec>0?'getup':R.gup>0&&!air&&!(p.swing>0&&p.hit!==R.guh)&&!(p.loadT>0)?'getup':p.swing>0?p.pose:'';
  if(!air)R.spd=0;else if(pose==='spike')R.spd=1;   // 這一跳已經揮過了：收手做完之後不要又回到拉弓
  const B=WORLD.ball,play=WORLD.state==='play',srv=WORLD.state==='serve'&&WORLD.server===p;
  const blk=air&&Math.abs(p.x)<1.4&&play&&B&&B.lastTeam!==p.team&&Math.sign(B.x)!==sd(p.team);
  const hitter=air&&!blk&&B&&(play&&(p.human||B.setInfo&&B.setInfo.hitter===p)||srv);
  // 電腦喊了球、人還在跑、球快落到身上：先把重心壓低（0～1）
  let crouch=0;if(!air&&!pose&&!p.ready&&!p.human&&play&&B&&B.call&&B.call[p.team]===p&&B.lastTeam!==p.team&&B.vy<0){const d=Math.hypot(B.x-p.x,B.z-p.z,B.y-1),u=clamp((2.6-d)/1.2,0,1)*clamp((2.6-B.y)/.7,0,1);crouch=u*u*(3-2*u);}
  R.aura.visible=false;tickAct(p,dt);
  if(R.glb&&R.glb.body){
    (!window.__oldBody&&castSetup(R,R.glb.body)?castDrive:bodyDrive)(p,R,dt,{pose,air,run,sp,hitter,blk,crouch,intro:p.introT>0,guard:1-R.idw,gk:1-clamp((R.gup||0)/GUP,0,1),dvk:1-(p.dive+(1-a)/60)/(p.diveT||.5),jserve:B&&B.toss&&jumpSrv(B.tossKind)});
    castToss(p,R,dt);bodyLimit(R,dt,contactIK(p,R,dt));armClear(p,R,dt);vrmPost(R,dt,castAux);}
  else{standIn(R,sp,dt);if(R.glb){retarget(R);contactIK(p,R,dt);vrmPost(R,dt);}else contactIK(p,R,dt);}
  if(TUNE.mark===p.name&&R.ct&&R.ct.w>0){const g=R.g.position,o=hitOff(p.name,R.ct.mode==='bump'||R.ct.mode==='over'?R.ct.mode:'spike'),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),r=R.ct.rel;TUNE.mp=[g.x+r.x+fx*o[1]+fz*o[2],g.y+r.y+o[0],g.z+r.z+fz*o[1]-fx*o[2]];TUNE.mt=WORLD.time;}   // 調整面板的擊球點標記
  // 給模擬用：拋球手掌心、擊球手肩膀的世界座標（發球時球放在手上）
  {const hp=p.holdP||(p.holdP=new TH.Vector3()),hs=p.hitS||(p.hitS=new TH.Vector3()),b=R.glb&&R.glb.B;
    const h=hitHand(p),K=R.glb&&R.glb.body&&R.hh&&srv&&!B.toss?R.hh:0,T=K?K==='L'?'Left':'Right':h?'Right':'Left',H=h?'Left':'Right';   // K：片段裡掌心朝上托著球的那隻手
    if(b&&b[T+'Hand']){b[T+'Hand'].getWorldPosition(hp);if(b[T+'HandMiddle1']){b[T+'HandMiddle1'].getWorldPosition(RT.w);hp.lerp(RT.w,.6);}if(K)hp.y+=ballR(0)+.014-BR*.85;/* 球坐在掌心上：畫出來的球比模擬的大，墊高到剛好貼著（模擬把球放在這個點上面 BR×0.85） */b[H+'Arm'].getWorldPosition(hs);}
    else{R.g.updateMatrixWorld(true);hp.set(0,-.08,0).applyMatrix4(R.arms[0].hd.matrixWorld);R.arms[1].sh.getWorldPosition(hs);}}}
// 模型還沒載完（或缺必要的骨頭、用不了全身動作）時的替代人偶：自然站著，移動時手腳小幅擺動
function standIn(R,sp,dt){const[aL,aR]=R.arms,[gL,gR]=R.legs,k=clamp(sp/3,0,1);R.ph=(R.ph||0)+dt*(3+sp*1.6);const w=Math.sin(R.ph)*k;
  R.hips.position.y=HIPY-.03*k;R.hips.rotation.x=0;R.spine.rotation.set(.06+.08*k,0,0);
  gL.th.rotation.x=-.08-.6*w;gR.th.rotation.x=-.08+.6*w;gL.kn.rotation.x=.16+.7*Math.max(0,-Math.cos(R.ph))*k;gR.kn.rotation.x=.16+.7*Math.max(0,Math.cos(R.ph))*k;for(const g of[gL,gR])g.ft.rotation.x=-(g.th.rotation.x+g.kn.rotation.x);
  aL.sh.rotation.set(.5*w,0,-.1);aR.sh.rotation.set(-.5*w,0,.1);aL.el.rotation.x=aR.el.rotation.x=-.3-.8*k;}
