// 比賽表現統計、賽後經驗值結算
import { pfGains, profCards, profCur, profGain, profMates, profSp } from '../../model/profile.js';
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
// 熟練度：比賽中做了什麼動作就累積分數（p.pfx，跟著快照同步，連線時每個人自己結算自己的）；賽後 model/profile.js 的 pfGains 換算
//   所有模式都記（訓練也算）；只記到小數一位，避免快照一直送
export function pfx(p,k,n){if(!p||!n)return;const o=p.pfx||(p.pfx={});o[k]=Math.round(((o[k]||0)+n)*10)/10;}
// 跑動：累積距離，每 10 公尺算一次
export function pfRun(p,d){p.pfRunD=(p.pfRunD||0)+d;if(p.pfRunD>=10){p.pfRunD-=10;pfx(p,'spd',1);}}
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
// 比賽（或訓練）結束：自己操控的球員結算熟練度，存進目前的角色檔案；回傳 {name, gain:{k:{xp,from,to}}}（顯示在結束畫面）
//   連線時每個人在自己的瀏覽器結算自己的球員（p.pfx、p.ms 都跟著快照同步過來）
export function settleProf(win){const h=WORLD.human,pf=profCur();if(!h||!pf||WORLD.profDone)return null;WORLD.profDone=true;
  const solo=!(MATCH.mode==='net'||MATCH.mode==='train'||MATCH.noProf);
  return{name:pf.name,sp:MATCH.mode==='train'||MATCH.noProf?0:profSp(pf,win,solo?WORLD.players.filter(p=>p.team===WORLD.ME&&p!==h).map(p=>p.role):[]),gain:profGain(pf,pfGains(h.pfx,h.ms,win)),cards:h.pfLo?profCards(pf,h.pfLo,h.skN):[],
    mates:MATCH.mode==='net'||MATCH.mode==='train'||MATCH.noProf?[]:profMates(pf,WORLD.players.filter(p=>p.team===WORLD.ME&&p!==h).map(p=>({r:p.role,ms:p.ms})),win)};}
