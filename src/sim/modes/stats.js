// 比賽表現統計、賽後經驗值結算
import { gAddXp, gOf, gSave } from '../../model/growth.js';
import { MATCH } from './config.js';
import { WORLD, team } from '../world.js';

// 比賽中記錄表現（只記我方）
export let PERF={};
export function perf(p,k,n=1){if(!p||p.team!==WORLD.ME||MATCH.mode==='net'||MATCH.mode==='train')return;const o=PERF[p.id]||(PERF[p.id]={});o[k]=(o[k]||0)+n;}
export function perfReset(){PERF={};BLAME=null;}
// 全場數據（兩隊每個人都記，賽後結算畫面顯示）：存在球員身上（p.ms），連線時跟著快照同步到其他玩家
//   atk 攻擊次數／kill 攻擊得分／atkE 攻擊失誤／blkd 被攔死｜bj 攔網起跳／blk 攔網得分｜srv 發球／ace 發球得分／srvE 發球失誤
//   ast 助攻（托出去的球直接得分）／dig 防守起球／err 其他失誤（接壞、連擊、觸網…）／oth 其他得分（推過去的球直接落地）
export function ms(p,k,n=1){if(!p||MATCH.mode==='train')return;const o=p.ms||(p.ms={});o[k]=(o[k]||0)+n;}
// 犯規的人（連擊、觸網、後排攻擊…）：判失分前先記下是誰
let BLAME=null;export const blame=p=>{BLAME=p;};
// 一分結束時判定這分算誰的：照最後碰球的人和那一下是什麼（WORLD.ball.hitK：atk 扣／吊、srv 發球、blk 攔網、oth 其他）
//   對方攻擊／發球過來，第一下就沒接起來（球直接落地或接飛）：算攻擊／發球得分，不算接球的人失誤
export function statPoint(w){const ep=BLAME;BLAME=null;if(WORLD.state!=='play')return;const B=WORLD.ball;if(!B)return;const lp=B.lastP,k=B.hitK;
  if(ep&&ep.team!==w){ms(ep,'err');return;}
  if(B.lastTeam===w){if(k==='atk'){ms(lp,'kill');if(B.prevP&&B.prevP!==lp&&B.prevP.team===w)ms(B.prevP,'ast');}else if(k==='srv')ms(lp,'ace');else if(k==='blk'){ms(lp,'blk');ms(B.blkAtk,'blkd');}else ms(lp,'oth');return;}
  if(!lp)return;
  const ph=B.prevHit;if(B.touches===1&&ph&&ph.p&&ph.p.team===w&&k!=='atk'&&k!=='srv'){ms(ph.p,ph.k);if(ph.a)ms(ph.a,'blkd');if(ph.k==='kill'&&ph.s)ms(ph.s,'ast');if(ph.k!=='ace')ms(lp,'dig',-1);return;}
  if(k==='blk'){if(B.blkAtk&&B.blkAtk.team===w){ms(B.blkAtk,'kill');if(B.blkSet)ms(B.blkSet,'ast');}return;} // 打手出界、打穿攔網：算攻手得分
  ms(lp,k==='atk'?'atkE':k==='srv'?'srvE':'err');}
// 比賽結束：結算經驗值，回傳每個人的明細（顯示在結束畫面）
export function settleGrowth(win){if(MATCH.mode==='net'||MATCH.mode==='train')return[];const out=[];
  for(const p of team(WORLD.ME)){const o=PERF[p.id]||{},xp=Math.round(30+(win?40:15)+(o.kill||0)*8+(o.block||0)*10+(o.ace||0)*8+(o.goodPass||0)*3+(o.dig||0)*4+(o.set||0)*1.5+(MATCH.mode==='stage'?MATCH.stage*6:0));
    const up=gAddXp(p.ch.id,xp);out.push({p,xp,up,lv:gOf(p.ch.id).lv});}
  gSave();return out;}
