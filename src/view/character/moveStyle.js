// 每個人的動作風格（2026-12-27 加入，暫時版）：同一段動作，不同的人做起來差一點點。資料在 data/moveStyle.js，這裡只負責「算進姿勢」。
//   位置在 bodyMotion.js 的「取樣、混合之後，銜接和踩地之前」：只有一個姿勢，不是另外疊一套動畫；銜接、踩地、脖子上限、對球都照舊吃到最後的姿勢。
//   碰球那一刻：打球的手（托球、墊球、攔網是兩隻手）完全回到片段的位置和朝向，軀幹的差別也收小，手照樣貼在球上。
//   只影響畫面：不讀也不改比賽的亂數，計時、跳多高、跑多快都不動。發球前拿著球的時候完全不加（模擬會讀手的位置當拋球的起點）。
//   單位跟片段一樣：像素（408＝1 公尺）、度
import { clamp, lerp } from '../../core/math.js';
import { BODY_CLIPS } from '../../data/bodyClips.js';
import { MV_ACE, MV_BUILD, MV_CLIPS, MV_REP, MV_SEX, MV_WHO } from '../../data/moveStyle.js';
import { TEMP_SKINS } from '../../data/skins.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { hitHand } from './contact.js';
import { skinOf } from './skins.js';
import { gmAx, gmMul, gmPart, gmRot, gmSm } from './groundMotion.js';

// ---- 風格表 → 數字陣列
const MV_CH=['P','S','T','HP','HT','N','NR','D','HZ','W','ST','TO','KO','LU','LB','LS'],MV_I=Object.fromEntries(MV_CH.map((k,i)=>[k,i])),MV_N=31;   // 16～18 打球的手、19～21 另一隻手、22～24 打球的手肘、25～27 另一邊手肘、28 手指彎、29 手指張、30 手腕
Object.assign(MV_I,{cu:28,fa:29,wr:30});const MV_V={a:[16],f:[19],b:[16,19],ea:[22],ef:[25],eb:[22,25]};
function mvAdd(v,o,k=1){for(const n in o){if(MV_V[n])for(const i of MV_V[n])for(let j=0;j<3;j++)v[i+j]+=o[n][j]*k;else v[MV_I[n]]+=o[n]*k;}return v;}
const MV_ACTS=['stand','ready','walk','run','spike','serve','set','bump','block','jump','dive','cheer','lose'],MV_G=['sh','hi','bo','li','ar'],MV_ZERO=new Float32Array(MV_N);
// 模型是男生還是女生（對手沒有自己的模型，看借來的是哪一個）；看不出來就回 ''
const MV_BODY={'b-fumi':'m','b-girl':'f','b-twist':'f'},_mvB=new WeakMap();
export function mvMeet(p,R){const o=_mvB.get(p);if(o&&o[0]===R)return;const s=skinOf(p),b=s&&TEMP_SKINS.find(x=>x.id===s.id);_mvB.set(p,[R,s&&MV_BODY[b&&b.of||s.id]||'']);}
const _mvC=new Map();
// 這個人的風格（算一次就記住）。沒有角色資料的（預覽用的假球員）回 null
export function mvOf(p){const c=p&&p.ch;if(!c||!c.id&&!c.name)return null;const B=(_mvB.get(p)||[])[1]||'',key=c.name+'|'+c.id+'|'+B+'|'+c.type;let S=_mvC.get(key);if(S)return S;
  const A=MV_ACE[c.name],w=MV_WHO[A?A.like:c.id]||MV_WHO.oh3,L=[[MV_SEX[A?A.sex:B||w.sex],1],[MV_BUILD[A?A.build:c.type],1],[w,A?A.k:1],[A&&A.own,1]].filter(x=>x[0]);
  S={sex:A?A.sex:B||w.sex,form:{...w.form,...A&&A.form},loco:{},al:{am:1,tp:1},fs:1,joy:{amp:1,dl:0,...w.joy},sad:{amp:1,dl:0,...w.sad},act:{}};
  for(const g of MV_G)S.loco[g]=L.reduce((s,[o,k])=>s+(o.loco&&o.loco[g]||0)*k,0);
  for(const[o,k]of L){if(o.al){S.al.am*=lerp(1,o.al.am,k);S.al.tp*=lerp(1,o.al.tp,k);}if(o.fs)S.fs*=lerp(1,o.fs,k);}
  for(const a of MV_ACTS){const T=S.act[a]={};for(const[o,k]of L)for(const n in o[a]||{})mvAdd(T[n]||(T[n]=new Float32Array(MV_N)),o[a][n],k);}
  {const l=S.act.spike.foll,h=S.act.spike.fall;S.act.spike.fall=mvAdd2(h,1,l,.6);S.fw=clamp(.56-.011*(l?l[0]:0),.34,.72);}   // 收手之後往下掉：手和上身留著多少揮完的樣子（fw 愈大愈早站直）
  S.act.spike.hit=mvAdd2(S.act.spike.cock,.3,S.act.spike.foll,.4);S.act.serve.hit=mvAdd2(S.act.serve.cock,.3,S.act.serve.foll,.4);S.act.set.hit=mvAdd2(S.act.set.wait,.4,S.act.set.foll,.4);S.act.bump.hit=mvAdd2(S.act.bump.wait,.6,S.act.bump.foll,.2);
  _mvC.set(key,S);return S;}
