// 地面動作的重心（2026-12-26 加入，暫時版）：片段記的是固定的姿勢，這裡加上「身體跟著速度變化會有的反應」——
//   起步身體先傾、急停往後壓低再推回去、等球時重心左右換、對方要攻擊時壓低。片段內容都不改，只在播出來的姿勢上加位移和傾斜。
//   以男排為準：預備時兩腳比肩寬、重心低、壓在前腳掌。單位跟片段一樣是像素（408＝1 公尺）、度、秒。只影響畫面
import { clamp, lerp } from '../../core/math.js';
import { WORLD } from '../../sim/world.js';

export const gmMul=(p,r)=>[r[3]*p[0]+r[0]*p[3]-r[1]*p[2]+r[2]*p[1],r[3]*p[1]+r[1]*p[3]+r[0]*p[2]-r[2]*p[0],r[3]*p[2]+r[2]*p[3]-r[0]*p[1]+r[1]*p[0],r[3]*p[3]-r[0]*p[0]-r[1]*p[1]-r[2]*p[2]];   // 先套 p 右邊的 r 再套 p
export const gmRot=(q,v)=>{const[x,y,z,w]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return[v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a];};
export const gmAx=(x,y,z,deg)=>{const h=deg*Math.PI/360,s=Math.sin(h);return[x*s,y*s,z*s,Math.cos(h)];};
export const gmSm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const gmPart=(q,k)=>{const l=Math.hypot(q[0]*k,q[1]*k,q[2]*k,1+(q[3]-1)*k)||1;return[q[0]*k/l,q[1]*k/l,q[2]*k/l,(1+(q[3]-1)*k)/l];};
// 整個上半身繞著腰傾斜：胸全轉、骨盆跟一半、頭只跟一點（眼睛還是看前面），兩隻手跟著身體走
function gmTilt(q,r){const h=gmPart(r,.5),n=gmPart(r,.3),c=[q.hp[0],q.hp[1]+60,q.hp[2]],o={...q,hq:gmMul(h,q.hq),cq:gmMul(r,q.cq),nq:gmMul(n,q.nq)};
  for(const s of'LR'){const g=q[s],w=gmRot(r,[g.w[0]-c[0],g.w[1]-c[1],g.w[2]-c[2]]);o[s]={...g,w:[w[0]+c[0],w[1]+c[1],w[2]+c[2]],e:gmRot(r,g.e),d:gmRot(r,g.d),n:gmRot(r,g.n)};}return o;}
const gmMove=(q,x,y,z)=>{const m=v=>[v[0]+x,v[1]+y,v[2]+z],o={...q,hp:m(q.hp)};for(const s of'LR')o[s]={...q[s],w:m(q[s].w)};return o;};   // 骨盆和手一起移，腳不動

// 重心該壓多低：0 一般預備、1 對方要打過來。對方出手那一刻先往上輕輕一墊再沉下去（分腿墊步）
function gmWant(p){const W=WORLD,b=W.ball;if(!b)return 0;if(W.state==='serve')return W.server&&W.server.team!==p.team?b.toss?.95:.45:0;if(W.state!=='play')return 0;
  if(b.lastTeam===p.team)return b.touches>=2?.35:.2;return b.touches>=3||b.atk||b.serve?1:b.touches===2?b.setInfo?1:.75:.45;}
