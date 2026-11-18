// 球網擺動
import { NETH } from '../data/court.js';
import { FX } from './post.js';

// z：沿網子的位置；y：高度；s：力道（正負是方向，往 +x 為正）
export function netHit(z,y,s){const N=FX.net;if(!N)return;const ly=y-(NETH-.5);for(let i=0;i<N.d.length;i++){const dz=N.u[i]+z,dy=N.h[i]-ly,top=Math.max(0,(.5-N.h[i]))/1,f=Math.exp(-(dz*dz)/.5-(dy*dy)/.35)*Math.min(1,top*1.6);N.v[i]+=s*f;}N.act=2.5;}
export function netFrame(dt){const N=FX.net;if(!N||N.act<=0)return;N.act-=dt;dt=Math.min(dt,1/30);
  for(let i=0;i<N.d.length;i++){N.v[i]+=(-90*N.d[i]-5*N.v[i])*dt;N.d[i]+=N.v[i]*dt;N.P.setZ(i,N.d[i]);}
  N.P.needsUpdate=true;}
