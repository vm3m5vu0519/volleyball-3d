// 場上解鎖・效果：解鎖的東西對球場計算的影響全部在這裡（數字都在最上面），其他模組只在固定的幾個點呼叫這裡的函式：
//   發球  actions/serve.js   skyKind（能不能發天花板）、SKY_APEX（弧頂高度）
//   接球  actions/pass.js    skyRecv（接天花板發球扣多少品質）、skyMiss（電腦漏接的機率）
//   舉球  actions/set.js     linkSet（舉球員把超快攻連動用在這一球）
//   扣球  actions/attack.js  featSpike（超快攻、被鎖死對球速和攻擊力的影響）、lockDodge（被鎖的電腦改吊球）、lockTip（吊球解開鎖死）
//   攔網  duel/attackBlock.js linkBlock（攔超快攻時攔網強度扣多少）
//   每一項都有剋它的條件，寫在各自的函式裡
import { clamp, rnd } from '../../core/math.js';
import { FEAT } from '../../data/feats.js';
import { pop, say } from '../feedback.js';
import { hasT } from '../traits.js';
import { WORLD } from '../world.js';
import { featUse } from './state.js';

// ---- 天花板發球 ----
export const SKY_APEX=9.3;   // 弧頂高度（公尺；體育館天花板 11，球碰到 10.1 會彈回來）
export const SKY_PEN=.32;    // 接球品質最多扣多少
export const SKY_MISS=.14;   // 電腦直接漏接的機率最多加多少
// 剋它：接球能力和「一傳」專精。回傳 0～.9＝抵銷掉幾成（接球 10＝六成；一傳專精每「等同 1 點能力」再多一成半）
export const skyGuard=p=>clamp(((p.st&&p.st.rcv||5)-5)/5*.6+((p.sp&&p.sp.pass)||0)*.15,0,.9);
const skyBall=()=>WORLD.ball.serve&&WORLD.ball.srvKind==='sky';
export const skyKind=(p,kind)=>kind==='sky'&&!featUse(p,'sky')?'stand':kind;
export const skyRecv=(p,fresh)=>fresh&&skyBall()?-SKY_PEN*(1-skyGuard(p)):0;
export const skyMiss=p=>skyBall()?SKY_MISS*(1-skyGuard(p)):0;

// ---- 超快攻連動 ----
export const LINK_SPD=1.1;    // 扣球球速倍率
export const LINK_BLK=3;      // 攔網強度扣多少（攔網強度大約 0～12）
export const LINK_READ=1;     // 被讀到時只扣這麼多
export const LINK_REACT=.1;  // 對方防守晚幾秒反應
// 舉球員舉給別人的那一刻用掉
export function linkSet(setter,h){if(!h||h===setter||!featUse(setter,'link'))return;WORLD.ball.link=h;say(`${setter.ch.name} → ${h.ch.name}　${FEAT.link.name}！`,FEAT.link.col,true);}
// 剋它：攔網判讀（專精「攔網判讀」、特質「讀心」、攔網能力 9 以上）
const reads=b=>((b.sp&&b.sp.read)||0)>=1||hasT(b,'reader')||(b.st&&b.st.blk||0)>=9;
export function linkBlock(b){if(!WORLD.ball.linkT||WORLD.time-WORLD.ball.linkT>2)return 0;if(reads(b)){pop(b,'讀到了！',FEAT.link.col);return -LINK_READ;}return -LINK_BLK;}

// ---- 鎖死 ----
export const LOCK_SPD=.88;    // 被鎖的人扣球球速倍率
export const LOCK_POW=5;      // 攻擊力扣多少
export const LOCK_DODGE=.5;   // 被鎖的電腦攻手有多少機率改吊球
export const lockDodge=p=>!!p.lock&&rnd()<LOCK_DODGE;
// 剋它：吊球
export function lockTip(p){if(!p.lock)return;p.lock=null;say(`${p.ch.name} 用吊球解開了鎖死`,'#5cff8a');}

// 扣球那一刻：回傳球速倍率 spd、攻擊力加減 pow；順便把這一球標成超快攻（攔網和防守看 WORLD.ball.linkT）
export function featSpike(p){const B=WORLD.ball,o={spd:1,pow:0,link:false};
  if(B.link===p){o.spd*=LINK_SPD;o.link=true;B.linkT=WORLD.time;}else B.linkT=0;B.link=null;
  if(p.lock){p.lock=null;o.spd*=LOCK_SPD;o.pow-=LOCK_POW;pop(p,'被鎖死',FEAT.lock.col);}
  return o;}
