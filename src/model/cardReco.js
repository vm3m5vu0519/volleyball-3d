// 選卡畫面的推薦、排序、搜尋（只算資料，不碰畫面；ui/profile.js 用）
//   每位角色只能帶自己的 49 招。推薦分數：剋這個對手（大賽）→ 這位角色的預設組合 → 另外兩套組合 → 位置的主力分支
import { ROLE_BR, TB } from '../data/skilltree.js';
import { SKSETS } from '../data/skills/index.js';
import { TRAITS } from '../data/traits.js';
import { kitLo, loIds } from './profile.js';

const KCOL=['#ff9a3c','#5ad1ff','#7af0c0'];
// 這位角色的三套組合（data/skills/<角色>.js 的 kits）；第 1 套是預設
const KIT={};
export const kitsOf=ch=>KIT[ch]||(KIT[ch]=SKSETS[ch].kits.map((k,i)=>({id:String(i),name:k.n,tip:k.s,col:KCOL[i],lo:kitLo(ch,i)})));
const inKit=s=>kitsOf(s.ch).findIndex(k=>loIds(k.lo).includes(s.id));
const roleOf=ch=>({o:ch.startsWith('oh')?'oh':'op',m:'mb',s:'set'})[ch[0]];
// 這一招算不算「推薦」（★）：在這位角色三套組合裡的任一套
export const cardFits=s=>inKit(s)>=0;
export const cardStar=cardFits;
// opp＝對這個對手推薦的卡（照推薦順序，model/tournament.js 的 tourReco）
export function cardScore(s,opp){const i=opp?opp.indexOf(s.id):-1,k=inKit(s),b=(ROLE_BR[roleOf(s.ch)]||[]).indexOf(s.br);return(i>=0?100-i:0)+(k===0?8:k>0?5:0)+(b===0?2:b===1?1:0);}
// 為什麼推薦（一句話）；oppT＝對手王牌有的特質（Set）
export function cardWhy(s,opp,oppT){
  if(opp&&opp.includes(s.id)){const t=Object.keys(TRAITS).filter(k=>TRAITS[k].counter.includes(s.id)&&(!oppT||oppT.has(k))).map(k=>TRAITS[k].name);return'對手王牌有「'+t.join('、')+'」';}
  const k=inKit(s);return k>=0?'「'+kitsOf(s.ch)[k].name+'」這套會用到':'';}
// 搜尋用的文字：名稱、一句話、完整說明、分支、主動／被動、剋什麼
export function cardText(s){const b=TB.find(x=>x.id===s.br);
  return[s.name,s.sh||'',s.d(1),b?b.name:'',s.act?'主動':'被動',...Object.keys(TRAITS).filter(k=>TRAITS[k].counter.includes(s.id)).map(k=>'剋'+TRAITS[k].name)].join(' ').toLowerCase();}
