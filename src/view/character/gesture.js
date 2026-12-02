// 手勢收尾：動作本來只擺肩膀、手肘的角度，同一組角度套到手臂長短、肩寬不同的模型上，手停的位置都不一樣（拍手時兩手交叉、蓋住臉）。
// 這裡在看得到的模型骨頭上解 IK，讓手真的到該到的地方。只影響畫面。
//   2026-12-02 使用者：「跑步，拍手的動作很奇怪」。截圖比較：tests/node/motion-skins.mjs
import { clamp } from '../../core/math.js';
import { TH } from '../renderer.js';
let V=null;
const init=()=>{const v=()=>new TH.Vector3(),q=()=>new TH.Quaternion();V={s:v(),e:v(),p:v(),a:v(),b:v(),ax:v(),w:v(),c:v(),x:v(),y:v(),z:v(),f:v(),n:v(),t:v(),k:v(),q:q(),q1:q(),q2:q(),pq:q(),m1:new TH.Matrix4(),m2:new TH.Matrix4(),T:[v(),v()],sv:[[q(),q(),q()],[q(),q(),q()]]};};
// 把骨頭在世界座標裡多轉 q
function rotW(b,q){b.parent.getWorldQuaternion(V.pq);b.getWorldQuaternion(V.q1);V.q1.premultiply(q);b.quaternion.copy(V.pq.invert()).multiply(V.q1);b.updateMatrixWorld(true);}
// 手掌中心：手腕往中指根部 70%
function palm(C,out){C.h.getWorldPosition(out);if(C.m){C.m.getWorldPosition(V.w);out.lerp(V.w,.7);}return out;}
// 兩節骨 IK：手掌中心移到 T；手肘朝 pole 那一側（世界方向）
function reach(C,T,pole){
  C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);palm(C,V.p);
  const l1=V.s.distanceTo(V.e),l2=V.e.distanceTo(V.p),d=clamp(V.s.distanceTo(T),Math.abs(l1-l2)+.01,l1+l2-.002);
  V.a.subVectors(V.s,V.e).normalize();V.b.subVectors(V.p,V.e).normalize();
  const a0=Math.acos(clamp(V.a.dot(V.b),-1,1)),a1=Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1));
  V.ax.crossVectors(V.a,V.b);if(V.ax.lengthSq()<1e-6)V.ax.set(1,0,0).applyQuaternion(C.f.getWorldQuaternion(V.q1));V.ax.normalize();
  if(Math.abs(a1-a0)>1e-4){V.q.setFromAxisAngle(V.ax,a1-a0);rotW(C.f,V.q);}
  C.u.getWorldPosition(V.s);palm(C,V.p);V.a.subVectors(V.p,V.s).normalize();V.b.subVectors(T,V.s).normalize();V.q.setFromUnitVectors(V.a,V.b);rotW(C.u,V.q);
  // 手肘繞「肩→目標」這條軸轉到 pole 那一側
  C.f.getWorldPosition(V.e);V.a.subVectors(V.e,V.s);V.a.addScaledVector(V.b,-V.a.dot(V.b));V.k.copy(pole).addScaledVector(V.b,-pole.dot(V.b));
  if(V.a.lengthSq()>1e-6&&V.k.lengthSq()>1e-6){V.a.normalize();V.k.normalize();const th=Math.atan2(V.ax.crossVectors(V.a,V.k).dot(V.b),V.a.dot(V.k));V.q.setFromAxisAngle(V.b,th);rotW(C.u,V.q);}}
// 手掌轉到：手指朝 f、掌心朝 n（世界方向；L＝rig.js 記下的這隻手的手指方向和掌心方向）
function aimHand(H,L,f,n){V.c.crossVectors(L.fl,L.nl);V.m1.makeBasis(L.fl,L.nl,V.c);V.t.crossVectors(f,n);V.m2.makeBasis(f,n,V.t);V.m2.multiply(V.m1.transpose());V.q.setFromRotationMatrix(V.m2);
  H.parent.getWorldQuaternion(V.pq);H.quaternion.copy(V.pq.invert().multiply(V.q));H.updateMatrixWorld(true);}
