// 比賽狀態序列化（房主送出的快照）
import { NET } from './session.js';
import { spd } from '../sim/player/motion.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
export let NET_SKIP;

export const NET_DT=1/60; // 房主每秒送 60 次（以前 30 次）：成員端看到自己操作結果的等待時間少一半
export const NET_BUF=90; // 起始值，之後照實際的網路抖動自動調整（NET.buf，見 session.js netSeen）。 成員端的播放緩衝（毫秒）：畫面比最新收到的狀態晚這麼多，網路忽快忽慢時才有東西可以播
export function ser(v,d){if(v===null||v===undefined)return v===null?null:undefined;const ty=typeof v;
  if(ty==='number')return Number.isInteger(v)?v:Math.round(v*1000)/1000;if(ty==='string'||ty==='boolean')return v;if(ty!=='object')return undefined;
  if(v.id!==undefined&&v.role&&v.team!==undefined&&v.st)return{__p:v.id};
  if(d>4)return undefined;
  if(Array.isArray(v))return v.map(x=>{const s=ser(x,d+1);return s===undefined?null:s;});
  const pr=Object.getPrototypeOf(v);if(pr!==Object.prototype&&pr!==null)return undefined;
  const o={};for(const k in v){const s=ser(v[k],d+1);if(s!==undefined)o[k]=s;}return o;}
export function deser(v){if(v===null||typeof v!=='object')return v;if(v.__p!==undefined)return WORLD.players[v.__p]||null;
  if(Array.isArray(v))return v.map(deser);const o={};for(const k in v)o[k]=deser(v[k]);return o;}
// 整場共用、每次都送的欄位 → 放在哪個狀態容器。要多送一項就加一行，成員端會自動套用（client.js netApply）
export const NET_G={state:WORLD,score:WORLD,serveTeam:WORLD,server:WORLD,stT:WORLD,time:WORLD,SERIAL:WORLD,lastLand:WORLD,mom:WORLD,surge:WORLD,
  slowT:PRES,hitstop:PRES,shake:PRES,flash:PRES,msgs:PRES,ballPop:PRES};
// 要轉送給成員播的特效事件（sim/hooks.js 的名字）。新的特效事件加在這裡就好，房主會記、成員會播
export const NET_FX=['burst','hitFx','blockFx','landFx','skillUse'];
export function netSnap(){const P=[];
  WORLD.players.forEach((p,i)=>{const L=NET.last[i]||(NET.last[i]={}),d={};
    for(const k in p){if(NET_SKIP.has(k))continue;const s=ser(p[k],1);if(s===undefined)continue;const js=typeof s==='object'&&s!==null?JSON.stringify(s):s;if(L[k]!==js){L[k]=js;d[k]=s;}}
    P.push(d);});
  const B={};if(WORLD.ball)for(const k in WORLD.ball){if(k==='trail'||k==='ox'||k==='oy'||k==='oz')continue;const s=ser(WORLD.ball[k],1);if(s!==undefined)B[k]=s;}
  const G={};for(const k in NET_G)G[k]=ser(NET_G[k][k],1);
  // ak：每位遠端玩家「房主已經收到他的第幾筆輸入、收到後過了幾毫秒」，成員端用來預測自己的移動（client.js predictMe）
  const now=performance.now()-(NET.lagMs||0),ak={};for(const p of WORLD.players)if(p.rc&&p.rc.n!==undefined)ak[p.owner]=[p.rc.n,Math.round(now-p.rc.at),Math.round(spd(p)*1000)/1000]; /* 第三個：房主算出來這個人現在的跑速。能力值（st）不在快照裡，房主開賽時又會加王牌、技能樹的加成，成員自己算會不一樣，預測就一直被修正 */
  const ev=NET.ev;NET.ev=[];return{t:'s',ht:Math.round(now*10)/10,P,B,G,ev,ak};}

export function init_net_snapshot(){NET_SKIP=new Set(['ch','st','ox','oy','oz','oyaw','holdP','hitS','rc','owner','pname','rolls','diveAim','away','awayAt','kr','km']/* kr、km：技能的這一分／這一場記錄，只有房主算 */);
}
