// 角色圖鑑（2026-12-07，暫時版）：12 位角色的立繪、位置、能力、台詞、Q 版小人。左邊點頭像，右邊換人（每次換人動畫重播）
import { $ } from '../core/dom.js';
import { CHARS, STAT } from '../data/characters.js';
import { LOBBY_ART, artById, artFaceCss, chibiUrl } from '../data/lobbyArt.js';
import { st100 } from '../data/proficiency.js';
import { ROLE } from '../data/roles.js';
import { STORY_RAR } from '../data/story.js';
import { findChar, profCur, setLook } from '../model/profile.js';
import { playReveal } from './reveal.js';
import { liveFill } from '../view/liveArt.js';

export const RS={cur:''};
const GROUPS=[['oh','OUTSIDE'],['mb','MIDDLE'],['op','OPPOSITE'],['set','SETTER']].map(([r,en])=>[r,ROLE[r].name+' '+en]);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rsMine=a=>{const pf=profCur();return!!pf&&!pf.skin&&findChar(pf.look).id===a.ch;};   // 我現在是不是這個角色的樣子
function rsShow(a){const box=$('rsShow');if(!box||!a)return;RS.cur=a.id;let c=null;for(const r in CHARS)c=c||CHARS[r].find(x=>x.id===a.ch);
  box.style.setProperty('--rc',a.color);
  // 每張立繪用同樣的高度、照臉的位置對齊（--fx 臉在圖上的左右、--ax 臉在框裡的左右），不照圖的寬度縮放：空的手往旁邊伸、圖比較寬，以前整個人被縮小往下掉
  box.innerHTML=`<b class="rsNo" aria-hidden="true">${String(a.no).padStart(2,'0')}</b><i class="rsFig" data-live="${a.id}" style="--ar:${a.w/a.h};--fx:${a.face[0]};--ax:${Math.max(.79,.46+a.face[0]*.95*a.w/a.h).toFixed(3)}"></i>
    <div class="rsInfo"><span class="rsPos">${esc(a.pos)}${c?'・'+esc(c.type):''}</span><h3>${esc(a.name)}<small>${esc(a.en||'')}</small></h3><p class="rsQ">「${esc(a.quote)}」</p>
    ${c?`<div class="rsSt">${Object.keys(STAT).map((k,i)=>`<span>${STAT[k]}</span><u><i style="--v:${c.st[k]*10}%;--k:${i}"></i></u><em>${st100(c.st[k])}</em>`).join('')}</div><p class="rsTip">這是${esc(a.name)}原本的能力。換成${esc(a.name)}的樣子，你自己的能力數字不會變。</p><p class="rsNote">${esc(c.note||'')}</p>`:''}
    <div class="rsBt">${c&&profCur()?`<button class="tb rsUse" id="rsUse"${rsMine(a)?' disabled':''}>${rsMine(a)?'✔ 你正在用':'用這個角色'}</button>`:''}<button class="tb rsRv" id="rsRv">登場動畫 ▶</button></div><i class="rsChibi" style="background-image:url(${chibiUrl(a)})"></i></div>`;
  {const u=$('rsUse');if(u)u.onclick=()=>{const pf=profCur();pf.skin='';setLook(pf,a.ch);u.textContent='✔ 你正在用';u.disabled=true;};}   // 跟「我的球隊 → 外觀」點長相同一個函式；另外選過的 3D 模型清掉，才看得到這個角色
  liveFill(box);$('rsRv').onclick=()=>playReveal([{art:a,rar:STORY_RAR[a.id]||2,stamp:'REPLAY'}]);
  $('rsList').querySelectorAll('.rsT').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===a.id));}
export function renderRoster(){const list=$('rsList');if(!list)return;
  list.innerHTML=GROUPS.map(([r,t])=>`<div class="rsG">${t}</div>`+(CHARS[r]||[]).map(c=>{const a=LOBBY_ART.find(x=>x.ch===c.id);
    return a?`<button class="rsT" data-v="${a.id}" style="--rc:${a.color}" aria-pressed="false"><i style="${artFaceCss(a,1,.85)}"></i><b>${esc(a.name)}</b></button>`:'';}).join('')).join('');
  list.querySelectorAll('.rsT').forEach(b=>b.onclick=()=>rsShow(artById(b.dataset.v)));
  rsShow(artById(RS.cur)||LOBBY_ART[0]);}
