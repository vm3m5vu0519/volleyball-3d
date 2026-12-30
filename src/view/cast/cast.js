// 人物動作（同事 2026-12-29 那套骨架的角色用）：姿勢、關節、手腳怎麼動，全部是同事的程式和資料（upstream/motion.js、data/bio.js，每格 105 個數值全用）。
//   遊戲這邊只決定四件事：播哪一段的第幾秒（bodyMotion.js 的 bmPick、diveMotion.js 的 diveStep）、人在場上哪裡、踩地的腳不要滑、手對到球（contact.js）。
//   以前先換成 79 個數值再用自己的解法擺，鎖骨、肩胛、上臂和前臂的扭轉、手腕、腳趾、腰和胸的分工都不見了，還疊了手寫的預備姿勢和修正；這裡一律不疊。
//   他沒有的動作：等球的預備姿勢＝站立混他墊球片段裡蹲低等球那一刻；輸球、被打到＝data/bodyKeys.js 手寫的姿勢，換算成他的關節角度（style.js）。每個人的站姿、慶祝、失分反應也在 style.js 換算後加上去。
//   其他模型（沒有肩胛骨的角色、一般 VRM）也走這裡：缺的輔助骨只在記憶體裡補一副，擺好以後把主要骨頭的轉動抄回模型。
import { clamp, lerp } from '../../core/math.js';
import { BODY_CLIPS } from '../../data/bodyClips.js';
import { BODY_KEYS } from '../../data/bodyKeys.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { aeHold } from '../character/armEase.js';
import { BM_RUN, bmBestPhase, bmBowOf, bmClip, bmGrav, bmHoldClip, bmLimit, bmLook, bmNeck, bmPick, bmPlant, bmPush, bmRoot, bmSmooth, bmSteer, bmTtg, bodyDur, bodyRef, sampleBody, sampleKeys } from '../character/bodyMotion.js';
import { ballR, hitHand } from '../character/contact.js';
import { diveStep } from '../character/diveMotion.js';
import { faceDrive } from '../character/faceMotion.js';
import { footRoll } from '../character/footRoll.js';
import { gmAlive, gmLean, gmRot, gmShift, gmStep, gmSway } from '../character/groundMotion.js';
import { mvEmo, mvMeet, mvOf, mvPose } from '../character/moveStyle.js';
import { strideOf, stridePhase, strideRate, strideReach } from '../character/stride.js';
import { TH } from '../renderer.js';
import { BIO } from '../../data/bio.js';
import { CS_REF, castFrom, castToOld, castTurn, styleInit } from './style.js';
import { castLib } from './upstream/motion.js';

let caLib=null;const castUp=()=>caLib||(styleInit(TH),caLib=castLib(TH,BIO));   // 他的程式，第一次用到才啟動
const CAST_PX=408;   // 他的單位：408＝1 公尺
const caSm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

// ---- 姿勢：取樣、左右翻、混合。欄位照 upstream/motion.js 的 sampler，另外加 lf＝要扣掉的離地高度（人離地多高由比賽決定）
const caFv=v=>[-v[0],v[1],v[2]],caFq=q=>[q[0],-q[1],-q[2],q[3]];
export function castMirror(p){const o={...p,hp:caFv(p.hp),hq:caFq(p.hq),cq:caFq(p.cq),nq:caFq(p.nq),lq:caFq(p.lq)};
  for(const[s,r]of[['L','R'],['R','L']]){const g=p[r];o[s]={...g,w:caFv(g.w),e:caFv(g.e),d:caFv(g.d),n:caFv(g.n),b:caFv(g.b),k:caFv(g.k),fq:caFq(g.fq),uq:caFq(g.uq)};}return o;}
export function castPose(c,t){const S=castUp().CLIPS[c.from];let x=(c.a||0)+(c.loop?t:clamp(t,0,bodyDur(c)));if(!c.loop)x=Math.min(x,S.dur-.001);const p=S.pose(x);p.lf=0;return c.mirror?castMirror(p):p;}
const caV=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),caQ=(a,b,k)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1,r=a.map((v,i)=>v+(b[i]*s-v)*k),l=Math.hypot(r[0],r[1],r[2],r[3])||1;return r.map(v=>v/l);};
const CA_V=['w','e','d','n','b','k','cl','el'],CA_N=['curl','fan','pt','to'];
export function castMix(a,b,k){if(k<=0)return a;if(k>=1)return b;const o={...b,hp:caV(a.hp,b.hp,k),lf:lerp(a.lf||0,b.lf||0,k),speed:lerp(a.speed||0,b.speed||0,k)};for(const n of['hq','cq','nq','lq'])o[n]=caQ(a[n],b[n],k);
  for(const s of'LR'){const x=a[s],y=b[s],r=o[s]={};for(const n of CA_V)r[n]=caV(x[n],y[n],k);for(const n of CA_N)r[n]=lerp(x[n],y[n],k);r.fq=caQ(x.fq,y.fq,k);r.uq=caQ(x.uq,y.uq,k);}return o;}

