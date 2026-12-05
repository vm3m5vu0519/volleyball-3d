// 2026-12-05 新增的 10 張技能卡（暫時版）對球場計算的所有影響，集中在這一個檔
//   （docs/ARCHITECTURE.md §13：會改變球場計算的機制獨立成模組，不散在各個動作裡）。卡片定義和數字在 data/skilltree.js（TSK 最後 10 筆、NC）
//   其他模組只在固定的點各呼叫一個函式（都有註解標明「新卡」）：
//     actions/attack.js doSpike：ncSpikeTake（後排強襲、搏命重扣用掉）、ncSpike（球速、攻擊力、反應延後、落點偏差；含被動「連莊」）
//     duel/attackBlock.js blockResolve：ncBlockStr（還以顏色）、ncSoft／ncSoftVel（軟手攔網）
//     actions/pass.js touch：ncRecv（弱點偵察）、ncTouch（攻守轉換、越救越勇）
//     actions/set.js doSet：ncSetErr（修正舉球）
//     player/motion.js spd：ncRun（攻守轉換）
//     rules/rally.js setupServe：ncScout（弱點偵察的提示）
//     skills/runtime.js：skActivate → ncCheer（精神喊話）、ncTimeout（喊暫停把連莊歸零）；skPoint → ncPoint（每一分結算：連莊、還以顏色、攻守轉換收掉）
//   沒帶這些卡的球員：每個函式都回傳「不改變」的值（×1、+0、null、false），不抽亂數、不在球員或球身上寫新欄位
//     → 沒帶新卡時比賽和以前逐格相同（tests/node/new-cards.mjs 有驗證）。電腦不會帶這些卡（TSK 的 noAI），AI 也不會自己發動
//   只在帶了卡的球員身上才會出現的欄位：p.trans（這一球自己接了第一球）、p.stk（連莊層數）、p.venge（還以顏色生效中）
import { NC } from '../../data/skilltree.js';
import { ROLE } from '../../data/roles.js';
import { pr, skM } from '../../model/loadout.js';
import { say, sayTo } from '../feedback.js';
import { SK_MAX, skAdd, skTake } from './runtime.js';
import { WORLD, team, zm } from '../world.js';

// 卡片等級倍率（1 級 .85、3 級 1、5 級 1.15；roster.js 的 loTree 把它寫進 p.tree）
const ncLv=(p,id)=>pr(p,id)||1;

// ── 扣球 ──
// 用掉哪一張：已經用了舊的扣球技能（SK）就不疊。後排強襲只有在三公尺線後起跳才用掉，不然留著
export function ncSpikeTake(p,SK){if(SK||!p.skS)return null;
  if(p.skS.pipe&&Math.abs(p.jx??p.x)>=NC.pipeLine)return skTake(p,['pipe']);
  return p.skS.gamble?skTake(p,['gamble']):null;}
const NC_NONE={k:null,spd:1,pow:0,react:0,errK:1,err0:0};
// 這一下扣球的修正：spd 球速倍率、pow 攻擊力、react 對方晚幾秒起步、errK／err0 落點偏差（倍率、固定多偏幾公尺）
export function ncSpike(p,NS){const st=p.stk>0?p.stk*pr(p,'p_streak'):0;if(!NS&&!st)return NC_NONE;
  const m=NS?skM(p,NS)*ncLv(p,NS):0,pipe=NS==='pipe',gam=NS==='gamble';
  return{k:NS,spd:(pipe?1+NC.pipeSpd*m:gam?1+NC.gamSpd*m:1)*(1+NC.stkSpd*st),pow:(pipe?NC.pipePow*m:gam?NC.gamPow*m:0)+NC.stkPow*st,react:pipe?NC.pipeReact:0,errK:gam?NC.gamErrK:1,err0:gam?NC.gamErr:0};}

// ── 攔網 ──
export const ncBlockStr=b=>b.venge?NC.venge*pr(b,'b_venge'):0;
export const ncSoft=b=>!!(b.skS&&b.skS.softblk&&skTake(b,['softblk']));
// 軟手攔網：球往攻擊的方向（＝攔網這一隊的場內）慢慢過去、往上撐高；a＝球原本往哪邊飛（±1）
export const ncSoftVel=(a,vin)=>({vx:a*NC.softVx,vy:NC.softVy,vz:vin.z*.15});

