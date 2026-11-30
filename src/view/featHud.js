// 場上解鎖的畫面提示（左上角，不擋球場中間）：你這個位置每一項的進度、已經解鎖可以用的、你被掛上的記號、其他人手上有什麼
import { COL } from '../data/court.js';
import { FEATS, FEAT_EV, FEAT_ROLE, featNeed, featsOf } from '../data/feats.js';
import { MARKS as MK } from '../sim/feats/state.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { T2, rr } from './hud.js';

const MARKS=()=>FEATS.filter(f=>MK.includes(f.id));
export function drawFeats(g,cw,ch,sc){const h=WORLD.human;if(!h||!h.ft||MATCH.mode==='train'||!(WORLD.state==='play'||WORLD.state==='serve'||WORLD.state==='point'))return;
  const rows=[[`你的位置：${FEAT_ROLE[h.role]||'主攻'}`,'#9fb0c8',0,3]];
  for(const F of featsOf(h.role)){const n=h.ft.c[F.id]|0,need=featNeed(F,h.role);if(h.ft.has[F.id])rows.push([`${F.name}　可以用`,F.col,1,1]);else rows.push([`${FEAT_EV[F.ev]} ${n}／${need}　→ ${F.name}`,F.col,n/need,0]);}
  for(const F of MARKS())if(h[F.id])rows.push([F.warn,'#ff7a7a',1,1]);
  for(const p of WORLD.players){if(p===h||!p.ft)continue;const mine=p.team===h.team;
    for(const F of FEATS)if(p.ft.has[F.id])rows.push([`${mine?'隊友':'對方'} ${p.ch.name}：${F.name}`,mine?COL[p.team].ui:'#ff9a9a',0,2]);
    if(mine)for(const F of MARKS())if(p[F.id])rows.push([`隊友 ${p.ch.name} 被${F.name}`,'#ff9a9a',0,2]);}
  const x=10*sc,w=214*sc,rh=20*sc;let y=10*sc;g.save();
  for(const [tx,col,k,st] of rows){if(st!==3)rr(g,x,y,w,rh-3*sc,5,st===1?'rgba(8,22,30,.88)':'rgba(8,22,30,.6)');
    if(st<2){g.fillStyle=col;g.globalAlpha=st?1:.75;g.fillRect(x,y+rh-5*sc,w*Math.max(0,Math.min(1,k)),2*sc);g.globalAlpha=1;}
    T2(g,tx,x+7*sc,y+(rh-3*sc)/2,11*sc,st===1||st===2||st===3?col:'#d6dfec','left');y+=rh;}
  g.restore();}
