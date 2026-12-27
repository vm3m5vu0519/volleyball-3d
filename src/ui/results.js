// 比賽結算畫面（勝負、比分、經驗值、下一關）
import { resSnd } from '../audio/bank.js';
import { $ } from '../core/dom.js';
import { COL } from '../data/court.js';
import { ROLE } from '../data/roles.js';
import { charOf, mateId } from '../model/lineup.js';
import { PK, PK_N, pfNeed } from '../data/proficiency.js';
import { MATCH, realMatch } from '../sim/modes/config.js';
import { TS } from '../model/loadout.js';
import { WORLD, team } from '../sim/world.js';
import { TU, tourAfter } from './tour.js';
import { show } from './screens.js';
import { STY, playStory } from './story.js';
import { errOf, ptsOf } from '../model/career.js';
import { liveFill } from '../view/liveArt.js';
import { careerAfter } from './career.js';
import { allocLeft, mateLeft, profCur } from '../model/profile.js';
import { NET } from '../net/session.js';
import { openProfile } from './profile.js';
import { icon, STAT_COL } from './icons.js';
import { artOfChar, chibiUrl } from '../data/lobbyArt.js';

// 比賽結束時放開鎖定的滑鼠
export function releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
// 全場數據表（兩隊每個人）：得分率＝得分 ÷ 出手次數（扣球得分／攻擊次數、發球得分／發球次數）；攔網顯示 攔死／碰到／起跳
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
const rate=(a,b)=>b?`<b>${pct(a,b)}</b><small>${a}/${b}</small>`:'<i>—</i>';
// 攔網那一欄：攔死（直接得分）／碰到球／起跳次數。以前是「攔網得分 ÷ 起跳」，每一次起跳都算分母，幾乎永遠是 0%，看不出有沒有碰到球
const blkCell=o=>o.bj?`<b>${o.blk||0}</b><small>${o.bt||0}/${o.bj}</small>`:'<i>—</i>';
const sumMs=ps=>{const o={};for(const p of ps)for(const k in p.ms||{})o[k]=(o[k]||0)+p.ms[k];return o;};

export function statsHTML(){if(!WORLD.players.length)return'';
  const val=p=>{const o=p.ms||{};return ptsOf(o)+(o.ast||0)*.5+(o.dig||0)*.3-errOf(o)*.5;},mvp=WORLD.players.reduce((m,p)=>val(p)>val(m)?p:m);
  const row=p=>{const o=p.ms||{},e=errOf(o);
    return `<tr class="${p.human?'me':''}"><td class="nm"><span class="no">${p.num}</span>${p.ch.name}<small>${(ROLE[p.role]||{}).name||p.role}${p===mvp?' <em>MVP</em>':''}${p.human?' <em>你</em>':''}</small></td>
      <td class="pt">${ptsOf(o)}</td><td>${rate(o.kill||0,o.atk||0)}</td><td>${blkCell(o)}</td><td>${rate(o.ace||0,o.srv||0)}</td>
      <td>${o.ast||0}</td><td>${o.dig||0}</td><td title="攻擊 ${o.atkE||0}・發球 ${o.srvE||0}・其他 ${o.err||0}">${e}</td></tr>`;};
  const order=WORLD.ME?[1,0]:[0,1];
  return order.map(t=>{const ps=team(t),o=sumMs(ps),gift=Math.max(0,WORLD.score[t]-ptsOf(o));
    return `<div class="stT"><div class="stH" style="color:${COL[t].ui}"><b>${COL[t].name}${t===WORLD.ME?'（我方）':''} ${WORLD.score[t]} 分</b>
      <span>扣球 ${o.kill||0}・攔網 ${o.blk||0}・發球 ${o.ace||0}${o.oth?`・其他 ${o.oth}`:''}・對方失誤 ${gift}</span></div>
      <div class="stW"><table><thead><tr><th>球員</th><th>得分</th><th>扣球得分率</th><th>攔網<br><small>攔死 / 碰到 / 起跳</small></th><th>發球得分率</th><th>助攻</th><th>防守</th><th>失誤</th></tr></thead>
      <tbody>${ps.map(row).join('')}</tbody>
      <tfoot><tr><td class="nm">全隊</td><td class="pt">${ptsOf(o)}</td><td>${rate(o.kill||0,o.atk||0)}</td><td>${blkCell(o)}</td><td>${rate(o.ace||0,o.srv||0)}</td><td>${o.ast||0}</td><td>${o.dig||0}</td><td>${errOf(o)}</td></tr></tfoot></table></div></div>`;}).join('')
    +'<p class="stN">得分率＝得分 ÷ 出手次數：扣球（含吊球）÷ 攻擊次數、發球得分 ÷ 發球次數。攔網那一欄是「攔死（直接得分）」，小字是「碰到球的次數/起跳次數」。對方第一下沒接起來也算得分。</p>';}
