// HUD：攔網牆（對方站在網前的牆、自己起跳時蓋得到的範圍）
import { HANDUP, NETH } from '../../data/court.js';
import { blockHalfWidth, blockReach } from '../../model/mechanics.js';
import { stepB } from '../../sim/ball/physics.js';
import { BLK, blockRects } from '../../sim/duel/attackBlock.js';
import { jumpProf } from '../../sim/player/motion.js';
import { KP } from '../../sim/skills/kit.js';
import { WORLD, sd } from '../../sim/world.js';
import { BCUE, BC_ZONE } from '../blockCue.js';
import { proj } from './draw.js';

 // 上旋的下墜在過網後才算（瞄準和過網判定不受影響）
export function drawBlockWall(g,cw,ch,sc){BCUE.far=false;if(!WORLD.human||WORLD.state!=='play'||!WORLD.ball)return;
  const atk=WORLD.human.y>.2&&WORLD.ball.lastTeam===WORLD.human.team&&WORLD.ball.touches>=1||WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter===WORLD.human&&WORLD.ball.touches===2;
  if(!atk){drawMyBlock(g,cw,ch,sc);return;}const R=blockRects(1-WORLD.human.team);
  for(const r of R){const pts=[[r.cz-r.hw,r.top],[r.cz+r.hw,r.top],[r.cz+r.hw,r.hb],[r.cz-r.hw,r.hb]].map(([z,y])=>proj(0,y,z,cw,ch));
    if(pts.some(q=>!q.ok))continue;
    g.save();g.globalAlpha=r.wall?.5+.2*Math.sin(WORLD.time*10):.32;g.fillStyle=r.wall?'#7af0c0':'#ff5a4a';g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();
    g.globalAlpha=.8;g.strokeStyle=r.wall?'#bfffe6':'#ffb3a8';g.lineWidth=1.5*sc;g.stroke();
    // 外緣 45%（打手出界區）用虛線標出
    g.setLineDash([4*sc,4*sc]);for(const s of [-1,1]){const z=r.cz+s*r.hw*BLK.edge,a=proj(0,r.top,z,cw,ch),bq=proj(0,r.hb,z,cw,ch);if(a.ok&&bq.ok){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(bq.x,bq.y);g.stroke();}}
    g.setLineDash([]);
    const ar=[[r.cz-r.aw,r.hb],[r.cz+r.aw,r.hb],[r.cz+r.aw,NETH],[r.cz-r.aw,NETH]].map(([z,y])=>proj(0,y,z,cw,ch));
    if(!ar.some(q=>!q.ok)){g.globalAlpha=.18;g.fillStyle='#ff5a4a';g.beginPath();ar.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();}
    g.restore();}}
// 玩家自己的攔網框（對方進攻時）：在網前地上＝虛線預覽（跳到最高點時手的位置），起跳後＝實際判定用的手臂矩形
//   藍框＝手掌區（攔得住），上面細條＝指尖區，外側虛線＝邊緣（容易打手出界），下面淡色＝手臂區；左右淡虛線＝手會往球伸的範圍
//   對方扣出來之後，網面上標出球會穿過的位置：在框裡＝綠點
function poly(g,pts,cw,ch){const q=pts.map(([z,y])=>proj(0,y,z,cw,ch));if(q.some(v=>!v.ok))return false;g.beginPath();q.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));g.closePath();return true;}
function drawMyBlock(g,cw,ch,sc){const p=WORLD.human,b=WORLD.ball;BCUE.far=false;if(b.lastTeam===p.team||b.serve)return;
  let r=blockRects(p.team).find(x=>x.b===p),pre=false;
  if(!r){if(p.y>0||Math.abs(p.x)>BC_ZONE)return;
    // 離網超過 BLK.netX：這裡按跳會變成攔網跳，但手不算在網上（duel/attackBlock.js blockRects）→ 不畫預覽，改提醒靠近
    if(Math.abs(p.x)>BLK.netX){if(!p.human||Math.sign(b.x)===sd(p.team))return;const q=proj(0,NETH+.55,p.z,cw,ch);if(q.ok){BCUE.far=true;g.save();g.font=`900 ${20*sc}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=5*sc;g.strokeStyle='rgba(20,12,6,.8)';g.strokeText('再靠近網子',q.x,q.y);g.lineWidth=2.5*sc;g.strokeStyle='#ff7a1a';g.strokeText('再靠近網子',q.x,q.y);g.fillStyle='#fff';g.fillText('再靠近網子',q.x,q.y);g.restore();}return;}const hw=blockHalfWidth(p)+(KP(p,'blk').wide||0),top=jumpProf(p,0,'blk').hApex+HANDUP+.36;r={cz:p.z,hw,top,hb:top-BLK.handH,aw:hw*BLK.armK};pre=true;}
  const reach=blockReach(p),A=pre?.5:1;g.save();g.lineWidth=1.6*sc;
  if(!pre&&poly(g,[[r.cz-r.aw,r.hb],[r.cz+r.aw,r.hb],[r.cz+r.aw,NETH],[r.cz-r.aw,NETH]],cw,ch)){g.globalAlpha=.16;g.fillStyle='#4aa8ff';g.fill();}
  if(poly(g,[[r.cz-r.hw,r.top],[r.cz+r.hw,r.top],[r.cz+r.hw,r.hb],[r.cz-r.hw,r.hb]],cw,ch)){if(!pre){g.globalAlpha=.28;g.fillStyle='#4aa8ff';g.fill();}else g.setLineDash([5*sc,4*sc]);g.globalAlpha=.85*A;g.strokeStyle='#9fd4ff';g.stroke();g.setLineDash([]);}
  if(poly(g,[[r.cz-r.hw,r.top+BLK.tipH],[r.cz+r.hw,r.top+BLK.tipH],[r.cz+r.hw,r.top],[r.cz-r.hw,r.top]],cw,ch)){g.globalAlpha=.35*A;g.fillStyle='#d8eeff';g.fill();}
  g.setLineDash([4*sc,4*sc]);g.strokeStyle='#9fd4ff';
  for(const s of [-1,1]){g.globalAlpha=.7*A;const z=r.cz+s*r.hw*BLK.edge;if(poly(g,[[z,r.top],[z,r.hb]],cw,ch))g.stroke();
    g.globalAlpha=.3*A;const z2=r.cz+s*(r.hw+reach);if(poly(g,[[z2,r.top],[z2,r.hb]],cw,ch))g.stroke();}
  g.setLineDash([]);
  if(b.atk&&Math.sign(b.x)!==sd(p.team)){const c={...b};for(let i=0;i<120&&Math.sign(c.x)!==sd(p.team);i++)stepB(c,1/60);
    if(Math.sign(c.x)===sd(p.team)){const q=proj(0,c.y,c.z,cw,ch),inB=Math.abs(c.z-r.cz)<=r.hw+reach&&c.y<=r.top+BLK.tipH&&c.y>=NETH-.12;if(q.ok){g.globalAlpha=.95;g.fillStyle=inB?'#5cff8a':'#ffffff';g.beginPath();g.arc(q.x,q.y,5*sc,0,Math.PI*2);g.fill();}}}
  g.restore();}
