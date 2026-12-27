// 「我的球隊」技能分頁的畫面：帶上場的格子、篩選、卡片牆、說明欄
import { $ } from '../../core/dom.js';
import { STAT } from '../../data/characters.js';
import { artFaceCss, artOfChar } from '../../data/lobbyArt.js';
import { CARD_NEED, cardK, cardLv, st100 } from '../../data/proficiency.js';
import { SKC, TB } from '../../data/skilltree.js';
import { TRAITS } from '../../data/traits.js';
import { k1 } from '../../input/keys.js';
import { cardFits, cardScore, cardStar, cardText, cardWhy, kitsOf } from '../../model/cardReco.js';
import { TS, skMul } from '../../model/loadout.js';
import { LO_SETS, SLOT_MAX, SLOT_UNLOCK, findChar, pfTotal, profCh, profCur, profStats, slotsOf } from '../../model/profile.js';
import { icon } from '../icons.js';
import { isOn, loOf } from './cardOps.js';
import { plain } from './plain.js';
import { TV, counters, esc, recoList, recoSchool } from './state.js';
import { cardArt, cardCol } from '../skillArt.js';

// 技能卡（2026-12-05 重做，暫時版）：上面是帶上場的格子；下面是工具列（搜尋、排序、快速篩選、種類和分支）＋卡片；說明欄在旁邊（手機貼在畫面下緣）
export function renderCardPage(pf,fk){
  const C=slotsOf(pf),tot=pfTotal(pf),lo=loOf(pf),R=recoList(),sc=recoSchool(),lk=findChar(pf.look),me=lk.name,meA=artOfChar(lk.id),pend=swapId(pf),F=TV.f;
  const tabs=Array.from({length:LO_SETS},(_,i)=>`<button class="pill" data-pset="${i}" aria-pressed="${i===pf.set}">組合 ${i+1}</button>`).join('');
  const lock=(k,need)=>`<button class="loSlot lock" data-slot="lock" data-why="熟練度加總 ${need} 級開放（現在 ${tot} 級）"><span class="loK">${k}</span><b>🔒 ${need} 級開放</b><small>熟練度加總（現在 ${tot}）</small></button>`;
  // 格子：data-cur＝格子裡的卡；data-sid＝可以直接拿下來的卡（只剩一張主動卡時不能拿）；pend＝等著換進來的卡（同一種的格子會亮起來）
  const slot=(id,key,kind)=>{const s=id&&TS[id],sw=!!(pend&&s&&!!TS[pend].act===!!s.act),rm=key!=='a'||!!lo.act2;
    if(!s)return`<button class="loSlot empty" data-slot="${key}"><span class="loK">${kind}</span><b>＋ 空格</b><small>點下面的卡片放進來</small></button>`;
    return`<button class="loSlot has${s.act?' act':''}${sw?' swap':''}" data-slot="${key}" data-cur="${id}" data-sid="${rm?id:''}" style="--bc:${cardCol(s)}"${sw?` aria-label="把${s.name}換成${TS[pend].name}"`:''}><span class="loArt">${cardArt(s,'s')}</span><span class="loK">${kind}</span><b>${s.name}</b><small>${plain(s)}</small>${sw?'<i class="loSw">⇄</i>':rm?`<i class="loX" data-rm="${id}" title="拿下來">×</i>`:''}</button>`;};
  // 主動一排、被動一排
  const slots=`<div class="loRow a"><span class="loRl">◆<br>主動</span>${slot(lo.act,'a',`主動 1<span class="loKey">・${k1('skill')}</span>`)}${C.act>1?slot(lo.act2,'a2',`主動 2<span class="loKey">・${k1('skill2')}</span>`):lock('主動 2',SLOT_UNLOCK.act2)}</div>`
    +`<div class="loRow p"><span class="loRl">●<br>被動</span>${Array.from({length:SLOT_MAX.pas},(_,i)=>i<C.pas?slot(lo.pas[i],String(i),'被動'):lock('被動 4',SLOT_UNLOCK.pas4)).join('')}</div>`;
  const chip=(k,txt,cls)=>`<button class="loChip${cls?' '+cls:''}" data-lof="${k}" aria-pressed="${!!F[k]}">${txt}</button>`;
  $('trTree').innerHTML=`<div class="loWho" style="--rc:${meA?meA.color:'var(--mc)'}">${meA?`<i style="${artFaceCss(meA,1,.85)}"></i>`:''}<b>${esc(me)}的技能</b><span>只有${esc(me)}會，共 ${SKC[lk.id].length} 招</span><button class="tb" data-pg="look">換角色</button></div>
    <div class="loHd"><div class="big2">${tabs}</div><span class="loBarB">${TV.undo?'<button class="tb" data-undo>復原</button>':''}<button class="tb" data-rolereco title="換回${esc(me)}的預設組合（可以復原）">${icon('star')}用預設組合</button></span></div>
    <div class="loBar${pend?' swapping':''}" aria-label="這場帶上場的技能卡">${slots}</div>
    <div class="kitH"><b>整套換上</b></div>
    <div class="kits">${kitsOf(lk.id).map(k=>{const on=[k.lo.act,k.lo.act2,...k.lo.pas].filter(Boolean).every(id=>isOn(lo,id));return`<button class="kit" data-kit="${k.id}" aria-pressed="${on}" title="${[k.lo.act,k.lo.act2].filter(Boolean).map(id=>'◆'+TS[id].name).concat(k.lo.pas.map(id=>TS[id].name)).join('・')}" style="--bc:${k.col}"><span class="kitF">${[k.lo.act,...k.lo.pas].filter(id=>TS[id]).slice(0,3).map(id=>`<i>${cardArt(TS[id],'k')}</i>`).join('')}</span><b>${k.name}</b><span>${k.tip}</span></button>`;}).join('')}</div>
    ${sc?`<div class="loReco"><span class="loRcL">對 <b></b> 推薦：${R.map(id=>TS[id]?`<em class="${isOn(lo,id)?'got':''}">${TS[id].name}</em>`:'').join('')}</span><span class="loRcB"><button class="tb" data-reco>一鍵帶推薦</button></span></div>`:''}
    <div class="loBarH"><b>自己挑</b><small>點卡片看說明、帶上場</small></div>
    <div class="loTools">
      <div class="loFind"><label class="loQ"><span>搜尋</span><input id="loQ" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="找名稱或效果，例如：攔網" value="${esc(F.q)}"></label>
        <label class="loSo"><span>排序</span><select id="loSort">${LO_SORTS.map(([k,n])=>`<option value="${k}" ${F.sort===k?'selected':''}>${n}</option>`).join('')}</select></label></div>
      <div class="loChips" role="group" aria-label="快速篩選">${chip('fit','★ 推薦','star')}${sc?chip('opp','剋這個對手','opp'):''}${chip('eqd','已帶上')}</div>
      <div class="loChips loTabs" role="group" aria-label="種類和分支（可以複選）"><button class="loTab" data-lotab="act" aria-pressed="${F.kind==='act'}">◆ 主動</button><button class="loTab" data-lotab="pas" aria-pressed="${F.kind==='pas'}">● 被動</button><i class="loSep"></i>${TB.map(b=>`<button class="loTab br" data-lotab="${b.id}" aria-pressed="${F.brs.includes(b.id)}" style="--bc:${b.col}">${b.name}</button>`).join('')}</div>
      <div class="loCnt"><span id="loCnt"></span><button class="loClr" data-loclr hidden>清除篩選</button></div>
    </div>
    <div class="loCards" id="loCards"></div>`;
  renderCards();
  renderMsg();
  if(sc)$('trTree').querySelector('.loReco b').textContent=sc.name;
  renderInfo();refocus(fk);}
