// 打擊、接球、攔網、落地特效
import { gameOver } from '../../sim/rules/rally.js';
import { COL } from '../../data/court.js';
import { lerp } from '../../core/math.js';
import { PRES } from '../../sim/pres.js';
import { clamp } from '../../core/math.js';
import { S } from '../../model/settings.js';
import { HOOKS } from '../../sim/hooks.js';
import { WORLD } from '../../sim/world.js';
import { ballMesh } from '../ball.js';
import { hctx } from '../hudCanvas.js';
import { netHit } from '../netMesh.js';
import { FX } from '../post.js';
import { TH, cam, scene } from '../renderer.js';
export let FXT;

// 都是「看鏡頭的面片」：光爆（星芒）、衝擊環、火花、灰塵；地上會留衝擊裂痕。另外有球的殘影、畫面集中線、閃光＋色差
// 2026-12-26：形狀（環、刀光、碎片、星芒）改成一般混色的實心色塊。以前全部用加亮混色，疊在亮的木頭地板上顏色會不見，只剩一團灰白；現在只有光暈（glow）、火、閃電還是加亮
// 特效用自己的亂數：不動到比賽的亂數順序，畫面怎麼改都不影響比賽結果
let fxSeed=8642;const fxRnd=()=>{fxSeed=(fxSeed*1664525+1013904223)>>>0;return fxSeed/4294967296;};
const ADDT={glow:1,flame:1,bolt:1};
export const FX2={sweep:0,sweepCol:'#fff',sweepBig:false,live:[],ghosts:[],lines:0,lineCol:'#ffffff',imp:0,ca:0,dustT:0};
export function _ctex(n,fn){const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);const t=new TH.CanvasTexture(c);return t;}
// 全部面片併成兩個網格畫（地上的看深度、空中的不看），一整場擊球演出只要 2 次繪圖；以前一片一個網格，一次重扣要 60 次以上
//   貼圖拼成一張大圖；加亮和一般混色放在同一次畫：顏色先乘透明度，加亮的那幾片讓「蓋住底色」的量＝0
export const FXQ=420;export let fxAir,fxGnd;const FXUV={};let _fxR,_fxU,_fxC;
function fxBatch(){if(fxAir)return;const K=Object.keys(FXT),N=5,C=256,cv=document.createElement('canvas');cv.width=N*C;cv.height=Math.ceil(K.length/N)*C;const g=cv.getContext('2d');
  K.forEach((k,i)=>{const x=(i%N)*C,y=(i/N|0)*C;g.drawImage(FXT[k].image,x+4,y+4,C-8,C-8);FXUV[k]=[(x+4)/cv.width,1-(y+C-4)/cv.height,(x+C-4)/cv.width,1-(y+4)/cv.height];});
  const map=new TH.CanvasTexture(cv);map.premultiplyAlpha=true;map.anisotropy=4;_fxR=new TH.Vector3();_fxU=new TH.Vector3();_fxC=new TH.Color();
  const mk=(depth,order)=>{const geo=new TH.BufferGeometry(),A=(n,s)=>{const a=new TH.BufferAttribute(new Float32Array(FXQ*4*s),s);a.setUsage(TH.DynamicDrawUsage);geo.setAttribute(n,a);};A('position',3);A('uv',2);A('col',4);A('cov',1);
    const I=new Uint16Array(FXQ*6);for(let i=0;i<FXQ;i++)I.set([0,1,2,0,2,3].map(v=>v+i*4),i*6);geo.setIndex(new TH.BufferAttribute(I,1));geo.setDrawRange(0,0);
    const m=new TH.Mesh(geo,new TH.ShaderMaterial({uniforms:{map:{value:map}},vertexShader:'attribute vec4 col;attribute float cov;varying vec2 vU;varying vec4 vC;varying float vK;void main(){vU=uv;vC=col;vK=cov;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D map;varying vec2 vU;varying vec4 vC;varying float vK;void main(){vec4 t=texture2D(map,vU);gl_FragColor=vec4(t.rgb*vC.rgb*vC.a,t.a*vC.a*vK);}',
      transparent:true,depthWrite:false,depthTest:depth,side:TH.DoubleSide,blending:TH.CustomBlending,blendSrc:TH.OneFactor,blendDst:TH.OneMinusSrcAlphaFactor}));m.frustumCulled=false;m.renderOrder=order;m.userData.n=0;scene.add(m);return m;};
  fxGnd=mk(true,1);fxAir=mk(false,5);}
