// 擊球和大絕覺醒的演出（2026-11-30，暫時版）：使用者同意先重做「扣球擊中」和「大絕覺醒」這兩個最常看到的
//   都用現有的面片粒子（view/fx/particles.js 的 fxSpawn、view/fx/custom.js 的 play 和貼圖），不新增材質、不放慢比賽
//   做法是「疊層次＋有方向」：白色核心閃一下 → 鏡頭光條 → 兩圈衝擊環 → 新月形衝擊波往球的方向推出去 → 碎片沿球路噴 → 晚一點的星光
//   清單的座標是面對鏡頭的平面（u 右、v 上，公尺），ang＝球路在畫面上的角度；d＝晚幾秒出現；flat＝貼地
//   亂數用自己的（不能動到比賽的亂數順序）
import { COL } from '../../data/court.js';
import { FEAT } from '../../data/feats.js';
import { S } from '../../model/settings.js';
import { doShake } from '../../sim/feedback.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { TH, cam } from '../renderer.js';
import { play } from './custom.js';
import { FX2, blkCol } from './particles.js';

// 2026-11-30 使用者：「特效太擋了」→ 全部經過 impShow()：大小 × IMP.size、透明度 × IMP.alpha、時間 × IMP.life；自己打的再 × IMP.mine；整塊發光（glow）的只留很淡
//   覺醒在球上的星陣拿掉（留地上的，不擋視線）
export const IMP={size:.62,alpha:.85,life:.85,mine:.8,glow:.35};
// 新的一下打出來，前一下的圈和刀光馬上收掉（扣球接著被攔，不會兩組圈疊在球上）
function clearOld(){for(const q of FX2.live)if(!q.gnd&&q.t>.03&&(q.tex==='ring'||q.tex==='star'||q.tex==='slash'||q.tex==='line'))q.life=Math.min(q.life,q.t+.05);}
//   離鏡頭遠的（對方那邊）放大一點，不然同樣的一扣，對方的看起來只剩一小片
function impShow(L,x,y,z,mine){clearOld();const far=Math.min(1.75,Math.max(1,Math.hypot(x-cam.position.x,y-cam.position.y,z-cam.position.z)/6.5)),k=IMP.size*(mine?IMP.mine:1)*far;for(const o of L){if(!o.flat){o.s0=(o.s0||.3)*k;if(o.s1!=null)o.s1*=k;if(o.u)o.u*=k;if(o.v)o.v*=k;if(o.vu)o.vu*=k;if(o.vv)o.vv*=k;}
    o.a=(o.a??1)*IMP.alpha*(o.tex==='glow'&&(o.s0||0)>.5?IMP.glow:1)*(o.flat?1.2:1);o.life=(o.life||.4)*IMP.life;}play(L,x,y,z);}
let seed=97531;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const W='#ffffff',TAU=Math.PI*2;
let _r,_u;
// 球路在畫面上的角度：用球現在的速度；速度還沒設好（很慢）就當作往對方場地斜下打
function dirAng(p){const b=WORLD.ball;let vx=b.vx,vy=b.vy,vz=b.vz;if(Math.hypot(vx,vy,vz)<5){vx=p.x<0?12:-12;vy=-5;vz=0;}
  _r=_r||new TH.Vector3();_u=_u||new TH.Vector3();_r.set(1,0,0).applyQuaternion(cam.quaternion);_u.set(0,1,0).applyQuaternion(cam.quaternion);
  return Math.atan2(vx*_u.x+vy*_u.y+vz*_u.z,vx*_r.x+vy*_r.y+vz*_r.z);}

