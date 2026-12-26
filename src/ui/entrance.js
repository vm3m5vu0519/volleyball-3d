// 王牌登場演出（docs/tournament-design.md §4b；暫時版，等使用者試玩）
//   2026-12-04 先做影子王牌；2026-12-05 擴充：全國大賽每一位王牌都有、一隊有幾位就依序播（第二位以後縮短）、
//   設定「王牌登場演出」完整／只有字卡／關（S.ent＝1／2／0）、同一所學校看過之後自動改成只播字卡、任何鍵／點一下／手把任一鍵跳過。
// 完整：開賽前模擬停住，鏡頭從低角度推近到他臉上（view/camera.js introCam），上下黑邊、放射線、稱號砸下來、他舉拳
//   （view/character/animator.js p.introT），字卡滑入校名、名字、位置、特質和一句話、台詞；影子、倒影多一個小框（他看過你打球／她學的是你的打法）。
// 只有字卡：不切鏡頭，畫面上方滑入一張小字卡約 2 秒（第二位以後 1.5 秒）。
// 只在開賽前播（ui/prep.js 的「開始比賽」），播的時候 PRES.paused 停住模擬，播完才開始；多人連線不播。比賽進行中不加任何東西。
// 字卡內容都從資料來（data/tournament.js 的 stars → 球員身上的 p.star／p.name／p.role／p.traits，data/entrances.js 的一句話），缺的欄位就不顯示。
// 2026-12-04 使用者：「把這套放到全國大賽，然後介面做的生動一點，打比賽前有個過場動畫，然後給這個人一個特寫」
import { ENT_LINE, ENT_NOTE, ENT_TIME } from '../data/entrances.js';
import { LEARNED_SAY } from '../data/learned.js';
import { ROLE } from '../data/roles.js';
import { TCH } from '../input/devices.js';
import { SCHOOLS } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { SFX } from '../audio/synth.js';
import { aceBust, aceNick } from './aceArt.js';
import { profCur } from '../model/profile.js';
import { S } from '../model/settings.js';
import { tourEntMark, tourEntSeen } from '../model/tournament.js';
import { NET } from '../net/session.js';
import { MATCH } from '../sim/modes/config.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
export const ENT_DUR=ENT_TIME.full;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const EVS=['keydown','pointerdown','mousedown','touchstart'],EVO={capture:true,passive:false};
const shown=new WeakSet(),skipTxt=()=>TCH&&TCH.on?'點一下跳過':'按任意鍵或點一下跳過';   // 觸控模式沒有鍵盤
let cur=null;
export const entranceOn=()=>!!cur;
// 完整演出現在介紹到誰、播了幾秒（測試用；只有字卡時是 null）
export const entranceNow=()=>cur&&cur.p&&cur.mode==='full'?{name:cur.p.name,t:(performance.now()-cur.t0)/1000}:null;
// 這位球員開賽前介紹過了（ui/cutinWatch.js：介紹過的，比賽中第一次發球就不再跳登場字卡）
export const entranceShown=p=>shown.has(p);
// 這一場要怎麼播：'full' 完整、'card' 只有字卡、'off' 不播。只有全國大賽（單機）會播；設定是「完整」但這所學校看過了 → 只播字卡
export function entranceMode(){if(MATCH.mode!=='tour'||(NET&&NET.on))return'off';const v=S.ent===undefined?1:+S.ent;
  if(!v)return'off';if(v===2)return'card';return tourEntSeen(profCur(),MATCH.school)?'card':'full';}
// 對面的王牌，照資料檔裡的順序
export function entranceStars(){const sc=SCHOOLS[MATCH.school],ord=(sc&&sc.stars||[]).map(s=>s.name),at=p=>{const i=ord.indexOf(p.name);return i<0?99:i;};
  return (WORLD.players||[]).filter(p=>p.team!==WORLD.ME&&p.star).sort((a,b)=>at(a)-at(b));}
