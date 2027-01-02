// 舉手時的修正形狀（業界叫 pose space deformation）：只靠骨頭比例，手臂根部一定會留一個台階，所以骨頭算完再加一小段位移。
//   模型檔帶一張表（VB_cel.push）：一列一個點、18 個位移。這裡轉成資料貼圖，頂點用 aEx.z＝10＋列號去查（cel.js 的 bent），再乘上 18 個份量加起來。份量看上臂現在的方向和自轉離哪幾個學過的姿勢近（push.at 學過的方向 3 個數＋自轉 3 個數、push.co 係數）。
//   位移只看上臂相對上胸的方向，放下手就是 0。沒帶表的角色整段跳過。算法跟 art/three/haru-ref/src/weld.js 的 armOut、pushNear 要一模一樣（NEAR＝2、TWIST＝.6325）
const Z=new Array(81).fill(0);   // 沒有修正的角色用這組：27 個向量（修正形狀左 9、右 9：上胸的三個軸、18 個份量；頭髮避開肩膀左 3、右 3；最後一個：有沒有在舉手、1＝有修正形狀；最後兩個：左右上臂現在指的方向）攤平的 0（three 可以直接吃數字陣列）
const AX=[47,-87,-6].map(v=>v/Math.hypot(47,87,6));   // 上臂的軸（跟 weld.js 的 AXIS 一樣）
export const pushOf=o=>o.skeleton&&o.skeleton.push||Z,bendOf=o=>o.skeleton&&o.skeleton.bend||null;
// 資料貼圖：一排 56 列 × 18 格，位移和法線的修正交錯放（偶數列位移、奇數列法線；舊模型檔沒有法線就是 0）。同一個模型檔只做一次
const BW=1008;function bendTex(src,d,TH){while(src.from)src=src.from;/* 脫掉外套那種：回頭找原本的檔 */if(src.bendT)return src.bendT;const p=src.parser,bin=p.extensions.KHR_binary_glTF.body,b=p,get=v=>{const o=b.json.bufferViews[v].byteOffset||0;return new Int16Array(bin.slice(o,o+d.n*108));},H=Math.ceil(d.n*2/56),f=new Float32Array(BW*H*4);
  for(const[v,m,o]of[[d.view,d.k,0],[d.nview,d.nk,18]])if(v!==undefined){const s=get(v);for(let r=0;r<d.n;r++)for(let i=0;i<18;i++)for(let k=0;k<3;k++)f[(r*36+o+i)*4+k]=s[(r*18+i)*3+k]*m;}const t=new TH.DataTexture(f,BW,H,TH.RGBAFormat,TH.FloatType);t.needsUpdate=true;return src.bendT=t;}
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export function pushSetup(m,ex,TH,src){
  const d=ex.VB_cel&&ex.VB_cel.push;if(!d||!d.n)return null;const T=bendTex(src,d,TH),P={at:d.at,co:d.co,f:new Float64Array(18),v:Array.from({length:27},()=>new TH.Vector3()),sides:[],c:new TH.Matrix4(),u:new TH.Matrix4(),d:new TH.Vector3()};
  m.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.push=P.v;o.skeleton.bend=T;if(P.sides.length)return;const B=o.skeleton.bones,at=n=>{const i=B.findIndex(b=>b.name===n);return i<0?null:{b:B[i],inv:o.skeleton.boneInverses[i]};};
    for(const[s,k]of[['L',1],['R',-1]]){const c=at('J_Bip_C_UpperChest'),u=at('J_Bip_'+s+'_UpperArm');if(c&&u){const r=new TH.Vector3().setFromMatrixPosition(P.c.copy(u.inv).invert()),q=Math.sign(r.x)||1;P.sides.push({c,u,k,i:s==='L'?0:9,j:s==='L'?18:21,r,a:new TH.Vector3(r.x-q*.062,r.y+.012,r.z)});}}});
  return P.sides.length===2?P:null;}
// 世界矩陣都算好之後呼叫
export function pushStep(P){for(const S of P.sides){const C=P.c.multiplyMatrices(S.c.b.matrixWorld,S.c.inv),c=C.elements,u=P.u.multiplyMatrices(S.u.b.matrixWorld,S.u.inv).elements,q=c[0]*c[0]+c[1]*c[1]+c[2]*c[2];
  // 上臂自己的軸現在指哪裡，換到上胸座標；右邊左右鏡射後跟左邊用同一套係數。一定要用真正的軸（放下時斜向外約 30 度），用「正下方」的話上臂一自轉就算偏
  const X=AX[0]*S.k,a0=u[0]*X+u[4]*AX[1]+u[8]*AX[2],a1=u[1]*X+u[5]*AX[1]+u[9]*AX[2],a2=u[2]*X+u[6]*AX[1]+u[10]*AX[2];
  const x=(c[0]*a0+c[1]*a1+c[2]*a2)/q*S.k,y=(c[4]*a0+c[5]*a1+c[6]*a2)/q,z=(c[8]*a0+c[9]*a1+c[10]*a2)/q,h=sm(.93,.62,x*AX[0]+y*AX[1]+z*AX[2])*(1-sm(.1,.45,z)*sm(-.05,-.4,y)),tw=.6325/q,t0=(c[0]*u[8]+c[1]*u[9]+c[2]*u[10])*tw*S.k,t1=(c[4]*u[8]+c[5]*u[9]+c[6]*u[10])*tw,t2=(c[8]*u[8]+c[9]*u[9]+c[10]*u[10])*tw,f=P.f.fill(0);if(h>0)for(let i=0;i<P.at.length;i++){const p=P.at[i],w=h*Math.exp(-2*((p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2+(p[3]-t0)**2+(p[4]-t1)**2+(p[5]-t2)**2));if(w>1e-4)for(let b=0;b<18;b++)f[b]+=w*P.co[i][b];}
  for(let b=0;b<3;b++)P.v[S.i+b].set(c[b*4],c[b*4+1],c[b*4+2]).multiplyScalar(b?1:S.k);for(let b=0;b<6;b++)P.v[S.i+3+b].set(f[b*3],f[b*3+1],f[b*3+2]);
  // 頭髮避開肩膀：脖子根→肩關節這條線（世界座標），手舉起來才有作用。著色器把離肩膀太近的頭髮修成尖髮尾，不會被肩膀切平
  P.v[S.j].copy(S.a).applyMatrix4(P.c);P.v[S.j+1].copy(S.r).applyMatrix4(P.u);P.v[S.j+2].set(sm(-.5,.3,y),0,0);P.v[S.i?26:25].set(a0,a1,a2).normalize();}P.v[24].set(Math.max(P.v[20].x,P.v[23].x),1,0);}
