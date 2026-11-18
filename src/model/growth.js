// 角色成長：等級、經驗值、屬性點（存在 vb-growth）
import { MATCH } from '../app/settings.js';
import { load, store } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { ROLES } from '../data/roles.js';
import { treeOf } from './loadout.js';
import { WORLD } from '../sim/world.js';
export let GROW;
// 每個角色（依角色 id）有自己的等級和經驗值，存在 localStorage 'vb-growth'
//   比賽：依表現給經驗值（得分、好的一傳、攔網、救球、勝利）
//   升級：每級 1 點能力點，自己分配；成長最多讓能力到 12
//   訓練：扣球／接發／攔網練習，直接加某一項能力的經驗值（滿 100 加 1 點）
export const GROW_MAX_LV=20;export const GROW_CAP=12;export const STAT_KEYS=['pow','jmp','spd','rcv','blk','set'];
export const STAT_N={pow:'力量',jmp:'跳躍',spd:'速度',rcv:'接球',blk:'攔網',set:'舉球'};
export function gOf(id){return GROW[id]||(GROW[id]={lv:1,xp:0,pts:0,add:{},sx:{}});}
export const xpNeed=lv=>80+lv*40;
export function gSave(){store('vb-growth',GROW);}
export function applyGrowth(){if(MATCH.mode==='net')return;for(const p of WORLD.players){if(p.team!==WORLD.ME||!p.ch)continue;const g=GROW[p.ch.id];if(!g)continue;
  const st=Object.assign({},p.st);for(const k in g.add)if(k in st)st[k]=Math.min(GROW_CAP,st[k]+g.add[k]);p.st=st;p.jumpH=.62+Math.min(10,st.jmp)*.045+Math.max(0,st.jmp-10)*.03;}}
export function gAddXp(id,n){const g=gOf(id);let up=0;g.xp+=n;treeOf(id);while(g.lv<GROW_MAX_LV&&g.xp>=xpNeed(g.lv)){g.xp-=xpNeed(g.lv);g.lv++;g.pts++;g.sp=(g.sp||0)+1;up++;}if(g.lv>=GROW_MAX_LV)g.xp=0;return up;}
export function gStatXp(id,k,n){const g=gOf(id);g.sx[k]=(g.sx[k]||0)+n;let up=0;while(g.sx[k]>=100){g.sx[k]-=100;if(gBase(id,k)+(g.add[k]||0)<GROW_CAP){g.add[k]=(g.add[k]||0)+1;up++;}}return up;}
export function gBase(id,k){for(const r of ROLES){const c=CHARS[r].find(c=>c.id===id);if(c)return c.st[k]||0;}return 0;}
export function gSpend(id,k){const g=gOf(id);if(g.pts<=0||gBase(id,k)+(g.add[k]||0)>=GROW_CAP)return false;g.pts--;g.add[k]=(g.add[k]||0)+1;gSave();return true;}

export function init_model_growth(){
GROW=load('vb-growth',{})||{};
}
