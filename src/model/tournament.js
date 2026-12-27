// 全國大賽進度：記在角色檔案上（pf.tour），每個人各自記（docs/tournament-design.md §0）
import { SCHOOLS, SCHOOL_ORDER } from '../data/tournament.js';
import { ROLE_TRAITS, TRAITS } from '../data/traits.js';
import { CHARS } from '../data/characters.js';
import { ROLE } from '../data/roles.js';
import { profSave } from './profile.js';
export const tourOf=pf=>{if(!pf)return{clear:{},tries:{}};if(!pf.tour)pf.tour={clear:{},tries:{}};pf.tour.clear=pf.tour.clear||{};pf.tour.tries=pf.tour.tries||{};return pf.tour;};
// 王牌登場演出（ui/entrance.js，暫時版 2026-12-05）：這所學校的完整演出看過了沒。看過＝打完過一場（tries）或完整演出播過（pf.tour.seen[學校]，播的時候才寫，沒播過的存檔不會多這一欄）
export const tourEntSeen=(pf,id)=>{if(!pf)return false;const T=tourOf(pf);return (T.tries[id]|0)>0||!!(T.seen&&T.seen[id]);};
export function tourEntMark(pf,id){if(!pf||!id)return;const T=tourOf(pf);if(T.seen&&T.seen[id])return;T.seen=T.seen||{};T.seen[id]=1;profSave();}
export const tourCleared=(pf,id)=>!!tourOf(pf).clear[id];
// 照順序打：前面的學校全部打過才開下一所（打過的隨時可以重打）
export function tourOpen(pf,id){const i=SCHOOL_ORDER.indexOf(id);if(i<0)return false;for(let k=0;k<i;k++)if(!tourCleared(pf,SCHOOL_ORDER[k]))return false;return true;}
export const tourNext=pf=>SCHOOL_ORDER.find(id=>!tourCleared(pf,id))||null;
export const tourDone=pf=>SCHOOL_ORDER.every(id=>tourCleared(pf,id));
export function tourRecord(pf,id,win,score){if(!pf)return;const T=tourOf(pf);T.tries[id]=(T.tries[id]|0)+1;if(T.roll)delete T.roll[id];   /* 打完一場：下一次這所學校重新抽 */if(win&&!T.clear[id])T.clear[id]={score,tries:T.tries[id]};profSave();}
// 對手每次都不一樣（2026-11-30 使用者：「全國大賽對手跟能力也都是隨機的」）：
//   每所學校的強度（能力加成、技能等級、幾位王牌、每位幾個特質、幾分幾局）照舊，但「王牌是哪個位置、什麼類型、帶什麼特質」每次重抽
//   抽的結果用一個亂數種子記在角色檔案（pf.tour.roll[學校]），所以出賽前看到的情報跟上場遇到的是同一組；打完一場（不管輸贏）就丟掉，下次重抽
//   做法：把 SCHOOLS[id].stars 換成抽出來的那一組（原本寫死的那組留在 stars0），情報頁、推薦技能、開賽都讀 stars，不用各自改
export function rollStars(id,seed){const S=SCHOOLS[id];if(!S)return;const base=S.stars0||(S.stars0=S.stars||[]);if(S.theme0==null){S.theme0=S.theme;S.note0=S.note;}
  let s=seed|0||1;const rn=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff,roles=['oh','op','mb','set'];for(let i=3;i>0;i--){const j=Math.floor(rn()*(i+1));[roles[i],roles[j]]=[roles[j],roles[i]];}
  // 影子王牌（特質 shadow，2026-12-04 暫時）不重抽：位置、名字、稱號、台詞照資料檔；其他王牌從剩下的位置抽
  const fixed=base.filter(b=>(b.traits||[]).includes('shadow')),free=roles.filter(r=>!fixed.some(f=>f.role===r));
  S.stars=fixed.map(b=>Object.assign({},b)).concat(base.filter(b=>!fixed.includes(b)).map((b,i)=>{const role=free[i%free.length],pool=ROLE_TRAITS[role].slice(),tr=[];for(let k=0;k<Math.max(1,(b.traits||[]).length)&&pool.length;k++)tr.push(pool.splice(Math.floor(rn()*pool.length),1)[0]);
    const L=CHARS[role];return{role,name:b.name,look:L[Math.floor(rn()*L.length)].id,traits:tr,title:TRAITS[tr[0]].name,quote:''};}));
  S.theme=[...new Set(S.stars.flatMap(x=>x.traits.map(t=>TRAITS[t].name)))].join('・');
  S.note='這一次的王牌：'+S.stars.map(x=>ROLE[x.role].name+'（'+x.traits.map(t=>TRAITS[t].name).join('、')+'）').join('、')+'。打完一場會重新抽。';}
export function tourRoll(pf,id){if(!SCHOOLS[id])return;const T=tourOf(pf);T.roll=T.roll||{};if(!T.roll[id]){T.roll[id]=1+Math.floor(Math.random()*2147483000);if(pf)profSave();}rollStars(id,T.roll[id]);}
export const tourRollAll=pf=>{for(const id of SCHOOL_ORDER)tourRoll(pf,id);};
// 對這所學校建議帶的對策技能：王牌特質的對策，越多王牌需要的排越前面（技能畫面的「一鍵帶推薦」）
//   ch＝你用的角色：只推薦他自己的招
export function tourReco(id,ch){const S=SCHOOLS[id];if(!S)return[];const n=new Map();
  for(const x of S.stars||[])for(const t of x.traits||[])(TRAITS[t]?TRAITS[t].counter:[]).forEach((c,i)=>n.set(c,(n.get(c)||0)+(i?1:1.5)));
  return[...n.entries()].filter(e=>!ch||e[0].startsWith(ch+'-')).sort((a,b)=>b[1]-a[1]).map(e=>e[0]);}
