// 角色檔案（Profile）：名字、外觀、熟練度、技能組合；跨模式共用，存在 vb-profiles（3 個欄位）
//   見 docs/tournament-design.md §1。起始能力全部 5，靠熟練度成長；技能全部開放，主動 1＋被動 3 格
import { load, store } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { PF_BASE, PF_CAP, PF_MAXL, PF_MS, PF_SCALE, PF_STEP, PF_WIN, PK, pfNeed } from '../data/proficiency.js';
import { ROLES } from '../data/roles.js';
import { ROLE_ACT, TSK } from '../data/skilltree.js';

export const SLOT_PAS=3,LO_SETS=3;
// 技能卡格子：練得越多開越多格（六條熟練度等級加總）：30 級開第 4 格被動、60 級開第 2 張主動（按 skill2，預設 X）
export const SLOT_UNLOCK={pas4:30,act2:60},SLOT_MAX={act:2,pas:4};
export const pfTotal=pf=>PK.reduce((n,k)=>n+pfLv(pf,k),0);
export const slotsBy=tot=>({act:tot>=SLOT_UNLOCK.act2?2:1,pas:tot>=SLOT_UNLOCK.pas4?4:SLOT_PAS});
export const slotsOf=pf=>slotsBy(pfTotal(pf));
export const PROF={slots:[null,null,null],cur:0};
export const findChar=id=>{for(const r of ROLES){const c=CHARS[r].find(c=>c.id===id);if(c)return c;}return CHARS.oh[0];};
const ACTS=()=>TSK.filter(s=>s.act).map(s=>s.id),PASS=()=>TSK.filter(s=>!s.act).map(s=>s.id);
// 預設技能組合：照位置挑主動技能，被動挑該位置常用的
const DEF_PAS={oh:['a_pow','d_pass','a_aim'],op:['a_pow','b_reach','a_aim'],mb:['b_reach','b_str','a_pow'],set:['s_toss','s_quick','d_pass']};
export const defLoadout=role=>({act:ROLE_ACT[role]||'power',pas:(DEF_PAS[role]||DEF_PAS.oh).slice()});
// 整理一套技能組合：主動一定要是主動技能、被動不重複、最多 SLOT_PAS 個
export function normLo(lo,role,cap){const A=ACTS(),P=PASS(),d=defLoadout(role||'oh'),C=cap||SLOT_MAX;lo=lo&&typeof lo==='object'?lo:{};
  const act=A.includes(lo.act)?lo.act:d.act,pas=[...new Set(Array.isArray(lo.pas)?lo.pas:[])].filter(x=>P.includes(x)).slice(0,C.pas),o={act,pas};
  if(C.act>1&&A.includes(lo.act2)&&lo.act2!==act)o.act2=lo.act2;return o;}
export function profNew(i,name,look,role){const lv={},xp={};PK.forEach(k=>{lv[k]=0;xp[k]=0;});const r=role||'oh';
  PROF.slots[i]={name:String(name||'').trim().slice(0,12)||'無名球員',look:look||CHARS[r][0].id,skin:'',lv,xp,sets:Array.from({length:LO_SETS},()=>defLoadout(r)),set:0,games:0};PROF.cur=i;profSave();return PROF.slots[i];}
