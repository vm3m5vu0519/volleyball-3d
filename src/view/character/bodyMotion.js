// 全身動作（同事的 three.js 版「晴」那一套）：片段記的是「骨盆、胸、頭的方向＋手腕、腳掌的位置和朝向」，這裡解成每節骨頭的轉動。
//   只有照那套骨架規格做的角色（骨頭名稱有 J_Bip_C_Waist、J_Bip_C_NeckMid）會用；其他角色照舊用 animator.js 算的姿勢。
//   只影響畫面：播哪一段、播到哪裡，全部從模擬的狀態推出來（碰球那一格一定對到片段的碰球時刻），不會改到模擬。
//   片段沒有的動作（被打飛、輸球）回到 animator.js 的姿勢，兩邊用零點一秒左右交接。
import { clamp, lerp } from '../../core/math.js';
import { BODY_CLIPS, BODY_W } from '../../data/bodyClips.js';
import { BODY_KEYS } from '../../data/bodyKeys.js';
import { G, HANDUP, OVERY, PG, SRVY } from '../../data/court.js';
import { jumpSrv, srvContact } from '../../sim/actions/serve.js';
import { predict } from '../../sim/ball/physics.js';
import { humanEta } from '../../sim/player/control.js';
import { jumpProf, pGravK, timeToApex } from '../../sim/player/motion.js';
import { motionPick } from '../../model/motionPick.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, tnet } from '../../sim/world.js';
import { ballR, bumpSoon, hitHand, predictRel } from './contact.js';
import { diveSoon, diveStep } from './diveMotion.js';
import { faceDrive } from './faceMotion.js';
import { aeGeo, aeHold, aeLand, aeReach, aeRelax, aeStep, aeWant, aeWrist } from './armEase.js';
import { BodyFlex } from './flex.js';
import { footRoll } from './footRoll.js';
import { gmAlive, gmBraking, gmCrouch, gmLean, gmShift, gmShuffle, gmStep, gmSway } from './groundMotion.js';
import { MOCAP } from './mocap.js';
import { mvEmo, mvForm, mvMeet, mvOf, mvPose } from './moveStyle.js';
import { strideOf, stridePhase, strideRate, strideReach } from './stride.js';
import { TH } from '../renderer.js';

export const BM_RUN=BODY_CLIPS.run.sync||0;   // 跑步從哪裡開始播，左右腳才跟走路同一拍（build_clips.mjs 量的）
export const bmGrav=9.81*408,bmLeg=286;   // bmLeg＝片段那副骨架的大腿＋小腿（像素）
export const bmSmooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const bmNorm=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return[q[0]/l,q[1]/l,q[2]/l,q[3]/l];};
const bmMixV=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),bmMixQ=(a,b,k)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1;return bmNorm(a.map((v,i)=>v+(b[i]*s-v)*k));};
// ---- 片段：解碼、取樣、左右對調、混合、轉向
const _bmDec=new Map(),_bmF=new Float32Array(BODY_W);
function bmDecode(c){let a=_bmDec.get(c);if(a)return a;const b=atob(c.d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);a=new Int16Array(u.buffer);for(let i=BODY_W;i<a.length;i++)a[i]+=a[i-BODY_W];_bmDec.set(c,a);return a;}
export const bodyDur=c=>(c.n-1)/c.fps;
// 取樣用前後四格的平滑曲線：片段每秒 30 格，畫面 60、120、144 格都是連續的動作，不是直線接起來
const _bmQ=[3,7,11,30,55],_bmS=[0,0,0,0].map(()=>new Int8Array(BODY_W).fill(1));
export function sampleBody(c,t){const a=bmDecode(c);let x=t*c.fps,i,k;const L=c.loop,W=L?n=>((n%c.n)+c.n)%c.n:n=>clamp(n,0,c.n-1);if(!L)x=clamp(x,0,c.n-1);i=Math.floor(x);k=x-i;
  const o1=W(i)*BODY_W,o0=W(i-1)*BODY_W,o2=W(i+1)*BODY_W,o3=W(i+2)*BODY_W,k2=k*k,k3=k2*k,c0=-.5*k3+k2-.5*k,c1=1.5*k3-2.5*k2+1,c2=-1.5*k3+2*k2+.5*k,c3=.5*k3-.5*k2;
  [o0,o2,o3].forEach((o,m)=>{for(const q of _bmQ){let d=0;for(let n=q;n<q+4;n++)d+=a[o1+n]*a[o+n];_bmS[m].fill(d<0?-1:1,q,q+4);}});
  for(let n=0;n<BODY_W;n++)_bmF[n]=c0*a[o0+n]*_bmS[0][n]+c1*a[o1+n]+c2*a[o2+n]*_bmS[1][n]+c3*a[o3+n]*_bmS[2][n];
  let o=0;const g=(n,s)=>{const r=[];for(let m=0;m<n;m++)r.push(_bmF[o++]/s);return r;},p={hp:g(3,20),hq:bmNorm(g(4,3e4)),cq:bmNorm(g(4,3e4)),nq:bmNorm(g(4,3e4))};
  for(const s of'LR')p[s]={w:g(3,20),e:g(3,1e4),d:g(3,1e4),n:g(3,1e4),b:g(3,20),fq:bmNorm(g(4,3e4)),k:g(3,1e4),curl:g(1,1e4)[0],fan:g(1,1e4)[0],pt:g(1,1e4)[0]};
  return c.mirror?mirrorBody(p):p;}
const bmFlipV=a=>[-a[0],a[1],a[2]],bmFlipQ=q=>[q[0],-q[1],-q[2],q[3]];
export function mirrorBody(p){const o={hp:bmFlipV(p.hp),hq:bmFlipQ(p.hq),cq:bmFlipQ(p.cq),nq:bmFlipQ(p.nq)};for(const[s,r]of[['L','R'],['R','L']]){const g=p[r];o[s]={w:bmFlipV(g.w),e:bmFlipV(g.e),d:bmFlipV(g.d),n:bmFlipV(g.n),b:bmFlipV(g.b),fq:bmFlipQ(g.fq),k:bmFlipV(g.k),curl:g.curl,fan:g.fan,pt:g.pt};}return o;}
export function mixBody(a,b,k){if(k<=0)return a;if(k>=1)return b;const o={hp:bmMixV(a.hp,b.hp,k),hq:bmMixQ(a.hq,b.hq,k),cq:bmMixQ(a.cq,b.cq,k),nq:bmMixQ(a.nq,b.nq,k)};
  for(const s of'LR'){const x=a[s],y=b[s],r=o[s]={};for(const n of['w','e','d','n','b','k'])r[n]=bmMixV(x[n],y[n],k);r.fq=bmMixQ(x.fq,y.fq,k);for(const n of['curl','fan','pt'])r[n]=lerp(x[n],y[n],k);}return o;}
// 下半身轉向移動的方向（側移、斜跑），胸口只跟一點、頭和手留在原本的方向
export function bmSteer(p,a){if(Math.abs(a)<.01)return p;const c=Math.cos(a),s=Math.sin(a),h=Math.sin(a/2),w=Math.cos(a/2),h2=Math.sin(a*.12),w2=Math.cos(a*.12),d=v=>[v[0]*c+v[2]*s,v[1],v[2]*c-v[0]*s],q=(v,S,C)=>[C*v[0]+S*v[2],C*v[1]+S*v[3],C*v[2]-S*v[0],C*v[3]-S*v[1]];
  const o={...p,hq:q(p.hq,h*.7,Math.sqrt(1-h*h*.49)),cq:q(p.cq,h2,w2)};for(const k of'LR'){const g=p[k];o[k]={...g,b:d(g.b),fq:q(g.fq,h,w),k:d(g.k)};}return o;}
const bmLift=(p,y)=>{if(!y)return p;const u=v=>[v[0],v[1]+y,v[2]],o={...p,hp:u(p.hp)};for(const s of'LR')o[s]={...p[s],w:u(p[s].w),b:u(p[s].b)};return o;};

// ---- 動作擷取：影片偵測到的 33 個人體點（MediaPipe 世界座標，公尺）→ 同一種全身片段
//   位置照腿長、臂長換算到片段的骨架；骨盆、胸、頭、手掌、腳掌的方向各用三個點定出來。偵測不到手指彎曲，固定微彎
const bmUnit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];},bmSub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],bmAdd=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],bmMid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],bmCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],bmLen=v=>Math.hypot(v[0],v[1],v[2]);
const bmScale=[20,20,20,...Array(12).fill(3e4),...[0,1].flatMap(()=>[20,20,20,...Array(9).fill(1e4),20,20,20,...Array(4).fill(3e4),...Array(6).fill(1e4)]),16,16,16,1e4,400,...Array(9).fill(1e4)];
// 橫軸 x（盡量）、縱軸 y（一定）→ 四元數；keep='z' 時改成 z 一定、y 盡量
function bmFrame(x,y,z){let X,Y_,Z;if(z){Z=bmUnit(z);X=bmUnit(bmCross(y,Z));Y_=bmCross(Z,X);}else{Y_=bmUnit(y);Z=bmUnit(bmCross(x,Y_));X=bmCross(Y_,Z);}if(!bmT)bmT=bmTmp();bmT.m1.set(X[0],Y_[0],Z[0],0,X[1],Y_[1],Z[1],0,X[2],Y_[2],Z[2],0,0,0,0,1);const q=bmT.qd.setFromRotationMatrix(bmT.m1);return[q.x,q.y,q.z,q.w];}
const bmTurn=(q,v)=>{bmT.v.set(v[0],v[1],v[2]).applyQuaternion(bmT.qc.set(q[0],q[1],q[2],q[3]));return[bmT.v.x,bmT.v.y,bmT.v.z];};
export function bodyFromPoints(frames,key,fps,flip){   // frames：每格 33 點，已轉成人物座標（面向 +Z、左手在 +X、y 往上，任意單位）
  const rows=[],med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1],D=(f,a,b)=>bmLen(bmSub(f[a],f[b])),leg=med(frames.map(f=>(D(f,23,25)+D(f,25,27)+D(f,24,26)+D(f,26,28))/2)),arm=med(frames.map(f=>(D(f,11,13)+D(f,13,15)+D(f,12,14)+D(f,14,16))/2)),k=bmLeg/Math.max(1e-3,leg),ka=197/Math.max(1e-3,arm);
  for(const f of frames){const hm=bmMid(f[23],f[24]),sm=bmMid(f[11],f[12]),sp=bmUnit(bmSub(sm,hm)),P=i=>bmSub(f[i],hm).map(v=>v*k),lo=Math.min(P(29)[1],P(30)[1],P(31)[1],P(32)[1]),base=[0,348-Math.max(0,348+lo-3),0];base[1]=-lo+3;   // 最低的腳貼地
    const o={hp:[0,base[1]+20,0],hq:bmFrame(bmSub(f[23],f[24]),bmUnit(bmAdd([0,1,0],sp))),cq:bmFrame(bmSub(f[11],f[12]),sp)},ear=bmMid(f[7],f[8]),hz=bmUnit(bmSub(f[0],ear));{const ex=bmUnit(bmSub(f[7],f[8])),up=bmCross(hz,ex);o.nq=bmFrame(null,up,bmAdd(hz,up,.27));}   // 鼻子比耳朵低一點，扣掉約 15 度
    for(const[s,m,sh,el,wr,ix,pk,hp,kn,an,he,to]of[['L',1,11,13,15,19,17,23,25,27,29,31],['R',-1,12,14,16,20,18,24,26,28,30,32]]){const S0=bmAdd(o.hp,bmTurn(o.cq,[m*51,186,-9])),a=bmSub(f[ix],f[wr]),b=bmSub(f[pk],f[wr]),mid=bmMid(f[sh],f[wr]),e=bmSub(f[el],mid),kk=bmSub(f[kn],bmMid(f[hp],f[an])),ft=bmSub(f[to],f[he]),ball=bmAdd(base,bmAdd(P(he),bmSub(P(to),P(he)),.72));
      o[s]={w:bmAdd(S0,bmSub(f[wr],f[sh]),ka),e:bmLen(e)>.02*arm?bmUnit(e):[m*.3,-.3,-.9],d:bmUnit(bmAdd(a,b)),n:bmUnit(m>0?bmCross(b,a):bmCross(a,b)),b:[ball[0],Math.max(7,ball[1]),ball[2]],fq:bmFrame(null,[0,1,0],ft),k:bmLen(kk)>.03*leg?bmUnit(kk):[0,0,1],curl:.35,fan:.3,pt:0};}
    rows.push(flip?mirrorBody(o):o);}
  const n=rows.length,sm=rows.map((r,i)=>mixBody(mixBody(rows[Math.max(0,i-1)],rows[Math.min(n-1,i+1)],.5),r,.5)),out=new Int16Array(n*BODY_W);let prev=null;
  sm.forEach((r,i)=>{const v=[...r.hp,...r.hq,...r.cq,...r.nq];for(const s of'LR'){const g=r[s];v.push(...g.w,...g.e,...g.d,...g.n,...g.b,...g.fq,...g.k,g.curl,g.fan,g.pt);}while(v.length<BODY_W)v.push(0);
    if(prev)for(const o of[3,7,11,30,55]){let d=0;for(let j=0;j<4;j++)d+=v[o+j]*prev[o+j];if(d<0)for(let j=0;j<4;j++)v[o+j]*=-1;}prev=v;v.forEach((x,j)=>{out[i*BODY_W+j]=clamp(Math.round(x*bmScale[j]),-32767,32767);});});
  for(let i=out.length-1;i>=BODY_W;i--)out[i]-=out[i-BODY_W];const u=new Uint8Array(out.buffer);let str='';for(let i=0;i<u.length;i+=8192)str+=String.fromCharCode(...u.subarray(i,i+8192));
  return{n,fps,loop:0,len:0,key:+(key/fps).toFixed(3),d:btoa(str)};}
// 片段代號 → 片段。結尾是 My 的＝自己從影片擷取的那一段（存在 MOCAP），其他是內建的
const bmMy={spikeMy:'spike',serveMy:'serve',bumpMy:'bump',setMy:'set',jumpMy:'jump',blockMy:'block',diveMy:'dive'};
export const bmClip=k=>{const m=bmMy[k];return m?MOCAP[m]&&MOCAP[m].body||BODY_CLIPS[m]:BODY_CLIPS[k];};
// 自己操控的球員可以指定版本（「模型與動作」頁的「比賽用這個」）。沒選過、但有自己擷取的影片，就用影片那段。回傳 ''＝沒指定
export const BM_PICK={spike:['spike','spike1','spike2'],serve:['serve','serve1'],set:['set','set1','set2'],bump:['bump','bump1'],jump:['jump']};
export function bmMine(k){const v=motionPick(k),my=k+'My',has=!!(MOCAP[k]&&MOCAP[k].body);return v===undefined||v===my?has?my:'':BM_PICK[k].includes(v)?v:'';}
// 同一種動作有好幾個版本：每位球員固定用一種，場上的人才不會動得一模一樣。自己指定的版本優先
const bmVars={spike:['spike','spike1','spike2'],serve:['serve','serve1'],set:['set','set1','set2'],bump:['bump','bump1'],dive:['dive','dive1','dive2'],jump:['jump']},bmVar=(k,p)=>p===WORLD.human&&BM_PICK[k]&&bmMine(k)||(k==='dive'&&p.human?k:/* 玩家撲球救到的位置比較高，用手伸得最高的那段 */mvForm(p,k)/* 照這個人的習慣（data/moveStyle.js） */||bmVars[k][Math.max(0,WORLD.players.indexOf(p))%bmVars[k].length]);
// 直接擺一個姿勢（「模型與動作」頁用；dt＝0 是跳到那一格，關節不跟上一格接）
export function bodyPose(R,q,dt=0){const Y=R.glb.body;Y.fl=false;Y.ez=0;if(!(dt>0))Y.aim=Y.pol=null;bmSolve(Y,q,dt);for(const k of Y.main)Y.b[k].quaternion.copy(Y.S[k].quaternion);Y.b.hips.position.copy(Y.S.hips.position).multiplyScalar(Y.u);Y.b.hips.updateMatrixWorld(true);}
// 直接播一段（檢查用）
export const bodyPlay=(R,c,t)=>bodyPose(R,sampleBody(c,t));
// 片段裡的球（像素，照片段原本的左右手）：位置、大小 0～1、轉了幾圈（弧度）
export function bodyBall(c,t){const a=bmDecode(c),x=c.loop?((t*c.fps)%c.n+c.n)%c.n:clamp(t*c.fps,0,c.n-1),i=Math.floor(x),j=c.loop?(i+1)%c.n:Math.min(i+1,c.n-1),k=x-i,g=(n,s)=>lerp(a[i*BODY_W+n],a[j*BODY_W+n],k)/s;return{p:[g(65,16),g(66,16),g(67,16)],s:g(68,1e4),spin:g(69,400)};}
// 片段這一刻往前走多快（像素／秒）
export const bodyPace=(c,t)=>c.loop?c.len?c.len*c.fps/c.n:0:(bmTr(c,t+1/c.fps)-bmTr(c,t-1/c.fps))*c.fps/2;

