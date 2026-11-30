// 場上解鎖・狀態：開賽時每個人從自己那種球員的弱／中／強三個池子各抽一個（p.ft.list），之後計數、解鎖、用掉；被掛上的記號（p.lock 鎖死、p.seen 看穿）
//   p.ft.list 每一筆：tier 哪個池子、ev 條件、need 要幾次、id 解鎖什麼、n 現在幾次、done 這一場達成過幾次
//   只管「抽到什麼條件、什麼時候算一次、什麼時候解鎖和用掉」；解鎖之後怎麼影響球場計算在 effects.js。定義在 data/feats.js
//   對外：featInit（開賽）、featTouch（每次碰球）、featSnap（對方碰球前記下這一球）、featWin（扣球／發球／攔網得分）、featNote（記一次事件）、featHas／featUse、featPoint（每分結束）、featSet（測試用：指定條件）
import { rnd } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { FEAT, FEATS, FEAT_AWAKE, FEAT_POOL, featType } from '../../data/feats.js';
import { isQ } from '../../data/sets.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { WORLD, team } from '../world.js';

// 碰球品質到這個數字才算「完美」（跟畫面上的 PERFECT 一樣）
export const FEAT_Q=.82;
export const RECV_Q=.6;   // 接發球到位
export const DIG_Q=.5;    // 接起扣球
export const SRVP_Q=.4;   // 對方接發球低於這個數字＝發球破壞一傳
export const LATE_PT=20;  // 「20 分後拿分」：任一隊到這個分數之後
export const RUN_N=3;     // 球隊連得幾分算一次
// 鎖死、看穿最多維持幾分
export const LOCK_PTS=6;
// 掛在別人身上的記號（p[id]={by,n}）
export const MARKS=FEATS.filter(f=>f.mark).map(f=>f.id);

// 能量灌滿：加多少、最多存到多少（跟 sim/skills/runtime.js 的 SK_COST、SK_MAX 一樣；這裡不 import 它，免得兩個模組互相依賴）
export const CHARGE=100,CHARGE_MAX=300;
// 從這種球員的三個池子各抽一個（弱、中、強）：同一場不會抽到兩個一樣的條件
export function featDeal(p){const P=FEAT_POOL[featType(p)]||{},L=[];
  for(const tier of [1,2,3]){const left=(P[tier]||[]).filter(e=>!L.some(x=>x.ev===e[0]));if(!left.length)continue;const [ev,need,id]=left[Math.floor(rnd()*left.length)];L.push({ev,need,id,n:0,tier});}return L;}
export const featSet=(p,list)=>{p.ft={type:featType(p),list:list.map(([ev,need,id])=>({ev,need,id,n:0,tier:FEAT[id].t})),has:{}};};
export function featInit(){WORLD.ftRun={t:-1,n:0};for(const p of WORLD.players){p.ft={type:featType(p),list:featDeal(p),has:{}};for(const m of MARKS)p[m]=null;}}
export const featHas=(p,id)=>!!(p&&p.ft&&p.ft.has[id]);
export function featUse(p,id){if(!featHas(p,id))return false;p.ft.has[id]--;return true;}
// 大絕覺醒：這個人發動 id 這張主動技能時，是不是升級版（回傳 FEAT_AWAKE 的那一筆，不是就 null）
export const featAwake=(p,id)=>featHas(p,'awake')&&FEAT_AWAKE[id]||null;
// 發動升級版的那一刻：把多出來的解鎖直接放到手上（已經有的不會變少）
export function featAwakeGive(p,id){const A=featAwake(p,id);if(!A)return null;for(const k of A.give)p.ft.has[k]=Math.max(p.ft.has[k]|0,FEAT[k].uses||1);return A;}
// 記一次事件。只算這個人這一場抽到的條件；已經解鎖還沒用完的時候不再累積；用掉之後從 0 重新算。arg：攔網時是被攔到的攻手
export function featNote(p,ev,arg){if(!p||!p.ft||MATCH.mode==='train')return;
  for(const e of p.ft.list){if(e.ev!==ev||p.ft.has[e.id])continue;if(++e.n<e.need)continue;e.n=0;const F=FEAT[e.id];
    if(F.mark){if(!arg||arg.team===p.team){e.n=e.need-1;continue;}for(const m of MARKS)arg[m]=null;arg[F.id]={by:p.id,n:LOCK_PTS};e.done=(e.done|0)+1;say(`${p.ch.name} ${F.name} ${arg.ch.name}！`,F.col,true);continue;} // 鎖死、看穿：解鎖當下就掛在剛被攔到的人身上
    e.done=(e.done|0)+1;if(F.now){p.sk=Math.min(CHARGE_MAX,(p.sk||0)+CHARGE);say(`${COL[p.team].name} ${p.ch.name}「${F.name}」`,F.col,true);continue;}
    p.ft.has[F.id]=F.uses||1;if(F.id==='sky'&&p.human)p.srvType='sky';
    say(`${COL[p.team].name} ${p.ch.name} 解鎖「${F.name}」`,F.col,true);}}
// 每次碰球（sim/actions/pass.js 的 touch）。first＝第一下接對方打過來的球，srvP＝這球是誰發的（不是發球就是 null），atk＝接的是扣球
export function featTouch(p,act,q,first,srvP,atk){
  if(first&&srvP){if(q<SRVP_Q)featNote(srvP,'srvp');if(q>=RECV_Q)featNote(p,'recv');}
  if(first&&atk&&q>=DIG_Q)featNote(p,'dig');
  if(q<FEAT_Q)return;if(act==='pass'&&first)featNote(p,'pass');else if(act==='set')featNote(p,'set');}
// 拿分（rules/rally.js：扣球、發球直接落地；duel/attackBlock.js：攔網得分）。kind：kill／tipk（吊球直接落地）／ace／stuff；arg：攔網時是被攔到的攻手
// 對方第一下碰球之前，把這一球的樣子記下來（碰了之後球上的記號會被清掉；沒接起來時 featWin 要看）
export function featSnap(){const B=WORLD.ball;B.ftSnap={tip:B.tip,perfect:B.perfect,heavy:B.heavy,setInfo:B.setInfo,prevP:B.prevP};}
export function featWin(p,kind,arg,snap){if(!p||!p.ft)return;const B=snap||WORLD.ball,sc=WORLD.score,t=p.team;if(kind==='kill'&&B.tip)kind='tipk';featNote(p,kind,arg);
  if(Math.max(sc[0],sc[1])>=LATE_PT)featNote(p,'late');
  if(kind!=='kill')return;
  if(B.perfect)featNote(p,'perfk');if(B.heavy)featNote(p,'heavyk');if(B.setInfo&&isQ(B.setInfo.type))featNote(p,'quickk');
  if(sc[t]-1<sc[1-t])featNote(p,'behind'); // 這一分已經加上去了，所以要減回來看
  if(B.prevP&&B.prevP!==p&&B.prevP.team===t)featNote(B.prevP,'ast');}
// 每分結束（w＝贏的那一隊）：記號倒數、球隊連續得分
export function featPoint(w){for(const p of WORLD.players)for(const m of MARKS)if(p[m]&&--p[m].n<=0)p[m]=null;
  const R=WORLD.ftRun||(WORLD.ftRun={t:-1,n:0});if(R.t===w)R.n++;else{R.t=w;R.n=1;}if(R.n%RUN_N===0)for(const p of team(w))featNote(p,'run');}
