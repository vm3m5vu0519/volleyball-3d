// 比賽表現統計、賽後經驗值結算
import { MATCH } from '../../app/settings.js';
import { gAddXp, gOf, gSave } from '../../model/growth.js';
import { WORLD, team } from '../world.js';

// 比賽中記錄表現（只記我方）
export let PERF={};
export function perf(p,k,n=1){if(!p||p.team!==WORLD.ME||MATCH.mode==='net'||MATCH.mode==='train')return;const o=PERF[p.id]||(PERF[p.id]={});o[k]=(o[k]||0)+n;}
export function perfReset(){PERF={};}
// 比賽結束：結算經驗值，回傳每個人的明細（顯示在結束畫面）
export function settleGrowth(win){if(MATCH.mode==='net'||MATCH.mode==='train')return[];const out=[];
  for(const p of team(WORLD.ME)){const o=PERF[p.id]||{},xp=Math.round(30+(win?40:15)+(o.kill||0)*8+(o.block||0)*10+(o.ace||0)*8+(o.goodPass||0)*3+(o.dig||0)*4+(o.set||0)*1.5+(MATCH.mode==='stage'?MATCH.stage*6:0));
    const up=gAddXp(p.ch.id,xp);out.push({p,xp,up,lv:gOf(p.ch.id).lv});}
  gSave();return out;}
