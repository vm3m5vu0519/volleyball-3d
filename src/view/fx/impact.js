// 擊球和大絕覺醒的演出（2026-11-30，暫時版）：使用者同意先重做「扣球擊中」和「大絕覺醒」這兩個最常看到的
//   都用現有的面片粒子（view/fx/particles.js 的 fxSpawn、view/fx/custom.js 的 play 和貼圖），不新增材質、不放慢比賽
//   做法是「疊層次＋有方向」：白色核心閃一下 → 鏡頭光條 → 兩圈衝擊環 → 新月形衝擊波往球的方向推出去 → 碎片沿球路噴 → 晚一點的星光
//   清單的座標是面對鏡頭的平面（u 右、v 上，公尺），ang＝球路在畫面上的角度；d＝晚幾秒出現；flat＝貼地
//   亂數用自己的（不能動到比賽的亂數順序）
import { COL } from '../../data/court.js';
import { FEAT } from '../../data/feats.js';
import { S } from '../../model/settings.js';
import { doShake } from '../../sim/feedback.js';
import { WORLD } from '../../sim/world.js';
import { TH, cam } from '../renderer.js';
import { play } from './custom.js';
import { FX2 } from './particles.js';

// 2026-11-30 使用者：「特效太擋了」→ 全部經過 show()：大小 × IMP.size、透明度 × IMP.alpha、時間 × IMP.life；自己打的再 × IMP.mine；整塊發光（glow）的只留很淡
//   覺醒在球上的星陣拿掉（留地上的，不擋視線）
export const IMP={size:.62,alpha:.6,life:.85,mine:.8,glow:.35};
function show(L,x,y,z,mine){const k=IMP.size*(mine?IMP.mine:1);for(const o of L){if(!o.flat){o.s0=(o.s0||.3)*k;if(o.s1!=null)o.s1*=k;if(o.u)o.u*=k;if(o.v)o.v*=k;if(o.vu)o.vu*=k;if(o.vv)o.vv*=k;}
    o.a=(o.a??1)*IMP.alpha*(o.tex==='glow'&&(o.s0||0)>.5?IMP.glow:1)*(o.flat?1.2:1);o.life=(o.life||.4)*IMP.life;}play(L,x,y,z);}
let seed=97531;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const W='#ffffff',TAU=Math.PI*2;
let _r,_u;
// 球路在畫面上的角度：用球現在的速度；速度還沒設好（很慢）就當作往對方場地斜下打
function dirAng(p){const b=WORLD.ball;let vx=b.vx,vy=b.vy,vz=b.vz;if(Math.hypot(vx,vy,vz)<5){vx=p.x<0?12:-12;vy=-5;vz=0;}
  _r=_r||new TH.Vector3();_u=_u||new TH.Vector3();_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);
  return Math.atan2(vx*_u.x+vy*_u.y+vz*_u.z,vx*_r.x+vy*_r.y+vz*_r.z);}

// ---- 扣球擊中 ----  c＝主色、k＝大小、pf＝完美擊球
export function spikeSpec(ang,c0,k,pf){const L=[],A=o=>L.push(o),ca=Math.cos(ang),sa=Math.sin(ang),c=pf?'#ffd23f':c0,c2=pf?c0:W,pick=()=>R()<.5?c:c2;   // 完美：金色為主、隊伍顏色為輔
  A({tex:'glow',col:W,s0:1.0*k,s1:.2,life:.08,a:.9});A({tex:'glow',col:c,s0:1.9*k,s1:.8,life:.26,a:.4});
  A({tex:'line',col:W,s0:1.6,s1:(pf?5.2:3.6)*k,life:.13,rot:0,a:.7});if(pf)A({tex:'line',col:c2,s0:1.5,s1:4.5*k,life:.2,rot:ang+Math.PI/2,a:.8});   // 鏡頭光條：一條橫的、一條垂直球路
  A({tex:'ring',col:W,s0:.2,s1:2.4*k,life:.2,a:.9});A({tex:'ring',col:c,s0:.2,s1:3.8*k,life:.36,a:.7,d:.04});
  (pf?[0,.05]:[0]).forEach((d,i)=>A({tex:'slash',col:i?c:W,u:ca*.2,v:sa*.2,vu:ca*(7-i*2),vv:sa*(7-i*2),drag:5,s0:.8*k,s1:(2.4+i*.9)*k,life:.24+i*.07,rot:ang,d,a:.9}));   // 衝擊波前緣
  for(let i=0;i<Math.round((pf?20:9)*k);i++){const a=ang+(R()-.5)*1.1,s=8+R()*11;A({tex:'shard',col:pick(),vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.5+R()*.6,s1:.05,life:.2+R()*.22,rot:a,a:.95});}   // 沿球路噴出去
  for(let i=0;i<8;i++){const a=R()*TAU,s=2+R()*4;A({tex:'glow',col:pick(),vu:Math.cos(a)*s,vv:Math.sin(a)*s+1,g:8,drag:2,s0:.1+R()*.06,s1:.02,life:.35+R()*.3});}
  if(pf){A({tex:'spark4',col:W,s0:.8,s1:4.2*k,life:.22,rot:.4,a:.95});A({tex:'ring',col:'#ffd23f',s0:.3,s1:5.2*k,life:.5,a:.5,d:.08});
    for(let i=0;i<9;i++)A({tex:'spark4',col:i%2?W:'#ffe27a',u:(R()-.5)*2.6,v:(R()-.5)*2,s0:.05,s1:.5,life:.4,fade:'in-out',d:.08+R()*.25,rot:R()*2,spin:2});}
  return L;}
