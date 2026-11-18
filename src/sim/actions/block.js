// 起跳攔網
import { WORLD, team } from '../world.js';

export function blockUp(t){return team(1-t).some(b=>b.y>.3&&Math.abs(b.x)<1.2&&Math.abs(b.z-WORLD.ball.z)<1.2);}
// AI 扣球決策（v7）：先看攔網（沒人／慢了／到位），再依權重選路線
export function blockRead(t){const bl=team(1-t).filter(b=>b.stun<=0&&Math.abs(b.x)<1.3&&Math.abs(b.z-WORLD.ball.z)<1.4);
  if(!bl.length)return{up:false};const b=bl[0],air=b.y>.3||b.loadT>0||b.jumpAt>0;return{up:true,air,late:!air||b.vy<-.5,b};}