// ---- 換動作：記下跟新動作差多少、正在用多快的速度變化，用一條平滑曲線收到 0（姿勢和速度都連續）
const CA_LEN=106,CA_QS=[4,8,12,16];   // hp 3、lf 1、四個方向，然後左右各 45 個
function caFlat(p,o){let n=0;for(const v of p.hp)o[n++]=v;o[n++]=p.lf||0;for(const k of['hq','cq','nq','lq'])for(const v of p[k])o[n++]=v;for(const s of'LR'){const g=p[s];for(const k of['fq','uq'])for(const v of g[k])o[n++]=v;for(const k of CA_V)for(const v of g[k])o[n++]=v;for(const k of CA_N)o[n++]=g[k];}return n;}
const CA_SZ={w:3,e:3,d:3,n:3,b:3,k:3,cl:2,el:4};
function caBack(a,like){let n=0;const g=k=>{const r=[];for(let i=0;i<k;i++)r.push(a[n++]);return r;},q=()=>{const r=g(4),l=Math.hypot(r[0],r[1],r[2],r[3])||1;return r.map(v=>v/l);},p={...like,hp:g(3),lf:a[n++],hq:q(),cq:q(),nq:q(),lq:q()};
  for(const s of'LR'){const o=p[s]={fq:q(),uq:q()};for(const k of CA_V)o[k]=g(CA_SZ[k]);for(const k of CA_N)o[k]=a[n++];}return p;}
let caSide=0;
// 上臂指的方向往前多少（鎖骨座標，1＝正前、-1＝正後）
const caFwd=(q,m)=>{const x=CS_REF[0]*m,y=CS_REF[1],z=CS_REF[2],[a,b,c,w]=q,p=2*(b*z-c*y),r=2*(c*x-a*z),t=2*(a*y-b*x);return z+w*t+a*r-b*p;};
const caUp=(q,m)=>{const x=CS_REF[0]*m,y=CS_REF[1],z=CS_REF[2],[a,b,c,w]=q,p=2*(b*z-c*y),r=2*(c*x-a*z),t=2*(a*y-b*x);return y+w*r+c*p-a*t;};   // 往上多少（1＝正上）
function castBlend(C,q,dt,cut,len,dy){const T=C.T||(C.T=new Float32Array(CA_LEN)),N=caFlat(q,T);caSide=(N-20)/2;
  if(!C.D){C.D=T.slice();C.V=new Float32Array(CA_LEN);C.O=new Float32Array(CA_LEN);C.W=new Float32Array(CA_LEN);C.P=new Float32Array(CA_LEN);C.it=9;C.il=.1;return q;}
  const{D,V,O,W,P}=C;if(dy)D[3]-=dy;   // 剛著地：高度的基準從模擬換回片段，補回來才不會一格掉下去
  for(const b of[...CA_QS,20,24,20+caSide,24+caSide]){let d=0;for(let i=b;i<b+4;i++)d+=T[i]*D[i];if(d<0)for(let i=b;i<b+4;i++)T[i]=-T[i];}
  if(cut){C.it=0;C.il=Math.max(len,.06);C.zf=[20+4,20+caSide+4].map((b,i)=>caFwd([D[b],D[b+1],D[b+2],D[b+3]],i?-1:1));for(let i=0;i<N;i++){O[i]=D[i]-T[i];const w=V[i],m=2.6*Math.abs(O[i])/C.il;W[i]=O[i]*w<0?clamp(w,-m,m):w*.35;}}
  C.it+=dt;const L=C.il,x=C.it/L;P.set(T);if(x<1){const h=1-x,a=h*h*h*(1+3*x+6*x*x),b=x*h*h*h*(1+3*x)*L;for(let i=0;i<N;i++)P[i]=T[i]+O[i]*a+W[i]*b;}
  const iv=1/Math.max(dt,1e-3);for(let i=0;i<N;i++){V[i]=(P[i]-D[i])*iv;D[i]=P[i];}if(!(x<1))return q;const r=caBack(P,q);
  // 手從頭上放下來（或舉上去），兩個方向之間最短的路會繞到背後、像往後甩：真人是從身體前面或側面過。比起點和終點都還要後面的部分推回來
  ['L','R'].forEach((s,i)=>{const m=i?-1:1,z=caFwd(r[s].uq,m),lo=Math.min(-.25,C.zf?C.zf[i]:-1,lerp(caFwd(q[s].uq,m),-.25,bmSmooth(.1,.5,caUp(r[s].uq,m)-caUp(q[s].uq,m))));   // 手還舉著、終點在下面時，先放低才准往後擺
    if(z<lo-.001){const{a,b,q:Q}=C;a.set(CS_REF[0]*m,CS_REF[1],CS_REF[2]).applyQuaternion(Q.set(...r[s].uq)).normalize();const k=Math.sqrt(Math.max(0,1-lo*lo)/Math.max(1e-4,1-a.z*a.z));b.set(a.x*k,a.y*k,lo).normalize();r[s].uq=Q.setFromUnitVectors(a,b).multiply(C.q2.set(...r[s].uq)).toArray();}});
  for(const s of'LR'){const e=r[s].el;e[0]=Math.max(e[0],0);e[1]=clamp(e[1],-1.45,1.45);e[2]=clamp(e[2],-1.25,1.2);e[3]=clamp(e[3],-.5,.5);}return r;}   // 帶著速度銜接會衝過頭：手肘不反折、前臂和手腕不超過人的範圍

