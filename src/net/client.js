// 成員端：送輸入、套用快照、內插、重播特效事件
import { SFX } from '../audio/synth.js';
import { angLerp, clamp, lerp } from '../core/math.js';
import { M } from '../data/court.js';
import { CAMC } from '../input/camera.js';
import { INP, clearHits, cursorG, hitK } from '../input/devices.js';
import { ACTS } from '../input/keys.js';
import { mouseRecent } from '../input/spin.js';
import { S, saveS } from '../model/settings.js';
import { netQuiet } from './rejoin.js';
import { NET } from './session.js';
import { NET_BUF, NET_DT, deser } from './snapshot.js';
import { netSend } from './transport.js';
import { newBall } from '../sim/ball/physics.js';
import { say } from '../sim/feedback.js';
import { HOOKS } from '../sim/hooks.js';
import { moveOf } from '../sim/intent.js';
import { spd } from '../sim/player/motion.js';
import { PRES } from '../sim/pres.js';
import { WORLD, sd } from '../sim/world.js';
import { netOver } from '../ui/lobby.js';
import { syncSeg } from '../ui/settings.js';
import { CAMN } from '../view/camera.js';

export function netPlayEv(ev){for(const [name,args] of ev||[]){const a=args.map(deser);try{
  const f=name.startsWith('SFX.')?SFX[name.slice(4)]:({burst:HOOKS.burst,hitFx:typeof HOOKS.hitFx==='function'?HOOKS.hitFx:null,blockFx:typeof HOOKS.blockFx==='function'?HOOKS.blockFx:null,landFx:typeof HOOKS.landFx==='function'?HOOKS.landFx:null})[name];
  if(f)(f.__orig||f).apply(null,a);}catch(e){}}}
export function netApply(m){
  for(const p of WORLD.players){p.ox=p.x;p.oy=p.y;p.oz=p.z;p.oyaw=p.yaw;}
  (m.P||[]).forEach((d,i)=>{const p=WORLD.players[i];if(!p)return;for(const k in d)p[k]=deser(d[k]);});
  if(m.B){if(!WORLD.ball)WORLD.ball=newBall();WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;for(const k in WORLD.ball)if(!(k in m.B)&&k!=='trail'&&k!=='ox'&&k!=='oy'&&k!=='oz')delete WORLD.ball[k];
    for(const k in m.B)WORLD.ball[k]=deser(m.B[k]);WORLD.ball.trail=WORLD.ball.trail||[];WORLD.ball.trail.push({x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z});if(WORLD.ball.trail.length>30)WORLD.ball.trail.shift();}
  const G=m.G||{};
  if('state' in G)WORLD.state=G.state;if(G.score)WORLD.score=G.score;if('serveTeam' in G)WORLD.serveTeam=G.serveTeam;if('server' in G)WORLD.server=deser(G.server);
  if('stT' in G)WORLD.stT=G.stT;if('time' in G)WORLD.time=G.time;if('slowT' in G)PRES.slowT=G.slowT;if('hitstop' in G)PRES.hitstop=G.hitstop;if('shake' in G)PRES.shake=G.shake;if('flash' in G)PRES.flash=G.flash;
  if(G.msgs)PRES.msgs=G.msgs;if('SERIAL' in G)WORLD.SERIAL=G.SERIAL;if(G.lastLand)WORLD.lastLand=G.lastLand;if('ballPop' in G)PRES.ballPop=G.ballPop;
  WORLD.PC={}; /* 落點預測的暫存要清掉：成員端不跑模擬，沒清的話落點圈、舉球位置會一直停在舊的地方 */
  netPlayEv(m.ev);}
