// 選動作、選版本、連續播放、時間軸（播放／拖曳／碰球那一格／速度）、「比賽用這個」
import { $ } from '../../core/dom.js';
import { SFX } from '../../audio/synth.js';
import { setMotionPick } from '../../model/motionPick.js';
import { bmMine } from '../../view/character/bodyMotion.js';
import { lbAt, lbMix, lbPut, lbShowPut } from './actor.js';
import { lbDrive, lbDriveDo, lbDriveOff, lbDriveStep, lbDriveWish } from './drive.js';
import { lbHitGo, lbHitOff, lbHitRate, lbHitStep } from './hit.js';
import { LB_MOVES, LB_TRY, lbClip, lbForms, lbHigh, lbHitAt, lbIsLoop, lbLen, lbMove, lbPickOf, lbPower, lbShowKey, lbTryNow } from './moves.js';
import { lbFloor } from './stage.js';
import { LB, LBH, lbBtn, lbSet, lbSm } from './state.js';

// a：動作；k：片段；t：播到第幾秒；old：上一個動作（融接用）；f：融接到幾成；rate：時間軸的速度
export const LBP={a:'stand',k:'stand',t:0,old:null,f:1,len:.4,rate:1,stop:false,show:false,q:[],form:{},used:{},now:null};
const LB_REST=.45,lbForm=m=>{const F=lbForms(m),k=LBP.form[m.id];return F.some(f=>f[0]===k)?k:F[0][0];};
// 換到一個片段。len＝融接幾秒
export function lbPlay(a,k,len=.4,auto){if(lbDrive.on)lbDriveOff();if(!auto&&LBP.show)LBP.show=false;
  if(LBP.now)LBP.old=LBP.f<1||lbShowKey(LBP.k)?{still:LBP.now,seg:lbShowKey(LBP.k)}:{k:LBP.k,t:LBP.t,run:!LBP.stop};LBP.a=a;LBP.k=k;LBP.t=0;LBP.f=LBP.now?0:1;LBP.len=len;LBP.stop=false;if(a){LBP.form[a]=k;LBP.used[a]=1;}lbPaint();}
// 按動作鈕：第一次播目前的版本，再按一次換下一個版本
export function lbTurn(id){const m=lbMove(id),F=lbForms(m);let k=lbForm(m);if(LBP.used[id]&&F.length>1&&(lbDrive.on?lbDrive.last===id:LBP.a===id))k=F[(F.findIndex(f=>f[0]===k)+1)%F.length][0];LBP.form[id]=k;LBP.used[id]=1;lbNames();return k;}
export function lbTry(){const T=lbTryNow();if(T){lbPlay('',LB_TRY,.3);}}
export function lbNames(){for(const m of LB_MOVES){const F=lbForms(m),k=lbForm(m),n=(F.find(f=>f[0]===k)||F[0])[1];LBH.keyName(m.id,F.length>1&&m.id!=='dive'?m.id==='serve'?n:`${m.n} ${n}`:m.n);}}
// 不見了的片段（刪掉影片）→ 回到內建版本
export function lbFix(){if(LBP.k===LB_TRY&&!lbTryNow()||/My$/.test(LBP.k)&&LBP.a&&!lbForms(lbMove(LBP.a)).some(f=>f[0]===LBP.k)){const m=lbMove(LBP.a||'stand');lbPlay(m.id,m.v[0][0]);}else lbPaint();}
export function lbPaint(){const d=lbDrive.on,m=lbMove(LBP.a),F=m?lbForms(m):[];
  for(const b of $('lbNav').children)b.setAttribute('aria-pressed',String(b.dataset.a==='show'?LBP.show:!d&&!LBP.show&&b.dataset.a===LBP.a||LBP.show&&b.dataset.a===LBP.a));
  const box=$('lbForms');box.hidden=d||!m||F.length<2&&!m.my;box.replaceChildren();if(!box.hidden){const pk=lbUsed(m);if(F.length>1)for(const[k,n]of F){const b=lbBtn(n,()=>lbPlay(m.id,k));b.dataset.k=k;b.setAttribute('aria-pressed',String(k===LBP.k));if(pk&&pk===k){b.classList.add('use');b.title='比賽用這個版本';}box.append(b);}
    if(m.my&&m.my!=='block'&&m.my!=='dive'){const b=lbBtn('＋影片',()=>LBH.videoFor(m.my));b.className='add';b.title='用影片做一個版本';box.append(b);}}
  const loop=lbIsLoop(LBP.k),T=$('lbTime');T.hidden=d||LBP.a==='stand';const p=m&&lbPickOf(m,LBP.k),u=$('lbUse');u.hidden=!p;if(p){const on=bmMine(p)===LBP.k;u.setAttribute('aria-pressed',String(on));u.textContent=on?'比賽用這個 ✓':'比賽用這個';}
  const L=lbLen(LBP.k),h=lbHitAt(LBP.k),r=$('lbScrub'),k=$('lbMark');r.max=Math.round(L*1000);k.hidden=$('lbDot').hidden=h===null||loop;if(h!==null){$('lbDot').style.setProperty('--at',h/L);const j=m&&m.id==='jump';k.textContent=j?'離地':'碰球';k.title=j?'跳到離地那一格':'跳到碰球那一格';}
  lbSet('lbNow',!LBP.stop);$('lbNow').textContent=LBP.stop?'▶':'❚❚';$('lbNow').setAttribute('aria-label',LBP.stop?'播放':'暫停');$('lbSpeed').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===LBP.rate)));}