// 每一格更新：速度的變化（起步、煞車、反向）和重心高低
export function gmStep(M,p,R,dt){const g=M.gm||(M.gm={vx:0,vz:0,sx:0,sz:0,f:0,s:0,lv:0,lvv:0,w:0,br:0,bd:[0,1],bs:'L',id:(R.g.id%7)*1.37,last:null});if(g.al===undefined)g.al=g.a0=g.id;/* 一定要先有值：人剛出現的第一格常常是停著的（dt＝0），沒有值的話小碎步的位置會算成無效數字，兩隻腳從此不見（2026-12-27 大賽換場時抓到） */if(!(dt>0))return g;
  const dead=p.y>0||p.dive>0||p.rec>0||R.gup>0||p.stun>0,vx=dead?g.sx:p.vx,vz=dead?g.sz:p.vz,e=1-Math.exp(-dt/.17);if(dead){g.sx*=Math.exp(-dt*8);g.sz*=Math.exp(-dt*8);}else{g.sx+=(vx-g.sx)*e;g.sz+=(vz-g.sz)*e;}
  let dx=vx-g.sx,dz=vz-g.sz;const l=Math.hypot(dx,dz),k=l>6.5?6.5/l:1;dx*=k;dz*=k;const c=Math.cos(R.g.rotation.y),n=Math.sin(R.g.rotation.y),m=1-Math.exp(-dt*26);g.f+=(dx*n+dz*c-g.f)*m;g.s+=(dx*c-dz*n-g.s)*m;   // f＝往前加速、s＝往她左邊加速（公尺/秒的差）
  // 煞車：剛才在跑、現在慢下來。記下往哪個方向煞，前面那隻腳跨出去撐住
  const sl=Math.hypot(g.sx,g.sz),v=Math.hypot(vx,vz),b=dead?0:clamp((sl-v-.5)/3.2,0,1);if(b>.12&&g.br<.05){const wx=g.sx/sl,wz=g.sz/sl;g.bw=[wx,wz];g.bs='';}
  g.br=b>g.br?Math.min(b,g.br+dt*14):Math.max(b,g.br-dt*2.6);if(g.br<=0)g.bw=null;if(g.bw)g.bd=[g.bw[0]*c-g.bw[1]*n,g.bw[0]*n+g.bw[1]*c];
  const B=WORLD.ball,hit=B&&B.lastTeam!==p.team&&WORLD.state==='play'&&(B.atk||B.serve||B.touches>=3)?B.serial:null;if(hit!==g.last){if(hit!==null&&g.lv>.3)g.lvv-=5.5;g.last=hit;}
  const da=dt/lerp(4.6,2.5,g.gu||0);g.a0=(g.a0??g.id)+da;/* 每個人晃的快慢不同（tp，moveStyle.js）；走動的時候看不出在晃，趁這時回到共同的進度，發球拿球的位置才不會跟著人不同 */{const v=Math.hypot(p.vx,p.vz);if(v>1)g.al=g.a0-da;if(v>.3||dead)g.mv=g.al??g.id;}g.al=(g.al??g.id)+da*(g.tp||1);const w=8.5;g.lvv+=((gmWant(p)-g.lv)*w*w-2*.62*w*g.lvv)*dt;g.lv=clamp(g.lv+g.lvv*dt,-.35,1.3);return g;}
// 身體有重量：模擬一兩格就從 0 到 6 公尺/秒、放開鍵也幾乎一格停住，骨盆照搬的話看起來像被推了一下、停住時人先定住腳才跟上。
//   骨盆和上半身用彈簧跟著場上的位置，加速度有上限：等速跑的時候不落後，只有起步慢半拍、急停多往前送一點再回來。腳還是踩在地上，模擬的位置不變
//   回傳這一格身體要偏多少（公尺，場上的 x、z）；on＝false（空中、撲救）時收掉
export function gmSway(g,x,z,dt,on,hu){const S=g.sw||(g.sw={x,z,px:x,pz:z,vx:0,vz:0,ox:0,oz:0});if(!(dt>0))return S;const jx=x-S.px,jz=z-S.pz;S.px=x;S.pz=z;
  const far=Math.hypot(jx,jz)>.45*Math.max(1,dt*60),vx=far?0:jx/dt,vz=far?0:jz/dt,w=on?hu?34:18:30;/* 玩家自己的人跟緊一點，按下去身體就要動 */if(far){S.x+=jx;S.z+=jz;S.vx=S.vz=0;}   // 換位置（發球輪轉、重新開始）：不要拖過去
  // 一格拆成最多 1/60 秒的小步算：更新率低的電腦（每秒二十幾格）一步跨太大，彈簧會越彈越遠，最後腰和腿的骨頭變成無效數字、整個下半身不見（2026-12-27 使用者回報）
  const n=Math.ceil(Math.min(dt,.25)*60-.01)||1,h=dt/n;for(let i=1;i<=n;i++){const tx=far?x:x-jx*(1-i/n),tz=far?z:z-jz*(1-i/n),ex=tx-vx*h-S.x,ez=tz-vz*h-S.z/* 跟這一小步開始時的目標比；以前跟結束時比，等速跑骨盆會一直超前一格（5.6 公尺/秒是 9 公分），大腿被拉到身體後面 */,e=Math.hypot(ex,ez);let ax=w*w*ex+2*w*(vx-S.vx),az=w*w*ez+2*w*(vz-S.vz);const a=Math.hypot(ax,az),m=(on?hu?190:75:240)*(1+(e/.17)**2);if(a>m){ax*=m/a;az*=m/a;}
    S.vx+=ax*h;S.vz+=az*h;S.x+=S.vx*h;S.z+=S.vz*h;}
  if(!(Math.hypot(S.x-x,S.z-z)<1)){S.x=x;S.z=z;S.vx=S.vz=0;}S.ox=S.x-x;S.oz=S.z-z;return S;}
