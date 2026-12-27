// 技能特效：發動時的光柱、持續型技能身上的效果、用掉那一刻（扣球、發球、舉球、攔網）每個技能各自的樣子
//   全部用 fxSpawn 的粒子（同一種材質，不會在發動時才編譯新的著色器）；不放慢比賽（使用者要求：用技能不能頓一下）
import { SRV_ULT } from '../../data/skilltree.js';
import { skMain } from '../../data/skills/vocab.js';
import { lerp, rnd } from '../../core/math.js';
import { TS } from '../../model/loadout.js';
import { S } from '../../model/settings.js';
import { predict } from '../../sim/ball/physics.js';
import { doShake, say } from '../../sim/feedback.js';
import { HOOKS } from '../../sim/hooks.js';
import { PRES } from '../../sim/pres.js';
import { skOf } from '../../sim/skills/runtime.js';
import { WORLD } from '../../sim/world.js';
import { fxSpawn } from './particles.js';
import { featAwake } from '../../sim/feats/state.js';
import { awakeAura, awakeFx, awakeUse } from './impact.js';

// 特效自己的亂數和記錄：不能用比賽的亂數（會改變比賽的亂數順序）、不能把東西寫進球員資料（模擬狀態要乾淨）
let vSeed=12345;const vr=()=>{vSeed=(vSeed*1664525+1013904223)>>>0;return vSeed/4294967296;};
const WAS=new WeakMap();
function sparks(x,y,z,col,n,sp,up=1){for(let i=0;i<n;i++){const a=vr()*Math.PI*2,e=vr()*1.2-.2,v=sp*(.4+vr()*.8);
  fxSpawn({tex:'dot',col,x,y,z,vx:Math.cos(a)*Math.cos(e)*v,vy:Math.sin(e)*v*up+1,vz:Math.sin(a)*Math.cos(e)*v,g:9,drag:2.2,s0:.09+vr()*.06,s1:.02,life:.35+vr()*.3});}}

// 每一招用哪一種特效：看它最值錢的效果（data/skills/vocab.js 的 skMain）。招式有五百多招，樣子歸成下面幾種，顏色用那一招自己的
//   要加新的樣子：在 FXK 指定「時機.效果」或「時機」→ 名字，再到 skillUse$fn 畫它
const FXK={'spk.smash':'pierce','spk.heavy':'pierce','spk.spin':'curve','spk.drop':'curve','spk.aim':'precise','spk.tool':'precise','spk.late':'precise','spk.floor':'precise',spk:'power',tip:'precise',fake:'guard',srv:'ace','set.hp':'toss',set:'toss',sync:'allout',
  'blk.str':'kill','blk.solid':'kill',blk:'wall',rcv:'eye',dig:'eye',any:'eye',div:'guard',move:'guard',team:'aid',info:'eye'};
const FXC=new Map();
export function fxKey(S2){let k=FXC.get(S2.id);if(k===undefined){const m=skMain(S2);k=m?FXK[m[0]+'.'+m[1]]||FXK[m[0]]||'aid':(S2.th||[]).some(t=>/^f/.test(t.to||''))?'hex':'aid';FXC.set(S2.id,k);}return k;}

// 扣球技能打出去那一刻（sim/actions/attack.js 呼叫）
export function skillFx(p,SK){if(!SK)return;const S2=TS[SK]||skOf(p);if(!S2)return;
  HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,S2.col,30,6);doShake(fxKey(S2)==='power'?.6:.4);say(S2.name+'！',S2.col,true);
  // 準的招：畫出球要去的地方（這時候球速已經算好了；skillUse 那一刻還沒有）
  if(fxKey(S2)==='precise'){WORLD.PC={};const L=predict(0),b=WORLD.ball,c=S2.col;if(L){b.mark={x:L.x,z:L.z,c};if(S.gfx>=0){for(let i=1;i<=14;i++){const t=i/14;fxSpawn({tex:'glow',col:c,x:lerp(b.x,L.x,t),y:lerp(b.y,.1,t*t),z:lerp(b.z,L.z,t),s0:.18,s1:.05,life:.45+t*.2,a:.9});}
      for(let i=0;i<2;i++)fxSpawn({tex:'ring',flat:true,col:i?'#ffffff':c,x:L.x,y:.04,z:L.z,s0:1.4-i*.6,s1:.35,life:.7,a:.9});}}}}

