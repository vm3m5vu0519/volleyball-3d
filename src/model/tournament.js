// 全國大賽進度：記在角色檔案上（pf.tour），每個人各自記（docs/tournament-design.md §0）
import { SCHOOL_ORDER } from '../data/tournament.js';
import { profSave } from './profile.js';
export const tourOf=pf=>{if(!pf)return{clear:{},tries:{}};if(!pf.tour)pf.tour={clear:{},tries:{}};pf.tour.clear=pf.tour.clear||{};pf.tour.tries=pf.tour.tries||{};return pf.tour;};
export const tourCleared=(pf,id)=>!!tourOf(pf).clear[id];
// 照順序打：前面的學校全部打過才開下一所（打過的隨時可以重打）
export function tourOpen(pf,id){const i=SCHOOL_ORDER.indexOf(id);if(i<0)return false;for(let k=0;k<i;k++)if(!tourCleared(pf,SCHOOL_ORDER[k]))return false;return true;}
export const tourNext=pf=>SCHOOL_ORDER.find(id=>!tourCleared(pf,id))||null;
export const tourDone=pf=>SCHOOL_ORDER.every(id=>tourCleared(pf,id));
export function tourRecord(pf,id,win,score){if(!pf)return;const T=tourOf(pf);T.tries[id]=(T.tries[id]|0)+1;if(win&&!T.clear[id])T.clear[id]={score,tries:T.tries[id]};profSave();}