// ── 本機預測自己的移動 ──
// 房主跑整場比賽，成員按方向鍵要等「送到房主 → 算完 → 送回來 → 播放緩衝」才看得到自己動（0.15 秒以上），走位很鈍。
// 現在成員端自己先照同一套公式移動自己的角色（只有在地上自由走動時；跳、撲、硬直、自動跨步照房主的畫面）：
//   每筆輸入有編號，房主在快照裡回報「收到第幾筆、收到後過了多久」（ak）。
//   預測位置＝房主最新回報的位置＋房主還沒算到的那些輸入在本機重跑一次。
//   畫面上的位置每格先照本機輸入走，再把跟預測位置的差慢慢修掉（差超過 1.5 公尺直接對齊），所以房主修正時不會跳。
// 判定還是房主說了算：預測只影響自己看到的自己，別人、球都照房主的畫面。
const RAWK=['x','z','ox','oz','vx','vz','yaw','oyaw'];
function stepMe(s,r,dt,me,A){const sp=(A.sp||spd(me))*(r.rd?.62:1)*(A.loadT>0?.3:1)*(A.landT>0?.45:1),k=Math.min(1,dt*24);s.vx+=(r.mx*sp-s.vx)*k;s.vz+=(r.mz*sp-s.vz)*k;s.x+=s.vx*dt;s.z+=s.vz*dt;
  const lim=M.half+M.gx-1,sg=sd(me.team),zl=M.wid+M.gz-1; /* 跟房主（sim/player/motor.js）同一個範圍 */s.x=sg<0?clamp(s.x,-lim,-.3):clamp(s.x,.3,lim);s.z=clamp(s.z,-zl,zl);
  if(A.state==='serve'&&A.srv===WORLD.players.indexOf(me)&&!A.toss)s.x=sg<0?Math.min(s.x,-(M.half+.4)):Math.max(s.x,M.half+.4);}
