// 角色技能的引擎（2026-12-27，暫時版）：每一招都是資料（data/skills/*.js，詞彙在 data/skills/vocab.js），這裡把「時機＋條件＋效果＋後續」算成數字
//   其他模組只在固定的點呼叫：
//     K(p,時機,情況)      → 這一下的加成總和（沒有就是空的 KZ）；會用掉「下一次⋯」的主動技能和身上的加成
//     KP(p,時機,情況)     → 只看不用掉（跑速、接球範圍這種每一格都在問的）
//     kDone(p,時機,{q,foe,h})、kOut(p,結果,對手) → 觸發後續（給能量、給隊友加成、掛在對手身上）
//     kRally()、kPoint(贏的隊) → 每一分開始、結束
//   狀態都在球員身上：p.kb 身上的加成／減益、p.kr 這一分做過什麼、p.km 這一場記得的事、p.kf 剛觸發的技能（畫面用）
//   不抽亂數；身上沒有技能的球員每一項都是「不改變」
import { SK_MAX } from '../../data/balance.js';
import { EV, MOD, modVal } from '../../data/skills/vocab.js';
import { M } from '../../data/court.js';
import { isFastT, isQ, SET_N } from '../../data/sets.js';
import { ROLE } from '../../data/roles.js';
import { TS } from '../../model/loadout.js';
import { say, sayTo } from '../feedback.js';
import { winPts } from '../modes/match.js';
import { WORLD, team, zm } from '../world.js';

export const KZ=Object.freeze({});
const newR=()=>({hit:{},atk:{},on:{},ev:{},run:0,tc:0,c:{}}),R=p=>p.kr||(p.kr=newR()),Mm=p=>p.km||(p.km={ls:'',la:'',cell:-1,row:0,srv:0,sh:null,stk:{}});
const W=()=>WORLD.kw||(WORLD.kw={t:-1,n:0,last:-1,tc:0,lk:null});
export function kInit(){WORLD.kw=null;WORLD.kn=null;for(const p of WORLD.players){p.kb=null;p.kr=null;p.km=null;p.kf=null;p.kj=0;}}

// 帶上場的技能整理成「時機 → 技能」；p.tree 換掉就重算。tree 的值＝等級倍率（.85～1.15）
const KX=new WeakMap();
function kx(p){let X=KX.get(p);if(X&&X.t===p.tree)return X;X={t:p.tree,ev:{},all:[]};
  for(const id in p.tree||{}){const s=TS[id],lv=p.tree[id];if(!s||!lv)continue;const e={s,lv};X.all.push(e);for(const k in s.ev||{})(X.ev[k]||(X.ev[k]=[])).push(e);}
  KX.set(p,X);return X;}
const abil=(p,ev)=>.7+((p.st&&p.st[EV[ev].st])||5)*.06;

