// 球的拖尾
import { lerp } from '../core/math.js';
import { PRES } from '../sim/pres.js';
import { BR } from '../data/court.js';
import { WORLD } from '../sim/world.js';
import { TH, cam, ctex, scene } from './renderer.js';
export let ribGeo, ribbon, ribCore, _ra, _rb, _rc;

export const RBN=22;const _hd={x:0,y:0,z:0};
export function updRibbon(col,wide=1){const T=WORLD.ball.trail,N=Math.min(T.length,RBN),P=ribGeo.attributes.position.array,base=T.length-N,U=ribGeo.attributes.uv.array;
  // 最前面那一點用畫面上內插過的球位置，高更新率螢幕才不會一格一格跳、跑到球前面
  const B=WORLD.ball,al=PRES.ALPHA,hd=_hd;hd.x=lerp(B.ox??B.x,B.x,al);hd.y=lerp(B.oy??B.y,B.y,al);hd.z=lerp(B.oz??B.z,B.z,al);const at=k=>k>=N-1?hd:T[base+k];
  for(let i=0;i<RBN;i++){const k=Math.min(i,N-1),t=at(k),tn=at(Math.min(k+1,N-1)),tp=at(Math.max(k-1,0));
    _ra.set(tn.x-tp.x,tn.y-tp.y,tn.z-tp.z).normalize();_rb.set(t.x-cam.position.x,t.y-cam.position.y,t.z-cam.position.z);_rc.crossVectors(_ra,_rb).normalize();const f=k/(N-1||1),w=BR*1.2*wide*Math.pow(f,.7);U[i*4]=U[i*4+2]=f;
    P[i*6]=t.x+_rc.x*w;P[i*6+1]=t.y+_rc.y*w;P[i*6+2]=t.z+_rc.z*w;P[i*6+3]=t.x-_rc.x*w;P[i*6+4]=t.y-_rc.y*w;P[i*6+5]=t.z-_rc.z*w;}
  ribGeo.attributes.position.needsUpdate=true;ribGeo.attributes.uv.needsUpdate=true;ribbon.material.color.set(col);}

export function init_view_ribbon(){ribGeo=new TH.BufferGeometry();ribGeo.setAttribute('position',new TH.BufferAttribute(new Float32Array(RBN*6),3));{const idx=[];for(let i=0;i<RBN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}ribGeo.setIndex(idx);}
// 尾巴：外層是顏色（越後面越透明、越細），中間一條白色的芯，形狀比一整條單色清楚
{const u=new Float32Array(RBN*4);for(let i=0;i<RBN;i++){u[i*4+1]=0;u[i*4+3]=1;}ribGeo.setAttribute('uv',new TH.BufferAttribute(u,2));}
const fade=(y0,y1,p)=>ctex(128,32,(c,w,h)=>{for(let x=0;x<w;x++){c.fillStyle=`rgba(255,255,255,${Math.pow(x/w,p)})`;c.fillRect(x,h*y0,1,h*(y1-y0));}});
ribbon=new TH.Mesh(ribGeo,new TH.MeshBasicMaterial({color:'#ffffff',map:fade(0,1,.8),transparent:true,opacity:.75,side:TH.DoubleSide,depthWrite:false}));ribbon.frustumCulled=false;ribbon.renderOrder=2;scene.add(ribbon);
ribCore=new TH.Mesh(ribGeo,new TH.MeshBasicMaterial({color:'#ffffff',map:fade(.36,.64,1.4),transparent:true,opacity:.9,side:TH.DoubleSide,depthWrite:false}));ribCore.frustumCulled=false;ribCore.renderOrder=3;ribbon.add(ribCore);
_ra=new TH.Vector3();_rb=new TH.Vector3();_rc=new TH.Vector3();
}
