// 場上的人：把模型站起來、把片段擺到身上、球、地上的影子。用的是遊戲自己的骨架和片段，跟比賽同一套
import { $ } from '../../core/dom.js';
import { prep, mateId } from '../../model/lineup.js';
import { profCur } from '../../model/profile.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { ballGeo, bTex } from '../../view/ball.js';
import { poseRig } from '../../view/character/animator.js';
import { bodyBall, bodyPace, bodyPose, mirrorBody, mixBody, sampleBody } from '../../view/character/bodyMotion.js';
import { hitHand } from '../../view/character/contact.js';
import { castAux } from '../../view/cast/cast.js';
import { faceDrive } from '../../view/character/faceMotion.js';
import { BodyFlex } from '../../view/character/flex.js';
import { buildRig, dropRig } from '../../view/character/rig.js';
import { SKINS } from '../../view/character/skins.js';
import { vrmPost } from '../../view/character/vrmRuntime.js';
import { OUTM, TH } from '../../view/renderer.js';
import { Showcase } from '../../view/showcase.js';
import { pvFace, pvMakeP } from '../preview.js';
import { lbLook, lbLookSkin } from './look.js';
import { lbClip, lbLen } from './moves.js';
import { LB_SUN } from './stage.js';
import { LB, LBH, lbSm } from './state.js';

const LB_BALL=37;   // 球的半徑（像素）
let lbShM=null,lbHip=null;const lbFx={f:null};
// 影子：同一個模型沿著光的方向壓平在地上，整塊黑，邊緣清楚
function lbShadowMat(){if(lbShM)return lbShM;lbShM=new TH.MeshBasicMaterial({color:'#141216',skinning:true,side:TH.DoubleSide,transparent:true,depthWrite:false});
  const s=new TH.Vector3(...LB_SUN).normalize();lbShM.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`vec4 wp0 = modelMatrix * vec4( transformed, 1.0 ); wp0.xyz -= vec3(${s.x.toFixed(4)},${s.y.toFixed(4)},${s.z.toFixed(4)}) * ( max( wp0.y, 0. ) / ${s.y.toFixed(4)} ); wp0.y = .002; vec4 mvPosition = viewMatrix * wp0; gl_Position = projectionMatrix * mvPosition;`);};return lbShM;}
function lbShadows(){const L=[];LB.rig.g.traverse(o=>{if(o.isSkinnedMesh&&o.visible&&!o.userData.outline&&o.name!=='shadow')L.push(o);});
  LB.sh=L.map(o=>{const k=new TH.SkinnedMesh(o.geometry,lbShadowMat());k.bind(o.skeleton,o.bindMatrix);k.position.copy(o.position);k.quaternion.copy(o.quaternion);k.scale.copy(o.scale);k.frustumCulled=false;k.renderOrder=-10;k.userData.lbOf=o;k.userData.outline=1;o.parent.add(k);return k;});lbShade();}
export function lbShade(){for(const k of LB.sh||[]){const o=k.userData.lbOf,m=o.material;k.visible=LB.shade&&o.visible&&!(m&&!Array.isArray(m)&&m.visible===false);}if(LB.bsh)LB.bsh.visible=LB.shade&&LB.ball&&LB.ball.visible;}
// 把模型站到場上。目前選的、藏起來的圖層都在 LB
export function lbStand(){if(!LB.sc)return;dropRig(LB.rig,LB.sc);const r=prep.role,p=pvMakeP(r,profCur()?'__me':mateId(r));if(LB.auto||LB.sel!=='__none'&&!(SKINS[LB.sel]&&SKINS[LB.sel].gltf)){LB.auto=true;LB.sel=lbMySkin();}
  {const pf=profCur();p.lefty=!!pf&&pf.hand==='L';}p.skinId=lbLookSkin(LB.sel);LB.p=p;LB.rig=buildRig(p,LB.sc);LB.rig.aura.visible=false;LB.src=(SKINS[LB.sel]||0).gltf||null;LB.glb=PRES.GLBSRC;const Y=LB.rig.glb&&LB.rig.glb.body;LB.K=Y?Y.u*LB.rig.glb.m.scale.x:1/408;
  if(!LB.ball){LB.ball=new TH.Mesh(ballGeo(1,10),new TH.MeshPhongMaterial({map:bTex,shininess:18,specular:new TH.Color('#2a2a2a'),emissive:new TH.Color('#2a2a2a')}));const o=new TH.Mesh(ballGeo(1.05,8),OUTM);LB.ball.add(o);LB.sc.add(LB.ball);
    LB.bsh=new TH.Mesh(new TH.CircleGeometry(1,28),new TH.MeshBasicMaterial({color:'#141216',transparent:true,depthWrite:false}));LB.bsh.rotation.x=-Math.PI/2;LB.bsh.renderOrder=-10;LB.sc.add(LB.bsh);}
  lbFx.f=null;lbHip=null;LB.act=new Showcase(LB.rig,p);lbShadows();lbLook();}
