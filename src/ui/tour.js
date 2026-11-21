// 全國大賽畫面：三層學校路線、對手情報（特殊敵人、特質、建議對策技能）、出賽；結算後的訊息
//   資料在 data/tournament.js（之後關卡編輯器讀寫同樣的格式），進度記在角色檔案（model/tournament.js）
import { $ } from '../core/dom.js';
import { ROLE } from '../data/roles.js';
import { TS } from '../model/loadout.js';
import { SCHOOLS, SCHOOL_ORDER, TIERS, tierOf } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { normLo, profCur } from '../model/profile.js';
import { tourCleared, tourDone, tourNext, tourOf, tourOpen } from '../model/tournament.js';
import { MATCH } from '../sim/modes/config.js';
import { openProfile } from './profile.js';
import { show } from './screens.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const TU={sel:null};
export function openTour(){const pf=profCur();TU.sel=TU.sel&&tourOpen(pf,TU.sel)?TU.sel:tourNext(pf)||SCHOOL_ORDER[SCHOOL_ORDER.length-1];show('vTour');}
const fmt=s=>s.sets>1?`${s.win} 分・三局兩勝（決勝局 15 分）`:`${s.win} 分一局`;
const roundOf=id=>{const t=tierOf(id),i=t.schools.indexOf(id);return t.rounds?t.rounds[i]:`第 ${i+1} 場`;};
export function renderTour(){const pf=profCur(),box=$('tuMap');if(!box)return;
  $('tuWho').innerHTML=pf?`<b></b>・已經打過 ${SCHOOL_ORDER.filter(id=>tourCleared(pf,id)).length} / ${SCHOOL_ORDER.length} 所${tourDone(pf)?'・<em>全國冠軍！</em>':''}`:'先到「我的角色」建立角色';
  if(pf)$('tuWho').querySelector('b').textContent=pf.name;
  box.innerHTML=TIERS.map(t=>`<div class="tuTier"><h4>${t.name}</h4>${t.schools.map(id=>{const s=SCHOOLS[id],open=tourOpen(pf,id),done=tourCleared(pf,id);
      return`<button class="stg${TU.sel===id?' on':''}${open?'':' lock'}${done?' done':''}" data-tu="${id}" ${open?'':'disabled'} style="--sc:${s.col}"><b>${roundOf(id)}</b><span class="sn">${esc(s.name)}</span><span class="so">${esc(s.theme)}・${fmt(s)}</span><span class="sd">${done?'✓ 打過了（可以再打）':open?'▶ 可以挑戰':'🔒 先打贏前一場'}</span></button>`;}).join('')}</div>`).join('');
  renderIntel();}
export function renderIntel(){const pf=profCur(),id=TU.sel,s=SCHOOLS[id],el=$('tuIntel');if(!el)return;if(!s){el.innerHTML='';return;}
  const T=tourOf(pf),tries=T.tries[id]|0,clr=T.clear[id],lo=pf?normLo(pf.sets[pf.set],'oh'):null,have=new Set(lo?[lo.act,...lo.pas]:[]);
  const star=x=>`<div class="tuStar" style="--sc:${s.col}"><div class="tuSH"><b></b><span>${ROLE[x.role].name}</span></div><div class="tuST"></div>
      <div class="tuTr">${x.traits.map(t=>{const T2=TRAITS[t];return`<div class="tuTrait"><span class="tuIc" style="background:${T2.col}">${T2.icon}</span><b>${T2.name}</b><small>${T2.desc}</small>
        <small class="tuCn">對策：${T2.counter.map(c=>TS[c]?`<em class="${have.has(c)?'got':''}">${TS[c].name}${have.has(c)?' ✓':''}</em>`:'').join('、')}</small></div>`;}).join('')}</div></div>`;
  el.innerHTML=`<div class="tuHd" style="--sc:${s.col}"><h3></h3><span>${tierOf(id).name}・${roundOf(id)}・主題：${esc(s.theme)}・${fmt(s)}・強度 ${(n=>'★'.repeat(n)+'☆'.repeat(5-n))(1+Math.floor(SCHOOL_ORDER.indexOf(id)/2))}</span></div>
    <p class="sub tuNote"></p><div class="tuStars">${s.stars.map(star).join('')}</div>
    <div class="tuLo">這場帶的技能：${lo?`<b>${TS[lo.act].name}</b>（Q）＋${lo.pas.map(x=>TS[x].name).join('、')||'沒有被動'}`:'—'}　<button class="tb" id="tuSkill">換技能卡 ▶</button></div>
    <div class="tuGo"><span class="sub">${clr?`已經打贏（${clr.score}）`:tries?`挑戰過 ${tries} 次`:'第一次挑戰'}</span><button class="mb big" id="tuGo" ${pf&&tourOpen(pf,id)?'':'disabled'}>出賽：對 ${esc(s.name)} ▶</button></div>`;
  el.querySelector('h3').textContent=s.name;el.querySelector('.tuNote').textContent=s.note||'';
  el.querySelectorAll('.tuStar').forEach((d,i)=>{const x=s.stars[i];d.querySelector('.tuSH b').textContent=x.name;d.querySelector('.tuST').textContent=`「${x.title}」${x.quote?'— '+x.quote:''}`;});}
// 結算畫面的訊息（ui/results.js 用）
export function tourAfter(win){const id=MATCH.school,s=SCHOOLS[id],pf=profCur(),nx=tourNext(pf);
  if(!win)return{msg:`輸給 ${s.name}……換一套技能再挑戰一次！`,next:null};
  if(tourDone(pf)&&!nx&&id===SCHOOL_ORDER[SCHOOL_ORDER.length-1])return{msg:`打贏 ${s.name}！全國冠軍！`,next:null};
  return{msg:`打贏 ${s.name}！${nx?`下一場：${SCHOOLS[nx].name}`:''}`,next:nx};}

export function init_ui_tour(){
document.addEventListener('click',e=>{if($('vTour').hidden)return;
  const b=e.target.closest('[data-tu]');if(b){TU.sel=b.dataset.tu;renderTour();return;}
  if(e.target.id==='tuSkill'){openProfile({school:TU.sel});return;}
  if(e.target.id==='tuGo'){MATCH.mode='tour';MATCH.school=TU.sel;show('vPrep');}});
}
