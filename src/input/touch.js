// 觸控操作（手機、平板）：自動偵測，不用設定
//   偵測：開網頁時主要指標是手指（pointer:coarse）就先開；之後用哪種就切哪種——手指碰螢幕→觸控模式，動滑鼠或按鍵盤→關掉
//   觸控模式才建立畫面上的按鈕（#tc），所以電腦版的網頁內容和行為完全不變
//   做法：按鈕只是把「動作」記成按住（TCH.held）／剛按下（TCH.hit），input/devices.js 的 INP.A／INP.T 一起看；
//         所以模擬、連線（成員把動作送給房主）、本機預測都不用改
//   兩套排法（S.tcm，暫停選單可以切）：
//     0 簡單（預設）：右下只有一顆大的「主鍵」＋一顆小的「副鍵」，字和動作跟著場上情況換（touchCtx）——
//        發球時 發球／球種；在空中 扣球／吊球；球在我方 跳／接球；對方的球、人在網前 攔網／接球；其他 接球／跳。技能鍵照舊；視角、全螢幕收進暫停選單
//     1 完整：每個動作各一顆（原本的排法）
//   左下：浮動搖桿（手指放哪裡，中心就在哪裡；8 個方向）。畫面其他地方滑動＝轉鏡頭（準星在畫面中央，跟滑鼠版一樣）。右下：動作按鈕
import { ensureAudio } from '../audio/synth.js';
import { clamp } from '../core/math.js';
import { S, saveS } from '../model/settings.js';
import { NET } from '../net/session.js';
import { PRES } from '../sim/pres.js';
import { WORLD, inMatch, sd } from '../sim/world.js';
import { togglePause } from '../ui/pause.js';
import { CAMC } from './camera.js';
import { TCH } from './devices.js';
import { TS } from '../model/loadout.js';
import { PWR } from '../data/powers.js';
import { skCost } from '../sim/skills/runtime.js';

const touchSt={el:null,stick:null,look:null,shown:false,raf:0};
const TC_N={atk:'扣球',tip:'吊球',jump:'跳',rcv:'接球',block:'攔網',stype:'球種',srv:'發球'};
// 簡單排法：現在主鍵、副鍵各是什麼動作（只看場上看得到的：誰發球、人在不在空中、球是哪一隊的、人離網多遠）
export function touchCtx(h){const B=WORLD.ball;if(WORLD.state==='serve'&&WORLD.server===h)return['srv','stype'];
  if(h.y>0)return h.jk==='blk'?['block','']:['atk','tip'];
  const ours=!!B&&B.lastTeam===h.team&&Math.sign(B.x)===sd(h.team),theirs=!!B&&WORLD.state==='play'&&Math.sign(B.x)!==sd(h.team);
  return ours?['jump','rcv']:theirs&&Math.abs(h.x)<1.6?['block','rcv']:['rcv','jump'];}
// 按鈕：[動作（可以好幾個）, 字, 樣式, 什麼時候顯示]
const TOUCH_BTNS=[
  [['atk'],'扣球','tcA big','play'],[['atk'],'發球','tcA big','serve'],[['mod','atk'],'跳發','tcTip','serve'],[['rcv'],'跳飄','tcR','serve'],
  [['jump'],'跳','tcJ','play'],[['rcv'],'接球','tcR','play'],[['block'],'攔網','tcB','play'],[['tip'],'吊球','tcTip','play'],
  [['skill'],'技能','tcS1','sk'],[['skill2'],'技能2','tcS2','sk2'],[['call'],'叫球','tcC','atkr'],[['stype'],'球種','tcT','any'],
  [['s1'],'左','tcSet tcSet1','set'],[['s2'],'中','tcSet tcSet2','set'],[['s3'],'右','tcSet tcSet3','set']];
