// 頁面切換
import { $ } from '../core/dom.js';
import { g3 } from '../input/devices.js';
import { demo } from '../sim/modes/demo.js';
import { renderTour } from './tour.js';
import { renderHelp, renderPrep } from './prep.js';
import { renderStage } from './stage.js';
import { renderRoster } from './roster.js';
import { renderCareer } from './career.js';


export const PAGES=['vMenu','vPrep','vHelp','vPause','vOver','vSet','vMocap','vSkin','vNet','vTrain','vTree','vTour','vStage','vRoster','vCareer'];
export function show(id){PAGES.filter(x=>x!=='vSet').forEach(x=>$(x).hidden=x!==id);if(id){const b=$(id).querySelector('button');if(b)b.focus();}else g3.focus();
  if(id==='vPrep')renderPrep();if(id==='vStage')renderStage();if(id==='vHelp')renderHelp();if(id==='vTour')renderTour();if(id==='vRoster')renderRoster();if(id==='vCareer')renderCareer();}
export function toMenu(v){if(v==='vMenu'){demo();}show(v);}

export function init_ui_screens(){
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{toMenu(b.dataset.go);});
}
