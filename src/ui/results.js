// 比賽結算畫面（勝負、比分、經驗值、下一關）
import { $ } from '../core/dom.js';
import { COL } from '../data/court.js';
import { ROLE } from '../data/roles.js';
import { charOf, prep } from '../model/lineup.js';
import { PF_BASE, PF_STEP, PK, PK_N, st100 } from '../data/proficiency.js';
import { MATCH } from '../sim/modes/config.js';
import { TS } from '../model/loadout.js';
import { WORLD, team } from '../sim/world.js';
import { TU, tourAfter } from './tour.js';
import { show } from './screens.js';
import { playStory } from './story.js';
import { careerAfter } from './career.js';
import { allocLeft, mateLeft, profCur } from '../model/profile.js';
import { NET } from '../net/session.js';
import { openProfile } from './profile.js';

// 比賽結束時放開鎖定的滑鼠
export function releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
// 全場數據表（兩隊每個人）：得分率＝得分 ÷ 出手次數（扣球得分／攻擊次數、發球得分／發球次數）；攔網顯示 攔死／碰到／起跳
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
const rate=(a,b)=>b?`<b>${pct(a,b)}</b><small>${a}/${b}</small>`:'<i>—</i>';
// 攔網那一欄：攔死（直接得分）／碰到球／起跳次數。以前是「攔網得分 ÷ 起跳」，每一次起跳都算分母，幾乎永遠是 0%，看不出有沒有碰到球
const blkCell=o=>o.bj?`<b>${o.blk||0}</b><small>${o.bt||0}/${o.bj}</small>`:'<i>—</i>';
const sumMs=ps=>{const o={};for(const p of ps)for(const k in p.ms||{})o[k]=(o[k]||0)+p.ms[k];return o;};
const ptsOf=o=>(o.kill||0)+(o.blk||0)+(o.ace||0)+(o.oth||0),errOf=o=>(o.atkE||0)+(o.srvE||0)+(o.err||0);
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
export function putStats(on){const el=$('resStat');if(!el)return;const h=on?statsHTML():'';el.innerHTML=h;el.hidden=!h;el.closest('.res')?.classList.toggle('wide',!!h);}
// 熟練度結算（settleProf 的結果）：每條拿到多少經驗、有沒有升級
export function profHTML(R){if(!R)return'';const L=PK.filter(k=>R.gain[k]&&(R.gain[k].xp>0||R.gain[k].to>R.gain[k].from));
  return `<div class="resGr"><span class="pfH">${R.name} 熟練度</span>`+(L.length?L.map(k=>{const g=R.gain[k],up=g.to-g.from;return`<span>${PK_N[k]} <b>+${g.xp}</b>${up?` <em>Lv ${g.to}（能力 +${st100(g.to*PF_STEP)}）</em>`:''}</span>`;}).join(''):'<span>這場沒有累積</span>')+'</div>'+(R.sp?`<div class="resGr"><span class="pfH">專精點</span><span>你和上場的隊友各 <b>+${R.sp}</b> 點<em>到「我的球隊」練專精</em></span></div>`:'')+((R.cards||[]).length?'<div class="resGr"><span class="pfH">卡片升級</span>'+R.cards.map(c=>TS[c.id]?`<span>${TS[c.id].name} <em>Lv ${c.from} → ${c.to}</em></span>`:'').join('')+'</div>':'')+((R.mates||[]).length?'<div class="resGr"><span class="pfH">隊友成長（到「我的球隊」可以加點）</span>'+R.mates.map(m=>`<span>${charOf(m.r,prep.chars[m.r]).name}（${ROLE[m.r].name}）經驗 <b>+${m.xp}</b>　${m.to>m.from?`<em>升到 Lv ${m.to}，多 ${m.to-m.from} 點可以配</em>`:`Lv ${m.to}${m.need?`（${m.cur} / ${m.need}）`:'（最高）'}`}</span>`).join('')+'</div>':'');}
// 還有沒配的點：能力點（自己和隊友）、專精點。回傳 {n, go}；go＝openProfile 的參數（帶到該配點的那一頁）
export function ptsLeft(pf){if(!pf)return{n:0,go:null};let n=0,go=null;const a=Math.max(0,allocLeft(pf)),s=pf.spp|0;n+=a+s;if(a+s>0)go={tab:'me'};
  for(const r in pf.mates||{}){const m=pf.mates[r],l=Math.max(0,mateLeft(pf,r)),p=m.spp|0;n+=l+p;if(l+p>0&&!go)go={tab:'team',mate:r,mtab:l>0?'st':'sp'};}return{n,go};}
// 結算頁的「去配點（+N）」：有沒配的點才出現，按了直接到「我的球隊」該配的那一頁
export function ptsBtn(){const b=$('bPts');if(!b)return;const P=NET.on?{n:0}:ptsLeft(profCur());b.hidden=!(P.n>0&&P.go);if(b.hidden)return;b.innerHTML=`去配點（<b>+${P.n}</b>）<small>有 ${P.n} 點還沒用</small>`;b.onclick=()=>openProfile(P.go);}
// GR：settleProf 的結果
export function showResults(win,GR){$('resG').innerHTML=profHTML(GR);ptsBtn();
  const cr=careerAfter(win),tu=!cr&&MATCH.mode==='tour'?tourAfter(win):null;$('bAgain').hidden=false;$('bAgain').textContent=tu&&!win?'換技能前先再打一次':'再來一場';$('bMenu').textContent=cr?'回生涯 ▶':tu?'回全國大賽 ▶':'回主選單';if(cr){$('bAgain').hidden=true;$('bMenu').dataset.to='vCareer';}else delete $('bMenu').dataset.to;
  putStats(true);const nx=$('bNext');if(nx){nx.hidden=!(tu&&tu.next);nx.textContent='下一場 ▶';if(tu&&tu.next)TU.sel=tu.next;if(tu&&win)TU.view='map';}
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=(WORLD.setLog&&WORLD.setLog.length?WORLD.setLog.concat([WORLD.score]).map(x=>x[0]+'-'+x[1]).join('　'):`${WORLD.score[0]} - ${WORLD.score[1]}`);
  $('resN').textContent=cr||(tu?tu.msg:(win?'漂亮的比賽！':'再來一場！'));show('vOver');
  // 全國大賽：賽後劇情（贏、輸各只自動播一次），打贏最後一所接尾聲
  if(tu){const id=MATCH.school,me=WORLD.score[WORLD.ME],op=WORLD.score[1-WORLD.ME];playStory(id+(win?'.win':'.lose'),()=>{if(win&&id==='wangzhe')playStory('ending',null,{once:true});},{once:true,extra:{win:win?1:0,shutout:win&&op<8?1:0,close:Math.abs(me-op)<=2?1:0}});}}
