// 場上解鎖・效果：解鎖的東西對球場計算的影響全部在這裡（數字都在最上面），其他模組只在固定的幾個點呼叫這裡的函式：
//   發球  actions/serve.js    skyKind（能不能發天花板）、SKY_APEX（弧頂高度）
//   接球  actions/pass.js     featRecv（接球品質加減：天花板發球、破牆、看穿、鐵壁）、skyMiss（電腦漏接的機率）、pressSet（壓迫：舉球品質）
//   舉球  actions/set.js      linkSet（舉球員把超快攻連動用在這一球）
//   扣球  actions/attack.js   featSpike（球速、攻擊力、對方反應時間、尾跡顏色）、lockDodge（被掛記號的電腦改吊球）、featTip（吊球：解開記號、二次進攻）
//   攔網  duel/attackBlock.js featBlock（攔網強度加減：超快攻、破牆）
//   電腦  ai/brain.js         brkSkip（對方有破牆時少跳攔網）、dumpWant（舉球員有二次進攻時比較想吊）
//   每一項都有剋它的條件，寫在各自的函式裡
import { clamp, rnd } from '../../core/math.js';
import { FEAT } from '../../data/feats.js';
import { pop, say } from '../feedback.js';
import { hasT } from '../traits.js';
import { WORLD, team } from '../world.js';
import { MARKS, featHas, featSetTo, featUse } from './state.js';

const st=(p,k)=>(p.st&&p.st[k])||5,sp=(p,k)=>(p.sp&&p.sp[k])||0;
// 這一球是不是剛剛那一下（扣球那一刻記的時間，兩秒內有效）
const live=k=>!!WORLD.ball[k]&&WORLD.time-WORLD.ball[k]<2;

// ---- 天花板發球 ----
export const SKY_APEX=9.3;   // 弧頂高度（公尺；體育館天花板 11，球碰到 10.1 會彈回來）
export const SKY_PEN=.32;    // 接球品質最多扣多少
export const SKY_MISS=.14;   // 電腦直接漏接的機率最多加多少
// 剋它：接球能力和「一傳」專精。回傳 0～.9＝抵銷掉幾成（接球 10＝六成；一傳專精每「等同 1 點能力」再多一成半）
export const skyGuard=p=>clamp((st(p,'rcv')-5)/5*.6+sp(p,'pass')*.15,0,.9);
const skyBall=()=>WORLD.ball.serve&&WORLD.ball.srvKind==='sky';
// 解鎖的發球：手上有才發得出來（發出去就用掉），沒有就退回一般的（天花板→飄球、旋球跳發→跳發）
export const skyKind=(p,kind)=>FEAT[kind]&&FEAT[kind].srv&&!featUse(p,kind)?FEAT[kind].base:kind;
export const SPIN_PEN=.2;    // 右旋／左旋／下墜跳發：接球品質最多扣多少（跟天花板一樣，接球能力高的人影響小）
const spinBall=()=>WORLD.ball.serve&&!!WORLD.ball.srvFx;
export const skyMiss=p=>skyBall()?SKY_MISS*(1-skyGuard(p)):0;

// ---- 超快攻連動（舉球員） ----
export const LINK_SPD=1.1;    // 扣球球速倍率
export const LINK_BLK=3;      // 攔網強度扣多少（攔網強度大約 0～12）
export const LINK_READ=1;     // 被讀到時只扣這麼多
export const LINK_REACT=.1;   // 對方防守晚幾秒反應
// 舉球員舉給別人的那一刻用掉
export function linkSet(setter,h){featSetTo(setter,h);if(!h||h===setter||!featUse(setter,'link'))return;WORLD.ball.link=h;say(`${setter.ch.name} → ${h.ch.name}　${FEAT.link.name}！`,FEAT.link.col,true);}
// 剋它：攔網判讀（專精「攔網判讀」、特質「讀心」、攔網能力 9 以上）
const reads=b=>sp(b,'read')>=1||hasT(b,'reader')||st(b,'blk')>=9;

// ---- 二次進攻（舉球員） ----
export const DUMP_REACT=.3;   // 對方防守晚幾秒反應
export const DUMP_READ=.08;   // 被讀到時只晚這麼多
// 電腦舉球員手上有二次進攻：比較想吊
export const dumpWant=p=>featHas(p,'dump')&&rnd()<.7;

