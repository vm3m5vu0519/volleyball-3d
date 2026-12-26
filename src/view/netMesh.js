// 球網擺動
import { BR, NETH } from '../data/court.js';
import { FX } from './post.js';
import { TH, cam, renderer } from './renderer.js';

// 球在網子後面時，球附近的白網帶、網線、鋼索變淡（只在畫面上球周圍那一小圈），球不會被白帶切成兩半。球在網子前面時不動
const NF={uB:{value:null}};let _nv;
export function netFadeMat(m){if(!NF.uB.value)NF.uB.value=new TH.Vector4(0,0,1,0);m.transparent=true;m.onBeforeCompile=s=>{s.uniforms.uB=NF.uB;
  s.fragmentShader='uniform vec4 uB;\n'+s.fragmentShader.replace('#include <fog_fragment>','#include <fog_fragment>\n  if(uB.w>0.)gl_FragColor.a*=mix(1.,smoothstep(1.05,1.75,length(gl_FragCoord.xy-uB.xy)/uB.z)*.9+.1,uB.w);');};return m;}
export function netFade(mesh,behind){const u=NF.uB.value;if(!u)return;if(!behind||!mesh.visible){u.w=0;return;}_nv=_nv||[new TH.Vector3(),new TH.Vector2()];const v=_nv[0],z=renderer.getDrawingBufferSize(_nv[1]);cam.updateMatrixWorld();const d=v.copy(mesh.position).applyMatrix4(cam.matrixWorldInverse).z;v.copy(mesh.position).project(cam);if(d>-.3){u.w=0;return;}
  u.set((v.x+1)/2*z.x,(v.y+1)/2*z.y,mesh.scale.y*BR*1.15/-d/Math.tan(cam.fov*Math.PI/360)*z.y/2,1);}
// z：沿網子的位置；y：高度；s：力道（正負是方向，往 +x 為正）
export function netHit(z,y,s){const N=FX.net;if(!N)return;const ly=y-(NETH-.5);for(let i=0;i<N.d.length;i++){const dz=N.u[i]+z,dy=N.h[i]-ly,top=Math.max(0,(.5-N.h[i]))/1,f=Math.exp(-(dz*dz)/.5-(dy*dy)/.35)*Math.min(1,top*1.6);N.v[i]+=s*f;}N.act=2.5;}
export function netFrame(dt){const N=FX.net;if(!N||N.act<=0)return;N.act-=dt;dt=Math.min(dt,1/30);
  for(let i=0;i<N.d.length;i++){N.v[i]+=(-90*N.d[i]-5*N.v[i])*dt;N.d[i]+=N.v[i]*dt;N.P.setZ(i,N.d[i]);}
  N.P.needsUpdate=true;}
