// 技能樹與屬性雷達圖畫面
import { SFX } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { CHARS, STAT } from '../data/characters.js';
import { ROLE, ROLES } from '../data/roles.js';
import { TB, TIER_REQ, TSK } from '../data/skilltree.js';
import { GROW_CAP, STAT_KEYS, gOf, gSpend } from '../model/growth.js';
import { prep } from '../model/lineup.js';
import { TS, autoInvest, brPts, canInvest, canRefund, charRole, equip, gateReason, invest, refund, treeOf, treeReset } from '../model/loadout.js';
import { PV } from './preview.js';
import { PAGES, show } from './screens.js';

export const TV={cid:null,sel:null,hov:null,prev:null};
export function openTree(cid){TV.from=PAGES.find(x=>x!=='vTree'&&!$(x).hidden)||'vMenu';
  // 如果沒有指定角色，用第一個有效角色當預設
  const fallback=cid||PV.cid||prep.chars[prep.role]||Object.values(CHARS)[0][0].id;
  TV.cid=fallback;TV.sel=null;show('vTree');$('trBack').textContent=TV.from==='vMenu'?'← 主選單':'← 賽前準備';renderTree();}
// 全部角色都可以在技能樹培養
export function treeChars(){return ROLES.flatMap(r=>CHARS[r].map(c=>({r,c})));}
export function effSt(cid,extra){const r=charRole(cid),c=CHARS[r].find(x=>x.id===cid),g=treeOf(cid),st={};for(const k of STAT_KEYS){st[k]=Math.min(GROW_CAP,c.st[k]+(g.add[k]||0)+(extra===k?1:0));}return{base:c.st,st};}
// 六角雷達圖：灰＝原本能力、金＝加點後、虛線＝再加一點的預覽
export function radarSvg(cid,prevK){const {base,st}=effSt(cid),pv=prevK?effSt(cid,prevK).st:null,K=['pow','jmp','spd','blk','set','rcv'],R=86,c=110;
  const pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3,r=R*(.1+.9*Math.min(1,v/GROW_CAP));return[c+Math.cos(a)*r,c+Math.sin(a)*r];};
  const poly=S=>K.map((k,i)=>pt(i,S[k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const ring=s=>K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3;return(c+Math.cos(a)*R*s).toFixed(1)+','+(c+Math.sin(a)*R*s).toFixed(1);}).join(' ');
  const lab=K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3,x=c+Math.cos(a)*(R+16),y=c+Math.sin(a)*(R+16)+4,an=Math.abs(x-c)<4?'middle':x>c?'start':'end',ad=st[k]-base[k];
    return`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" class="rdL">${STAT[k]} <tspan class="rdV">${st[k]}</tspan>${ad?`<tspan class="rdA"> +${ad}</tspan>`:''}</text>`;}).join('');
  return`<svg viewBox="-34 -6 288 232" class="radar" role="img" aria-label="能力雷達圖">${[.25,.5,.75,1].map(s=>`<polygon points="${ring(s)}" class="rdG"/>`).join('')}
    ${K.map((k,i)=>{const p2=pt(i,GROW_CAP);return`<line x1="${c}" y1="${c}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" class="rdG"/>`;}).join('')}
    <polygon points="${poly(st)}" class="rdCur"/><polygon points="${poly(base)}" class="rdBase"/>${pv?`<polygon points="${poly(pv)}" class="rdPrev"/>`:''}${lab}</svg>`;}
export function nodeHTML(g,s,cid){const r=g.tree[s.id]||0,lock=gateReason(g.tree,s),can=canInvest(g,s),st=effSt(cid).st,b=TB.find(x=>x.id===s.br);
  const seg=Array.from({length:s.max},(_,i)=>`<i class="${i<r?'on':''}"></i>`).join('');
  return`<button class="tNode${s.act?' act':''}${s.tier===3?' t3':''}${lock?' lock':''}${can?' can':''}${r>=s.max?' max':''}${TV.sel===s.id?' sel':''}${g.eq===s.id?' eq':''}" data-sk="${s.id}" style="--bc:${s.col||b.col}" aria-label="${s.name} ${r}/${s.max}">
    <span class="tIc">${s.act?'◆':'●'}</span><span class="tNm">${s.name}</span><span class="tSeg">${seg}</span>${g.eq===s.id?'<em class="tEq">Q</em>':''}</button>`;}
export function renderTree(){const box=$('trBody');if(!box||!TV.cid)return;const cid=TV.cid,g=treeOf(cid),role=charRole(cid),ch=CHARS[role].find(c=>c.id===cid),{st}=effSt(cid);
  // 角色選擇：依位置分組
  const whoH=ROLES.map(r=>{const rcs=CHARS[r].map(c=>`<button class="pill" data-tc="${c.id}" aria-pressed="${c.id===cid}">${c.name}<small> Lv${gOf(c.id).lv}</small></button>`).join('');
    return`<span class="trWhoGrp"><small>${ROLE[r].short}</small>${rcs}</span>`;}).join('');
  $('trWho').innerHTML=whoH;
  $('trPts').innerHTML=`<span>Lv <b>${g.lv}</b></span><span>技能點 <b>${g.sp}</b></span><span>屬性點 <b>${g.pts}</b></span><span class="trEqN">上場技能（Q）：<b style="color:${g.eq?TS[g.eq].col:'var(--dim)'}">${g.eq?TS[g.eq].name:'沒有'}</b></span>`;
  // 技能樹：4 欄 × （T1、門檻、T2、門檻、T3）
  let h='';for(const b of TB){const n=brPts(g.tree,b.id),m=(.7+st[b.stat]*.06);
    h+=`<div class="tCol" style="--bc:${b.col}"><div class="tHd"><b>${b.name}</b><small>${n} 點・威力看${STAT[b.stat]} ${st[b.stat]}（×${m.toFixed(2)}）</small></div>`;
    for(const t of [1,2,3]){if(t>1){const need=TIER_REQ[t],have=brPts(g.tree,b.id,t);h+=`<div class="tGate${have>=need?' ok':''}">${Math.min(have,need)} / ${need}${have>=need?' ✓':''}</div>`;}
      h+=`<div class="tRow">${TSK.filter(s=>s.br===b.id&&s.tier===t).map(s=>nodeHTML(g,s,cid)).join('')}</div>`;}
    h+='</div>';}
  $('trTree').innerHTML=h;
  renderInfo();renderRadar();}
