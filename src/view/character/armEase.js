// 沒在碰球時的手臂（2026-12-26 加入，暫時版）：使用者說「人物手臂那邊看起來好怪」。
//   片段和銜接決定身體在做什麼；這裡只管「手沒事做」的時候——站著時手自然垂下、攔網落地後手收回身前、發球前兩手拿好球，
//   還有手肘、手腕不要折過頭。碰球前後（aeWant 回傳 0）完全不介入，擊球的手維持片段的樣子。單位跟片段一樣是像素（408＝1 公尺）。只影響畫面
import { clamp, lerp } from '../../core/math.js';

const AE_DEG=Math.PI/180;
const aeUnit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
const aeRot=(q,v)=>{const[x,y,z,w]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return[v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a];};
const aeSm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const aeMix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
export const AE={FOLD:116,WRIST:42};   // 手肘最多折幾度、手腕最多彎幾度（到之前先慢慢變緊）
// 手臂放鬆的樣子：上臂方向 [往外, 上, 前]、手肘彎幾度、手指［彎, 張開］。兩邊故意不一樣，不會像鏡子
const aeHang=[[.25,-.95,-.20,15,.40,.10],[.30,-.94,-.12,29,.48,.06]],aeFront=[[.30,-.94,.10,72,.40,.15],[.35,-.93,.04,82,.44,.12]];
// 每個角色的肩膀位置（相對骨盆）、上臂和前臂長度（像素）：手臂比標準長的角色，照標準位置擺手肘會多彎二十幾度，看起來像端著手
export function aeGeo(rest,dy){let x=0,y=0,z=0;for(const n of['spine','spine2','chest','chest2','clavicleL','upperArmL']){const v=rest[n];x+=v.x;y+=v.y;z+=v.z;}return{x,y:y+dy,z,up:rest.lowerArmL.length(),lo:rest.handL.length()};}
// 照軀幹現在的位置放一隻手：手肘朝後（稍微往外），手掌朝大腿、手指順著前臂再垂下來一點
function aeArm(q,s,A,low,G){const m=s==='L'?1:-1,r=v=>{const h=aeRot(q.cq,v);return[lerp(v[0],h[0],.5),lerp(v[1],h[1],.5),lerp(v[2],h[2],.5)];};   // 上身前傾時手臂只跟一半，另一半是重力往下垂
  const o=aeRot(q.cq,[G.x*m,G.y,G.z]),S=[q.hp[0]+o[0],q.hp[1]+o[1],q.hp[2]+o[2]],u=aeUnit(r([A[0]*m,A[1],A[2]])),e0=r([.28*m,-.1,-.95]),d=e0[0]*u[0]+e0[1]*u[1]+e0[2]*u[2],e=aeUnit(e0.map((v,i)=>v-u[i]*d)),a=A[3]*AE_DEG,f=u.map((v,i)=>v*Math.cos(a)-e[i]*Math.sin(a));
  const n=aeUnit(r([-.93*m,-.35*low,-.32]));return{...q[s],w:S.map((v,i)=>v+u[i]*G.up+f[i]*G.lo),e,d:aeUnit([f[0]-.06*m,f[1]-.14,f[2]]),n,curl:A[4],fan:A[5],pt:0};}
// 兩隻手換成放鬆的樣子，k＝換幾成；front＝放在身前（攔網落地後），不然垂在身體兩側。id 決定哪一隻手彎一點
export function aeRelax(q,k,id,G,front){if(k<=0)return q;const T=front?aeFront:aeHang,w=id%2.1>1.05?1:0,o={...q};
  for(const s of'LR'){const g=q[s],x=aeArm(q,s,T[(s==='L'?0:1)^w],front?1:0,G);const r=o[s]={...g};for(const n of['w','e','d','n'])r[n]=aeMix(g[n],x[n],n==='w'?k:Math.min(1,k*1.8)/* 手肘先收進來，手再放下：不會兩手張開像投降 */);r.curl=lerp(g.curl,x.curl,k);r.fan=lerp(g.fan,x.fan,k);r.pt=lerp(g.pt,0,k);}return o;}
// 發球前拿球：掌心朝上的那隻手托著球（片段的樣子不動），另一隻手輕輕扶在球的側上方。R＝畫出來的球半徑（像素）。回傳托球的是哪隻手
export function aeHold(q,R){const s=q.L.n[1]>=q.R.n[1]?'L':'R',t=s==='L'?'R':'L',m=t==='L'?1:-1,g=q[s],c=g.w.map((v,i)=>v+g.d[i]*27+(i===1?R+5:0));   // c＝球心
  const u=aeUnit([.88*m,-.02,.28]),n=u.map(v=>-v),d0=[-.30*m,-.10,.95],k=d0[0]*n[0]+d0[1]*n[1]+d0[2]*n[2],d=aeUnit(d0.map((v,i)=>v-n[i]*k));
  return[{...q,[t]:{...q[t],w:c.map((v,i)=>v+u[i]*(R+7)-d[i]*27),d,n,e:[.40*m,-.85,-.35],curl:.52,fan:.55,pt:0}},s];}
// 現在可以介入多少（1＝手沒事做）。碰球前後、在空中、飛撲、自己寫的慶祝和懊惱姿勢都不介入
export function aeWant(k,t,clip,air,busy){if(air||busy||/^(dive|lose|stun|cheer)/.test(k))return 0;if(k==='loco'||k==='stand')return 1;if(!clip)return 0;
  return clip.down!==undefined?t>clip.down?1:0:clip.key!==undefined&&t>clip.key+.16?1:0;}
export const aeStep=(v,to,dt)=>v+clamp(to-v,-dt*16,dt*10);
// 肩到手腕太近時往外推：手肘不會整個折起來、手塞在腋下。a、b＝上臂和前臂長，l＝現在的距離
export function aeReach(a,b,l,k){const lo=Math.sqrt(a*a+b*b+2*a*b*Math.cos(AE.FOLD*AE_DEG)),hi=lo*1.22;return l>=hi||!(k>0)?l:lerp(l,lo+(hi-lo)*Math.exp(-(hi-l)/(hi-lo)),k);}
// 手腕彎太多時轉回來幾度
export const aeWrist=(deg,k)=>{const hi=AE.WRIST,lo=hi*.6;return deg<=lo||!(k>0)?0:(deg-(lo+(hi-lo)*(1-Math.exp(-(deg-lo)/(hi-lo)))))*k;};
export const aeLand=(t,down)=>aeSm(-.02,.22,t-down);
