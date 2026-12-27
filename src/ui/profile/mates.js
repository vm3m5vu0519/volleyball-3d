// 「我的球隊」隊友和戰術分頁
import { $ } from '../../core/dom.js';
import { CHARS, STAT } from '../../data/characters.js';
import { FXSM, normFx } from '../../data/fxstyles.js';
import { LOBBY_ART, artFaceCss, artOfChar, chibiUrl } from '../../data/lobbyArt.js';
import { CHAR_PSTYLE, PSTYLE, ROLE_PSTYLE, TACTICS, TAC_KEYS, normTac } from '../../data/playstyles.js';
import { MATE_MAX, MATE_MAXL, PK, mateNeed, mateSkLv, st100 } from '../../data/proficiency.js';
import { ROLE, ROLES } from '../../data/roles.js';
import { SKC } from '../../data/skilltree.js';
import { spTitle } from '../../data/spec.js';
import { ROLE_TRAITS, TRAITS } from '../../data/traits.js';
import { charOf, mateId, prep } from '../../model/lineup.js';
import { TS } from '../../model/loadout.js';
import { mateLeft, matePts, profCur, profLo, profSave, profStats } from '../../model/profile.js';
import { STAT_COL, icon } from '../icons.js';
import { pickChar } from '../preview.js';
import { fxEdHTML, fxEdStart } from './fxEdit.js';
import { specHTML } from './spec.js';
import { MTG, TV, acc, esc, specOpen } from './state.js';
import { statBars } from '../settings.js';
import { cardArt, cardCol } from '../skillArt.js';
import { tacPic } from '../tacArt.js';