// view/fx/particles.js 的扣球那一段呼叫這裡（沒有自己選特效的人）。回傳 true＝畫好了
export function spikeFx(p,q){if(!cam)return false;const b=WORLD.ball,pf=q>.82,heavy=!!b.heavy;
  show(spikeSpec(dirAng(p),COL[p.team].ui,(pf?1.25:.85)*(heavy?1.15:1),pf),b.x,b.y,b.z,p.human);
  if(p.human){FX2.imp=pf?.45:.2;FX2.ca=pf?.6:.3;FX2.lines=pf?.3:0;FX2.lineCol='#ffe27a';}return true;}

// ---- 大絕覺醒 ----  AW＝覺醒的顏色（粉紫），c＝那張技能自己的顏色
const AW=FEAT.awake.col;
// 發動那一刻：腳下兩層星陣、一道光柱、三圈往上的環、往上飄的星光、往外炸的碎片
export function awakeSpec(c){const L=[],A=o=>L.push(o),pick=()=>[AW,c,W][Math.floor(R()*3)];
  A({tex:'sigil',flat:true,col:AW,s0:1.2,s1:4.2,life:1.3,spin:1.6,fade:'late'});A({tex:'sigil',flat:true,col:c,s0:.6,s1:2.6,life:1.1,spin:-2.4,fade:'late',d:.05});
  A({tex:'ring',flat:true,col:W,s0:.4,s1:6,life:.55,a:.8});
  [[0,W,1],[-.18,AW,.8],[.18,c,.8]].forEach(([u,col,a],i)=>A({tex:'line',col,u,v:.9,s0:2.5,s1:6.5,life:.5,rot:Math.PI/2,a:a*.8,d:i*.03}));   // 光柱
  A({tex:'glow',col:W,v:-.6,s0:1.4,s1:.3,life:.12,a:.7});A({tex:'glow',col:AW,v:-.4,s0:2.2,s1:1,life:.4,a:.3});
  [-.7,0,.7].forEach((v,i)=>A({tex:'ring',col:i%2?W:AW,v,vv:2.5,s0:.3,s1:2.6,life:.4,a:.85,d:.06+i*.07}));
  for(let i=0;i<18;i++){const a=(i+R())/18*TAU,s=5+R()*6;A({tex:'shard',col:pick(),u:Math.cos(a)*.7,v:Math.sin(a)*.7,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.6+R()*.5,s1:.05,life:.3+R()*.25,rot:a,d:.04});}
  for(let i=0;i<16;i++)A({tex:'spark4',col:pick(),u:(R()-.5)*1.6,v:-1+R()*1.2,vv:1.5+R()*3,s0:.05,s1:.55,life:.7+R()*.4,fade:'in-out',d:.1+R()*.5,rot:R()*2,spin:2});
  return L;}
export function awakeFx(p,S2){if(S.gfx<1&&!p.human)return;show(awakeSpec(S2.col),p.x,p.y+1,p.z,p.human);doShake(.3);if(p.human){FX2.imp=.35;FX2.ca=.5;}}
// 發動後、還沒用掉的那段時間：身上多一層往上飄的星光（view/fx/skillFx.js 的 skillAura 每 0.05 秒呼叫一次）
export function awakeAura(p,x,y,z){if(R()<.35)play([{tex:'spark4',col:R()<.5?AW:W,u:(R()-.5)*.9,v:R()*1.5-.8,vv:1.2+R(),s0:.04,s1:.3,life:.5,fade:'in-out',rot:R()*2,spin:2}],x,y+1,z);
  if(R()<.08)play([{tex:'sigil',flat:true,col:AW,s0:1.6,s1:1.9,life:.6,spin:1.5,fade:'in-out',a:.55}],x,y,z);}