// 把數據表放進結算畫面（沒有數據就收起來，例如訓練模式）
export function putStats(on){const el=$('resStat');if(!el)return;const h=on?statsHTML():'';el.innerHTML=h?`<details class="stAll"><summary>全場數據</summary>${h}</details>`:'';el.hidden=!h;el.closest('.res')?.classList.toggle('wide',!!h);}
// 熟練度結算（settleProf 的結果）：每條拿到多少經驗、有沒有升級
export function profHTML(R){if(!R)return'';const L=PK.filter(k=>R.gain[k]&&(R.gain[k].xp>0||R.gain[k].to>R.gain[k].from)),pf=profCur();
  const bar=(k,xp,lv,up,p)=>`<span class="rgB" style="--sc:${STAT_COL[k]||'var(--gold)'}">${icon(k)}<b>${PK_N[k]}</b><i><u style="width:${Math.round(clamp01(p)*100)}%"></u></i><em>${up?`升級！Lv ${lv}`:`+${xp}`}</em></span>`;
  const me=L.length?L.map(k=>{const g=R.gain[k];return bar(k,g.xp,g.to,g.to>g.from,((pf&&pf.xp&&pf.xp[k])||0)/pfNeed(g.to));}).join(''):'<span>這場沒有累積</span>';
  const mates=(R.mates||[]).map(m=>{const c=charOf(m.r,mateId(m.r)),a=artOfChar(c.id);return `<span class="rgM">${a?`<i style="background-image:url(${chibiUrl(a)})"></i>`:''}<b>${c.name}</b><u><s style="width:${m.need?Math.round(clamp01(m.cur/m.need)*100):100}%"></s></u><em>${m.to>m.from?`升到 Lv ${m.to}！`:`+${m.xp}`}</em></span>`;}).join('');
  return `<div class="resGr rgMe"><span class="pfH">${R.name}的成長</span>${me}</div>`+(mates?`<div class="resGr rgMs"><span class="pfH">隊友成長</span>${mates}</div>`:'')
    +(R.sp||(R.cards||[]).length?`<div class="resGr rgX">${R.sp?`<span>${icon('star')} 專精點 <b>+${R.sp}</b></span>`:''}${(R.cards||[]).map(c=>TS[c.id]?`<span>${icon('card')} ${TS[c.id].name} <b>Lv ${c.to}</b></span>`:'').join('')}</div>`:'');}
const clamp01=x=>Math.max(0,Math.min(1,x||0));
// 最上面：這場表現最好的人（我方）的立繪＋我自己的四個大數字（2026-12-25，暫時版）
export function resHero(win){let el=$('resHero');if(!el){el=document.createElement('div');el.id='resHero';$('resN').after(el);}
  const me=WORLD.human||WORLD.players.find(p=>p.human),ps=team(WORLD.ME);if(!me||!me.ms||!ps.length||!realMatch()){el.hidden=true;return;}el.hidden=false;
  const val=p=>{const o=p.ms||{};return ptsOf(o)+(o.ast||0)*.5+(o.dig||0)*.3-errOf(o)*.5;},mvp=ps.reduce((m,p)=>val(p)>val(m)?p:m),a=artOfChar(mvp.ch.id),o=me.ms;
  el.dataset.w=win?'1':'0';el.style.setProperty('--ac',a?a.color||'var(--gold)':'var(--gold)');
  const D=[['pow','得分',ptsOf(o),1,'得分好手'],['blk','攔網',o.blk||0,1.5,'網前鐵壁'],['rcv','防守',o.dig||0,.6,'後排守護者'],['set','助攻',o.ast||0,.5,'進攻指揮']],top=D.reduce((m,d)=>d[2]*d[3]>m[2]*m[3]?d:m);   // top：這場你最亮眼的一項（各項好拿的程度不同，先加權再比）
  el.innerHTML=`<div class="rhA">${a?`<i data-live="${a.id}"></i>`:''}<span><small>本場 MVP</small><b>${mvp.human?'你':mvp.ch.name}</b></span></div><div class="rhN"><em>${top[2]>0?`你是<b style="color:${STAT_COL[top[0]]}">${top[4]}</b>`:'你的表現'}</em>${D.map((d,i)=>{const [k,n,v]=d;return`<div class="${d===top&&v>0?'top':''}" style="--sc:${STAT_COL[k]};--k:${i}">${icon(k)}<b data-n="${v}">${v}</b><small>${n}</small></div>`;}).join('')}</div>`;liveFill(el);}
