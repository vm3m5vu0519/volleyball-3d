// VRM 搖擺骨（頭髮）與節點約束
import { TH } from '../renderer.js';
import { pxSync } from './bodyProxy.js';
import { faceSetup } from './faceMotion.js';
import { pushSetup, pushStep } from './armPush.js';
export let VX;

// 沒有這些，VRM 角色的頭髮會僵住、有些配件會停在 T 字姿勢。演算法照 VRM 規格（VRMC_springBone、VRMC_node_constraint、VRM0 secondaryAnimation）。
export function tagNodes(g){const as=g.parser&&g.parser.associations;if(!as)return;g.scene.traverse(o=>{const a=as.get(o);if(a&&a.type==='nodes'&&a.index!=null)o.userData.ni=a.index;});}
export const AXIS={PositiveX:[1,0,0],NegativeX:[-1,0,0],PositiveY:[0,1,0],NegativeY:[0,-1,0],PositiveZ:[0,0,1],NegativeZ:[0,0,-1],X:[1,0,0],Y:[0,1,0],Z:[0,0,1]};
export function vrmSetup(R,m,src){
  const j=src&&src.parser&&src.parser.json;if(!j)return null;const N={};m.traverse(o=>{if(o.userData.ni!=null&&!N[o.userData.ni])N[o.userData.ni]=o;});
  faceSetup(R,m,src,N);const ex=j.extensions||{},out={springs:[],cons:[],grp:null,push:pushSetup(m,ex,TH,src)};
  // 約束
  (j.nodes||[]).forEach((nd,i)=>{const c=nd.extensions&&nd.extensions.VRMC_node_constraint&&nd.extensions.VRMC_node_constraint.constraint;if(!c||!N[i])return;
    const k=c.rotation?'rotation':c.roll?'roll':c.aim?'aim':null;if(!k)return;const d=c[k],s=N[d.source];if(!s)return;
    out.cons.push({k,dst:N[i],src:s,w:d.weight??1,dr:N[i].quaternion.clone(),sr:s.quaternion.clone(),ax:new TH.Vector3(...(AXIS[d.rollAxis||d.aimAxis]||[1,0,0]))});});
  // 搖擺骨
  const addChain=(bones,p)=>{for(let i=0;i<bones.length;i++){const b=bones[i];if(!b)continue;let tail=bones[i+1]||b.children.find(c=>c.isBone)||null;
      if(!tail&&i<bones.length-1)continue;out.springs.push({b,tail,st:p.st,gp:p.gp,gd:new TH.Vector3(...p.gd),dr:p.dr,r0:b.quaternion.clone(),ax:null,len:0,cur:null,prev:null});}};
  const sb=ex.VRMC_springBone;
  // hr：裙子的骨頭自己也有厚度（hitRadius），要離大腿這麼遠，蹲低、抬腿時腿才不會從裙子穿出來；頭髮照舊貼著身體算
  // 碰撞範圍（只有新規格的角色讀，見 docs/motion.md）：長髮才不會穿過背和手臂
  if(ex.VB_cel&&sb&&sb.colliders)out.cols=sb.colliders.map(c=>{const k=c.shape&&c.shape.capsule;return k&&N[c.node]?{b:N[c.node],o:new TH.Vector3(...k.offset),t:new TH.Vector3(...k.tail),r:k.radius,a:new TH.Vector3(),z:new TH.Vector3()}:null;}).filter(Boolean);
  // leg：裙骨照大腿的方向擺（只看方向、不看扭轉）。[左腿幾成, 右腿幾成, 這條骨頭朝外的方向 x, z]；大腿往這條骨頭的方向抬才跟得多，另一側只跟三成
  const LG=['J_Bip_L_UpperLeg','J_Bip_R_UpperLeg'].map(n=>Object.values(N).find(b=>b&&b.name===n));out.legs=LG[0]&&LG[1]?LG.map(b=>({b,r:b.quaternion.clone().invert(),d:new TH.Vector3()})):null;
  if(sb&&sb.springs)sb.springs.forEach(s=>{const hit=!!(out.cols&&s.colliderGroups);const js=s.joints||[];const bones=js.map(x=>N[x.node]),gk=ex.VB_cel&&bones[0]&&bones[0].parent&&/^Kami_(?!ahoge)/.test(bones[0].name)?bones[0].parent.uuid:null;
    for(let i=0;i<js.length-1;i++){const x=js[i],b=N[x.node],t=N[js[i+1].node];if(!b||!t)continue;
      out.springs.push({b,tail:t,st:x.stiffness??1,gp:x.gravityPower??0,gd:new TH.Vector3(...(x.gravityDir||[0,-1,0])),dr:x.dragForce??.5,hit,gr:gk?((out.grp||(out.grp={}))[gk+i]||(out.grp[gk+i]={i,m:[]})):null,r0:b.quaternion.clone(),lim:s.extras&&s.extras.limit||.6,push:s.extras&&s.extras.push||.7,no:s.extras&&s.extras.out?new TH.Vector3(...s.extras.out):null,hr:/^Coat_js\d/.test(b.name)?(x.hitRadius||0)*[0,.45,.7][Math.min(2,i)]:0,leg:i<2&&s.extras&&s.extras.leg&&LG[0]&&LG[1]?{w:s.extras.leg,k:i?.65:.35}:null,ax:null,len:0,cur:null,prev:null});}});
  const sa=ex.VRM&&ex.VRM.secondaryAnimation;
  if(sa&&sa.boneGroups)sa.boneGroups.forEach(g=>{const gd=g.gravityDir||{x:0,y:-1,z:0},p={st:g.stiffiness??g.stiffness??1,gp:g.gravityPower??0,gd:[gd.x,gd.y,gd.z],dr:g.dragForce??.4};
    (g.bones||[]).forEach(ri=>{const root=N[ri];if(!root)return;root.traverse(b=>{if(!b.isBone)return;const t=b.children.find(c=>c.isBone)||null;
      out.springs.push({b,tail:t,virt:!t,st:p.st,gp:p.gp,gd:new TH.Vector3(...p.gd),dr:p.dr,r0:b.quaternion.clone(),ax:null,len:0,cur:null,prev:null});});});});
  return(out.springs.length||out.cons.length)?out:null;}
