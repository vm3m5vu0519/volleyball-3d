// HUD 共用的畫法：場上的點換成畫面座標、描邊字、圓角底板、動作圖示、按鍵圖示
import { TH, cam } from '../renderer.js';

export let _v;
export function proj(x,y,z,cw,ch){_v.set(x,y,z).project(cam);return{x:(_v.x+1)/2*cw,y:(1-_v.y)/2*ch,ok:_v.z<1&&_v.z>-1};}
export function T2(g,s,x,y,size,col,align='center'){g.font=`700 ${size}px "Noto Sans TC",sans-serif`;g.textAlign=align;g.textBaseline='middle';g.lineWidth=Math.max(2.5,size/6);g.strokeStyle='rgba(6,18,24,.85)';g.lineJoin='round';if(col!=='#1a1206')g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y);}   // 深色字（亮底上選中的那格）不描黑邊，不然整塊糊掉
export function rr(g,x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
// 動作剪影（白色小人）
export function icon(g,a,x,y,s,on){g.save();g.translate(x,y);g.scale(s/12,s/12);g.strokeStyle=g.fillStyle=on?'#fff':'rgba(255,255,255,.88)';g.lineWidth=2.4;g.lineCap=g.lineJoin='round';
  const L=(...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();},H=(cx,cy,r=2.2)=>{g.beginPath();g.arc(cx,cy,r,0,7);g.fill();},B=(cx,cy)=>{g.lineWidth=1.4;g.beginPath();g.arc(cx,cy,2.4,0,7);g.stroke();g.lineWidth=2.4;};
  if(a==='spike'||a==='jserve'){H(1,-7);L(0,-4,-2,4);L(-2,4,-6,8,-5,11);L(-2,4,2,8,4,11);L(0,-3,5,-8,7,-11);L(0,-3,-5,-1);B(-7,-10);}
  else if(a==='tip'){H(1,-7);L(0,-4,-1,4);L(-1,4,-4,8,-4,11);L(-1,4,3,8,4,11);L(0,-3,2,-9,3,-12);L(0,-3,-4,0);B(6,-11);}
  else if(a==='dig'){H(-3,-5);L(-2,-2,2,4);L(2,4,-2,8,-1,11);L(2,4,7,7,8,11);L(-1,-1,6,1);B(9,-2);}
  else if(a==='block'){H(0,-5);L(0,-2,0,5);L(0,5,-3,11);L(0,5,3,11);L(0,-1,-3,-8,-3,-11);L(0,-1,3,-8,3,-11);g.lineWidth=1;L(-10,-6,10,-6);L(-10,-2,10,-2);for(let i=-9;i<=9;i+=4.5)L(i,-6,i,-2);}
  else if(a==='serve'){H(0,-7);L(0,-4,0,4);L(0,4,-3,11);L(0,4,3,11);L(0,-3,-4,-9);L(0,-3,4,0);B(-5,-12);}
  g.restore();}
// 按鍵圖示：滑鼠鍵畫成滑鼠，其他是小方塊字
export function keyGlyph(g,k,x,y,sc,shift){const mL=/滑鼠左鍵|左鍵/.test(k),mR=/滑鼠右鍵|右鍵/.test(k);g.save();
  if(mL||mR){const w=8*sc,h=11*sc;g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.2;rr(g,x-w/2,y-h/2,w,h,4*sc,'rgba(255,255,255,0)');g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,4*sc);g.stroke();
    g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.roundRect(mL?x-w/2:x,y-h/2,w/2,h*.42,[mL?4*sc:0,mL?0:4*sc,0,0]);g.fill();
    if(shift){g.font=`700 ${8*sc}px "Noto Sans TC",sans-serif`;g.textAlign='right';g.textBaseline='middle';g.fillText('⇧',x-w/2-2*sc,y);}}
  else{const t=k.length>2?k.slice(0,2):k;rr(g,x-7*sc,y-7*sc,14*sc,14*sc,2,'rgba(255,255,255,.85)');g.fillStyle='#1a1a1a';g.font=`700 ${9*sc}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y+.5);}
  g.restore();}
export function init_view_hud(){

_v=new TH.Vector3();
}
