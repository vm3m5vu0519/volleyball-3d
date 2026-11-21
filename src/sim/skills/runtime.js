// 技能量表、集氣、發動、持續時間
import { clamp } from '../../core/math.js';
import { TSK } from '../../data/skilltree.js';
import { TS } from '../../model/loadout.js';
import { pop, say, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { winPts } from '../modes/match.js';
import { IO } from '../ports.js';
import { WORLD, team } from '../world.js';
import { pr } from '../../model/loadout.js';
export const teamLead=t=>team(t).some(x=>pr(x,'c_lead')>0);

// 每個球員一條技能量表（0–100）。碰球、得分、每一回合結束都會集氣；滿了按 Q（AI 自己挑時機）發動。
// 數值目標：25 分制一場比賽大約可以放 2–3 次（15 分制至少 1–2 次），所以集氣量會照勝利分數換算。
// 效果刻意做得「有感但不誇張」：只是讓這一球比較好，不會變成必殺技。
// 技能本身定義在技能樹（data/skilltree.js 的 TSK）：每個球員帶 1 張主動技能卡上場（p.eq，按 skill）；熟練度夠的角色多 1 張（p.eq2，按 skill2），量表共用
export const SK_DUR={};
export const skRate=()=>25/clamp(winPts(),11,25);
// 發動中就是發動的那張，不然是第 1 張
export function skOf(p){return p?(p.skOn&&TS[p.skOn])||(p.eq?TS[p.eq]:null):null;}
export function skGain(p,n){if(!p||p.skOn||!skOf(p))return;const was=p.sk||0;p.sk=Math.min(100,was+n*skRate()*(teamLead(p.team)?1.15:1));
  if(was<100&&p.sk>=100&&p===WORLD.human){say('技能量表滿了！按 '+IO.k1('skill')+' 發動「'+skOf(p).name+'」'+(p.eq2&&TS[p.eq2]?'，或按 '+IO.k1('skill2')+'「'+TS[p.eq2].name+'」':''),'#ffd23f');if(IO.SFX.call)IO.SFX.call();}}
export function skActivate(p,slot){if(!p||(p.sk||0)<100||p.skOn||WORLD.state==='over')return false;const S2=slot?TS[p.eq2]:skOf(p);if(!S2)return false;
  p.sk=0;p.skOn=S2.id;p.skT=SK_DUR[S2.id]||0;pop(p,S2.name,S2.col);talk(p,'看我的！');
  HOOKS.burst(p.x,1.2+p.y,p.z,S2.col,12,2.2);if(IO.SFX.call)IO.SFX.call();if(p.human)say('技能發動：'+S2.name,S2.col);return true;}
// 拿出技能（用掉）：kinds 是這個動作可以用的技能
export function skTake(p,kinds){if(!p||!p.skOn||!kinds.includes(p.skOn))return null;const k=p.skOn;p.skOn=null;p.skT=0;
  const S2=TS[k];HOOKS.burst(p.x,1.6+p.y,p.z,S2?S2.col:'#fff',10,2.5);HOOKS.skillUse(p,k);return k;}
export function skTick(dt){if(WORLD.state!=='play')return;for(const p of WORLD.players){if(p.skOn&&SK_DUR[p.skOn]>0){p.skT-=dt;if(p.skT<=0){p.skOn=null;p.skT=0;}}}}
// 集氣：一回合結束大家 +2；得分那隊再 +3；最後一擊（扣球得分、攔網得分）的人再 +5
export function skPoint(w){for(const p of WORLD.players){skGain(p,2+(p.team===w?3:0));}
  const lp=WORLD.ball&&WORLD.ball.lastP;if(lp&&lp.team===w&&(WORLD.ball.atk||WORLD.ball.blockTouch||WORLD.ball.tip))skGain(lp,5);}
// 每次碰球：好球 +4，完美 +6；扣球再 +2
export function skTouch(p,act,q){skGain(p,(q>.82?6:q>.5?4:1.5)+(act==='spike'?2:0));}

export function init_sim_skills_runtime(){TSK.forEach(s=>{if(s.act)SK_DUR[s.id]=s.dur;});
}
