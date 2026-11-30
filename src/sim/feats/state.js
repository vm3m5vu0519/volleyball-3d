// 場上解鎖・狀態：每位球員這一場的計數（p.ft.c）、已經解鎖還沒用的（p.ft.has）、被掛上的記號（p.lock 鎖死、p.seen 看穿）
//   只管「什麼時候解鎖、什麼時候用掉」；解鎖之後怎麼影響球場計算在 effects.js。定義在 data/feats.js（同一個條件，不同位置拿到不同的東西）
//   對外：featInit（開賽）、featTouch（每次碰球）、featNote（記一次事件）、featHas／featUse、featPoint（每分結束）
import { COL } from '../../data/court.js';
import { FEATS, featNeed } from '../../data/feats.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { WORLD } from '../world.js';

// 碰球品質到這個數字才算「完美」（跟畫面上的 PERFECT 一樣）
export const FEAT_Q=.82;
// 鎖死、看穿最多維持幾分
export const LOCK_PTS=6;
// 掛在別人身上的記號（p[id]={by,n}）
export const MARKS=FEATS.filter(f=>f.mark).map(f=>f.id);

export function featInit(){for(const p of WORLD.players){p.ft={c:{},has:{}};for(const m of MARKS)p[m]=null;}}
export const featHas=(p,id)=>!!(p&&p.ft&&p.ft.has[id]);
export function featUse(p,id){if(!featHas(p,id))return false;p.ft.has[id]=0;return true;}
// 記一次事件。只算這個位置拿得到的項目；已經解鎖還沒用的時候不再累積；用掉之後從 0 重新算。arg：攔網時是被攔到的攻手
export function featNote(p,ev,arg){if(!p||!p.ft||MATCH.mode==='train')return;
  for(const F of FEATS){const need=featNeed(F,p.role);if(F.ev!==ev||!need||p.ft.has[F.id])continue;const n=(p.ft.c[F.id]|0)+1;if(n<need){p.ft.c[F.id]=n;continue;}p.ft.c[F.id]=0;
    if(F.mark){if(!arg||arg.team===p.team){p.ft.c[F.id]=need-1;continue;}for(const m of MARKS)arg[m]=null;arg[F.id]={by:p.id,n:LOCK_PTS};say(`${p.ch.name} ${F.name} ${arg.ch.name}！`,F.col,true);continue;} // 鎖死、看穿：解鎖當下就掛在剛被攔到的人身上
    p.ft.has[F.id]=1;if(F.id==='sky'&&p.human)p.srvType='sky';
    say(`${COL[p.team].name} ${p.ch.name} 解鎖「${F.name}」`,F.col,true);}}
// 每次碰球（sim/actions/pass.js 的 touch）：第一下接發球或接扣球接得完美＝完美一傳；舉球舉得完美＝完美舉球
export function featTouch(p,act,q,first){if(q<FEAT_Q)return;if(act==='pass'&&first)featNote(p,'pass');else if(act==='set')featNote(p,'set');}
// 每分結束：記號倒數
export function featPoint(){for(const p of WORLD.players)for(const m of MARKS)if(p[m]&&--p[m].n<=0)p[m]=null;}