// ---- 骨架：從模型抄一副只有主要骨頭的骨架（單位換成像素），在旁邊解好再把轉動抄回模型
const bmFing=['Index','Middle','Ring','Little','Thumb'],bmNames={hips:'J_Bip_C_Hips',spine:'J_Bip_C_Spine',spine2:'J_Bip_C_Waist',chest:'J_Bip_C_Chest',chest2:'J_Bip_C_UpperChest',neck:'J_Bip_C_Neck',neck2:'J_Bip_C_NeckMid',head:'J_Bip_C_Head'};
for(const s of'LR'){Object.assign(bmNames,{['clavicle'+s]:`J_Bip_${s}_Shoulder`,['upperArm'+s]:`J_Bip_${s}_UpperArm`,['lowerArm'+s]:`J_Bip_${s}_LowerArm`,['hand'+s]:`J_Bip_${s}_Hand`,['upperLeg'+s]:`J_Bip_${s}_UpperLeg`,['lowerLeg'+s]:`J_Bip_${s}_LowerLeg`,['foot'+s]:`J_Bip_${s}_Foot`,['toe'+s]:`J_Bip_${s}_ToeBase`});
  bmFing.forEach((f,i)=>[1,2,3].forEach(j=>bmNames[`f${i}${'abc'[j-1]}${s}`]=`J_Bip_${s}_${f}${j}`));}
let bmT=null;
const bmTmp=()=>{const v=()=>new TH.Vector3(),q=()=>new TH.Quaternion();return{A:v(),B:v(),C:v(),D:v(),E:v(),P:v(),X:v(),Z:v(),ru:v(),rl:v(),t:v(),v:v(),qa:q(),qb:q(),qc:q(),qd:q(),H:q(),K:q(),N:q(),I:q(),q1:q(),q2:q(),A1:v(),m1:new TH.Matrix4(),m2:new TH.Matrix4()};};
// 比例跟標準骨架不同的角色（腳踝在正確高度、腿比較長，例如換成共用素體的）：不能用小腿長度推整個人的大小，不然會被當成更大的人，手腳每個目標都偏掉二三十度。
//   改成頭、髖、肩、腳踝的高度分開量。標準骨架的腳踝是 62 像素，差不多的照舊
const BM_STD={head:590,hip:368,sho:554,ank:62};
function bmOwnSize(b){const y=o=>{let h=0;for(;o&&o.isBone;o=o.parent)h+=o.position.y;return h;},u=y(b.head)/BM_STD.head,ank=y(b.footL)/u;return ank>BM_STD.ank-12?null:{u,ank,rise:y(b.hips)/u-BM_STD.hip,riseW:y(b.upperArmL)/u-BM_STD.sho};}
export function bodySetup(m,px){   // px＝中介骨架自己量好的單位和高度差（bodyProxy.js）
  if(!m.getObjectByName(bmNames.spine2)||!m.getObjectByName(bmNames.neck2))return null;if(!bmT)bmT=bmTmp();
  const b={},S={};for(const k in bmNames){const o=m.getObjectByName(bmNames[k]);if(!o)return null;b[k]=o;}
  if(!px)px=bmOwnSize(b);
  const u=px?px.u:(b.lowerLegL.position.length()+b.footL.position.length())/bmLeg,root=new TH.Object3D(),rest={};
  for(const k in bmNames){const o=S[k]=new TH.Object3D();o.position.copy(b[k].position).multiplyScalar(1/u);rest[k]=o.position.clone();}
  const inv=new Map(Object.keys(b).map(k=>[b[k],k]));for(const k in bmNames){let q=b[k].parent;while(q&&!inv.has(q))q=q.parent;(q?S[inv.get(q)]:root).add(S[k]);}
  // 手掌的基準方向：手腕→中指根，掌心朝身體
  const hand={};for(const[s,g]of[['L',1],['R',-1]]){const d=rest['f1a'+s].clone();d.normalize();hand[s]={d:[d.x,d.y,d.z],n:[g*g*(s==='L'?d.y:-d.y),s==='L'?-d.x:d.x,0]};}
  // 站直時頭頂的高度（像素）：頭骨往上約 105 像素是頭頂
  root.updateMatrixWorld(true);const top=new TH.Vector3().setFromMatrixPosition(S.head.matrixWorld).y+105;
  // 腿長換算過了，但骨盆到髖關節、腳踝到腳掌的高度每個角色不同（標準骨架是 20 和 55）：差多少，骨盆就跟著高多少，不然膝蓋會永遠多彎十幾度
  const rise=px?px.rise:-rest.upperLegL.y-20+(-rest.toeL.y-55),riseW=px?px.riseW:rise;
  return{b,S,root,rest,u,hand,top,rise,riseW,geo:aeGeo(rest,rise-riseW),ank:px?px.ank:62,main:Object.keys(bmNames)};}
// 讓骨頭指向 X：扭轉接著上一格走，再慢慢回到標準的扭轉。手舉過頭、往反方向伸的時候標準扭轉不唯一，直接算會瞬間翻半圈
function bmAim(o,r,X,Y,key,dt){const{q1,q2,A1}=bmT;q1.setFromUnitVectors(r,X);const st=Y&&dt>0?(Y.aim||(Y.aim={})):null;if(!st){o.quaternion.copy(q1);return;}
  const l=st[key];if(!l||l.w!==l.w){st[key]=q1.clone();o.quaternion.copy(q1);return;}
  A1.copy(r).applyQuaternion(l);q2.setFromUnitVectors(A1,X).multiply(l);if(q2.dot(q1)<0)q1.set(-q1.x,-q1.y,-q1.z,-q1.w);
  q2.slerp(q1,(1-Math.exp(-dt*10))*bmSmooth(-.75,.1,r.dot(X))).normalize();l.copy(q2);o.quaternion.copy(q2);}
// 彎曲方向（手肘、膝蓋朝哪）：每秒最多轉約 1000 度，混合時長度變成 0 也不會翻過去
function bmPole(v,Y,key,dt){const st=Y&&dt>0?(Y.pol||(Y.pol={})):null;if(!st)return v;const L=v.length(),l=st[key];if(!l||l.x!==l.x){st[key]=v.clone().normalize();return v;}
  if(L<.05)return v.copy(l);v.multiplyScalar(1/L);const a=l.angleTo(v),m=18*dt*Math.min(1,L*1.6);if(a>m){if(a>3.05)v.x+=.12;v.lerpVectors(l,v,m/a).normalize();}l.copy(v);return v;}
// 兩節骨：轉上面那節和下面那節，讓末端到 goal，往 pole 的方向彎；下面那節的世界轉動留在 qa
function bmLimb(up,lo,end,goal,pole,Y,key,dt){const{A,C,D,E,P,X,ru,rl,qa,qb}=bmT;up.updateWorldMatrix(true,false);A.setFromMatrixPosition(up.matrixWorld);ru.copy(lo.position);rl.copy(end.position);const a=ru.length(),b=rl.length();ru.normalize();rl.normalize();
  D.copy(goal).sub(A);const L=a+b,s0=L*(key[0]==='g'?.965:.93),l=key[0]==='a'?aeReach(a,b,D.length(),Y.ez):D.length(),d=l<=s0?Math.max(l,Math.abs(a-b)+2):s0+(L*.994-s0)*(1-Math.exp(-(l-s0)/(L*.994-s0)));D.normalize();P.copy(pole).addScaledVector(D,-P.dot(D)).normalize();const x=(a*a-b*b+d*d)/(2*d),y=Math.sqrt(Math.max(0,a*a-x*x));
  E.copy(A).addScaledVector(D,x).addScaledVector(P,y);C.copy(A).addScaledVector(D,d);
  qa.setFromRotationMatrix(up.parent.matrixWorld);X.copy(E).sub(A).normalize().applyQuaternion(qb.copy(qa).invert());bmAim(up,ru,X,Y,key+'u',dt);qa.multiply(up.quaternion);
  X.copy(C).sub(E).normalize().applyQuaternion(qb.copy(qa).invert());bmAim(lo,rl,X,Y,key+'l',dt);qa.multiply(lo.quaternion);}
const bmBasis=(m,d,n)=>{const{X,Z,P}=bmT;X.set(d[0],d[1],d[2]).normalize();Z.set(n[0],n[1],n[2]);Z.addScaledVector(X,-Z.dot(X)).normalize();P.crossVectors(Z,X);return m.makeBasis(X,P,Z);};
const bmHeel=[[0,-62,-26],[2,-62,14]],bmToe=[[0,-7,4],[1,-7,32]];
function bmSolve(Y,p,dt=0){const{S,rest}=Y,{A,B,C,D,t,v,qa,qb,qc,qd,H,K,N,I,m1,m2}=bmT,root=S.hips,share=(rel,l)=>{for(const[n,k]of l)S[n].quaternion.copy(I).slerp(rel,k);};
  H.set(...p.hq);const upK=clamp(1-2*(p.hq[0]*p.hq[0]+p.hq[2]*p.hq[2]),0,1),rise=Y.rise*upK,riseW=Y.riseW*upK;root.position.set(p.hp[0],p.hp[1]+rise,p.hp[2]);K.set(...p.cq);N.set(...p.nq);root.quaternion.copy(H);
  share(qb.copy(H).invert().multiply(K),[['spine',.25],['spine2',.30],['chest',.25],['chest2',.20]]);share(qb.copy(K).invert().multiply(N),[['neck',.30],['neck2',.25],['head',.45]]);
  // 腰和上胸往相反的方向各讓一點，背不會是一整塊直的板子
  if(p.bend)for(const[n,a,k]of[['spine',p.bend[0],1],['spine2',p.bend[0],.4],['chest',p.bend[1],-.5],['chest2',p.bend[1],-.9]]){v.copy(a).multiplyScalar(k*.8).applyQuaternion(qb.copy(H).invert());const l=v.length();if(l>1e-5)S[n].quaternion.premultiply(qc.setFromAxisAngle(v.divideScalar(l),l));}
  root.updateWorldMatrix(true,false);for(const n of['spine','spine2','chest','chest2'])S[n].updateWorldMatrix(false,false);
  for(const[s,m]of[['L',1],['R',-1]]){const F=S['foot'+s],toe=S['toe'+s],hd=S['hand'+s],hj=bmRot(p.hq,[rest['upperLeg'+s].x,rest['upperLeg'+s].y,rest['upperLeg'+s].z]),g=footRoll([p.hp[0]+hj[0],p.hp[1]+rise+hj[1],p.hp[2]+hj[2]],p[s],S['lowerLeg'+s].position.length(),F.position.length(),[toe.position.x,toe.position.y,toe.position.z],0);   // 腳踝勾到底就抬腳跟（footRoll.js）
    // 腿：從腳掌前緣推回腳踝；腳跟、腳尖低於地板就抬起來
    qc.set(...g.fq);let low=0;{const pitch=Math.asin(clamp(-v.set(0,0,1).applyQuaternion(qc).y,-1,1));toe.rotation.set(-clamp(pitch,0,1)*(1-.75*clamp((g.b[1]-9)/14,0,1)),0,0);
      for(const q of bmHeel)low=Math.min(low,v.set(q[0],q===bmHeel[0]||q===bmHeel[1]?-(Y.ank||62):q[1],q[2]).sub(toe.position).applyQuaternion(qc).y+g.b[1]);for(const q of bmToe)low=Math.min(low,v.set(...q).applyQuaternion(toe.quaternion).applyQuaternion(qc).y+g.b[1]);}
    B.copy(toe.position).applyQuaternion(qc);t.set(...g.b).sub(B);Y.gl=Y.fl?0:Math.min(1,(Y.gl??1)+(dt||1)*7);t.y-=low*Y.gl;bmLimb(S['upperLeg'+s],S['lowerLeg'+s],F,t,bmPole(v.set(...g.k),Y,'k'+s,dt),Y,'g'+s,dt);F.quaternion.copy(qa).invert().multiply(qc);
    // 鎖骨跟著手臂抬
    const cl=S['clavicle'+s],c2=S.chest2;A.copy(rest['clavicle'+s]).add(rest['upperArm'+s]).applyMatrix4(c2.matrixWorld);D.set(g.w[0],g.w[1]+riseW,g.w[2]).sub(A).normalize().applyQuaternion(qb.setFromRotationMatrix(c2.matrixWorld).invert());
    cl.rotation.set(0,-m*.24*clamp(D.z,-.7,1),m*.34*clamp((D.y+.25)/1.2,0,1),'YZX');if(p.shrug){cl.rotation.z+=m*p.shrug[0];cl.rotation.y-=m*p.shrug[1]+p.shrug[2];}bmLimb(S['upperArm'+s],S['lowerArm'+s],hd,t.set(g.w[0],g.w[1]+riseW,g.w[2]),bmPole(v.set(...g.e),Y,'e'+s,dt),Y,'a'+s,dt);
    bmBasis(m1,Y.hand[s].d,Y.hand[s].n);bmBasis(m2,g.d,g.n);m2.multiply(m1.transpose());qd.setFromRotationMatrix(m2);
    if(Y.ez>0){v.copy(hd.position).normalize().applyQuaternion(qa);D.set(...g.d).normalize();const x=aeWrist(v.angleTo(D)*57.3,Y.ez);if(x>0){v.cross(D).normalize();qd.premultiply(qc.setFromAxisAngle(v,-x/57.3));}}   // 手腕折太多：往前臂的方向轉回來一點
    hd.quaternion.copy(qa).invert().multiply(qd);
    const fan=g.fan,loose=1-bmSmooth(.2,.5,fan);for(let i=0;i<4;i++){const c=(i?lerp(g.curl,1.25,g.pt):lerp(g.curl,.02,g.pt))*lerp(1,[.74,.95,1.12,1.26][i],loose*(1-g.pt));/* 手指放鬆時食指最直、愈往小指愈彎，不會整排一樣捲 */S[`f${i}a${s}`].rotation.set((1.5-i)*-(.03+.13*fan),0,-m*(c*(.80+.13*i)+.035*i*(1-fan)));S[`f${i}b${s}`].rotation.z=-m*(c*(.95+.08*i)+.03*i*(1-fan));S[`f${i}c${s}`].rotation.z=-m*(c*.62+.05*(1-fan));}
    S['f4a'+s].rotation.set(-.10*fan,0,0);S['f4b'+s].rotation.z=-m*(.12*(1-fan)+.18*g.curl*loose+.5*g.pt);S['f4c'+s].rotation.z=-m*(.10*(1-fan)+.4*g.pt);}}

// 關節轉速上限（度／秒）：取運動員揮臂、起腳的極限。手腕的路徑從肩膀旁邊穿過去時，解出來的方向會在一格內反過來，攔下來分幾格轉完；正常動作碰不到
const bmCap={upperArm:2300,lowerArm:2700,hand:2300,upperLeg:1500,lowerLeg:1900,foot:1900};
// 解完動作先過一次；手貼到球上之後（contact.js）再過一次，那次放寬 1.5 倍，貼住球的時候手臂不限制
export function bodyLimit(R,dt,w){const Y=R.glb.body;if(!Y.st||!(dt>0)){Y.lim2=null;return;}bmLimit(Y,dt,Y.b,Y.lim2||(Y.lim2={}),1.5,w>.85);}
export function bmLimit(Y,dt,S=Y.S,L=Y.lim||(Y.lim={}),big=1,free=false){for(const k in bmCap)for(const s of'LR'){const n=k+s,q=S[n].quaternion,o=L[n],cap=bmCap[k]*big/57.3;if(free&&o&&!/Leg|foot/.test(k)){o.v=o.q.angleTo(q)/dt;o.q.copy(q);continue;}if(!o){L[n]={q:q.clone(),v:0};continue;}
  const a=o.q.angleTo(q),m=Math.min(cap*dt,o.v*dt+cap*dt*Math.min(1,dt*28));if(a>m&&a>.002){q.copy(o.q.rotateTowards(q,m));o.v=m/dt;}else{o.q.copy(q);o.v=a/dt;}}}

