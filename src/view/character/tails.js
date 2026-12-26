// 替身加髮束，讓共用同一顆頭的人輪廓不一樣（暫時版）：雙馬尾（小桃）、髮尾外翹（空、光）、耳前垂兩把（凪）、側邊麻花辮（雪）
// 雙馬尾：頭兩側各一束蓬蓬的短馬尾，根部有髮圈。用在共用晴的頭、但立繪是雙馬尾的人（小桃）
//   每一束由十幾片「一頭寬、一頭尖」的髮束組成，頂點帶的資料跟新規格角色的頭髮一樣（見 cel.js），所以明暗、描邊、換色都一起生效
//   整束跟著頭骨走，不會自己甩（髮束短，看不太出來）
import { TH } from '../renderer.js';

const tailRow=y=>85+(1.57-y)/.00237;   // 高度 → 頭髮資料用的列（高光的位置照這個算）
const tailG={};
// kind：'twin' 雙馬尾；'flip' 髮尾往外翹一圈（空、光）
function tailGeo(kind){if(tailG[kind])return tailG[kind];const P=[],N=[],C=[],T=[],A=[],E=[],I=[],sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const V3=(x,y,z)=>new TH.Vector3(x,y,z),put=(p,n,c,t,a,e)=>{P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);C.push(...c);T.push(...t);A.push(...a);E.push(...e);return P.length/3-1;};
  // 一片髮束：pts 沿路的點、out 每點朝外的方向、w0 半寬、sat0→sat1 主色到挑染
  const strip=(pts,outAt,w0,id,side,sat0,sat1,root)=>{const K=pts.length-1,b2=P.length/3;for(let k=0;k<=K;k++){const t=k/K,p=pts[k],tg=pts[Math.min(K,k+1)].clone().sub(pts[Math.max(0,k-1)]).normalize(),n=outAt(p,t);n.addScaledVector(tg,-n.dot(tg)).normalize();const sd2=tg.clone().cross(n).normalize(),w=w0*(root+(1-root)*sm(0,.3,t))*Math.pow(Math.max(0,1-Math.pow(t,2.6)),.85)+.0003,sat=sat0+(sat1-sat0)*sm(.3,.95,t),c=[1,1-sat,1-sat*.8];
      for(const q of[-1,-.5,0,.5,1]){const pp=p.clone().addScaledVector(sd2,q*w).addScaledVector(n,-.3*w*q*q),nn=n.clone().addScaledVector(sd2,q*.7).normalize();put(pp,nn,c,c.map(x=>x*.78),[2,tailRow(pp.y),0,1.05*(t<.97?1:.4)],[id,q,.16+.84*t,side]);}}
    for(let k=0;k<K;k++)for(let q=0;q<4;q++){const x=b2+k*5+q;I.push(x,x+1,x+5,x+1,x+6,x+5);}};
  if(kind==='flip')for(let m=3;m<14;m++){const a=(-128+m*16)*Math.PI/180+(rnd()-.5)*.08,hi=m%2,d=V3(-Math.sin(a),0,-Math.cos(a)),y0=1.555+.012*rnd()+(hi?.012:0),y1=1.462+.014*rnd()+(hi?.028:0),r1=.036+.016*rnd(),pts=[];   // a＝0 是正後方，兩側只到耳朵（再往前從側面看會擋到眼睛）
    for(let k=0;k<=14;k++){const t=k/14,y=y0+(y1-y0)*Math.sin(t*1.75)/Math.sin(1.57),r=.088+.030*sm(0,.55,t)+r1*Math.pow(t,2.2);pts.push(V3(d.x*r*.98-.004,y,d.z*r*1.08-.014));}
    strip(pts,()=>d.clone().add(V3(0,.25,0)),.0165+.004*rnd(),.05+.9*rnd(),m%2?1:-1,hi?.12:.16,hi?.24:.5,.4);}
  // 沿幾個點拉一條順的線
  const path=(L,t)=>{const x=t*(L.length-1),i=Math.min(L.length-2,Math.floor(x)),u=x-i,p=q=>L[Math.min(L.length-1,Math.max(0,q))],r=[0,1,2].map(k=>{const a=p(i-1)[k],b=p(i)[k],c=p(i+1)[k],d=p(i+2)[k];return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));});return V3(...r);};
  // 凪：耳朵前面各垂一把，從下巴旁邊滑到鎖骨前（在耳朵的位置就停住，側面不擋眼睛）
  if(kind==='front')for(const s of[-1,1])for(let m=0;m<4;m++){const dx=[0,.007,-.008,.002][m],dz=[0,.008,.004,-.007][m],e=[0,.022,.012,.034][m],L=[[.094,1.560,-.004],[.103,1.500,.004],[.100,1.440,.014],[.090,1.385,.036],[.083,1.335+e*.6,.070],[.076,1.285+e,.100]],pts=[];for(let k=0;k<=20;k++){const t=k/20,p=path(L,t);p.x=s*(p.x+dx*t);p.z+=dz+.004*t;pts.push(p);}
    strip(pts,(p,t)=>V3(s*(1-.6*t),.1,.25+.75*t),[.0135,.0105,.0095,.007][m],.05+.9*rnd(),m%2?1:-1,.12,.34,.45);}
  // 雪：左肩前面一條鬆鬆的麻花辮，尾端綁紫色髮圈
  if(kind==='braid'){const L=[[.074,1.500,-.045],[.092,1.445,-.022],[.097,1.392,.008],[.098,1.340,.052],[.098,1.285,.088],[.094,1.225,.124],[.088,1.165,.130]],NB=12,ell=(c,ax,bx,cx,ra,rb,rc,id,side)=>{const b=P.length/3,R=8,S=9;for(let i=0;i<=R;i++){const v=i/R,ph=v*Math.PI;for(let k=0;k<=S;k++){const th=k/S*Math.PI*2,sx=Math.sin(ph)*Math.cos(th),sy=Math.cos(ph),sz=Math.sin(ph)*Math.sin(th),p=c.clone().addScaledVector(ax,-sy*ra).addScaledVector(bx,sx*rb).addScaledVector(cx,sz*rc),n=ax.clone().multiplyScalar(-sy/ra).addScaledVector(bx,sx/rb).addScaledVector(cx,sz/rc).normalize(),sat=.12+.14*v;put(p,n,[1,1-sat,1-sat*.8],[.78,.78*(1-sat),.78*(1-sat*.8)],[2,tailRow(p.y),0,1],[id,sx,.18+.8*v,side]);}}for(let i=0;i<R;i++)for(let k=0;k<S;k++){const x=b+i*(S+1)+k;I.push(x,x+1,x+S+1,x+1,x+S+2,x+S+1);}};
    for(let k=0;k<NB;k++){const t=(k+.35)/NB*.93,p=path(L,t),tg=path(L,Math.min(1,t+.02)).sub(path(L,Math.max(0,t-.02))).normalize(),fr=V3(.35,.15,1);fr.addScaledVector(tg,-fr.dot(tg)).normalize();const sd=tg.clone().cross(fr).normalize(),z=k%2?1:-1,sc=1-.38*t,ax=tg.clone().addScaledVector(sd,-z*.62).normalize(),bx=ax.clone().cross(fr).normalize();
      ell(p.clone().addScaledVector(sd,z*.0100*sc).addScaledVector(fr,.003),ax,bx,fr,.0310*sc,.0195*sc,.0175*sc,.05+.9*rnd(),z);}
    const e=path(L,.95),tg=path(L,1).sub(path(L,.9)).normalize(),fr=V3(.2,.1,1).normalize(),sd=tg.clone().cross(fr).normalize();
    {const b=P.length/3,R=14,r=6;for(let i=0;i<=R;i++){const a=i/R*Math.PI*2,d=sd.clone().multiplyScalar(Math.cos(a)).addScaledVector(fr,Math.sin(a));for(let k=0;k<=r;k++){const q=k/r*Math.PI*2,n=d.clone().multiplyScalar(Math.cos(q)).addScaledVector(tg,Math.sin(q));put(e.clone().addScaledVector(d,.0085).addScaledVector(n,.0045),n,[1,.4,.2],[.7,.3,.2],[0,tailRow(e.y),0,1],[0,0,0,0]);}}for(let i=0;i<R;i++)for(let k=0;k<r;k++){const q=b+i*(r+1)+k;I.push(q,q+r+1,q+1,q+1,q+r+1,q+r+2);}}
    for(let m=0;m<6;m++){const a=m/6*Math.PI*2,d=sd.clone().multiplyScalar(Math.cos(a)).addScaledVector(fr,Math.sin(a)),pts=[];for(let k=0;k<=9;k++){const t=k/9;pts.push(e.clone().addScaledVector(tg,.004+.058*t).addScaledVector(d,.005+.011*Math.sin(t*2.4)));}strip(pts,()=>d.clone(),.0095,.05+.9*rnd(),m%2?1:-1,.16,.34,.6);}}
  if(kind==='twin')for(const s of[-1,1]){const tie=V3(s*.094,1.606,-.018),out=V3(s*.86,.42,-.28).normalize();
    // 髮圈：一圈起伏的白布
    const u=V3(0,1,0).cross(out).normalize(),v=out.clone().cross(u).normalize(),R=20,r=8,b=P.length/3;for(let i=0;i<=R;i++){const a=i/R*Math.PI*2,rad=.0185+.0022*Math.sin(a*7),d=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));for(let k=0;k<=r;k++){const q=k/r*Math.PI*2,n=d.clone().multiplyScalar(Math.cos(q)).addScaledVector(out,Math.sin(q)),p=tie.clone().addScaledVector(out,.004).addScaledVector(d,rad).addScaledVector(n,.0085+.001*Math.sin(a*7));put(p,n,[.95,.96,1],[.74,.77,.88],[0,tailRow(p.y),0,1],[0,0,0,0]);}}
    for(let i=0;i<R;i++)for(let k=0;k<r;k++){const q=b+i*(r+1)+k;I.push(q,q+r+1,q+1,q+1,q+r+1,q+r+2);}
    // 髮束：先往外鼓，再垂下來，尾巴往外翹
    const L=17;for(let m=0;m<L;m++){const inner=m>=11,a=(m%11)/11*Math.PI*2+(inner?.3:0),ring=inner?.45:1,sp=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a)),len=.142+.026*rnd()+(inner?.012:0),id=.05+.9*rnd(),w0=(inner?.017:.0205)*(.9+.25*rnd()),K=16,pts=[],mid=tie.clone().addScaledVector(out,.036).add(V3(0,-.055,0));
      for(let k=0;k<=K;k++){const t=k/K,puff=Math.sin(Math.min(1,t*1.12)*Math.PI*.86);const p=tie.clone().addScaledVector(out,.012+.034*sm(0,.38,t)).add(V3(s*(.010*Math.sin(t*3)+.016*sm(.7,1,t)*(1+.8*Math.cos(a*2))),.020*Math.sin(Math.min(1,t*2.4)*Math.PI)*.6-len*Math.pow(t,1.35),0));
        p.addScaledVector(V3(sp.x,sp.y*.25,sp.z),ring*(.008+.036*puff+.006*sm(.75,1,t)));pts.push(p);}
      const b2=P.length/3,U=[-1,-.5,0,.5,1];for(let k=0;k<=K;k++){const t=k/K,p=pts[k],tg=pts[Math.min(K,k+1)].clone().sub(pts[Math.max(0,k-1)]).normalize(),n0=p.clone().sub(mid.clone().setY(p.y*.7+mid.y*.3));if(n0.lengthSq()<1e-7)n0.copy(out);const n=n0.addScaledVector(tg,-n0.dot(tg)).normalize(),sd2=tg.clone().cross(n).normalize(),w=w0*(.35+.65*sm(0,.3,t))*Math.pow(Math.max(0,1-Math.pow(t,3.2)),.8)+.0003,sat=.18+.34*sm(.35,.95,t)+(inner?.12:0),c=[1,1-sat,1-sat*.8];
        for(const q of U){const pp=p.clone().addScaledVector(sd2,q*w).addScaledVector(n,-.32*w*q*q),nn=n.clone().addScaledVector(sd2,q*.75).normalize();put(pp,nn,c,c.map(x=>x*.78),[2,tailRow(pp.y),0,1.05*(t<.97?1:.4)],[id,q,.16+.84*t,m%2?1:-1]);}
        }
      for(let k=0;k<K;k++)for(let q=0;q<4;q++){const x=b2+k*5+q;I.push(x,x+1,x+5,x+1,x+6,x+5);}}}
  for(let i=0;i<A.length;i+=4)if(A[i]===2)A[i]=2.2;   /* 記號：自己加的髮束（見 cel.js 換髮色那行） */
  const g=new TH.BufferGeometry(),n=P.length/3;for(const[k,a,z]of[['position',P,3],['normal',N,3],['aCol',C,3],['aTint',T,3],['aAux',A,4],['aEx',E,4]])g.setAttribute(k,new TH.BufferAttribute(new Float32Array(a),z));
  g.setIndex(I);
  // 三角形的正面要跟法線同一邊（左右兩束轉的方向相反）
  const J=g.index.array,a=V3(),c=V3(),d=V3(),q=V3();for(let f=0;f<J.length;f+=3){a.fromArray(P,J[f]*3);c.fromArray(P,J[f+1]*3).sub(a);d.fromArray(P,J[f+2]*3).sub(a);q.fromArray(N,J[f+1]*3);if(c.cross(d).dot(q)<0){const t=J[f+1];J[f+1]=J[f+2];J[f+2]=t;}}
  g.userData.n=n;return tailG[kind]=g;}
