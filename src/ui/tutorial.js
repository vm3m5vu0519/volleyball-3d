// 首次遊玩教學的畫面（2026-12-07，暫時版）
//   獨立試玩：新手不知道什麼時候跳，操作說明是文字牆。原則：30 秒內打到第一球、一次只教一件事、動手學。
//   - 入口：瀏覽器沒有「教學做過」的紀錄（存檔鍵 TUT_KEY）時，主選單模式按鈕的最上面多一顆大按鈕 #mTut；做過之後換成「更多」裡的「重看教學」#mTutMini。不強迫，別的模式照樣能點。
//   - 關卡怎麼進行、做對幾次、什麼時候換下一關都在模擬那邊（sim/modes/training.js 的 MATCH.tut），這裡只看它的數字有沒有變，負責畫面：
//     左上「教學 1/5　扣球　● ○」＋「跳過教學」；左下只有這一關要按的鍵（大字、按鍵圖示）；做錯時一句提示；每關開頭一位角色講一句話（這時候比賽停住）；最後的完成畫面。
//   - 起跳提示、攔網提示在教學裡一定會畫（view/jumpCue.js、view/blockCue.js 看 tutOn()），不改玩家存的設定。
//   - 每畫一次 HUD 檢查一次（包住 HOOKS.drawHUD），不在教學裡的時候什麼都不做。
import { $ } from '../core/dom.js';
import { S, saveS } from '../model/settings.js';
import { firstGame } from '../model/firstGame.js';
import { load, store } from '../core/storage.js';
import { TUT, TUT_KEY } from '../data/drills.js';
import { artById, artFaceCss, chibiUrl } from '../data/lobbyArt.js';
import { TCH, g3, held } from '../input/devices.js';
import { KB, keyName } from '../input/keys.js';
import { HOOKS } from '../sim/hooks.js';
import { MATCH } from '../sim/modes/config.js';
import { settleProf } from '../sim/modes/stats.js';
import { tutCredit, tutCue, tutGo, tutOn, tutStart, tutStop } from '../sim/modes/training.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
import { BCUE } from '../view/blockCue.js';
import { JCUE } from '../view/jumpCue.js';
import { icon } from './icons.js';
import { profHTML } from './results.js';
import { show, toMenu } from './screens.js';
import { openTour } from './tour.js';

// on：教學畫面開著　el：#tut　i：畫面現在顯示第幾關　okN／whyN／n：上次看到的數字　card：開頭的講話卡片開著（比賽停住）　cardAt：卡片出現的時間（剛出現的半秒不收按鍵，免得上一關連按的鍵把它關掉）
// fin：完成畫面開著　bcJ：上次看過的攔網起跳編號　hintT：提示的計時器
export const TUU={on:false,el:null,i:-1,okN:0,whyN:0,n:0,card:false,cardAt:0,fin:false,bcJ:-1,hintT:0,okT:0};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q=c=>TUU.el&&TUU.el.querySelector(c);
export const tutDone=()=>!!(load(TUT_KEY,null)||{}).done;
// 沒做完：上次停在第幾關（0＝還沒開始或已經做完）
const tutLeft=()=>{const o=load(TUT_KEY,null)||{};return o.done?0:Math.max(0,Math.min(TUT.length-1,o.i|0));};
// 觸控模式畫面上那顆按鈕叫什麼（input/touch.js）
const TCH_N={jump:'跳',atk:'扣球',rcv:'接球',block:'攔網',skill:'技能',tip:'吊球',move:'搖桿',look:'滑動畫面'};
const touchName=(a,k)=>a==='atk'&&k==='serve'?'發球':TCH_N[a]||a;
// 一個動作的按鍵圖示：鍵盤＝鍵帽、滑鼠＝滑鼠圖（按的那一邊塗橘色）、觸控＝圓按鈕。第二組按鍵用小字「或 J」
function capOne(c){const n=keyName(c);if(c[0]==='m')return `<span class="tuK ms ${c==='m:0'?'l':c==='m:2'?'r':'c'}"><i></i>${esc(n.replace('滑鼠',''))}</span>`;
  return `<span class="tuK${c==='k:Space'?' sp':n.length>1?' wd':''}">${esc(c==='k:Space'?'空白鍵':n)}</span>`;}