// ---- 扣球擊中 ----  c0＝隊伍顏色、tier＝力道：0 輕吊、1 一般扣、2 重扣（完美擊球、技能重扣）
// 2026-12-26：三種力道一眼分得出來，靠「圈大小、刀光長度、碎片多少、鏡頭震動」，不是靠變亮
//   輕吊：一個小細圈、三顆小點，沒有刀光、不震　一般扣：一個中圈、一道短刀光　重扣：兩個大圈、一道長刀光（白芯）、沿球路的速度線、金色
export function spikeSpec(ang,c0,tier){const L=[],A=o=>L.push(o),ca=Math.cos(ang),sa=Math.sin(ang);
  if(tier===0){A({tex:'ring',col:c0,s0:.95,s1:1.5,life:.24,a:1});for(let i=0;i<3;i++){const a=UP+(i-1)*.8;A({tex:'dot',col:i===1?W:c0,vu:Math.cos(a)*2.2,vv:Math.sin(a)*2.2,g:4,s0:.13,s1:.03,life:.3,a:1});}return L;}
  const big=tier===2,c=big?'#ffd23f':c0,k=big?1.3:.85;
  A({tex:'star',col:W,s0:.7*k,s1:1.7*k,life:.11,rot:R()*6,a:1});if(big)A({tex:'star',col:c,s0:.5*k,s1:1.6*k,life:.15,rot:R()*6,a:.9,d:.03});
  A({tex:'ring',col:c,s0:.5,s1:(big?2.7:2.75)*k,life:big?.26:.2,a:1,d:.02});if(big)A({tex:'ring',col:c0,s0:.6,s1:3.7*k,life:.34,a:.85,d:.05});
  A({tex:'slash',col:c,u:ca*.3,v:sa*.3,vu:ca*(big?6:3),vv:sa*(big?6:3),drag:6,s0:.9*k,s1:(big?3.3:2)*k,life:big?.3:.2,rot:ang,a:1});A({tex:'slash',col:W,u:ca*.2,v:sa*.2,vu:ca*(big?6:3),vv:sa*(big?6:3),drag:6,s0:.6*k,s1:(big?2.5:1.3)*k,life:big?.22:.15,rot:ang,a:1});
  if(big)for(const[o,l]of[[-.42,3.4],[0,4.6],[.42,3.4]])A({tex:'line',col:o?c0:W,u:-sa*o+ca*1.1,v:ca*o+sa*1.1,vu:ca*7,vv:sa*7,drag:5,s0:1.2,s1:l,life:.2,rot:ang,a:.95});
  for(let i=0;i<(big?14:5);i++){const a=ang+(R()-.5)*(big?.9:1.1),s=(big?11:6)+R()*(big?12:6);A({tex:'shard',col:R()<.6?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:(big?.75:.5)+R()*.4,s1:.05,life:.2+R()*.18,rot:a,a:1});}
  return L;}
export const spikeTier=q=>{const b=WORLD.ball;return b&&(b.heavy||b.skPower)||q>.82?2:1;};
// 鏡頭跟著力道走：輕吊不動、一般扣輕輕一頂、重扣明顯震一下（只動畫面）
export function hitPower(p,tier){FX2.tier=tier;PRES.hitPow=[.15,.8,1.7][tier]*(p.human?1:.6);const n=[0,.26,.42][tier]*(p.human?1:.75);if(n)doShake(n);}
// view/fx/particles.js 的扣球那一段呼叫這裡（沒有自己選特效的人）。回傳 true＝畫好了
export function spikeFx(p,q,tier=spikeTier(q)){if(!cam)return false;const b=WORLD.ball,heavy=!!b.heavy;hitPower(p,tier);
  const L=spikeSpec(dirAng(p),COL[p.team].shirt,tier);if(heavy)for(const o of L){o.s1*=1.12;}impShow(L,b.x,b.y,b.z,p.human);
  if(p.human&&tier===2){FX2.imp=.25;FX2.ca=.45;FX2.lines=.2;FX2.lineCol='#ffe27a';}return true;}   // 放射線、色偏：只有自己打出重扣那一下，0.2 秒內收掉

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
export function awakeFx(p,S2){if(S.gfx<1&&!p.human)return;impShow(awakeSpec(S2.col),p.x,p.y+1,p.z,p.human);doShake(.3);}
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
export function awakeUse(p,S2){if(S.gfx<1&&!p.human)return;const b=WORLD.ball;impShow(awakeUseSpec(S2.col,dirAng(p)),b.x,b.y,b.z,p.human);doShake(.4);if(p.human&&b.atk){FX2.lines=.2;FX2.lineCol=AW;}}