export function applyCons(V){for(const c of V.cons){const d=c.dst;
  if(c.k==='rotation'){VX.q1.copy(c.sr).invert().multiply(c.src.quaternion);VX.q2.copy(VX.I).slerp(VX.q1,c.w);d.quaternion.copy(c.dr).multiply(VX.q2);}
  else if(c.k==='roll'){VX.q1.copy(c.sr).invert().multiply(c.src.quaternion);VX.q1.premultiply(c.sr).multiply(VX.q3.copy(c.sr).invert());VX.q1.premultiply(VX.q3.copy(c.dr).invert()).multiply(c.dr);
    VX.v1.copy(c.ax).applyQuaternion(VX.q1);VX.q2.setFromUnitVectors(c.ax,VX.v1).invert().multiply(VX.q1);VX.q3.copy(VX.I).slerp(VX.q2,c.w);d.quaternion.copy(c.dr).multiply(VX.q3);}
  else{d.parent.getWorldQuaternion(VX.q1);VX.q2.copy(VX.q1).multiply(c.dr);VX.v1.copy(c.ax).applyQuaternion(VX.q2);
    d.getWorldPosition(VX.v2);c.src.getWorldPosition(VX.v3);VX.v3.sub(VX.v2);if(VX.v3.lengthSq()<1e-8)continue;VX.v3.normalize();VX.q3.setFromUnitVectors(VX.v1,VX.v3).multiply(VX.q2);
    VX.q3.premultiply(VX.q1.invert());d.quaternion.copy(c.dr).slerp(VX.q3,c.w);}
  d.updateWorldMatrix(false,false);}}
