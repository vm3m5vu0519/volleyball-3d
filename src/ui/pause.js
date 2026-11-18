// 暫停、結算頁按鈕
import { $ } from '../core/dom.js';
import { STAGES } from '../data/stages.js';
import { held } from '../input/devices.js';
import { NET, netStart } from '../net/session.js';
import { netSend } from '../net/transport.js';
import { MATCH } from '../sim/modes/config.js';
import { trainStart } from '../sim/modes/training.js';
import { PRES } from '../sim/pres.js';
import { newGame } from '../sim/rules/rally.js';
import { WORLD, inMatch } from '../sim/world.js';
import { renderNet } from './lobby.js';
import { show, toMenu } from './screens.js';

export function togglePause(){if(!inMatch())return;if(NET.on){if(document.pointerLockElement)document.exitPointerLock();return;}PRES.paused=!PRES.paused;if(PRES.paused&&document.pointerLockElement)document.exitPointerLock();for(const k in held)held[k]=false;show(PRES.paused?'vPause':null);}

export function init_ui_pause(){
$('bResume').onclick=togglePause;
$('bRestart').onclick=()=>{PRES.paused=false;show(null);newGame();};
$('bTitle').onclick=()=>{PRES.paused=false;toMenu('vMenu');};
$('bAgain').onclick=()=>{if(NET.on){if(NET.host)netStart();return;}$('bAgain').textContent='再來一場';if(MATCH.mode==='train'){trainStart(MATCH.drill);return;}show(null);newGame();};
$('bNext').onclick=()=>{MATCH.stage=Math.min(MATCH.stage+1,STAGES.length-1);show(null);newGame();};
$('bMenu').onclick=()=>{if(NET.on){if(NET.host){netSend({t:'lock',v:false});netSend({t:'lobbyback'});}WORLD.state='menu';WORLD.human=null;NET.started=false;$('bMenu').textContent='回主選單';$('bAgain').hidden=false;show('vNet');renderNet();return;}toMenu('vMenu');};
}
