// 「我的球隊」畫面：分頁的骨架和按鍵（點了什麼要做什麼）。每一頁的內容在 ui/profile/（能力 me、技能 cards＋cardOps、外觀 look＋fxEdit、隊友和戰術 mates、專精 spec，共用 state）
//   2026-11-29 重做：原本全部堆在一長頁，隊友設定在最下面看不到；版面參考開源的陣容編排工具（球場上放球員卡，點一位在旁邊編輯）
//   取代以前的「球員培養」（升級加點、技能樹投點）。見 docs/tournament-design.md §1、§2
import { SFX } from '../audio/synth.js';
import { $ } from '../core/dom.js';
import { CHARS } from '../data/characters.js';
import { FXSM } from '../data/fxstyles.js';
import { normTac } from '../data/playstyles.js';
import { PK } from '../data/proficiency.js';
import { ROLES } from '../data/roles.js';
import { mateId, prep, savePrep } from '../model/lineup.js';
import { TS } from '../model/loadout.js';
import { PROF, allocAdd, allocLeft, fxSet, mateAdd, mateLeft, profCur, profDel, profExport, profImport, profNew, profSave, setLook, spAdd, spReset, spSub } from '../model/profile.js';
import { icon } from './icons.js';
import { isOn, loOf, snapUndo, swapIn, takeKit, takeReco, takeRole, toggle } from './profile/cardOps.js';
import { filterClear, focusKey, renderCardPage, renderCards, renderInfo, swapId } from './profile/cards.js';
import { renderLook } from './profile/look.js';
import { mateChar, renderMates } from './profile/mates.js';
import { AL_PS, renderMe } from './profile/me.js';
import { TV, esc, setMtab, specOpen } from './profile/state.js';
import { PAGES, show } from './screens.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
export { TV } from './profile/state.js';
export { specHTML } from './profile/spec.js';
export { fxEdHTML, fxEdStart } from './profile/fxEdit.js';
export { radarSvg, renderMe } from './profile/me.js';
export { renderLook } from './profile/look.js';
export { renderCardPage, renderCards, renderInfo } from './profile/cards.js';
export { renderMates, mateChar } from './profile/mates.js';

// 2026-12-25 使用者：「點技能跟身體屬性還有特效混一起，不直覺」→ 一頁只管一件事：能力（數字）／技能（帶哪幾張卡）／外觀（長相和特效）／隊友／戰術
//   前三頁是「我」，後兩頁是「全隊」。每頁都壓在一個畫面左右，次要的東西收進可以展開的列
const PGS=[['me','能力','力量、彈跳這些數字'],['cards','技能','這場帶哪幾張卡'],['look','外觀','名字、長相、扣球特效'],['team','隊友','養成其他三個人'],['tac','戰術','全隊怎麼打']];
const BACK={vMenu:'← 主選單',vTour:'← 全國大賽',vPrep:'← 出賽',vStage:'← 展示台'};
// opt.school：從大賽畫面打開時傳學校 id，技能畫面會顯示對這所學校的推薦
export function openProfile(opt){TV.from=PAGES.find(x=>x!=='vTree'&&!$(x).hidden)||'vMenu';TV.school=opt&&opt.school||null;TV.sel=null;TV.msg='';TV.undo=null;filterClear(); /* 每次打開：篩選清掉（排序留著）；對手推薦的卡照推薦度排在最前面 */
  if(TV.school){TV.tab='cnt';TV.page='cards';}else if(opt&&opt.tab)TV.page=opt.tab;if(opt&&opt.mate){TV.mate=opt.mate;if(opt.mtab)setMtab(opt.mtab);}show('vTree');$('trBack').textContent=BACK[TV.from]||'← 返回';renderProfile();}
