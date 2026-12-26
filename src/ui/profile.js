// 「我的球隊」畫面（三個分頁）：隊伍（球場上點人：換角色、培養隊友）、我的角色（基本資料、配點、熟練度）、技能卡
//   2026-11-29 重做：原本全部堆在一長頁，隊友設定在最下面看不到；版面參考開源的陣容編排工具（球場上放球員卡，點一位在旁邊編輯）
//   取代以前的「球員培養」（升級加點、技能樹投點）。見 docs/tournament-design.md §1、§2
import { SFX } from '../audio/synth.js';
import { LOBBY_ART, artFaceCss } from '../data/lobbyArt.js';
import { $ } from '../core/dom.js';
import { CHARS, STAT } from '../data/characters.js';
import { CARD_NEED, MATE_MAX, MATE_MAXL, mateNeed, mateSkLv, PF_AMAX, PF_BASE, PF_BASE0, PF_MAXL, PF_PTS, PF_STEP, PF_STMAX, PK, PK_HOW, PK_N, cardK, cardLv, pfNeed, st100 } from '../data/proficiency.js';
import { ROLE_TRAITS } from '../data/traits.js';
import { CHAR_PSTYLE, PSTYLE, ROLE_PSTYLE, TACTICS, TAC_KEYS, normTac } from '../data/playstyles.js';
import { ROLE_ACT } from '../data/skilltree.js';
import { FXS, FXSM, FX_AMT, FX_PARTS, normFx } from '../data/fxstyles.js';
import { fxPreview } from '../view/fx/custom.js';
import { SPEC, SP_SIG, SP_TITLE, spEff, spNeed, spSum, spTitle } from '../data/spec.js';
import { charOf, mateId, savePrep } from '../model/lineup.js';
import { pickChar } from './preview.js';
import { statBars } from './settings.js';
import { ROLE, ROLES } from '../data/roles.js';
import { TB, TSK } from '../data/skilltree.js';
import { prep } from '../model/lineup.js';
import { TS, skMul } from '../model/loadout.js';
import { fxSet, spAdd, spOf, spReset, spSub } from '../model/profile.js';
import { LO_SETS, PROF, SLOT_MAX, SLOT_UNLOCK, allocAdd, allocLeft, findChar, mateAdd, mateLeft, matePts, normLo, profLo, pfLv, pfTotal, profCur, profDel, profExport, profImport, profNew, profSave, profStats, slotsOf } from '../model/profile.js';
import { k1 } from '../input/keys.js';
import { cardArt, cardCol, cardNo } from './skillArt.js';
import { tourReco } from '../model/tournament.js';
import { cardFits, cardScore, cardStar, cardText, cardWhy, kitsOf, roleLoadout } from '../model/cardReco.js';
import { SCHOOLS } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { MATCH } from '../sim/modes/config.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { PAGES, show } from './screens.js';
import { STAT_COL, icon } from './icons.js';
import { artOfChar, chibiUrl } from '../data/lobbyArt.js';
import { tacPic } from './tacArt.js';