// 球的尾巴：技能用掉之後球拖著技能顏色的光（強力＝火焰、精準＝雷射、發球＝彗星、舉球＝金粉）
export const SKB={t:0,k:null,col:'#fff'};
const STYLE={pierce:{t:1.1,n:4,s:.6,col2:'#ffffff'},curve:{t:1.2,n:3,s:.35,col2:'#ffffff'},power:{t:1.1,n:4,s:.55,col2:'#ffdd55'},precise:{t:1,n:3,s:.3,col2:'#ffffff'},ace:{t:1.2,n:4,s:.5,col2:'#ffd0d0'},toss:{t:1.2,n:2,s:.28,col2:'#fff4b0'}};
function ballTrail(dt){if(SKB.t<=0)return;SKB.t-=dt;SKB.a=(SKB.a||0)+dt;if(SKB.a<1/61)return;SKB.a=Math.min(SKB.a-1/60,1/60);/* 每秒固定噴 60 次，不跟著螢幕更新率變多 */const st=STYLE[SKB.k];if(!st)return;const b=WORLD.ball,bx=lerp(b.ox??b.x,b.x,PRES.ALPHA),by=lerp(b.oy??b.y,b.y,PRES.ALPHA),bz=lerp(b.oz??b.z,b.z,PRES.ALPHA),f=Math.min(1,SKB.t*2);
  for(let i=0;i<st.n;i++)fxSpawn({tex:'glow',col:i%2?st.col2:SKB.col,x:bx+(vr()-.5)*.12,y:by+(vr()-.5)*.12,z:bz+(vr()-.5)*.12,vx:(vr()-.5)*.6,vy:SKB.k==='power'?.8+vr():(vr()-.5)*.4,vz:(vr()-.5)*.6,drag:2,s0:st.s*(.7+vr()*.5)*f,s1:.04,life:.28+vr()*.2,a:.95});
  if(SKB.k==='toss'&&vr()<.5)fxSpawn({tex:'star',col:'#fff1a0',x:bx+(vr()-.5)*.4,y:by+(vr()-.5)*.4,z:bz+(vr()-.5)*.4,s0:.05,s1:.22,life:.35,fade:'in-out',rot:vr()*6,spin:3});}

