// 生涯模式畫面：選存檔 → 聯賽首頁（下一場對手、積分榜、賽程、累計數據）→ 選角 → 比賽 → 記錄結果
import { $ } from '../core/dom.js';
import { CAREER_NEED, LEAGUES } from '../data/career.js';
import { DIFF_N } from '../data/difficulty.js';
import { CAREER, careerCur, careerDel, careerLeague, careerLoad, careerNew, careerNext, careerRecord, careerSave, careerTable } from '../model/career.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { show } from './screens.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function slotsView(box){
  box.innerHTML='<p class="sub">存檔在這個瀏覽器裡，每個人用自己的欄位。清除瀏覽器資料會一起清掉。</p><div class="cSlots"></div>';const L=box.querySelector('.cSlots');
  CAREER.slots.forEach((c,i)=>{const d=document.createElement('div');d.className='cSlot'+(c?' has':'');
    if(c){const Lg=careerLeague(c);d.innerHTML=`<span class="cNo">SAVE ${i+1}</span><b>${esc(c.name)}</b><span class="sub">${Lg.name}・第 ${c.season} 季・${c.w} 勝 ${c.l} 敗${c.titles?`・冠軍 ${c.titles} 次`:''}</span><div class="big2" style="margin-top:auto"><button class="mb" data-a="go">繼續</button><button class="tb" data-a="del">刪除</button></div>`;
      d.querySelector('[data-a=go]').onclick=()=>{CAREER.cur=i;careerSave();renderCareer();};
      const del=d.querySelector('[data-a=del]');del.onclick=()=>{if(del.dataset.arm!=='1'){del.dataset.arm='1';del.textContent='再按一次確認刪除';setTimeout(()=>{del.dataset.arm='';del.textContent='刪除';},3000);return;}careerDel(i);renderCareer();};}
    else{d.innerHTML=`<span class="cNo">SAVE ${i+1}</span><b style="color:var(--dim)">空的</b><input maxlength="12" placeholder="輸入你的名字"><div class="big2" style="margin-top:auto"><button class="mb" data-a="new">開始生涯</button></div>`;
      const inp=d.querySelector('input'),mk=()=>{careerNew(i,inp.value);renderCareer();};d.querySelector('[data-a=new]').onclick=mk;inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')mk();};}
    L.appendChild(d);});}

function hubView(box,c){const Lg=careerLeague(c),nx=careerNext(c),T=careerTable(c),t=c.tot||{};
  const sched=Lg.teams.map((tm,i)=>{const g=c.games[i];return `<tr class="${nx&&nx.i===i?'me':''}"><td>第 ${i+1} 場</td><td>${tm.n}</td><td>${DIFF_N[tm.diff]}${tm.bonus?'・能力 +'+tm.bonus:''}</td><td class="${g?(g.win?'w':'l'):''}">${g?(g.win?'勝 ':'敗 ')+g.score:nx&&nx.i===i?'下一場':'—'}</td></tr>`;}).join('');
  box.innerHTML=`<div class="cVs"><span class="sub" style="color:var(--gold);font-weight:900;letter-spacing:.2em">${Lg.name}・第 ${c.season} 季・第 ${nx.i+1} / ${Lg.teams.length} 場</span>
      <div class="v">${esc(c.name)}<em>VS</em>${nx.n}</div>
      <div class="m">對手強度 <b>${DIFF_N[nx.diff]}</b>${nx.bonus?`・能力 <b>+${nx.bonus}</b>`:''}・王牌 <b>${'★'.repeat(nx.aces)}</b>・先得 <b>${nx.win}</b> 分・這一季贏 <b>${CAREER_NEED}</b> 場以上${c.league>=LEAGUES.length-1?'奪冠':'升上「'+LEAGUES[c.league+1].name+'」'}</div>
      <div class="big2" style="margin-top:6px"><button class="mb big" id="cGo">選擇隊伍，出賽 ▶</button><button class="tb" id="cSw" style="align-self:center">換存檔</button></div></div>
    <div class="cHub"><div class="sec"><h3>賽程</h3><table class="cTab"><thead><tr><th>場次</th><th>對手</th><th>強度</th><th>結果</th></tr></thead><tbody>${sched}</tbody></table></div>
      <div class="sec"><h3>積分榜</h3><table class="cTab"><thead><tr><th>#</th><th>球隊</th><th>勝</th><th>敗</th></tr></thead><tbody>${T.map((r,i)=>`<tr class="${r.me?'me':''}"><td>${i+1}</td><td>${esc(r.n)}</td><td>${r.w}</td><td>${r.l}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="sec"><h3>生涯累計<small>${c.w} 勝 ${c.l} 敗${c.titles?`・冠軍 ${c.titles} 次`:''}</small></h3><div class="cTot">${[['games','出賽'],['kill','扣球得分'],['blk','攔網得分'],['ace','發球得分'],['dig','防守'],['ast','助攻']].map(([k,n])=>`<div><b>${t[k]||0}</b><span>${n}</span></div>`).join('')}</div>
      ${c.hist.length?`<p class="sub" style="margin-top:8px">歷史：${c.hist.map(h=>`第 ${h.season} 季 ${LEAGUES[h.league].name} ${h.w} 勝 ${h.l} 敗${h.champ?'（冠軍）':''}`).join('；')}</p>`:''}
      <p class="sub" style="font-size:12px">球員的等級、能力點和技能樹是整個瀏覽器共用的（跟自由比賽同一份），生涯存檔記的是戰績和數據。</p></div>`;
  $('cGo').onclick=()=>{MATCH.mode='career';MATCH.career=nx;show('vPrep');};$('cSw').onclick=()=>{CAREER.cur=-1;careerSave();renderCareer();};}

export function renderCareer(){const box=$('cBody');if(!box)return;const c=careerCur();if(c&&careerNext(c))hubView(box,c);else slotsView(box);}
// 生涯賽打完：記錄結果，回傳結算畫面要顯示的一句話
export function careerAfter(win){const c=careerCur();if(!c)return '';const Lg=careerLeague(c),me=WORLD.human||WORLD.players.find(p=>p.team===WORLD.ME),ME=WORLD.ME;
  const r=careerRecord(c,win,`${WORLD.score[ME]}-${WORLD.score[1-ME]}`,me&&me.ms);
  if(r.champ)return `${Lg.name}冠軍！這一季 ${r.wins} 勝，新的一季開始`;if(r.up)return `這一季 ${r.wins} 勝，升上「${careerLeague(c).name}」！`;
  if(r.end)return `這一季 ${r.wins} 勝，沒有達到 ${CAREER_NEED} 勝，留在「${Lg.name}」再打一季`;return win?'贏了！回生涯模式看下一場對手':'輸了，下一場再拚';}

export function init_ui_career(){careerLoad();}