// 升級版用掉的那一刻（扣球、接球、舉球⋯）：三道交叉的刀光、轉動的星陣、放射光條、三圈環、碎片、晚一點的星光
export function awakeUseSpec(c,ang){const L=[],A=o=>L.push(o),pick=()=>[AW,c,W][Math.floor(R()*3)];
  A({tex:'glow',col:W,s0:1.3,s1:.3,life:.09,a:.9});A({tex:'glow',col:AW,s0:2.4,s1:1,life:.32,a:.4});
  
  [0,2.1,1.05].forEach((da,i)=>{const a=ang+da,sp=(i%2?-1:1)*2.5,d=i*.045;A({tex:'slash',col:[AW,c,W][i],s0:.7,s1:4.2-i*.5,life:.3,rot:a,spin:sp,d});A({tex:'slash',col:W,s0:.5,s1:3-i*.4,life:.18,rot:a,spin:sp,d,a:.9});});
  for(let i=0;i<6;i++)A({tex:'line',col:i%2?W:AW,s0:2,s1:5.5,life:.16,rot:ang+i/6*Math.PI,d:i*.012,a:.85});
  for(let i=0;i<3;i++)A({tex:'ring',col:[W,AW,c][i],s0:.2,s1:3+i*1.6,life:.3+i*.1,a:.9-i*.2,d:i*.04});
  for(let i=0;i<26;i++){const a=ang+(R()-.5)*(i<16?1.2:TAU),s=8+R()*12;A({tex:'shard',col:pick(),vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.6+R()*.6,s1:.05,life:.25+R()*.25,rot:a});}
  for(let i=0;i<12;i++)A({tex:'spark4',col:pick(),u:(R()-.5)*3,v:(R()-.5)*2.2,s0:.05,s1:.6,life:.45,fade:'in-out',d:.1+R()*.3,rot:R()*2,spin:2});
  return L;}
export function awakeUse(p,S2){if(S.gfx<1&&!p.human)return;const b=WORLD.ball;show(awakeUseSpec(S2.col,dirAng(p)),b.x,b.y,b.z,p.human);doShake(.4);FX2.imp=Math.max(FX2.imp,.4);FX2.ca=Math.max(FX2.ca,.6);if(p.human){FX2.lines=.3;FX2.lineCol=AW;}}

// ---- 接球、舉球、攔網、落地：在原本的環和粉塵上面再疊一層（同樣的做法：核心、光條、有方向的弧、碎片、星光）----
const UP=Math.PI/2,PFC='#ffd23f';
// 接球：球往上彈 → 一道往上推的弧、橫向光條；接重球多一面六角盾；完美多星光
export function recvSpec(c,pf,hard){const L=[],A=o=>L.push(o),k=hard?1.25:1;
  A({tex:'line',col:W,s0:1.2,s1:4.2*k,life:.14,rot:0,a:.85});
  A({tex:'slash',col:c,v:.1,vv:4,drag:5,s0:.6,s1:1.9*k,life:.26,rot:UP,a:.85});A({tex:'slash',col:W,v:.1,vv:5,drag:5,s0:.4,s1:1.3*k,life:.18,rot:UP,a:.8});
  if(hard){A({tex:'hex',col:c,s0:.6,s1:2.2,life:.34,spin:.8,a:.8});for(let i=0;i<9;i++){const a=UP+(R()-.5)*2.4,s=4+R()*6;A({tex:'shard',col:R()<.5?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.4+R()*.4,s1:.05,life:.2+R()*.2,rot:a});}}
  if(pf){A({tex:'spark4',col:W,s0:.5,s1:2.6,life:.2,rot:.4});A({tex:'ring',col:PFC,s0:.2,s1:2.8,life:.36,a:.6,d:.05});
    for(let i=0;i<6;i++)A({tex:'spark4',col:i%2?W:PFC,u:(R()-.5)*1.6,v:(R()-.2)*1.4,vv:1,s0:.05,s1:.4,life:.4,fade:'in-out',d:.06+R()*.2,rot:R()*2,spin:2});}
  return L;}
// 舉球：一條細的直光、兩圈往上的小環；完美多星光
export function setSpec(c,pf){const L=[],A=o=>L.push(o);
  A({tex:'line',col:W,s0:.8,s1:3.4,life:.2,rot:UP,a:.8});A({tex:'line',col:c,s0:.6,s1:2.2,life:.16,rot:0,a:.6});
  [0,.07].forEach((d,i)=>A({tex:'ring',col:i?W:c,vv:2.2,s0:.15,s1:1.2-i*.3,life:.32,a:.8,d}));
  if(pf)for(let i=0;i<7;i++)A({tex:'spark4',col:i%2?W:PFC,u:(R()-.5)*1.2,v:(R()-.3)*1.2,vv:1.5,s0:.05,s1:.38,life:.45,fade:'in-out',d:R()*.2,rot:R()*2,spin:2});
  return L;}
