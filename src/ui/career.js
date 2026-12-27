// 生涯模式的畫面（2026-12-07 第一版；2026-12-26 重做，暫時版）。規則在 model/career.js，資料在 data/career.js，劇情在 data/story.js、careerStory.js。
// 沒有進行中的生涯＝開始畫面＋校史室；進行中＝行事曆、場景（小人、邀約、宿敵）、目標列、這週的行動／事件／比賽；學年結束＝成績單。
// 原則：能用圖示、小人、進度條講的就不寫字；一次只問一件事。
import { $ } from '../core/dom.js';
import { CAR_ACT, CAR_AMB, CAR_BADGE, CAR_FIX, CAR_FIX_I, CAR_FIX_N, CAR_FIX_S, CAR_INVITE, CAR_LEGACY, CAR_MATES, CAR_MOOD, CAR_RIVALS, CAR_STAT, CAR_TERM, CAR_WEEKS, CAR_YEARS, CAR_YEAR_N } from '../data/career.js';
import { STAT } from '../data/characters.js';
import { artById, artFaceCss } from '../data/lobbyArt.js';
import { ROLE } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { CAR, carAccept, carAct, carAmb, carBook, carBoost, carBuddy, carCanNext, carChoose, carEvent, carGoal, carGraduate, carInvLine, carIsMatch, carJoin, carMatchDone, carMatches, carMateBoost, carMatesNow, carNew, carNextYear, carPower, carRisk, carRival, carRivalPower, carSave, carSchool, carTale, carTaleDone, carYear, errOf, ptsOf } from '../model/career.js';
import { aceChibi, aceFace, mateSvg } from './aceArt.js';
import { playStory } from './story.js';
import { playReveal } from './reveal.js';
import { cIcon, sceneArt } from './sceneArt.js';
import { STAT_COL, icon } from './icons.js';
import { SFX } from '../audio/synth.js';
import { artOfChar, chibiUrl } from '../data/lobbyArt.js';
import { STP, storyHas } from '../model/story.js';
import { storySwapMe } from '../model/storyCast.js';
import { prep } from '../model/lineup.js';
import { profCur } from '../model/profile.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { show } from './screens.js';

// pick 選到一半的行動、last／note 上一件事的結果、pops 跳出來的數字、react 選完之後的反應、news 比賽號外、after 回到這頁要播的劇情、got 剛拿到的徽章、wk 上次畫的週（換週時掃一下）
export const CRU={pick:'',last:[],note:'',mentor:'',act:'',pops:[],react:null,news:null,after:'',got:[],wk:0,quit:false,more:false,book:false};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nm=id=>(artById(id)||{name:id}).name, sign=n=>(n>0?'+':'')+n;
// 把規則回傳的「發生了什麼」寫成一句句中文
function outText(out){return (out||[]).map(o=>o[0]==='sta'?`體力 ${sign(o[1])}`:o[0]==='trust'?`教練信任 ${sign(o[1])}`:o[0]==='mood'?`幹勁 ${o[1]>0?'上升':'下降'}`:o[0]==='grow'?`${STAT[o[2]]||o[2]} ${sign(o[1])}`:o[0]==='bond'?`和${nm(o[2])}的默契 ${sign(o[1])}`:o[0]==='goal'?`★ 達成目標「${o[2]}」`:o[0]==='retry'?`重賽機會 ${sign(o[1])}`:o[0]==='injured'?'受傷了！這週白練，幹勁下降':o[0]==='flag'&&o[2]==='scout'?'下一場的評分提高一級':o[0]==='big'?'大成功！多練 2':o[0]==='inv'?`赴${nm(o[2])}的約`:o[0]==='up'?'以下剋上！':'').filter(Boolean);}
// 做完一件事跳出來的數字：圖示＋加減多少
function popsOf(out){return (out||[]).map(o=>{const k=o[0],n=o[1];if(k==='grow')return{i:o[2],c:STAT_COL[o[2]],t:`${STAT[o[2]]||''} ${sign(n)}`,up:n>0};if(k==='bond'){const a=artById(o[2]);return{f:o[2],c:a?a.color:'#fff',t:`默契 ${sign(n)}`,up:n>0};}
    if(k==='sta')return{i:'sta',c:'#62dc9a',t:sign(n),up:n>0};if(k==='mood')return{i:'mood',c:'#ff9a3c',t:n>0?'幹勁上升':'幹勁下降',up:n>0};if(k==='trust')return{i:'trust',c:'#ffc02e',t:sign(n),up:n>0};
    if(k==='retry')return{i:'retry',c:'#9ad8ff',t:`重賽 ${sign(n)}`,up:true};if(k==='goal')return{i:'star',c:'#ffc02e',t:'目標達成！',up:true,big:1};if(k==='amb')return{i:'star',c:'#ffc02e',t:'志願決定！',up:true,big:1};if(k==='big')return{i:'star',c:'#ff5fb0',t:'大成功！',up:true,big:1};if(k==='up')return{i:'star',c:'#ff5fb0',t:'以下剋上！',up:true,big:1};
    if(k==='injured')return{i:'sta',c:'#ff4f5e',t:'受傷了…',up:false,big:1};if(k==='flag'&&o[2]==='scout')return{i:'look',c:'#5ad1ff',t:'看穿下一隊',up:true};if(k==='rv')return{i:'mood',c:'#b46bff',t:'宿敵也變強了',up:false};return null;}).filter(Boolean);}
