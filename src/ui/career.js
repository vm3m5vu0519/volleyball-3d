// 生涯模式「一學年」的畫面（2026-12-07，暫時版）。規則在 model/career.js，資料在 data/career.js。
// 沒有進行中的生涯＝開始畫面＋名人堂；進行中＝週曆、資源、成長、隊友默契、這週的行動／事件／比賽；結束＝畢業球員卡。
import { $ } from '../core/dom.js';
import { CAR_ACT, CAR_MATCH, CAR_MATES, CAR_MOOD, CAR_STAT, CAR_TERM, CAR_WEEKS } from '../data/career.js';
import { STAT } from '../data/characters.js';
import { artById, artFaceCss } from '../data/lobbyArt.js';
import { ROLE } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { CAR, carAct, carBoost, carChoose, carEvent, carGraduate, carIsMatch, carMatchDone, carNew, carRank, carRisk, carSave, carSchool, carScore } from '../model/career.js';
import { prep } from '../model/lineup.js';
import { profCur } from '../model/profile.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { show } from './screens.js';

export const CRU={pick:'',last:[],note:''};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nm=id=>(artById(id)||{name:id}).name, sign=n=>(n>0?'+':'')+n;
// 把規則回傳的「發生了什麼」寫成一句句中文
function outText(out){return (out||[]).map(o=>o[0]==='sta'?`體力 ${sign(o[1])}`:o[0]==='trust'?`教練信任 ${sign(o[1])}`:o[0]==='mood'?`幹勁 ${o[1]>0?'上升':'下降'}`:o[0]==='grow'?`${STAT[o[2]]||o[2]} ${sign(o[1])}`:o[0]==='bond'?`和${nm(o[2])}的默契 ${sign(o[1])}`:o[0]==='injured'?'受傷了！這週白練，幹勁下降':o[0]==='flag'&&o[2]==='scout'?'下一場的評分提高一級':'').filter(Boolean);}
const bar=(v,max,col)=>`<u class="crBar"><i style="width:${Math.max(0,Math.min(100,v/max*100))}%;background:${col}"></i></u>`;
function weeksHTML(c){let h='';for(let w=1;w<=CAR_WEEKS;w++){const m=CAR_MATCH[w],sc=m&&SCHOOLS[c.vs[w]],lg=c.log.filter(x=>x.w===w&&x.vs).pop();
    h+=`<i class="crW${w<c.week||c.done?' past':w===c.week?' now':''}${m?' mt':''}${lg?lg.win?' win':' lose':''}" ${sc?`style="--sc:${sc.col}"`:''} title="第 ${w} 週${sc?'：對 '+sc.name:''}">${sc?esc(sc.name.slice(0,1)):w}</i>`;}return h;}
function leftHTML(c){const b=carBoost(c);
  return `<h4>本輪成長<small>每 3 點＝比賽能力 +1（每項最多 +3）</small></h4><div class="crSt">${CAR_STAT.map(k=>`<span>${STAT[k]}</span>${bar(c.grow[k]||0,9,'var(--mc)')}<em>${c.grow[k]||0}${b[k]?`<b>+${b[k]}</b>`:''}</em>`).join('')}</div>
    <h4>隊友默契</h4><div class="crMates">${CAR_MATES.map(m=>{const a=artById(m);return `<div class="crMate" style="--lb:${a?a.color:'#888'}"><i style="${a?artFaceCss(a,1,.85):''}"></i><b>${esc(nm(m))}</b><span>${'●'.repeat(c.bond[m]||0)}${'○'.repeat(5-(c.bond[m]||0))}</span></div>`;}).join('')}</div>`;}