export const TV={sel:null,hov:null,from:'vMenu',tab:'act',msg:'',school:null,undo:null,page:'me',mate:null,mtab:'st',acc:{spec:false,part:false,ps:true,act:false,tr:false,ch:true,fx:false,file:false},all:false,f:{q:'',sort:'reco',kind:'all',brs:[],fit:false,opp:false,eqd:false,nw:false}};
// 2026-12-25 使用者：「點技能跟身體屬性還有特效混一起，不直覺」→ 一頁只管一件事：能力（數字）／技能（帶哪幾張卡）／外觀（長相和特效）／隊友／戰術
//   前三頁是「我」，後兩頁是「全隊」。每頁都壓在一個畫面左右，次要的東西收進可以展開的列
const PGS=[['me','能力','力量、彈跳這些數字'],['cards','技能','這場帶哪幾張卡'],['look','外觀','名字、長相、扣球特效'],['team','隊友','養成其他三個人'],['tac','戰術','全隊怎麼打']];
// 隊友面板的三個分頁；以前是七個，舊代號（從別頁帶進來的）對到新的分頁，並展開那一列
const MTG={st:'st',sp:'st',ps:'sk',sk:'sk',tr:'sk',ch:'ch',fx:'ch'},MTA={sp:['spec'],ps:['ps'],sk:['act'],tr:['tr'],ch:['ch'],fx:['fx']};
const setMtab=k=>{TV.mtab=MTG[k]||'st';const o=MTA[k];if(o)for(const x of k==='sp'?[]:TV.mtab==='sk'?['ps','act','tr']:['ch','fx'])TV.acc[x]=o.includes(x);if(k==='sp')TV.acc.spec=true;};
// 可以展開的一列：左邊名稱、中間現在選了什麼、點了才攤開（狀態記在 TV.acc，重畫不會收起來）
const acc=(k,name,now,body,badge)=>`<div class="acR${TV.acc[k]?' on':''}"><button class="acH" data-acc="${k}" aria-expanded="${!!TV.acc[k]}"><b>${name}</b><span>${now}</span>${badge?`<em>${badge}</em>`:''}<i>${TV.acc[k]?'收起':['how','spec','file','part'].includes(k)?'打開':'更換'}</i></button>${TV.acc[k]?`<div class="acB">${body}</div>`:''}</div>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BACK={vMenu:'← 主選單',vTour:'← 全國大賽',vPrep:'← 出賽',vStage:'← 展示台'};
// opt.school：從大賽畫面打開時傳學校 id，技能畫面會顯示對這所學校的推薦
export function openProfile(opt){TV.from=PAGES.find(x=>x!=='vTree'&&!$(x).hidden)||'vMenu';TV.school=opt&&opt.school||null;TV.sel=null;TV.msg='';TV.undo=null;filterClear(); /* 每次打開：篩選清掉（排序留著）；對手推薦的卡照推薦度排在最前面 */
  if(TV.school){TV.tab='cnt';TV.page='cards';}else if(opt&&opt.tab)TV.page=opt.tab;if(opt&&opt.mate){TV.mate=opt.mate;if(opt.mtab)setMtab(opt.mtab);}show('vTree');$('trBack').textContent=BACK[TV.from]||'← 返回';renderProfile();}
// 專精面板（自己和隊友共用）：上面是流派稱號和剩下的點數，下面照六項能力分組，每個細項一列
//   who＝'me' 或位置。一列只有：名字、等級、現在加多少、管什麼、加減鈕（按鈕上寫要幾點）
export function specHTML(pf,who){const o=spOf(pf,who);if(!o)return'';const t=spTitle(o.sp),tot=spSum(o.sp),pts=o.spp|0;
  const row=s=>{const L=o.sp[s.id]|0,c=spNeed(L),sig=L>=SP_SIG;return`<div class="spR${L?' has':''}" style="--sc:${s.col}"><div class="spN"><b>${s.name}</b>${sig?'<em>招牌</em>':''}<small>${s.fx}</small></div>
      <div class="spL"><b>Lv ${L}</b><small>${L?'等同能力 +'+st100(spEff(L)):'還沒練'}</small></div>
      <button class="spB" data-sp="${who}" data-k="${s.id}" data-d="-1" ${L?'':'disabled'} aria-label="${s.name} 退一級">−</button><button class="spB add" data-sp="${who}" data-k="${s.id}" data-d="1" ${pts>=c?'':'disabled'} aria-label="${s.name} 升一級，要 ${c} 點">＋<small>${c} 點</small></button></div>`;};
  return`<div class="spH" style="--sc:${t?t.col:'#5b6b85'}"><div class="spT"><small>流派</small><b>${t?t.name:'還沒有流派'}</b><span>${t?'場上會顯示這個稱號和這個顏色的光環':`細項加總練到 ${SP_TITLE} 級就有稱號（現在 ${tot} 級）`}</span></div>
      <div class="spP"><b>${pts}</b><small>專精點</small></div><button class="tb" data-spreset="${who}" ${tot?'':'disabled'}>全部重配</button></div>
    <div class="spG">${PK.map(k=>`<div class="spC"><h4>${STAT[k]}</h4>${SPEC.filter(s=>s.st===k&&(who!=='me'||!s.ai)).map(row).join('')}</div>`).join('')}</div>
    <p class="mtD">打完一場自己和上場的隊友各拿 2 點專精點，贏球多 1 點。越高級越貴、每級多的效果越少，但沒有上限。練到 ${SP_SIG} 級的細項有招牌特效：做那個動作時球的尾跡變成它的顏色、頭上喊招。</p>`;}
// 特效編輯器（自己和隊友共用）：左邊預覽（重複播扣球 → 球飛 → 落地），右邊選整套風格、三段各自的風格、兩個顏色、強度
export function fxEdHTML(pf,who){const o=spOf(pf,who);if(!o)return'';const f=normFx(o.fx);
  const chip=(attr,part,v,on,name,col)=>`<button class="fxC" ${attr}="${who}" data-part="${part}" data-v="${v}" aria-pressed="${on}" style="--fc:${col}">${name}</button>`;
  return`<div class="fxE"><div class="fxL"><span class="fxPw"><i style="background-image:url(${chibiUrl(artOfChar(who===undefined||who==='me'||who==='__me'?profCur().look:mateId(who))||LOBBY_ART[0])})"></i><canvas class="fxPv" width="560" height="300" data-fxpv="${who}" aria-label="特效預覽"></canvas></span><small>預覽：扣球 → 球飛過去 → 落地，一直重播</small></div>
    <div class="fxO"><div class="fxR"><h5>整套風格<small>三段一起換，顏色也換成這個風格的</small></h5><div class="fxCs">${FXS.map(s=>chip('data-fxall','',s.id,f.spk===s.id&&f.trail===s.id&&f.land===s.id,s.name,s.c1)).join('')}</div></div>
      ${acc('part','三段分開選','',FX_PARTS.map(([k,n])=>`<div class="fxR"><h5>${n}</h5><div class="fxCs">${chip('data-fx',k,'',!f[k],'原本的','#8b9bb5')}${FXS.map(s=>chip('data-fx',k,s.id,f[k]===s.id,s.name,s.c1)).join('')}</div></div>`).join(''))}
      <div class="fxR fxK"><label>主色<input type="color" data-fxc="${who}" data-k="c1" value="${f.c1}"></label><label>副色<input type="color" data-fxc="${who}" data-k="c2" value="${f.c2}"></label>
        <label class="fxA">強度<input type="range" min="${FX_AMT[0]*100}" max="${FX_AMT[1]*100}" step="10" data-fxc="${who}" data-k="amt" value="${Math.round(f.amt*100)}"></label>
        <button class="tb" data-fxall="${who}" data-v="">全部用原本的</button></div></div></div>`;}
// 畫完之後把預覽接上（畫布每次重畫都是新的）
export function fxEdStart(){const pf=profCur();if(!pf)return;document.querySelectorAll('canvas[data-fxpv]:not([data-fxlive])').forEach(cv=>{const who=cv.dataset.fxpv;fxPreview(cv,()=>{const o=spOf(profCur(),who);return o?normFx(o.fx):null;});});}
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
// 這張卡剋哪些特質（從特質的建議對策反查）
const counters=sid=>Object.keys(TRAITS).filter(t=>TRAITS[t].counter.includes(sid));
// 推薦：從大賽畫面打開，或賽前準備是大賽模式時，對手學校的推薦對策
const recoId=()=>{const id=TV.school||(MATCH.mode==='tour'?MATCH.school:null);return id&&SCHOOLS[id]?id:null;};
const recoSchool=()=>{const id=recoId();return id?SCHOOLS[id]:null;};
const recoList=()=>{const id=recoId();return id?tourReco(id):[];};
// 一鍵配點：每組加起來都是 18 點、每項最多 6 點（順序照 PK：力量、彈跳、速度、接球、舉球、攔網）
const AL_PS=[['進攻','pow',[6,5,3,1,1,2]],['防守','rcv',[1,2,5,6,2,2]],['舉球','set',[1,2,4,3,6,2]],['攔網','blk',[3,5,2,1,1,6]],['平均','spd',[3,3,3,3,3,3]]];
export function renderProfile(){const box=$('trBody');if(!box)return;const pf=profCur(),fk=focusKey();
  $('trWho').innerHTML=PROF.slots.map((p,i)=>`<button class="pill" data-pslot="${i}" aria-pressed="${i===PROF.cur&&!!p}">${p?esc(p.name):'＋ 新角色'}<small> ${p?`第 ${i+1} 格`:''}</small></button>`).join('');
  const ed=$('pfEdit'),pg=PGS.some(x=>x[0]===TV.page)?TV.page:'me',free=pf?ROLES.filter(r=>r!==prep.role&&mateLeft(pf,r)>0).length:0;
  $('trTabs').innerHTML=PGS.map(([k,n,d])=>`<button class="pgTab" role="tab" data-pg="${k}" aria-pressed="${k===pg}"><b>${icon({me:'pow',cards:'card',look:'style',team:'team',tac:'tac'}[k])} ${n}</b><small>${d}</small>${k==='team'&&free?`<em>${free} 人可加點</em>`:k==='me'&&pf&&Math.max(0,allocLeft(pf))+(pf.spp|0)>0?`<em>${allocLeft(pf)>0?`${allocLeft(pf)} 點可配`:`專精點 ${pf.spp|0}`}</em>`:''}</button>`).join('');
  $('pgTeam').hidden=pg!=='team';if($('pgTac'))$('pgTac').hidden=pg!=='tac';$('pgMe').hidden=pg!=='me';$('pgCards').hidden=pg!=='cards';$('pgLook').hidden=pg!=='look';
  renderMates();
  if(!pf&&$('pfSpec'))$('pfSpec').innerHTML='';
  if(!pf&&$('pfFx'))$('pfFx').innerHTML='';
  if(!pf){ed.innerHTML='<p class="sub">這一格還沒有角色，點上面的「＋ 新角色」建立。</p>';$('trTree').innerHTML='';$('trInfo').innerHTML='';$('trRadar').innerHTML='';$('pfProf').innerHTML='';return;}
  const lk=findChar(pf.look),lkA=artOfChar(lk.id),faces=ROLES.flatMap(r=>CHARS[r]).map(c=>{const a=artOfChar(c.id);return`<button class="lkF" data-look="${c.id}" aria-pressed="${c.id===lk.id}" title="${esc(c.name)}（${c.type}）" style="--rc:${a?a.color:c.hair}"><i style="${a?artFaceCss(a,1,.85):''}"></i><b>${esc(c.name)}</b></button>`;}).join('');
  const sk=Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote).map(id=>`<option value="${id}" ${id===pf.skin?'selected':''}>${esc(SKINS[id].name)}</option>`).join('');
  ed.innerHTML=`<div class="lkTop" style="--rc:${lkA?lkA.color:'var(--mc)'}">${lkA?`<i class="lkArt" style="background-image:url(${lkA.url})"></i>`:''}<div class="lkId"><label>名字<input id="pfName" maxlength="12" value="${esc(pf.name)}"></label>
    <div class="idR" title="左手：扣球側旋方向相反、對方攔網容易看錯邊、打右攻比較順手">慣用手<span class="pfHand"><button class="pill" data-hand="R" aria-pressed="${pf.hand!=='L'}">右手</button><button class="pill" data-hand="L" aria-pressed="${pf.hand==='L'}">左手</button></span></div></div></div>
    <div class="lkFs" role="group" aria-label="選長相">${faces}</div>
    ${acc('file','3D 模型和存檔',PROF.saveErr?'⚠ 沒有存成功':`打過 ${pf.games|0} 場`,`<label class="lkM">3D 模型<select id="pfSkin"><option value="">跟著長相</option>${sk}</select></label>
    <div class="idB"><button class="tb" id="pfExp" title="把三個角色欄位存成一個檔案">備份成檔案</button><button class="tb" id="pfImp" title="從備份檔還原（會蓋掉現在的三個欄位）">從備份還原</button><button class="tb" id="pfDel">刪除這個角色</button></div><input type="file" id="pfImpF" accept=".json,application/json" hidden>`)}
    <p class="pfSave${PROF.saveErr?' err':''}">${PROF.saveErr?'⚠ 沒有存成功：瀏覽器不讓網頁存資料（無痕視窗或空間滿了）。請按「備份成檔案」自己留一份。':'✔ 自動存檔'+(PROF.savedAt?'（'+new Date(PROF.savedAt).toLocaleTimeString()+'）':'')}</p>`;
  // 技能卡（2026-12-05 重做，暫時版）：上面是帶上場的格子；下面是工具列（搜尋、排序、快速篩選、種類和分支）＋卡片；說明欄在旁邊（手機貼在畫面下緣）
  const C=slotsOf(pf),tot=pfTotal(pf),lo=loOf(pf),R=recoList(),sc=recoSchool(),rn=ROLE[prep.role].name,pend=swapId(pf),F=TV.f;
  const tabs=Array.from({length:LO_SETS},(_,i)=>`<button class="pill" data-pset="${i}" aria-pressed="${i===pf.set}">組合 ${i+1}</button>`).join('');
  const lock=(k,need)=>`<button class="loSlot lock" data-slot="lock" data-why="熟練度加總 ${need} 級開放（現在 ${tot} 級）"><span class="loK">${k}</span><b>🔒 ${need} 級開放</b><small>熟練度加總（現在 ${tot}）</small></button>`;
  // 格子：data-cur＝格子裡的卡；data-sid＝可以直接拿下來的卡（只剩一張主動卡時不能拿）；pend＝等著換進來的卡（同一種的格子會亮起來）
  const slot=(id,key,kind)=>{const s=id&&TS[id],sw=!!(pend&&s&&!!TS[pend].act===!!s.act),rm=key!=='a'||!!lo.act2;
    if(!s)return`<button class="loSlot empty" data-slot="${key}"><span class="loK">${kind}</span><b>＋ 空格</b><small>點下面的卡片放進來</small></button>`;
    return`<button class="loSlot has${s.act?' act':''}${sw?' swap':''}" data-slot="${key}" data-cur="${id}" data-sid="${rm?id:''}" style="--bc:${cardCol(s)}"${sw?` aria-label="把${s.name}換成${TS[pend].name}"`:''}><span class="loArt">${cardArt(s,'s')}</span><span class="loK">${kind}</span><b>${s.name}</b><small>${sw?'點這格：換成「'+TS[pend].name+'」':s.sh||''}</small>${sw?'<i class="loSw">⇄</i>':rm?'<i class="loX" title="拿下來">×</i>':''}</button>`;};
  // 主動一排、被動一排
  const slots=`<div class="loRow a"><span class="loRl">◆<br>主動</span>${slot(lo.act,'a',`主動 1<span class="loKey">・${k1('skill')}</span>`)}${C.act>1?slot(lo.act2,'a2',`主動 2<span class="loKey">・${k1('skill2')}</span>`):lock('主動 2',SLOT_UNLOCK.act2)}</div>`
    +`<div class="loRow p"><span class="loRl">●<br>被動</span>${Array.from({length:SLOT_MAX.pas},(_,i)=>i<C.pas?slot(lo.pas[i],String(i),'被動'):lock('被動 4',SLOT_UNLOCK.pas4)).join('')}</div>`;
  const chip=(k,txt,cls)=>`<button class="loChip${cls?' '+cls:''}" data-lof="${k}" aria-pressed="${!!F[k]}">${txt}</button>`;
  $('trTree').innerHTML=`<div class="loHd"><div class="big2">${tabs}</div><span class="loBarB">${TV.undo?'<button class="tb" data-undo>復原</button>':''}<button class="tb" data-rolereco title="照你現在打的位置換成一套推薦的組合（可以復原）">${icon('star')}一鍵帶「${rn}」推薦</button></span></div>
    <div class="loBar${pend?' swapping':''}" aria-label="這場帶上場的技能卡">${slots}</div>
    <p class="loMsg" aria-live="polite"></p>
    <div class="kitH"><b>整套換上</b></div>
    <div class="kits">${kitsOf(prep.role,C).map(k=>{const on=[k.lo.act,k.lo.act2,...k.lo.pas].filter(Boolean).every(id=>isOn(lo,id));return`<button class="kit" data-kit="${k.id}" aria-pressed="${on}" title="${[k.lo.act,k.lo.act2].filter(Boolean).map(id=>'◆'+TS[id].name).concat(k.lo.pas.map(id=>TS[id].name)).join('・')}" style="--bc:${k.col}"><span class="kitF">${[k.lo.act,...k.lo.pas].filter(id=>TS[id]).slice(0,3).map(id=>`<i>${cardArt(TS[id],'k')}</i>`).join('')}</span><b>${k.name}</b><span>${k.tip}</span></button>`;}).join('')}</div>
    ${sc?`<div class="loReco"><span class="loRcL">對 <b></b> 推薦：${R.map(id=>TS[id]?`<em class="${isOn(lo,id)?'got':''}">${TS[id].name}</em>`:'').join('')}</span><span class="loRcB"><button class="tb" data-reco>一鍵帶推薦</button></span></div>`:''}
    <div class="loBarH"><b>自己挑</b><small>點一下帶上，再點一下拿下</small></div>
    <div class="loTools">
      <div class="loFind"><label class="loQ"><span>搜尋</span><input id="loQ" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="找名稱或效果，例如：攔網" value="${esc(F.q)}"></label>
        <label class="loSo"><span>排序</span><select id="loSort">${LO_SORTS.map(([k,n])=>`<option value="${k}" ${F.sort===k?'selected':''}>${n}</option>`).join('')}</select></label></div>
      <div class="loChips" role="group" aria-label="快速篩選">${chip('fit','★ 適合'+rn,'star')}${sc?chip('opp','剋這個對手','opp'):''}${chip('eqd','已帶上')}${chip('nw','新卡 '+TSK.filter(s=>s.nw).length+' 張','nw')}</div>
      <div class="loChips loTabs" role="group" aria-label="種類和分支（可以複選）"><button class="loTab" data-lotab="act" aria-pressed="${F.kind==='act'}">◆ 主動</button><button class="loTab" data-lotab="pas" aria-pressed="${F.kind==='pas'}">● 被動</button><i class="loSep"></i>${TB.map(b=>`<button class="loTab br" data-lotab="${b.id}" aria-pressed="${F.brs.includes(b.id)}" style="--bc:${b.col}">${b.name}</button>`).join('')}</div>
      <div class="loCnt"><span id="loCnt"></span><button class="loClr" data-loclr hidden>清除篩選</button></div>
    </div>
    <div class="loCards" id="loCards"></div>`;
  renderCards();
  $('trTree').querySelector('.loMsg').textContent=TV.msg||'';
  if(sc)$('trTree').querySelector('.loReco b').textContent=sc.name;
  renderInfo();refocus(fk);
  if($('pfSpec'))$('pfSpec').innerHTML=acc('spec','專精',(t=>t?'流派：'+t.name:'把能力切細來練（進階，可以先不管）')(spTitle(pf.sp)),specHTML(pf,'me'),(pf.spp|0)>0?'專精點 '+(pf.spp|0):'');
  if($('pfFx')){$('pfFx').innerHTML=fxEdHTML(pf,'me');fxEdStart();}
  // 能力與熟練度
  const st=profStats(pf);
  const left=allocLeft(pf);
  $('trRadar').innerHTML=`<div class="rdHero">${(a=>a?`<i class="rdArt" style="--lb:${a.color};background-image:url(${a.url})"><b>${esc(pf.name)}</b><em>${st100(PK.reduce((n,k)=>n+st[k],0)/PK.length)}<small>綜合</small></em></i>`:'')(artOfChar(pf.look))}${radarSvg(st)}</div>`+`<div class="pfAl"><div class="pfAlH" title="每項基本 ${st100(PF_BASE0)}，一點 +${st100(1)}，最多加 ${PF_AMAX} 點"><span>${left>0?'按 ＋ 加強，隨時可以重配':'點數都用了：按 − 拿回來，再加到別項'}</span>${(pf.spp|0)>0?`<button class="alSp" data-gospec>專精點 ${pf.spp|0} ↓</button>`:''}<span class="pfLeft${left>0?' go':''}">剩 <b>${left}</b> ／ ${PF_PTS} 點</span></div>${PK.map(k=>{const a=pf.alloc[k]|0;
      return`<div class="pfA" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${STAT[k]}</span><button data-al="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="${STAT[k]} 減一點">−</button><span class="dots">${Array.from({length:PF_AMAX},(_,i)=>`<u class="${i<a?'on':''}"></u>`).join('')}</span><button data-al="${k}" data-d="1" ${a>=PF_AMAX||left<=0?'disabled':''} aria-label="${STAT[k]} 加一點">＋</button><b>${st100(st[k])}</b></div>`;}).join('')}</div>`;
  $('trRadar').querySelector('.pfAl').firstElementChild.insertAdjacentHTML('afterend',`<div class="alPs"><span>一鍵配點</span>${AL_PS.map(([n,k,a])=>`<button data-alps="${n}" style="--sc:${STAT_COL[k]}" aria-pressed="${PK.every((q,i)=>(pf.alloc[q]|0)===a[i])}">${icon(k)}<b>${n}</b></button>`).join('')}</div>`);
  $('pfProf').innerHTML=`<div class="pfLv" style="margin-top:0">${PK.map(k=>{const L=pfLv(pf,k),need=pfNeed(L),x=pf.xp[k]||0,mx=L>=PF_MAXL;
      return`<div class="pfK" title="${PK_HOW[k]}" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${PK_N[k]}</span><b>Lv ${L}</b><i><em style="width:${mx?100:Math.round(x*100/need)}%"></em></i><small>${mx?'MAX':x+' / '+need}</small></div>`;}).join('')}</div>
    ${acc('how','怎麼練？','',`<div class="howL">${PK.map(k=>`<span style="--sc:${STAT_COL[k]}">${icon(k)}<b>${PK_N[k]}</b>${PK_HOW[k]}</span>`).join('')}</div><p class="mtD">每升 1 級，那項能力 +${st100(PF_STEP)}（最高 ${st100(PF_STMAX)}）</p>`)}`;}
// 隊伍分頁：左邊半個球場（四個位置各一位，點一位選取），右邊是那一位的面板
//   隊友：換角色、等級和經驗、加點、主動技能、王牌特質；自己：能力和這場帶的卡，連到另外兩個分頁
const CT_POS={set:[72,19],mb:[42,43],oh:[16,72],op:[84,72]};
export function renderMates(){const box=$('pfMates'),pf=profCur();if(!box)return;if(!pf){box.innerHTML='';return;}
  if(!ROLES.includes(TV.mate))TV.mate=ROLES.find(r=>r!==prep.role)||ROLES[0];
  const sel=TV.mate,acts=TSK.filter(s=>s.act&&!s.noAI);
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
      <div class="mtMe"><button class="tb" data-pg="me">改能力${(pf.spp|0)>0?`（專精點 ${pf.spp|0}）`:''}</button><button class="tb" data-pg="cards">換技能</button><button class="tb" data-pg="look">換外觀</button></div>
      <p class="mtD">想換位置：點球場上別的位置，在他的「外觀」分頁按「改成我來打這個位置」。</p></div>`;}
  else{const r=sel,m=pf.mates[r],c=charOf(r,mateId(r)),left=mateLeft(pf,r),tot=matePts(pf,r),L=m.lv|0,mx=L>=MATE_MAXL,need=mateNeed(L),aid=m.act||ROLE_ACT[r],A=TS[aid],psK=m.ps||CHAR_PSTYLE[c.id]||'bal';
    const st={};for(const k of PK)st[k]=Math.min(10,c.st[k]+(m.al[k]|0));
    const MT=[['st','能力',left>0?'剩 '+left+' 點':''],['sk','打法',''],['ch','外觀','']],tab=MTG[TV.mtab]||'st';
    const tile=(attr,v,on,name,desc)=>`<button class="mtChip mtTile" ${attr}="${r}" data-v="${v}" aria-pressed="${on}"><b>${name}</b><small>${esc(desc||'')}</small></button>`;
    let sec;
    if(tab==='st')sec=`<div class="mtSec mtSt"><h4 title="一點 +${st100(1)}，每項最多加 ${MATE_MAX} 點，升一級多 1 點">能力加點<small>剩 <b>${left}</b> ／ ${tot} 點</small>${left>0?`<button class="mtAu" data-mtauto="${r}">幫他加好</button>`:''}</h4>${PK.map(k=>{const a=m.al[k]|0,b0=c.st[k],v=Math.min(10,b0+a);
        return`<div class="mtR" style="--sc:${STAT_COL[k]}"><span>${icon(k)} ${STAT[k]}</span><button data-mt="${r}" data-k="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="${STAT[k]} 減一點">−</button><i class="mtBar"><em style="width:${b0*10}%"></em><em class="add" style="width:${(v-b0)*10}%"></em></i><b>${st100(v)}${a?`<u>含+${st100(a)}</u>`:''}</b><button data-mt="${r}" data-k="${k}" data-d="1" ${a>=MATE_MAX||left<=0||b0+a>=10?'disabled':''} aria-label="${STAT[k]} 加一點">＋</button></div>`;}).join('')}${acc('spec','專精',(t=>t?'流派：'+t.name:'進階，可以先不管')(spTitle(m.sp)),specHTML(pf,r),(m.spp|0)>0?'專精點 '+(m.spp|0):'')}</div>`;
    else if(tab==='sk')sec=`<div class="mtSec">${acc('ps','習慣',m.ps?PSTYLE[m.ps].name:'照角色（'+PSTYLE[CHAR_PSTYLE[c.id]||'bal'].name+'）',`<div class="mtTiles">${tile('data-mtps','',!m.ps,'照角色',PSTYLE[CHAR_PSTYLE[c.id]||'bal'].name+'為主，有時會換')}${(ROLE_PSTYLE[r]||[]).map(k=>tile('data-mtps',k,m.ps===k,PSTYLE[k].name,PSTYLE[k].desc)).join('')}</div>`)}${acc('act','主動技能',(A?A.name:'')+'・等級 '+mateSkLv(L),`<div class="mtBdg">${acts.map(x=>{const on=aid===x.id;return`<button class="mtBd" data-mtact="${r}" data-v="${x.id}" aria-pressed="${on}" style="--bc:${cardCol(x)}"><i>${cardArt(x,'s')}</i><b>${x.name}</b></button>`;}).join('')}</div>
        <p class="mtInfo"><b>${A?A.name:''}</b>${aid===ROLE_ACT[r]?'（這個位置的預設）':''}　${A?esc(A.sh||''):''}</p>`)}${acc('tr','王牌特質',m.tr&&TRAITS[m.tr]?TRAITS[m.tr].name:'不帶',`<p class="mtD">他這一場被抽成王牌時才會用上。</p><div class="mtTiles">${tile('data-mttr','',!m.tr,'不帶','')}${(ROLE_TRAITS[r]||[]).map(t=>tile('data-mttr',t,m.tr===t,TRAITS[t].name,TRAITS[t].desc.split(/[；：]/)[0])).join('')}</div>`)}</div>`;
    else sec=`<div class="mtSec">${acc('ch','角色',esc(c.name)+'・'+c.type,`<div class="mtCh">${CHARS[r].map(x=>`<button class="mtChip" data-mtch="${r}" data-v="${x.id}" aria-pressed="${x.id===c.id}">${(a=>a?`<i class="mtFc" style="--rc:${a.color};${artFaceCss(a,1,.85)}"></i>`:'')(artOfChar(x.id))}<b>${esc(x.name)}</b><small>${x.type}</small></button>`).join('')}</div>
        <div class="mtMe"><button class="tb" data-mtrole="${r}">改成我來打這個位置</button></div>`)}${acc('fx','扣球特效',(f=>f.spk&&FXSM[f.spk]?FXSM[f.spk].name:'原本的')(normFx(m.fx)),fxEdHTML(pf,r))}</div>`;
    panel=`<div class="mtP">${card(r,c.name,((t=>t?t.name+'・':'')(spTitle(m.sp)))+c.type+'・打法：'+PSTYLE[psK].name,st,`<div class="mtLv"><strong>Lv ${L}</strong><i><em style="width:${mx?100:Math.round((m.xp||0)*100/need)}%"></em></i><small>${mx?'已經最高等級':`再 ${need-(m.xp|0)} 經驗升級`}</small></div>`)}
      <div class="mtTabs" role="tablist">${MT.map(([k,n,x])=>`<button class="mtTab" role="tab" data-mtab="${k}" aria-pressed="${k===tab}">${n}${x?`<em>${x}</em>`:''}</button>`).join('')}</div>${sec}</div>`;}
  box.innerHTML=`<div class="tmG"><div class="tmL"><div class="ct" aria-label="我方半場"><div class="ctNet"></div>${ROLES.map(tok).join('')}</div>
    <p class="tmTip">點球場上的人來培養；一起打比賽就會升級</p></div>${panel}</div>`;
  fxEdStart();
  // 戰術分頁：三個方向各選一種，大磚塊
  const tb=$('pgTac');if(tb){const T=normTac(pf.tac);tb.innerHTML=TAC_KEYS.map(k=>`<div class="sec tacSec"><h3>${TACTICS[k].name}</h3><div class="mtTiles">${Object.keys(TACTICS[k].opts).map(v=>`<button class="mtChip mtTile" data-tac="${k}" data-v="${v}" aria-pressed="${T[k]===v}">${tacPic(k,v)}<b>${TACTICS[k].opts[v][0]}</b><small>${TACTICS[k].opts[v][1]}</small></button>`).join('')}</div></div>`).join('');}}