const myArt=()=>{const pf=profCur();return (pf&&artOfChar(pf.look))||artById('haru');};
// 小人：pose 不給＝平常那張打球的圖；'sit' 坐、'stand' 站（ui/aceArt.js 畫的，沒有這一位的就用原本的圖）
const chibi=(a,cls,pose)=>{const v=pose&&mateSvg(a.id,pose);return v?`<i class="cgCh ${cls||''}">${v}</i>`:`<i class="cgCh ${cls||''}" style="background-image:url(${chibiUrl(a)})"></i>`;};
// 哪個場景用什麼姿勢：體育館、比賽場練球，保健室、教室、社辦、合宿坐著，其他站著（不要在保健室扣球）
const POSE_BG={gym:'',eve:'',arena:'',final:'',infirm:'sit',class:'sit',club:'sit',camp:'sit',bus:'sit'},poseOf=(bg,k)=>{const p=POSE_BG[bg]===undefined?'stand':POSE_BG[bg];return p==='sit'&&k%2?'stand':p;};
// 第一輪的第 1～3 週，畫面一點一點打開：1＝只有三個大選項，2＝多了隊友、宿敵、這學期的目標，3＝全部。畢業過一次以後直接全部打開
export const carOpenLv=c=>CAR.gen||CAR.hall.length||carYear(c)>1?3:Math.min(3,c.week);
const LV_ACT={train:1,bond:1,rest:1,scrim:2,scout:3},LV_NEW={2:'隊友默契、宿敵、練習賽',3:'能力表、球探、今年的志願'};
const rvCol=R=>SCHOOLS[R.school].col;
const rvChibi=(R,cls)=>`<i class="cgCh cgFoe ${cls||''}" style="--rc:${rvCol(R)}">${aceChibi(R.name)}</i>`;
// 主角頭上的一句話：看現在最要緊的是什麼
function sayOf(c){const R=c.res,n=Object.keys(carMatches(c)).map(Number).find(w=>w>=c.week);if(R.sta<35)return '腿好重……';if(c.flags.hurt)return '腳踝還有點痛。';if(n===c.week+1&&!c.flags.scout)return '下週就比賽了！';if(R.mood>=5)return '今天什麼球都打得進！';if(R.mood<=2)return '……提不起勁。';if((c.inv||[]).length>1)return '兩個人……選誰？';if((c.inv||[]).length)return '';if(R.sta>=80)return '今天身體好輕！';
  return ['今天要做什麼呢？','再來一球！','大家都到了嗎？','手感還不錯。'][c.week%4];}
const bar=(v,max,col)=>`<u class="crBar"><i style="width:${Math.max(0,Math.min(100,v/max*100))}%;background:${col}"></i></u>`;
// 行事曆：比賽＝校徽、固定活動＝圖示、宿敵那週有火
function weeksHTML(c,me){let h='';const y=carYear(c),R=carRival(c);for(let w=1;w<=CAR_WEEKS;w++){const m=carMatches(c)[w],sc=m&&SCHOOLS[c.vs[w]],lg=c.log.filter(x=>x.w===w&&x.vs&&(x.y||1)===y).pop(),fx=(CAR_FIX[y]||{})[w],rv=sc&&R&&c.vs[w]===R.school;
    h+=`<i class="crW${w<c.week||c.done?' past':w===c.week?' now':''}${m?' mt':fx?' fx':''}${rv?' rv':''}${lg?lg.win?' win':' lose':''}" ${sc?`style="--sc:${sc.col}"`:''} data-wk="第 ${w} 週・${sc?(rv?'宿敵戰 ':'比賽 ')+esc(sc.name):fx?CAR_FIX_N[fx]:'平常的一週'}">${sc?esc(sc.name.slice(0,w===c.week?2:1)):fx?cIcon(CAR_FIX_I[fx])+(w===c.week?`<b>${CAR_FIX_S[fx]}</b>`:''):w}${w===c.week&&me?`<i class="cgMe" style="background-image:url(${chibiUrl(me)})"></i>`:''}</i>`;}return h;}
// 左邊：六項能力；右邊：隊友的臉（還沒加入的是剪影）和默契
function statsSide(c){const b=carBoost(c),mx=(2+carYear(c))*3;return `<div class="cgSt" title="每 3 點＝比賽能力 +1，${CAR_YEAR_N[carYear(c)]}每項最多 +${2+carYear(c)}">${CAR_STAT.map(k=>`<div style="--sc:${STAT_COL[k]}">${icon(k)}<b>${STAT[k]}</b><u><i style="width:${Math.min(100,(c.grow[k]||0)/mx*100)}%"></i></u><em>${b[k]?'+'+b[k]:''}</em></div>`).join('')}</div>`;}
function matesSide(c){const now=carMatesNow(c),iv=(c.inv||[]).map(v=>v.who);return `<div class="cgMt">${CAR_MATES.filter(m=>m!==c.skip).sort((a,b)=>carJoin(c,a)-carJoin(c,b)).map(m=>{const a=artById(m),n=c.bond[m]||0,j=carJoin(c,m);if(!now.includes(m))return `<div class="crMate lk" title="${CAR_YEAR_N[j]}加入"><i>？</i><span>${j}年級</span></div>`;
    return `<div class="crMate${n>=3?' hi':''}${iv.includes(m)?' iv':''}" style="--lb:${a?a.color:'#888'}" title="${esc(nm(m))}・默契 ${n}／5${n>=3?'（在你隊上時變強）':''}"><i style="${a?artFaceCss(a,1,.85):''}"></i><span>${Array.from({length:5},(_,i)=>`<u class="${i<n?'on':''}"></u>`).join('')}</span></div>`;}).join('')}</div>`;}