// 長髮剪短：y0 以下的髮尾往上收成 f 倍長，改成跟著頭走（原本一節一節甩的骨頭在下面，收短後會甩過頭）
const jSmT=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
// 臉兩旁垂到胸前的長髮束，一束一束改成到下巴、髮尾收尖（整片一起壓短會變成平板加細尖）。回傳 [新座標, 改了多少]，沒動到的是 undefined
function frontLocks(P,K,I){const n=P.count,par=new Int32Array(n),key=new Map();for(let i=0;i<n;i++){const k=P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4);if(!key.has(k))key.set(k,i);par[i]=key.get(k);}
  const F=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x;},kd=i=>Math.round(K.getX(i));for(const ix of I)for(let t=0;t<ix.length;t+=3)if(kd(ix[t])===2){par[F(ix[t])]=F(ix[t+1]);par[F(ix[t+1])]=F(ix[t+2]);}
  const G=new Map();for(let i=0;i<n;i++)if(kd(i)===2){const f=F(i);let g=G.get(f);if(!g)G.set(f,g=[]);g.push(i);}
  const R=[],yS=1.50;let c=0;for(const g of G.values()){let lx=9,hx=-9,ly=9,hy=-9,lz=9,hz=-9;for(const i of g){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);lx=Math.min(lx,x);hx=Math.max(hx,x);ly=Math.min(ly,y);hy=Math.max(hy,y);lz=Math.min(lz,z);hz=Math.max(hz,z);}
    if(hz<.03||lz<-.03||ly>1.35||hy<1.5||lx*hx<=0||Math.max(-lx,hx)>.17)continue;
    const M=48,sx=new Float32Array(M+1),sz=new Float32Array(M+1),sn=new Float32Array(M+1),b=y=>Math.min(M,Math.max(0,(y-ly)/(hy-ly)*M));for(const i of g){const q=Math.round(b(P.getY(i)));sx[q]+=P.getX(i);sz[q]+=P.getZ(i);sn[q]++;}
    let last=-1;for(let q=0;q<=M;q++){if(sn[q]){sx[q]/=sn[q];sz[q]/=sn[q];if(last<0)for(let k=0;k<q;k++){sx[k]=sx[q];sz[k]=sz[q];}else for(let k=last+1;k<q;k++){const u=(k-last)/(q-last);sx[k]=sx[last]+(sx[q]-sx[last])*u;sz[k]=sz[last]+(sz[q]-sz[last])*u;}last=q;}}for(let k=last+1;k<=M;k++){sx[k]=sx[last];sz[k]=sz[last];}
    const at=(A,y)=>{const v=b(y),i=Math.min(M-1,Math.floor(v));return A[i]+(A[i+1]-A[i])*(v-i);},X0=at(sx,yS),Z0=at(sz,yS),yE=(g.length>1000?1.435:1.378+.036*((c*.618)%1));c++;
    for(const i of g){const y=P.getY(i);if(y>=yS)continue;const t=(yS-y)/(yS-ly),w=1-Math.pow(t,2.2);R[i]=[X0+(P.getX(i)-at(sx,y))*w,yS+(yE-yS)*t,Z0-.016*t+(P.getZ(i)-at(sz,y))*w,jSmT(t*3)];}}
  return R;}
