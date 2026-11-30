// 場上解鎖・狀態：每位球員這一場的計數（p.ft.c）、已經解鎖還沒用的（p.ft.has）、被鎖死（p.lock）
//   只管「什麼時候解鎖、什麼時候用掉」；解鎖之後怎麼影響球場計算在 effects.js。定義在 data/feats.js
//   對外：featInit（開賽）、featTouch（每次碰球）、featNote（記一次事件）、featHas／featUse、featPoint（每分結束）
import { COL } from '../../data/court.js';
import { FEATS } from '../../data/feats.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { WORLD } from '../world.js';

// 碰球品質到這個數字才算「完美」（跟畫面上的 PERFECT 一樣）
export const FEAT_Q=.82;
// 鎖死最多維持幾分
export const LOCK_PTS=6;

export function featInit(){for(const p of WORLD.players){p.ft={c:{},has:{}};p.lock=null;}}
export const featHas=(p,id)=>!!(p&&p.ft&&p.ft.has[id]);
export function featUse(p,id){if(!featHas(p,id))return false;p.ft.has[id]=0;return true;}
// 記一次事件。已經解鎖還沒用的時候不再累積；用掉之後從 0 重新算。arg：攔網時是被攔到的攻手
export function featNote(p,ev,arg){if(!p||!p.ft||MATCH.mode==='train')return;
  for(const F of FEATS){if(F.ev!==ev||p.ft.has[F.id])continue;const n=(p.ft.c[F.id]|0)+1;if(n<F.need){p.ft.c[F.id]=n;continue;}p.ft.c[F.id]=0;
    if(F.id==='lock'){if(!arg||arg.team===p.team){p.ft.c[F.id]=F.need-1;continue;}arg.lock={by:p.id,n:LOCK_PTS};say(`${p.ch.name} 鎖死了 ${arg.ch.name}！他下一次扣球變慢變輕（改吊球可以解開）`,F.col,true);continue;} // 鎖死：解鎖當下就用在剛被攔到的人身上
    p.ft.has[F.id]=1;if(F.id==='sky'&&p.human)p.srvType='sky';
    say(`${COL[p.team].name} ${p.ch.name} 解鎖「${F.name}」`,F.col,true);}}
// 每次碰球（sim/actions/pass.js 的 touch）：第一下接發球或接扣球接得完美＝完美一傳；舉球舉得完美＝完美舉球
export function featTouch(p,act,q,first){if(q<FEAT_Q)return;if(act==='pass'&&first)featNote(p,'pass');else if(act==='set')featNote(p,'set');}
// 每分結束：鎖死倒數
export function featPoint(){for(const p of WORLD.players)if(p.lock&&--p.lock.n<=0)p.lock=null;}