// ---- 骨架：照他 rig.js 的名字和站直時的位置搭一副（單位像素），他的程式擺這一副，再把轉動抄到模型上
const CA_AUX={shoulder:'shoulder',upTw:'upTw',elbow:'elbow',foTw1:'foTw1',foTw2:'foTw2',hip:'hip',knee:'knee',ankle:'ankle',scapula:'scapula'};
//   模型沒有的輔助骨（舊骨架少肩胛骨，一般 VRM 全都沒有）：在這副骨架裡補一個空的，他的程式照樣跑，只是不抄回模型。肩胛、肩蓋只帶皮膚、不帶手臂，少了它們手臂的方向不變
// 模型站直時鞋底的高度（模型單位）：最低的那個頂點。多數模型是 0
const caSole=m=>{let y=9;m.traverse(o=>{if(!o.isSkinnedMesh||!o.visible||o.userData.outline)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();y=Math.min(y,g.boundingBox.min.y);});return Math.abs(y)<.1?y:0;};
export function castSetup(R,Y){const m=R.glb.m;if(Y.cast!==undefined)return Y.cast;Y.cast=null;const real=!!m.getObjectByName('Aux_L_scapula'),k=R.glb.px?R.glb.px.u:1/CAST_PX,PX=1/k;   // k＝1 像素是模型的幾個單位
  const name=new Map(),B={};for(const k in Y.b){name.set(Y.b[k],k);B[k]=Y.b[k];}for(const s of'LR')for(const k in CA_AUX){const o=m.getObjectByName(`Aux_${s}_${k}`);if(!o){if(real)return null;continue;}name.set(o,k+s);B[k+s]=o;}
  const S={},rest={},root=new TH.Object3D(),index={},names=[];(function walk(o,par,at){for(const c of o.children){const k=name.get(c),p=k?c.position:null;if(!k){if(c.isBone||c.children.length)walk(c,par,at);continue;}
      const n=new TH.Object3D(),w=k==='hips'?[c.position.x*PX,c.position.y*PX,c.position.z*PX]:[at[0]+p.x*PX,at[1]+p.y*PX,at[2]+p.z*PX];n.name=k;n.position.set(w[0]-at[0],w[1]-at[1],w[2]-at[2]);S[k]=n;rest[k]=w;index[k]=names.push(k)-1;par.add(n);walk(c,n,w);}})(m,root,[0,0,0]);
  if(!S.hips||!S.f4cR||real&&!S.scapulaL)return null;let dy=0;
  if(!real){for(const s of'LR')for(const[k,j]of[['shoulder','upperArm'],['upTw','lowerArm'],['elbow','lowerArm'],['foTw1','hand'],['foTw2','hand'],['hip','upperLeg'],['knee','lowerLeg'],['ankle','foot']])if(!S[k+s]){const n=S[k+s]=new TH.Object3D(),o=S[j+s];n.name=k+s;n.position.copy(o.position);rest[k+s]=rest[j+s];index[k+s]=names.push(k+s)-1;o.parent.add(n);}
    dy=7-rest.toeL[1];if(Math.abs(dy)>.5){for(const k of new Set(Object.values(rest)))k[1]+=dy;S.hips.position.y+=dy;}else dy=0;dy+=caSole(m)*PX;}   // 鞋底厚的模型腳尖骨比較低：當作整個人墊高來算，寫回去再降下來。降多少要算上模型站直時鞋底真正的高度（caSole）：嵐的鞋底比原點低 3 公分，照樣降就會陷進地板
  const main=Y.main.filter(k=>k!=='hips'),pos={};for(const k in S)pos[k]=S[k].position.clone();
  const C=Y.cast={B,S,pos,main,real,k,dy,arm:null,fx:new(castUp().Flex)(),rig:{root:S.hips,rest,index,version:1,get:n=>S[n]},v:new TH.Vector3(),a:new TH.Vector3(),b:new TH.Vector3(),q:new TH.Quaternion(),q2:new TH.Quaternion()};
  if(!real)C.rig.ankle0=62;   // 他的程式當腳踝離鞋底 62 像素：照這個模型真正的高度縮放，腳踝低的模型才不會整個人被墊高
  // 站直時上臂斜的角度跟片段那副不同（嵐差 5 度）：先轉到一樣，手臂的方向才會照片段
  if(!real)C.arm=[['L',1],['R',-1]].map(([s,m])=>new TH.Quaternion().setFromUnitVectors(S['lowerArm'+s].position.clone().normalize(),new TH.Vector3(CS_REF[0]*m,CS_REF[1],CS_REF[2]).normalize()));return C;}
