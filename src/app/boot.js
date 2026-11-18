// 啟動：載入內建模型、套用畫質、顯示主選單、開始主迴圈
import { demo } from './demo.js';
import { loop } from './loop.js';
import { PRES } from './pres.js';
import { $ } from '../core/dom.js';
import { inMatch } from '../sim/world.js';
import { togglePause } from '../ui/pause.js';
import { show } from '../ui/screens.js';
import { rebuildRigs } from '../view/character/rig.js';
import { TH, applyGfx, renderer } from '../view/renderer.js';

export function b64buf(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;}
export function loadModel(){if(!window.GLB_B64||!TH.GLTFLoader)return;try{new TH.GLTFLoader().parse(b64buf(window.GLB_B64),'',g=>{PRES.GLBSRC=g;rebuildRigs();},e=>console.warn('GLB 載入失敗',e));}catch(e){console.warn(e);}}

export function init_app_boot(){
applyGfx();demo();show('vMenu');loadModel();
if(!renderer)$('vMenu').querySelector('.sub').textContent='這個瀏覽器無法啟用 WebGL，3D 畫面無法顯示。';
requestAnimationFrame(loop);
// 鎖定的滑鼠被 Esc 放開時，順便暫停
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&inMatch()&&!PRES.paused)togglePause();});

}
