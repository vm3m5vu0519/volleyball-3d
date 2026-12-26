// AI 讀攔網
import { skHas } from '../skills/runtime.js';
import { clamp, rnd } from '../../core/math.js';
import { SMARTR } from '../../data/balance.js';
import { D } from '../../data/difficulty.js';
import { HANDUP, M } from '../../data/court.js';
import { attackIQ, blockHalfWidth } from '../../model/mechanics.js';
import { BLK, blockZone } from '../duel/attackBlock.js';
import { WORLD, team } from '../world.js';

// 跟玩家一樣用同一套攔網牆資訊；讀得準不準看攻手能力（力量＋跳躍），所以王牌和成長過的球員更會找縫
// 讀「攔網陣型」：已經起跳或準備起跳、站在網前的攔網手，用他們跳到最高點時的手臂矩形來判斷
export function readRects(defT){const R=[];for(const b of team(defT)){if(b.stun>0||Math.abs(b.x)>1.3||!(b.y>.05||b.jumpAt>0))continue;
  const top=b.jumpH*.78+HANDUP+.36+(skHas(b,'wall')?.05:0),hw=blockHalfWidth(b)+(skHas(b,'wall')?.14:0);R.push({b,cz:b.z,hw,top,hb:top-BLK.handH,aw:hw*BLK.armK,apex:1,wall:skHas(b,'wall')});}return R;}
export function aiReadBlock(p,d,z,t){const R=readRects(1-t);if(!R.length)return{d,z,k:'noblock'};
  const hx=Math.abs(p.x)||.5,cross=zz=>p.z+(zz-p.z)*hx/(hx+d),aimFor=zc=>p.z+(zc-p.z)*(hx+d)/hx;
  const zc=cross(z),yc=WORLD.ball.y-WORLD.ball.y*hx/(hx+d)*.85,Z=blockZone(R,zc,yc);if(!Z)return{d,z,k:'clear'}; // 過網高度：從擊球點往落點直線下降估計
  const iq=clamp(attackIQ(p),.3,1.1);if(rnd()>(D(p).smart?Math.max(SMARTR.gap,.35+iq*.45):.35+iq*.45))return{d,z,k:'none'}; // 沒讀到就照原本的打
  const r=Z.r,roll=rnd();
  if(roll<.45){// 找縫：往攔網手外側（靠場中間或另一邊的空檔）
    const side=Math.abs(r.cz-r.hw-1)<Math.abs(r.cz+r.hw+1)?-1:1,tz=r.cz+side*(r.hw+.25+rnd()*.3);
    return{d,z:clamp(aimFor(tz),-M.wid+.5,M.wid-.5),k:'gap'};}
  if(roll<.8){// 打手出界：瞄外側手的外緣
    const out=Math.sign(r.cz)||1,tz=r.cz+out*r.hw*(.8+rnd()*.15);WORLD.ball.toolAim=true;
    return{d:Math.min(d,6),z:clamp(aimFor(tz),-M.wid-1,M.wid+1),k:'tool'};}
  return{d,z,k:'hard'};}
