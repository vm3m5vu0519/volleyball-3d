// 氣勢、手感、個性：讓同一個電腦球員每場、每個時段打得不一樣（2026-11-30，暫時版）
//   使用者：要更多讓玩法有趣的系統、AI 行為要更多元。原本電腦只有固定的打法風格，不看比分、不看自己打得順不順。
//   個性（PERS，每位電腦球員每場抽一種）：衝動／冷靜／愛現／不服輸，影響敢不敢冒險、攔網多積極、多想要球
//   手感（p.hot −3～3）：得分（扣球、發球、攔網）+1、失誤或被攔死 −1.5，沒事每分往 0 回 0.5；發燙（≥2）更敢打、舉球員多給他，縮手（≤−2）改打保守的
//   看比分：落後 3 分以上冒險、領先 3 分以上求穩；關鍵分（離獲勝 4 分以內）愛現的人要球
//   氣勢（WORLD.mom 每隊 0～100）：得分漲（連續得分漲更多，攔網和發球得分再加），失分掉；滿了「氣勢爆發」（WORLD.surge）：
//     全隊技能能量 ×1.5、碰球品質 +4%、扣球球速 ×SURGE_SPK 和攻擊力 +3（包含玩家，橘色尾跡，畫面邊緣發光），直到丟掉 SURGE_LOSE 分為止。「喊暫停」會扣對方氣勢、打斷爆發
import { clamp, rnd } from '../../core/math.js';
import { RAGE } from '../../data/balance.js';
import { COL } from '../../data/court.js';
import { PERS, PERS_IDS } from '../../data/playstyles.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { winPts } from '../modes/match.js';
import { WORLD } from '../world.js';
import { SP_IDS } from '../../data/spec.js';
import { SP_JUMP } from '../../model/mechanics.js';

export const SURGE_SPK=1.12,ZONE_BREAK=30,SURGE_LOSE=2,MOM_WIN=12,MOM_STREAK=6,MOM_BIG=8,MOM_LOSE=12,MOM_AFTER=40;
const RISK={power:1,line:1,cut:1,tool:1,short:.5},SAFE={deep:1,seam:1,roll:1,tip:.6};
const good=p=>{const m=p.ms||{};return(m.kill|0)+(m.ace|0)+(m.blk|0);},bad=p=>{const m=p.ms||{};return(m.atkE|0)+(m.srvE|0)+(m.err|0)+(m.blkd|0);};
// 覺醒（偶發事件，只有電腦球員，兩隊都會）：一分打完後有小機率，某位電腦球員下一球「覺醒」——
//   每個細項都當作多 ZONE_SP 點能力（彈跳、攔網面積、接球範圍…全部），技能能量直接滿，舉球員優先把球給他；
//   他的扣球球速 ×1.25、一定撞得開攔網、對方防守晚 0.3 秒才反應、金色尾跡；發球品質拉滿；接球一定到位。持續 ZONE_N 球
//   機率：每隊每分 ZONE_P，落後 3 分以上、關鍵分各再加 ZONE_P；王牌和手感發燙的人比較容易；同一隊至少隔 ZONE_CD 分
export const ZONE_P=.04,ZONE_SP=3.5,ZONE_CD=6,ZONE_SK=100,ZONE_N=3;
//   破解：覺醒的那一隊只要丟一分，覺醒當場結束，破解的那一隊氣勢 +ZONE_BREAK（讓玩家有事可做：撐過去、把那一球防起來）
function zoneEnd(w){for(const p of WORLD.players){if(!p.zone)continue;const brk=p.team!==w;if(!brk&&--p.zone.n>0)continue;p.sp=p.zone.sp;p.jumpH-=ZONE_SP*SP_JUMP;p.zone=null;
    if(brk){if(WORLD.surge[w]<=0)WORLD.mom[w]=clamp(WORLD.mom[w]+ZONE_BREAK,0,99);say(`${COL[w].name}破解了 ${p.ch.name} 的覺醒！氣勢大漲`,'#5cff8a',true);}else say(`${p.ch.name} 的覺醒結束了`,'#a9b6cb');}}