// 不留在場上、不疊在一起（2026-12-26 使用者：光圈、煙、閃光留太久又疊著，擋住球和人）：閃光 0.25 秒內、光圈 0.4 秒內收掉，其他碎片煙塵 0.4 秒；場上同時最多 2 個圈，第 3 個出來就收掉最舊的
//   貼在人身上的技能光（depth）、大招腳下的星陣（sigil）是持續型的，不受這個限制
export const FXLIM={glow:.25,star:.25,spark4:.3,ring:.4,crack:2.6,other:.4,rings:2};
export function fxSpawn(o){if(FX2.live.length>=FXQ-10)FX2.live.shift();
  if(!o.depth&&o.tex!=='sigil')o.life=Math.min(o.life||.4,FXLIM[o.tex]||FXLIM.other);if(o.tex==='ring'){let n=0;for(let i=FX2.live.length-1;i>=0;i--)if(FX2.live[i].tex==='ring'&&++n>=FXLIM.rings)FX2.live.splice(i,1);}
  const add=o.add??!!ADDT[o.tex],c=_fxCol(o.col||'#fff');
  const q={tex:o.tex,x:o.x,y:o.y,z:o.z,r:c[0],g0:c[1],b:c[2],t:0,life:o.life||.4,s0:o.s0||.3,s1:o.s1??(o.s0||.3),a0:(o.a??1)*(add?.7:1),add,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,g:o.g||0,rot:o.rot||0,spin:o.spin||0,flat:!!o.flat,gnd:!!(o.flat||o.depth),fade:o.fade||'out',drag:o.drag||0};
  FX2.live.push(q);return q;}