export function hairCut(g,y0,f){const sc=TH.SkeletonUtils.clone(g.scene),done=new Map(),ix=new Map();sc.traverse(o=>{if(o.isSkinnedMesh){const p=o.geometry.attributes.position;if(!ix.has(p))ix.set(p,[]);ix.get(p).push(o.geometry.index.array);}});sc.traverse(o=>{if(!o.isSkinnedMesh)return;const A=o.geometry.attributes,K=A._aaux||A.aAux,nm=(o.material&&o.material.name)||'';if(!K&&!/hair/i.test(nm))return;
    const h=o.skeleton.bones.findIndex(b=>/(^|_)Head$/.test(b.name));if(h<0)return;let N=done.get(A.position);if(!N){const FL=K?frontLocks(A.position,K,ix.get(A.position)):[];const P=A.position,n=P.count,p=new Float32Array(n*3),si=new Uint16Array(n*4),sw=new Float32Array(n*4);
      for(let i=0;i<n;i++){let y=P.getY(i);let q0=0;for(let q=1;q<4;q++)if(A.skinWeight.array[i*4+q]>A.skinWeight.array[i*4+q0])q0=q;const kd=K?Math.round(K.getX(i)):2,hit=y<y0&&(kd===2||kd===8&&/^Kami/.test((o.skeleton.bones[A.skinIndex.array[i*4+q0]]||{}).name||''));   /* 種類 8 是頭髮上的分線 */p[i*3]=P.getX(i);p[i*3+2]=P.getZ(i);p[i*3+1]=hit?y0+(y-y0)*f:y;const fl=FL[i];if(fl){p[i*3]=fl[0];p[i*3+1]=fl[1];p[i*3+2]=fl[2];}else if(hit&&K){const w=jSmT((y0-y)/.10);let X=p[i*3],Z=p[i*3+2];if(Z>-.03){Z=Math.min(Z,.012);X=Math.sign(X)*Math.max(Math.abs(X),.100);}const r=Math.hypot(X,Z+.02),r1=r>.125?.125+(r-.125)*.12:r;X*=r1/(r||1);Z=(Z+.02)*r1/(r||1)-.02;p[i*3]+=(X-p[i*3])*w;p[i*3+2]+=(Z-p[i*3+2])*w;}   /* 原本往外散、往胸前垂的髮尾收回到脖子旁邊 */const J=[A.skinIndex.getX(i),A.skinIndex.getY(i),A.skinIndex.getZ(i),A.skinIndex.getW(i)],W=[A.skinWeight.getX(i),A.skinWeight.getY(i),A.skinWeight.getZ(i),A.skinWeight.getW(i)];
        if(hit||fl){const w=fl?fl[3]:Math.min(1,(y0-y)/.06);let k=0;for(let q=1;q<4;q++)if(W[q]<W[k])k=q;const s=W.reduce((a,b)=>a+b,0)-W[k]||1;for(let q=0;q<4;q++)W[q]=q===k?w:W[q]/s*(1-w);J[k]=h;}si.set(J,i*4);sw.set(W,i*4);}
      N={position:new TH.BufferAttribute(p,3),skinIndex:new TH.BufferAttribute(si,4),skinWeight:new TH.BufferAttribute(sw,4)};done.set(P,N);}
    const q=new TH.BufferGeometry();for(const k in A)q.setAttribute(k,N[k]||A[k]);q.setIndex(o.geometry.index);q.userData.lod=o.geometry.userData.lod;o.geometry=q;});return{...g,scene:sc};}