export function lbRestand(){if(!$('vLab').hidden)lbStand();}
// 我的角色現在穿的（還沒載好就先用第一個載好的）
export function lbMySkin(){const id=pvFace(prep.role);if(id&&SKINS[id].gltf)return id;return Object.keys(SKINS).find(k=>SKINS[k].gltf)||'__none';}
// 模型剛載好、換掉：重站
export function lbStale(){const s=SKINS[LB.sel];return!LB.rig||LB.glb!==PRES.GLBSRC||LB.auto&&lbMySkin()!==LB.sel||!!(s&&s.gltf&&LB.src!==s.gltf);}

// ---- 一格的姿勢：{q 身體, ball {p,s,spin}, sp 往前多快}。單位是片段的像素
export function lbAt(k,t){const c=lbClip(k),x=c.loop?t:Math.min(Math.max(0,t),lbLen(k)-.001);let q=sampleBody(c,x);const b=bodyBall(c,x),turn=/^(spike|serve|__try)/.test(k)&&c.mirror!==undefined&&!hitHand(LB.p);
  if(turn)q=mirrorBody(q);if(!!c.mirror!==turn)b.p[0]*=-1;return{q,ball:b,sp:bodyPace(c,x)};}
// 兩個姿勢之間融接：站著換動作時兩隻腳一前一後踏過去，不會兩腳一起在地上滑
export function lbMix(a,b,k){if(k<=0)return a;if(k>=1)return b;const q=mixBody(a.q,b.q,k),still=Math.abs(a.sp)+Math.abs(b.sp)<60;
  for(const s of'LR'){const x=a.q[s].b,y=b.q[s].b,far=Math.hypot(x[0]-y[0],x[2]-y[2]),e=still?s==='L'?lbSm(.02,.52,k):lbSm(.48,.98,k):k;q[s]={...q[s],b:x.map((v,i)=>v+(y[i]-v)*e)};q[s].b[1]+=Math.sin(e*Math.PI)*Math.min(30,far*.4);if(still){const f=mixBody(a.q,b.q,e)[s];q[s].fq=f.fq;q[s].k=f.k;}}
  const A=a.ball,B=b.ball,u=A.s<.05?1:B.s<.05?0:k;return{q,sp:a.sp+(b.sp-a.sp)*k,ball:{p:A.p.map((v,i)=>v+(B.p[i]-v)*u),s:A.s+(B.s-A.s)*k,spin:A.spin+(B.spin-A.spin)*u}};}