// ---- 選片段：從模擬的狀態推出「現在播哪一段的第幾秒」
// 自己擷取的片段沒有標離地、著地：用關鍵那一格往前後估
const bmUp=c=>c.up??Math.max(0,c.key-.4),bmDown=c=>c.down??Math.min(bodyDur(c)-.05,c.key+.35),bmLand=k=>bmDown(bmClip(k));
// 飛撲的時間分配（秒）。lift 蹬地那隻腳離地；end 起身做完（接預備姿勢）；run 前腳已經踩住、可以直接跑出去；rate 趴下之後每一段的播放倍率［到第幾秒, 倍率］
//   cut：碰到球、身體開始往下掉時，接到另一段胸口滑地的片段（dive 那段趴下後兩隻小腿朝天 0.5 秒，dive2 那段腿是往後伸直的）
// 還有幾秒著地：跟模擬同一套（頂點附近放慢、攔網掉得比較快）
const bmFall=(p,vy,y)=>{let t=0;const dt=1/60;while(y>0&&t<1.5){vy-=PG*pGravK(vy,0,p.jk)*dt;y+=vy*dt;t+=dt;}return t;};
const HS_SLOW=.35;   // 打擊定格時動作不整個停住，用三成多的速度慢慢往前帶（手還是貼在球上，見 contact.js）
// 空中的節奏：遊戲跳得比真人久一倍，多出來的時間不平均攤，集中放在有看頭的地方——
//   碰球前：照手的動作量分時間，兩手舉高不動的地方快快帶過，慢的那段是「一手指球、一手往後拉、身體後仰」，從頭到尾都在動；碰球後：手甩下來照原速，之後照片段每一格的動作量分時間——有在動的地方播慢、沒在動的地方快快帶過，不會停在半空
//   數字＝［離地時播到哪裡, 拉弓最滿, 最滿之後用幾倍速揮, 玩家還沒按時最多再慢慢往前走幾秒, 剛離地兩手上擺的時間比重（愈小過得愈快）, 碰球後照原速甩幾秒才開始放慢（沒寫＝0.09）］；rho 越大播得越慢
//   對照男排（out/team/men-volley-motion.md）：拉弓最滿在碰球前 8～11 格，接著手幾乎停一下，最後 4～5 格衝到最快；spike2 太早轉到底，揮的時候播快一點讓它落在這個範圍
const bmBow={spike:[.78,1.131,1,.05,.22],spike1:[.82,1.173,.9,.025,.5],spike2:[.9,1.107,1.35,.14,.35],spikeJ:[1.7,1.95,1.1,.04,.6,.2],spikeF:[1.386,1.57,1.25,.02,.5]};
export const bmBowOf=(X,k)=>bmBow[k]&&X===BODY_CLIPS[k]?bmBow[k]:[bmUp(X)-.02,X.key-.14,1,.05,.4];
// 片段這一段（i0～i1 秒）每一格手、腳動多少（跟平均比），當作時間的比重
const _bmAc=new Map();function bmAct(X,c,t0,t1){const K=X.key+'|'+t0+'|'+t1;let M=_bmAc.get(X);if(!M)_bmAc.set(X,M={});let A=M[K];if(!A){const a=bmDecode(X),i0=Math.max(1,Math.round(t0*X.fps)),i1=Math.min(X.n-1,Math.round(t1*X.fps)),r=[];for(let i=i0;i<=i1;i++){let s=0;for(const n of[15,27,40,52]){const q=[0,1,2].map(m=>a[i*BODY_W+n+m]-a[i*BODY_W+m]-a[(i-1)*BODY_W+n+m]+a[(i-1)*BODY_W+m]);s+=Math.hypot(...q)*(t1<X.key&&(n===27||n===52)?.3:1);}r.push(s);}
  const sm=r.map((_,i)=>{let s=0,n=0;for(let j=-2;j<=2;j++)if(r[i+j]!==undefined){s+=r[i+j];n++;}return s/n;}),av=sm.reduce((x,y)=>x+y,0)/sm.length;(M[K]=A={i0,v:sm.map(x=>t1>X.key?.5+1.9*Math.min(2.2,x/av):.2+.8*Math.min(2,x/av))});}
  const x=clamp(c*X.fps-A.i0,0,A.v.length-1),i=Math.floor(x);return lerp(A.v[i],A.v[Math.min(i+1,A.v.length-1)],x-i);}
const bmRho=(X,k,c)=>c<X.key?3*bmAct(X,c,bmUp(X),bmBowOf(X,k)[1]+.02)*lerp(bmBowOf(X,k)[4],1,bmSmooth(bmUp(X)+.03,lerp(bmUp(X),bmBowOf(X,k)[1],.65),c)):lerp(1,bmAct(X,c,X.key+.07,bmDown(X)),bmSmooth(X.key+.05,X.key+(bmBowOf(X,k)[5]||.09),c));
// 從 c 播到 e、要花 T 秒，現在該用幾倍速
const bmWarp=(X,k,c,e,T)=>{let a=0;const n=10,h=(e-c)/n;if(h<=0)return 0;for(let i=0;i<n;i++)a+=bmRho(X,k,c+h*(i+.5))*h;return a/Math.max(T,.001)/bmRho(X,k,c);};
const bmCock=V=>V.key-.2;   // 發球拉弓最滿的時刻
const bmSeg=(x,a)=>{for(let i=1;i<a.length;i++)if(x<=a[i][0])return lerp(a[i-1][1],a[i][1],(x-a[i-1][0])/(a[i][0]-a[i-1][0]));return a[a.length-1][1];};
// 走、跑：每走一公尺播多少由速度算，腳不會在地上滑；跑得比片段快就把步幅拉大
function bmLoco(Y,R,p,sp,dt,Kw){const v0=sp/Kw,v=Y.lv=Y.lv===undefined||Y.lt===0?v0:lerp(Y.lv,v0,1-Math.exp(-dt*12)),w=BODY_CLIPS.walk,r=BODY_CLIPS.run,k0=bmSmooth(420,900,v0),k=Y.lk=Y.lt===0||Y.lk===undefined?k0:lerp(Y.lk,k0,1-Math.exp(-dt*5)),len=lerp(w.len,r.len,k),big=k*clamp(v0/1500,0,1);if(!Y.lt&&Y.st.fD)Y.ph=bmBestPhase(Y.st.fD,k);Y.lt=1;
  const g=clamp((R.gd??1)*1.6,-1,1),at=ph=>bmBig(mixBody(sampleBody(w,ph*w.n/w.fps),sampleBody(r,(ph+BM_RUN)*r.n/r.fps),k),big);
  if(WORLD.state==='serve'&&WORLD.server===p){const st=clamp(v/(len*1.75),1,1.45);Y.ph=(Y.ph||0)+dt*v0/(len*st)*g;const o=at(Y.ph);if(st>1)for(const s of'LR')o[s]={...o[s],b:[o[s].b[0],o[s].b[1],o[s].b[2]*st]};return bmSteer(o,R.ga||0);}   // 拿著球走去發球：手的位置會回饋給模擬（拋球的起點），步伐照舊
  Y.ph=(Y.ph||0)+dt*strideRate(v0,len)*g;const S=strideOf(v,len,k),o={...at(Y.ph)};   // 步頻、踩地、騰空怎麼分：stride.js
  for(const s of'LR'){const f=stridePhase(Y.ph,s==='L'?0:.5,S),q=(f===Y.ph?o:at(f))[s];o[s]={...o[s],b:strideReach(q.b,S.z),fq:q.fq,k:q.k};}
  return bmSteer(o,R.ga||0);}
// 還有多久起跳去扣球（秒）；不是要去扣球就回 null
function bmTakeoff(p,W,lag,on){const b=W.ball;if(!b||p.y>0||p.dive>0||p.rec>0||p.stun>0||p.landT>0)return null;
  if(W.state==='serve'){if(W.server!==p||!b.toss||!jumpSrv(b.tossKind))return null;return Math.max(0,p.loadT>0?p.loadT+lag:(b.vy-2.6)/G+.1+lag);}
  if(W.state!=='play'||b.lastTeam!==p.team||!(b.touches>0))return null;
  // 快攻的人在舉球前就起跳（跟 ai/brain.js 同一個時刻）：先蹲兩三格再蹬，不要從跑步直接變成在空中
  if(!p.human&&b.touches===1&&b.quickMB===p&&b.setter!==p&&!(p.loadT>0)){const J=jumpProf(p,.4),L=predict(OVERY);if(!L)return null;const d=Math.hypot(p.x-(p.tx??p.x),p.z-(p.tz??p.z)),u=Math.max(L.t-J.tApex+.04+lag,(d-1)/Math.max(Math.hypot(p.vx,p.vz),1)+lag)/* 時間到了、人還沒跑到：跑進 1 公尺內就會跳 */;return u<.26?Math.max(0,u):null;}
  // 人不會離地就不要助跑：自己剛碰完球、球已經碰三次、決定站著推過網（freeB），都不播扣球片段
  if(!p.human&&(b.lastP===p||b.touches>2||p.freeB===b.serial))return null;
  const mine=b.setInfo&&b.setInfo.hitter===p&&(!p.human||p.loadT>0);   // 玩家按了跳才演起跳：以前只要在跑、算到再半秒該跳了就自己先擺出扣球助跑（2026-12-26 使用者：「跑到一定距離扣球姿勢就出來了，不連貫」）；電腦的人照預測提早演
 
  if(p.loadT>0)return mine||!(b.setter===p)?p.loadT+lag:null;if(!mine)return null;
  const J=jumpProf(p,.7),L=predict(HANDUP+J.hApex-.05);if(!L)return null;const u=L.t-J.tApex+lag;
  // 到不了起跳點就跳不起來（模擬要離起跳點 0.7 公尺內才會跳，見 ai/brain.js）：照跑步的動作過去，不要先對空氣助跑、張手
  const sd=Math.sign(p.x)||1;if(Math.sign(L.x)!==sd||Math.hypot(p.x-sd*(Math.abs(L.x)+.3),p.z-L.z)>.75+5.2*Math.max(u-lag,0))return null;return u<.5&&u>-.07?Math.max(0,u):null;}
