// 軌跡預覽
import { BR, HANDUP } from '../data/court.js';
import { jumpSrv, srvPreview } from '../sim/actions/serve.js';
import { S } from '../model/settings.js';
import { predict, stepB } from '../sim/ball/physics.js';
import { WORLD, sd } from '../sim/world.js';
import { MATCH } from '../sim/modes/config.js';
import { TH, scene } from './renderer.js';
import { dummy, tmpC } from './scratch.js';
export let trjI;

// 球的預測軌跡：沿著未來的飛行路線畫一串點，顏色依落在哪一邊
export const TRJN=44;
export const _tb={x:0,y:0,z:0,vx:0,vy:0,vz:0};
export let srvGuide=null;
export const godOpp=()=>MATCH.mode==='free'&&MATCH.diff&&MATCH.diff[1-WORLD.ME]==='god';
// 發球輔助線：輪到你發球時（拋球前、拋球中）畫出時機完美時的球路，落點另外在 HUD 畫圈
function srvTraj(){const h=WORLD.human,B=WORLD.ball;if(!h||WORLD.state!=='serve'||WORLD.server!==h||!B)return srvGuide=null;
  const kind=B.toss?(jumpSrv(B.tossKind)&&h.y<=.2&&B.vy<0&&B.y<h.y+HANDUP?'stand':B.tossKind):(h.srvType||'stand');return srvGuide=srvPreview(h,kind);}
export function updTraj(){let n=0;const sg=srvTraj();if(sg){tmpC.set(sg.out?'#ff7a6a':'#ffffff');const P=sg.path,step=Math.max(1,Math.ceil(P.length/TRJN));
    for(let i=0;i<P.length&&n<TRJN;i+=step){const q=P[i];dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();trjI.setMatrixAt(n,dummy.matrix);trjI.setColorAt(n,tmpC);n++;}}
  // 修羅難度（2026-12-04 使用者：「修羅難度要不要不要顯示軌跡」）：對手打過來的球不畫軌跡線，要自己看球判斷；自己這隊碰過的球照常畫（暫時版）
  else if(S.traj&&WORLD.state==='play'&&WORLD.ball&&!(godOpp()&&WORLD.ball.lastTeam!==WORLD.ME)){Object.assign(_tb,{x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz});
  const L=predict(0),mine=L&&Math.sign(L.x)===sd(WORLD.ME);tmpC.set(mine?'#ffe14d':'#9fd8ff');
  for(let i=1;i<400&&n<TRJN;i++){stepB(_tb,1/60);if(_tb.y<=BR)break;if(i%3===0){dummy.position.set(_tb.x,_tb.y,_tb.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1.25-n/TRJN*.6);dummy.updateMatrix();trjI.setMatrixAt(n,dummy.matrix);trjI.setColorAt(n,tmpC);n++;}}}
  trjI.count=n;trjI.instanceMatrix.needsUpdate=true;if(trjI.instanceColor)trjI.instanceColor.needsUpdate=true;}
export const showAim=()=>WORLD.human&&((WORLD.state==='serve'&&WORLD.server===WORLD.human)||(WORLD.state==='play'&&WORLD.human.y>0&&WORLD.ball.lastTeam===WORLD.human.team&&WORLD.ball.touches>=1));

export function init_view_trajectory(){trjI=new TH.InstancedMesh(new TH.SphereGeometry(.035,8,6),new TH.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.9,depthWrite:false}),TRJN);trjI.frustumCulled=false;trjI.renderOrder=9;scene.add(trjI);
{const c=new TH.Color('#fff');for(let i=0;i<TRJN;i++)trjI.setColorAt(i,c);}
}
