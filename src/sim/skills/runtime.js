// 技能量表、集氣、發動、持續時間
import { clamp } from '../../core/math.js';
import { TSK } from '../../data/skilltree.js';
import { TS } from '../../model/loadout.js';
import { pop, say, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { winPts } from '../modes/match.js';
import { featAwake, featAwakeGive } from '../feats/state.js';
import { IO } from '../ports.js';
import { WORLD, team } from '../world.js';
import { pr } from '../../model/loadout.js';
import { ncCheer, ncPoint, ncTimeout } from './cards.js';
export const teamLead=t=>team(t).some(x=>pr(x,'c_lead')>0);

// 每個球員一條技能量表（0–100）。碰球、得分、每一回合結束都會集氣；滿了按 Q（AI 自己挑時機）發動。
// 數值目標：25 分制一場比賽大約可以放 2–3 次（15 分制至少 1–2 次），所以集氣量會照勝利分數換算。
// 效果刻意做得「有感但不誇張」：只是讓這一球比較好，不會變成必殺技。
// 技能本身定義在技能樹（data/skilltree.js 的 TSK）：每個球員帶 1 張主動技能卡上場（p.eq，按 skill）；熟練度夠的角色多 1 張（p.eq2，按 skill2），量表共用
// 2026-11-28 使用者：技能能量要能儲存、給快一點 → 量表最多存 SK_MAX（3 格），發動一次用掉 SK_COST；集氣速度 ×SK_GAIN；
//   可以同時發動好幾張不同的技能（p.skS＝發動中的技能，p.skOn＝最後發動的那張，畫面用）
export const SK_DUR={},SK_MAX=300,SK_COST=100,SK_GAIN=1.6;
export const skRate=()=>25/clamp(winPts(),11,25)*SK_GAIN;
export const skHas=(p,id)=>!!(p&&p.skS&&p.skS[id]);
export const skStock=p=>Math.floor((p&&p.sk||0)/SK_COST);
// 發動中就是發動的那張，不然是第 1 張
export function skOf(p){return p?(p.skOn&&TS[p.skOn])||(p.eq?TS[p.eq]:null):null;}
// 這張技能現在叫什麼（覺醒了就是升級版的名字）
export const skName=(p,S)=>{const A=S&&featAwake(p,S.id);return A?A.name:S?S.name:'';};
export function skGain(p,n){if(!p||!skOf(p))return;const was=p.sk||0;const sc=WORLD.score,beh=sc[1-p.team]-sc[p.team]>=3,bonus=(sc[0]+sc[1]<8?.25*pr(p,'p_hot'):0)+(beh?.2*pr(p,'p_comeback'):0);p.sk=Math.min(SK_MAX,was+n*skRate()*(teamLead(p.team)?1.15:1)*(1+bonus)*(WORLD.surge&&WORLD.surge[p.team]>0?1.5:1));
  if(skStock({sk:was})<skStock(p)&&p===WORLD.human){say('技能存了 '+skStock(p)+' 格！按 '+IO.k1('skill')+' 發動「'+TS[p.eq].name+'」'+(p.eq2&&TS[p.eq2]?'，或按 '+IO.k1('skill2')+'「'+TS[p.eq2].name+'」':''),'#ffd23f');if(IO.SFX.call)IO.SFX.call();}}
// 回傳 true＝發動了；'on'＝這張已經在發動中；false＝能量不夠
export function skActivate(p,slot){if(!p||WORLD.state==='over')return false;const S2=slot?TS[p.eq2]:TS[p.eq];if(!S2)return false;if(skHas(p,S2.id))return'on';if((p.sk||0)<SK_COST)return false;
  p.sk-=SK_COST;(p.skS||(p.skS={}))[S2.id]=1;p.skOn=S2.id;p.skSeq=(p.skSeq|0)+1;p.skT=0;(p.skN||(p.skN={}))[S2.id]=(p.skN[S2.id]|0)+1; /* skN：這場比賽每張卡發動幾次（賽後算卡片熟練度） */const AW=featAwakeGive(p,S2.id),nm=AW?AW.name:S2.name;pop(p,nm,S2.col);talk(p,'看我的！'); /* AW：場上解鎖「大絕覺醒」→ 升級版（sim/feats） */
  HOOKS.burst(p.x,1.2+p.y,p.z,S2.col,AW?28:12,AW?3.4:2.2);if(IO.SFX.call)IO.SFX.call();if(p.human||AW)say((AW?'覺醒大絕：':'技能發動：')+nm+(AW?'（'+AW.sh+'）':''),AW?'#ff5ad1':S2.col,!!AW);
  // 喊暫停：按了馬上生效（不留著）
  if(S2.id==='timeout'){delete p.skS.timeout;p.skOn=Object.keys(p.skS)[0]||null;for(const q of WORLD.players)if(q.team!==p.team)q.sk=Math.max(0,(q.sk||0)-40);WORLD.tmo={t:p.team};if(WORLD.mom){const o=1-p.team;WORLD.mom[o]=Math.max(0,WORLD.mom[o]-35);if(WORLD.surge[o]>0){WORLD.surge[o]=0;WORLD.mom[o]=Math.min(WORLD.mom[o],40);}}say(`${p.ch.name} 喊暫停：對方的技能能量被打斷！`,S2.col,true);HOOKS.skillUse(p,'timeout');ncTimeout(p.team);}
  // 精神喊話（新卡，sim/skills/cards.js）：按了馬上生效
  if(S2.id==='cheer'){delete p.skS.cheer;p.skOn=Object.keys(p.skS)[0]||null;ncCheer(p);HOOKS.skillUse(p,'cheer');}
  return true;}
// 拿出技能（用掉）：kinds 是這個動作可以用的技能
export function skTake(p,kinds){if(!p||!p.skS)return null;const k=kinds.find(x=>p.skS[x]);if(!k)return null;delete p.skS[k];p.skOn=Object.keys(p.skS)[0]||null;p.skT=0;
  const S2=TS[k];HOOKS.burst(p.x,1.6+p.y,p.z,S2?S2.col:'#fff',10,2.5);HOOKS.skillUse(p,k);return k;}
export function skTick(dt){}   // 沒有倒數秒數的技能了
// 一球結束：「到這一球結束」的技能（rally）收掉
export function skRallyEnd(){for(const p of WORLD.players){if(!p.skS)continue;for(const k of Object.keys(p.skS))if(TS[k]&&TS[k].rally)delete p.skS[k];p.skOn=Object.keys(p.skS)[0]||null;}}
// 集氣：一回合結束大家 +2；得分那隊再 +3；最後一擊（扣球得分、攔網得分）的人再 +5
// 直接加能量（不照集氣倍率）：新卡「越救越勇」用。滿一格時跟 skGain 一樣提醒玩家
export function skAdd(p,n){if(!p||!skOf(p))return;const was=p.sk||0;p.sk=Math.min(SK_MAX,was+n);
  if(skStock({sk:was})<skStock(p)&&p===WORLD.human){say('技能存了 '+skStock(p)+' 格！按 '+IO.k1('skill')+' 發動「'+TS[p.eq].name+'」'+(p.eq2&&TS[p.eq2]?'，或按 '+IO.k1('skill2')+'「'+TS[p.eq2].name+'」':''),'#ffd23f');if(IO.SFX.call)IO.SFX.call();}}
export function skPoint(w){ncPoint(w); /* 新卡：連莊、還以顏色、攻守轉換（sim/skills/cards.js）；要在下面改動球的狀態之前 */skRallyEnd();for(const p of WORLD.players){skGain(p,2+(p.team===w?3:0));}
  const lp=WORLD.ball&&WORLD.ball.lastP;if(lp&&lp.team===w&&(WORLD.ball.atk||WORLD.ball.blockTouch||WORLD.ball.tip))skGain(lp,5);}
// 每次碰球：好球 +4，完美 +6；扣球再 +2
export function skTouch(p,act,q){skGain(p,(q>.82?6:q>.5?4:1.5)+(act==='spike'?2:0));}

export function init_sim_skills_runtime(){TSK.forEach(s=>{if(s.act)SK_DUR[s.id]=0;});
}