// ---- 接球、舉球、攔網、落地：在原本的環和粉塵上面再疊一層（同樣的做法：核心、光條、有方向的弧、碎片、星光）----
const UP=Math.PI/2,PFC='#ffd23f';
// 防守和組織的動作，顏色照動作固定（兩隊都一樣，看顏色就知道是什麼動作）：接球＝青綠、托球＝淡紫、飛撲＝琥珀；完美一律多幾顆金色星光
export const ACTC={pass:'#2fe0b8',set:'#b9a2ff',dive:'#ffab3d'};
const goldSpk=(A,n,vy)=>{for(let i=0;i<n;i++)A({tex:'spark4',col:PFC,u:(i/(n-1)-.5)*1.5,v:.25+R()*.5,vv:vy,s0:.08,s1:.5,life:.32,fade:'in-out',d:.03,rot:R()*2,spin:2});};
// 接球：球下面一道往上托的弧＋一個小圈；接到重球：弧和圈都大一號，往兩旁噴幾片
export function recvSpec(pf,hard){const L=[],A=o=>L.push(o),c=ACTC.pass,k=hard?1.45:1;
  A({tex:'ring',col:c,s0:.5,s1:1.8*k,life:.24,a:.95});A({tex:'slash',col:c,v:-.1,vv:2.6,drag:5,s0:.7,s1:1.5*k,life:.24,rot:UP,a:1});A({tex:'slash',col:W,v:-.1,vv:3,drag:5,s0:.5,s1:1*k,life:.16,rot:UP,a:1});
  if(hard)for(let i=0;i<8;i++){const a=(i%2?0:Math.PI)+(i%2?1:-1)*(.1+R()*.7),s=5+R()*4;A({tex:'shard',col:i%3?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.45+R()*.25,s1:.05,life:.22+R()*.12,rot:a,a:1});}
  if(pf)goldSpk(A,4,1.4);return L;}
// 托球：一個小圈、三道往上飄的短光，最輕的一種（只用一個圈：同時最多 2 個圈，多放會把自己的紫圈擠掉）
export function setSpec(pf){const L=[],A=o=>L.push(o),c=ACTC.set;
  A({tex:'ring',col:c,s0:.5,s1:1.7,life:.26,a:1});
  for(const s of[-1,0,1])A({tex:'shard',col:s?c:W,u:s*.55,v:.45,vu:s*.7,vv:3.4,drag:3,s0:.75,s1:.1,life:.28,rot:UP-s*.2,a:1});
  if(pf)goldSpk(A,4,1.8);return L;}
// 飛撲救到：貼著地板往前的弧＋地上一個扁圈，加兩道水平的滑行線
export function diveSpec(pf){const L=[],A=o=>L.push(o),c=ACTC.dive;
  A({tex:'ring',col:c,s0:.5,s1:1.8,life:.24,a:.95});A({tex:'slash',col:c,vv:3,drag:5,s0:.8,s1:1.9,life:.28,rot:UP,a:1});A({tex:'slash',col:W,vv:3.4,drag:5,s0:.5,s1:1.3,life:.18,rot:UP,a:1});
  for(const s of[-1,1])A({tex:'line',col:s<0?c:W,u:s*.7,v:-.15,vu:s*3,drag:4,s0:.7,s1:1.9,life:.24,rot:0,a:.95});
  for(let i=0;i<6;i++){const a=UP+(i/5-.5)*2.2,s=4.5+R()*3;A({tex:'shard',col:i%2?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,g:6,drag:2,s0:.45+R()*.2,s1:.05,life:.28+R()*.1,rot:a,a:1});}
  if(pf)goldSpk(A,4,1.6);return L;}
