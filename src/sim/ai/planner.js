// AI 進攻選擇、落點
import { clamp, rnd } from '../../core/math.js';
import { M } from '../../data/court.js';
import { aiToolShotWeight } from '../../model/mechanics.js';
import { aiMul } from '../../model/tune.js';
import { aiAim } from '../actions/aim.js';
import { blockRead } from '../actions/block.js';
import { is6 } from '../rules/rotation.js';

export const PLAN_N={short:'斜線短球',power:'重扣',deep:'長球',tool:'打手',tip:'吊球'};
export function aiPlan(p){const B=blockRead(p.team);
  const w=B.up&&B.air&&!B.late?{short:.12,power:.1,deep:.3,tool:aiToolShotWeight(p),tip:.2}:B.up&&!B.late?{short:.2,power:.3,deep:.25,tool:.1,tip:.15}:{short:.3,power:.45,deep:.2,tool:0,tip:.05};
  // 調整面板的進攻風格：積極＝多重扣、打手，消極＝多吊球、短球（預設倍率是 1，不改變原本的機率）
  const ag=aiMul(p,'atk',.4,1.8);if(ag!==1){w.power*=ag;w.tip/=ag;w.short/=ag;}
  let r=rnd()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){r-=w[k];if(r<=0)return{k,B};}return{k:'power',B};}
export function planAim(p,k,B){const t=p.team,cross=-Math.sign(p.z||1);
  if(k==='short')return{d:2+rnd()*1.6,z:cross*(1.5+rnd()*2.5)};
  if(k==='deep')return is6()?aiAim(t,true):{d:6.6+rnd()*1.4,z:clamp(p.z+(rnd()-.5)*2,-M.wid+.6,M.wid-.6)};
  if(k==='tool'&&B.b)return{d:5+rnd()*2,z:clamp(B.b.z+(rnd()<.5?-1:1)*.45,-M.wid,M.wid)};
  return aiAim(t);}