// 腳搆不搆得到地：遊戲會放大步伐、把踩地的腳釘住，腿有時不夠長。他的程式遇到這種情況，腳低於 12 像素就把骨盆往下拉、高於就不拉，剛好在門檻上時骨盆會一格一格跳。
//   先在這裡把骨盆平滑地降到剛好搆得到（腳愈低算愈多、快搆不到時就開始慢慢降），交給他的時候那個開關就不會動到
const HIP_REF=387.7;   // upstream/motion.js 的 HIP0
const caRoll=(C,p)=>{const S=C.S,hip=C.rig.rest.hips[1],y=p.hp[1]*lerp(1,hip/HIP_REF,caSm(120,330,p.hp[1])),sole=C.rig.toe0===undefined?0:C.rig.rest.toeL[1]-C.rig.toe0,o={...p};for(const s of'LR'){const u=S['upperLeg'+s].position,t=S['toe'+s].position,h=gmRot(p.hq,[u.x,u.y,u.z]);o[s]=footRoll([p.hp[0]+h[0],y+h[1],p.hp[2]+h[2]],p[s],S['lowerLeg'+s].position.length(),S['foot'+s].position.length(),[t.x,t.y,t.z],sole);}return o;};   // 腳踝勾到底就抬腳跟（footRoll.js）
function caReach(C,p){p=caRoll(C,p);const caA=C.a,caB=C.b,caQt=C.q;const S=C.S,R0=C.rig.rest,hip=R0.hips[1],y=p.hp[1],k=lerp(1,hip/HIP_REF,caSm(120,330,y)),q=S.hips.quaternion.set(...p.hq),sole=C.rig.toe0===undefined?0:R0.toeL[1]-C.rig.toe0;let D=0;
  for(const s of'LR'){const g=p[s],w=caSm(60,14,g.b[1]);if(w<=0)continue;const A=caA.copy(S['upperLeg'+s].position).applyQuaternion(q),T=caB.copy(S['toe'+s].position).applyQuaternion(caQt.set(...g.fq)),x=g.b[0]-T.x-A.x-p.hp[0],z=g.b[2]-T.z-A.z-p.hp[2],dy=g.b[1]+sole-T.y-A.y-y*k,L=(S['lowerLeg'+s].position.length()+S['foot'+s].position.length())*.988,f=Math.min(Math.hypot(x,z),L*.97),d=-dy-Math.sqrt(L*L-f*f);
    D=Math.max(D,w*(d>40?d:2*Math.log(1+Math.exp(d/2))));}
  const o=D>.05?caRoll(C,{...p,hp:[p.hp[0],y-Math.min(D,60)/k,p.hp[2]]}):{...p};p=o;const Y1=o.hp[1]*k;
  // 腿快伸直的時候膝蓋會變成「一格彈直」：最後一小段距離平滑收住，腳提早一點點離地
  for(const s of'LR'){const g=p[s],A=caA.copy(S['upperLeg'+s].position).applyQuaternion(q),T=caB.copy(S['toe'+s].position).applyQuaternion(caQt.set(...g.fq)),v=[g.b[0]-T.x-A.x-o.hp[0],g.b[1]+sole-T.y-A.y-Y1,g.b[2]-T.z-A.z-o.hp[2]],L=S['lowerLeg'+s].position.length()+S['foot'+s].position.length(),d=Math.hypot(...v),a=L*.98,m=L*.0165;
    if(d>a){const c=(a+m*(1-Math.exp(-(d-a)/m)))/d-1;o[s]={...g,b:g.b.map((x,i)=>x+v[i]*c)};}}
  return o;}
const caWrite=(Y,C,p,dt)=>{p=caReach(C,p);const{S,B,pos}=C;if(C.arm)p={...p,L:{...p.L,uq:C.q.set(...p.L.uq).multiply(C.arm[0]).toArray()},R:{...p.R,uq:C.q.set(...p.R.uq).multiply(C.arm[1]).toArray()}};for(const k in S)if(k!=='hips')S[k].position.copy(pos[k]);castUp().apply(C.rig,{...p,dt},C.v);if(dt>0)bmLimit(Y,dt,S,C.lim||(C.lim={}),1,true);else C.lim=null;   // 只管腿：踩地、跨步接起來的那幾格，轉速不超過人的極限
  
  for(const k of C.main)B[k].quaternion.copy(S[k].quaternion);if(C.real)for(const s of'LR'){const k='scapula'+s;B[k].quaternion.copy(S[k].quaternion);B[k].position.copy(S[k].position).multiplyScalar(1/CAST_PX);}
  B.hips.quaternion.copy(S.hips.quaternion);B.hips.position.copy(S.hips.position);B.hips.position.y-=(p.lf||0)+C.dy;B.hips.position.multiplyScalar(C.k);B.hips.updateMatrixWorld(true);};
