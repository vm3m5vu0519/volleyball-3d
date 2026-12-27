// 按鍵面板：照鍵盤位置認鍵（開著中文輸入法也能用），螢幕上的鍵也能用滑鼠、手指按著
import { $ } from '../../core/dom.js';
import { lbDrive, lbDriveDo, lbDriveHome, lbDriveOn } from './drive.js';
import { lbForms, lbMove } from './moves.js';
import { LBP, lbPaint, lbPlay, lbTurn } from './player.js';
import { lbCamHome, lbKeyTurn } from './stage.js';
import { LB, LBH, lbOn, lbSet } from './state.js';

const LB_PAD=[['KeyQ','Q','鏡頭左轉'],['KeyW','W','前進'],['KeyE','E','鏡頭右轉'],['KeyA','A','往左'],['KeyS','S','後退'],['KeyD','D','往右']];
const LB_KEYS=[['ShiftLeft','Shift','跑步'],['Space','空白鍵','跳躍','jump'],['KeyJ','J','扣球','spike'],['KeyK','K','接球','bump'],['KeyL','L','托球','set'],['KeyU','U','發球','serve'],['KeyH','H','攔網','block'],['KeyN','N','雙手魚躍','dive','dive'],['KeyM','M','魚躍滾翻','dive','dive1'],['KeyB','B','單手貼地','dive','dive2'],['KeyT','T','慢動作'],['KeyR','R','回起點'],['Escape','Esc','離開']];
const LB_SAME={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD',ShiftRight:'ShiftLeft'},lbDown=new Set(),lbTouch=new Set(),lbCaps={},lbCode=c=>LB_SAME[c]||c;
export const lbKeyOn=c=>{const k=/^(Key|Space|Shift)/.test(c)?c:(LB_KEYS.find(x=>x[3]===c&&!x[4])||[])[0];return lbDown.has(k)||lbTouch.has(k);};
export function lbKeyName(id,n){const k=LB_KEYS.find(x=>x[3]===id&&!x[4]);if(k&&lbCaps[k[0]])lbCaps[k[0]].querySelector('span').textContent=n;}
const lbInk=c=>{const b=lbCaps[c];if(b)b.classList.toggle('down',lbDown.has(c)||lbTouch.has(c)||c==='KeyT'&&LB.slow);lbKeyTurn((lbKeyOn('KeyE')?1:0)-(lbKeyOn('KeyQ')?1:0));};
export function lbKeysClear(){for(const c of[...lbDown,...lbTouch]){lbDown.delete(c);lbTouch.delete(c);lbInk(c);}}
export function lbDriveGo(){if(lbDrive.on)return;LBP.show=false;lbDriveOn(LBP.now);lbPaint();}
// 面板開關。go＝順便換到整個球場（電腦上一進頁面面板就開著，按了鍵才換場地）
export function lbKeysOpen(on,go=on){$('lbKeys').hidden=!on;$('vLab').classList.toggle('drv',on);lbSet('lbKeysB',on);if(!on){lbKeysClear();if(lbDrive.on)lbPlay('stand','stand',.4);}else if(go)lbDriveGo();}
function lbPress(c){const k=LB_KEYS.find(x=>x[0]===c);
  if(c==='KeyT'){LB.slow=!LB.slow;lbSet('lbSlow',LB.slow);lbInk(c);return;}if(c==='Escape'){lbKeysOpen(false);return;}
  if(c==='KeyR'){lbDriveOn(LBP.now);lbDriveHome(LBP.now);lbCamHome();lbPaint();return;}lbDriveGo();
  if(k&&k[3]){const id=k[3];let v=k[4];if(!v){v=lbTurn(id);}lbDrive.last=id;lbDriveDo(id,lbForms(lbMove(id)).some(f=>f[0]===v)?v:lbMove(id).v[0][0]);}}
function lbCap([c,k,n],cls){const b=document.createElement('button');b.type='button';b.className=cls;b.dataset.c=c;b.innerHTML='<kbd></kbd><span></span>';b.firstChild.textContent=k;b.lastChild.textContent=n;lbCaps[c]=b;
  // 用按的時候「跑步」是開關：兩隻大拇指已經在忙了
  b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(x){}if(c==='ShiftLeft'){if(lbTouch.has(c))lbTouch.delete(c);else lbTouch.add(c);}else{lbTouch.add(c);lbPress(c);}lbInk(c);};
  b.onpointerup=b.onpointercancel=()=>{if(c!=='ShiftLeft')lbTouch.delete(c);lbInk(c);};b.oncontextmenu=e=>e.preventDefault();b.onclick=e=>{if(e.detail===0){lbPress(c);lbInk(c);}};return b;}
export function lbKeysInit(){const box=$('lbKeys'),a=document.createElement('div'),d=document.createElement('div');a.className='pad';d.className='acts';a.append(...LB_PAD.map(k=>lbCap(k,'cap')));d.append(...LB_KEYS.map(k=>lbCap(k,'lk')));box.append(a,d);
  const mine=e=>lbOn()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(TEXTAREA|SELECT)$/.test(e.target.tagName)&&!(e.target.tagName==='INPUT'&&(e.target.type!=='range'||/^Arrow/.test(e.code)));
  addEventListener('keydown',e=>{if(!mine(e))return;const c=lbCode(e.code);
    if(c==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)lbEsc();return;}
    if(!lbCaps[c]||c==='Space'&&e.target.tagName==='BUTTON'&&document.body.dataset.kb||/^Arrow/.test(e.code)&&!lbDrive.on)return;   // 用 Tab 走到按鈕上時，空白鍵照樣是按按鈕；方向鍵沒在操控時留給換按鈕用
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat||lbDown.has(c))return;if($('lbKeys').hidden&&c!=='KeyT')lbKeysOpen(true);lbDown.add(c);if(!/^(Key[WASDQE]|Shift)/.test(c))lbPress(c);else if(!/^Key[QE]/.test(c))lbDriveGo();lbInk(c);},true);
  addEventListener('keyup',e=>{const c=lbCode(e.code);if(!lbDown.delete(c))return;if(c==='Space')e.preventDefault();lbInk(c);},true);addEventListener('blur',lbKeysClear);document.addEventListener('visibilitychange',lbKeysClear);
  // 用滑鼠按過的按鈕把空白鍵還給跳躍
  $('vLab').addEventListener('click',e=>{const b=document.activeElement;if(e.detail>0&&b&&b.tagName==='BUTTON')b.blur();});$('lbKeysB').onclick=()=>lbKeysOpen($('lbKeys').hidden);}
let lbEsc=()=>{};export const lbOnEsc=f=>{lbEsc=f;};
Object.assign(LBH,{keyOn:lbKeyOn,keyName:lbKeyName});
