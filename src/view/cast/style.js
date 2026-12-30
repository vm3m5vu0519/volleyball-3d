// 每個人的站姿、慶祝、失分反應，算進同事那套骨架的姿勢（每格 105 個數值）。
//   moveStyle.js、data/bodyKeys.js 寫的是「手腕放哪、手肘朝哪、手掌朝哪」，同事的姿勢存的是每個關節自己的轉動（鎖骨、上臂、手肘、前臂、手腕），
//   所以這裡先換算成關節角度：手肘只沿鉸鏈彎，手掌的方向拆成「前臂轉、手腕屈伸、手腕側彎」三份，每份不超過人的範圍。
//   小差別（個人風格）只取「改前、改後差幾度」加回片段，片段原本的關節角度不動；整個換掉的姿勢（慶祝、失分）才用換算出來的角度。
import { clamp, lerp } from '../../core/math.js';
let csL=null;export const styleInit=T=>{csL=T;};   // three.js 由 cast.js 交進來（這支不 import renderer，互相 import 才不會變多）

// 站直時的尺寸（像素，408＝1 公尺，照同事的片段對過：換算回去跟原本的關節角度差的中位數，手肘 6 度、前臂轉 5 度）：骨盆→鎖骨根→肩關節、上臂和前臂的長度與方向（左手，右手左右對稱）
const CS_C=[13,190,-3],CS_U=[35.5,-9.4,-6],CS_LA=111.8,CS_LB=96.7,CS_LIM={tw:1.45,fl:1.2,sd:.4};   // 弧度。sd＝手腕側彎 23 度，加上手骨本來斜的 7 度，畫面上最多 30
export const CS_REF=[.475,-.879,-.054];   // 片段的上臂轉動是照這個站直方向記的
const CS_OLD=286.3/306.3,CS_HIP=4.9;   // 79 欄的片段縮放過（tools/chara/three/build_clips.mjs 的 SCALE、HIPUP），換回來用
let csT=null;
const csInit=()=>{const v=()=>new csL.Vector3(),q=()=>new csL.Quaternion(),T=csT={S:v(),r:v(),D:v(),P:v(),U:v(),F:v(),B:v(),X:v(),h:v(),K:q(),cl:q(),pw:q(),qw:q(),qF:q(),a:q(),b:q(),m:new csL.Matrix4(),m2:new csL.Matrix4(),e:new csL.Euler(),J:{}};
  for(const[s,m]of[['L',1],['R',-1]]){const g=(x,y,z)=>new csL.Vector3(x*m,y,z).normalize(),u=g(...CS_REF),f=g(.526,-.841,.124),z=new csL.Vector3(0,0,1).addScaledVector(u,-u.z).normalize(),e=new csL.Vector3().crossVectors(u,z).normalize(),n=new csL.Vector3(-.832*m,-.555,0),wf=new csL.Vector3().crossVectors(f,n).normalize(),wz=new csL.Vector3().crossVectors(f,wf);
    const M=new csL.Matrix4().makeBasis(u,z,e),h=g(.545,-.804,.238),nz=n.clone().addScaledVector(h,-n.dot(h)).normalize();T.J[s]={m,e,e0:Math.atan2(f.dot(z),f.dot(u)),up:M.clone().transpose(),tri:new csL.Quaternion().setFromRotationMatrix(new csL.Matrix4().makeBasis(f,wf,wz)),hand:new csL.Matrix4().makeBasis(h,new csL.Vector3().crossVectors(nz,h),nz).transpose()};}};
// 手腕位置、手肘朝向、手指和手掌方向 → 鎖骨、上臂、手肘、前臂、手腕的角度
function csArm(p,s){if(!csT)csInit();const T=csT,J=T.J[s],m=J.m,g=p[s],{S,r,D,P,U,F,B,X,h,K,cl,pw,qw,qF,a,b,e}=T;K.set(...p.cq);
  S.set((CS_C[0]+CS_U[0])*m,CS_C[1]+CS_U[1],CS_C[2]+CS_U[2]).applyQuaternion(K);r.set(g.w[0]-p.hp[0],g.w[1]-p.hp[1],g.w[2]-p.hp[2]);D.copy(r).sub(S).normalize().applyQuaternion(a.copy(K).invert());
  const c=[.34*clamp((D.y+.25)/1.2,0,1),-.24*clamp(D.z,-.7,1)];cl.setFromEuler(e.set(0,m*c[1],m*c[0],'YZX'));pw.copy(K).multiply(cl);S.set(CS_U[0]*m,CS_U[1],CS_U[2]).applyQuaternion(cl);S.x+=CS_C[0]*m;S.y+=CS_C[1];S.z+=CS_C[2];D.copy(r).sub(S.applyQuaternion(K));
  const d=clamp(D.length(),40,(CS_LA+CS_LB)*.998);D.normalize();P.set(...g.e);P.addScaledVector(D,-P.dot(D));if(P.lengthSq()<1e-5)P.set(m*.4,-.5,-.7).addScaledVector(D,-(m*.4*D.x-.5*D.y-.7*D.z));P.normalize();
  const x=(CS_LA*CS_LA-CS_LB*CS_LB+d*d)/(2*d),y=Math.sqrt(Math.max(0,CS_LA*CS_LA-x*x));U.copy(D).multiplyScalar(x).addScaledVector(P,y);F.copy(D).multiplyScalar(d).sub(U).normalize();U.normalize();
  const el=Math.acos(clamp(U.dot(F),-1,1));B.copy(P).addScaledVector(U,-P.dot(U)).normalize().negate();X.crossVectors(U,B);qw.setFromRotationMatrix(T.m.makeBasis(U,B,X).multiply(J.up));
  const uq=pw.invert().multiply(qw).clone();qF.copy(qw).multiply(a.setFromAxisAngle(J.e,el-J.e0));
  // 手掌：前臂轉（繞前臂）、屈伸、側彎，照同事解法的順序拆開
  h.set(...g.d).normalize();B.set(...g.n);B.addScaledVector(h,-B.dot(h));if(B.lengthSq()<1e-6)B.set(0,0,1).addScaledVector(h,-h.z);B.normalize();X.crossVectors(B,h);
  b.setFromRotationMatrix(T.m.makeBasis(h,X,B).multiply(J.hand)).premultiply(qF.invert());a.copy(J.tri).invert().multiply(b).multiply(J.tri);e.setFromQuaternion(a,'XYZ');
  return{cl:c,uq,el:[el,csTw(m*e.x),e.y,-e.z]};}
