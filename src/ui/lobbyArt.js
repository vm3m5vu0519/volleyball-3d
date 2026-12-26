// 主選單的大廳立繪（暫時版，2026-12-05）：原創角色的立繪站在主選單一側，旁邊一塊名牌（名字、背號、位置、一句台詞）。
//   - 圖是外部檔（data/lobbyArt.js 的 url）。載不到（單獨開 dist 的網頁檔、圖還沒放）就什麼都不加，主選單跟以前一樣。
//   - 畫面元素是圖載到之後才用程式加進 #vMenu 的，整塊不接滑鼠和觸控（pointer-events:none），不會擋到任何按鈕；樣式在 shell.html「大廳立繪」那一段。
//   - 設定「大廳立繪」開／關＝S.lobbyArt（1／0）。不放進 S 的預設值，沒存過就當開（跟 S.ent 同一個做法，沒改過設定的人存檔內容不變）。
//   - S.lobbyChar 存選了誰當第一位的 id（還沒做選單）；沒選就照清單順序。
//   - 2026-12-06 開場動畫：第一次顯示時，五位角色的斜切直條一條一條滑進來（各自的顏色、背號、名字），停一下再往兩邊滑開，露出主選單和主角。
//     按任何鍵或點一下就跳過；系統設成「減少動態」時不播。換主角時舊的先滑出去、一道光掃過、新的再進來。
//   - 2026-12-06：背後鋪一層底把比賽畫面蓋掉；主角後面多兩位配角；每 9 秒換下一位當主角（暫時版）。
import { chibiUrl, ART_LINES } from '../data/lobbyArt.js';
import { $ } from '../core/dom.js';
import { LOBBY_ART } from '../data/lobbyArt.js';
import { S } from '../model/settings.js';
import { liveFill, liveSay } from '../view/liveArt.js';

export const LBA={ch:{},el:null,cur:null,ok:{},busy:false,t:0,TURN:7000,intro:0,t0:0};   // el：畫面上那一塊　cur：現在主角是誰　ok：哪幾位的圖確定載得到　intro：開場動畫播過了沒（一次載入只播一次）　t0：第一張圖載到的時間　t：輪播的計時器　TURN：幾毫秒換一位
export function lobbyArtOn(){return S.lobbyArt===undefined?true:+S.lobbyArt!==0;}
function lbaOrder(){const pick=LOBBY_ART.find(a=>a.id===S.lobbyChar);return pick?[pick,...LOBBY_ART.filter(a=>a!==pick)]:LOBBY_ART.slice();}
function lbaEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function lbaFig(a,cls){return '<div class="lbFig'+(cls?' '+cls:'')+'" data-id="'+a.id+'">'+(cls?'<img src="'+lbaEsc(a.url)+'" width="'+a.w+'" height="'+a.h+'" alt="'+(cls?'':lbaEsc(a.name)+'的立繪')+'" draggable="false">':'<i data-live="'+a.id+'"></i>')+'</div>';}
// 一幕：主角（最前面、有名牌）＋後面兩位配角（暗一點、染上主角的顏色）。換人時整幕重畫，進場動畫會重新跑一次
function lbaScene(a){const L=lbaOrder().filter(x=>LBA.ok[x.id]),i=L.indexOf(a),s1=L.length>1?L[(i+1)%L.length]:null,s2=L.length>2?L[(i+2)%L.length]:null;
  return '<i class="lbSweep"></i><i class="lbSlab"></i><i class="lbFx fx-'+String(a.ch||'').replace(/[0-9]/g,'')+'"></i><b class="lbNo" aria-hidden="true">'+String(a.no).padStart(2,'0')+'</b>'+lbaFig(a)+(s1?lbaFig(s1,'s1'):'')+(s2?lbaFig(s2,'s2'):'')
    +'<div class="lbTag"><i class="lbCh" style="background-image:url('+lbaEsc(chibiUrl(a))+')"></i><div class="lbTop"><span class="lbNum">'+a.no+'</span><b class="lbName">'+lbaEsc(a.name)+'</b><small class="lbEn">'+lbaEsc(a.en||'')+'</small><span class="lbPos">'+lbaEsc(a.pos)+'</span></div><p class="lbQ">「'+lbaEsc(a.quote)+'」</p><button class="lbNav p" data-d="-1" aria-label="上一位">‹</button><button class="lbNav n" data-d="1" aria-label="下一位">›</button></div>';}
