// 全國大賽畫面：遠征路線（十所學校一路排到中央球場）→ 賽前球探報告（這一隊怎麼打、要注意的人、怎麼贏）→ 出賽；結算後的訊息
//   2026-11-29 重做（暫時版）：使用者說關卡看不出對面特色、沒有打全國賽的感覺。版面照實際看過的大賽類遊戲的共通做法：
//   路線圖當入口（一路往上、終點是大場館）、每場出賽前固定過一張球探報告（對手校色的橫幅＋三欄）、一個畫面只有一顆主按鈕
//   資料在 data/tournament.js（SCHOOLS 學校和王牌、SCOUT 球探資料），進度記在角色檔案（model/tournament.js）
import { $ } from '../core/dom.js';
import { renderPrep } from './prep.js';
import { ARENAS } from '../data/arenas.js';
import { aceBust, aceFace, aceNick } from './aceArt.js';
import { aceTip, playStory } from './story.js';
import { storyHas } from '../model/story.js';
import { ROLE } from '../data/roles.js';
import { TS } from '../model/loadout.js';
import { TACTICS, TAC_KEYS } from '../data/playstyles.js';
import { RATE_N, SCHOOLS, SCHOOL_ORDER, SCOUT, TIERS, roundOf, tierOf } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { profCh, profCur, profLo } from '../model/profile.js';
import { tourCleared, tourDone, tourNext, tourOf, tourOpen, tourReco, tourRollAll } from '../model/tournament.js';
import { MATCH } from '../sim/modes/config.js';
import { openProfile } from './profile.js';
import { show, toMenu } from './screens.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const TU={sel:null,view:'map'};
const VENUE=id=>(ARENAS[id]||ARENAS.home).n;
export function openTour(){const pf=profCur();TU.sel=tourNext(pf)||SCHOOL_ORDER[SCHOOL_ORDER.length-1];TU.view='map';show('vTour');playStory('prologue',null,{once:true});}
const fmt=s=>s.sets>1?`${s.win} 分・三局兩勝`:`${s.win} 分一局`;
// 學校的看板人物：第一位王牌的臉，右下角一個小校徽
const tourFace=(s,cls)=>`<span class="trF ${cls||''}" style="--sc:${s.col}">${aceFace(s.stars[0].name)}<b>${esc(s.name[0])}</b></span>`;
// 特質太多時只寫兩個（王者學園有七個，格子放不下）
const shortTheme=t=>{const L=String(t).split(/[・、]/);return L.length>2?L.slice(0,2).join('・')+'…':L.join('・');};
// 校徽：盾牌＋校名第一個字，用學校的代表色（ink＝字的顏色）
export const crest=(s,w,bg,ink)=>`<svg class="crest" width="${w}" height="${Math.round(w*60/52)}" viewBox="0 0 52 60" aria-hidden="true"><path d="M2 2h48v34c0 12-10 18-24 22C12 54 2 48 2 36z" fill="${bg||s.col}"/><text x="26" y="36" text-anchor="middle" fill="${ink||'#0e1420'}">${esc(s.name[0])}</text></svg>`;
const first=t=>String(t).split(/[；。]/)[0];
// 「怎麼贏」：第一條照學校固定的戰術（原本的第一條），其餘照這一次抽到的王牌特質寫（對策技能的名字）；固定有三條
function tipsOf(s,K){const old=s.stars0||[],same=(s.stars||[]).length===old.length&&old.every((x,i)=>x.name===s.stars[i].name&&x.role===s.stars[i].role),L=[same?(K.tips||[])[0]:''].filter(Boolean);   // 王牌這次換了位置，固定那條就對不上，不列
  const used=new Set();for(const x of s.stars||[]){const t=x.traits.find(k=>!used.has(k));if(!t)continue;used.add(t);   // 同一種特質只講一次
    const c=TRAITS[t]&&(TRAITS[t].counter||[]).filter(k=>TS[k]&&TS[k].ch===profCh(profCur())).map(k=>TS[k].name)[0]; /* 只寫你這位角色會的招 */L.push(x.name+"："+(aceTip({name:x.name,traits:[t]})||TRAITS[t].name)+(c?"帶「"+c+"」更好對付。":""));}
  const more=['先守住第一球，舉球到位再打快的','發球打給接球差的人，他們就很難組織進攻','輸了可以換技能卡重打，對手會重新抽'];while(L.length<3)L.push(more.shift());return L.slice(0,3);}