export function renderProfile(){const box=$('trBody');if(!box)return;const pf=profCur(),fk=focusKey();
  $('trWho').innerHTML=PROF.slots.map((p,i)=>`<button class="pill" data-pslot="${i}" aria-pressed="${i===PROF.cur&&!!p}">${p?esc(p.name):'＋ 新角色'}<small> ${p?`第 ${i+1} 格`:''}</small></button>`).join('');
  const ed=$('pfEdit'),pg=PGS.some(x=>x[0]===TV.page)?TV.page:'me',free=pf?ROLES.filter(r=>r!==prep.role&&mateLeft(pf,r)>0).length:0;
  $('trTabs').innerHTML=PGS.map(([k,n,d])=>`<button class="pgTab" role="tab" data-pg="${k}" aria-pressed="${k===pg}"><b>${icon({me:'pow',cards:'card',look:'style',team:'team',tac:'tac'}[k])} ${n}</b><small>${d}</small>${k==='team'&&free?`<em>${free}<i> 人可加點</i></em>`:k==='me'&&pf&&Math.max(0,allocLeft(pf))+(specOpen(pf)?pf.spp|0:0)>0?`<em>${allocLeft(pf)>0?`${allocLeft(pf)}<i> 點可配</i>`:`<i>專精點 </i>${pf.spp|0}`}</em>`:''}</button>`).join('');
  $('pgTeam').hidden=pg!=='team';if($('pgTac'))$('pgTac').hidden=pg!=='tac';$('pgMe').hidden=pg!=='me';$('pgCards').hidden=pg!=='cards';$('pgLook').hidden=pg!=='look';
  renderMates();
  if(!pf&&$('pfSpec'))$('pfSpec').innerHTML='';
  if(!pf&&$('pfFx'))$('pfFx').innerHTML='';
  if(!pf){ed.innerHTML='<p class="sub">這一格還沒有角色，點上面的「＋ 新角色」建立。</p>';$('trTree').innerHTML='';$('trInfo').innerHTML='';$('trRadar').innerHTML='';$('pfProf').innerHTML='';return;}
  renderLook(pf);
  renderCardPage(pf,fk);
  renderMe(pf);}
