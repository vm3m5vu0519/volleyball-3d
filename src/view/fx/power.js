// 超能力排球（暫時版）的特效：火球、瞬間移動的殘影、冰牆、分身球、場地事件。只讀 WORLD.pw（sim/modes/power.js 寫的事件和狀態），不改比賽；別的模式 WORLD.pw 是 null，這裡什麼都不做
//   接法：包住 HOOKS.fx2Frame，每一畫格在原本的特效之後、真的畫出來之前跑一次
import { lerp } from '../../core/math.js';
import { BR, M } from '../../data/court.js';
import { BALLV } from '../size.js';
import { PWC, PWR } from '../../data/powers.js';
import { doShake } from '../../sim/feedback.js';
import { HOOKS } from '../../sim/hooks.js';
import { pwFakes, pwHide } from '../../sim/modes/power.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, sd } from '../../sim/world.js';
import { ballM, ballMesh, ballOut } from '../ball.js';
import { rigs } from '../character/rig.js';
import { blob, disc, dropL, ring, ring2 } from '../markers.js';
import { TH, ctex, scene } from '../renderer.js';
import { ribbon } from '../ribbon.js';
import { trjI } from '../trajectory.js';
import { FX2, fxSpawn } from './particles.js';

// 特效自己的亂數（不能動到比賽的亂數順序）
let pvSeed=777;const pvR=()=>{pvSeed=(pvSeed*1664525+1013904223)>>>0;return pvSeed/4294967296;},pvJ=k=>(pvR()-.5)*k;
const PV3={n:0,pw:null,acc:0,ice:[],fake:[],ghosts:[],shards:[],burn:[],hot:null};
const pal=p=>rigs[WORLD.players.indexOf(p)],byId=id=>WORLD.players.find(p=>p.id===id);
const burst3=(x,y,z,cols,n,sp,o={})=>{for(let i=0;i<n;i++){const a=pvR()*6.283,e=pvR()*1.4-.3,v=sp*(.4+pvR()*.8);fxSpawn({tex:'dot',add:false,col:cols[i%cols.length],x,y,z,vx:Math.cos(a)*Math.cos(e)*v,vy:Math.sin(e)*v+1,vz:Math.sin(a)*Math.cos(e)*v,g:9,drag:1.5,s0:.12+pvR()*.12,s1:.02,life:.35+pvR()*.35,...o});}};

// ---- 火：不透明的橘紅＋亮黃芯，白天的球場也看得清楚 ----
const FIRE=['#ff3b10','#ff6a1a','#ffa21f'];
function flame3(x,y,z,s,up=1.6,depth){fxSpawn({tex:'puff',add:false,depth,col:FIRE[Math.floor(pvR()*3)],x:x+pvJ(s*.7),y:y+pvJ(s*.6),z:z+pvJ(s*.7),vx:pvJ(.8),vy:up*(.6+pvR()*.7),vz:pvJ(.8),s0:s*(.8+pvR()*.5),s1:.03,life:.26+pvR()*.2,a:.95,rot:pvR()*6});}
function core3(x,y,z,s){fxSpawn({tex:'glow',col:'#ffe27a',x,y,z,s0:s,s1:s*.4,life:.1,a:.9});}

