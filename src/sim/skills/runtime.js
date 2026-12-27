// 技能量表、集氣、發動、用掉、每一分的收尾。一招做了什麼由 kit.js 照資料算（data/skills/）
import { clamp } from '../../core/math.js';
import { SK_COST, SK_MAX } from '../../data/balance.js';
import { TS } from '../../model/loadout.js';
import { pop, say, sayTo, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { winPts } from '../modes/match.js';
import { featAwake, featAwakeGive } from '../feats/state.js';
import { IO } from '../ports.js';
import { WORLD } from '../world.js';
import { COND } from '../../data/skills/vocab.js';
import { KZ, kBind, kJump, kNow, kOk, kOn, kPoint, kSay, kStockSeen, kTeam } from './kit.js';

// 每個球員一條技能量表。碰球、得分、每一回合結束都會集氣；滿一格按 Q（AI 自己挑時機）發動。
// 數值目標：25 分制一場比賽大約可以放 2–3 次（15 分制至少 1–2 次），所以集氣量會照勝利分數換算。
// 每位角色有自己的 49 招（主動 20＋被動 29）；帶 2 張主動（p.eq 按 skill、p.eq2 按 skill2）、4 張被動上場，量表共用
// 2026-11-28 使用者：技能能量要能儲存、給快一點 → 量表最多存 SK_MAX（3 格），發動一次用掉 SK_COST（標「2 格」的招用兩格）；集氣速度 ×SK_GAIN；
//   可以同時發動好幾張不同的技能（p.skS＝發動中的技能，p.skOn＝最後發動的那張，畫面用）
const SK_GAIN=1.6;   // 上限 SK_MAX、一格 SK_COST 在 data/balance.js
export const skRate=()=>25/clamp(winPts(),11,25)*SK_GAIN;
export const skHas=(p,id)=>!!(p&&p.skS&&p.skS[id]);
export const skStock=p=>Math.floor((p&&p.sk||0)/SK_COST);
export const skCost=s=>SK_COST*((s&&s.c)||1);
// 發動中就是發動的那張，不然是第 1 張
export function skOf(p){return p?(p.skOn&&TS[p.skOn])||(p.eq?TS[p.eq]:null):null;}
// 這張技能現在叫什麼（覺醒了就是升級版的名字）
export const skName=(p,S)=>{const A=S&&featAwake(p,S.id);return A?A.name:S?S.name:'';};
function stockUp(p,was){if(skStock({sk:was})>=skStock(p))return;if(p!==WORLD.human){if(skStock({sk:was})<1)kStockSeen(p);return;}
  say('技能存了 '+skStock(p)+' 格！按 '+IO.k1('skill')+' 發動「'+TS[p.eq].name+'」'+(p.eq2&&TS[p.eq2]?'，或按 '+IO.k1('skill2')+'「'+TS[p.eq2].name+'」':''),'#ffd23f');if(IO.SFX.call)IO.SFX.call();}
export function skGain(p,n){if(!p||!skOf(p))return;const was=p.sk||0;p.sk=Math.min(SK_MAX,was+n*skRate()*(1+kTeam(p.team,'sk'))*(WORLD.surge&&WORLD.surge[p.team]>0?1.5:1));stockUp(p,was);}
// 回傳 true＝發動了；'on'＝這張已經在發動中；false＝能量不夠
export function skActivate(p,slot){if(!p||WORLD.state==='over')return false;const S2=slot?TS[p.eq2]:TS[p.eq];if(!S2)return false;if(skHas(p,S2.id))return'on';if((p.sk||0)<skCost(S2))return false;
  if(S2.a===3&&S2.if&&!kOk(p,S2.if,KZ)){if(p.human)sayTo(p,'「'+S2.name+'」現在還不能用：要'+S2.if.map(c=>(c[0]==='!'?'不是':'')+COND[c.replace('!','')].t).join('、'),'#a9b0cc');return'on';}   // 馬上生效的招：條件不成立就不扣能量
  p.sk-=skCost(S2);(p.skS||(p.skS={}))[S2.id]=1;p.skOn=S2.id;p.skSeq=(p.skSeq|0)+1;p.skT=0;(p.skN||(p.skN={}))[S2.id]=(p.skN[S2.id]|0)+1; /* skN：這場比賽每張卡發動幾次（賽後算卡片熟練度） */const AW=featAwakeGive(p,S2.id),nm=AW?AW.name:S2.name;pop(p,nm,S2.col);talk(p,'看我的！'); /* AW：場上解鎖「大絕覺醒」→ 升級版（sim/feats） */
  HOOKS.burst(p.x,1.2+p.y,p.z,S2.col,AW?28:12,AW?3.4:2.2);if(IO.SFX.call)IO.SFX.call();if(p.human||AW)say((AW?'覺醒大絕：':'技能發動：')+nm+(AW?'（'+AW.sh+'）':''),AW?'#ff5ad1':S2.col,!!AW);
  kOn(p,S2.id);
  if(S2.a===3){delete p.skS[S2.id];p.skOn=Object.keys(p.skS)[0]||null;kNow(p,S2);kSay(p,S2);HOOKS.skillUse(p,S2.id);}   // 按了馬上生效的
  else if(S2.ev&&S2.ev.move)kJump(p);
  return true;}
// 拿出技能（用掉）：kinds 是這個動作可以用的技能
export function skTake(p,kinds){if(!p||!p.skS)return null;const k=kinds.find(x=>p.skS[x]);if(!k)return null;delete p.skS[k];p.skOn=Object.keys(p.skS)[0]||null;p.skT=0;
  const S2=TS[k];HOOKS.burst(p.x,1.6+p.y,p.z,S2?S2.col:'#fff',10,2.5);HOOKS.skillUse(p,k);return k;}
// 一球結束：「到這一球結束」的技能收掉
export function skRallyEnd(){for(const p of WORLD.players){if(!p.skS)continue;for(const k of Object.keys(p.skS))if(TS[k]&&TS[k].a===2)delete p.skS[k];p.skOn=Object.keys(p.skS)[0]||null;}}
// 集氣：一回合結束大家 +2；得分那隊再 +3；最後一擊（扣球得分、攔網得分）的人再 +5
export function skPoint(w){kPoint(w); /* 技能的「得分後、丟分後⋯」；要在下面收掉發動中的技能之前 */skRallyEnd();for(const p of WORLD.players){skGain(p,2+(p.team===w?3:0));}
  const lp=WORLD.ball&&WORLD.ball.lastP;if(lp&&lp.team===w&&(WORLD.ball.atk||WORLD.ball.blockTouch||WORLD.ball.tip))skGain(lp,5);}
// 每次碰球：好球 +4，完美 +6；扣球再 +2
export function skTouch(p,act,q){skGain(p,(q>.82?6:q>.5?4:1.5)+(act==='spike'?2:0));}

export function init_sim_skills_runtime(){kBind(skTake);}
