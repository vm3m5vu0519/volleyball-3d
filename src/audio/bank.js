// 介面音效：按鈕、換頁、返回、確認、錯誤、帶上技能…（音色在 recipes.js 的 u 開頭那組，全部同一個調）
import { inMatch } from '../sim/world.js';
import { AC, ensureAudio, sndPlay } from './synth.js';

const UI_SND={hover:'uHover',click:'uClick',tab:'uTab',page:'uPage',back:'uBack',go:'uGo',err:'uErr',equip:'uEquip',level:'uLevel',unlock:'uUnlock'};
let uiT=-1;   // 上一次介面音效的時間：同一下點擊不要響兩聲
export const uiRecent=()=>performance.now()-uiT<90;
// 播一個介面音效；wait＝幾秒後才響
export function uiSnd(k,wait=0){if(!UI_SND[k])return;if(k!=='hover')uiT=performance.now();sndPlay(UI_SND[k],{pri:0,wait});}
// 結算：熟練度升級、卡片升級各響一聲（排在勝負短句的最後一個和弦後面）
export function resSnd(R){if(!R)return;const up=Object.values(R.gain||{}).some(g=>g&&g.to>g.from)||(R.mates||[]).some(m=>m.to>m.from),card=(R.cards||[]).length;if(up)uiSnd('level',2.1);if(card)uiSnd('unlock',up?2.8:2.1);}

// 按鈕聲：在最外層聽點擊，一個地方管全部，不用每顆按鈕自己叫
function kindOf(b){const t=(b.textContent||'').trim();
  if(b.getAttribute('aria-disabled')==='true'||b.classList.contains('lock')||b.classList.contains('locked'))return'err';
  if(b.id==='bBack'||b.dataset.go==='vMenu'||/^(←|✕|×|返回|回|離開|關閉|取消|上一頁)/.test(t))return'back';
  if(b.classList.contains('big')||/▶$/.test(t))return'go';
  if(b.dataset.go)return'page';
  if(b.closest('#story')||b.matches('.opt,.pill,summary,[role=tab],[aria-pressed]')||/^[‹›+＋−-]$/.test(t))return'tab';return'click';}
const BTN='button,[role=button],summary,a[href]';
export function init_audio_bank(){if(typeof document==='undefined')return;
  document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;let b=t.closest(BTN);
    if(!b){if(t===document.body||t.tagName==='CANVAS'&&inMatch()||getComputedStyle(t).cursor!=='pointer')return;b=t;}
    if(inMatch()&&!b.closest('.page,#story'))return;   // 比賽中手機的操作鈕不出按鈕聲
    ensureAudio();const k=kindOf(b);setTimeout(()=>{if(!uiRecent())uiSnd(k);},0);},true);   // 等按鈕自己的程式跑完：它已經出聲（裝卡、升級）就不再加按鈕聲
  // 滑鼠移到另一顆按鈕上：很輕的一點聲音。手指沒有「移過」；快速掃過一整排時最多 0.07 秒一聲
  let hovB=null,hovT=0;document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||!AC||!e.target.closest)return;const b=e.target.closest(BTN);if(b===hovB)return;hovB=b;const n=performance.now();if(!b||b.disabled||n-hovT<70||inMatch()&&!b.closest('.page,#story'))return;hovT=n;uiSnd('hover');},{passive:true});
}