const RCOL={oh:'#ff7a2f',op:'#ffd23f',mb:'#9ab0ff',set:'#ff8fc0'};
// ── 技能卡：篩選、排序、卡片牆（2026-12-05，暫時版）──
//   TV.f：q 搜尋字、sort 排序、kind 全部／主動／被動、brs 分支（複選）、fit 適合我現在打的位置、opp 剋這個對手、eqd 已帶上、nw 新卡
const LO_SORTS=[['reco','推薦度'],['lv','熟練度等級'],['name','名稱'],['no','編號']];
const filterOn=()=>{const F=TV.f;return!!(F.q.trim()||F.kind!=='all'||F.brs.length||F.fit||F.opp||F.eqd||F.nw);};
const filterClear=()=>{Object.assign(TV.f,{q:'',kind:'all',brs:[],fit:false,opp:false,eqd:false,nw:false});};
const LO_TXT={},loText=s=>LO_TXT[s.id]||(LO_TXT[s.id]=cardText(s));
const oppTraits=()=>{const sc=recoSchool();return new Set(sc?(sc.stars||[]).flatMap(x=>x.traits||[]):[]);};
// 選中的卡還沒帶、而且它那一種的格子滿了 → 回傳那張卡（等使用者選要換掉哪一張；上面同一種的格子會亮起來）
function swapId(pf){const s=TV.sel&&TS[TV.sel];if(!pf||!s)return null;const C=slotsOf(pf),lo=loOf(pf);if(isOn(lo,s.id))return null;return(s.act?C.act<2||!!lo.act2:lo.pas.length>=C.pas)?s.id:null;}
function cardList(pf){const F=TV.f,lo=loOf(pf),role=prep.role,R=recoList(),q=F.q.trim().toLowerCase().split(/\s+/).filter(Boolean),xp=s=>pf.cards[s.id]|0;
  const hit=s=>!q.length?0:q.every(w=>s.name.toLowerCase().includes(w))?3:q.every(w=>(s.name+' '+(s.sh||'')+' '+TB.find(x=>x.id===s.br).name).toLowerCase().includes(w))?2:1;
  const L=TSK.map((s,i)=>({s,i,sc:cardScore(s,role,R),h:hit(s)})).filter(({s})=>(F.kind==='all'||(F.kind==='act')===!!s.act)&&(!F.brs.length||F.brs.includes(s.br))&&(!F.fit||cardFits(s,role))&&(!F.opp||R.includes(s.id))&&(!F.eqd||isOn(lo,s.id))&&(!F.nw||!!s.nw)&&q.every(w=>loText(s).includes(w)));
  L.sort(F.sort==='lv'?(a,b)=>xp(b.s)-xp(a.s)||a.i-b.i:F.sort==='name'?(a,b)=>a.s.name.localeCompare(b.s.name,'zh-Hant')||a.i-b.i:F.sort==='no'?(a,b)=>a.i-b.i:(a,b)=>b.h-a.h||b.sc-a.sc||xp(b.s)-xp(a.s)||a.i-b.i);
  TV.hit={};for(const x of L)TV.hit[x.s.id]=x.h;return L.map(x=>x.s);}