// 拿著球等發球時，用接下來要發的那種球的片段：拋球的手一開始就托著球，拋的時候不會換手
export const bmHoldClip=p=>{const b=WORLD.ball,tk=p.human?p.srvType||'stand':b&&b.aiK||'stand';return jumpSrv(tk)?tk==='jf'?'spikeF':'spikeJ':bmVar('serve',p);};
export function bmPick(p,R,s,dt,Y,Kw){const W=WORLD,b=W.ball,M=Y.st;
  // 模擬每秒 60 步，畫面可能是 120、144 格：所有計時都換算到「畫面現在」的時間（跟球員位置的內插同一個基準），動作才不會兩格動一次
  const lag=(1-PRES.ALPHA)/60,now=W.time-lag,stT=W.stT-lag,sw=p.swing>0?p.swing+lag:0,vy=(p.vy!==M.v1&&(M.v2=M.v1,M.v1=p.vy),p.y>0&&M.v2!==undefined&&Math.abs(M.v2-p.vy)<1?p.vy+(M.v2-p.vy)*(1-PRES.ALPHA):p.vy);const al=PRES.ALPHA,py=lerp(p.oy,p.y,al),bd=h=>Math.hypot(lerp(b.ox??b.x,b.x,al)-lerp(p.ox,p.x,al),lerp(b.oz??b.z,b.z,al)-lerp(p.oz,p.z,al),lerp(b.oy??b.y,b.y,al)-h);
  // 比賽的時間走得比真實慢（預設 0.85 倍，舉球瞄準時更慢）。「還有幾秒碰球、落地」都是比賽時間，播放也要照比賽時間走；
  //   以前照真實時間播，每次都先播太快、快到的時候才發現還早而慢下來：弓拉滿後停住等球、揮臂愈接近球愈慢，都是這樣來的
  const dn=now-(M.n0??now);M.n0=now;if(!(PRES.hitstop>0)&&dt>0)M.tr=lerp(M.tr??.85,clamp(dn/dt,0,1.2),1-Math.exp(-dt*6));const sd=PRES.hitstop>0?0:dn>0&&dn<dt*1.2?dn:dt*clamp(M.tr??.85,.2,1)/* 連線時比賽時間一段一段跳，用平均速度 */,fd=Math.max(sd,dt*HS_SLOW)/* 碰球之後：定格、慢動作時身體還是慢慢往前帶 */;
  M.af=s.air&&M.air?(M.af||0)+sd:0;   // 離地多久
  M.tl=M.air&&!s.air?0:(M.tl??9)+dt;if(s.air)M.fx=/^spike|^block/.test(M.k)?1:M.fx;
  if(s.intro&&!s.air)return['cheer',clamp((p.introT||0)-.9,0,bodyDur(BODY_CLIPS.cheer)-.05),.2];   // 王牌登場：稱號砸下來（1.45 秒）的時候手舉起來
  M.wt=0;if(s.pose==='stun'){const lo=/^dive/.test(M.k);M.sn=M.k==='stun'?M.sn+dt:lo?.62:0;return['stun',M.sn,lo?.34:.08];}   // 已經趴在地上才被打到：直接翻身坐倒，不要先彈起來再摔
  if(s.pose==='dive'||s.pose==='getup')s={...s,pose:''};
  // 落地：扣球、攔網、跳起來發球都接著播同一段真人片段，不換動作。空中照「還有多久著地」調速，著地那一格剛好到片段的著地時刻，之後照原速吸震、站起來
  const down=s.air&&p.vy<0,ttg=down?bmFall(p,vy,Math.max(py,0)):9;
  if(!s.air&&M.air){M.gk=/^(spike|block|jump)/.test(M.k)?M.k:bmVar('jump',p);M.gt=now;}
  // 跳起來托球：起跳到出手都是托球的手型，腿照普通的跳；出手後手留在上面，落地以後才放下（腿的時刻記在 M.jl，bodyDrive 會合起來）
  M.jl=null;if(s.air)M.jg=0;if(p.hit&&s.air&&p.hit.k==='over'&&p.pose==='over'&&now-p.hit.t<.2)M.jh=p.hit;
  if(!s.air&&M.jh&&M.jh===p.hit&&/^set/.test(M.k)&&!(p.loadT>0)&&!(p.dive>0)&&!(bumpSoon(p)?.tau<.4)){if(!M.jg)M.jg=now;const h=now-M.jg;if(h<(s.run&&s.sp>.9?.2:.5)){M.gk='';M.jl=bmDown(bmClip(bmVar('jump',p)))+(h<.12?h:.12+(h-.12)*1.5);return[M.k,M.t+sd*1.1,.1];}}
  if(!s.air&&M.gk&&!(p.loadT>0)&&!(p.swing>0&&!/spike|block|serve/.test(p.pose))&&!(p.dive>0)){const D=bmClip(M.gk),d=bmDown(D),h=now-M.gt,t=d+(h<.12?h:.12+(h-.12)*1.6)/* 蹲下吸震照原速，站起來快一點 */;if(t<Math.min(bodyDur(D)-.02,d+(s.run?p.human?.36:.46:.95)))return[M.gk,t,.06];M.gk='';}else if(s.air||p.loadT>0||p.swing>0||p.dive>0)M.gk='';
  const eb=p.human&&s.air&&!p.swingReq&&!p.charging&&!p.hitDone&&W.state==='play'&&b&&b.lastTeam!==null&&b.lastTeam!==p.team&&Math.abs(p.x)<2.6&&!/^spike/.test(M.k),ns=!(p.human&&p.swingReq);   // 玩家在網前跳、球在對方那邊、沒按扣球：舉手攔網
  if(s.air&&(s.pose==='block'||eb||ns&&s.blk&&s.pose!=='spike')&&!R.spd||ns&&s.air&&M.air&&/^block/.test(M.k)&&s.pose!=='spike'){   // 攔網的手收回來之後也接著播同一段到落地，不換成普通的跳
    let bk=M.k&&M.k.startsWith('block')&&M.air?M.k:'block';if(!(M.k&&M.k.startsWith('block'))&&b){const c=Math.cos(R.g.rotation.y),sn=Math.sin(R.g.rotation.y),x=(b.x-p.x)*c-(b.z-p.z)*sn;bk=x>.45?'blockL':x<-.45?'blockR':'block';}const B=BODY_CLIPS[bk];M.hs=PRES.hitstop>0?(M.hs||0)+dt*HS_SLOW:(M.hs||0)*Math.exp(-dt*8);
    // 遊戲跳得比片段久一倍，手很快舉到頂、往網子對面壓，到定位撐住十幾格（牆要硬），下落時慢慢收手；球正要到手上時停在往前壓的姿勢
    if(!M.air)M.bl=/^block/.test(M.k)?0:.09;const af=Math.max(0,M.af-(M.bl||0)),q=clamp(af/Math.max(af+bmTtg(p),.05),0,1),tx=Math.min(bmSeg(q,[[0,0],[.12,.22],[.38,.5],[.6,.76],[1,1]]),(M.bp=!!(b&&(predictRel(p,'block')||W.state==='play'&&!b.atk&&b.lastTeam===1-p.team&&b.touches>0&&bmTtg(p)>.1))/* 對方還沒打過來：手舉著等，不要一往下掉就收；快落地才放 */)?.6:1);M.bx=M.air&&M.k&&M.k.startsWith('block')?(M.bp&&M.bx>.6?Math.max(.6,M.bx-2*sd)/* 手已經開始收、球才打過來：再伸回去 */:Math.max(M.bx||0,Math.min(tx,(M.bx||0)+2.6*sd))):tx;
    /* 玩家按下去就離地、沒有蹲的時間：離地那幾格先播片段蹬地伸直的最後 0.11 秒，看得到腿蹬出去、手甩上來 */
    if(M.bl&&M.af<M.bl){M.bx=0;return[bk,lerp(B.up-.1,B.up+.01,M.af/M.bl),.05];}
    return[bk,Math.min(B.down-.01,lerp(B.up+.01,B.down-.01,M.bx)+M.hs),.09];}
  const srvJ=W.server===p&&(W.state==='serve'?b&&b.toss&&jumpSrv(b.tossKind)&&b.tossKind:M.jk);if(W.state==='serve'||!(s.air||M.gk))M.jk=srvJ||'';
  const xk=srvJ?srvJ==='jf'?'spikeF':'spikeJ':bmVar('spike',p),sk=bmVar('set',p),vk=bmVar('serve',p),jk=bmVar('jump',p),J=bmClip(jk),X=bmClip(xk),bs=bumpSoon(p),low=(M.lwT=bs?M.lwT>0?M.lwT:now:0)&&bs?(M.lwT===now?M.lw=bs.y<1.04?'bumpLow':bs.y<1.31?'bump1':'bump':M.lw):(p.swing>0||/^bump/.test(M.k))&&M.lw,mb=p===WORLD.human?bmMine('bump'):'',uk=mb&&(mb==='bumpMy'||low!=='bumpLow')?mb:low||bmVar('bump',p),U=bmClip(uk);
  // 快攻、假跳：起跳時球還沒舉出來，不知道會不會給他，但一樣是扣球的起跳（以前先播普通的跳，半空中才切成扣球，手會突然跳一下）
  const own=s.air&&!s.blk&&!s.pose&&W.state==='play'&&b&&b.lastTeam===p.team&&b.touches>0&&b.setter!==p&&p.jk!=='blk'||s.air&&!s.blk&&!s.pose&&W.state==='play'&&b&&b.lastTeam!==p.team&&p.jk!=='blk'&&(!p.human||!!p.swingReq);
  // 玩家按了扣球但這球打不到了：馬上揮空，手臂照樣完整揮下來。以前張著手等到落地
  if(!s.air)M.wf=0;else if(p.human&&p.swingReq&&W.state==='play'&&!p.airReq&&!(b.lastTeam===p.team&&b.touches===1&&b.vy>=0)&&humanEta(p)===null)M.wf=(M.wf||0)+dt;else if(!(M.wf>.03))M.wf=0;
  if(!s.air)M.sd=0;else if(s.pose==='serve')M.sd=1;   // 跳發打完了：這一跳接著收手、落地。以前時間軸會回到起跳那一格，打完三格內變成縮腿坐著
  {const af=M.jh&&M.jh===p.hit,pre=W.state==='play'&&b&&b.setter===p&&b.touches===1&&b.lastTeam===p.team&&b.lastP!==p;
    if(s.air&&(af||pre&&!s.blk)&&!M.sd&&s.pose!=='spike'&&!R.spd&&!p.swingReq&&!p.charging){const K=bmKey(sk,Kw),t0=M.k===sk?M.t:0;let t;
      if(!af){const u=predictRel(p,'over',40);t=Math.max(Math.min(t0,K-.08),K-clamp(u?u.tau+lag:.26,0,.26));}
      else{const c=Math.max(t0,K);t=c<K+.12?c+fd:c+sd*clamp((K+.8-c)/Math.max(bmTtg(p),.05),0,1.5);}
      const v0=M.v0=Math.max(M.air?M.v0||0:0,p.vy,2.5);M.jl=lerp(bmUp(J)+.02,bmDown(J)-.02,clamp(.5-.5*vy/v0,0,1));return[sk,t,.1];}}
  if(s.air&&(M.sd||s.pose==='spike'||s.hitter||own||p.charging||M.k===xk||R.spd)){let t;
    M.at=M.air?(M.at||0)+dt:0;                                                                                       // 在空中多久：等球的時候拉弓慢慢拉滿，不會停格
    // 整個扣球是一條時間線：碰球前照「還有多久碰球」調播放速度，連續播到碰球那一格，不停格、不跳段；碰球後才照收手的進度
    // 碰球之後照片段原本的速度收手（往前下方揮過身體），依「還有多久落地」微調快慢，一路播到準備落地；以前 0.14 秒就切成落地姿勢，手像直接掉到腰旁
    const fresh=p.hit&&W.time-p.hit.t<.3,cy=p.airReq?predictRel(p,'spike')?.y:fresh?p.hit.y-p.y:null;if(p.airReq||M.k!==xk)M.kx=0;const kx=M.kx=M.kx||(p.human&&cy&&cy<HANDUP-.12&&W.state!=='serve'&&!M.sd?bmLate(X,(HANDUP+.05-cy)/Kw):X.key);
    if(M.sd||s.pose==='spike'||R.spd){if(p.human&&M.k===xk&&M.ct<kx-.002&&kx>X.key+.012)M.ct=fresh&&W.time-p.hit.t<.03?M.ct+dt*HS_SLOW:kx+.01;/* 晚按、還沒揮到就碰球：手先貼著球慢慢走，放開之後直接接收手，不要折著手臂追 */else if(p.human&&M.k===xk&&M.ct<kx-.002)M.ct=Math.min(kx,M.ct+dt*Math.max(4,(kx-M.ct)/.05));   // 球到手上才按：按下去同一格就碰球，用碰球定格的那幾格把手揮到球上，不要直接跳過去
      else if(!(M.ct>=X.key-.001)||M.k!==xk)M.ct=X.key;const end=bmDown(X),tl=bmFall(p,vy,Math.max(py,0));if(M.ct>=X.key-.001)M.ct=Math.min(end,M.ct+fd*clamp(bmWarp(X,xk,M.ct,end,Math.max(tl,.02)),.3,1.7));t=M.ct;}
    // 玩家：還沒按扣球 → 照「還有多久到最高點」把弓慢慢拉滿，不定格；按了 → 照模擬算出來的碰球時刻揮，不會提早伸直手等球
    else if(M.wf>.03&&!p.airReq){if(M.k!==xk||M.ct===undefined)M.ct=X.key-.2;const end=bmDown(X);M.ct=M.ct<X.key-.001?Math.min(X.key,M.ct+dt*clamp((X.key-M.ct)/.1,1.25,5)):Math.min(end,M.ct+fd*clamp(bmWarp(X,xk,M.ct,end,Math.max(bmTtg(p),.02)),.3,1.7));t=M.ct;}
    else if(p.human&&W.state!=='serve'){if(M.k!==xk||M.ct===undefined||M.ct>Math.max(kx,X.key)+.002)M.ct=bmBowOf(X,xk)[0];/* 晚按的碰球時刻比 key 晚，不能走到 key 就從頭再揮一次 */const[,hold,fast,wt]=bmBowOf(X,xk),whip=X.key-hold,e=humanEta(p),left=kx-M.ct,T=e===null?9:Math.max(e+lag,.001);
      const v=T<=whip/fast+.008||M.ct>hold+.002&&T<9&&T<=whip+.03?clamp(left/T,.05,6):T<9?clamp(bmWarp(X,xk,M.ct,hold,Math.max(T-whip/fast,.02)),.04,3):clamp(bmWarp(X,xk,M.ct,hold+wt,Math.max(timeToApex(p)+.06,(humanEta(p,60,true)??0)+.02,(predict(HANDUP+p.y)?.t??0)+.04,.05)+.06),.1,2);   /* 多留 0.06 秒：晚一點才按的人，弓還在慢慢拉，不會停住等 */M.cv=v;
      M.ct=Math.min(T<9&&(M.ct>hold+.002||T<=whip/fast+.008)?kx:Math.max(M.ct,hold+(T<9?0:wt)),M.ct+v*sd);t=M.ct;}
    else{if(M.k!==xk||M.ct===undefined||M.ct>X.key)M.ct=bmUp(X);const u=predictRel(p,W.state==='serve'?'serve':'spike',50),left=X.key-M.ct,[,hold,fast,wt]=bmBowOf(X,xk),whip=X.key-hold,wait=W.state==='serve'&&p.human&&!p.srvReq;   /* 跳發還沒按打：弓慢慢拉到 hold＋wt 為止，手不先伸直等球 */
      // 發力的節奏：先把弓拉滿、撐住，最後約 0.11 秒用 1.6 倍速一口氣揮出去；以前整段平均放慢，手是飄過去的
      const T=u?u.tau+lag:9,v=wait?clamp(bmWarp(X,xk,M.ct,hold+wt,Math.max(T,.05)),.05,2):!u?(left>whip+.02?clamp(bmWarp(X,xk,M.ct,hold,Math.max(timeToApex(p)+.04,.05)),.05,2):.05):T>whip/fast&&left>whip?clamp(bmWarp(X,xk,M.ct,hold,Math.max(T-whip/fast,.03)),.05,2.4):clamp(left/Math.max(T,.016),.05,3);M.cv=M.cv===undefined?1:lerp(M.cv,v,1-Math.exp(-dt*60));// 還沒到揮的時候，最多只能走到弓拉滿的那一格（速度有慣性，不擋會衝過頭，手提早伸直在那裡等球）
      const c0=Math.max(M.ct,bmUp(X));M.ct=Math.min(wait?Math.max(c0,hold+wt):c0<=hold&&T>whip/fast?hold:X.key,c0+M.cv*sd);t=M.ct;}
    return[xk,t,.07];}
  if(s.air){const v0=M.v0=Math.max(M.k===jk&&M.air?M.v0||0:0,p.vy,2.5),u=clamp(.5-.5*vy/v0,0,1);return[jk,lerp(bmUp(J)+.02,bmDown(J)-.02,u),.08];}
  // 助跑：擷取的片段離地前本來就有大跨步、併步、兩手後擺再上甩，照「還有多久起跳」對時間，直接連到離地
  {const u=bmTakeoff(p,W,lag,M.k===xk);if(u!==null){const up=bmUp(X),mJ=p.human&&!srvJ,top=up;if(M.k!==xk||!(M.ct<=up)||srvJ&&M.svA!==p.tossAt){M.svA=p.tossAt;M.cv=undefined;M.ct=srvJ?X.toss:mJ?up-.36:clamp(up-u*1.15,0,up-.02);}const v=clamp((up-M.ct)/Math.max(u,.016),.35,2.6);if(mJ)M.cv=clamp((up-M.ct)/Math.max(u,.016),.1,6);/* 玩家按跳：從下蹲、手甩到後面的那一刻播起，離地那格剛好播到蹬直 */else M.cv=M.k!==xk||M.cv===undefined?v:lerp(M.cv,v,1-Math.exp(-dt*18));M.ct=Math.min(Math.max(top,M.k===xk?M.t:0),M.ct+M.cv*sd);return[xk,M.ct,mJ?.06:.13];}}
  if(p.loadT>0&&Math.abs(p.x)<1.6&&W.state==='play'&&b&&b.lastTeam!==p.team){const B=BODY_CLIPS.block;return['block',lerp(Math.max(0,B.up-.3),B.up,clamp(1-(p.loadT+lag)/.12,0,1)),.06];}
  if(p.loadT>0)return[jk,lerp(bmUp(J)-.27,bmUp(J),clamp(1-(p.loadT+lag)/.12,0,1)),.05];
  // 托球、墊球、站著發球：碰球後照真人原速把動作做完（手放下、站起來），要跑或要做別的事才切走。以前揮臂計時一到就換姿勢，看起來像動作做一半
  if(!M.fk&&/^bump/.test(M.k)&&!p.y&&b&&b.vy>1.2&&M.t>bmClip(M.k).key-.05&&M.t<bmClip(M.k).key+.03&&bd(py+1)<1.3){M.fk=M.k;M.fs=p.hit;M.fK=M.f0=bmClip(M.k).key;M.fy=.9;}   // 球彈到身上飛走（沒接好）：手照樣把動作做完，不要停在碰球那一格
  if(M.fd===p.hit&&p.hit&&/bump|dig/.test(s.pose))s={...s,pose:''};   // 墊完、手已經收回來了：揮臂計時還沒到也不要再播一次
  else if(p.swing>0&&/over|bump|dig|serve/.test(p.pose)&&!s.air&&!(M.jh&&M.jh===p.hit)/* 跳起來托的已經演過了 */){const k=p.pose==='over'?sk:p.pose==='serve'?vk:M.fk&&M.fs===p.hit?M.fk:uk;if(M.fs!==p.hit||M.fk!==k){{const K=bmKey(k,Kw);M.f0=M.k===k&&M.t<K?Math.max(M.t,K-.1):K;M.fK=K;}M.fs=p.hit;M.fk=k;M.fy=p.hit?p.hit.y-p.y:0;}}
  // 碰完球已經跑起來了：手邊放邊跑，腿照跑步。以前要等揮臂計時結束，中間 0.3 秒是站著托球的腿在場上滑、兩腳跟不上離地
  if(M.fk&&p.hit&&(M.fr===p.hit||!s.air&&s.run&&s.sp>2.5&&M.fs===p.hit&&M.f0>M.fK+.15)){M.fr=p.hit;if(p.swing>0&&!s.air)return s.run&&s.sp>.35?['loco',0,.2]:['stand',now+(R.g.id%7)*1.1,.2];M.fk='';M.fL=0;}
  if(M.fk){let F=bmClip(M.fk);M.f0+=M.f0<M.fK-.002?Math.min(M.fK-M.f0,sd*2.2):PRES.hitstop>0?dt*HS_SLOW:sd*(M.f0>=M.fK?mvOf(p)?.fs||1:1)*(/^set/.test(M.fk)?1+1.5*bmSmooth(.1,.2,M.f0-M.fK)*(1-bmSmooth(.52,.66,M.f0-M.fK)):1);   /* 托完球片段裡兩手舉著 0.65 秒，這段放快，約 0.3 秒就放下 */
    // 腰部高度的球：蹲低的那段碰完球會整個人往前撲到手撐地，那是救很低的球才有的；碰完接一般墊球的收手，站起來。真的很低的球照原片段做完
    if(M.fk==='bumpLow'&&M.fy>.68&&M.f0>F.key+.07){M.f0+=BODY_CLIPS.bump1.key-F.key;M.fk='bump1';M.fL=.24/1.25;F=bmClip('bump1');}if(!s.air&&!(p.loadT>0)&&!(p.dive>0)&&M.f0<Math.min(bodyDur(F)-.02,F.key+(/^bump/.test(M.fk)?.3:1.1))&&(p.swing>0&&/over|bump|dig|serve/.test(p.pose)||!(s.run&&s.sp>.9)&&!s.pose&&!(bumpSoon(p)?.tau<.4))){return[M.fk,M.f0,M.fL||.06];}if(/^bump/.test(M.fk)&&M.f0>M.fK){M.fd=M.fs;s={...s,pose:''};}M.fk='';M.fL=0;}
  if(W.state==='serve'&&W.server===p){const V=bmClip(srvJ?xk:vk),K=srvJ?xk:vk;if(!b.toss&&s.run&&s.sp>.35)return['loco',0,.14];   /* 拿著球走動：腿照走路、跑步，手抱球（見 bodyDrive 的 hold）。以前固定播持球站姿，整個人用滑的 */if(!b.toss){const h=bmHoldClip(p);return[h,bmClip(h).toss-.3+.03*Math.sin(now*1.6),.2];}if(!s.jserve){   // 拋球 → 拋球手指著球、打擊手拉到耳後、身體後仰 → 揮臂：照「還有多久碰球」一路連續播，碰球那一格剛好到擊球（對照 Pexels 6217332 真人發球）
    const r=p.srvReq,cy=py+SRVY,ex=bmCock(V),fall=(b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*G*(b.y-cy))))/G+lag,T=Math.max(r?Math.min(fall,r.t-now):fall,.012);M.up=now+(fall<.22?.12:-1);
    if(M.k!==K||!(M.sv>0)||M.svA!==p.tossAt){M.sv=V.toss-.12;M.svA=p.tossAt;M.cv=1;}const left=V.key-M.sv,whip=V.key-ex,fast=1.7,v=r?left/T:T>whip/fast&&left>whip?clamp((left-whip)/Math.max(T-whip/fast,.03),.1,2.2):p.human?.12:left/T;
    M.cv=r?v:lerp(M.cv,v,1-Math.exp(-dt*22));M.sv=Math.min(r||!p.human?V.key:ex+.02,M.sv+clamp(M.cv,0,9)*dt);return[K,M.sv,.12];}}
  // 球快到了：真人的墊球片段倒數到碰球；還早就停在他「蹲低等球」那一段，慢慢起伏
  if(W.state==='play'&&b&&!(p.dive>0)&&!(p.rec>0)&&!(p.stun>0)){const u=bumpSoon(p);if(u&&u.tau<.42)return[uk,U.key-Math.max(0,u.tau+lag),.16];}
  if(p.ready||s.crouch>.25){if(!s.run||s.crouch>.45||p.ready&&s.sp<1){M.wt=1;return[uk,U.key-.42+.03*Math.sin(now*2.1+R.g.id),.14];}}
  if(W.state==='play'&&b&&b.setter===p&&b.touches===1&&b.lastTeam===p.team){const d=bd(py+2),u=predictRel(p,'over',30);if(u&&u.tau<(b.bumpSet&&!p.human?.15:.42))return[sk,bmKey(sk,Kw)-Math.min(.4,u.tau+lag),.13];if(d<(b.bumpSet&&!p.human?.9/* 這球決定用低手舉：球真的到頭上才舉手，不要先舉起來再放下去 */:1.7)&&s.sp<1.5)return[sk,bmKey(sk,Kw)-.33+.27*bmSmooth(1.6,.35,d),.12];}   /* 球快到手上了：照真人的托球片段倒數，手在碰球前 0.4 秒就開始舉。以前跑過去的時候要到碰球那一格才舉 */
  // 該打的人站著把球推過網：照托球的片段倒數
  if(!p.human&&W.state==='play'&&b&&b.touches===2&&b.lastTeam===p.team&&b.lastP!==p&&(p.freeB===b.serial||b.setInfo&&b.setInfo.hitter===p)){const u=predictRel(p,'over',30);if(u&&u.tau<.42)return[sk,bmKey(sk,Kw)-Math.min(.4,u.tau+lag),.13];}
  if(W.state==='point'&&p.team===W.serveTeam&&s.sp<.6){const t=stT-.12-(W.players.indexOf(p)%4)*.13-(mvOf(p)?.joy.dl||0);if(t>0&&t<bodyDur(BODY_CLIPS.cheer))return['cheer',t,.15];}
  if(W.state==='point'&&p.team!==W.serveTeam&&s.sp<.6){const i=W.players.indexOf(p);const t=stT-.3-(i%4)*.14-(mvOf(p)?.sad.dl||0);if(t>0)return[mvForm(p,'lose')||'lose'+i%3,t,.18];}
  if(s.run&&s.sp>.35&&!gmBraking(M.gm,s.sp)){M.lg=now;return['loco',0,.14];}
  if(p.human&&M.k==='loco'&&now-(M.lg??-9)<.05)return['loco',0,.14];   // 左右急換向：速度經過 0 的那兩三格不要閃回站姿
  return['stand',now+(R.g.id%7)*1.1,.18];}

