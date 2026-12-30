// 展示用的動作（展示台、「模型與動作」頁的「展示」）：主待機循環＋呼吸＋重心微移、閒置小動作、選中反應。
//   跟比賽的動作完全分開：比賽走 animator.js 的 poseRig，這裡不呼叫它，也不改它的任何狀態。
//   站姿資料在 data/showPose.js；同事的 pose（站姿）、spin（指尖轉球）原封不動從 data/bio.js 讀，調整只加在上面。
//   每一格：身體（骨盆、胸、頭、腳）→ 先擺一次量出軀幹在哪 → 手貼到軀幹上的位置 → 再擺一次 → 腿精算（踩地的腳不動）→ 手指、輔助骨頭、球
import { clamp, lerp } from '../core/math.js';
import { BIO } from '../data/bio.js';
import { TEMP_SKINS } from '../data/skins.js';
import { SHOW_POSE } from '../data/showPose.js';
import { castAux, castSetup } from './cast/cast.js';
import { castLib } from './cast/upstream/motion.js';
import { bodyPose, mirrorBody } from './character/bodyMotion.js';
import { faceDrive } from './character/faceMotion.js';
import { vrmPost } from './character/vrmRuntime.js';
import { TH } from './renderer.js';

const RAD=Math.PI/180,LOOP=10,BALL_R=37;   // 主待機一輪 10 秒；球的半徑（像素）
let lib=null;const shLib=()=>lib||(lib=castLib(TH,BIO));
const V=()=>new TH.Vector3(),Q=()=>new TH.Quaternion(),sm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const EU=(p,y,r)=>Q().setFromEuler(new TH.Euler(p*RAD,y*RAD,r*RAD,'YXZ')),qa=q=>[q.x,q.y,q.z,q.w],unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
// 這個外觀是哪個角色（同一個人的別套外觀也算）→ 用誰的站姿
export function showOf(p){const s=TEMP_SKINS.find(x=>x.id===p.skinId),b=s&&!s.ch&&s.of?TEMP_SKINS.find(x=>x.id===s.of):s,id=b&&b.ch||p.ch&&p.ch.id;return SHOW_POSE[id]?id:'_';}

// 幾個關鍵值之間的平滑曲線：照前後兩段的斜率取，停住的地方不會衝過頭再彈回來
function curve(K,t){const n=K.length;if(t<=K[0].t)return K[0].v;if(t>=K[n-1].t)return K[n-1].v;let i=0;while(t>K[i+1].t)i++;const a=K[i],b=K[i+1],h=b.t-a.t,x=(t-a.t)/h,x2=x*x,x3=x2*x;
  const sl=(p,q,j)=>(q.v[j]-p.v[j])/(q.t-p.t),tan=(k,j)=>{if(k<1||k>n-2)return 0;const u=sl(K[k-1],K[k],j),w=sl(K[k],K[k+1],j);return u*w<=0?0:2*u*w/(u+w);};
  return a.v.map((v,j)=>v*(2*x3-3*x2+1)+b.v[j]*(3*x2-2*x3)+h*(tan(i,j)*(x3-2*x2+x)+tan(i+1,j)*(x3-x2)));}
// 小動作裡某個部位的曲線；沒提到這個部位就回 null
function track(A,t,k,n){if(!A.keys)return null;const L=A.keys.filter(x=>x[k]!==undefined);if(!L.length)return null;const z=Array(n).fill(0);return curve([{t:0,v:z},...L.map(x=>({t:x.t,v:n===1?[x[k]]:x[k]})),{t:A.len,v:z}],t);}

// 換動作的銜接：記下跟新動作差多少、正在用多快的速度變化，平滑收到 0，姿勢和速度都不跳
class Join{constructor(qs){this.qs=qs;this.D=null;this.x=9;this.len=.3;}
  step(T,dt,cut,len){const n=T.length;if(!this.D){this.D=T.slice();this.V=T.map(()=>0);this.O=T.map(()=>0);this.W=T.map(()=>0);return T;}
    const D=this.D;for(const b of this.qs){let d=0;for(let i=b;i<b+4;i++)d+=T[i]*D[i];if(d<0)for(let i=b;i<b+4;i++)T[i]=-T[i];}
    if(cut){this.x=0;this.len=len;for(let i=0;i<n;i++){const o=this.O[i]=D[i]-T[i],m=2.6*Math.abs(o)/len;this.W[i]=o*this.V[i]<0?clamp(this.V[i],-m,m):this.V[i]*.35;}}
    this.x+=dt;const L=this.len,x=this.x/L,P=T.slice();if(x<1){const h=1-x,a=h*h*h*(1+3*x+6*x*x),b=x*h*h*h*(1+3*x)*L;for(let i=0;i<n;i++)P[i]+=this.O[i]*a+this.W[i]*b;}
    if(dt>0)for(let i=0;i<n;i++)this.V[i]=(P[i]-D[i])/dt;this.D=P;return P;}
  get left(){const x=this.x/this.len;return x<1?1-sm(0,1,x):0;}}