// 只重畫卡片牆和張數（打字搜尋時不動輸入框，注音打到一半不會被打斷）
//   塔羅牌風格的卡：編號＋種類、插圖（ui/skillArt.js）、名字橫幅、一句話效果、為什麼推薦、剋什麼；角落：已帶／剋對手、等級、新（位置推薦不另外貼標籤，看金色那一行理由）
export function renderCards(){const pf=profCur(),box=$('loCards');if(!pf||!box)return;const lo=loOf(pf),role=prep.role,R=recoList(),oppT=oppTraits(),L=cardList(pf);
  const card=s=>{const b=TB.find(x=>x.id===s.br),on=isOn(lo,s.id),cn=counters(s.id),opp=R.includes(s.id),star=opp||cardStar(s,role),why=TV.hit&&TV.hit[s.id]===1?'完整說明裡提到「'+esc(TV.f.q.trim())+'」':star?cardWhy(s,role,R,oppT):'',no=cardNo(s.id),lv=cardLv(pf.cards[s.id]);
    return`<button class="loCard tc${on?' on':''}${s.act?' act':''}${TV.sel===s.id?' sel':''}" data-sk="${s.id}" aria-pressed="${on}" aria-label="${s.name}：${s.act?'主動':'被動'}、${b.name}、Lv ${lv}${on?'、已帶上':''}${s.nw?'、新卡':''}${why?'、推薦：'+why:''}" style="--bc:${cardCol(s)}">
      ${on?'<em class="loOk tcBadge">✔ 已帶</em>':opp?'<em class="loRc tcBadge">剋對手</em>':''}<em class="tcLv">Lv ${lv}</em>${s.nw?'<em class="tcNew">新</em>':''}
      <span class="tcTop"><i>${s.act?'◆ 主動':'● 被動'}</i><i class="tcNo${no.length>4?' s':''}">${no}</i><i>${b.name}</i></span>
      <span class="tcArt">${cardArt(s,'p')}</span>
      <b class="tcNm">${s.name}</b><small>${s.sh||''}</small>${why?`<span class="tcWhy">${why}</span>`:''}${cn.length?`<span class="loCn">${cn.map(t=>`<i style="background:${TRAITS[t].col}">剋${TRAITS[t].name}</i>`).join('')}</span>`:''}</button>`;};
  const cut=!TV.all&&!filterOn()&&TV.f.sort==='reco'&&L.length>12&&!(TV.sel&&L.findIndex(s=>s.id===TV.sel)>=10),V=cut?L.slice(0,10):L;   /* 沒在篩選時先給最推薦的 10 張，不然要捲五個畫面 */
  box.innerHTML=L.length?V.map(card).join('')+(L.length>12&&!filterOn()&&TV.f.sort==='reco'?`<button class="loMore" data-loall>${cut?`看全部 ${L.length} 張`:'只看推薦的'}</button>`:''):'<p class="loNone">沒有符合的卡。換個字找找看，或 <button class="loClr" data-loclr>清除篩選</button></p>';
  const c=$('loCnt');if(c)c.textContent=cut?`先列最推薦的 ${V.length} 張`:`顯示 ${L.length}／${TSK.length} 張`+(TV.f.sort==='reco'?'（推薦的排前面）':'');
  const clr=$('trTree').querySelector('.loCnt [data-loclr]');if(clr)clr.hidden=!filterOn();}
