// 暫停、結算頁按鈕
import { $ } from '../core/dom.js';
import { tourAfter } from './tour.js';
import { TCH, g3, held, heldBack } from '../input/devices.js';
import { NET, netLeave, netStart } from '../net/session.js';
import { netSend } from '../net/transport.js';
import { MATCH } from '../sim/modes/config.js';
import { trainAgain, trainStart, tutGo } from '../sim/modes/training.js';
import { PRES } from '../sim/pres.js';
import { newGame } from '../sim/rules/rally.js';
import { WORLD, inMatch } from '../sim/world.js';
import { renderNet } from './lobby.js';
import { show, toMenu } from './screens.js';

// 多人連線：Esc 開的是自己的選單（比賽照常進行）；選單裡可以「暫停比賽（所有人）」或「退出比賽」。
// 暫停是全場一起停：任何人都可以暫停和解除，實際由房主的電腦停住比賽（NET.frozen），畫面上方會顯示是誰暫停的。
export function netPauseUI(by){const on=NET.on&&NET.frozen&&inMatch();if(by!==undefined)NET.frozenBy=by;
  let bar=NET.bar;if(!bar){bar=NET.bar=document.createElement('div');bar.style.cssText='position:fixed;top:84px;left:50%;transform:translateX(-50%) skewX(-10deg);z-index:40;background:#ffd400;color:#000;font-weight:900;font-style:italic;padding:8px 28px;font-size:18px;pointer-events:none;white-space:nowrap';document.body.appendChild(bar);}
  bar.hidden=!on;if(on)bar.textContent=`⏸ ${NET.frozenBy||'有人'} 暫停了比賽（${TCH.on?'點右上角 Ⅱ':'按 Esc'} 開選單可以解除）`;syncPauseBtns();}
// 房主執行：真的把比賽停住／恢復，並通知所有人
export function netPauseSet(v,by){if(!NET.host||!inMatch())return;NET.frozen=!!v;PRES.paused=!!v;netSend({t:'npause',v:!!v,by});netPauseUI(by);}
export function netPauseAsk(v){if(NET.host)netPauseSet(v,NET.name);else netSend({t:'npause',v});}
// 暫停選單的字照現在在做什麼：練習寫「離開練習」、教學「離開教學」，大賽和生涯回到各自的頁面
const pzKind=()=>MATCH.mode==='train'?MATCH.tut?'tut':'train':MATCH.mode==='tour'?MATCH.career?'career':'tour':'free';
const PZ_OUT={train:'離開練習',tut:'離開教學',career:'放棄比賽・回生涯',tour:'放棄比賽・回全國大賽',free:'放棄比賽・回主選單'};
export function syncPauseBtns(){const n=NET.on,k=pzKind();$('bResume').textContent=k==='train'?'繼續練習':k==='tut'?'繼續教學':'繼續比賽';$('bTitle').textContent=PZ_OUT[k];$('bTitle').dataset.arm='';$('bPSet').textContent=TCH.on?'遊戲設定':'遊戲設定・按鍵';$('bRestart').hidden=n;$('bTitle').hidden=n;$('bNetPause').hidden=!n;$('bNetLeave').hidden=!n;$('pNetNote').hidden=!n;
  if(n){$('bNetPause').textContent=NET.frozen?'解除暫停（所有人）':'暫停比賽（所有人）';$('bNetLeave').textContent=NET.host?'退出比賽（你是房主，房間會關閉）':'退出比賽・離開房間';$('bNetLeave').dataset.arm='';
    $('pNetNote').textContent=NET.frozen?'比賽暫停中。':'這個選單開著時比賽還在進行；要全場停下來請按「暫停比賽」。';}}
export function togglePause(){if(!inMatch())return;
  if(NET.on){NET.menu=!NET.menu;for(const k in held)held[k]=false;if(!NET.menu)heldBack();if(NET.menu&&document.pointerLockElement)document.exitPointerLock();syncPauseBtns();show(NET.menu?'vPause':null);return;}
  PRES.paused=!PRES.paused;if(PRES.paused&&document.pointerLockElement)document.exitPointerLock();for(const k in held)held[k]=false;if(!PRES.paused)heldBack();syncPauseBtns();show(PRES.paused?'vPause':null);}

// 從選單按鈕開始比賽：馬上接回滑鼠，不用再點一下畫面
const lockIn=()=>{g3.focus();if(TCH.on)return;try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}};
export function init_ui_pause(){
$('bResume').onclick=togglePause;
$('bNetPause').onclick=()=>{netPauseAsk(!NET.frozen);};
$('bNetLeave').onclick=()=>{const b=$('bNetLeave');if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認退出';return;}NET.menu=false;PRES.paused=false;netLeave();netPauseUI();};
$('bRestart').onclick=()=>{PRES.paused=false;if(MATCH.mode==='train'){if(MATCH.tut){const i=MATCH.tut.i;show(null);trainAgain();tutGo(i);}else trainStart(MATCH.drill);return;}show(null);newGame();lockIn();};
$('bTitle').onclick=()=>{const k=pzKind();if(k==='career'||k==='tour'||k==='free'){const b=$('bTitle');if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次：這場不算，直接離開';return;}}PRES.paused=false;toMenu('vMenu');if(k==='train')show('vTrain');else if(k==='tour')show('vTour');else if(k==='career'){MATCH.mode='free';show('vCareer');}};
$('bAgain').onclick=()=>{if(NET.on){if(NET.host)netStart();return;}$('bAgain').textContent='再來一場';if(MATCH.mode==='train'){trainStart(MATCH.drill);return;}show(null);newGame();lockIn();};
$('bNext').onclick=()=>{const nx=MATCH.mode==='tour'?tourAfter(true).next:null;if(nx){MATCH.school=nx;show('vTour');}};
$('bMenu').onclick=()=>{if($('bMenu').dataset.to==='vCareer'&&!NET.on){delete $('bMenu').dataset.to;$('bMenu').textContent='回主選單';$('bAgain').hidden=false;MATCH.mode='free';toMenu('vMenu');show('vCareer');return;}if(NET.on){if(NET.host){netSend({t:'lock',v:false});netSend({t:'lobbyback'});}WORLD.state='menu';WORLD.human=null;NET.started=false;$('bMenu').textContent='回主選單';$('bAgain').hidden=false;show('vNet');renderNet();return;}if(MATCH.mode==='tour'){$('bMenu').textContent='回主選單';$('bAgain').hidden=false;toMenu('vMenu');show('vTour');return;}const tr=MATCH.mode==='train'&&!MATCH.tut;$('bMenu').textContent='回主選單';toMenu('vMenu');if(tr)show('vTrain');};
}