// 剛著地的幾格：腿還沒從空中的樣子彎回來，腳尖會插進地板。插進去多少，整個人就先墊高多少，三四格內自己歸零
function caLand(C,lf){const{S,B}=C;S.hips.updateMatrixWorld(true);let lo=0;for(const s of'LR'){const o=S['toe'+s];o.getWorldQuaternion(C.q);o.getWorldPosition(C.v);C.a.set(0,-7,30).applyQuaternion(C.q);C.b.set(0,-7,0).applyQuaternion(C.q);lo=Math.min(lo,C.v.y-lf+Math.min(C.a.y,C.b.y));}if(lo<-1){B.hips.position.y-=(lo+1)*C.k;B.hips.updateMatrixWorld(true);}}
// 貼球、限轉速、避開身體之後手臂又動過：肩蓋和肩胛照最後的手臂重算（他的 helpers）。模型檔的約束把肩蓋寫成「整個轉動的一半」，跟他的公式不同（擺動一半＋扭轉 22%），在這裡蓋掉。vrmPost 每格呼叫
const CA_ARM=['clavicle','upperArm','lowerArm','hand'];
export function castAux(R){const Y=R.glb&&R.glb.body,C=Y&&castSetup(R,Y);if(!C||!C.B.shoulderL)return;const{S,B}=C;for(const s of'LR')for(const k of CA_ARM)S[k+s].quaternion.copy(B[k+s].quaternion);castUp().helpers(C.rig);
  for(const s of'LR'){B['shoulder'+s].quaternion.copy(S['shoulder'+s].quaternion);if(C.real){const k='scapula'+s;B[k].quaternion.copy(S[k].quaternion);B[k].position.copy(S[k].position).multiplyScalar(C.k);B[k].updateWorldMatrix(false,true);}B['shoulder'+s].updateWorldMatrix(false,true);}}
// 不經過比賽、直接擺某一段的某一刻（測試、預覽用）
export function castPlay(R,k,t){const Y=R.glb.body,C=castSetup(R,Y);if(!C)return false;caWrite(Y,C,castPose(BODY_CLIPS[k],t),0);return true;}

// ---- 走路、跑步：同一個步伐進度，兩段照速度混
function castLoco(Y,R,sp,dt,Kw,old){const v0=sp/Kw,v=Y.lv=Y.lv===undefined||Y.lt===0?v0:lerp(Y.lv,v0,1-Math.exp(-dt*12)),w=BODY_CLIPS.walk,r=BODY_CLIPS.run,k0=bmSmooth(420,900,v0),k=Y.lk=Y.lt===0||Y.lk===undefined?k0:lerp(Y.lk,k0,1-Math.exp(-dt*5)),len=lerp(w.len,r.len,k);
  if(!Y.lt&&Y.st.fD)Y.ph=bmBestPhase(Y.st.fD,k);Y.lt=1;const g=clamp((R.gd??1)*1.6,-1,1),at=ph=>{const a=k<1?castPose(w,ph*w.n/w.fps):null,b=k>0?castPose(r,(ph+BM_RUN)*r.n/r.fps):null;return a&&b?castMix(a,b,k):a||b;};
  if(old){const st=clamp(v/(len*2.15),1,1.3);Y.ph=(Y.ph||0)+dt*v0/(len*st)*g;return bmSteer({...at(Y.ph)},R.ga||0);}   // 拿著球走去發球：手的位置會回饋給模擬（拋球的起點），步伐照舊
  Y.ph=(Y.ph||0)+dt*strideRate(v0,len)*g;const S=strideOf(v,len,k),o={...at(Y.ph)};   // 步頻、踩地、騰空怎麼分：stride.js
  for(const s of'LR'){const f=stridePhase(Y.ph,s==='L'?0:.5,S),q=(f===Y.ph?o:at(f))[s];o[s]={...o[s],b:strideReach(q.b,S.z),fq:q.fq,k:q.k,to:q.to};}
  return bmSteer(o,R.ga||0);}
const caReady=()=>castPose(BODY_CLIPS.bump,Math.max(0,BODY_CLIPS.bump.key-.42));   // 他墊球片段裡蹲低等球的那一刻
const caLift=(c,t)=>c.up!==undefined&&c.down!==undefined&&t>c.up&&t<c.down?.5*9.81*CAST_PX*(t-c.up)*(c.down-t):0;
const caDown=(q,y)=>({...q,hp:[q.hp[0],q.hp[1]-y,q.hp[2]]});
const CA_F65=new Float32Array(65);
const caOld=p=>{let n=0;for(const k of['hp','hq','cq','nq'])for(const v of p[k])CA_F65[n++]=v;for(const s of'LR'){const g=p[s];for(const k of['w','e','d','n','b','fq','k'])for(const v of g[k])CA_F65[n++]=v;CA_F65[n++]=g.curl;CA_F65[n++]=g.fan;CA_F65[n++]=g.pt;}return CA_F65;};
const CA_DIVE={sampleBody:castPose,mixBody:castMix,mirrorBody:castMirror,crouch:(q,k)=>{const r=caReady();return castMix(q,{...r,L:{...r.L,b:q.L.b,fq:q.L.fq},R:{...r.R,b:q.R.b,fq:q.R.fq}},clamp(k*.55,0,1));}};

// 每個人的風格（moveStyle.js）：同一段動作差一點點。改的是手腕、軀幹的位置，castTurn 換算成關節角度
const caOwn=(q,p,R,M,Y,k,t,s,dt,GM,dv)=>{const X=k==='loco'?null:BODY_CLIPS[k]||null;return castTurn(q,mvPose(q,p,R,M,Y,k,t,X,s,dt,{cock:X&&/^spike/.test(k)?bmBowOf(X,k)[1]:0,kx:M.kx,ttg:s.air?bmTtg(p):0,guard:k==='stand'?lerp(.55,1,bmSmooth(.3,1,GM.lv))*s.guard:0,own:false,low:!!dv,sample:sampleBody}));};
// 得分、失分：照個性分成幾種（moveStyle.js 的 mvEmo）
const caEmo=(q,p,R,M,k,t)=>{const st=castPose(BODY_CLIPS.stand,WORLD.time),e=mvEmo(q,p,R,M,k,t,st,castMix);return M.em&&M.em.kind?castTurn(st,e,true):e;};