// 說明欄：滑鼠指著、鍵盤停在上面、或剛點過的技能卡：完整效果、為什麼推薦、帶上／拿下／換掉哪一張
export function renderInfo(){const pf=profCur(),box=$('trInfo');if(!pf||!box)return;const st=profStats(pf),lo=loOf(pf),C=slotsOf(pf);
  const sid=TV.hov||TV.sel||(innerWidth>900&&innerHeight>520?lo.act:''),s=sid&&TS[sid];box.classList.toggle('none',!s);
  if(!s){box.innerHTML=`<div class="tiE tiO">${icon('card')}<span>指著一張卡，看它的效果</span></div>`;return;}
  const b=TB.find(x=>x.id===s.br),m=skMul(st,s.id),on=isOn(lo,s.id),cn=counters(s.id),cl=cardLv(pf.cards[s.id]),rd=t=>t.replace(/\d+\.\d{3,}/g,x=>String(+(+x).toFixed(1))),why=cardWhy(s,prep.role,recoList(),oppTraits());
  const full=!on&&(s.act?C.act<2||!!lo.act2:lo.pas.length>=C.pas),only=on&&lo.act===s.id&&!lo.act2,cur=s.act?[lo.act,lo.act2].filter(Boolean):lo.pas;
  const act=on?(only?'<span class="tiNote">至少要帶 1 張主動卡：先帶上另一張，才能拿下這張</span>':`<button class="tb" data-loeq="${s.id}">拿下來</button>`)
    :!full?`<button class="tb pri" data-loeq="${s.id}">帶上場</button>`
    :`<span class="tiNote">${s.act?'主動':'被動'} ${cur.length} 格都滿了，要換掉哪一張？（也可以點上面亮起來的格子）</span>`+cur.map(id=>`<button class="tb sw" data-loswap="${id}" data-new="${s.id}">換掉「${TS[id].name}」</button>`).join('')+'<button class="tb" data-loclose>不換了</button>';
  box.innerHTML=`<div class="tiTop"><span class="tiArt">${cardArt(s,'i')}</span><div class="tiH"><b style="color:${cardCol(s)}">${s.name}</b><span>${s.nw?'<em class="tcNew st">新</em>':''}${s.act?'◆ 主動卡':'● 被動卡'}・${b.name}・Lv ${cl}${on?'・<em class="loOn">已帶上場</em>':''}</span><span>${s.act?'用掉的時機：'+(s.when||''):'一直有效，不用按'}</span></div><button class="tiX" data-loclose aria-label="關閉說明">×</button></div>
      <div class="tiE">${rd(s.d(s.max*cardK(cl),m))}</div>${why?`<div class="tiW">★ ${why}</div>`:''}
      <div class="tiAct">${act}</div>
      <div class="tiM">卡片熟練度 Lv ${cl}（效果 ${Math.round(cardK(cl)*100)}%）${cl<5?`・還差 ${CARD_NEED[cl]-(pf.cards[s.id]|0)} 點熟練度升級（帶上場一場 +1，${s.act?'每發動一次 +2':'被動卡每場 +1'}）`:'・已經最高'}</div>${cn.length?`<div class="tiM">剋：${cn.map(t=>TRAITS[t].name).join('、')}</div>`:''}${s.act?`<div class="tiM">威力看${STAT[b.stat]}：目前 ${st100(st[b.stat])} → 倍率 ×${m.toFixed(2)}（能力越高，技能越強）</div>`:''}`;}
