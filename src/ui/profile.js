// 「我的角色」畫面：角色檔案（3 個欄位）、外觀、熟練度、技能組合（主動 1＋被動 3，全部開放）
//   取代以前的「球員培養」（升級加點、技能樹投點）。見 docs/tournament-design.md §1、§2
import { SFX } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { CHARS, STAT } from '../data/characters.js';
import { PF_BASE, PF_MAXL, PF_STEP, PK, PK_HOW, PK_N, pfNeed } from '../data/proficiency.js';
import { ROLE, ROLES } from '../data/roles.js';
import { TB, TSK } from '../data/skilltree.js';
import { prep } from '../model/lineup.js';
import { TS, skMul } from '../model/loadout.js';
import { LO_SETS, PROF, SLOT_PAS, findChar, normLo, pfLv, profCur, profDel, profNew, profSave, profStats } from '../model/profile.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { PAGES, show } from './screens.js';

export const TV={sel:null,hov:null,from:'vMenu'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function openProfile(){TV.from=PAGES.find(x=>x!=='vTree'&&!$(x).hidden)||'vMenu';TV.sel=null;show('vTree');$('trBack').textContent=TV.from==='vMenu'?'← 主選單':'← 賽前準備';renderProfile();}
// 能力雷達圖（5～10）
export function radarSvg(st){const K=['pow','jmp','spd','blk','set','rcv'],R=86,c=110,MX=PF_BASE+PF_MAXL*PF_STEP;
  const pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3,r=R*(.1+.9*Math.min(1,v/MX));return[c+Math.cos(a)*r,c+Math.sin(a)*r];};
  const poly=S=>K.map((k,i)=>pt(i,S[k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const ring=s=>K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3;return(c+Math.cos(a)*R*s).toFixed(1)+','+(c+Math.sin(a)*R*s).toFixed(1);}).join(' ');
  const base={};K.forEach(k=>base[k]=PF_BASE);
  const lab=K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3,x=c+Math.cos(a)*(R+16),y=c+Math.sin(a)*(R+16)+4,an=Math.abs(x-c)<4?'middle':x>c?'start':'end';
    return`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" class="rdL">${STAT[k]} <tspan class="rdV">${st[k].toFixed(1)}</tspan></text>`;}).join('');
  return`<svg viewBox="-34 -6 288 232" class="radar" role="img" aria-label="能力雷達圖">${[.25,.5,.75,1].map(s=>`<polygon points="${ring(s)}" class="rdG"/>`).join('')}
    <polygon points="${poly(st)}" class="rdCur"/><polygon points="${poly(base)}" class="rdBase"/>${lab}</svg>`;}
function skBtn(s,on,full){const b=TB.find(x=>x.id===s.br);
  return`<button class="tNode${s.act?' act':''}${on?' max eq':''}${!on&&full?' lock':''}${TV.sel===s.id?' sel':''}" data-sk="${s.id}" style="--bc:${s.col||b.col}" aria-pressed="${on}" aria-label="${s.name}">
    <span class="tIc">${s.act?'◆':'●'}</span><span class="tNm">${s.name}</span>${on&&s.act?'<em class="tEq">Q</em>':''}</button>`;}
