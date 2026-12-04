// 電腦照「從使用者學到的打法」（data/learned.js）發球和扣球。設定「電腦學我的打法」（S.learnAI）：0 關、1 對手、2 隊友、3 全部。
import { LEARNED } from '../../data/learned.js';
import { M } from '../../data/court.js';
import { rnd } from '../../core/math.js';
import { S } from '../../model/settings.js';
import { WORLD, sd, team } from '../world.js';
export const learnOn=p=>{const v=+S.learnAI||0;if(!v||!p||p.human)return false;const mine=p.team===WORLD.ME;return v===3||(v===1&&!mine)||(v===2&&mine);};
export const learnSrvKind=()=>rnd()<LEARNED.srv.jf?'jf':'stand';
// 發球落點：底線兩角挑離接球的人比較遠的那一角
export function learnSrvAim(t){const L=LEARNED.srv,d=L.depth[0]+rnd()*(L.depth[1]-L.depth[0]),so=sd(1-t),o=team(1-t);let z=M.wid-L.edge[0]-rnd()*(L.edge[1]-L.edge[0]);
  const near=zz=>Math.min(9,...o.map(q=>Math.hypot(q.x-so*d,q.z-zz)));if(near(-z)>near(z)||(near(-z)===near(z)&&rnd()<.5))z=-z;return{d,z};}
// 扣球落點：照使用者的遠近比例抽一段、照斜線比例決定直線或斜線，再照「離防守的人多遠」抽籤（越空越常被選，但不是每次都挑最空的）
export function learnAtkAim(p){const A=LEARNED.atk,t=p.team,so=sd(1-t),opp=team(1-t).filter(q=>q.y<.3&&Math.abs(q.x)>1.2),r=rnd(),
    band=r<A.depthW[0]?[1,3]:r<A.depthW[0]+A.depthW[1]?[3,6]:[6,M.half-.6],cross=rnd()<A.cross,C=[];let sum=0;
  for(let d=band[0];d<=band[1]+1e-6;d+=.5)for(let z=-M.wid+.5;z<=M.wid-.5+1e-6;z+=.5){if((Math.abs(z-p.z)>1.5)!==cross)continue;
    const w=Math.exp(Math.min(9,...opp.map(q=>Math.hypot(q.x-so*d,q.z-z)))/A.tau);C.push({d,z,w});sum+=w;}
  if(!C.length)return null;let x=rnd()*sum;for(const c of C){x-=c.w;if(x<=0)return{d:c.d,z:c.z};}return{d:C[C.length-1].d,z:C[C.length-1].z};}