// ── 接球 ──
// 對方接發球最弱的人（舉球員不接發球，不算）
export function ncWeak(t){let w=null;for(const q of team(t)){if(q.role==='set')continue;if(!w||q.st.rcv<w.st.rcv)w=q;}return w;}
// 弱點偵察：發球的人有帶、而且真的是最弱的那個人接 → 一傳品質再扣
export function ncRecv(p,srvP){const r=pr(srvP,'s_scout');if(!r||ncWeak(p.team)!==p)return 0;if(srvP.human)sayTo(srvP,'發到弱點了！','#ffd23f');return NC.scout*r;}
// 碰球之後：first＝這一下是接對方打過來的第一球（一傳）；dig＝接的是扣球
export function ncTouch(p,q,first,dig){if(!first)return;
  if(pr(p,'a_trans'))p.trans=1;
  if(dig&&q>NC.chargeQ){const r=pr(p,'d_charge');if(r){const n=Math.round(NC.charge*r);skAdd(p,n);if(p.human)sayTo(p,'越救越勇：技能能量 +'+n,'#3ee0a0');}}}
// 攻守轉換：跑速倍率
export const ncRun=p=>p.trans?1+NC.trans*pr(p,'a_trans'):1;

// ── 舉球 ──
export const ncSetErr=p=>{const r=pr(p,'s_fix');return r&&(WORLD.ball.passQ??.7)<=NC.fixQ?Math.max(.3,1-NC.fix*r):1;};

// ── 發球 ──
// 弱點偵察的提示：只告訴發球的那位玩家（畫面上方的訊息，不畫在球員頭上）
export function ncScout(s){if(!s||!s.human||!pr(s,'s_scout'))return;const w=ncWeak(1-s.team);if(!w)return;
  const z=(w.tz??w.z)*zm(s.team),side=z<-1?'左邊':z>1?'右邊':'中間';
  sayTo(s,`弱點偵察：對方接發球最弱的是 ${w.ch.name}（${ROLE[w.role].name}，在你的${side}）`,'#ffd23f');}

// ── 馬上生效、每一分結算 ──
// 精神喊話：隊友每人加能量（自己不加）
export function ncCheer(p){const n=Math.round(NC.cheer*skM(p,'cheer')*ncLv(p,'cheer'));for(const q of team(p.team))if(q!==p)q.sk=Math.min(SK_MAX,(q.sk||0)+n);
  say(`${p.ch.name} 精神喊話：隊友技能能量 +${n}！`,'#ffb86b',true);}
// 喊暫停：對方的連莊歸零（t＝喊暫停的那一隊）
export function ncTimeout(t){for(const q of WORLD.players)if(q.team!==t&&q.stk)q.stk=0;}
// 每一分結束（w＝得分的隊）：攻守轉換、還以顏色收掉；連莊加一層或歸零；這一分是扣球得分 → 失分那一隊帶「還以顏色」的人下一球生效
//   「扣球得分」跟賽後數據同一個算法：直接落地，或對方第一下碰到但沒接起來
export function ncPoint(w){const B=WORLD.ball,ph=B&&B.prevHit,
    kill=!!B&&(B.lastTeam===w&&!B.blockTouch&&!!B.atk&&!!B.attacker||B.lastTeam!==w&&B.touches===1&&!!ph&&!!ph.p&&ph.p.team===w&&ph.k==='kill'&&B.hitK!=='atk'&&B.hitK!=='srv');
  for(const p of WORLD.players){if(p.trans)p.trans=0;if(p.venge)p.venge=0;
    if(pr(p,'p_streak')){const was=p.stk|0;p.stk=p.team===w?Math.min(NC.stkMax,was+1):0;if(p.human&&p.stk!==was)sayTo(p,p.stk?'連莊 ×'+p.stk+'：扣球更快更重':'連莊中斷','#ff9a3c');}
    if(kill&&p.team!==w&&pr(p,'b_venge')){p.venge=1;if(p.human)sayTo(p,'還以顏色：下一球你的攔網更有力','#7af0c0');}}}