// 剛剛做了什麼：浮在畫面下緣（捲到哪裡都看得到），可以馬上復原；過幾秒收起來（上面那排的「復原」還在）
let msgT=0;
//   放在 #vTree 底下、不放在內容框裡：內容框有進場動畫，fixed 會變成跟著內容框跑
export function renderMsg(){let m=$('loMsg');if(!m){m=document.createElement('div');m.id='loMsg';m.className='loMsg';m.setAttribute('aria-live','polite');$('vTree').appendChild(m);}clearTimeout(msgT);m.innerHTML=TV.msg?`<span>${esc(TV.msg)}</span>${TV.undo?'<button class="tb" data-undo>復原</button>':''}`:'';
  if(TV.msg)msgT=setTimeout(()=>{TV.msg='';m.innerHTML='';},6000);}
// ── 技能卡：篩選、排序、卡片牆（2026-12-05，暫時版）──
//   TV.f：q 搜尋字、sort 排序、kind 全部／主動／被動、brs 分支（複選）、fit 適合我現在打的位置、opp 剋這個對手、eqd 已帶上、nw 新卡
const LO_SORTS=[['reco','推薦度'],['lv','熟練度等級'],['name','名稱'],['no','編號']];
const filterOn=()=>{const F=TV.f;return!!(F.q.trim()||F.kind!=='all'||F.brs.length||F.fit||F.opp||F.eqd);};
export const filterClear=()=>{Object.assign(TV.f,{q:'',kind:'all',brs:[],fit:false,opp:false,eqd:false,nw:false});};
const LO_TXT={},loText=s=>LO_TXT[s.id]||(LO_TXT[s.id]=cardText(s)+' '+plain(s));
const oppTraits=()=>{const sc=recoSchool();return new Set(sc?(sc.stars||[]).flatMap(x=>x.traits||[]):[]);};
// 選中的卡還沒帶、而且它那一種的格子滿了 → 回傳那張卡（等使用者選要換掉哪一張；上面同一種的格子會亮起來）
export function swapId(pf){const s=TV.sel&&TS[TV.sel];if(!pf||!s)return null;const C=slotsOf(pf),lo=loOf(pf);if(isOn(lo,s.id))return null;return(s.act?C.act<2||!!lo.act2:lo.pas.length>=C.pas)?s.id:null;}
function cardList(pf){const F=TV.f,lo=loOf(pf),R=recoList(),q=F.q.trim().toLowerCase().split(/\s+/).filter(Boolean),xp=s=>pf.cards[s.id]|0;
  const hit=s=>!q.length?0:q.every(w=>s.name.toLowerCase().includes(w))?3:q.every(w=>(s.name+' '+(s.sh||'')+' '+TB.find(x=>x.id===s.br).name).toLowerCase().includes(w))?2:1;
  const L=SKC[profCh(pf)].map((s,i)=>({s,i,sc:cardScore(s,R),h:hit(s)})).filter(({s})=>(F.kind==='all'||(F.kind==='act')===!!s.act)&&(!F.brs.length||F.brs.includes(s.br))&&(!F.fit||cardFits(s))&&(!F.opp||R.includes(s.id))&&(!F.eqd||isOn(lo,s.id))&&q.every(w=>loText(s).includes(w)));
  L.sort(F.sort==='lv'?(a,b)=>xp(b.s)-xp(a.s)||a.i-b.i:F.sort==='name'?(a,b)=>a.s.name.localeCompare(b.s.name,'zh-Hant')||a.i-b.i:F.sort==='no'?(a,b)=>a.i-b.i:(a,b)=>b.h-a.h||b.sc-a.sc||xp(b.s)-xp(a.s)||a.i-b.i);
  TV.hit={};for(const x of L)TV.hit[x.s.id]=x.h;return L.map(x=>x.s);}
