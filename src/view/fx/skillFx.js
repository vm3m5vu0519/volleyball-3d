// 技能特效、身上光環
import { lerp, rnd } from '../../core/math.js';
import { S } from '../../model/settings.js';
import { predict } from '../../sim/ball/physics.js';
import { doShake, say, slowmo } from '../../sim/feedback.js';
import { HOOKS } from '../../sim/hooks.js';
import { PRES } from '../../sim/pres.js';
import { skOf } from '../../sim/skills/runtime.js';
import { WORLD } from '../../sim/world.js';
import { fxSpawn } from './particles.js';

export function skillFx(p,SK){if(!SK)return;const S2=skOf(p);
  HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,S2.col,30,6);doShake(.45);slowmo(.14);say(S2.name+'！',S2.col,true);
  if(SK==='precise'){WORLD.PC={};const L=predict(0);if(L)WORLD.ball.mark={x:L.x,z:L.z,c:S2.col};}}
export const SKA={t:0};
export function skillAura(dt){if(S.gfx<1||typeof fxSpawn!=='function')return;SKA.t-=dt;if(SKA.t>0)return;SKA.t=.05;
  for(const p of WORLD.players){if(!p.skOn)continue;const S2=skOf(p);if(!S2)continue;const px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),py=lerp(p.oy,p.y,PRES.ALPHA);
    for(let i=0;i<3;i++){const a=rnd()*Math.PI*2,r=.28+rnd()*.18;fxSpawn({tex:'glow',col:S2.col,x:px+Math.cos(a)*r,y:py+.15+rnd()*1.5,z:pz+Math.sin(a)*r,vy:1+rnd()*.8,drag:1,s0:.26+rnd()*.1,s1:.03,life:.7+rnd()*.3,a:.95,depth:true});}
    if(rnd()<.5)fxSpawn({tex:'glow',col:'#ffffff',x:px,y:py+1,z:pz,s0:1.3,s1:1.1,life:.12,a:.18,depth:true}); // 身體周圍淡淡一層光
    p._skR=(p._skR||0)-1;if(p._skR<=0){p._skR=6;fxSpawn({tex:'ring',flat:true,col:S2.col,x:px,y:.03,z:pz,s0:.5,s1:1.3,life:.5,a:.7});}}}

export function init_view_fx_skillFx(){
{const _f=HOOKS.fx2Frame;HOOKS.fx2Frame=function(dt){_f.apply(this,arguments);try{skillAura(dt);}catch(e){}};}

}