// 目前這套組合（照這個角色開了幾格整理）
const loOf=pf=>normLo(pf.sets[pf.set],'oh',slotsOf(pf));
const isOn=(lo,id)=>lo.act===id||lo.act2===id||lo.pas.includes(id);
// 點卡片：沒帶就帶上，帶了就拿下來（一步）。格子滿了 → 不報錯，回傳 full，畫面改成問要換掉哪一張
//   主動：第 2 格空著就放進去；拿下第 1 張時第 2 張補上來（至少要帶 1 張）。被動：放進空格
function toggle(sid){const pf=profCur(),s=TS[sid];if(!pf||!s)return{ok:false};const C=slotsOf(pf),lo=loOf(pf);let msg='';
  if(s.act){
    if(lo.act===sid){if(!lo.act2)return{ok:false,msg:'至少要帶 1 張主動卡：點別張主動卡帶上之後，才能拿下這張'};lo.act=lo.act2;delete lo.act2;msg=`拿下「${s.name}」，「${TS[lo.act].name}」移到第 1 格（按 ${k1('skill')}）`;}
    else if(lo.act2===sid){delete lo.act2;msg=`拿下「${s.name}」`;}
    else if(C.act>1&&!lo.act2){lo.act2=sid;msg=`第 2 張主動卡帶上「${s.name}」（按 ${k1('skill2')}）`;}
    else return{ok:false,full:1,msg:`主動卡的格子滿了：要把「${s.name}」換進來，點上面亮起來的格子（或在說明欄選要換掉哪一張）`};}
  else if(lo.pas.includes(sid)){lo.pas=lo.pas.filter(x=>x!==sid);msg=`拿下「${s.name}」`;}
  else{if(lo.pas.length>=C.pas)return{ok:false,full:1,msg:`被動 ${C.pas} 格都滿了：要把「${s.name}」換進來，點上面亮起來的格子（或在說明欄選要換掉哪一張）`};lo.pas.push(sid);msg=`帶上「${s.name}」`;}
  pf.sets[pf.set]=lo;profSave();return{ok:true,msg};}
function unequip(sid){const pf=profCur();if(!pf)return;const lo=loOf(pf);if(lo.act2===sid)delete lo.act2;lo.pas=lo.pas.filter(x=>x!==sid);pf.sets[pf.set]=lo;profSave();}
// 換卡：把 oldId 那一格換成 newId（同一種才能換）
function swapIn(newId,oldId){const pf=profCur(),a=TS[newId],b=TS[oldId];if(!pf||!a||!b||!!a.act!==!!b.act)return'';const lo=loOf(pf);if(isOn(lo,newId)||!isOn(lo,oldId))return'';
  if(lo.act===oldId)lo.act=newId;else if(lo.act2===oldId)lo.act2=newId;else lo.pas=lo.pas.map(x=>x===oldId?newId:x);
  pf.sets[pf.set]=lo;profSave();return`「${b.name}」換成「${a.name}」`;}