// 畫面上的自己有兩個來源：本機預測（走動時，比房主的畫面早 0.1～0.2 秒）和房主的畫面（跳、撲、發球拋球之後、自動跨步）。
//   換來源、或預測差太多直接對齊時，位置會差幾十公分到一公尺。以前用 0.125 秒混過去，跑動中起跳會往後彈（2026-12-26 用模擬連線算出來的：單程 60 毫秒時一格倒退最多 6 公分）。
//   現在換的那一刻把「畫面上的位置 − 新來源的位置」記下來，用 OF_T 秒等速補完；一開始蹲（loadT）就換，離地前大致補完。差超過 OF_MAX 才直接過去（發球前回到站位）；來回球中人不會瞬間換地方，差再多也用補的。
const RP_MAX=.4,OF_T=.25,OF_END=.4,OF_MAX=2.2;
export function predictMe(d){const me=WORLD.human,A=NET.au,R=NET.raw;if(!me||!R)return;
  const free=!!A&&WORLD.state!=='point'&&A.x!==undefined&&A.ack!==undefined&&A.y===0&&!(A.stun>0)&&!(A.dive>0)&&!(A.rec>0)&&!(A.lungeT>0)&&!(A.loadT>0)&&(A.state==='play'||A.state==='serve'&&!(A.toss&&A.srv===WORLD.players.indexOf(me)))&&me.human!==false&&!NET.frozen&&!NET.quiet&&S.netPredict!==false;
  const H=NET.hist,cur=H[H.length-1];let cut=false;
  if(free&&cur){const rate=A.rate===undefined?.85:A.rate;while(H.length&&H[0].n<A.ack)H.shift();
    // 房主卡住半秒時，那段時間他並沒有在算：最多只往前推 RP_MAX 秒，不然自己會先衝出去兩三公尺再被拉回來（2026-12-26 實測）
    {let T=0,i=H.length;while(i>0&&T<RP_MAX)T+=H[--i].d;if(i>0){H.splice(0,i);}}
    const s={x:A.x,z:A.z,vx:A.vx||0,vz:A.vz||0};let skip=Math.max(0,A.age||0)/1000;
    for(const r of H){let t=r.d;if(r.n===A.ack){if(skip>=t){skip-=t;continue;}t-=skip;skip=0;}stepMe(s,r,t*rate,me,A);}
    const P=NET.pd;if(!P)NET.pd=s;else{stepMe(P,cur,d*rate,me,A);const ex=s.x-P.x,ez=s.z-P.z,pe=Math.hypot(ex,ez);NET.perrMax=Math.max(NET.perrMax||0,pe);NET.perrSum=(NET.perrSum||0)+pe;NET.perrN=(NET.perrN||0)+1;NET.dpS=(NET.dpS||0)+pe;NET.dpN=(NET.dpN||0)+1;NET.dpM=Math.max(NET.dpM||0,pe); /* 給伺服器紀錄用（diag.js） */ /* 量測用：本機預測跟房主差多少（tests/node/net-soak.mjs） */if(pe>1.5){NET.pd=s;cut=true;NET.psnap=(NET.psnap||0)+1;NET.dpK=(NET.dpK||0)+1;}else{const k=1-Math.exp(-d*12);P.x+=ex*k;P.z+=ez*k;P.vx+=(s.vx-P.vx)*k;P.vz+=(s.vz-P.vz)*k;}}}
  else NET.pd=null;
  const P=NET.pd,a=PRES.ALPHA,by=angLerp(R.oyaw??R.yaw,R.yaw,a),bx=P?P.x:lerp(R.ox,R.x,a),bz=P?P.z:lerp(R.oz,R.z,a),vx=P?P.vx:R.vx,vz=P?P.vz:R.vz;
  const src=P?1:0,O=NET.of||(NET.of={x:0,z:0,t:0,n:0}),L=NET.sh,same=L&&!cut&&src===NET.psrc;
  if(L&&!same){const ox=L.x+(vx||0)*d-bx,oz=L.z+(vz||0)*d-bz;if(Math.hypot(ox,oz)<(WORLD.state==='play'&&NET.pst==='play'?8:OF_MAX)){O.x=ox;O.z=oz;O.t=OF_T;O.n=0;}else O.x=O.z=0;}
  let k=Math.hypot(O.x,O.z);
  if(k>0){let st=k*Math.min(1,d/Math.max(O.t,d));
    // 畫面比房主早、而且正在往前跑：補的速度不超過跑的速度，看起來是蹲下去停一下，不會倒退（最多拖到 OF_END 秒）
    if(same&&O.n<OF_END){const f=((bx-L.bx)*O.x+(bz-L.bz)*O.z)/k;if(f>d)st=Math.min(st,f);}
    O.t=Math.max(.09,O.t-d);O.n+=d;const q=st>=k-.004?0:(k-st)/k;O.x*=q;O.z*=q;k*=q;}
  NET.psrc=src;NET.pst=WORLD.state;const x=bx+O.x,z=bz+O.z;NET.sh={x,z,bx,bz};
  if(!P&&k<=0){NET.py=by;return;}   // 房主的畫面、也補完了：照原本的前後兩張內插
  me.x=me.ox=x;me.z=me.oz=z;me.vx=vx;me.vz=vz;
  // 面向：在地上跑的時候朝移動方向（跟房主同一條規則）；擺接球姿勢、停下來時照房主的
  const run=P&&cur&&!cur.rd&&Math.hypot(P.vx,P.vz)>.5;NET.py=angLerp(NET.py??by,run?Math.atan2(P.vx,P.vz):by,Math.min(1,d*(P?16:24)));me.yaw=me.oyaw=NET.py;}