export function touchFx(p,act,q,k,hard){if(!cam)return;const b=WORLD.ball,pf=q>.82,dv=k==='dig'||p.dive>0;impShow(act==='set'?setSpec(pf):dv?diveSpec(pf):recvSpec(pf,hard),b.x,b.y,b.z,p.human);}
export function tipFx(p){if(!cam)return;const b=WORLD.ball;hitPower(p,0);impShow(spikeSpec(0,COL[p.team].shirt,0),b.x,b.y,b.z,p.human);}   // 輕吊、推過網
// 攔網：攔死＝一面六角牆＋直的光牆＋往下砸的弧和碎片；打手出界＝往旁邊噴；碰到＝小的
export function blockSpec(kind,c){const L=[],A=o=>L.push(o),DN=-UP;
  if(kind==='stuff'){A({tex:'star',col:W,s0:.7,s1:1.8,life:.12,a:1});   // 攔死：一面往下壓的牆（兩道往下的刀光）＋環＋往下砸的碎片
    A({tex:'ring',col:c,s0:.4,s1:2.1,life:.28,a:1,d:.02});[-.55,0,.55].forEach((u,i)=>A({tex:'line',col:i===1?W:c,u,s0:1.4,s1:2.8,life:.18,rot:UP,a:1,d:.02}));
    A({tex:'slash',col:c,vv:-3,drag:6,s0:.8,s1:2.6,life:.28,rot:DN,a:1});A({tex:'slash',col:W,vv:-3,drag:6,s0:.6,s1:1.9,life:.2,rot:DN,a:1});
    for(let i=0;i<12;i++){const a=DN+(R()-.5)*1.3,s=7+R()*10;A({tex:'shard',col:R()<.6?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.6+R()*.5,s1:.05,life:.24+R()*.22,rot:a,a:1});}}
  else{const side=kind==='tool'?(R()<.5?0:Math.PI):UP;A({tex:'ring',col:c,s0:.2,s1:2.2,life:.28,a:.8});
    for(let i=0;i<(kind==='tool'?9:6);i++){const a=side+(R()-.5)*1.2,s=5+R()*7;A({tex:'shard',col:R()<.5?c:W,vu:Math.cos(a)*s,vv:Math.sin(a)*s,drag:4,s0:.4+R()*.4,s1:.05,life:.2+R()*.2,rot:a});}}
  return L;}
export function blockFx2(x,y,z,kind){if(!cam)return;if(kind!=='stuff'&&kind!=='tool')return;{const L=blockSpec(kind,blkCol());if(kind==='tool')for(const o of L){o.s0*=.6;o.s1*=.6;}impShow(L,x,y,z,false);} /* 打穿、打手出界縮小：以前的框跟半面網一樣大，把攔網的人和扣球的人都蓋住 */}
// 重球落地：地上放射的光條、一圈往外的環、往上噴的碎片和一道短光柱
export function landSpec(c,big){const L=[],A=o=>L.push(o);
  for(let i=0;i<8;i++)A({tex:'line',flat:true,col:i%2?W:c,s0:2,s1:(4.5+R()*2)*big,life:.32+R()*.1,rot:i/8*Math.PI+R()*.2,a:1});
  A({tex:'ring',flat:true,col:W,s0:.4,s1:3.4*big,life:.38,a:.9,d:.03});A({tex:'ring',flat:true,col:c,s0:.5,s1:2.1*big,life:.24,a:1});   // 外圈白、內圈隊伍顏色：藍色的大圈變淡時疊在橘地板上會變灰
  A({tex:'star',col:W,v:.15,s0:.7,s1:2.2*big,life:.14,rot:.3,a:1});A({tex:'slash',col:c,v:.1,vv:4.5,drag:5,s0:.7,s1:2.2*big,life:.26,rot:UP,a:1});
  for(let i=0;i<12;i++){const a=UP+(R()-.5)*2.4,s=6+R()*9;A({tex:'shard',col:R()<.6?c:W,v:.1,vu:Math.cos(a)*s,vv:Math.sin(a)*s,g:9,drag:2.5,s0:.5+R()*.5,s1:.05,life:.3+R()*.25,rot:a,a:1});}
  return L;}
export function landFx2(x,z,v,heavy){if(!cam||!heavy)return;const b=WORLD.ball,c=b&&b.atk&&b.attacker?COL[b.attacker.team].shirt:'#ffd23f';impShow(landSpec(c,Math.max(1,Math.min(1.6,v/18))),x,.05,z,false);}

export function init_view_fx_impact(){FX2.spikeFx=spikeFx;FX2.touchFx=touchFx;FX2.tipFx=tipFx;FX2.blockFx=blockFx2;FX2.landFx=landFx2;}
