// 碰球那一下：畫出來的星形、球後面的拖尾、時間停一下、鏡頭震一下
import { TH } from '../../view/renderer.js';
import { LB } from './state.js';

let lbHt=null;
const lbCalm=()=>document.body.dataset.anim==='0'||matchMedia('(prefers-reduced-motion:reduce)').matches;
function lbHitMake(){const u=1/408,mat=c=>new TH.MeshBasicMaterial({color:c,side:TH.DoubleSide,transparent:true,depthWrite:false}),n=13,star=new TH.Group();
  const burst=(r0,r1,c,i)=>{const p=[],at=(j,r)=>{const a=j/(2*n)*6.2832+.16*Math.sin(j*5.7);return[Math.cos(a)*r*u,Math.sin(a)*r*u,0];},rad=j=>(j%=2*n)%2?r0:r1*(.72+.28*Math.abs(Math.sin(j*2.3)));for(let j=0;j<2*n;j++)p.push(0,0,0,...at(j,rad(j)),...at(j+1,rad(j+1)));
    const g=new TH.BufferGeometry();g.setAttribute('position',new TH.Float32BufferAttribute(p,3));const m=new TH.Mesh(g,mat(c));m.renderOrder=6+i;m.position.z=i*.012;m.frustumCulled=false;star.add(m);};
  burst(98,262,'#1f1e22',0);burst(86,232,'#f0802e',1);burst(58,158,'#ffffff',2);star.visible=false;LB.sc.add(star);
  const tail=['#1f1e22','#ffffff'].map((c,i)=>{const g=new TH.BufferGeometry();g.setAttribute('position',new TH.Float32BufferAttribute(new Float32Array(9),3));const m=new TH.Mesh(g,mat(c));m.renderOrder=2+i;m.frustumCulled=false;m.visible=false;LB.sc.add(m);return m;});
  const v=()=>new TH.Vector3();lbHt={star,tail,last:v(),vel:v(),from:v(),a:v(),s:v(),e:v(),t:9,pw:0};}
export const lbHitRate=()=>lbHt&&!lbCalm()&&lbHt.t<.012*lbHt.pw?.16:1;
export function lbHitGo(pw){if(!lbHt)lbHitMake();const H=lbHt;H.t=0;H.pw=pw;H.from.copy(LB.ball.position);H.last.copy(H.from);H.vel.set(0,0,0);}
export function lbHitStep(dt){const H=lbHt;if(!H)return;H.t+=dt;if(H.t>0&&dt>0){H.vel.copy(LB.ball.position).sub(H.last).divideScalar(dt);H.last.copy(LB.ball.position);}}
export function lbHitDraw(){const H=lbHt;if(!H)return;const k=H.t/.13,B=LB.ball,C=LB.cam,S=H.star;S.visible=k<1&&H.pw>0;
  if(S.visible){S.position.copy(H.from).addScaledVector(H.s.subVectors(H.from,C.position).normalize(),.2);S.quaternion.copy(C.quaternion);S.scale.setScalar(H.pw*(.38+.44*Math.min(1,k*2.4))*(.35+.65*(1-Math.max(0,k-.35)/.65)));}
  const on=H.t>.03&&H.t<.34&&B.visible&&H.pw>0&&H.vel.length()>6;H.tail.forEach((m,i)=>{m.visible=on;if(!on)return;const l=Math.min(1.37,H.last.distanceTo(H.from)*.85)*(1-Math.max(0,H.t-.16)/.18),w=i?.059:.078;H.a.copy(H.vel).normalize();H.s.subVectors(C.position,B.position).cross(H.a).normalize();
    H.e.copy(B.position).addScaledVector(H.a,-l-(i?0:.04));const p=m.geometry.attributes.position,b=B.position;m.position.copy(b).sub(C.position).normalize().multiplyScalar(i?.005:.03);p.setXYZ(0,b.x+H.s.x*w,b.y+H.s.y*w,b.z+H.s.z*w);p.setXYZ(1,b.x-H.s.x*w,b.y-H.s.y*w,b.z-H.s.z*w);p.setXYZ(2,H.e.x,H.e.y,H.e.z);p.needsUpdate=true;});}
export const lbKnock=()=>!lbHt||lbCalm()||lbHt.t>.26?0:lbHt.pw*.032*Math.sin(lbHt.t*62)*(1-lbHt.t/.26)**2;
export function lbHitOff(){if(lbHt){lbHt.t=9;lbHt.star.visible=false;lbHt.tail.forEach(m=>{m.visible=false;});}}