// 每一格呼叫一次。s＝animator.js 算好的狀態
export function castDrive(p,R,dt,s){const Y=R.glb.body,C=castSetup(R,Y),M=Y.st||(Y.st={k:'',t:0,w:1,f:1,land:0}),m=R.glb.m,Kw=Y.u*m.scale.x,Kc=m.scale.x*C.k;faceDrive(p,R,dt,s);mvMeet(p,R);
  CA_DIVE.loco=(D,v,h)=>{const a=R.ga,b=R.gd,c=Math.cos(D.y),n=Math.sin(D.y);R.gd=1;R.ga=v>.8?clamp(Math.atan2(D.vx*c-D.vz*n,D.vx*n+D.vz*c),-1.3,1.3):0;const q=castLoco(Y,R,v,h,Kw);R.ga=a;R.gd=b;return v<2.4?castMix(caReady(),q,caSm(.6,2.4,v)):q;};
  const dv=diveStep(p,R,dt,s,Y,M,Kw,CA_DIVE);let[k,t,len]=dv?[dv.k,dv.t,dv.len]:bmPick(p,R,s,dt,Y,Kw);
  {const g=R.g.position,l=M.g0,d=l?Math.hypot(g.x-l[0],g.z-l[1]):0;if(!dv&&(d>1.2||d>.3&&M.ws!==WORLD.state))M.snap=2;M.g0=[g.x,g.z];M.ws=WORLD.state;if(M.snap>0){M.snap--;C.D=null;C.lim=null;M.fD=null;Y.pl2=null;Y.lim=Y.lim2=null;M.last=null;M.lp=null;R.yv=undefined;if(M.gm)M.gm.br=0;}}   // 換發球重新站位：直接換成新的，不銜接
  R.rx=R.ry=R.rz=0;if(dv){R.rx=dv.rx;R.rz=dv.rz;if(Y.ro)Y.ro.o[0]=Y.ro.o[1]=Y.ro.o[2]=0;Y.ca=dv.ca;Y.left=dv.left||null;}else bmRoot(Y,R,p,k,t,dt,Kw);
  const mv=C.real?null:mvOf(p);if(M.gm&&!C.real){const own=mv&&!(WORLD.server===p&&WORLD.state==='serve');M.gm.am=own?mv.al.am:1;M.gm.tp=own?mv.al.tp:1;}
  const GM=gmStep(M,p,R,dt),hold=WORLD.state==='serve'&&WORLD.server===p&&!WORLD.ball.toss,flip=/^spike|^serve/.test(k)&&!hitHand(p);let q,hop=false;R.hh=hold?(hitHand(p)?C.real:!C.real)?'R':'L':null;/* 拿球的手：片段裡掌心朝上的那隻（拋球起點讀這裡）。茜、澪、晴一直是另一隻，換了發球節奏會變，先不動 */
  M.mt=s.run&&s.sp>.35?(M.k&&M.k!=='loco'&&!/^(stand|serve|bump|set|dive)/.test(M.k)&&!(M.mt>0)?1:M.mt||0)+dt:0;const start=k==='loco'&&M.mt<.26;
  if(dv)q=dv.q;
  else if(k==='loco'){if(!start&&M.s0&&M.last&&M.k==='loco'){Y.ph=bmBestPhase(caOld(M.last),Y.lk);hop=true;}const s1=start&&!M.s0&&M.last&&M.mt<.1;M.s0=start;q=castLoco(Y,R,s.sp,M.gd??dt,Kw,hold);if(s1){Y.ph=bmPush(Y,R,p,M.last,s.sp/Kw);q=castLoco(Y,R,s.sp,0,Kw,hold);}
    if(hold){const V=bmClip(bmHoldClip(p));let h=castPose(V,V.toss-.3);if(!hitHand(p))h=castMirror(h);q={...q,cq:caQ(q.cq,h.cq,.5)};for(const S of'LR'){const g=h[S],d=[0,1,2].map(i=>q.hp[i]-h.hp[i]);q[S]={...q[S],w:g.w.map((v,i)=>v+d[i]),e:g.e,d:g.d,n:g.n,cl:g.cl,uq:g.uq,el:g.el,curl:g.curl,fan:g.fan,pt:g.pt};}}}
  else if(BODY_KEYS[k])q=castFrom(sampleKeys(BODY_KEYS[k],t));
  else if(k==='stand'||!BODY_CLIPS[k]){q=castPose(BODY_CLIPS.stand,k==='stand'?t:WORLD.time+(R.g.id%7)*1.1);if(k==='stand'&&s.guard>.02)q=castMix(q,caReady(),lerp(.55,1,bmSmooth(.3,1,GM.lv))*s.guard);if(!C.real&&k==='stand')q=castTurn(q,gmAlive(q,GM,t,s.guard));}   // 舊骨架的角色原本站著會換重心，留著
  else{const L=BODY_CLIPS[k];q=castPose(L,t);if(/^block[LR]/.test(k)){const x=q.hp[0],u=v=>[v[0]-x,v[1],v[2]];q={...q,hp:u(q.hp),L:{...q.L,w:u(q.L.w),b:u(q.L.b)},R:{...q.R,w:u(q.R.w),b:u(q.R.b)}};}
    if(s.air)q.lf=caLift(L,t);if(flip)q=castMirror(q);
    // 著地後還在跑：慢慢接回跑步
    if(L.down!==undefined&&!s.air&&t>L.down&&s.run&&s.sp>.9)q=castMix(q,castLoco(Y,R,s.sp,M.gd??dt,Kw),bmSmooth(p.human?.13:.18,p.human?.36:.46,t-L.down)*bmSmooth(.9,2.4,s.sp));else Y.lt=0;
    // 跳起來托球：上半身是托球，骨盆和腿照他的跳躍
    if(M.jl!=null&&/^set/.test(k)){const J=BODY_CLIPS.jump,j=castPose(J,M.jl);if(s.air)j.lf=caLift(J,M.jl);q={...q,hp:j.hp,hq:j.hq,lq:j.lq,lf:j.lf};for(const S of'LR')q[S]={...q[S],b:j[S].b,fq:j[S].fq,k:j[S].k,to:j[S].to};}}
  if(!dv&&!s.intro&&(k==='cheer'||/^lose/.test(k)))q=caEmo(q,p,R,M,k,t);
  if(!C.real||WORLD.server!==p||WORLD.state!=='serve')q=caOwn(q,p,R,M,Y,k,t,s,dt,GM,dv);   // 茜、澪、晴發球時不加：拋球的起點讀手的位置，跟原本一樣
  if(!dv&&!hold&&(k==='loco'||k==='stand'||/^bump/.test(k)&&t<BODY_CLIPS[k].key-.3))q=gmLean(q,GM,1-(R.ct&&R.ct.w||0),k!=='loco');   // 起步往前傾、急停往後壓低、轉向往內側倒（groundMotion.js）
  if(k!=='loco'&&!/^(spike|block|jump)/.test(k))Y.lt=0;
  const cut=dv?dv.cut||k!==M.k&&!(k==='dive2'&&M.k==='dive'):hop||k!==M.k||k!=='loco'&&k!=='stand'&&!/^lose/.test(k)&&Math.abs(t-M.t)>.05+dt*2.5,h=(p.y>0?p.y:0)/Kc,dy=M.air&&!s.air?M.py||0:0;M.py=h;
  if(!dv)q=bmLook(Y,R,q,k,dt,Kw);q=castBlend(C,q,dt,cut||dy>0,k!==M.k?len*(/^(spike|block|set|dive|bump)/.test(k)||M.k==='loco'?1.25:1.9):hop?.2:.12,dy);M.k=k;M.t=t;M.fD=caOld(q);
  // 身體有重量：骨盆慢半拍跟上場上的位置，腳照樣踩在地上
  {const g=R.g.position,S=gmSway(GM,g.x,g.z,dt,!dv&&!s.air&&!hold&&!(p.swing>0)&&(k==='loco'||k==='stand'),p.human),a=Math.cos(R.g.rotation.y),n=Math.sin(R.g.rotation.y);if(dv||hold){S.x=g.x;S.z=g.z;S.ox=S.oz=0;S.vx=dv&&M.lp?M.lp.vx:0;S.vz=dv&&M.lp?M.lp.vz:0;}else if(Math.abs(S.ox)+Math.abs(S.oz)>.001){const u=(1-(R.ct&&R.ct.w||0))/Kc;q=gmShift(q,(S.ox*a-S.oz*n)*u,(S.ox*n+S.oz*a)*u);}}
  q=bmPlant(Y,R,q,dt,Kc,dv?!dv.plant:s.air,k,start,GM);if(!dv&&(k==='stand'||k==='loco'))q=bmNeck(q,M);M.last=q;Y.fl=s.air;
  const f={...q,speed:(dv?dv.sp:s.sp)/Kc};C.fx.update(PRES.hitstop>0?0:dt,f);caWrite(Y,C,f,dt);M.ld=s.air?.1:Math.max(0,(M.ld||0)-dt);if(!s.air&&!dv&&M.ld>0)caLand(C,f.lf||0);M.air=s.air;
  {const g=R.g.position,l=M.lp;if(dt>0){const v=l&&Math.hypot(g.x-l.x,g.z-l.z)<.4,e=1-Math.exp(-dt*30);M.lp={x:g.x,z:g.z,y:R.g.rotation.y,vx:v?lerp(l.vx,(g.x-l.x)/dt,e):0,vz:v?lerp(l.vz,(g.z-l.z)/dt,e):0};}}}   // 撲出去時從這裡接（diveMotion.js）