// 觸控：畫成比賽裡那顆按鈕的樣子（圓的、同樣的邊框顏色）；搖桿畫搖桿、轉鏡頭畫左右滑
export const tchBtn=(a,t)=>`<span class="tuK tch" data-a="${a}" aria-label="${esc(t)}">${a==='move'||a==='look'?'<i></i>':esc(t)}</span>`;
export function cap(a,k){
  if(!TCH.on&&a==='move')return '<span class="tuWasd">'+['fwd','left','back','right'].map(d=>`<span class="tuK">${esc(keyName((KB[d]||[]).find(Boolean)||''))}</span>`).join('')+'</span>';   // 移動：四顆方向鍵排成 WASD 的樣子
  if(!TCH.on&&a==='look')return '<span class="tuK ms mv"><i></i>轉滑鼠</span>';
  if(TCH.on)return tchBtn(a,touchName(a,k));const cs=(KB[a]||[]).filter(Boolean);
  return cs.length?capOne(cs[0])+(cs[1]?`<small class="tuOr">或 ${esc(keyName(cs[1]))}</small>`:''):'<span class="tuK wd">沒設定</span>';}
const keyText=(a,k)=>TCH.on?'「'+touchName(a,k)+'」':a==='move'?['fwd','left','back','right'].map(d=>keyName((KB[d]||[]).find(Boolean)||'')).join(''):keyName((KB[a]||[]).find(Boolean)||'');
function keysHTML(S,big){const many=S.keys.length>1&&S.k!=='mini';
  return `<div class="tuKeys${big?' big':''}${S.k==='mini'?' row':''}">`+S.keys.map((x,j)=>`<div class="tuKey" data-j="${j}">${many?`<em>${j+1}</em>`:''}${cap(x[0],S.k)}<span>${esc(x[1])}</span></div>`).join('')+'</div>';}
const fillHint=(t,k)=>(TCH.on?String(t||'').replace(/轉滑鼠/g,'滑動畫面'):String(t||'')).replace(/{(\w+)}/g,(m,a)=>keyText(a,k));

function build(){const el=document.createElement('div');el.id='tut';
  el.innerHTML='<div class="tuHead"><b class="tuNo">教學 <em></em></b><span class="tuTtl"></span><span class="tuPips"></span><button class="tuSkip" type="button">跳過教學</button></div>'
    +'<div class="tuOk" hidden></div><div class="tuSide"><p class="tuHint" hidden><i></i><span></span></p><div class="tuKeysBox"></div></div><div class="tuCard" hidden></div><div class="tuFin" hidden></div>';
  el.querySelector('.tuSkip').addEventListener('click',e=>{e.stopPropagation();tutSkip();});
  el.querySelector('.tuCard').addEventListener('click',()=>cardGo());
  el.querySelector('.tuFin').addEventListener('click',e=>{const b=e.target.closest('[data-to]');if(b)tutLeave(b.dataset.to);});
  document.body.appendChild(el);return el;}
// 左上的標題列、左下的按鍵
function head(){const T=MATCH.tut,S=TUT[T.i],a=artById(S.coach);TUU.rep=-1;TUU.cue=-1;TUU.el.dataset.k=S.k;TUU.el.style.setProperty('--lb',a?a.color:'#ff7a1a');
  q('.tuNo em').textContent=(T.i+1)+'/'+TUT.length;q('.tuTtl').textContent=S.title;q('.tuKeysBox').innerHTML=keysHTML(S,false);
  const hi=q('.tuHint i');hi.style.backgroundImage=a?'url('+chibiUrl(a)+')':'';q('.tuHint').hidden=true;q('.tuOk').hidden=true;TUU.now=-2;pips();}