const mvAdd2=(a,k,b,j)=>{const o=new Float32Array(MV_N);for(let i=0;i<MV_N;i++)o[i]=(a?a[i]:0)*k+(b?b[i]:0)*j;return o;};
// 固定用第幾個現成的片段；沒有這種動作的版本就回 null
export function mvForm(p,k){const S=mvOf(p),L=MV_CLIPS[k];return S&&L&&S.form[k]!==undefined?L[S.form[k]%L.length]:null;}

// ---- 畫面自己的亂數：每次做一個新動作抽一組（不能用 Math.random：測試時那是比賽的亂數）
let _mvR=0x9e3779b9;const mvRnd=()=>{_mvR=(_mvR+0x6D2B79F5)|0;let t=Math.imul(_mvR^_mvR>>>15,1|_mvR);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const MV_SIG=mvAdd(new Float32Array(MV_N),MV_REP),mvRoll=(v,r)=>{for(let i=0;i<MV_N;i++)v[i]=MV_SIG[i]?MV_SIG[i]*clamp((r()+r()+r()-1.5)*2,-1.8,1.8):0;return v;};
// 同一位角色兩隊都有時，對面那位固定再差一點點
const mvSeed=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>13,1540483477)+0x6D2B79F5|0;return((h^h>>>15)>>>0)/4294967296;};};

// ---- 走跑：片段本身肩膀、骨盆擺多少（每一步的正弦波），人跟人的差別照比例加減
let _mvL=null;const mvYaw=q=>Math.atan2(2*(q[0]*q[2]+q[3]*q[1]),1-2*(q[0]*q[0]+q[1]*q[1]))*57.3,mvRol=q=>Math.atan2(-2*(q[0]*q[1]-q[3]*q[2]),1-2*(q[0]*q[0]+q[2]*q[2]))*57.3;
function mvLoco(sample){if(_mvL)return _mvL;const one=(c,o)=>{const N=32,r={cy:[0,0],hy:[0,0],hr:[0,0],hx:[0,0],y2:[0,0],L:[0,0,0],R:[0,0,0]};
    for(let i=0;i<N;i++){const u=i/N,q=sample(c,(u+o)*c.n/c.fps),s=Math.sin(u*6.2832)*2/N,k=Math.cos(u*6.2832)*2/N,s2=Math.sin(u*12.5664)*2/N,k2=Math.cos(u*12.5664)*2/N,f=(n,v,a=s,b=k)=>{r[n][0]+=v*a;r[n][1]+=v*b;};f('cy',mvYaw(q.cq));f('hy',mvYaw(q.hq));f('hr',mvRol(q.hq));f('hx',q.hp[0]);f('y2',q.hp[1],s2,k2);for(const S of'LR')for(let n=0;n<3;n++)r[S][n]+=q[S].w[n]/N;}return r;};
  return _mvL=[one(BODY_CLIPS.walk,0),one(BODY_CLIPS.run,BODY_CLIPS.run.sync||0)];}

// ---- 現在在動作的哪個階段：幾個時間點，中間平滑地換過去。沒寫的階段＝不加
const _mvT=new Float32Array(MV_N),mvMix=(v,k)=>{if(v&&k)for(let i=0;i<MV_N;i++)_mvT[i]+=v[i]*k;};
function mvLine(A,t,L,w=1){let i=0;const n=L.length;if(t<=L[0][0]){mvMix(A[L[0][1]],w);return;}while(i<n-1&&t>L[i+1][0])i++;if(i>=n-1){mvMix(A[L[n-1][1]],w);return;}const x=gmSm(L[i][0],L[i+1][0],t);mvMix(A[L[i][1]],w*(1-x));mvMix(A[L[i+1][1]],w*x);}