// ---- 發球：拋球手的手掌、擊球手的肩膀放在跟以前一樣的位置（只給舊骨架角色；茜、澪、晴本來就一樣）
//   拋球從手掌開始、擊球點在人的左邊或右邊看肩膀（sim/actions/serve.js 的 startToss、srvContact），
//   手掌差 5 公分、肩膀差 1 公分，拋球時間和按鍵分數就會變。位置照以前解手臂的算法（bodyRef）每格算出來，再真的把手和肩膀移過去：畫面和模擬用同一隻手
//   手掌只管拿球到放手，放手後 0.25 秒退掉；鎖骨管到球打出去
const TS_FADE=.25,TS_MAX=.1;let tsV=null;
const tsS=x=>x*x*(3-2*x);
// 骨頭在世界座標裡多轉 q
const tsTurn=(b,q)=>{const{P,Q}=tsV;b.parent.getWorldQuaternion(P);b.getWorldQuaternion(Q).premultiply(q);b.quaternion.copy(P.invert()).multiply(Q);b.updateMatrixWorld(true);};
// 手腕移到 T：手肘彎多少照三角形算、往原本的方向彎；手掌的朝向不變
function tsReach(u,f,h,T){const{s,e,w,a,b,x,q,H,P}=tsV;h.getWorldQuaternion(H);u.getWorldPosition(s);f.getWorldPosition(e);h.getWorldPosition(w);const l1=s.distanceTo(e),l2=e.distanceTo(w),d=clamp(s.distanceTo(T),Math.abs(l1-l2)+.01,(l1+l2)*.995);
  a.subVectors(s,e).normalize();b.subVectors(w,e).normalize();x.crossVectors(a,b);if(x.lengthSq()>1e-6)tsTurn(f,q.setFromAxisAngle(x.normalize(),Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1))-Math.acos(clamp(a.dot(b),-1,1))));
  h.getWorldPosition(w);a.subVectors(w,s).normalize();b.subVectors(T,s).normalize();tsTurn(u,q.setFromUnitVectors(a,b));f.getWorldQuaternion(P);h.quaternion.copy(P.invert()).multiply(H);h.updateMatrixWorld(true);}