const FXCC=new Map();function _fxCol(s){let c=FXCC.get(s);if(!c){const k=new TH.Color(s);c=[k.r,k.g,k.b];FXCC.set(s,c);}return c;}
export function fx2Frame$fn(dt){fxBatch();_fxR.set(1,0,0).applyQuaternion(cam.quaternion);_fxU.set(0,1,0).applyQuaternion(cam.quaternion);let nA=0,nG=0;const L=FX2.live;let w=0;
  for(let i=0;i<L.length;i++){const u=L[i];u.t+=dt;const k=u.t/u.life;if(k>=1)continue;L[w++]=u;
    u.vy-=u.g*dt;if(u.drag){const d=Math.exp(-u.drag*dt);u.vx*=d;u.vy*=d;u.vz*=d;}u.x+=u.vx*dt;u.y+=u.vy*dt;u.z+=u.vz*dt;u.rot+=u.spin*dt;
    const h=(u.s0+(u.s1-u.s0)*(1-Math.pow(1-k,3)))/2,al=u.a0*(u.fade==='in-out'?Math.sin(k*Math.PI):u.fade==='late'?(k<.5?1:1-(k-.5)*2):1-k*k),cs0=Math.cos(u.rot)*h,sn=Math.sin(u.rot)*h;
    let ax,ay,az,bx,by,bz;if(u.flat){ax=cs0;ay=0;az=-sn;bx=-sn;by=0;bz=-cs0;}else{ax=_fxR.x*cs0+_fxU.x*sn;ay=_fxR.y*cs0+_fxU.y*sn;az=_fxR.z*cs0+_fxU.z*sn;bx=_fxU.x*cs0-_fxR.x*sn;by=_fxU.y*cs0-_fxR.y*sn;bz=_fxU.z*cs0-_fxR.z*sn;}
    const G=(u.gnd?fxGnd:fxAir).geometry.attributes,n=u.gnd?nG++:nA++,P=G.position.array,U=G.uv.array,C=G.col.array,K=G.cov.array,q=FXUV[u.tex]||FXUV.dot;
    for(let j=0;j<4;j++){const sx=j===0||j===3?-1:1,sy=j<2?-1:1,v=n*4+j;P[v*3]=u.x+ax*sx+bx*sy;P[v*3+1]=u.y+ay*sx+by*sy;P[v*3+2]=u.z+az*sx+bz*sy;U[v*2]=sx<0?q[0]:q[2];U[v*2+1]=sy<0?q[1]:q[3];C[v*4]=u.r;C[v*4+1]=u.g0;C[v*4+2]=u.b;C[v*4+3]=al;K[v]=u.add?0:1;}}
  L.length=w;for(const[m,n]of[[fxGnd,nG],[fxAir,nA]]){m.geometry.setDrawRange(0,n*6);if(n)for(const k in m.geometry.attributes){const a=m.geometry.attributes[k];a.updateRange.offset=0;a.updateRange.count=n*4*a.itemSize;a.needsUpdate=true;}}
  // 球的殘影：扣球、跳發這種重球，球後面留下 3 顆漸淡的影子
  const fast=WORLD.ball&&WORLD.state==='play'&&(WORLD.ball.atk||WORLD.ball.serve&&WORLD.ball.drive)&&Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz)>11&&WORLD.ball.trail.length>8&&S.gfx>=1;
  if(!FX2.ghosts.length&&typeof ballMesh!=='undefined'){for(let i=0;i<3;i++){const g=new TH.Mesh(ballMesh.geometry,new TH.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,map:ballMesh.material.map||null}));g.visible=false;scene.add(g);FX2.ghosts.push(g);}}
  FX2.ghosts.forEach((g,i)=>{g.visible=!!fast;if(!fast)return;const TR=WORLD.ball.trail,q=Math.max(1,TR.length-3-i*2),tp=TR[q],t0=TR[q-1],al=PRES.ALPHA;g.position.set(lerp(t0.x,tp.x,al),lerp(t0.y,tp.y,al),lerp(t0.z,tp.z,al));g.scale.setScalar(ballMesh.scale.x*(1-.08*i));g.quaternion.copy(ballMesh.quaternion);g.material.opacity=.3-.08*i;});
  // 飛撲滑地：腳下揚起灰塵
  FX2.dustT-=dt;if(FX2.dustT<=0&&S.gfx>=1){FX2.dustT=.05;for(const p of WORLD.players)if(p.dive>0&&p.y<=.05&&Math.hypot(p.vx,p.vz)>1.5)fxSpawn({tex:'puff',add:false,col:'#fbf3e6',x:p.x+(fxRnd()-.5)*.3,y:.15,z:p.z+(fxRnd()-.5)*.3,s0:.14,s1:.5,life:.42,a:.7,vy:.4,rot:fxRnd()*6});}
  // 畫面閃光、色差慢慢退
  FX2.imp=Math.max(0,FX2.imp-dt*6);FX2.ca=Math.max(0,FX2.ca-dt*4);FX2.lines=Math.max(0,FX2.lines-dt);FX2.sweep=Math.max(0,FX2.sweep-dt);
  if(FX&&FX.grade){FX.grade.uniforms.imp.value=FX2.imp;FX.grade.uniforms.ca.value=FX2.ca;}}
export function fxSparks(x,y,z,col,n,sp,up=1){for(let i=0;i<n;i++){const a=fxRnd()*Math.PI*2,e=fxRnd()*1.2-.2,s=sp*(.4+fxRnd()*.8);
  fxSpawn({tex:'dot',col,x,y,z,vx:Math.cos(a)*Math.cos(e)*s,vy:Math.sin(e)*s*up+1,vz:Math.sin(a)*Math.cos(e)*s,g:9,drag:2.2,s0:.075+fxRnd()*.05,s1:.015,life:.3+fxRnd()*.25});}}
export function fxImpact(x,y,z,col,big){
  fxSpawn({tex:'star',col,x,y,z,s0:.4*big,s1:1.5*big,life:.18+.06*big,a:.9,rot:fxRnd()*6,spin:3,depth:false});
  fxSpawn({tex:'glow',col:'#fff6dc',x,y,z,s0:.6*big,s1:.15,life:.1,a:.75});
  fxSpawn({tex:'ring',col,x,y,z,s0:.2,s1:2.2*big,life:.3,a:.9});
  if(big>1.2)fxSpawn({tex:'ring',col:'#ffffff',x,y,z,s0:.1,s1:3.4*big,life:.42,a:.5});}
