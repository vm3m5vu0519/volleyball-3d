// 房主端：遠端玩家輸入、特效事件記錄、定時送快照
import { SFX } from '../audio/synth.js';
import { netAwayTick } from './rejoin.js';
import { NET } from './session.js';
import { NET_DT, netSnap, ser } from './snapshot.js';
import { netSend } from './transport.js';
import { HOOKS } from '../sim/hooks.js';
import { withIntent } from '../sim/intent.js';
import { WORLD } from '../sim/world.js';

// 遠端玩家的意圖（介面見 sim/intent.js）：由收到的 'in' 訊息（p.rc）組成，欄位每次都讀當下的值
const RI=new WeakMap();
export function remoteIntent(p){const rc=p.rc;if(!rc||p.away)return null;let it=RI.get(rc);
  if(!it)RI.set(rc,it={A:a=>rc.held.has(a),T:a=>rc.trig.has(a),get yaw(){return rc.cy;},get pitch(){return rc.cp;},get fwd(){return{x:rc.cf[0],z:rc.cf[1]};},
    get aim(){return{x:rc.cg[0],z:rc.cg[1],ok:!!rc.cg[2]};},spinNow:()=>rc.sp||[0,0],spinBtn:()=>rc.trig.has('rcv')&&!rc.trig.has('atk')?1:rc.trig.has('_sl')?-1:0,consume:()=>rc.trig.clear()});
  return it;}
// 房主：用每位遠端玩家的意圖各跑一次 fn
export function eachRemote(fn){if(!NET.host)return;for(const p of WORLD.players)if(p.rc&&!p.away)withIntent(p,remoteIntent(p),fn);}
// 每個模擬步驟結束：遠端玩家這段時間的「按下」用完了
export function remoteConsume(){if(NET.host)for(const p of WORLD.players)if(p.rc)p.rc.trig.clear();}
// 特效和音效是「事件」，房主發生時記下來，跟狀態一起送出，其他人收到再播一次
export function netWrapFx(){
  const wrap=(name,get,set)=>{const f=get();if(typeof f!=='function'||f.__net)return;const w=function(...a){if(NET.host&&NET.started)NET.ev.push([name,a.map(x=>ser(x,1))]);return f.apply(this,a);};w.__net=1;w.__orig=f;set(w);};
  wrap('burst',()=>HOOKS.burst,v=>HOOKS.burst=v);
  if(typeof HOOKS.hitFx==='function')wrap('hitFx',()=>HOOKS.hitFx,v=>HOOKS.hitFx=v);
  if(typeof HOOKS.blockFx==='function')wrap('blockFx',()=>HOOKS.blockFx,v=>HOOKS.blockFx=v);
  if(typeof HOOKS.landFx==='function')wrap('landFx',()=>HOOKS.landFx,v=>HOOKS.landFx=v);
  for(const k of Object.keys(SFX))if(typeof SFX[k]==='function')wrap('SFX.'+k,()=>SFX[k],v=>SFX[k]=v);}
export function netHostFrame(d){if(!NET.host||!NET.started)return;netAwayTick();NET.sendT+=d;if(NET.sendT>=NET_DT-.003){NET.sendT=Math.min(NET.sendT-NET_DT,NET_DT);netSend(netSnap());}}