// ---- 片段自己往前走的那一段（tr）：站發時真人會往前踏一步再打。模擬的位置不變，只把畫面上的人往後放「到碰球為止還要走多遠」，一路走上來，
//   碰球那一格剛好回到模擬的位置；拿著球的時候就先站在後面。跳發扣掉模擬自己會助跑的距離。發完球剩下的一點慢慢收回來
const bmTr=(c,t)=>{const a=c.tr;if(!a)return 0;const x=clamp(t*c.fps,0,a.length-1),i=Math.min(a.length-2,Math.floor(x));return lerp(a[i],a[i+1],x-i);};
// 片段裡碰球那一刻，球在身體的哪裡（像素；片段自己跳起來的高度已經扣掉）。同事的片段手本來就貼在球上，所以把整個人移到「片段的球＝場上的球」，手臂就不用硬拉
//   托球：遊戲的擊球點比片段高約 20 公分，改對到片段裡手再推高一點的那一刻（最多晚 0.08 秒）；cy＝遊戲的擊球高度（像素）
export const _bmHit=new Map(),bmTtg=p=>p.y>0?bmFall(p,p.vy,p.y):0;   // 還有幾秒著地
function bmHitAt(c,cy){let h=_bmHit.get(c);if(h)return h;const a=bmDecode(c),at=(t,j)=>a[Math.round(clamp(t*c.fps,0,c.n-1))*BODY_W+j],L=t=>c.up!==undefined&&c.down!==undefined&&t>c.up&&t<c.down?.5*bmGrav*(t-c.up)*(c.down-t):0,m=c.mirror?-1:1;let t=c.key,dy=0;
  if(cy&&!c.up){const w=x=>(at(x,16)+at(x,41))/40,w0=w(t),need=cy-22-at(c.key,66)/16;while(dy<need&&t<c.key+.08){t+=1/c.fps;dy=w(t)-w0;}}
  h={t,b:c.d&&at(c.key,68)>5000?[m*at(c.key,65)/16,at(c.key,66)/16+dy-L(c.key),at(c.key,67)/16]:null};_bmHit.set(c,h);return h;}
const TIP=.62;   // 站著發球碰球時踮腳尖踮幾弧度（人長高約 3 公分，腳尖不離地）
const bmTip=(p,a)=>{if(a<.01)return p;const u=55*Math.cos(a)+41*Math.sin(a)-55,h=Math.sin(a/2),w=Math.cos(a/2),y=v=>[v[0],v[1]+u,v[2]],o={...p,hp:y(p.hp)};for(const s of'LR'){const g=p[s],q=g.fq;o[s]={...g,w:y(g.w),fq:[q[3]*h+q[0]*w,q[1]*w+q[2]*h,q[2]*w-q[1]*h,q[3]*w-q[0]*h]};}return o;};
// 球比片段的擊球點低（按晚了）：片段碰球之後手往前下方揮，找出手剛好到那個高度的時刻（秒，最多晚 0.05）；y＝球離腳多高（像素，身體多跳的已扣掉）
const bmLate=(c,y)=>{const a=bmDecode(c),at=t=>{const o=Math.round(clamp(t*c.fps,0,c.n-1))*BODY_W;return Math.max(a[o+16],a[o+41])/20-.5*bmGrav*Math.max(0,t-bmUp(c))*Math.max(0,bmDown(c)-t);};let t=c.key;const w0=at(t);while(t<c.key+.025&&w0-at(t)<y)t+=.005;return t;};   // 最多晚 0.025 秒：再晚手就揮到胸前了，剩下的高低差由身體往下補
const bmLateBall=(c,t)=>{const a=bmDecode(c),o=Math.round(clamp(t*c.fps,0,c.n-1))*BODY_W,j=a[o+16]>a[o+41]?15:40,g=.5*bmGrav*Math.max(0,t-bmUp(c))*Math.max(0,bmDown(c)-t);return[a[o+j]/20,a[o+j+1]/20-g+22,a[o+j+2]/20+72];};   // 碰球後 t 那一刻，球該在手的前面偏上（像素）
const bmMode=(k,p)=>/^bump/.test(k)?'bump':/^set/.test(k)?'over':/^dive/.test(k)?'dig':/^block/.test(k)?'block':/^spike/.test(k)?k==='spikeJ'||k==='spikeF'?'serve':'spike':'',bmOut={bump:[0,22,8],over:[0,20,10],dig:[0,22,8],spike:[0,14,18],serve:[0,16,16],block:[0,0,20]};   // 遊戲畫的球比片段的大：球心要再往外一點
const bmKey=(k,Kw)=>/^set/.test(k)?bmHitAt(bmClip(k),OVERY/Kw).t:bmClip(k).key;
export function bmRoot(Y,R,p,k,t,dt,Kw){Y.left=null;const S=Y.ro||(Y.ro={o:[0,0,0],e:0,md:'',st:'',px:0,pz:0,a:0}),W=WORLD,b=W.ball,srv=W.state==='serve'&&W.server===p&&b,f=tnet(p.team),x0=R.g.position.x,z0=R.g.position.z,O=S.o;let tg=0,md='',on=false;
  if(W.state!==S.st&&srv||Math.hypot(x0-S.px,z0-S.pz)>.6){O[0]=O[1]=O[2]=S.e=0;S.md='?';}S.px=x0;S.pz=z0;   // 換場、瞬移：直接放好
  if(srv){const tk=b.toss?b.tossKind:p.human?p.srvType||'stand':b.aiK||'stand',js=jumpSrv(tk),K=js?tk==='jf'?'spikeF':'spikeJ':bmVar('serve',p),V=bmClip(K),go=b.toss&&k===K;md=K+(go?1:0);on=true;
    if(V.tr){tg=(bmTr(V,go?Math.min(t,V.key):V.toss-.3)-bmTr(V,V.key))*Kw;
      if(js){if(!go)tg+=(srvContact(p,tk).x-p.x)*f-.3;else{const h=HANDUP+.12+p.jumpH*.7,d=b.vy*b.vy-2*G*(h-b.y),T=d>0?(b.vy+Math.sqrt(d))/G:0;S.xk=T>.02||S.xk===undefined?b.x+b.vx*T-f*.3:S.xk;tg-=(x0-S.xk)*f;}tg=clamp(tg,-1,.08);}}}
  else if(/^serve/.test(k)){const V=bmClip(k);md='end';on=true;tg=(bmTr(V,t)-bmTr(V,V.key))*Kw;}
  S.st=W.state;
  if(on){if(md!==S.md)S.e=S.md==='?'?0:O[0]*f-tg;S.e-=Math.sign(S.e)*Math.min(Math.abs(S.e),Math.min(1.1,.12+Math.abs(S.e)*5)*dt);O[0]=(tg+S.e)*f;O[2]*=Math.exp(-dt*8);
    // 跳發：遊戲的擊球點比片段高約 25 公分，起跳就慢慢多跳一點，不要到碰球前三格才把人拉上去
    const h=p.y>0&&/^spike[JF]/.test(k)&&bmHitAt(bmClip(k),0);if(h&&h.b)O[1]=clamp(HANDUP+.12-(h.b[1]+16)*Kw,0,.45)*bmSmooth(0,.7,p.y);else O[1]*=Math.exp(-dt*8);S.hk=null;}
  else{   // 碰球：照「還有多久碰球」把整個人移到片段的球跟場上的球重疊的位置（腳會跟著踏小步，見 bmPlant）；碰完之後慢慢回到模擬的位置
    const m=bmMode(k,p),c=m&&bmClip(k),h=c&&c.key!==undefined&&bmHitAt(c,m==='over'?OVERY/Kw:0),cs=Math.cos(R.g.rotation.y),sn=Math.sin(R.g.rotation.y);Y.ca=null;
    if(h&&h.b){const u=bmOut[m],mir=/^spike|^serve/.test(k)&&!hitHand(p)?-1:1,x=h.b[0]*mir*Kw,y=(h.b[1]+u[1])*Kw,z=(h.b[2]+u[2])*Kw;Y.ca={m,x:x*cs+z*sn,y,z:z*cs-x*sn};const kx=Y.st.kx;if(m==='spike'&&p.human&&kx>c.key+.012){const e=bmLateBall(c,kx),X=e[0]*mir*Kw,Z=e[2]*Kw;Y.ca={m,x:X*cs+Z*sn,y:e[1]*Kw,z:Z*cs-X*sn};}   /* 按得晚：手已經揮到頭的前面，人要站在球後面一點，手臂才伸得開 */
      const hit=p.hit&&WORLD.time-p.hit.t<1.2&&(S.hk===p.hit||WORLD.time-p.hit.t<.1&&p.hit.k===m)&&(t>=h.t-.06||p.human&&m==='spike');if(hit&&S.hk!==p.hit){S.hk=p.hit;S.hg=Math.max(.05,bmTtg(p));S.hy=Math.max(p.y,.05);S.h0=O[1];}
      const pr=m!=='serve'&&!hit&&(m==='block'?t<h.t+.12:t<=(m==='spike'&&Y.st.kx?Math.max(h.t,Y.st.kx):h.t)+.02)?predictRel(p,m,m==='dig'?40:m==='spike'?50:34):null;
      // 扣球：遊戲的擊球點比片段高約 28 公分，起跳時就跟著多跳一點，到碰球都是連續的
      if(m==='spike'&&!hit&&p.y>0){const lo=p.human&&p.airReq&&pr&&pr.y<HANDUP-.12/* 按得晚、球已經掉到額頭高度：身體跟著往下，手臂才伸得開，不會折在頭上 */,T=clamp((pr&&!pr.end?pr.y:HANDUP+.05)-Y.ca.y,lo?-.3:-.1,.5)*bmSmooth(0,.8,p.y)*(p.human&&!lo?lerp(.35,1,pr&&!pr.end?1-bmSmooth(.05,.24,pr.tau):0):1)/* 玩家：瞄準的時候人先不抬高（以前一直高 25 公分，身體壓在準星上，2026-12-26 使用者：「舊版的在空中比較好瞄準」），快碰到球才補上去 */,v=2.6*dt;O[1]+=clamp((T-O[1])*(1-Math.exp(-dt*30)),-v,v);S.hy=0;}
      // 攔網：手要在網子上面，人先往網前靠到片段的距離；球來了再對高低左右
      if(m==='block'&&!hit&&p.y>0){const X=pr?pr.x-Y.ca.x:clamp(-p.x-Y.ca.x,-.3,.3),T=[clamp(X,-.35,.35),pr?clamp(pr.y-Y.ca.y,-.3,.32):0,pr?clamp(pr.z-Y.ca.z,-.35,.35):0],q=1-Math.exp(-dt*(pr?18:7));T.forEach((v,i)=>{const d=(v-O[i])*q;O[i]+=i===1?clamp(d,-2.2*dt,2.2*dt):d;});if(pr)Y.left=T.map((v,i)=>{const m=(i===1?2:4)*pr.tau;return clamp(v-O[i],-m,m);});on=true;}
      else if(pr&&!pr.end){let X=pr.x-Y.ca.x,Z=pr.z-Y.ca.z;const l=Math.hypot(X,Z),cap=m==='dig'?1.1:m==='spike'?.55:.62;if(l>cap){X*=cap/l;Z*=cap/l;}
        const q=dt>0?Math.min(1,dt/Math.max(pr.tau+(1-PRES.ALPHA)/60,dt)):0,v=(m==='dig'?6:m==='spike'&&Y.st.kx>c.key+.012?4.2:3)*dt;[X,m==='spike'?O[1]:0,Z].forEach((T,i)=>{O[i]+=clamp((T-O[i])*q,-v,v);});if(m!=='spike'){const c=3*pr.tau;Y.left=[clamp(X-O[0],-c,c),0,clamp(Z-O[2],-c,c)];}/* 碰球前還會自己走到的部分（contact.js 不用再補） */on=true;}
      else if(hit){on=t<h.t+.45&&(m!=='block'||p.y>0);if(p.y>0||S.hy>.06){O[1]=S.h0*clamp(bmTtg(p)/S.hg,0,1);/* 照「還有多久著地」平均收完，不會愈接近地面掉愈快 */}}}
    if(!on){const l=Math.hypot(O[0],O[2]);if(l>0){const d=Math.min(l,Math.min(1.1,.1+l*5)*dt);O[0]*=1-d/l;O[2]*=1-d/l;}}if(!(on&&Y.ca)&&!(S.hk===p.hit&&p.y>0)&&!(m==='spike'&&p.y>0))O[1]=p.y>0?O[1]*Math.exp(-dt*10):0;}
  if(!(p.dive>0))O[1]=Math.min(O[1],Math.max(0,p.y)*1.2);   // 往上補的高度跟著落地收完
  S.md=on&&md?md:'';R.rx=O[0];R.ry=O[1];R.rz=O[2];R.g.position.x+=O[0];R.g.position.y+=O[1];R.g.position.z+=O[2];}
// 攔網往旁邊跨的片段，人在片段裡自己移了六十公分；遊戲裡左右移動由模擬決定，扣掉（以前進場時身體會往旁邊跳一大步）
export const bmSide=p=>{const x=p.hp[0],o={...p,hp:[0,p.hp[1],p.hp[2]]};for(const s of'LR')o[s]={...p[s],w:[p[s].w[0]-x,p[s].w[1],p[s].w[2]],b:[p[s].b[0]-x,p[s].b[1],p[s].b[2]]};return o;};

// ---- 手寫的關鍵姿勢（data/bodyKeys.js）：展開成跟片段一樣的姿勢，前後四個關鍵用平滑曲線接
const bmEul=([p,y,r],f)=>{const a=p*Math.PI/360,b=y*Math.PI/360,c=(f?0:r)*Math.PI/360,cx=Math.cos(a),sx=Math.sin(a),cy=Math.cos(b),sy=Math.sin(b),cz=Math.cos(c),sz=Math.sin(c);return[sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];};
const _bmK=new Map(),bmRot=(q,v)=>{const[x,y,z,w]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return[v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a];};
// 關節角度 → 姿勢（骨架長度是換算過腿長的標準骨架，單位像素）
function bmFromAngles(k){const r=Math.PI/180,o={t:k.t,h:[k.T[0],0,0],c:[k.T[1],0,0],n:[k.T[2],0,0]},F={};
  for(const[s,m]of[['L',1],['R',-1]]){const[th,kn,an]=k[s],sh=(th-kn)*r,p=kn-th-an,a=p*r,hip=bmRot(bmEul(o.h),[35*m,-20,0]);   // p＝腳掌下壓幾度（0 是平放）
    const ank=[hip[0]+(k.P?0:3*m),hip[1]-133*Math.cos(th*r)-153*Math.cos(sh),hip[2]+133*Math.sin(th*r)+153*Math.sin(sh)];F[s]={b:[ank[0]+3.5*m,ank[1]-55*Math.cos(a)-41*Math.sin(a),ank[2]+41*Math.cos(a)-55*Math.sin(a)],p};}
  const y=k.y??7-Math.min(F.L.b[1],F.R.b[1]),z=k.P?(k.P.L[1]+k.P.R[1]-F.L.b[2]-F.R.b[2])/2:0;o.hp=[0,y,z];
  let c=o.hp;const seg=[[0,52,0],[0,36,-1],[0,38,-1],[0,38,-2]],q=t=>bmEul([o.h[0]+(o.c[0]-o.h[0])*t,0,0]);[0,.25,.55,.8].forEach((t,i)=>{c=bmAdd(c,bmRot(q(t),seg[i]));});
  for(const[s,m,A]of[['L',1,k.A],['R',-1,k.B]]){const S=bmAdd(c,bmRot(q(1),[49*m,22,-3])),l=Math.hypot(A[0],A[1],A[2]),u=[A[0]*m/l,A[1]/l,A[2]/l],e0=k.H?[.75*m,-.6,-.2]:[.17*m,-.35,-.93],d=e0[0]*u[0]+e0[1]*u[1]+e0[2]*u[2],e=bmUnit(bmAdd(e0,u,-d)),a=A[3]*r,f=bmAdd(u.map(v=>v*Math.cos(a)),e,-Math.sin(a));
    let w=bmAdd(bmAdd(S,u,97),f,86);if(k.H){const R=Math.hypot(w[0]-S[0],w[1]-S[1],w[2]-S[2]);w=[9*m,w[1],w[2]];const D=bmAdd(w,S,-1),L=Math.hypot(...D);w=bmAdd(S,D,R/L);}
    const g=F[s];o[s]={w,e,d:k.H?bmUnit([-.1*m,w[1]-S[1],w[2]-S[2]]):bmUnit([f[0]-.08*m,f[1]-.07,f[2]])/* 手腕放鬆，手指垂一點、往內一點 */,p:k.H?[-.8*m,.5,.3]:[-.82*m,-.44,-.28],b:k.P?[k.P[s][0],g.b[1]+y,k.P[s][1]]:[g.b[0],g.b[1]+y,g.b[2]+z],f:[g.p,9*m],k:[.14*m,0,1],g:k.g};}
  return o;}
