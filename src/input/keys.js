// 動作清單與按鍵綁定（存在 fb-keys2）
import { $ } from '../core/dom.js';
import { load, store } from '../core/storage.js';
import { INP, TCH } from './devices.js';
import { renderKB } from '../ui/keybinds.js';
export let KB;


export const ACTS=['fwd','back','left','right','jump','atk','rcv','tip','block','mod','call','cam','pause','stype','s1','s2','s3','skill','skill2'];
export const ACT_LABEL={skill:'技能（量表滿了可以用）',skill2:'第 2 張主動技能卡',fwd:'往前（鏡頭方向）',back:'往後',left:'往左',right:'往右',jump:'跳躍',atk:'扣球・發球（空中＝左旋扣球；舉球員跳起來托第二球時＝直接扣過去）',rcv:'接球（按住＝接球姿勢；空中＝右旋扣球；舉球員跳起來托第二球時＝跳舉）',tip:'輕打・吊球',block:'攔網',mod:'技巧鍵（按住＋發球鍵＝跳發）',call:'叫球（要舉球員托給你）',cam:'切換鏡頭',pause:'暫停',stype:'切換球種：舉球員＝攻擊方式、攻擊手＝要哪種球（滾輪也可以）',s1:'舉球：托給左攻',s2:'舉球：托給中間',s3:'舉球：托給右攻'};
export const DEFAULT_KEYS={fwd:['k:KeyW','k:ArrowUp'],back:['k:KeyS','k:ArrowDown'],left:['k:KeyA','k:ArrowLeft'],right:['k:KeyD','k:ArrowRight'],jump:['k:Space',''],
  atk:['m:0','k:KeyJ'],rcv:['m:2','k:KeyK'],tip:['k:KeyF',''],block:['k:KeyE',''],mod:['k:ShiftLeft',''],call:['k:KeyV',''],cam:['k:KeyC',''],pause:['k:Escape','k:KeyP'],stype:['k:KeyR',''],s1:['k:Digit1',''],s2:['k:Digit2',''],s3:['k:Digit3',''],skill:['k:KeyQ',''],skill2:['k:KeyX','']};
export function keyName(c){if(!c)return'—';const t=c[0],v=c.slice(2);
  if(t==='m')return({0:'滑鼠左鍵',1:'滑鼠中鍵',2:'滑鼠右鍵',3:'滑鼠側鍵 1',4:'滑鼠側鍵 2'})[v]||'滑鼠 '+v;
  const map={Space:'空白',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Escape:'Esc',Enter:'Enter',Tab:'Tab',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',ControlLeft:'左 Ctrl',ControlRight:'右 Ctrl',AltLeft:'左 Alt',AltRight:'右 Alt'};
  if(map[v])return map[v];if(v.startsWith('Key'))return v.slice(3);if(v.startsWith('Digit'))return v.slice(5);return v;}
// 給畫面文字用的按鍵名稱；用觸控玩的時候改寫成畫面上那顆按鈕的字（input/touch.js 的按鈕）
const TCH_K={fwd:'搖桿',back:'搖桿',left:'搖桿',right:'搖桿',jump:'跳',atk:'扣球',rcv:'接球',tip:'吊球',block:'攔網',mod:'跳發',call:'叫球',cam:'視角',pause:'Ⅱ',stype:'球種',s1:'左',s2:'中',s3:'右',skill:'技能',skill2:'技能2'};
export const k1=a=>TCH.on&&TCH_K[a]?'「'+TCH_K[a]+'」':keyName(KB[a].find(Boolean)||'');

export function init_input_keys(){
KB=JSON.parse(JSON.stringify(DEFAULT_KEYS));
(()=>{const o=load('fb-keys2',null);if(o)ACTS.forEach(a=>{if(Array.isArray(o[a])&&o[a].length===2)KB[a]=o[a];});
  // 舊存檔：Q 原本是叫球，改成技能鍵，叫球移到 V
  // 舊存檔沒有第 2 張技能鍵：X 已經被別的動作用掉就先不綁
  if(o&&!o.skill2&&ACTS.some(a=>a!=='skill2'&&KB[a].includes('k:KeyX')))KB.skill2=['',''];
  if(o&&!o.skill&&Array.isArray(o.call)&&o.call.includes('k:KeyQ')){KB.call=KB.call.map(c=>c==='k:KeyQ'?'k:KeyV':c);if(ACTS.some(a=>a!=='call'&&KB[a].includes('k:KeyV')))KB.call=KB.call.map(c=>c==='k:KeyV'?'':c);}})();
$('kbReset').onclick=()=>{KB=JSON.parse(JSON.stringify(DEFAULT_KEYS));INP.capture=null;store('fb-keys2',KB);renderKB();};
}