// ---- 條件 ----
const sc=(p,k)=>WORLD.score[p.team]-WORLD.score[1-p.team],hi=()=>Math.max(WORLD.score[0],WORLD.score[1]);
const si=c=>c.type||'',B=()=>WORLD.ball||{};
export const CK={
  behind:p=>sc(p)<0,behind3:p=>sc(p)<=-3,ahead:p=>sc(p)>0,ahead3:p=>sc(p)>=3,tie:p=>sc(p)===0,late:()=>hi()>=(WORLD.ftLate||15),early:()=>WORLD.score[0]+WORLD.score[1]<8,point:()=>hi()>=winPts()-1,
  lost1:p=>W().last===1-p.team,won1:p=>W().last===p.team,run2:p=>W().t===p.team&&W().n>=2,frun2:p=>W().t===1-p.team&&W().n>=2,ours:p=>WORLD.serveTeam===p.team,theirs:p=>WORLD.serveTeam!==p.team,long:()=>W().tc>=8,myserve:p=>WORLD.server===p,
  first:p=>!!R(p).first,dove:p=>!!R(p).dove,blocked:p=>!!R(p).blk,untouched:p=>{const r=R(p);return!(r.tt===WORLD.time?r.tc0:r.tc);},/* 正在碰的這一下不算 */hot:p=>Mm(p).row>=2,cold:p=>!!Mm(p).ls&&Mm(p).ls!=='kill',stuffed:p=>Mm(p).ls==='blkd',dugup:p=>Mm(p).ls==='dug',tipped:p=>Mm(p).la==='tip',smashed:p=>Mm(p).la==='spk',full:p=>(p.sk||0)>=100,empty:p=>(p.sk||0)<50,ran:p=>R(p).run>=8,
  back:p=>Math.abs(p.jx??p.x)>=2,tight:p=>Math.abs(p.x)<1,app:p=>(p.app||0)>=.7,stand:p=>(p.app||0)<.3,quick:(p,c)=>isQ(si(c)),fast:(p,c)=>isFastT(si(c)),high:(p,c)=>si(c)==='high'||si(c)==='safe',broken:()=>(B().passQ??.7)<=.48,clean:()=>(B().passQ??.7)>.48,
  nb0:(p,c)=>c.nb===0,nb1:(p,c)=>c.nb>=1,nb2:(p,c)=>c.nb>=2,line:(p,c)=>c.z!==undefined&&Math.abs(c.z-c.bz)<1.6,cross:(p,c)=>c.z!==undefined&&Math.abs(c.z-c.bz)>=3,deep:(p,c)=>c.d>=6,short:(p,c)=>c.d<=4,edge:(p,c)=>c.z!==undefined&&Math.abs(c.z)>=M.wid-1.1,
  ovr:(p,c)=>!!c.ovr,same:(p,c)=>c.cell!==undefined&&Mm(p).cell===c.cell,other:(p,c)=>c.cell!==undefined&&Mm(p).cell>=0&&Mm(p).cell!==c.cell,
  js:(p,c)=>c.srvK==='jump',fl:(p,c)=>!!c.srvK&&c.srvK!=='jump',hard:(p,c)=>c.v>=20,soft:(p,c)=>!!c.tip,offblk:(p,c)=>!!c.off,moving:p=>Math.hypot(p.vx,p.vz)>1.5,still:p=>Math.hypot(p.vx,p.vz)<.8,diving:p=>p.dive>0,deepD:p=>Math.abs(p.x)>=6,frontD:p=>Math.abs(p.x)<4,ace:(p,c)=>!!(c.att&&c.att.ace),
  jset:p=>p.y>.2,tomb:(p,c)=>!!c.h&&c.h.role==='mb',towing:(p,c)=>!!c.h&&(c.h.role==='oh'||c.h.role==='op'),diff:(p,c)=>!!c.h&&Mm(p).sh!==null&&Mm(p).sh!==c.h.id,again:(p,c)=>!!c.h&&Mm(p).sh===c.h.id,toback:(p,c)=>!!c.h&&(c.h.role==='op'||c.type==='bkq'),tempo:(p,c)=>isQ(si(c))||isFastT(si(c)),bump:(p,c)=>!!c.bump,tofoe:p=>team(1-p.team).some(b=>b.y>.05&&Math.abs(b.x)<1.4),
  solo:(p,c)=>c.n===1,duo:(p,c)=>c.n>=2,vsq:(p,c)=>isQ(si(c)),vsw:(p,c)=>!!c.att&&c.att.role!=='mb'&&c.att.role!=='set',vst:(p,c)=>!!c.tip,apex:(p,c)=>c.apex>=.7,again2:(p,c)=>!!c.att&&W().lk===c.att.id,
  kj:(p,c)=>c.kind==='jump',kf:(p,c)=>c.kind==='jf',ks:(p,c)=>c.kind==='stand'||c.kind==='jfloat',streak:p=>Mm(p).srv>0,fresh:p=>Mm(p).srv===0};
export const kOk=(p,L,c)=>{for(const k of L)if(k[0]==='!'?CK[k.slice(1)](p,c):!CK[k](p,c))return false;return true;};

