// 主選單的大廳立繪（暫時版，2026-12-05）：原創角色的立繪站在主選單一側，旁邊一塊名牌（名字、背號、位置、一句台詞）。
//   - 圖是外部檔（data/lobbyArt.js 的 url）。載不到（單獨開 dist 的網頁檔、圖還沒放）就什麼都不加，主選單跟以前一樣。
//   - 畫面元素是圖載到之後才用程式加進 #vMenu 的，整塊不接滑鼠和觸控（pointer-events:none），不會擋到任何按鈕；樣式在 shell.html「大廳立繪」那一段。
//   - 設定「大廳立繪」開／關＝S.lobbyArt（1／0）。不放進 S 的預設值，沒存過就當開（跟 S.ent 同一個做法，沒改過設定的人存檔內容不變）。
//   - 之後角色多了：S.lobbyChar 存選了誰的 id（現在只有一位，還沒做選單）；沒選或那一位的圖載不到，就用清單裡第一位載得到的。
import { $ } from '../core/dom.js';
import { LOBBY_ART } from '../data/lobbyArt.js';
import { S } from '../model/settings.js';

export const LBA={el:null,cur:null,ok:{},busy:false};   // el：畫面上那一塊　cur：現在顯示誰　ok：哪幾位的圖確定載得到
export function lobbyArtOn(){return S.lobbyArt===undefined?true:+S.lobbyArt!==0;}
function lbaOrder(){const pick=LOBBY_ART.find(a=>a.id===S.lobbyChar);return pick?[pick,...LOBBY_ART.filter(a=>a!==pick)]:LOBBY_ART.slice();}
function lbaEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function lbaBuild(a){const el=document.createElement('div');el.id='lbArt';el.className='lbArt';el.style.setProperty('--lb',a.color);
  el.innerHTML=`<i class="lbSlab"></i><b class="lbNo" aria-hidden="true">${String(a.no).padStart(2,'0')}</b>`
    +`<div class="lbFig"><img src="${lbaEsc(a.url)}" width="${a.w}" height="${a.h}" alt="${lbaEsc(a.name)}的立繪" draggable="false"></div>`
    +`<div class="lbTag"><div class="lbTop"><span class="lbNum">${a.no}</span><b class="lbName">${lbaEsc(a.name)}</b><small class="lbEn">${lbaEsc(a.en||'')}</small><span class="lbPos">${lbaEsc(a.pos)}</span></div><p class="lbQ">「${lbaEsc(a.quote)}」</p></div>`;
  return el;}
function lbaClear(){if(LBA.el){LBA.el.remove();LBA.el=null;LBA.cur=null;const m=$('vMenu');if(m)m.classList.remove('lbOn');}}   // lbOn：主選單現在有立繪（手機直放時選單改靠下排，見 shell.html）
// 照設定和「哪幾張圖載得到」決定要不要顯示、顯示誰。改設定之後呼叫
export function lobbyArtSync(){const menu=$('vMenu');if(!menu)return;
  if(!lobbyArtOn()){lbaClear();return;}
  const a=lbaOrder().find(x=>LBA.ok[x.id]);
  if(!a){lbaClear();lbaLoad();return;}
  if(LBA.cur===a.id)return;
  lbaClear();LBA.el=lbaBuild(a);LBA.cur=a.id;menu.insertBefore(LBA.el,menu.firstChild);menu.classList.add('lbOn');}
// 照順序試，第一張載得到的就用；都載不到就安靜地不顯示。設定關著的時候不下載
function lbaLoad(){if(LBA.busy||typeof Image==='undefined')return;const L=lbaOrder().filter(a=>LBA.ok[a.id]===undefined);if(!L.length)return;
  LBA.busy=true;const a=L[0],im=new Image();
  im.onload=()=>{LBA.busy=false;LBA.ok[a.id]=im.naturalWidth>0;lobbyArtSync();};
  im.onerror=()=>{LBA.busy=false;LBA.ok[a.id]=false;if(lobbyArtOn())lbaLoad();};
  im.src=a.url;}

export function init_ui_lobbyArt(){
lobbyArtSync();
}
