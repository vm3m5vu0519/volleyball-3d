// 成員端：送輸入、套用快照、內插、重播特效事件
import { SFX } from '../audio/synth.js';
import { clamp } from '../core/math.js';
import { CAMC } from '../input/camera.js';
import { INP, clearHits, cursorG, hitK } from '../input/devices.js';
import { ACTS } from '../input/keys.js';
import { mouseRecent } from '../input/spin.js';
import { S, saveS } from '../model/settings.js';
import { NET } from './session.js';
import { NET_BUF, NET_DT, deser } from './snapshot.js';
import { netSend } from './transport.js';
import { newBall } from '../sim/ball/physics.js';
import { say } from '../sim/feedback.js';
import { HOOKS } from '../sim/hooks.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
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
  netPlayEv(m.ev);}
export function netClientFrame(d){
  // 把自己的按鍵整理好送給房主（按住的動作＋這段時間按下去的動作）
  const H=[],skip=new Set(['cam','pause']);for(const a of ACTS){if(skip.has(a))continue;if(INP.A(a))H.push(a);if(INP.T(a))NET.trig.add(a);}if(hitK['m:0'])NET.trig.add('_sl');
  if(INP.T('cam')){S.cam=((S.cam|0)+1)%3;saveS();syncSeg();say('鏡頭：'+CAMN[S.cam],'#c9bde0');}
  clearHits();NET.inT+=d;
  if(NET.inT>=1/30||NET.trig.size){NET.inT=0;netSend({t:'in',h:H,tr:[...NET.trig],cy:+CAMC.camYaw.toFixed(3),cp:+CAMC.camPitch.toFixed(3),cf:[+CAMC.camFwd.x.toFixed(3),+CAMC.camFwd.z.toFixed(3)],cg:[+cursorG.x.toFixed(2),+cursorG.z.toFixed(2),cursorG.ok],sp:mouseRecent()});NET.trig.clear();}
  // 收到的狀態用固定節奏套用（保留一點緩衝，網路忽快忽慢時畫面比較穩）
  // 照房主的時間播放（快照帶房主送出時的時間 ht，毫秒）：畫面時間 NET.rt 落後最新收到的快照 NET_BUF 毫秒，在前後兩張快照之間內插。
  //   以前是「收到一張就當成剛好過了 1/30 秒」：房主其實不是等間隔送（看他的格數，間隔在 16～50 毫秒之間跳），經過網路後到達時間又忽快忽慢，
  //   所以只有房主順，其他人看到的人和球一頓一頓。現在到達時間不影響播放速度；緩衝太多或太少時只把播放速度微調 ±15%，差太多才直接對齊。
  const q=NET.q;
  if(q.length&&q[0].ht===undefined){NET.acc+=d;while(q.length&&NET.acc>=NET_DT){netApply(q.shift());NET.acc=Math.max(0,NET.acc-NET_DT);}if(!q.length)NET.acc=Math.min(NET.acc,NET_DT);PRES.ALPHA=clamp(NET.acc/NET_DT,0,1);} // 舊版房主（沒有 ht）
  else if(q.length||NET.aht!==undefined){const newest=q.length?q[q.length-1].ht:NET.aht,want=newest-NET_BUF;
    if(NET.rt===undefined||!(Math.abs(want-NET.rt)<=450))NET.rt=want;else NET.rt+=d*1000*(1+clamp((want-NET.rt)/250,-.15,.15));
    let n=0;while(q.length&&(NET.aht===undefined||NET.rt>=NET.aht)&&n++<30){const m=q.shift();NET.pht=NET.aht;NET.aht=m.ht;netApply(m);}
    PRES.ALPHA=NET.pht!==undefined&&NET.aht>NET.pht?clamp((NET.rt-NET.pht)/(NET.aht-NET.pht),0,1):1;}
  for(const q of PRES.parts){q.x+=q.vx*d;q.y+=q.vy*d;q.z+=q.vz*d;q.vy-=9*d;q.t-=d;}PRES.parts=PRES.parts.filter(q=>q.t>0&&q.y>-.2);
  if(WORLD.state==='over'&&!NET.overShown){NET.overShown=true;netOver();}}