export class Showcase{
  constructor(R,p){this.R=R;this.p=p;this.ch=showOf(p);this.S=SHOW_POSE[this.ch];this.Y=R.glb&&R.glb.body||null;this.ok=!!this.Y;this.T=0;this.act=null;this.last=-1;this.look=0;this.lookTo=0;this.still=false;this.seed=(p.num|0)*7919+17;
    this.ball={on:false,p:V(),r:0,spin:0};this.jb=new Join([3,7,11,18,28]);this.ja=new Join([]);this.wait=this.gap();if(!this.ok)return;
    this.K=this.Y.u*R.glb.m.scale.x;this.eyes=['L','R'].map(s=>R.glb.m.getObjectByName(`J_Adj_${s}_FaceEye`)).filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));this.eye=0;}
  rnd(){this.seed=(this.seed*16807)%2147483647;return(this.seed&0xffff)/65536;}
  gap(){return 9+5*this.rnd();}   // 站 9～14 秒播一個小動作
  // 可以單獨播的段落：[代號, 秒數, 是不是循環]
  segs(){return[['idle',LOOP,1],...this.S.acts.map((a,i)=>['act'+i,this.lenOf(a),0]),['pick',this.S.pick.len,0]];}
  seg(k){return k==='idle'?null:k==='pick'?this.S.pick:this.S.acts[+k.slice(3)]||null;}
  lenOf(a){return a.clip?shLib().CLIPS[a.clip].dur-1/60:a.len;}
  go(a,k){this.act=a?{a,k,t:0}:null;this.cut=true;}
  pick(){if(this.ok&&!this.still)this.go(this.S.pick,'pick');}
  // 展示台用：自己決定現在播什麼
  update(dt){if(!this.ok)return;this.T+=dt;const A=this.act;let cut=this.cut;this.cut=false;
    if(A){A.t+=dt;if(A.t>=this.lenOf(A.a)){cut=!!A.a.clip;this.act=null;this.wait=this.gap();}}
    else if(!this.still&&(this.wait-=dt)<=0){const n=this.S.acts.length;let i=this.last<0?Math.floor(this.rnd()*n):(this.last+1)%n;this.last=i;this.act={a:this.S.acts[i],k:'act'+i,t:0};cut=!!this.act.a.clip;}
    this.look+=(this.lookTo-this.look)*(1-Math.exp(-dt*3.5));this.pose(this.act?this.act.a:null,this.act?this.act.t:0,dt,cut);}
  // 「模型與動作」頁用：直接擺某一段的第幾秒（拖時間軸、慢動作都可以）
  at(k,t,dt,cut){if(!this.ok)return;const a=this.seg(k);this.act=a?{a,k,t}:null;if(!a)this.T=t;this.pose(a,a?Math.min(t,this.lenOf(a)):0,dt,cut);}
  // 從別的動作接過來（q＝那個動作的姿勢）
  from(q){if(!this.ok||!q||!q.hq)return;this.jb.D=this.flatB(q);this.jb.V=this.jb.D.map(()=>0);this.jb.O=this.jb.V.slice();this.jb.W=this.jb.V.slice();this.ja.D=[...this.flatA(q.L),...this.flatA(q.R)];this.ja.V=this.ja.D.map(()=>0);this.ja.O=this.ja.V.slice();this.ja.W=this.ja.V.slice();this.cut=true;}
  flatB(q){return[...q.hp,...q.hq,...q.cq,...q.nq,...q.L.b,...q.L.fq,...q.L.k,...q.R.b,...q.R.fq,...q.R.k,q.up||0];}
  flatA(g){return[...g.w,...unit(g.e),...unit(g.d),...unit(g.n),g.curl,g.fan,g.pt||0,g.v||0,g.th||0];}

  // ---- 身體：骨盆、胸、頭、兩腳。循環裡的微動全部是 10 秒的整數倍週期，接縫天生是 0
  body(a,t){const S=this.S,T=this.T,w=2*Math.PI/LOOP,C=shLib().CLIPS,clip=a&&a.clip||S.clip;let q;
    if(clip){q=C[clip].pose(a&&a.clip?t:T%LOOP);this.cb=q.ball;if(S.mirror){const b=q.ball;q=mirrorBody(q);this.cb={...b,p:[-b.p[0],b.p[1],b.p[2]]};}
      // 片段裡腳會漂 0.7 公分：展示時站的位置固定用站姿第 0 秒的腳
      if(!this.F){const f=C[S.clip].pose(0),g=S.mirror?mirrorBody(f):f;this.F={L:{b:g.L.b.slice(),fq:g.L.fq},R:{b:g.R.b.slice(),fq:g.R.fq}};this.F.L.b[1]=this.F.R.b[1]=7;}
      q={...q,L:{...q.L,...this.F.L},R:{...q.R,...this.F.R}};}
    else{const f=s=>{const F=S.feet[s];return{b:F.slice(0,3),fq:qa(EU(0,F[3],0)),k:S['k'+s]};};q={hp:S.hp.slice(),hq:qa(EU(...S.h)),cq:qa(EU(...S.c)),nq:qa(EU(...S.n)),L:f('L'),R:f('R')};this.cb=null;}
    // 重心微移：骨盆慢慢漂，胸往反方向補回來，頭晚一點跟上
    const m=S.sway===undefined?1:S.sway,sx=Math.sin(w*T)+.35*Math.sin(2*w*T+1.1),lag=Math.sin(w*T-.5)+.35*Math.sin(2*w*T+.5),br=Math.sin(3*w*T),br2=Math.sin(3*w*T-.55),k=clip?.7:1;
    const D={hp:[4*m*k*sx,.6*br,2*m*Math.sin(w*T+2)],h:[.3*sx*m,1.1*m*k*sx,-.55*m*k*sx],c:[-1.15*br,-1.3*m*k*sx,.8*m*k*lag],n:[.5*br2+.9*m*Math.sin(2*w*T+.4),2.2*m*lag,1.2*m*Math.sin(w*T-1.1)]};let up=.024*br;
    if(clip&&S.n)D.n=D.n.map((v,i)=>v+S.n[i]);
    if(a&&!a.clip){for(const c of['hp','h','c','n']){const x=track(a,t,c,3);if(x)D[c]=D[c].map((v,i)=>v+x[i]);}const u=track(a,t,'up',1);if(u)up+=u[0];
      for(const s of'LR'){const x=track(a,t,'f'+s,5);if(x){const g=q[s];g.b=[g.b[0]+x[0],g.b[1]+x[1],g.b[2]+x[2]];const f=Q().set(...g.fq),e=EU(x[4],0,0);g.fq=qa(EU(0,x[3],0).multiply(f).multiply(e));}}}
    {const k=a&&a.keys&&track(a,t,'k',2);if(k)for(const[s,i]of[['L',0],['R',1]])q[s]={...q[s],k:[q[s].k[0]+k[i],q[s].k[1],q[s].k[2]]};}
    // 臉朝著鏡頭：頭多轉一點、胸少轉一點
    D.n[1]+=this.look*.8;D.c[1]+=this.look*.15;
    // 骨盆高度：k 站姿給「想站多直」，下面會自動降到腿搆得到
    q.hp=q.hp.map((v,i)=>v+D.hp[i]);const add=(o,d)=>qa(EU(...d).multiply(Q().set(...o)));q.hq=add(q.hq,D.h);q.cq=add(q.cq,D.c);q.nq=add(q.nq,D.n);q.up=up;return q;}

  // ---- 手：把「貼在哪一節骨頭上」換成這一格的位置
  frame(at){const o=this.Y.S[at];return o.matrixWorld;}
  arm(g,M){const Y=this.Y,m=M||this.frame(g.at),w=V().set(...g.w).applyMatrix4(m),d=v=>V().set(...v).transformDirection(m).toArray();return{w:[w.x,w.y-Y.riseW,w.z],e:d(g.e),d:d(g.d),n:d(g.p),curl:g.g[0],fan:g.g[1],pt:g.pt||0,v:g.v||0,th:g.th||0};}
  arms(a,t,raw){const o={},S=this.S;for(const s of'LR'){const base=()=>S[s]&&!(a&&a.clip)?this.arm(S[s]):raw[s],b=this.flatA(base());let v=b;
      if(a&&a.keys){const L=a.keys.filter(x=>x[s]);if(L.length)v=curve([{t:0,v:b},...L.map(x=>({t:x.t,v:this.flatA(this.arm({v:S[s]&&S[s].v||0,...x[s]}))})),{t:a.len,v:b}],t);}// 垂著的手慢半拍跟著身體晃
      if(S[s]&&S[s].at==='chest2'&&S[s].w[1]<-110&&!(a&&a.clip)){const w=2*Math.PI/LOOP;v=v.slice();v[0]+=1.4*Math.sin(w*this.T-.9);v[2]+=2.6*Math.sin(2*w*this.T-.7+(s==='L'?0:1));}o[s]=v;}return[...o.L,...o.R];}

  pose(a,t,dt,cut){const R=this.R,Y=this.Y,S=Y.S;if(this.C===undefined)this.C=castSetup(R,Y);const len=this.act&&this.act.k==='pick'?.22:.4;let q=this.body(a,t);
    // 片段的手跟著軀幹走：先記下「沒有加微動之前」手在軀幹的哪裡
    let local=null;const clip=a&&a.clip||this.S.clip;
    if(clip){const c=shLib().CLIPS[clip].pose(a&&a.clip?t:this.T%LOOP),o=this.S.mirror?mirrorBody(c):c;bodyPose(R,o,0);S.hips.updateWorldMatrix(true,true);local={};for(const s of'LR'){const g=o[s],hr=this.S.mirror?s==='L':s==='R',hip=!(a&&a.clip)&&hr,k=!hr?0:hip?1:1-sm(.05,.45,t)+sm(this.lenOf(a)-1.1,this.lenOf(a)-.5,t),M=S[hip?'hips':'chest2'].matrixWorld,I=new TH.Matrix4().copy(M).invert(),w=V().set(g.w[0],g.w[1]+Y.riseW,g.w[2]).applyMatrix4(I),d=v=>V().set(...v).transformDirection(I).toArray();
        local[s]={M,at:hip?'hips':'chest2',w:w.toArray().map((v,i)=>v+(this.S.hw?this.S.hw[i]*k*(i||s==='L'?1:-1):0)),e:d(g.e),d:d(g.d),p:d(g.n),g:[g.curl,g.fan],pt:g.pt};}}
    const go=cut&&!!this.jb.D,FB=this.jb.step(this.flatB(q),dt,go,len);let i=0;const g=n=>FB.slice(i,i+=n),gq=()=>{const v=g(4),l=Math.hypot(...v)||1;return v.map(x=>x/l);};
    const hang={L:{w:[80,390,20],e:[.3,0,-1],d:[0,-1,.2],n:[-1,0,0],curl:.4,fan:0,pt:0},R:{w:[-80,390,20],e:[-.3,0,-1],d:[0,-1,.2],n:[1,0,0],curl:.4,fan:0,pt:0}};
    q={hp:g(3),hq:gq(),cq:gq(),nq:gq(),L:{...hang.L,b:g(3),fq:gq(),k:g(3)},R:{...hang.R,b:g(3),fq:gq(),k:g(3)}};q.shrug=[g(1)[0],0,0];
    // 換動作時腳的位置不一樣：抬起來跨過去，不在地上拖
    if(this.jb.x<this.jb.len){const x=this.jb.x/this.jb.len,o=this.jb.O;for(const[s,n]of[['L',15],['R',25]]){const far=Math.hypot(o[n],o[n+2]);if(far>3)q[s].b[1]+=Math.sin(Math.PI*clamp(x,0,1))*Math.min(26,far*.5);}}
    // 第一次：骨盆放低一點擺，腳一定搆得到 → 量腳踝該在哪、軀幹在哪
    const LOW=34;bodyPose(R,{...q,hp:[q.hp[0],q.hp[1]-LOW,q.hp[2]]},0);S.hips.updateWorldMatrix(true,true);const ank={};let drop=0;const hip=V(),w0=V();
    for(const s of'LR'){const f=S['foot'+s];ank[s]={p:V().setFromMatrixPosition(f.matrixWorld),q:f.getWorldQuaternion(Q())};hip.setFromMatrixPosition(S['upperLeg'+s].matrixWorld);hip.y+=LOW;const L=(S['lowerLeg'+s].position.length()+f.position.length())*.9965,dx=ank[s].p.x-hip.x,dz=ank[s].p.z-hip.z,f2=Math.min(L*.97,Math.hypot(dx,dz)),d=hip.y-ank[s].p.y-Math.sqrt(L*L-f2*f2);drop=Math.max(drop,2.5*Math.log(1+Math.exp(d/2.5)));}
    q.hp=[q.hp[0],q.hp[1]-drop,q.hp[2]];const up=new TH.Matrix4().makeTranslation(0,LOW-drop,0);for(const k of['hips','chest2','head'])S[k].matrixWorld.premultiply(up);
    if(local)for(const s of'LR')local[s]=this.arm({...local[s]});
    const A=this.ja.step(this.arms(a,t,local),dt,go,len),one=(o,b)=>({...o,w:A.slice(b,b+3),e:unit(A.slice(b+3,b+6)),d:unit(A.slice(b+6,b+9)),n:unit(A.slice(b+9,b+12)),curl:A[b+12],fan:Math.max(0,A[b+13]),pt:clamp(A[b+14],0,1),v:clamp(A[b+15],0,1),th:clamp(A[b+16],0,1)});
    q.L=one(q.L,0);q.R=one(q.R,17);this.q=q;
    bodyPose(R,q,0);for(const s of'LR'){this.leg(s,ank[s],q[s].k);this.wrist(s,q[s]);this.fingers(s,q[s]);}this.aux();
    S.hips.updateWorldMatrix(true,true);this.ballStep(q);this.R.g.updateMatrixWorld(true);
    // 表情、眼睛
    if(R.faceX){let f=this.S.face||'';const F=a&&a.face;if(F)for(const[x,n]of F)if(t>=x)f=n;R.faceX.force=R.faceX.set[f]?f:'';}
    {let e=0;const E=a&&a.eye;if(E)for(const[x,v]of E)if(t>=x)e=v;this.eye+=(e-this.eye)*(1-Math.exp(-dt*16));const y=EU(0,this.eye*9,0);for(const o of this.eyes)o.b.quaternion.copy(o.q).multiply(y);}}
  // 頭髮、衣襬、表情照真正過了多少時間走
  finish(dt){if(!this.ok)return;faceDrive(this.p,this.R,Math.min(dt,.05),{});const off=this.hairFree();for(let l=Math.min(dt,.1);l>1e-5;l-=1/60)vrmPost(this.R,Math.min(1/60,l),this.C&&!this.C.real?castAux:undefined);/* 舊骨架的肩蓋跟比賽用同一套算法 */for(const[c,r]of off)c.r=r;}
  // 手舉到肩膀以上（指尖轉球）：長髮不要被手臂架起來橫飛，這隻手暫時不擋頭髮
  hairFree(){const X=this.R.glb.vx,o=[];if(!X||!X.cols)return o;for(const s of'LR'){const S=this.Y.S,k=sm(-60,30,S['hand'+s].matrixWorld.elements[13]-S['upperArm'+s].matrixWorld.elements[13]);if(k>0)for(const c of X.cols)if(new RegExp(`_${s}_(Upper|Lower)?(Arm|Hand)|_${s}_(Fore|Hand)`,'i').test(c.b.name)){o.push([c,c.r]);c.r*=1-k*.98;}}return o;}

  // 腿精算：腳踝正好放在該在的地方，膝蓋朝 k。遊戲用的解法快伸直時會留一段緩衝，展示時腳會浮起來、滑
  leg(s,g,k){const Y=this.Y,S=Y.S,up=S['upperLeg'+s],lo=S['lowerLeg'+s],F=S['foot'+s],A=V().setFromMatrixPosition(up.matrixWorld),a=lo.position.length(),b=F.position.length(),D=g.p.clone().sub(A),d=clamp(D.length(),Math.abs(a-b)+2,(a+b)*.999);D.normalize();
    const P=V().set(...k);P.addScaledVector(D,-P.dot(D)).normalize();const x=(a*a-b*b+d*d)/(2*d),E=D.clone().multiplyScalar(x).addScaledVector(P,Math.sqrt(Math.max(0,a*a-x*x))),C=D.clone().multiplyScalar(d),m=new TH.Matrix4();
    const base=(u,f)=>{const X=V().crossVectors(u,f).normalize(),B=V().crossVectors(X,u).normalize();return Q().setFromRotationMatrix(m.makeBasis(X,u,B));},u0=lo.position.clone().normalize(),u1=E.clone().normalize(),axis=V().crossVectors(D,P);
    const q=base(u1,V().crossVectors(axis,u1).normalize()).multiply(base(u0,V().set(0,0,1)).invert());up.quaternion.copy(up.parent.getWorldQuaternion(Q()).invert().multiply(q));
    lo.quaternion.setFromUnitVectors(F.position.clone().normalize(),C.sub(E).normalize().applyQuaternion(q.clone().invert()));q.multiply(lo.quaternion);F.quaternion.copy(q.invert().multiply(g.q));for(const n of['upperLeg','lowerLeg','foot'])Y.b[n+s].quaternion.copy(S[n+s].quaternion);}
  // 手腕最多彎 54 度：動作中途彎過頭時，把手掌往前臂的方向收回來
  wrist(s,g){const Y=this.Y,S=Y.S,h=S['hand'+s];h.updateWorldMatrix(true,true);const w=V().setFromMatrixPosition(h.matrixWorld),f=w.clone().sub(V().setFromMatrixPosition(S['lowerArm'+s].matrixWorld)).normalize(),m=V().setFromMatrixPosition(S['f1a'+s].matrixWorld).sub(w).normalize(),a=m.angleTo(f),M=54*RAD;if(a<=M)return;
    const r=Q().setFromUnitVectors(m,f);r.copy(Q().slerp(r,(a-M)/a));const P=h.parent.getWorldQuaternion(Q());h.quaternion.premultiply(P.clone().invert().multiply(r).multiply(P));Y.b['hand'+s].quaternion.copy(h.quaternion);}
  // 比 V：食指、中指伸直張開，其他收起來、拇指壓在無名指上。th：拇指貼著食指（扶在手臂上）。握拳：四指捲緊、拇指壓在外面
  fingers(s,g){const S=this.Y.S,b=this.Y.b,m=s==='L'?1:-1,set=(n,x,y,z,k)=>{const o=S[n+s];o.quaternion.slerp(Q().setFromEuler(new TH.Euler(x,y,z)),k);b[n+s].quaternion.copy(o.quaternion);};
    if(g.v>.01){const k=g.v;for(const[f,x]of[['f0',-.2],['f1',.2]]){set(f+'a',x,0,-m*.02,k);set(f+'b',0,0,-m*.03,k);set(f+'c',0,0,-m*.03,k);}for(const f of['f2','f3']){set(f+'a',0,0,-m*1.25,k);set(f+'b',0,0,-m*1.5,k);set(f+'c',0,0,-m*.9,k);}set('f4a',1.2,0,0,k);set('f4b',0,0,-m*.9,k);set('f4c',0,0,-m*.9,k);}
    if(g.th>.01){set('f4a',.45,-m*.1,-m*.1,g.th);set('f4b',0,0,-m*.25,g.th);set('f4c',0,0,-m*.2,g.th);}
    const f=sm(.95,1.35,g.curl)*(1-g.v);if(f>0){for(let i=0;i<4;i++){set('f'+i+'a',0,0,-m*(1.2+.05*i),f);set('f'+i+'b',0,0,-m*1.6,f);set('f'+i+'c',0,0,-m*1,f);}set('f4a',.4,-m*.3,-m*.3,f);set('f4b',0,0,-m*.7,f);set('f4c',0,0,-m*.6,f);}}
  // 同事骨架的肩胛、扭轉輔助骨頭：用他自己的程式算
  aux(){const C=this.C,Y=this.Y;if(!C||!C.real)return;for(const k in C.S)if(Y.S[k])C.S[k].quaternion.copy(Y.S[k].quaternion);shLib().helpers(C.rig);for(const k in C.S)if(!Y.S[k])C.B[k].quaternion.copy(C.S[k].quaternion);for(const s of'LR')C.B['scapula'+s].position.copy(C.S['scapula'+s].position).multiplyScalar(1/408);}
  // 球跟著手：片段裡球離手多遠，畫面上就離這隻手多遠
  ballStep(q){const b=this.cb,B=this.ball,A=this.act&&this.act.a;B.on=!!b&&b.s>.02&&!!(this.S.ball||A&&A.clip==='spin');if(!B.on)return;const S=this.Y.S,c=shLib().CLIPS[A&&A.clip||this.S.clip].pose(A&&A.clip?this.act.t:this.T%LOOP),o=this.S.mirror?mirrorBody(c):c,off=V();let sum=0;
    for(const s of'LR'){const w=o[s].w,k=sm(175,100,Math.hypot(b.p[0]-w[0],b.p[1]-w[1],b.p[2]-w[2])),h=V().setFromMatrixPosition(S['hand'+s].matrixWorld);off.addScaledVector(h.sub(V().set(...w)),k);sum+=k;}
    if(sum>1)off.divideScalar(sum);B.p.set(...b.p).add(off).multiplyScalar(this.K);B.r=BALL_R*this.K*b.s;B.spin=b.spin;}
}