// ---- 鎖死、看穿（掛在被攔到的攻手身上） ----
export const LOCK_SPD=.88;    // 被鎖的人扣球球速倍率
export const LOCK_POW=5;      // 攻擊力扣多少
export const LOCK_DODGE=.5;   // 被掛記號的電腦攻手有多少機率改吊球
export const SEEN_DIG=.2;     // 接被看穿的人的扣球，品質加多少（而且不用反應時間）
export const lockDodge=p=>MARKS.some(m=>p[m])&&rnd()<LOCK_DODGE;

// ---- 破牆 ----
export const BRK_BLK=5;       // 攔網強度扣多少
export const BRK_DIG=.2;      // 剋它：沒被攔網碰到的破牆球，接球品質加這麼多
export const BRK_SKIP=.45;    // 電腦攔網手看到對方有破牆，起跳機率乘這個數字（留在地上防守）
export const brkSkip=h=>featHas(h,'brk')?BRK_SKIP:1;

// ---- 死角 ----
export const EDGE_SPD=1.06;   // 球速倍率
export const EDGE_REACT=.2;   // 對方防守晚幾秒反應
// 剋它：對方隊上接球最好的人（接球 7 以下沒用，10＝完全不晚；「防重扣」專精每點再抵三分之一）
export const edgeGuard=t=>clamp(Math.max(0,...team(t).map(p=>(st(p,'rcv')-7)/3+sp(p,'dig')*.34)),0,1);

// ---- 火力全開 ----
export const FIRE_SPD=1.08;   // 球速倍率
export const FIRE_POW=3;      // 攻擊力加多少
export const FIRE_DBL=1.02;   // 剋它：面前有兩個人攔網時球速只剩這個倍率，攻擊力不加
const blockers=p=>team(1-p.team).filter(b=>b.stun<=0&&b.y>.05&&Math.abs(b.x)<1.3&&Math.abs(b.z-WORLD.ball.z)<1.5).length;

// ---- 鐵壁（兩次） ----
export const IRON_Q=.22;      // 接球品質加多少。剋它：吊球（沒有加成，也不消耗）

// ---- 壓迫 ----
export const PRESS_PEN=.28;   // 對方舉球品質最多扣多少
// 剋它：舉球能力和「舉球精準」專精
export const pressGuard=p=>clamp((st(p,'set')-5)/5*.6+sp(p,'acc')*.15,0,.9);
// 對方舉球那一刻用掉（電腦和玩家都一樣，自動發動）
export function pressSet(setter){const m=team(1-setter.team).find(p=>featHas(p,'press'));if(!m)return 0;featUse(m,'press');const g=pressGuard(setter);
  pop(setter,g>.5?'頂住壓迫':'被壓迫',FEAT.press.col);say(`${m.ch.name} 的壓迫讓 ${setter.ch.name} ${g>.5?'沒受什麼影響':'舉歪了'}`,FEAT.press.col);return -PRESS_PEN*(1-g);}

// ---- 針對同一個對手的記號（掛在防守的人身上，只對解鎖的那個人打過來的球有效，用一次就沒了）----
export const GRUDGE_Q=.38;    // 彈開：接那個人的扣球，品質扣多少
export const HUNT_Q=.3;       // 盯上：接那個人的發球，品質扣多少
export const TOOL_BLK=6;      // 破手：攔那個人的扣球，攔網強度扣多少
const from=(m,q)=>m&&q&&m.by===q.id;
// 接球品質加減（第一下接對方打過來的球）：天花板發球扣、沒被攔到的破牆球加、被看穿的扣球加
export function featRecv(p,fresh){if(!fresh)return 0;const B=WORLD.ball;let d=0;
  if(skyBall())d-=SKY_PEN*(1-skyGuard(p));
  if(spinBall()){d-=SPIN_PEN*(1-skyGuard(p));pop(p,FEAT[B.srvFx].name,FEAT[B.srvFx].col);}
  if(B.atk&&!B.tip&&from(p.grudge,B.attacker)){p.grudge=null;d-=GRUDGE_Q;pop(p,'彈開！',FEAT.grudge.col);say(`${B.attacker.ch.name} 的球把 ${p.ch.name} 的手彈開了（接球 −${Math.round(GRUDGE_Q*100)}%）`,FEAT.grudge.col,true);}
  if(B.serve&&p.hunt&&B.lastP&&B.lastP.team!==p.team){ /* 盯上：對方隊任何人的發球都算（以前只算掛的那個人，4 人制他幾乎不會再發到） */p.hunt=null;d-=HUNT_Q;pop(p,'被盯上',FEAT.hunt.col);say(`${B.lastP.ch.name} 的發球又找上 ${p.ch.name}（接球 −${Math.round(HUNT_Q*100)}%）`,FEAT.hunt.col,true);}
  if(B.atk&&!B.blockTouch&&live('brkT'))d+=BRK_DIG;
  if(B.atk&&live('seenT'))d+=SEEN_DIG;
  if(!B.tip&&(B.atk||B.serve)&&featUse(p,'iron')){d+=IRON_Q;pop(p,'鐵壁',FEAT.iron.col);}
  return d;}

