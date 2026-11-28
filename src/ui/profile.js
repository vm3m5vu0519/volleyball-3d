// 「我的角色」畫面：角色檔案（3 個欄位）、外觀、熟練度、技能組合（主動 1＋被動 3，全部開放）
//   取代以前的「球員培養」（升級加點、技能樹投點）。見 docs/tournament-design.md §1、§2
import { SFX } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { CHARS, STAT } from '../data/characters.js';
import { CARD_NEED, MATE_MAX, MATE_PTS, PF_AMAX, PF_BASE, PF_BASE0, PF_MAXL, PF_PTS, PF_STEP, PF_STMAX, PK, PK_HOW, PK_N, cardK, cardLv, pfNeed } from '../data/proficiency.js';
import { ROLE_TRAITS } from '../data/traits.js';
import { ROLE_ACT } from '../data/skilltree.js';
import { charOf } from '../model/lineup.js';
import { ROLE, ROLES } from '../data/roles.js';
import { TB, TSK } from '../data/skilltree.js';
import { prep } from '../model/lineup.js';
import { TS, skMul } from '../model/loadout.js';
import { LO_SETS, PROF, SLOT_MAX, SLOT_UNLOCK, allocAdd, allocLeft, findChar, mateAdd, mateLeft, normLo, pfLv, pfTotal, profCur, profDel, profExport, profImport, profNew, profSave, profStats, slotsOf } from '../model/profile.js';
import { k1 } from '../input/keys.js';
import { cardArt, cardCol, cardNo } from './skillArt.js';
import { tourReco } from '../model/tournament.js';
import { SCHOOLS } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { MATCH } from '../sim/modes/config.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { PAGES, show } from './screens.js';

export const TV={sel:null,hov:null,from:'vMenu',tab:'act',msg:'',school:null,undo:null};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BACK={vMenu:'← 主選單',vTour:'← 全國大賽',vPrep:'← 賽前準備'};
// opt.school：從大賽畫面打開時傳學校 id，技能畫面會顯示對這所學校的推薦
export function openProfile(opt){TV.from=PAGES.find(x=>x!=='vTree'&&!$(x).hidden)||'vMenu';TV.school=opt&&opt.school||null;TV.sel=null;TV.msg='';TV.undo=null;
  if(TV.school)TV.tab='cnt';show('vTree');$('trBack').textContent=BACK[TV.from]||'← 返回';renderProfile();}
// 能力雷達圖（5～10）
export function radarSvg(st){const K=['pow','jmp','spd','blk','set','rcv'],R=86,c=110,MX=PF_STMAX;
  const pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3,r=R*(.1+.9*Math.min(1,v/MX));return[c+Math.cos(a)*r,c+Math.sin(a)*r];};
  const poly=S=>K.map((k,i)=>pt(i,S[k]).map(v=>v.toFixed(1)).join(',')).join(' ');
  const ring=s=>K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3;return(c+Math.cos(a)*R*s).toFixed(1)+','+(c+Math.sin(a)*R*s).toFixed(1);}).join(' ');
  const base={};K.forEach(k=>base[k]=PF_BASE);
  const lab=K.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3,x=c+Math.cos(a)*(R+16),y=c+Math.sin(a)*(R+16)+4,an=Math.abs(x-c)<4?'middle':x>c?'start':'end';
    return`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" class="rdL">${STAT[k]} <tspan class="rdV">${st[k].toFixed(1)}</tspan></text>`;}).join('');
  return`<svg viewBox="-34 -6 288 232" class="radar" role="img" aria-label="能力雷達圖">${[.25,.5,.75,1].map(s=>`<polygon points="${ring(s)}" class="rdG"/>`).join('')}
    <polygon points="${poly(st)}" class="rdCur"/><polygon points="${poly(base)}" class="rdBase"/>${lab}</svg>`;}