// p：誰打的；act：pass/set/spike/tip/over；q：好壞 0–1；k：接球型態（bump/dig/over/air）；v：來球速度
export function hitFx$fn(p,act,q,k,v,wasAtk){const x=WORLD.ball.x,y=WORLD.ball.y,z=WORLD.ball.z,perfect=q>.82,me=p.human;
  if(act==='spike'&&FX2.spikeFx&&FX2.spikeFx(p,q)){}   // 新的擊球演出（view/fx/impact.js）；沒掛上時用下面舊的
  else if(act==='spike'){const col=perfect?'#ffd23f':'#ffffff',big=perfect?1.6:1.15;fxImpact(x,y,z,col,big);fxSparks(x,y,z,perfect?'#ffcf4a':'#ffffff',perfect?22:12,6);
    if(me){FX2.imp=perfect?1:.6;FX2.ca=perfect?1:.55;FX2.lines=perfect?.45:.3;FX2.lineCol=perfect?'#fff2b0':'#ffffff';}else if(perfect){FX2.ca=.35;}}
  else if(act==='tip'||act==='over'){if(FX2.tipFx)FX2.tipFx(p);}
  else if(FX2.touchFx){const hard=wasAtk&&v>14,low=k==='dig'||p.dive>0;FX2.touchFx(p,act==='set'?'set':act,q,k,hard);   // 接球、托球、飛撲：顏色照動作固定（view/fx/impact.js 的 ACTC）
    if(low){fxSpawn({tex:'ring',flat:true,col:'#ffffff',x:p.x,y:.03,z:p.z,s0:.4,s1:1.9,life:.34,a:.6});for(let i=0;i<3;i++)fxSpawn({tex:'puff',col:'#fbf6ec',x:p.x+(fxRnd()-.5)*.5,y:.12,z:p.z+(fxRnd()-.5)*.5,vy:.4,vx:(fxRnd()-.5)*2,vz:(fxRnd()-.5)*2,drag:3,s0:.12,s1:.42,life:.34,a:.65,rot:fxRnd()*6});}}}
// 攔網的人是哪一隊（扣球的另一隊）的顏色
export function blkCol(){const b=WORLD.ball,a=b&&b.attacker;return COL[a?1-a.team:b&&b.lastTeam!=null?b.lastTeam:0].ui;}
export function blockFx$fn(x,y,z,kind){if(FX2.blockFx)FX2.blockFx(x,y,z,kind);const strong=kind==='stuff'||kind==='tool',col=blkCol();if(!strong||!FX2.blockFx){fxSpawn({tex:'ring',col,x,y,z,s0:.2,s1:1.7,life:.26,a:.9});fxSparks(x,y,z,col,7,4);}   // 攔死、打手出界的演出在 view/fx/impact.js，這裡不再疊一層
  if(typeof netHit==='function')netHit(z,y-.3,(WORLD.ball.vx>0?1:-1)*4);}
// 落地：重球打到地板＝地面衝擊環、灰塵、裂痕；輕球只有一點粉塵
export function landFx$fn(x,z,v,heavy){if(FX2.landFx)FX2.landFx(x,z,v,heavy);const big=heavy?clamp(v/18,1,1.8):.7;
  if(!heavy||!FX2.landFx)fxSpawn({tex:'ring',flat:true,col:'#ffffff',x,y:.03,z,s0:.3,s1:1.6*big,life:.35,a:.6});
  if(heavy)fxSpawn({tex:'crack',flat:true,add:false,col:'#ffffff',x,y:.02,z,s0:1.1*big,s1:1.25*big,life:2.6,a:.55,fade:'late'});   // 重球：環、光條、碎片在 view/fx/impact.js 的 landSpec
  for(let i=0;i<(heavy?7:4);i++){const a=fxRnd()*Math.PI*2,s=(heavy?2.6:1.2)*(.5+fxRnd());fxSpawn({tex:'puff',add:false,col:'#fbf3e6',x,y:.12,z,vx:Math.cos(a)*s,vy:.3+fxRnd()*.6,vz:Math.sin(a)*s,drag:2.5,s0:.16,s1:.6+fxRnd()*.3,life:.5+fxRnd()*.25,a:.75,rot:fxRnd()*6});}}