// ---- 殘影：借同一個模型的形狀，換成半透明的單色，骨架停在現在的姿勢 ----
let ghM=null,ghS=null;
function ghostOf(p,dx,dz,life,op){const R=pal(p);if(!R)return;if(!ghM){ghM=new TH.MeshBasicMaterial({color:PWR.blink.col,transparent:true,opacity:.5,depthWrite:false});ghS=ghM.clone();ghS.skinning=true;}
  const L=[];R.g.updateMatrixWorld(true);R.g.traverseVisible(o=>{if(!o.isMesh||o===R.aura||!o.geometry||!o.material)return;const m=[].concat(o.material)[0];if(!m||m.side===TH.BackSide||m.visible===false||m.colorWrite===false||(R.zs||[]).includes(o))return;
    const mt=(o.isSkinnedMesh?ghS:ghM).clone();mt.opacity=op;let g;const mv=new TH.Matrix4().makeTranslation(dx,0,dz);
    if(o.isSkinnedMesh){g=new TH.SkinnedMesh(o.geometry,mt);const B=o.skeleton.bones.map(b=>{const c=new TH.Object3D();c.matrixAutoUpdate=false;c.matrixWorld.copy(b.matrixWorld).premultiply(mv);return c;});g.bind(new TH.Skeleton(B,o.skeleton.boneInverses),o.bindMatrix);
      g.matrixAutoUpdate=false;g.matrix.identity();}   // 骨架已經是世界座標，網格自己放在原點
    else{g=new TH.Mesh(o.geometry,mt);g.matrixAutoUpdate=false;g.matrix.copy(o.matrixWorld).premultiply(mv);}
    g.frustumCulled=false;g.renderOrder=3;scene.add(g);L.push(g);});
  PV3.ghosts.push({L,t:0,life,op});}
function ghostStep(dt){PV3.ghosts=PV3.ghosts.filter(h=>{h.t+=dt;const k=h.t/h.life;for(const g of h.L){if(k>=1){scene.remove(g);g.material.dispose();if(g.skeleton&&g.skeleton.dispose)g.skeleton.dispose();}else g.material.opacity=h.op*(1-k*k);}return k<1;});}

// ---- 冰牆：一排高高低低的冰柱，從網子中段往上長 ----
const ICEY=1.15;
function iceBuild(){const g=new TH.Group(),H=PWC.iceTop-ICEY,n=11,mt=new TH.MeshPhongMaterial({color:'#5ccbff',emissive:'#0f7fd0',emissiveIntensity:.55,specular:new TH.Color('#ffffff'),shininess:110,flatShading:true,transparent:true,opacity:.84,depthWrite:false,side:TH.DoubleSide}),le=new TH.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:.95});
  for(let i=0;i<n;i++){const r=.23+pvR()*.08,h=H*(.9+pvR()*.12)*(i===0||i===n-1?.82:1),tip=.32+pvR()*.25,pts=[new TH.Vector2(r*.8,0),new TH.Vector2(r,h*.35),new TH.Vector2(r*.86,h-tip),new TH.Vector2(.01,h+.06)],ge=new TH.LatheGeometry(pts,5),m=new TH.Mesh(ge,mt);
    m.position.set(pvJ(.07),0,-PWC.iceW+.18+i*(2*PWC.iceW-.36)/(n-1));m.rotation.y=pvR()*3;m.rotation.x=pvJ(.1);m.scale.x=.8;m.renderOrder=2;m.add(new TH.LineSegments(new TH.EdgesGeometry(ge,30),le));g.add(m);}
  // 裂痕：重扣打過一次才看得到
  const tx=ctex(512,256,(c,w,h)=>{c.clearRect(0,0,w,h);const go=(x,y,a,l,d)=>{const q=[[x,y]];for(let i=0;i<l;i++){a+=(pvR()-.5)*.9;x+=Math.cos(a)*20;y+=Math.sin(a)*20;q.push([x,y]);if(d&&pvR()<.4)go(x,y,a+(pvR()<.5?1:-1)*.8,l*.5,d-1);}for(const [cc,lw] of [['rgba(16,70,120,.9)',7*(d+1)/2],['#ffffff',3*(d+1)/2]]){c.strokeStyle=cc;c.lineWidth=lw;c.lineCap='round';c.beginPath();q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();}};
    for(let i=0;i<9;i++)go(w/2,h*.4,i/9*6.283+pvR()*.4,9,2);});
  const ck=new TH.Mesh(new TH.PlaneGeometry(2*PWC.iceW,H),new TH.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,side:TH.DoubleSide}));ck.rotation.y=Math.PI/2;ck.position.set(0,H/2,0);ck.renderOrder=4;g.add(ck);g.visible=false;scene.add(g);return{g,ck,mt,le,h:0};}
