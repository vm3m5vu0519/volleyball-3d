// HUD：跟球有關的指標（擊球圈、準星、球在畫面外的水滴）
import { lerp } from '../../core/math.js';
import { BR, BUMPY, HANDUP, OVERY } from '../../data/court.js';
import { BALLV } from '../size.js';
import { mouse } from '../../input/devices.js';
import { srvHand } from '../../sim/actions/serve.js';
import { setPhase } from '../../sim/actions/set.js';
import { predict } from '../../sim/ball/physics.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { pwHide } from '../../sim/modes/power.js';
import { _v, proj } from './draw.js';
import { cam } from '../renderer.js';
import { showAim } from '../trajectory.js';

// 1) 擊球圈：輪到你打的球（來球、托給你的球、發球拋起的球）外面套一圈發光的黃框；進到擊球範圍時框變粗、變亮
export function drawHitRing(g,cw,ch,sc){
  if(WORLD.pw&&pwHide())return;   // 超能力排球：對手的分身球還分不出真假
  const bs=ballScreen(cw,ch);
  if(bs&&mineToHit()){const hot=hitWindow(),pl=.75+.25*Math.sin(WORLD.time*10),r=bs.r*1.45+3*sc;
    g.save();g.shadowColor='rgba(255,230,60,.95)';g.shadowBlur=(hot?18:10)*sc;g.strokeStyle=hot?'rgba(255,248,170,1)':`rgba(255,226,40,${.85*pl})`;g.lineWidth=Math.max(2.5,(hot?.38:.24)*bs.r);
    g.beginPath();g.arc(bs.x,bs.y,r,0,7);g.stroke();g.restore();}
}
// 2) 準星：畫面中央一個細的白色大圓（只有發球、扣球、吊球這些能瞄準的時候出現）
export function drawAim(g,cw,ch,sc){
  mouse.x=cw/2;mouse.y=ch/2;
  //   現在扣球、發球都照準星瞄準落點：改成精準的十字準星（中心點＋四條短線），實際落點另外畫在對方場地上（render.js 的 aimM）
  if(showAim()){const cx=cw/2,cy=ch/2,a=ch*.012,b=ch*.032;g.save();g.lineCap='round';
    for(const [lw,col] of [[4*sc,'rgba(8,22,30,.55)'],[1.8*sc,'rgba(255,255,255,.95)']]){g.strokeStyle=col;g.lineWidth=lw;g.beginPath();
      g.moveTo(cx-b,cy);g.lineTo(cx-a,cy);g.moveTo(cx+a,cy);g.lineTo(cx+b,cy);g.moveTo(cx,cy-b);g.lineTo(cx,cy-a);g.moveTo(cx,cy+a);g.lineTo(cx,cy+b);g.stroke();}
    g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(cx,cy,1.8*sc,0,7);g.fill();g.restore();}
}
// 5) 球不在畫面裡：邊緣出現白色水滴形的球圖示，尖端指向球
export function drawBallPin(g,cw,ch,sc){
  if(WORLD.pw&&pwHide())return;
  if(WORLD.state==='play'||WORLD.state==='serve'){_v.set(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z).project(cam);const behind=_v.z>1;let nx=_v.x,ny=_v.y;if(behind){nx=-nx;ny=-ny;if(Math.abs(ny)<.5)ny=-1;}
    if(behind||Math.abs(nx)>1||Math.abs(ny)>1){const m=Math.max(Math.abs(nx)/.92,Math.abs(ny)/.86,1e-3),ex=(nx/m+1)/2*cw,ey=(1-ny/m)/2*ch,ang=Math.atan2(ey-ch/2,ex-cw/2);ballPin(g,ex,ey,ang,15*sc);}}
}
// 球在畫面上的位置和半徑
export function ballScreen(cw,ch){if(!WORLD.ball)return null;const bx=lerp(WORLD.ball.ox,WORLD.ball.x,PRES.ALPHA),by=lerp(WORLD.ball.oy,WORLD.ball.y,PRES.ALPHA),bz=lerp(WORLD.ball.oz,WORLD.ball.z,PRES.ALPHA);const q=proj(bx,by,bz,cw,ch);if(!q.ok)return null;
  const d=cam.position.distanceTo(_v.set(bx,by,bz)),r=(BR*1.15*BALLV)/Math.max(.1,d)*(ch/2)/Math.tan(cam.fov*Math.PI/360);return{x:q.x,y:q.y,r:Math.max(4,r)};}
// 這顆球現在是不是輪到你打
export function mineToHit(){if(!WORLD.human)return false;
  if(WORLD.state==='serve')return WORLD.server===WORLD.human;
  if(WORLD.state!=='play')return false;
  if(WORLD.ball.lastTeam!==WORLD.ME&&WORLD.ball.call[WORLD.ME]===WORLD.human){const L=predict(BUMPY);return !!L&&L.t<1.1;}
  if(WORLD.ball.lastTeam===WORLD.ME&&WORLD.ball.touches===2&&WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter===WORLD.human)return true;
  if(setPhase(WORLD.human))return true;
  return false;}
export function hitWindow(){if(WORLD.state==='serve')return WORLD.ball.toss&&Math.abs(WORLD.ball.y-WORLD.human.y-srvHand(WORLD.human,WORLD.ball.tossKind))<.6;
  if(setPhase(WORLD.human)){const L=predict(OVERY);return !!L&&L.t<.4&&Math.hypot(L.x-WORLD.human.x,L.z-WORLD.human.z)<1.3;}
  if(WORLD.human.y>.15){const d=Math.hypot(WORLD.ball.x-WORLD.human.x,WORLD.ball.y-WORLD.human.y-HANDUP,WORLD.ball.z-WORLD.human.z);return d<1.2;}
  const L=predict(BUMPY);return !!L&&L.t<.35&&Math.hypot(L.x-WORLD.human.x,L.z-WORLD.human.z)<1.4;}
export function drawBallGlyph(g,x,y,r){g.fillStyle='#fff';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='rgba(70,80,96,.9)';g.lineWidth=Math.max(1,r*.12);g.beginPath();g.arc(x,y,r,0,7);g.stroke();
  g.beginPath();g.arc(x-r*.95,y+r*.1,r*1.05,-.95,.85);g.stroke();g.beginPath();g.arc(x+r*.35,y-r*1.15,r*1.05,1.15,2.55);g.stroke();g.beginPath();g.arc(x+r*.55,y+r*1.05,r*1.05,3.6,4.9);g.stroke();}
export function ballPin(g,x,y,ang,r){g.save();g.translate(x,y);g.rotate(ang+Math.PI/2);g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(0,0,r,Math.PI*.15,Math.PI*.85,true);g.lineTo(0,r*1.75);g.closePath();
  g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=4;g.fill();g.restore();g.save();drawBallGlyph(g,x,y,r*.72);g.restore();}
