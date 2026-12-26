// 個人特效：七種風格 × 三段（扣球擊中、球的尾跡、落地）。資料在 data/fxstyles.js，球員身上的設定是 p.fx（sim/modes/roster.js 套上）
//   fxSpec() 只產生「要放哪些面片」的清單，不碰 three.js：遊戲用 play() 丟給 fxSpawn，編輯器的預覽（fxPreview）用 2D 畫布畫同一份清單
//   清單的座標是「面對鏡頭的平面」：u 往右、v 往上（公尺），vu／vv 是速度；gx／gz 是地面上的位移；flat＝貼在地上；d＝晚幾秒才出現
//   亂數用自己的（不能動到比賽的亂數順序）
import { lerp } from '../../core/math.js';
import { S } from '../../model/settings.js';
import { HOOKS } from '../../sim/hooks.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { TH, cam } from '../renderer.js';
import { hitPower, spikeTier } from './impact.js';
import { FX2, FXT, _ctex, fxSpawn } from './particles.js';

let seed=24680;const vr=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const TAU=Math.PI*2,W='#ffffff';
export function fxSpec(part,st,c1,c2,k,R,ang=0){const P=[],A=o=>P.push(o),N=n=>Math.max(1,Math.round(n*k)),pick=()=>R()<.5?c1:c2,
  rad=(n,f)=>{for(let i=0;i<n;i++)f((i+R())/n*TAU,i);},
  out=(n,tex,s0,sp,life,ex)=>rad(n,a=>{const s=sp*(.5+R());A(Object.assign({tex,col:pick(),vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:s0*(.7+R()*.6),s1:.05,life:life*(.7+R()*.6),rot:a},ex));});
  if(part==='spk'){A({tex:'glow',col:W,s0:1.1*k,s1:.2,life:.1,a:.95});A({tex:'glow',col:c1,s0:1.6*k,s1:.6,life:.22,a:.6});
    if(st==='slash'){const a0=R()*TAU;[0,1.9,.95].forEach((da,i)=>{const a=a0+da,sp=(i%2?-1:1)*2.5,d=i*.05;
        A({tex:'slash',col:i===2?c2:c1,s0:.6,s1:(3.4-i*.5)*k,life:.26,rot:a,spin:sp,d});A({tex:'slash',col:W,s0:.5,s1:(2.5-i*.4)*k,life:.17,rot:a,spin:sp,d,a:.9});A({tex:'line',col:W,s0:1.5,s1:5.5*k,life:.13,rot:a+1.57,d,a:.9});});
      out(N(14),'shard',.6,9,.32);}
    else if(st==='flame'){A({tex:'ring',col:c1,s0:.3,s1:2.6*k,life:.3,a:.9});
      rad(N(11),a=>A({tex:'flame',col:pick(),u:Math.cos(a)*.25,v:Math.sin(a)*.15,vu:Math.cos(a)*1.6,vv:2.2+R()*3,drag:1.5,s0:(1+R()*.6)*k,s1:.25,life:.4+R()*.25,rot:(R()-.5)*.5,d:R()*.06}));
      A({tex:'flame',col:W,vv:2.5,s0:1.2*k,s1:.3,life:.22,a:.8});
      for(let i=0;i<N(18);i++)A({tex:'glow',col:c2,vu:(R()-.5)*5,vv:1+R()*4,g:-2,drag:2,s0:.1+R()*.08,s1:.02,life:.5+R()*.5});}
    else if(st==='frost'){A({tex:'hex',col:c2,s0:.5,s1:2.6*k,life:.4,spin:.8,rot:R()});A({tex:'hex',col:W,s0:.3,s1:1.5*k,life:.22,rot:.5});A({tex:'ring',col:c1,s0:.3,s1:2.8*k,life:.3,a:.8});
      out(N(16),'shard',.75,10,.38);for(let i=0;i<N(9);i++)A({tex:'spark4',col:W,u:(R()-.5)*2.4,v:(R()-.5)*1.8,s0:.05,s1:.5,life:.45,fade:'in-out',d:.08+R()*.25,rot:R()*2,spin:1});}
    else if(st==='bolt'){[0,.07,.15].forEach((d,w)=>{rad(N(5),a=>A({tex:'bolt',col:w===1?W:pick(),s0:2.6*k,s1:3*k,life:.07,rot:a,d,a:1}));A({tex:'glow',col:w?c1:W,s0:1.8*k,s1:1.2,life:.06,d,a:.7});});
      A({tex:'ring',col:c1,s0:.3,s1:3*k,life:.25,a:.8});out(N(14),'glow',.12,8,.3,{col:c2});}
    else if(st==='wind'){[1,-1,1].forEach((s,i)=>A({tex:'swirl',col:[c1,c2,W][i],s0:.5,s1:(3-i*.7)*k,life:.38-i*.05,rot:R()*TAU,spin:s*(11+i*4),d:i*.03,a:.9}));
      A({tex:'ring',col:c2,s0:.3,s1:3.2*k,life:.28,a:.6});out(N(12),'line',1.1,9,.25,{s1:.4});}
    else if(st==='star'){A({tex:'sigil',col:c1,s0:.7,s1:2.7*k,life:.55,spin:1.8,fade:'late',a:.95});A({tex:'sigil',col:c2,s0:.4,s1:1.6*k,life:.45,spin:-2.6,fade:'late',a:.8});A({tex:'spark4',col:W,s0:.6,s1:3*k,life:.2,rot:.4});
      rad(N(11),a=>{const r=.5+R()*1.2;A({tex:'spark4',col:pick(),u:Math.cos(a)*r,v:Math.sin(a)*r,vu:Math.cos(a)*.8,vv:Math.sin(a)*.8,s0:.05,s1:.55,life:.5,fade:'in-out',d:R()*.25,rot:R()*2,spin:2});});
      for(let i=0;i<N(12);i++)A({tex:'glow',col:c2,u:(R()-.5)*1.6,v:(R()-.5)*1.2,vv:-.5,g:3,s0:.09,s1:.02,life:.6+R()*.4,d:R()*.2});}
    else if(st==='void'){[c1,c2,W].forEach((c,i)=>A({tex:'sq',col:c,s0:.3,s1:(2.8-i*.6)*k,life:.32,rot:.785+i*.5,spin:(i%2?-1:1)*3.5,d:i*.045,a:.95}));A({tex:'line',col:W,s0:1.5,s1:6*k,life:.12,rot:R()*TAU});
      rad(N(16),a=>{const s=4+R()*7;A({tex:'px',col:pick(),vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:5,s0:.2+R()*.16,s1:.02,life:.35+R()*.3,rot:R()*TAU,spin:(R()-.5)*8});});}}
  else if(part==='trail'){const o=()=>(R()-.5)*.3;
    if(st==='slash'){A({tex:'line',col:c1,u:o(),v:o(),s0:1.5*k,s1:.4,life:.2,rot:ang,a:.9});if(R()<.5)A({tex:'slash',col:c2,s0:.4,s1:1.1*k,life:.16,rot:ang+Math.PI,a:.8});}
    else if(st==='flame'){for(let i=0;i<2;i++)A({tex:'flame',col:pick(),u:o(),v:o(),vv:1+R()*1.5,s0:.6*k,s1:.1,life:.3,rot:(R()-.5)*.6});A({tex:'glow',col:c2,u:o(),v:o(),vv:1.5,g:-1,s0:.1,s1:.02,life:.4});}
    else if(st==='frost'){A({tex:'shard',col:pick(),u:o(),v:o(),vv:-.4,s0:.1,s1:.45*k,life:.35,fade:'in-out',rot:R()*TAU});if(R()<.6)A({tex:'spark4',col:W,u:o()*2,v:o()*2,s0:.05,s1:.35,life:.3,fade:'in-out'});}
    else if(st==='bolt'){if(R()<.75)A({tex:'bolt',col:R()<.4?W:pick(),s0:1.1*k,s1:1.3*k,life:.06,rot:R()*TAU});A({tex:'glow',col:c1,s0:.5,s1:.1,life:.12,a:.6});}
    else if(st==='wind'){A({tex:'swirl',col:pick(),s0:.3,s1:.9*k,life:.22,rot:R()*TAU,spin:12,a:.8});A({tex:'line',col:W,u:o(),v:o(),s0:1.1,s1:.3,life:.16,rot:ang,a:.6});}
    else if(st==='star'){A({tex:'spark4',col:pick(),u:o()*1.6,v:o()*1.6,s0:.05,s1:.42*k,life:.4,fade:'in-out',rot:R(),spin:2});A({tex:'glow',col:c2,u:o(),v:o(),g:2,s0:.08,s1:.02,life:.45});}
    else if(st==='void'){A({tex:'sq',col:pick(),u:o(),v:o(),s0:.45*k,s1:.05,life:.3,rot:R()*TAU,spin:4});if(R()<.5)A({tex:'px',col:W,u:o()*2,v:o()*2,s0:.14,s1:.02,life:.25,rot:R()*TAU});}}
  else if(part==='land'){A({tex:'ring',flat:true,col:c1,s0:.3,s1:3.6*k,life:.45,a:.9});A({tex:'glow',col:W,v:.15,s0:1.4*k,s1:.3,life:.12,a:.8});
    const circ=(n,r,f)=>rad(n,a=>f(Math.cos(a)*r,Math.sin(a)*r,a));
    if(st==='slash'){const a0=R()*TAU;[0,1.57].forEach((da,i)=>{A({tex:'line',flat:true,col:i?c2:c1,s0:1.5,s1:6.5*k,life:.4,rot:a0+da,d:i*.05});A({tex:'slash',flat:true,col:W,s0:.8,s1:3.2*k,life:.25,rot:a0+da,spin:3,d:i*.05});});
      rad(N(10),a=>A({tex:'shard',col:pick(),v:.2,vu:Math.cos(a)*3.5,vv:3+R()*4,g:14,s0:.5+R()*.3,s1:.1,life:.5,rot:1.57+(R()-.5)*1.2}));}
    else if(st==='flame'){A({tex:'ring',flat:true,col:c2,s0:.2,s1:2.4*k,life:.6,d:.06});circ(N(11),.75,(gx,gz)=>A({tex:'flame',col:pick(),gx,gz,v:.45,vv:2+R()*2,s0:(1+R()*.5)*k,s1:.3,life:.5+R()*.2,d:R()*.12}));
      for(let i=0;i<N(14);i++)A({tex:'glow',col:c2,v:.1,vu:(R()-.5)*4,vv:2+R()*4,g:-1,drag:2,s0:.1,s1:.02,life:.6+R()*.4});}
    else if(st==='frost'){A({tex:'hex',flat:true,col:c2,s0:1,s1:3.4*k,life:.9,fade:'late',rot:R()});circ(N(9),.8,(gx,gz)=>A({tex:'shard',col:pick(),gx,gz,v:.55,s0:.2,s1:(1.2+R()*.5)*k,life:.75,fade:'late',rot:1.57+(R()-.5)*.5,d:R()*.08}));
      for(let i=0;i<N(8);i++)A({tex:'spark4',col:W,u:(R()-.5)*2.4,v:.3+R()*1.4,s0:.05,s1:.4,life:.5,fade:'in-out',d:.1+R()*.3});}
    else if(st==='bolt'){[0,.08,.17].forEach((d,w)=>circ(N(3),.5,(gx,gz)=>A({tex:'bolt',col:w===1?W:pick(),gx,gz,v:1.25,s0:2.6*k,s1:2.8*k,life:.08,rot:1.57+(R()-.5)*.4,d})));A({tex:'ring',flat:true,col:c2,s0:.2,s1:5*k,life:.35,a:.6});out(N(12),'glow',.12,6,.35,{col:c2,v:.2});}
    else if(st==='wind'){[1,-1].forEach((s,i)=>A({tex:'swirl',flat:true,col:i?c2:c1,s0:1,s1:(4.2-i)*k,life:.6,spin:s*9,rot:R()*TAU}));for(let i=0;i<N(8);i++)A({tex:'line',col:W,u:(R()-.5)*2,v:.2+R(),vu:(R()-.5)*6,vv:1.5,s0:1,s1:.3,life:.3,rot:(R()-.5)*.6});}
    else if(st==='star'){A({tex:'sigil',flat:true,col:c1,s0:1.5,s1:3.4*k,life:1.1,spin:1.4,fade:'late'});A({tex:'sigil',flat:true,col:c2,s0:.8,s1:2*k,life:.9,spin:-2,fade:'late'});
      circ(N(11),.9,(gx,gz)=>A({tex:'spark4',col:pick(),gx,gz,v:.2,vv:1.5+R()*2,s0:.05,s1:.5,life:.8,fade:'in-out',d:R()*.3,spin:2}));}
    else if(st==='void'){[c1,c2,W].forEach((c,i)=>A({tex:'sq',flat:true,col:c,s0:.5,s1:(3.8-i*.9)*k,life:.6,rot:i*.52,spin:(i%2?-1:1)*2.5,d:i*.06}));
      for(let i=0;i<N(14);i++)A({tex:'px',col:pick(),u:(R()-.5)*2.2,v:.1,vv:1.5+R()*4,drag:2,s0:.18+R()*.14,s1:.02,life:.5+R()*.4,rot:R()*TAU,spin:(R()-.5)*6,d:R()*.15});}}
  return P;}