let shI=null;const SHN=72,shO={m:null,q:null,p:null,s:null,e:null};
function shardBuild(){shI=new TH.InstancedMesh(new TH.TetrahedronGeometry(.16),new TH.MeshPhongMaterial({color:'#bfeaff',emissive:'#4aa8dc',emissiveIntensity:.4,flatShading:true,transparent:true,opacity:.9,shininess:100}),SHN);shI.count=0;shI.frustumCulled=false;scene.add(shI);shO.m=new TH.Matrix4();shO.q=new TH.Quaternion();shO.p=new TH.Vector3();shO.s=new TH.Vector3();shO.e=new TH.Euler();}
function shardAdd(x,y,z,n,sp,dir){for(let i=0;i<n;i++){if(PV3.shards.length>=SHN)PV3.shards.shift();PV3.shards.push({x,y:y+pvJ(1.8),z:z+pvJ(3.4*Math.min(1,n/20)),vx:dir*sp*(.3+pvR()),vy:1+pvR()*3.5,vz:pvJ(4),r:pvR()*6,w:pvJ(16),s:.6+pvR()*1.5,t:0});}}
function shardStep(dt){if(!PV3.shards.length&&!(shI&&shI.count))return;if(!shI)shardBuild();PV3.shards=PV3.shards.filter(s=>{s.t+=dt;s.vy-=9.8*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.r+=s.w*dt;if(s.y<.06){s.y=.06;s.vy*=-.3;s.vx*=.6;s.vz*=.6;s.w*=.5;}return s.t<1.4;});
  PV3.shards.forEach((s,i)=>{shO.e.set(s.r,s.r*.7,0);shO.q.setFromEuler(shO.e);shO.p.set(s.x,s.y,s.z);shO.s.setScalar(s.s*Math.min(1,(1.4-s.t)*3));shO.m.compose(shO.p,shO.q,shO.s);shI.setMatrixAt(i,shO.m);});shI.count=PV3.shards.length;shI.instanceMatrix.needsUpdate=true;}
function iceStep(dt){for(const t of [0,1]){const c=WORLD.pw&&WORLD.pw.ice[t],G=PV3.ice[t]||(PV3.ice[t]=iceBuild());const want=c?c.h:0;G.h+=(want-G.h)*Math.min(1,dt*18);if(G.h<.02&&!c){G.g.visible=false;continue;}
    G.g.visible=true;if(c){G.g.position.set(sd(t)*.3,ICEY,c.z);G.ck.visible=c.hp<PWC.iceHp;}const left=c?c.until-WORLD.time:0;G.g.scale.y=Math.max(.02,G.h);G.mt.opacity=(t===WORLD.ME?.42:.6)*Math.min(1,.15+G.h);G.le.opacity=.95*Math.min(1,G.h*1.2)*(left<1?.45+.55*Math.abs(Math.sin(left*9)):1);
    if(c&&c.up&&pvR()<dt*16)fxSpawn({tex:'puff',add:false,depth:true,col:'#e9f8ff',x:sd(t)*.45,y:ICEY+pvR()*2.2,z:c.z+pvJ(3.6),vy:-.5,s0:.1,s1:.4,life:.7,a:.55,rot:pvR()*6});}}