// 宿敵：剪影、兩邊戰力的拔河條、對戰紀錄
function rivalSide(c){const R=carRival(c);if(!R)return'';const met=(c.log||[]).some(x=>x.ev==='rv'),a=carPower(c),b=carRivalPower(c);if(!met)return `<div class="cgRv no" title="第 2 週會出現"><i class="q">？</i><div><b>誰在看你？</b><small>第 2 週</small></div></div>`;
  return `<div class="cgRv" style="--rc:${rvCol(R)}" title="${esc(R.name)}：你也在練，他也在練（戰力只用來比高下）"><i>${aceFace(R.name)}</i><div><b>${esc(R.name)}</b><span class="tug"><em>${a}</em><u><i style="width:${Math.round(a/(a+b)*100)}%"></i></u><em>${b}</em></span><small>${R.w} 勝 ${R.l} 敗</small></div></div>`;}
// 三張目標卡：這學期、今年的志願、下一場比賽
function goalHTML(c,lv){if(lv<2)return'';const g=carGoal(c),fx=g.fx||{},rw=[fx.mood?['mood','+'+fx.mood]:0,fx.sta?['sta','+'+fx.sta]:0,fx.trust?['trust','+'+fx.trust]:0,g.retry?['retry','+1']:0].filter(Boolean),A=carAmb(c),nx=Object.keys(carMatches(c)).map(Number).find(w=>w>=c.week),ns=nx&&SCHOOLS[c.vs[nx]],R=carRival(c),isR=ns&&R&&c.vs[nx]===R.school;
  const card=(cls,ic,h,t,v,n,x)=>`<div class="crGoal ${cls}"><i>${ic}</i><div><b>${h}</b><span>${esc(t)}</span>${n?bar(v,n,'currentColor'):''}</div><em>${x}</em></div>`;
  return `<div class="cgGoals">${card(g.ok?'ok':'',g.ok?icon('star'):icon('tac'),'這學期',g.t,g.ok?g.n:g.now,g.n,g.ok?'達成':`${g.now}/${g.n}<small>${rw.map(r=>icon(r[0])+r[1]).join('')}</small>`)}${lv<3?'':A?card('am'+(A.ok?' ok':''),cIcon(A.i),'今年的志願',A.t,A.now,A.n,A.ok?'達成':`${A.now}/${A.n}`):card('am wait',cIcon('flag'),'今年的志願','這週結束時決定',0,0,'？')}${ns?card('nx'+(isR?' rv':''),`<u class="mc" style="--sc:${ns.col}">${esc(ns.name.slice(0,1))}</u>`,isR?'宿敵戰':'下一場',isR?R.name:ns.name,0,0,nx===c.week?'今天':`${nx-c.week}<small>週後</small>`):''}</div>`;}
// 選項會動到什麼：用圖示透露方向；有後續的多一個「…？」
function hintOf(o){const f=o.fx||{},L=[];for(const g of [f.grow,f.grow2])if(g)L.push(['u',g[0]==='any'?icon('star'):icon(g[0]),g[1],STAT[g[0]]||'能力']);const two=f.bond&&f.bond2&&!artById(f.bond[0])&&!artById(f.bond2[0]);if(two)L.push(['u',icon('team'),f.bond[1],'兩人默契']);else for(const b of [f.bond,f.bond2])if(b){const a=artById(b[0]);L.push([b[1]>0?'u':'d',a?`<i class="fc" style="--lb:${a.color};${artFaceCss(a,1,.85)}"></i>`:icon('team'),b[1],'默契']);}
  if(f.trust)L.push([f.trust>0?'u':'d',icon('trust'),f.trust,'信任']);if(f.mood)L.push([f.mood>0?'u':'d',icon('mood'),f.mood,'幹勁']);if(f.amb){const x=(CAR_AMB[f.amb]||{}).fx||{};return '<small>做到了：</small>'+hintOf({fx:x});}if(f.sta)L.push([f.sta>0?'u':'d',icon('sta'),f.sta,'體力']);
  return L.map(x=>`<em class="${x[0]}">${x[1]}<s>${x[3]}</s> ${x[2]>0?'+':'−'}${Math.abs(x[2])}</em>`).join('')+(f.later?'<em class="lt" title="之後會有事發生">之後…？</em>':'');}
const evText=(c,t)=>String(t).replace(/{宿敵}/g,(carRival(c)||{}).name||'宿敵').replace(/{夥伴}/g,nm(carBuddy(c)));
function sugOf(c,lv){const R=c.res,iv=c.inv||[],next=Object.keys(carMatches(c)).map(Number).some(w=>w===c.week+1);
  if(R.sta<45||c.flags.hurt)return {say:R.sta<45?'腿好重……先睡飽再說。':'腳踝還在痛。',id:'rest',t:'休息'};
  if(iv.length)return {say:iv.length>1?'兩個人都在等你。':'有人在等你。',inv:1};
  if(lv>=3&&next&&!c.flags.scout)return {say:'下週就比賽了，不知道對面是誰。',id:'scout',t:'去看對手練球'};
  return {say:R.sta>=80?'今天全身都是力氣。':'球已經在手上了。',id:'train',t:'去練球'};}
