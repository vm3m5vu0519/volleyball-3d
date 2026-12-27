// 角色檔案（Profile）：名字、外觀、熟練度、技能組合；跨模式共用，存在 vb-profiles（3 個欄位）
import { normFx } from '../data/fxstyles.js';
//   見 docs/tournament-design.md §1。起始能力全部 5，靠熟練度成長；技能全部開放，主動 1＋被動 3 格
import { load, store } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { CARD_CAP, CARD_EQ, CARD_USE, MATE_MAX, MATE_MAXL, MATE_PTS, MATE_XP, MATE_XPCAP, mateNeed, PF_AMAX, PF_BASE, PF_BASE0, PF_CAP, PF_MAXL, PF_MS, PF_PTS, PF_SCALE, PF_STEP, PF_STMAX, PF_WIN, PK, cardK, cardLv, pfNeed } from '../data/proficiency.js';
import { ROLE_TRAITS } from '../data/traits.js';
import { ROLE_PSTYLE, normTac } from '../data/playstyles.js';
import { ROLES } from '../data/roles.js';
import { SKC, TSK } from '../data/skilltree.js';
import { SKSETS } from '../data/skills/index.js';
import { SP, SP_GAME, SP_START, SP_WIN, normSp, spNeed } from '../data/spec.js';

export const LO_SETS=3;
// 技能卡格子：練得越多開越多格（六條熟練度等級加總）：30 級開第 4 格被動、60 級開第 2 張主動（按 skill2，預設 X）
export const SLOT_UNLOCK={pas4:30,act2:60},SLOT_MAX={act:2,pas:4};
export const pfTotal=pf=>PK.reduce((n,k)=>n+pfLv(pf,k),0);
// 2026-11-28：技能能量可以存之後，兩張主動、四張被動一開始就全開（原本要熟練度加總 60／30 級）
export const slotsBy=tot=>({act:SLOT_MAX.act,pas:SLOT_MAX.pas});
export const slotsOf=pf=>slotsBy(pfTotal(pf));
export const PROF={slots:[null,null,null],cur:0};
export const findChar=id=>{for(const r of ROLES){const c=CHARS[r].find(c=>c.id===id);if(c)return c;}return CHARS.oh[0];};
// 每位角色只能帶自己的 49 招（data/skills/）。配好的三套：第一套就是預設
export const chOf=id=>{const c=String(id||'').split('-')[0];return SKC[c]?c:'oh1';};
export const kitLo=(ch,i)=>{const I=SKSETS[ch].kits[i].ids.map(n=>ch+'-'+n);return{act:I[0],act2:I[1],pas:I.slice(2)};};
export const defLoadout=ch=>kitLo(SKC[ch]?ch:'oh1',0);
// 整理一套技能組合：都要是這位角色自己的招、主動一定要是主動技能、被動不重複；ch 沒給就看第一張主動是誰的
export function normLo(lo,ch,cap){lo=lo&&typeof lo==='object'?lo:{};ch=SKC[ch]?ch:chOf(lo.act);const A=SKC[ch].filter(s=>s.act).map(s=>s.id),P=SKC[ch].filter(s=>!s.act).map(s=>s.id),d=defLoadout(ch),C=cap||SLOT_MAX;
  if(!A.includes(lo.act)&&!A.includes(lo.act2)&&!(Array.isArray(lo.pas)&&lo.pas.some(x=>P.includes(x))))lo=d;   // 整套都不是這位角色的（以前共用卡片的存檔、剛換角色）→ 換成預設組合
  const act=A.includes(lo.act)?lo.act:d.act,pas=[...new Set(Array.isArray(lo.pas)?lo.pas:[])].filter(x=>P.includes(x)).slice(0,C.pas),o={act,pas};
  if(C.act>1&&A.includes(lo.act2)&&lo.act2!==act)o.act2=lo.act2;return o;}