function bmKeys(K){let a=_bmK.get(K);if(a)return a;const side=g=>({w:g.w,e:g.e,d:g.d,n:g.p,b:g.b,fq:bmEul(g.f,1),k:g.k,curl:g.g[0],fan:g.g[1],pt:0}),fl=v=>[-v[0],v[1],v[2]];
  a=K.keys.map(k=>{if(k.j)k=bmFromAngles(k);const L=k.L||k.S,R=k.R||{...L,w:fl(L.w),e:fl(L.e),d:fl(L.d),p:fl(L.p),b:fl(L.b),k:fl(L.k),f:[L.f[0],-L.f[1]]};return{t:k.t,a:bmFlat({hp:k.hp,hq:bmEul(k.h),cq:bmEul(k.c),nq:bmEul(k.n),L:side(L),R:side(R)},new Float32Array(BM_N))};});
  if(K.loop){const j=a.findIndex(o=>o.t===K.from);a=[...a,...[0,1,2].map(i=>({t:a[j+i].t+K.loop,a:a[j+i].a}))];}
  for(let i=1;i<a.length;i++){a[i].a=a[i].a.slice();_bmSgn(a[i].a,a[i-1].a);}_bmK.set(K,a);return a;}
export function sampleKeys(K,t){const a=bmKeys(K),n=a.length;if(K.loop){const s=a[n-2].t-K.loop;if(t>s)t=s+(t-s)%K.loop;}/* 從循環的第二個姿勢接回去，接的地方前後鄰居一樣，速度才連續 */t=clamp(t,a[0].t,a[n-1].t);let i=0;while(i<n-2&&t>a[i+1].t)i++;
  const p1=a[i],p2=a[i+1],p0=a[Math.max(0,i-1)],p3=a[Math.min(n-1,i+2)],h=p2.t-p1.t||1,x=(t-p1.t)/h,x2=x*x,x3=x2*x,o=new Float32Array(BM_N),h0=2*x3-3*x2+1,h1=x3-2*x2+x,h2=3*x2-2*x3,h3=x3-x2,d1=p2.t-p0.t||1,d2=p3.t-p1.t||1;
  for(let j=0;j<BM_N;j++)o[j]=h0*p1.a[j]+h1*h*(p2.a[j]-p0.a[j])/d1+h2*p2.a[j]+h3*h*(p3.a[j]-p1.a[j])/d2;return bmUnflat(o);}
// 預備姿勢（data/bodyKeys.js 的 ready，照重心高低取樣）；每個人慣用的前腳不同
const bmReady=g=>{const q=sampleKeys(BODY_KEYS.ready,g.lv);return g.id%2.74>1.37?mirrorBody(q):q;};
// 跑步加大：手腳離整個步伐平均位置的擺幅放大，上身再往前一點（片段是慢跑速度錄的，比賽裡跑得更快，照原樣播手像端著東西）
let _bmRun=null;
function bmBig(o,k){if(k<=0)return o;if(!_bmRun){const m={L:[0,0,0],R:[0,0,0]},c=BODY_CLIPS.run;for(let i=0;i<24;i++){const q=sampleBody(c,i/24*c.n/c.fps);for(const s of'LR')for(let n=0;n<3;n++)m[s][n]+=q[s].w[n]/24;}_bmRun=m;}
  const r={...o,hq:bmMul(o.hq,bmEul([4*k,0,0])),cq:bmMul(o.cq,bmEul([6*k,0,0]))};for(const s of'LR'){const g=o[s],m=_bmRun[s];r[s]={...g,w:[m[0]+(g.w[0]-m[0])*(1+.25*k),m[1]+(g.w[1]-m[1])*(1+.35*k),m[2]+(g.w[2]-m[2])*(1+.75*k)-10*k],b:[g.b[0],7+(g.b[1]-7)*(1+.28*k),g.b[2]]};}return r;}
const bmMul=(p,r)=>[r[3]*p[0]+r[0]*p[3]+r[1]*p[2]*-1+r[2]*p[1],r[3]*p[1]+r[1]*p[3]+r[0]*p[2]-r[2]*p[0],r[3]*p[2]+r[2]*p[3]-r[0]*p[1]+r[1]*p[0],r[3]*p[3]-r[0]*p[0]-r[1]*p[1]-r[2]*p[2]];
// 脖子：頭對胸口的轉動有上限（左右 45、仰 36、低 30、側倒 16 度），快到上限時慢慢變緊。看球和扣球轉體加在一起時，以前會扭過頭
const bmSoft=(x,m)=>{const a=Math.abs(x),k=.6*m;return a<=k?x:Math.sign(x)*(k+(m-k)*(1-Math.exp(-(a-k)/(m-k))));},bmInv=q=>[-q[0],-q[1],-q[2],q[3]];
export function bmNeck(q,M){const e=bmMul(bmInv(q.cq),q.nq),f=bmRot(e,[0,0,1]),y=Math.atan2(f[0],f[2])*57.3,p=Math.asin(clamp(-f[1],-1,1))*57.3,o=bmMul(bmInv(bmEul([p,y,0])),e);let z=2*Math.atan2(o[2],o[3])*57.3;if(z>180)z-=360;if(z<-180)z+=360;
  const Y=bmSoft(y,45),P=bmSoft(p,p<0?36:30),Z=bmSoft(z,16);M.nk=[Y,P,Z,y,p,z];return{...q,nq:bmMul(q.cq,bmEul([P,Y,Z]))};}
// 看球：胸口先帶一點，頭再轉；球在正前方附近（8 度內）頭不動，球跑到側後方就不硬跟，慢慢轉回正面；轉頭有自己的速度
const bmSee={stand:.9,loco:.75,ready:.6,jump:.6,bump:.8,bumpLow:.8},bmDip=k=>/^bump/.test(k)?9:30;   /* 低手：片段的頭會一直低到手臂上，抬起來看球；最多低 9 度 */   // 排球動作的頭本來就照真人在看球，不再另外加轉
export function bmLook(Y,R,q,k,dt,Kw){const b=WORLD.ball,on=b&&WORLD.state==='play'?bmSee[k.replace(/([\dLR]+|My)$/,'')]||0:0,L=Y.lk2||(Y.lk2={y:0,p:0,w:0});let ty=L.y,tp=L.p,w=on;
  if(on){const a=PRES.ALPHA,A=bmT.A.set(lerp(b.ox??b.x,b.x,a),lerp(b.oy??b.y,b.y,a),lerp(b.oz??b.z,b.z,a)).sub(R.g.position),c=Math.cos(R.g.rotation.y),s=Math.sin(R.g.rotation.y),x=A.x*c-A.z*s,z=A.x*s+A.z*c,y=A.y-(q.hp[1]+290)*Kw,h=Math.hypot(x,z),bu=/^bump/.test(k);ty=Math.atan2(x,z)*57.3;if(bu&&h<.5)ty*=h/.5;tp=clamp(-Math.atan2(y,Math.max(h,.35))*57.3,-42,30);w*=bmSmooth(115,70,Math.abs(ty));const d=(v,n)=>Math.sign(v)*Math.max(0,Math.abs(v)-n);ty=clamp(d(ty,8)*.8,-48,48);tp=Math.min(d(tp,5)*.85,bmDip(k));}
  const f=1-Math.exp(-dt*7);L.y+=(ty-L.y)*f;L.p+=(tp-L.p)*f;L.w+=(w-L.w)*(1-Math.exp(-dt*6));if(L.w<.01)return q;
  return{...q,cq:bmMul(bmEul([0,L.y*.3*L.w,0]),q.cq),nq:bmMixQ(q.nq,bmEul([L.p,L.y,0]),L.w)};}
// 起跑：挑跟目前姿勢最接近的那一步開始
// 起步：第一步要跨得開。從跑步循環裡挑「兩腳前後分最開」的時刻，排在起步後 0.13 秒；本來就在前面的那隻腳先跨。以前挑的是最像站姿的一格＝兩腳併在身體下面，像原地跳
let _bmSplit=null;export function bmPush(Y,R,p,last,v){if(!_bmSplit){let b=-1;for(let i=0;i<40;i++){const o=sampleBody(BODY_CLIPS.run,(i/40+BM_RUN)*BODY_CLIPS.run.n/BODY_CLIPS.run.fps),d=o.L.b[2]-o.R.b[2];if(d>b){b=d;_bmSplit=[i/40];}}}
  const c=Math.sin(R.g.rotation.y-Math.atan2(p.vx,p.vz)),x=-c,z=Math.cos(R.g.rotation.y-Math.atan2(p.vx,p.vz)),e=k=>last[k].b[0]*x+last[k].b[2]*z,g=(R.gd??1)<0?-1:1,lead=(e('L')>=e('R'))===(g>0),w=lerp(BODY_CLIPS.walk.len,BODY_CLIPS.run.len,Y.lk||0);return _bmSplit[0]+(lead?0:.5)-g*.13*strideRate(v,w);}
export function bmBestPhase(D,k){let best=9e9,ph=0;const F=new Float32Array(BM_N);for(let i=0;i<20;i++){const q=i/20,a=bmFlat(mixBody(sampleBody(BODY_CLIPS.walk,q*BODY_CLIPS.walk.n/BODY_CLIPS.walk.fps),sampleBody(BODY_CLIPS.run,(q+BM_RUN)*BODY_CLIPS.run.n/BODY_CLIPS.run.fps),k),F);let e=0;for(const o of[15,40])for(let n=0;n<3;n++)e+=(a[o+n]-D[o+n])**2*.35+(a[o+12+n]-D[o+12+n])**2;if(e<best){best=e;ph=q;}}return ph;}

// ---- 慣性銜接：換片段或跳到片段別的地方時，記下跟新動作差多少、差距正在用多快的速度變化，再用一條平滑曲線收到 0
const bmFlat=(p,o)=>{let n=0;for(const k of['hp','hq','cq','nq'])for(const v of p[k])o[n++]=v;for(const s of'LR'){const g=p[s];for(const k of['w','e','d','n','b','fq','k'])for(const v of g[k])o[n++]=v;o[n++]=g.curl;o[n++]=g.fan;o[n++]=g.pt;}return o;};
const bmUnflat=a=>{let n=0;const g=k=>{const r=[];for(let i=0;i<k;i++)r.push(a[n++]);return r;},p={hp:g(3),hq:bmNorm(g(4)),cq:bmNorm(g(4)),nq:bmNorm(g(4))};for(const s of'LR')p[s]={w:g(3),e:g(3),d:g(3),n:g(3),b:g(3),fq:bmNorm(g(4)),k:g(3),curl:a[n++],fan:a[n++],pt:a[n++]};return p;};
const BM_N=65,_bmSgn=(a,b)=>{for(const q of[3,7,11,30,55]){let d=0;for(let n=q;n<q+4;n++)d+=a[n]*b[n];if(d<0)for(let n=q;n<q+4;n++)a[n]=-a[n];}return a;};
function bmInert(M,q,dt,jump,len,dy){const T=bmFlat(q,M.fT||(M.fT=new Float32Array(BM_N))),D=M.fD,V=M.fV;
  if(!D){M.fD=T.slice();M.fV=new Float32Array(BM_N);M.fP=T.slice();M.fO=new Float32Array(BM_N);M.fW=new Float32Array(BM_N);M.it=9;M.il=.1;return q;}
  if(dy){D[1]+=dy;for(const o of[15,40]){D[o+1]+=dy;D[o+13]+=dy;}}   // 離地、落地：片段的高度基準換了，補回來，畫面上才不會一格掉下去
  _bmSgn(T,D);const O=M.fO,W=M.fW;
  if(jump){M.it=0;M.il=Math.max(len,.06);for(let n=0;n<BM_N;n++){O[n]=D[n]-T[n];const w=V[n];const lim=2.6*Math.abs(O[n])/M.il;W[n]=O[n]*w<0?clamp(w,-lim,lim):w*.35;}}   // 速度會讓差距變大的話只留一點；在縮小的話也有上限，差距收到 0 就停，不會衝過頭（趴著站起來會飛離地面）
  M.it+=dt;const out=M.fP;out.set(T);const L=M.il,x=M.it/L;
  if(x<1){const h=1-x,a=h*h*h*(1+3*x+6*x*x),b=x*h*h*h*(1+3*x)*L;for(let n=0;n<BM_N;n++)out[n]=T[n]+O[n]*a+W[n]*b;}
  const iv=1/Math.max(dt,1e-3);for(let n=0;n<BM_N;n++){V[n]=(out[n]-D[n])*iv;D[n]=out[n];}
  return x<1?bmUnflat(out):q;}

// 左右腳的順序：腳不能越過身體中線超過 6 公分。踩住的腳越過去就換它跨步（另一腳踩穩了才跨），空中的腳直接留在自己那一側；往側面移動的交叉步不管
function bmOrder(st,S,T,s,b,hp,c,n,no,dt){const g=s==='L'?1:-1,x=(b[0]+S.o[0]*c-S.o[1]*n-hp[0])*g,vl=Math.abs(st.vx*c-st.vz*n),vf=Math.abs(st.vx*n+st.vz*c),free=no||vl>vf*.8&&st.v>.8&&!(st.tw>.05),d=free?0:Math.max(0,-24-x);
  if(S.on){if(d>8&&(T.on||T.u>.6||d>34)){S.on=0;if(st.v1>3)S.wait=.1;/* 正在跑：放開跟著步伐走就好，再多跨一步腿會折起來 */else{S.u=0;S.f=S.a;S.l=d;S.du=.12;S.wait=0;}}return;}
  {const u=d>0?st.tw:0,v=clamp((d-(S.sd||0))*lerp(14,30,u),-700,lerp(1300,4200,u));S.sv=lerp(S.sv||0,v,1-Math.exp(-dt*lerp(30,60,u)));S.sd=Math.max(0,(S.sd||0)+S.sv*dt);}if(d>0||S.sd>.5){const m=Math.min(S.sd,Math.max(d,0));S.o=[S.o[0]+m*g*c,S.o[1]-m*g*n];}}
