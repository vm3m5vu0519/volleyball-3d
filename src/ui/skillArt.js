// 技能卡的圖案（SVG，程式畫的，不用外部素材）：分支顏色的斜切色塊＋半色調網點＋一個大圖示
//   同一位角色的 49 招都是他自己的，再放臉只會每張都一樣；所以圖示照這一招的「效果種類」選（變快、變重、變準、慢半拍、補能量、幫隊友…）；一招有好幾種效果時，挑同一位角色還少人用的那一種，整面牆才不會都是火焰
//   角色的立繪放在畫面上方那一列（ui/profile.js）
import { MOD } from '../data/skills/vocab.js';
import { SKC, TB } from '../data/skilltree.js';
import { SKSETS } from '../data/skills/index.js';
import { TRAITS } from '../data/traits.js';

// 圖示（24×24）
const EMB={
  flame:'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3-1-5 1-8z',
  burst:'M12 1l2.5 6.5L21 5l-3.5 6 5.5 1-5.5 2 3.5 6-6.5-2.5L12 23l-2.5-5.5L3 20l3.5-6L1 12l5.5-1L3 5l6.5 2.5z',
  cross:'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zm0 3a6 6 0 1 0 0 12a6 6 0 1 0 0-12zM11 0h2v8h-2zM11 16h2v8h-2zM0 11h8v2H0zM16 11h8v2h-8z',
  target:'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20zm0 4a6 6 0 1 0 0 12a6 6 0 1 0 0-12zm0 3a3 3 0 1 1 0 6a3 3 0 1 1 0-6z',
  shards:'M3 3l7 4-2 3zM21 3l-4 7-3-2zM3 21l4-7 3 2zM21 21l-7-4 2-3zM10 10h4v4h-4z',
  eye:'M1 12c4-7 18-7 22 0-4 7-18 7-22 0zm11-4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zm0 2a2 2 0 1 1 0 4a2 2 0 1 1 0-4z',
  shield:'M12 1l10 4v6c0 6-4 10-10 12C6 21 2 17 2 11V5z',
  wings:'M12 14C9 8 4 6 0 7c3 1 4 3 4 5-2 0-3 1-3 2 3-1 6 0 8 2zM12 14c3-6 8-8 12-7-3 1-4 3-4 5 2 0 3 1 3 2-3-1-6 0-8 2z',
  wave:'M0 9c3-3 6-3 9 0s6 3 9 0 6-3 6 0v3c-3-3-3-3-6 0s-6 3-9 0-6-3-9 0zM0 16c3-3 6-3 9 0s6 3 9 0 6-3 6 0v3c-3-3-3-3-6 0s-6 3-9 0-6-3-9 0z',
  moon:'M15 2a10 10 0 1 0 7 15A8 8 0 1 1 15 2z',
  wall:'M1 3h10v5H1zM13 3h10v5H13zM1 10h4v5H1zM7 10h10v5H7zM19 10h4v5h-4zM1 17h10v5H1zM13 17h10v5H13z',
  peak:'M1 22L9 6l4 7 3-4 7 13zM9 6l2 4H7z',
  feather:'M20 2C10 3 5 10 4 20l2 2c2-4 4-6 8-7-3 0-5 0-6 1 2-4 5-6 9-7-3 0-5 0-6 1 3-3 6-5 9-8z',
  bolt:'M14 0L3 14h7l-3 10 12-15h-7z',
  star:'M12 1l3.2 7 7.6.8-5.7 5.1 1.6 7.5L12 17.6 5.3 21.4l1.6-7.5L1.2 8.8 8.8 8z',
  comet:'M21 3a4 4 0 1 1-8 8zM14 10L2 22l3-7-3 1 9-9z',
  hourglass:'M5 1h14v3c0 4-4 6-5 8 1 2 5 4 5 8v3H5v-3c0-4 4-6 5-8-1-2-5-4-5-8z',
  sun:'M12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM11 0h2v4h-2zM11 20h2v4h-2zM0 11h4v2H0zM20 11h4v2h-4zM3.5 2l2.8 2.8-1.4 1.4L2 3.5zM18.5 22l-2.8-2.8 1.4-1.4 2.9 2.8zM2 20.5l2.8-2.8 1.4 1.4L3.5 22zM22 3.5l-2.8 2.8-1.4-1.4L20.5 2z',
  swap:'M2 8h14V4l6 6-6 6v-4H2zM22 16H8v-4l-6 6 6 6v-4h14z',
  crown:'M2 20L1 6l6 5 5-8 5 8 6-5-1 14z',
  hands:'M4 22V9a2 2 0 0 1 4 0v5V5a2 2 0 0 1 4 0v9V4a2 2 0 0 1 4 0v10V7a2 2 0 0 1 4 0v11c0 3-2 4-4 4z',
  scales:'M11 2h2v3l7 2 3 8a4 4 0 0 1-8 0l3-7-5-1v13h4v2H7v-2h4V7L6 8l3 7a4 4 0 0 1-8 0l3-8 7-2z',
  dice:'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM7.5 5.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM16.5 5.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM7.5 14.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM16.5 14.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  horn:'M2 9h5l9-6v18l-9-6H2zM18 8c2 1.5 2 6.5 0 8l1.5 1.5c3-2.5 3-8.5 0-11z',
  chev:'M12 1l9 8h-5l-4-3.5L8 9H3zM12 8l9 8h-5l-4-3.5L8 16H3zM12 15l9 8h-5l-4-3.5L8 23H3z',
  hammer:'M2 3h13v8H2zM15 4l7 3-7 3zM6 11h4v12H6z',
  zzz:'M2 3h11v3l-6 6h6v3H2v-3l6-6H2zM13 13h9v2.500l-5 4h5V22h-9v-2.500l5-4h-5z',
  curve:'M3 22C3 10 9 5 15 5V1l8 6-8 6V9C10 9 7 13 7 22z',
  down:'M9 1h6v11h7L12 23 2 12h7z',
  battery:'M1 6h18v3h4v6h-4v3H1zM4 9v6h3V9zM9 9v6h3V9z',
  mates:'M8 3a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM0 21c0-11 16-11 16 0zM18 6a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM17 13.500c4.500-.5 7 3 7 7.500h-5.500c0-3-.5-5-1.500-7.500z',
  dash:'M1 5h9v3H1zM0 10.500h8v3H0zM1 16h9v3H1zM12 3l11 9-11 9z',
  check:'M1 12l4-4 5 5L20 3l3 4-13 14z',
  span:'M0 12l7-7v4h10V5l7 7-7 7v-4H7v4z',
  stairs:'M1 22v-6h6v-5h5V6h5V1h6v21z',
  edge:'M2 2h4v20H2zM10 12l7-7v4h6v6h-6v4z',
  block:'M5 22V10a2 2 0 0 1 3 0V4a2 2 0 0 1 4 0a2 2 0 0 1 4 0v6a2 2 0 0 1 3 0v12h-5v-7h-4v7z'};
