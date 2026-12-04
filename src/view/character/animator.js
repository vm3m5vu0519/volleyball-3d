// 姿勢：步態、腳步鎖定、關節限制
import { angLerp, clamp, lerp } from '../../core/math.js';
import { jumpSrv } from '../../sim/actions/serve.js';
import { TUNE, hitOff } from '../../model/tune.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, sd } from '../../sim/world.js';
import { MOCAP, clipKey, playAct, tickAct } from './mocap.js';
import { RT, handPlatform, retarget } from './rig.js';
import { FOOT, HIPY, L1, L2 } from './skeleton.js';
import { vrmPost } from './vrmRuntime.js';
import { contactIK, predictRel, floorGap } from './contact.js';
import { clapIK, palmAim } from './gesture.js';
import { TH } from '../renderer.js';
export let FL, _fq;

export function footLock(p,R,dt,onFeet){if(window.__nofl)return;R.fl=R.fl||[{on:0,k:0,W:new TH.Vector3()},{on:0,k:0,W:new TH.Vector3()}];
  if(!onFeet||p.y>0){R.fl.forEach(f=>{f.on=0;f.k=0;});return;}
  // 跑起來就放開（參考 MECH-CORDON：慢速鎖腳、快速自動放開）：步頻已經對到速度，快跑時腳本來就幾乎不滑，硬鎖反而每一步都抖一下
  const sv=Math.hypot(p.vx,p.vz),su=clamp((sv-1.2)/1.0,0,1),sw=(1-su*su*(3-2*su))*clamp(1-Math.abs(R.ga||0)/.25,0,1);   /* 腿的擺動平面有轉向時也不鎖（鎖定只會解前後方向） */if(sw<=0){R.fl.forEach(f=>{f.on=0;f.k=0;});return;}
  R.g.updateMatrixWorld(true);
  // 2026-11-27：以前腳離地 3.5 公分以內就鎖（腳還在往前擺就被釘住，身體一走遠又被拉開，大腿角速度一格跳 30～60 弧度/秒），而且鎖的高度寫死、跟實際貼地高度差 2.5 公分。
  //   現在：真的踩到地（離這個角色量到的最低腳高 1.2 公分以內）才鎖，鎖在當下的高度，只修正水平方向的滑動
  [R.legs[0],R.legs[1]].forEach((g,i)=>{const f=R.fl[i];g.ft.getWorldPosition(FL.w);R.fy=Math.min(R.fy??FL.w.y,FL.w.y);const lift=FL.w.y-R.fy;
    const tooFar=f.on&&Math.hypot(FL.w.x-f.W.x,FL.w.z-f.W.z)>.45;
    if(lift<(f.on?.02:.012)&&!tooFar){if(!f.on){f.on=1;f.W.copy(FL.w);}f.W.y=FL.w.y;f.k=Math.min(1,f.k+dt/.06);}
    else{f.on=0;f.k=Math.max(0,f.k-dt/.12);}
    if(f.k<=0)return;
    // 鎖住的位置換到大腿根部的座標，解平面兩節 IK（只動前後擺和膝蓋，左右不動）
    FL.l.copy(f.W);g.th.parent.updateMatrixWorld(true);FL.m.copy(g.th.parent.matrixWorld).invert();FL.l.applyMatrix4(FL.m).sub(g.th.position);
    const dy=FL.l.y,dz=FL.l.z,d=clamp(Math.hypot(dy,dz),.15,L1+L2-.002),t0=Math.atan2(-dz,-dy),
      kn=Math.PI-Math.acos(clamp((L1*L1+L2*L2-d*d)/(2*L1*L2),-1,1)),al=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),th=t0-al;
    if(!isFinite(th)||!isFinite(kn))return;
    {const kk=f.k*f.k*(3-2*f.k)*sw;g.th.rotation.x=lerp(g.th.rotation.x,th,kk);g.kn.rotation.x=lerp(g.kn.rotation.x,kn,kk);}
    g.ft.rotation.x=-(R.hips.rotation.x+g.th.rotation.x+g.kn.rotation.x);});}
