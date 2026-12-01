// 場上解鎖・狀態：開賽時每個人從自己那種球員的弱／中／強三個池子各抽一個（p.ft.list），之後計數、解鎖、用掉；被掛上的記號（p.lock 鎖死、p.seen 看穿）
//   p.ft.list 每一筆：tier 哪個池子、ev 條件、need 要幾次、id 解鎖什麼、n 現在幾次、done 這一場達成過幾次
//   只管「抽到什麼條件、什麼時候算一次、什麼時候解鎖和用掉」；解鎖之後怎麼影響球場計算在 effects.js。定義在 data/feats.js
//   對外：featInit（開賽）、featTouch（每次碰球）、featSnap（對方碰球前記下這一球）、featWin（扣球／發球／攔網得分）、featNote（記一次事件）、featHas／featUse、featPoint（每分結束）、featSet（測試用：指定條件）
import { rnd } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { FEAT, FEATS, FEAT_AWAKE, FEAT_CARD, FEAT_POOL, FEAT_ROW, FEAT_TG, SRV_FEATS, featType } from '../../data/feats.js';
import { isQ } from '../../data/sets.js';
import { say } from '../feedback.js';
import { MATCH } from '../modes/config.js';
import { WORLD, team } from '../world.js';

// 碰球品質到這個數字才算「完美」（跟畫面上的 PERFECT 一樣）
export const FEAT_Q=.82;
export const RECV_Q=.6;   // 接發球到位
export const DIG_Q=.5;    // 接起扣球
export const SRVP_Q=.4;   // 對方接發球低於這個數字＝發球破壞一傳
export const LATE_K=.6;   // 「比賽後段拿分」：任一隊拿到這場分數的六成之後（25 分＝15 分後、15 分＝9 分後）
// 卡片上的次數是打到 25 分的；比賽比較短就照比例減（四捨五入，至少 1 次）。win＝這一場打到幾分（featInit 傳進來）
export const featNeed=(n,win)=>Math.max(1,Math.round(n*Math.min(1,Math.max(.4,(win||25)/25))));
export const RUN_N=3;     // 球隊連得幾分算一次
// 鎖死、看穿最多維持幾分
export const LOCK_PTS=6;
// 掛在別人身上的記號（p[id]={by,n}）
export const MARKS=FEATS.filter(f=>f.mark).map(f=>f.id);
// 掛在防守的人身上、只對某一個對手有效的記號（彈開、破手、盯上）
export const DMARKS=FEATS.filter(f=>f.dmark).map(f=>f.id);
export const LONG_N=8;    // 「長回合」：這一球兩隊加起來碰了幾下以上

// 能量灌滿：加多少、最多存到多少（跟 sim/skills/runtime.js 的 SK_COST、SK_MAX 一樣；這裡不 import 它，免得兩個模組互相依賴）
export const CHARGE=100,CHARGE_MAX=300;
// 從這種球員的三個池子各抽一張卡（弱、中、強）：同一場不會抽到兩個一樣的條件
export function featDeal(p,win){const P=FEAT_POOL[featType(p)]||{},L=[];
  for(const tier of [1,2,3]){const left=(P[tier]||[]).map(id=>FEAT_CARD[id]).filter(c=>c&&!L.some(x=>x.ev===c.ev));if(!left.length)continue;const c=left[Math.floor(rnd()*left.length)];L.push({card:c.id,name:c.name,ev:c.ev,need:featNeed(c.need,win),id:c.give,n:0,tier});}return L;}
