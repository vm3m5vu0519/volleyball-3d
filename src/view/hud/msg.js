// HUD：文字訊息（判定、得分原因、訓練說明、鎖定滑鼠的提示）
import { clamp } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { DRILLS } from '../../data/drills.js';
import { TCH, g3 } from '../../input/devices.js';
import { MATCH } from '../../sim/modes/config.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { T2, rr } from './draw.js';
import { pointLine } from '../pointLine.js';

export function drawTrain(g,cw,ch,sc){if(MATCH.mode!=='train'||MATCH.tut)return;   /* 首次遊玩教學有自己的畫面（ui/tutorial.js） */const D2=DRILLS[MATCH.drill],s=Math.ceil(MATCH.trainT),tx=`${D2.name}　剩 ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}　${D2.unit} ${MATCH.trainN}`;
  g.font=`800 ${15*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+28;rr(g,cw/2-tw/2,58*sc,tw,30*sc,15,'rgba(8,22,30,.75)');T2(g,tx,cw/2,73*sc,15*sc,'#ffd23f');}
// 固定的訊息位置：比分牌、賽點牌的正下方，一次只放一則（深色底、字不小於 15），其他提示都讓開
export const MSG_Y=122;
function msgPill(g,cw,sc,t,col,al=1){const z=Math.max(15,17*sc),y=MSG_Y*sc;g.save();g.globalAlpha=al;g.font=`700 ${z}px "Noto Sans TC",sans-serif`;const w=Math.min(cw-20,g.measureText(t).width+26),h=z*1.65;rr(g,cw/2-w/2,y-h/2,w,h,h/2,'rgba(8,18,30,.78)');T2(g,t,cw/2,y+1,z,col);g.restore();}
// 判定文字：一行小字
export function drawMsgs(g,cw,ch,sc,F,tutH){
  {const me=WORLD.human&&WORLD.human.id,vis=PRES.msgs.filter(m=>(m.to===undefined||m.to===me)&&!(tutH&&(m.pt||/得分/.test(m.text)||MATCH.tut.k==='block'))&&!/^對手(打法|戰術)/.test(m.text)),m=WORLD.state!=='play'&&vis.filter(m=>m.pt).pop()||vis[vis.length-1];if(m&&m.pt&&!F)drawPoint(g,m,cw,ch,sc);else if(m&&!F){ /* 只給某位球員的訊息（要球、叫球）別人看不到 */msgPill(g,cw,sc,m.text,'#ffffff',clamp(m.t*2,0,1));}}   // 「對手戰術」「對手打法」寫在開賽的對手卡上，這裡不重複
}
// 6) 第一次進場的提示：鎖定滑鼠
export function drawLockHint(g,cw,ch,sc){
  if(document.pointerLockElement!==g3&&WORLD.state!=='point'&&!TCH.on){const hint='點一下畫面開始操作（滑鼠轉鏡頭）';g.font=`700 ${13*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(hint).width+28;rr(g,cw/2-tw/2,ch-50*sc,tw,30*sc,15,'rgba(8,22,30,.75)');T2(g,hint,cw/2,ch-35*sc,13*sc,'#eef6f7');}
}
// 得分的原因：一句白話＋哪一邊得分（同一個位置、同一行；文字見 view/pointLine.js）
function drawPoint(g,m,cw,ch,sc){const L=pointLine(m.pt,WORLD.ME,WORLD.human),f=Math.max(15,17*sc),y=MSG_Y*sc;g.save();g.globalAlpha=clamp(m.t*2,0,1);g.font=`700 ${f}px "Noto Sans TC",sans-serif`;
  const a=g.measureText(L.tx).width,b=g.measureText(L.res).width,gap=14*sc,x=cw/2-(a+gap+b)/2;rr(g,x-14*sc,y-f*.95,a+gap+b+28*sc,f*1.9,8*sc,'rgba(8,22,30,.72)');T2(g,L.tx,x,y,f,'#fff','left');T2(g,L.res,x+a+gap,y,f,COL[m.pt.w].ui,'left');g.restore();}