export const legH=(t,k)=>L1*Math.cos(t)+L2*Math.cos(t+k);
// 姿勢：每個關節的目標角度，平滑靠近；站地時用腿角反推骨盆高度，腳踩地
// 真人跑步資料：CMU Graphics Lab Motion Capture Database（mocap.cs.cmu.edu，可自由使用；BVH 轉檔 B. Hahne）
// 20 段慢跑／跑步、21 個完整步伐平均成 32 點的一個週期，再只保留前 3–4 個諧波（去掉雜訊）（左大腿往前最大＝0）。角度單位弧度：大腿與垂直線（往前為正）、膝彎曲、上臂與垂直線（往前為正）、手肘彎曲、軀幹前傾
export const GAIT={"jog":{"thL":[0.5877,0.613,0.6074,0.5794,0.5422,0.5088,0.4864,0.4748,0.4664,0.4502,0.4165,0.3605,0.2834,0.1912,0.0917,-0.0076,-0.1008,-0.1834,-0.2508,-0.2983,-0.3213,-0.317,-0.2855,-0.2302,-0.1564,-0.0697,0.0261,0.1288,0.2361,0.3442,0.4454,0.5299],"thR":[-0.078,-0.1925,-0.2805,-0.3323,-0.3461,-0.326,-0.2787,-0.2097,-0.1219,-0.0164,0.1045,0.2348,0.3638,0.4784,0.5672,0.6239,0.6496,0.6514,0.639,0.6209,0.6018,0.5828,0.5627,0.5403,0.5154,0.4877,0.455,0.4128,0.3543,0.2736,0.1697,0.0482],"kL":[1.3933,1.211,0.9994,0.7913,0.6212,0.5154,0.4839,0.5182,0.595,0.6849,0.761,0.806,0.8138,0.7878,0.7366,0.6711,0.6027,0.5432,0.5052,0.5005,0.538,0.6204,0.7426,0.8923,1.0539,1.2119,1.354,1.4712,1.5557,1.5991,1.5911,1.5232],"kR":[0.6271,0.5623,0.5213,0.5217,0.5739,0.6787,0.8272,1.0038,1.19,1.3679,1.5217,1.6386,1.7077,1.721,1.6745,1.5704,1.4191,1.2381,1.0505,0.8791,0.7427,0.6518,0.6078,0.6046,0.6313,0.675,0.7228,0.763,0.7854,0.7824,0.7514,0.6959],"uaL":[-0.68,-0.7338,-0.7714,-0.791,-0.7942,-0.7844,-0.7638,-0.7323,-0.6877,-0.6283,-0.5553,-0.4742,-0.394,-0.3241,-0.271,-0.2363,-0.2168,-0.2069,-0.2017,-0.1995,-0.2015,-0.2107,-0.2291,-0.2561,-0.2887,-0.3236,-0.3591,-0.3964,-0.439,-0.4902,-0.5506,-0.6163],"uaR":[-0.1859,-0.1627,-0.1527,-0.1542,-0.1643,-0.1805,-0.2014,-0.2271,-0.2593,-0.2996,-0.3485,-0.4043,-0.4635,-0.5217,-0.5749,-0.6205,-0.6581,-0.6883,-0.7118,-0.7285,-0.7368,-0.7343,-0.7187,-0.6889,-0.6455,-0.5908,-0.5282,-0.4613,-0.3939,-0.3295,-0.2713,-0.2226],"eL":[1.8268,1.8365,1.8495,1.8641,1.8783,1.8903,1.899,1.9042,1.907,1.9094,1.914,1.9235,1.9395,1.9624,1.9908,2.0217,2.0512,2.0749,2.089,2.0911,2.0807,2.059,2.0285,1.9928,1.9555,1.9197,1.888,1.8618,1.842,1.8289,1.8222,1.8217],"eR":[1.9908,2.0273,2.0535,2.0644,2.0572,2.0317,1.9905,1.9386,1.8824,1.829,1.7842,1.7522,1.735,1.7321,1.7411,1.7583,1.7797,1.8016,1.8208,1.8354,1.8444,1.8476,1.8459,1.8408,1.8344,1.8295,1.8289,1.8353,1.8508,1.876,1.91,1.9498],"lean":[0.2357,0.2326,0.2266,0.2188,0.2108,0.2045,0.2018,0.204,0.2111,0.2222,0.2355,0.2485,0.2587,0.2644,0.2648,0.2603,0.252,0.2419,0.2317,0.223,0.2167,0.213,0.2115,0.2117,0.213,0.2151,0.2179,0.2214,0.2255,0.2298,0.2336,0.2358],"T":0.727,"sp":3.63},"run":{"thL":[0.6111,0.6633,0.6746,0.6513,0.6077,0.5602,0.5213,0.4943,0.4733,0.4468,0.4034,0.3369,0.2483,0.1445,0.0343,-0.0745,-0.1769,-0.2694,-0.3485,-0.4089,-0.444,-0.4484,-0.4201,-0.3622,-0.2816,-0.1857,-0.0801,0.0331,0.1538,0.2805,0.407,0.5219],"thR":[-0.1945,-0.3438,-0.4504,-0.4994,-0.4908,-0.437,-0.3557,-0.2612,-0.16,-0.0507,0.0705,0.2037,0.3416,0.4704,0.5749,0.6449,0.6793,0.6851,0.6734,0.654,0.632,0.6074,0.5788,0.5458,0.5111,0.4773,0.4439,0.404,0.3453,0.2554,0.1287,-0.0279],"kL":[1.4832,1.281,1.0492,0.8233,0.6382,0.5187,0.4737,0.4942,0.5583,0.638,0.708,0.7502,0.7568,0.7282,0.6711,0.5958,0.515,0.4432,0.3955,0.3855,0.4228,0.5103,0.6431,0.8101,0.9963,1.186,1.3648,1.5193,1.636,1.701,1.7012,1.6281],"kR":[0.4585,0.3653,0.3222,0.3536,0.4661,0.6467,0.8687,1.1012,1.3188,1.5063,1.6575,1.7704,1.8415,1.8637,1.8286,1.732,1.5787,1.3847,1.174,0.9725,0.8018,0.6746,0.5949,0.56,0.5631,0.5949,0.6428,0.6904,0.7189,0.7112,0.6587,0.5673],"uaL":[-0.6805,-0.7508,-0.7985,-0.8196,-0.8156,-0.7918,-0.7528,-0.7008,-0.635,-0.5545,-0.4608,-0.3602,-0.2629,-0.1794,-0.1171,-0.0778,-0.0577,-0.0504,-0.0505,-0.056,-0.0684,-0.0905,-0.1233,-0.1645,-0.2093,-0.2526,-0.293,-0.3334,-0.3803,-0.4398,-0.5137,-0.5974],"uaR":[-0.2008,-0.1635,-0.1438,-0.1438,-0.1619,-0.193,-0.2316,-0.2734,-0.3172,-0.3642,-0.4163,-0.4739,-0.5349,-0.5949,-0.6491,-0.6944,-0.7299,-0.7571,-0.7777,-0.7918,-0.7975,-0.7912,-0.7696,-0.7319,-0.6802,-0.6194,-0.555,-0.4908,-0.4284,-0.3674,-0.3077,-0.2508],"eL":[1.7915,1.8127,1.8346,1.8547,1.8711,1.8834,1.8921,1.8987,1.9054,1.915,1.9296,1.9511,1.9801,2.0158,2.056,2.0971,2.1346,2.1636,2.1798,2.18,2.1628,2.1289,2.081,2.0236,1.9622,1.9025,1.8498,1.808,1.7798,1.7657,1.7646,1.7743],"eR":[2.0307,2.0894,2.1295,2.1438,2.1288,2.0855,2.0194,1.9392,1.8554,1.7781,1.7155,1.6724,1.65,1.646,1.6561,1.6747,1.6966,1.7174,1.7343,1.7456,1.751,1.7508,1.7464,1.7396,1.7333,1.7309,1.7365,1.754,1.7861,1.8335,1.894,1.9624],"lean":[0.2489,0.2455,0.2404,0.2345,0.2288,0.2245,0.2229,0.2244,0.2291,0.2365,0.2453,0.2541,0.2615,0.2661,0.2673,0.2651,0.2601,0.253,0.2453,0.2379,0.2318,0.2275,0.2253,0.2252,0.2268,0.2298,0.2338,0.2384,0.2429,0.2468,0.2494,0.2502],"T":0.683,"sp":4.25}};
export const GUP=.55;      // 飛撲後畫面上的起身動作演多久（秒）
export const ARM_SW=1.4;   // 跑步擺臂幅度（1＝真人資料原本的幅度）
const _gm=new Map();export const gaitM=a=>{let m=_gm.get(a);if(m===undefined){m=a.reduce((x,y)=>x+y,0)/a.length;_gm.set(a,m);}return m;};   // 一條步伐曲線的平均值
export const TH_MID=.14;   // 大腿前後擺動的中心（弧度，慢跑、快跑差不多）：擺幅放大時繞著它放大
export function gaitS(a,ph){const n=a.length,x=((ph%1)+1)%1*n,i=Math.floor(x),t=x-i,p0=a[(i-1+n)%n],p1=a[i%n],p2=a[(i+1)%n],p3=a[(i+2)%n];   // 週期性 Catmull-Rom，曲線平滑
  return .5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);}
// 人體關節範圍（弧度）：手肘只能往前彎、膝蓋只能往後彎、肩膀往後最多約 55°、大腿往後最多約 40°
export const JLIM={eL:[-2.5,0],eR:[-2.5,0],kL:[0,2.5],kR:[0,2.5],aLx:[-3.15,.95],aRx:[-3.15,.95],tL:[-2.3,.7],tR:[-2.3,.7],aLz:[-1.3,.75],aRz:[-.75,1.3],sx:[-.45,1.1]};
// 手伸向球（只影響畫面）：把目標點換到脊椎座標，反推肩膀兩個角度和手肘彎曲，寫進姿勢目標 T；k＝混合比例（0 不動、1 完全對準）
// i＝第幾隻手（R.arms 的順序）；目標是掌心要到的世界座標。手臂不夠長時伸直指向目標。straight＝手肘不彎，只轉肩膀對準方向。
let _rv=null,_rm=null;
function armReach(R,i,T,wx,wy,wz,k,straight){if(!(k>0))return;if(!_rv){_rv=new TH.Vector3();_rm=new TH.Matrix4();}
  const A=R.arms[i],sp=A.sh.parent;sp.updateWorldMatrix(true,false);_rm.copy(sp.matrixWorld).invert();_rv.set(wx,wy,wz).applyMatrix4(_rm).sub(A.sh.position);
  const UA=.3,FA=.36;let D=_rv.length();if(D<1e-3)return;const dx=_rv.x/D,dy=_rv.y/D,dz=_rv.z/D;D=clamp(D,.15,UA+FA-.004);
  const e=-(Math.PI-Math.acos(clamp((UA*UA+FA*FA-D*D)/(2*UA*FA),-1,1))),al=Math.acos(clamp((UA*UA+D*D-FA*FA)/(2*UA*D),-1,1));
  let x=Math.atan2(-dz,-dy)+(straight?0:al);if(x>1.2)x-=2*Math.PI;const z=Math.asin(clamp(dx,-1,1));
  const kx=i?'aRx':'aLx',kz=i?'aRz':'aLz',ke=i?'eR':'eL';T[kx]=lerp(T[kx],x,k);T[kz]=lerp(T[kz]??0,z,k);if(!straight)T[ke]=lerp(T[ke],e,k);}
// 擊球點：球的位置＋這個角色在調整面板設定的位移（上、前、側）；面板選到這個角色時記下位置給標記用
const _hp=[0,0,0];
function hitPoint(p,act,b,up,fwd){const o=hitOff(p.name,act),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
  _hp[0]=b.x+fx*(fwd+o[1])+fz*o[2];_hp[1]=b.y+up+o[0];_hp[2]=b.z+fz*(fwd+o[1])-fx*o[2];
  if(TUNE.mark===p.name){TUNE.mp=[_hp[0],_hp[1],_hp[2]];TUNE.mt=WORLD.time;}return _hp;}
