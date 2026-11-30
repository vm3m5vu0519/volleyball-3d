// 場上解鎖的畫面提示（左上角，不擋球場中間）：你是哪一種球員、這一場抽到的條件和進度、已經解鎖可以用的、你被掛上的記號、其他人手上有什麼
import { COL } from '../data/court.js';
import { FEAT, FEATS, FEAT_EV, featTypeName } from '../data/feats.js';
import { MARKS as MK } from '../sim/feats/state.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { T2, rr } from './hud.js';

const marks=()=>FEATS.filter(f=>MK.includes(f.id));
export function drawFeats(g,cw,ch,sc){const h=WORLD.human;if(!h||!h.ft||!h.ft.list||MATCH.mode==='train'||!(WORLD.state==='play'||WORLD.state==='serve'||WORLD.state==='point'))return;
  const rows=[[`${featTypeName(h.ft.type)}　這一場的條件`,'#9fb0c8',0,3]];
  for(const e of h.ft.list){const F=FEAT[e.id],u=h.ft.has[e.id];if(u)rows.push([`${F.name}　可以用${u>1?' ×'+u:''}`,F.col,1,1]);else rows.push([`${FEAT_EV[e.ev]} ${e.n}／${e.need}　→ ${F.name}`,F.col,e.n/e.need,0]);}
  for(const F of marks())if(h[F.id])rows.push([F.warn,'#ff7a7a',1,1]);
  for(const p of WORLD.players){if(p===h||!p.ft)continue;const mine=p.team===h.team;
    for(const F of FEATS)if(p.ft.has[F.id])rows.push([`${mine?'隊友':'對方'} ${p.ch.name}：${F.name}`,mine?COL[p.team].ui:'#ff9a9a',0,2]);
    if(mine)for(const F of marks())if(p[F.id])rows.push([`隊友 ${p.ch.name} 被${F.name}`,'#ff9a9a',0,2]);}
  const x=10*sc,w=226*sc,rh=20*sc;let y=10*sc;g.save();
  for(const [tx,col,k,st] of rows){if(st!==3)rr(g,x,y,w,rh-3*sc,5,st===1?'rgba(8,22,30,.88)':'rgba(8,22,30,.6)');
    if(st<2){g.fillStyle=col;g.globalAlpha=st?1:.75;g.fillRect(x,y+rh-5*sc,w*Math.max(0,Math.min(1,k)),2*sc);g.globalAlpha=1;}
    T2(g,tx,x+7*sc,y+(rh-3*sc)/2,11*sc,st===1||st===2||st===3?col:'#d6dfec','left');y+=rh;}
  g.restore();}