export function renderInfo(){const cid=TV.cid,g=treeOf(cid),{st}=effSt(cid);
  document.querySelectorAll('#trTree .tNode').forEach(n=>n.classList.toggle('sel',n.dataset.sk===TV.sel));
  // 詳細說明
  const sid=TV.sel||TV.hov,s=sid&&TS[sid];
  if(s){const r=g.tree[s.id]||0,b=TB.find(x=>x.id===s.br),m=.7+st[b.stat]*.06,lock=gateReason(g.tree,s);
    $('trInfo').innerHTML=`<div class="tiH"><b style="color:${s.col||b.col}">${s.name}</b><span>${s.act?'主動技能（帶上場，量表滿了按 Q）':'被動技能（一直有效）'}・${b.name} 第 ${s.tier} 層・${r} / ${s.max}</span></div>
      <div class="tiE">${r?`目前：${s.d(r,m)}`:'還沒學'}${r<s.max?`<br><span class="tiN">${r?'下一級':'學會後'}：${s.d(r+1,m)}</span>`:''}</div>
      ${s.act?`<div class="tiM">威力看${STAT[b.stat]}：目前 ${st[b.stat]} → 倍率 ×${m.toFixed(2)}（能力越高，技能越強）</div>`:''}
      ${lock?`<div class="tiL">🔒 ${lock}</div>`:''}
      <div class="big2"><button class="tb" data-tact="inv" ${canInvest(g,s)?'':'disabled'}>投 1 點</button><button class="tb" data-tact="ref" ${canRefund(g,s)?'':'disabled'}>退 1 點</button>${s.act?`<button class="tb" data-tact="eq" ${r&&g.eq!==s.id?'':'disabled'}>${g.eq===s.id?'已帶上場':'帶上場（Q）'}</button>`:''}</div>`;}
  else $('trInfo').innerHTML='<div class="tiE">點一個技能看說明。雙擊（或按「投 1 點」）投點，右鍵退點。◆＝主動技能（挑一個帶上場），●＝被動技能。</div>';
}
export function renderRadar(){const cid=TV.cid,g=treeOf(cid),{st}=effSt(cid);
  // 雷達圖＋屬性加點
  $('trRadar').innerHTML=radarSvg(cid,TV.prev)+`<div class="trStat">${STAT_KEYS.map(k=>{const full=st[k]>=GROW_CAP;return`<button class="tb" data-ts="${k}" ${g.pts>0&&!full?'':'disabled'}>＋ ${STAT[k]} <small>${st[k]}${full?' MAX':''}</small></button>`;}).join('')}</div>
    <p class="sub" style="font-size:12px;margin:6px 0 0">灰色＝原本能力、金色＝加點後；游標停在 ＋ 上會用虛線預覽。能力最多 ${GROW_CAP}。</p>`;}

export function init_ui_tree(){
document.addEventListener('click',e=>{if($('vTree').hidden)return;
  const w=e.target.closest('[data-tc]');if(w){TV.cid=w.dataset.tc;TV.sel=null;renderTree();return;}
  const n=e.target.closest('[data-sk]');if(n){TV.sel=n.dataset.sk;renderInfo();return;}
  const a=e.target.closest('[data-tact]');if(a&&TV.sel){const k=a.dataset.tact;if(k==='inv'?invest(TV.cid,TV.sel):k==='ref'?refund(TV.cid,TV.sel):equip(TV.cid,TV.sel)){SFX.call&&SFX.call();}renderTree();return;}
  const s=e.target.closest('[data-ts]');if(s){if(gSpend(TV.cid,s.dataset.ts)){SFX.call&&SFX.call();}renderTree();return;}
  if(e.target.id==='trAuto'){autoInvest(TV.cid);renderTree();return;}
  if(e.target.id==='trReset'){const b=e.target;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認';setTimeout(()=>{b.dataset.arm='';b.textContent='重置技能點';},3000);return;}treeReset(TV.cid);renderTree();return;}
  if(e.target.id==='trBack'){show(TV.from||'vPrep');}});
document.addEventListener('dblclick',e=>{if($('vTree').hidden)return;const n=e.target.closest('[data-sk]');if(n&&invest(TV.cid,n.dataset.sk)){TV.sel=n.dataset.sk;SFX.call&&SFX.call();renderTree();}});
document.addEventListener('contextmenu',e=>{if($('vTree').hidden)return;const n=e.target.closest('[data-sk]');if(n){e.preventDefault();if(refund(TV.cid,n.dataset.sk)){TV.sel=n.dataset.sk;renderTree();}}});
document.addEventListener('mouseover',e=>{if($('vTree').hidden)return;const s=e.target.closest('[data-ts]'),n=e.target.closest('[data-sk]');const pk=s&&!s.disabled?s.dataset.ts:null,hv=n?n.dataset.sk:null;
  if(pk!==TV.prev){TV.prev=pk;renderRadar();}if(!TV.sel&&hv!==TV.hov){TV.hov=hv;renderInfo();}});

}
