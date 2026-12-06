// 生涯模式「一學年」的規則（2026-12-07，暫時版）：純邏輯，不碰畫面。亂數用種子，測試可以重現。存在瀏覽器 v3d-career。
import { load, store } from '../core/storage.js';
import { CAR_ACT, CAR_EVENTS, CAR_MATCH, CAR_MATES, CAR_MOOD_X, CAR_RANK, CAR_STAT, CAR_WEEKS } from '../data/career.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// 取下一個亂數（0～1）：狀態裡只記種子，每取一次往前走一步
export function carRnd(c){let t=(c.seed=(c.seed+0x6D2B79F5)|0);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
export function carNew(role,seed){const c={ver:1,seed:(seed|0)||1,week:1,role:role||'oh',res:{sta:80,trust:30,mood:3},bond:{},grow:{},flags:{},seen:[],retry:2,log:[],wins:0,losses:0,pend:null,done:false,vs:{}};
  for(const m of CAR_MATES)c.bond[m]=0;for(const k of CAR_STAT)c.grow[k]=0;
  for(const w in CAR_MATCH){const L=CAR_MATCH[w];c.vs[w]=L[Math.floor(carRnd(c)*L.length)];}return c;}
export const carIsMatch=c=>!!CAR_MATCH[c.week];
export const carSchool=c=>c.vs[c.week]||null;
// 受傷機率（0～1）：體力低於 50 才有；帶傷硬練加倍
export const carRisk=c=>c.res.sta>=50?0:clamp((50-c.res.sta)*.02*(c.flags.hurt?2:1),0,.9);
function gain(c,k,n){if(k==='any')k=CAR_STAT[Math.floor(carRnd(c)*CAR_STAT.length)];c.grow[k]=clamp((c.grow[k]||0)+n,0,30);return k;}
function bondUp(c,w,n){if(w==='any')w=CAR_MATES[Math.floor(carRnd(c)*CAR_MATES.length)];c.bond[w]=clamp((c.bond[w]||0)+n,0,5);return w;}
// 套用一組效果，回傳實際發生了什麼（給畫面列出來）
export function carFx(c,fx){const out=[];if(!fx)return out;const R=c.res;
  if(fx.sta){R.sta=clamp(R.sta+fx.sta,0,100);out.push(['sta',fx.sta]);}if(fx.trust){R.trust=clamp(R.trust+fx.trust,0,100);out.push(['trust',fx.trust]);}
  if(fx.mood){R.mood=clamp(R.mood+fx.mood,1,5);out.push(['mood',fx.mood]);}
  for(const g of [fx.grow,fx.grow2])if(g){const k=gain(c,g[0],g[1]);out.push(['grow',g[1],k]);}
  if(fx.bond){const w=bondUp(c,fx.bond[0],fx.bond[1]);out.push(['bond',fx.bond[1],w]);}
  if(fx.flag){c.flags[fx.flag]=1;out.push(['flag',1,fx.flag]);}if(fx.unflag)delete c.flags[fx.unflag];return out;}
// 做這週的行動。arg：練習＝能力鍵、陪隊友＝隊友代號。回傳 {ok, out, injured}
export function carAct(c,id,arg){const A=CAR_ACT[id];if(!A||c.done||carIsMatch(c)||c.pend)return{ok:false};const out=[];let injured=false;
  if(A.injury&&carRnd(c)<carRisk(c)){injured=true;c.res.mood=clamp(c.res.mood-1,1,5);c.res.sta=clamp(c.res.sta+10,0,100);c.flags.hurt=1;out.push(['injured',1]);}
  else{if(id==='train'){const k=CAR_STAT.includes(arg)?arg:'pow',n=Math.max(1,Math.round(2*CAR_MOOD_X[c.res.mood]));gain(c,k,n);out.push(['grow',n,k]);delete c.flags.hurt;}
    else if(id==='scrim'){out.push(...carFx(c,{trust:6,bond:['any',1],grow:['any',1]}));}
    else if(id==='bond'){out.push(...carFx(c,{bond:[CAR_MATES.includes(arg)?arg:'any',1],mood:1}));}
    else if(id==='scout'){c.flags.scout=1;out.push(...carFx(c,{trust:3}),['flag',1,'scout']);}
    else if(id==='rest'){if(c.res.mood<3)out.push(...carFx(c,{mood:1}));delete c.flags.hurt;}
    c.res.sta=clamp(c.res.sta+A.sta,0,100);out.push(['sta',A.sta]);}
  c.log.push({w:c.week,act:id,arg:arg||'',injured});
  c.pend=carPick(c);if(!c.pend)carNext(c);return{ok:true,out,injured,event:c.pend};}
const okNeed=(c,n)=>!n||((n.trustMin===undefined||c.res.trust>=n.trustMin)&&(n.trustMax===undefined||c.res.trust<=n.trustMax)&&(n.staMax===undefined||c.res.sta<=n.staMax)&&(n.moodMax===undefined||c.res.mood<=n.moodMax)&&(!n.flag||c.flags[n.flag])&&(!n.noflag||!c.flags[n.noflag])&&(!n.lost||c.flags.lost));
// 這週行動之後會不會有事件：六成機率，從條件符合的裡面照比重抽一個
export function carPick(c){if(carRnd(c)>.6)return null;const L=CAR_EVENTS.filter(e=>c.week>=e.w[0]&&c.week<=e.w[1]&&!(e.once&&c.seen.includes(e.id))&&okNeed(c,e.need));if(!L.length)return null;
  let t=carRnd(c)*L.reduce((n,e)=>n+e.weight,0);for(const e of L){t-=e.weight;if(t<=0)return e.id;}return L[L.length-1].id;}
export const carEvent=c=>CAR_EVENTS.find(e=>e.id===c.pend)||null;
export function carChoose(c,k){const e=carEvent(c);if(!e)return{ok:false};const o=e.opts[k]||e.opts[0],out=carFx(c,o.fx);c.seen.push(e.id);c.pend=null;c.log.push({w:c.week,ev:e.id,k});carNext(c);return{ok:true,out};}
function carNext(c){c.week++;if(c.week>CAR_WEEKS){c.done=true;}}
// 比賽表現 → 評分。pts＝自己的得分、err＝自己的失誤、win＝有沒有贏；球探過提高一級
const GR=['D','C','B','A','S'];
export function carGrade(c,m){let v=(m.win?2:0)+(m.pts>=8?2:m.pts>=4?1:0)-(m.err>=5?1:0);v=clamp(v,0,4);if(c.flags.scout)v=clamp(v+1,0,4);return GR[v];}
// 一場正式比賽打完
export function carMatchDone(c,m){if(c.done||!carIsMatch(c))return{ok:false};const g=carGrade(c,m),gi=GR.indexOf(g),out=[];delete c.flags.scout;
  c.log.push({w:c.week,vs:carSchool(c),win:!!m.win,grade:g});
  if(m.win){c.wins++;delete c.flags.lost;out.push(...carFx(c,{trust:10+gi*2,mood:1,sta:-25}));if(c.flags.fired||c.flags.boast){out.push(...carFx(c,{grow:['any',2]}));delete c.flags.fired;delete c.flags.boast;}carNext(c);return{ok:true,grade:g,out,retry:false};}
  c.losses++;c.flags.lost=1;out.push(...carFx(c,{trust:gi-2,mood:-1,sta:-25}));delete c.flags.fired;delete c.flags.boast;
  if(c.retry>0){c.retry--;return{ok:true,grade:g,out,retry:true};}   // 還有重賽機會：留在這一週
  c.done=true;c.early=true;return{ok:true,grade:g,out,retry:false,over:true};}
// 這一輪的成長換成比賽時的能力加成（每項最多 +3，十分制）
export function carBoost(c){const o={};for(const k of CAR_STAT)o[k]=clamp(Math.floor((c.grow[k]||0)/3),0,3);return o;}
export function carScore(c){const g=CAR_STAT.reduce((n,k)=>n+(c.grow[k]||0),0),b=CAR_MATES.reduce((n,k)=>n+(c.bond[k]||0),0);return Math.round(g*2+c.wins*18+c.res.trust*.3+b*1.5-(c.early?15:0));}
export function carRank(c){const s=carScore(c);return (CAR_RANK.find(r=>s>=r[0])||CAR_RANK[CAR_RANK.length-1])[1];}
// 畢業：產出一張畢業球員卡
export function carGraduate(c,name){const best=CAR_STAT.slice().sort((a,b)=>(c.grow[b]||0)-(c.grow[a]||0))[0],pal=CAR_MATES.slice().sort((a,b)=>(c.bond[b]||0)-(c.bond[a]||0))[0];
  return{id:'g'+Date.now().toString(36),name:name||'畢業生',role:c.role,grow:{...c.grow},boost:carBoost(c),best,pal:c.bond[pal]>0?pal:'',wins:c.wins,losses:c.losses,trust:c.res.trust,score:carScore(c),rank:carRank(c),early:!!c.early,at:Date.now()};}
// 存讀
export const CAR=load('v3d-career',{cur:null,hall:[]})||{cur:null,hall:[]};if(!Array.isArray(CAR.hall))CAR.hall=[];
export const carSave=()=>store('v3d-career',CAR);