// 配點：每項 0～PF_AMAX 的整數，加總不超過 PF_PTS；壞掉的資料回到平均（每項 3）
export function normAlloc(a){const o={};let sum=0;const ok=a&&typeof a==='object';for(const k of PK){const v=ok?Math.max(0,Math.min(PF_AMAX,Math.round(+a[k]||0))):PF_PTS/PK.length;o[k]=v;sum+=v;}
  if(sum>PF_PTS)for(const k of PK)o[k]=PF_PTS/PK.length;return o;}
export const allocLeft=pf=>PF_PTS-PK.reduce((n,k)=>n+(pf.alloc[k]|0),0);
// 加減一點；回傳有沒有成功
export function allocAdd(pf,k,d){const v=(pf.alloc[k]|0)+d;if(v<0||v>PF_AMAX||d>0&&allocLeft(pf)<d)return false;pf.alloc[k]=v;profSave();return true;}
// 隊友編成（每個位置一位電腦隊友）：c＝角色模板、al＝加點、act＝主動技能（''＝照位置預設）、tr＝當上王牌時帶的特質（''＝不帶）
export function normMates(m){const o={},A=TSK.filter(s=>s.act&&!s.noAI).map(s=>s.id); /* 是不是這位隊友自己的招，上場時再看（roster.js applyMates） */m=m&&typeof m==='object'?m:{};
  for(const r of ROLES){const x=m[r]&&typeof m[r]==='object'?m[r]:{},al={};let sum=0;for(const k of PK){const v=Math.max(0,Math.min(MATE_MAX,Math.round(+(x.al&&x.al[k])||0)));al[k]=v;sum+=v;}const lv=Math.max(0,Math.min(MATE_MAXL,x.lv|0)),xp=lv>=MATE_MAXL?0:Math.max(0,Math.round(+x.xp||0));if(sum>MATE_PTS+lv)for(const k of PK)al[k]=0;
    o[r]={c:CHARS[r].some(c=>c.id===x.c)?x.c:'',al,act:A.includes(x.act)?x.act:'',tr:(ROLE_TRAITS[r]||[]).includes(x.tr)?x.tr:'',ps:(ROLE_PSTYLE[r]||[]).includes(x.ps)?x.ps:'',lv,xp,sp:normSp(x.sp),spp:x.spp===undefined?SP_START:Math.max(0,x.spp|0),fx:normFx(x.fx)};}return o;}
// 個人特效（data/fxstyles.js）：who＝'me' 或位置；patch＝要改的欄位
export function fxSet(pf,who,patch){const o=spOf(pf,who);if(!o)return null;o.fx=normFx(Object.assign({},o.fx,patch));profSave();return o.fx;}
// 專精（data/spec.js）：who＝'me'（自己）或位置（那位隊友）；各有各的等級 sp 和還沒用的點數 spp
export const spOf=(pf,who)=>!pf?null:who==='me'?pf:pf.mates&&pf.mates[who]||null;
export function spAdd(pf,who,k){const o=spOf(pf,who);if(!o||!SP[k])return false;const L=o.sp[k]|0,c=spNeed(L);if((o.spp|0)<c)return false;o.sp[k]=L+1;o.spp-=c;profSave();return true;}
export function spSub(pf,who,k){const o=spOf(pf,who);if(!o||!SP[k])return false;const L=o.sp[k]|0;if(L<=0)return false;if(L===1)delete o.sp[k];else o.sp[k]=L-1;o.spp=(o.spp|0)+spNeed(L-1);profSave();return true;}
export function spReset(pf,who){const o=spOf(pf,who);if(!o)return;let back=0;for(const k in o.sp)for(let i=0;i<(o.sp[k]|0);i++)back+=spNeed(i);o.sp={};o.spp=(o.spp|0)+back;profSave();}
// 賽後發專精點：自己和這場上場的每位隊友各拿 SP_GAME 點，贏球多 SP_WIN 點
export function profSp(pf,win,roles){if(!pf)return 0;const n=SP_GAME+(win?SP_WIN:0);pf.spp=(pf.spp|0)+n;for(const r of new Set(roles||[]))if(pf.mates&&pf.mates[r])pf.mates[r].spp=(pf.mates[r].spp|0)+n;profSave();return n;}
export const matePts=(pf,r)=>MATE_PTS+(pf.mates[r].lv|0);
export const mateLeft=(pf,r)=>matePts(pf,r)-PK.reduce((n,k)=>n+(pf.mates[r].al[k]|0),0);
export function mateAdd(pf,r,k,d){const a=pf.mates[r].al,v=(a[k]|0)+d;if(v<0||v>MATE_MAX||d>0&&mateLeft(pf,r)<d)return false;a[k]=v;profSave();return true;}
// 一位角色的三套預設組合；換長相＝換一位角色：每位角色的組合各自記著（pf.kits），換回來還在
export const defSets=ch=>[0,1,2].map(i=>kitLo(SKC[ch]?ch:'oh1',i));
export function setLook(pf,id){const a=findChar(pf.look).id,b=findChar(id).id;if(a!==b){pf.kits=pf.kits||{};pf.kits[a]={sets:pf.sets,set:pf.set|0};const K=pf.kits[b];pf.sets=K?K.sets.map(s=>normLo(s,b)):defSets(b);pf.set=K?K.set|0:0;}pf.look=b;profSave();return a!==b;}
export function profNew(i,name,look,role){const lv={},xp={};PK.forEach(k=>{lv[k]=0;xp[k]=0;});const r=role||'oh';
  PROF.slots[i]={name:String(name||'').trim().slice(0,12)||'無名球員',look:look||CHARS[r][0].id,skin:'',hand:'R',alloc:normAlloc(null),cards:{},mates:normMates(null),tac:normTac(null),sp:{},spp:SP_START,fx:normFx(null),lv,xp,sets:defSets(findChar(look||CHARS[r][0].id).id),set:0,games:0};PROF.cur=i;profSave();return PROF.slots[i];}
