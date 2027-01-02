// 舉手時的修正形狀（業界叫 pose space deformation）：只靠骨頭比例，手臂根部一定會留一個台階，所以骨頭算完再加一小段位移。
//   模型檔帶兩樣東西：每個點的六份份量（aEx.z＝10＋前三份、aEx.w＝後三份，各塞進一個數，cel.js 的著色器拆開）和係數（VB_cel.push，六份 × 9 個特徵 × xyz，公尺）。
//   位移只看上臂相對上胸的方向，放下手就是 0。沒帶係數的角色整段跳過。算法跟 art/three/haru-ref/src/weld.js 的 pushFeat 要一模一樣
const Z=new Array(57).fill(0);   // 沒有修正的角色用這組：19 個向量（修正形狀左 6、右 6；頭髮避開肩膀左 3、右 3；最後一個：有沒有在舉手、1＝有修正形狀）攤平的 0（three 可以直接吃數字陣列）
const AX=[47,-87,-6].map(v=>v/Math.hypot(47,87,6));   // 上臂的軸（跟 weld.js 的 AXIS 一樣）
export const pushOf=o=>o.skeleton&&o.skeleton.push||Z;
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export function pushSetup(m,ex,TH){
  const co=ex.VB_cel&&ex.VB_cel.push;if(!co)return null;const P={co,v:Array.from({length:19},()=>new TH.Vector3()),sides:[],c:new TH.Matrix4(),u:new TH.Matrix4(),d:new TH.Vector3(),t:new TH.Vector3()};
  m.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.push=P.v;if(P.sides.length)return;const B=o.skeleton.bones,at=n=>{const i=B.findIndex(b=>b.name===n);return i<0?null:{b:B[i],inv:o.skeleton.boneInverses[i]};};
    for(const[s,k]of[['L',1],['R',-1]]){const c=at('J_Bip_C_UpperChest'),u=at('J_Bip_'+s+'_UpperArm');if(c&&u){const r=new TH.Vector3().setFromMatrixPosition(P.c.copy(u.inv).invert()),q=Math.sign(r.x)||1;P.sides.push({c,u,k,i:s==='L'?0:6,j:s==='L'?12:15,r,a:new TH.Vector3(r.x-q*.062,r.y+.012,r.z)});}}});
  return P.sides.length===2?P:null;}
// 世界矩陣都算好之後呼叫
export function pushStep(P){for(const S of P.sides){const C=P.c.multiplyMatrices(S.c.b.matrixWorld,S.c.inv),c=C.elements,u=P.u.multiplyMatrices(S.u.b.matrixWorld,S.u.inv).elements,q=c[0]*c[0]+c[1]*c[1]+c[2]*c[2];
  // 上臂自己的軸現在指哪裡，換到上胸座標；右邊左右鏡射後跟左邊用同一套係數。一定要用真正的軸（放下時斜向外約 30 度），用「正下方」的話上臂一自轉就算偏
  const X=AX[0]*S.k,a0=u[0]*X+u[4]*AX[1]+u[8]*AX[2],a1=u[1]*X+u[5]*AX[1]+u[9]*AX[2],a2=u[2]*X+u[6]*AX[1]+u[10]*AX[2];
  const x=(c[0]*a0+c[1]*a1+c[2]*a2)/q*S.k,y=(c[4]*a0+c[5]*a1+c[6]*a2)/q,z=(c[8]*a0+c[9]*a1+c[10]*a2)/q,h=sm(-.2,.75,y),f=[h,h*x,h*z,h*h,h*h*z,h*x*x,h*z*z,h*x*z,h*h*x];
  for(let b=0;b<6;b++){const K=P.co[b],t=P.t.set(0,0,0);for(let i=0;i<K.length;i++){t.x+=f[i]*K[i][0];t.y+=f[i]*K[i][1];t.z+=f[i]*K[i][2];}t.x*=S.k;
    P.v[S.i+b].set(c[0]*t.x+c[4]*t.y+c[8]*t.z,c[1]*t.x+c[5]*t.y+c[9]*t.z,c[2]*t.x+c[6]*t.y+c[10]*t.z);}
  // 頭髮避開肩膀：脖子根→肩關節這條線（世界座標），手舉起來才有作用。著色器把離肩膀太近的頭髮修成尖髮尾，不會被肩膀切平
  P.v[S.j].copy(S.a).applyMatrix4(P.c);P.v[S.j+1].copy(S.r).applyMatrix4(P.u);P.v[S.j+2].set(sm(-.5,.3,y),0,0);}P.v[18].set(Math.max(P.v[14].x,P.v[17].x),1,0);}
