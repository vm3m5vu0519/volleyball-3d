// 主選單的大廳立繪（暫時版，2026-12-05）：原創角色的立繪站在主選單一側，旁邊一塊名牌（名字、背號、位置、一句台詞）。
//   - 圖是外部檔（data/lobbyArt.js 的 url）。載不到（單獨開 dist 的網頁檔、圖還沒放）就什麼都不加，主選單跟以前一樣。
//   - 畫面元素是圖載到之後才用程式加進 #vMenu 的，整塊不接滑鼠和觸控（pointer-events:none），不會擋到任何按鈕；樣式在 shell.html「大廳立繪」那一段。
//   - 設定「大廳立繪」開／關＝S.lobbyArt（1／0）。不放進 S 的預設值，沒存過就當開（跟 S.ent 同一個做法，沒改過設定的人存檔內容不變）。
//   - S.lobbyChar 存選了誰當第一位的 id（還沒做選單）；沒選就照清單順序。
//   - 2026-12-06：背後鋪一層底把比賽畫面蓋掉；主角後面多兩位配角；每 9 秒換下一位當主角（暫時版）。
import { $ } from '../core/dom.js';
import { LOBBY_ART } from '../data/lobbyArt.js';
import { S } from '../model/settings.js';

export const LBA={el:null,cur:null,ok:{},busy:false,t:0,TURN:9000};   // el：畫面上那一塊　cur：現在主角是誰　ok：哪幾位的圖確定載得到　t：輪播的計時器　TURN：幾毫秒換一位
export function lobbyArtOn(){return S.lobbyArt===undefined?true:+S.lobbyArt!==0;}
function lbaOrder(){const pick=LOBBY_ART.find(a=>a.id===S.lobbyChar);return pick?[pick,...LOBBY_ART.filter(a=>a!==pick)]:LOBBY_ART.slice();}
function lbaEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function lbaFig(a,cls){return '<div class="lbFig'+(cls?' '+cls:'')+'"><img src="'+lbaEsc(a.url)+'" width="'+a.w+'" height="'+a.h+'" alt="'+(cls?'':lbaEsc(a.name)+'的立繪')+'" draggable="false"></div>';}
// 一幕：主角（最前面、有名牌）＋後面兩位配角（暗一點、染上主角的顏色）。換人時整幕重畫，進場動畫會重新跑一次
function lbaScene(a){const L=lbaOrder().filter(x=>LBA.ok[x.id]),i=L.indexOf(a),s1=L.length>1?L[(i+1)%L.length]:null,s2=L.length>2?L[(i+2)%L.length]:null;
  return '<i class="lbSlab"></i><b class="lbNo" aria-hidden="true">'+String(a.no).padStart(2,'0')+'</b>'+lbaFig(a)+(s1?lbaFig(s1,'s1'):'')+(s2?lbaFig(s2,'s2'):'')
    +'<div class="lbTag"><div class="lbTop"><span class="lbNum">'+a.no+'</span><b class="lbName">'+lbaEsc(a.name)+'</b><small class="lbEn">'+lbaEsc(a.en||'')+'</small><span class="lbPos">'+lbaEsc(a.pos)+'</span></div><p class="lbQ">「'+lbaEsc(a.quote)+'」</p></div>';}
function lbaShow(a){if(!LBA.el){LBA.el=document.createElement('div');LBA.el.id='lbArt';LBA.el.className='lbArt';LBA.el.innerHTML='<i class="lbBack"></i><div class="lbStage"></div>';const menu=$('vMenu');menu.insertBefore(LBA.el,menu.firstChild);menu.classList.add('lbOn');}
  LBA.el.style.setProperty('--lb',a.color);LBA.el.querySelector('.lbStage').innerHTML=lbaScene(a);LBA.cur=a.id;}
// 第一幕出現時其他人的圖可能還沒載到：載到之後把缺的配角補上（不重畫主角）
function lbaFill(){const st=LBA.el&&LBA.el.querySelector('.lbStage');if(!st)return;const L=lbaOrder().filter(x=>LBA.ok[x.id]),i=L.findIndex(x=>x.id===LBA.cur);
  for(const [k,c] of [[1,'s1'],[2,'s2']])if(L.length>k&&!st.querySelector('.lbFig.'+c))st.querySelector('.lbTag').insertAdjacentHTML('beforebegin',lbaFig(L[(i+k)%L.length],c));}
function lbaClear(){clearInterval(LBA.t);LBA.t=0;if(LBA.el){LBA.el.remove();LBA.el=null;LBA.cur=null;const m=$('vMenu');if(m)m.classList.remove('lbOn');}}   // lbOn：主選單現在有立繪（背後鋪底蓋掉比賽畫面；手機直放時選單改靠下排，見 shell.html）
// 輪播：主選單看得到的時候，每隔一段時間換下一位當主角。系統設成「減少動態」時不輪播
function lbaTurn(){const menu=$('vMenu');if(!LBA.el||!menu||!menu.offsetParent||document.hidden)return;const L=lbaOrder().filter(x=>LBA.ok[x.id]);if(L.length<2)return;
  const i=L.findIndex(x=>x.id===LBA.cur);lbaShow(L[(i+1)%L.length]);}
// 照設定和「哪幾張圖載得到」決定要不要顯示、顯示誰。改設定之後呼叫
export function lobbyArtSync(){const menu=$('vMenu');if(!menu)return;
  if(!lobbyArtOn()){lbaClear();return;}
  const a=lbaOrder().find(x=>LBA.ok[x.id]);
  if(!a){lbaClear();lbaLoad();return;}
  if(!LBA.cur)lbaShow(a);else lbaFill();
  if(!LBA.t&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)LBA.t=setInterval(lbaTurn,LBA.TURN);
  lbaLoad();}
// 一張一張照順序下載；第一張載得到的先顯示，其他的在背後繼續載（載到了下一次換人就會出現）。都載不到就安靜地不顯示。設定關著的時候不下載
function lbaLoad(){if(LBA.busy||typeof Image==='undefined')return;const L=lbaOrder().filter(a=>LBA.ok[a.id]===undefined);if(!L.length)return;
  LBA.busy=true;const a=L[0],im=new Image();
  im.onload=()=>{LBA.busy=false;LBA.ok[a.id]=im.naturalWidth>0;if(lobbyArtOn())lobbyArtSync();};
  im.onerror=()=>{LBA.busy=false;LBA.ok[a.id]=false;if(lobbyArtOn())lbaLoad();};
  im.src=a.url;}

export function init_ui_lobbyArt(){
lobbyArtSync();
}