// 效果 → 圖示：先找「時機.效果」，再找「效果」
const EMK={spd:'bolt',pow:'flame',aim:'cross',q:'star',floor:'check',late:'zzz',spin:'curve',drop:'down',smash:'shards',heavy:'hammer',tool:'edge',wild:'dice',fast:'down',reach:'span',safe:'shield',press:'burst',flt:'wave',ult:'comet',up:'peak',
  range:'wings',getup:'chev',err:'target',quick:'bolt',boost:'crown',hs:'bolt',hp:'flame',hl:'hourglass',guard:'shield',wide:'wall',high:'chev',str:'block',keep:'edge',soft:'feather',solid:'shield',hush:'moon',bend:'curve',run:'dash',jump:'peak',read:'eye',set:'eye',weak:'eye',lefty:'eye',sk:'battery',hab:'eye',all:'mates',calm:'hourglass',bite:'swap',
  'tip.late':'feather','srv.press':'burst','rcv.press':'shield','rcv.flt':'wave','rcv.ult':'shield','any.q':'hands','rcv.q':'hands','dig.q':'hands','div.q':'hands','team.q':'mates'};
// 這一招有哪幾種圖示可以選：照值多少排（data/skills/vocab.js 的 w），疊層的多一個階梯，後續效果的多一個電池／隊友
const icons=s=>{const L=[];for(const e in s.ev||{})for(const k in s.ev[e]){const D=MOD[e][k];if(D&&(D.flag||s.ev[e][k]>0)&&k!=='wild')L.push([EMK[e+'.'+k]||EMK[k]||'star',Math.abs((D.flag?1:s.ev[e][k])*D.w)]);}
  if(s.stk)L.push(['stairs',9]);L.sort((a,b)=>b[1]-a[1]);
  for(const t of s.th||[]){if(t.sk)L.push([t.sk<0?'scales':'battery',0]);if(t.b)L.push([/^f/.test(t.to||'')?'horn':/mates|low|next/.test(t.to||'')?'mates':t.to==='setter'||t.to==='hitter'?'swap':EMK[t.b.on+'.'+Object.keys(t.b.m)[0]]||EMK[Object.keys(t.b.m)[0]]||'star',0]);}
  return[...new Set(L.map(x=>x[0]))];};
// 每位角色排一次：組合裡的卡先挑（排在卡片牆最前面），同一個圖示用得越多越不想再用；排在後面的效果要更有理由才用
const PICK={};
function pickAll(ch){const M=PICK[ch]={},used={},kit=(SKSETS[ch]?SKSETS[ch].kits:[]).flatMap(k=>k.ids),L=SKC[ch],ord=[...new Set(kit.map(n=>L[n-1]).filter(Boolean).concat(L))];
  for(const s of ord){let b='star',bc=1e9;icons(s).forEach((k,i)=>{const c=(used[k]|0)+i*.75;if(c<bc){bc=c;b=k;}});used[b]=(used[b]|0)+1;M[s.id]=b;}return M;}
export const cardIconName=s=>(PICK[s.ch]||pickAll(s.ch))[s.id];
export function cardIcon(s){return EMB[(PICK[s.ch]||pickAll(s.ch))[s.id]]||EMB.star;}
// 卡片的代表色：主動技能自己的顏色；對策用它剋的第一個特質的顏色；其他用分支的顏色
export function cardCol(s){if(s.col)return s.col;if(s.br==='cnt'){const t=Object.keys(TRAITS).find(k=>TRAITS[k].counter.includes(s.id));if(t)return TRAITS[t].col;}return(TB.find(b=>b.id===s.br)||{}).col||'#ffd23f';}
const CARD_CH={atk:'扣',def:'守',blk:'攔',set:'舉',cnt:'策'};
export const cardArt=s=>`<span class="tcN${s.act?' act':''}" style="--bc:${cardCol(s)}"><i class="tcNb"></i><b class="tcNk">${CARD_CH[s.br]||'技'}</b><svg class="tcNe" viewBox="0 0 24 24" aria-hidden="true"><path d="${cardIcon(s)}"/></svg><i class="tcNs"></i></span>`;
