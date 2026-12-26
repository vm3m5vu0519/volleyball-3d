// 生涯模式「一學年」的規則（2026-12-07，暫時版）：純邏輯，不碰畫面。亂數用種子，測試可以重現。存在瀏覽器 v3d-career。
import { storyField, storyNames } from './storyCast.js';
import { load, store } from '../core/storage.js';
import { CAR_ACT, CAR_AMB, CAR_BADGE, CAR_EVENTS, CAR_FIX, CAR_GOALS, CAR_INVITE, CAR_JOIN, CAR_LEGACY, CAR_MATCH_Y, CAR_MATES, CAR_MOOD_X, CAR_RANK, CAR_RIVALS, CAR_STAT, CAR_TALE, CAR_TEACH, CAR_WEEKS, CAR_YEARS } from '../data/career.js';
import { artById } from '../data/lobbyArt.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// 取下一個亂數（0～1）：狀態裡只記種子，每取一次往前走一步
export function carRnd(c){let t=(c.seed=(c.seed+0x6D2B79F5)|0);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
export const carYear=c=>c.year||1, carMatches=c=>CAR_MATCH_Y[carYear(c)]||CAR_MATCH_Y[1];
const drawVs=c=>{c.vs={};const M=carMatches(c);for(const w in M){const no=c.rival&&CAR_RIVALS[c.rival.id].school,L=M[w].filter((x,i,A)=>x!==no||A.length<2);c.vs[w]=L[Math.floor(carRnd(c)*L.length)];}
  if(c.rival)c.vs[8]=CAR_RIVALS[c.rival.id].school;};   /* 第 8 週固定碰宿敵，其他週不會先遇到 */
// 第幾週（從入學算起，跨學年）
export const carAbs=c=>(carYear(c)-1)*CAR_WEEKS+c.week;
// 這一年在隊上的人（有些人二、三年級才加入）
//   主角長得跟某位隊友一樣時（c.skip，開局就記好）：那位這一輪不在隊上，由 c.sub 提早加入補他的位子。舊存檔沒有這兩格，照舊
export const carJoin=(c,m)=>m===c.sub?CAR_JOIN[c.skip]||1:CAR_JOIN[m]||1;
export const carMatesNow=c=>CAR_MATES.filter(m=>m!==c.skip&&carJoin(c,m)<=carYear(c));
// 補位的人：三年級才加入的朔提早來（劇本 career.join3 有他提早入隊的版本）；三年級才加入的人不用補
const carSub=id=>id!=='saku'&&(CAR_JOIN[id]||1)<3?'saku':'';
// 宿敵的資料：檔案裡的固定資料＋這一輪的進度（lv 成長、w 我贏他幾次、l 他贏我幾次）
export const carRival=c=>c.rival?{...CAR_RIVALS[c.rival.id],...c.rival}:null;
// 「戰力」只給畫面比高下用（我＝能力總和加默契，宿敵＝每週自己長），不影響球場上的強度
export const carPower=c=>Math.round(20+CAR_STAT.reduce((n,k)=>n+(c.grow[k]||0),0)+CAR_MATES.reduce((n,m)=>n+(c.bond[m]||0),0)*.5);
export const carRivalPower=c=>c.rival?Math.round(20+c.rival.lv):0;
export const carBuddy=c=>{const L=carMatesNow(c).sort((a,b)=>(c.bond[b]||0)-(c.bond[a]||0));return (c.bond[L[0]]||0)>0?L[0]:L.includes('haru')?'haru':L[0];};
// 台詞裡的代稱：{宿敵}{夥伴}{師傅}
export const carText=(c,t)=>String(t||'').replace(/{宿敵}/g,c.rival?CAR_RIVALS[c.rival.id].name:'宿敵').replace(/{夥伴}/g,(artById(carBuddy(c))||{}).name||'隊友').replace(/{師傅}/g,c.mentor||'學長');
// 每週的邀約：隊友來約你做一件事。二年級起偶爾兩個人撞在同一週，只能選一個
function drawInv(c){c.inv=[];if(c.done||carIsMatch(c)||carRnd(c)>.8)return;const n=carYear(c)>1&&carRnd(c)<.4?2:1,L=carMatesNow(c).filter(m=>(c.bond[m]||0)<5);
  for(let i=0;i<n&&L.length;i++){let t=carRnd(c)*L.reduce((a,m)=>a+1+(c.bond[m]||0)*.6,0),k=0;for(;k<L.length-1;k++){t-=1+(c.bond[L[k]]||0)*.6;if(t<=0)break;}const w=L.splice(k,1)[0],tr=carRnd(c)<.5;c.inv.push({who:w,act:tr?'train':'bond',arg:tr?CAR_INVITE[w].train[0]:w});}}
export const carInvLine=v=>v.act==='train'?CAR_INVITE[v.who].train[1]:CAR_INVITE[v.who].bond;
// 赴約：照做的那位默契多 1；沒赴的人記一次，連三次落空他會來找你談
function keepInv(c,id,arg){const out=[];for(const v of c.inv||[]){if(v.act===id&&v.arg===arg){c.invN[carYear(c)]=(c.invN[carYear(c)]|0)+1;c.miss[v.who]=0;out.push(['inv',1,v.who],...carFx(c,{bond:[v.who,1]}));}
    else{c.miss[v.who]=(c.miss[v.who]|0)+1;if(c.miss[v.who]>=3&&!c.later.some(x=>x.ev==='lonely')){c.miss[v.who]=0;c.later.push({at:carAbs(c)+1,ev:'lonely',who:v.who});}}}c.inv=[];return out;}
// 舊存檔補齊這一版新增的欄位（2026-12-26）。補過的不會再動；進行中的那一輪從下一週開始就有邀約和宿敵
export function carFix(c){if(!c)return c;for(const [k,v] of [['flags',{}],['seen',[]],['log',[]],['years',[]],['goals',{}],['tale',[]],['told',[]],['best',{}],['amb',{}],['miss',{}],['later',[]],['invN',{}]])if(!c[k])c[k]=v;
  c.year=c.year||1;c.bond=c.bond||{};c.grow=c.grow||{};for(const m of CAR_MATES)c.bond[m]=c.bond[m]||0;for(const k of CAR_STAT)c.grow[k]=c.grow[k]||0;
  if(!c.rival){const ids=Object.keys(CAR_RIVALS),at=ids.find(id=>c.vs&&c.vs[8]===CAR_RIVALS[id].school);c.rival={id:at||ids[Math.abs(c.seed|0)%ids.length],lv:Math.round(4+(carAbs(c)-1)*1.8),w:0,l:0};if(c.vs&&c.week<8&&!c.done)c.vs[8]=CAR_RIVALS[c.rival.id].school;}
  if(!c.inv)c.inv=[];if(c.pend&&!CAR_EVENTS.some(e=>e.id===c.pend)&&c.pend!=='amb'&&c.pend!=='rv')c.pend=null;return c;}
// opt：me 主角的立繪代號（跟隊友同一張臉的話那位不入隊）、badges 校史室有幾個徽章（決定傳承的好處）、not 上一輪的宿敵（這一輪換人）。mentor：名人堂的一位畢業生當學長姊，開局把最強的一項 +3、他最好的隊友默契 +1
export function carNew(role,seed,mentor,opt){const c={ver:1,seed:(seed|0)||1,week:1,role:role||'oh',res:{sta:80,trust:30,mood:3},bond:{},grow:{},flags:{},seen:[],retry:2,log:[],wins:0,losses:0,pend:null,done:false,vs:{},year:1,years:[],goals:{},tale:[],told:[],best:{},amb:{},miss:{},later:[],invN:{},inv:[]};if(opt&&CAR_MATES.includes(opt.me)){c.skip=opt.me;c.sub=carSub(opt.me);}
  for(const m of CAR_MATES)c.bond[m]=0;for(const k of CAR_STAT)c.grow[k]=0;
  {const ids=Object.keys(CAR_RIVALS).filter(id=>!opt||id!==opt.not);c.rival={id:ids[Math.floor(carRnd(c)*ids.length)],lv:4,w:0,l:0};}
  for(const g of CAR_LEGACY)if(opt&&opt.badges>=g.n){c.retry+=g.retry||0;carFx(c,g.fx);}c.tale=[];
  drawVs(c);if(mentor){c.mentor=mentor.name;if(CAR_STAT.includes(mentor.best))c.grow[mentor.best]=3;if(mentor.pal&&mentor.pal in c.bond&&mentor.pal!==c.skip)c.bond[mentor.pal]=Math.max(1,c.bond[mentor.pal]);}drawInv(c);return c;}
// 升上下一個學年：練出來的能力和默契留著，信任重新累積一部分（換學年要再證明一次），對手變強
export const carCanNext=c=>!!(c.done&&!c.early&&carYear(c)<CAR_YEARS);
export function carNextYear(c){if(!carCanNext(c))return false;c.years=(c.years||[]).concat({y:carYear(c),score:carScore(c)});const am=carAmb(c);c.year=carYear(c)+1;c.week=1;c.done=false;c.retry=Math.max(2,c.retry);c.res.sta=80;c.res.mood=Math.max(3,c.res.mood);c.res.trust=Math.round(c.res.trust*.6);
  for(const k of ['hurt','scout','lost','fired','boast'])delete c.flags[k];
  c.later=[];c.miss={};if(am&&am.ok)carFx(c,am.fx);if(c.rival)c.rival.lv+=2;drawVs(c);drawInv(c);return true;}
// 這學年的志願：{id,t,i,now,n,ok}；還沒選＝null
export function carAmb(c,y){const a=(c.amb||{})[y||carYear(c)];if(!a)return null;const A=CAR_AMB[a.id],now=a.end!==undefined?a.end:carStat(c,A.k);return{id:a.id,...A,now:Math.min(now,A.n),ok:now>=A.n};}
// 目標和志願看的數字
export function carStat(c,k){const G=CAR_STAT.map(x=>c.grow[x]||0),B=CAR_MATES.map(m=>c.bond[m]||0),y=carYear(c);
  return{bond:Math.max(...B),bond3:B.filter(x=>x>=3).length,grow:Math.max(...G),grow6:G.filter(x=>x>=6).length,trust:c.res.trust,grade:(c.best||{})[y]|0,winY:c.log.filter(x=>x.vs&&x.win&&(x.y||1)===y).length,rwin:c.rival?c.rival.w:0,inv:(c.invN||{})[y]|0}[k]||0;}
export const carIsMatch=c=>!!carMatches(c)[c.week];
export const carSchool=c=>c.vs[c.week]||null;
// 受傷機率（0～1）：體力低於 50 才有；帶傷硬練加倍
export const carRisk=c=>c.res.sta>=50?0:clamp((50-c.res.sta)*.02*(c.flags.hurt?2:1),0,.9);
function gain(c,k,n){if(k==='any')k=CAR_STAT[Math.floor(carRnd(c)*CAR_STAT.length)];c.grow[k]=clamp((c.grow[k]||0)+n,0,30);return k;}
function bondUp(c,w,n){if(w==='any'){const L=carMatesNow(c);w=L[Math.floor(carRnd(c)*L.length)];}if(w==='pal')w=carBuddy(c);if(w==='@')w=c.evWho||carBuddy(c);if(w===c.skip)return bondUp(c,'any',n);const a=c.bond[w]||0,b=c.bond[w]=clamp(a+n,0,5);
  for(const t of CAR_TALE)if(a<t&&b>=t&&!(c.told||[]).includes(w+'.'+t))(c.tale=c.tale||[]).push(w+'.'+t);return w;}
// 隊友故事：排隊等著聽的下一段（'haru.2'）；聽完拿獎勵
export const carTale=c=>(c.tale||[])[0]||null;
export function carTaleDone(c){const id=carTale(c);if(!id)return[];c.tale.shift();(c.told=c.told||[]).push(id);const [w,n]=id.split('.');return carFx(c,+n===CAR_TALE[0]?{mood:1}:{grow:[CAR_TEACH[w]||'any',2]});}
// 這學期的目標：{t, now, n, ok, i}；達成就給獎勵（每個只給一次）
export function carGoal(c){const i=Math.min(2,Math.floor((c.week-1)/4)),g=(CAR_GOALS[carYear(c)]||CAR_GOALS[1])[i],now=carStat(c,g.k);
  return{...g,i,now:Math.min(now,g.n),ok:!!(c.goals||{})[carYear(c)+'.'+i]};}
function goalCheck(c){if(c.done)return[];const g=carGoal(c);if(g.ok||g.now<g.n)return[];(c.goals=c.goals||{})[carYear(c)+'.'+g.i]=1;const out=[['goal',1,g.t]];if(g.retry){c.retry+=g.retry;out.push(['retry',g.retry]);}out.push(...carFx(c,g.fx));return out;}
// 套用一組效果，回傳實際發生了什麼（給畫面列出來）
// 一場比賽的得分、失誤怎麼算：結算頁的數字和生涯評分用同一個（o＝球員身上的 p.ms）
export const ptsOf=o=>(o.kill||0)+(o.blk||0)+(o.ace||0)+(o.oth||0),errOf=o=>(o.atkE||0)+(o.srvE||0)+(o.err||0);
export function carFx(c,fx){const out=[];if(!fx)return out;const R=c.res;
  if(fx.sta){R.sta=clamp(R.sta+fx.sta,0,100);out.push(['sta',fx.sta]);}if(fx.trust){R.trust=clamp(R.trust+fx.trust,0,100);out.push(['trust',fx.trust]);}
  if(fx.mood){R.mood=clamp(R.mood+fx.mood,1,5);out.push(['mood',fx.mood]);}
  for(const g of [fx.grow,fx.grow2])if(g){const k=gain(c,g[0],g[1]);out.push(['grow',g[1],k]);}
  for(const b of [fx.bond,fx.bond2])if(b){const w=bondUp(c,b[0],b[1]);out.push(['bond',b[1],w]);}
  if(fx.later)c.later.push({at:carAbs(c)+fx.later[0],ev:fx.later[1],who:fx.later[2]||''});if(fx.rv&&c.rival){c.rival.lv+=fx.rv;out.push(['rv',fx.rv]);}
  if(fx.amb){c.amb[carYear(c)]={id:fx.amb};out.push(['amb',1,fx.amb]);}
  if(fx.flag){c.flags[fx.flag]=1;out.push(['flag',1,fx.flag]);}if(fx.unflag)delete c.flags[fx.unflag];return out;}
// 做這週的行動。arg：練習＝能力鍵、陪隊友＝隊友代號。回傳 {ok, out, injured}
export function carAct(c,id,arg){const A=CAR_ACT[id];if(!A||c.done||carIsMatch(c)||c.pend)return{ok:false};if(id==='train'&&!CAR_STAT.includes(arg))arg='pow';const out=[];let injured=false;
  if(A.injury&&carRnd(c)<carRisk(c)){injured=true;c.res.mood=clamp(c.res.mood-1,1,5);c.res.sta=clamp(c.res.sta+10,0,100);c.flags.hurt=1;out.push(['injured',1]);}
  else{if(id==='train'){const k=arg,big=c.res.mood>=3&&carRnd(c)<.12,n=Math.max(1,Math.round(2*CAR_MOOD_X[c.res.mood]))+(c.res.trust>=60?1:0)+(big?2:0);if(big)out.push(['big',1]);   /* 大成功：一成多的機會多練 2 */   /* 教練信任 60 以上：親自盯你練，多 +1 */ gain(c,k,n);out.push(['grow',n,k]);delete c.flags.hurt;}
    else if(id==='scrim'){out.push(...carFx(c,{trust:6,bond:['any',1],grow:['any',1]}));}
    else if(id==='bond'){out.push(...carFx(c,{bond:[carMatesNow(c).includes(arg)?arg:'any',1],mood:1}));}
    else if(id==='scout'){c.flags.scout=1;out.push(...carFx(c,{trust:3}),['flag',1,'scout']);}
    else if(id==='rest'){if(c.res.mood<3)out.push(...carFx(c,{mood:1}));delete c.flags.hurt;}
    c.res.sta=clamp(c.res.sta+A.sta,0,100);out.push(['sta',A.sta]);}
  out.push(...keepInv(c,id,arg));
  c.log.push({w:c.week,y:carYear(c),act:id,arg:arg||'',injured});out.push(...goalCheck(c));
  c.pend=carPick(c);if(!c.pend)carNext(c);return{ok:true,out,injured,event:c.pend};}
// 主角同臉的那位不在隊上：以他為主角的事件不會發生，選到他的選項拿掉（至少留兩個）
const noSkip=(c,e)=>!c.skip||(e.who!==c.skip&&!(e.also||[]).includes(c.skip)&&!storyNames(e.text,c.skip))||e.fix;
// 選項裡提到主角自己（長得一樣的那位）的拿掉；只剩一個就補一個「改天」，每次至少有兩個可以選
const optsOf=(c,e)=>{const sk=c.skip,F=e.field&&storyField(),L=e.opts.filter(o=>!(F&&o.fx.later&&!(F.includes(o.fx.bond[0])&&carMatesNow(c).includes(o.fx.bond[0])))&&(!sk||!['bond','bond2'].some(k=>o.fx&&o.fx[k]&&o.fx[k][0]===sk)&&!storyNames(o.t,sk)&&!storyNames(o.r,sk)));if(L.length<2)L.push({t:'今天先回家想一想',r:'路上的風很舒服。',fx:{sta:10}});return L.slice(0,e.max||9);};
const okNeed=(c,n)=>!n||((n.trustMin===undefined||c.res.trust>=n.trustMin)&&(n.trustMax===undefined||c.res.trust<=n.trustMax)&&(n.staMax===undefined||c.res.sta<=n.staMax)&&(n.moodMax===undefined||c.res.mood<=n.moodMax)&&(!n.flag||c.flags[n.flag])&&(!n.noflag||!c.flags[n.noflag])&&(!n.lost||c.flags.lost));
// 這週行動之後的事件。先後：還沒選志願 → 行事曆固定的 → 前面的選擇引來的 → 六成機率從條件符合的裡面照比重抽一個
export function carPick(c){if(!(c.amb||{})[carYear(c)]&&c.week<=9)return 'amb';const fx=(CAR_FIX[carYear(c)]||{})[c.week];if(fx&&fx!=='amb')return fx;
  if(c.skip)c.later=(c.later||[]).filter(x=>x.who!==c.skip&&noSkip(c,CAR_EVENTS.find(e=>e.id===x.ev)||{}));const q=(c.later||[]).findIndex(x=>x.at<=carAbs(c));if(q>=0){const x=c.later.splice(q,1)[0];c.evWho=x.who||'';return x.ev;}
  if(carRnd(c)>.6)return null;const L=CAR_EVENTS.filter(e=>!e.fix&&!e.chain&&noSkip(c,e)&&(e.yr||1)<=carYear(c)&&c.week>=e.w[0]&&c.week<=e.w[1]&&!(e.once&&c.seen.includes(e.id))&&okNeed(c,e.need));if(!L.length)return null;
  let t=carRnd(c)*L.reduce((n,e)=>n+e.weight,0);for(const e of L){t-=e.weight;if(t<=0)return e.id;}return L[L.length-1].id;}
export function carEvent(c){if(!c.pend)return null;const y=carYear(c);
  if(c.pend==='amb')return{id:'amb',bg:'class',text:['','「今年的志願」。黑板前面，粉筆遞到你手上。','去年的粉筆字還在。今年寫什麼？','最後一次寫了。寫大一點。'][y],opts:Object.keys(CAR_AMB).filter(k=>CAR_AMB[k].yr.includes(y)).map(k=>({t:CAR_AMB[k].t,i:CAR_AMB[k].i,r:'寫好了。大家都看到了。',fx:{amb:k}}))};
  if(c.pend==='rv'){const R=CAR_RIVALS[c.rival.id];return{id:'rv',rival:c.rival.id,scene:'rv.'+c.rival.id+'.'+y,bg:'street',...R.ev[y]};}
  const e=CAR_EVENTS.find(x=>x.id===c.pend);return e?{...e,opts:optsOf(c,e),who:e.dyn?c.evWho||carBuddy(c):e.who,text:carText(c,e.text)}:null;}
export function carChoose(c,k){const e=carEvent(c);if(!e)return{ok:false};const o=e.opts[k]||e.opts[0],out=carFx(c,o.fx);c.seen.push(e.id);c.pend=null;c.log.push({w:c.week,y:carYear(c),ev:e.id,k});out.push(...goalCheck(c));carNext(c);return{ok:true,out,r:carText(c,o.r||''),who:e.who||'',rival:e.rival||''};}
// 進下一週：宿敵也在練；學年最後一週打完就結算志願
function carNext(c){c.week++;if(c.rival)c.rival.lv=Math.round((c.rival.lv+1.5+carRnd(c)*.8)*10)/10;
  if(c.week>CAR_WEEKS){c.done=true;c.inv=[];const a=carAmb(c);if(a)c.amb[carYear(c)].end=a.now;}else drawInv(c);}
// 輸了不重賽，帶著這場往前走：重賽機會還你，回去把漏掉的球練起來
export function carAccept(c){const l=c.log[c.log.length-1];if(c.done||!carIsMatch(c)||!l||!l.vs||l.win||l.w!==c.week||(l.y||1)!==carYear(c))return{ok:false};c.retry++;const out=carFx(c,{grow:['any',2]});carNext(c);return{ok:true,out};}
// 比賽表現 → 評分。pts＝自己的得分、err＝自己的失誤、win＝有沒有贏；球探過提高一級
const GR=['D','C','B','A','S'];
export function carGrade(c,m){let v=(m.win?2:0)+(m.pts>=8?2:m.pts>=4?1:0)-(m.err>=5?1:0);v=clamp(v,0,4);if(c.flags.scout)v=clamp(v+1,0,4);return GR[v];}
// 一場正式比賽打完
export function carMatchDone(c,m){if(c.done||!carIsMatch(c))return{ok:false};const g=carGrade(c,m),gi=GR.indexOf(g),rv=!!c.rival&&carSchool(c)===CAR_RIVALS[c.rival.id].school,up=rv&&carRivalPower(c)>carPower(c),out=[];delete c.flags.scout;
  c.log.push({w:c.week,y:carYear(c),vs:carSchool(c),win:!!m.win,grade:g,rv:rv?1:0,pts:m.pts|0});if(rv){c.rival[m.win?'w':'l']++;if(m.win)c.rival.lv+=3;}(c.best=c.best||{})[carYear(c)]=Math.max((c.best[carYear(c)])|0,gi);out.push(...goalCheck(c));
  if(m.win){c.wins++;delete c.flags.lost;out.push(...carFx(c,{trust:10+gi*2,mood:1,sta:-25}));if(c.flags.fired||c.flags.boast){out.push(...carFx(c,{grow:['any',2]}));delete c.flags.fired;delete c.flags.boast;}if(up)out.push(['up',1],...carFx(c,{grow:['any',1]}));   /* 戰力比宿敵低還贏＝以下剋上 */
    carNext(c);return{ok:true,grade:g,out,retry:false,rival:rv};}
  c.losses++;c.flags.lost=1;out.push(...carFx(c,{trust:gi-2,mood:-1,sta:-25}));delete c.flags.fired;delete c.flags.boast;
  if(c.retry>0){c.retry--;return{ok:true,grade:g,out,retry:true,rival:rv};}   // 還有重賽機會：留在這一週
  out.push(...carFx(c,{trust:-8}));carNext(c);return{ok:true,grade:g,out,retry:false,rival:rv};}   // 重賽用完：這場就是輸了，日子照過（2026-12-26 以前是直接提前畢業，生涯會突然斷掉）
// 這一輪的成長換成比賽時的能力加成（十分制；每項上限：一年級 +3、二年級 +4、三年級 +5）
export function carBoost(c){const o={};for(const k of CAR_STAT)o[k]=clamp(Math.floor((c.grow[k]||0)/3),0,2+carYear(c));return o;}
// 默契換成場上隊友的加成：默契 3＝六項各 +0.5、默契 5＝各 +1。用角色代號當鍵，只有那一位真的在你隊上才有用
export function carMateBoost(c){const o={};for(const m of CAR_MATES){const a=artById(m),b=c.bond[m]||0;if(a&&b>=3)o[a.ch]=b>=5?1:.5;}return o;}
export function carScore(c){const g=CAR_STAT.reduce((n,k)=>n+(c.grow[k]||0),0),b=CAR_MATES.reduce((n,k)=>n+(c.bond[k]||0),0);return Math.round(g*2+c.wins*18+c.res.trust*.3+b*1.5+(c.rival?c.rival.w*6:0)+Object.values(c.amb||{}).filter(a=>a.end>=CAR_AMB[a.id].n).length*8-(c.early?15:0));}
export function carRank(c){const s=carScore(c),x=[1,1.08,2.1,3.15][carYear(c)]||1;return (CAR_RANK.find(r=>s>=r[0]*x)||CAR_RANK[CAR_RANK.length-1])[1];}
// 畢業：產出一張畢業球員卡
export function carGraduate(c,name){const best=CAR_STAT.slice().sort((a,b)=>(c.grow[b]||0)-(c.grow[a]||0))[0],pal=CAR_MATES.slice().sort((a,b)=>(c.bond[b]||0)-(c.bond[a]||0))[0];
  return{id:'g'+Date.now().toString(36),name:name||'畢業生',role:c.role,grow:{...c.grow},boost:carBoost(c),best,pal:c.bond[pal]>0?pal:'',wins:c.wins,losses:c.losses,trust:c.res.trust,score:carScore(c),rank:carRank(c),year:carYear(c),early:!!c.early,at:Date.now(),
    rival:c.rival?c.rival.id:'',rw:c.rival?c.rival.w:0,rl:c.rival?c.rival.l:0,to:c.early||carYear(c)<CAR_YEARS?'':c.flags.coach?'母校的新教練':c.flags.pro?'企業隊新人':carRank(c)==='S'?'大學校隊的王牌':'每週六的球場常客'};}
// 校史室：這一輪達成了哪些徽章（c＝進行中或剛結束的一輪）
export function carBadges(c){const w=y=>c.log.filter(x=>x.vs&&x.win&&(x.y||1)===y).length,Y=[1,2,3],G=CAR_STAT.map(k=>c.grow[k]||0),B=CAR_MATES.map(m=>c.bond[m]||0),R=c.rival?c.rival.w:0,end=c.done&&!c.early,amb=Object.values(c.amb||{}).filter(a=>a.end>=CAR_AMB[a.id].n).length;
  const T={grad:end||carYear(c)>1,three:end&&carYear(c)>=3,swin:Y.some(y=>w(y)>=3),rival:R>=1,rival3:R>=3,five:B.filter(x=>x>=5).length>=3,crew:B.filter(x=>x>=3).length>=8,stat:Math.max(...G)>=24,even:Math.min(...G)>=9,amb3:amb>=3,trio:Object.keys(CAR_RIVALS).every(id=>CAR.beat.includes(id)||(id===(c.rival||{}).id&&R>0)),gen5:CAR.gen+(end&&carYear(c)>=3?1:0)>=5,pal6:CAR.pals.length>=6,rankS:end&&carYear(c)>=3&&carRank(c)==='S',king:end&&carYear(c)>=3&&c.log.some(x=>x.y===3&&x.w===12&&x.win)};
  return CAR_BADGE.filter(b=>T[b.id]).map(b=>b.id);}
// 把這一輪的徽章收進校史室，回傳新拿到的
export function carBook(c){if(c.rival&&c.rival.w>0&&!CAR.beat.includes(c.rival.id))CAR.beat.push(c.rival.id);const L=carBadges(c).filter(id=>!CAR.book.includes(id));CAR.book.push(...L);return L;}
export const carLegacy=n=>CAR_LEGACY.filter(g=>n>=g.n);
// 存讀
export const CAR=load('v3d-career',{cur:null,hall:[]})||{cur:null,hall:[]};carLoadFix(CAR);
// 整份存檔補欄位：以前的名人堂也換算成徽章（只算看得出來的）
export function carLoadFix(S){if(!Array.isArray(S.hall))S.hall=[];if(!Array.isArray(S.book)){S.book=[];const add=(k,t)=>{if(t&&!S.book.includes(k))S.book.push(k);};
    for(const g of S.hall){const G=CAR_STAT.map(k=>(g.grow||{})[k]||0),y=g.year||1;add('grad',!g.early);add('three',!g.early&&y>=3);add('stat',Math.max(...G)>=24);add('even',Math.min(...G)>=9);add('rankS',!g.early&&y>=3&&g.rank==='S');}}
  if(!Array.isArray(S.beat))S.beat=[];if(!Array.isArray(S.pals))S.pals=[...new Set(S.hall.map(g=>g.pal).filter(Boolean))];
  if(!(S.gen>=S.hall.length))S.gen=S.hall.length;carFix(S.cur);return S;}
export const carSave=()=>store('v3d-career',CAR);