export function applySprings(V,dt){dt=Math.min(dt,1/30);if(dt<=0)return;const f60=dt*60,f2=f60*f60/60,fv=f60/(V.f60||f60);V.f60=f60;   // 慣性和力都換算成跟 60Hz 一樣，高更新率螢幕的頭髮才不會變硬
  if(V.cols)for(const c of V.cols){c.b.updateWorldMatrix(true,false);c.a.copy(c.o).applyMatrix4(c.b.matrixWorld);c.z.copy(c.t).applyMatrix4(c.b.matrixWorld);}
  if(V.legs)for(const l of V.legs)l.d.set(0,-1,0).applyQuaternion(VX.q3.copy(l.r).multiply(l.b.quaternion));
  for(const s of V.springs){const b=b0(s);b.parent.updateWorldMatrix(!s.pOk,false);
    if(!s.ax){if(s.tail){s.ax=s.tail.position.clone();}else{s.ax=b.position.clone().normalize().multiplyScalar(.07);} s.lenL=s.ax.length()||.01;s.ax.normalize();}
    b.updateWorldMatrix(false,false);VX.v1.setFromMatrixPosition(b.matrixWorld);b.parent.matrixWorld.decompose(VX.v2,VX.q1,VX.v3);VX.q2.copy(VX.q1);if(s.leg)VX.q2.multiply(legSwing(V,s.leg));VX.q2.multiply(s.r0);
    const ws=VX.v3.x,len=s.lenL*ws;
    if(!s.cur||s.cur.distanceTo(VX.v1)>len*4+1){s.cur=VX.v2.copy(s.ax).applyQuaternion(VX.q2).multiplyScalar(len).add(VX.v1).clone();s.prev=s.cur.clone();}
    const inert=VX.v2.copy(s.cur).sub(s.prev).multiplyScalar(Math.pow(1-Math.max(.35,s.dr),f60)*fv);if(inert.length()>len*.35*f60)inert.setLength(len*.35*f60);const _i=inert.clone();
    const stiff=VX.v3.copy(s.ax).applyQuaternion(VX.q2).multiplyScalar(Math.max(1.2,s.st)*1.6*f2);
    const next=s.cur.clone().add(_i).add(stiff).addScaledVector(s.gd,s.gp*f2);
    // 限制最多偏離原本方向 35 度，頭髮不會被甩成水平（模型可以自己指定更小的，節數多的長髮才不會整把炸開）
    next.sub(VX.v1).normalize();bend(next,s,s.lim||.6);if(s.no)outOnly(next,s);
    // 長髮一束一串骨頭：每一束只跟旁邊幾束互相牽動（只補上一格「鄰居跟自己的差」，整把一起動的部分不會被拖慢），髮根牽得緊、髮尾放得開。
    // 要在擋身體之前做：先擋再牽動的話，會被鄰居拉回身體裡
    if(s.nb&&s.nb.length){VX.v4.set(0,0,0,0);for(const e of s.nb){const p=e.s.old;VX.v4.x+=p.x*e.w;VX.v4.y+=p.y*e.w;VX.v4.z+=p.z*e.w;VX.v4.w+=p.w*e.w;}
      VX.q4.set(VX.v4.x,VX.v4.y,VX.v4.z,VX.v4.w).normalize().multiply(VX.q5.copy(s.old).invert());if(VX.q4.w<0)VX.q4.set(-VX.q4.x,-VX.q4.y,-VX.q4.z,-VX.q4.w);
      /* 跟鄰居最多差幾度：髮根 2 度、越往髮尾越多。沒有上限的話甩大動作時一束一束散開像觸手，束跟束中間的面也會被拉開 */const df=2*Math.acos(Math.min(1,VX.q4.w)),mx=(2+1.6*s.gr.i)*Math.PI/180;VX.q3.identity().slerp(VX.q4,Math.max(s.gr.i<4?.62:.62-.1*(s.gr.i-3),df>mx?1-mx/df:0));VX.q5.copy(VX.q1).invert();next.applyQuaternion(VX.q5).applyQuaternion(VX.q3).applyQuaternion(VX.q1);bend(next,s,s.lim);if(s.no)outOnly(next,s);}   /* 牽動完一定要再限制一次：不然兩束互相拉，角度每格放大，17 度的上限會轉到 127 度（晴的側髮橫在臉前就是這樣） */
    next.multiplyScalar(len).add(VX.v1);
    if(s.hit)for(const c of V.cols){const d=VX.v2.copy(c.z).sub(c.a),L=d.lengthSq(),k=L>1e-10?Math.max(0,Math.min(1,VX.v3.copy(next).sub(c.a).dot(d)/L)):0;d.multiplyScalar(k).add(c.a);VX.v3.copy(next).sub(d);const m=VX.v3.length(),R=(c.r+(s.hr||0))*ws;if(m<R&&m>1e-6){next.addScaledVector(VX.v3,(R-m)/m);next.sub(VX.v1).normalize().multiplyScalar(len).add(VX.v1);}}
    if(s.hit){next.sub(VX.v1).normalize();bend(next,s,s.lim+s.push);next.multiplyScalar(len).add(VX.v1);}   // 被身體推開最多再多幾度：模型自己可以寫（extras.push），沒寫是 40 度
    s.prev.copy(s.cur);s.cur.copy(next);
    const from=VX.v2.copy(s.ax).applyQuaternion(VX.q2),to=VX.v3.copy(next).sub(VX.v1).normalize();
    VX.q3.setFromUnitVectors(from,to).multiply(VX.q2);b.quaternion.copy(VX.q1.invert().multiply(VX.q3));
    if(s.gr){const q=(s.now||(s.now=new TH.Quaternion())).copy(s.r0).invert().premultiply(b.quaternion);if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);if(!s.nb)s.gr.m.push(s);}
    b.updateWorldMatrix(false,false);}
  if(V.grp)for(const k in V.grp){const g=V.grp[k];for(const s of g.m)if(!s.nb)link(s,g.m);for(const s of g.m)(s.old||(s.old=new TH.Quaternion())).copy(s.now);}}