// 畫面集中線（漫畫的速度線）：扣到球的瞬間，從畫面外圍往中心射
// 得分的轉場：得分那一隊的顏色從畫面左右兩側斜斜掃過去，中間不蓋（看得到球落在哪裡）；結束整場的那一球最外面多一條細的金色
function fxSweep(g,cw,ch){if(!(FX2.sweep>0))return;const T=FX2.sweepBig?.9:.55,k=1-FX2.sweep/T,e=k<.28?1-Math.pow(1-k/.28,3):1-Math.pow((k-.28)/.72,2.2),w=Math.min(cw*.018,22)*(FX2.sweepBig?1.1:1)*Math.max(0,e),sl=ch*.05;
  g.save();for(const d of[0,1]){g.save();if(d){g.translate(cw,ch);g.rotate(Math.PI);}for(const[c,m,a]of[[FX2.sweepCol,1,.88],['#ffffff',.62,.95],[FX2.sweepBig?'#ffd23f':FX2.sweepCol,FX2.sweepBig?.22:.5,1]]){const x=w*m;g.globalAlpha=a;g.fillStyle=c;g.beginPath();g.moveTo(0,0);g.lineTo(x+sl*(w>4?m*.35:0),0);g.lineTo(Math.max(0,x-sl*m*.45),ch);g.lineTo(0,ch);g.fill();}g.restore();}g.restore();}
let _fxV;
function fxLandPin(g,cw,ch){const L=WORLD.lastLand;if(WORLD.state!=='point'||!L||WORLD.stT>1.4||gameOver())return;_fxV=_fxV||new TH.Vector3();_fxV.set(L.x,.1,L.z).project(cam);const bh=_fxV.z>1;let x=_fxV.x,y=_fxV.y;if(bh){x=-x;y=-Math.max(.6,Math.abs(y));}if(!bh&&Math.abs(x)<.97&&Math.abs(y)<.97)return;
  const m=Math.max(Math.abs(x)/.93,Math.abs(y)/.8,1e-3),px=(x/m+1)/2*cw;let py=(1-y/m)/2*ch;if(px>cw*.72&&py>ch*.72)py=ch*.72;   /* 不蓋到右下角的動作列 */
  const r=Math.max(13,cw*.014),t=WORLD.stT;g.save();g.globalAlpha=Math.min(1,(1.4-t)*3);g.translate(px,py);g.rotate(Math.atan2(py-ch/2,px-cw/2));g.scale(1+.12*Math.sin(t*14),1+.12*Math.sin(t*14));
  g.fillStyle=FX2.sweepCol;g.strokeStyle='#fff';g.lineWidth=r*.18;g.lineJoin='round';g.beginPath();g.moveTo(r*1.5,0);g.lineTo(r*.3,-r*.95);g.arc(0,0,r,-1.25,1.25,true);g.closePath();g.fill();g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(0,0,r*.45,0,7);g.fill();g.restore();}
export function fxHud(g,cw,ch){fxSweep(g,cw,ch);fxLandPin(g,cw,ch);if(FX2.lines<=0)return;const a=Math.min(1,FX2.lines/.2),cx=cw/2,cy=ch/2,R=Math.hypot(cw,ch)/2;g.save();g.globalAlpha=.42*a;g.fillStyle=FX2.lineCol;
  for(let i=0;i<70;i++){const t=(i/70)*Math.PI*2+Math.sin(i*12.9898)*.05,r0=R*(.55+.2*((i*7)%5)/5),w=.006+.006*((i*3)%4)/4;
    g.beginPath();g.moveTo(cx+Math.cos(t-w)*R*1.1,cy+Math.sin(t-w)*R*1.1);g.lineTo(cx+Math.cos(t)*r0,cy+Math.sin(t)*r0);g.lineTo(cx+Math.cos(t+w)*R*1.1,cy+Math.sin(t+w)*R*1.1);g.fill();}g.restore();}