// 說明欄跟著滑鼠：只認真的滑鼠。手指點一下時，瀏覽器會先補送「滑過」和「取得焦點」，說明欄搶先從手指底下冒出來，同一下就按到它的按鈕（2026-12-27 修）
let ptr='mouse';const finger=()=>ptr!=='mouse';
// 換一張、帶上、拿下：都先記住原本的組合，可以復原。用手指點的做完就把說明欄收起來（訊息和復原在畫面下緣）
function done(ok,msg,sid){if(ok){SFX.call&&SFX.call();if(finger())TV.sel=null;else if(sid)TV.sel=sid;}else TV.undo=null;TV.hov=null;TV.msg=msg||'';renderProfile();}
function flip(sid){snapUndo();const r=toggle(sid);done(r.ok,r.msg,sid);}
// 點卡片牆的卡：手指點＝只看說明，用說明欄的按鈕帶上或拿下；滑鼠點沒帶的＝直接帶上，點已經帶的＝只看說明
function cardClick(sid){const pf=profCur();TV.sel=sid;TV.hov=null;TV.msg='';if(!pf||finger()||isOn(loOf(pf),sid)||swapId(pf))renderProfile();else flip(sid);}
function doSwap(newId,oldId){snapUndo();const m=swapIn(newId,oldId);done(!!m,m,newId);}
export function init_ui_profile(){
document.addEventListener('click',e=>{const b=e.target.closest('[data-openprof]');if(b)openProfile({tab:b.dataset.openprof==='team'?'team':b.dataset.openprof||'me'});});
document.addEventListener('click',e=>{if($('vTree').hidden)return;
  const w=e.target.closest('[data-pslot]');if(w){const i=+w.dataset.pslot;if(!PROF.slots[i])profNew(i,'角色 '+(i+1),prep.chars[prep.role],prep.role);else{PROF.cur=i;profSave();}TV.sel=TV.undo=null;TV.msg='';renderProfile();return;}
  const st=e.target.closest('[data-pset]');if(st){const pf=profCur();if(pf){pf.set=+st.dataset.pset;profSave();TV.sel=TV.hov=TV.undo=null;TV.msg='';renderProfile();}return;}
  const n=e.target.closest('[data-sk]');if(n){cardClick(n.dataset.sk);return;}
  const eq=e.target.closest('[data-loeq]');if(eq){flip(eq.dataset.loeq);return;}
  const rm=e.target.closest('[data-rm]');if(rm){flip(rm.dataset.rm);return;}
  const sw=e.target.closest('[data-loswap]');if(sw){doSwap(sw.dataset.new,sw.dataset.loswap);return;}
  if(e.target.closest('[data-loclose]')){TV.sel=null;TV.hov=null;TV.msg='';renderProfile();return;}
  const sl=e.target.closest('[data-slot]');if(sl){const k=sl.dataset.slot,cur=sl.dataset.cur,pend=swapId(profCur());
    if(k==='lock'){TV.msg=sl.dataset.why||'';}
    else if(pend&&cur&&!!TS[pend].act===!!TS[cur].act){doSwap(pend,cur);return;} /* 有卡等著換進來：點同一種的格子＝換掉這一張 */
    else if(cur){TV.sel=cur;TV.hov=null;TV.msg='';} /* 點格子看說明；要拿下按右上角的 × 或說明欄的按鈕 */
    else{if(k==='a2')TV.f.kind='act';else if(TV.f.kind==='act')TV.f.kind='pas';TV.msg=k==='a2'?'在下面點一張主動卡，放進第 2 格':'點下面的卡片，就會放進空格';renderProfile();const q=$('trTree').querySelector('.loTools');if(q)q.scrollIntoView({block:'start',behavior:'smooth'});return;}
    renderProfile();return;}
  const tb=e.target.closest('[data-lotab]');if(tb){const k=tb.dataset.lotab,F=TV.f;if(k==='act'||k==='pas')F.kind=F.kind===k?'all':k;else F.brs=F.brs.includes(k)?F.brs.filter(x=>x!==k):[...F.brs,k];TV.msg='';renderProfile();return;}
  const lf=e.target.closest('[data-lof]');if(lf){TV.f[lf.dataset.lof]=!TV.f[lf.dataset.lof];TV.msg='';renderProfile();return;}
  if(e.target.closest('[data-loclr]')){filterClear();TV.msg='';renderProfile();const q=$('loQ');if(q)q.focus({preventScroll:true});return;}
  if(e.target.closest('[data-rolereco]')){snapUndo();TV.msg=takeRole();SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.closest('[data-reco]')){snapUndo();TV.msg=takeReco();SFX.call&&SFX.call();renderProfile();return;}
  if(e.target.closest('[data-undo]')){const pf=profCur(),u=TV.undo;if(pf&&u){pf.sets[u.set]=u.lo;profSave();}TV.undo=TV.sel=TV.hov=null;TV.msg='恢復成原本的技能卡';renderProfile();return;}
  if(e.target.id==='pfDel'){const b=e.target;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='再按一次確認刪除（熟練度會不見）';setTimeout(()=>{b.dataset.arm='';b.textContent='刪除這個角色';},3000);return;}profDel(PROF.cur);renderProfile();return;}
  const lf2=e.target.closest('[data-look]');if(lf2){const pf=profCur();if(pf){if(setLook(pf,lf2.dataset.look)){TV.sel=TV.hov=TV.undo=null;TV.all=false;Object.assign(TV.f,{q:'',brs:[],kind:'all'});} /* 技能跟著角色換：每位角色各記自己的組合 */SFX.call&&SFX.call();renderProfile();}return;}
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
document.addEventListener('pointerdown',e=>{ptr=e.pointerType||'mouse';},true);
document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||$('vTree').hidden)return;const at=e.clientX+','+e.clientY;if(at===TV.ptAt)return;TV.ptAt=at;   /* 滑鼠沒有動、只是畫面捲了（用鍵盤選卡時）瀏覽器也會送這個事件：不要把說明欄搶走 */const hv=hovOf(e.target);if(hv!==TV.hov){TV.hov=hv;renderInfo();}});
document.addEventListener('focusin',e=>{if($('vTree').hidden||finger()||!e.target.closest||!e.target.closest('#trTree'))return;const hv=hovOf(e.target);if(hv&&hv!==TV.hov){TV.hov=hv;renderInfo();}});
// 手指點出來的說明欄：剛換內容的 0.35 秒不收點擊（連點兩下不會按到剛冒出來的按鈕）
document.addEventListener('click',e=>{if(finger()&&performance.now()-TV.infoAt<350&&e.target.closest&&e.target.closest('#trInfo')){e.preventDefault();e.stopPropagation();}},true);
document.addEventListener('toggle',e=>{const d=e.target;if(d.classList&&d.classList.contains('tiD'))TV.det=d.open;},true);
// 鍵盤：/ 跳到搜尋框；Delete 拿下停在上面的卡；Esc 清掉搜尋字，沒有字就取消選中的卡
document.addEventListener('keydown',e=>{if($('vTree').hidden||$('pgCards').hidden)return;ptr='mouse';const t=e.target,typing=t&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
  if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const q=$('loQ');if(q){e.preventDefault();q.focus();q.select();}}
  else if(e.key==='Delete'&&!typing){const id=hovOf(t),pf=profCur();if(id&&pf&&isOn(loOf(pf),id)){e.preventDefault();flip(id);}}
  else if(e.key==='Escape'){if(t&&t.id==='loQ'&&TV.f.q){e.preventDefault();TV.f.q='';t.value='';renderCards();}else if(TV.sel||TV.hov){TV.sel=null;TV.hov=null;TV.msg='';renderProfile();}}});
}