// ---- 事件：一件一次的演出 ----
const EV3={
  arm(e){const p=byId(e.p);if(!p)return;const c=PWR[p.pw].col;fxSpawn({tex:'ring',flat:true,col:c,x:p.x,y:.05,z:p.z,s0:.4,s1:2.8,life:.5,a:.95});for(let i=0;i<16;i++)p.pw==='fire'?flame3(p.x+pvJ(.6),.3+i*.12,p.z+pvJ(.6),.3,3):fxSpawn({tex:'dot',add:false,col:c,x:p.x+pvJ(1),y:.2+i*.12,z:p.z+pvJ(1),vy:2.4,s0:.16,s1:.03,life:.4});},
  hit(e){if(e.id==='fire'){fxSpawn({tex:'ring',col:'#ff6a1a',x:e.x,y:e.y,z:e.z,s0:.4,s1:4,life:.38,a:1});fxSpawn({tex:'star',col:'#ffd35a',x:e.x,y:e.y,z:e.z,s0:1.2,s1:3.6,life:.22,rot:pvR()*6,spin:4});for(let i=0;i<26;i++)flame3(e.x,e.y,e.z,.55,2.4);burst3(e.x,e.y,e.z,FIRE,24,7);doShake(.55);}
    else{for(let i=0;i<2;i++)fxSpawn({tex:'ring',col:i?'#ffffff':PWR.clone.col,x:e.x,y:e.y,z:e.z,s0:.3,s1:2.4+i,life:.34,a:.95});burst3(e.x,e.y,e.z,[PWR.clone.col,'#e6d2ff'],16,5);doShake(.3);}},
  burn(e){const p=byId(e.p),B=WORLD.ball;if(!p)return;PV3.burn.push({p,t:0});fxSpawn({tex:'ring',col:'#ff6a1a',x:p.x,y:1,z:p.z,s0:.5,s1:3.4,life:.35,a:1});burst3(p.x,1,p.z,FIRE,26,7);for(let i=0;i<14;i++)flame3(p.x,.9,p.z,.6,2);if(B)core3(B.x,B.y,B.z,1.6);doShake(.6);},
  guard(e){const a=byId(e.p),b=byId(e.q);if(!a||!b)return;const x=(a.x+b.x)/2,z=(a.z+b.z)/2;for(const c of ['#ffffff','#ffb347'])fxSpawn({tex:'ring',flat:true,col:c,x,y:.05,z,s0:.6,s1:c==='#ffffff'?3.2:2.4,life:.5,a:.95});for(let i=0;i<12;i++)fxSpawn({tex:'puff',add:false,col:'#d9d4cc',x:x+pvJ(1),y:.9+pvR(),z:z+pvJ(1),vy:1.6,s0:.25,s1:.6,life:.4,a:.7,rot:pvR()*6});},
  blink(e){const p=byId(e.p);if(!p)return;const c=PWR.blink.col,dx=e.x0-e.x1,dz=e.z0-e.z1;for(const [k,o] of [[1,.62],[.68,.46],[.36,.34]])ghostOf(p,dx*k,dz*k,.5+.18*(1-k),o);
    for(const [x,z] of [[e.x0,e.z0],[e.x1,e.z1]]){fxSpawn({tex:'ring',flat:true,col:c,x,y:.05,z,s0:.3,s1:2.6,life:.4,a:1});burst3(x,1,z,[c,'#e8fbff'],12,4);}
    const n=Math.min(26,Math.ceil(Math.hypot(dx,dz)*4));for(let i=0;i<n;i++){const k=i/n;fxSpawn({tex:'dot',add:false,col:i%3?c:'#ffffff',x:e.x1+dx*k+pvJ(.3),y:.3+pvR()*1.5,z:e.z1+dz*k+pvJ(.3),vx:-dx*.6,vz:-dz*.6,drag:3,s0:.14,s1:.02,life:.4});}},
  ice(e){for(let i=0;i<18;i++)fxSpawn({tex:'puff',add:false,depth:true,col:'#eefaff',x:sd(e.t)*.4+pvJ(.3),y:.1+pvR()*1.4,z:e.z+pvJ(4),vx:sd(e.t)*pvR(),vy:1.4,s0:.3,s1:.9,life:.6,a:.8,rot:pvR()*6});burst3(sd(e.t)*.3,2.6,e.z,['#ffffff',PWR.ice.col],20,4);doShake(.3);},
  icehit(e){const x=e.side*.4;fxSpawn({tex:'ring',col:'#ffffff',x,y:e.y,z:e.z,s0:.3,s1:e.crack?3:2,life:.3,a:1});burst3(x,e.y,e.z,['#ffffff','#9fe0ff'],e.crack?20:10,5);shardAdd(x,e.y,e.z,e.crack?14:5,2.5,e.side);doShake(e.crack?.5:.25);},
  numb(e){const p=byId(e.p);if(p)burst3(p.x,p.y+1.7,p.z,['#ffffff','#9fe0ff'],14,3);},
  shatter(e){const x=sd(e.t)*.3;if(PV3.ice[e.t])PV3.ice[e.t].h=0;fxSpawn({tex:'ring',col:'#ffffff',x,y:e.y,z:e.bz,s0:.4,s1:4.4,life:.4,a:1});for(let i=0;i<14;i++)fxSpawn({tex:'puff',add:false,col:'#eefaff',x,y:1.4+pvR()*2,z:e.z+pvJ(3.6),vx:sd(e.t)*2,s0:.4,s1:1.1,life:.4,a:.8,rot:pvR()*6});shardAdd(x,2.4,e.z,56,4,sd(e.t));if(e.fire)for(let i=0;i<16;i++)fxSpawn({tex:'puff',add:false,depth:true,col:i%3?'#ffffff':'#ff8a3a',x:x+pvJ(.8),y:e.y+pvJ(.8),z:e.bz+pvJ(1.4),vy:1.6+pvR(),s0:.35,s1:1.2,life:.8,a:.8,rot:pvR()*6});doShake(.8);},
  melt(e){for(let i=0;i<10;i++)fxSpawn({tex:'puff',add:false,depth:true,col:'#e9f8ff',x:sd(e.t)*.4,y:1.2+pvR()*1.8,z:e.z+pvJ(3.6),vy:-.6,s0:.3,s1:.7,life:.5,a:.6,rot:pvR()*6});},
  split(e){fxSpawn({tex:'ring',col:PWR.clone.col,x:e.x,y:e.y,z:e.z,s0:.3,s1:2.8,life:.3,a:1});burst3(e.x,e.y,e.z,[PWR.clone.col,'#ffffff'],20,5);},
  poof(e){for(let i=0;i<9;i++)fxSpawn({tex:'puff',add:false,col:i%2?'#cda6ff':'#f1e6ff',x:e.x+pvJ(.3),y:e.y+pvJ(.2)+.1,z:e.z+pvJ(.3),vx:pvJ(3),vy:1+pvR(),vz:pvJ(3),drag:3,s0:.25,s1:.65,life:.4,a:.85,rot:pvR()*6});burst3(e.x,e.y,e.z,[PWR.clone.col],8,3);},
  ev(e){const c={low:'#9fb4ff',big:'#ffb02e',dbl:'#ffd23f'}[e.id];for(const p of WORLD.players)fxSpawn({tex:'ring',flat:true,depth:true,col:c,x:p.x,y:.05,z:p.z,s0:.4,s1:2.6,life:.7,a:.9});},
};

