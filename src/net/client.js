// 成員端：送輸入、套用快照、內插、重播特效事件
import { SFX } from '../audio/synth.js';
import { clamp } from '../core/math.js';
import { CAMC } from '../input/camera.js';
import { INP, clearHits, cursorG, hitK } from '../input/devices.js';
import { ACTS } from '../input/keys.js';
import { mouseRecent } from '../input/spin.js';
import { S, saveS } from '../model/settings.js';
import { NET } from './session.js';
import { NET_DT, deser } from './snapshot.js';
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
  NET.acc+=d;const lag=NET.q.length>3;
  while(NET.q.length&&(NET.acc>=NET_DT||lag&&NET.q.length>2)){netApply(NET.q.shift());NET.acc=Math.max(0,NET.acc-NET_DT);}
  if(!NET.q.length)NET.acc=Math.min(NET.acc,NET_DT);
  PRES.ALPHA=clamp(NET.acc/NET_DT,0,1);
  for(const q of PRES.parts){q.x+=q.vx*d;q.y+=q.vy*d;q.z+=q.vz*d;q.vy-=9*d;q.t-=d;}PRES.parts=PRES.parts.filter(q=>q.t>0&&q.y>-.2);
  if(WORLD.state==='over'&&!NET.overShown){NET.overShown=true;netOver();}}