// ---- 加成 ----
function put(o,ev,m,k){for(const x in m){const v=modVal(ev,x,m[x],k);if(x==='floor')o[x]=Math.max(o[x]||0,v);else{const D=MOD[ev]&&MOD[ev][x],c=D&&D.max?D.max*1.6:9;o[x]=Math.max(-c,Math.min(c,(o[x]||0)+v));}}return o;}   // 好幾招疊在一起也有上限（單招上限的 1.6 倍）
const live=(p,s)=>!s.a||!!(p.skS&&p.skS[s.id]);
export const kStk=(p,s)=>Mm(p).stk[s.id]|0;
let take=null;export const kBind=f=>{take=f;};   // runtime.js 把 skTake 交進來（避免互相 import）
function sum(p,ev,c,use){const X=kx(p),L=X.ev[ev],kb=p.kb;if(!L&&!(kb&&kb.length))return KZ;let o=null;
  if(L)for(const e of L){const s=e.s;if(!live(p,s)||s.if&&!kOk(p,s.if,c||KZ))continue;let m=e.lv*abil(p,ev);if(s.stk){const n=kStk(p,s);if(!n){if(use){const r=R(p);((r.z||(r.z={}))[ev]||(r.z[ev]=[])).push(s);}continue;}m*=n;}   /* 還沒疊起來：這一下沒有效果，但做完要能疊上第一層 */
    o=put(o||{},ev,s.ev[ev],m);
    if(use){const r=R(p);r.hit[s.id]=1;if(ATK[ev])r.atk[s.id]=1;(r.ev[ev]||(r.ev[ev]=[])).push(s);if(s.stk&&s.stk.rst==='used')Mm(p).stk[s.id]=0;if(s.a===1){(o.act||(o.act=[])).push(s.id);if(take)take(p,[s.id]);}else if(!s.a)p.kf={id:s.id,t:WORLD.time};}}
  if(kb)for(let i=kb.length-1;i>=0;i--){const b=kb[i];if(b.on!==ev)continue;o=put(o||{},ev,b.m,1);if(use&&ev!=='move'&&--b.n<=0)kb.splice(i,1);}
  return o||KZ;}
export function K(p,ev,c){const r=R(p);r.ev[ev]=null;if(ATK[ev])r.atk={};if(r.z)r.z[ev]=null;if(c)r.c=c;return sum(p,ev,c,true);}
export const KP=(p,ev,c)=>sum(p,ev,c,false);
// 接對方打過來的第一下：「接發球／接扣球」和「任何第一下」加在一起
export function KR(p,ev,c,peek){const f=peek?KP:K,a=ev?f(p,ev,c):KZ,b=f(p,'any',c);if(a===KZ)return b;if(b===KZ)return a;const o=Object.assign({},a);for(const x in b)o[x]=x==='floor'?Math.max(o[x]||0,b[x]):x==='act'?[...(o.act||[]),...b.act]:(o[x]||0)+b[x];return o;}
// 跑速（每一格問很多次，同一格只算一次）
const RUN=new WeakMap();
export function kRun(p){let r=RUN.get(p);if(r&&r.t===WORLD.time&&r.s===p.skSeq)return r.v;const v=1+(KP(p,'move').run||0);if(r){r.t=WORLD.time;r.s=p.skSeq;r.v=v;}else RUN.set(p,{t:WORLD.time,s:p.skSeq,v});return v;}
// 起跳高度：每一分開始、發動技能、拿到加成的時候重算（只動自己加的那一份）
export function kJump(p){const v=Math.max(-.12,Math.min(.2,KP(p,'move').jump||0)),d=v-(p.kj||0);if(d){p.jumpH+=d;p.kj=v;}}
export const kInfo=(p,k)=>!!(p&&KP(p,'info')[k]);
export const kTeam=(t,k,ex)=>{let v=0;for(const q of team(t))if(q!==ex)v+=KP(q,'team')[k]||0;return v;};
export const kCalm=(t,c)=>team(t).some(q=>KP(q,'dig',c).calm);
// 接球前（還沒碰到）看得到的情況：來球多快、誰打的、發的還是扣的
export function kIn(){const b=B();return{srvK:b.serve?b.srvKind:null,v:Math.hypot(b.vx,b.vy,b.vz),tip:b.tip||!b.serve&&!b.atk&&!b.blockTouch,off:!!b.blockTouch,att:b.blockTouch?b.blkAtk:b.lastP,type:b.setInfo?b.setInfo.type:''};}
// 這一下算接發球還是接扣球（都不是＝只算「任何第一下」）
export const kEv=()=>{const b=B();return b.serve?'rcv':b.atk||b.blockTouch||b.tip?'dig':null;};
export const kSync=t=>team(t).find(q=>q.skS&&Object.keys(q.skS).some(id=>TS[id]&&TS[id].ev&&TS[id].ev.sync&&(!TS[id].if||kOk(q,TS[id].if,KZ))))||null;
export const kHasNow=(p,ev,k)=>!!(p&&p.skS&&Object.keys(p.skS).some(id=>TS[id]&&TS[id].ev&&TS[id].ev[ev]&&(!k||TS[id].ev[ev][k])));