// 這張卡剋哪些特質（從特質的建議對策反查）
const counters=sid=>Object.keys(TRAITS).filter(t=>TRAITS[t].counter.includes(sid));
// 推薦：從大賽畫面打開，或賽前準備是大賽模式時，對手學校的推薦對策
const recoId=()=>{const id=TV.school||(MATCH.mode==='tour'?MATCH.school:null);return id&&SCHOOLS[id]?id:null;};
const recoSchool=()=>{const id=recoId();return id?SCHOOLS[id]:null;};
const recoList=()=>{const id=recoId();return id?tourReco(id):[];};
export function renderProfile(){const box=$('trBody');if(!box)return;const pf=profCur();
  $('trWho').innerHTML=PROF.slots.map((p,i)=>`<button class="pill" data-pslot="${i}" aria-pressed="${i===PROF.cur&&!!p}">${p?esc(p.name):'＋ 新角色'}<small> ${p?`第 ${i+1} 格`:''}</small></button>`).join('');
  const ed=$('pfEdit');
  renderMates();
  if(!pf){ed.innerHTML='<p class="sub">這一格還沒有角色，點上面的「＋ 新角色」建立。</p>';$('trTree').innerHTML='';$('trInfo').innerHTML='';$('trRadar').innerHTML='';return;}
  const looks=ROLES.map(r=>`<optgroup label="${ROLE[r].name}">${CHARS[r].map(c=>`<option value="${c.id}" ${c.id===pf.look?'selected':''}>${c.name}（${c.type}）</option>`).join('')}</optgroup>`).join('');
  const sk=Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote).map(id=>`<option value="${id}" ${id===pf.skin?'selected':''}>${esc(SKINS[id].name)}</option>`).join('');
  ed.innerHTML=`<label class="pfF">名字 <input id="pfName" maxlength="12" value="${esc(pf.name)}"></label>
    <label class="pfF">外型 <select id="pfLook">${looks}</select></label>
    <label class="pfF">角色模型 <select id="pfSkin"><option value="">跟著外型</option>${sk}</select></label>
    <span class="pfF pfHand">慣用手 <button class="pill" data-hand="R" aria-pressed="${pf.hand!=='L'}">右手</button><button class="pill" data-hand="L" aria-pressed="${pf.hand==='L'}">左手</button></span>
    <button class="tb" id="pfDel">刪除這個角色</button><button class="tb" id="pfExp" title="把三個角色欄位存成一個檔案">備份成檔案</button><button class="tb" id="pfImp" title="從備份檔還原（會蓋掉現在的三個欄位）">從備份還原</button><input type="file" id="pfImpF" accept=".json,application/json" hidden>
    <p class="sub" style="margin:4px 0 0;font-size:12px">外型只影響長相。左撇子：扣球側旋方向相反、對方攔網容易看錯邊、打右攻比較順手（動作目前還是用右手揮，之後補）。打過 ${pf.games|0} 場。</p>
    <p class="pfSave${PROF.saveErr?' err':''}">${PROF.saveErr?'⚠ 沒有存成功：瀏覽器不讓網頁存資料（無痕視窗或空間滿了）。請按「備份成檔案」自己留一份。':'✔ 已經存在這台電腦的瀏覽器'+(PROF.savedAt?'（'+new Date(PROF.savedAt).toLocaleTimeString()+'）':'')+'；登入帳號會同步到伺服器'}</p>`;
  // 技能卡：上面是帶上場的格子，下面是分類卡片
  const C=slotsOf(pf),tot=pfTotal(pf),lo=loOf(pf),R=recoList(),RS=new Set(R),sc=recoSchool();
  const tabs=Array.from({length:LO_SETS},(_,i)=>`<button class="pill" data-pset="${i}" aria-pressed="${i===pf.set}">組合 ${i+1}</button>`).join('');
  const lock=(k,need)=>`<button class="loSlot lock" data-slot="lock" data-why="熟練度加總 ${need} 級開放（現在 ${tot} 級）"><span class="loK">${k}</span><b>🔒 ${need} 級開放</b><small>熟練度加總（現在 ${tot}）</small></button>`;
  const slot=(id,key,kind)=>{const s=id&&TS[id],b=s&&TB.find(x=>x.id===s.br);
    if(!s)return`<button class="loSlot empty" data-slot="${key}"><span class="loK">${kind}</span><b>＋ 空格</b><small>點下面的卡片放進來</small></button>`;
    return`<button class="loSlot has${s.act?' act':''}" data-slot="${key}" data-sid="${key==='a'?'':id}" style="--bc:${cardCol(s)}"><span class="loArt">${cardArt(s,'s')}</span><span class="loK">${kind}</span><b>${s.name}</b><small>${s.sh||''}</small>${key==='a'?'':'<i class="loX" title="拿下來">×</i>'}</button>`;};
  // 主動一排、被動一排
  const slots=`<div class="loRow a"><span class="loRl">◆<br>主動</span>${slot(lo.act,'a',`主動・${k1('skill')}`)}${C.act>1?slot(lo.act2,'a2',`主動 2・${k1('skill2')}`):lock('主動 2',SLOT_UNLOCK.act2)}</div>`
    +`<div class="loRow p"><span class="loRl">●<br>被動</span>${Array.from({length:SLOT_MAX.pas},(_,i)=>i<C.pas?slot(lo.pas[i],String(i),'被動'):lock('被動 4',SLOT_UNLOCK.pas4)).join('')}</div>`;
  const TABS=[['act','◆ 主動'],...TB.map(b=>[b.id,'● '+b.name])],tab=TABS.some(t=>t[0]===TV.tab)?TV.tab:'act';
  const inTab=(s,k)=>k==='act'?s.act:!s.act&&s.br===k,pool=TSK.filter(s=>inTab(s,tab)).map((s,i)=>[s,i]).sort((a,b)=>(pf.cards[b[0].id]|0)-(pf.cards[a[0].id]|0)||a[1]-b[1]).map(x=>x[0]);
  // 塔羅牌風格的卡：編號＋種類、插圖（ui/skillArt.js）、名字橫幅、一句話效果、剋什麼
  const card=s=>{const b=TB.find(x=>x.id===s.br),on=isOn(lo,s.id),cn=counters(s.id);
    return`<button class="loCard tc${on?' on':''}${s.act?' act':''}" data-sk="${s.id}" aria-pressed="${on}" aria-label="${s.name}" style="--bc:${cardCol(s)}">
      ${on?'<em class="loOk tcBadge">✔ 已帶</em>':RS.has(s.id)?'<em class="loRc tcBadge">推薦</em>':''}<em class="tcLv">Lv ${cardLv(pf.cards[s.id])}</em>
      <span class="tcTop"><i>${s.act?'◆ 主動':'● 被動'}</i><i class="tcNo">${cardNo(s.id)}</i><i>${b.name}</i></span>
      <span class="tcArt">${cardArt(s,'p')}</span>
      <b class="tcNm">${s.name}</b><small>${s.sh||''}</small>${cn.length?`<span class="loCn">${cn.map(t=>`<i style="background:${TRAITS[t].col}">剋${TRAITS[t].name}</i>`).join('')}</span>`:''}</button>`;};
  $('trTree').innerHTML=`<div class="big2">${tabs}<small style="color:var(--dim);align-self:center">選中的組合就是下一場帶上場的</small></div>
    <div class="loBarH"><b>這場帶上場</b><small>◆ 主動卡：量表滿了按鍵發動　● 被動卡：一直有效　點格子＝拿下來</small></div>
    <div class="loBar" aria-label="這場帶上場的技能卡">${slots}</div>
    ${sc?`<div class="loReco"><span class="loRcL">對 <b></b> 推薦：${R.map(id=>TS[id]?`<em class="${isOn(lo,id)?'got':''}">${TS[id].name}</em>`:'').join('')}</span><span class="loRcB">${TV.undo?'<button class="tb" data-undo>復原</button>':''}<button class="tb" data-reco>一鍵帶推薦</button></span></div>`:''}
    <p class="loMsg" aria-live="polite"></p>
    <div class="loBarH"><b>技能卡</b><small>點一張＝帶上場／拿下來</small></div>
    <div class="loTabs" role="tablist">${TABS.map(([k,n])=>`<button class="loTab" role="tab" data-lotab="${k}" aria-pressed="${k===tab}">${n}${sc&&TSK.some(s=>RS.has(s.id)&&inTab(s,k))?' <em>★</em>':''}</button>`).join('')}</div>
    <div class="loCards">${pool.map(card).join('')}</div>`;
  $('trTree').querySelector('.loMsg').textContent=TV.msg||'';
  if(sc)$('trTree').querySelector('.loReco b').textContent=sc.name;
  renderInfo();
  // 能力與熟練度
  const st=profStats(pf);
  const left=allocLeft(pf);
  $('trRadar').innerHTML=radarSvg(st)+`<div class="pfAl"><div class="pfAlH"><span>配點：每項基本 ${PF_BASE0}，最多再加 ${PF_AMAX}，隨時可以重配</span><span>剩 <b>${left}</b> ／ ${PF_PTS} 點</span></div>${PK.map(k=>{const a=pf.alloc[k]|0;
      return`<div class="pfA"><span>${STAT[k]}</span><button data-al="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="${STAT[k]} 減一點">−</button><span class="dots">${Array.from({length:PF_AMAX},(_,i)=>`<u class="${i<a?'on':''}"></u>`).join('')}</span><button data-al="${k}" data-d="1" ${a>=PF_AMAX||left<=0?'disabled':''} aria-label="${STAT[k]} 加一點">＋</button><b>${st[k].toFixed(1)}</b></div>`;}).join('')}</div>
    <div class="pfAlH"><span>熟練度（做什麼就漲什麼，每級 +${PF_STEP}）</span></div><div class="pfLv">${PK.map(k=>{const L=pfLv(pf,k),need=pfNeed(L),x=pf.xp[k]||0,mx=L>=PF_MAXL;
      return`<div class="pfK" title="${PK_HOW[k]}"><span>${PK_N[k]} <small>→ ${STAT[k]} +${(L*PF_STEP).toFixed(1)}</small></span><b>Lv ${L}</b><i><em style="width:${mx?100:Math.round(x*100/need)}%"></em></i><small>${mx?'MAX':x+' / '+need}</small></div>`;}).join('')}</div>
    <p class="sub" style="font-size:12px;margin:6px 0 0">能力最高 ${PF_STMAX}。做什麼動作就漲什麼：${PK.map(k=>`${PK_N[k]}＝${PK_HOW[k]}`).join('；')}。一場每條最多漲 3 級；自由比賽、訓練、多人連線都算。</p>`;}
// 隊友編成：每個位置的電腦隊友（角色在賽前準備選）＋加點、主動技能、王牌特質
export function renderMates(){const box=$('pfMates'),pf=profCur();if(!box)return;if(!pf){box.innerHTML='';return;}
  const acts=TSK.filter(s=>s.act&&!s.noAI);
  box.innerHTML=`<p class="sub" style="font-size:12px;margin:0 0 8px">每位隊友在原本的能力上再加 ${MATE_PTS} 點（每項最多 +${MATE_MAX}，最高 10）。隊友用哪個角色在「賽前準備」選；這裡的設定跟著你這個角色檔案存。王牌人數跟對手一樣多、隨機挑人，被挑到的隊友才會帶特質。單機模式才有效（多人連線照房主的電腦隊友）。</p><div class="mtG">`+ROLES.map(r=>{const m=pf.mates[r],c=charOf(r,prep.chars[r]),left=mateLeft(pf,r);
    return`<div class="mtC"><h4>${ROLE[r].name}・${esc(c.name)}<small>剩 ${left} 點</small></h4>
      <div class="mtS">${PK.map(k=>{const a=m.al[k]|0,v=Math.min(10,c.st[k]+a);return`<span>${STAT[k]}<button data-mt="${r}" data-k="${k}" data-d="-1" ${a<=0?'disabled':''} aria-label="減">−</button><b>${v}${a?` <em>+${a}</em>`:''}</b><button data-mt="${r}" data-k="${k}" data-d="1" ${a>=MATE_MAX||left<=0||c.st[k]+a>=10?'disabled':''} aria-label="加">＋</button></span>`;}).join('')}</div>
      <label>主動技能 <select data-mtact="${r}"><option value="">照位置（${TS[ROLE_ACT[r]].name}）</option>${acts.map(s=>`<option value="${s.id}" ${m.act===s.id?'selected':''}>${s.name}</option>`).join('')}</select></label>
      <label>王牌特質 <select data-mttr="${r}"><option value="">不帶</option>${(ROLE_TRAITS[r]||[]).map(t=>`<option value="${t}" ${m.tr===t?'selected':''}>${TRAITS[t].name}</option>`).join('')}</select></label>
      <small style="color:var(--dim);font-size:11px;min-height:28px">${m.tr&&TRAITS[m.tr]?esc(TRAITS[m.tr].desc):''}</small></div>`;}).join('')+'</div>';}
// 說明欄：滑鼠指著（或剛點過）的技能卡的完整效果
export function renderInfo(){const pf=profCur();if(!pf)return;const st=profStats(pf),lo=loOf(pf);
  const sid=TV.hov||TV.sel,s=sid&&TS[sid];
  if(s){const b=TB.find(x=>x.id===s.br),m=skMul(st,s.id),on=isOn(lo,s.id),cn=counters(s.id),cl=cardLv(pf.cards[s.id]),rd=t=>t.replace(/\d+\.\d{3,}/g,x=>String(+(+x).toFixed(1)));
    $('trInfo').innerHTML=`<div class="tiH"><b style="color:${s.col||b.col}">${s.name}</b><span>${s.act?'主動卡（量表滿了按鍵發動）':'被動卡（一直有效）'}・${b.name}${on?'・<em class="loOn">已帶上場</em>':''}</span></div>
      <div class="tiE">${rd(s.d(s.max*cardK(cl),m))}</div><div class="tiM">卡片熟練度 Lv ${cl}（效果 ${Math.round(cardK(cl)*100)}%）${cl<5?`・再用 ${CARD_NEED[cl]-(pf.cards[s.id]|0)} 點升級（帶上場一場 +1，${s.act?'每發動一次 +2':'被動卡每場 +1'}）`:'・已經最高'}</div>${cn.length?`<div class="tiM">剋：${cn.map(t=>TRAITS[t].name).join('、')}</div>`:''}${s.act?`<div class="tiM">威力看${STAT[b.stat]}：目前 ${st[b.stat].toFixed(1)} → 倍率 ×${m.toFixed(2)}（能力越高，技能越強）</div>`:''}`;}
  else $('trInfo').innerHTML='<div class="tiE">滑鼠指著（或點）卡片可以看完整說明。點卡片＝帶上場或拿下來；點上面的格子＝拿下來。</div>';}
// 目前這套組合（照這個角色開了幾格整理）
const loOf=pf=>normLo(pf.sets[pf.set],'oh',slotsOf(pf));
const isOn=(lo,id)=>lo.act===id||lo.act2===id||lo.pas.includes(id);
// 點卡片：沒帶就帶上，帶了就拿下來
//   主動：有第 2 張主動格而且空著 → 放進去；不然換掉第 1 張。被動：放進空格，滿了就提示
function toggle(sid){const pf=profCur(),s=TS[sid];if(!pf||!s)return{ok:false};const C=slotsOf(pf),lo=loOf(pf);let msg='';
  if(s.act){
    if(lo.act===sid)return{ok:false,msg:'第 1 張主動卡一定要帶：點別張主動卡就會換掉'};
    if(lo.act2===sid){delete lo.act2;msg=`拿下「${s.name}」`;}
    else if(C.act>1&&!lo.act2){lo.act2=sid;msg=`第 2 張主動卡帶上「${s.name}」（按 ${k1('skill2')}）`;}
    else{lo.act=sid;msg=`第 1 張主動卡換成「${s.name}」`;}}
  else if(lo.pas.includes(sid)){lo.pas=lo.pas.filter(x=>x!==sid);msg=`拿下「${s.name}」`;}
  else{if(lo.pas.length>=C.pas)return{ok:false,msg:`被動 ${C.pas} 格都滿了：先點上面的格子拿掉一張，再點這張`};lo.pas.push(sid);msg=`帶上「${s.name}」`;}
  pf.sets[pf.set]=lo;profSave();return{ok:true,msg};}
function unequip(sid){const pf=profCur();if(!pf)return;const lo=loOf(pf);if(lo.act2===sid)delete lo.act2;lo.pas=lo.pas.filter(x=>x!==sid);pf.sets[pf.set]=lo;profSave();}
// 一鍵帶推薦：被動格放推薦的被動（已經帶的推薦卡留著），推薦裡有主動卡就換成它；可以按「復原」
function takeReco(){const pf=profCur(),R=recoList();if(!pf||!R.length)return'';const C=slotsOf(pf),lo=loOf(pf);
  const ra=R.find(id=>TS[id]&&TS[id].act);if(ra&&lo.act2!==ra)lo.act=ra;
  const rp=R.filter(id=>TS[id]&&!TS[id].act),keep=lo.pas.filter(id=>rp.includes(id)),add=rp.filter(id=>!keep.includes(id));
  const pas=keep.concat(add).slice(0,C.pas);for(const id of lo.pas)if(pas.length<C.pas&&!pas.includes(id))pas.push(id);
  const left=rp.filter(id=>!pas.includes(id)).map(id=>TS[id].name);
  lo.pas=pas;pf.sets[pf.set]=lo;profSave();return'帶上推薦的技能卡了'+(left.length?`（格子不夠，沒帶：${left.join('、')}）`:'');}

export function init_ui_profile(){
document.addEventListener('click',e=>{if(e.target.closest('[data-openprof]'))openProfile();});
document.addEventListener('click',e=>{if($('vTree').hidden)return;
  const w=e.target.closest('[data-pslot]');if(w){const i=+w.dataset.pslot;if(!PROF.slots[i])profNew(i,'角色 '+(i+1),prep.chars[prep.role],prep.role);else{PROF.cur=i;profSave();}TV.sel=null;renderProfile();return;}
  const st=e.target.closest('[data-pset]');if(st){const pf=profCur();if(pf){pf.set=+st.dataset.pset;profSave();renderProfile();}return;}
  const n=e.target.closest('[data-sk]');if(n){const r=toggle(n.dataset.sk);TV.sel=n.dataset.sk;TV.hov=null;if(r.ok){SFX.call&&SFX.call();TV.undo=null;}TV.msg=r.msg||'';renderProfile();return;}
  const sl=e.target.closest('[data-slot]');if(sl){const k=sl.dataset.slot;
    if(k==='lock'){TV.msg=sl.dataset.why||'';}
    else if(k==='a'){TV.tab='act';TV.msg='第 1 張主動卡一定要帶：在下面「主動」點別張就會換掉';}
    else if(sl.dataset.sid){unequip(sl.dataset.sid);TV.msg='';TV.undo=null;SFX.call&&SFX.call();}
    else{TV.tab=k==='a2'?'act':TV.tab==='act'?'atk':TV.tab;TV.msg=k==='a2'?'在下面「主動」點一張，放進第 2 張主動卡':'點下面的卡片，就會放進空格';}
    renderProfile();return;}
  const tb=e.target.closest('[data-lotab]');if(tb){TV.tab=tb.dataset.lotab;TV.msg='';renderProfile();return;}
  if(e.target.closest('[data-reco]')){const pf=profCur();TV.undo=pf?{set:pf.set,lo:JSON.parse(JSON.stringify(pf.sets[pf.set]))}:null;TV.msg=takeReco();SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.closest('[data-undo]')){const pf=profCur(),u=TV.undo;if(pf&&u){pf.sets[u.set]=u.lo;profSave();}TV.undo=null;TV.msg='恢復成原本的技能卡';renderProfile();return;}
  if(e.target.id==='pfDel'){const b=e.target;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認刪除（熟練度會不見）';setTimeout(()=>{b.dataset.arm='';b.textContent='刪除這個角色';},3000);return;}profDel(PROF.cur);renderProfile();return;}
  const hd=e.target.closest('[data-hand]');if(hd){const pf=profCur();if(pf){pf.hand=hd.dataset.hand==='L'?'L':'R';profSave();renderProfile();}return;}
  const al=e.target.closest('[data-al]');if(al){const pf=profCur();if(pf&&allocAdd(pf,al.dataset.al,+al.dataset.d)){SFX.call&&SFX.call();renderProfile();}return;}
  const mt=e.target.closest('[data-mt]');if(mt){const pf=profCur();if(pf&&mateAdd(pf,mt.dataset.mt,mt.dataset.k,+mt.dataset.d)){SFX.call&&SFX.call();renderMates();}return;}
  if(e.target.id==='pfExp'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([profExport()],{type:'application/json'}));a.download='排球角色備份.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;}
  if(e.target.id==='pfImp'){$('pfImpF').click();return;}
  if(e.target.id==='trBack'){show(TV.from||'vPrep');}});
document.addEventListener('change',e=>{if($('vTree').hidden)return;const pf=profCur();if(!pf)return;
  if(e.target.id==='pfImpF'){const fl=e.target.files[0];if(fl)fl.text().then(t=>{TV.msg=profImport(t)?'已經從備份還原':'這個檔案不是角色備份，沒有變更';renderProfile();});return;}
  if(e.target.dataset&&e.target.dataset.mtact){pf.mates[e.target.dataset.mtact].act=e.target.value;profSave();return;}
  if(e.target.dataset&&e.target.dataset.mttr){pf.mates[e.target.dataset.mttr].tr=e.target.value;profSave();renderMates();return;}
  if(e.target.id==='pfName'){pf.name=e.target.value.trim().slice(0,12)||pf.name;profSave();renderProfile();}
  else if(e.target.id==='pfLook'){pf.look=findChar(e.target.value).id;profSave();}
  else if(e.target.id==='pfSkin'){const v=e.target.value;pf.skin=v;profSave();if(v&&SKINS[v]&&!SKINS[v].gltf){e.target.disabled=true;loadRemote(v).then(()=>{e.target.disabled=false;});}}});
document.addEventListener('mouseover',e=>{if($('vTree').hidden)return;const n=e.target.closest('[data-sk],[data-sid]'),hv=n?(n.dataset.sk||n.dataset.sid||null):null;if(hv!==TV.hov){TV.hov=hv;renderInfo();}});
}