let LS1=null,LS2=null;
function legSwing(V,g){if(!LS1){LS1=new TH.Vector3();LS2=new TH.Vector3();}const w=g.w,o=LS1.set(0,-1,0),D=[0,0,0];V.legs.forEach((l,i)=>{const t=Math.max(0,Math.min(1,(l.d.x*w[2]+l.d.z*w[3])/.3)),k=w[i]*g.k*(.3+.7*t*t*(3-2*t));D[0]+=l.d.x*k;D[1]+=(l.d.y+1)*k;D[2]+=l.d.z*k;});
  LS2.set(D[0],-1+D[1],D[2]).normalize();return VX.q3.setFromUnitVectors(o,LS2);}
// 方向 d（單位向量）最多偏離原本方向 lim；VX.q2＝骨頭原本的世界旋轉
function bend(d,s,lim){const rd=VX.v3.copy(s.ax).applyQuaternion(VX.q2),a=d.angleTo(rd);if(a>lim)d.lerp(rd,1-lim/a).normalize();}
// 外層頭髮不往頭的方向塌（模型自己寫 extras.out＝這一束朝外的方向）：往外、往旁邊照樣甩，往內最多約 1 度，內層才不會從外層穿出來
function outOnly(d,s){const n=VX.v2.copy(s.no).applyQuaternion(VX.q2),k=d.dot(n)-VX.v3.copy(s.ax).applyQuaternion(VX.q2).dot(n);if(k<-.015)d.addScaledVector(n,-.015-k).normalize();}
// 找相鄰的髮束：照原始姿勢的距離給權重，太遠的不算
function link(s,m){const at=x=>x.home||(x.home=restAt(x.b));const a=at(s),D=m.filter(x=>x!==s).map(x=>({s:x,d:at(x).distanceTo(a)})).sort((p,q)=>p.d-q.d).slice(0,4),k=(D[1]||D[0]||{d:1}).d||1e-3;
  s.nb=D.map(e=>({s:e.s,w:Math.exp(-((e.d/k)**2)*.7)}));}
function restAt(b){const v=new TH.Vector3();for(let i=0;b&&/^Kami_/.test(b.name)&&i<16;b=b.parent,i++)v.add(b.position);return v;}
export function b0(s){return s.b;}
export function vrmPost(R,dt,aux){pxSync(R);const V=R.glb&&R.glb.vx;if(!V)return;R.glb.m.updateMatrixWorld(true);if(!V.ord){const set=new Set(V.springs.map(x=>x.b));V.springs.forEach(x=>{x.pOk=true;});V.ord=1;}if(V.cons.length)applyCons(V);if(aux)aux(R);/* 肩蓋、肩胛：約束的公式不夠用，照最後的手臂重算（cast.js 的 castAux） */if(V.springs.length)applySprings(V,dt);
  // 骨頭的位置到這裡都算好了：約束、搖擺骨底下沒有人管的小節點補算一次，接下來畫圖時就不用整副再算一遍（lod.js）
  if(!V.rest){const S=new Set(V.springs.map(x=>x.b));V.rest=[...new Set([...S,...V.cons.map(x=>x.dst)])].flatMap(b=>b.children.filter(c=>!S.has(c)&&(c.children.length||!/_end$/.test(c.name))));}
  for(const o of V.rest)o.updateMatrixWorld(true);if(V.push)pushStep(V.push);V.at=(V.at||new TH.Matrix4()).copy(R.g.matrixWorld);V.ok=1;}


export function init_view_character_vrmRuntime(){
VX={v1:new TH.Vector3(),v2:new TH.Vector3(),v3:new TH.Vector3(),q1:new TH.Quaternion(),q2:new TH.Quaternion(),q3:new TH.Quaternion(),q4:new TH.Quaternion(),q5:new TH.Quaternion(),v4:new TH.Vector4(),I:new TH.Quaternion()};
}