const TOUCH_CSS=`
#tc{position:fixed;inset:0;z-index:5;pointer-events:none;--u:clamp(42px,11.5vh,78px);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:"Noto Sans TC",sans-serif}
#tc[hidden]{display:none}
#tc>*{pointer-events:auto;touch-action:none}
#tcLook{position:absolute;inset:0}
#tcStick{position:absolute;left:0;bottom:0;width:42%;height:72%}
#tcBase{position:absolute;width:calc(var(--u)*2.3);height:calc(var(--u)*2.3);margin:calc(var(--u)*-1.15) 0 0 calc(var(--u)*-1.15);border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(8,22,30,.28);left:calc(var(--u)*1.9);top:calc(100% - var(--u)*1.9);pointer-events:none}
#tcKnob{position:absolute;left:50%;top:50%;width:var(--u);height:var(--u);margin:calc(var(--u)*-.5) 0 0 calc(var(--u)*-.5);border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 2px 8px rgba(0,0,0,.4)}
.tcBtn small{display:block;font-size:.72em;font-weight:700;margin-top:2px}.tcBtn{flex-direction:column;position:absolute;width:calc(var(--u)*var(--s,1.3));height:calc(var(--u)*var(--s,1.3));border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(8,22,30,.42);color:#fff;font:900 calc(var(--u)*.3)/1 "Noto Sans TC",sans-serif;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:none;text-shadow:0 1px 3px #000}
.tcBtn[hidden]{display:none}
.tcBtn.dn{background:rgba(255,214,150,.75);color:#111;text-shadow:none;transform:scale(.94)}
.tcA{--s:1.9;right:calc(var(--u)*1.2);bottom:calc(var(--u)*1.1);border-color:#ff8a2a;background:rgba(232,67,58,.5);font-size:calc(var(--u)*.4)}
.tcJ{--s:1.5;right:calc(var(--u)*3.4);bottom:calc(var(--u)*.4)}
.tcR{--s:1.5;right:calc(var(--u)*.3);bottom:calc(var(--u)*3.2);border-color:#3ed3b8}
.tcB{--s:1.3;right:calc(var(--u)*3.4);bottom:calc(var(--u)*2.15);border-color:#7af0c0}
.tcTip{--s:1.2;right:calc(var(--u)*2.2);bottom:calc(var(--u)*3.35)}
.tcS1{--s:1.1;right:calc(var(--u)*.4);bottom:calc(var(--u)*5)}
.tcS2{--s:1.1;right:calc(var(--u)*1.7);bottom:calc(var(--u)*5)}
.tcS1.full,.tcS2.full{border-color:#ffd23f;background:rgba(255,210,63,.55);color:#111;text-shadow:none;animation:tcPulse .8s ease-in-out infinite alternate}
@keyframes tcPulse{to{box-shadow:0 0 16px 4px rgba(255,210,63,.8)}}
.tcC{--s:1.1;right:calc(var(--u)*5.1);bottom:calc(var(--u)*.4)}
.tcT{--s:1.1;right:calc(var(--u)*5.1);bottom:calc(var(--u)*1.7)}
.tcM{--s:2.15;right:calc(var(--u)*.55);bottom:calc(var(--u)*.6);border-width:3px;border-color:#ff8a2a;background:rgba(232,67,58,.5);font-size:calc(var(--u)*.46)}
.tcM[data-a=rcv]{border-color:#3ed3b8;background:rgba(20,120,110,.5)}.tcM[data-a=block]{border-color:#7af0c0;background:rgba(30,110,90,.5)}.tcM[data-a=jump]{border-color:#ffd23f;background:rgba(150,110,20,.5)}
.tcSub{--s:1.35;right:calc(var(--u)*3.05);bottom:calc(var(--u)*.45);font-size:calc(var(--u)*.32)}
#tc:not(.sim) .tcM,#tc:not(.sim) .tcSub,#tc.sim .tcBtn[data-w]:not(.tcS1):not(.tcS2):not(.tcSet),#tc.sim #tcFull,#tc.sim #tcCam{display:none}
#tc.sim .tcS1{right:calc(var(--u)*.35);bottom:calc(var(--u)*3.15)}#tc.sim .tcS2{right:calc(var(--u)*1.65);bottom:calc(var(--u)*3.15)}
#tc.sim #tcPause{--s:.9;right:calc(var(--u)*.25);top:calc(var(--u)*.15)}
#tcPz[hidden]{display:none}#tcPz{display:flex;gap:8px;flex-wrap:wrap}#tcPz button{flex:1 1 30%;font:800 14px/1.2 "Noto Sans TC",sans-serif;padding:10px 6px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff}
.tcSet{--s:1.15;bottom:calc(var(--u)*.3);border-color:#ffd23f}.tcSet1{left:calc(50% - var(--u)*1.9)}.tcSet2{left:calc(50% - var(--u)*.575)}.tcSet3{left:calc(50% + var(--u)*.75)}
.tcBtn.tcTop{position:absolute;top:calc(var(--u)*.2);--s:1.08;font-size:calc(var(--u)*.36)}#tcPause{right:calc(var(--u)*.3)}#tcFull{right:calc(var(--u)*1.85)}#tcCam{right:calc(var(--u)*3.4);font-size:calc(var(--u)*.26)}
#tcRot{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(7,7,13,.92);color:#fff;font:900 22px/1.6 "Noto Sans TC",sans-serif;text-align:center}
@media (orientation:portrait){#tcRot{display:flex}}
/* 手機橫的（畫面很矮）：選單縮小標題、主選單按鈕排成幾欄、賽前準備左邊預覽右邊選項、開賽鈕固定在底下 */
@media (max-height:520px) and (orientation:landscape){
body.touch .logo h1{font-size:42px}body.touch .logo .kick{display:none}body.touch .logo .tag{margin-top:4px;font-size:12px}
body.touch .menuNav{flex-direction:row;flex-wrap:wrap;width:100%;margin-top:10px;gap:8px}body.touch .menuNav>*{flex:1 1 30%}
body.touch .mb.big{font-size:18px;padding:8px 12px}body.touch .head h2{font-size:20px}
body.touch .selMain{display:grid;grid-template-columns:32% minmax(0,1fr);gap:10px;align-items:start}
body.touch .selStage{position:sticky;top:0}body.touch #pView{width:100%;height:46vh}
body.touch #pGo{position:sticky;bottom:6px;z-index:6}
body.touch #vPause .box{gap:6px;padding:10px 16px;max-height:96vh;overflow:auto}body.touch #vPause .box h2{font-size:20px;margin:0}body.touch #vPause .box .mb{padding:7px 14px;font-size:16px;min-height:0}body.touch #tcPz button{padding:7px 6px}}
body.touch{overscroll-behavior:none;-webkit-user-select:none;user-select:none}body.touch #g3,body.touch #hud{touch-action:none}`;