function panelHTML(c){
  const ev=carEvent(c);
  if(ev){const a=ev.who&&artById(ev.who);return `<div class="crEv" style="--lb:${a?a.color:'var(--mc)'}">${a?`<i class="crEvF" style="${artFaceCss(a,1,.8)}"></i>`:'<i class="crEvF no">！</i>'}<div><small>事件</small><p>${esc(ev.text)}</p></div></div>
      <div class="crOpts">${ev.opts.map((o,k)=>`<button class="mb" data-ev="${k}">${esc(o.t)}</button>`).join('')}</div>`;}
  if(carIsMatch(c)){const sc=SCHOOLS[carSchool(c)]||{name:'？',col:'#888',theme:''},lost=c.flags.lost&&c.log.length&&c.log[c.log.length-1].vs&&!c.log[c.log.length-1].win;
    return `<div class="crMt" style="--sc:${sc.col}"><b class="crCrest">${esc(sc.name.slice(0,1))}</b><div><small>第 ${c.week} 週・正式比賽${lost?'（重賽）':''}</small><h3>${esc(sc.name)}</h3><span>${esc(sc.theme||'')}的球隊${c.flags.scout?'・已球探（評分提高一級）':''}</span></div></div>
      <p class="sub">打贏才能往下一個學期；輸了可以重賽，還剩 ${c.retry} 次。重賽用完再輸就提前畢業。這一輪練出來的能力加成會帶上場。</p>
      <div class="crOpts"><button class="mb big" id="crGo">出賽 ▶</button></div>`;}
  const risk=Math.round(carRisk(c)*100),sub=CRU.pick==='train'?`<div class="crSub"><span>練哪一項？</span>${CAR_STAT.map(k=>`<button class="pill" data-arg="${k}">${STAT[k]}</button>`).join('')}</div>`
    :CRU.pick==='bond'?`<div class="crSub"><span>找誰？</span>${CAR_MATES.map(m=>`<button class="pill" data-arg="${m}">${esc(nm(m))}</button>`).join('')}</div>`:'';
  return `<div class="crActs">${Object.keys(CAR_ACT).map(id=>{const A=CAR_ACT[id];return `<button class="crAct${CRU.pick===id?' on':''}" data-act="${id}"><b>${A.name}</b><span>${esc(A.desc)}</span>${A.injury&&risk?`<em>受傷率 ${risk}%</em>`:''}</button>`;}).join('')}</div>${sub}`;}