// 只重畫卡片牆和張數（打字搜尋時不動輸入框，注音打到一半不會被打斷）
//   塔羅牌風格的卡：編號＋種類、插圖（ui/skillArt.js）、名字橫幅、一行實際效果（plain.js）、為什麼推薦、剋什麼；角落：已帶／剋對手、等級、新（位置推薦不另外貼標籤，看金色那一行理由）
export function renderCards(){const pf=profCur(),box=$('loCards');if(!pf||!box)return;const lo=loOf(pf),R=recoList(),oppT=oppTraits(),L=cardList(pf);
  const card=s=>{const b=TB.find(x=>x.id===s.br),on=isOn(lo,s.id),cn=counters(s.id),opp=R.includes(s.id),star=opp||cardStar(s),why=TV.hit&&TV.hit[s.id]===1?'完整說明裡提到「'+esc(TV.f.q.trim())+'」':star?cardWhy(s,R,oppT):'',lv=cardLv(pf.cards[s.id]);
    return`<button class="loCard tc${on?' on':''}${s.act?' act':''}${TV.sel===s.id?' sel':''}" data-sk="${s.id}" aria-pressed="${on}" aria-label="${s.name}：${s.act?'主動':'被動'}、${b.name}、Lv ${lv}${on?'、已帶上':''}、${plain(s)}${why?'、推薦：'+why:''}" style="--bc:${cardCol(s)}">
      ${on?'<em class="loOk tcBadge">✔ 已帶</em>':opp?'<em class="loRc tcBadge">剋對手</em>':''}<em class="tcLv">Lv ${lv}</em>
      <span class="tcTop"><i>${s.act?'◆ 主動':'● 被動'}</i><i>${b.name}</i></span>
      <span class="tcArt">${cardArt(s,'p')}</span>
      <b class="tcNm">${s.name}</b><small>${plain(s)}</small>${why?`<span class="tcWhy">${why.replace('這套會用到','')}</span>`:''}${cn.length?`<span class="loCn">${cn.map(t=>`<i style="background:${TRAITS[t].col}">剋${TRAITS[t].name}</i>`).join('')}</span>`:''}</button>`;};
  const cut=!TV.all&&!filterOn()&&TV.f.sort==='reco'&&L.length>12&&!(TV.sel&&L.findIndex(s=>s.id===TV.sel)>=10),V=cut?L.slice(0,10):L;   /* 沒在篩選時先給最推薦的 10 張，不然要捲五個畫面 */
  box.innerHTML=L.length?V.map(card).join('')+(L.length>12&&!filterOn()&&TV.f.sort==='reco'?`<button class="loMore" data-loall>${cut?`看全部 ${L.length} 張`:'只看推薦的'}</button>`:''):'<p class="loNone">沒有符合的卡。換個字找找看，或 <button class="loClr" data-loclr>清除篩選</button></p>';
  const c=$('loCnt');if(c)c.textContent=cut?`先列最推薦的 ${V.length} 張`:`顯示 ${L.length}／${SKC[profCh(pf)].length} 張`+(TV.f.sort==='reco'?'（推薦的排前面）':'');
  const clr=$('trTree').querySelector('.loCnt [data-loclr]');if(clr)clr.hidden=!filterOn();}
