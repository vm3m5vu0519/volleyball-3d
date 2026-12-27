// 「我的球隊」能力分頁：能力圖、配點、熟練度
import { $ } from '../../core/dom.js';
import { STAT } from '../../data/characters.js';
import { artOfChar } from '../../data/lobbyArt.js';
import { PF_AMAX, PF_BASE, PF_BASE0, PF_MAXL, PF_PTS, PF_STEP, PF_STMAX, PK, PK_HOW, PK_N, pfNeed, st100 } from '../../data/proficiency.js';
import { spTitle } from '../../data/spec.js';
import { allocLeft, pfLv, profStats } from '../../model/profile.js';
import { STAT_COL, icon } from '../icons.js';
import { specHTML } from './spec.js';
import { acc, esc, specOpen } from './state.js';

// 能力雷達圖（內部 5～10，數字顯示 50～100）
export function radarSvg(st){const K=['pow','jmp','spd','blk','set','rcv'],R=86,c=110,MX=PF_STMAX;
  const pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3,r=R*(.1+.9*Math.min(1,v/MX));return[c+Math.cos(a)*r,c+Math.sin(a)*r];};
  const poly=S=>K.map((k,i)=>pt(i,S[k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const ring=s=>K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3;return(c+Math.cos(a)*R*s).toFixed(1)+','+(c+Math.sin(a)*R*s).toFixed(1);}).join(' ');
  const base={};K.forEach(k=>base[k]=PF_BASE);
  const lab=K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3,x=c+Math.cos(a)*(R+16),y=c+Math.sin(a)*(R+16)+4,an=Math.abs(x-c)<4?'middle':x>c?'start':'end';
    return`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" class="rdL">${STAT[k]} <tspan class="rdV">${st100(st[k])}</tspan></text>`;}).join('');
  return`<svg viewBox="-34 -6 288 232" class="radar" role="img" aria-label="能力雷達圖">${[.25,.5,.75,1].map(s=>`<polygon points="${ring(s)}" class="rdG"/>`).join('')}
    <polygon points="${poly(st)}" class="rdCur"/><polygon points="${poly(base)}" class="rdBase"/>${lab}</svg>`;}
// 一鍵配點：每組加起來都是 18 點、每項最多 6 點（順序照 PK：力量、彈跳、速度、接球、舉球、攔網）
export const AL_PS=[['進攻','pow',[6,5,3,1,1,2]],['防守','rcv',[1,2,5,6,2,2]],['舉球','set',[1,2,4,3,6,2]],['攔網','blk',[3,5,2,1,1,6]],['平均','spd',[3,3,3,3,3,3]]];
// 能力分頁：能力圖、配點、熟練度
export function renderMe(pf){
  if($('pfSpec'))$('pfSpec').innerHTML=!specOpen(pf)?'':acc('spec','專精',(t=>t?'流派：'+t.name:'把一項能力切細來練')(spTitle(pf.sp)),specHTML(pf,'me'),(pf.spp|0)>0?'專精點 '+(pf.spp|0):'');
  const st=profStats(pf);
  const left=allocLeft(pf);
  $('trRadar').innerHTML=`<div class="rdHero">${(a=>a?`<i class="rdArt" style="--lb:${a.color};background-image:url(${a.url})"><b>${esc(pf.name)}</b><em>${st100(PK.reduce((n,k)=>n+st[k],0)/PK.length)}<small>綜合</small></em></i>`:'')(artOfChar(pf.look))}${radarSvg(st)}</div>`+`<div class="pfAl"><div class="pfAlH" title="每項基本 ${st100(PF_BASE0)}，一點 +${st100(1)}，最多加 ${PF_AMAX} 點"><span>${left>0?'按 ＋ 加強，隨時可以重配':'點數都用了：按 − 拿回來，再加到別項'}</span>${specOpen(pf)&&(pf.spp|0)>0?`<button class="alSp" data-gospec>專精點 ${pf.spp|0} ↓</button>`:''}<span class="pfLeft${left>0?' go':''}">剩 <b>${left}</b> ／ ${PF_PTS} 點</span></div>${PK.map(k=>{const a=pf.alloc[k]|0;
      return`<div class="pfA" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${STAT[k]}</span><button data-al="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="${STAT[k]} 減一點">−</button><span class="dots">${Array.from({length:PF_AMAX},(_,i)=>`<u class="${i<a?'on':''}"></u>`).join('')}</span><button data-al="${k}" data-d="1" ${a>=PF_AMAX||left<=0?'disabled':''} aria-label="${STAT[k]} 加一點">＋</button><b>${st100(st[k])}</b></div>`;}).join('')}</div>`;
  $('trRadar').querySelector('.pfAl').firstElementChild.insertAdjacentHTML('afterend',`<div class="alPs"><span>一鍵配點</span>${AL_PS.map(([n,k,a])=>`<button data-alps="${n}" style="--sc:${STAT_COL[k]}" aria-pressed="${PK.every((q,i)=>(pf.alloc[q]|0)===a[i])}">${icon(k)}<b>${n}</b></button>`).join('')}</div>`);
  $('pfProf').innerHTML=`<div class="pfLv" style="margin-top:0">${PK.map(k=>{const L=pfLv(pf,k),need=pfNeed(L),x=pf.xp[k]||0,mx=L>=PF_MAXL;
      return`<div class="pfK" title="${PK_HOW[k]}" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${PK_N[k]}</span><b>Lv ${L}</b><i><em style="width:${mx?100:Math.round(x*100/need)}%"></em></i><small>${mx?'MAX':x+' / '+need}</small></div>`;}).join('')}</div>
    ${acc('how','怎麼練？','',`<div class="howL">${PK.map(k=>`<span style="--sc:${STAT_COL[k]}">${icon(k)}<b>${PK_N[k]}</b>${PK_HOW[k]}</span>`).join('')}</div><p class="mtD">每升 1 級，那項能力 +${st100(PF_STEP)}（最高 ${st100(PF_STMAX)}）</p>`)}`;}