// ---- 扣球揮臂（2026-12-02 重做）----
// 使用者：「目前扣球動作不夠舒展，手直上直下，但肩膀這個關節是可以往外的，這裏要根據關節去看看他的 xyz 軸要怎麼轉」。
// 以前肩膀只有兩個軸（前後抬 aRx、側抬 aRz），沒有上臂自己的扭轉，手肘只能在前後的平面裡彎，所以拉弓只能把手直直舉到頭頂、再直直揮下來。
// 現在擊球手在扣球期間改用「方向」來擺：每個階段記三樣——上臂指向哪裡 u、手肘的鉸鏈軸 h（決定上臂往內還是往外扭）、手肘彎幾度 b。
//   座標是脊椎自己的：+x＝擊球手那一側、+y＝上、+z＝前。階段之間用平滑曲線接起來，肩膀三個軸一起轉（不是一個一個角度去加）。
//   0 拉弓：上臂往外張開、手肘在肩膀後上方、前臂往上（手在耳朵後面）——肩膀「外展＋水平外展＋外旋」
//   1 手肘領先：轉腰把手肘帶到前上方，前臂還留在後面（外旋最大）
//   2 擊球：手臂往上伸直、稍微在肩膀前面（上臂往內轉，掌心朝前）
//   3 收手前半：手臂揮到身體正前方，手腕下壓
//   4 收手後半：手落到肚子前面偏對側，手肘在上、前臂垂下（上臂內旋）
const SPK=[[[.85,.35,-.40],[.02,-.77,-.63],1.32],[[.60,.60,.50],[.77,-.60,-.21],1.69],[[.20,.82,.54],[0,.5,-.87],.14],[[.05,-.2,.98],[-.95,.32,-.02],.7],[[-.15,-.80,.58],[-.33,.59,.73],.47]];
const _crs=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
let _sk=null;
export function spikeArm(A,ph,w,e0){if(!_sk)_sk={u:new TH.Vector3(),h:new TH.Vector3(),z:new TH.Vector3(),m:new TH.Matrix4(),q:new TH.Quaternion()};
  const n=SPK.length,x=clamp(ph,0,n-1),i=Math.min(n-2,Math.floor(x)),t=x-i,g=(k,j,c)=>{const K=SPK[clamp(k,0,n-1)][j];return c===undefined?K:K[c];},cr=(j,c)=>_crs(g(i-1,j,c),g(i,j,c),g(i+1,j,c),g(i+2,j,c),t);
  const u=_sk.u.set(cr(0,0),cr(0,1),cr(0,2)).normalize(),h=_sk.h.set(cr(1,0),cr(1,1),cr(1,2));h.addScaledVector(u,-h.dot(u)).normalize();const b=clamp(cr(2),.05,2.4);
  // 肩膀的座標軸：本來往下的那一軸（−y）對準上臂，x 軸＝手肘的鉸鏈軸
  u.negate();_sk.z.crossVectors(h,u);_sk.m.makeBasis(h,u,_sk.z);_sk.q.setFromRotationMatrix(_sk.m);
  A.sh.quaternion.slerp(_sk.q,w);A.el.rotation.x=lerp(e0,-b,w);}
