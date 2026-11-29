// 氣勢、手感、個性：讓同一個電腦球員每場、每個時段打得不一樣（2026-11-30，暫時版）
//   使用者：要更多讓玩法有趣的系統、AI 行為要更多元。原本電腦只有固定的打法風格，不看比分、不看自己打得順不順。
//   個性（PERS，每位電腦球員每場抽一種）：衝動／冷靜／愛現／不服輸，影響敢不敢冒險、攔網多積極、多想要球
//   手感（p.hot −3～3）：得分（扣球、發球、攔網）+1、失誤或被攔死 −1.5，沒事每分往 0 回 0.5；發燙（≥2）更敢打、舉球員多給他，縮手（≤−2）改打保守的
//   看比分：落後 3 分以上冒險、領先 3 分以上求穩；關鍵分（離獲勝 4 分以內）愛現的人要球
//   氣勢（WORLD.mom 每隊 0～100）：得分漲（連續得分漲更多，攔網和發球得分再加），失分掉；滿了「氣勢爆發」（WORLD.surge）：
//     全隊技能能量 ×1.5、碰球品質 +4%，直到丟掉 SURGE_LOSE 分為止。「喊暫停」會扣對方氣勢、打斷爆發
import { clamp, rnd } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { PERS, PERS_IDS } from '../../data/playstyles.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { winPts } from '../modes/match.js';
import { WORLD } from '../world.js';

export const SURGE_LOSE=2,MOM_WIN=12,MOM_STREAK=6,MOM_BIG=8,MOM_LOSE=12,MOM_AFTER=40;
const RISK={power:1,line:1,cut:1,tool:1,short:.5},SAFE={deep:1,seam:1,roll:1,tip:.6};
const good=p=>{const m=p.ms||{};return(m.kill|0)+(m.ace|0)+(m.blk|0);},bad=p=>{const m=p.ms||{};return(m.atkE|0)+(m.srvE|0)+(m.err|0)+(m.blkd|0);};
// 開賽：每位電腦球員抽個性，手感和氣勢歸零
export function initMood(){for(const p of WORLD.players){p.hot=0;p.msG=0;p.msB=0;p.pers=p.human?'':PERS_IDS[Math.floor(rnd()*PERS_IDS.length)];}WORLD.mom=[0,0];WORLD.surge=[0,0];WORLD.streak=[0,0];}
const persOf=p=>PERS[p&&p.pers]||{};
const behind=p=>WORLD.score[1-p.team]-WORLD.score[p.team];
export const clutch=()=>Math.max(WORLD.score[0],WORLD.score[1])>=winPts()-4;
// 這個人現在多想冒險（−.5～.6）
export function risk(p){const P=persOf(p),d=behind(p),h=p.hot||0;let r=P.risk||0;if(d>=3)r+=.2;else if(d<=-3)r-=.15;if(h>=2)r+=.2;else if(h<=-2)r-=.3;if(P.clutch&&clutch())r+=.2;if(WORLD.surge&&WORLD.surge[p.team]>0)r+=.1;return clamp(r,-.5,.6);}
// 各球路的倍率：冒險的球路（重扣、直線、小斜線、打手）和保守的球路（長球、中間、長吊、吊球）一增一減
export const shotMul=(p,k)=>{const r=risk(p);return RISK[k]?1+r*RISK[k]:SAFE[k]?Math.max(.4,1-r*SAFE[k]*.8):1;};
export const jsrvMul=p=>clamp(1+risk(p)*1.5,.4,2);
export const blkMul=p=>{const P=persOf(p);return(P.blk||1)*(P.grit&&behind(p)>=3?1.1:1);};
// 舉球員多想把球給他
export const wantMul=p=>{const P=persOf(p),h=p.hot||0;return(P.want||1)*(h>=2?1.5:h<=-2?.6:1)*(P.clutch&&clutch()?1.5:1)*(P.grit&&behind(p)>=3?1.25:1);};
// 一分結束（w 得分）：更新每個人的手感和兩隊的氣勢
export function moodPoint(w){if(!WORLD.mom||MATCH.mode==='train')return;let big=false;
  for(const p of WORLD.players){const m=p.ms||{},g=good(p),b=bad(p),ba=(m.blk|0)+(m.ace|0),dg=g-(p.msG|0),db=b-(p.msB|0),was=p.hot||0;
    if(p.team===w&&ba>(p.msBA|0))big=true;p.msG=g;p.msB=b;p.msBA=ba;
    let h=was+dg-db*1.5;if(!dg&&!db)h-=Math.sign(h)*Math.min(.5,Math.abs(h));p.hot=clamp(h,-3,3);
    if(was<2&&p.hot>=2)say(`${p.ch.name} 手感發燙！`,'#ff9a3c');}
  const l=1-w,S=WORLD.streak;S[w]++;S[l]=0;
  // 爆發中的隊伍：得分不再漲；失分扣一次，扣完爆發結束、氣勢掉回 MOM_AFTER
  if(WORLD.surge[l]>0){if(--WORLD.surge[l]<=0)WORLD.mom[l]=MOM_AFTER;}else WORLD.mom[l]=clamp(WORLD.mom[l]-MOM_LOSE,0,100);
  if(WORLD.surge[w]<=0){WORLD.mom[w]=clamp(WORLD.mom[w]+MOM_WIN+MOM_STREAK*Math.min(3,S[w]-1)+(big?MOM_BIG:0),0,100);
    if(WORLD.mom[w]>=100){WORLD.surge[w]=SURGE_LOSE;say(`${COL[w].name}氣勢爆發！技能能量加快、每一下都更穩`,'#ffd23f',true);}}}
