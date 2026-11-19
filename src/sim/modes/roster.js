// 把角色檔案（成長的屬性點、技能樹）套用到這場比賽的場上球員；對手的配點強度
import { ROLE_ACT } from '../../data/skilltree.js';
import { GROW, GROW_CAP } from '../../model/growth.js';
import { autoSpend, bestAct, treeOf } from '../../model/loadout.js';
import { MATCH } from './config.js';
import { WORLD } from '../world.js';
export function applyGrowth(){if(MATCH.mode==='net')return;for(const p of WORLD.players){if(p.team!==WORLD.ME||!p.ch)continue;const g=GROW[p.ch.id];if(!g)continue;
  const st=Object.assign({},p.st);for(const k in g.add)if(k in st)st[k]=Math.min(GROW_CAP,st[k]+g.add[k]);p.st=st;p.jumpH=.62+Math.min(10,st.jmp)*.045+Math.max(0,st.jmp-10)*.03;}}
// 對手（和多人連線）的球員：照強度給一套自動配好的技能樹，和玩家隊伍同一套規則
export function oppLevel(){if(MATCH.mode==='career')return MATCH.career.lv||1;if(MATCH.mode==='stage')return[1,3,6,9,12,15][MATCH.stage]||1;if(MATCH.mode==='net')return 4;const d=MATCH.diff[1-WORLD.ME];return{easy:1,normal:3,hard:6,hell:9}[d]||3;}
export function treeApply(){for(const p of WORLD.players){if(p.team===WORLD.ME&&MATCH.mode!=='net'&&p.ch&&p.ch.id){const g=treeOf(p.ch.id);p.tree=Object.assign({},g.tree);p.eq=g.eq&&g.tree[g.eq]?g.eq:bestAct(g.tree);}
    else{const t={},a=ROLE_ACT[p.role];t[a]=1;autoSpend(t,p.role,oppLevel()-1+(p.ace?2:0));p.tree=t;p.eq=bestAct(t);}}}
