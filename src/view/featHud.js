// 場上解鎖的畫面提示（左上角，不擋球場中間）：這一場抽到的三個條件（弱／中／強各一格），每格一個進度環＋兩行短字
//   2026-11-30 使用者：「介面文字太多，不太好用」→ 不寫句子：環裡是「幾／幾」，旁邊只有「拿到什麼」和「要做什麼」；其他人只列對方手上有什麼（要防的）
import { FEAT, FEATS, FEAT_EV, FEAT_TIER } from '../data/feats.js';
import { DMARKS, MARKS as MK } from '../sim/feats/state.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { T2, rr } from './hud.js';
import { TCH } from '../input/devices.js';

const marks=()=>FEATS.filter(f=>MK.includes(f.id)||DMARKS.includes(f.id));
export function drawFeats(g,cw,ch,sc){const h=WORLD.human;if(!h||!h.ft||!h.ft.list||MATCH.mode==='train'||!(WORLD.state==='play'||WORLD.state==='serve'||WORLD.state==='point'))return;
  const tc=TCH.on&&ch<560,nar=cw<760||tc,x0=10*sc,y0=nar&&!tc?46*sc:10*sc,cwid=(tc?112:nar?150:158)*sc,chh=(tc?28:38)*sc,gap=(tc?4:5)*sc,R=(tc?10:13)*sc;g.save();   // 手機橫的（tc）：三格直排在左上角、每格只留圈和名稱，不壓到比分   // 窄螢幕（手機）：三格直排、放在比分下面，不擋比分
  h.ft.list.forEach((e,i)=>{const F=FEAT[e.id],T=FEAT_TIER[e.tier||F.t]||FEAT_TIER[1],u=h.ft.has[e.id],x=nar?x0:x0+i*(cwid+gap),yy=nar?y0+i*(chh+gap):y0,k=u?1:e.n/e.need,cx=x+6*sc+R,cy=yy+chh/2;
    rr(g,x,yy,cwid,chh,7,u?'rgba(8,22,30,.9)':'rgba(8,22,30,.62)');g.fillStyle=T.col;g.fillRect(x,yy+5*sc,2.5*sc,chh-10*sc);   // 左邊一條＝哪個池子
    g.lineWidth=3*sc;g.strokeStyle='rgba(255,255,255,.14)';g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.stroke();
    if(k>0){g.strokeStyle=F.col;g.globalAlpha=u?.7+.3*Math.sin(WORLD.time*6):1;g.beginPath();g.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,k));g.stroke();g.globalAlpha=1;}
    T2(g,u?(F.keep?'★':u>1?'×'+u:'OK'):`${e.n}/${e.need}`,cx,cy,10*sc,u?F.col:'#e8f1ff','center');
    T2(g,F.name,cx+R+7*sc,tc?cy:yy+13*sc,11.5*sc,F.col,'left');if(!tc)T2(g,`${e.name||T.name}・${FEAT_EV[e.ev]}`,cx+R+7*sc,yy+27*sc,Math.max(10,10*sc),'#b9c6d8','left');});
  let y=y0+(nar?3:1)*(chh+gap);const pill=(tx,col)=>{g.font=`700 ${10.5*sc}px "Noto Sans TC",sans-serif`;const w=g.measureText(tx).width+14*sc;rr(g,x0,y,w,18*sc,9,'rgba(8,22,30,.72)');T2(g,tx,x0+7*sc,y+9*sc,10.5*sc,col,'left');y+=21*sc;};
  for(const F of marks())if(h[F.id])pill(F.warn,'#ff7a7a');
  {const mine=FEATS.filter(F=>!F.keep&&h.ft.has[F.id]).map(F=>F.name+(h.ft.has[F.id]>1?'×'+h.ft.has[F.id]:''));if(mine.length)pill('下一球：'+mine.join('＋'),'#ffe27a');}
  const opp=[];for(const p of WORLD.players)if(p.team!==h.team&&p.ft)for(const F of FEATS)if(p.ft.has[F.id]&&!opp.includes(F.name))opp.push(F.name);
  if(opp.length)pill('對方：'+opp.join('・'),'#ff9a9a');
  g.restore();}