function pips(){const T=MATCH.tut;q('.tuPips').innerHTML=Array.from({length:T.need},(_, j)=>`<i class="${j<T.n?'on':''}"></i>`).join('');}
function hint(t){const p=q('.tuHint');if(!t){p.hidden=true;return;}q('.tuOk').hidden=true;   /* 提示和「做對了」不同時出現 */p.querySelector('span').textContent=t;p.hidden=false;p.classList.remove('go');void p.offsetWidth;p.classList.add('go');clearTimeout(TUU.hintT);TUU.hintT=setTimeout(()=>{if(TUU.el)q('.tuHint').hidden=true;},6000);}
function okFlash(t){const o=q('.tuOk');o.textContent=t;o.hidden=false;o.classList.remove('go');void o.offsetWidth;o.classList.add('go');clearTimeout(TUU.okT);TUU.okT=setTimeout(()=>{if(TUU.el)q('.tuOk').hidden=true;},1300);}
// 做錯的原因：模擬知道「沒跳／沒按扣球／球落地」，早晚要看畫面的起跳提示、攔網提示剛剛判的結果
function whyKey(T){let w=T.why;const now=WORLD.time;
  if(T.k==='spike'&&(w==='miss'||w==='noswing')&&now-JCUE.fbAt<6){if(JCUE.fb==='太遠')w='far';else if(JCUE.fb==='太早')w='early';else if(JCUE.fb==='太晚')w='late';}
  if(T.k==='block'&&w==='miss'&&now-BCUE.fbAt<6){if(BCUE.fb==='太早')w='early';else if(BCUE.fb==='太晚')w='late';}
  return w;}
// 大字收掉的那一球開始時：換掉按鍵說明、講一次現在要看什麼（data/drills.js 的 lv）
function cueStep(T){const S=TUT[T.i],c=tutCue(),was=TUU.cue;TUU.cue=c;if(!S.lv||c===was)return;const e=S.lv[c],j=S.k==='block'?1:0,sp=q(`.tuKeysBox .tuKey[data-j="${j}"]>span:last-child`);if(sp)sp.textContent=e?e.key:S.keys[j][1];if(e&&was>=0)hint(fillHint(e.tip,S.k));}
// 每關開頭：角色講一句話＋這一關的按鍵。開著的時候比賽停住；點一下或按任何鍵（Esc 除外）開始
function card(i,prev){const S=TUT[i],a=artById(S.coach),c=q('.tuCard'),P=prev>=0&&TUT[prev];PRES.paused=true;TUU.card=true;TUU.cardAt=Date.now();if(document.pointerLockElement)document.exitPointerLock();   /* 卡片開著時放開滑鼠：看得到游標、點得到「跳過教學」 */for(const k in held)held[k]=false;   /* 跟暫停一樣：按住的鍵全部放開 */
  c.innerHTML=`<div class="tuCardIn" style="--lb:${a?a.color:'#ff7a1a'}"><i class="tuFace" style="${a?artFaceCss(a,1.25,.9):''}"></i><div class="tuCardTx">`
    +(P?`<em class="tuPass">✔ ${esc(P.title)}學會了！</em>`:'')+`<small class="tuStep">STEP ${i+1} / ${TUT.length}</small><h3>${esc(S.k==='mini'?'迷你賽':'學'+S.title)}</h3>`
    +`<p class="tuSay"><b>${esc(a?a.name:'教練')}</b>${esc(fillHint(S.say,S.k))}</p>${keysHTML(S,true)}<span class="tuGoB">開始 ▶</span><small class="tuTap">${TCH.on?'點一下開始':'點一下或按任意鍵開始'}</small></div></div>`;
  c.hidden=false;TUU.el.classList.add('cd');}
