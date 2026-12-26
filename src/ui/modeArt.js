// 模式主題（2026-12-07，暫時版）：每個模式頁面有自己的顏色、底紋、代表角色立繪、Q 版小人，進頁面時有一段轉場。
// 只加裝飾，不改各頁原本的元素和邏輯；圖載不到（單獨開 dist 網頁檔）就只剩顏色和底紋。
import { $ } from '../core/dom.js';
import { skinArt } from './preview.js';
import { artById, artOfChar, artFaceCss, chibiUrl } from '../data/lobbyArt.js';
import { ROLE } from '../data/roles.js';
import { profCur } from '../model/profile.js';
import { WORLD } from '../sim/world.js';


// k＝樣式用的代號　en／zh＝轉場和浮水印的字　col＝主色　hero＝代表角色　btn＝主選單上對應的按鈕
export const MODES={
  vPrep:{k:'match',en:'QUICK MATCH',zh:'快速比賽',col:'#ff7a1a',hero:'haru',btn:'mStart'},
  vTour:{k:'tour',en:'NATIONALS',zh:'全國大賽',col:'#ffc02e',hero:'jin',btn:'mTour'},
  vCareer:{k:'career',en:'CAREER',zh:'生涯',col:'#3fe0a8',hero:'ran',btn:'mTree'},
  vTree:{k:'team',en:'MY TEAM',zh:'我的球隊',col:'#7bd88f',hero:'gaku',btn:''},
  vNet:{k:'net',en:'ONLINE',zh:'多人連線',col:'#3aa0ff',hero:'mio',btn:'mNet'},
  vTrain:{k:'train',en:'TRAINING',zh:'訓練',col:'#22c7b8',hero:'akane',btn:'mTrain'},
  vStage:{k:'stage',en:'SHOWCASE',zh:'展示台',col:'#9b6bff',hero:'yuki',btn:'mStage'},
  vRoster:{k:'roster',en:'CHARACTERS',zh:'角色圖鑑',col:'#ff5fb0',hero:'momo',btn:'mRoster'},
  vHelp:{k:'help',en:'HOW TO PLAY',zh:'操作說明',col:'#a6e22e',hero:'nagi',btn:'mHelp'},
};
export const MD={on:true,last:''};
const motion=()=>(typeof document==='undefined'||!document.body||document.body.dataset.anim!=='0')&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
const bg=u=>'background-image:url('+u+')';
// 幫一個頁面穿上主題：底（底紋、浮水印字、代表角色）＋標題列的小人
function dress(id,m){const pg=$(id);if(!pg||pg.dataset.md)return;pg.dataset.md=m.k;pg.style.setProperty('--mc',m.col);
  const a=artById(m.hero),bk=document.createElement('div');bk.className='mdBack';bk.setAttribute('aria-hidden','true');
  bk.innerHTML='<i class="mdPat"></i><b class="mdWm">'+m.en+'</b>'+(a?'<i class="mdHero" style="'+bg(a.url)+'"></i>':'');pg.insertBefore(bk,pg.firstChild);
  const hd=pg.querySelector('.head');if(hd&&a){const c=document.createElement('i');c.className='mdChibi';c.setAttribute('aria-hidden','true');c.style.backgroundImage='url('+chibiUrl(a)+')';hd.appendChild(c);}}
// 進頁面的轉場：兩片斜色塊掃過去，中間是模式名字，小人跟著跑過去。不接滑鼠，播完自己拿掉
export function modeWipe(m){if(!MD.on||!motion()||!document.body)return;const old=document.querySelector('.mdWipe');if(old)old.remove();
  const a=artById(m.hero),el=document.createElement('div');el.className='mdWipe';el.setAttribute('aria-hidden','true');el.style.setProperty('--mc',m.col);
  el.innerHTML='<i></i><i></i><b><small>'+m.en+'</small>'+m.zh+'</b>'+(a?'<u style="'+bg(chibiUrl(a))+'"></u>':'');
  document.body.appendChild(el);const bye=()=>el.remove();setTimeout(bye,320);}
function watch(id,m){const pg=$(id);if(!pg||typeof MutationObserver==='undefined')return;let was=pg.hidden;
  new MutationObserver(()=>{const h=pg.hidden;if(h===was)return;was=h;if(h)return;
    if(MD.last!==id){modeWipe(m);pg.classList.remove('mdIn');void pg.offsetWidth;pg.classList.add('mdIn');}MD.last=id;}).observe(pg,{attributes:true,attributeFilter:['hidden']});}