export function renderTour(){tourRollAll(profCur());const pf=profCur(),box=$('tuMap');if(!box)return;const n=SCHOOL_ORDER.filter(id=>tourCleared(pf,id)).length,nx=tourNext(pf);
  $('tuWho').innerHTML=pf?`<b></b>・打贏 ${n} / ${SCHOOL_ORDER.length} 所${tourDone(pf)?'・<em>全國冠軍！</em>':''}`:'先到「我的球隊」建立角色';
  if(pf)$('tuWho').querySelector('b').textContent=pf.name;
  const sc=TU.view==='scout'&&SCHOOLS[TU.sel];box.hidden=!!sc;$('tuBack').textContent=sc?'← 路線圖':'← 主選單';
  if(!sc)box.innerHTML=`<div class="trProg"><b>全國制霸</b><div class="trPg">${SCHOOL_ORDER.map(id=>`<button class="trPn ${tourCleared(pf,id)?'ok':id===nx?'nx':tourOpen(pf,id)?'':'lk'}${TU.sel===id?' on':''}" data-tu="${id}" title="${esc(SCHOOLS[id].name)}" aria-label="${esc(SCHOOLS[id].name)}">${tourFace(SCHOOLS[id])}<small>${esc(SCHOOLS[id].name.slice(0,2))}</small></button>`).join('<i></i>')}<u>優勝</u></div><em>${n} / ${SCHOOL_ORDER.length}</em></div>`+TIERS.map(t=>{const cur=t.schools.includes(nx),all=t.schools.every(id=>tourCleared(pf,id));
    return`<div class="trBand${cur?' cur':''}${t.id==='nation'?' fin':''}"><div class="trBH"><b>${t.name}</b><span>${VENUE(t.id)}・${fmt(SCHOOLS[t.schools[0]])}${all?'・<em>通過</em>':''}</span></div><div class="trNodes">${t.schools.map(id=>{const s=SCHOOLS[id],open=tourOpen(pf,id),done=tourCleared(pf,id);
      return`<button class="trNd${TU.sel===id?' on':''}${open?'':' lock'}${done?' done':''}${id===nx?' next':''}${id==='wangzhe'?' boss':''}" data-tu="${id}" ${open?'':'aria-disabled="true"'} style="--sc:${s.col}" aria-pressed="${TU.sel===id}">${done?'<i class="trOk">✓</i>':open?'':'<i class="trLk" aria-hidden="true">🔒</i>'}${tourFace(s,id==='wangzhe'?'xl':'')}<b>${esc(s.name)}</b><small>${id===nx?'下一場':esc(shortTheme(s.theme))}</small></button>`;}).join('<i class="trArr" aria-hidden="true"></i>')}</div></div>`;}).join('');
  renderIntel();}