// 每一格呼叫。q 姿勢（已經分好左右手）；k、t 片段和時刻；X 片段資料；o：{cock 弓拉滿的時刻, kx 真正的碰球時刻, ttg 還有幾秒著地, guard 備戰幾成, own 是不是自己擷取的動作, sample 取樣函式}
export function mvPose(q,p,R,M,Y,k,t,X,s,dt,o){const S=mvOf(p);if(!S)return q;const W=WORLD,V=M.mv||(M.mv={v:new Float32Array(MV_N),n:mvRoll(new Float32Array(MV_N),mvRnd),x:null,a:'',t:0,c:0,air:0,g:0}),A=S.act;
  const a=k==='loco'?'loco':/^spike/.test(k)?'spike':/^serve/.test(k)?'serve':/^set/.test(k)?'set':/^bump/.test(k)?'bump':/^block/.test(k)?'block':/^dive/.test(k)?'dive':/^lose/.test(k)?'lose':k;
  if(a!==V.a||a!=='stand'&&a!=='loco'&&t<V.t-.4){V.a=a;mvRoll(V.n,mvRnd);}V.t=t;
  if(!V.x||V.key!==p.team+p.ch.name){V.key=p.team+p.ch.name;V.x=p.team!==W.ME?mvRoll(new Float32Array(MV_N),mvSeed(p.ch.name+'對面')):MV_ZERO;}
  const held=W.server===p&&W.state==='serve'&&!(W.ball&&W.ball.toss);_mvT.fill(0);let rep=1,rate=11,hand=0,loco=0;const sv=X&&X.toss!==undefined?gmSm(X.toss+.1,X.toss+.4,t):1;   // 拿著球、剛拋出去：不加
  if(held||o.own||a==='stun'||s.intro){rep=0;rate=held?26:9;}   // 要發球的人：很快回到片段的姿勢，拋球起點才不會跟著人不同
  else if(a==='loco'){const h=clamp(M.hw||0,0,1),r=clamp(Y.lk||0,0,1),g=(1-h)*gmSm(.2,2.2,s.sp);loco=g;mvMix(A.walk.all,g*(1-r));mvMix(A.run.all,g*r);mvMix(A.ready.all,h);mvMix(A.stand.all,(1-h)*(1-gmSm(.2,2.2,s.sp)));}
  else if(a==='stand'){mvMix(A.ready.all,o.guard);mvMix(A.stand.all,1-o.guard);rate=8;}
  else if(a==='spike'){const kx=Math.max(X.key,o.kx||0),d=X.down??X.key+.35,u=X.up??X.key-.4,fw=M.fw||0;mvLine(A.spike,t,[[u-.5,'appr'],[u-.16,'load'],[Math.max(u+.03,o.cock-.02),'cock'],[lerp(o.cock,kx,.62),'whip'],[kx,'hit'],[kx+.12,V.tip?'tip':'foll'],[Math.max(kx+.16,d-.06),V.tip?'tip':'foll'],[d+.07,'land'],[d+.42,'']],sv*(1-fw));mvMix(A.jump.all,fw*sv*.3);if(t>kx)mvMix(A.spike.fall,gmSm(.05,.4,fw)*sv);rep=sv;rate=t>o.cock-.02&&t<kx+.14?38:16;hand=1;
    if(t<kx)V.tip=0;else if(p.hit&&W.time-p.hit.t<.1&&W.ball&&W.ball.tip&&W.ball.lastP===p)V.tip=1;}
  else if(a==='serve'){mvLine(A.serve,t,[[X.toss+.1,''],[X.key-.2,'cock'],[X.key,'hit'],[X.key+.14,'foll'],[X.key+.3,'foll'],[X.key+.7,'']]);rep=sv;rate=t>X.key-.22&&t<X.key+.16?34:12;hand=1;}
  else if(a==='set'){mvLine(A.set,t,[[X.key-.1,'wait'],[X.key,'hit'],[X.key+.16,'foll'],[X.key+.4,'foll'],[X.key+.8,'']]);rate=16;hand=2;}
  else if(a==='bump'){const w=clamp(M.wk||0,0,1);mvMix(A.ready.all,w);mvLine(A.bump,t,[[X.key-.12,'wait'],[X.key,'hit'],[X.key+.14,'foll'],[X.key+.3,'foll'],[X.key+.6,'']],1-w);rate=12;hand=2;}
  else if(a==='block'){const fw=M.fw||0;mvLine(A.block,t,[[X.up-.14,'load'],[X.up+.12,'reach'],[X.key+.05,'reach'],[X.down-.04,'fall'],[X.down+.35,'']]);rate=16;hand=2;if(fw)mvMix(A.jump.all,fw*.4);}
  else if(a==='jump'){const u=X.up??.4,d=X.down??1;mvLine(A.jump,t,[[u-.25,''],[u+.08,'all'],[d-.05,'all'],[d+.3,'']]);}
  else if(A[a]&&A[a].all)mvMix(A[a].all,1);else rep=0;
  for(let i=0;i<MV_N;i++)_mvT[i]+=(V.n[i]+V.x[i])*rep;
  if(a==='bump'){for(let j=0;j<3;j++)_mvT[16+j]=_mvT[19+j]=j?(_mvT[16+j]+_mvT[19+j])/2:0;for(let i=22;i<28;i++)_mvT[i]*=.25;_mvT[2]*=.4;}   // 兩手併著：一起動、不分開
  if(W.server===p&&W.state==='serve')for(const i of[0,1,2,3,4,8])_mvT[i]=0;   // 模擬會看發球的人肩膀在哪一側來決定擊球點：球打出去之前軀幹照片段，只有手、頭、腳不同
  if(a==='dive'){for(let i=0;i<13;i++)if(i!==5&&i!==6)_mvT[i]*=.5;}
  {const f=dt>0?1-Math.exp(-dt*rate):0,v=V.v;let m=0;for(let i=0;i<MV_N;i++){v[i]+=(_mvT[i]-v[i])*f;const x=Math.abs(v[i]);if(x>m)m=x;}if(held&&m<.4)v.fill(0);if(dt>0)V.g+=(loco-V.g)*(1-Math.exp(-dt*10));if(m<1e-4&&V.g<.01)return q;}
  // 離地的程度：腿收起來只在空中，快著地就放下
  const air=s.air?gmSm(.04,.35,p.y)*gmSm(.05,.26,o.ttg):0;V.air=dt>0?V.air+clamp(air-V.air,-dt*9,dt*7):V.air;
  // 碰球前後：手回到片段的位置
  let c=0;if(hand===1){const kx=Math.max(X.key,o.kx||0);c=gmSm(kx-.075,kx-.015,t)*(1-gmSm(kx+.035,kx+.12,t));}else if(hand===2)c=gmSm(X.key-.17,X.key-.05,t)*(1-gmSm(X.key+.04,X.key+.16,t))*(a==='block'?0:1);
  {const w=R.ct&&R.ct.w||0;c=Math.max(c,gmSm(.35,.9,w));if(PRES.hitstop>0&&w>.9)c=1;}V.c=dt>0?V.c+clamp(c-V.c,-dt*11,dt*24):V.c;
  return mvApply(q,p,V,S,Y,V.c,a==='dive'?3:hand||(V.c>.01?2:0),V.air,o);}