// 隊伍分頁：左邊半個球場（四個位置各一位，點一位選取），右邊是那一位的面板
//   隊友：換角色、等級和經驗、加點、主動技能、王牌特質；自己：能力和這場帶的卡，連到另外兩個分頁
const CT_POS={set:[72,19],mb:[42,43],oh:[16,72],op:[84,72]};
export function renderMates(){const box=$('pfMates'),pf=profCur();if(!box)return;if(!pf){box.innerHTML='';return;}
  if(!ROLES.includes(TV.mate))TV.mate=ROLES.find(r=>r!==prep.role)||ROLES[0];
  const sel=TV.mate;
  const tok=r=>{const me=r===prep.role,m=pf.mates[r],c=charOf(r,mateId(r)),left=me?0:mateLeft(pf,r),P=CT_POS[r];
    return`<button class="ctTk${me?' me':''}" data-mtsel="${r}" aria-pressed="${r===sel}" style="left:${P[0]}%;top:${P[1]}%;--hc:${me?'#ff4f5e':(artOfChar(c.id)||{color:'#ffd23f'}).color}">${(a=>a?`<i class="ctCh" style="background-image:url(${chibiUrl(a)})"></i><i class="ctRo">${ROLE[r].short}</i>`:`<i class="ctAv">${ROLE[r].short}</i>`)(artOfChar(me?pf.look:c.id))}<b>${esc(me?pf.name:c.name)}</b><small>${ROLE[r].name}${me?'':'・Lv '+(m.lv|0)}</small>${me?'<em class="ctMe">你</em>':''}${left>0?`<em class="ctPt">剩 ${left} 點</em>`:''}</button>`;};
  // 右邊：球員卡（綜合能力、位置、等級）＋分頁，一次只看一種（能力／打法／技能／特質／角色）
  //   2026-11-29 重做：以前五種設定全部攤在同一個面板，使用者說太亂。照實際看過的養成畫面的共通做法：卡片上只放名字、位置、一個數字，其餘分頁；選項做成大磚塊
  const ovr=st=>st100(PK.reduce((n,k)=>n+st[k],0)/PK.length);
  const card=(r,name,sub,st,lv)=>{const fa=LOBBY_ART.find(a=>a.name===name);return `<div class="pcH${fa?' hasF':''}" style="--rc:${fa?fa.color:RCOL[r]}">${fa?`<i class="pcF" style="${artFaceCss(fa,1,.8)}"></i>`:''}<div class="pcO"><b>${ovr(st)}</b><small>綜合能力</small></div><div class="pcN"><em>${ROLE[r].name}</em><b>${esc(name)}</b><small>${esc(sub)}</small></div>${lv||''}</div>`;};
  let panel;
  if(sel===prep.role){const st=profStats(pf),lo=profLo(pf);
    panel=`<div class="mtP">${card(sel,pf.name,((t=>t?t.name+'・':'')(spTitle(pf.sp)))+'你自己操控・'+(pf.hand==='L'?'左撇子':'右手'),st)}
      <div class="mtSec"><div class="stats">${statBars(st)}</div></div>
      <div class="mtSec"><h4>這場帶的技能卡</h4><p class="mtD">主動　${[lo.act,lo.act2].filter(Boolean).map(id=>TS[id].name).join('、')}<br>被動　${lo.pas.map(id=>TS[id].name).join('、')||'沒帶'}</p></div>
      <div class="mtMe"><button class="tb" data-pg="me">改能力${specOpen(pf)&&(pf.spp|0)>0?`（專精點 ${pf.spp|0}）`:''}</button><button class="tb" data-pg="cards">換技能</button><button class="tb" data-pg="look">換外觀</button></div>
      <p class="mtD">想換位置：點球場上別的位置，在他的「外觀」分頁按「改成我來打這個位置」。</p></div>`;}
  else{const r=sel,m=pf.mates[r],c=charOf(r,mateId(r)),left=mateLeft(pf,r),tot=matePts(pf,r),L=m.lv|0,mx=L>=MATE_MAXL,need=mateNeed(L),acts=SKC[c.id].filter(s=>s.act&&!s.noAI),A=acts.find(s=>s.id===m.act)||null,psK=m.ps||CHAR_PSTYLE[c.id]||'bal';
    const st={};for(const k of PK)st[k]=Math.min(10,c.st[k]+(m.al[k]|0));
    const MT=[['st','能力',left>0?'剩 '+left+' 點':''],['sk','打法',''],['ch','外觀','']],tab=MTG[TV.mtab]||'st';
    const tile=(attr,v,on,name,desc)=>`<button class="mtChip mtTile" ${attr}="${r}" data-v="${v}" aria-pressed="${on}"><b>${name}</b><small>${esc(desc||'')}</small></button>`;
    let sec;
    if(tab==='st')sec=`<div class="mtSec mtSt"><h4 title="一點 +${st100(1)}，每項最多加 ${MATE_MAX} 點，升一級多 1 點">能力加點<small>剩 <b>${left}</b> ／ ${tot} 點</small>${left>0?`<button class="mtAu" data-mtauto="${r}">幫他加好</button>`:''}</h4>${PK.map(k=>{const a=m.al[k]|0,b0=c.st[k],v=Math.min(10,b0+a);
        return`<div class="mtR" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${STAT[k]}</span><button data-mt="${r}" data-k="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="${STAT[k]} 減一點">−</button><i class="mtBar"><em style="width:${b0*10}%"></em><em class="add" style="width:${(v-b0)*10}%"></em></i><b>${st100(v)}${a?`<u>含+${st100(a)}</u>`:''}</b><button data-mt="${r}" data-k="${k}" data-d="1" ${a>=MATE_MAX||left<=0||b0+a>=10?'disabled':''} aria-label="${STAT[k]} 加一點">＋</button></div>`;}).join('')}${!specOpen(pf,m)?'':acc('spec','專精',(t=>t?'流派：'+t.name:'把一項能力切細來練')(spTitle(m.sp)),specHTML(pf,r),(m.spp|0)>0?'專精點 '+(m.spp|0):'')}</div>`;
    else if(tab==='sk')sec=`<div class="mtSec">${acc('ps','習慣',m.ps?PSTYLE[m.ps].name:'照角色（'+PSTYLE[CHAR_PSTYLE[c.id]||'bal'].name+'）',`<div class="mtTiles">${tile('data-mtps','',!m.ps,'照角色',PSTYLE[CHAR_PSTYLE[c.id]||'bal'].name+'為主，有時會換')}${(ROLE_PSTYLE[r]||[]).map(k=>tile('data-mtps',k,m.ps===k,PSTYLE[k].name,PSTYLE[k].desc)).join('')}</div>`)}${acc('act','主動技能',(A?A.name:'每場自己挑')+'・等級 '+mateSkLv(L),`<div class="mtBdg"><button class="mtBd auto" data-mtact="${r}" data-v="" aria-pressed="${!A}"><i>${icon('style')}</i><b>每場自己挑</b></button>${acts.map(x=>{const on=A===x;return`<button class="mtBd" data-mtact="${r}" data-v="${x.id}" aria-pressed="${on}" style="--bc:${cardCol(x)}"><i>${cardArt(x,'s')}</i><b>${x.name}</b></button>`;}).join('')}</div>
        <p class="mtInfo">${A?`<b>${A.name}</b>　${esc(A.sh||'')}`:esc(c.name)+'會照對手和自己的打法，每場從自己的招裡挑'}</p>`)}${acc('tr','王牌特質',m.tr&&TRAITS[m.tr]?TRAITS[m.tr].name:'不帶',`<p class="mtD">他這一場被抽成王牌時才會用上。</p><div class="mtTiles">${tile('data-mttr','',!m.tr,'不帶','')}${(ROLE_TRAITS[r]||[]).map(t=>tile('data-mttr',t,m.tr===t,TRAITS[t].name,TRAITS[t].desc.split(/[；：]/)[0])).join('')}</div>`)}</div>`;
    else sec=`<div class="mtSec">${acc('ch','角色',esc(c.name)+'・'+c.type,`<div class="mtCh">${CHARS[r].map(x=>`<button class="mtChip" data-mtch="${r}" data-v="${x.id}" aria-pressed="${x.id===c.id}">${(a=>a?`<i class="mtFc" style="--rc:${a.color};${artFaceCss(a,1,.85)}"></i>`:'')(artOfChar(x.id))}<b>${esc(x.name)}</b><small>${x.type}</small></button>`).join('')}</div>
        <div class="mtMe"><button class="tb" data-mtrole="${r}">改成我來打這個位置</button></div>`)}${acc('fx','扣球特效',(f=>f.spk&&FXSM[f.spk]?FXSM[f.spk].name:'原本的')(normFx(m.fx)),fxEdHTML(pf,r))}</div>`;
    panel=`<div class="mtP">${card(r,c.name,((t=>t?t.name+'・':'')(spTitle(m.sp)))+c.type+'・打法：'+PSTYLE[psK].name,st,`<div class="mtLv"><strong>Lv ${L}</strong><i><em style="width:${mx?100:Math.round((m.xp||0)*100/need)}%"></em></i><small>${mx?'已經最高等級':`再 ${need-(m.xp|0)} 經驗升級`}</small></div>`)}
      <div class="mtTabs" role="tablist">${MT.map(([k,n,x])=>`<button class="mtTab" role="tab" data-mtab="${k}" aria-pressed="${k===tab}">${n}${x?`<em>${x}</em>`:''}</button>`).join('')}</div>${sec}</div>`;}
  box.innerHTML=`<div class="tmG"><div class="tmL"><div class="ct" aria-label="我方半場"><div class="ctNet"></div>${ROLES.map(tok).join('')}</div>
    <p class="tmTip">點球場上的人來培養；一起打比賽就會升級</p></div>${panel}</div>`;
  fxEdStart();
  // 戰術分頁：三個方向各選一種，大磚塊
  const tb=$('pgTac');if(tb){const T=normTac(pf.tac);tb.innerHTML=TAC_KEYS.map(k=>`<div class="sec tacSec"><h3>${TACTICS[k].name}</h3><div class="mtTiles">${Object.keys(TACTICS[k].opts).map(v=>`<button class="mtChip mtTile" data-tac="${k}" data-v="${v}" aria-pressed="${T[k]===v}">${tacPic(k,v)}<b>${TACTICS[k].opts[v][0]}</b><small>${TACTICS[k].opts[v][1]}</small></button>`).join('')}</div><p class="tacNow">${TACTICS[k].opts[T[k]][1]}</p></div>`).join('');}}
const RCOL={oh:'#ff7a2f',op:'#ffd23f',mb:'#9ab0ff',set:'#ff8fc0'};
// 換隊友的角色類型：加的點數不能讓能力超過 10（內部值；畫面上是 100）
export function mateChar(r,id){pickChar(r,id);const pf=profCur();if(pf&&pf.mates&&pf.mates[r]){for(const k of PK)pf.mates[r].al[k]=Math.min(pf.mates[r].al[k]|0,Math.max(0,10-charOf(r,id).st[k]));profSave();}}