function zoneRoll(w){zoneEnd(w);const cd=WORLD.zoneCd||(WORLD.zoneCd=[0,0]);
  for(const t of [0,1]){if(cd[t]>0){cd[t]--;continue;}const d=WORLD.score[1-t]-WORLD.score[t];if(rnd()>ZONE_P*(1+(d>=3?1:0)+(clutch()?1:0)))continue;
    const C=WORLD.players.filter(p=>p.team===t&&!p.human&&!p.zone);if(!C.length)continue;const w=C.map(p=>(p.ace?3:1)*((p.hot||0)>=2?2:1));let r=rnd()*w.reduce((a,b)=>a+b,0),p=C[0];for(let i=0;i<C.length;i++){r-=w[i];if(r<=0){p=C[i];break;}}
    const sp=p.sp||{},up={};for(const k of SP_IDS)up[k]=(sp[k]||0)+ZONE_SP;p.zone={sp:p.sp,n:ZONE_N,jh:ZONE_SP*SP_JUMP};p.sp=up;p.jumpH+=ZONE_SP*SP_JUMP;p.sk=Math.max(p.sk||0,ZONE_SK);cd[t]=ZONE_CD+ZONE_N;
    say(`${COL[t].name} ${p.ch.name} 覺醒了！接下來 ${ZONE_N} 球他什麼都做得到`,'#ffd23f',true);}}
// 開賽：每位電腦球員抽個性，手感和氣勢歸零
export function initMood(){for(const p of WORLD.players){p.hot=0;p.msG=0;p.msB=0;p.pers=p.human?'':PERS_IDS[Math.floor(rnd()*PERS_IDS.length)];}WORLD.mom=[0,0];WORLD.surge=[0,0];WORLD.streak=[0,0];WORLD.zoneCd=[2,2];}
const persOf=p=>PERS[p&&p.pers]||{};
const behind=p=>WORLD.score[1-p.team]-WORLD.score[p.team];
export const clutch=()=>Math.max(WORLD.score[0],WORLD.score[1])>=winPts()-4;
// 這個人現在多想冒險（−.5～.6）
export function risk(p){const P=persOf(p),d=behind(p),h=p.hot||0;let r=P.risk||0;if(d>=3)r+=.2;else if(d<=-3)r-=.15;if(h>=2)r+=.2;else if(h<=-2)r-=.3;if(P.clutch&&clutch())r+=.2;if(WORLD.surge&&WORLD.surge[p.team]>0)r+=.1;return clamp(r,-.5,.6);}
// 各球路的倍率：冒險的球路（重扣、直線、小斜線、打手）和保守的球路（長球、中間、長吊、吊球）一增一減
const raging=p=>!!(WORLD.rage&&WORLD.rage[p.team]>0);   // 背水一戰中：換打法
export const shotMul=(p,k)=>{const r=risk(p);return(raging(p)?RAGE.shot[k]??1:1)*(RISK[k]?1+r*RISK[k]:SAFE[k]?Math.max(.4,1-r*SAFE[k]*.8):1);};
export const jsrvMul=p=>clamp(1+risk(p)*1.5,.4,2)*(raging(p)?RAGE.jsrv:1);
export const blkMul=p=>{const P=persOf(p);return(P.blk||1)*(P.grit&&behind(p)>=3?1.1:1);};
// 舉球員多想把球給他
export const wantMul=p=>{const P=persOf(p),h=p.hot||0;return(p.zone?8:1)*(P.want||1)*(h>=2?1.5:h<=-2?.6:1)*(P.clutch&&clutch()?1.5:1)*(P.grit&&behind(p)>=3?1.25:1);};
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
    if(WORLD.mom[w]>=100){WORLD.surge[w]=SURGE_LOSE;say(`${COL[w].name}氣勢爆發！技能能量加快、每一下都更穩`,'#ffd23f',true);}}
  zoneRoll(w);}