const snapUndo=()=>{const pf=profCur();TV.undo=pf?{set:pf.set,lo:JSON.parse(JSON.stringify(pf.sets[pf.set]))}:null;};
function cardClick(sid){const r=toggle(sid);TV.sel=sid;TV.hov=null;if(r.ok){SFX.call&&SFX.call();TV.undo=null;}TV.msg=r.msg||'';renderProfile();}
function doSwap(newId,oldId){snapUndo();const m=swapIn(newId,oldId);if(m){SFX.call&&SFX.call();TV.msg=m+'（按「復原」可以換回來）';TV.sel=newId;}else TV.undo=null;TV.hov=null;renderProfile();}
// 一鍵帶這個位置的推薦組合（model/cardReco.js）；可以按「復原」
function takeRole(){const pf=profCur();if(!pf)return'';pf.sets[pf.set]=normLo(roleLoadout(prep.role,slotsOf(pf)),prep.role,slotsOf(pf));profSave();return`換成「${ROLE[prep.role].name}」的推薦組合了（按「復原」可以換回來）`;}
// 換上一整套（model/cardReco.js 的 kitsOf）；可以按「復原」
function takeKit(id){const pf=profCur();if(!pf)return'';const k=kitsOf(prep.role,slotsOf(pf)).find(x=>x.id===id);if(!k)return'';pf.sets[pf.set]=normLo(k.lo,prep.role,slotsOf(pf));TV.sel=null;profSave();return`換上「${k.name}」了（按「復原」可以換回來）`;}
// 重畫之後把鍵盤焦點放回原本那顆按鈕（整塊重畫，不然按一下 Enter 焦點就不見了）
const focusKey=()=>{const a=document.activeElement;if(!a||!a.closest||!a.closest('#trTree,#trInfo'))return null;if(a.id)return'#'+a.id;const d=a.dataset,k=['sk','slot','lotab','lof','loeq','loswap','pset'].find(k=>d[k]!==undefined);return k?`[data-${k}="${d[k]}"]`:null;};
const refocus=fk=>{if(!fk)return;const box=$('pgCards'),el=box.querySelector(fk)||TV.sel&&box.querySelector(`#loCards [data-sk="${TV.sel}"]`);if(el&&el!==document.activeElement)el.focus({preventScroll:true});};
// 一鍵帶推薦：被動格放推薦的被動（已經帶的推薦卡留著），推薦裡有主動卡就換成它；可以按「復原」
function takeReco(){const pf=profCur(),R=recoList();if(!pf||!R.length)return'';const C=slotsOf(pf),lo=loOf(pf);
  const ra=R.find(id=>TS[id]&&TS[id].act);if(ra&&lo.act2!==ra)lo.act=ra;
  const rp=R.filter(id=>TS[id]&&!TS[id].act),keep=lo.pas.filter(id=>rp.includes(id)),add=rp.filter(id=>!keep.includes(id));
  const pas=keep.concat(add).slice(0,C.pas);for(const id of lo.pas)if(pas.length<C.pas&&!pas.includes(id))pas.push(id);
  const left=rp.filter(id=>!pas.includes(id)).map(id=>TS[id].name);
  lo.pas=pas;pf.sets[pf.set]=lo;profSave();return'帶上推薦的技能卡了'+(left.length?`（格子不夠，沒帶：${left.join('、')}）`:'');}