// ---- 後續 ----
const ATK={spk:1,tip:1},END={kill:1,dug:1,blkd:1};   // 進攻的結果只算最後那一扣用到的招（同一分可能扣兩次）
function addSk(q,n){const was=q.sk||0;q.sk=Math.max(0,Math.min(SK_MAX,was+n));}
function buff(q,b,w,by){(q.kb||(q.kb=[])).push({on:b.on,m:b.m,n:b.n||1,pt:b.pt||1,by:by.id,tm:WORLD.time});if(q.kb.length>12)q.kb.shift();if(b.on==='move')kJump(q);}
function toWho(p,to,x){const T=team(p.team),F=team(1-p.team),one=q=>q&&q!==p?[q]:[];
  switch(to||'me'){case'me':return[p];case'mates':return T.filter(q=>q!==p);case'setter':return one(T.find(q=>q.role==='set'));case'hitter':return one(x.h||B().setInfo&&B().setInfo.hitter);
    case'low':{let w=null;for(const q of T)if(q!==p&&(!w||(q.sk||0)<(w.sk||0)))w=q;return one(w);}case'foe':return x.foe&&x.foe.team!==p.team?[x.foe]:[];case'foes':return F;case'fset':return F.filter(q=>q.role==='set');case'fsrv':return WORLD.server&&WORLD.server.team!==p.team?[WORLD.server]:[];default:return[];}}
function fire(p,s,w,x){let any=0;for(const t of s.th||[]){if(t.w!==w)continue;
    if(t.to==='next'){(WORLD.kn||(WORLD.kn=[])).push({t:p.team,by:p.id,sk:t.sk||0,b:t.b,s:s.id});any=1;continue;}
    for(const q of toWho(p,t.to,x)){any=1;if(t.sk)addSk(q,t.sk);if(t.b)buff(q,t.b,w,p);if(q!==p&&q.human)sayTo(q,`${p.ch.name}「${s.n}」${q.team===p.team?'幫了你':'盯上你'}`,s.col);}}
  if(s.stk&&s.stk.w===w){const S=Mm(p).stk,n=S[s.id]|0;if(n<s.stk.max){S[s.id]=n+1;any=1;}}
  if(any)p.kf={id:s.id,t:WORLD.time};return any;}
const CONT={move:1,team:1,info:1,sync:1,fake:1};
// 這一招這一分有沒有算數：有時機的要真的用到過；一直都在的（跑速、全隊）和沒有時機的，看現在條件成不成立
function counted(p,s,w){const r=R(p),H=END[w]&&s.ev&&(s.ev.spk||s.ev.tip)?r.atk:r.hit;if(s.a)return!!(H[s.id]||r.on[s.id]&&s.a===2);const E=Object.keys(s.ev||{}).filter(k=>!CONT[k]);if(E.length&&!(s.stk&&!kStk(p,s)))return!!H[s.id];return!s.if||kOk(p,s.if,r.c||KZ);}
export function kOut(p,w,foe,h){if(!p||!p.tree)return;for(const e of kx(p).all){const s=e.s;if(!s.th&&!s.stk)continue;if(!(s.th||[]).some(t=>t.w===w)&&!(s.stk&&s.stk.w===w))continue;if(counted(p,s,w))fire(p,s,w,{foe,h});else if(s.stk&&s.stk.w===w&&(w==='win'||w==='lose')){const S=Mm(p).stk;if((S[s.id]|0)<s.stk.max)S[s.id]=(S[s.id]|0)+1;} /* 「每拿一分、每丟一分」疊的，不用那一分剛好做過那個動作 */}
  for(const e of kx(p).all){const k=e.s.stk;if(k&&(k.rst===w||k.rst===undefined&&w==='lose'))Mm(p).stk[e.s.id]=0;}}