// 結算頁打開之後，四個數字從 0 跳到這場的數字（每個 0.3 秒內；關掉介面動畫就直接顯示）
function resCount(){if(document.body.dataset.anim==='0'||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const L=[...document.querySelectorAll('#resHero .rhN b[data-n]')],t0=performance.now();
  const f=t=>{let go=false;L.forEach((b,i)=>{const p=Math.max(0,Math.min(1,(t-t0-150-i*80)/300)),n=+b.dataset.n;b.textContent=Math.round(n*p);if(p<1)go=true;});if(go)requestAnimationFrame(f);};requestAnimationFrame(f);setTimeout(()=>L.forEach(b=>b.textContent=b.dataset.n),1200);}
// 還有沒配的能力點（自己和隊友）。專精點不催：那一頁自己寫著「可以先不管」。回傳 {n, go}；go＝openProfile 的參數（帶到該配點的那一頁）
export function ptsLeft(pf){if(!pf)return{n:0,go:null};let n=0,go=null;const a=Math.max(0,allocLeft(pf));n+=a;const me=n;if(a>0)go={tab:'me'};
  for(const r in pf.mates||{}){const m=pf.mates[r],l=Math.max(0,mateLeft(pf,r));n+=l;if(l>0&&!go)go={tab:'team',mate:r,mtab:'st'};}return{n,me,go};}
// 結算頁的「去配點（+N）」：N 只算自己的點（隊友的加在一起會變成 +68 這種看不懂的數字）；自己配完了、隊友還有才寫「幫隊友配點」。有沒配的點才出現，按了直接到「我的球隊」該配的那一頁
export function ptsBtn(){const b=$('bPts');if(!b)return;const P=NET.on?{n:0}:ptsLeft(profCur());b.hidden=!(P.n>0&&P.go);if(b.hidden)return;b.innerHTML=`${P.me>0?`<span>去配點 <b>+${P.me}</b></span>`:'<span>幫隊友配點</span>'}`;b.onclick=()=>openProfile(P.go);}
// GR：settleProf 的結果
export function showResults(win,GR){resHero(win);$('resG').innerHTML=profHTML(GR);resSnd(GR);ptsBtn();
  const cr=careerAfter(win),tu=!cr&&MATCH.mode==='tour'?tourAfter(win):null;$('bAgain').hidden=false;$('bAgain').textContent=tu&&!win?'換技能前先再打一次':'再來一場';$('bMenu').textContent=cr?'回生涯 ▶':tu?'回全國大賽 ▶':'回主選單';if(cr){$('bAgain').hidden=true;$('bMenu').dataset.to='vCareer';}else delete $('bMenu').dataset.to;
  putStats(true);const nx=$('bNext');if(nx){nx.hidden=!(tu&&tu.next);nx.textContent='下一場 ▶';if(tu&&tu.next)TU.sel=tu.next;if(tu&&win)TU.view='map';}
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=(WORLD.setLog&&WORLD.setLog.length?WORLD.setLog.concat([WORLD.score]).map(x=>x[WORLD.ME]+'-'+x[1-WORLD.ME]).join('　'):`${WORLD.score[WORLD.ME]} - ${WORLD.score[1-WORLD.ME]}`)/* 我們的分數放前面 */;
  $('resN').textContent=cr||(tu?tu.msg:(win?'漂亮的比賽！':'再來一場！'));$('vOver').dataset.w=win?'1':'0';show('vOver');resCount();
  // 全國大賽：賽後劇情（贏、輸各只自動播一次），打贏最後一所接尾聲
  if(tu){const id=MATCH.school,me=WORLD.score[WORLD.ME],op=WORLD.score[1-WORLD.ME];/* 先讓人看到比分，再接劇情；這段時間按了別的按鈕離開就不播（路線圖可以重看） */setTimeout(()=>{if($('vOver').hidden||STY.on)return;playStory(id+(win?'.win':'.lose'),()=>{if(win&&id==='wangzhe')playStory('ending',null,{once:true});},{once:true,extra:{win:win?1:0,shutout:win&&op<8?1:0,close:Math.abs(me-op)<=2?1:0}});},2600);}}