// 換隊友的角色類型：加的點數不能讓能力超過 10（內部值；畫面上是 100）
export function mateChar(r,id){pickChar(r,id);const pf=profCur();if(pf&&pf.mates&&pf.mates[r]){for(const k of PK)pf.mates[r].al[k]=Math.min(pf.mates[r].al[k]|0,Math.max(0,10-charOf(r,id).st[k]));profSave();}}
export function init_ui_profile(){
document.addEventListener('click',e=>{const b=e.target.closest('[data-openprof]');if(b)openProfile({tab:b.dataset.openprof==='team'?'team':b.dataset.openprof||'me'});});
document.addEventListener('click',e=>{if($('vTree').hidden)return;
  const w=e.target.closest('[data-pslot]');if(w){const i=+w.dataset.pslot;if(!PROF.slots[i])profNew(i,'角色 '+(i+1),prep.chars[prep.role],prep.role);else{PROF.cur=i;profSave();}TV.sel=null;renderProfile();return;}
  const st=e.target.closest('[data-pset]');if(st){const pf=profCur();if(pf){pf.set=+st.dataset.pset;profSave();renderProfile();}return;}
  const n=e.target.closest('[data-sk]');if(n){cardClick(n.dataset.sk);return;}
  const eq=e.target.closest('[data-loeq]');if(eq){cardClick(eq.dataset.loeq);return;}
  const sw=e.target.closest('[data-loswap]');if(sw){doSwap(sw.dataset.new,sw.dataset.loswap);return;}
  if(e.target.closest('[data-loclose]')){TV.sel=null;TV.hov=null;TV.msg='';renderProfile();return;}
  const sl=e.target.closest('[data-slot]');if(sl){const k=sl.dataset.slot,cur=sl.dataset.cur,pend=swapId(profCur());
    if(k==='lock'){TV.msg=sl.dataset.why||'';}
    else if(pend&&cur&&!!TS[pend].act===!!TS[cur].act){doSwap(pend,cur);return;} /* 有卡等著換進來：點同一種的格子＝換掉這一張 */
    else if(sl.dataset.sid){if(k==='a')TV.msg=toggle(cur).msg||'';else{unequip(cur);TV.msg=`拿下「${TS[cur].name}」`;}TV.undo=null;SFX.call&&SFX.call();}
    else if(k==='a'){TV.f.kind='act';TV.msg='至少要帶 1 張主動卡：在下面點別張主動卡，會放進第 2 格；之後就能拿下這張';}
    else{if(k==='a2')TV.f.kind='act';else if(TV.f.kind==='act')TV.f.kind='pas';TV.msg=k==='a2'?'在下面點一張主動卡，放進第 2 格':'點下面的卡片，就會放進空格';}
    renderProfile();return;}
  const tb=e.target.closest('[data-lotab]');if(tb){const k=tb.dataset.lotab,F=TV.f;if(k==='act'||k==='pas')F.kind=F.kind===k?'all':k;else F.brs=F.brs.includes(k)?F.brs.filter(x=>x!==k):[...F.brs,k];TV.msg='';renderProfile();return;}
  const lf=e.target.closest('[data-lof]');if(lf){TV.f[lf.dataset.lof]=!TV.f[lf.dataset.lof];TV.msg='';renderProfile();return;}
  if(e.target.closest('[data-loclr]')){filterClear();TV.msg='';renderProfile();const q=$('loQ');if(q)q.focus({preventScroll:true});return;}
  if(e.target.closest('[data-rolereco]')){snapUndo();TV.msg=takeRole();SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.closest('[data-reco]')){snapUndo();TV.msg=takeReco();SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.closest('[data-undo]')){const pf=profCur(),u=TV.undo;if(pf&&u){pf.sets[u.set]=u.lo;profSave();}TV.undo=null;TV.msg='恢復成原本的技能卡';renderProfile();return;}
  if(e.target.id==='pfDel'){const b=e.target;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認刪除（熟練度會不見）';setTimeout(()=>{b.dataset.arm='';b.textContent='刪除這個角色';},3000);return;}profDel(PROF.cur);renderProfile();return;}
  const lf2=e.target.closest('[data-look]');if(lf2){const pf=profCur();if(pf){pf.look=findChar(lf2.dataset.look).id;profSave();SFX.call&&SFX.call();renderProfile();}return;}
  const hd=e.target.closest('[data-hand]');if(hd){const pf=profCur();if(pf){pf.hand=hd.dataset.hand==='L'?'L':'R';profSave();renderProfile();}return;}
  const al=e.target.closest('[data-al]');if(al){const pf=profCur();if(pf&&allocAdd(pf,al.dataset.al,+al.dataset.d)){SFX.call&&SFX.call();renderProfile();}return;}
  if(e.target.closest('[data-gospec]')){TV.acc.spec=true;renderProfile();const q=$('pfSpec');if(q)q.scrollIntoView({block:'start',behavior:'smooth'});return;}
  const ap=e.target.closest('[data-alps]');if(ap){const pf=profCur(),x=AL_PS.find(q=>q[0]===ap.dataset.alps);if(pf&&x){PK.forEach((k,i)=>{pf.alloc[k]=x[2][i];});profSave();SFX.call&&SFX.call();renderProfile();}return;}
  const mau=e.target.closest('[data-mtauto]');if(mau){const pf=profCur(),r=mau.dataset.mtauto;if(pf){const b=CHARS[r].find(c=>c.id===mateId(r))||CHARS[r][0],L=PK.slice().sort((p,q)=>b.st[q]-b.st[p]);for(const k of L)while((b.st[k]+(pf.mates[r].al[k]|0))<10&&mateAdd(pf,r,k,1));SFX.call&&SFX.call();renderProfile();}return;}
  const mt=e.target.closest('[data-mt]');if(mt){const pf=profCur();if(pf&&mateAdd(pf,mt.dataset.mt,mt.dataset.k,+mt.dataset.d)){SFX.call&&SFX.call();renderProfile();}return;}
  const pgb=e.target.closest('[data-pg]');if(pgb){TV.page=pgb.dataset.pg;TV.msg='';renderProfile();return;}
  const ms=e.target.closest('[data-mtsel]');if(ms){TV.mate=ms.dataset.mtsel;renderMates();if(innerWidth<900){const el=$('pfMates').querySelector('.mtP');if(el)el.scrollIntoView({block:'start',behavior:'smooth'});}return;} /* 手機：球場佔一屏，點人後捲到他的面板 */
  const sb=e.target.closest('[data-sp]');if(sb){const pf=profCur();if(pf&&(+sb.dataset.d>0?spAdd:spSub)(pf,sb.dataset.sp,sb.dataset.k)){SFX.call&&SFX.call();renderProfile();}return;}
  const sr=e.target.closest('[data-spreset]');if(sr){const pf=profCur();if(pf){spReset(pf,sr.dataset.spreset);renderProfile();}return;}
  const fa=e.target.closest('[data-fxall]');if(fa){const pf=profCur(),v=fa.dataset.v,s=FXSM[v];if(pf){fxSet(pf,fa.dataset.fxall,s?{spk:v,trail:v,land:v,c1:s.c1,c2:s.c2}:{spk:'',trail:'',land:''});SFX.call&&SFX.call();renderProfile();}return;}
  const fb=e.target.closest('[data-fx]');if(fb){const pf=profCur();if(pf){fxSet(pf,fb.dataset.fx,{[fb.dataset.part]:fb.dataset.v});SFX.call&&SFX.call();renderProfile();}return;}
  const mb=e.target.closest('[data-mtab]');if(mb){setMtab(mb.dataset.mtab);if(mb.dataset.mtab==='sk'||mb.dataset.mtab==='ch'){TV.acc.ps=TV.acc.ch=true;TV.acc.act=TV.acc.tr=TV.acc.fx=false;}renderMates();return;}
  const ac=e.target.closest('[data-acc]');if(ac){const k=ac.dataset.acc,v=!TV.acc[k],g=['ps','act','tr'].includes(k)?['ps','act','tr']:['ch','fx'].includes(k)?['ch','fx']:[k];for(const x of g)TV.acc[x]=false;TV.acc[k]=v;renderProfile();const q=document.querySelector(`#trBody .pgP:not([hidden]) [data-acc="${k}"]`);if(q)q.focus({preventScroll:true});return;}
  if(e.target.closest('[data-loall]')){TV.all=!TV.all;renderCards();return;}
  const kb=e.target.closest('[data-kit]');if(kb){snapUndo();TV.msg=takeKit(kb.dataset.kit);SFX.call&&SFX.call();renderProfile();return;}
  const mc=e.target.closest('[data-mtch]');if(mc){mateChar(mc.dataset.mtch,mc.dataset.v);SFX.call&&SFX.call();renderProfile();return;}
  const ma=e.target.closest('[data-mtact]');if(ma){const pf=profCur();if(pf){pf.mates[ma.dataset.mtact].act=ma.dataset.v;profSave();SFX.call&&SFX.call();renderMates();}return;}
  const mr=e.target.closest('[data-mttr]');if(mr){const pf=profCur();if(pf){pf.mates[mr.dataset.mttr].tr=mr.dataset.v;profSave();SFX.call&&SFX.call();renderMates();}return;}
  const mp=e.target.closest('[data-mtps]');if(mp){const pf=profCur();if(pf){pf.mates[mp.dataset.mtps].ps=mp.dataset.v;profSave();SFX.call&&SFX.call();renderMates();}return;}
  const tc=e.target.closest('[data-tac]');if(tc){const pf=profCur();if(pf){pf.tac=normTac(Object.assign({},pf.tac,{[tc.dataset.tac]:tc.dataset.v}));profSave();SFX.call&&SFX.call();renderMates();}return;}
  const mo=e.target.closest('[data-mtrole]');if(mo){prep.role=mo.dataset.mtrole;savePrep();TV.mate=prep.role;renderProfile();return;}
  if(e.target.id==='pfExp'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([profExport()],{type:'application/json'}));a.download='排球角色備份.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;}
  if(e.target.id==='pfImp'){$('pfImpF').click();return;}
  if(e.target.id==='trBack'){show(TV.from||'vPrep');}});
document.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='loQ'&&!$('vTree').hidden){TV.f.q=t.value;renderCards();return;}if(!t||!t.dataset||!t.dataset.fxc||$('vTree').hidden)return;const pf=profCur();if(pf)fxSet(pf,t.dataset.fxc,{[t.dataset.k]:t.dataset.k==='amt'?+t.value/100:t.value});});
document.addEventListener('change',e=>{if($('vTree').hidden)return;if(e.target.id==='loSort'){TV.f.sort=e.target.value;renderCards();return;}if(e.target.id==='loQ')return;if(e.target.dataset&&e.target.dataset.fxc)return;const pf=profCur();if(!pf)return;
  if(e.target.id==='pfImpF'){const fl=e.target.files[0];if(fl)fl.text().then(t=>{TV.msg=profImport(t)?'已經從備份還原':'這個檔案不是角色備份，沒有變更';renderProfile();});return;}
  if(e.target.id==='pfName'){pf.name=e.target.value.trim().slice(0,12)||pf.name;profSave();renderProfile();}
  
  else if(e.target.id==='pfSkin'){const v=e.target.value;pf.skin=v;profSave();if(v&&SKINS[v]&&!SKINS[v].gltf){e.target.disabled=true;loadRemote(v).then(()=>{e.target.disabled=false;});}}});
// 說明欄跟著滑鼠或鍵盤焦點（卡片牆的卡、上面格子裡的卡）
const hovOf=t=>{const n=t&&t.closest&&t.closest('[data-sk],[data-cur]');return n?(n.dataset.sk||n.dataset.cur||null):null;};
document.addEventListener('mouseover',e=>{if($('vTree').hidden)return;const at=e.clientX+','+e.clientY;if(at===TV.ptAt)return;TV.ptAt=at;   /* 滑鼠沒有動、只是畫面捲了（用鍵盤選卡時）瀏覽器也會送這個事件：不要把說明欄搶走 */const hv=hovOf(e.target);if(hv!==TV.hov){TV.hov=hv;renderInfo();}});
document.addEventListener('focusin',e=>{if($('vTree').hidden||!e.target.closest||!e.target.closest('#trTree'))return;const hv=hovOf(e.target);if(hv&&hv!==TV.hov){TV.hov=hv;renderInfo();}});
// 鍵盤：/ 跳到搜尋框；Esc 清掉搜尋字，沒有字就取消選中的卡
document.addEventListener('keydown',e=>{if($('vTree').hidden||$('pgCards').hidden)return;const t=e.target,typing=t&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
  if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const q=$('loQ');if(q){e.preventDefault();q.focus();q.select();}}
  else if(e.key==='Escape'){if(t&&t.id==='loQ'&&TV.f.q){e.preventDefault();TV.f.q='';t.value='';renderCards();}else if(TV.sel||TV.hov){TV.sel=null;TV.hov=null;TV.msg='';renderProfile();}}});
}