// ---------- 遊戲：把清單丟給 fxSpawn ----------
let _r,_u;const PEND=[];
function put(o,x,y,z){if(o.flat){fxSpawn({tex:o.tex,col:o.col,flat:true,x:x+(o.gx||0),y:.035,z:z+(o.gz||0),s0:o.s0,s1:o.s1,life:o.life,a:o.a,rot:o.rot,spin:o.spin,fade:o.fade});return;}
  const u=o.u||0,v=o.v||0,vu=o.vu||0,vv=o.vv||0;
  fxSpawn({tex:o.tex,col:o.col,x:x+(o.gx||0)+_r.x*u+_u.x*v,y:y+_r.y*u+_u.y*v,z:z+(o.gz||0)+_r.z*u+_u.z*v,vx:_r.x*vu+_u.x*vv,vy:_r.y*vu+_u.y*vv,vz:_r.z*vu+_u.z*vv,g:o.g,drag:o.drag,s0:o.s0,s1:o.s1,life:o.life,a:o.a,rot:o.rot,spin:o.spin,fade:o.fade,depth:false});}
export function play(L,x,y,z){_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);for(const o of L){if(o.d>0)PEND.push({o,x,y,z,t:o.tex==='sigil'?o.d:Math.min(o.d,.06)});else put(o,x,y,z);}}
// 球的拖尾顏色（view/render.js）：扣球的人有選尾跡就用他的主色
export function fxTrailCol(){const b=WORLD.ball,f=b&&b.atk&&b.attacker&&b.attacker.fx;return f&&f.trail?f.c1:null;}
let trT=0;
function frame(dt){if(PEND.length){_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);for(let i=PEND.length-1;i>=0;i--){const p=PEND[i];p.t-=dt;if(p.t<=0){PEND.splice(i,1);put(p.o,p.x,p.y,p.z);}}}
  const b=WORLD.ball,f=b&&WORLD.state==='play'&&b.atk&&b.attacker&&b.attacker.fx;if(!f||!f.trail||S.gfx<1)return;if(Math.hypot(b.vx,b.vy,b.vz)<8)return;
  trT-=dt;if(trT>0)return;trT=.03;_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);
  const ang=Math.atan2(b.vx*_u.x+b.vy*_u.y+b.vz*_u.z,b.vx*_r.x+b.vy*_r.y+b.vz*_r.z);
  play(fxSpec('trail',f.trail,f.c1,f.c2,f.amt,vr,ang),lerp(b.ox??b.x,b.x,PRES.ALPHA),lerp(b.oy??b.y,b.y,PRES.ALPHA),lerp(b.oz??b.z,b.z,PRES.ALPHA));}

