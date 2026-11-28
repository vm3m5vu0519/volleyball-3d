// 技能：查表、AI 自動配點、場上的技能等級與威力倍率
//   玩家的技能組合（主動 1＋被動 3，全部開放）在 model/profile.js；這裡只剩 AI 用的自動配點和 sim 查詢用的函式
import { ROLE_BR, TB, TIER_REQ, TSK } from '../data/skilltree.js';

export const TS={};
export const brPts=(tree,br,below)=>TSK.filter(s=>s.br===br&&(!below||s.tier<below)).reduce((n,s)=>n+(tree[s.id]||0),0);
function gateOk(tree,s){return s.tier<=1||brPts(tree,s.br,s.tier)>=TIER_REQ[s.tier];}
// AI 自動配點：照位置的主分支 → 防守 → 其他；先主動、再被動、再下一層（AI 的強度用點數表示，跟以前一樣）
export function autoPlan(role){const o=[];for(const br of ROLE_BR[role]){const L=TSK.filter(s=>s.br===br&&!s.noAI).sort((a,b)=>a.tier-b.tier||(b.act|0)-(a.act|0));for(const s of L)for(let i=0;i<s.max;i++)o.push(s.id);}return o;}
export function autoSpend(tree,role,n){const plan=autoPlan(role);let left=n;for(let pass=0;pass<3&&left>0;pass++)for(const sid of plan){if(left<=0)break;const s=TS[sid];if((tree[sid]||0)<s.max&&gateOk(tree,s)){tree[sid]=(tree[sid]||0)+1;left--;}}return left;}
export function bestAct(tree){const L=TSK.filter(s=>s.act&&tree[s.id]).sort((a,b)=>b.tier-a.tier||(tree[b.id]-tree[a.id]));return L.length?L[0].id:null;}
export const pr=(p,id)=>p&&p.tree?(p.tree[id]||0):0;
export const pStat=(p,k)=>p&&p.st?p.st[k]:5;
// 技能威力倍率：0.7＋對應能力×0.06（能力 5＝×1.0、10＝×1.3）
export const skMul=(st,sid)=>{const s=TS[sid],b=s&&TB.find(x=>x.id===s.br);return .7+((st&&st[b?b.stat:'pow'])||5)*.06;};
export function skM(p,sid){return skMul(p&&p.st,sid);}
export const skRk=(p,sid)=>Math.max(1,pr(p,sid));

export function init_model_loadout(){TSK.forEach(s=>TS[s.id]=s);
}