// ---- 得分、失分：同一段片段之外，再照個性分成幾種（資料裡的 joy.kind、sad.kind）。整個姿勢從站姿改出來，腳照樣踩在地上
//   joy：0 跳起來雙手舉高（片段）　1 單手揮拳　2 轉身找隊友、伸手拍掌　3 拍手　4 兩手握拳往下拉
//   sad：0 片段　1 叉腰抬頭看天、搖頭　2 拍兩下手，叫大家下一球　3 單手拍大腿、甩手
const mvPulse=(t,a,b,c,d)=>gmSm(a,b,t)*(1-gmSm(c,d,t));
export function mvEmo(q,p,R,M,k,t,st,mix){const S=mvOf(p),joy=k==='cheer',o=joy?S.joy:S.sad,E=M.em&&M.em.k===k&&t>=M.em.t-.1?M.em:(M.em={k,t,kind:[].concat(o.kind??0)[mvRnd()<.7?0:Math.max(0,[].concat(o.kind??0).length-1)]});E.t=t;
  if(!E.kind)return o.amp<1?mix(st,q,o.amp):q;
  const A=lerp(.72,1,o.amp),hh=hitHand(p)?'L':'R',T=t*lerp(.9,1.15,A),r={...st,L:{...st.L},R:{...st.R}};let P=0,D=0,yw=0,N=0,ny=0;
  // 放手的位置：s 哪隻手、w［離身體中線往外, 高度（從骨盆算）, 往前］、手指方向、掌心方向、手指彎幾成、做到幾成
  const put=(h,w,d,n,e,cu,a)=>{const m=h==='L'?1:-1,g=r[h],v=x=>[x[0]*m,x[1],x[2]],f=(x,y)=>x.map((z,i)=>z+(y[i]-z)*a),W=v(w);g.w=f(g.w,[st.hp[0]+W[0],st.hp[1]+W[1],st.hp[2]+W[2]]);g.d=f(g.d,v(d));g.n=f(g.n,v(n));g.e=f(g.e,v(e));g.curl=lerp(g.curl,cu,a);g.fan=lerp(g.fan,0,a);},op=hh==='L'?'R':'L';
  const up=[0,.95,.3],out=[.8,-.5,-.3],FI=1.25,mate=()=>{if(E.y===undefined){let b=9;E.y=0;for(const z of WORLD.players)if(z!==p&&z.team===p.team){const x=z.x-p.x,y=z.z-p.z,l=Math.hypot(x,y);if(l<b){b=l;const a=Math.atan2(x,y)-R.g.rotation.y;E.y=clamp(Math.atan2(Math.sin(a),Math.cos(a))*57.3,-75,75);}}}return E.y;};
  if(joy){
    if(E.kind===1){const a=mvPulse(T,.02,.2,1.7,2.2),u=mvPulse(T,.22,.36,.62,.8)+mvPulse(T,.98,1.12,1.45,1.75);put(hh,[54-8*u,lerp(140,318,u),lerp(78,58,u)],[0,.96,.28],[-.7,.1,.7],[.65,-.75,.1],FI,a);put(op,[62,72,38],[-.2,.1,.97],[-.9,.3,0],[.6,-.1,-.8],FI,a*.9);P=6*a-13*u;D=a*(17-15*u);N=-4*a-9*u;yw=(hh==='L'?-1:1)*(8*a-16*u);}
    else if(E.kind===2){const y=mate(),a=mvPulse(T,.05,.4,1.8,2.4),u=mvPulse(T,.35,.62,1.35,1.7),h=y>0?'L':y<0?'R':hh,b=1+.06*Math.sin(T*14)*u;put(h,[96,lerp(150,300,u)*b,72],[.1,.98,.05],[0,-.1,.99],[.75,-.6,0],.12,a);put(h==='L'?'R':'L',[60,64,44],[-.1,-.2,.95],[-.9,.2,0],[.5,-.2,-.8],.9,a*.8);yw=y*.5*a;ny=y*.42*a;P=-3*a;D=8*a*(1-u)+4*Math.abs(Math.sin(T*7))*u;N=-5*a;}
    else if(E.kind===3){const a=mvPulse(T,.03,.3,1.6,2.2),c=Math.max(0,Math.cos(T*20)),o=lerp(84,11,c);for(const h of'LR')put(h,[o,100+(h===hh?7:-5)+14*c,104],[-.12,.72,.68],[-.98,.05,.1],[.75,-.65,-.1],.12,a);P=(3+2*c)*a;D=(4+4*c)*a;N=-5*a;ny=8*Math.sin(T*2.4)*a;}
    else{const a=mvPulse(T,.02,.18,1.7,2.3),u=gmSm(.3,.46,T),j=mvPulse(T,.95,1.05,1.1,1.25);for(const h of'LR')put(h,[lerp(46,66,u),lerp(238,78,u)+j*30,lerp(72,50,u)],[-.1,.9,.42],[-.75,.1,-.65],[.7,-.68,-.2],FI,a);P=a*lerp(-6,12,u);D=a*lerp(4,26,u)-j*10;N=a*lerp(-6,-12,u);}
  }else{
    if(E.kind===1){const a=gmSm(.05,.5,T),b=gmSm(.5,1,T);for(const h of'LR')put(h,[72,20,8],[-.55,-.62,.55],[-.75,.1,-.65],[.96,-.05,-.28],.45,a);P=-5*a;N=lerp(0,-20,b)+6*gmSm(1.7,2.2,T)*(1-0);ny=11*Math.sin((T-1)*4.4)*mvPulse(T,1,1.4,2.4,2.9);D=2*a;}
    else if(E.kind===2){const a=mvPulse(T,.1,.4,1.35,1.8),c=Math.max(mvPulse(T,.45,.55,.58,.68),mvPulse(T,.8,.9,.93,1.03)),o=lerp(84,11,c);for(const h of'LR')put(h,[o,104+(h===hh?6:-5),100],[-.12,.6,.78],[-.98,.05,.1],[.75,-.65,-.1],.12,a);P=5*a;D=6*a+4*c;N=-4*a;ny=mate()*.35*a;yw=mate()*.2*a;}
    else{const a=mvPulse(T,.05,.28,.85,1.25),u=gmSm(.3,.44,T),b=mvPulse(T,.95,1.35,2.1,2.7);put(hh,[lerp(74,34,u),lerp(196,2,u),lerp(66,44,u)],[0,lerp(.7,-.6,u),.75],[-.75,-.5,-.2],[.65,-.2,-.7],FI,a);put(op,[72,20,8],[-.55,-.62,.55],[-.75,.1,-.65],[.96,-.05,-.28],.45,Math.max(gmSm(.05,.3,T)*(1-gmSm(2.1,2.7,T)),b));P=a*lerp(-4,20,u)+3*b;D=a*lerp(2,24,u);N=a*lerp(-4,8,u)-6*b;yw=(hh==='L'?-1:1)*a*lerp(-14,16,u);ny=(hh==='L'?1:-1)*24*b;}
  }
  D=Math.min(D,Math.max(0,st.hp[1]-240));const rt=gmMul(gmAx(0,1,0,yw*A),gmAx(1,0,0,P*A)),c=[st.hp[0],st.hp[1]+60,st.hp[2]];r.hp=[st.hp[0],st.hp[1]-D*A,st.hp[2]-D*.35*A];r.hq=gmMul(gmAx(0,1,0,yw*.45*A),gmMul(gmAx(1,0,0,D*.25),st.hq));r.cq=gmMul(rt,st.cq);r.nq=gmMul(gmMul(gmAx(0,1,0,(yw+ny)*A),gmAx(1,0,0,N*A)),st.nq);
  for(const h of'LR'){const g=r[h],w=gmRot(rt,[g.w[0]-c[0],g.w[1]-c[1],g.w[2]-c[2]]);g.w=[w[0]+c[0],w[1]+c[1]-D*A,w[2]+c[2]-D*.35*A];g.d=gmRot(rt,g.d);g.n=gmRot(rt,g.n);g.e=gmRot(rt,g.e);}
  return r;}