// 攔網強度加減：超快攻（讀得到的人只扣一點）、破牆
export function featBlock(b){let d=0;
  if(from(b.tool,WORLD.ball.attacker)){b.tool=null;d-=TOOL_BLK;pop(b,'手型被看破',FEAT.tool.col);say(`${WORLD.ball.attacker.ch.name} 看破了 ${b.ch.name} 的手型（攔網 −${TOOL_BLK}）`,FEAT.tool.col,true);}
  if(live('linkT')){if(reads(b)){pop(b,'讀到了！',FEAT.link.col);d-=LINK_READ;}else d-=LINK_BLK;}
  if(live('brkT')){d-=BRK_BLK;pop(b,'被撞開！',FEAT.brk.col);}
  return d;}

// 扣球那一刻：回傳球速倍率 spd、攻擊力加減 pow、對方反應時間加幾秒 react（−1＝完全不用反應）、尾跡顏色 col
//   順便在球上記下這一球帶了什麼（linkT／brkT／seenT，攔網和接球看這個）
export function featSpike(p){const B=WORLD.ball,o={spd:1,pow:0,react:0,col:null},U=[];B.linkT=B.brkT=B.seenT=0;
  if(B.link===p){o.spd*=LINK_SPD;o.react+=LINK_REACT;o.col=FEAT.link.col;B.linkT=WORLD.time;}B.link=null;
  if(featUse(p,'brk')){B.brkT=WORLD.time;o.col=FEAT.brk.col;pop(p,'破牆！',FEAT.brk.col);U.push(`破牆（攔網 −${BRK_BLK}）`);}
  if(featUse(p,'edge')){const g=edgeGuard(1-p.team);o.spd*=EDGE_SPD;o.react+=EDGE_REACT*(1-g);o.col=FEAT.edge.col;pop(p,'死角！',FEAT.edge.col);if(g>=.8)say('對方防守沒有被騙到',FEAT.edge.col);U.push(`死角（對方晚 ${(EDGE_REACT*(1-g)).toFixed(2)} 秒）`);}
  if(featUse(p,'fire')){const dbl=blockers(p)>=2;o.spd*=dbl?FIRE_DBL:FIRE_SPD;if(!dbl)o.pow+=FIRE_POW;o.col=FEAT.fire.col;pop(p,dbl?'火力被兩人擋住':'火力全開！',FEAT.fire.col);U.push(dbl?'火力全開（被雙人攔網擋掉大半）':`火力全開（攻擊力 +${FIRE_POW}）`);}
  if(p.lock){p.lock=null;o.spd*=LOCK_SPD;o.pow-=LOCK_POW;pop(p,'被鎖死',FEAT.lock.col);}
  if(p.seen){p.seen=null;B.seenT=WORLD.time;o.react=-1;pop(p,'被看穿',FEAT.seen.col);}
  // 這一球到底多了什麼，講出來（使用者：「看不出來覺醒後的大絕起到甚麼作用」）
  if(U.length&&(p.human||WORLD.human&&p.team!==WORLD.human.team))say(`${p.human?'這一球':p.ch.name+' 這一球'}：球速 +${Math.round((o.spd-1)*100)}%　${U.join('　')}`,o.col||'#ffd23f',true);
  return o;}

// 吊球那一刻：解開身上的記號（剋鎖死、看穿）；手上有二次進攻就用掉，對方晚一拍（前排有人讀得到就幾乎不晚）
export function featTip(p){const B=WORLD.ball;B.link=null;B.linkT=B.brkT=B.seenT=0;
  for(const m of MARKS)if(p[m]){p[m]=null;say(`${p.ch.name} 用吊球解開了${FEAT[m].name}`,'#5cff8a');}
  if(featUse(p,'dump')){const rd=team(1-p.team).some(b=>Math.abs(b.x)<3&&reads(b));B.reactT=WORLD.time+(rd?DUMP_READ:DUMP_REACT);B.trailC=FEAT.dump.col;pop(p,'二次進攻！',FEAT.dump.col);if(rd)say('二次進攻被讀到了',FEAT.dump.col);}}