export function touchFx(p,act,q,k,hard){if(!cam)return;const b=WORLD.ball,pf=q>.82,c=pf?PFC:COL[p.team].ui;
  if(act==='set'||k==='over'){if(pf)show(setSpec(c,pf),b.x,b.y,b.z,p.human);}else if(pf||hard)show(recvSpec(c,pf,hard),b.x,b.y,b.z,p.human);}   // 只有完美或接重球才加（平常的接球、舉球不加，免得一直閃）
// 攔網：攔死＝一面六角牆＋直的光牆＋往下砸的弧和碎片；打手出界＝往旁邊噴；碰到＝小的
export function blockSpec(kind,c){const L=[],A=o=>L.push(o),DN=-UP;
  A({tex:'glow',col:W,s0:kind==='stuff'?1.8:1,s1:.2,life:.1,a:.95});A({tex:'line',col:W,s0:1.5,s1:kind==='stuff'?4.2:2.6,life:.16,rot:UP,a:.85});   // 直的光＝牆
  if(kind==='stuff'){A({tex:'hex',col:c,s0:.8,s1:3.4,life:.45,spin:.6,a:.9});A({tex:'hex',col:W,s0:.5,s1:2,life:.25,rot:.5,a:.8});
    [-.5,.5].forEach(u=>A({tex:'line',col:c,u,s0:1.5,s1:3.6,life:.24,rot:UP,a:.7,d:.03}));
    [0,.05].forEach((d,i)=>A({tex:'slash',col:i?c:W,vv:-6,drag:5,s0:.8,s1:2.8+i,life:.26+i*.06,rot:DN,d,a:.9}));
    for(let i=0;i<18;i++){const a=DN+(R()-.5)*1.3,s=7+R()*10;A({tex:'shard',col:R()<.5?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.5+R()*.5,s1:.05,life:.22+R()*.22,rot:a});}
    A({tex:'ring',col:c,s0:.3,s1:4.4,life:.4,a:.6,d:.05});}
  else{const side=kind==='tool'?(R()<.5?0:Math.PI):UP;A({tex:'ring',col:c,s0:.2,s1:2.2,life:.28,a:.8});
    for(let i=0;i<(kind==='tool'?12:6);i++){const a=side+(R()-.5)*1.2,s=5+R()*7;A({tex:'shard',col:R()<.5?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.4+R()*.4,s1:.05,life:.2+R()*.2,rot:a});}}
  return L;}
export function blockFx2(x,y,z,kind){if(!cam)return;if(kind!=='stuff'&&kind!=='tool')return;show(blockSpec(kind,kind==='stuff'?'#7af0c0':'#ff8a2a'),x,y,z,false);}
// 重球落地：地上放射的光條、一圈往外的環、往上噴的碎片和一道短光柱
export function landSpec(c,big){const L=[],A=o=>L.push(o);
  for(let i=0;i<8;i++)A({tex:'line',flat:true,col:i%2?W:c,s0:2.4,s1:(6+R()*2.5)*big,life:.36+R()*.12,rot:i/8*Math.PI+R()*.2,a:.8});
  A({tex:'ring',flat:true,col:c,s0:.4,s1:6.5*big,life:.6,a:.5,d:.05});
  A({tex:'ring',flat:true,col:W,s0:.8,s1:4*big,life:.3,a:.85});A({tex:'spark4',col:W,v:.25,s0:1,s1:3.4*big,life:.2,rot:.4,a:.9});A({tex:'slash',col:c,v:.2,vv:5,drag:5,s0:.8,s1:2.6*big,life:.28,rot:UP,a:.85});
  A({tex:'line',col:W,v:.6,s0:1.2,s1:3*big,life:.2,rot:UP,a:.8});A({tex:'glow',col:c,v:.2,s0:2*big,s1:.5,life:.28,a:.55});
  for(let i=0;i<22;i++){const a=UP+(R()-.5)*2.4,s=6+R()*9;A({tex:'shard',col:R()<.5?c:W,v:.1,vu:Math.cos(a)*s,vv:Math.sin(a)*s,g:9,drag:2.5,s0:.4+R()*.5,s1:.05,life:.3+R()*.25,rot:a});}
  return L;}
export function landFx2(x,z,v,heavy){if(!cam||!heavy)return;const b=WORLD.ball,c=b&&b.atk&&b.attacker?COL[b.attacker.team].ui:'#ffe7a0';show(landSpec(c,Math.max(1,Math.min(1.6,v/18))),x,.05,z,false);}

export function init_view_fx_impact(){FX2.spikeFx=spikeFx;FX2.touchFx=touchFx;FX2.blockFx=blockFx2;FX2.landFx=landFx2;}
