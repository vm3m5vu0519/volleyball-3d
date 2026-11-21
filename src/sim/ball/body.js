// 比賽中球撞到球員身體：身體用兩個膠囊（腳到骨盆、骨盆到肩膀）＋頭（球）近似，尺寸照畫面骨架（腿 0.9、骨盆 0.98、肩 1.49、頭 1.77 公尺）。
// 以前比賽中沒有身體碰撞，沒接到的扣球會直接從人身上穿過去、落在場外判出界；現在撞到身體就彈開，算那一隊碰了一次球。
// 用這一格球走過的整段線段判定（扣球一格飛 0.5 公尺，不會穿過去）。
import { clamp } from '../../core/math.js';
import { WORLD } from '../world.js';

// 半徑：軀幹前後半厚 0.13（畫面上手臂平台在身體前面 0.35 公尺，不會先撞到身體）、腿 0.1、頭 0.11
export const BODY={leg:.1,torso:.13,head:.11};
// 身體的幾段（世界座標）：[x1,y1,z1,x2,y2,z2,半徑]。接球姿勢上身前傾、蹲低；趴地／被打飛不算
export function bodyParts(p){if(p.dive>0||p.rec>0||p.stun>0)return null;
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),x=p.x,y=p.y,z=p.z,crouch=p.ready&&p.y<=0;
  const hip=crouch?.72:.95,lean=crouch?.24:.03,top=crouch?1.24:1.45,head=crouch?1.42:1.72,hf=crouch?.32:.05;
  return[[x,y+.12,z,x,y+hip-.08,z,BODY.leg],
    [x,y+hip,z,x+fx*lean,y+top,z+fz*lean,BODY.torso],
    [x+fx*hf,y+head,z+fz*hf,x+fx*hf,y+head,z+fz*hf,BODY.head]];}
// 兩條線段最近的點：回傳 [s, t, 距離²]（s 在第一段 0–1、t 在第二段 0–1）
export function segSeg(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz){
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=dx-cx,vy=dy-cy,vz=dz-cz,wx=ax-cx,wy=ay-cy,wz=az-cz;
  const a=ux*ux+uy*uy+uz*uz,b=ux*vx+uy*vy+uz*vz,c=vx*vx+vy*vy+vz*vz,d=ux*wx+uy*wy+uz*wz,e=vx*wx+vy*wy+vz*wz,D=a*c-b*b;
  let s,t;
  if(a<1e-9&&c<1e-9){s=t=0;}
  else if(a<1e-9){s=0;t=clamp(e/c,0,1);}
  else if(c<1e-9){t=0;s=clamp(-d/a,0,1);}
  else{s=D>1e-9?clamp((b*e-c*d)/D,0,1):0;t=(b*s+e)/c;if(t<0){t=0;s=clamp(-d/a,0,1);}else if(t>1){t=1;s=clamp((b-d)/a,0,1);}}
  const px=ax+ux*s-(cx+vx*t),py=ay+uy*s-(cy+vy*t),pz=az+uz*s-(cz+vz*t);
  return[s,t,px*px+py*py+pz*pz];}
// 這一格球（半徑 r，從 b.px→b.x）第一個撞到的身體：回傳 {p, s（球路上的比例）, n（法向量，從身體指向球）}，沒撞到回傳 null
export function bodyHitTest(b,r,skip){let best=null;
  if(b.px===undefined)return null;
  for(const p of WORLD.players){if(skip&&skip(p))continue;const P=bodyParts(p);if(!P)continue;
    // 先用包圍圓柱粗篩
    const hd=Math.min(Math.hypot(b.x-p.x,b.z-p.z),Math.hypot(b.px-p.x,b.pz-p.z));if(hd>1.6)continue;
    for(const q of P){const R=q[6]+r,[s,t,d2]=segSeg(b.px,b.py,b.pz,b.x,b.y,b.z,q[0],q[1],q[2],q[3],q[4],q[5]);if(d2>=R*R)continue;
      // 撞到的那一刻：沿球路往回退到剛好碰到表面（二分法）
      let lo=0,hi=s;for(let i=0;i<12;i++){const m=(lo+hi)/2,X=b.px+(b.x-b.px)*m,Y=b.py+(b.y-b.py)*m,Z=b.pz+(b.z-b.pz)*m,[,,e2]=segSeg(X,Y,Z,X,Y,Z,q[0],q[1],q[2],q[3],q[4],q[5]);if(e2<R*R)hi=m;else lo=m;}
      const m=hi;if(best&&best.s<=m)continue;
      const X=b.px+(b.x-b.px)*m,Y=b.py+(b.y-b.py)*m,Z=b.pz+(b.z-b.pz)*m,[,tt]=segSeg(X,Y,Z,X,Y,Z,q[0],q[1],q[2],q[3],q[4],q[5]);
      const cx=q[0]+(q[3]-q[0])*tt,cy=q[1]+(q[4]-q[1])*tt,cz=q[2]+(q[5]-q[2])*tt;let nx=X-cx,ny=Y-cy,nz=Z-cz;const L=Math.hypot(nx,ny,nz)||1;nx/=L;ny/=L;nz/=L;
      best={p,s:m,x:X,y:Y,z:Z,n:[nx,ny,nz],part:q===P[2]?'head':q===P[0]?'leg':'torso'};}}
  return best;}
// 反彈：相對於身體的速度沿法向量反彈（身體軟，恢復係數 0.35），切向保留 75%；球放回表面外面
export function bodyBounce(b,h,r){const p=h.p,[nx,ny,nz]=h.n,pvy=p.y>0?p.vy:0;
  const rvx=b.vx-p.vx,rvy=b.vy-pvy,rvz=b.vz-p.vz,vn=rvx*nx+rvy*ny+rvz*nz;
  if(vn<0){const tx=rvx-vn*nx,ty=rvy-vn*ny,tz=rvz-vn*nz,e=.35,k=.75;
    b.vx=p.vx+tx*k-e*vn*nx;b.vy=pvy+ty*k-e*vn*ny;b.vz=p.vz+tz*k-e*vn*nz;}
  b.x=h.x+nx*.002;b.y=h.y+ny*.002;b.z=h.z+nz*.002;return -vn;}