// 擺上去。dt：動作走多少；real：真正過了多少（暫停時頭髮和眨眼照樣動）；at：{x,z,yaw} 在場上的位置（像素）；tone：1＝正在出力
export function lbPut(o,dt,real,at,tone,mood){const R=LB.rig,p=LB.p,G=R.glb,K=LB.K;if(!R)return;
  R.g.position.set(at.x*K,0,at.z*K);R.g.rotation.y=at.yaw;p.x=p.ox=at.x*K;p.z=p.oz=at.z*K;p.yaw=p.oyaw=at.yaw;
  if(G&&G.body){const q={...o.q};if(!lbFx.f)lbFx.f=new BodyFlex();lbFx.f.update(Math.max(dt,1e-4),q,o.sp,o.ball.s>.5?o.ball.p:null,!(dt>0),tone);
    // 模型一下子換到別的地方（重新開始、拖時間軸）：關節不接上一格
    const h=q.hp,cut=lbHip&&Math.hypot(h[0]-lbHip[0],h[1]-lbHip[1],h[2]-lbHip[2])>150;lbHip=h;bodyPose(R,q,cut?0:Math.max(dt,1e-4));
    if(R.faceX)R.faceX.force=LB.face!==null?LB.face:R.faceX.set[mood]?mood:'';faceDrive(p,R,Math.min(real,.05),{});R.g.updateMatrixWorld(true);for(let l=Math.min(real,.1);l>1e-5;l-=1/60)vrmPost(R,Math.min(1/60,l),castAux);}
  else{   // 骨架不完整的人偶：只有站和走
    const st=WORLD.state;WORLD.state='menu';p.y=p.oy=0;p.pose='';p.swing=0;p.vx=Math.sin(at.yaw)*o.sp*K;p.vz=Math.cos(at.yaw)*o.sp*K;try{poseRig(p,R,real);}catch(e){}WORLD.state=st;}
  // 球
  const b=o.world||o.ball,c=Math.cos(at.yaw),n=Math.sin(at.yaw),w=o.world?b.p:[at.x+b.p[0]*c+b.p[2]*n,b.p[1],at.z+b.p[2]*c-b.p[0]*n],B=LB.ball,r=LB_BALL*K*Math.max(.001,b.s);B.visible=b.s>.02&&!!(G&&G.body);B.position.set(w[0]*K,w[1]*K,w[2]*K);B.scale.setScalar(r);B.rotation.set(b.spin,at.yaw,0,'YXZ');
  {const s=LB_SUN,y=w[1]*K/s[1];LB.bsh.visible=LB.shade&&B.visible;LB.bsh.position.set(B.position.x-s[0]*y,.002,B.position.z-s[2]*y);LB.bsh.scale.set(r,r,r);}
  LB.q=o.q;LB.sp=o.sp;}
// 展示的動作：姿勢、手指、輔助骨頭都由 showcase.js 擺，這裡只管位置、表情覆寫、球和影子。t：第幾秒；cut：剛換段落
export function lbShowPut(seg,t,dt,real,cut){const R=LB.rig,A=LB.act;R.g.position.set(0,0,0);R.g.rotation.y=0;if(!A.ok)return null;lbHip=null;
  if(cut&&LB.q&&!cut.same)A.from(LB.q);if(seg==='live'){if(cut)A.act=null;A.update(dt);}else A.at(seg,t,dt,!!cut);if(LB.face!==null&&R.faceX)R.faceX.force=LB.face;A.finish(real);
  const b=A.ball,B=LB.ball;B.visible=b.on;B.position.copy(b.p);B.scale.setScalar(Math.max(.001,b.r));B.rotation.set(0,b.spin,.35,'ZYX');{const s=LB_SUN,y=b.p.y/s[1];LB.bsh.visible=LB.shade&&b.on;LB.bsh.position.set(b.p.x-s[0]*y,.002,b.p.z-s[2]*y);LB.bsh.scale.setScalar(Math.max(.001,b.r));}
  LB.q=A.q;LB.sp=0;return{q:A.q,sp:0,ball:{p:b.p.toArray().map(v=>v/LB.K),s:b.on?1:0,spin:b.spin}};}
export function lbHead(v){const B=LB.rig&&LB.rig.glb&&LB.rig.glb.B,h=B&&(B.Head||B.Neck);if(!h)return null;h.getWorldPosition(v);v.y+=.075;return v;}
Object.assign(LBH,{shade:lbShade,stand:lbStand});
