// HUD：超能力排球（暫時版）的能量圈（右下角）和場地事件的小圖示（比分牌旁邊）
import { PWC, PWE, PWR } from '../../data/powers.js';
import { TCH } from '../../input/devices.js';
import { k1 } from '../../input/keys.js';
import { WORLD } from '../../sim/world.js';
import { drawBallGlyph } from './ball.js';
import { T2, keyGlyph } from './draw.js';

const PWP={};const pathOf=(k,d)=>PWP[k]||(PWP[k]=new Path2D(d));
// 圖示（24×24 的路徑）畫在 (x,y)、寬 s
export function pwIcon(g,k,d,x,y,s,col){g.save();g.translate(x-s/2,y-s/2);g.scale(s/24,s/24);g.fillStyle=col;g.fill(pathOf(k,d));g.restore();}
// 能量圈：中間是自己的能力，外圈是能量；滿了整顆亮起來，準備好了（等扣球）轉圈
export function drawPw(g,cw,ch,sc){const p=WORLD.human,P=p&&PWR[p.pw];if(!P||TCH.on)return;
  const f=Math.min(1,p.pe/PWC.full),full=f>=1,r=30*sc,no=Math.max(0,.3-(WORLD.time-(p.pwNo||-9))),x=cw-42*sc+Math.sin(WORLD.time*60)*no*14*sc,y=ch-170*sc,on=full||p.pwA,pu=on?.75+.25*Math.sin(WORLD.time*7):1;
  g.save();if(on){g.shadowColor=P.col;g.shadowBlur=18*sc*pu;}g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=on?P.col:'rgba(8,22,30,.7)';g.fill();g.shadowBlur=0;
  g.lineWidth=6*sc;g.strokeStyle='rgba(8,22,30,.65)';g.beginPath();g.arc(x,y,r+4*sc,0,7);g.stroke();g.strokeStyle=on?'#ffffff':P.col;g.lineCap='round';g.beginPath();
  if(p.pwA){const a=WORLD.time*6;g.arc(x,y,r+4*sc,a,a+4.2);}else if(f>.01)g.arc(x,y,r+4*sc,-Math.PI/2,-Math.PI/2+f*Math.PI*2);g.stroke();g.restore();
  pwIcon(g,p.pw,P.ic,x,y,32*sc,on?'#ffffff':'rgba(255,255,255,.55)');if(!p.pwA)keyGlyph(g,k1('skill'),x,y+r+20*sc,1.15*sc);}
// 現在的場地事件：比分牌右邊（藍隊視角在左邊）一個小圓牌，外圈的五段＝再幾分換下一個
export function drawPwEv(g,cx,y,h,w,sc){const W=WORLD.pw,s=Math.max(sc,.95),x=cx+(WORLD.ME?-1:1)*(w+26*s),yy=y+h/2+1,r=17*s,done=(WORLD.score[0]+WORLD.score[1])%PWC.evN,E=W.ev&&PWE[W.ev];
  g.save();g.beginPath();g.arc(x,yy,r,0,7);g.fillStyle=E?E.col:'rgba(8,22,30,.6)';g.fill();g.lineWidth=3.5*s;for(let i=0;i<PWC.evN;i++){const a=-Math.PI/2+(i+.12)/PWC.evN*Math.PI*2,b=-Math.PI/2+(i+.88)/PWC.evN*Math.PI*2;g.strokeStyle=i<done?'#ffffff':'rgba(8,22,30,.55)';g.beginPath();g.arc(x,yy,r+4*s,a,b);g.stroke();}g.restore();
  if(!E)T2(g,'?',x,yy,18*s,'#ffffff');else if(W.ev==='big')drawBallGlyph(g,x,yy,r*.86);else if(E.ic)pwIcon(g,W.ev,E.ic,x,yy,22*s,'#141d2f');else T2(g,E.tx,x,yy,18*s,'#141d2f');}