function panelHTML(c){
  const tl=carTale(c),lv=carOpenLv(c);
  if(tl&&!c.pend&&(CRU.react||CRU.news))return '<div class="cgOpts n1"><button class="cgEv" id="crNext"><b>繼續 ▶</b></button></div>';   /* 先看完剛才的反應，隊友再來找你 */
  if(tl&&!c.pend)return `<div class="cgOpts n2"><button class="cgEv big" id="crTale">${cIcon('heart')}<b>過去聽聽</b></button><button class="cgEv dim" id="crTaleSkip"><b>今天先回家</b><span>獎勵照拿</span></button></div>`;
  const ev=carEvent(c);
  if(ev)return `<div class="cgOpts n${ev.opts.length}">${ev.opts.map((o,k)=>`<button class="cgEv" data-ev="${k}" style="--k:${k}">${o.i?cIcon(o.i):''}<b>${esc(evText(c,o.t))}</b><span>${hintOf(o)}</span></button>`).join('')}</div>`;
  if(carIsMatch(c)){const sc=SCHOOLS[carSchool(c)]||{name:'？',col:'#888',theme:''},l=c.log[c.log.length-1],lost=c.flags.lost&&l&&l.vs&&!l.win&&l.w===c.week&&(l.y||1)===carYear(c),R=carRival(c),rv=R&&R.school===carSchool(c);
    return `<div class="crMt" style="--sc:${sc.col}"><b class="crCrest">${esc(sc.name.slice(0,1))}</b><div><small>${rv?'宿敵戰':'正式比賽'}${lost?'・再戰':''}</small><h3>${esc(sc.name)}</h3><span>${c.flags.scout?`<em class="ok">${icon('look')}已看穿</em>`:''}<em>${icon('retry')}重賽 ×${c.retry}</em></span></div>${lost?`<button class="mb" id="crAccept">帶著這場往前走<small>能力 +2，重賽機會還你</small></button>`:''}<button class="mb big" id="crGo">${lost?'再戰 ▶':'出賽 ▶'}</button></div>`;}
  const risk=Math.round(carRisk(c)*100),iv=c.inv||[],FX={train:[['pow','能力','u'],['sta','-22','d']],scrim:[['trust','+6','u'],['team','+1','u'],['sta','-18','d']],bond:[['team','+1','u'],['mood','+1','u'],['sta','+5','u']],scout:[['look','評分','u'],['trust','+3','u'],['sta','-5','d']],rest:[['sta','+40','u']]},IC={train:'pow',scrim:'ball',bond:'team',scout:'look',rest:'rest'};
  const face=v=>{const a=artById(v.who);return `<i class="ivF" style="--lb:${a.color};${artFaceCss(a,1,.85)}"></i>`;};
  if(CRU.pick==='train')return `<div class="crSub cgPick"><button class="tb" data-act="train" aria-label="返回">←</button>${CAR_STAT.map(k=>`<button class="cgOpt" data-arg="${k}" style="--sc:${STAT_COL[k]}">${icon(k)}<b>${STAT[k]}</b>${bar(c.grow[k]||0,(2+carYear(c))*3,STAT_COL[k])}${iv.filter(v=>v.act==='train'&&v.arg===k).map(face).join('')}</button>`).join('')}</div>`;
  if(CRU.pick==='bond')return `<div class="crSub cgPick mt"><button class="tb" data-act="bond" aria-label="返回">←</button>${carMatesNow(c).map(m=>{const a=artById(m);return `<button class="cgOpt ch" data-arg="${m}" style="--sc:${a.color}"><i style="background-image:url(${chibiUrl(a)})"></i><b>${esc(nm(m))}</b><small>${'♥'.repeat(c.bond[m]||0)||'—'}</small>${iv.some(v=>v.act==='bond'&&v.who===m)?'<strong class="ivT">有約</strong>':''}</button>`;}).join('')}</div>`;
  const G=lv>1?sugOf(c,lv):null,fxOf=id=>`<span class="cgFx">${FX[id].map(([k,t,d])=>`<em class="${d}">${icon(k)}${t}</em>`).join('')}</span>`,nw=LV_NEW[c.week]&&lv===c.week&&!CAR.gen&&!CAR.hall.length&&carYear(c)===1;
  const big=!G?'':G.inv?iv.map((v,k)=>`<button class="cgBig" data-inv="${k}" style="--lb:${artById(v.who).color}">${face(v)}<b>${v.act==='train'?`跟${esc(nm(v.who))}練${STAT[v.arg]}`:`跟${esc(nm(v.who))}出去`}</b>${fxOf(v.act)}</button>`).join(''):`<button class="cgBig" data-act="${G.id}"><i class="cgI">${icon(IC[G.id])}</i><b>${G.t}</b>${fxOf(G.id)}</button>`;
  return `<div class="cgAsk l${lv}"><b>這週要做什麼？</b><span>${G?G.say:'選一個，就過一週'}</span></div>${G?`<div class="cgMain n${G.inv?iv.length:1}${CRU.more?' open':''}">${CRU.more?'':big}<button class="cgElse${nw?' nw':''}" id="crElse" aria-expanded="${!!CRU.more}">${CRU.more?'收起來':'做別的事'}${nw&&!CRU.more?'<em>新</em>':''}</button></div>`:''}<div class="crActs cgActs${G&&!CRU.more?' shut':''} k${lv<2?3:lv<3?4:5}">${Object.keys(CAR_ACT).filter(id=>LV_ACT[id]<=lv).map(id=>{const A=CAR_ACT[id];return `<button class="crAct a-${id}" data-act="${id}" title="${esc(A.desc)}"><i class="cgI">${icon(IC[id])}</i><b>${A.name}</b><span class="cgFx">${FX[id].map(([k,t,d])=>`<em class="${d}">${icon(k)}${t}</em>`).join('')}</span>${A.injury&&risk?`<strong>受傷 ${risk}%</strong>`:''}${iv.filter(v=>v.act===id).map(face).join('')}</button>`;}).join('')}</div>`;}