function touchBuild(){if(touchSt.el)return;const st=document.createElement('style');st.textContent=TOUCH_CSS;document.head.appendChild(st);
  const el=touchSt.el=document.createElement('div');el.id='tc';el.hidden=true;
  el.innerHTML='<div id="tcLook"></div><div id="tcStick"><div id="tcBase"><div id="tcKnob"></div></div></div>'
    +TOUCH_BTNS.map((b,i)=>`<button class="tcBtn ${b[2]}" data-i="${i}" data-w="${b[3]}" aria-label="${b[1]}">${b[1]}</button>`).join('')
    +'<button class="tcBtn tcM" id="tcM"></button><button class="tcBtn tcSub" id="tcN"></button>'
    +'<button class="tcBtn tcTop" id="tcPause" aria-label="暫停">Ⅱ</button><button class="tcBtn tcTop" id="tcFull" aria-label="全螢幕">⛶</button><button class="tcBtn tcTop" id="tcCam" aria-label="切換鏡頭">視角</button><div id="tcRot">請把手機轉成橫的 ↻</div>';
  document.body.appendChild(el);
  const cap=(t,e)=>{try{t.setPointerCapture(e.pointerId);}catch(x){}};
  // 動作按鈕
  el.querySelectorAll('.tcBtn[data-i]').forEach(b=>{const acts=TOUCH_BTNS[+b.dataset.i][0];
    const up=()=>{b.classList.remove('dn');for(const a of acts)TCH.held[a]=false;};
    b.addEventListener('pointerdown',e=>{e.preventDefault();ensureAudio();cap(b,e);b.classList.add('dn');for(const a of acts){TCH.held[a]=true;}TCH.hit[acts[acts.length-1]]=true;});
    b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);});
  // 簡單排法的主鍵、副鍵：按下那一刻是什麼動作就記什麼，放開時放掉同一個（按著的時候字換了也不會錯）
  for(const b of [el.querySelector('#tcM'),el.querySelector('#tcN')]){
    const up=()=>{b.classList.remove('dn');if(b._h){TCH.held[b._h]=false;b._h='';}};
    b.addEventListener('pointerdown',e=>{e.preventDefault();ensureAudio();cap(b,e);const a=b.dataset.a==='srv'?'atk':b.dataset.a;if(!a)return;b.classList.add('dn');b._h=a;TCH.held[a]=true;TCH.hit[a]=true;});
    b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);}
  // 暫停選單多一排（只有觸控看得到）：換排法、切鏡頭、全螢幕
  const pz=document.querySelector('#vPause .box');if(pz&&!document.getElementById('tcPz')){const d=document.createElement('div');d.id='tcPz';
    d.innerHTML='<button id="tcPzM"></button><button id="tcPzC">切換鏡頭</button><button id="tcPzF">全螢幕</button>';pz.insertBefore(d,pz.querySelector('#bPSet'));
    const sync=()=>{d.querySelector('#tcPzM').textContent='按鈕：'+((S.tcm|0)?'完整':'簡單')+' ⇄';};sync();
    d.querySelector('#tcPzM').onclick=()=>{S.tcm=(S.tcm|0)?0:1;saveS();sync();};
    d.querySelector('#tcPzC').onclick=()=>{TCH.hit.cam=true;togglePause();};
    d.querySelector('#tcPzF').onclick=()=>el.querySelector('#tcFull').dispatchEvent(new Event('pointerdown'));}
  el.querySelector('#tcCam').addEventListener('pointerdown',e=>{e.preventDefault();TCH.hit.cam=true;});
  el.querySelector('#tcPause').addEventListener('pointerdown',e=>{e.preventDefault();togglePause();});
  el.querySelector('#tcFull').addEventListener('pointerdown',e=>{e.preventDefault();try{const d=document;if(d.fullscreenElement)d.exitFullscreen();else{const r=d.documentElement.requestFullscreen({navigationUI:'hide'});
      if(r&&r.then)r.then(()=>{try{const o=screen.orientation;if(o&&o.lock){const q=o.lock('landscape');if(q&&q.catch)q.catch(()=>{});}}catch(x){}}).catch(()=>{});}}catch(x){}});
  // 搖桿：手指放下的地方當中心；推出去超過一小段才算；8 個方向
  const zone=el.querySelector('#tcStick'),base=el.querySelector('#tcBase'),knob=el.querySelector('#tcKnob');
  const U=()=>parseFloat(getComputedStyle(el).getPropertyValue('--u'))||50;
  const setDir=(dx,dy)=>{const R=U()*1.15,l=Math.hypot(dx,dy),k=l>R?R/l:1,on=l>R*.22,t=l*.38;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;
    TCH.held.fwd=on&&dy<-t;TCH.held.back=on&&dy>t;TCH.held.left=on&&dx<-t;TCH.held.right=on&&dx>t;};
  const stickEnd=()=>{touchSt.stick=null;base.style.left=base.style.top='';setDir(0,0);};
  // 搖桿和轉鏡頭用觸控事件（touchstart／touchmove）：每根手指有自己的編號，手指滑出範圍也會繼續送給一開始碰到的元素
  const each=(e,fn)=>{for(let i=0;i<e.changedTouches.length;i++)fn(e.changedTouches[i]);},NP={passive:false};
  zone.addEventListener('touchstart',e=>{e.preventDefault();ensureAudio();each(e,t=>{if(touchSt.stick)return;const r=zone.getBoundingClientRect();touchSt.stick={id:t.identifier,x:t.clientX,y:t.clientY};
    base.style.left=(t.clientX-r.left)+'px';base.style.top=(t.clientY-r.top)+'px';setDir(0,0);});},NP);
  zone.addEventListener('touchmove',e=>{e.preventDefault();each(e,t=>{const k=touchSt.stick;if(k&&k.id===t.identifier)setDir(t.clientX-k.x,t.clientY-k.y);});},NP);
  for(const ev of ['touchend','touchcancel'])zone.addEventListener(ev,e=>{each(e,t=>{const k=touchSt.stick;if(k&&k.id===t.identifier)stickEnd();});});
  // 轉鏡頭：按鈕和搖桿以外的地方滑動
  const look=el.querySelector('#tcLook');
  look.addEventListener('touchstart',e=>{e.preventDefault();ensureAudio();each(e,t=>{if(!touchSt.look)touchSt.look={id:t.identifier,x:t.clientX,y:t.clientY};});},NP);
  look.addEventListener('touchmove',e=>{e.preventDefault();each(e,t=>{const k=touchSt.look;if(!k||k.id!==t.identifier)return;const dx=t.clientX-k.x,dy=t.clientY-k.y;k.x=t.clientX;k.y=t.clientY;
    const q=(+S.sens||1)*2.6/Math.max(320,innerHeight);if(dx||dy)CAMC.manT=performance.now();CAMC.camYawT-=dx*q*1.3;CAMC.camPitchT=clamp(CAMC.camPitchT+dy*q,(S.cam|0)===3?-1.3:-.2,1.05);});},NP);
  for(const ev of ['touchend','touchcancel'])look.addEventListener(ev,e=>{each(e,t=>{const k=touchSt.look;if(k&&k.id===t.identifier)touchSt.look=null;});});
  touchSt.stickEnd=stickEnd;}