export function renderProfile(){const box=$('trBody');if(!box)return;const pf=profCur();
  $('trWho').innerHTML=PROF.slots.map((p,i)=>`<button class="pill" data-pslot="${i}" aria-pressed="${i===PROF.cur&&!!p}">${p?esc(p.name):'＋ 新角色'}<small> ${p?`第 ${i+1} 格`:''}</small></button>`).join('');
  const ed=$('pfEdit');
  if(!pf){ed.innerHTML='<p class="sub">這一格還沒有角色，點上面的「＋ 新角色」建立。</p>';$('trTree').innerHTML='';$('trInfo').innerHTML='';$('trRadar').innerHTML='';return;}
  const looks=ROLES.map(r=>`<optgroup label="${ROLE[r].name}">${CHARS[r].map(c=>`<option value="${c.id}" ${c.id===pf.look?'selected':''}>${c.name}（${c.type}）</option>`).join('')}</optgroup>`).join('');
  const sk=Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote).map(id=>`<option value="${id}" ${id===pf.skin?'selected':''}>${esc(SKINS[id].name)}</option>`).join('');
  ed.innerHTML=`<label class="pfF">名字 <input id="pfName" maxlength="12" value="${esc(pf.name)}"></label>
    <label class="pfF">外型 <select id="pfLook">${looks}</select></label>
    <label class="pfF">角色模型 <select id="pfSkin"><option value="">跟著外型</option>${sk}</select></label>
    <button class="tb" id="pfDel">刪除這個角色</button>
    <p class="sub" style="margin:4px 0 0;font-size:12px">外型只影響長相，能力每個角色起始都一樣（全部 5），靠熟練度成長。打過 ${pf.games|0} 場。</p>`;
  // 技能組合
  const lo=normLo(pf.sets[pf.set],'oh'),full=lo.pas.length>=SLOT_PAS;
  const tabs=Array.from({length:LO_SETS},(_,i)=>`<button class="pill" data-pset="${i}" aria-pressed="${i===pf.set}">組合 ${i+1}</button>`).join('');
  $('trTree').innerHTML=`<div class="big2">${tabs}<small style="color:var(--dim);align-self:center">選中的組合就是下一場帶上場的</small></div>
    <div class="pfRowH">主動技能<small>挑 1 個，量表滿了按 Q</small></div><div class="tRow pfRow">${TSK.filter(s=>s.act).map(s=>skBtn(s,lo.act===s.id,false)).join('')}</div>
    <div class="pfRowH">被動技能<small>最多 ${SLOT_PAS} 個（${lo.pas.length}／${SLOT_PAS}），一直有效</small></div><div class="tRow pfRow">${TSK.filter(s=>!s.act&&s.br!=='cnt').map(s=>skBtn(s,lo.pas.includes(s.id),full)).join('')}</div>
    <div class="pfRowH">對策技能<small>也是被動、佔同樣的 ${SLOT_PAS} 格；針對全國大賽的特殊敵人（對手情報會建議帶哪個）</small></div><div class="tRow pfRow">${TSK.filter(s=>s.br==='cnt').map(s=>skBtn(s,lo.pas.includes(s.id),full)).join('')}</div>`;
  renderInfo();
  // 能力與熟練度
  const st=profStats(pf);
  $('trRadar').innerHTML=radarSvg(st)+`<div class="pfLv">${PK.map(k=>{const L=pfLv(pf,k),need=pfNeed(L),x=pf.xp[k]||0,mx=L>=PF_MAXL;
      return`<div class="pfK" title="${PK_HOW[k]}"><span>${PK_N[k]} <small>→ ${STAT[k]} ${st[k].toFixed(1)}</small></span><b>Lv ${L}</b><i><em style="width:${mx?100:Math.round(x*100/need)}%"></em></i><small>${mx?'MAX':x+' / '+need}</small></div>`;}).join('')}</div>
    <p class="sub" style="font-size:12px;margin:6px 0 0">做什麼動作就漲什麼：${PK.map(k=>`${PK_N[k]}＝${PK_HOW[k]}`).join('；')}。一場每條最多漲 3 級；自由比賽、訓練、多人連線都算。</p>`;}