// 比賽號外：一張歪歪的校刊頭版
function newsHTML(c){const n=CRU.news;if(!n)return'';const sc=SCHOOLS[n.vs]||{name:'？',col:'#888'},R=carRival(c),hd=n.rv?n.win?`${R.nick}，追不上了`:`${R.nick}，擋在前面`:n.win?{S:'一人撐起全場！',A:'新星，點亮體育館',B:'一分一分，拿下來',C:'驚險過關！',D:'贏了就是贏了'}[n.grade]:{S:'雖敗猶榮',A:'只差一步',B:'下次一定',C:'有點痛的一天',D:'今天不想說話'}[n.grade];
  return `<div class="cgNews ${n.win?'win':'lose'}" style="--sc:${sc.col}"><small>校刊號外　第 ${n.w} 週</small><h3>${esc(hd)}</h3><div>${n.rv?rvChibi(R,'mini'):`<b class="crCrest">${esc(sc.name.slice(0,1))}</b>`}<i style="background-image:url(${chibiUrl(myArt())})"></i></div><p>${n.win?'勝':'敗'}　對 ${esc(sc.name)}</p><strong class="g${n.grade}">${n.grade}</strong></div>`;}
// ── 開始畫面：校史室 ──
const badgeHTML=(b,on,nw)=>`<div class="bdg${on?' on':''}${nw?' nw':''}" title="${esc(b.d)}"><i>${cIcon(on?b.i:'lock')}</i><b>${esc(on?b.n:'？？？')}</b><small>${esc(b.d)}</small></div>`;
function hallHTML(){const n=CAR.book.length,got=CRU.got;let h='';
  h+=`<div class="hsR"><h4>校史室<small>第 ${CAR.gen+1} 代</small></h4><div class="hsL">${CAR_LEGACY.map(g=>`<span class="${n>=g.n?'on':''}" title="${esc(g.t)}">${icon(g.i)}<b>${esc(g.t.replace('開局',''))}</b><em>${n>=g.n?'✓':cIcon('trophy')+g.n}</em></span>`).join('')}</div>
    <div class="hsB">${CAR_BADGE.slice().sort((a,b)=>CAR.book.includes(b.id)-CAR.book.includes(a.id)).map(b=>badgeHTML(b,CAR.book.includes(b.id),got.includes(b.id))).join('')}</div></div>`;
  if(CAR.hall.length)h+=`<h4>畢業照<small>${CAR.hall.length} 張</small></h4><div class="crHall">${CAR.hall.map(g=>{const p=g.pal&&artById(g.pal);return `<div class="crCard r${g.rank}"><b>${g.rank}</b><div><strong>${esc(g.name)}</strong><small>${g.to?esc(g.to):`${CAR_YEAR_N[g.year||1]}・${(ROLE[g.role]||{}).name||''}`}</small><span style="color:${STAT_COL[g.best]||'inherit'}">${icon(g.best)} ${STAT[g.best]||''}　${icon('ball')} ${g.wins} 勝${g.rival&&CAR_RIVALS[g.rival]?`　${cIcon('fire')} ${g.rw}：${g.rl}`:''}</span></div>${p?`<i class="hp" title="最好的隊友：${esc(p.name)}" style="background-image:url(${chibiUrl(p)})"></i>`:''}</div>`;}).join('')}</div>`;return h;}
const whoHTML=()=>{const pf=profCur();return `${esc(pf?pf.name:'你')}・${(ROLE[prep.role]||{}).name||prep.role}`;};
function startHTML(){const nx=CAR_LEGACY.find(g=>CAR.book.length<g.n);
  return `<div class="crStart"><div class="scn crHero" data-bg="gym"><div class="stBg art">${sceneArt('gym')}</div>${['akane','gaku','mio','haru','momo','sora','jin'].map((m,k)=>`<i class="cgCh" style="--k:${k};background-image:url(${chibiUrl(artById(m))})"></i>`).join('')}<div class="crHt"><h3>${CAR.gen?'新的一代':'三年，從這裡開始'}</h3><button class="mb big" id="crNew">入學 ▶</button></div></div>
    <ol class="crHow v2"><li>${cIcon('cal')}<b>每週一件事</b><span>練習、赴約、休息</span></li><li>${cIcon('fire')}<b>有人也在變強</b><span>宿敵，每年碰頭一次</span></li><li>${cIcon('trophy')}<b>第 4、8、12 週</b><span>練出來的，帶上場打</span></li></ol>
    <div class="crBar2"><span class="who">${icon('ball')} ${whoHTML()}</span>${CAR.hall.length?`<span class="mt0">誰來帶你？</span><button class="pill" data-mentor="" aria-pressed="${!CRU.mentor}">自己來</button>${CAR.hall.slice(0,5).map(g=>`<button class="pill" data-mentor="${g.id}" aria-pressed="${CRU.mentor===g.id}">${esc(g.name)} ${icon(g.best)}+3</button>`).join('')}`:''}${nx&&CAR.book.length?`<span class="nx">再 ${nx.n-CAR.book.length} 個徽章 → ${esc(nx.t)}</span>`:''}</div>${hallHTML()}</div>`;}