// 踩地的腳釘在地板上：片段的步伐和遊戲實際的移動速度對不上時，腳會在地上滑。腳掌踩下去就記住世界座標，抬起來才放開；
//   身體跑太遠、腿搆不到了就放開，差距在 0.1 秒內收掉，同時把腳抬高一點（看起來是小碎步，不是滑過去）
export function bmPlant(Y,R,q,dt,Kw,off,k,start,GM){const st=Y.pl2||(Y.pl2={L:{o:[0,0],on:0,u:1},R:{o:[0,0],on:0,u:1}}),g=R.g.position,yaw=R.g.rotation.y,c=Math.cos(yaw),n=Math.sin(yaw),X=g.x/Kw,Z=g.z/Kw,r={...q};
  {const go=st.X===undefined||!(dt>0)||Math.hypot(X-st.X,Z-st.Z)>200,vx=go?0:(X-st.X)/dt,vz=go?0:(Z-st.Z)/dt,v=Math.hypot(vx,vz)*Kw,e=1-Math.exp(-dt*30);st.v=v>(st.v||0)?v:lerp(st.v||0,v,1-Math.exp(-dt*4));st.dc=v<(st.v1||0)*.97;st.v1=v;st.vx=lerp(st.vx||0,vx,e);st.vz=lerp(st.vz||0,vz,e);st.X=X;st.Z=Z;}
  {const w=st.yw===undefined||!(dt>0)?0:Math.abs(Math.atan2(Math.sin(yaw-st.yw),Math.cos(yaw-st.yw)))/dt;st.yw=yaw;st.tn=k==='loco'&&!off&&w>4.5?.08:Math.max(0,(st.tn||0)-dt);if(k!=='loco'||off)st.tn=0;st.tw=clamp((st.tw||0)+(st.tn>0?dt*18:-dt*9),0,1);}
  // 邊跑邊大轉身：跑步的腳是跟著身體轉的，直接播兩腳會貼著地掃一大圈。這段時間改成一腳踩住、另一腳跨過去
  const tn=st.tn>0,big=/^(spike|block|jump|dive)/.test(k),step=!big&&(k!=='loco'||start||tn),far=big?95:!step?70:Y.st.sh||start&&(R.gd??1)<0?115:st.v>.12?(k==='loco'&&(st.lo=k===st.k0&&!start?(st.lo||0)+dt:0)<.4?130:34):16;
  if(!(GM.br>.05)||off)st.bk=0;else if(GM.br>.22&&!st.bk&&GM.bw&&!big){st.bk=1;const[x,z]=GM.bw,e=a=>{const S=st[a],w=S.w||[X,Z];return(w[0]-X)*x+(w[1]-Z)*z;},a=e('L')>e('R')?'L':'R',S=st[a],m=(a==='L'?1:-1)*34;GM.bs=a;S.f=S.w||[X,Z];S.u=0;S.du=.075;S.hd=.2;S.on=0;S.wait=0;S.tg=[X+x*118+c*m,Z+z*118-n*m];S.l=60;}
  const last=st.k0==='loco'&&k!=='loco'&&!big&&!off;st.k0=k;   // 跑步停下來：還在空中的那隻腳走完最後一步，踩到定位；以前貼著地板拖過去
  // 人已經停下來、只剩把腳收回站姿：步子愈大花愈久，慢慢收。以前 0.1 秒就收完，看起來人停了腳還在原地快踩
  // 腿最遠搆到哪裡（腳跟已經抬起來）：踩住的腳超過這裡就先放開，不要等到大腿被拉到身體後面
  const LS=(Y.cast||Y).S,hB=q.hp[1]-20-7,reach=s=>{const u=LS['lowerLeg'+s].position.length()+LS['foot'+s].position.length()+LS['toe'+s].position.length()*.9;return Math.sqrt(Math.max(3600,u*u*.97-hB*hB));};
  {const F1=!off&&!tn&&!big&&st.v1<2.6&&(st.dc||k==='stand')&&(k==='loco'||k==='stand')&&GM.br>.35;st.sq=clamp((st.sq||0)+(F1?dt*7:-dt*7),0,1);}
  const calm=k!=='loco'&&st.v<1.2,slow=e=>clamp(.2+e/560,.22,.46);
  for(const s of'LR'){const S=st[s],b0=q[s].b;if(!(Math.abs(S.o[0]+S.o[1])<1e9)){S.o=[0,0];S.on=0;S.u=1;S.wait=0;S.w=S.a=S.f=null;}/* 萬一算出無效數字，下一格重來，不要一路傳下去 */const b=st.tw>0?[b0[0],lerp(b0[1],Math.min(b0[1],8),st.tw),b0[2]*(1-.75*st.tw)]:st.sq>0&&b0[1]>10?[b0[0],lerp(b0[1],10,st.sq*st.sq*(3-2*st.sq)),b0[2]]:b0,wx=b[0]*c+b[2]*n+X,wz=b[2]*c-b[0]*n+Z,d0=Math.hypot(S.o[0],S.o[1]);if(off||d0>600){S.on=0;S.u=1;S.wait=0;const e=d0>600?0:Math.exp(-dt*20);S.o=[S.o[0]*e,S.o[1]*e];}   // 離地的那一格不要讓腳一下跳回片段的位置
    else{const T=st[s==='L'?'R':'L'];S.hd=Math.max(0,(S.hd||0)-dt);const hd=S.hd>0&&S.tg,bw=k==='loco'&&(R.gd??1)<0&&!start?1:0,low=hd||tn||b[1]+(bw?Math.min(0,bmRot(q[s].fq,[0,0,36])[1]):0)<(S.on?17:12.5);let up=0;
    if(tn&&!hd&&!S.on&&!(S.u<1)){const a=b0[1]<=q[s==='L'?'R':'L'].b[1];if(T.on||!a&&!(T.u<1)){S.f=S.w||[wx,wz];S.u=0;S.du=.17;S.l=Math.hypot(S.f[0]-wx,S.f[1]-wz);S.wait=0;}else{S.on=1;S.wait=0;S.a=S.w||[wx,wz];}}   // 剛開始轉：比較低的腳就地踩住，另一腳開始跨
    if(last&&!S.on&&!(S.u<1)&&S.w){S.f=S.w;S.u=0;S.l=Math.hypot(S.f[0]-wx,S.f[1]-wz);S.du=st.v<2.2?slow(S.l)*.8:.15;S.wait=0;}
    if(low&&!S.on&&!S.wait&&!(S.u<1)){S.on=1;S.a=[wx+S.o[0],wz+S.o[1]];}else if(!low&&S.on){S.on=0;S.wait=0;}
    if(S.on){S.o=[S.a[0]-wx,S.a[1]-wz];const e=Math.hypot(S.o[0],S.o[1]);
      // 站著挪動、起步、煞車：一腳踩住、另一腳跨過去，兩腳輪流，落在後面比較多的那隻先跨
      const ex=b[0]+S.o[0]*c-S.o[1]*n-q.hp[0],ez=b[2]+S.o[1]*c+S.o[0]*n-q.hp[2],back=(ex*c+ez*n)*st.vx+(ez*c-ex*n)*st.vz<0;/* 腳落在身體後面才算；剛落地時腳在前面，要踩住 */
      if(k==='loco'&&!step&&!hd&&back&&Math.hypot(ex,ez)>reach(s)){S.on=0;S.wait=.1;}
      else if(e>(hd?175:big&&!T.on?Math.min(190,Math.max(far,reach(s))):far)){if(!step){S.on=0;if(big)S.wait=.075;/* 落地還在往前衝：放開的腳先跟著身體走幾格，不要每隔一格踩一下、放一下；另一腳撐久一點，兩腳不要一起離地 */else if(e>60){S.u=0;S.f=S.a;S.l=e;S.du=.13;}else S.wait=.12;}else if(!(T.u<.55)&&!(T.on&&Math.hypot(T.o[0],T.o[1])>e+4)||e>150&&!(T.u<.3)||e>240){S.on=0;S.hd=0;S.u=0;S.f=S.a;S.l=e;S.du=calm?slow(e):clamp(.24-e/900-st.v*.02,.1,.24);}}}
    // 跨的這一步在場地上看：從踩住的地方起、到「落地時身體會在的位置」停，起點和終點腳都是靜止的，落地不會再滑
    if(S.u<1&&!big){S.u=Math.min(1,S.u+dt/S.du);const e=S.u*S.u*(3-2*S.u),h=st.dc?Math.min(.04,(1-S.u)*S.du+.02):(1-S.u)*S.du+Math.min(.07,S.du*.5),tx=hd?S.tg[0]:wx+st.vx*h,tz=hd?S.tg[1]:wz+st.vz*h;S.o=[S.f[0]+(tx-S.f[0])*e-wx,S.f[1]+(tz-S.f[1])*e-wz];
      // 腳在場上一格最多走多遠（跑步時擺動的腳大約是身體的兩倍多快）；還沒趕到就不落地、保持抬高。以前剩三四格要趕一公尺，腳貼著地一格滑半公尺
      if(S.w&&dt>0&&!hd){const mx=(3+2.3*st.v)/Kw*dt,ax=wx+S.o[0]-S.w[0],az=wz+S.o[1]-S.w[1],l=Math.hypot(ax,az);if(l>mx){S.o=[S.w[0]+ax*mx/l-wx,S.w[1]+az*mx/l-wz];if(l-mx>14)S.u=Math.min(S.u,.8);}
        // 也不能落後到腿搆不到：太遠就在空中跟著身體走
        const ux=b[0]+S.o[0]*c-S.o[1]*n-q.hp[0],uz=b[2]+S.o[1]*c+S.o[0]*n-q.hp[2],r0=Math.hypot(ux,uz),rm=reach(s)*.94;if(r0>rm){const f=rm/r0-1,ex=ux*f,ez=uz*f;S.o=[S.o[0]+ex*c+ez*n,S.o[1]+ez*c-ex*n];}}
      if(k==='loco'&&!hd&&b[1]>110){const w=1-bmSmooth(110,200,b[1])*.85;S.o=[S.o[0]*w,S.o[1]*w];}
      S.l=Math.max(S.l,Math.hypot(tx-S.f[0],tz-S.f[1]));up=Math.sin(Math.PI*S.u)*(tn?Math.min(64,18+S.l*.25):k==='loco'||k==='stand'?Math.min(58,14+S.l*.2):Math.min(46,9+S.l*.17));if(S.w&&!hd)up=Math.max(up,Math.min(44,Math.hypot(wx+S.o[0]-S.w[0],wz+S.o[1]-S.w[1])*.6));/* 這一格移得愈快抬得愈高，不要貼著地掃過去 */up=Math.min(up,Math.max(0,q.hp[1]-205-b[1]));/* 片段裡已經往後勾得很高的腳不再加高，不然膝蓋會折到底 */if(S.u>=1&&low){S.on=1;S.a=[wx+S.o[0],wz+S.o[1]];}}
    else if(!S.on){S.u=1;const e=Math.exp(-dt*(big?11:16));S.o=[S.o[0]*e,S.o[1]*e];if(S.wait)S.wait=Math.max(0,S.wait-dt);}
    {const l0=Math.hypot(S.o[0],S.o[1]),u1=S.on?0:up||(S.wait>0&&T.on?Math.min(32,17+l0*.3):Math.min(big&&!T.on?12:26,l0*.4)),u0=S.up||0;S.up=big?u0+clamp(u1-u0,-dt*420,dt*1100):u1;}}
    bmOrder(st,S,st[s==='L'?'R':'L'],s,b,q.hp,c,n,off||big||k!=='loco'&&k!=='stand'||S.hd>0,dt);
    S.w=[wx+S.o[0],wz+S.o[1]];S.hy=lerp(S.hy||0,!off&&S.hd>0&&S.tg?1:0,1-Math.exp(-dt*(S.hd>0?45:16)));S.fl=lerp(S.fl||0,!off&&!big&&S.u<1?.8:0,1-Math.exp(-dt*22));const fl=Math.max(S.hy*.9,S.fl>.01?S.fl:0);   // 跨步時腳掌收平，腳尖才不會拖地
    const d=Math.hypot(S.o[0],S.o[1]);if(d>.1||st.tw>0||fl>.01)r[s]={...q[s],fq:fl>.01?bmMixQ(q[s].fq,[0,0,0,1],fl):q[s].fq,b:[b[0]+S.o[0]*c-S.o[1]*n,lerp(b[1],Math.min(b[1],8),S.hy)+(off?0:S.up||0),b[2]+S.o[1]*c+S.o[0]*n]};}
  // 踏小步時至少有一隻腳貼著地：兩隻腳都抬著就一起放低，比較低的那隻踩在地上
  if(!off&&step&&!tn&&!st.L.on&&!st.R.on&&st.v<4.4){const m=Math.max(0,Math.min(r.L.b[1],r.R.b[1])-9)*(k==='loco'||k==='stand'?clamp((3.2-st.v)/1.4,0,1):1);if(m>0)for(const s of'LR')r[s]={...r[s],b:[r[s].b[0],r[s].b[1]-m,r[s].b[2]]};}
  return r;}
// 彈性要看身體在場上實際怎麼移動、轉身、跳起來：先把姿勢放到世界座標，算完再轉回角色自己的座標
function bmFlex(Y,R,p,q,sp,dt,Kw){const F=Y.fx||(Y.fx=new BodyFlex()),g=R.g.position,yaw=R.g.rotation.y,X=g.x/Kw,H=g.y/Kw,Z=g.z/Kw,go=(o,a,x,y,z,inv)=>{const c=Math.cos(a),n=Math.sin(a),h=bmEul([0,a*57.29578,0]),d=v=>[v[0]*c+v[2]*n,v[1],v[2]*c-v[0]*n],m=v=>{if(inv)return d([v[0]-x,v[1]-y,v[2]-z]);const e=d(v);return[e[0]+x,e[1]+y,e[2]+z];},r={...o,hp:m(o.hp),hq:bmMul(h,o.hq),cq:bmMul(h,o.cq),nq:bmMul(h,o.nq)};for(const s of'LR')r[s]={...o[s],w:m(o[s].w),e:d(o[s].e),d:d(o[s].d)};return r;};
  const b=WORLD.ball,W=go(q,yaw,X,H,Z);F.update(dt,W,sp/Kw,b?[b.x/Kw,b.y/Kw,b.z/Kw]:null,PRES.hitstop>0,R.g.position.y>.02||/^(spike|serve|block|set|bump)/.test(Y.st.k)?1:0);const o=go(W,-yaw,X,H,Z,1),c=Math.cos(yaw),n=Math.sin(yaw);
  if(W.bend)o.bend=W.bend.map(v=>new TH.Vector3(v.x*c-v.z*n,v.y,v.z*c+v.x*n));o.shrug=W.shrug;return{...q,cq:o.cq,nq:o.nq,bend:o.bend,shrug:o.shrug,L:{...q.L,w:o.L.w,e:o.L.e,d:o.L.d,curl:o.L.curl},R:{...q.R,w:o.R.w,e:o.R.e,d:o.R.d,curl:o.R.curl}};}