// 主選單的模式按鈕：各自的顏色＋角落探頭的小人
function button(m){const b=m.btn&&$(m.btn);if(!b||b.dataset.md)return;b.dataset.md=m.k;b.style.setProperty('--mc',m.col);const a=artById(m.hero);
  if(a&&b.classList.contains('mb')){const c=document.createElement('i');c.className='mbC';c.setAttribute('aria-hidden','true');c.style.backgroundImage='url('+chibiUrl(a)+')';b.appendChild(c);}}

// 結算畫面：我方角色的小人，贏了一起跳、輸了垂頭
function resultArt(){const pg=$('vOver');if(!pg||typeof MutationObserver==='undefined')return;const box=pg.querySelector('.box');let was=pg.hidden;
  new MutationObserver(()=>{if(pg.hidden===was)return;was=pg.hidden;if(was||!box)return;const win=/勝/.test($('resT').textContent||'');
    let el=box.querySelector('.resCh');if(!el){el=document.createElement('div');el.setAttribute('aria-hidden','true');box.insertBefore(el,box.firstChild);}
    const L=(WORLD.players||[]).filter(p=>p.team===WORLD.ME).map(p=>{const a=p.ch&&artOfChar(p.ch.id);return a&&a.name===p.ch.name?a:null;}).filter(Boolean);
    el.className='resCh '+(win?'win':'lose');el.hidden=!L.length;el.innerHTML=L.map((a,k)=>'<u style="--k:'+k+';background-image:url('+chibiUrl(a)+')"></u>').join('');}).observe(pg,{attributes:true,attributeFilter:['hidden']});}

// 開賽時的「我方先發」字卡：畫面下方滑入四張頭像（立繪的臉）、名字、位置，約 2.8 秒自己收掉。不接滑鼠、不停比賽
export function teamIntro(after){if(!MD.on||!document.body||!WORLD.players){if(after)after();return;}const old=document.getElementById('teamIntro');if(old)old.remove();
  const L=WORLD.players.filter(p=>p.team===WORLD.ME);if(!L.length){if(after)after();return;}const pf=profCur(),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const el=document.createElement('div');el.id='teamIntro';el.setAttribute('aria-hidden','true');
  el.innerHTML='<b class="tiL">STARTING LINEUP</b>'+L.map((p,k)=>{const mine=p.human&&pf,a=mine?(pf.skin?skinArt(pf.skin):artOfChar(pf.look)):p.ch?artOfChar(p.ch.id):null,ok=a&&(mine||a.name===p.ch.name),nm=mine?pf.name:(p.ch&&p.ch.name)||'';
    return '<div class="tiC" style="--k:'+k+';--lb:'+(ok?a.color:'#ff7a1a')+'"><i style="'+(ok?artFaceCss(a,1,.85):'')+'">'+(ok?'':esc(String(nm).slice(0,1)))+'</i>'+(p.human?'<em>YOU</em>':'')+'<b>'+esc(nm)+'</b><small>'+esc((ROLE[p.role]||{}).name||'')+'</small></div>';}).join('');
  document.body.appendChild(el);
  // 2026-12-07 獨立試玩：字卡和對手陣容同時蓋住場地、看不清楚第一球。字卡縮小放右上角（不蓋場地、不停比賽），收掉之後才列對手陣容
  let done=false;const end=()=>{if(done)return;done=true;removeEventListener('pointerdown',end,true);el.remove();if(after&&WORLD.state!=='menu')after();};addEventListener('pointerdown',end,true);setTimeout(end,motion()?2700:2000);}   // 點一下先收掉（不擋那一下的操作）

export function init_ui_modeArt(){
  resultArt();
  const bt=$('boot');if(bt){bt.classList.add('bye');setTimeout(()=>bt.remove(),450);}   // 收掉載入畫面
  for(const id in MODES){dress(id,MODES[id]);watch(id,MODES[id]);button(MODES[id]);}
  const menu=$('vMenu');if(menu&&typeof MutationObserver!=='undefined')new MutationObserver(()=>{if(!menu.hidden)MD.last='';}).observe(menu,{attributes:true,attributeFilter:['hidden']});
}