export function renderInfo(){const pf=profCur();if(!pf)return;const st=profStats(pf),lo=normLo(pf.sets[pf.set],'oh');
  document.querySelectorAll('#trTree .tNode').forEach(n=>n.classList.toggle('sel',n.dataset.sk===TV.sel));
  const sid=TV.sel||TV.hov,s=sid&&TS[sid];
  if(s){const b=TB.find(x=>x.id===s.br),m=skMul(st,s.id),on=s.act?lo.act===s.id:lo.pas.includes(s.id);
    $('trInfo').innerHTML=`<div class="tiH"><b style="color:${s.col||b.col}">${s.name}</b><span>${s.act?'主動技能（量表滿了按 Q）':'被動技能（一直有效）'}・${b.name}${on?'・已帶上場':''}</span></div>
      <div class="tiE">${s.d(s.max,m)}</div>${s.act?`<div class="tiM">威力看${STAT[b.stat]}：目前 ${st[b.stat].toFixed(1)} → 倍率 ×${m.toFixed(2)}（能力越高，技能越強）</div>`:''}
      <div class="big2"><button class="tb" data-tact="tog">${s.act?(on?'已帶上場':'帶上場（Q）'):on?'拿下來':(lo.pas.length>=SLOT_PAS?`被動已滿（${SLOT_PAS} 個）`:'帶上場')}</button></div>`;}
  else $('trInfo').innerHTML=`<div class="tiE">點一個技能看說明，再點一次帶上場／拿下來。◆＝主動技能（帶 1 個），●＝被動技能（帶 ${SLOT_PAS} 個）。技能全部開放，看對手換組合。</div>`;}
// 帶上場／拿下來
function toggle(sid){const pf=profCur(),s=TS[sid];if(!pf||!s)return false;const lo=normLo(pf.sets[pf.set],'oh');
  if(s.act){if(lo.act===sid)return false;lo.act=sid;}else if(lo.pas.includes(sid))lo.pas=lo.pas.filter(x=>x!==sid);else{if(lo.pas.length>=SLOT_PAS)return false;lo.pas.push(sid);}
  pf.sets[pf.set]=lo;profSave();return true;}

export function init_ui_profile(){
document.addEventListener('click',e=>{if(e.target.closest('[data-openprof]'))openProfile();});
document.addEventListener('click',e=>{if($('vTree').hidden)return;
  const w=e.target.closest('[data-pslot]');if(w){const i=+w.dataset.pslot;if(!PROF.slots[i])profNew(i,'角色 '+(i+1),prep.chars[prep.role],prep.role);else{PROF.cur=i;profSave();}TV.sel=null;renderProfile();return;}
  const st=e.target.closest('[data-pset]');if(st){const pf=profCur();if(pf){pf.set=+st.dataset.pset;profSave();renderProfile();}return;}
  const n=e.target.closest('[data-sk]');if(n){if(TV.sel===n.dataset.sk){if(toggle(TV.sel))SFX.call&&SFX.call();renderProfile();}else{TV.sel=n.dataset.sk;renderInfo();}return;}
  const a=e.target.closest('[data-tact]');if(a&&TV.sel){if(toggle(TV.sel))SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.id==='pfDel'){const b=e.target;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認刪除（熟練度會不見）';setTimeout(()=>{b.dataset.arm='';b.textContent='刪除這個角色';},3000);return;}profDel(PROF.cur);renderProfile();return;}
  if(e.target.id==='trBack'){show(TV.from||'vPrep');}});
document.addEventListener('change',e=>{if($('vTree').hidden)return;const pf=profCur();if(!pf)return;
  if(e.target.id==='pfName'){pf.name=e.target.value.trim().slice(0,12)||pf.name;profSave();renderProfile();}
  else if(e.target.id==='pfLook'){pf.look=findChar(e.target.value).id;profSave();}
  else if(e.target.id==='pfSkin'){const v=e.target.value;pf.skin=v;profSave();if(v&&SKINS[v]&&!SKINS[v].gltf){e.target.disabled=true;loadRemote(v).then(()=>{e.target.disabled=false;});}}});
document.addEventListener('mouseover',e=>{if($('vTree').hidden)return;const n=e.target.closest('[data-sk]'),hv=n?n.dataset.sk:null;if(!TV.sel&&hv!==TV.hov){TV.hov=hv;renderInfo();}});
}
