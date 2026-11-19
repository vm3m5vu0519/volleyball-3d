// 自動畫質：比賽中連續幾秒低於約 30 格，就自動把畫質降一級（陰影、描邊、後製會關掉），並在畫面上說一聲。
// 設定頁的「畫質」可以隨時改回來；改回來之後這一場不會再自動降。
import { S, saveS } from '../model/settings.js';
import { say } from '../sim/feedback.js';
import { PRES } from '../sim/pres.js';
import { inMatch } from '../sim/world.js';
import { rebuildRigs } from '../view/character/rig.js';
import { applyGfx } from '../view/renderer.js';
import { syncSeg } from './settings.js';

let ema=0,bad=0,last=-1,off=false;
export function autoGfxFrame(d){if(off||!inMatch()||PRES.paused||d<=0||document.hidden){ema=0;return;}
  if(last>=0&&+S.gfx>last){off=true;return;}   // 玩家自己調高了：這一場不再自動降
  ema=ema?ema*.95+d*.05:d;if(ema>1/31)bad+=d;else bad=Math.max(0,bad-d*2);
  if(bad>4&&+S.gfx>0){S.gfx=+S.gfx-1;last=S.gfx;saveS();applyGfx();rebuildRigs();syncSeg();say('畫面有點卡，已自動調低畫質（設定裡可以改回來）','#ffd23f');bad=0;ema=0;}}