export function tailDress(g,kind){const sc=TH.SkeletonUtils.clone(g.scene);let m=null;sc.traverse(o=>{if(o.isSkinnedMesh&&!m)m=o;});const bi=x=>m?m.skeleton.bones.findIndex(b=>b.name===x):-1,h=bi('J_Bip_C_Head'),ch=bi('J_Bip_C_UpperChest');if(h<0)return g;
  const b=tailGeo(kind),q=new TH.BufferGeometry(),n=b.userData.n,si=new Uint16Array(n*4),sw=new Float32Array(n*4);for(const k in b.attributes)q.setAttribute(k,b.attributes[k]);const long=ch>=0&&(kind==='front'||kind==='braid');for(let i=0;i<n;i++){let w=1;if(long){w=Math.min(1,Math.max(0,(b.attributes.position.getY(i)-1.335)/.115));w=w*w*(3-2*w);}si[i*4]=h;sw[i*4]=w;si[i*4+1]=long?ch:0;sw[i*4+1]=1-w;}   /* 長的那兩種：上段跟著頭，下段貼著胸口 */q.setAttribute('skinIndex',new TH.BufferAttribute(si,4));q.setAttribute('skinWeight',new TH.BufferAttribute(sw,4));q.setIndex(b.index);
  const o=new TH.SkinnedMesh(q,m.material);o.name='tails';o.userData.cel=m.userData.cel||0;o.castShadow=m.castShadow;o.position.copy(m.position);o.quaternion.copy(m.quaternion);o.scale.copy(m.scale);o.bind(m.skeleton,m.bindMatrix);m.parent.add(o);return{...g,scene:sc};}