function hallHTML(){return CAR.hall.length?`<h4>名人堂<small>畢業的球員</small></h4><div class="crHall">${CAR.hall.map(g=>`<div class="crCard r${g.rank}"><b>${g.rank}</b><div><strong>${esc(g.name)}</strong><small>${(ROLE[g.role]||{}).name||''}・${g.wins} 勝 ${g.losses} 敗・${g.score} 分</small><span>最強：${STAT[g.best]||''}${g.pal?`　最好的隊友：${esc(nm(g.pal))}`:''}</span></div></div>`).join('')}</div>`:'';}
export function renderCareer(){const box=$('crBody');if(!box)return;const c=CAR.cur,pf=profCur();
  if(!c){box.innerHTML=`<div class="crStart"><div class="sec"><h3>一學年<small>12 週・3 場正式比賽</small></h3>
      <p>從新生打到學年結束。每週選一件事做：練習、練習賽、陪隊友、球探、休息；第 4、8、12 週是正式比賽。體力太低硬練會受傷，幹勁高練得多，跟隊友混熟會有額外的事件。打完產出一張「畢業球員卡」，評價從 C 到 S。</p>
      <p class="sub">用你在「快速比賽」頁選的位置（現在是 ${(ROLE[prep.role]||{}).name||prep.role}）${pf?`和角色「${esc(pf.name)}」`:''}。生涯裡練出來的能力只在這一輪的比賽有效；比賽照常累積你原本角色的熟練度。</p>
      <div class="crOpts"><button class="mb big" id="crNew">開始新的一學年 ▶</button></div></div>${hallHTML()}</div>`;return;}
  if(c.done){const g=carGraduate(c,pf?pf.name:'我的角色');box.innerHTML=`<div class="crGrad r${g.rank}"><small>${c.early?'提前畢業':'畢業'}</small><b class="crRank">${g.rank}</b><h3>${esc(g.name)}</h3>
      <p>${g.wins} 勝 ${g.losses} 敗・教練信任 ${g.trust}・總分 ${g.score}</p><div class="crSt">${CAR_STAT.map(k=>`<span>${STAT[k]}</span>${bar(g.grow[k]||0,9,'var(--mc)')}<em>${g.grow[k]||0}</em>`).join('')}</div>
      <p class="sub">最強的一項：${STAT[g.best]}${g.pal?`　最好的隊友：${esc(nm(g.pal))}`:''}</p><div class="crOpts"><button class="mb big" id="crKeep">收進名人堂，再來一輪 ▶</button></div></div>`;return;}
  const R=c.res,term=CAR_TERM[Math.min(2,Math.floor((c.week-1)/4))];
  box.innerHTML=`<div class="crTop"><div class="crCal"><b>${term}・第 ${c.week} 週</b><div class="crWeeks">${weeksHTML(c)}</div></div>
      <div class="crRes"><span>體力</span>${bar(R.sta,100,R.sta<50?'#ff6b5a':'#3fe0a8')}<em>${R.sta}</em><span>教練信任</span>${bar(R.trust,100,'#ffc02e')}<em>${R.trust}</em><span>幹勁</span><em class="crMood crWide m${R.mood}">${CAR_MOOD[R.mood]}</em><span>重賽機會</span><em class="crWide">${c.retry} 次</em></div></div>
    <div class="crMain"><div class="crL sec">${leftHTML(c)}</div><div class="crR sec">${panelHTML(c)}${CRU.last.length?`<div class="crLog">${CRU.note?`<b>${esc(CRU.note)}</b>`:''}${CRU.last.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}</div></div>
    <div class="crFoot"><button class="tb" id="crQuit">放棄這一輪</button></div>`;}
function startMatch(){const c=CAR.cur;if(!c||!carIsMatch(c))return;MATCH.mode='tour';MATCH.school=carSchool(c);MATCH.career=true;MATCH.boost=carBoost(c);show('vPrep');}
// 結算畫面呼叫：這一場是生涯的比賽就記進去，回傳要顯示的一句話；不是就回 null
export function careerAfter(win){const c=CAR.cur;if(!(MATCH.mode==='tour'&&MATCH.career)||!c||c.done||!carIsMatch(c))return null;
  const h=(WORLD.players||[]).find(p=>p.human)||{},o=h.ms||{},pts=(o.kill||0)+(o.blk||0)+(o.ace||0),err=(o.atkE||0)+(o.srvE||0)+(o.err||0),r=carMatchDone(c,{win,pts,err});carSave();
  CRU.pick='';CRU.note=`正式比賽：${win?'贏了':'輸了'}・評分 ${r.grade}`;CRU.last=outText(r.out);MATCH.career=false;
  return `生涯・評分 ${r.grade}（你得 ${pts} 分、失誤 ${err}）`+(r.over?'　重賽用完了，提前畢業。':r.retry?`　可以重賽，還剩 ${c.retry} 次。`:c.done?'　學年結束！':'');}
export function init_ui_career(){const pg=$('vCareer');if(!pg)return;
  pg.addEventListener('click',e=>{const c=CAR.cur,t=e.target;
    if(t.closest('#crNew')){CAR.cur=carNew(prep.role,(Date.now()^(Math.random()*1e9))|0);CRU.pick='';CRU.last=[];CRU.note='';carSave();renderCareer();return;}
    if(t.closest('#crKeep')){const pf=profCur();CAR.hall.unshift(carGraduate(c,pf?pf.name:'我的角色'));CAR.hall=CAR.hall.slice(0,12);CAR.cur=null;CRU.last=[];carSave();renderCareer();return;}
    if(t.closest('#crQuit')){if(CRU.pick==='quit'){CAR.cur=null;CRU.pick='';CRU.last=[];carSave();}else{CRU.pick='quit';CRU.note='再按一次「放棄這一輪」就會清掉這一輪的進度';CRU.last=[' '];}renderCareer();return;}
    if(!c)return;
    if(t.closest('#crGo')){startMatch();return;}
    const ev=t.closest('[data-ev]');if(ev){const e0=carEvent(c),k=+ev.dataset.ev,r=carChoose(c,k);CRU.note=e0?`事件：${e0.opts[k].t}`:'';CRU.last=outText(r.out);CRU.pick='';carSave();renderCareer();return;}
    const arg=t.closest('[data-arg]');if(arg&&(CRU.pick==='train'||CRU.pick==='bond')){const id=CRU.pick,r=carAct(c,id,arg.dataset.arg);CRU.note=`第 ${c.week-(c.pend?0:1)} 週：${CAR_ACT[id].name}`;CRU.last=outText(r.out);CRU.pick='';carSave();renderCareer();return;}
    const a=t.closest('[data-act]');if(a){const id=a.dataset.act;if(id==='train'||id==='bond'){CRU.pick=CRU.pick===id?'':id;renderCareer();return;}
      const r=carAct(c,id);CRU.note=`第 ${c.week-(c.pend?0:1)} 週：${CAR_ACT[id].name}`;CRU.last=outText(r.out);CRU.pick='';carSave();renderCareer();}});}