// 一位王牌的字卡內容。沒有的欄位是空字串／空陣列／null，畫的時候跳過
export function entranceCard(p){const st=p.star||{},sc=SCHOOLS[MATCH.school]||{},ks=(p.traits||[]).filter(k=>TRAITS[k]);
  const tr=ks.map(k=>({k,name:TRAITS[k].name||'',icon:TRAITS[k].icon||'',col:TRAITS[k].col||'#ffd23f',line:ENT_LINE[k]||''})),nk=ks.find(k=>ENT_NOTE[k]);
  const note=nk?{k:nk,head:ENT_NOTE[nk].head||'',lines:(nk==='shadow'?LEARNED_SAY:ENT_NOTE[nk].lines)||[]}:null;
  return{school:st.school||sc.name||'',title:st.title||(tr[0]?tr[0].name:'王牌'),name:p.name||(p.ch&&p.ch.name)||'',pos:ROLE[p.role]?ROLE[p.role].name:'',tr,quote:st.quote||'',note,col:sc.col||(tr[0]&&tr[0].col)||'#ffd23f'};}
const chips=D=>D.tr.length?`<div class="enTr">${D.tr.map(t=>`<b style="--tc:${esc(t.col)}"><i>${esc(t.icon)}</i>${esc(t.name)}</b>`).join('')}</div>`:'';
const head=(D,i,n)=>`<div class="enSch">${esc(D.school)}<span>${D.school?'・':''}王牌登場${n>1?`　${i+1}／${n}`:''}</span></div>`;
// 完整演出的字卡：特質的一句話只列「沒有小框」的特質（影子、倒影的說明在小框裡，不重複）
function fullHTML(D,i,n){const ln=D.tr.filter(t=>t.line&&!(D.note&&D.note.k===t.k));
  return `<div class="enRays"></div><b class="enBig" aria-hidden="true">${esc(String(D.school).slice(0,1))}</b><div class="enFig" aria-hidden="true">${aceBust(D.name)}</div><div class="enFlash"></div><div class="enCard">${head(D,i,n)}
    <div class="enTitle${aceNick(D.name).length>6?' lg':''}">${esc(aceNick(D.name)||D.title)}</div>
    <div class="enName">${esc(D.name)}${D.pos?`<small>${esc(D.pos)}</small>`:''}${aceNick(D.name)&&D.title?`<em>${esc(D.title)}</em>`:''}</div>${chips(D)}
    ${ln.length?`<div class="enLn">${ln.map(t=>`<div><b style="color:${esc(t.col)}">${esc(t.name)}</b>${esc(t.line)}</div>`).join('')}</div>`:''}
    ${D.quote?`<div class="enQuote">「${esc(D.quote)}」</div>`:''}
    ${D.note?`<div class="enSaw"><em>${esc(D.note.head)}</em>${D.note.lines.map((s,k)=>`<div style="animation-delay:${3.3+k*.35}s">・${esc(s)}</div>`).join('')}</div>`:''}</div>`;}
// 只有字卡：一張小卡。一句話只放第一個有寫的特質
function miniHTML(D,i,n){const t=D.tr.find(t=>t.line);
  return `<div class="enMini"><i class="enMF" aria-hidden="true">${aceBust(D.name)}</i>${head(D,i,n)}
    <div class="enMN"><b>${esc(D.name)}</b>${D.pos?`<small>${esc(D.pos)}</small>`:''}${D.title?`<em>${esc(D.title)}</em>`:''}</div>${chips(D)}
    ${t?`<div class="enLn"><div>${esc(t.line)}</div></div>`:''}
    ${D.quote?`<div class="enQuote">「${esc(D.quote)}」</div>`:''}<div class="enHint">${skipTxt()}</div></div><div class="enShade"></div>`;}
function padDown(){try{const L=navigator.getGamepads?navigator.getGamepads():[];for(const g of L)if(g&&g.buttons&&[...g.buttons].some(b=>b&&(b.pressed||b.value>.5)))return true;}catch(e){}return false;}
const sfx=k=>{try{SFX[k]&&SFX[k]();}catch(e){}};
// 換下一位；沒有下一位就結束
function nextStar(){const c=cur;if(!c)return;c.i++;if(c.i>=c.L.length){endEntrance(false);return;}
  const p=c.L[c.i],D=entranceCard(p),first=c.i===0,full=c.mode==='full';
  if(c.p&&c.p.introT)c.p.introT=0;c.p=p;c.t0=performance.now();c.slam=false;shown.add(p);
  c.dur=full?(first?ENT_TIME.full:ENT_TIME.next+(D.note?ENT_TIME.note:0)):first?ENT_TIME.card:ENT_TIME.cardNext;
  c.el.style.setProperty('--ec',D.col);c.el.classList.remove('slam');if(c.seg)c.seg.remove();
  c.seg=document.createElement('div');c.seg.className='enSeg';c.seg.innerHTML=full?fullHTML(D,c.i,c.L.length):miniHTML(D,c.i,c.L.length);c.el.appendChild(c.seg);
  if(!full){const m=c.seg.querySelector('.enMini'),sh=c.seg.querySelector('.enShade');if(m&&sh)sh.style.height=(m.offsetHeight+54)+'px';}   // 小字卡後面壓暗一條，蓋住後面的計分板和提示字（不然從卡片兩邊露出半截）
  if(full){PRES.shake=0;}   // 2026-12-07 使用者說 3D 特寫很醜：完整演出改成整片 2D 畫面（對手半身圖＋字卡），不再把鏡頭推到 3D 模型臉上
  sfx('call');}