// ---- 每一畫格 ----
let _hv=null;
function handOf(p,k){const R=pal(p),B=R&&R.glb&&(R.glb.RB||R.glb.B),b=B&&B[k];_hv=_hv||new TH.Vector3();if(b)b.getWorldPosition(_hv);else _hv.set(p.x,p.y+1.2,p.z);return _hv;}
function fakeStep(){const F=WORLD.pw&&WORLD.pw.fk,L=F?F.list:[];for(let i=0;i<2;i++){let m=PV3.fake[i];const f=L[i];if(!m){if(!f)continue;m=PV3.fake[i]=new TH.Mesh(ballMesh.geometry,ballM);const o=new TH.Mesh(ballMesh.geometry,ballOut);o.scale.setScalar(1.08);m.add(o);scene.add(m);}
    m.visible=!!f;if(!f)continue;const a=PRES.ALPHA;m.position.set(lerp(f.ox??f.x,f.x,a),lerp(f.oy??f.y,f.y,a),lerp(f.oz??f.z,f.z,a));m.scale.copy(ballMesh.scale);m.quaternion.copy(ballMesh.quaternion);m.renderOrder=ballMesh.renderOrder;m.children[0].renderOrder=ballMesh.children[0].renderOrder;}}
function frame3(dt){const W=WORLD.pw,B=WORLD.ball;if(PV3.pw!==W){PV3.pw=W;PV3.n=0;PV3.burn=[];PV3.shards=[];}
  if(PV3.ghosts.length)ghostStep(dt);if(!W){if(PV3.hot){ballM.emissive.set('#222');ballM.color.set('#ffffff');PV3.hot=null;}for(const g of PV3.ice)if(g)g.g.visible=false;for(const m of PV3.fake)if(m)m.visible=false;if(shI)shI.count=0;return;}
  for(const e of W.fx)if(e.n>PV3.n){PV3.n=e.n;if(EV3[e.k])EV3[e.k](e);}
  iceStep(dt);shardStep(dt);fakeStep();
  const live=WORLD.state==='play'||WORLD.state==='serve'||WORLD.state==='point',vis=ballMesh.visible,bp=ballMesh.position;
  // 巨大球：往上墊一點，球底跟平常一樣高，不會沉進地板
  if(W.ev==='big'&&vis){const k=PWC.ballK;ballMesh.scale.multiplyScalar(k);bp.y+=BR*BALLV*(k-1)*.75;blob.scale.multiplyScalar(k*.85);for(const m of PV3.fake)if(m&&m.visible){m.scale.copy(ballMesh.scale);m.position.y+=BR*BALLV*(k-1)*.75;}}
  // 分身球：對手打過來、還分不出真假的時候，落點圈、預測線、拖尾都收起來，只剩真球底下的影子
  if(pwFakes()){ribbon.visible=false;for(const g of FX2.ghosts)g.visible=false;}   // 三顆要長得一模一樣：拖尾改成每顆都噴紫光（tick3）
  if(pwHide()){ring.visible=disc.visible=ring2.visible=dropL.visible=false;trjI.count=0;blob.scale.multiplyScalar(1.5);}
  const K=B&&B.pwK&&B.pwK.s===B.serial&&WORLD.state==='play'?B.pwK.k:'',hot=K==='fire'?'#c21a00':W.ev==='dbl'?'#7a5200':'#222';
  // 火球整顆燒成橘紅色、變大；一球兩分的球是金色
  if(PV3.hot!==hot||hot!=='#222'){ballM.emissive.set(hot);ballM.color.set(K==='fire'?'#ff8a1a':W.ev==='dbl'?'#ffd84a':'#ffffff');PV3.hot=hot;}if(K&&vis&&W.ev!=='big'){ballMesh.scale.multiplyScalar(1.45);for(const m of PV3.fake)if(m&&m.visible)m.scale.copy(ballMesh.scale);}   // 分身球三顆也一起放大，遠遠就看得出有三顆
  PV3.acc=Math.min(.05,PV3.acc+dt);let n=0;while(PV3.acc>=1/60&&n++<3){PV3.acc-=1/60;tick3(W,B,K,vis&&live,bp);}}