// 每一格：比賽中、沒暫停才顯示；照情況顯示哪些按鈕（發球時、舉球員、有沒有第 2 張技能卡、量表滿了沒）
function touchFrame(){touchSt.raf=TCH.on?requestAnimationFrame(touchFrame):0;const el=touchSt.el;if(!el)return;
  const h=WORLD.human,show=TCH.on&&inMatch()&&!PRES.paused&&!(NET.on&&NET.menu)&&!!h;
  if(show!==touchSt.shown){touchSt.shown=show;el.hidden=!show;if(!show)touchRelease();}
  if(!show)return;
  if(innerHeight>innerWidth&&!NET.on){togglePause();return;}   // 手機拿直的：單機先暫停（連線不能停，只顯示提示）
  const pct=full0(h);el.querySelectorAll('.tcS1,.tcS2').forEach(b=>{const n=b.classList.contains('tcS2')?'技能2':'技能',id=b.classList.contains('tcS2')?h.eq2:h.eq,t=h.pw?PWR[h.pw].name+(h.pwA?'<small>準備好了</small>':'<small>'+Math.floor(h.pe)+'%</small>'):h.skS&&h.skS[id]?n+'<small>發動中</small>':(h.sk||0)>=(id&&TS[id]?skCost(TS[id]):100)?n+'<small>可以用 ×'+Math.floor(h.sk/100)+'</small>':n+'<small>'+pct+'%</small>';if(b._t!==t){b._t=t;b.innerHTML=t;}});
  const sim=TCH.sim=!(S.tcm|0);if(el.classList.contains('sim')!==sim){el.classList.toggle('sim',sim);touchRelease();}
  if(sim){const c=touchCtx(h);[['#tcM',c[0]],['#tcN',c[1]]].forEach(([q,a])=>{const b=el.querySelector(q);if(b.dataset.a!==a){b.dataset.a=a;b.textContent=TC_N[a]||'';b.style.visibility=a?'':'hidden';}});}
  const serve=WORLD.state==='serve'&&WORLD.server===h;
  const on={play:!serve,serve,any:true,sk:!!h.eq||!!h.pw,sk2:!!h.eq2,set:h.role==='set'&&!serve&&(!sim||(WORLD.state==='play'&&!!WORLD.ball&&WORLD.ball.setter===h&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===h.team)),atkr:h.role!=='set'&&!serve};
  el.querySelectorAll('.tcBtn[data-w]').forEach(b=>{const v=!on[b.dataset.w];if(b.hidden!==v){b.hidden=v;if(v)b.classList.remove('dn');}if(b.dataset.w==='sk'||b.dataset.w==='sk2'){const s=TS[b.dataset.w==='sk2'?h.eq2:h.eq];b.classList.toggle('full',h.pw?h.pe>=100||!!h.pwA:!!s&&(h.sk||0)>=skCost(s));}});}
