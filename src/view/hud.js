// HUD：比分、準星、提示、攔網牆、技能、要球、訓練
import { clamp, lerp } from '../core/math.js';
import { BR, BUMPY, COL, HANDUP, M, NETH, OVERY } from '../data/court.js';
import { tutAim } from '../sim/modes/training.js';
import { DRILLS } from '../data/drills.js';
import { ROLE } from '../data/roles.js';
import { TCH, g3, mouse } from '../input/devices.js';
import { k1 } from '../input/keys.js';
import { TS, pr } from '../model/loadout.js';
import { blockHalfWidth, blockReach } from '../model/mechanics.js';
import { NET } from '../net/session.js';
import { rtcCount } from '../net/transport.js';
import { REQ_N } from '../sim/actions/request.js';
import { SERVEN, srvOrder } from '../sim/actions/serve.js';
import { drawFeats } from './featHud.js';
import { JCUE, drawJumpCue } from './jumpCue.js';
import { BCUE, BC_ZONE, drawBlockCue } from './blockCue.js';
import { CUE_COL, CUE_TIP, SET_TN, SET_TYPES, hitCue, setCue, setPhase, setTarget, setTypeFor } from '../sim/actions/set.js';
import { predict, stepB } from '../sim/ball/physics.js';
import { jumpProf } from '../sim/player/motion.js';
import { BLK, blockRects } from '../sim/duel/attackBlock.js';
import { MATCH } from '../sim/modes/config.js';
import { SCHOOLS, roundOf, tierOf } from '../data/tournament.js';
import { CAR } from '../model/career.js';
import { PRES } from '../sim/pres.js';
import { POS_N, backRow, is6, overlapOf } from '../sim/rules/rotation.js';
import { SK_DUR, skName, skOf } from '../sim/skills/runtime.js';
import { WORLD, sd } from '../sim/world.js';
import { hctx, hudC } from './hudCanvas.js';
import { TH, cam } from './renderer.js';
import { showAim, srvGuide } from './trajectory.js';
export let _v;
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
    if(Math.abs(p.x)>BLK.netX){if(!p.human||backRow(p)||Math.sign(b.x)===sd(p.team))return;const q=proj(0,NETH+.55,p.z,cw,ch);if(q.ok){BCUE.far=true;g.save();g.font=`900 ${20*sc}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=5*sc;g.strokeStyle='rgba(20,12,6,.8)';g.strokeText('再靠近網子',q.x,q.y);g.lineWidth=2.5*sc;g.strokeStyle='#ff7a1a';g.strokeText('再靠近網子',q.x,q.y);g.fillStyle='#fff';g.fillText('再靠近網子',q.x,q.y);g.restore();}return;}const hw=blockHalfWidth(p)*(1+.04*pr(p,'b_reach')),top=jumpProf(p,0,'blk').hApex+HANDUP+.36;r={cz:p.z,hw,top,hb:top-BLK.handH,aw:hw*BLK.armK};pre=true;}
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
// 發球輔助線的落點：地上一個圈（會出界時是紅色）
export function drawSrvMark(g,cw,ch,sc){const sg=srvGuide;if(!sg)return;const q=proj(sg.land.x,.03,sg.land.z,cw,ch);if(!q.ok)return;
  const q2=proj(sg.land.x+.45,.03,sg.land.z,cw,ch),r=Math.max(9,Math.abs(q2.x-q.x)),c=sg.out?'#ff7a6a':'#ffffff';g.save();g.strokeStyle=c;g.lineWidth=2.5*sc;g.globalAlpha=.9;
  g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();if(sg.out)T2(g,'出界',q.x,q.y-r*.6,12*sc,c);g.restore();}
export function drawSkillMark(g,cw,ch,sc){if(!WORLD.ball||!WORLD.ball.mark||WORLD.state!=='play')return;const m=WORLD.ball.mark,q=proj(m.x,.03,m.z,cw,ch);if(!q.ok)return;
  const q2=proj(m.x+.5,.03,m.z,cw,ch),r=Math.max(10,Math.abs(q2.x-q.x));g.save();g.strokeStyle=m.c;g.lineWidth=3*sc;g.globalAlpha=.9;
  g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(q.x-r*.6,q.y);g.lineTo(q.x+r*.6,q.y);g.moveTo(q.x,q.y-r*.25);g.lineTo(q.x,q.y+r*.25);g.stroke();g.restore();}
export function drawAces(g,cw,ch,sc){for(const p of WORLD.players){if(!p.ace)continue;const q=proj(lerp(p.ox,p.x,PRES.ALPHA),lerp(p.oy,p.y,PRES.ALPHA)+(p.pname?2.4:2.1),lerp(p.oz,p.z,PRES.ALPHA),cw,ch);if(!q.ok)continue;
  T2(g,'★',q.x,q.y,15*sc,'#ffd23f');}}
export function drawReq(g,cw,ch,sc,x1,y0){if(!WORLD.human||WORLD.human.role==='set'||!(WORLD.state==='play'||WORLD.state==='serve'))return;
  const called=!!WORLD.human.callOn,rt=WORLD.human.reqType||'auto'; // 叫球是切換的
  if(TCH.on&&TCH.sim&&!called)return;   // 手機簡單排法：沒有叫球鍵，這行不顯示
  const tx=TCH.on?(called?`叫球中：${REQ_N[rt]}`:`要球：${REQ_N[rt]}`):called?`叫球中：${REQ_N[rt]}　${k1('call')} 關掉・${k1('stype')}／滾輪 換球種`:`要球：${REQ_N[rt]}　${k1('call')} 叫球（開／關）・${k1('stype')}／滾輪 換球種`;   // 觸控：按鍵提示不寫（畫面上有按鈕）
  g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,x1-tw+6*sc,y0-56*sc,tw,22*sc,11,called?'rgba(20,70,90,.85)':'rgba(8,22,30,.45)');
  T2(g,tx,x1-3*sc,y0-45*sc,12*sc,called?'#c9f0ff':'#cfe2ea','right');}
export function drawTrain(g,cw,ch,sc){if(MATCH.mode!=='train'||MATCH.tut)return;   /* 首次遊玩教學有自己的畫面（ui/tutorial.js） */const D2=DRILLS[MATCH.drill],s=Math.ceil(MATCH.trainT),tx=`${D2.name}　剩 ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}　${D2.unit} ${MATCH.trainN}`;
  g.font=`800 ${15*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+28;rr(g,cw/2-tw/2,58*sc,tw,30*sc,15,'rgba(8,22,30,.75)');T2(g,tx,cw/2,73*sc,15*sc,'#ffd23f');}
// 比分牌下面那一行：大賽＝「地區預賽・第 3 場　對 青山高中」；生涯的正式比賽＝「生涯・第 4 週　對 青山高中」
export function matchTag(){const tu=MATCH.mode==='tour'&&SCHOOLS[MATCH.school];if(!tu)return'';return MATCH.career?`生涯・第 ${CAR.cur?CAR.cur.week:'?'} 週　對 ${tu.name}`:`${tierOf(MATCH.school).name}・${roundOf(MATCH.school)}　對 ${tu.name}`;}
export function proj(x,y,z,cw,ch){_v.set(x,y,z).project(cam);return{x:(_v.x+1)/2*cw,y:(1-_v.y)/2*ch,ok:_v.z<1&&_v.z>-1};}
export const PIX='700 "Noto Sans TC","PingFang TC",sans-serif';
export function T2(g,s,x,y,size,col,align='center'){g.font=`700 ${size}px "Noto Sans TC",sans-serif`;g.textAlign=align;g.textBaseline='middle';g.lineWidth=Math.max(2.5,size/6);g.strokeStyle='rgba(6,18,24,.85)';g.lineJoin='round';g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y);}
export function rr(g,x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
export function drawHUD$fn(){
  const dpr=Math.min(devicePixelRatio||1,1.5),cw=innerWidth,ch=innerHeight;
  if(hudC.width!==Math.round(cw*dpr)||hudC.height!==Math.round(ch*dpr)){hudC.width=Math.round(cw*dpr);hudC.height=Math.round(ch*dpr);}
  const g=hctx;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,cw,ch);if(PRES.intro)return;   // 王牌登場特寫時畫面上的提示、廣播都不畫
  if(PRES.flash>0){g.fillStyle=`rgba(255,255,255,${PRES.flash*1.5})`;g.fillRect(0,0,cw,ch);}
  if(WORLD.state==='menu'||WORLD.state==='over'||!WORLD.ball)return;
  const sc=clamp(cw/1280,.7,1.3);
  const tutH=MATCH.mode==='train'&&!!MATCH.tut&&MATCH.tut.k!=='mini';   // 首次遊玩教學（迷你賽以外）：一關只教一個動作，其他按鍵提示（右下角動作圖示、技能量表、要球、暗號、發球種類）都不畫
  drawBlockWall(g,cw,ch,sc);drawSrvMark(g,cw,ch,sc);drawSkillMark(g,cw,ch,sc);   /* 2026-12-07 使用者：比賽中不要再用頭上的星星標王牌（drawAces 留著沒呼叫） */drawTrain(g,cw,ch,sc);
  // ---- 以下是畫面指標 ----
  // 1) 擊球圈：輪到你打的球（來球、托給你的球、發球拋起的球）外面套一圈發光的黃框；進到擊球範圍時框變粗、變亮
  const bs=ballScreen(cw,ch);
  if(bs&&mineToHit()){const hot=hitWindow(),pl=.75+.25*Math.sin(WORLD.time*10),r=bs.r*1.45+3*sc;
    g.save();g.shadowColor='rgba(255,230,60,.95)';g.shadowBlur=(hot?18:10)*sc;g.strokeStyle=hot?'rgba(255,248,170,1)':`rgba(255,226,40,${.85*pl})`;g.lineWidth=Math.max(2.5,(hot?.38:.24)*bs.r);
    g.beginPath();g.arc(bs.x,bs.y,r,0,7);g.stroke();g.restore();}
  // 2) 準星：畫面中央一個細的白色大圓（只有發球、扣球、吊球這些能瞄準的時候出現）
  mouse.x=cw/2;mouse.y=ch/2;
  //   現在扣球、發球都照準星瞄準落點：改成精準的十字準星（中心點＋四條短線），實際落點另外畫在對方場地上（render.js 的 aimM）
  if(showAim()){const cx=cw/2,cy=ch/2,a=ch*.012,b=ch*.032;g.save();g.lineCap='round';
    for(const [lw,col] of [[4*sc,'rgba(8,22,30,.55)'],[1.8*sc,'rgba(255,255,255,.95)']]){g.strokeStyle=col;g.lineWidth=lw;g.beginPath();
      g.moveTo(cx-b,cy);g.lineTo(cx-a,cy);g.moveTo(cx+a,cy);g.lineTo(cx+b,cy);g.moveTo(cx,cy-b);g.lineTo(cx,cy-a);g.moveTo(cx,cy+a);g.lineTo(cx,cy+b);g.stroke();}
    g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(cx,cy,1.8*sc,0,7);g.fill();g.restore();}
  // 3) 對方攻手頭上的標記：白色圓圈加向下箭頭（看得出球會給誰打，好準備攔網）
  if(WORLD.state==='play'&&WORLD.ball.lastTeam===1-WORLD.ME&&WORLD.ball.touches===2&&WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter){const hh=WORLD.ball.setInfo.hitter,q=proj(lerp(hh.ox,hh.x,PRES.ALPHA),hh.y+2.55,lerp(hh.oz,hh.z,PRES.ALPHA),cw,ch);
    if(q.ok)pinMark(g,q.x,q.y,13*sc);}
  // 3b) 你是舉球手、這一球該你舉：準星對準的攻手頭上黃色標記，下方提示
  if(WORLD.human&&setPhase(WORLD.human)){const h=setTarget(WORLD.human);if(h){const q=proj(lerp(h.ox,h.x,PRES.ALPHA),h.y+2.55,lerp(h.oz,h.z,PRES.ALPHA),cw,ch);
      if(q.ok){pinMark(g,q.x,q.y,15*sc);
        g.save();g.strokeStyle='rgba(255,222,60,.95)';g.lineWidth=3*sc;g.beginPath();g.arc(q.x,q.y-15*sc*1.9,15*sc*1.35,0,7);g.stroke();g.restore();}
      const ty=setTypeFor(WORLD.human,h),pick=WORLD.human.setPick&&WORLD.human.setPick.s===WORLD.ball.passSer;
      if(q.ok)T2(g,SET_TN[ty],q.x,q.y-15*sc*3.6,13*sc,'#ffe46b');
      const tip=`托給：${h.ch.name}（${ROLE[h.role].name}）${pick?'':'・看準星'}　${k1('s1')}/${k1('s2')}/${k1('s3')} 選人　${k1('atk')} 舉球　${k1('tip')} 二次吊球`;
      g.font=`700 ${14*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tip).width+30;rr(g,cw/2-tw/2,ch*.78,tw,32*sc,16,'rgba(8,22,30,.78)');T2(g,tip,cw/2,ch*.78+16*sc,14*sc,'#ffe46b');
      // 攻擊方式：四格，目前選的亮起來；實際會打的方式（自動判斷或一傳太差改托）標在最後
      {const L=SET_TYPES,bw=64*sc,bh=26*sc,x0=cw/2-(L.length*bw)/2,y0=ch*.78+38*sc;rr(g,x0-8*sc,y0-4*sc,L.length*bw+16*sc,bh+8*sc,8,'rgba(8,22,30,.7)');
        L.forEach((t,i)=>{const on=(WORLD.human.setType||'auto')===t,x=x0+i*bw;if(on)rr(g,x+2*sc,y0,bw-4*sc,bh,6,'rgba(255,214,90,.9)');T2(g,SET_TN[t],x+bw/2,y0+bh/2+1,13*sc,on?'#1a1206':'#e6eef2');});
        T2(g,`${TCH.on?'':k1('stype')+'／滾輪 切換　→ '}這球：${SET_TN[ty]}${(WORLD.human.setType||'auto')!=='auto'&&ty!=='safe'&&ty!==WORLD.human.setType?'（這個位置打不到'+SET_TN[WORLD.human.setType]+'，改'+SET_TN[ty]+'）':''}`,cw/2,y0+bh+16*sc,12*sc,'#cfe2ea');}}}
  // 3c) 還沒輪到舉球時：顯示預先選好的下一球（可以在對方發球、進攻時就先決定）
  else if(WORLD.human&&WORLD.human.role==='set'&&(WORLD.state==='play'||WORLD.state==='serve')){const pk=WORLD.human.setPick&&WORLD.human.setPick.s===-1?{oh:'左攻',mb:'中間',op:'右攻'}[WORLD.human.setPick.r]:'看準星';
    const tx=`下一球：${SET_TN[WORLD.human.setType||'auto']}・${pk}　（${k1('stype')} 切換方式、${k1('s1')}/${k1('s2')}/${k1('s3')} 先選人）`;g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+24;rr(g,cw/2-tw/2,ch*.86,tw,24*sc,12,'rgba(8,22,30,.6)');T2(g,tx,cw/2,ch*.86+12*sc,12*sc,'#e6eef2');}
  // 3e) 舉球暗號（只有自己看得到）：一傳在飛的時候，AI 舉球員打算托給你什麼球路 → 照著助跑；地上的圈是打點（render.js）
  // 托出去之後：擊球點（空中一個圈＋地上的圈，球到那裡時你的手剛好在最高點）
  {const hc=hitCue(WORLD.human);if(hc){const col=CUE_COL[hc.k],q=proj(hc.x,hc.y,hc.z,cw,ch),q0=proj(hc.x,.03,hc.z,cw,ch);
    if(q.ok){const q2=proj(hc.x,hc.y+.35,hc.z,cw,ch),r=clamp(Math.abs(q2.y-q.y),8,40),pl=1+.12*Math.sin(WORLD.time*12);g.save();g.strokeStyle=col;g.lineWidth=3*sc;g.globalAlpha=.95;
      g.beginPath();g.arc(q.x,q.y,r*pl,0,Math.PI*2);g.stroke();if(q0.ok){g.setLineDash([4*sc,5*sc]);g.lineWidth=1.5*sc;g.globalAlpha=.6;g.beginPath();g.moveTo(q.x,q.y+r);g.lineTo(q0.x,q0.y);g.stroke();g.setLineDash([]);}
      g.globalAlpha=1;T2(g,`${SET_TN[hc.type]||''} ${hc.t.toFixed(1)}s`,q.x,q.y-r-(JCUE.on?26:10)*sc,13*sc,col);g.restore();}}} /* 起跳時機圈套在外面的時候，球路的字往上讓一點 */
  // 教學的瞄準：對方場地要瞄的那半邊塗成橘色
  {const s=tutAim();if(s){const o=sd(1-WORLD.ME),P=[[o*.3,s*.3],[o*M.half,s*.3],[o*M.half,s*M.wid],[o*.3,s*M.wid]].map(a=>proj(a[0],.03,a[1],cw,ch));if(P.every(q=>q.ok)){g.save();g.beginPath();P.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fillStyle=`rgba(255,122,26,${.3+.12*Math.sin(WORLD.time*6)})`;g.fill();g.strokeStyle='#fff';g.lineWidth=3*sc;g.stroke();g.restore();const c=proj(o*M.half*.55,.03,s*M.wid*.55,cw,ch);T2(g,'準星移到這裡',c.x,c.y,17*sc,'#fff');}}}
  drawBlockCue(g,cw,ch,sc); // 攔網時機提示：畫面下方的縮圈＋「攔！」、起跳後的早晚回饋（view/blockCue.js）
  drawJumpCue(g,cw,ch,sc); // 起跳時機提示：往內縮的圈＋「跳！」、起跳後的早晚回饋（view/jumpCue.js；設定「起跳提示」關掉就不畫）
  {const cu=tutH?null:setCue(WORLD.human);if(cu){const big=!cu.other,col=big?CUE_COL[cu.k]:'#e6eef2';
    const tx=big?`暗號・給你：${cu.k==='back'?'後排攻擊':SET_TN[cu.type]}`:`暗號：${SET_TN[cu.type]} → ${ROLE[cu.other.role].name}`;
    g.font=`800 ${(big?18:13)*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+34*sc,y0=ch*.17;rr(g,cw/2-tw/2,y0,tw,(big?34:26)*sc,14,big?'rgba(8,22,30,.82)':'rgba(8,22,30,.55)');
    if(big){g.save();g.strokeStyle=col;g.lineWidth=2*sc;g.beginPath();g.roundRect(cw/2-tw/2,y0,tw,34*sc,14);g.stroke();g.restore();}
    T2(g,tx,cw/2,y0+(big?17:13)*sc,(big?18:13)*sc,col);
    if(big){const tp=CUE_TIP[cu.k];g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const w2=g.measureText(tp).width+24*sc;rr(g,cw/2-w2/2,y0+38*sc,w2,22*sc,11,'rgba(8,22,30,.65)');T2(g,tp,cw/2,y0+49*sc,12*sc,'#eef6f7');}}}
  // 3d) 輪到你發球：發球類型四格（R／滾輪切換）
  if(!tutH&&WORLD.human&&WORLD.state==='serve'&&WORLD.server===WORLD.human&&WORLD.ball&&!WORLD.ball.toss){const L=srvOrder(WORLD.human),cur=WORLD.human.srvType||'stand',bw=64*sc,bh=26*sc,x0=cw/2-(L.length*bw)/2,y0=ch*.7;rr(g,x0-8*sc,y0-4*sc,L.length*bw+16*sc,bh+8*sc,8,'rgba(8,22,30,.7)');
    L.forEach((t,i)=>{const on=cur===t,x=x0+i*bw;if(on)rr(g,x+2*sc,y0,bw-4*sc,bh,6,'rgba(255,214,90,.9)');T2(g,SERVEN[t],x+bw/2,y0+bh/2+1,13*sc,on?'#1a1206':'#e6eef2');});
    T2(g,TCH.on?'「球種」切換　「發球」發這一種':`${k1('stype')}／滾輪 切換　${k1('atk')} 發這一種　${k1('mod')}＋${k1('atk')} 跳發　${k1('rcv')} 跳飄`,cw/2,y0+bh+16*sc,12*sc,'#cfe2ea');}
  // 4) 比分：上方中間兩塊斜切的隊伍色牌子，只有數字
  {const w=76*sc,h=28*sc,y=6,cx=cw/2,sl=9*sc,panel=(x0,dir,col,txt)=>{g.beginPath();if(dir<0){g.moveTo(x0-w,y);g.lineTo(x0,y);g.lineTo(x0,y+h);g.lineTo(x0-w+sl,y+h);}else{g.moveTo(x0,y);g.lineTo(x0+w,y);g.lineTo(x0+w-sl,y+h);g.lineTo(x0,y+h);}g.closePath();
      const gr=g.createLinearGradient(x0+dir*w,y,x0,y);gr.addColorStop(0,col+'55');gr.addColorStop(1,col+'ee');g.fillStyle=gr;g.fill();T2(g,txt,x0+dir*w*.5,y+h/2+1,18*sc,'#fff');};
    if(!tutH){panel(cx-1,-1,COL[0].shirt,String(WORLD.score[0]));panel(cx+1,1,COL[1].shirt,String(WORLD.score[1]));g.fillStyle='rgba(255,255,255,.8)';g.fillRect(cx-1,y,2,h);}   /* 教學前幾關不計分 */
    // 氣勢條：比分牌下面，從中間往外長；爆發時變金色、閃動
    if(WORLD.mom&&MATCH.mode!=='train')for(const t of [0,1]){const dir=t?1:-1,m=clamp(WORLD.mom[t]/100,0,1),on=WORLD.surge&&WORLD.surge[t]>0,bw=w-sl,by=y+h+2*sc,bh=5*sc;
      g.fillStyle='rgba(8,22,30,.7)';g.fillRect(dir<0?cx-2-bw:cx+2,by,bw,bh);g.fillStyle=on?(Math.sin(WORLD.time*10)>0?'#ffd23f':'#fff3b0'):COL[t].ui;const fw=bw*(on?1:m);g.fillRect(dir<0?cx-2-fw:cx+2,by,fw,bh);
      if(on){const mine=t===WORLD.ME,c=mine?'255,210,63':'255,80,80',a=.28+.12*Math.sin(WORLD.time*6),e=Math.min(cw,ch)*.09;g.save();for(const[x0,y0,x1,y1,rx,ry,rw,rh]of[[0,0,e,0,0,0,e,ch],[cw,0,cw-e,0,cw-e,0,e,ch],[0,ch,0,ch-e,0,ch-e,cw,e]]){const gr=g.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,`rgba(${c},${a})`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(rx,ry,rw,rh);}g.restore();}
      if(on)T2(g,'氣勢爆發',cx+dir*(w+34*sc),y+h/2+1,12*sc,'#ffd23f');}
    drawFeats(g,cw,ch,sc); // 場上解鎖的進度（左上角；view/featHud.js）
    const tu=MATCH.mode==='tour'&&SCHOOLS[MATCH.school];
    if(tu){const tx=matchTag();g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,cx-tw/2,y+h+10*sc,tw,19*sc,9,'rgba(8,22,30,.78)');T2(g,tx,cx,y+h+20*sc,12*sc,tu.col);}
    if((MATCH.sets||1)>1){const s=WORLD.sets||[0,0];T2(g,`第 ${WORLD.setNo||1} 局・局數 ${s[0]}：${s[1]}`,cx,y+h+(tu?40:18)*sc,11*sc,'#ffd23f');}}
  // 4b) 6 人制：你現在的位置號碼、前後排；發球前站位重疊時警告
  if(is6()&&WORLD.human&&WORLD.human.pos&&(WORLD.state==='play'||WORLD.state==='serve')){const p=WORLD.human,b=backRow(p);
    T2(g,`${POS_N[p.pos]}・${b?'後排：三公尺線後起跳才能扣，不能攔網':'前排'}`,cw/2,6+40*sc,11*sc,b?'#ffcf8a':'#cfe2ea');
    if(WORLD.state==='serve'&&WORLD.server!==p&&overlapOf(p.team))T2(g,'站位重疊！發球那一刻會被判犯規（後排要比同一列的前排離網遠、左右順序不能交叉）',cw/2,ch*.2,14*sc,'#ff8a7a');}
  // 判定文字：一行小字
  {const me=WORLD.human&&WORLD.human.id,vis=PRES.msgs.filter(m=>(m.to===undefined||m.to===me)&&!(tutH&&/得分/.test(m.text))),m=vis[vis.length-1];if(m){ /* 只給某位球員的訊息（要球、叫球）別人看不到 */g.globalAlpha=clamp(m.t*2,0,1);T2(g,m.text,cw/2,ch*.13,16*sc,'#ffffff');g.globalAlpha=1;}}
  // 5) 球不在畫面裡：邊緣出現白色水滴形的球圖示，尖端指向球
  if(WORLD.state==='play'||WORLD.state==='serve'){_v.set(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z).project(cam);const behind=_v.z>1;let nx=_v.x,ny=_v.y;if(behind){nx=-nx;ny=-ny;if(Math.abs(ny)<.5)ny=-1;}
    if(behind||Math.abs(nx)>1||Math.abs(ny)>1){const m=Math.max(Math.abs(nx)/.92,Math.abs(ny)/.86,1e-3),ex=(nx/m+1)/2*cw,ey=(1-ny/m)/2*ch,ang=Math.atan2(ey-ch/2,ex-cw/2);ballPin(g,ex,ey,ang,15*sc);}}
  // 6) 第一次進場的提示：鎖定滑鼠
  if(document.pointerLockElement!==g3&&WORLD.state!=='point'&&!TCH.on){const hint='點一下畫面開始操作（滑鼠轉鏡頭）';g.font=`700 ${13*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(hint).width+28;rr(g,cw/2-tw/2,ch-50*sc,tw,30*sc,15,'rgba(8,22,30,.75)');T2(g,hint,cw/2,ch-35*sc,13*sc,'#eef6f7');}
  // 7) 右下角動作圖示（白色剪影＋按鍵），右邊一個橘色 Q 方塊，最右側是技能量表
  if(!tutH){const srv=WORLD.state==='serve'&&WORLD.server===WORLD.human,acts=srv?['serve','jserve']:['spike','tip','dig','block'],keyOf={spike:'atk',tip:'tip',dig:'rcv',block:'block',serve:'atk',jserve:'atk'},
      bw2=56*sc,bh2=70*sc,y0=TCH.on?Math.max(104*sc,92):ch-bh2-8*sc,x1=cw-30*sc,x0=x1-acts.length*bw2-24*sc;
    const nowA=srv?'serve':WORLD.human.y>0?(WORLD.ball.lastTeam!==WORLD.ME&&Math.abs(WORLD.human.x)<1.8?'block':'spike'):WORLD.state==='play'&&WORLD.ball.lastTeam!==WORLD.ME?'dig':'';
    if(!TCH.on)rr(g,x0-6*sc,y0-4*sc,x1-x0+8*sc,bh2+8*sc,4,'rgba(40,24,14,.45)');   // 觸控模式：動作按鈕在畫面上（input/touch.js），不畫鍵盤提示
    if(!TCH.on)acts.forEach((a,i)=>{const x=x0+i*bw2,on=a===nowA;if(on)rr(g,x,y0,bw2-4*sc,bh2,4,'rgba(255,214,150,.28)');icon(g,a,x+bw2/2-2*sc,y0+26*sc,20*sc,on);keyGlyph(g,k1(keyOf[a]),x+bw2/2-2*sc,y0+57*sc,1.15*sc,a==='jserve');});
    // 技能：量表＋按鍵（滿了會閃），發動中顯示技能名稱和剩餘秒數
    const SKD=skOf(WORLD.human),sk=WORLD.human.sk||0,full=sk>=100,pul=full?.6+.4*Math.sin(WORLD.time*8):1,skc=SKD?SKD.col:'#ff7a1a';
    if(!TCH.on){rr(g,x1-19*sc,y0+18*sc,16*sc,16*sc,2,full||WORLD.human.skOn?skc:'rgba(255,255,255,.25)');keyGlyph(g,k1('skill'),x1-11*sc,y0+57*sc,1.15*sc);}
    const SK2=WORLD.human.eq2&&TS[WORLD.human.eq2];if(SK2&&!TCH.on){rr(g,x1-19*sc,y0-2*sc,16*sc,14*sc,2,full&&!WORLD.human.skOn?SK2.col:'rgba(255,255,255,.18)');keyGlyph(g,k1('skill2'),x1-11*sc,y0+5*sc,1*sc);}
    const gx=cw-20*sc,gy=ch*.69,gh=ch*.27,seg=(gh-6*sc)/3,stock=Math.floor(sk/100);if(!TCH.on)rr(g,gx,gy,14*sc,gh,2,'rgba(8,22,30,.55)');
    // 量表分三格（可以存 3 次）：存滿的格子亮、正在集的那格照比例
    if(!TCH.on)for(let i=0;i<3;i++){const f2=Math.max(0,Math.min(1,sk/100-i)),yb=gy+gh-3*sc-i*seg;if(f2>0){g.globalAlpha=f2>=1?pul:.75;rr(g,gx+3*sc,yb-(seg-2*sc)*f2,8*sc,(seg-2*sc)*f2,2,skc);g.globalAlpha=1;}}
    if(!TCH.on)T2(g,stock?'×'+stock:String(Math.floor(sk)),gx+7*sc,gy-8*sc,11*sc,full?skc:'#eef6f7');
    if(SKD&&!(TCH.on&&TCH.sim&&!WORLD.human.skOn)){const ON=WORLD.human.skS?Object.keys(WORLD.human.skS).map(k=>TS[k]).filter(Boolean):[],tx=ON.length?`發動中：${ON.map(s=>skName(WORLD.human,s)+'（'+s.when+'）').join('、')}`:full?`${TCH.on?'可以':k1('skill')} 發動：${skName(WORLD.human,SKD)}${SK2?`　${k1('skill2')}：${SK2.name}`:''}`:`技能：${skName(WORLD.human,SKD)}`;
      g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+18*sc;rr(g,x1-tw+6*sc,y0-30*sc,tw,22*sc,11,WORLD.human.skOn||full?'rgba(8,22,30,.78)':'rgba(8,22,30,.45)');
      T2(g,tx,x1-3*sc,y0-19*sc,12*sc,WORLD.human.skOn||full?skc:'#cfe2ea','right');}drawReq(g,cw,ch,sc,x1,y0);}
  // 技能發動中的球員：腳下一圈淡淡的光環
  for(const p of WORLD.players){if(!p.skOn)continue;const S2=skOf(p),px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),q=proj(px,.05,pz,cw,ch);if(!q.ok)continue;
    const q2=proj(px+.55,.05,pz,cw,ch),r=Math.max(8,Math.abs(q2.x-q.x));g.save();g.globalAlpha=.55+.25*Math.sin(WORLD.time*6);g.strokeStyle=S2.col;g.lineWidth=2.5*sc;g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.stroke();g.restore();}
  // 專精：有流派的球員腳下一圈代表色的光環（自己身上不畫）。頭上不顯示稱號、不喊招（2026-11-30 使用者：不用特別說明）
  for(const p of WORLD.players){if(!p.tcol&&!p.zone||p===WORLD.human)continue;const px=lerp(p.ox,p.x,PRES.ALPHA),pz=lerp(p.oz,p.z,PRES.ALPHA),q=proj(px,.04,pz,cw,ch);if(!q.ok)continue;
    const q2=proj(px+.42,.04,pz,cw,ch),q3=proj(px,.04,pz+.42,cw,ch),r=Math.max(8,Math.abs(q2.x-q.x),Math.abs(q3.x-q.x));g.save();g.beginPath();g.ellipse(q.x,q.y,r,r*.35,0,0,Math.PI*2);g.globalAlpha=p.zone?.6+.35*Math.sin(WORLD.time*9):.45;g.strokeStyle=p.zone?'#ffd23f':p.tcol;g.lineWidth=(p.zone?4:2)*sc;g.stroke();g.restore();
}
  // 多人連線：其他真人玩家頭上顯示名字
  if(NET.on)for(const p of WORLD.players){if(!p.pname||p===WORLD.human)continue;const q=proj(lerp(p.ox,p.x,PRES.ALPHA),lerp(p.oy,p.y,PRES.ALPHA)+2.05,lerp(p.oz,p.z,PRES.ALPHA),cw,ch);if(!q.ok)continue;
    g.font=`700 ${12*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(p.pname).width+14*sc;rr(g,q.x-tw/2,q.y-10*sc,tw,19*sc,9,'rgba(8,22,30,.7)');T2(g,p.pname,q.x,q.y,12*sc,COL[p.team].ui);}
  // 多人連線：左下角顯示自己的連線狀況（朋友覺得卡的時候可以直接看這行回報）
  //   成員：直連或經伺服器、畫面比房主晚幾毫秒（播放緩衝，照網路抖動自動調整）、抖動；房主：幾位成員是直連
  if(NET.on&&NET.started){const A=NET.au,n=Object.keys(NET.peers).length-1,d=rtcCount();let tx,c='#9fe8b0';
    if(NET.host)tx=`房主・直連 ${d}/${n} 人`;else{const b=Math.round(NET.buf||90);c=b<80?'#9fe8b0':b<130?'#ffe08a':'#ff9a8a';tx=`${d?'直連':'經伺服器'}・畫面延遲 ${b} 毫秒・抖動 ${A&&A.dev!==undefined?Math.round(A.dev):'?'} 毫秒`;}
    g.font=`700 ${11*sc}px "Noto Sans TC",sans-serif`;const tw=g.measureText(tx).width+14*sc;rr(g,8*sc,ch-28*sc,tw,19*sc,9,'rgba(8,22,30,.6)');T2(g,tx,15*sc,ch-18*sc,11*sc,c,'left');}}
// 球在畫面上的位置和半徑
export function ballScreen(cw,ch){if(!WORLD.ball)return null;const bx=lerp(WORLD.ball.ox,WORLD.ball.x,PRES.ALPHA),by=lerp(WORLD.ball.oy,WORLD.ball.y,PRES.ALPHA),bz=lerp(WORLD.ball.oz,WORLD.ball.z,PRES.ALPHA);const q=proj(bx,by,bz,cw,ch);if(!q.ok)return null;
  const d=cam.position.distanceTo(_v.set(bx,by,bz)),r=(BR*1.15*1.55)/Math.max(.1,d)*(ch/2)/Math.tan(cam.fov*Math.PI/360);return{x:q.x,y:q.y,r:Math.max(4,r)};}
// 這顆球現在是不是輪到你打
export function mineToHit(){if(!WORLD.human)return false;
  if(WORLD.state==='serve')return WORLD.server===WORLD.human;
  if(WORLD.state!=='play')return false;
  if(WORLD.ball.lastTeam!==WORLD.ME&&WORLD.ball.call[WORLD.ME]===WORLD.human){const L=predict(BUMPY);return !!L&&L.t<1.1;}
  if(WORLD.ball.lastTeam===WORLD.ME&&WORLD.ball.touches===2&&WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter===WORLD.human)return true;
  if(setPhase(WORLD.human))return true;
  return false;}
export function hitWindow(){if(WORLD.state==='serve')return WORLD.ball.toss&&Math.abs(WORLD.ball.y-(WORLD.human.y+HANDUP+.15))<.6;
  if(setPhase(WORLD.human)){const L=predict(OVERY);return !!L&&L.t<.4&&Math.hypot(L.x-WORLD.human.x,L.z-WORLD.human.z)<1.3;}
  if(WORLD.human.y>.15){const d=Math.hypot(WORLD.ball.x-WORLD.human.x,WORLD.ball.y-WORLD.human.y-HANDUP,WORLD.ball.z-WORLD.human.z);return d<1.2;}
  const L=predict(BUMPY);return !!L&&L.t<.35&&Math.hypot(L.x-WORLD.human.x,L.z-WORLD.human.z)<1.4;}
export function pinMark(g,x,y,r){g.save();g.shadowColor='rgba(255,255,255,.8)';g.shadowBlur=6;g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=r*.28;g.beginPath();g.arc(x,y-r*1.9,r,0,7);g.stroke();
  g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.moveTo(x-r*.55,y-r*.65);g.lineTo(x+r*.55,y-r*.65);g.lineTo(x,y+r*.15);g.closePath();g.fill();g.restore();}
export function drawBallGlyph(g,x,y,r){g.fillStyle='#fff';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='rgba(70,80,96,.9)';g.lineWidth=Math.max(1,r*.12);g.beginPath();g.arc(x,y,r,0,7);g.stroke();
  g.beginPath();g.arc(x-r*.95,y+r*.1,r*1.05,-.95,.85);g.stroke();g.beginPath();g.arc(x+r*.35,y-r*1.15,r*1.05,1.15,2.55);g.stroke();g.beginPath();g.arc(x+r*.55,y+r*1.05,r*1.05,3.6,4.9);g.stroke();}
export function ballPin(g,x,y,ang,r){g.save();g.translate(x,y);g.rotate(ang+Math.PI/2);g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(0,0,r,Math.PI*.15,Math.PI*.85,true);g.lineTo(0,r*1.75);g.closePath();
  g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=4;g.fill();g.restore();g.save();drawBallGlyph(g,x,y,r*.72);g.restore();}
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
