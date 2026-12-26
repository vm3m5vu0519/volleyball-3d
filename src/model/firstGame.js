// 還沒打完過任何一場比賽（教學、訓練不算）：右下的要球說明先不顯示，打完一場再出現。左上的三個條件第一場就會顯示（使用者：每場都要有）
import { PROF } from './profile.js';
import { S, saveS } from './settings.js';
// 舊存檔已經打過的（熟練度結算過）直接算打過。要在教學結算之前先問一次（教學也會結算熟練度），所以 ui/tutorial.js 一開始就會呼叫
export function firstGame(){if(S.played===undefined){S.played=PROF.slots.some(p=>p&&(p.games|0)>0)?1:0;saveS();}return!S.played;}
export function playedGame(){if(!S.played){S.played=1;saveS();}}