// 技能用掉的那一刻（sim/skills/runtime.js 的 skTake → HOOKS.skillUse）
export function skillUse$fn(p,id){const S2=TS[id];if(!S2||S.gfx<0)return;const k=fxKey(S2);const b=WORLD.ball,x=b.x,y=b.y,z=b.z,c=S2.col;
  if(STYLE[k]){SKB.t=STYLE[k].t;SKB.k=k;SKB.col=c;}
  if(featAwake(p,id))awakeUse(p,S2);   // 大絕覺醒：升級版多一層演出
  if(k==='pierce'){for(let i=0;i<4;i++)fxSpawn({tex:'ring',col:i%2?'#ffffff':c,x,y,z,s0:.2,s1:2+i*1.2,life:.28+i*.1,a:.95-i*.15});fxSpawn({tex:'star',col:c,x,y,z,s0:.8,s1:3.2,life:.25,rot:vr()*6,spin:5,depth:false});sparks(x,y,z,c,28,7);doShake(.5);}
  else if(k==='curve'){for(let i=0;i<12;i++){const a=i/12*Math.PI*4;fxSpawn({tex:'glow',col:i%2?'#ffffff':c,x:x+Math.cos(a)*.3,y:y+Math.sin(a)*.3,z:z+(i-6)*.05,s0:.22,s1:.04,life:.4+i*.02,a:.9});}fxSpawn({tex:'ring',col:c,x,y,z,s0:.2,s1:1.8,life:.3,a:.9});}
  else if(k==='eye'||k==='guard'){fxSpawn({tex:'ring',col:c,x,y,z,s0:.2,s1:2.2,life:.35,a:.9});fxSpawn({tex:'ring',flat:true,col:c,x:p.x,y:.04,z:p.z,s0:.4,s1:2.6,life:.5,a:.8});sparks(x,y,z,c,14,4);}
  else if(k==='allout'){for(const q of WORLD.players)if(q.team===p.team)fxSpawn({tex:'ring',flat:true,col:c,x:q.x,y:.04,z:q.z,s0:.4,s1:3,life:.7,a:.9});}
  else if(k==='power'){for(let i=0;i<3;i++)fxSpawn({tex:'ring',col:i?'#ffffff':c,x,y,z,s0:.2,s1:2.4+i*1.4,life:.3+i*.12,a:.9-i*.2});fxSpawn({tex:'star',col:'#ffe27a',x,y,z,s0:.6,s1:2.6,life:.22,rot:vr()*6,spin:4,depth:false});sparks(x,y,z,c,22,6);}
  else if(k==='aid'||k==='hex'){   // 馬上生效的招：看得出幫了誰（往上的光）、盯上誰（往下壓的光）
    const foe=k==='hex',L=WORLD.players.filter(q=>foe?q.team!==p.team:q.team===p.team);for(const q of L){fxSpawn({tex:'ring',flat:true,col:c,x:q.x,y:.04,z:q.z,s0:foe?2.4:.3,s1:foe?.4:2.2,life:.6,a:.9});for(let i=0;i<7;i++)fxSpawn({tex:i%3?'glow':'star',col:i%2?c:'#ffffff',x:q.x+(vr()-.5)*.6,y:foe?2.4-i*.1:.1+i*.12,z:q.z+(vr()-.5)*.6,vy:foe?-3.2:2.6,drag:1.2,s0:.24,s1:.05,life:.5+i*.04,a:.9});}}
  else if(k==='precise'){fxSpawn({tex:'ring',col:c,x,y,z,s0:.1,s1:1.6,life:.25,a:.9});}
  else if(k==='ace'){const uk=b.srvUlt&&b.srvUlt.k,U=uk&&SRV_ULT[uk],c2=U?U.col:c;if(U){SKB.col=c2;SKB.t=1.6;}   // 發球大招：每種發球一種樣子
    fxSpawn({tex:'ring',col:c2,x,y,z,s0:.2,s1:2.6,life:.35,a:.95});fxSpawn({tex:'glow',col:'#fff',x,y,z,s0:1.2,s1:.2,life:.15,a:.8});sparks(x,y,z,c2,16,5);
    if(uk==='jump'){for(let i=0;i<3;i++)fxSpawn({tex:'ring',col:i?'#ffd23f':c2,x,y,z,s0:.3,s1:3+i*1.5,life:.35+i*.1,a:.9-i*.2});fxSpawn({tex:'star',col:'#ffe27a',x,y,z,s0:.8,s1:3.2,life:.25,rot:vr()*6,spin:4,depth:false});sparks(x,y,z,'#ffd23f',26,7);doShake(.6);}   // 隕石：三層衝擊環＋星芒＋火花
    else if(uk==='stand'){for(let i=0;i<6;i++)fxSpawn({tex:'glow',col:i%2?'#ffffff':c2,x:x+(vr()-.5)*1.2,y:y+(vr()-.5)*.8,z:z+(vr()-.5)*1.2,s0:.5,s1:.05,life:.5+vr()*.3,fade:'in-out',a:.7});}   // 幻影：周圍冒出好幾顆殘影
    else if(uk==='jfloat'){for(let i=0;i<8;i++)fxSpawn({tex:'glow',col:c2,x,y:y+.6-i*.18,z,vy:-3,s0:.3,s1:.05,life:.3+i*.03,a:.9});fxSpawn({tex:'ring',flat:true,col:c2,x,y:y-.2,z,s0:.3,s1:2.2,life:.4,a:.8});}   // 急墜：往下的光柱
    else if(uk==='jf'){for(let i=0;i<10;i++){const a=i/10*Math.PI*4;fxSpawn({tex:'glow',col:i%2?'#ffffff':c2,x:x+Math.cos(a)*.35*(1+i*.12),y:y+(i-5)*.07,z:z+Math.sin(a)*.35*(1+i*.12),s0:.22,s1:.04,life:.45+i*.03,a:.9});}}}   // 蛇行：螺旋
  else if(k==='toss'){for(let i=0;i<8;i++)fxSpawn({tex:'star',col:'#ffe27a',x:x+(vr()-.5)*.6,y:y+(vr()-.3)*.6,z:z+(vr()-.5)*.6,s0:.08,s1:.35,life:.5,fade:'in-out',rot:vr()*6,spin:2});fxSpawn({tex:'ring',col:c,x,y,z,s0:.1,s1:1.4,life:.3,a:.8});}
  else if(k==='kill'){// 攔死：攔網手上一道閃電般的光柱＋地面大圈
    for(let i=0;i<7;i++)fxSpawn({tex:'glow',col:i%2?'#ffffff':c,x:x+(vr()-.5)*.2,y:y+.9-i*.35,z:z+(vr()-.5)*.2,s0:.5,s1:.1,life:.22+i*.02,a:1});
    fxSpawn({tex:'star',col:c,x,y,z,s0:.6,s1:3,life:.25,rot:vr()*6,spin:5,depth:false});fxSpawn({tex:'ring',flat:true,col:c,x:p.x,y:.04,z:p.z,s0:.5,s1:4,life:.6,a:.9});sparks(x,y,z,c,24,7);doShake(.5);}
  else if(k==='wall'){fxSpawn({tex:'ring',col:c,x,y,z,s0:.3,s1:2,life:.3,a:.9});sparks(x,y,z,c,14,5);}}