// 固定每秒 60 次噴粒子，不會因為螢幕更新率變多
function tick3(W,B,K,on,bp){const k=W.ev==='big'?1.7:1;
  if(on&&K==='fire'){for(let i=0;i<8;i++){const q=.005*i;flame3(bp.x-B.vx*q,bp.y-B.vy*q,bp.z-B.vz*q,(.95-.05*i)*k,1.5);}core3(bp.x,bp.y,bp.z,2*k);if(pvR()<.35)fxSpawn({tex:'puff',add:false,depth:true,col:'#5b4a42',x:bp.x-B.vx*.05,y:bp.y-B.vy*.05,z:bp.z-B.vz*.05,vy:.9,s0:.3,s1:.9,life:.7,a:.45,rot:pvR()*6});if(pvR()<.5)burst3(bp.x,bp.y,bp.z,FIRE,1,2);}
  else if(on&&K==='clone')for(const q of [bp,...PV3.fake.filter(m=>m&&m.visible).map(m=>m.position)])for(let i=0;i<4;i++)fxSpawn({tex:i?'puff':'dot',add:false,col:['#ffffff',PWR.clone.col,'#7d3ce0','#c79bff'][i],x:q.x+pvJ(.16),y:q.y+pvJ(.16),z:q.z+pvJ(.16),s0:(i?.4:.2)*k,s1:.03,life:.3,a:.85,rot:pvR()*6});
  else if(on&&W.ev==='dbl'&&WORLD.state==='play'&&pvR()<.6)fxSpawn({tex:'star',add:false,col:pvR()<.5?'#ffd23f':'#fff1a0',x:bp.x+pvJ(.35),y:bp.y+pvJ(.35),z:bp.z+pvJ(.35),s0:.22,s1:.04,life:.25,rot:pvR()*6});
  // 準備好的人：火球＝兩隻手在燒；分身球＝三顆小光球繞著身體
  for(const p of WORLD.players){if(!p.pwA)continue;if(p.pw==='fire')for(const h of ['RightHand','LeftHand']){const v=handOf(p,h);flame3(v.x,v.y,v.z,.26,1.5);if(pvR()<.3)core3(v.x,v.y,v.z,.35);}
    else for(let i=0;i<3;i++){const a=WORLD.time*5+i*2.094;fxSpawn({tex:'dot',add:false,col:i?PWR.clone.col:'#ffffff',x:p.x+Math.cos(a)*.6,y:p.y+1.05+Math.sin(a*2)*.12,z:p.z+Math.sin(a)*.6,s0:.17,s1:.04,life:.2,a:.95});}}
  // 被火球推著滑：腳下兩道火痕
  PV3.burn=PV3.burn.filter(b=>{b.t+=1/60;const p=b.p;if(Math.hypot(p.vx,p.vz)<.8||b.t>1)return false;for(const s of [-.16,.16])flame3(p.x,.16,p.z+s,.5,1.6,true);fxSpawn({tex:'puff',add:false,depth:true,col:'#5b4a42',x:p.x+pvJ(.3),y:.15,z:p.z+pvJ(.3),vy:1.2,s0:.2,s1:.6,life:.6,a:.55,rot:pvR()*6});return true;});
  // 瞬間移動之後停住的那一下：腳下的圈往內收
  for(const p of WORLD.players)if(p.pwH>WORLD.time&&pvR()<.35)fxSpawn({tex:'ring',flat:true,col:PWR.blink.col,x:p.x,y:.05,z:p.z,s0:1.7,s1:.5,life:.22,a:.7});
  // 低重力：地板上的小光點慢慢往上飄
  if(W.ev==='low'&&pvR()<.45)fxSpawn({tex:'dot',add:false,depth:true,col:pvR()<.5?'#9fb4ff':'#dfe6ff',x:pvJ(M.half*2),y:.1,z:pvJ(M.wid*2),vy:.7+pvR()*.6,s0:.09,s1:.05,life:2.4,fade:'in-out',a:.85});}

export function init_view_fx_power(){const f0=HOOKS.fx2Frame;HOOKS.fx2Frame=function(dt){f0.apply(this,arguments);try{frame3(dt);}catch(e){if(!PV3.err){PV3.err=e;console.error('超能力特效',e);}}};}