// castDrive 之後、手貼球（contact.js）之前呼叫
export function castToss(p,R,dt){const Y=R.glb&&R.glb.body,C=Y&&Y.cast,M=Y&&Y.st;if(!C||C.real||!M||!M.last)return;const B=C.B,srv=WORLD.state==='serve'&&WORLD.server===p,hold=srv&&!WORLD.ball.toss&&!!R.hh,K=Y.ts||(Y.ts={c:0,w:0,s:'R',d:new TH.Vector3()}),st=M.snap>0?1:dt/TS_FADE;
  K.c=clamp(K.c+(srv?st:-st),0,1);K.w=clamp(K.w+(hold?st:-st),0,1);if(!K.c&&!K.w)return;
  if(!tsV){const v=()=>new TH.Vector3(),q=()=>new TH.Quaternion();tsV={s:v(),e:v(),w:v(),a:v(),b:v(),x:v(),m:v(),t:v(),q:q(),H:q(),P:q(),Q:q()};}const{w,m,t,q,P}=tsV,Kw=Y.u*R.glb.m.scale.x,L=castToOld(M.last),G=hold?aeHold(L,ballR(0)/Kw):null,S=bodyRef(Y,G?G[0]:L);if(G)R.hh=G[1];   // 拿球的手照掌心朝上的那隻（跳飄的片段跟其他發球相反）
 
  S.hips.updateMatrixWorld(true);if(K.c){const s=hitHand(p)?'L':'R',c=B['clavicle'+s],u=B['upperArm'+s];q.copy(c.quaternion);c.quaternion.slerp(S['clavicle'+s].quaternion,tsS(K.c));u.quaternion.premultiply(q.premultiply(P.copy(c.quaternion).invert()));   // 只移肩膀的位置，上臂的方向不變
    // 腰彎的分法跟以前不同，上身會偏將近 1 公分：從腰椎轉回來（約 1 度，最多 3 度），腳不動
    B.hips.updateMatrixWorld(true);const ref=(k,o)=>o.setFromMatrixPosition(S[k].matrixWorld).multiplyScalar(Y.u).applyMatrix4(B.hips.parent.matrixWorld);ref('upperArm'+s,t).sub(ref('hips',m)).add(B.hips.getWorldPosition(m));B.spine.getWorldPosition(m);u.getWorldPosition(w).sub(m).normalize();t.sub(m).normalize();
    const g=w.angleTo(t),e=tsS(K.c)*Math.min(1,.052/Math.max(g,1e-4));if(g>1e-4)tsTurn(B.spine,q.setFromUnitVectors(w,t).slerp(P.identity(),1-e));}
  B.hips.updateMatrixWorld(true);if(!K.w)return;
  if(hold){const s=K.s=R.hh;t.setFromMatrixPosition(S['hand'+s].matrixWorld).lerp(m.setFromMatrixPosition(S['f1a'+s].matrixWorld),.6).multiplyScalar(Y.u).applyMatrix4(B.hips.parent.matrixWorld);
    B['hand'+s].getWorldPosition(w).lerp(B['f1a'+s].getWorldPosition(m),.6);K.d.subVectors(t,w).clampLength(0,TS_MAX).applyQuaternion(P.copy(R.g.quaternion).invert());}
  const h=B['hand'+K.s];h.getWorldPosition(t).addScaledVector(w.copy(K.d).applyQuaternion(R.g.quaternion),tsS(K.w));tsReach(B['upperArm'+K.s],B['lowerArm'+K.s],h,t);}