export function init_view_fx_particles(){
FXT={
  glow:_ctex(128,(g,n)=>{const r=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,n,n);}),
  dot:_ctex(64,(g,n)=>{g.fillStyle='#fff';g.beginPath();g.arc(n/2,n/2,n*.44,0,7);g.fill();}),
  ring:_ctex(256,(g,n)=>{g.strokeStyle='#fff';g.lineWidth=13;g.beginPath();g.arc(n/2,n/2,n/2-12,0,7);g.stroke();g.globalAlpha=.55;g.lineWidth=3;g.beginPath();g.arc(n/2,n/2,n/2-30,0,7);g.stroke();}),
  star:_ctex(256,(g,n)=>{g.translate(n/2,n/2);g.fillStyle='#fff';const P=12;g.beginPath();for(let i=0;i<P*2;i++){const a=i/P*Math.PI,r=i%2?n*.13:n*(i%6===0?.49:i%4===0?.36:.29);g[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.fill();}),
  puff:_ctex(128,(g,n)=>{g.fillStyle='#fff';for(const[x,y,r]of[[.5,.5,.27],[.3,.56,.19],[.7,.56,.2],[.42,.33,.17],[.62,.36,.18],[.5,.7,.17]]){g.beginPath();g.arc(n*x,n*y,n*r,0,7);g.fill();}}),
  crack:_ctex(256,(g,n)=>{g.translate(n/2,n/2);g.strokeStyle='rgba(40,20,10,.9)';g.lineCap='round';
    for(let i=0;i<11;i++){let a=i/11*Math.PI*2+Math.random()*.4,x=0,y=0,L=n*(.22+Math.random()*.24);g.lineWidth=4;g.beginPath();g.moveTo(Math.cos(a)*n*.05,Math.sin(a)*n*.05);
      for(let s=0;s<5;s++){a+=(Math.random()-.5)*.5;x=Math.cos(a)*L*(s+1)/5;y=Math.sin(a)*L*(s+1)/5;g.lineTo(x,y);g.lineWidth=Math.max(1,4-s*.7);}g.stroke();}
    const r=g.createRadialGradient(0,0,0,0,0,n*.16);r.addColorStop(0,'rgba(30,15,8,.55)');r.addColorStop(1,'rgba(30,15,8,0)');g.fillStyle=r;g.fillRect(-n/2,-n/2,n,n);})};
{const _dh=HOOKS.drawHUD;HOOKS.drawHUD=function(){_dh.apply(this,arguments);try{const cw=innerWidth,ch=innerHeight;fxHud(hctx,cw,ch);}catch(e){}};}
// 保護：特效出任何錯都不能影響比賽本身
{const W=f=>function(){try{return f.apply(this,arguments);}catch(e){if(!W.n){W.n=1;console.warn('特效錯誤',e);}}};HOOKS.hitFx=W(HOOKS.hitFx);HOOKS.blockFx=W(HOOKS.blockFx);HOOKS.landFx=W(HOOKS.landFx);}
// 舊的方塊粒子（白色小方塊，接球時會放大成一塊塊白色方塊，看起來像破圖）改成柔和的光點和粉塵
{
  HOOKS.cloud=function(x,y,z){if(S.gfx<1)fxSpawn({tex:'puff',col:'#fbf6ec',x,y,z,vy:.4,s0:.1,s1:.42,life:.34,a:.6,rot:fxRnd()*6});};   // 低畫質也用同一套（全部併成 2 次繪製，不貴），只是片數少   // 接球的粉塵已由 hitFx 處理
  HOOKS.burst=function(x,y,z,c,n=10,s=3){try{if((c==='#7af0c0'||c==='#ff8a2a')&&Math.abs(x)<.6)c=blkCol();/* 攔網：顏色統一成攔網那一隊 */fxSparks(x,y+.05,z,c,Math.min(S.gfx<1?5:9,Math.ceil(n*(S.gfx<1?.25:.45))),s*.9);}catch(e){}};}

}