export function poseRig(p,R,dt){
  const a=PRES.ALPHA,[aL,aR]=R.arms,[gL,gR]=R.legs;
  R.g.position.set(lerp(p.ox,p.x,a),lerp(p.oy,p.y,a),lerp(p.oz,p.z,a));R.g.rotation.y=angLerp(p.oyaw??p.yaw,p.yaw,a);
  const air=p.y>0,sp=Math.hypot(p.vx,p.vz),run=sp>.12&&!air&&p.dive<=0&&p.stun<=0&&p.rec<=0;const strideL=clamp(1.15+.38*sp,1.3,3.8),gu=clamp((sp-3.2)/1.0,0,1),gS=lerp(1.92,2.18,gu),fN=Math.max(sp,.8)/strideL,gkT=clamp(sp/(gS*fN),.9,1.25),phrT=2*Math.PI*(sp>.8?sp/(gS*gkT):fN);R.gk=lerp(R.gk??gkT,gkT,1-Math.exp(-dt*6));   /* 2026-11-27 量測（tests/node/run-probe.mjs）：真人曲線在我們的腿長下，支撐腳每個週期只往後走 1.9～2.2 公尺，以前步頻照 strideL 算、速度一快腳就在地上被拖著走。現在大腿擺幅放大 gk（最多 1.25 倍），不夠的再加快步頻 */R.phr=lerp(R.phr??phrT,phrT,1-Math.exp(-dt*6));
  // 移動方向和臉的方向不一樣時（電腦球員面對球網側移、倒退；玩家接球時看著球移動）：以前照樣播往前跑，腳在地上橫著滑、倒著滑（量到每公尺滑 65～94 公分）。
  //   現在：往後半邊移動＝步伐倒著播（倒退跑）；腿擺動的平面轉向移動方向（最多 70 度）
  {const cy=Math.cos(p.yaw),sy=Math.sin(p.yaw),cf=p.vx*sy+p.vz*cy,cs=p.vx*cy-p.vz*sy;let ga=0;if(sp>.3&&run){const be=Math.atan2(cs,cf),ab=Math.abs(be);if(R.gb?ab<1.3:ab>1.9)R.gb=!R.gb;ga=clamp(R.gb?angLerp(Math.PI,be,1)-Math.PI:be,-1.22,1.22);}else if(sp<=.3)R.gb=false;
    const kq=1-Math.exp(-dt*10);R.ga=lerp(R.ga||0,ga,kq);R.gd=lerp(R.gd??1,R.gb?-1:1,kq);}
  R.ph=(R.ph||0)+dt*R.phr*R.gd;
  R.rwv=lerp(R.rwv??0,run?clamp((sp-.12)/.9,0,1):0,1-Math.exp(-dt*9));const runW=R.rwv,rw=runW*runW*(3-2*runW);   // 起步、停下時從站姿平順混到跑步姿勢
  const T={pt:0,hy:HIPY,sx:.22,sy:0,tL:-.38,tR:-.38,kL:.75,kR:.75,aLx:-.55,aLz:-.14,aRx:-.55,aRz:.14,eL:-1.15,eR:-1.15,sp:.09};   // sp＝兩腿往外張開（每條腿，弧度）：半蹲、接球時兩腳開立（2026-12-04 獨立複查：蹲下時兩腳、兩膝併攏）
  // 待機／備戰（2026-12-04 使用者：「為什麼人物站著的時候手一定要做那個跑步的姿勢…應該要有待機動作跟戰鬥動作，開始跑的時候手才舉起來」）
  //   以前站著不動用的是上面那組預設值：手肘彎 1.15、前臂舉在身前，其實是跑步擺臂的中間姿勢。
  //   備戰（比賽進行中、對方要發球時）：微蹲、手放鬆垂在大腿前方、手肘微彎；待機（死球、自己這隊發球、比賽結束）：站直、手垂在身體兩側。兩種都有一點呼吸起伏。
  //   跑步的姿勢在下面另外算，照速度混進來，所以開始移動手才舉起來。
  {const sv=WORLD.server,idle=WORLD.state!=='play'&&!(WORLD.state==='serve'&&sv&&sv.team!==p.team),ph=WORLD.time*1.7+(R.g.id%7)*.9,br=Math.sin(ph);
    R.idw=lerp(R.idw??(idle?1:0),idle?1:0,1-Math.exp(-dt*3));const k=R.idw;
    T.pt=lerp(.1,0,k);T.sx=lerp(.2,.04,k)+.012*br;T.tL=T.tR=lerp(-.62,-.06,k);T.kL=T.kR=lerp(1.0,.13,k);T.sp=lerp(.16,.06,k);   /* 備戰蹲深一點、兩腳更開（2026-12-04 獨立複查：蹲太淺、正面跟待機分不出來） */
    T.aLx=T.aRx=lerp(-.5,.03,k)-.015*br;T.aLz=lerp(-.2,-.08,k);T.aRz=-T.aLz;T.eL=T.eR=lerp(-.6,-.3,k)-.02*br;T.sy=.02*k*Math.sin(ph*.37);}
  if(WORLD.state==='menu'){T.sx=.03;T.tL=T.tR=-.05;T.kL=T.kR=.1;T.aLx=T.aRx=.03;T.aLz=-.07;T.aRz=.07;T.eL=T.eR=-.34;T.sp=.05;}   /* 預覽的站姿：手臂靠近身體、手肘微彎（以前打直張開，像假人） */
  // 得分慶祝（不跳）：贏的一方握拳、雙手舉高、拍手、雙拳收在胸前；輸的一方雙手插腰或手撐膝蓋。每個人錯開一點時間開始
  let clapT=-1;if(R.bnc&&WORLD.state!=='point')R.bnc=0;
  const intro=p.introT>0;   // 王牌登場演出（ui/entrance.js）：照贏球握拳的動作擺，稱號砸下來的時候舉拳
  if((WORLD.state==='point'||intro)&&!air){const i=WORLD.players.indexOf(p),t=intro?Math.max(0,p.introT-1.45):Math.max(0,WORLD.stT-.12-(i%4)*.09),win=intro||p.team===window.ptWin,pump=.5+.5*Math.sin(t*6.2-1.57),v=intro?0:i%4;
    T.tL=T.tR=-.08;T.kL=T.kR=.16;T.sx=.06;T.sy=0;T.aLx=T.aRx=.05;T.aLz=-.12;T.aRz=.12;T.eL=T.eR=-.3;
    // 2026-12-02 獨立複查：「慶祝是舉起來就凍結，將近 1.5 秒不動」→ 贏的一方跟著節奏小跳（膝蓋一彎一蹬、身體離地幾公分），手的擺幅加大
    const bt=t*8.4,hop=win&&t>0?Math.max(0,Math.sin(bt)):0,dip=win&&t>0?Math.max(0,-Math.sin(bt)):0;R.bnc=.06*hop;
    if(t>0){if(win){if(v===0){T.aRx=lerp(-2.95,-1.3,pump);T.aRz=.3;T.eR=lerp(-.5,-2.2,pump);T.aLx=-.35;T.eL=-1.3;T.sx=.16-.1*hop;T.tL=T.tR=-.3;T.kL=T.kR=.38;T.sy=-.12;}
        else if(v===1){const wv=.22*Math.sin(t*7);T.aLx=T.aRx=-2.7;T.aLz=-.42-wv;T.aRz=.42-wv;T.eL=T.eR=-.22-.3*dip;T.sx=-.1;T.sy=.14*Math.sin(t*3.5);}
        else if(v===2){T.aLx=T.aRx=-1.05;T.aLz=.25;T.aRz=-.25;T.eL=T.eR=-1.3;T.sx=.1;clapT=t;}   /* 拍手：這裡只擺大概的姿勢，兩隻手合在哪裡由 gesture.js 的 clapIK 照模型的肩寬、臂長算（以前只擺肩膀角度，兩手交叉、蓋住臉） */
        else{T.aLx=T.aRx=lerp(-1.05,-.6,pump);T.aLz=.12;T.aRz=-.12;T.eL=T.eR=-2.15;T.sx=.24;T.tL=T.tR=-.42;T.kL=T.kR=.55;}}
      if(win){T.kL+=.5*dip;T.kR+=.5*dip;T.tL-=.25*dip;T.tR-=.25*dip;}
      else if(i%2){T.pt=.22;T.sx=.6;T.tL=T.tR=-.48;T.kL=T.kR=.6;T.aLx=T.aRx=-.62;T.eL=T.eR=-.12;T.aLz=.08;T.aRz=-.08;}
      else{T.aLx=T.aRx=.12;T.aLz=-.72;T.aRz=.72;T.eL=T.eR=-1.75;T.sx=.04;}}}
  // 跑步（運動員跑法）：骨盆微前傾，手肘約 90 度彎、和腳反向前後擺，往前擺時彎更多、手到胸前，往後擺時手到臀部
  // 跑步：上身挺直（整體只前傾約 3–6 度），支撐腳伸直推地，膝蓋在腳往前擺的時候彎最多（真人跑步的時序）
  // 跑步：全部用平滑曲線（不對稱的擺幅、只往一邊彎的膝蓋都用平滑函數，沒有尖角，關節速度不會突然改變）；速度變化時擺幅慢慢跟上
  // 跑步：直接用真人步伐曲線（慢跑、跑步兩組依速度混合，比資料更快時稍微外插）。上臂大多在身體後方擺動、手肘彎 100–125°、支撐腳膝蓋保持微彎
  if(run||rw>.02){const T0={...T},u=gu,ph=R.ph/(2*Math.PI)+.25,gk=R.gk||1,gq=(k,q)=>{const v=lerp(gaitS(GAIT.jog[k],q),gaitS(GAIT.run[k],q),u);return k==='thL'||k==='thR'?TH_MID+(v-TH_MID)*gk:v;},g=k=>gq(k,ph);
    const lean=g('lean')*.55;T.pt=lean*.45;T.sx=lean*.55;const tor=T.pt+T.sx;
    T.tL=-g('thL')-T.pt;T.tR=-g('thR')-T.pt;T.kL=g('kL');T.kR=g('kR');
    // 擺臂放大（2026-12-02 獨立複查：「前臂一直彎著放在身體前方，手從來沒有擺到身體後面，像端著東西小跑」）：上臂繞著自己的平均位置放大 1.4 倍；往後擺的時候手肘打開一點（手到臀部旁邊），往前擺的時候彎多一點
    {const arm=(ka,ke)=>{const m=lerp(gaitM(GAIT.jog[ka]),gaitM(GAIT.run[ka]),u),v=g(ka),f=clamp((v-m)/.3,-1,1);return[-(m+(v-m)*ARM_SW)-tor,-g(ke)*(.9+.14*f)];};
      [T.aLx,T.eL]=arm('uaL','eL');[T.aRx,T.eR]=arm('uaR','eR');}T.aLz=-.1;T.aRz=.1;
    const sw=Math.sin(R.ph);T.sy=.15*sw;R.bnc=0;
    // 骨盆高度（有騰空期）：以前＝兩條腿比較長的那條，等於永遠有一隻腳貼地，換腳時高度有尖角（上下速度一格跳 2～4 公尺/秒），
    //   而且該離地的腳被壓在地上拖。現在：支撐期（每條腿自己的相位 .27～.47，量出來這段腳相對地面幾乎不動）骨盆高度＝那條腿的長度，中間的騰空期用平滑曲線接過去再加一點拋物線
    {const len=(L,q)=>legH(-gq(L?'thL':'thR',q),gq(L?'kL':'kR',q)),q=((ph%1)+1)%1,q2=q<.27?q+1:q,L=q2<.77,a=L?.27:.77,b=a+.2,e=.004;
      if(q2<=b)R.hipG=len(L,q2);else{const x=(q2-b)/.3,p0=len(L,b),p1=len(!L,b+.3),m0=(len(L,b+e)-len(L,b-e))/(2*e)*.3,m1=(len(!L,b+.3+e)-len(!L,b+.3-e))/(2*e)*.3,x2=x*x,x3=x2*x,tf=.3*2*Math.PI/Math.max(R.phr||6,3);
        R.hipG=(2*x3-3*x2+1)*p0+(x3-2*x2+x)*m0+(-2*x3+3*x2)*p1+(x3-x2)*m1+Math.min(.05,9.8*tf*tf/8)*4*x*(1-x);}}
    for(const k in T)if(T0[k]!==undefined)T[k]=lerp(T0[k],T[k],rw);R.hipW=rw;}else{R.bnc=0;R.hipW=0;}
  // 起身（2026-12-04 獨立複查：飛撲後起身整個人浮在空中、0.2 秒就站直）：球賽裡起身只有 0.15 秒，動畫來不及。畫面上自己多演一段 GUP 秒：
  //   前四成收腿、手撐地跪起來，後六成從蹲姿站起；這段時間人已經可以移動（腳會滑一小段），要碰球、起跳就馬上讓出來
  if(p.dive>0)R.gup=GUP;else if(R.gup>0)R.gup-=dt;
  const pose=p.stun>0?'stun':p.dive>0?'dive':p.rec>0?'getup':R.gup>0&&!air&&!(p.swing>0)&&!(p.loadT>0)?'getup':p.swing>0?p.pose:'';
  let spk=-1,palmK=0,snapK=0;   // spk＝扣球揮臂的階段（見 SPK；<0＝沒有在扣球）
  if(!air)R.sps=R.spd=0;else if(pose==='spike')R.spd=1;   // spd＝這一跳已經揮過了：收手做完之後不要又回到拉弓（2026-12-02 獨立複查：收手後在空中又把手舉出去）
  const blk=air&&Math.abs(p.x)<1.4&&WORLD.state==='play'&&WORLD.ball&&WORLD.ball.lastTeam!==p.team&&Math.sign(WORLD.ball.x)!==sd(p.team);
  const hitter=air&&!blk&&WORLD.ball&&((WORLD.state==='play'&&(p.human||(WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter===p)))||(WORLD.state==='serve'&&WORLD.server===p));
  // 接球姿勢：雙腳開、蹲低、手臂伸直在身前
  // 接球姿勢（前臂墊球）：骨盆前傾、背打直往前約 30 度、膝蓋在腳尖上方；雙臂伸直往前下方約 40 度，兩手靠攏成平台
  // 快要接球了但人還在跑（電腦球員喊了球、球快落到身上）：先把重心壓低、雙手伸到身前，不要直挺挺跑到球下面才突然彎腰（2026-12-02 獨立複查：「邊跑邊接球腿是直的，只有上身前折，像鞠躬」）
  let crouch=0;
  if(!air&&!pose&&!p.ready&&!p.human&&WORLD.state==='play'&&WORLD.ball){const b=WORLD.ball;if(b.call&&b.call[p.team]===p&&b.lastTeam!==p.team&&b.vy<0){const d=Math.hypot(b.x-p.x,b.z-p.z,b.y-1),u=clamp((2.6-d)/1.2,0,1)*clamp((2.6-b.y)/.7,0,1),k=u*u*(3-2*u);
    if(k>0){crouch=k;T.pt=lerp(T.pt,.3,k);T.sx=lerp(T.sx,.2,k);T.tL-=.42*k;T.tR-=.42*k;T.kL+=.6*k;T.kR+=.6*k;T.aLx=lerp(T.aLx,-1.25,k);T.aRx=lerp(T.aRx,-1.25,k);T.aLz=lerp(T.aLz,.2,k);T.aRz=lerp(T.aRz,-.2,k);T.eL=lerp(T.eL,-.1,k);T.eR=lerp(T.eR,-.1,k);T.sy*=1-k;}}}
  // 跑步的骨盆高度是照「正常跑步的腿」算的；腿改成蹲低的姿勢（接球、起跳前蹲、落地）時要照實際的腿長放骨盆，不然骨盆還留在跑步的高度，腳為了踩到地板被拉成直的
  {const lo=pose||p.ready||p.loadT>0||p.landT>0?1:crouch;R.hcr=lerp(R.hcr||0,lo,1-Math.exp(-dt*18));R.hipW*=1-R.hcr;}
  if(p.ready&&!air&&!pose){T.pt=.35;T.tL=T.tR=-1.05-T.pt;T.kL=T.kR=1.45;T.sx=.18;T.aLx=T.aRx=-1.2;T.aLz=.24;T.aRz=-.24;T.eL=T.eR=-.04;T.sp=.2;}
  // 起跳前蹲：膝蓋深彎、雙臂往後擺
  if(p.loadT>0&&!air){const k=1-p.loadT/.12;T.tL=T.tR=-1.05;T.kL=T.kR=1.7;T.sx=.55;T.aLx=T.aRx=.9+.3*k;T.eL=T.eR=-.15;}
  // 落地緩衝
  if(p.landT>0&&!air&&!pose){T.pt=.1;T.tL=T.tR=-.95;T.kL=T.kR=1.3;T.sx=.26;T.aLx=T.aRx=-.5;T.aLz=-.22;T.aRz=.22;T.eL=T.eR=-.75;T.sp=.16;}   /* 落地：屈膝、兩腳開立、手臂微張在身體兩側前方保持平衡（以前上身前傾 0.4、低頭駝背、兩腳併攏） */
  const landLeg=p.landT>0&&!air&&!!pose&&pose!=='dive';   // 收手動作還沒做完就落地（扣球、跳發）：腿照樣要蹲下緩衝，以前雙腿打直踮腳站著
  // 空中：上升時雙臂往上擺、下降時腿收
  // 下降：手臂放下、微張在身體兩側保持平衡（不再平舉在身前），腿伸向地面準備落地
  if(air){const up=p.vy>1;T.tL=up?-.5:-.4;T.kL=up?.5:.6;T.tR=up?-.2:-.18;T.kR=up?.3:.38;T.aLx=T.aRx=up?-2.4:.15;T.eL=T.eR=up?-.3:-.28;T.sx=.05;if(!up){const nr=clamp(1-p.y/.45,0,1);T.aLz=-.42;T.aRz=.42;T.aLx=T.aRx=lerp(-.3,-.6,nr);T.eL=T.eR=lerp(-.55,-.95,nr);T.sp=.1;   /* 下降：手臂微張、手肘彎著在身體前側保持平衡，越接近地面越收（以前兩臂直直垂著貼身，像站著往下掉） */T.tL=lerp(-.22,-.6,nr);T.kL=lerp(.4,.95,nr);T.tR=lerp(-.12,-.42,nr);T.kR=lerp(.3,.75,nr);T.sx=lerp(.05,.2,nr);}}   /* 下降：手臂在身體兩側微張（以前往前伸 30 度、掌心朝上，像在討東西），兩腿微彎準備落地 */
  if(p.charging&&air&&pose!=='spike'){const c=p.power;T.aLx=-2.5;T.aLz=-.12;T.eL=-.15;T.aRx=-2.6-.4*c;T.aRz=.4;T.eR=-1.5-.5*c;T.sx=-.35-.2*c;T.sy=.45+.2*c;T.tL=.22;T.kL=1.5;T.tR=.05;T.kR=1.3;spk=0;}   /* 玩家蓄力：擊球手用同一個拉弓（spikeArm 階段 0），蓄越滿胸口開越大 */
  // 扣球起跳（真人的順序）：離地瞬間雙臂由後往前上甩 → 空中拉弓（非擊球手指向球、擊球手肘往後拉）→ 球靠近時手臂往上伸直去打
  // 以前上升時雙臂一直留在身後，快攻來不及拉弓就直接跳到收手姿勢，看起來手沒有舉過頭
  else if(hitter&&pose!=='spike'&&!R.spd){if(p.vy>3.2&&p.y<.22){T.aLx=T.aRx=-1.5;T.eL=T.eR=-.4;T.sx=.18;T.tL=T.tR=-.4;T.kL=T.kR=.4;}
    else{T.aRx=-2.85;T.aRz=.38;T.eR=-1.75;   /* 擊球手實際的姿勢由 spikeArm 接手（下面的 spk）；這三個角度只在交接的那零點一秒用到 */
      // 還有多久碰到球：照球路預測（跟碰球貼合用同一個預測）。揮臂從碰球前 0.2 秒開始；預測不到（球不是朝這裡來）就看距離
      let s=0;if((WORLD.state==='play'||WORLD.state==='serve')&&WORLD.ball){const b=WORLD.ball,pr=predictRel(p,WORLD.state==='serve'?'serve':'spike'),d=Math.hypot(b.x-p.x,b.z-p.z,b.y-(p.y+2.25));
        s=pr?clamp(1-pr.tau/.2,0,1):clamp((1.05-d)/.55,0,1);hitPoint(p,'spike',b,-.02,-.07);}
      s=R.sps=Math.max(R.sps||0,s);const e=s*s*(3-2*s);spk=1.6*s;palmK=1;   /* 預測的「最近那一刻」比模擬真的擊球早兩三格：碰球前只揮到手肘還沒打直（1.6），最後那一下留給真的碰到球的那一格，不會伸直了舉著等 */
      
      // 拉弓：胸口打開（上身往擊球手那側轉、往後仰成反弓），另一隻手指向球，兩腳往後勾；揮臂：轉腰收腹、另一隻手往下拉到胸前、腳往前收
      T.aLx=-2.0;T.aLz=-.2;T.eL=-.15;   /* 另一隻手指向前上方（球來的方向） */
      T.aLx=lerp(T.aLx,-1.05,e);T.aLz=lerp(T.aLz,.12,e);T.eL=lerp(T.eL,-1.35,e);T.sx=lerp(-.4,0,e);T.sy=lerp(.7,.05,e);
      T.tL=lerp(.22,-.05,e);T.kL=lerp(1.5,1.0,e);T.tR=lerp(.05,-.02,e);T.kR=lerp(1.3,1.05,e);}}
  if(pose==='block'||(blk&&pose!=='spike')){T.aLx=T.aRx=-3.02;T.aLz=-.1;T.aRz=.1;T.eL=T.eR=-.06;T.sx=.06;T.sy=0;T.tL=T.tR=-.12;T.kL=T.kR=.3;}
  // 扣球收手：擊球後手臂由前上方一路揮到身體對側下方，上身跟著往前捲、轉（不是定在一個姿勢）
  else if(pose==='spike'){const k=clamp(1-p.swing/.35,0,1);const kq=clamp(k*1.15,0,1),k2=kq*(1.6-.6*kq);T.aRx=lerp(-2.3,.45,k2);T.aRz=lerp(.05,-.55,k2);T.eR=lerp(-.05,-.35,k2);T.aLx=.12;T.aLz=.38;T.eL=-2.25;T.sx=lerp(.1,.5,k2);T.sy=lerp(-.05,-.5,k2);spk=2+2*k2;palmK=1;snapK=clamp(k*4,0,1);T.aLx=lerp(-1.05,.4,k2);T.aLz=lerp(.12,-.2,k2);T.eL=lerp(-1.35,-.45,k2);   /* 另一隻手順勢往下、往後擺過髖部（以前彎著手肘停在身前，前臂平伸、掌心朝上，像伸手要東西） */T.tL=lerp(-.05,-.5,k2);T.kL=lerp(1.0,.6,k2);T.tR=lerp(-.02,-.35,k2);T.kR=lerp(1.05,.8,k2);}   /* 2026-12-02：擊球手一路揮到身體對側的腰旁邊（以前停在身前平舉），另一隻手收到胸口（以前也往前伸，兩手平行像殭屍） */
  else if(pose==='bump'||pose==='dig'){const f=p.swing>.18;T.pt=.3;T.tL=T.tR=(f?-1.1:-.8)-T.pt;T.kL=T.kR=f?1.55:1.15;T.sx=.25;T.aLx=T.aRx=(f?-1.1:-.95)-.55;T.sp=.2;   /* 墊完之後手臂順勢放低（以前反而抬到水平以上、平舉著定格） */T.aLz=.24;T.aRz=-.24;T.eL=T.eR=-.03;
    if(air){T.pt=.12;T.sx=.32;T.tL=-.5;T.kL=1.0;T.tR=-.28;T.kR=.8;T.aLx=T.aRx=-1.5;}}   /* 人在空中接球：腿自然垂著微彎（以前照地上的蹲姿，兩條大腿往前抬，像坐在空中） */
  if(pose==='spike'&&air){const k=clamp(1-p.swing/.35,0,1),m=clamp((k-.45)/.4,0,1);if(m>0){const nr=clamp(1-p.y/.45,0,1);   /* 扣球揮完的後半：手臂接到下落的姿勢（微張、手肘彎著在身體前側），腿慢慢彎（以前手貼身側、腿伸直，像棍子往下掉 0.3 秒） */
      T.aLx=lerp(T.aLx,-.45,m);T.aRx=lerp(T.aRx,-.45,m);T.aLz=lerp(T.aLz,-.42,m);T.aRz=lerp(T.aRz,.42,m);T.eL=lerp(T.eL,-.8,m);T.eR=lerp(T.eR,-.8,m);T.sx=lerp(T.sx,.1,m);T.sy=lerp(T.sy,0,m);
      T.tL=lerp(T.tL,lerp(-.3,-.6,nr),m);T.kL=lerp(T.kL,lerp(.5,.95,nr),m);T.tR=lerp(T.tR,lerp(-.18,-.42,nr),m);T.kR=lerp(T.kR,lerp(.38,.75,nr),m);if(m>.3)spk=-1;}}
  if(pose==='over'&&!blk){const k=clamp(1-p.swing/.35,0,1),e=clamp(k/.35,0,1),d=clamp((k-.55)/.45,0,1);   /* 托球：碰球後手臂往上送出去、膝蓋蹬直，再放下（以前兩手舉成球門柱、腿伸直，定格到結束） */
    T.aLx=T.aRx=lerp(lerp(-2.05,-2.7,e),-1.3,d);T.aLz=lerp(-.48,-.2,e);T.aRz=-T.aLz;T.eL=T.eR=lerp(lerp(-.95,-.2,e),-.8,d);T.sx=lerp(-.08,-.02,e);T.kL=T.kR=lerp(.6,.15,e);T.tL=T.tR=lerp(-.3,-.08,e);T.sp=.12;}
  // 發球動作（aL＝拋球手，aR＝擊球手；拋球手那側的腳在前）
  if(WORLD.state==='serve'&&WORLD.server===p&&!air){const jt=WORLD.ball.toss&&jumpSrv(WORLD.ball.tossKind);
    if(!WORLD.ball.toss){const b=Math.sin(WORLD.time*2.2)*.03;T.aLx=-1.05+b;T.aLz=.32;T.eL=-.75;T.aRx=-.25;T.aRz=-.05;T.eR=-.55;T.tL=-.32;T.kL=.38;T.tR=.14;T.kR=.12;T.sx=.14;T.sy=-.08;}
    else if(jt){const up=WORLD.ball.vy>2.4;if(up){if(rw<.5){T.aLx=T.aRx=-1.35;T.eL=T.eR=-.5;T.sx=.1;}}else{T.aLx=T.aRx=.9;T.eL=T.eR=-.15;T.sx=.4;}}   // 跳發助跑：拋完球雙手留在胸前上方，一開始跑就照跑步擺臂（以前高舉過頭跑步）
    else{const ta=WORLD.time-(p.tossAt||WORLD.time),k=clamp(ta/.28,0,1),c=clamp((ta-.15)/.35,0,1);
      T.aLx=lerp(-1.05,-2.45,k);T.aLz=lerp(.32,.08,k);T.eL=lerp(-.75,-.12,k);   /* 拋球手舉到額頭前上方就好（以前打直舉到頭頂，跟擊球手一起舉著像投降） */
      // 擊球手往後拉成拉弓（上臂抬到肩膀後上方、手肘深彎、手在頭後），拋球手拋完後慢慢放低指向球，不再兩手一起直舉停住
      const d=clamp((ta-.3)/.3,0,1);T.aLx=lerp(T.aLx,-1.45,d);T.eL=lerp(T.eL,-.75,d);   /* 拋完就放下來到胸前、指著球 */
      T.aRx=lerp(-.4,-2.0,c);T.aRz=lerp(0,.95,c);T.eR=lerp(-.6,-2.0,c);T.sy=lerp(-.08,.42,c);T.sx=lerp(.12,-.18,c);
      T.tL=-.3;T.kL=.32;T.tR=lerp(.14,.02,c);T.kR=lerp(.12,.38,c);}}
  // 站發擊球與收手：擊球手由頭頂往前下揮，拋球手收到胸前，後腳往前踏
  if(pose==='serve'&&!air){const k=1-p.swing/.5;
    if(k<.18){T.aRx=-2.9;T.aRz=.28;T.eR=-.08;T.aLx=-1.4;T.eL=-1.1;T.sx=.05;T.sy=.1;}
    else{const f=clamp((k-.18)/.5,0,1);T.aRx=lerp(-2.6,-.7,f);T.aRz=lerp(.1,-.35,f);T.eR=lerp(-.1,-.35,f);T.aLx=lerp(-1.0,-.15,f);T.eL=lerp(-1.15,-1.6,f);T.sx=lerp(.15,.38,f);T.sy=lerp(.05,-.3,f);T.tR=lerp(.05,-.45,f);T.kR=lerp(.3,.55,f);T.tL=.1;T.kL=.2;}}
  // 托球前：被指定舉球的人在球落到頭上之前先把雙手舉到額頭前上方，球靠近時雙手對準球（以前碰到球之後手才舉起來）
  if(!pose&&WORLD.state==='play'&&WORLD.ball&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team){const b=WORLD.ball,d=Math.hypot(b.x-p.x,b.z-p.z,b.y-(p.y+2.0)),u=clamp((1.6-d)/.8,0,1),k=u*u*(3-2*u);
    if(k>0){T.aLx=lerp(T.aLx,-2.05,k);T.aRx=lerp(T.aRx,-2.05,k);T.aLz=lerp(T.aLz??0,-.48,k);T.aRz=lerp(T.aRz??0,.48,k);T.eL=lerp(T.eL,-.95,k);T.eR=lerp(T.eR,-.95,k);
      const u2=clamp((.9-d)/.45,0,1),k2=u2*u2*(3-2*u2),h=hitPoint(p,'over',b,-.08,-.03),sx=Math.cos(p.yaw)*.09,sz=-Math.sin(p.yaw)*.09;
      armReach(R,0,T,h[0]-sx,h[1],h[2]-sz,k2);armReach(R,1,T,h[0]+sx,h[1],h[2]+sz,k2);}}
  // 手去碰球：接球姿勢或墊球時，球靠近就把雙臂平台對準球（簡化的手臂 IK），接觸那一刻手真的在球的位置
  if((p.ready||pose==='bump'||pose==='dig')&&!air&&WORLD.ball&&WORLD.state==='play'){const bx=WORLD.ball.x-p.x,bz=WORLD.ball.z-p.z,fd=Math.sin(p.yaw)*bx+Math.cos(p.yaw)*bz,dist=Math.hypot(bx,bz,WORLD.ball.y-1);
    if(fd>.1&&dist<1.8&&WORLD.ball.y<1.7){const sy=1.1,dy=WORLD.ball.y-sy,k=clamp((1.8-dist)/1.0,0,1),world=-Math.atan2(fd,-dy),tor=T.pt+T.sx;
      const want=clamp(world-tor,-2.4,-.4);T.aLx=T.aRx=lerp(T.aLx,want,k);T.eL=T.eR=lerp(T.eL,-.02,k);
      {const u2=clamp((.95-dist)/.5,0,1),k2=u2*u2*(3-2*u2),h=hitPoint(p,'bump',WORLD.ball,-.1,0);armReach(R,0,T,h[0],h[1],h[2],k2,true);armReach(R,1,T,h[0],h[1],h[2],k2,true);}}}   // 墊球手臂保持伸直，只對準方向（球打在前臂上）
  if(pose==='dive'){const k=1-p.dive/(p.diveT||.5);
    if(k<.22){T.pt=.6;T.hy=.72;T.sx=.25;T.aLx=T.aRx=-1.4;T.eL=T.eR=-.2;T.tL=-1.05;T.kL=1.2;T.tR=.35;T.kR=.5;}
    else if(k<.52){const u=(k-.22)/.3;T.pt=lerp(1.2,1.5,u);T.hy=lerp(.5,.17,u);   /* 撲出去之後一路往下落到貼地（以前水平停在半空 0.2 秒才掉下來） */T.sx=-.1;T.aLx=T.aRx=-2.95;T.aLz=.15;T.aRz=-.15;T.eL=T.eR=0;T.tL=.25;T.kL=.25;T.tR=.4;T.kR=.35;}
    else{T.pt=1.52;T.hy=.17;T.sx=-.15;T.aLx=T.aRx=-2.95;T.aLz=.2;T.aRz=-.2;T.eL=T.eR=0;T.tL=.15;T.kL=.4;T.tR=.2;T.kR=.6;}}
  // 起身（模擬只給 0.15 秒）：雙手撐地、兩腳收到身體下面蹲著，骨盆高度照腿算（腳踩在地上）；之後從蹲姿站起來。以前骨盆高度是寫死的，腳搆不到地、整個人像飄起來
  if(pose==='getup'){const u=1-clamp((R.gup||0)/GUP,0,1),a=clamp(u/.35,0,1),v=clamp((u-.45)/.55,0,1),vs=v*v*(3-2*v);
    T.pt=lerp(lerp(1.35,1.0,a),.22,vs);T.sx=lerp(.12,.2,vs);   /* 前段上身壓低，手才撐得到地 */T.aLx=T.aRx=lerp(-1.0,-.55,vs);T.aLz=-.15;T.aRz=.15;T.eL=T.eR=lerp(-.15,-1.05,vs);T.sp=lerp(.05,.12,vs);
    T.tL=lerp(lerp(-1.3,-2.1,a),-.75,vs);T.kL=lerp(lerp(1.7,2.2,a),.95,vs);T.tR=lerp(lerp(-1.0,-1.75,a),-.6,vs);T.kR=lerp(lerp(1.6,2.3,a),.85,vs);
    {const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),w=clamp(1-v*1.6,0,1),gx=R.g.position.x,gz=R.g.position.z;R.g.updateMatrixWorld(true);   /* 起身的前段：兩手撐在肩膀下方的地板上（以前手懸在半空，上身像自己浮起來） */
      for(const i of [0,1]){const s=i?1:-1;armReach(R,i,T,gx+fx*.42+fz*s*.2,.05,gz+fz*.42-fx*s*.2,w);}}T.hy=Math.max(legH(T.pt+T.tL,T.kL),legH(T.pt+T.tR,T.kR))+FOOT+.03;}
  if(pose==='stun'){T.pt=-1.25;T.hy=.32;T.aLx=-2.4;T.aRx=-2;T.aLz=-.7;T.aRz=.7;T.eL=T.eR=-.4;T.tL=-.8;T.tR=-.4;T.kL=T.kR=.6;}
  if(landLeg){T.tL=T.tR=-.8;T.kL=T.kR=1.2;}
  // 頓點停格（剛碰到球、畫面停住的那幾格）：姿勢目標先不換成收手動作，手還貼在球上（contact.js）；停格結束才開始收手
  {const hold=p.hit&&WORLD.time-p.hit.t<1e-6&&PRES.hitstop>0&&R.T0;if(hold)Object.assign(T,R.T0);else R.T0={...T};}
  // 慣性過渡（Inertialization，《戰爭機器》的作法）：輸出＝新目標＋一段會自己消失的「差值」。
  // 目標突然換姿勢時，跳掉的那段不直接套上，而是記成差值，並把當下的關節速度一起帶過去，再用臨界阻尼彈簧收斂到 0。
  // 好處：新動作立刻以完整幅度播放（跑步擺臂不會被削弱），切換時又保留原本的速度，不會頓一下或跳格。
  const hl=pose==='spike'||pose==='serve'?.065:p.charging||p.loadT>0?.07:pose==='bump'||pose==='dig'?.06:pose==='dive'||pose==='stun'||pose==='getup'?.1:p.landT>0?.09:.12,w=1.68/hl;
  const C=R.c||(R.c={...T}),O=R.o||(R.o={}),OV=R.ov||(R.ov={}),TP=R.tp||(R.tp={...T}),CV=R.cv||(R.cv={});
  const lim=(pose==='spike'||pose==='serve'?30:18)*dt,idt=1/Math.max(dt,1e-4);
  // 部位先後（參考 MECH-CORDON）：手臂的目標加上「軀幹角速度 × −0.045 秒」，軀幹往前彎時手臂慢半拍跟上，動作有慣性和層次
  {const CVp=R.cv||{},kk=1-Math.exp(-dt*10);R.lgw=lerp(R.lgw||0,((CVp.sx||0)+(CVp.pt||0))*-.045,kk);R.lgy=lerp(R.lgy||0,(CVp.sy||0)*-.045,kk);const tw=R.lgw,ty=R.lgy,lg=x=>clamp(x,-.3,.3);
    if(T.aLx!==undefined){T.aLx+=lg(tw);T.aRx+=lg(tw);}if(T.aLz!==undefined){T.aLz+=lg(ty)*.5;T.aRz+=lg(ty)*.5;}}
  // 目標每格的變化在 lim 以內＝連續動作（記下目標速度）；超過＝換姿勢：整段跳變交給差值，差值速度＝目前輸出速度－目標原本的速度
  const TV=R.tv||(R.tv={});
  for(const key in T){const t=T[key],tp=TP[key]??t,d=t-tp;let o=O[key]||0,ov=OV[key]||0;
    if(Math.abs(d)>lim){o-=d;ov=(CV[key]||0)-(TV[key]||0);}else TV[key]=lerp(TV[key]||0,d*idt,.5);
    const e=Math.exp(-w*dt),j=ov+w*o;o=(o+j*dt)*e;ov=(ov-w*j*dt)*e;ov=clamp(ov,pose==='spike'||pose==='serve'?-20:-12,pose==='spike'||pose==='serve'?20:12);
    const out=t+o;CV[key]=(out-(C[key]??out))*idt;C[key]=out;O[key]=o;OV[key]=ov;TP[key]=t;}
  // 最後一道：每個關節每秒最多轉幾弧度（扣球、發球揮臂 20，其他 11），大轉換會分好幾格走完，不會一格跳過去
  {const CP=R.cp||(R.cp={...C}),mr=40*dt;for(const k in C){const pv=CP[k];if(pv!==undefined){const d=C[k]-pv;if(d>mr)C[k]=pv+mr;else if(d<-mr)C[k]=pv-mr;}}}
  for(const k in JLIM)if(C[k]!==undefined){const [a,b]=JLIM[k],v=C[k];if(v>b){const o=v-b;C[k]=b+o/(1+o/.06);}else if(v<a){const o=a-v;C[k]=a-o/(1+o/.06);}}
  Object.assign(R.cp,C);
  const onFeet=!air&&pose!=='dive'&&pose!=='getup'&&pose!=='stun';
  {const mx=Math.max(legH(C.pt+C.tL,C.kL),legH(C.pt+C.tR,C.kR)),hg=R.hipW>0?lerp(mx,R.hipG,R.hipW):mx,d=hg-mx;   /* 跑步時用有騰空期的骨盆高度；比腿長低的時候平滑地回到腿長（腳不會踩進地板） */
    R.hips.position.y=onFeet?mx+.5*(d+Math.sqrt(d*d+.0001))-.005+FOOT+.03+(R.bnc||0):(air?HIPY:pose==='getup'?Math.max(.17,Math.min(C.hy,mx+FOOT+.03)):C.hy);}   /* 起身：骨盆高度不超過腿目前撐得到的高度（以前骨盆先照蹲姿的高度升起來，腿還拖在後面，整個人浮在空中） */
  R.hips.rotation.x=C.pt;R.spine.rotation.set(C.sx,C.sy,0);
  gL.th.rotation.order=gR.th.rotation.order='YXZ';gL.th.rotation.y=gR.th.rotation.y=(R.ga||0)*(R.hipW||0);gL.th.rotation.x=C.tL;gR.th.rotation.x=C.tR;{const s=(C.sp||0)*(1-rw);gL.th.rotation.z=-s;gR.th.rotation.z=s;}gL.kn.rotation.x=C.kL;gR.kn.rotation.x=C.kR;
  {const fa=air&&p.vy<0?(p.y>.4?.5:.26):.35;R.fta=lerp(R.fta??fa,fa,1-Math.exp(-dt*10));}   /* 空中的腳掌：上升時腳尖朝下，下降時稍微收回來準備落地 */
  {const fk=air?clamp(p.y/.12,0,1):1,gv=pose==='getup'?clamp((1-clamp((R.gup||0)/GUP,0,1)-.3)/.4,0,1):0;   /* 起身的後半：腳掌慢慢放平踩地（以前一路踮著腳尖） */
    gL.ft.rotation.x=onFeet?-(C.pt+C.tL+C.kL):lerp(R.fta*fk,-(C.pt+C.tL+C.kL),gv);gR.ft.rotation.x=onFeet?-(C.pt+C.tR+C.kR):lerp(R.fta*fk,-(C.pt+C.tR+C.kR),gv);}   /* 剛離地、快落地時腳尖不往下壓（以前腳尖插進地板 7 公分） */
  // 地板：飛撲、起身、被打飛這些不是用腿長算骨盆高度的姿勢，姿勢交接途中膝蓋、腳會低於地板（2026-12-04 使用者：「人物會沉到地板裡面」；
  //   tests/node/ground-probe.mjs 量到起身時腳尖陷 30 公分）→ 算出骨架的膝蓋、腳踝、腳尖最低到哪，不夠高就把骨盆抬起來
  if(!onFeet&&!air){R.g.updateMatrixWorld(true);const d=floorGap(R);if(d<0)R.hips.position.y-=d;}
  aL.sh.rotation.set(C.aLx,0,C.aLz);aR.sh.rotation.set(C.aRx,0,C.aRz);aL.el.rotation.x=C.eL;aR.el.rotation.x=C.eR;
  // 扣球揮臂：階段不會一格跳太多（預測突然變、還沒揮完就碰到球）；進出各用零點一秒左右交接
  {const on=spk>=0,w0=R.spw||0;R.spw=clamp(w0+(on?dt/.1:-dt/.16),0,1);if(on)R.sph=w0<=0?spk:R.sph+clamp(spk-R.sph,-40*dt,18*dt);
    if(R.spw>0){const w=R.spw;spikeArm(aR,R.sph||0,w*w*(3-2*w),C.eR);}
    R.pak=lerp(R.pak||0,palmK,1-Math.exp(-dt*16));R.snk=lerp(R.snk||0,snapK,1-Math.exp(-dt*20));R.bkk=lerp(R.bkk||0,(pose==='block'||blk)&&pose!=='spike'?1:0,1-Math.exp(-dt*12));}
  footLock(p,R,dt,onFeet);
  const au=null;
  R.aura.visible=!!au;if(au){R.aura.material.color.set(au);R.aura.material.opacity=.14+.07*Math.sin(WORLD.time*12);}
  // 真人動作：接球姿勢、等球時循環；其他動作由遊戲事件觸發
  if(!p.act&&MOCAP.ready&&!air&&p.dive<=0&&p.stun<=0&&(p.ready||(WORLD.state==='play'&&!p.human&&WORLD.ball&&WORLD.ball.call&&WORLD.ball.call[p.team]===p&&WORLD.ball.lastTeam!==p.team))){const c=MOCAP.ready;playAct(p,'ready',clipKey(c),{hold:clipKey(c),until:()=>!(p.ready||(WORLD.state==='play'&&WORLD.ball&&WORLD.ball.call&&WORLD.ball.call[p.team]===p&&WORLD.ball.lastTeam!==p.team))||p.y>0});}
  R.mw=tickAct(p,dt);
  if(R.glb){retarget(R);
    // 手指：跑步握鬆拳、接球（前臂墊球）手掌攤平併攏、扣球攔網張開、平常微彎
    const ct=clapT>=0?.05:run?1.05:(p.ready||pose==='bump'||pose==='dig')?.42:(pose==='spike'||pose==='serve'||pose==='block'||air)?.12:(WORLD.state==='serve'&&WORLD.server===p&&!WORLD.ball.toss)?.55:.42;
    R.fc=lerp(R.fc??ct,ct,1-Math.exp(-dt*14));const F=R.glb.fing;if(F)for(const f of F){_fq.setFromAxisAngle(f.ax,R.fc*f.k);f.b.quaternion.copy(f.q0).multiply(_fq);}
    // 碰球貼合：手掌／前臂對到球面上（在看得到的模型骨頭上解 IK，見 contact.js）；之後才做雙手交疊（只轉前臂自己的軸和手腕，不會改變前臂的位置）
    // 手掌朝向（以前只有接球和拍手有管）：扣球的手掌朝前去打球、收手時壓腕朝下；攔網兩隻手掌朝對面
    {const fx=Math.sin(R.g.rotation.y),fz=Math.cos(R.g.rotation.y);
      if(R.pak>.01){const f=clamp(((R.sph||0)-2)/2,0,1),hz=lerp(.9,-.8,f),hy=lerp(-.3,-.55,f);palmAim(R,1,fx*hz,hy,fz*hz,R.pak,.4*R.snk);}
      if(R.bkk>.01){palmAim(R,0,fx,-.1,fz,R.bkk,.15);palmAim(R,1,fx,-.1,fz,R.bkk,.15);}}
    contactIK(p,R,dt);clapIK(R,clapT,dt);
    {const on=(p.ready||pose==='bump'||pose==='dig')&&!air;R.hk=lerp(R.hk||0,on?1:0,1-Math.exp(-dt*14));handPlatform(R,R.hk);}
    vrmPost(R,dt);}
  else contactIK(p,R,dt);
  // 給模擬用：拋球手掌心、擊球手肩膀的世界座標（發球時球放在手上）
  {const hp=p.holdP||(p.holdP=new TH.Vector3()),hs=p.hitS||(p.hitS=new TH.Vector3()),B=R.glb&&R.glb.B;
    if(B&&B.RightHand){B.RightHand.getWorldPosition(hp);if(B.RightHandMiddle1){B.RightHandMiddle1.getWorldPosition(RT.w);hp.lerp(RT.w,.6);}B.LeftArm.getWorldPosition(hs);}
    else{R.g.updateMatrixWorld(true);hp.set(0,-.08,0).applyMatrix4(aL.hd.matrixWorld);aR.sh.getWorldPosition(hs);}}}


export function init_view_character_animator(){
// 腳步鎖定：腳踩在地上的那段時間，把腳釘在踩下去的位置，用兩節骨的 IK 調整大腿和膝蓋，跑步、側移時腳不會在地上滑
FL={w:new TH.Vector3(),l:new TH.Vector3(),m:new TH.Matrix4()};
_fq=new TH.Quaternion();
}