// 動作做完：used 一定觸發；good／bad 看品質。沒有時機、只有 good／bad 的被動用 th 的 on 指定動作
export function kDone(p,ev,x){const r=R(p),q=x.q??.5,w2=q>=.6?'good':q<=.4?'bad':'',L=r.ev[ev]||[];for(const s of L){fire(p,s,'used',x);if(w2)fire(p,s,w2,x);if(w2==='bad'&&s.stk&&s.stk.rst==='bad')Mm(p).stk[s.id]=0;}r.ev[ev]=null;
  const Z=r.z&&r.z[ev];if(Z){for(const s of Z)if(s.stk.w==='used'||s.stk.w===w2)Mm(p).stk[s.id]=1;r.z[ev]=null;}}
// 發動「按了馬上生效」的主動技能
export function kNow(p,s){fire(p,s,'now',{foe:null});}
export const kOn=(p,id)=>{R(p).on[id]=1;};
// 隊友留給「下一個碰球的人」的加成
export function kNext(p){const L=WORLD.kn;if(!L||!L.length)return;for(let i=L.length-1;i>=0;i--){const x=L[i];if(x.t!==p.team){L.splice(i,1);continue;}if(x.by===p.id)continue;if(x.sk)addSk(p,x.sk);if(x.b)(p.kb||(p.kb=[])).push({on:x.b.on,m:x.b.m,n:x.b.n||1,pt:x.b.pt||1,by:x.by,tm:WORLD.time});if(p.human&&TS[x.s])sayTo(p,`隊友的「${TS[x.s].n}」留給你了`,TS[x.s].col);L.splice(i,1);}}

