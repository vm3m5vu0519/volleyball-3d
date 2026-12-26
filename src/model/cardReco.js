// 選卡畫面的推薦、排序、搜尋（2026-12-05，暫時版）：只算資料，不碰畫面（ui/profile.js 用）
//   位置適合度：data/skilltree.js 的 CARD_FIT（舊卡）和每張新卡自己的 fit；沒寫的卡四個位置都適合，對策卡只看對手
//   推薦分數：對手推薦（大賽）最前面 → 這個位置的預設卡 → 適合這個位置而且是主力分支 → 適合 → 其他
import { CARD_FIT, ROLE_BR, TB, TSK } from '../data/skilltree.js';
import { ROLE, ROLES } from '../data/roles.js';
import { TRAITS } from '../data/traits.js';
import { defLoadout } from './profile.js';

export const cardFits=(s,role)=>s.br==='cnt'&&s.id!=='c_lead'?false:(s.fit||CARD_FIT[s.id]||ROLES).includes(role);
const isDef=(s,role)=>{const d=defLoadout(role);return d.act===s.id||d.pas.includes(s.id);};
// opp＝對這個對手推薦的卡（照推薦順序，model/tournament.js 的 tourReco）
export function cardScore(s,role,opp){let n=0;const i=opp?opp.indexOf(s.id):-1;if(i>=0)n+=100-i;
  if(isDef(s,role))n+=6;if(cardFits(s,role)){n+=3;if(s.fit||CARD_FIT[s.id])n+=1; /* 有指定位置的卡排在「誰都能帶」的卡前面 */const b=(ROLE_BR[role]||[]).indexOf(s.br);if(b===0)n+=2;else if(b===1)n+=1;}return n;}
// 這張卡算不算「推薦給這個位置」（卡片上的 ★）：預設卡，或指定適合這個位置而且是主力分支
export const cardStar=(s,role)=>isDef(s,role)||cardFits(s,role)&&(ROLE_BR[role]||[]).indexOf(s.br)===0&&!!(s.fit||CARD_FIT[s.id]);
// 為什麼推薦（一句話）；oppT＝對手王牌有的特質（Set）
export function cardWhy(s,role,opp,oppT){const rn=(ROLE[role]||{}).name||'',b=TB.find(x=>x.id===s.br);
  if(opp&&opp.includes(s.id)){const t=Object.keys(TRAITS).filter(k=>TRAITS[k].counter.includes(s.id)&&(!oppT||oppT.has(k))).map(k=>TRAITS[k].name);return'對手王牌有「'+t.join('、')+'」';}
  if(isDef(s,role))return rn+'的基本卡';
  if(!cardFits(s,role))return'';
  const i=(ROLE_BR[role]||[]).indexOf(s.br);
  if(s.fit||CARD_FIT[s.id])return i===0?rn+'的主力（'+b.name+'）':'適合'+rn;
  return'';}
// 搜尋用的文字：名稱、一句話、完整說明、分支、主動／被動、剋什麼
export function cardText(s){const b=TB.find(x=>x.id===s.br);let d='';try{d=s.d(s.max,1);}catch(e){}
  return[s.name,s.sh||'',d,b?b.name:'',s.act?'主動':'被動',s.nw?'新':'',...Object.keys(TRAITS).filter(k=>TRAITS[k].counter.includes(s.id)).map(k=>'剋'+TRAITS[k].name)].join(' ').toLowerCase();}
// 這個位置的推薦組合：預設的主動和被動，空格照推薦分數補（同分照卡片編號）
export function roleLoadout(role,cap){const d=defLoadout(role),by=(a,b)=>cardScore(b,role)-cardScore(a,role)||TSK.indexOf(a)-TSK.indexOf(b),lo={act:d.act,pas:d.pas.slice(0,cap.pas)};
  if(cap.act>1){const a=TSK.filter(s=>s.act&&s.id!==d.act&&cardFits(s,role)).sort(by)[0];if(a)lo.act2=a.id;}
  for(const s of TSK.filter(s=>!s.act&&cardFits(s,role)).sort(by)){if(lo.pas.length>=cap.pas)break;if(!lo.pas.includes(s.id))lo.pas.push(s.id);}
  return lo;}

// 配好的套路（2026-12-25，暫時版）：每個位置三套，各有一個打法方向；玩家一次換上整套，不用從四十幾張裡自己挑
//   act 依序是第 1、第 2 張主動卡（只開一格就只帶第 1 張）；pas 照重要順序，格子不夠就少帶後面的
export const KITS={
  oh:[{id:'gun',name:'重砲',tip:'一有機會就硬打',col:'#ff9a3c',act:['power','pierce'],pas:['a_pow','a_tool','p_streak','a_trans']},
      {id:'art',name:'巧打',tip:'看空檔打、吊、繞過攔網',col:'#5ad1ff',act:['precise','feint'],pas:['a_aim','a_tool','a_trans','d_pass']},
      {id:'all',name:'攻守全能',tip:'自己接、自己扣',col:'#3ee0a0',act:['eye','power'],pas:['d_pass','a_trans','d_float','a_pow']}],
  op:[{id:'gun',name:'重砲',tip:'前後排都硬打',col:'#ff9a3c',act:['power','pipe'],pas:['a_pow','a_tool','p_streak','a_trans']},
      {id:'art',name:'巧打',tip:'繞過攔網、打邊角',col:'#5ad1ff',act:['curve','feint'],pas:['a_aim','a_tool','b_reach','p_clutch']},
      {id:'net',name:'網前壓制',tip:'攔網和扣球一起來',col:'#7af0c0',act:['wall','power'],pas:['b_reach','b_str','a_pow','b_venge']}],
  mb:[{id:'net',name:'銅牆',tip:'專心攔網得分',col:'#7af0c0',act:['wall','kill'],pas:['b_reach','b_str','b_soft','b_venge']},
      {id:'gun',name:'快攻手',tip:'攔完馬上打快攻',col:'#ff9a3c',act:['power','wall'],pas:['a_pow','b_reach','a_tool','b_str']},
      {id:'soft',name:'撐球反擊',tip:'把球攔高給隊友打',col:'#9ad8ff',act:['softblk','wall'],pas:['b_reach','b_soft','c_high','b_str']}],
  set:[{id:'brain',name:'司令塔',tip:'每顆都舉到位',col:'#ffd23f',act:['toss','allout'],pas:['s_toss','s_quick','s_fix','c_setread']},
      {id:'serve',name:'發球手',tip:'用發球破壞對方一傳',col:'#ff6b6b',act:['ace','toss'],pas:['s_serve','s_scout','c_seam','s_toss']},
      {id:'lead',name:'隊長',tip:'讓隊友一直有技能放',col:'#ffb86b',act:['cheer','timeout'],pas:['c_lead','s_toss','d_charge','d_dive']}]};
export const kitsOf=(role,cap)=>(KITS[role]||KITS.oh).map(k=>{const lo={act:k.act[0],pas:k.pas.slice(0,cap.pas)};if(cap.act>1&&k.act[1])lo.act2=k.act[1];return{...k,lo};});
