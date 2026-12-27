// HUD：選擇列（舉球選人和球路、這球舉給誰、發球種類）
import { clamp, lerp } from '../../core/math.js';
import { ROLE } from '../../data/roles.js';
import { TCH } from '../../input/devices.js';
import { k1 } from '../../input/keys.js';
import { SERVEN, srvOrder } from '../../sim/actions/serve.js';
import { CUE_COL, CUE_TIP, SET_TN, SET_TYPES, hitCue, setCue, setPhase, setTarget, setTypeFor } from '../../sim/actions/set.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { pinMark } from './court.js';
import { T2, proj, rr } from './draw.js';
import { MSG_Y } from './msg.js';
import { JCUE } from '../jumpCue.js';

// 3b) 你是舉球手、這一球該你舉：準星對準的攻手頭上黃色標記，下方提示
export function drawSetHelp(g,cw,ch,sc){
  if(WORLD.human&&setPhase(WORLD.human)){const h=setTarget(WORLD.human);if(h){const q=proj(lerp(h.ox,h.x,PRES.ALPHA),h.y+2.55,lerp(h.oz,h.z,PRES.ALPHA),cw,ch);
      if(q.ok){pinMark(g,q.x,q.y,15*sc);
        g.save();g.strokeStyle='rgba(255,222,60,.95)';g.lineWidth=3*sc;g.beginPath();g.arc(q.x,q.y-15*sc*1.9,15*sc*1.35,0,7);g.stroke();g.restore();}
      const ty=setTypeFor(WORLD.human,h),pick=WORLD.human.setPick&&WORLD.human.setPick.s===WORLD.ball.passSer;
      if(q.ok)T2(g,SET_TN[ty],q.x,q.y-15*sc*3.6,13*sc,'#ffe46b');
      const tip=`托給：${h.ch.name}（${ROLE[h.role].name}）${pick?'':'・看準星'}　${TCH.on?'點「左」「中」「右」選人':`${k1('s1')}/${k1('s2')}/${k1('s3')} 選人　${k1('atk')} 舉球　${k1('tip')} 二次吊球`}`;
      g.font=`700 ${14*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tip).width+30;rr(g,cw/2-tw/2,ch*.78,tw,32*sc,16,'rgba(8,22,30,.78)');T2(g,tip,cw/2,ch*.78+16*sc,14*sc,'#ffe46b');
      // 攻擊方式：四格，目前選的亮起來；實際會打的方式（自動判斷或一傳太差改托）標在最後
      {const L=SET_TYPES,bw=64*sc,bh=26*sc,x0=cw/2-(L.length*bw)/2,y0=ch*.78+38*sc;rr(g,x0-8*sc,y0-4*sc,L.length*bw+16*sc,bh+8*sc,8,'rgba(8,22,30,.7)');
        L.forEach((t,i)=>{const on=(WORLD.human.setType||'auto')===t,x=x0+i*bw;if(on)rr(g,x+2*sc,y0,bw-4*sc,bh,6,'rgba(255,214,90,.9)');T2(g,SET_TN[t],x+bw/2,y0+bh/2+1,13*sc,on?'#1a1206':'#e6eef2');});
        T2(g,`${TCH.on?'':k1('stype')+'／滾輪 切換　→ '}這球：${SET_TN[ty]}${(WORLD.human.setType||'auto')!=='auto'&&ty!=='safe'&&ty!==WORLD.human.setType?'（這個位置打不到'+SET_TN[WORLD.human.setType]+'，改'+SET_TN[ty]+'）':''}`,cw/2,y0+bh+16*sc,12*sc,'#cfe2ea');}}}
  // 3c) 還沒輪到舉球時：顯示預先選好的下一球（可以在對方發球、進攻時就先決定）
  else if(WORLD.human&&WORLD.human.role==='set'&&(WORLD.state==='play'||WORLD.state==='serve')){const pk=WORLD.human.setPick&&WORLD.human.setPick.s===-1?(ROLE[WORLD.human.setPick.r]||{}).name:'看準星';
    const tx=`下一球：${SET_TN[WORLD.human.setType||'auto']}・${pk}${TCH.on?'':`　（${k1('stype')} 切換方式、${k1('s1')}/${k1('s2')}/${k1('s3')} 先選人）`}`;g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+24;rr(g,cw/2-tw/2,ch*.86,tw,24*sc,12,'rgba(8,22,30,.6)');T2(g,tx,cw/2,ch*.86+12*sc,12*sc,'#e6eef2');}
  // 3e) 舉球暗號（只有自己看得到）：一傳在飛的時候，AI 舉球員打算托給你什麼球路 → 照著助跑；地上的圈是打點（render.js）
  // 托出去之後：擊球點（空中一個圈＋地上的圈，球到那裡時你的手剛好在最高點）
  {const hc=hitCue(WORLD.human);if(hc){const col=CUE_COL[hc.type],q=proj(hc.x,hc.y,hc.z,cw,ch),q0=proj(hc.x,.03,hc.z,cw,ch);
    if(q.ok){const q2=proj(hc.x,hc.y+.35,hc.z,cw,ch),r=clamp(Math.abs(q2.y-q.y),8,40),pl=1+.12*Math.sin(WORLD.time*12);g.save();g.strokeStyle=col;g.lineWidth=3*sc;g.globalAlpha=.95;
      g.beginPath();g.arc(q.x,q.y,r*pl,0,Math.PI*2);g.stroke();if(q0.ok){g.setLineDash([4*sc,5*sc]);g.lineWidth=1.5*sc;g.globalAlpha=.6;g.beginPath();g.moveTo(q.x,q.y+r);g.lineTo(q0.x,q0.y);g.stroke();g.setLineDash([]);}
      g.globalAlpha=1;T2(g,`${SET_TN[hc.type]||''} ${hc.t.toFixed(1)}s`,q.x,q.y-r-(JCUE.show?26:10)*sc,13*sc,col);g.restore();}}} /* 起跳時機圈套在外面的時候，球路的字往上讓一點 */
}
export function drawSetCue(g,cw,ch,sc,tutH){
  {const cu=tutH?null:setCue(WORLD.human);if(cu){const big=!cu.other,col=big?CUE_COL[cu.type]:'#e6eef2';
    const tx=big?`這球會舉給你：${SET_TN[cu.type]}`:`這球會舉給${ROLE[cu.other.role].name}（${SET_TN[cu.type]}）`;
    g.font=`800 ${(big?18:13)*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+34*sc,y0=Math.max(ch*.17,(MSG_Y+20)*sc);rr(g,cw/2-tw/2,y0,tw,(big?34:26)*sc,14,big?'rgba(8,22,30,.82)':'rgba(8,22,30,.55)');
    if(big){g.save();g.strokeStyle=col;g.lineWidth=2*sc;g.beginPath();g.roundRect(cw/2-tw/2,y0,tw,34*sc,14);g.stroke();g.restore();}
    T2(g,tx,cw/2,y0+(big?17:13)*sc,(big?18:13)*sc,col);
    if(big){const tp=CUE_TIP[cu.type];g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const w2=g.measureText(tp).width+24*sc;rr(g,cw/2-w2/2,y0+38*sc,w2,22*sc,11,'rgba(8,22,30,.65)');T2(g,tp,cw/2,y0+49*sc,12*sc,'#eef6f7');}}}
}
// 3d) 輪到你發球：發球類型四格（R／滾輪切換）
export function drawSrvPick(g,cw,ch,sc,tutH){
  if(!tutH&&WORLD.human&&WORLD.state==='serve'&&WORLD.server===WORLD.human&&WORLD.ball&&!WORLD.ball.toss){const L=srvOrder(WORLD.human),cur=WORLD.human.srvType||'stand',tz=TCH.on?Math.max(sc,1):sc,bw=(TCH.on?60:64)*tz,bh=26*tz,x0=cw/2-(L.length*bw)/2,y0=ch*.8;rr(g,x0-8*sc,y0-4*sc,L.length*bw+16*sc,bh+8*sc,8,'rgba(8,22,30,.7)');
    L.forEach((t,i)=>{const on=cur===t,x=x0+i*bw;if(on)rr(g,x+2*sc,y0,bw-4*sc,bh,6,'rgba(255,214,90,.9)');T2(g,SERVEN[t],x+bw/2,y0+bh/2+1,13*tz,on?'#1a1206':'#e6eef2');});
    if(!TCH.on){const hs=`${k1('stype')}／滾輪 切換　${k1('atk')} 拋球，再按一次打出去　${k1('mod')}＋${k1('atk')} 跳發　${k1('rcv')} 跳飄`;g.font=`700 ${13*sc}px "Noto Sans TC",sans-serif`;const hw=g.measureText(hs).width+24*sc;rr(g,cw/2-hw/2,y0+bh+7*sc,hw,22*sc,11*sc,'rgba(8,22,30,.7)');T2(g,hs,cw/2,y0+bh+18*sc,13*sc,'#e6eef2');}}
}