// 收到一張快照。平常排進佇列等畫面時間到了再套用；自己這邊切到別的分頁時畫面不更新，佇列會一直長，超過 2 秒的先套掉（音效、特效不播），回來就直接接上
export function netPush(m){NET.q.push(m);while(NET.q.length>120&&m.ht!==undefined){const x=NET.q.shift();x.ev=[];NET.pht=NET.aht;NET.aht=x.ht;if(WORLD.players.length){const h=WORLD.human;if(h&&NET.raw&&NET.raw.p===h)for(const k of RAWK)h[k]=NET.raw[k];netApply(x);if(h){const R=NET.raw={p:h};for(const k of RAWK)R[k]=h[k];}}}}
export function netClientFrame(d){NET.quiet=netQuiet();
  // 把自己的按鍵整理好送給房主（按住的動作＋這段時間按下去的動作）
  const H=[],skip=new Set(['cam','pause']);for(const a of ACTS){if(skip.has(a))continue;if(INP.A(a))H.push(a);if(INP.T(a))NET.trig.add(a);}if(hitK['m:0'])NET.trig.add('_sl');
  if(INP.T('cam')){S.cam=((S.cam|0)+1)%CAMN.length;saveS();syncSeg();say('鏡頭：'+CAMN[S.cam],'#c9bde0');}
  clearHits();NET.inT+=d;
  // 按住的鍵一有變化就馬上送（以前最多等 1/30 秒）；每筆有編號 n，本機記下每一格「房主那邊正在用哪一筆輸入」給預測用
  const hk=H.join();
  if(NET.inT>=1/30||NET.trig.size||hk!==NET.hk){NET.inT=0;NET.hk=hk;NET.seq=(NET.seq|0)+1;const cf=[+CAMC.camFwd.x.toFixed(3),+CAMC.camFwd.z.toFixed(3)],mv=moveOf({A:a=>H.includes(a),fwd:{x:cf[0],z:cf[1]}});
    NET.cur={mx:mv.x,mz:mv.z,rd:H.includes('rcv')&&WORLD.state==='play'};
    netSend({t:'in',n:NET.seq,h:H,tr:[...NET.trig],cy:+CAMC.camYaw.toFixed(3),cp:+CAMC.camPitch.toFixed(3),cf,cg:[+cursorG.x.toFixed(2),+cursorG.z.toFixed(2),cursorG.ok],sp:mouseRecent()});NET.trig.clear();}
  if(NET.cur){(NET.hist||(NET.hist=[])).push({n:NET.seq,d,...NET.cur});if(NET.hist.length>240)NET.hist.shift();}
  // 收到的狀態用固定節奏套用（保留一點緩衝，網路忽快忽慢時畫面比較穩）
  // 照房主的時間播放（快照帶房主送出時的時間 ht，毫秒）：畫面時間 NET.rt 落後最新收到的快照 NET_BUF 毫秒，在前後兩張快照之間內插。
  //   以前是「收到一張就當成剛好過了 1/30 秒」：房主其實不是等間隔送（看他的格數，間隔在 16～50 毫秒之間跳），經過網路後到達時間又忽快忽慢，
  //   所以只有房主順，其他人看到的人和球一頓一頓。現在到達時間不影響播放速度；緩衝太多或太少時只把播放速度微調 ±15%，差太多才直接對齊。
  const q=NET.q,me=WORLD.human;if(me&&NET.raw&&NET.raw.p===me)for(const k of RAWK)me[k]=NET.raw[k]; // 自己那位：先換回房主的數值再套用快照，最後才疊上本機預測
  if(q.length&&q[0].ht===undefined){NET.acc+=d;while(q.length&&NET.acc>=NET_DT){netApply(q.shift());NET.acc=Math.max(0,NET.acc-NET_DT);}if(!q.length)NET.acc=Math.min(NET.acc,NET_DT);PRES.ALPHA=clamp(NET.acc/NET_DT,0,1);} // 舊版房主（沒有 ht）
  else if(q.length||NET.aht!==undefined){const newest=q.length?q[q.length-1].ht:NET.aht,want=newest-(NET.buf||NET_BUF);
    if(NET.rt===undefined||!(Math.abs(want-NET.rt)<=450))NET.rt=want;else NET.rt+=d*1000*(1+clamp((want-NET.rt)/250,-.15,.15));
    let n=0;while(q.length&&(NET.aht===undefined||NET.rt>=NET.aht)&&n++<30){const m=q.shift();if(q.length>30&&m.ev)m.ev=[];/* 落後半秒以上（剛切回分頁）：狀態照套，舊的音效和特效不播 */NET.pht=NET.aht;NET.aht=m.ht;netApply(m);}
    PRES.ALPHA=NET.pht!==undefined&&NET.aht>NET.pht?clamp((NET.rt-NET.pht)/(NET.aht-NET.pht),0,1):1;}
  if(me){const R=NET.raw={p:me};for(const k of RAWK)R[k]=me[k];predictMe(d);}
  for(const q of PRES.parts){q.x+=q.vx*d;q.y+=q.vy*d;q.z+=q.vz*d;q.vy-=9*d;q.t-=d;}PRES.parts=PRES.parts.filter(q=>q.t>0&&q.y>-.2);
  if(WORLD.state==='over'&&!NET.overShown){NET.overShown=true;netOver();}}