// ---------- 編輯器的預覽：2D 畫布，重複播「扣球 → 球飛 → 落地」 ----------
const TINT=new Map();
function tint(tex,col){const k=tex+col;let c=TINT.get(k);if(c)return c;const src=FXT[tex].image;c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.drawImage(src,0,0,128,128);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,128,128);if(TINT.size>160)TINT.clear();TINT.set(k,c);return c;}
const cusPV=new WeakMap();let pvOn=false,pvLast=0;
const clampT=t=>t<0?0:t>1?1:t;
// get()＝現在的設定（normFx 過的）；畫布從畫面上拿掉就自動停
export function fxPreview(cv,get){cusPV.set(cv,{get,T:0,L:[],hit:0,land:0,tr:0});cv.dataset.fxlive='1';if(!pvOn){pvOn=true;pvLast=performance.now();requestAnimationFrame(pvTick);}}
function pvAdd(st,L,x,y){for(const o of L)st.L.push({o,x,y,t:-(o.d||0),u:o.u||0,v:o.v||0,vu:o.vu||0,vv:o.vv||0,rot:o.rot||0});}
function pvTick(now){const dt=Math.min(.05,(now-pvLast)/1000);pvLast=now;const all=document.querySelectorAll('canvas[data-fxlive]');if(!all.length){pvOn=false;return;}
  for(const cv of all){const st=cusPV.get(cv);if(!st||!cv.offsetParent||!FXT)continue;const f=st.get();if(!f)continue;const g=cv.getContext('2d'),Wd=cv.width,H=cv.height,SC=Wd/7.2,gy=H-SC*.55,Ax=1.5,Ay=2.75,Bx=5.4,T0=.35,T1=.75,k=f.amt||1;
    st.T+=dt;if(st.T>2.1){st.T=0;st.hit=st.land=0;}
    const fl=clampT((st.T-T0)/(T1-T0)),bx=st.T<T0?Ax:lerp(Ax,Bx,fl),by=st.T<T0?Ay:lerp(Ay,.12,fl*fl*.4+fl*.6),fly=st.T>=T0&&st.T<T1;
    if(!st.hit&&st.T>=T0){st.hit=1;if(f.spk)pvAdd(st,fxSpec('spk',f.spk,f.c1,f.c2,k,Math.random),Ax,Ay);else pvAdd(st,[{tex:'star',col:'#ffd23f',s0:.6,s1:2.2,life:.22,spin:3},{tex:'ring',col:'#ffd23f',s0:.2,s1:3,life:.3}],Ax,Ay);}
    if(fly){st.tr-=dt;if(st.tr<=0){st.tr=.03;if(f.trail)pvAdd(st,fxSpec('trail',f.trail,f.c1,f.c2,k,Math.random,Math.atan2(.12-Ay,Bx-Ax)),bx,by);else pvAdd(st,[{tex:'glow',col:'#ff1f8f',s0:.35,s1:.05,life:.2,a:.7}],bx,by);}}
    if(!st.land&&st.T>=T1){st.land=1;if(f.land)pvAdd(st,fxSpec('land',f.land,f.c1,f.c2,k,Math.random),Bx,0);else pvAdd(st,[{tex:'ring',flat:true,col:'#ffe7a0',s0:.3,s1:3.4,life:.5},{tex:'star',col:W,v:.2,s0:.5,s1:2,life:.2}],Bx,0);}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#0b111c';g.fillRect(0,0,Wd,H);g.fillStyle='#141d2c';g.fillRect(0,gy,Wd,H-gy);g.fillStyle='rgba(255,255,255,.16)';g.fillRect(0,gy,Wd,2);g.fillRect(Wd*.47,gy-SC*2.43,3,SC*2.43);
    for(let i=st.L.length-1;i>=0;i--){const p=st.L[i],o=p.o;p.t+=dt;if(p.t<0)continue;const life=o.life||.4,q=p.t/life;if(q>=1){st.L.splice(i,1);continue;}
      p.vv-=(o.g||0)*dt;if(o.drag){const d=Math.exp(-o.drag*dt);p.vu*=d;p.vv*=d;}p.u+=p.vu*dt;p.v+=p.vv*dt;p.rot+=(o.spin||0)*dt;
      const e=1-Math.pow(1-q,3),s0=o.s0||.3,s=(s0+((o.s1??s0)-s0)*e)*SC,al=(o.a??1)*(o.fade==='in-out'?Math.sin(q*Math.PI):o.fade==='late'?(q<.5?1:1-(q-.5)*2):1-q);
      g.save();g.globalAlpha=Math.max(0,Math.min(1,al));g.globalCompositeOperation=/glow|flame|bolt/.test(o.tex)?'lighter':'source-over';
      if(o.flat){g.translate((p.x+(o.gx||0))*SC,gy+3);g.scale(1,.3);g.rotate(-p.rot);}else{g.translate((p.x+(o.gx||0)+p.u)*SC,gy-(p.y+p.v)*SC+(o.gz||0)*SC*.3);g.rotate(-p.rot);}
      g.drawImage(tint(o.tex,o.col||W),-s/2,-s/2,s,s);g.restore();}
    if(st.T<T1){g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#fff';g.beginPath();g.arc(bx*SC,gy-by*SC,SC*.11,0,TAU);g.fill();}}
  requestAnimationFrame(pvTick);}

export function init_view_fx_custom(){_r=new TH.Vector3();_u=new TH.Vector3();
  const C=(n,f)=>_ctex(n,(g,m)=>{g.lineCap='round';g.lineJoin='round';g.fillStyle=g.strokeStyle='#fff';f(g,m);});
  Object.assign(FXT,{
    // 新月形刀光：亮的那一側在右
    slash:C(256,(g,n)=>{g.shadowColor='#fff';g.shadowBlur=10;g.beginPath();g.arc(n*.5,n*.5,n*.44,-1.25,1.25);g.arc(n*.26,n*.5,n*.52,.93,-.93,true);g.closePath();g.fill();}),
    // 細長的菱形碎片：尖端朝右
    shard:C(128,(g,n)=>{const l=g.createLinearGradient(0,0,n,0);l.addColorStop(0,'rgba(255,255,255,.15)');l.addColorStop(.7,'rgba(255,255,255,1)');l.addColorStop(1,'rgba(255,255,255,.9)');g.fillStyle=l;g.beginPath();g.moveTo(n*.06,n*.5);g.lineTo(n*.6,n*.41);g.lineTo(n*.97,n*.5);g.lineTo(n*.6,n*.59);g.closePath();g.fill();}),
    // 一條橫線：兩頭尖
    line:C(256,(g,n)=>{const l=g.createLinearGradient(0,0,n,0);l.addColorStop(0,'rgba(255,255,255,0)');l.addColorStop(.5,'rgba(255,255,255,1)');l.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=l;g.shadowColor='#fff';g.shadowBlur=6;g.beginPath();g.moveTo(0,n*.5);g.lineTo(n*.5,n*.5-3);g.lineTo(n,n*.5);g.lineTo(n*.5,n*.5+3);g.fill();}),
    // 閃電：從中心往右
    bolt:C(256,(g,n)=>{g.shadowColor='#fff';g.shadowBlur=12;const seg=(x0,y0,x1,w,d)=>{g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);const st=7;for(let i=1;i<=st;i++){const x=x0+(x1-x0)*i/st,y=y0+(i===st?d*n*.1:(Math.random()-.5)*n*.16+d*n*.1*i/st);g.lineTo(x,y);}g.stroke();};
      seg(n*.5,n*.5,n*.98,6,0);seg(n*.68,n*.5,n*.92,3,1.6);seg(n*.6,n*.5,n*.85,2.5,-1.8);}),
    // 旋風：兩段越來越細的弧
    swirl:C(256,(g,n)=>{g.shadowColor='#fff';g.shadowBlur=8;for(let j=0;j<2;j++)for(let i=0;i<40;i++){const a=j*Math.PI+i/40*4.2,r=n*(.16+.26*i/40);g.lineWidth=1+7*(1-i/40);g.globalAlpha=.25+.75*(1-i/40);g.beginPath();g.arc(n*.5,n*.5,r,a,a+.14);g.stroke();}}),
    // 星陣：兩圈、刻度、兩個疊起來的方形、四顆小圓
    sigil:C(256,(g,n)=>{g.translate(n/2,n/2);g.shadowColor='#fff';g.shadowBlur=6;g.lineWidth=4;g.beginPath();g.arc(0,0,n*.46,0,TAU);g.stroke();g.lineWidth=2;g.beginPath();g.arc(0,0,n*.4,0,TAU);g.stroke();g.beginPath();g.arc(0,0,n*.2,0,TAU);g.stroke();
      for(let i=0;i<36;i++){const a=i/36*TAU,r0=n*(i%3?.42:.4);g.beginPath();g.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);g.lineTo(Math.cos(a)*n*.46,Math.sin(a)*n*.46);g.stroke();}
      g.lineWidth=3;for(let j=0;j<2;j++){g.beginPath();for(let i=0;i<=4;i++){const a=j*.785+i/4*TAU;g[i?'lineTo':'moveTo'](Math.cos(a)*n*.4,Math.sin(a)*n*.4);}g.stroke();}
      for(let i=0;i<4;i++){const a=i/4*TAU+.39;g.beginPath();g.arc(Math.cos(a)*n*.3,Math.sin(a)*n*.3,n*.035,0,TAU);g.fill();}}),
    // 四角星光
    spark4:C(128,(g,n)=>{g.translate(n/2,n/2);g.shadowColor='#fff';g.shadowBlur=8;for(let i=0;i<2;i++){g.rotate(i*Math.PI/2);g.beginPath();g.moveTo(-n*.48,0);g.quadraticCurveTo(0,-n*.035,n*.48,0);g.quadraticCurveTo(0,n*.035,-n*.48,0);g.fill();}g.beginPath();g.arc(0,0,n*.07,0,TAU);g.fill();}),
    // 方框
    sq:C(128,(g,n)=>{g.shadowColor='#fff';g.shadowBlur=6;g.lineWidth=5;g.strokeRect(n*.14,n*.14,n*.72,n*.72);g.globalAlpha=.12;g.fillRect(n*.14,n*.14,n*.72,n*.72);}),
    // 小方塊
    px:C(32,(g,n)=>{g.fillRect(n*.15,n*.15,n*.7,n*.7);}),
    // 火舌：尖端朝上
    flame:C(128,(g,n)=>{const r=g.createRadialGradient(n*.5,n*.68,0,n*.5,n*.6,n*.42);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.5,'rgba(255,255,255,.7)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.beginPath();g.moveTo(n*.5,n*.04);g.bezierCurveTo(n*.62,n*.35,n*.84,n*.5,n*.76,n*.74);g.bezierCurveTo(n*.7,n*.94,n*.3,n*.94,n*.24,n*.74);g.bezierCurveTo(n*.16,n*.5,n*.42,n*.36,n*.5,n*.04);g.fill();}),
    // 六角冰花
    hex:C(256,(g,n)=>{g.translate(n/2,n/2);g.shadowColor='#fff';g.shadowBlur=6;for(let i=0;i<6;i++){g.save();g.rotate(i/6*TAU);g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.lineTo(n*.46,0);g.stroke();g.lineWidth=3;for(const d of[.2,.32]){g.beginPath();g.moveTo(n*d,0);g.lineTo(n*(d+.09),-n*.07);g.moveTo(n*d,0);g.lineTo(n*(d+.09),n*.07);g.stroke();}g.restore();}
      g.lineWidth=3;g.beginPath();for(let i=0;i<=6;i++){const a=i/6*TAU;g[i?'lineTo':'moveTo'](Math.cos(a)*n*.14,Math.sin(a)*n*.14);}g.stroke();})});
  // 扣球擊中（跳飄發球也走這裡）
  {const _h=HOOKS.hitFx;HOOKS.hitFx=function(p,act,q){const f=p&&p.fx;if(act!=='spike'||!f||!f.spk||(S.gfx<1&&!p.human))return _h.apply(this,arguments);
    try{const b=WORLD.ball;play(fxSpec('spk',f.spk,f.c1,f.c2,f.amt*[0,.8,1.35][(hitPower(p,spikeTier(q)),FX2.tier)],vr),b.x,b.y,b.z);if(p.human&&FX2.tier===2){FX2.imp=.3;FX2.ca=.45;FX2.lines=.2;FX2.lineCol=f.c2;}}catch(e){return _h.apply(this,arguments);}};}
  // 落地：扣球直接落地才用個人的
  {const _l=HOOKS.landFx;HOOKS.landFx=function(x,z,v,heavy){const b=WORLD.ball,f=heavy&&b&&b.atk&&b.attacker&&b.attacker.fx;if(!f||!f.land||S.gfx<1)return _l.apply(this,arguments);
    try{play(fxSpec('land',f.land,f.c1,f.c2,f.amt,vr),x,.05,z);}catch(e){return _l.apply(this,arguments);}};}
  {const _f=HOOKS.fx2Frame;HOOKS.fx2Frame=function(dt){_f.apply(this,arguments);try{frame(dt);}catch(e){}};}
}