export function profDel(i){PROF.slots[i]=null;if(PROF.cur===i)PROF.cur=PROF.slots.findIndex(Boolean);if(PROF.cur<0)PROF.cur=0;profSave();}
export const profCur=()=>PROF.slots[PROF.cur]||null;
export function profSave(){store('vb-profiles',{slots:PROF.slots,cur:PROF.cur});}
export const pfLv=(pf,k)=>Math.max(0,Math.min(PF_MAXL,(pf&&pf.lv&&pf.lv[k])|0));
// 有效能力（小數一位）
export function profStats(pf){const st={};PK.forEach(k=>{st[k]=Math.round((PF_BASE+pfLv(pf,k)*PF_STEP)*10)/10;});return st;}
export const profLo=pf=>normLo(pf&&pf.sets&&pf.sets[pf.set|0],'oh',pf?slotsOf(pf):null);
// 技能組合 → 場上用的 tree（每個技能用最高等級的效果）和主動技能 eq
export function loTree(lo){const t={};const L=normLo(lo);const m=id=>(TSK.find(s=>s.id===id)||{max:1}).max;t[L.act]=m(L.act);if(L.act2)t[L.act2]=m(L.act2);L.pas.forEach(id=>t[id]=m(id));return L.act2?{tree:t,eq:L.act,eq2:L.act2}:{tree:t,eq:L.act};}
// 比賽中的動作分數＋賽後數據 → 每條熟練度的經驗值
export function pfGains(pfx,msd,win){const g={};PK.forEach(k=>{let x=(pfx&&pfx[k])||0;const M=PF_MS[k];if(M&&msd)for(const s in M)x+=(msd[s]||0)*M[s];g[k]=Math.round(x*(win?PF_WIN:1)*PF_SCALE);});return g;}
// 套用經驗值：每條最多漲 PF_CAP 級；回傳 {k:{xp,from,to}}
export function profGain(pf,gains){const out={};if(!pf)return out;PK.forEach(k=>{const from=pfLv(pf,k);let L=from,x=(pf.xp[k]||0)+(gains[k]||0);
    while(L<PF_MAXL&&x>=pfNeed(L)&&L-from<PF_CAP){x-=pfNeed(L);L++;}if(L>=PF_MAXL)x=0;if(L-from>=PF_CAP)x=Math.min(x,pfNeed(L)-1);
    pf.lv[k]=L;pf.xp[k]=x;out[k]={xp:gains[k]||0,from,to:L};});pf.games=(pf.games|0)+1;profSave();return out;}
// 連線：送給房主的角色摘要（名字、外觀、能力、這場的技能組合）
export const profNet=pf=>pf?{name:pf.name,look:pf.look,skin:pf.skin||'',st:profStats(pf),lo:profLo(pf)}:null;
// 房主收到的摘要：檢查範圍，避免亂送
export function netPfOk(x){if(!x||typeof x!=='object')return null;const st={};for(const k of PK){const v=+(x.st&&x.st[k]);st[k]=Number.isFinite(v)?Math.max(PF_BASE,Math.min(PF_BASE+PF_MAXL*PF_STEP,v)):PF_BASE;}
  const tot=PK.reduce((n,k)=>n+Math.round((st[k]-PF_BASE)/PF_STEP),0);
  return{name:String(x.name||'').slice(0,12),look:String(x.look||'').slice(0,8),skin:String(x.skin||'').slice(0,64),st,lo:normLo(x.lo,'oh',slotsBy(tot))};}

export function init_model_profile(){const d=load('vb-profiles',null);if(d&&Array.isArray(d.slots))for(let i=0;i<3;i++)PROF.slots[i]=d.slots[i]||null;
  PROF.cur=d&&d.cur>=0&&d.cur<3?d.cur:0;
  for(const pf of PROF.slots)if(pf){pf.lv=pf.lv||{};pf.xp=pf.xp||{};PK.forEach(k=>{pf.lv[k]=pfLv(pf,k);pf.xp[k]=+pf.xp[k]||0;});if(!Array.isArray(pf.sets))pf.sets=[];while(pf.sets.length<LO_SETS)pf.sets.push(defLoadout('oh'));pf.sets=pf.sets.slice(0,LO_SETS).map(s=>normLo(s));pf.set=Math.max(0,Math.min(LO_SETS-1,pf.set|0));}
  if(!PROF.slots[PROF.cur])PROF.cur=Math.max(0,PROF.slots.findIndex(Boolean));
  if(!PROF.slots.some(Boolean))profNew(0,'我的角色',CHARS.oh[0].id,'oh');}
