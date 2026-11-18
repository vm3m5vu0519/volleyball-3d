// 技能樹配點、裝備主動技能、自動配點、技能威力倍率
import { MATCH } from '../app/settings.js';
import { CHARS } from '../data/characters.js';
import { ROLES } from '../data/roles.js';
import { ROLE_ACT, ROLE_BR, TB, TIER_REQ, TSK } from '../data/skilltree.js';
import { gOf, gSave } from './growth.js';
import { WORLD } from '../sim/world.js';

export const pc=v=>Math.round(v*100)+'%';
export const TS={};
export function charRole(id){for(const r of ROLES)if(CHARS[r].some(c=>c.id===id))return r;return 'oh';}
// 舊存檔：技能點＝等級−1；送一點在原本位置的技能上並裝備，讓剛開始就有技能可以用
export function treeOf(id){const g=gOf(id);if(!g.tree){g.tree={};g.sp=Math.max(0,(g.lv||1)-1);const a=ROLE_ACT[charRole(id)];g.tree[a]=1;g.eq=a;}if(g.sp==null)g.sp=0;return g;}
export const brPts=(tree,br,below)=>TSK.filter(s=>s.br===br&&(!below||s.tier<below)).reduce((n,s)=>n+(tree[s.id]||0),0);
export function gateReason(tree,s){if(s.tier>1){const need=TIER_REQ[s.tier],have=brPts(tree,s.br,s.tier);if(have<need)return`先在「${TB.find(b=>b.id===s.br).name}」前面投 ${need} 點（目前 ${have}）`;}return '';}
export function canInvest(g,s){return g.sp>0&&(g.tree[s.id]||0)<s.max&&!gateReason(g.tree,s);}
export function invest(id,sid){const g=treeOf(id),s=TS[sid];if(!canInvest(g,s))return false;g.tree[sid]=(g.tree[sid]||0)+1;g.sp--;if(s.act&&!g.eq)g.eq=sid;gSave();return true;}
// 退一點：不能讓後面已經點的技能失去門檻
export function canRefund(g,s){const r=g.tree[s.id]||0;if(r<=0)return false;const t=Object.assign({},g.tree);t[s.id]=r-1;
  return !TSK.some(o=>o.br===s.br&&o.tier>s.tier&&(t[o.id]||0)>0&&gateReason(t,o));}
export function refund(id,sid){const g=treeOf(id),s=TS[sid];if(!canRefund(g,s))return false;g.tree[sid]--;g.sp++;if(!g.tree[sid])delete g.tree[sid];
  if(g.eq===sid&&!g.tree[sid])g.eq=TSK.find(o=>o.act&&g.tree[o.id])?.id||null;gSave();return true;}
export function treeReset(id){const g=treeOf(id);for(const k in g.tree)g.sp+=g.tree[k];g.tree={};g.eq=null;gSave();}
export function equip(id,sid){const g=treeOf(id);if(!TS[sid]||!TS[sid].act||!g.tree[sid])return false;g.eq=sid;gSave();return true;}
export function autoPlan(role){const o=[];for(const br of ROLE_BR[role]){const L=TSK.filter(s=>s.br===br).sort((a,b)=>a.tier-b.tier||(b.act|0)-(a.act|0));for(const s of L)for(let i=0;i<s.max;i++)o.push(s.id);}return o;}
export function autoSpend(tree,role,n){const plan=autoPlan(role);let left=n;for(let pass=0;pass<3&&left>0;pass++)for(const sid of plan){if(left<=0)break;const s=TS[sid],g={sp:left,tree};if(canInvest(g,s)){tree[sid]=(tree[sid]||0)+1;left--;}}return left;}
export function autoInvest(id){const g=treeOf(id);g.sp=autoSpend(g.tree,charRole(id),g.sp);if(!g.eq||!g.tree[g.eq])g.eq=bestAct(g.tree);gSave();}
export function bestAct(tree){const L=TSK.filter(s=>s.act&&tree[s.id]).sort((a,b)=>b.tier-a.tier||(tree[b.id]-tree[a.id]));return L.length?L[0].id:null;}
// 對手（和多人連線）的球員：照強度給一套自動配好的技能樹，和玩家隊伍同一套規則
export function oppLevel(){if(MATCH.mode==='stage')return[1,3,6,9,12,15][MATCH.stage]||1;if(MATCH.mode==='net')return 4;const d=MATCH.diff[1-WORLD.ME];return{easy:1,normal:3,hard:6,hell:9}[d]||3;}
export function treeApply(){for(const p of WORLD.players){if(p.team===WORLD.ME&&MATCH.mode!=='net'&&p.ch&&p.ch.id){const g=treeOf(p.ch.id);p.tree=Object.assign({},g.tree);p.eq=g.eq&&g.tree[g.eq]?g.eq:bestAct(g.tree);}
    else{const t={},a=ROLE_ACT[p.role];t[a]=1;autoSpend(t,p.role,oppLevel()-1+(p.ace?2:0));p.tree=t;p.eq=bestAct(t);}}}
export const pr=(p,id)=>p&&p.tree?(p.tree[id]||0):0;
export const pStat=(p,k)=>p&&p.st?p.st[k]:5;
export function skM(p,sid){const s=TS[sid],b=s&&TB.find(x=>x.id===s.br);return .7+pStat(p,b?b.stat:'pow')*.06;}
export const skRk=(p,sid)=>Math.max(1,pr(p,sid));

export function init_model_loadout(){TSK.forEach(s=>TS[s.id]=s);
}