// ── 學年成績單 ──
function gradHTML(c){const pf=profCur(),g=carGraduate(c,pf?pf.name:'我的角色'),y=carYear(c),R=carRival(c),A=carAmb(c),up=carCanNext(c),L=c.log.filter(x=>x.vs&&(x.y||1)===y),got=CRU.got,j=CAR_MATES.filter(m=>m!==c.skip&&carJoin(c,m)===y+1);
  return `<div class="crGrad v2 r${g.rank}"><div class="crGA"><i class="crGC" style="background-image:url(${chibiUrl(myArt())})"></i><small>${c.early?'提前畢業':up?CAR_YEAR_N[y]+'結束':'畢業'}</small><b class="crRank">${g.rank}</b><h3>${esc(g.name)}</h3><p>${g.score} 分</p></div><div class="crGB">
      <div class="grM">${L.map(x=>{const s=SCHOOLS[x.vs]||{name:'？',col:'#888'};return `<span class="${x.win?'w':'l'}" style="--sc:${s.col}"><b class="crCrest">${esc(s.name.slice(0,1))}</b><em>${x.win?'勝':'敗'}　${x.grade}</em></span>`;}).join('')}${A?`<span class="am ${A.ok?'w':'l'}">${cIcon(A.i)}<em>${esc(A.t)}</em><strong>${A.ok?'達成！':'差一點'}</strong></span>`:''}</div>
      <div class="crSt">${CAR_STAT.map(k=>`<span style="color:${STAT_COL[k]}">${icon(k)} ${STAT[k]}</span>${bar(g.grow[k]||0,(2+y)*3,STAT_COL[k])}<em>${g.grow[k]||0}</em>`).join('')}</div>
      <div class="grP">${g.pal?`<span>${chibi(artById(g.pal),'mini')}<em>最好的隊友<b>${esc(nm(g.pal))}</b></em></span>`:''}${R?`<span>${rvChibi(R,'mini')}<em>宿敵 ${R.w} 勝 ${R.l} 敗<b>${esc(R.name)}</b></em></span>`:''}${up&&j.length?`<span>${j.map(m=>`<i class="cgCh mini unk" style="background-image:url(${chibiUrl(artById(m))})"></i>`).join('')}<em>明年加入<b>？？？</b></em></span>`:''}</div>
      ${got.length?`<div class="grB">${got.map(id=>badgeHTML(CAR_BADGE.find(b=>b.id===id),1,1)).join('')}</div>`:''}
      <div class="crOpts row">${up?`<button class="mb big" id="crUp">升上${CAR_YEAR_N[y+1]} ▶</button>`:''}<button class="mb${up?'':' big'}" id="crKeep">${c.early?'收進校史室 ▶':up?'轉學，結束這一輪':'畢業 ▶'}</button></div></div></div>`;}