export function profDel(i){PROF.slots[i]=null;if(PROF.cur===i)PROF.cur=PROF.slots.findIndex(Boolean);if(PROF.cur<0)PROF.cur=0;profSave();}
export const profCur=()=>PROF.slots[PROF.cur]||null;
// 存檔：寫完再讀回來比對（2026-11-28 使用者：這些資料要確實存下來）；沒存成功（瀏覽器空間滿了、無痕視窗擋住）就記在 PROF.saveErr，畫面會提醒
export function profSave(){const d={slots:PROF.slots,cur:PROF.cur,ver:2,at:Date.now()};store('vb-profiles',d);const b=load('vb-profiles',null);PROF.saveErr=!(b&&b.at===d.at);PROF.savedAt=d.at;return!PROF.saveErr;}
// 備份成文字（存成檔案）／從備份還原
export const profExport=()=>JSON.stringify({game:'volleyball-3d',kind:'profiles',slots:PROF.slots,cur:PROF.cur,at:Date.now()});
export function profImport(txt){let d;try{d=JSON.parse(txt);}catch(e){return false;}if(!d||d.kind!=='profiles'||!Array.isArray(d.slots))return false;
  for(let i=0;i<3;i++)PROF.slots[i]=d.slots[i]&&typeof d.slots[i]==='object'?d.slots[i]:null;PROF.cur=d.cur>=0&&d.cur<3?d.cur:0;profFix();return profSave();}
