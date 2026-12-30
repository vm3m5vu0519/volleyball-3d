// HUD：比分牌、賽點、氣勢條、大賽標籤、贏球標題
import { clamp } from '../../core/math.js';
import { CAR_YEAR_N } from '../../data/career.js';
import { COL } from '../../data/court.js';
import { roundOf, tierOf } from '../../data/tournament.js';
import { CAR } from '../../model/career.js';
import { MATCH, realMatch } from '../../sim/modes/config.js';
import { school } from '../../sim/modes/tour.js';
import { gameOver } from '../../sim/rules/rally.js';
import { WORLD } from '../../sim/world.js';
import { drawFeats } from '../featHud.js';
import { TH, cam } from '../renderer.js';
import { matchPointTeam } from '../fx/marks.js';
import { T2, rr } from './draw.js';
import { drawPwEv } from './power.js';

// 比分牌下面那一行：大賽＝「地區預賽・第 3 場　對 青山高中」；生涯的正式比賽＝「生涯・第 4 週　對 青山高中」
export function matchTag(){const tu=school();if(!tu)return'';return MATCH.career?`生涯・${CAR.cur&&CAR.cur.year>1?CAR_YEAR_N[CAR.cur.year]:''}第 ${CAR.cur?CAR.cur.week:'?'} 週　對 ${tu.name}`:`${tierOf(MATCH.school).name}・${roundOf(MATCH.school)}　對 ${tu.name}`;}
// 整場（或這一局）最後一球打完的那幾秒：w＝贏的隊、win＝是不是我方、last＝整場結束了沒
export function finale(){if(WORLD.state!=='point'||!realMatch()||!gameOver())return null;const w=WORLD.score[0]>WORLD.score[1]?0:1,s=WORLD.sets||[0,0];return{w,win:w===WORLD.ME,last:lastPoint(w)};}
const lastPoint=t=>{const n=MATCH.sets||1;return n<=1||((WORLD.sets||[0,0])[t]|0)+1>=Math.ceil(n/2);};
// 贏球標題：隊伍色的斜帶從左邊掃進來，大字「勝利！」壓上去；放在畫面下半，不擋鏡頭裡慶祝的人
export function drawFinale(g,cw,ch,sc,F){const still=document.body.dataset.anim==='0',k=still?1:clamp((WORLD.stT-.3)/.3,0,1);if(k<=0)return;const e=1-Math.pow(1-k,3),H=Math.min(132*sc,ch*.27),y=ch*.66,sl=H*.32,x1=cw*1.1*e,fz=H*.66,tx=F.last?(F.win?'勝利！':'惜敗'):F.win?'拿下這一局！':'這一局先讓出';
  g.save();const par=(x,yy,h,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(-10,yy);g.lineTo(x+sl,yy);g.lineTo(x,yy+h);g.lineTo(-10,yy+h);g.closePath();g.fill();};
  par(x1*.98,y+H*.12,H,'rgba(10,15,26,.55)');par(x1,y,H,F.win?'#ff7a1a':'#2b3a55');par(x1*.94,y+H,H*.07,F.win?'#ffd23f':'#7f93b5');
  const z=1+(1-e)*.7;g.globalAlpha=k;g.translate(cw/2,y+H*.5);g.scale(z,z);g.transform(1,0,-.14,1,0,0);g.textBaseline='middle';g.lineJoin='round';
  const sco=`${WORLD.score[WORLD.ME]} - ${WORLD.score[1-WORLD.ME]}`;g.font=`900 ${fz}px "Noto Sans TC",sans-serif`;const w1=g.measureText(tx).width;g.font=`900 ${fz*.56}px "Barlow Condensed","Noto Sans TC",sans-serif`;const w2=g.measureText(sco).width,gap=fz*.4,x0=-(w1+gap+w2)/2;
  g.textAlign='left';g.font=`900 ${fz}px "Noto Sans TC",sans-serif`;g.fillStyle=F.win?'#1a0d02':'#0b1220';g.fillText(tx,x0+fz*.05,fz*.07);g.fillStyle='#fff';g.fillText(tx,x0,0);
  g.font=`900 ${fz*.56}px "Barlow Condensed","Noto Sans TC",sans-serif`;g.fillStyle=F.win?'#1a0d02':'#dfe8f6';g.fillText(sco,x0+w1+gap,fz*.08);g.restore();}