// 手掌朝向：第 i 隻手（0＝骨架左臂、1＝骨架右臂＝擊球手，跟 contact.js armChain 同一個順序）的掌心轉向世界方向 n（會先扣掉前臂方向的分量），k＝比例。
//   前臂沿自己的軸轉六成、剩下的給手腕（跟墊球平台同一個做法，手腕不會擰成糖果紙）；snap＝手腕往掌心方向壓幾弧度
export function palmAim(R,i,nx,ny,nz,k,snap){const G=R.glb,B=G&&G.B;if(!B||!G.hand||!(k>.001))return;if(!V)init();
  const s=i?'Left':'Right',F=B[s+'ForeArm'],H=B[s+'Hand'],L=G.hand[s];if(!F||!H||!L)return;
  F.getWorldPosition(V.e);H.getWorldPosition(V.p);V.a.subVectors(V.p,V.e).normalize();
  V.n.set(nx,ny,nz);V.n.addScaledVector(V.a,-V.n.dot(V.a));if(V.n.lengthSq()<1e-4)return;V.n.normalize();
  H.getWorldQuaternion(V.q2);V.c.copy(L.nl).applyQuaternion(V.q2);V.c.addScaledVector(V.a,-V.c.dot(V.a));
  if(V.c.lengthSq()>1e-6){V.c.normalize();const th=Math.atan2(V.ax.crossVectors(V.c,V.n).dot(V.a),V.c.dot(V.n));V.q.setFromAxisAngle(V.a,th*.6*k);rotW(F,V.q);}
  const t=snap||0;V.f.copy(V.a).multiplyScalar(Math.cos(t)).addScaledVector(V.n,Math.sin(t));V.b.copy(V.n).multiplyScalar(Math.cos(t)).addScaledVector(V.a,-Math.sin(t));
  H.getWorldQuaternion(V.q2);V.c.crossVectors(L.fl,L.nl);V.m1.makeBasis(L.fl,L.nl,V.c);V.t.crossVectors(V.f,V.b);V.m2.makeBasis(V.f,V.b,V.t);V.m2.multiply(V.m1.transpose());V.q.setFromRotationMatrix(V.m2);
  V.q2.slerp(V.q,k);H.parent.getWorldQuaternion(V.pq);H.quaternion.copy(V.pq.invert().multiply(V.q2));H.updateMatrixWorld(true);}
// 拍手：兩隻手掌在胸前相對、合起來又分開。t＝開始拍了幾秒（animator.js 的慶祝動作給的；<0＝沒有在拍）
//   位置照這個模型自己的肩膀和手臂長度算，所以每個角色都拍在胸前、不會蓋到臉
export function clapIK(R,t,dt){const G=R.glb,B=G&&G.B;if(!B)return;if(!V)init();
  const on=t>=0;R.clapW=clamp((R.clapW||0)+(on?dt/.22:-dt/.15),0,1);if(on)R.clapT=t;const w0=R.clapW;if(w0<=0)return;const w=w0*w0*(3-2*w0);
  const C=['Left','Right'].map(s=>({u:B[s+'Arm'],f:B[s+'ForeArm'],h:B[s+'Hand'],m:B[s+'HandMiddle1']||null,L:G.hand&&G.hand[s]}));
  C.forEach((c,i)=>{V.sv[i][0].copy(c.u.quaternion);V.sv[i][1].copy(c.f.quaternion);V.sv[i][2].copy(c.h.quaternion);});
  V.x.set(1,0,0).transformDirection(R.g.matrixWorld);V.z.set(0,0,1).transformDirection(R.g.matrixWorld);V.y.set(0,1,0);   // x＝角色的左邊、z＝前面
  C[0].u.getWorldPosition(V.s);C[1].u.getWorldPosition(V.e);C[0].f.getWorldPosition(V.p);C[0].h.getWorldPosition(V.w);
  const arm=V.s.distanceTo(V.p)+V.p.distanceTo(V.w),mid=V.c.addVectors(V.s,V.e).multiplyScalar(.5).clone();
  // 兩掌之間的距離：|sin| 讓合起來的那一下是尖的（拍到就彈開），每秒約 2 下
  const gap=.02+.11*Math.abs(Math.sin((R.clapT||0)*6.5)),ctr=mid.addScaledVector(V.z,arm*.52).addScaledVector(V.y,-arm*.16);
  V.f.copy(V.z).multiplyScalar(.72).addScaledVector(V.y,.69).normalize();
  C.forEach((c,i)=>{const s=i?-1:1;V.T[i].copy(ctr).addScaledVector(V.x,s*gap);V.n.copy(V.x).multiplyScalar(-s);const pole=V.k.clone().copy(V.x).multiplyScalar(s*.75).addScaledVector(V.y,-1).addScaledVector(V.z,-.2).normalize();
    for(let k=0;k<2;k++){reach(c,V.T[i],pole);if(c.L){V.n.copy(V.x).multiplyScalar(-s);aimHand(c.h,c.L,V.f,V.n);}}
    if(w<1){c.u.quaternion.copy(V.q2.copy(V.sv[i][0]).slerp(c.u.quaternion,w));c.f.quaternion.copy(V.q2.copy(V.sv[i][1]).slerp(c.f.quaternion,w));c.h.quaternion.copy(V.q2.copy(V.sv[i][2]).slerp(c.h.quaternion,w));c.u.updateMatrixWorld(true);}});}