export const pfLv=(pf,k)=>Math.max(0,Math.min(PF_MAXL,(pf&&pf.lv&&pf.lv[k])|0));
// 有效能力（小數一位）
export function profStats(pf){const st={},a=pf&&pf.alloc||normAlloc(null);PK.forEach(k=>{st[k]=Math.min(PF_STMAX,Math.round((PF_BASE0+(a[k]|0)+pfLv(pf,k)*PF_STEP)*10)/10);});return st;}
export const profCh=pf=>findChar(pf&&pf.look).id;
export const profLo=pf=>normLo(pf&&pf.sets&&pf.sets[pf.set|0],profCh(pf),pf?slotsOf(pf):null);
// 技能組合 → 場上用的 tree（值＝卡片等級的倍率）和主動技能 eq
//   cl＝卡片等級 {id:1～5}（沒給就當 3 級＝原本的強度）
export function loTree(lo,cl){const t={};const L=normLo(lo);const m=id=>cardK(cl&&cl[id]||3);t[L.act]=m(L.act);if(L.act2)t[L.act2]=m(L.act2);L.pas.forEach(id=>t[id]=m(id));return L.act2?{tree:t,eq:L.act,eq2:L.act2}:{tree:t,eq:L.act};}
// 比賽中的動作分數＋賽後數據 → 每條熟練度的經驗值
export function pfGains(pfx,msd,win){const g={};PK.forEach(k=>{let x=(pfx&&pfx[k])||0;const M=PF_MS[k];if(M&&msd)for(const s in M)x+=(msd[s]||0)*M[s];g[k]=Math.round(x*(win?PF_WIN:1)*PF_SCALE);});return g;}
// 套用經驗值：每條最多漲 PF_CAP 級；回傳 {k:{xp,from,to}}
export function profGain(pf,gains){const out={};if(!pf)return out;PK.forEach(k=>{const from=pfLv(pf,k);let L=from,x=(pf.xp[k]||0)+(gains[k]||0);
    while(L<PF_MAXL&&x>=pfNeed(L)&&L-from<PF_CAP){x-=pfNeed(L);L++;}if(L>=PF_MAXL)x=0;if(L-from>=PF_CAP)x=Math.min(x,pfNeed(L)-1);
    pf.lv[k]=L;pf.xp[k]=x;out[k]={xp:gains[k]||0,from,to:L};});pf.games=(pf.games|0)+1;profSave();return out;}
// 連線：送給房主的角色摘要（名字、外觀、能力、這場的技能組合）
export const loIds=lo=>[lo.act,lo.act2,...(lo.pas||[])].filter(Boolean);
export const profCl=pf=>{const o={};for(const id of loIds(profLo(pf)))o[id]=cardLv(pf.cards&&pf.cards[id]);return o;};
export const profNet=pf=>pf?{name:pf.name,look:pf.look,skin:pf.skin||'',hand:pf.hand==='L'?'L':'R',st:profStats(pf),lo:profLo(pf),cl:profCl(pf),sp:normSp(pf.sp),fx:normFx(pf.fx)}:null;
// 賽後：帶上場的卡 +CARD_EQ，主動卡每發動一次 +CARD_USE（一場每張最多 +CARD_CAP）；回傳有升級的卡 [{id,from,to}]
export function profCards(pf,lo,skN){const up=[];if(!pf||!lo)return up;pf.cards=pf.cards||{};
  for(const id of loIds(normLo(lo))){const was=pf.cards[id]|0,add=Math.min(CARD_CAP,CARD_EQ+CARD_USE*((skN&&skN[id])|0));pf.cards[id]=was+add;const a=cardLv(was),b=cardLv(was+add);if(b>a)up.push({id,from:a,to:b});}
  profSave();return up;}
// 隊友培養：賽後每位電腦隊友照這場的表現拿經驗（list＝[{r,ms}]；同一個位置有兩位時算表現好的那位）；回傳 [{r,xp,from,to}]
export function mateXp(msd,win){let x=MATE_XP.base;for(const k in MATE_XP)if(k!=='base')x+=((msd&&msd[k])||0)*MATE_XP[k];return Math.round(Math.min(MATE_XPCAP,Math.max(0,x))*(win?PF_WIN:1));}
export function profMates(pf,list,win){const out=[],best={};if(!pf||!pf.mates)return out;for(const o of list){const x=mateXp(o.ms,win);if(!(best[o.r]>=x))best[o.r]=x;}
  for(const r in best){const m=pf.mates[r];if(!m)continue;const from=m.lv|0;let L=from,x=(m.xp||0)+best[r];while(L<MATE_MAXL&&x>=mateNeed(L)){x-=mateNeed(L);L++;}if(L>=MATE_MAXL)x=0;m.lv=L;m.xp=x;out.push({r,xp:best[r],from,to:L,cur:x,need:L>=MATE_MAXL?0:mateNeed(L)});}
  profSave();return out;}