function cardGo(){if(!TUU.card||Date.now()-TUU.cardAt<500)return;TUU.card=false;q('.tuCard').hidden=true;TUU.el.classList.remove('cd');PRES.paused=false;lockMouse();}
function lockMouse(){g3.focus();if(TCH.on)return;try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
// 卡片開著的時候按鍵、滑鼠都只用來關卡片，不會傳到比賽（滑鼠鎖定時點擊的對象是 3D 畫布，所以要在 window 攔）
function onKey(e){if(!TUU.on||!TUU.card)return;e.stopImmediatePropagation();e.preventDefault();if(e.code!=='Escape'&&!e.repeat)cardGo();}
function onMouse(e){if(!TUU.on||!TUU.card||e.target.closest&&e.target.closest('.tuSkip'))return;e.stopImmediatePropagation();cardGo();}

// 完成畫面：記下「教學做過」、結算這段時間累積的熟練度、列出學會的招，引導去打比賽
function finish(){const me=WORLD.ME,a=WORLD.score[me],b=WORLD.score[1-me],R=settleProf(a>b),f=q('.tuFin');TUU.fin=true;store(TUT_KEY,{done:1,at:Date.now()});tutMenuSync();
  if(document.pointerLockElement)document.exitPointerLock();
  f.innerHTML='<div class="tuFinIn"><small class="tuStep">TUTORIAL CLEAR</small><h3>教學完成！</h3>'
    +`<p class="tuSay">迷你賽 <b class="tuSc">${a}：${b}</b>${a>b?'贏了！這幾招你都會了。':'沒關係，這幾招你都會了，多打幾場就順手。'}</p>`
    +'<ul class="tuLearn">'+TUT.filter(S=>S.learn).map(S=>{const p=S.learn.split('：');return `<li>${[...new Set(S.keys.map(x=>x[0]))].map(a=>cap(a,S.k)).join('')}<span><b>${esc(p[0])}</b>${esc(p[1]||'')}</span></li>`;}).join('')+'</ul>'
    +(R&&Object.values(R.gain||{}).some(g=>g&&g.xp>0)?'<div class="resG tuProf">'+profHTML(R)+'</div>':'')   /* 有累積熟練度才列 */
    +'<div class="tuBtns"><button class="mb big" data-to="free" type="button">快速比賽 ▶<small>選位置，馬上打一場</small></button><button class="mb" data-to="tour" type="button">全國大賽 ▶<small>一所一所打上去</small></button><button class="tb" data-to="menu" type="button">回主選單</button></div></div>';
  f.hidden=false;TUU.el.classList.add('fn');const bt=f.querySelector('button');if(bt)bt.focus();}
function close(){tutMenuSync();clearTimeout(TUU.hintT);clearTimeout(TUU.okT);if(TUU.card)PRES.paused=false;if(TUU.el)TUU.el.remove();TUU.el=null;TUU.on=false;TUU.card=false;TUU.fin=false;if(MATCH.tut)tutStop();}
// 離開教學回主選單（跳過、完成畫面的按鈕）。to：free＝接著去快速比賽的出賽頁　tour＝全國大賽
function tutLeave(to){close();PRES.paused=false;if(document.pointerLockElement)document.exitPointerLock();toMenu('vMenu');
  if(to==='free'){MATCH.mode='free';if(!S.diffTut){S.diffTut=1;S.diff='easy';saveS();}   /* 教學後的第一場先用簡單（只自動改這一次，之後玩家自己選）：第二次試玩教學完打預設的普通是 7:25 */show('vPrep');}else if(to==='tour')openTour();}
export function tutSkip(){if(TUU.on)tutLeave('menu');}
// 開始教學（主選單的按鈕）
export function tutOpen(from=tutLeft()){if(TUU.on)return;firstGame();   /* 記下「還沒打過比賽」，要在教學結算熟練度之前 */TUU.on=true;TUU.i=-1;TUU.fin=false;TUU.bcJ=BCUE.fbJump;TUU.el=build();tutStart();if(from)tutGo(from);   /* 上次沒做完：從那一關接著學 */TUU.i=from;TUU.okN=0;TUU.whyN=0;TUU.n=0;head();card(from,-1);}
// 每畫一次 HUD 看一次模擬那邊的進度
export function tutFrame(){if(!TUU.on)return;const T=MATCH.tut;
  if(!T||!tutOn()||WORLD.state==='menu'){close();return;}   // 從暫停選單回主選單了
  if(TUU.fin)return;if(T.over){finish();return;}
  if(T.i!==TUU.i){const prev=TUU.i;TUU.i=T.i;TUU.okN=T.okN;TUU.whyN=T.whyN;TUU.n=T.n;if(!tutDone())store(TUT_KEY,{i:T.i});head();card(T.i,prev);return;}
  if(T.okN!==TUU.okN){TUU.okN=T.okN;pips();hint('');okFlash((T.okBy==='touch'?'碰到球了！':T.okBy==='time'?'時機剛好！':T.k==='spike'?'扣進了！':'做對了！')+(T.n>=T.need?'過關！':`再 ${T.need-T.n} 次`));}
  if(T.whyN!==TUU.whyN){TUU.whyN=T.whyN;const S=TUT[T.i],w=whyKey(T);hint(fillHint(!T.cue&&S.hint0&&S.hint0[w]||(S.hint||{})[w],T.k));}
  if(T.rep!==TUU.rep){TUU.rep=T.rep;cueStep(T);}
  if(T.k==='mini'&&T.n!==TUU.n){TUU.n=T.n;pips();}
  // 攔網關：照提示的時機起跳（提示判「剛好」）就算做對一次
  if(BCUE.fbJump!==TUU.bcJ){TUU.bcJ=BCUE.fbJump;if(T.k==='block'&&BCUE.fb==='剛好！'&&WORLD.time-BCUE.fbAt<.5)tutCredit(BCUE.fbDz);}
  // 現在該按哪一顆：扣球關在空中換成扣球鍵、發球關拋起來之後換成第二下
  const h=WORLD.human,B=WORLD.ball,now=T.k==='spike'?(h&&h.y>0?1:0):T.k==='serve'?(B&&B.toss?1:0):T.k==='move'?(T.n>=2?1:0):-1;
  if(now!==TUU.now){TUU.now=now;TUU.el.querySelectorAll('.tuKeysBox .tuKey').forEach(k=>k.classList.toggle('now',+k.dataset.j===now));}
  TUU.el.classList.toggle('pz',PRES.paused&&!TUU.card);}   // 暫停選單開著：收起按鍵，只留「跳過教學」
// 主選單的兩顆按鈕：沒做過＝上面的大按鈕；做過＝「更多」裡的「重看教學」
export function tutMenuSync(){const d=tutDone(),a=$('mTut'),b=$('mTutMini');const k=tutLeft();if(a){a.hidden=d;a.firstChild.nodeValue=k?`接著學：${TUT[k].title}`:'第一次玩？兩分鐘學會';a.querySelector('small').textContent=k?`上次學到第 ${k+1} 課，還剩 ${TUT.length-k} 課`:'扣球、接球、發球、攔網，一次學一招';}if(b)b.hidden=!d&&!k;const n=document.querySelector('#vMenu .menuNav');if(n)n.classList.toggle('first',!d);}   // first：還沒做過教學 → 「第一次玩」是唯一的大按鈕，快速比賽縮成一般大小

export function init_ui_tutorial(){const nav=document.querySelector('#vMenu .menuNav'),mini=document.querySelector('#menuMore .mmG');if(!nav||!mini)return;
  // 放在清單最後、用樣式排到最上面：主選單打開時鍵盤焦點照舊在「快速比賽」
  const a=document.createElement('button');a.id='mTut';a.className='mb tutGo';a.type='button';a.innerHTML='第一次玩？兩分鐘學會<small>扣球、接球、發球、攔網，一次學一招</small>';
  const ha=artById('haru');if(ha){const c=document.createElement('i');c.className='mbC';c.setAttribute('aria-hidden','true');c.style.backgroundImage='url('+chibiUrl(ha)+')';a.appendChild(c);}
  nav.appendChild(a);
  const b=document.createElement('button');b.id='mTutMini';b.className='tb';b.type='button';b.innerHTML=icon('retry')+'重看教學';mini.insertBefore(b,mini.firstChild);
  a.onclick=()=>tutOpen();b.onclick=()=>tutOpen(0);tutMenuSync();
  addEventListener('keydown',onKey,true);addEventListener('mousedown',onMouse,true);
  const draw=HOOKS.drawHUD;HOOKS.drawHUD=function(){draw.apply(this,arguments);tutFrame();};}
