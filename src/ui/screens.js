// 頁面切換
import { $ } from '../core/dom.js';
import { g3 } from '../input/devices.js';
import { demo } from '../sim/modes/demo.js';
import { renderTour } from './tour.js';
import { renderHelp, renderPrep } from './prep.js';
import { renderStage } from './stage.js';
import { renderRoster } from './roster.js';
import { NET, netReset } from '../net/session.js';
import { netStatus, renderNet } from './lobby.js';
import { renderCareer } from './career.js';


export const PAGES=['vMenu','vPrep','vHelp','vPause','vOver','vSet','vMocap','vSkin','vNet','vNetEnd','vTrain','vTree','vTour','vStage','vRoster','vCareer'];
// 用滑鼠或手指玩的人不要看到黃色焦點框（換頁時程式會自動把焦點放在第一顆按鈕）；按過 Tab 或方向鍵才顯示
if(typeof addEventListener==='function'){addEventListener('keydown',e=>{if(/^(Tab|Arrow)/.test(e.key))document.body.dataset.kb='1';},true);addEventListener('pointerdown',()=>{delete document.body.dataset.kb;},true);}
export function show(id){PAGES.filter(x=>x!=='vSet').forEach(x=>$(x).hidden=x!==id);if(id&&document.pointerLockElement)document.exitPointerLock();if(id){const b=$(id).querySelector('button');if(b)b.focus();}else g3.focus();
  if(id==='vPrep')renderPrep();if(id==='vStage')renderStage();if(id==='vHelp')renderHelp();if(id==='vTour')renderTour();if(id==='vRoster')renderRoster();if(id==='vCareer')renderCareer();}
export function toMenu(v){if(v==='vMenu'){demo();}show(v);}

export function init_ui_screens(){
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{if(NET.on&&!NET.started&&!$('vNet').hidden){netReset();netStatus('已離開房間');renderNet();}/* 不離開的話，之後開單機比賽會走連線的流程而不會動 */toMenu(b.dataset.go);});
}