const full0=h=>Math.min(100,Math.floor(h.sk||0));
function touchRelease(){for(const k in TCH.held)TCH.held[k]=false;if(touchSt.el)touchSt.el.querySelectorAll('.tcM,.tcSub').forEach(b=>b._h='');touchSt.look=null;if(touchSt.stickEnd)touchSt.stickEnd();if(touchSt.el)touchSt.el.querySelectorAll('.dn').forEach(b=>b.classList.remove('dn'));}

export function setTouch(on){on=!!on;if(TCH.on===on)return;TCH.on=on;document.body.classList.toggle('touch',on);{const z=document.getElementById('tcPz');if(z)z.hidden=!on;}
  if(on){touchBuild();if(!touchSt.raf)touchSt.raf=requestAnimationFrame(touchFrame);}else{touchRelease();if(touchSt.el){touchSt.el.hidden=true;touchSt.shown=false;}}}

export function init_input_touch(){
  let coarse=false;try{coarse=navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches;}catch(e){}
  if(coarse)setTouch(true);
  // 手機第一次開：角色陣容改「內建」、畫質改最低。額外的角色模型檔案共 170 MB（最大一個 46 MB），解開成貼圖後手機記憶體不夠，
  // 瀏覽器會直接把分頁關掉（閃退）。只做一次（S.mobInit），之後玩家在設定裡改回來就照玩家的
  if(coarse&&!S.mobInit){S.mobInit=1;S.roster=0;S.gfx=0;saveS();}
  // 用哪種就切哪種（有觸控螢幕的筆電：碰螢幕出按鈕，動滑鼠、按鍵盤就收起來）
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch')setTouch(true);else if(e.pointerType==='mouse')setTouch(false);},true);
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&TCH.on&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))setTouch(false);},true);
  addEventListener('keydown',e=>{if(TCH.on&&e.isTrusted&&!e.repeat)setTouch(false);},true);
}