const MV_WAIST=60;
function mvApply(q,p,V,S,Y,c,hand,air,o){const v=V.v,hh=hitHand(p)?'L':'R',m=hh==='L'?1:-1,G=S.loco,g=V.g,keep=1-(hand===1?.55:.75)*c,r={...q,L:{...q.L},R:{...q.R}};
  const L0=q.L,R0=q.R,add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];let hp=q.hp,wl=q.L.w,wr=q.R.w,sway=0,hipY=0,hipR=0,shY=0;
  // 走跑的擺幅
  if(g>.01){const T=mvLoco(o.sample),K=clamp(Y.lk||0,0,1),u=(Y.ph||0)*6.2832,s1=Math.sin(u),k1=Math.cos(u),w=n=>lerp(T[0][n][0]*s1+T[0][n][1]*k1,T[1][n][0]*s1+T[1][n][1]*k1,K);shY=w('cy')*G.sh*g;hipY=w('hy')*G.hi*1.6*g;hipR=w('hr')*G.hi*1.1*g;sway=w('hx')*G.hi*1.5*g;
    const y=lerp(T[0].y2[0]*Math.sin(2*u)+T[0].y2[1]*Math.cos(2*u),T[1].y2[0]*Math.sin(2*u)+T[1].y2[1]*Math.cos(2*u),K)*G.bo*g;hp=add(hp,0,Math.min(y,4),0);wl=add(wl,0,y,0);wr=add(wr,0,y,0);
    const ar=G.ar*g,f=(a,M)=>a.map((x,i)=>x+(x-lerp(T[0][M][i],T[1][M][i],K))*ar*(i===0?.4:1));if(ar){wl=f(wl,'L');wr=f(wr,'R');}
    for(const s of'LR'){const b=q[s].b;if(b[1]>24){const l=Math.hypot(b[1]+35-hp[1],b[2]-hp[2]);r[s].b=add(b,0,(b[1]-24)*G.li*g*(G.li>0?clamp((l-150)/60,0,1):1),0);}}}   // 腿已經折很多就不再抬
  // 骨盆：高低（往上只到腿還有彎的程度）、往前、轉、前傾
  const gd=1-air;let D=v[7]*gd*(1-.5*c);D=D<0?Math.max(D,-Math.max(0,354-hp[1])*.6-2):Math.min(D,Math.max(0,hp[1]-205));if(o.low)D=Math.min(D,6);
  const dx=sway,dz=v[8]*keep;hp=add(hp,dx,-D,dz);wl=add(wl,dx,-D,dz);wr=add(wr,dx,-D,dz);
  const P=v[0]*keep,Sd=v[1]*keep*m,Tw=v[2]*keep*m+shY;
  r.hq=gmMul(gmMul(gmAx(0,1,0,v[4]*keep*m+hipY),gmMul(gmAx(1,0,0,v[3]+P*.22),gmAx(0,0,1,Sd*.25+hipR))),q.hq);
  const rt=gmMul(gmAx(0,1,0,Tw),gmMul(gmAx(1,0,0,P),gmAx(0,0,1,Sd))),cx=hp[0],cy=hp[1]+MV_WAIST,cz=hp[2],turn=w=>{const x=gmRot(rt,[w[0]-cx,w[1]-cy,w[2]-cz]);return[x[0]+cx,x[1]+cy,x[2]+cz];};
  r.hp=hp;r.cq=gmMul(rt,q.cq);r.nq=gmMul(gmMul(gmAx(1,0,0,v[5]),gmAx(0,0,1,v[6]*m)),gmMul(gmPart(rt,.35),q.nq));
  for(const s of'LR'){const hit=s===hh,sg=s==='L'?1:-1,b=r[s],i=hit?16:19,j=hit?22:25,q0=s==='L'?L0:R0,z=hand===1&&!hit?0:hand===3?1:hand?c:0;   // z＝這隻手要回到片段的幾成
    let w=turn(s==='L'?wl:wr);w=[w[0]+v[i]*sg,w[1]+v[i+1],w[2]+v[i+2]];let e=gmRot(rt,b.e);e=[e[0]+v[j]*sg,e[1]+v[j+1],e[2]+v[j+2]];{const l=Math.hypot(e[0],e[1],e[2]);if(l>1e-4)e=[e[0]/l,e[1]/l,e[2]/l];}let d=gmRot(rt,b.d),n=gmRot(rt,b.n);
    if(hit&&Math.abs(v[30])>.1){const a=v[30]*(1-c)/57.3,C=Math.cos(a),N=Math.sin(a),d0=d;d=d.map((x,l)=>x*C+n[l]*N);n=n.map((x,l)=>x*C-d0[l]*N);}
    if(z>0){const f=(x,y)=>x.map((t,l)=>t+(y[l]-t)*z);w=f(w,q0.w);d=f(d,q0.d);n=f(n,q0.n);e=f(e,q0.e);}
    b.w=w;b.e=e;b.d=d;b.n=n;b.curl=clamp(b.curl+v[28]*(1-z),0,1.5);b.fan=clamp(b.fan+v[29]*(1-z),0,1);
    // 腳：站寬、前後錯開、外八；離地時收腿、後勾、分開
    const B=b.b,st=gd*(o.low?0:1),fwd=hit?-1:1,W=Math.max(v[9],-Math.max(0,B[0]*sg-14)),up=v[13]+v[14]*.55;let f=[B[0]+W*sg*st,B[1],B[2]+v[10]*.5*fwd*st];
    if(air>.01){let x=air;const T=[f[0],f[1]+up,f[2]-v[14]+v[15]*fwd],h=[hp[0]+35*sg,hp[1]-20,hp[2]],l=Math.hypot(T[0]-h[0],T[1]+55-h[1],T[2]-h[2]);if(l<165)x*=clamp((l-110)/55,0,1);f=[f[0],lerp(f[1],T[1],x),lerp(f[2],T[2],x)];b.fq=gmMul(b.fq,gmAx(1,0,0,v[14]*.35*x));}
    b.b=f;if(st>0&&v[11])b.fq=gmMul(gmAx(0,1,0,v[11]*sg*st*(1-gmSm(10,30,B[1]))),b.fq);if(v[12])b.k=[b.k[0]+v[12]*sg*st,b.k[1],b.k[2]];}
  return r;}
