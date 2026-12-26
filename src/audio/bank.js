// 聲音素材（sound/*.mp3，CC0，出處見 sound/CREDITS.md；用 tools/build-sound.mjs 做）：用到才下載，抓不到就安靜略過
// 直接點開檔案（file:）不能抓檔案，這時只剩合成音效，沒有音樂
import { AC, ensureAudio, out, play, tn } from './synth.js';
import { inMatch } from '../sim/world.js';
import { S } from '../model/settings.js';

// 循環長度（秒）：檔案前後各多 0.25 秒接得上的內容，循環從 0.25 開始（原因見 tools/build-sound.mjs）
export const MUS_LEN={menu:56.84211,career:44.44447,prep:53.33299,match:60.76014,point:21.21546,win:55.63984},MUS_PAD=.25;
// 短音效在 ui.mp3 裡的位置：[開始, 長度]
export const UI_AT={click:[0.06,0.0404],tab:[0.2204,0.0595],back:[0.3999,0.0914],go:[0.6113,0.2898],err:[1.0212,0.1045],equip:[1.2456,0.2254],level:[1.591,0.38],unlock:[2.091,0.4904],ptUs:[2.7014,0.7972],ptThem:[3.6186,0.5688],win:[4.3073,0.9557],lose:[5.3831,1.0024]};
// 每種的音量（ui.mp3 裡的峰值都一樣大，常按的要小聲）
export const UI_VOL={click:.2,tab:.17,back:.24,go:.26,err:.28,equip:.26,level:.4,unlock:.4,ptUs:.34,ptThem:.22,win:.62,lose:.5};
const sndBuf={},sndBusy={},sndDead={};   // 解好的聲音、正在抓、抓失敗的時間
export const sndGet=k=>sndBuf[k]||null;
export function sndDrop(keep){for(const k in sndBuf)if(k!=='ui'&&!keep.includes(k))delete sndBuf[k];}   // 一首音樂解開約 20 MB，只留用得到的
export function sndLoad(k){if(sndBuf[k]||sndBusy[k]||!AC||location.protocol==='file:'||sndDead[k]>performance.now())return;sndBusy[k]=1;
  const fail=()=>{sndBusy[k]=0;sndDead[k]=performance.now()+120000;};   // 兩分鐘內不再試
  fetch('sound/'+(k==='ui'?'ui':'music-'+k)+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();})
    .then(b=>new Promise((ok,no)=>{const p=AC.decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no);}))   // 舊版 Safari 只有回呼的寫法
    .then(b=>{sndBuf[k]=b;sndBusy[k]=0;}).catch(fail);}
// 真正的開頭：mp3 解開後開頭會多幾十毫秒，往後找第一個有聲音的地方
const uiHeads={};
export function uiHead(k,b){if(uiHeads[k]!==undefined)return uiHeads[k];const d=b.getChannelData(0),r=b.sampleRate,a=Math.max(0,Math.round((UI_AT[k][0]-.03)*r)),z=Math.min(d.length,a+Math.round(.12*r));let i=a;while(i<z&&Math.abs(d[i])<.012)i++;return uiHeads[k]=(i<z?i:a)/r;}
let uiT=-1;   // 上一次介面音效的時間：同一下點擊不要響兩聲
export const uiRecent=()=>performance.now()-uiT<90;
// 播一個介面音效；wait＝幾秒後才響
export function uiSnd(k,wait=0){if(!S.sound||!AC||document.hidden||!UI_AT[k])return;uiT=performance.now();const b=sndBuf.ui;
  if(!b){sndLoad('ui');if(!inMatch()&&(k==='tab'||k==='equip'))play((o,t)=>tn(o,t,880,880,.06,.08,'triangle'),1,false);return;}
  const s=AC.createBufferSource();s.buffer=b;s.connect(out(UI_VOL[k],0));s.start(AC.currentTime+wait,uiHead(k,b),UI_AT[k][1]+.05);}
// 結算：熟練度升級、卡片升級各響一聲（排在勝負短音樂後面）
export function resSnd(R){if(!R)return;const up=Object.values(R.gain||{}).some(g=>g&&g.to>g.from)||(R.mates||[]).some(m=>m.to>m.from),card=(R.cards||[]).length;if(up)uiSnd('level',1.2);if(card)uiSnd('unlock',up?1.8:1.2);}

// 按鈕聲：在最外層聽點擊，一個地方管全部，不用每顆按鈕自己叫
function kindOf(b){const t=(b.textContent||'').trim();
  if(b.getAttribute('aria-disabled')==='true'||b.classList.contains('lock')||b.classList.contains('locked'))return'err';
  if(b.id==='bBack'||b.dataset.go==='vMenu'||/^(←|✕|×|返回|回|離開|關閉|取消|上一頁)/.test(t))return'back';
  if(b.classList.contains('big')||/▶$/.test(t))return'go';
  if(b.closest('#story')||b.matches('.opt,.pill,summary,[role=tab],[aria-pressed]')||/^[‹›+＋−-]$/.test(t))return'tab';return'click';}
export function init_audio_bank(){if(typeof document==='undefined')return;
  document.addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;let b=t.closest('button,[role=button],summary,a[href]');
    if(!b){if(t===document.body||t.tagName==='CANVAS'&&inMatch()||getComputedStyle(t).cursor!=='pointer')return;b=t;}
    if(inMatch()&&!b.closest('.page,#story'))return;   // 比賽中手機的操作鈕不出按鈕聲
    ensureAudio();const k=kindOf(b);setTimeout(()=>{if(!uiRecent())uiSnd(k);},0);},true);   // 等按鈕自己的程式跑完：它已經出聲（裝卡、升級）就不再加按鈕聲
}