const lbUsed=m=>m.my&&lbForms(m).some(f=>lbPickOf(m,f[0]))?bmMine(m.my):'';
export function lbSeek(t){LBP.t=t;LBP.stop=true;LBP.old=null;LBP.f=1;LBP.jump=1;lbHitOff();lbPaint();}
const lbAll=()=>LB_MOVES.flatMap(m=>m.id==='stand'||m.id==='stage'?[]:lbForms(m).map(f=>[m.id,f[0]]));
export function lbShow(){LBP.show=!LBP.show;if(LBP.show){LBP.q=lbAll();lbPlay(...LBP.q.shift(),.4,1);}else lbPlay('stand','stand');}
const lbMood=(k,t)=>{const h=lbHitAt(k);if(/^cheer/.test(k))return t>.4?'joy':'';if(h===null)return'';return/^(spike|serve|block|dive)/.test(k)?t>h-.35&&t<h+.25?'effort':t<h?'focus':'':t<h+.1?'focus':'';};
export const lbCell={x:0,z:0,yaw:0};
// 每一格：回傳要不要把鏡頭拉遠
export function lbStep(real){let dt=real*(LB.slow?.25:1);
  if(lbDrive.on){dt*=lbHitRate();const o=lbDriveStep(dt,lbDriveWish());lbPut(o,dt,dt,lbDrive,lbDrive.act?1:0,lbDrive.act?lbMood(lbDrive.act.k,lbDrive.act.t):'');lbHitStep(dt);if(o.hit)lbHitGo(o.hit);lbFloor(dt,0,true);LBP.now={q:o.q,ball:o.ball,sp:o.sp};return lbDrive.act?lbHigh(lbDrive.act.k):0;}
  dt*=LBP.rate*lbHitRate();if(LBP.stop)dt=0;const c=lbClip(LBP.k),L=lbLen(LBP.k),t0=LBP.t;LBP.t+=dt;
  if(c.show){let cut=LBP.old?{same:!!LBP.old.seg}:null;LBP.old=null;LBP.f=1;if(!c.loop&&LBP.t>L+.5){LBP.t=0;cut={same:true};}const o=lbShowPut(c.show,LBP.t,dt,real,cut);lbFloor(dt,0,false);if(o)LBP.now=o;lbScrub(c.loop?LBP.t%L:Math.min(L,LBP.t));return lbHigh(LBP.k);}
  if(LBP.show&&LBP.t>(c.loop?2.6:L)){if(!LBP.q.length)LBP.q=lbAll();lbPlay(...LBP.q.shift(),.45,1);}
  else if(!c.loop&&LBP.t>L){LBP.old={k:LBP.k,t:L};LBP.t=0;LBP.f=0;LBP.len=LB_REST;}   // 播完從頭再來，也是融接
  if(LBP.old&&LBP.old.run)LBP.old.t+=dt;LBP.f=Math.min(1,LBP.f+real/LBP.len);if(LBP.f>=1)LBP.old=null;
  let o=lbAt(LBP.k,LBP.t);if(LBP.old){const a=LBP.old.still||lbAt(LBP.old.k,LBP.old.t);o=lbMix(a,o,lbSm(0,1,LBP.f));}
  const h=lbHitAt(LBP.k),pw=lbPower(LBP.k);lbPut(o,LBP.jump?0:dt,real,lbCell,h!==null&&LBP.t<h+.2?1:0,lbMood(LBP.k,LBP.t));LBP.jump=0;lbHitStep(dt);if(pw&&h!==null&&t0<h&&LBP.t>=h)lbHitGo(pw);
  lbFloor(dt,o.sp*LB.K,false);LBP.now=o;lbScrub(c.loop?LBP.t%L:LBP.t);return lbHigh(LBP.k);}
function lbScrub(t){const s=$('lbScrub');if(!s.dataset.hold)s.value=Math.round(t*1000);s.style.setProperty('--p',s.value/Math.max(1,+s.max));}
export function lbPlayerInit(){const nav=$('lbNav');for(const m of LB_MOVES){const b=lbBtn(m.n,()=>{const k=lbTurn(m.id);if(lbDrive.on&&!lbIsLoop(k))lbDriveDo(m.id,k);else lbPlay(m.id,k);});b.dataset.a=m.id;nav.append(b);}
  {const b=lbBtn('連續播放',lbShow);b.dataset.a='show';nav.append(b);}
  $('lbNow').onclick=()=>{if(LBP.stop&&!lbIsLoop(LBP.k)&&LBP.t>lbLen(LBP.k)-.03)LBP.t=0;LBP.stop=!LBP.stop;lbPaint();};
  const s=$('lbScrub');s.oninput=()=>lbSeek(+s.value/1000);s.onpointerdown=()=>{s.dataset.hold='1';};s.onpointerup=s.onpointercancel=()=>{delete s.dataset.hold;};
  $('lbMark').onclick=()=>{const h=lbHitAt(LBP.k);if(h!==null){lbSeek(h);s.value=Math.round(h*1000);}};
  for(const[v,n]of[[.25,'0.25'],[.5,'0.5'],[1,'1']]){const b=lbBtn(n,()=>{LBP.rate=v;lbPaint();});b.dataset.v=v;b.setAttribute('aria-label',`速度 ${v} 倍`);$('lbSpeed').append(b);}
  $('lbUse').onclick=()=>{const m=lbMove(LBP.a),p=m&&lbPickOf(m,LBP.k);if(!p)return;const on=bmMine(p)===LBP.k;setMotionPick(p,on?'':LBP.k);if(!on)SFX.talent();lbPaint();};lbNames();}