function lbaShow(a){if(!LBA.el){LBA.el=document.createElement('div');LBA.el.id='lbArt';LBA.el.className='lbArt';LBA.el.innerHTML='<i class="lbBack"></i><div class="lbStage"></div>';const menu=$('vMenu');menu.insertBefore(LBA.el,menu.firstChild);menu.classList.add('lbOn');lbaWire(menu);}
  LBA.el.style.setProperty('--lb',a.color);LBA.el.querySelector('.lbStage').innerHTML=lbaScene(a);liveFill(LBA.el);LBA.cur=a.id;}
// 第一幕出現時其他人的圖可能還沒載到：載到之後把缺的配角補上（不重畫主角）
function lbaFill(){const st=LBA.el&&LBA.el.querySelector('.lbStage');if(!st)return;const L=lbaOrder().filter(x=>LBA.ok[x.id]),i=L.findIndex(x=>x.id===LBA.cur);
  for(const [k,c] of [[1,'s1'],[2,'s2']])if(L.length>k&&!st.querySelector('.lbFig.'+c))st.querySelector('.lbTag').insertAdjacentHTML('beforebegin',lbaFig(L[(i+k)%L.length],c));}
function lbaClear(){clearInterval(LBA.t);LBA.t=0;if(LBA.el){LBA.el.remove();LBA.el=null;LBA.cur=null;const m=$('vMenu');if(m)m.classList.remove('lbOn');}}   // lbOn：主選單現在有立繪（背後鋪底蓋掉比賽畫面；手機直放時選單改靠下排，見 shell.html）
// 輪播：主選單看得到的時候，每隔一段時間換下一位當主角。系統設成「減少動態」時不輪播
// ── 封面互動（2026-12-07，暫時版）：點主角＝回彈＋換一句話＋小人跳＋星星；點配角或左右箭頭＝換人；滑鼠移動有視差；「只看角色」藏起按鈕 ──
function lbaGo(a){if(!LBA.el||!a||a.id===LBA.cur||LBA.intro===1)return;const st=LBA.el.querySelector('.lbStage');st.classList.add('out');
  setTimeout(()=>{st.classList.remove('out');if(LBA.el)lbaShow(a);},300);if(LBA.t){clearInterval(LBA.t);LBA.t=setInterval(lbaTurn,LBA.TURN);}}
function lbaStep(d){const L=lbaOrder().filter(x=>LBA.ok[x.id]);if(L.length<2)return;const i=L.findIndex(x=>x.id===LBA.cur);lbaGo(L[(i+d+L.length)%L.length]);}
function lbaPoke(f,e){const a=LOBBY_ART.find(x=>x.id===LBA.cur);if(!a)return;LBA.pk=(LBA.pk||0)+1;const lines=[a.quote].concat(ART_LINES[a.id]||[]),q=LBA.el.querySelector('.lbQ'),ch=LBA.el.querySelector('.lbCh');
  f.classList.remove('poke');void f.offsetWidth;f.classList.add('poke');liveSay(f.querySelector('canvas'),1300);if(q){q.textContent='「'+lines[LBA.pk%lines.length]+'」';q.classList.remove('pop');void q.offsetWidth;q.classList.add('pop');}
  if(ch){ch.classList.remove('jump');void ch.offsetWidth;ch.classList.add('jump');}
  if(lbaMotion())for(let k=0;k<9;k++){const sp=document.createElement('i'),ang=Math.PI*2*k/9+Math.random()*.5,r=50+Math.random()*60;sp.className='lbSp';sp.style.left=e.clientX+'px';sp.style.top=e.clientY+'px';sp.style.setProperty('--dx',(Math.cos(ang)*r).toFixed(0)+'px');sp.style.setProperty('--dy',(Math.sin(ang)*r).toFixed(0)+'px');LBA.el.appendChild(sp);setTimeout(()=>sp.remove(),700);}
  if(LBA.t){clearInterval(LBA.t);LBA.t=setInterval(lbaTurn,LBA.TURN);}}
