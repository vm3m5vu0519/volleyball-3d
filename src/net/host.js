// 房主端：遠端玩家輸入、特效事件記錄、定時送快照
import { HOOKS } from '../app/hooks.js';
import { SFX } from '../audio/synth.js';
import { CAMC } from '../input/camera.js';
import { INP, cursorG } from '../input/devices.js';
import { NET } from './session.js';
import { NET_DT, netSnap, ser } from './snapshot.js';
import { netSend } from './transport.js';
import { WORLD } from '../sim/world.js';

// 跑遊戲邏輯時，暫時把「玩家」「按鍵」「鏡頭」「準星」換成那位遠端玩家的，原本的單人程式碼就能直接用
export function withCtx(p,fn){const rc=p.rc,sv=[WORLD.human,INP.A,INP.T,CAMC.camYaw,CAMC.camPitch,CAMC.camFwd,cursorG.x,cursorG.z,cursorG.ok,INP.spinNow,INP.spinBtn];
  INP.spinNow=()=>rc.sp||[0,0];INP.spinBtn=()=>rc.trig.has('rcv')&&!rc.trig.has('atk')?1:rc.trig.has('_sl')?-1:0;WORLD.human=p;INP.A=a=>rc.held.has(a);INP.T=a=>rc.trig.has(a);CAMC.camYaw=rc.cy;CAMC.camPitch=rc.cp;CAMC.camFwd={x:rc.cf[0],z:rc.cf[1]};cursorG.x=rc.cg[0];cursorG.z=rc.cg[1];cursorG.ok=!!rc.cg[2];
  try{return fn();}finally{WORLD.human=sv[0];INP.A=sv[1];INP.T=sv[2];CAMC.camYaw=sv[3];CAMC.camPitch=sv[4];CAMC.camFwd=sv[5];cursorG.x=sv[6];cursorG.z=sv[7];cursorG.ok=sv[8];INP.spinNow=sv[9];INP.spinBtn=sv[10];}}
export function netEach(fn){if(!NET.host)return;for(const p of WORLD.players)if(p.rc)withCtx(p,fn);}
export function netClearTrig(){if(NET.host)for(const p of WORLD.players)if(p.rc)p.rc.trig.clear();}
// 特效和音效是「事件」，房主發生時記下來，跟狀態一起送出，其他人收到再播一次
export function netWrapFx(){
  const wrap=(name,get,set)=>{const f=get();if(typeof f!=='function'||f.__net)return;const w=function(...a){if(NET.host&&NET.started)NET.ev.push([name,a.map(x=>ser(x,1))]);return f.apply(this,a);};w.__net=1;w.__orig=f;set(w);};
  wrap('burst',()=>HOOKS.burst,v=>HOOKS.burst=v);
  if(typeof HOOKS.hitFx==='function')wrap('hitFx',()=>HOOKS.hitFx,v=>HOOKS.hitFx=v);
  if(typeof HOOKS.blockFx==='function')wrap('blockFx',()=>HOOKS.blockFx,v=>HOOKS.blockFx=v);
  if(typeof HOOKS.landFx==='function')wrap('landFx',()=>HOOKS.landFx,v=>HOOKS.landFx=v);
  for(const k of Object.keys(SFX))if(typeof SFX[k]==='function')wrap('SFX.'+k,()=>SFX[k],v=>SFX[k]=v);}
export function netHostFrame(d){if(!NET.host||!NET.started)return;NET.sendT+=d;if(NET.sendT>=NET_DT){NET.sendT=Math.min(NET.sendT-NET_DT,NET_DT);netSend(netSnap());}}
