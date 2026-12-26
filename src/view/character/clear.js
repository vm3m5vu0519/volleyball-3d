// 手不要插進自己的身體（2026-12-25，暫時版）：姿勢都算好之後，量前臂中段、手腕、指根、指尖離軀幹、頭、大腿多遠，插進去就把整隻手臂繞著肩膀往外撥
//   碰球的手（手的位置會影響擊球）不動；撥開的量做平滑，不會一格彈開。只影響畫面。檢查工具：tests/node/clip-check.mjs
import { TH } from '../renderer.js';
let CLR_=null;
const CLR_CAPS=[['Hips','Neck',.112],['Head','top',.1],['LeftUpLeg','LeftLeg',.072],['RightUpLeg','RightLeg',.072]];   // 半徑：公尺（身高 1.65 左右），乘上角色大小
const clrInit=()=>{const v=()=>new TH.Vector3();CLR_={a:v(),b:v(),p:v(),d:v(),s:v(),w:v(),need:v(),q:new TH.Quaternion(),pq:new TH.Quaternion(),C:CLR_CAPS.map(()=>[v(),v()])};};
// 指尖：中指最末端那一節（手指彎著時不會估錯位置）
const clrTip=m=>{if(m.userData.tip)return m.userData.tip;let t=m,c;while((c=t.children.find(x=>x.isBone)))t=c;return m.userData.tip=t;};
export function armClear(p,R,dt){const G=R.glb,B=G&&G.B;if(!B||!B.Head||!B.Hips||!B.Neck||window.__noclear)return;if(!CLR_)clrInit();
  const ct=R.ct?R.ct.w:0,st=R.clr||(R.clr=[new TH.Vector3(),new TH.Vector3()]);R.g.updateMatrixWorld(true);
  const wp=(n,o)=>B[n]?B[n].getWorldPosition(o):null,C=CLR_.C;
  if(!wp('Hips',C[0][0])||!wp('Neck',C[0][1]))return;const k=Math.min(1.3,Math.max(.6,C[0][0].distanceTo(C[0][1])/.47));C[0][1].lerp(C[0][0],.12);
  wp('Head',C[1][0]);CLR_.d.subVectors(C[1][0],C[0][1]).normalize();C[1][0].addScaledVector(CLR_.d,.06*k);C[1][1].copy(C[1][0]).addScaledVector(CLR_.d,.07*k);
  for(const i of [2,3]){if(!wp(CLR_CAPS[i][0],C[i][0])||!wp(CLR_CAPS[i][1],C[i][1]))return;}
  for(const i of [0,1]){const S=i?'Right':'Left',up=B[S+'Arm'],fo=B[S+'ForeArm'],ha=B[S+'Hand'],mi=B[S+'HandMiddle1'];if(!up||!fo||!ha)continue;
    CLR_.need.set(0,0,0);let worst=0;const e=CLR_.a,h=CLR_.b;fo.getWorldPosition(e);ha.getWorldPosition(h);
    for(let n=0;n<4;n++){if(n===0)CLR_.p.copy(e).lerp(h,.55);else if(n===1)CLR_.p.copy(h);else if(mi){mi.getWorldPosition(CLR_.p);if(n===3){const t=clrTip(mi);if(t!==mi)t.getWorldPosition(CLR_.p);else{CLR_.w.subVectors(CLR_.p,h);CLR_.p.addScaledVector(CLR_.w,.85);}}}else continue;const rp=(n===0?.03:n===3?.016:.024)*k;
      for(let c=0;c<4;c++){const A=C[c][0],Z=C[c][1];CLR_.d.subVectors(Z,A);const u=Math.min(1,Math.max(0,CLR_.s.subVectors(CLR_.p,A).dot(CLR_.d)/(CLR_.d.lengthSq()||1)));CLR_.w.copy(A).addScaledVector(CLR_.d,u);CLR_.s.subVectors(CLR_.p,CLR_.w);const L=CLR_.s.length(),pen=CLR_CAPS[c][2]*k+rp-.012*k-L;
        if(pen>worst){worst=pen;if(L<.03){CLR_.s.set(Math.cos(R.g.rotation.y)*(i?-1:1),0,-Math.sin(R.g.rotation.y)*(i?-1:1)).addScaledVector(CLR_.w.set(Math.sin(R.g.rotation.y),0,Math.cos(R.g.rotation.y)),1);CLR_.s.normalize();}else CLR_.s.multiplyScalar(1/L);CLR_.need.copy(CLR_.s).multiplyScalar(Math.min(pen,.16));}}}
    const free=Math.min(1,Math.max(0,1-ct*4));CLR_.need.multiplyScalar(free);
    const v=st[i];v.lerp(CLR_.need,dt>0?1-Math.exp(-dt*(CLR_.need.lengthSq()>v.lengthSq()?95:9)):0);if(v.lengthSq()<4e-6||free<=0)continue;
    // 以肩膀為中心，把手腕轉到推開後的位置
    up.getWorldPosition(CLR_.s);CLR_.p.subVectors(h,CLR_.s);const L=CLR_.p.length();if(L<.05)continue;CLR_.w.copy(CLR_.p).addScaledVector(v,1.15).normalize();CLR_.p.multiplyScalar(1/L);CLR_.q.setFromUnitVectors(CLR_.p,CLR_.w);
    up.parent.getWorldQuaternion(CLR_.pq);const Q=up.quaternion;CLR_.q.multiply(CLR_.pq);Q.premultiply(CLR_.q).premultiply(CLR_.pq.invert());up.updateMatrixWorld(true);}}
