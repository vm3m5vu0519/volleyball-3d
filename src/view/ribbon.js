// 球的拖尾
import { BR } from '../data/court.js';
import { WORLD } from '../sim/world.js';
import { TH, cam, scene } from './renderer.js';
export let ribGeo, ribbon, _ra, _rb, _rc;

export const RBN=22;
export function updRibbon(col){const T=WORLD.ball.trail,N=Math.min(T.length,RBN),P=ribGeo.attributes.position.array,base=T.length-N;
  for(let i=0;i<RBN;i++){const k=Math.min(i,N-1),t=T[base+k],tn=T[base+Math.min(k+1,N-1)],tp=T[base+Math.max(k-1,0)];
    _ra.set(tn.x-tp.x,tn.y-tp.y,tn.z-tp.z).normalize();_rb.set(t.x-cam.position.x,t.y-cam.position.y,t.z-cam.position.z);_rc.crossVectors(_ra,_rb).normalize();const w=BR*1.05*(k/(N-1||1));
    P[i*6]=t.x+_rc.x*w;P[i*6+1]=t.y+_rc.y*w;P[i*6+2]=t.z+_rc.z*w;P[i*6+3]=t.x-_rc.x*w;P[i*6+4]=t.y-_rc.y*w;P[i*6+5]=t.z-_rc.z*w;}
  ribGeo.attributes.position.needsUpdate=true;ribbon.material.color.set(col);}

export function init_view_ribbon(){ribGeo=new TH.BufferGeometry();ribGeo.setAttribute('position',new TH.BufferAttribute(new Float32Array(RBN*6),3));{const idx=[];for(let i=0;i<RBN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}ribGeo.setIndex(idx);}
ribbon=new TH.Mesh(ribGeo,new TH.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75,side:TH.DoubleSide,depthWrite:false,blending:TH.AdditiveBlending}));ribbon.frustumCulled=false;scene.add(ribbon);
_ra=new TH.Vector3();_rb=new TH.Vector3();_rc=new TH.Vector3();
}