export function renderCareer(){const box=$('crBody');if(!box)return;const c=CAR.cur;
  if(CRU.after){const id=CRU.after;CRU.after='';if(c&&!(c.told||[]).includes(id)){c.told.push(id);carSave();setTimeout(()=>playStory(id,null),450);}}
  if(!c){box.innerHTML=startHTML();return;}
  if(c.done){const nw=carBook(c);if(nw.length){CRU.got=nw;carSave();}box.innerHTML=gradHTML(c);return;}
  const R=c.res,term=CAR_TERM[Math.min(2,Math.floor((c.week-1)/4))],me=myArt(),ev=carEvent(c),tl0=!c.pend&&carTale(c),tl=!(CRU.react||CRU.news)&&tl0,re=!ev&&!tl&&CRU.react,lv=carOpenLv(c),gw=ev?ev.who:tl?tl.split('.')[0]:re?re.who:'',tn=tl&&+tl.split('.')[1]>2?1:0,ga=gw&&artById(gw),mt=carIsMatch(c)&&!ev&&!tl,rv=carRival(c),rvOn=(ev&&ev.rival)||(re&&re.rival)||(mt&&rv&&rv.school===carSchool(c)&&!re);
  const SCN={train:'gym',scrim:'gym',bond:'street',scout:'bus',rest:'club'},bg=re&&re.bg?re.bg:mt?'arena':tl?'eve':ev?ev.bg||'gym':SCN[CRU.act]||'gym',iv=lv>1&&!ev&&!tl&&!mt&&!re&&!CRU.pick&&!CRU.news?c.inv||[]:[],used=[gw,...iv.map(v=>v.who)];
  const also=ev&&ev.also||[],pals=carMatesNow(c).filter(m=>!used.includes(m)&&artById(m)!==me).sort((a,b)=>also.includes(b)-also.includes(a)||(c.bond[b]||0)-(c.bond[a]||0)).slice(0,rvOn||ga?2:Math.max(0,2-iv.length)),pops=CRU.pops,wk=c.week+carYear(c)*100,turn=CRU.wk!==wk;CRU.wk=wk;
  const talk=ev?{n:ga?(/^「/.test(ev.text)?nm(gw):''):ev.rival?rv.name:ev.id==='amb'?'黑板':'',t:evText(c,ev.text),c:ga?ga.color:ev.rival?rvCol(rv):'#ffc02e'}:tl?{n:nm(gw),t:((CAR_INVITE[gw]||{}).tale||['「……等一下，有空嗎？」'])[tn],c:ga.color}:re?{n:ga&&/^「/.test(re.t)?nm(gw):re.rival&&/^「/.test(re.t)?rv.name:'',t:re.t,c:ga?ga.color:re.rival?rvCol(rv):'#fff',re:1}:null;
  box.innerHTML=`<div class="cg v2 lv${lv}${pops.length?' ran a-'+CRU.act:''}${ev||tl?' ev':''}${re?' re':CRU.news&&!ev&&!tl?' re nw':''}${iv.length?' iv'+iv.length:''}${CRU.pick||CRU.more?' pk':''}">
    <div class="cgHud"><div class="cgWk"><small>${CAR_YEAR_N[carYear(c)]}・${term}</small><b>${c.week}<em>週</em></b></div><div class="crWeeks cgTrack">${weeksHTML(c,me)}</div>
      <div class="cgRes l${lv}"><span class="${R.sta<50?'low':''}" title="體力：低於 50 硬練會受傷" style="--rc:#62dc9a">${icon('sta')}<small>體力</small><u><i style="width:${R.sta}%"></i></u><b>${R.sta}</b></span><span class="md m${R.mood}" title="幹勁：越高練得越多" style="--rc:#ff9a3c">${icon('mood')}<small>幹勁</small><b>${CAR_MOOD[R.mood]}</b></span><button class="cgBk${CRU.book?' on':''}" id="crBook" aria-expanded="${!!CRU.book}">${CRU.book?'關上':'筆記'}</button></div></div>
    <div class="cgNW"><div class="cgNote"${CRU.book?'':' hidden'}><div class="cgNL">${goalHTML(c,lv)}${lv<3?'':statsSide(c)}</div><div class="cgNR"><div class="cgRes nt">${lv<2?'':`<span title="教練信任：60 以上練習多 +1" style="--rc:#ffc02e">${icon('trust')}<small>信任</small><u><i style="width:${R.trust}%"></i></u><b>${R.trust}</b></span>`}${lv<3?'':`<span title="重賽機會" style="--rc:#9ad8ff">${icon('retry')}<small>重賽</small><b>${c.retry} 次</b></span>`}</div>${lv<2?'':`<div class="cgRt">${matesSide(c)}${rivalSide(c)}</div>`}${CRU.last.length?`<div class="crLog cgLog">${CRU.note?`<b>${esc(CRU.note)}</b>`:''}${CRU.last.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}<button class="tb" id="crQuit">${CRU.quit?'真的要放棄？再按一次':'放棄這一輪'}</button></div></div></div>
    <div class="scn cgScn" data-bg="${bg}"><div class="stBg art">${sceneArt(bg)}</div>
      <div class="cgStage">${pals.map((m,k)=>chibi(artById(m),'pal p'+k,poseOf(bg,k+1))).join('')}${chibi(me,'me',poseOf(bg,0))}${ga&&ga!==me?chibi(ga,'guest',poseOf(bg,1)):''}${rvOn&&!ga?rvChibi(rv,'guest'):''}${iv.map((v,k)=>artById(v.who)===me?'':chibi(artById(v.who),'inv i'+k,POSE_BG[bg]===''?'':'stand')).join('')}${talk||mt||iv.length||CRU.news||!sayOf(c)?'':`<div class="cgSay">${esc(sayOf(c))}</div>`}</div>
      ${iv.map((v,k)=>{const a=artById(v.who);return `<button class="cgInv i${k}" data-inv="${k}" style="--lb:${a.color}"><b>${esc(nm(v.who))}</b>${esc(carInvLine(v))}<span>${icon('team')}<em>默契 +1</em></span></button>`;}).join('')}
      ${talk?`<div class="cgTalk v2${talk.re?' re':''}" style="--lb:${talk.c}">${talk.n?`<b>${esc(talk.n)}</b>`:''}<p>${esc(talk.t)}</p></div>`:''}${CRU.news&&!talk?newsHTML(c):''}
      ${pops.length?`<div class="cgPops">${pops.map((p,k)=>`<span class="${p.up?'up':'dn'}${p.big?' big':''}" style="--pc:${p.c};--k:${k}">${p.f&&artById(p.f)?`<i class="fc" style="--lb:${p.c};${artFaceCss(artById(p.f),1,.85)}"></i>`:icon(p.i)}${esc(p.t)}</span>`).join('')}</div>`:''}
      ${turn&&!talk&&!CRU.book?`<div class="cgTurn"><b>第 ${c.week} 週</b>${mt?'<small>比賽日</small>':''}</div>`:''}</div>
    <div class="cgDock">${panelHTML(c)}</div>
    </div>`;CRU.pops=[];}
// 記下這次做了什麼、跳出哪些數字，順便出聲音
function did(act,note,out){CRU.act=act;CRU.note=note;CRU.last=outText(out);CRU.pops=popsOf(out);CRU.react=null;CRU.news=null;CRU.quit=false;CRU.more=false;CRU.book=false;const good=CRU.pops.some(p=>p.big&&p.up);try{(good?SFX.talent:act==='train'||act==='scrim'?SFX.spike:SFX.call)();}catch(e){}}
// 做一件事 → 存檔 → 有劇情的事件（宿敵）先播劇情再讓玩家選
function carDo(c,id,arg){const w=c.week,r=carAct(c,id,arg);if(!r.ok)return;did(id,`第 ${w} 週：${CAR_ACT[id].name}`,r.out);CRU.pick='';carSave();renderCareer();const e=carEvent(c);if(e&&e.scene)setTimeout(()=>{if(CAR.cur===c&&c.pend)playStory(e.scene,null);},700);}
function startMatch(){const c=CAR.cur;if(!c||!carIsMatch(c))return;CRU.news=null;CRU.react=null;MATCH.mode='tour';MATCH.school=carSchool(c);MATCH.career=true;MATCH.boost=carBoost(c);MATCH.mateBoost=carMateBoost(c);show('vPrep');}
// 結算畫面呼叫：這一場是生涯的比賽就記進去，回傳要顯示的一句話；不是就回 null
export function careerAfter(win){const c=CAR.cur;if(!(MATCH.mode==='tour'&&MATCH.career)||!c||c.done||!carIsMatch(c))return null;
  const h=(WORLD.players||[]).find(p=>p.human)||WORLD.human||{},o=h.ms||{},pts=ptsOf(o),err=errOf(o),w=c.week,vs=carSchool(c),r=carMatchDone(c,{win,pts,err});carSave();
  CRU.pick='';CRU.act='';CRU.react=null;CRU.note=`正式比賽：${win?'贏了':'輸了'}・評分 ${r.grade}`;CRU.last=outText(r.out);CRU.pops=popsOf(r.out);CRU.news={w,vs,win:!!win,grade:r.grade,rv:!!r.rival};if(r.rival){const y0=carYear(c);CRU.after=`rv.${c.rival.id}.${win?'win':'lose'}${y0>1?y0:''}`;};MATCH.career=false;
  return `生涯・評分 ${r.grade}（你得 ${pts} 分、失誤 ${err}）`+(r.retry?`　可以重賽，還剩 ${c.retry} 次。`:c.done?'　學年結束！':'');}
// 升年級：開學劇情 → 新夥伴的劇情 → 登場動畫
// 主角長得像某位隊友時，開學、升年級、畢業的劇情裡那位的戲改由另一位說（不然會看到自己跟自己講話）
const castSteps=(c,id)=>c&&c.skip&&storyHas(id)?storySwapMe(id,c.skip):undefined;
function yearUp(c){const y=carYear(c);playStory('career.y'+y,()=>{const L=CAR_MATES.filter(m=>m!==c.skip&&carJoin(c,m)===y),rv=()=>{if(!STP.off&&L.length)playReveal(L.map(m=>({art:artById(m),rar:2,tag:CAR_YEAR_N[y]+'　新夥伴'})),null);};if((y===2?['hikari','nagi']:['yuki','saku']).includes(c.skip))rv();else playStory('career.join'+y,rv,{extra:{sub:c.sub==='saku'},steps:castSteps(c,'career.join'+y)});},{steps:castSteps(c,'career.y'+y)});}
const CRU0={pick:'',last:[],note:'',act:'',pops:[],react:null,news:null,after:'',got:[],quit:false,more:false,book:false};
export function init_ui_career(){const pg=$('vCareer');if(!pg)return;
  pg.addEventListener('click',e=>{const c=CAR.cur,t=e.target;
    const mt=t.closest('[data-mentor]');if(mt){CRU.mentor=mt.dataset.mentor;renderCareer();return;}
    if(t.closest('#crNew')){CAR.cur=carNew(prep.role,(Date.now()^(Math.random()*1e9))|0,CAR.hall.find(g=>g.id===CRU.mentor),{me:myArt().id,badges:CAR.book.length,not:(CAR.hall[0]||{}).rival});Object.assign(CRU,CRU0,{mentor:''});carSave();renderCareer();playStory('career.start',null,{once:true,steps:castSteps(CAR.cur,'career.start')});return;}
    if(!c)return;
    if(t.closest('#crUp')){if(carNextYear(c)){Object.assign(CRU,CRU0);carSave();renderCareer();yearUp(c);}return;}
    if(t.closest('#crKeep')){const pf=profCur(),g=carGraduate(c,pf?pf.name:'我的角色'),full=!c.early&&carYear(c)>=CAR_YEARS;
      if(full){CAR.gen++;if(g.pal&&!CAR.pals.includes(g.pal))CAR.pals.push(g.pal);}CRU.got=CRU.got.concat(carBook(c));
      CAR.hall.unshift(g);CAR.hall=CAR.hall.slice(0,12);CAR.cur=null;Object.assign(CRU,CRU0,{got:CRU.got});carSave();renderCareer();
      const eid='career.end.'+(c.early?'C':!full?'mid':g.rank==='C'?'B':g.rank);playStory(eid,()=>{if(full&&g.pal)playStory('career.pal.'+g.pal,()=>{if(g.rival)playStory(`rv.${g.rival}.end`,null);},{steps:castSteps(c,'career.pal.'+g.pal)});},{steps:castSteps(c,eid)});return;}
    if(t.closest('#crQuit')){const q=CRU.quit;if(q){CAR.cur=null;Object.assign(CRU,CRU0);carSave();}else CRU.quit=true;renderCareer();return;}
    {const go=t.closest('#crTale');if(go||t.closest('#crTaleSkip')){const id=carTale(c);if(!id)return;const end=()=>{if(carTale(c)!==id)return;did('bond',`${nm(id.split('.')[0])}的故事`,carTaleDone(c));carSave();renderCareer();};if(go)playStory('bond.'+id,end,{force:true,steps:castSteps(c,'bond.'+id)});else end();return;}}
    {const k=t.closest('.crW');pg.querySelectorAll('.crW.tip').forEach(x=>{if(x!==k)x.classList.remove('tip');});if(k){k.classList.toggle('tip');return;}}   // 點行事曆的格子：下面跳出那一週是什麼
    if(t.closest('#crBook')){CRU.book=!CRU.book;CRU.quit=false;renderCareer();return;}
    if(t.closest('#crElse')){CRU.more=!CRU.more;renderCareer();return;}
    if(t.closest('#crNext')){CRU.react=null;CRU.news=null;CRU.last=[];CRU.note='';renderCareer();return;}
    if(t.closest('#crGo')){startMatch();return;}
    if(t.closest('#crAccept')){const r=carAccept(c);if(r.ok){did('train','帶著這場往前走',r.out);carSave();renderCareer();}return;}
    const ev=t.closest('[data-ev]');if(ev){const e0=carEvent(c),k=+ev.dataset.ev;if(!e0)return;const r=carChoose(c,k);did(CRU.act,evText(c,e0.opts[k].t),r.out);CRU.react=r.r?{t:r.r,who:r.who,rival:r.rival,bg:e0.bg}:null;CRU.pick='';carSave();renderCareer();return;}
    const iv=t.closest('[data-inv]');if(iv){const v=(c.inv||[])[+iv.dataset.inv];if(v)carDo(c,v.act,v.arg);return;}
    const arg=t.closest('[data-arg]');if(arg&&(CRU.pick==='train'||CRU.pick==='bond')){carDo(c,CRU.pick,arg.dataset.arg);return;}
    const a=t.closest('[data-act]');if(a){const id=a.dataset.act;CRU.react=null;CRU.news=null;if(id==='train'||id==='bond'){CRU.pick=CRU.pick===id?'':id;renderCareer();return;}carDo(c,id);return;}
    if((CRU.react||CRU.news)&&t.closest('.cgScn')){CRU.react=null;CRU.news=null;renderCareer();}});}
