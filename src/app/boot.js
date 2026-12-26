// 啟動：載入內建模型、套用畫質、顯示主選單、開始主迴圈
import { TUNE } from '../model/tune.js';
import { loop } from './loop.js';
import { b64buf } from '../core/base64.js';
import { $ } from '../core/dom.js';
import { demo } from '../sim/modes/demo.js';
import { PRES } from '../sim/pres.js';
import { inMatch } from '../sim/world.js';
import { NET } from '../net/session.js';
import { togglePause } from '../ui/pause.js';
import { show } from '../ui/screens.js';
import { rebuildRigs } from '../view/character/rig.js';
import { TH, applyGfx, renderer } from '../view/renderer.js';

export function loadModel(){if(!window.GLB_B64||!TH.GLTFLoader)return;try{new TH.GLTFLoader().parse(b64buf(window.GLB_B64),'',g=>{PRES.GLBSRC=g;rebuildRigs();},e=>console.warn('GLB 載入失敗',e));}catch(e){console.warn(e);}}

export function init_app_boot(){
applyGfx();demo();show('vMenu');loadModel();
if(!renderer)$('vMenu').querySelector('.sub').textContent='這個瀏覽器無法啟用 WebGL，3D 畫面無法顯示。';
requestAnimationFrame(loop);
// 鎖定的滑鼠被 Esc 放開時，順便暫停
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement&&document.querySelector('.page:not([hidden])')){document.exitPointerLock();return;}   // 選單開著時滑鼠不能被鎖住（不然每顆按鈕都點不到）
  if(!document.pointerLockElement&&inMatch()&&!PRES.paused&&!TUNE.open&&!(NET.on&&NET.menu))togglePause();});   // 調整面板開著時不自動暫停（邊看邊調）

}