function lbaWire(menu){LBA.el.addEventListener('click',e=>{const n=e.target.closest('.lbNav');if(n){lbaStep(+n.dataset.d);return;}const f=e.target.closest('.lbFig');if(!f)return;
    if(f.dataset.id===LBA.cur)lbaPoke(f,e);else lbaGo(LOBBY_ART.find(x=>x.id===f.dataset.id));});
  let raf=0,px=0,py=0;menu.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||!lbaMotion())return;px=(e.clientX/innerWidth-.5)*2;py=(e.clientY/innerHeight-.5)*2;
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(LBA.el){LBA.el.style.setProperty('--px',px.toFixed(3));LBA.el.style.setProperty('--py',py.toFixed(3));}});});
  const hb=$('mHideUi');if(hb)hb.onclick=e=>{e.stopPropagation();menu.classList.add('uiHide');};
  menu.addEventListener('click',e=>{if(menu.classList.contains('uiHide')&&!e.target.closest('#mHideUi')&&!e.target.closest('.lbFig')&&!e.target.closest('.lbNav'))menu.classList.remove('uiHide');});}
function lbaTurn(){const menu=$('vMenu');if(!LBA.el||!menu||!lbaSeen(menu)||document.hidden||menu.classList.contains('uiHide'))return;const L=lbaOrder().filter(x=>LBA.ok[x.id]);if(L.length<2)return;
  const i=L.findIndex(x=>x.id===LBA.cur),st=LBA.el.querySelector('.lbStage');st.classList.add('out');setTimeout(()=>{st.classList.remove('out');if(LBA.el)lbaShow(L[(i+1)%L.length]);},380);}
// 照設定和「哪幾張圖載得到」決定要不要顯示、顯示誰。改設定之後呼叫
export function lobbyArtSync(){const menu=$('vMenu');if(!menu)return;
  if(!lobbyArtOn()){lbaClear();return;}
  const a=lbaOrder().find(x=>LBA.ok[x.id]);
  if(!a){lbaClear();lbaLoad();return;}
  const wait=LOBBY_ART.some(x=>LBA.ok[x.id]===undefined);LBA.t0=LBA.t0||Date.now();
  if(!LBA.cur){if(wait&&Date.now()-LBA.t0<1500&&!LBA.intro&&lbaMotion()){lbaLoad();setTimeout(lobbyArtSync,300);return;}   /* 開場要好幾位一起出現：等其他圖一下（最多 1.5 秒，到了幾位就播幾位；整段要在 4 秒內看到選單） */
    lbaShow(a);lbaIntro();}else lbaFill();
  if(!LBA.t&&LBA.intro!==1&&lbaMotion())LBA.t=setInterval(lbaTurn,LBA.TURN);
  lbaLoad();}
// 全部一起下載；都載不到就安靜地不顯示。設定關著的時候不下載
function lbaLoad(){if(LBA.busy||typeof Image==='undefined')return;LBA.busy=true;
  for(const a of lbaOrder()){if(LBA.ok[a.id]!==undefined||LBA['q'+a.id])continue;LBA['q'+a.id]=1;const im=new Image();
    im.onload=()=>{LBA.ok[a.id]=im.naturalWidth>0;if(lobbyArtOn())lobbyArtSync();};im.onerror=()=>{LBA.ok[a.id]=false;if(lobbyArtOn())lobbyArtSync();};im.src=a.url;const ci=new Image();ci.onload=()=>{LBA.ch[a.id]=ci.naturalWidth>0;};ci.src=chibiUrl(a);}
  LBA.busy=false;}
