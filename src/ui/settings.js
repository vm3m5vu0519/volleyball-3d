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
import { rebuildRigs } from '../view/character/rig.js';
import { applyGfx } from '../view/renderer.js';

// data-def：這個設定還沒存過（S 裡沒有）時當成哪一個。2026-12-05「王牌登場演出」用：不在 S 的預設值裡多放一個鍵，沒改過設定的人存檔內容不變
export function syncSeg(){document.querySelectorAll('.seg[data-k]').forEach(seg=>{const k=seg.dataset.k,v=S[k]===undefined&&seg.dataset.def!==undefined?seg.dataset.def:S[k];seg.querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-pressed',String(String(v)===b.dataset.v)));});}
export let setFromPause=false;
export function openSettings(){setFromPause=inMatch();if(setFromPause){PRES.paused=true;$('vPause').hidden=true;}INP.capture=null;renderKB();$('vSet').hidden=false;$('vSet').querySelector('.opt').focus();}
export function closeSettings(){INP.capture=null;$('vSet').hidden=true;if(setFromPause)show('vPause');}
export function statBars(base,add){return Object.keys(STAT).map(k=>{const b=base[k],x=add&&add[k]||0;
  return `<span>${STAT[k]}</span><i><em style="width:${Math.min(100,(b+x)*100/10)}%"></em><b style="width:${Math.min(100,b*100/10)}%"></b></i><span>${st100(b+x)}</span>`;}).join('');}
export function press(box,v){box.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));}

export function init_ui_settings(){
document.querySelectorAll('.seg[data-k]').forEach(seg=>{const k=seg.dataset.k;seg.querySelectorAll('.opt').forEach(b=>b.addEventListener('click',()=>{S[k]=k==='diff'?b.dataset.v:+b.dataset.v;saveS();syncSeg();if(k==='gfx'){applyGfx();rebuildRigs();}if(k==='roster')applyRoster();if(k==='lobbyArt')lobbyArtSync();if(k==='sound'&&AMB)AMB.gain.value=.028*(+S.sound||0);}));});syncSeg();
$('bBack').onclick=closeSettings;$('bPSet').onclick=openSettings;
}
