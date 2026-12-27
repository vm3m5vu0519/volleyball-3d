// 技能總表：12 位角色各 49 招（主動 20＋被動 29），共 588 招，每位角色只能帶自己的
//   每一招寫在 data/skills/<角色>.js（詞彙和說明文字的產生在 data/skills/vocab.js，設計見 docs/skills-design.md）；這裡把它們接成一張表 TSK
//   id＝角色代號＋順序（oh1-1…oh1-49）：存檔記的是這個，所以改招式只能原地改，不要調換順序
import { TRAITS } from './traits.js';
import { SKSETS } from './skills/index.js';
import { skCounter, skDesc, skWhen } from './skills/vocab.js';

// 威力看能力值：倍率 0.7＋能力×0.06（能力 5＝×1.0、10＝×1.3）；看哪一項能力照時機（vocab.js 的 EV），畫面上的分支用這裡的 stat
export const TB=[
  {id:'atk',name:'扣球',stat:'pow',col:'#ff9a3c'},
  {id:'def',name:'防守',stat:'rcv',col:'#3ee0a0'},
  {id:'blk',name:'攔網',stat:'blk',col:'#7af0c0'},
  {id:'set',name:'舉球・發球',stat:'set',col:'#ffd23f'},
  {id:'cnt',name:'對策',stat:'rcv',col:'#c89bff'}];
// 主動技能的代表色：分支的顏色為底，同一個分支裡輪流深淺，場上分得出是哪一招
const ACOL={atk:['#ff9a3c','#ff4f6a','#ff7b54','#ffc24a','#e04bff'],def:['#3ee0a0','#7ad7ff','#8affc1','#9ef0ff','#e8f1ff'],blk:['#7af0c0','#b6ff7a','#9ad8ff','#5ad1c8','#d8ff9a'],set:['#ffd23f','#ff6b6b','#ffb86b','#ffe08a','#ffa0c8'],cnt:['#c89bff','#8f9bff','#ff9ad5','#b0e0ff','#d0b0ff']};
export const TSK=[],SKC={};   // SKC[角色]＝這位角色的 49 招
for(const ch in SKSETS){const n={};SKC[ch]=SKSETS[ch].list.map((s,i)=>{const k=n[s.br]=(n[s.br]|0)+(s.a?1:0),E=Object.keys(s.ev||{});
    const o={...s,id:ch+'-'+(i+1),no:i+1,ch,name:s.n,sh:s.s,act:s.a?1:0,max:1,tier:s.c||1,col:s.a?ACOL[s.br][(k-1)%5]:undefined,when:s.a?skWhen(s):'',ct:skCounter(s),
      noAI:E.length&&E.every(e=>e==='info')||s.th&&!E.length&&!s.if&&!s.a?1:0};
    o.d=(r,m)=>skDesc(o,(r||1)*(m||1));TSK.push(o);return o;});}
// 每種特質的對策＝標了它的招（vs）
for(const k in TRAITS)TRAITS[k].counter=TSK.filter(s=>(s.vs||[]).includes(k)).map(s=>s.id);

// 發球大招（2026-11-28 使用者：發球時開大絕，每種發球有不同特效和功能，干擾對面一傳；對面要帶穩穩接一傳的技能來抵銷）——暫時版
//   帶「發球變成大招」的技能發球，照發球類型變成：q＝一傳品質倍率；其他效果在 sim/actions/pass.js
export const SRV_ULT={
  jump:{name:'隕石跳發',col:'#ff6b3d',q:.82,tip:'跳發：接球的人被震開，一傳大幅變差'},
  stand:{name:'幻影飄球',col:'#b0e0ff',q:.85,tip:'飄球：晃得非常厲害，一傳大幅變差'},
  jfloat:{name:'急墜平飄',col:'#c89bff',q:.9,tip:'平飄：一傳被壓低，對方舉球員只能低手舉，打不出快攻'},
  jf:{name:'蛇行跳飄',col:'#5affc8',q:.93,tip:'跳飄：一傳被帶歪到旁邊，舉球員要跑很遠'}};
// 每個位置的分支順序（電腦挑技能、選卡推薦用）
export const ROLE_BR={oh:['atk','def','blk','set'],op:['atk','blk','def','set'],mb:['blk','atk','def','set'],set:['set','def','blk','atk']};
export const pc=v=>Math.round(v*100)+'%';
