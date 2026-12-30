// HUD：右下角（動作圖示、技能量表、發動中的技能、要球）
import { clamp } from '../../core/math.js';
import { TCH } from '../../input/devices.js';
import { k1 } from '../../input/keys.js';
import { firstGame } from '../../model/firstGame.js';
import { TS } from '../../model/loadout.js';
import { REQ_N } from '../../sim/actions/request.js';
import { skCost, skName, skOf } from '../../sim/skills/runtime.js';
import { WORLD } from '../../sim/world.js';
import { T2, icon, keyGlyph, rr } from './draw.js';
import { drawPw } from './power.js';

export function drawReq(g,cw,ch,sc,x1,y0){if(!WORLD.human||WORLD.human.role==='set'||!(WORLD.state==='play'||WORLD.state==='serve'))return;
  const called=!!WORLD.human.callOn,rt=WORLD.human.reqType||'auto'; // 叫球是切換的
  if(firstGame()&&!called)return;   // 第一場比賽先不寫要球說明
  if(TCH.on&&TCH.sim&&!called)return;   // 手機簡單排法：沒有叫球鍵，這行不顯示
  const tx=TCH.on?(called?`叫球中：${REQ_N[rt]}`:`要球：${REQ_N[rt]}`):called?`叫球中：${REQ_N[rt]}　${k1('call')} 關掉・${k1('stype')}／滾輪 換球種`:`要球：${REQ_N[rt]}　${k1('call')} 叫球（開／關）・${k1('stype')}／滾輪 換球種`;   // 觸控：按鍵提示不寫（畫面上有按鈕）
  g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,x1-tw+6*sc,y0-56*sc,tw,22*sc,11,called?'rgba(20,70,90,.85)':'rgba(8,22,30,.45)');
  T2(g,tx,x1-3*sc,y0-45*sc,12*sc,called?'#c9f0ff':'#cfe2ea','right');}
// 7) 右下角動作圖示（白色剪影＋按鍵），右邊一個橘色 Q 方塊，最右側是技能量表
export function drawActions(g,cw,ch,sc,F,tutH){
  if(!tutH&&!F){const srv=WORLD.state==='serve'&&WORLD.server===WORLD.human,acts=srv?['serve','jserve']:['spike','tip','dig','block'],keyOf={spike:'atk',tip:'tip',dig:'rcv',block:'block',serve:'atk',jserve:'atk'},
      bw2=56*sc,bh2=70*sc,y0=TCH.on?Math.max(104*sc,92):ch-bh2-8*sc,x1=cw-30*sc,x0=x1-acts.length*bw2-24*sc;
    const nowA=srv?'serve':WORLD.human.y>0?(WORLD.ball.lastTeam!==WORLD.ME&&Math.abs(WORLD.human.x)<1.8?'block':'spike'):WORLD.state==='play'&&WORLD.ball.lastTeam!==WORLD.ME?'dig':'';
    if(!TCH.on)rr(g,x0-6*sc,y0-4*sc,x1-x0+8*sc,bh2+8*sc,4,'rgba(40,24,14,.45)');   // 觸控模式：動作按鈕在畫面上（input/touch.js），不畫鍵盤提示
    if(!TCH.on)acts.forEach((a,i)=>{const x=x0+i*bw2,on=a===nowA;if(on)rr(g,x,y0,bw2-4*sc,bh2,4,'rgba(255,214,150,.28)');icon(g,a,x+bw2/2-2*sc,y0+26*sc,20*sc,on);keyGlyph(g,k1(keyOf[a]),x+bw2/2-2*sc,y0+57*sc,1.15*sc,a==='jserve');});
    if(WORLD.pw){drawPw(g,cw,ch,sc);drawReq(g,cw,ch,sc,x1,y0);return;}   // 超能力排球：技能量表換成能量圈
    // 技能：量表＋按鍵（滿了會閃），發動中顯示技能名稱和剩餘秒數
    const SKD=skOf(WORLD.human),sk=WORLD.human.sk||0,full=!!SKD&&sk>=skCost(SKD),pul=full?.6+.4*Math.sin(WORLD.time*8):1,skc=SKD?SKD.col:'#ff7a1a';
    if(!TCH.on){rr(g,x1-19*sc,y0+18*sc,16*sc,16*sc,2,full||WORLD.human.skOn?skc:'rgba(255,255,255,.25)');T2(g,'★',x1-11*sc,y0+26*sc,11*sc,'#fff');keyGlyph(g,k1('skill'),x1-11*sc,y0+57*sc,1.15*sc);}
    const SK2=WORLD.human.eq2&&TS[WORLD.human.eq2];if(SK2&&!TCH.on){rr(g,x1-19*sc,y0-2*sc,16*sc,14*sc,2,sk>=skCost(SK2)?SK2.col:'rgba(255,255,255,.18)');keyGlyph(g,k1('skill2'),x1-11*sc,y0+5*sc,1*sc);}
    const gx=cw-20*sc,gy=ch*.69,gh=ch*.27,seg=(gh-6*sc)/3,stock=Math.floor(sk/100);if(!TCH.on)rr(g,gx,gy,14*sc,gh,2,'rgba(8,22,30,.55)');
    // 量表分三格（可以存 3 次）：存滿的格子亮、正在集的那格照比例
    if(!TCH.on)for(let i=0;i<3;i++){const f2=Math.max(0,Math.min(1,sk/100-i)),yb=gy+gh-3*sc-i*seg;if(f2>0){g.globalAlpha=f2>=1?pul:.75;rr(g,gx+3*sc,yb-(seg-2*sc)*f2,8*sc,(seg-2*sc)*f2,2,skc);g.globalAlpha=1;}}
    if(!TCH.on)T2(g,stock?'×'+stock:Math.floor(sk)+'%',gx+7*sc,gy-8*sc,11*sc,full?skc:'#eef6f7');
    if(SKD&&!(TCH.on&&TCH.sim&&!WORLD.human.skOn)){const ON=WORLD.human.skS?Object.keys(WORLD.human.skS).map(k=>TS[k]).filter(Boolean):[],tx=ON.length?`發動中：${ON.map(s=>skName(WORLD.human,s)+'（'+s.when+'）').join('、')}`:full||SK2&&sk>=skCost(SK2)?[[SKD,'skill'],[SK2,'skill2']].filter(([s])=>s&&sk>=skCost(s)).map(([s,key])=>`${TCH.on?'可以用':k1(key)} ${skName(WORLD.human,s)}`).join('　'):`技能：${skName(WORLD.human,SKD)}`;
      g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,x1-tw+6*sc,y0-30*sc,tw,22*sc,11,WORLD.human.skOn||full?'rgba(8,22,30,.78)':'rgba(8,22,30,.45)');
      T2(g,tx,x1-3*sc,y0-19*sc,12*sc,WORLD.human.skOn||full?skc:'#cfe2ea','right');}{const f=WORLD.human.kf,s=f&&TS[f.id],a=f?clamp(2.2-(WORLD.time-f.t),0,1):0;if(s&&a>0&&!s.act&&!TCH.sim){g.globalAlpha=a;g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const t='● '+s.name,tw=g.measureText(t).width+18*sc;rr(g,x1-tw+6*sc,y0-56*sc,tw,22*sc,11,'rgba(8,22,30,.7)');T2(g,t,x1-3*sc,y0-45*sc,12*sc,'#ffd23f','right');g.globalAlpha=1;}} /* 剛剛起作用的被動技能：只在右下角自己的技能列寫名字 */drawReq(g,cw,ch,sc,x1,y0);}
}