// 發動那一刻：腳下一道往上的光柱、地上一圈（每個技能用自己的顏色）
function activateFx(p,S2){const x=p.x,z=p.z,y0=p.y;
  for(let i=0;i<10;i++)fxSpawn({tex:'glow',col:i%3?S2.col:'#ffffff',x:x+(vr()-.5)*.25,y:y0+.1+i*.22,z:z+(vr()-.5)*.25,vy:2.5+vr()*1.5,drag:1.5,s0:.45-i*.02,s1:.05,life:.45+vr()*.2,a:.95});
  for(let i=0;i<2;i++)fxSpawn({tex:'ring',flat:true,col:i?'#ffffff':S2.col,x,y:.04,z,s0:.3,s1:2.6+i*1.2,life:.5+i*.15,a:.9-i*.3});
  sparks(x,y0+1,z,S2.col,14,4,1.6);}

// 持續型技能（鷹眼接球、銅牆防守、鐵壁攔網）身上的效果，加上一般的光環
export const SKA={t:0};
export function skillAura(dt){if(S.gfx<1||typeof fxSpawn!=='function')return;
  for(const p of WORLD.players){const was=WAS.get(p)||0,now=p.skSeq|0;WAS.set(p,now);if(p.skOn&&now>was){const S2=TS[p.skOn];if(S2){activateFx(p,S2);if(featAwake(p,S2.id))awakeFx(p,S2);}}}
  ballTrail(dt);SKA.t-=dt;if(SKA.t>0)return;SKA.t=.05;
  for(const p of WORLD.players){if(!p.skOn)continue;const S2=TS[p.skOn]||skOf(p);if(!S2)continue;const px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),py=lerp(p.oy,p.y,PRES.ALPHA),k=fxKey(S2);
    for(let i=0;i<3;i++){const a=rnd()*Math.PI*2,r=.28+rnd()*.18;fxSpawn({tex:'glow',col:S2.col,x:px+Math.cos(a)*r,y:py+.15+rnd()*1.5,z:pz+Math.sin(a)*r,vy:1+rnd()*.8,drag:1,s0:.26+rnd()*.1,s1:.03,life:.7+rnd()*.3,a:.95,depth:true});}
    if(featAwake(p,p.skOn))awakeAura(p,px,py,pz);
    if(rnd()<.5)fxSpawn({tex:'glow',col:'#ffffff',x:px,y:py+1,z:pz,s0:1.3,s1:1.1,life:.12,a:.18,depth:true}); // 身體周圍淡淡一層光
    p._skR=(p._skR||0)-1;if(p._skR<=0){p._skR=6;
      if(k==='guard')fxSpawn({tex:'ring',flat:true,col:S2.col,x:px,y:.04,z:pz,s0:2.4,s1:2.6,life:.35,a:.75});       // 銅牆：飛撲範圍的大圈
      else if(k==='eye')fxSpawn({tex:'ring',col:S2.col,x:px,y:py+1.6,z:pz,s0:.15,s1:.9,life:.35,a:.9});             // 鷹眼：頭上一圈一圈往外掃
      else fxSpawn({tex:'ring',flat:true,col:S2.col,x:px,y:.03,z:pz,s0:.5,s1:1.3,life:.5,a:.7});}
    if(k==='wall'&&Math.abs(px)<1.6){const side=px<0?-1:1;for(let i=0;i<2;i++)fxSpawn({tex:'glow',col:S2.col,x:side*.18,y:2.3+vr()*.9,z:pz+(vr()-.5)*1.4,s0:.35,s1:.2,life:.25,a:.55});}   // 鐵壁：網子上方一道光牆
    if(k==='eye'&&WORLD.ball&&Math.sign(WORLD.ball.x||1)===Math.sign(px||1))fxSpawn({tex:'glow',col:S2.col,x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,s0:.5,s1:.3,life:.12,a:.6});}}   // 鷹眼：球到自己這邊會被標亮

export function init_view_fx_skillFx(){
{const _f=HOOKS.fx2Frame;HOOKS.fx2Frame=function(dt){_f.apply(this,arguments);try{skillAura(dt);}catch(e){}};}
HOOKS.skillUse=skillUse$fn;
}
