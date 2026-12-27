// 旋球
import { clamp, rnd } from '../../core/math.js';
import { INTENT } from '../intent.js';
import { hasT } from '../traits.js';

export function spinFrom(p,t){
  if(p.human){const[dx,dy]=INTENT.cur.spinNow();const s=clamp((p.spinReq||0)*.85+dx/220,-1,1),tp=clamp(.35+dy/260,0,1);p.spinReq=0;
    // 側旋方向換算到世界座標：攻擊方向往 so，滑鼠往右甩＝球往攻擊者的右邊彎
    return{s,t:tp};} // applySpin 的方向本身就跟著球速轉：s>0 一律往攻擊者的右邊彎（兩隊都一樣）
  if(hasT(p,'lefty'))return{s:-(.25+rnd()*.35),t:.25+rnd()*.35}; // 左撇子：側旋方向跟一般人相反（一般人偏右旋）
  return{s:(rnd()-.5)*.5,t:.25+rnd()*.35};}
export function applySpin(b,dt){if(!b.spS&&!b.spT)return;if(!b.spT)b.spT=0;const vh=Math.hypot(b.vx,b.vz);if(vh<1)return;
  // 力跟速度成正比（Magnus：F ∝ ω×v），快的扣球彎得明顯但飛得短，慢的球彎得多
  const v=Math.hypot(vh,b.vy),a=b.spS*.35*v;b.vx+=-b.vz/vh*a*dt;b.vz+=b.vx/vh*a*dt;
  if(Math.sign(b.x)!==b.spX)b.vy-=b.spT*.18*v*dt;}