// ---- 記錄（條件要看的事）----
export function kTouch(p,first){W().tc++;const r=R(p);if(r.tt!==WORLD.time){r.tt=WORLD.time;r.tc0=r.tc;}r.tc++;if(first)r.first=1;if(p.dive>0)r.dove=1;}
export const kBlk=p=>{R(p).blk=1;W().tc++;};
export function kAtk(p,k,cell){const m=Mm(p);m.la=k;m.ls='out';if(cell!==undefined)m.cell=cell;}
export const kSetTo=(p,h)=>{Mm(p).sh=h?h.id:null;};
export function kTick(dt){for(const p of WORLD.players){const r=p.kr;if(r)r.run+=Math.hypot(p.vx,p.vz)*dt;else if(p.tree)p.kr=newR();if(p.tree&&p.y<=0&&kx(p).ev.move)kJump(p); /* 條件在這一球中間才成立的（被攔過、跑很遠），跳之前要算進去 */}}
// 進攻的結果：got＝kill 得分、dug 被接起、blkd 被攔到
export function kAtkEnd(p,got,foe,setter){if(!p)return;const m=Mm(p);m.ls=got;if(got==='kill'){m.row++;W().lk=p.id;}else m.row=0;kOut(p,got,foe);if(got==='kill'&&setter&&setter!==p&&setter.team===p.team)kOut(setter,'ast',foe,p);}
// 球直接落地得分：「對上的那個對手」＝離落點最近、該接這球的人
const near=t=>{const L=WORLD.lastLand;let w=null,d=1e9;if(L)for(const q of team(t)){const e=Math.hypot(q.x-L.x,q.z-L.z);if(e<d){d=e;w=q;}}return w;};
// 一分結束（rules/rally.js point$fn，比分已經加上去）：先算進攻得分，再算贏輸，最後清掉這一分的記錄
export function kPoint(w){const b=B(),ph=b.prevHit,Q=WORLD.players;
  for(const p of Q)if(p.kb){for(const x of p.kb)if(!(x.tm>WORLD.time-1.2))x.pt--; /* 這一分的最後一下才拿到的（例如剛被攔死）留到下一分，不然馬上就過期 */p.kb=p.kb.filter(x=>x.pt>0);}
  if(b.lastTeam===w&&!b.blockTouch){if((b.atk||b.tip)&&b.hitK==='atk'&&b.lastP)kAtkEnd(b.lastP,'kill',near(1-w),b.prevP);else if(b.serve&&b.lastP)kOut(b.lastP,'ace',near(1-w));}
  else if(b.lastTeam===w&&b.blockTouch){if(b.hitK==='blk'&&b.lastP&&b.lastP)kOut(b.lastP,'stuff',b.blkAtk);}
  else if(b.lastTeam!==w&&b.lastTeam!==null){if(b.blockTouch&&b.blkAtk&&b.blkAtk.team===w)kAtkEnd(b.blkAtk,'kill',b.lastP,b.blkSet);else if(b.touches===1&&ph&&ph.p&&ph.p.team===w&&b.hitK!=='atk'&&b.hitK!=='srv'){if(ph.k==='kill')kAtkEnd(ph.p,'kill',b.lastP,ph.s);else if(ph.k==='ace')kOut(ph.p,'ace',b.lastP);}else if(b.touches===1&&b.kBa&&b.kBa.team===w)kAtkEnd(b.kBa,'kill',b.lastP);}
  for(const p of Q)kOut(p,p.team===w?'win':'lose',null);
  const kw=W();if(kw.t===w)kw.n++;else{kw.t=w;kw.n=1;}kw.last=w;kw.tc=0;
  {const s=WORLD.server;for(const p of Q)Mm(p).srv=p===s&&s.team===w?Mm(p).srv+1:0;}
  WORLD.kn=null;for(const p of Q)p.kr=newR();}
// 每一分開始：起跳高度、發球方的偵察提示
export function kRally(){for(const p of WORLD.players)kJump(p);const s=WORLD.server;if(s&&s.human&&kInfo(s,'weak')){let w=null;for(const q of team(1-s.team))if(q.role!=='set'&&(!w||q.st.rcv<w.st.rcv))w=q;if(w){const z=(w.tz??w.z)*zm(s.team);sayTo(s,`對方接發最弱的是 ${w.ch.name}（${ROLE[w.role].name}，在你的${z<-1?'左邊':z>1?'右邊':'中間'}）`,'#ffd23f');}}}
// 對方舉球出手：帶「看得到」技能的玩家會收到提示
const CELL=['前場左邊','前場中間','前場右邊','中場左邊','中場中間','中場右邊','後場左邊','後場中間','後場右邊'];
export function kSetSeen(t,h,type){if(!h)return;for(const o of team(1-t)){if(!o.human)continue;if(kInfo(o,'set'))sayTo(o,`對方舉給 ${h.ch.name}・${SET_N[type]||type}`,'#c89bff');
    if(kInfo(o,'hab')&&h.hab&&h.hab.n>=2){let k=0;for(let i=1;i<9;i++)if(h.hab.c[i]>h.hab.c[k])k=i;const f=zm(o.team)<0?-1:1,col=k%3;sayTo(o,`${h.ch.name} 最常打你們的${CELL[Math.floor(k/3)*3+(f<0?2-col:col)]}`,'#ffb020');}}}
export function kStockSeen(p){for(const o of team(1-p.team))if(o.human&&kInfo(o,'sk')){const s=TS[p.eq];sayTo(o,`${p.ch.name} 能量滿一格了${s?'：「'+s.n+'」':''}`,'#ff9ad5');}}
export const kSay=(p,s)=>{const o=(s.th||[]).filter(t=>t.w==='now').length;if(o)say(`${p.ch.name}：${s.n}！`,s.col,true);};