const csW=a=>a>Math.PI?a-2*Math.PI:a<-Math.PI?a+2*Math.PI:a,csSm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// 前臂轉不到的朝向（要轉超過 83 度）：愈接近背面愈往中間收。直接夾住的話，過了 180 度會從最左一格跳到最右
const csTw=x=>{x=csW(x);const a=Math.abs(x),l=CS_LIM.tw;return a<=l?x:Math.sign(x)*l*(Math.PI-a)/(Math.PI-l);};
const csKeep=(v,l,o)=>clamp(v,Math.min(-l,o),Math.max(l,o));   // 不超過人的範圍；片段本來就多的照片段
// 姿勢 q 被改成 r（位置、方向那幾欄）：把關節角度補成一致。abs＝整個換掉的姿勢：差得愈多，愈照換算出來的角度，不留片段原本的手
export function castTurn(q,r,abs){if(r===q)return q;const o={...r,L:{...r.L},R:{...r.R}};if(!csT)csInit();
  // 腰：下背的方向跟著骨盆和胸各一半
  {const Q=a=>new csL.Quaternion(...a),h0=Q(q.hq),h1=Q(r.hq),w=h0.clone().multiply(Q(q.lq)),t=h1.clone().multiply(h0.invert()).slerp(Q(r.cq).multiply(Q(q.cq).invert()),.5);o.lq=h1.clone().invert().multiply(t.multiply(w)).normalize().toArray();}
  for(const s of'LR'){const g=q[s],A=csArm(q,s),Z=csArm(r,s),E=A.uq.clone().invert().multiply(new csL.Quaternion(...g.uq)),k=abs?1-csSm(.15,.9,A.uq.angleTo(Z.uq)):1;if(k<1)E.slerp(new csL.Quaternion(),1-k);
    const d=[0,1,2,3].map(i=>(g.el[i]-A.el[i])*k),e=Z.el.map((v,i)=>v+d[i]),L=CS_LIM;
    o[s].cl=[0,1].map(i=>Z.cl[i]+(g.cl[i]-A.cl[i])*k);o[s].uq=Z.uq.multiply(E).normalize().toArray();o[s].el=[clamp(e[0],Math.min(g.el[0],.14)/* 手肘不要被拉到全直：之後貼球要靠彎的那一面決定往哪邊彎 */,2.6),csKeep(e[1],L.tw,g.el[1]),csKeep(e[2],L.fl,g.el[2]),csKeep(e[3],L.sd,g.el[3])];}
  return o;}
// 手寫的姿勢（data/bodyKeys.js，79 欄的寫法）→ 同事骨架的姿勢
export function castFrom(p){const u=clamp(1-2*(p.hq[0]**2+p.hq[2]**2),0,1)*CS_HIP,f=(v,y)=>[v[0]/CS_OLD,(v[1]-y)/CS_OLD,v[2]/CS_OLD],o={...p,hp:f(p.hp,u),lf:0,speed:0};if(!csT)csInit();
  for(const s of'LR')o[s]={...p[s],w:f(p[s].w,u),b:f(p[s].b,0),to:0};
  o.lq=new csL.Quaternion().slerp(new csL.Quaternion(...p.hq).invert().multiply(new csL.Quaternion(...p.cq)),.5).toArray();
  for(const s of'LR'){const a=csArm(o,s),L=CS_LIM;o[s].cl=a.cl;o[s].uq=a.uq.toArray();o[s].el=[a.el[0],a.el[1],clamp(a.el[2],-L.fl,L.fl),clamp(a.el[3],-L.sd,L.sd)];}
  return o;}
// 反過來：同事骨架的姿勢 → 79 欄的寫法（只換位置，給以前解手臂的算法用）
export function castToOld(p){const u=clamp(1-2*(p.hq[0]**2+p.hq[2]**2),0,1)*CS_HIP,f=(v,y)=>[v[0]*CS_OLD,v[1]*CS_OLD+y,v[2]*CS_OLD],o={...p,hp:f(p.hp,u)};for(const s of'LR')o[s]={...p[s],w:f(p[s].w,u),b:f(p[s].b,0)};return o;}