// 房主收到的摘要：檢查範圍，避免亂送
export function netPfOk(x){if(!x||typeof x!=='object')return null;const st={};let sum=0;for(const k of PK){const v=+(x.st&&x.st[k]);st[k]=Number.isFinite(v)?Math.max(PF_BASE0,Math.min(PF_STMAX,v)):PF_BASE;sum+=st[k];}
  if(sum>PK.length*PF_BASE0+PF_PTS+PK.length*PF_MAXL*PF_STEP+.01)for(const k of PK)st[k]=PF_BASE; /* 加總超過配點＋熟練度的上限＝亂送的 */
  const lo=normLo(x.lo,findChar(String(x.look||'')).id,SLOT_MAX),cl={};for(const id of loIds(lo))cl[id]=Math.max(1,Math.min(5,Math.round(+(x.cl&&x.cl[id])||3)));
  return{name:String(x.name||'').slice(0,12),look:String(x.look||'').slice(0,8),skin:String(x.skin||'').slice(0,64),hand:x.hand==='L'?'L':'R',st,lo,cl,sp:(o=>{for(const k in o)o[k]=Math.min(40,o[k]);return o;})(normSp(x.sp)),fx:normFx(x.fx)};}

// 2026-12-27 技能改成每位角色自己的 49 招：以前共用卡片練的熟練度不丟掉，照多到少搬到新的預設組合上
function oldCards(pf){const c=pf.cards&&typeof pf.cards==='object'?pf.cards:{},v=Object.keys(c).filter(k=>!k.includes('-')).map(k=>c[k]|0).filter(n=>n>0).sort((a,b)=>b-a);const n={};loIds(pf.sets[0]).forEach((id,i)=>{if(v[i])n[id]=v[i];});pf.cards=n;}
// 整理讀進來的角色檔案：補上新欄位（慣用手、配點、卡片熟練度、隊友編成），壞掉的值改回預設
export function profFix(){for(const pf of PROF.slots)if(pf){pf.lv=pf.lv||{};pf.xp=pf.xp||{};PK.forEach(k=>{pf.lv[k]=pfLv(pf,k);pf.xp[k]=+pf.xp[k]||0;});if(!Array.isArray(pf.sets))pf.sets=[];const ch=profCh(pf),old=pf.sets.length&&!SKC[String((pf.sets[0]||{}).act||'').split('-')[0]],DS=defSets(ch);while(pf.sets.length<LO_SETS)pf.sets.push(DS[pf.sets.length]);pf.sets=old?DS:pf.sets.slice(0,LO_SETS).map(s=>normLo(s,ch));if(old)oldCards(pf);
    {const K={};if(pf.kits&&typeof pf.kits==='object')for(const c in pf.kits)if(SKC[c]&&Array.isArray(pf.kits[c]&&pf.kits[c].sets)){const S=pf.kits[c].sets.slice(0,LO_SETS).map(s=>normLo(s,c));if(S.length===LO_SETS)K[c]={sets:S,set:Math.max(0,Math.min(LO_SETS-1,pf.kits[c].set|0))};}pf.kits=K;}pf.set=Math.max(0,Math.min(LO_SETS-1,pf.set|0));
    pf.hand=pf.hand==='L'?'L':'R';pf.alloc=normAlloc(pf.alloc);pf.mates=normMates(pf.mates);pf.tac=normTac(pf.tac);pf.fx=normFx(pf.fx);pf.sp=normSp(pf.sp);pf.spp=pf.spp===undefined?SP_START:Math.max(0,pf.spp|0);const c={};if(pf.cards&&typeof pf.cards==='object')for(const s of TSK){const n=pf.cards[s.id]|0;if(n>0)c[s.id]=n;}pf.cards=c;}
  if(!PROF.slots[PROF.cur])PROF.cur=Math.max(0,PROF.slots.findIndex(Boolean));if(PROF.cur<0)PROF.cur=0;}
export function init_model_profile(){const d=load('vb-profiles',null);if(d&&Array.isArray(d.slots))for(let i=0;i<3;i++)PROF.slots[i]=d.slots[i]||null;
  PROF.cur=d&&d.cur>=0&&d.cur<3?d.cur:0;
  profFix();
  if(!PROF.slots.some(Boolean))profNew(0,'我的角色',CHARS.oh[0].id,'oh');}