export const featSet=(p,list)=>{p.ft={type:featType(p),list:list.map(([ev,need,id])=>({ev,need,id,n:0,tier:FEAT[id].t,name:''})),has:{}};};
export function featInit(win){WORLD.ftRun={t:-1,n:0};WORLD.ftR=null;WORLD.ftDef=[0,0];WORLD.ftLate=Math.ceil((win||25)*LATE_K);for(const p of WORLD.players){p.ft={type:featType(p),list:featDeal(p,win),has:{}};for(const m of MARKS)p[m]=null;for(const m of DMARKS)p[m]=null;}WORLD.ftTouch=0;}
export const featHas=(p,id)=>!!(p&&p.ft&&p.ft.has[id]);
export function featUse(p,id){if(!featHas(p,id))return false;p.ft.has[id]--;return true;}
// 大絕覺醒：這個人發動 id 這張主動技能時，是不是升級版（回傳 FEAT_AWAKE 的那一筆，不是就 null）
export const featAwake=(p,id)=>featHas(p,'awake')&&FEAT_AWAKE[id]||null;
// 發動升級版的那一刻：把多出來的解鎖直接放到手上（已經有的不會變少）
export function featAwakeGive(p,id){const A=featAwake(p,id);if(!A)return null;for(const k of A.give)p.ft.has[k]=Math.max(p.ft.has[k]|0,FEAT[k].uses||1);return A;}
// 記一次事件。只算這個人這一場抽到的條件；已經解鎖還沒用完的時候不再累積；用掉之後從 0 重新算。arg：攔網時是被攔到的攻手
export function featNote(p,ev,arg){if(!p||!p.ft||MATCH.mode==='train')return;
  for(const e of p.ft.list){if(e.ev!==ev||p.ft.has[e.id])continue;const F=FEAT[e.id];
    if(FEAT_TG.includes(ev)){if(!arg||arg.team===p.team)continue;const T=e.tn||(e.tn={});T[arg.id]=(T[arg.id]|0)+1;e.n=Math.max(...Object.values(T));if(T[arg.id]<e.need)continue;T[arg.id]=0;e.n=Math.max(0,...Object.values(T));   // 針對同一個對手：每個人各算各的，畫面上顯示最接近的那個
      if(F.dmark){arg[F.id]={by:p.id,n:LOCK_PTS};e.done=(e.done|0)+1;say(`${p.ch.name}「${e.name||F.name}」→ ${arg.ch.name} ${F.name}`,F.col,true);continue;}}
    else{if(++e.n<e.need)continue;e.n=0;}
    if(F.mark){if(!arg||arg.team===p.team){e.n=e.need-1;continue;}for(const m of MARKS)arg[m]=null;arg[F.id]={by:p.id,n:LOCK_PTS};e.done=(e.done|0)+1;say(`${p.ch.name} ${F.name} ${arg.ch.name}！`,F.col,true);continue;} // 鎖死、看穿：解鎖當下就掛在剛被攔到的人身上
    e.done=(e.done|0)+1;if(F.now){p.sk=Math.min(CHARGE_MAX,(p.sk||0)+CHARGE);say(`${COL[p.team].name} ${p.ch.name}「${F.name}」`,F.col,true);continue;}
    p.ft.has[F.id]=F.uses||1;if(F.srv&&p.human)p.srvType=F.id;
    say(`${COL[p.team].name} ${p.ch.name} 解鎖「${F.name}」`,F.col,true);}}
// 每次碰球（sim/actions/pass.js 的 touch）。first＝第一下接對方打過來的球，srvP＝這球是誰發的（不是發球就是 null），atk＝接的是扣球
// 這一球裡誰做了什麼（接起扣球、接發到位、飛撲救起、攔網摸到球）：這一分贏了才算的條件在 featPoint 看
const rally=()=>WORLD.ftR||(WORLD.ftR={dig:new Set(),recv:new Set(),save:new Set(),blk:new Set()});
export function featTouch(p,act,q,first,srvP,atk){WORLD.ftTouch=(WORLD.ftTouch|0)+1;featNote(p,'touch');if(first)featNote(p,'rcvAny');
  if(act==='set'){if(q>=FEAT_Q)featNote(p,'setRow');else featBreak(p,'setRow');}const A=first&&atk&&WORLD.ball.ftSnap&&WORLD.ball.ftSnap.atkP||null;
  if(first&&srvP){if(q<SRVP_Q){featNote(srvP,'srvp');featNote(srvP,'srvSame',p);featBreak(p,'recvRow');}if(q>=RECV_Q){featNote(p,'recv');featNote(p,'recvRow');rally().recv.add(p);}}
  if(first&&atk&&q>=DIG_Q){featNote(p,'dig');rally().dig.add(p);if(p.dive>0){featNote(p,'save');rally().save.add(p);}if(A&&A.team!==p.team){featNote(p,'digSame',A);featNote(A,'dugBy',p);featBreak(A,'killRow');}}
  if(act==='set'&&WORLD.ball.ftSnap)WORLD.ball.ftSnap=null;
  if(q<FEAT_Q)return;if(act==='pass'&&first)featNote(p,'pass');else if(act==='set')featNote(p,'set');}
