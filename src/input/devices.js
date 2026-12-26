// 本機鍵盤、滑鼠狀態與輸入狀態 INP（模擬透過 input/local.js 的本機意圖讀取）
import { ensureAudio } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { CAMC } from './camera.js';
import { ACTS, KB } from './keys.js';
import { mouseRecent } from './spin.js';
import { NET } from '../net/session.js';
import { reqStep } from '../sim/actions/request.js';
import { srvStep } from '../sim/actions/serve.js';
import { setPhase, setTypeStep } from '../sim/actions/set.js';
import { PRES } from '../sim/pres.js';
import { WORLD, inMatch } from '../sim/world.js';
import { renderKB, setBind } from '../ui/keybinds.js';
import { togglePause } from '../ui/pause.js';
import { closeSettings } from '../ui/settings.js';
export let g3;

// 觸控（input/touch.js）：畫面上的按鈕直接用「動作」記按住／剛按下，跟鍵盤滑鼠一起看
export const TCH={on:false,sim:true,held:{},hit:{}};   // sim：手機用簡單排法（touch.js 每格更新）
export const INP={capture:null,A:a=>KB[a].some(c=>c&&held[c])||TCH.held[a]===true,T:a=>KB[a].some(c=>c&&hitK[c])||TCH.hit[a]===true,spinNow:()=>mouseRecent(),spinBtn:()=>INP.T('rcv')&&!INP.T('atk')?1:hitK['m:0']?-1:0};

export const held={};export const hitK={};
// 鍵盤上「手指真的還按著」的鍵：暫停、開選單時 held 會清空，這份照記，繼續時拿來接回去（heldBack）
const physDown={};
export function heldBack(){for(const k in physDown)if(physDown[k]&&isBound(k)&&!KB.pause.includes(k))held[k]=true;}
// A：按住、T：這一格剛按下（hitK 每個模擬步驟結束清掉）

export const isBound=c=>ACTS.some(a=>KB[a].includes(c));
export const mouse={x:0,y:0,in:false};export const cursorG={x:0,z:0,ok:false};
export function inputVec(){const f=(INP.A('fwd')?1:0)-(INP.A('back')?1:0),r=(INP.A('right')?1:0)-(INP.A('left')?1:0),bf=CAMC.camFwd,rx=-bf.z,rz=bf.x;
  let x=bf.x*f+rx*r,z=bf.z*f+rz*r;const l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}return{x,z,mag:Math.min(1,l)};}

export function clearHits(){for(const k in hitK)delete hitK[k];for(const k in TCH.hit)delete TCH.hit[k];}

export function init_input_devices(){g3=$('g3');
addEventListener('keydown',e=>{ensureAudio();physDown['k:'+e.code]=true;
  if(INP.capture){e.preventDefault();if(e.code==='Escape'){INP.capture=null;renderKB();return;}setBind(INP.capture.a,INP.capture.i,e.code==='Backspace'?'':'k:'+e.code);return;}
  if(!$('vSet').hidden){if(e.code==='Escape')closeSettings();return;}
  if(!inMatch())return;const c='k:'+e.code;
  if(!e.repeat&&KB.pause.includes(c)){togglePause();e.preventDefault();return;}
  if(PRES.paused)return;if(!held[c])hitK[c]=true;held[c]=true;if(isBound(c))e.preventDefault();});
addEventListener('keyup',e=>{physDown['k:'+e.code]=false;held['k:'+e.code]=false;});
addEventListener('mousedown',e=>{ensureAudio();
  if(INP.capture&&!(e.target.closest&&e.target.closest('.kbtn'))){e.preventDefault();setBind(INP.capture.a,INP.capture.i,'m:'+e.button);return;}
  if(!inMatch()||PRES.paused||e.target!==g3)return;e.preventDefault();g3.focus();
  if(document.pointerLockElement!==g3){try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(err){}}
  const c='m:'+e.button;if(!held[c])hitK[c]=true;held[c]=true;});
addEventListener('mouseup',e=>{held['m:'+e.button]=false;});
// 滾輪：舉球時切換攻擊方式
addEventListener('wheel',e=>{if(typeof NET!=='undefined'&&NET.on&&NET.menu)return;/* 選單、設定頁開著：滾輪拿來捲頁面 */if(typeof NET!=='undefined'&&NET.client&&inMatch()){NET.trig.add('stype');e.preventDefault();return;}if(!inMatch()||PRES.paused||typeof WORLD.human==='undefined'||!WORLD.human)return;if(WORLD.state==='serve'&&WORLD.server===WORLD.human&&WORLD.ball&&!WORLD.ball.toss){e.preventDefault();srvStep(WORLD.human,e.deltaY>0?1:-1);return;}if(WORLD.human.role!=='set'){e.preventDefault();reqStep(WORLD.human,e.deltaY>0?1:-1);return;}if(!setPhase(WORLD.human))return;e.preventDefault();setTypeStep(WORLD.human,e.deltaY>0?1:-1);},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{for(const k in held)held[k]=false;for(const k in physDown)physDown[k]=false;});
}
