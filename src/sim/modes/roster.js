// 把角色檔案（能力、外觀、技能組合）套用到這場比賽的場上球員；AI 球員的技能配點強度
//   自己（單機）：用目前的角色檔案；連線：房主照每個座位帶來的角色摘要（NET.slots[i].pf）
//   AI 隊友、對手：用 12 名角色模板的能力，技能照強度自動配（跟以前一樣）
import { ROLE_ACT } from '../../data/skilltree.js';
import { CHAR_SKIN } from '../../data/skins.js';
import { jumpHeight } from '../../model/mechanics.js';
import { autoSpend, bestAct } from '../../model/loadout.js';
import { findChar, loTree, profCur, profNet } from '../../model/profile.js';
import { SCHOOLS } from '../../data/tournament.js';
import { MATCH } from './config.js';
import { WORLD } from '../world.js';
// 一位球員套上角色摘要 x＝{name,look,skin,st,lo}
export function applyPf(p,x){if(!p||!x)return;p.ch=Object.assign({},findChar(x.look),{name:x.name||p.ch.name,mine:true});p.name=p.ch.name;
  p.st=Object.assign({},x.st);p.jumpH=jumpHeight(p.st);p.pfLo=x.lo;const sk=x.skin||CHAR_SKIN[x.look];if(sk&&MATCH.mode!=='net')p.skinId=sk;}
// MATCH.noProf：測試用（無畫面模擬照舊用角色模板的能力，數據才能跟以前比）
export function applyProfile(){if(MATCH.mode==='net'||MATCH.noProf)return;const h=WORLD.human,pf=profCur();if(h&&pf)applyPf(h,profNet(pf));}
// 對手（和多人連線的 AI）的技能等級
export function oppLevel(){if(MATCH.mode==='tour')return(SCHOOLS[MATCH.school]||{lv:3}).lv;if(MATCH.mode==='net')return 4;const d=MATCH.diff[1-WORLD.ME];return{easy:1,normal:3,hard:6,hell:9}[d]||3;}
// 技能：真人用自己帶的組合；AI 照強度自動配（隊友固定 Lv 3）
export function treeApply(){for(const p of WORLD.players){if(p.pfLo){const L=loTree(p.pfLo);p.tree=L.tree;p.eq=L.eq;if(L.eq2)p.eq2=L.eq2;continue;}
    const t={},a=ROLE_ACT[p.role];t[a]=1;const lv=p.team===WORLD.ME&&MATCH.mode!=='net'?3:oppLevel();autoSpend(t,p.role,lv-1+(p.ace?2:0));p.tree=t;p.eq=bestAct(t);}}