// 同步率量測（tests/node/sync.mjs）：把真人片段原封不動擺一次，記下九段肢體的方向，跟最後畫出來的骨架比
const BM_SEG=[['upperArmL','lowerArmL'],['lowerArmL','handL'],['upperArmR','lowerArmR'],['lowerArmR','handR'],['upperLegL','lowerLegL'],['lowerLegL','footL'],['upperLegR','lowerLegR'],['lowerLegR','footR'],['hips','neck']];
export function bmDirs(B,yaw,top){const a=new TH.Vector3(),b=new TH.Vector3(),c=Math.cos(yaw),n=Math.sin(yaw);if(top)top.updateMatrixWorld(true);return BM_SEG.map(([p,q])=>{a.setFromMatrixPosition(B[p].matrixWorld);b.setFromMatrixPosition(B[q].matrixWorld).sub(a).normalize();return[b.x*c-b.z*n,b.y,b.x*n+b.z*c];});}
// 照以前的算法解一次，只拿位置來參考（發球拿球，cast/cast.js 的 castToss）：不改模型，也不影響下一格
export function bodyRef(Y,q){const g=Y.gl,f=Y.fl,z=Y.ez;Y.fl=true;Y.ez=0;bmSolve(Y,q,0);Y.gl=g;Y.fl=f;Y.ez=z;return Y.S;}
function bmRef(Y,q,k,mir,t){if(!q){Y.ref=null;return;}if(mir)q=mirrorBody(q);const g=Y.gl,f=Y.fl,z=Y.ez;Y.fl=true;Y.ez=0;bmSolve(Y,q,0);Y.gl=g;Y.fl=f;Y.ez=z;Y.ref={k,t,d:bmDirs(Y.S,0,Y.S.hips)};}
// 每一格呼叫一次，整個身體只有這一個動作來源。s＝animator 算好的狀態（在做什麼、跑多快）
//   選片段（bmPick）→ 取樣、混合 → 銜接（bmInert：換動作時把差距慢慢收掉）→ 腳踩地（bmPlant）→ 頭髮身體的餘勢（bmFlex）→ 解骨架（bmSolve）→ 直接寫進模型
const RUN_LOW=20;   // 像素（408＝1 公尺），約 5 公分
export function bodyDrive(p,R,dt,s){faceDrive(p,R,dt,s);mvMeet(p,R);const Y=R.glb.body,M=Y.st||(Y.st={k:'',t:0,w:1,f:1,land:0}),m=R.glb.m,Kw=Y.u*m.scale.x,dv=diveStep(p,R,dt,s,Y,M,Kw,{sampleBody,mixBody,mirrorBody,crouch:gmCrouch,loco:(D,v,h)=>{const a=R.ga,b=R.gd,c=Math.cos(D.y),n=Math.sin(D.y);R.gd=1;R.ga=v>.8?clamp(Math.atan2(D.vx*c-D.vz*n,D.vx*n+D.vz*c),-1.3,1.3):0;const q=bmLoco(Y,R,p,v,h,Kw);R.ga=a;R.gd=b;return v<2.4?mixBody(bmReady(M.gm||{id:0,lv:.8}),q,bmSmooth(.6,2.4,v)):q;}}),c=dv?[dv.k,dv.t,dv.len]:bmPick(p,R,s,dt,Y,Kw);
    // 換發球、重新站位：人一格就到新的位置，姿勢也直接換成新的，不要從舊的位置銜接過去（以前腳還釘在原地，人像坐在半空、腳往前伸）
  {const g=R.g.position,l=M.g0,d=l?Math.hypot(g.x-l[0],g.z-l[1]):0;if(!dv&&(d>1.2||d>.3&&M.ws!==WORLD.state))M.snap=2;M.g0=[g.x,g.z];M.ws=WORLD.state;if(M.snap>0){M.snap--;M.fD=null;Y.pl2=null;Y.lim=null;Y.lim2=null;Y.fx=null;M.last=null;M.sq=null;M.wk=0;M.fw=0;M.fb=0;M.lp=null;R.yv=undefined;if(M.gm)M.gm.br=0;}}
  R.rx=R.ry=R.rz=0;if(dv){R.rx=dv.rx;R.rz=dv.rz;}if(dv&&Y.ro)Y.ro.o[0]=Y.ro.o[1]=Y.ro.o[2]=0;const mv=mvOf(p);if(M.gm){const own=mv&&!(WORLD.server===p&&WORLD.state==='serve');M.gm.am=own?mv.al.am:1;M.gm.tp=own?mv.al.tp:1;}const GM=gmStep(M,p,R,dt);{let q;const[k,t,len]=c;if(dv){Y.ca=dv.ca;Y.left=dv.left||null;}else bmRoot(Y,R,p,k,t,dt,Kw);
    // 起步：遊戲裡一兩格就到全速，從站姿花 0.26 秒混進跑步，這段時間腳用跨步的（見 bmPlant）；點一下方向鍵只跨一兩步，不會跑步的腿在地上亂滑
    M.mt=s.run&&s.sp>.35?(M.k&&M.k!=='loco'&&!/^(stand|serve|bump|set|dive)/.test(M.k)&&!(M.mt>0)?1:M.mt||0)+dt:0;M.sh=k==='loco'&&s.sp<(M.sh?5.6:5)&&!(p.dive>0)&&(R.gb||Math.abs(R.ga||0)>(M.sh?.45:.6))&&!(WORLD.state==='serve'&&WORLD.server===p);M.hw=k==='loco'?clamp((M.hw||0)+(M.sh?dt*6:-dt*7),0,1):0;const start=k==='loco'&&(M.mt<.26||M.sh);   // M.sh：橫著、往後短距離挪位＝低重心滑步，兩腳不交叉
    let hop=false;if(dv)q=dv.q;else if(k==='loco'){if(!start&&M.s0&&M.last&&M.k==='loco'){Y.ph=bmBestPhase(bmFlat(M.last,new Float32Array(BM_N)),Y.lk);hop=true;}const s1=start&&!M.s0&&M.last&&M.mt<.1;M.s0=start;q=bmLoco(Y,R,p,s.sp,M.gd??dt,Kw);if(s1){Y.ph=bmPush(Y,R,p,M.last,s.sp/Kw);q=bmLoco(Y,R,p,s.sp,0,Kw);}if(start&&M.mt<.26)q=mixBody(M.sq||sampleBody(BODY_CLIPS.stand,WORLD.time),q,bmSmooth(.02,.26,M.mt));/* 後退站高一點、手擺大一點；朝向換邊時慢慢換，不能一格切過去 */{const bk=clamp(.5-(R.gd??1)*1.5,0,1);GM.bk=M.hw>0&&GM.bk!=null?GM.bk+clamp(bk-GM.bk,-dt*3.5,dt*3.5):bk;}if(M.hw>0){const e=bmSmooth(0,1,GM.bk);q=mixBody(q,gmShuffle(bmReady({id:GM.id,lv:lerp(GM.lv??0,-.35,e)}),GM,s.sp,dt,lerp(.45,1,e)),bmSmooth(0,1,M.hw));}
      if(WORLD.state==='serve'&&WORLD.server===p&&!WORLD.ball.toss){const V=bmClip(bmHoldClip(p));let h=sampleBody(V,V.toss-.3);if(!hitHand(p))h=mirrorBody(h);const d=[q.hp[0]-h.hp[0],q.hp[1]-h.hp[1],q.hp[2]-h.hp[2]];q={...q};for(const s of'LR'){const g=h[s];q[s]={...q[s],w:bmAdd(g.w,d),e:g.e,d:g.d,n:g.n,curl:g.curl,fan:g.fan,pt:g.pt};}}}
    else if(BODY_KEYS[k])q=sampleKeys(BODY_KEYS[k],t);
    else{const L=bmClip(k);q=sampleBody(L,t);if(k==='blockL'||k==='blockR')q=bmSide(q);
      if(k==='stand'&&s.guard<.98)q=aeRelax(q,1-s.guard,GM.id,Y.geo);if(/^block/.test(k)&&!s.air&&t>L.down)q=aeRelax(q,aeLand(t,L.down),GM.id,Y.geo,1);if(k==='stand'&&s.guard>.02)q=mixBody(q,bmReady(GM),lerp(.5,.95,bmSmooth(.3,1,GM.lv))*s.guard);/* 平常等球站高一點（隨時可以跑），對方要打過來才壓低 *//* 低重心只用在「等球」：片段一開始倒數就照同事的原樣播，很快放掉 */if(M.k==='loco'&&M.wt>.9)M.wk=Math.max(M.wk||0,.85);M.wk=lerp(M.wk||0,M.wt,1-Math.exp(-dt*(M.wt?9:16)));if(/^bump/.test(k)&&M.wk>.02){const q0=q,d=bmReady(GM),x=mixBody(q,d,.85*M.wk);q={...x,cq:bmMixQ(q.cq,d.cq,.5*M.wk),nq:bmMixQ(q.nq,d.nq,.4*M.wk)};const y=x.hp[1]-q0.hp[1],z=x.hp[2]-q0.hp[2];for(const s of'LR')q[s]={...x[s],w:bmAdd(q0[s].w,[0,y,z+14*M.wk]),e:q0[s].e,d:q0[s].d,n:q0[s].n};}                       // 備戰：站姿和接球姿勢各一半
      // 落地後還在往前移動：腳步接上跑步，身體照樣往下沉、再起來
      if(L.down!==undefined&&!s.air&&t>L.down&&/^(spike|block|jump)/.test(k)&&s.run&&s.sp>.9){const h=t-L.down,e=(p.human?bmSmooth(.13,.36,h):bmSmooth(.18,.46,h))*bmSmooth(.9,2.4,s.sp),l=bmLoco(Y,R,p,s.sp,M.gd??dt,Kw),d=Math.max(0,352-q.hp[1])*.6;l.hp=[l.hp[0],l.hp[1]-d,l.hp[2]];l.cq=bmMul(l.cq,bmEul([d*.16,0,0]));q=mixBody(q,l,e);}else if(!s.air&&/^(spike|block|jump)/.test(k))Y.lt=0;
      // 往前衝著落地：兩腳踩在身體前面一點，蹲下去的時候身體剛好到腳的上面；以前腳釘在身體後面，看起來像用小腿跪著滑
      if(L.down!==undefined&&s.sp>.9&&/^(spike|block|jump)/.test(k)){const a=(s.air?p.vy<0?1-bmSmooth(.03,.16,bmTtg(p)):0:t<L.down?1:1-bmSmooth(.14,.34,t-L.down))*Math.min(46,s.sp/Kw*.1);if(a>.5){const y=R.g.rotation.y,c=Math.cos(y),n=Math.sin(y),x=(p.vx*c-p.vz*n)/s.sp*a,z=(p.vx*n+p.vz*c)/s.sp*a;q={...q,L:{...q.L,b:bmAdd(q.L.b,[x,0,z])},R:{...q.R,b:bmAdd(q.R.b,[x,0,z])}};}}
      if(k==='stand')q=gmAlive(q,GM,t,s.guard);else if(M.wk>.05&&/^bump/.test(k))q=mixBody(q,gmAlive(q,GM,WORLD.time,1),M.wk);if(k==='stand'||M.wk>.3)M.sq=q;
      if(s.air&&L.up!==undefined&&t>L.up&&t<L.down)q=bmLift(q,-.5*bmGrav*(t-L.up)*(L.down-t));}                              // 離地的高度由模擬決定，扣掉片段自己跳的高度
    if(!dv&&M.jl!=null&&/^set/.test(k)){const J=bmClip(bmVar('jump',p)),a=M.jl;let j=sampleBody(J,a);if(s.air&&a>J.up&&a<J.down)j=bmLift(j,-.5*bmGrav*(a-J.up)*(J.down-a));const d=bmAdd(j.hp,q.hp,-1);q={...q,hp:j.hp,hq:j.hq};for(const s of'LR')q[s]={...q[s],w:bmAdd(q[s].w,d),b:j[s].b,fq:j[s].fq,k:j[s].k};}
    if(mv&&!dv&&!s.intro&&(k==='cheer'||/^lose/.test(k)))q=mvEmo(q,p,R,M,k,t,sampleBody(BODY_CLIPS.stand,WORLD.time),mixBody);   // 有人跳起來、有人揮拳、有人找隊友；失分也不一樣
    if(!dv&&/^block/.test(k)&&s.air){const g=q.L.w[0]-q.R.w[0],a=Math.max(0,74-g)/2;if(a>0)q={...q,L:{...q.L,w:bmAdd(q.L.w,[a,0,0])},R:{...q.R,w:bmAdd(q.R.w,[-a,0,0])}};}   // 攔網兩手之間留一點距離，不要疊在一起
    // 遊戲在空中的時間比片段久：揮完收手之後、攔網下落時，身體慢慢回正、手放到身體兩側，快著地再接回片段的落地。以前彎著腰垂著手掉 0.7 秒，攔網落地手還舉著
    M.ka=s.air&&/^spike/.test(k)&&t>bmClip(k).key?(M.ka||0)+dt:0;M.fw=!dv&&s.air&&(M.ka>0?bmSmooth(.3,.66,M.ka)*(mv?mv.fw:.55)/* 只回正一部分：上身還折著、打球的手留在身體另一側，每個人回多少不一樣 */:(M.fb=/^block/.test(k)?clamp((p.vy<0&&!M.bp?.85*(1-bmSmooth(.1,.26,bmTtg(p))):0),(M.fb||0)-dt*8,(M.fb||0)+dt*4.5):0))||0;{const nb=!dv&&s.air&&!p.human&&/^spike/.test(k)&&!(M.ka>0)&&p.vy<0&&WORLD.state!=='serve'&&!predictRel(p,'spike',50)?1-bmSmooth(.12,.45,bmTtg(p)):0;M.nb=s.air?(M.nb||0)+clamp(nb-(M.nb||0),-dt*8,dt*5):0;M.fw=Math.max(M.fw,M.nb);}   // 跳了但球沒給他（快攻的誘餌）：往下掉的時候手放下來，不要一路拉著弓到落地
    if(M.fw>.01)q=mixBody(q,sampleKeys(BODY_KEYS.fall,1-clamp(bmTtg(p)/.4,0,1)),M.fw);
    // 片段存的是左手打；右撇子翻成右手。起跳、落地照右撇子寫（左腳在前、左腳先著地），左撇子反過來
    if(/^spike|^serve/.test(k)&&!hitHand(p))q=mirrorBody(q);
    R.hh=null;if(WORLD.state==='serve'&&WORLD.server===p&&!WORLD.ball.toss){const h=aeHold(q,ballR(0)/Kw);q=h[0];R.hh=h[1];}
    if(dv){if(window.__sync)bmRef(Y,dv.ref?sampleBody(BODY_CLIPS[dv.ref[0]],dv.ref[1]):null,k,dv.ref&&dv.ref[2],t);else Y.ref=null;if(k!=='loco')M.sq=q;}
    else if(window.__sync&&!BODY_KEYS[k]&&k!=='stand')bmRef(Y,k==='loco'?null:sampleBody(bmClip(k),t),k,/^spike|^serve/.test(k)&&!hitHand(p),t);else Y.ref=null;
    // 每個人的風格（moveStyle.js）：同一個姿勢，差一點點。之後的銜接、踩地、對球都照這個姿勢算
    {const X=k==='loco'||BODY_KEYS[k]?null:bmClip(k);q=mvPose(q,p,R,M,Y,k,t,X,s,dt,{cock:X&&/^spike/.test(k)?bmBowOf(X,k)[1]:0,kx:M.kx,ttg:s.air?bmTtg(p):0,guard:k==='stand'?lerp(.5,.95,bmSmooth(.3,1,GM.lv))*s.guard:0,own:!!X&&X!==BODY_CLIPS[k],low:!!dv,sample:sampleBody});}
    // 快要撲了：先壓低重心（撲出去那一刻接著往下壓，不是從站直開始蹲）
    if(!dv){const w=k==='loco'||k==='stand'||/^bump/.test(k)?diveSoon(p):0;M.dw=(M.dw||0)+clamp(w-(M.dw||0),-dt*4,dt*4);if(M.dw>.01&&(k==='loco'||k==='stand'))q=gmCrouch(q,1.1*M.dw);}
    M.rl=lerp(M.rl||0,!dv&&k==='loco'?RUN_LOW*bmSmooth(2,5,s.sp):0,1-Math.exp(-dt*(k==='loco'?9:30)));if(!dv&&k==='loco'&&M.rl>.05){const y=M.rl;q={...q,hp:[q.hp[0],q.hp[1]-y,q.hp[2]],L:{...q.L,w:bmAdd(q.L.w,[0,-y,0])},R:{...q.R,w:bmAdd(q.R.w,[0,-y,0])}};}   // 跑步時重心壓低一點：從等球到跑起來不會整個人竄高
    if(!dv&&(k==='loco'||k==='stand'||/^bump/.test(k)&&M.wk>.3))q=gmLean(q,GM,1-(R.ct&&R.ct.w||0),k!=='loco');
    const cut=dv?dv.cut||k!==M.k&&!(k==='dive2'&&M.k==='dive'):hop||k!==M.k||k!=='loco'&&k!=='stand'&&k!=='load'&&!/^lose/.test(k)&&Math.abs(t-M.t)>.05+dt*2.5;{q=bmLook(Y,R,q,k,dt,Kw);const h=(p.y>0?p.y:0)/Kw,dy=M.air&&!s.air?(M.py||0):0;M.py=h;q=bmInert(M,q,dt,cut||dy>0,k!==M.k?len*(/^(spike|block|set|dive|bump)/.test(k)||M.k==='loco'?1.25:1.9):hop?.2:.12,dy);}if(k!=='loco'&&!/^(spike|block|jump)/.test(k))Y.lt=0;M.k=k;M.t=t;
    {const w=M.up>WORLD.time&&/^serve/.test(k)&&!s.air?TIP:0;M.tip=(M.tip||0)+clamp(w-(M.tip||0),-3.2*dt,3.2*dt);}
    {const g=R.g.position,S=gmSway(GM,g.x,g.z,dt,!dv&&!s.air&&!(p.swing>0)&&(k==='loco'||k==='stand'||k==='serve'&&!WORLD.ball.toss),p.human),y=R.g.rotation.y,a=Math.cos(y),n=Math.sin(y);if(dv){S.x=g.x;S.z=g.z;S.ox=S.oz=0;S.vx=M.lp?M.lp.vx:0;S.vz=M.lp?M.lp.vz:0;}else if(Math.abs(S.ox)+Math.abs(S.oz)>.001){const u=1-(R.ct&&R.ct.w||0);q=gmShift(q,(S.ox*a-S.oz*n)*u/Kw,(S.ox*n+S.oz*a)*u/Kw);}}
    q=bmNeck(bmFlex(Y,R,p,bmPlant(Y,R,q,dt,Kw,dv?!dv.plant:s.air,!s.air&&s.sp>.9&&/^(spike|block|jump)/.test(k)&&t>(bmClip(k).down??9)+.12?'land':k,start,GM),dv?dv.sp:s.sp,dt,Kw),M);M.last=q;if(M.tip>0)q=bmTip(q,M.tip);Y.fl=s.air;Y.ez=aeStep(Y.ez||0,R.hh?0:aeWant(k,t,k==='loco'||BODY_KEYS[k]?null:bmClip(k),s.air,p.dive>0||R.gup>0||R.ct&&R.ct.w>.02),dt);bmSolve(Y,q,dt);if(dt>0)bmLimit(Y,dt,Y.S,undefined,M.it>=M.il?4:1);}
  M.air=s.air;
  // 記下畫面上的人在哪、多快、面向哪：撲出去時從這裡接（見 diveMotion.js）
  {const sw=M.gm&&M.gm.sw||{ox:0,oz:0},g={x:R.g.position.x+sw.ox,z:R.g.position.z+sw.oz},l=M.lp,y=R.g.rotation.y;if(dt>0){const v=l&&Math.hypot(g.x-l.x,g.z-l.z)<.4,e=1-Math.exp(-dt*30);M.lp={x:g.x,z:g.z,y,vx:v?lerp(l.vx,(g.x-l.x)/dt,e):0,vz:v?lerp(l.vz,(g.z-l.z)/dt,e):0};}}
  for(const k of Y.main)Y.b[k].quaternion.copy(Y.S[k].quaternion);Y.b.hips.position.copy(Y.S.hips.position).multiplyScalar(Y.u);Y.b.hips.updateMatrixWorld(true);}