export function renderIntel(){const pf=profCur(),id=TU.sel,s=SCHOOLS[id],el=$('tuIntel');if(!el)return;if(!s){el.innerHTML='';return;}
  const T=tourOf(pf),tries=T.tries[id]|0,clr=T.clear[id],open=!!pf&&tourOpen(pf,id),K=SCOUT[id]||{rate:[],tac:{},tips:[]};
  const prev=SCHOOLS[SCHOOL_ORDER[SCHOOL_ORDER.indexOf(id)-1]],seenAfter=clr&&storyHas(id+'.win');   // 鎖著的學校也選得到（以前按了沒反應，會以為每所內容都一樣）：說明要先打贏哪一所，劇情不給先看
  const hist=!open&&prev?`打贏「${prev.name}」後開放`:clr?`已經打贏（${clr.score}）`:tries?`挑戰過 ${tries} 次`:'第一次挑戰';
  el.className=TU.view==='scout'?'tuIntel srWrap':'sec tuIntel trSel';el.style.setProperty('--sc',s.col);
  // 路線圖下面：選中的學校一條，只有一顆主按鈕
  if(TU.view!=='scout'){el.innerHTML=`<div class="trHr" aria-hidden="true">${aceBust(s.stars[0].name)}<b>${esc(aceNick(s.stars[0].name)||s.theme)}</b></div><div class="trSN"><small>${tierOf(id).name}・${roundOf(id)}</small><b></b><em>${esc(shortTheme(s.theme))}的球隊</em></div>
      <div class="trSD">${(x=>x?`<q>${esc(x)}</q>`:'')(((s.stars0||s.stars)[0]||{}).quote)}<p></p><div>${s.stars.map(x=>`<span class="trAc"><i>${aceFace(x.name)}</i><b>${esc(x.name)}</b>${ROLE[x.role].name}${x.traits.map(t=>`<em style="background:${TRAITS[t].col}">${TRAITS[t].name}</em>`).join('')}</span>`).join('')}</div></div>
      <div class="trSB"><button class="mb big" id="tuScout" ${open?'':'disabled'}>看對手 ▶</button><small>${hist}</small>${open&&storyHas(id+'.pre')?'<button class="tb" id="tuStory">重看賽前劇情</button>':''}${seenAfter?'<button class="tb" id="tuStory2">重看賽後劇情</button>':''}</div>`;
    el.querySelector('.trSN b').textContent=s.name;el.querySelector('.trSD p').textContent=s.note||'';return;}
  // 球探報告
  const lo=pf?profLo(pf):null,have=new Set(lo?[lo.act,lo.act2,...lo.pas]:[]),reco=tourReco(id,profCh(pf)).filter(c=>TS[c]).slice(0,4);
  const star=x=>`<div class="srAce"><i class="srAv fc2">${aceFace(x.name)}<b>${ROLE[x.role].short}</b></i><div><div class="srAN"><b>${esc(x.name)}</b><span>${ROLE[x.role].name}・${esc(aceNick(x.name)||x.title)}</span></div>
      <div class="srTg">${x.traits.map(t=>`<em style="background:${TRAITS[t].col}">${TRAITS[t].name}</em>`).join('')}</div><p>${x.traits.map(t=>esc(first(TRAITS[t].desc))).join('。')}。</p></div></div>`;
  el.innerHTML=`<div class="srBan"><div class="srMe"><small>${tierOf(id).name}・${roundOf(id)}</small><b>${pf?esc(pf.name):'我方'}</b></div><span class="srVs">VS</span>${crest(s,88,'#0e1420',s.col)}<i class="srAce" aria-hidden="true">${aceFace(s.stars[0].name)}</i>
      <div class="srNm"><b></b><span>${esc(shortTheme(s.theme))}的球隊　「${esc(K.slogan||'')}」</span></div><div class="srRec">${esc(K.rec||'')}<br>${fmt(s)}${s.sets>1?'（決勝局 15 分）':''}</div></div>
    <div class="srG"><div class="sec srC"><h4>這一隊怎麼打</h4>${RATE_N.map((n2,i)=>`<div class="srLv"><span>${n2}</span><i>${[1,2,3,4,5].map(v=>`<u class="${v<=(K.rate[i]|0)?'f':''}"></u>`).join('')}</i></div>`).join('')}
        <div class="srTac">${TAC_KEYS.map(k=>{const o=TACTICS[k].opts[K.tac[k]||'bal'];return`<div><span>${TACTICS[k].name.slice(0,2)}</span><b>${o[0]}</b><small>${o[1]}</small></div>`;}).join('')}</div></div>
      <div class="sec srC srW"><h4>要注意的人</h4>${s.stars.map(star).join('')}<div class="srBig" aria-hidden="true">${aceBust(s.stars[0].name)}</div></div>
      <div class="srR"><div class="sec srC"><h4>怎麼贏</h4>${tipsOf(s,K).map((t,i)=>`<div class="srTip"><b>${i+1}</b><span>${esc(t)}</span></div>`).join('')}
          <div class="srSk"><span>建議帶的技能</span>${reco.map(c=>`<div>${TS[c].name}<em class="${have.has(c)?'got':''}">${have.has(c)?'已經帶了':'沒帶'}</em></div>`).join('')}</div>
          <div class="srBt"><button class="tb" id="tuSkill">換技能卡</button><button class="tb" id="tuRole">換我打的位置</button></div></div>
        <button class="mb big" id="tuGo" ${open?'':'disabled'}>${open?'開始比賽 ▶':'還沒開放'}</button><small class="srHist">${hist}</small></div></div>`;
  el.querySelector('.srNm b').textContent=s.name;}
// 結算畫面的訊息（ui/results.js 用）
export function tourAfter(win){const id=MATCH.school,s=SCHOOLS[id],pf=profCur(),nx=tourNext(pf);
  if(!win)return{msg:`輸給 ${s.name}……看一下球探報告，換一套技能再挑戰！`,next:null};
  if(tourDone(pf)&&!nx&&id===SCHOOL_ORDER[SCHOOL_ORDER.length-1])return{msg:`打贏 ${s.name}！全國冠軍！`,next:null};
  return{msg:`打贏 ${s.name}！${nx?`下一場：${SCHOOLS[nx].name}`:''}`,next:nx};}

export function init_ui_tour(){
document.addEventListener('click',e=>{if($('vTour').hidden)return;
  const b=e.target.closest('[data-tu]');if(b){TU.sel=b.dataset.tu;TU.view='map';renderTour();return;}
  if(e.target.closest('#tuScout')){TU.view='scout';renderTour();$('vTour').scrollTop=0;return;}
  if(e.target.closest('#tuBack')){if(TU.view==='scout'){TU.view='map';renderTour();}else toMenu('vMenu');return;}
  if(e.target.id==='tuSkill'){openProfile({school:TU.sel});return;}
  // 開始比賽：看完劇情直接開打（2026-12-25：以前後面還有一頁一樣的出賽頁，要多按一次）；想換位置走「換我打的位置」
  if(e.target.id==='tuGo'||e.target.id==='tuRole'){const go=e.target.id==='tuGo';MATCH.mode='tour';MATCH.school=TU.sel;MATCH.career=false;if(!go){show('vPrep');return;}playStory(TU.sel+'.pre',()=>{renderPrep();$('pGo').click();},{once:true});return;}
  if(e.target.id==='tuStory'){playStory(TU.sel+'.pre',null,{nosave:true});return;}
  if(e.target.id==='tuStory2'){playStory(TU.sel+'.win',null,{nosave:true,extra:{win:1}});return;}});
}