function tick(){const c=cur;if(!c)return;const now=performance.now(),t=(now-c.t0)/1000;
  if(c.mode==='full'){
    if(!c.slam&&t>=1.6){c.slam=true;c.el.classList.add('slam');sfx('spike');}}
  const pad=padDown();if(pad&&!c.pad&&now-c.t00>=ENT_TIME.guard*1000){endEntrance(false);return;}c.pad=pad;   // 手把：任何一顆按鈕「剛按下」
  if(t>=c.dur){nextStar();if(cur!==c)return;}
  c.raf=requestAnimationFrame(tick);}
// 開賽前呼叫：需要播就播，播完（或被跳過）呼叫 done；不用播就直接呼叫 done。回傳這次播的方式
export function playEntrance(done){
  if(cur)endEntrance(true);
  const mode=entranceMode(),L=mode==='off'?[]:entranceStars();
  if(!L.length){if(done)done();return'off';}
  if(mode==='full')tourEntMark(profCur(),MATCH.school);   // 記在角色檔案的大賽進度裡：下次這所學校只播字卡
  const el=document.createElement('div');el.id='entr';el.className=mode==='card'?'card':'v2';
  el.innerHTML=mode==='full'?`<div class="enBarT"></div><div class="enBarB"></div><div class="enSkip">${skipTxt()}</div>`:'';   // 跳過的提示：完整演出在右下角，小字卡寫在卡片右下（不蓋到畫面角落的操作提示）
  {const oi=document.getElementById('oppIntro');if(oi)oi.classList.remove('on');}   // 上一場的對手陣容列表還在的話先收掉
  document.body.appendChild(el);document.body.classList.add('entOn');   // 演出時比分、按鍵先藏起來，一次只看一樣
  // 演出中所有按鍵、點擊、觸控都收走（不會漏到暫停、比賽操作）；開始後一小段時間不收跳過，免得按「開始比賽」的那一下就跳掉
  const skip=e=>{if(e){if(e.type!=='keydown'||!(e.ctrlKey||e.metaKey||e.altKey||/^Fd+$/.test(e.code||'')))e.preventDefault();   /* 瀏覽器自己的快速鍵（重新整理、全螢幕…）不擋 */e.stopImmediatePropagation();if(e.repeat)return;}if(!cur||performance.now()-cur.t00<ENT_TIME.guard*1000)return;endEntrance(false);};
  cur={el,L,i:-1,mode,done,skip,raf:0,t0:0,t00:performance.now(),dur:0,slam:false,seg:null,p:null,pad:padDown()};
  for(const p of L)shown.add(p);   // 這一段會介紹到的人先全部記下來（比賽中的登場字卡不再跳）
  PRES.paused=true;
  for(const n of EVS)window.addEventListener(n,skip,EVO);
  nextStar();if(cur)cur.raf=requestAnimationFrame(tick);
  return mode;}
export function endEntrance(silent){if(!cur)return;const c=cur;cur=null;cancelAnimationFrame(c.raf);
  for(const n of EVS)window.removeEventListener(n,c.skip,EVO);
  for(const p of c.L){shown.add(p);if(p.introT)p.introT=0;}   // 被跳過的也算介紹過
  document.body.classList.remove('entOn');PRES.intro=null;PRES.paused=false;PRES.shake=0;c.el.classList.add('out');setTimeout(()=>c.el.remove(),450);
  if(!silent&&c.done)c.done();}
