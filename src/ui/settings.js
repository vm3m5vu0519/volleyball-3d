// 設定頁
import { applyRoster } from '../view/character/skins.js';
import { AMB } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { STAT } from '../data/characters.js';
import { st100 } from '../data/proficiency.js';
import { INP } from '../input/devices.js';
import { S, saveS } from '../model/settings.js';
import { PRES } from '../sim/pres.js';
import { inMatch } from '../sim/world.js';
import { renderKB } from './keybinds.js';
import { show } from './screens.js';
import { lobbyArtSync } from './lobbyArt.js';
import { NET } from '../net/session.js';
import { rebuildRigs } from '../view/character/rig.js';
import { applyGfx } from '../view/renderer.js';

// 介面動畫（換頁、卡片、數字）開不開：設定「介面動畫」
export const uiAnimOn=()=>S.uiAnim===undefined?true:+S.uiAnim!==0;
// data-def：這個設定還沒存過（S 裡沒有）時當成哪一個。2026-12-05「王牌登場演出」用：不在 S 的預設值裡多放一個鍵，沒改過設定的人存檔內容不變
export function syncSeg(){if(document.body)document.body.dataset.anim=uiAnimOn()?'1':'0';document.querySelectorAll('.seg[data-k]').forEach(seg=>{const k=seg.dataset.k,v=S[k]===undefined&&seg.dataset.def!==undefined?seg.dataset.def:S[k];seg.querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-pressed',String(String(v)===b.dataset.v)));});}
// 設定分成四頁（2026-12-25，暫時版）：以前二十幾列一路排到底。每一列屬於哪頁寫在 SETG，沒寫到的放「比賽」
const SETG=[['play','比賽',''],['cam','鏡頭',',cam,fpTrack,sens,'],['show','畫面・聲音',',gfx,roster,cutin,ent,lobbyArt,uiAnim,shake,slow,traj,sound,musVol,sfxVol,'],['key','按鍵','']];
export function setTab(g){const B=$('vSet').querySelector('.box');B.dataset.g=g;B.querySelectorAll('[data-setg]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.setg===g)));
  B.querySelectorAll(':scope>.row').forEach(r=>{const k=r.querySelector('.seg').dataset.k,m=SETG.find(x=>x[2].includes(','+k+','));r.hidden=(m?m[0]:'play')!==g;});
  B.querySelectorAll('[data-setkb]').forEach(e=>e.hidden=g!=='key');B.scrollTop=0;}
function setTabsInit(){const B=$('vSet').querySelector('.box'),h=B.querySelector('h2'),n=document.createElement('div');n.className='setTabs';n.innerHTML=SETG.map(([k,t])=>`<button class="pill" data-setg="${k}" type="button">${t}</button>`).join('');h.after(n);
  n.onclick=e=>{const b=e.target.closest('[data-setg]');if(b)setTab(b.dataset.setg);};for(const e of [B.querySelector(':scope>h3'),B.querySelector(':scope>p.sub'),$('kbList'),$('kbReset')])if(e)e.dataset.setkb='1';setTab('play');}
export let setFromPause=false;
export function openSettings(){setFromPause=inMatch();if(setFromPause){if(!NET.on)PRES.paused=true;/* 連線比賽沒有單人的暫停：設了會解不開 */$('vPause').hidden=true;}INP.capture=null;renderKB();$('vSet').hidden=false;$('vSet').querySelector('.opt').focus();}
export function closeSettings(){INP.capture=null;$('vSet').hidden=true;if(setFromPause)show('vPause');}
export function statBars(base,add){return Object.keys(STAT).map(k=>{const b=base[k],x=add&&add[k]||0;
  return `<span>${STAT[k]}</span><i><em style="width:${Math.min(100,(b+x)*100/10)}%"></em><b style="width:${Math.min(100,b*100/10)}%"></b></i><span>${st100(b+x)}</span>`;}).join('');}
export function press(box,v){box.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));}

export function init_ui_settings(){
setTabsInit();
document.querySelectorAll('.seg[data-k]').forEach(seg=>{const k=seg.dataset.k;seg.querySelectorAll('.opt').forEach(b=>b.addEventListener('click',()=>{S[k]=k==='diff'?b.dataset.v:+b.dataset.v;saveS();syncSeg();if(k==='gfx'){applyGfx();rebuildRigs();}if(k==='roster')applyRoster();if(k==='lobbyArt')lobbyArtSync();if(k==='sound'&&AMB)AMB._v=undefined;}));});syncSeg();
$('bBack').onclick=closeSettings;$('bPSet').onclick=openSettings;
}
