// 落地痕跡
import { HOOKS } from '../../sim/hooks.js';
import { WORLD, sd } from '../../sim/world.js';
import { FX } from '../post.js';
import { TH, scene } from '../renderer.js';
export let markG;

export function landMark(x,z,v){const m=new TH.Mesh(markG,new TH.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.0,depthWrite:false}));m.position.set(x,.015,z);m.scale.setScalar(.8+Math.min(1.2,v*.08));scene.add(m);FX.marks.push({m,t:0,a:Math.min(.55,.15+v*.03)});}
export function marksFrame(dt){for(let i=FX.marks.length-1;i>=0;i--){const k=FX.marks[i];k.t+=dt;const f=k.t<.08?k.t/.08:Math.max(0,1-(k.t-.08)/3.2);k.m.material.opacity=k.a*f;k.m.scale.multiplyScalar(1+dt*.25);
  if(f<=0&&k.t>.1){scene.remove(k.m);k.m.material.dispose();FX.marks.splice(i,1);}}}

export function init_view_fx_marks(){
// 落地痕跡：球落地處留下一圈淡淡的擦痕，幾秒後淡掉
markG=new TH.RingGeometry(.12,.3,24);markG.rotateX(-Math.PI/2);
// 得分時觀眾歡呼（得分隊伍那一側更熱烈）
{const _p=HOOKS.point;HOOKS.point=function(w,why){const was=WORLD.state;const r=_p.apply(this,arguments);if(was==='play'&&WORLD.state==='point'){FX.cheer=1;FX.cheerSide=sd(w);if(WORLD.lastLand)landMark(WORLD.lastLand.x,WORLD.lastLand.z,8);}return r;};}
}
