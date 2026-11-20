// 模擬發出的演出：粒子、訊息、對話、震動、慢動作（之後改成事件）
import { pick, rnd } from '../core/math.js';
import { S } from '../model/settings.js';
import { PRES } from './pres.js';
export let cutin=null;export let teamBuff=[0,0];
export function burst$fn(x,y,z,c,n=10,s=3){for(let i=0;i<n;i++)PRES.parts.push({x,y,z,vx:(rnd()-.5)*s,vy:rnd()*s,vz:(rnd()-.5)*s,t:.5+rnd()*.4,c});}
// 接球的白色雲狀粒子（Free Ball 的接球回饋）
export function cloud$fn(x,y,z){for(let i=0;i<16;i++)PRES.parts.push({x,y,z,vx:(rnd()-.5)*2.4,vy:rnd()*1.6,vz:(rnd()-.5)*2.4,t:.45+rnd()*.3,c:'#ffffff',big:1});}
// to＝只給這位球員看（球員 id；連線時其他人的畫面不顯示，見 view/hud.js）
export function say(text,col='#ffcf3a',big=false,to){const m={text,col,t:1.6,big};if(to!==undefined)m.to=to;PRES.msgs.push(m);if(PRES.msgs.length>4)PRES.msgs.shift();}
export const sayTo=(p,text,col)=>say(text,col,false,p?p.id:undefined);
export function pop(p,text,col){p.pop={text,col,t:1.1};}
export function talk(p,arr){if(!p||p.talkT>.5)return;p.talk=Array.isArray(arr)?pick(arr):arr;p.talkT=1.1;}
export function doShake(n){if(S.shake)PRES.shake=Math.max(PRES.shake,n);}
export function slowmo(t){PRES.slowT=Math.max(PRES.slowT,t);}
export function freeze(t){PRES.hitstop=Math.max(PRES.hitstop,t);}