export const gmShift=(q,x,z)=>gmMove(q,x,0,z);
export const gmBraking=(g,sp)=>!!g&&Math.hypot(g.sx,g.sz)-sp>1.3&&sp<2.6;
// 等球時身體不會停住：重心左右換、換到哪邊另一隻腳的腳跟就輕一點、前腳掌上輕輕彈、隔一陣子小碎步調整站位、呼吸。guard 1＝備戰、0＝死球放鬆站著
export function gmAlive(q,g,t0,guard){g.gu=guard;/* 換重心的節奏跟著備戰程度變快變慢，進度要一格一格累加（gmStep 的 g.al）。以前拿總秒數除以週期，週期一變，進度一秒內掃過幾十圈，人站著狂抖，比賽愈久愈嚴重 */const t=t0+g.id,A=g.am??1/* 每個人晃多大（moveStyle.js） */,a=Math.sin(g.al*6.2832),s=Math.tanh(1.7*a)/.935*A,c=Math.sin(t*6.2832/3.3)*lerp(1,A,.5),b=Math.sin(t*6.2832*1.55)*guard*A,lv=clamp(g.lv,0,1),x=lerp(20,29,guard)*s;
  let o=gmMove(q,x,-Math.abs(s)*lerp(4,2,guard)+b*lerp(5,8,lv)+c*1.2,b*1.5);o=gmTilt(o,gmMul(gmAx(0,1,0,lerp(2.5,4.5,guard)*c),gmMul(gmAx(1,0,0,2*c+1.4*b),gmAx(0,0,1,lerp(2,2.4,guard)*s))));
  o.hq=gmMul(gmAx(0,0,1,lerp(2.6,1.2,guard)*s),o.hq);o.nq=gmMul(gmAx(0,1,0,5*Math.sin(t*.61)*(1-guard)+2*c*guard),o.nq);
  for(const[k,m]of[['L',1],['R',-1]]){const y=clamp(-s*m,0,1.2),st=Math.floor(g.al/1.25+(m>0?0:.5)),j=lerp(16,44,guard)*Math.min(1.25,A),H=g.hh||(g.hh={});/* 剛跑完停下來的一秒內先站穩，不要馬上又踩小碎步 */if(!H[k]||H[k][0]!==st&&g.al-(g.mv??-9)>.4){const h=n=>{const v=Math.sin(st*12.9898+n*78.233+(m>0?0:3.7))*43758.5453;return v-Math.floor(v)-.5;};H[k]=[st,h(1),h(2)];}const h=n=>H[k][n];
    o[k]={...o[k],w:[o[k].w[0],o[k].w[1]+3*b+1.6*c,o[k].w[2]+2.5*Math.sin(t*2.1+m)],b:[o[k].b[0]+h(1)*j,o[k].b[1],o[k].b[2]+h(2)*j],fq:gmMul(o[k].fq,gmAx(1,0,0,(3+7*guard)*y))};}
  return o;}
// 滑步、小步後退：每踩一步身體輕輕起伏、肩膀和手跟著換邊。k＝手擺多大（後退 1、橫移 .45）
export function gmShuffle(q,g,v,dt,k){g.ph=(g.ph||0)+dt*6.2832*Math.max(v,1.2)/1.9;const a=Math.sin(g.ph),y=Math.cos(2*g.ph);let o=gmMove(q,0,7*y+4,0);o=gmTilt(o,gmMul(gmAx(0,1,0,7*k*a),gmAx(1,0,0,1.6*y-2*k)));for(const[s,m]of[['L',1],['R',-1]])o[s]={...o[s],w:[o[s].w[0],o[s].w[1]+16*k*a*m,o[s].w[2]+44*k*a*m]};return o;}
// 已經決定要撲、還在跑的那幾步：重心先壓低、身體前傾、手放下來準備伸出去
export function gmCrouch(q,k){const o=gmTilt(gmMove(q,0,-62*k,6*k),gmAx(1,0,0,20*k));for(const s of'LR')o[s]={...o[s],w:[o[s].w[0],o[s].w[1]-40*k,o[s].w[2]+12*k]};return o;}
// 起步、反向：骨盆先往要去的方向送、身體前傾；急停：骨盆留在後面、壓低，前腳大步撐出去。w＝套用幾成（手要去碰球時放掉）
export function gmLean(q,g,w,stand){if(w<=.01)return q;const f=g.f*w,s=g.s*w,a=Math.hypot(f,s);let o=q;if(a>.05){const br=gmSm(0,.45,g.br);
    o=gmMove(q,clamp(s*3.4,-22,22),-Math.min(a*lerp(4.5,8,br),lerp(24,44,br),Math.max(0,q.hp[1]-232)),f>0?0:Math.max(f*4.4,-26));o=gmTilt(o,gmMul(gmAx(1,0,0,f>0?Math.min(f*3.6,20):Math.max(f*2.4,-13)/* 急停：上身留在腳後面，重心低才煞得住 */),gmAx(0,0,1,clamp(-s*3.1,-16,16))));}
  const b=stand?gmSm(0,.7,g.br)*w:0;if(b>.01){const[x,z]=g.bd;if(!g.bs){const e=(k)=>q[k].b[0]*x+q[k].b[2]*z;g.bs=e('L')>e('R')?'L':'R';}o={...o};
    for(const k of'LR'){const l=k===g.bs?128*b:-34*b,p=o[k];o[k]={...p,b:[p.b[0]+x*l,p.b[1],p.b[2]+z*l],w:[p.w[0]+(k==='L'?26:-26)*b,p.w[1]+22*b,p.w[2]]};}}
  return o;}