// 主選單現在看不看得到（主選單是固定定位，offsetParent 永遠是空的，不能用它判斷）
function lbaSeen(m){return !!m&&!m.hidden&&m.getClientRects().length>0;}
function lbaMotion(){return document.body.dataset.anim!=='0'&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion:reduce)').matches;}
// 開場動畫：斜切直條一條一條滑進來，停一下再滑開。蓋在主選單上面但不接滑鼠；按鍵或點一下就收掉
function lbaIntro(){if(LBA.intro||!LBA.el||!lbaMotion())return;LBA.intro=2;if(LBA.used)return;   /* 圖還沒載完人就已經在按了：不要突然蓋上開場動畫 */   /* 1＝正在播　2＝播過或不播 */const menu=$('vMenu');if(!menu||!lbaSeen(menu))return;
  const L=lbaOrder().filter(x=>LBA.ok[x.id]),N=Math.min(L.length,innerWidth<700?3:5);if(N<2)return;
  const W=innerWidth,H=innerHeight,pw=W/N*1.3,el=document.createElement('div');el.className='lbIntro';
  el.innerHTML=L.slice(0,N).map((a,k)=>{const ih=H*1.7,iw=ih*a.w/a.h,x=pw/2-a.face[0]*iw,y=H*.36-a.face[1]*ih;
    return '<div class="lbiP'+(k%2?' dn':'')+'" style="--lb:'+a.color+';--k:'+k+';left:'+(W/N*k-W/N*.15).toFixed(0)+'px;width:'+pw.toFixed(0)+'px"><i style="background-image:url('+lbaEsc(a.url)+');background-size:'+iw.toFixed(0)+'px '+ih.toFixed(0)+'px;background-position:'+x.toFixed(0)+'px '+y.toFixed(0)+'px"></i><b>'+String(a.no).padStart(2,'0')+'</b><span>'+lbaEsc(a.name)+'</span></div>';}).join('')+'<u></u>';
  el.insertAdjacentHTML('beforeend','<em class="lbSkip">點一下跳過</em>');menu.classList.add('lbIntroOn');LBA.el.appendChild(el);LBA.intro=1;
  // 點一下跳過時，如果手指下面剛好是選單按鈕（這時選單還是透明的），就當作按了那顆：正常情況瀏覽器自己會送出點擊，0.15 秒內沒送出才補按
  const tapBtn=e=>{if(!e||e.type!=='pointerdown')return;const b=[...menu.querySelectorAll('.wrap button')].find(x=>{const r=x.getBoundingClientRect();return r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;});if(!b)return;
    let hit=false;const ck=()=>{hit=true;};menu.addEventListener('click',ck,true);addEventListener('pointerup',()=>setTimeout(()=>{menu.removeEventListener('click',ck,true);if(!hit&&lbaSeen(menu))b.click();},150),{once:true});};
  let done=false;const end=e=>{if(done)return;done=true;tapBtn(e);LBA.intro=2;removeEventListener('pointerdown',end,true);removeEventListener('keydown',end,true);el.classList.add('bye');menu.classList.remove('lbIntroOn');menu.classList.add('lbIntroEnd');
    const a=L.find(x=>x.id===LBA.cur);if(a&&LBA.el)lbaShow(a);if(!LBA.t&&LBA.el)LBA.t=setInterval(lbaTurn,LBA.TURN);setTimeout(()=>el.remove(),600);setTimeout(()=>menu.classList.remove('lbIntroEnd'),1500);};
  addEventListener('pointerdown',end,true);addEventListener('keydown',end,true);
  // 剛載入時畫面常會卡（在載 3D 角色），用時鐘算會整段被吃掉：等最後一條真的滑到位才進第二幕；不管多卡，3.4 秒一定收
  const last=el.querySelector('.lbiP:nth-last-of-type(1) span')||el.firstChild;// 第二幕（Q 版）：標題砸下來、全員小人排成一排，再收掉（2026-12-26 從 10.7 秒縮短，拿掉中間三個快切鏡頭）
  const act2=()=>{if(done||el.querySelector('.lbPv'))return;const pv=document.createElement('div');pv.className='lbPv';const C=lbaOrder().filter(x=>LBA.ok[x.id]&&LBA.ch[x.id]).slice(0,innerWidth<700?6:12);if(C.length<3){end();return;}   /* 小人的圖不夠就不播第二幕 */
    const ch=a=>'background-image:url('+lbaEsc(chibiUrl(a))+')';
    pv.innerHTML='<div class="pvC c4"><i class="lbPvB"></i><i class="lbPvF"></i><b class="lbPvT"><small>ACE RISE</small><em>躍</em>空王牌</b><div class="lbPvRow">'+C.map((a,k)=>'<u style="--k:'+k+';--lb:'+a.color+';'+ch(a)+'"></u>').join('')+'</div></div>';el.appendChild(pv);
    setTimeout(()=>end(),1900);};
  last.addEventListener('animationend',()=>setTimeout(act2,150),{once:true});setTimeout(()=>end(),3400);
  clearInterval(LBA.t);LBA.t=0;}

export function init_ui_lobbyArt(){
for(const k of ['pointerdown','keydown'])addEventListener(k,()=>{LBA.used=1;},{capture:true,once:true});
lobbyArtSync();
}
