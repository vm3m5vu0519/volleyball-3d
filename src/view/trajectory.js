// 軌跡預覽
import { BR } from '../data/court.js';
import { S } from '../model/settings.js';
import { predict, stepB } from '../sim/ball/physics.js';
import { WORLD, sd } from '../sim/world.js';
import { TH, scene } from './renderer.js';
import { dummy, tmpC } from './scratch.js';
export let trjI;

// 球的預測軌跡：沿著未來的飛行路線畫一串點，顏色依落在哪一邊
export const TRJN=44;
export const _tb={x:0,y:0,z:0,vx:0,vy:0,vz:0};
export function updTraj(){let n=0;if(S.traj&&WORLD.state==='play'&&WORLD.ball){Object.assign(_tb,{x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz});
  const L=predict(0),mine=L&&Math.sign(L.x)===sd(WORLD.ME);tmpC.set(mine?'#ffe14d':'#9fd8ff');
  for(let i=1;i<400&&n<TRJN;i++){stepB(_tb,1/60);if(_tb.y<=BR)break;if(i%3===0){dummy.position.set(_tb.x,_tb.y,_tb.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1.25-n/TRJN*.6);dummy.updateMatrix();trjI.setMatrixAt(n,dummy.matrix);trjI.setColorAt(n,tmpC);n++;}}}
  trjI.count=n;trjI.instanceMatrix.needsUpdate=true;if(trjI.instanceColor)trjI.instanceColor.needsUpdate=true;}
export const showAim=()=>WORLD.human&&((WORLD.state==='serve'&&WORLD.server===WORLD.human)||(WORLD.state==='play'&&WORLD.human.y>0&&WORLD.ball.lastTeam===WORLD.human.team&&WORLD.ball.touches>=1));

export function init_view_trajectory(){trjI=new TH.InstancedMesh(new TH.SphereGeometry(.035,8,6),new TH.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.9,depthWrite:false}),TRJN);trjI.frustumCulled=false;trjI.renderOrder=9;scene.add(trjI);
{const c=new TH.Color('#fff');for(let i=0;i<TRJN;i++)trjI.setColorAt(i,c);}
}