// 拿分（rules/rally.js：扣球、發球直接落地；duel/attackBlock.js：攔網得分）。kind：kill／tipk（吊球直接落地）／ace／stuff；arg：攔網時是被攔到的攻手
// 對方第一下碰球之前，把這一球的樣子記下來（碰了之後球上的記號會被清掉；沒接起來時 featWin 要看）
export function featSnap(){const B=WORLD.ball;B.ftSnap={tip:B.tip,perfect:B.perfect,heavy:B.heavy,setInfo:B.setInfo,prevP:B.prevP,atkP:B.atk?B.attacker:null};}
// 攔到球（攔死或攔回）：b 攔的人、a 被攔的攻手
// 攔網摸到球但沒攔下來（撐起、擦到手）：只算「摸到球」
export function featBlkT(b,a){featNote(b,'blkT',a);rally().blk.add(b);}
export function featBlkd(b,a){featNote(b,'blkT',a);rally().blk.add(b);featNote(b,'blk',a);featNote(b,'blkSame',a);if(a){featNote(a,'blkBy',b);featBreak(a,'killRow');}}
// 解鎖的發球（天花板、右旋／左旋／下墜跳發）：這個人手上有哪一種（沒有就 null）；這一隊誰有（rules/rally.js 換發球的時候問；4 人制直接換他發，6 人制照輪轉、交給輪到的人）
export const featSrv=p=>SRV_FEATS.find(k=>featHas(p,k))||null;
export const featSkyOf=(t,notId)=>team(t).find(p=>p.id!==notId&&featSrv(p))||null; /* notId：上一輪才發過球的人不能連續插隊（不然同一個人一直拿到一直發） */
export function featSkyGive(from,to){if(!from||!to||from===to||!to.ft)return;for(const k of SRV_FEATS){if(!featHas(from,k))continue;from.ft.has[k]=0;if(from.srvType===k)from.srvType='stand';to.ft.has[k]=1;if(to.human)to.srvType=k;}}
// 連續型的條件中斷：歸零
export function featBreak(p,ev){if(p&&p.ft)for(const e of p.ft.list)if(e.ev===ev&&!p.ft.has[e.id])e.n=0;}
// 舉球員舉給誰（sim/feats/effects.js 的 linkSet 呼叫）：連續三球舉給三個不同的人算一次
export function featSetTo(setter,h){if(!setter||!setter.ft||!h||h===setter)return;const L=setter.ft.sv||(setter.ft.sv=[]);L.push(h.id);if(L.length>3)L.shift();if(L.length===3&&new Set(L).size===3){setter.ft.sv=[];featNote(setter,'setVar');}}
export function featWin(p,kind,arg,snap){if(!p||!p.ft)return;const B=snap||WORLD.ball,sc=WORLD.score,t=p.team;if(kind==='kill'&&B.tip)kind='tipk';featNote(p,kind,arg);
  if(Math.max(sc[0],sc[1])>=(WORLD.ftLate||15))featNote(p,'late');
  if(sc[t]-1===sc[1-t])featNote(p,'tie'); // 這一分之前是平手
  if(kind!=='kill')return;
  featNote(p,'killRow');if(sc[t]-1<=sc[1-t]-3)featNote(p,'behind3');
  if(B.perfect)featNote(p,'perfk');if(B.heavy)featNote(p,'heavyk');if(B.setInfo&&isQ(B.setInfo.type))featNote(p,'quickk');
  if(sc[t]-1<sc[1-t])featNote(p,'behind'); // 這一分已經加上去了，所以要減回來看
  if(B.prevP&&B.prevP!==p&&B.prevP.team===t){featNote(B.prevP,'ast');if(B.setInfo&&isQ(B.setInfo.type))featNote(B.prevP,'astq');if(B.heavy)featNote(B.prevP,'asth');}}
// 每分結束（w＝贏的那一隊）：記號倒數、球隊連續得分
export function featPoint(w){for(const p of WORLD.players)for(const m of MARKS.concat(DMARKS))if(p[m]&&--p[m].n<=0)p[m]=null;
  if((WORLD.ftTouch|0)>=LONG_N)for(const p of team(w))featNote(p,'long');WORLD.ftTouch=0;
  {const R=WORLD.ftR;WORLD.ftR=null;if(R)for(const [k,ev] of [['dig','digWin'],['recv','recvWin'],['save','saveWin'],['blk','blkWin']])for(const p of R[k])if(p.team===w)featNote(p,ev);}
  for(const p of team(w))featNote(p,'pt');
  {const B=WORLD.ball;if(B&&B.blockTouch&&B.blkAtk&&B.blkAtk.team===w&&B.lastTeam!==w)featNote(B.blkAtk,'toolk');}   // 借手：球最後碰的是對方攔網的手（打手出界、打穿落地），扣球的人這隊得分
  {const sc=WORLD.score,D=WORLD.ftDef||(WORLD.ftDef=[0,0]);for(const t of [0,1]){const d=sc[1-t]-sc[t];if(d>=3)D[t]=1;else if(d<=0&&D[t]){D[t]=0;for(const p of team(t))featNote(p,'comeback');}}}   // 落後 3 分以上之後追平   // 長回合：贏的那一隊每個人算一次
  {const sv=WORLD.server;if(sv&&sv.ft){if(sv.team===w)featNote(sv,'srvRun');else{featBreak(sv,'srvRun');for(const p of team(w))featNote(p,'sideout');}}}
  const R=WORLD.ftRun||(WORLD.ftRun={t:-1,n:0});if(R.t===w)R.n++;else{R.t=w;R.n=1;}if(R.n%RUN_N===0)for(const p of team(w))featNote(p,'run');}
