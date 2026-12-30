// 手離球還差一點時，整個身體一起分擔（2026-12-30）：骨盆高低 → 軀幹轉、傾 → 鎖骨 → 手臂，最後才平移整個人。
//   以前差多少就把整個人平移多少，碰球前幾格像被球吸過去；真人是腰、肩、手一起湊。
//   只給「片段裡有球」的碰球用（墊球、托球、攔網、撲救）；扣球、發球不經過這裡，空中瞄準的手感不變。只改骨頭，不碰模擬。單位公尺
import { clamp } from '../../core/math.js';
import { footRoll } from './footRoll.js';

// 每種碰球：hip［往下、往上最多讓骨盆動多少］與佔幾成、turn 軀幹最多轉幾度、arm 手臂吸收多少（差距在這個範圍內幾乎不平移）
export const BR_SET={bump:{hip:[.2,.05],hk:.6,turn:9,arm:.1},over:{hip:[.3,.07],hk:1,turn:8,arm:.1},block:{hip:[0,0],hk:0,turn:12,arm:.13},dig:{hip:[0,0],hk:0,turn:13,arm:.2}};
let brT_=null;const brTmp=()=>brT_||(brT_={D:new THREE.Vector3(),r:new THREE.Vector3(),w:new THREE.Vector3(),e:new THREE.Vector3(),a:new THREE.Vector3(),b:new THREE.Vector3(),c:new THREE.Vector3(),q:new THREE.Quaternion(),p:new THREE.Quaternion(),k:new THREE.Quaternion()});
const brSoft=(x,m)=>x<=0?0:m*(1-Math.exp(-x/m));
// D＝手要移動多少（已經扣掉腳步還會走到的）。算出：O.hip 骨盆高低、O.turn 軀幹轉動（軸×弧度）、O.move 平移、O.arm 留給手臂的
export function reachPlan(R,mode,D,ground,O){const t=brTmp(),S=BR_SET[mode],b=R.glb.body.b;O.hip=ground?clamp(D.y*S.hk,-S.hip[0],S.hip[1]):0;t.D.copy(D);t.D.y-=O.hip;
  // 腰到兩手中間的力臂：垂直力臂的方向靠轉軀幹就能送過去，順著力臂的方向（往前伸）只能靠手和平移
  b.handL.getWorldPosition(t.a);b.handR.getWorldPosition(t.b);t.r.copy(t.a).add(t.b).multiplyScalar(.5);b.spine2.getWorldPosition(t.c);t.r.sub(t.c);const l=Math.max(.09,t.r.lengthSq());
  O.turn.crossVectors(t.r,t.D).multiplyScalar(.6/l);const a=O.turn.length();if(a>1e-5)O.turn.multiplyScalar(brSoft(a,S.turn/57.3)/a);
  t.w.crossVectors(O.turn,t.r);O.arm.copy(t.D).sub(t.w);const e=O.arm.length(),m=e>1e-5?(Math.sqrt(e*e+S.arm*S.arm)-S.arm)/e:0;O.move.copy(O.arm).multiplyScalar(m);O.arm.sub(O.move);return O;}
// 軀幹轉 v（世界座標的軸×弧度）：腰、背四節平分，脖子往回轉六成，眼睛還是看著球
const BR_BONES=[['spine',.25],['spine2',.25],['chest',.25],['chest2',.25],['neck',-.35],['head',-.25]];
export function turnTrunk(R,v){const a=v.length();if(a<.002)return;const t=brTmp(),b=R.glb.body.b;t.w.copy(v).multiplyScalar(1/a);b.spine.parent.updateWorldMatrix(true,false);
  // 每一節都繞同一根世界軸轉，先轉的不影響後面的算法：各自用轉之前的世界方向換算就好，最後更新一次
  for(const[n,k]of BR_BONES){const o=b[n];o.parent.getWorldQuaternion(t.p);t.k.copy(t.p).invert();t.q.setFromAxisAngle(t.w,a*k).multiply(t.p).premultiply(t.k);o.quaternion.premultiply(t.q);}
  b.spine.updateMatrixWorld(true);}
// 鎖骨跟著手要去的方向抬、往前送一點（最多 9 度）
export function turnClavicle(R,s,from,to){const t=brTmp(),o=R.glb.body.b['clavicle'+s];o.getWorldPosition(t.c);t.r.subVectors(from,t.c);t.e.subVectors(to,from);const l=t.r.lengthSq();if(l<.01)return;t.w.crossVectors(t.r,t.e).multiplyScalar(.4/l);const a=t.w.length();if(a<.002)return;
  t.w.multiplyScalar(1/a);t.q.setFromAxisAngle(t.w,brSoft(a,9/57.3));o.parent.getWorldQuaternion(t.p);t.k.copy(t.p).invert();o.quaternion.premultiply(t.q.multiply(t.p).premultiply(t.k));o.updateMatrixWorld(true);}

// ---- 身體動了以後把腳放回原地：腳掌前緣釘住，腳踝勾到底就抬腳跟（footRoll.js）
const brV3=v=>[v.x,v.y,v.z];
export function footMark(R,s,F){const t=brTmp(),b=R.glb.body.b,h=b['upperLeg'+s].getWorldPosition(t.a),k=b['lowerLeg'+s].getWorldPosition(t.b),f=b['foot'+s];F.h=F.h||[];b['toe'+s].getWorldPosition(F.toe||(F.toe=new THREE.Vector3()));f.getWorldQuaternion(F.q||(F.q=new THREE.Quaternion()));f.getWorldPosition(t.c);
  F.a=h.distanceTo(k);F.c=k.distanceTo(t.c);F.pole=[k.x*2-h.x-t.c.x,k.y*2-h.y-t.c.y,k.z*2-h.z-t.c.z];F.lt=brV3(t.r.subVectors(F.toe,t.c).applyQuaternion(t.q.copy(F.q).invert()));return F;}
// ankle(目標, 方向)＝把腳踝放到那裡的函式（contact.js 的兩節骨解法）；px＝一公尺幾像素
export function footPin(R,s,F,px,ankle){const t=brTmp(),b=R.glb.body.b,h=b['upperLeg'+s].getWorldPosition(t.a),P=v=>v.map(x=>x*px),g0={b:P(brV3(F.toe)),fq:[F.q.x,F.q.y,F.q.z,F.q.w],k:F.pole,to:0};g0.b[1]=Math.max(g0.b[1],0);
  const g=footRoll(P(brV3(h)),g0,F.a*px,F.c*px,P(F.lt),0);t.q.set(g.fq[0],g.fq[1],g.fq[2],g.fq[3]);t.e.set(F.lt[0],F.lt[1],F.lt[2]).applyQuaternion(t.q);t.b.copy(F.toe).sub(t.e);ankle(t.b,t.q);
  if(g.to>.01){const o=b['toe'+s];o.quaternion.multiply(t.k.set(-Math.sin(g.to/2),0,0,Math.cos(g.to/2)));o.updateMatrixWorld(true);}}