// 比分牌的動態：k＝賽點時放大的程度，p＝剛得分的數字跳一下
const BD={k:0,p:[0,0],s:[0,0],t:0};
// 4) 比分：上方中間兩塊斜切的隊伍色牌子，只有數字
export function drawBoard(g,cw,ch,sc,F,tutH){
  const now=performance.now(),bdt=Math.min(.05,(now-BD.t)/1000);BD.t=now;const mp=matchPointTeam();BD.k+=((mp>=0||F?1:0)-BD.k)*Math.min(1,bdt*7);for(const t of [0,1]){if(BD.s[t]!==WORLD.score[t]){BD.p[t]=WORLD.score[t]>BD.s[t]?1:0;BD.s[t]=WORLD.score[t];}BD.p[t]=Math.max(0,BD.p[t]-bdt*3.2);}
  {const bz=1+.32*BD.k,w=88*sc*bz,h=38*sc*bz,y=6,cx=cw/2,sl=9*sc*bz,panel=(x0,dir,col,txt)=>{g.beginPath();if(dir<0){g.moveTo(x0-w,y);g.lineTo(x0,y);g.lineTo(x0,y+h);g.lineTo(x0-w+sl,y+h);}else{g.moveTo(x0,y);g.lineTo(x0+w,y);g.lineTo(x0+w-sl,y+h);g.lineTo(x0,y+h);}g.closePath();
      const gr=g.createLinearGradient(x0+dir*w,y,x0,y);gr.addColorStop(0,col+'55');gr.addColorStop(1,col+'ee');g.fillStyle=gr;g.fill();const t=dir<0?0:1;T2(g,txt,x0+dir*w*.5,y+h/2+1,27*sc*bz*(1+.55*BD.p[t]*BD.p[t]),'#fff');};
    if(!tutH&&mp>=0){const e=8*sc;g.fillStyle='rgba(8,14,26,.72)';g.beginPath();g.moveTo(cx-w-e*3,0);g.lineTo(cx+w+e*3,0);g.lineTo(cx+w-sl+e*1.4,y+h+e);g.lineTo(cx-w+sl-e*1.4,y+h+e);g.closePath();g.fill();}   // 賽點：比分牌放大、後面墊一塊深色
    const fa=F?clamp(1.1-WORLD.stT,0,1)*4:1;   // 慶祝特寫時比分已經寫在標題上，比分牌讓開，不要壓到臉
    // 球飛到比分牌後面：牌子變淡，球才看得到
    {const b=WORLD.ball;let near=false;if(b&&(WORLD.state==='play'||b.toss)&&cam){const BV=BD.v||(BD.v=new TH.Vector3());BV.set(b.x,b.y,b.z).project(cam);const bx=(BV.x+1)/2*cw,by=(1-BV.y)/2*ch;near=BV.z<1&&Math.abs(bx-cx)<w+30*sc&&by<y+h+44*sc;}BD.b=(BD.b||0)+((near?1:0)-(BD.b||0))*Math.min(1,bdt*10);}
    if(!tutH&&fa>0){g.save();g.globalAlpha=Math.min(1,fa)*(1-.72*BD.b);panel(cx-1,-1,COL[0].shirt,String(WORLD.score[0]));panel(cx+1,1,COL[1].shirt,String(WORLD.score[1]));g.fillStyle='rgba(255,255,255,.8)';g.fillRect(cx-1,y,2,h);T2(g,'我們',cx+(WORLD.ME?1:-1)*(w+16*sc),y+h/2+1,Math.max(12,13*sc),'#fff');g.restore();
      // 賽點（局點）那一隊：金框一明一暗，分數下面掛「賽點」（大賽標籤往下讓）
      if(mp>=0){const d=mp?1:-1,xo=cx+d*w,pu=.65+.35*Math.sin(WORLD.time*5);g.save();g.globalAlpha=pu;g.strokeStyle='#ffd23f';g.lineWidth=3*sc;g.beginPath();g.moveTo(cx+d,y);g.lineTo(xo,y);g.lineTo(xo-d*sl,y+h);g.lineTo(cx+d,y+h);g.closePath();g.stroke();g.restore();
        const lz=Math.max(sc,1),bw=66*lz,x0=cx+d*w*.5-bw/2,y0=y+h+9*sc;g.fillStyle='#ffd23f';g.beginPath();g.roundRect(x0,y0,bw,25*lz,12*lz);g.fill();T2(g,lastPoint(mp)?'賽點':'局點',x0+bw/2,y0+13*lz,17*lz,'#1a1206');}}   /* 教學前幾關不計分 */
    // 氣勢條：比分牌下面，從中間往外長；爆發時變金色、閃動
    if(!F&&WORLD.mom&&realMatch())for(const t of [0,1]){const dir=t?1:-1,m=clamp(WORLD.mom[t]/100,0,1),on=WORLD.surge&&WORLD.surge[t]>0,bw=w-sl,by=y+h+2*sc,bh=5*sc;
      g.fillStyle='rgba(8,22,30,.7)';g.fillRect(dir<0?cx-2-bw:cx+2,by,bw,bh);g.fillStyle=on?(Math.sin(WORLD.time*10)>0?'#ffd23f':'#fff3b0'):COL[t].ui;const fw=bw*(on?1:m);g.fillRect(dir<0?cx-2-fw:cx+2,by,fw,bh);
      if(on){const mine=t===WORLD.ME,c=mine?'255,210,63':'255,80,80',a=.28+.12*Math.sin(WORLD.time*6),e=Math.min(cw,ch)*.09;g.save();for(const[x0,y0,x1,y1,rx,ry,rw,rh]of[[0,0,e,0,0,0,e,ch],[cw,0,cw-e,0,cw-e,0,e,ch],[0,ch,0,ch-e,0,ch-e,cw,e]]){const gr=g.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,`rgba(${c},${a})`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(rx,ry,rw,rh);}g.restore();}
      if(on)T2(g,'氣勢爆發',cx+dir*(w+34*sc),y+h/2+1,12*sc,'#ffd23f');}
    if(WORLD.pw&&!F)drawPwEv(g,cx,y,h,w,sc);   // 超能力排球：現在的場地事件
    if(!F)drawFeats(g,cw,ch,sc); // 場上解鎖的進度（左上角；view/featHud.js）
    const tu=school();
    const td=30*sc*(mp>=0?1:0);if(tu&&!F&&mp<0){const tx=matchTag();g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,cx-tw/2,y+h+10*sc+td,tw,19*sc,9,'rgba(8,22,30,.78)');T2(g,tx,cx,y+h+20*sc+td,12*sc,tu.col);}
    if((MATCH.sets||1)>1&&!F){const s=WORLD.sets||[0,0];T2(g,`第 ${WORLD.setNo||1} 局・局數 ${s[0]}：${s[1]}`,cx,y+h+(tu&&mp<0?40:18)*sc+td,11*sc,'#ffd23f');}}
}