// 說明欄：滑鼠指著、鍵盤停在上面、或點過的技能卡
//   第一行白話效果，按鈕（帶上場／拿下來），數字全部收在「詳細」。格子滿了又選了一張新的：下面把帶著的每一張各列一行（名字＋效果），點哪行就換掉哪張
export function renderInfo(){const pf=profCur(),box=$('trInfo');if(!pf||!box)return;const st=profStats(pf),lo=loOf(pf),C=slotsOf(pf);
  const sid=TV.hov||TV.sel||(innerWidth>900&&innerHeight>520?lo.act:''),s=sid&&TS[sid],was=box.dataset.sid||'';box.classList.toggle('none',!s);box.dataset.sid=s?s.id:'';if(s&&was!==s.id){TV.infoAt=performance.now();box.scrollTop=0;}
  if(!s){box.classList.remove('swp');box.innerHTML=`<div class="tiE tiO">${icon('card')}<span>指著一張卡，看它的效果</span></div>`;return;}
  const b=TB.find(x=>x.id===s.br),m=skMul(st,s.id),on=isOn(lo,s.id),cn=counters(s.id),cl=cardLv(pf.cards[s.id]),rd=t=>t.replace(/\d+\.\d{3,}/g,x=>String(+(+x).toFixed(1))),why=cardWhy(s,recoList(),oppTraits());
  const full=!on&&(s.act?C.act<2||!!lo.act2:lo.pas.length>=C.pas),only=on&&lo.act===s.id&&!lo.act2,cur=s.act?[lo.act,lo.act2].filter(Boolean):lo.pas,ask=full&&TV.sel===s.id;box.classList.toggle('swp',ask);
  const act=on?(only?'<span class="tiNote">至少要帶 1 張主動卡，先帶別張才能拿下</span>':`<button class="tb" data-loeq="${s.id}">拿下來</button>`)
    :!full?`<button class="tb pri" data-loeq="${s.id}">帶上場</button>`
    :!ask?`<span class="tiNote">${s.act?'主動':'被動'}格滿了，點一下選要換掉哪一張</span>`
    :`<div class="swL"><b class="swH">換掉哪一張？</b>${cur.map(id=>`<button class="swR" data-loswap="${id}" data-new="${s.id}" style="--bc:${cardCol(TS[id])}"><i>${cardArt(TS[id],'k')}</i><span><b>${TS[id].name}</b><small>${plain(TS[id])}</small></span><em>換掉</em></button>`).join('')}</div>`;
  box.innerHTML=`<div class="tiA"><div class="tiTop"><span class="tiArt">${cardArt(s,'i')}</span><div class="tiH"><b style="color:${cardCol(s)}">${s.name}</b><span>${s.act?'◆ 主動':'● 被動，不用按'}・${b.name}${on?'・<em class="loOn">已帶上場</em>':''}</span></div><button class="tiX" data-loclose aria-label="關閉說明">×</button></div>
      <div class="tiE">${plain(s)}</div></div>
      <div class="tiAct">${act}</div>
      <details class="tiD"${TV.det?' open':''}><summary>詳細</summary><div class="tiF">${rd(s.d(cardK(cl),m))}</div>
        ${s.act?`<div class="tiM">${s.a===3?'按了馬上生效':'用在：'+(s.when||'')}，用 ${s.c||1} 格能量</div>`:''}${why?`<div class="tiW">★ ${why}</div>`:''}${cn.length?`<div class="tiM">剋：${cn.map(t=>TRAITS[t].name).join('、')}</div>`:''}
        <div class="tiM">這張卡 Lv ${cl}（效果 ${Math.round(cardK(cl)*100)}%）${cl<5?`，再 ${CARD_NEED[cl]-(pf.cards[s.id]|0)} 點升級：帶上場一場 +1，${s.act?'每發動一次 +2':'被動每場再 +1'}`:'，已經最高'}</div>${s.act?`<div class="tiM">${STAT[b.stat]}越高越強：現在 ${st100(st[b.stat])}，效果 ×${m.toFixed(2)}</div>`:''}</details>`;}
// 重畫之後把鍵盤焦點放回原本那顆按鈕（整塊重畫，不然按一下 Enter 焦點就不見了）
export const focusKey=()=>{const a=document.activeElement;if(!a||!a.closest||!a.closest('#trTree,#trInfo'))return null;if(a.id)return'#'+a.id;const d=a.dataset,k=['sk','slot','lotab','lof','loeq','loswap','pset'].find(k=>d[k]!==undefined);return k?`[data-${k}="${d[k]}"]`:null;};
const refocus=fk=>{if(!fk)return;const box=$('pgCards'),el=box.querySelector(fk)||TV.sel&&box.querySelector(`#loCards [data-sk="${TV.sel}"]`);if(el&&el!==document.activeElement)el.focus({preventScroll:true});};
