// HUD：畫在場上的標記（發球落點、王牌、攻手頭上、教學瞄準的半場、腳下的光環、連線名牌）
import { lerp } from '../../core/math.js';
import { COL, M } from '../../data/court.js';
import { NET } from '../../net/session.js';
import { rtcCount } from '../../net/transport.js';
import { tutAim } from '../../sim/modes/training.js';
import { PRES } from '../../sim/pres.js';
import { skOf } from '../../sim/skills/runtime.js';
import { WORLD, sd } from '../../sim/world.js';
import { T2, proj, rr } from './draw.js';
import { srvGuide } from '../trajectory.js';

// 發球輔助線的落點：地上一個圈（會出界時是紅色）
export function drawSrvMark(g,cw,ch,sc){const sg=srvGuide;if(!sg)return;const q=proj(sg.land.x,.03,sg.land.z,cw,ch);if(!q.ok)return;
  const q2=proj(sg.land.x+.45,.03,sg.land.z,cw,ch),r=Math.max(9,Math.abs(q2.x-q.x)),c=sg.out?'#ff7a6a':'#ffffff';g.save();g.strokeStyle=c;g.lineWidth=2.5*sc;g.globalAlpha=.9;
  g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();if(sg.out)T2(g,'出界',q.x,q.y-r*.6,12*sc,c);g.restore();}
export function drawSkillMark(g,cw,ch,sc){if(!WORLD.ball||!WORLD.ball.mark||WORLD.state!=='play')return;const m=WORLD.ball.mark,q=proj(m.x,.03,m.z,cw,ch);if(!q.ok)return;
  const q2=proj(m.x+.5,.03,m.z,cw,ch),r=Math.max(10,Math.abs(q2.x-q.x));g.save();g.strokeStyle=m.c;g.lineWidth=3*sc;g.globalAlpha=.9;
  g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(q.x-r*.6,q.y);g.lineTo(q.x+r*.6,q.y);g.moveTo(q.x,q.y-r*.25);g.lineTo(q.x,q.y+r*.25);g.stroke();g.restore();}
// 3) 對方攻手頭上的標記：白色圓圈加向下箭頭（看得出球會給誰打，好準備攔網）
export function drawAtkMark(g,cw,ch,sc){
  if(WORLD.state==='play'&&WORLD.ball.lastTeam===1-WORLD.ME&&WORLD.ball.touches===2&&WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter){const hh=WORLD.ball.setInfo.hitter,q=proj(lerp(hh.ox,hh.x,PRES.ALPHA),hh.y+2.55,lerp(hh.oz,hh.z,PRES.ALPHA),cw,ch);
    if(q.ok)pinMark(g,q.x,q.y,13*sc);}
}
// 教學的瞄準：對方場地要瞄的那半邊塗成橘色
export function drawTutAim(g,cw,ch,sc){
  {const s=tutAim();if(s){const o=sd(1-WORLD.ME),P=[[o*.3,s*.3],[o*M.half,s*.3],[o*M.half,s*M.wid],[o*.3,s*M.wid]].map(a=>proj(a[0],.03,a[1],cw,ch));if(P.every(q=>q.ok)){g.save();g.beginPath();P.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fillStyle=`rgba(255,122,26,${.3+.12*Math.sin(WORLD.time*6)})`;g.fill();g.strokeStyle='#fff';g.lineWidth=3*sc;g.stroke();g.restore();const c=proj(o*M.half*.55,.03,s*M.wid*.55,cw,ch);T2(g,'準星移到這裡',c.x,c.y,17*sc,'#fff');}}}
}
// 技能發動中的球員：腳下一圈淡淡的光環
export function drawRings(g,cw,ch,sc){
  for(const p of WORLD.players){if(!p.skOn)continue;const S2=skOf(p),px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),q=proj(px,.05,pz,cw,ch);if(!q.ok)continue;
    const q2=proj(px+.55,.05,pz,cw,ch),r=Math.max(8,Math.abs(q2.x-q.x));g.save();g.globalAlpha=.55+.25*Math.sin(WORLD.time*6);g.strokeStyle=S2.col;g.lineWidth=2.5*sc;g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();g.restore();}
  // 專精：有流派的球員腳下一圈代表色的光環（自己身上不畫）。頭上不顯示稱號、不喊招（2026-11-30 使用者：不用特別說明）
  for(const p of WORLD.players){if(!p.tcol&&!p.zone||p===WORLD.human)continue;const px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),q=proj(px,.04,pz,cw,ch);if(!q.ok)continue;
    const q2=proj(px+.42,.04,pz,cw,ch),q3=proj(px,.04,pz+.42,cw,ch),r=Math.max(8,Math.abs(q2.x-q.x),Math.abs(q3.x-q.x));g.save();g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.globalAlpha=p.zone?.6+.35*Math.sin(WORLD.time*9):.45;g.strokeStyle=p.zone?'#ffd23f':p.tcol;g.lineWidth=(p.zone?4:2)*sc;g.stroke();g.restore();
}
}
// 多人連線：其他真人玩家頭上顯示名字
export function drawNetTags(g,cw,ch,sc){
  if(NET.on)for(const p of WORLD.players){if(!p.pname||p===WORLD.human)continue;const q=proj(lerp(p.ox,p.x,PRES.ALPHA),lerp(p.oy,p.y,PRES.ALPHA)+2.05,lerp(p.oz,p.z,PRES.ALPHA),cw,ch);if(!q.ok)continue;
    g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(p.pname).width+14*sc;rr(g,q.x-tw/2,q.y-10*sc,tw,19*sc,9,'rgba(8,22,30,.7)');T2(g,p.pname,q.x,q.y,12*sc,COL[p.team].ui);}
  // 多人連線：左下角顯示自己的連線狀況（朋友覺得卡的時候可以直接看這行回報）
  //   成員：直連或經伺服器、畫面比房主晚幾毫秒（播放緩衝，照網路抖動自動調整）、抖動；房主：幾位成員是直連
  if(NET.on&&NET.started){const A=NET.au,n=Object.keys(NET.peers).length-1,d=rtcCount();let tx,c='#9fe8b0';
    if(NET.host)tx=`房主・直連 ${d}/${n} 人`;else{const b=Math.round(NET.buf||90);c=b<80?'#9fe8b0':b<130?'#ffe08a':'#ff9a8a';tx=`${d?'直連':'經伺服器'}・畫面延遲 ${b} 毫秒・抖動 ${A&&A.dev!==undefined?Math.round(A.dev):'?'} 毫秒`;}
    g.font=`700 ${11*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+14*sc;rr(g,8*sc,ch-28*sc,tw,19*sc,9,'rgba(8,22,30,.6)');T2(g,tx,15*sc,ch-18*sc,11*sc,c,'left');}
}
export function pinMark(g,x,y,r){g.save();g.shadowColor='rgba(255,255,255,.8)';g.shadowBlur=6;g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=r*.28;g.beginPath();g.arc(x,y-r*1.9,r,0,7);g.stroke();
  g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.moveTo(x-r*.55,y-r*.65);g.lineTo(x+r*.55,y-r*.65);g.lineTo(x,y+r*.15);g.closePath();g.fill();g.restore();}
