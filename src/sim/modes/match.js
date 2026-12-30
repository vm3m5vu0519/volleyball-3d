// 比賽模式：自由比賽、全國大賽、王牌、勝利條件、結束
import { clamp, rnd } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { RAGE, SMART } from '../../data/balance.js';
import { DIFF, DIFF_PICK, diffMix } from '../../data/difficulty.js';
import { SCHOOLS } from '../../data/tournament.js';
import { profCur } from '../../model/profile.js';
import { tourRecord, tourRoll } from '../../model/tournament.js';
import { prep } from '../../model/lineup.js';
import { jumpHeight, jumpHeightTop } from '../../model/mechanics.js';
import { S } from '../../model/settings.js';
import { playedGame } from '../../model/firstGame.js';
import { say } from '../feedback.js';
import { PSTYLE, tacText } from '../../data/playstyles.js';
import { MATCH, modeRule, realMatch } from './config.js';
import { settleProf } from './stats.js';
import { trainEnd } from './training.js';
import { addTraits, lastSet } from './tour.js';
import { ROLE_TRAITS, TRAITS } from '../../data/traits.js';
import { IO } from '../ports.js';
import { WORLD, team } from '../world.js';

export function endMatch(){WORLD.state='over';if(realMatch())playedGame();if(IO.NET.on){IO.netOver();return;}IO.releasePointer();const win=WORLD.score[WORLD.ME]>WORLD.score[1-WORLD.ME];
  if(MATCH.mode==='tour'&&!MATCH.career)tourRecord(profCur(),MATCH.school,win,(WORLD.setLog||[]).concat([WORLD.score.slice()]).map(s=>s.join('-')).join('、'));
  if(MATCH.mode==='train'){trainEnd();return;}
  const GR=settleProf(win);IO.showResults(win,GR);}

// 大賽：照學校；三局兩勝的第三局 15 分
export const winPts=()=>{const n=modeRule('pts');return n==='school'?(lastSet()?15:(SCHOOLS[MATCH.school]||{win:21}).win):n==='room'?MATCH.win:n==='set'?+S.win:n;};
export function matchSetup(){const opp=1-prep.side;MATCH.diff=['normal','normal'];
  const DB={easy:-1,normal:0,hard:1,hell:2,god:4};MATCH.bonus=[0,0];MATCH.sets=1;
  if(MATCH.mode==='tour'){tourRoll(profCur(),MATCH.school);const sc=SCHOOLS[MATCH.school];MATCH.bonus[opp]=sc?sc.bonus:0;MATCH.sets=sc&&sc.sets>1?sc.sets:1;}
  else{MATCH.diff[opp]=DIFF_PICK.includes(S.diff)?S.diff:'normal';if(MATCH.mode==='train'&&MATCH.tut)MATCH.diff[opp]='easy'; /* 首次遊玩教學：對手固定用簡單（不看、也不改玩家存的對手強度） */MATCH.bonus[opp]=DB[MATCH.diff[opp]];}}
// 每場每隊隨機一位王牌：屬性 +2（可以超過 10，最多 12）
// 王牌人數：自由比賽照對手強度（困難 2、地獄 3）；大賽的對手用學校的特殊敵人（不另外抽）
//   2026-11-28 使用者：我方電腦跟對手電腦強度差太多 → 所有模式我方的王牌跟對手一樣多（大賽＝那所學校有幾位特殊敵人）
export function aceCount(t){if(MATCH.mode==='net')return 1;if(MATCH.mode==='power')return 0;const me=t===WORLD.ME;
  if(MATCH.mode==='tour')return me?Math.min(team(t).length,((SCHOOLS[MATCH.school]||{}).stars||[]).length||1):0;
  if(MATCH.mode==='free'){const d=MATCH.diff[1-WORLD.ME];return d==='god'?(me?3:team(t).length):d==='hell'?3:d==='hard'?2:1;}return 1;} /* 修羅：對手全員王牌（我方跟地獄一樣 3 位） */
export function pickAces(){for(const t of [0,1]){const n=aceCount(t);let pool=team(t).slice();
  for(let i=0;i<n&&pool.length;i++){const c=pool.filter(p=>p.role!=='set'||rnd()<.25||pool.every(q=>q.role==='set')),a=(c.length?c:pool)[Math.floor(rnd()*(c.length||pool.length))];pool=pool.filter(p=>p!==a);a.ace=true;
    const st={};for(const k in a.st)st[k]=Math.min(12,a.st[k]+2);a.st=st;a.jumpH=jumpHeightTop(st);}}
  for(const a of team(WORLD.ME).filter(p=>p.ace&&p.mateTr&&TRAITS[p.mateTr])){const j0=a.jumpH,k=a.mateTr;addTraits(a,[k]);if(!TRAITS[k].st.jmp)a.jumpH=j0;} /* 我方王牌：帶隊友編成指定的特質 */
  // 自由比賽的對手王牌隨機帶一個特質（困難：其中一位；地獄：每一位，不重複）。2026-11-28 使用者：地獄要再強一檔，但要的是多樣性，不是接球扣球攔網數值再往上加
  if(MATCH.mode==='free'){const o=1-WORLD.ME,d=MATCH.diff[o],n=d==='hell'||d==='god'?9:d==='hard'?1:0,used=new Set();
    for(const a of team(o).filter(p=>p.ace).slice(0,n)){const c=(ROLE_TRAITS[a.role]||[]).filter(k=>!used.has(k));if(!c.length)continue;const k=c[Math.floor(rnd()*c.length)];used.add(k);const j0=a.jumpH;addTraits(a,[k]);if(!TRAITS[k].st.jmp)a.jumpH=j0;}}
  godStats();}
// 修羅：對手全員每項屬性直接拉到 12（王牌的上限），在王牌、特質都算完之後
export function godStats(){if(MATCH.mode!=='free')return;const o=1-WORLD.ME;if(MATCH.diff[o]!=='god')return;for(const p of team(o)){const st={};for(const k in p.st)st[k]=12;p.st=st;p.jumpH=jumpHeightTop(st);}}
export function tacSay(){const o=1-WORLD.ME;if(!WORLD.tac)return;say('對手戰術：'+tacText(WORLD.tac[o]),'#9fd0ff');
  const L=team(o).filter(p=>p.ps&&p.ps!=='bal').map(p=>p.ch.name+'＝'+PSTYLE[p.ps].name);if(L.length)say('對手打法：'+L.join('、'),'#9fd0ff');}
export function aceSay(){tacSay();const A2=[];   /* 2026-12-07 使用者：舊版風格的提示不要沿用。開賽不再跳「本場王牌：…」這行字（已經有先發字卡和王牌登場） */
  if(A2.length)say('本場王牌：'+A2.map(p=>`${COL[p.team].name} ${p.ch.name}${(p.traits||[]).length&&MATCH.mode==='free'?'（'+p.traits.map(k=>TRAITS[k].name).join('、')+'）':''}`).join('、'),'#ffd23f');}
// 對手能力加成（關卡）：每項 +n，最多 10
export function applyBonus(){for(const p of WORLD.players){const b=MATCH.bonus[p.team]||0;if(!b)continue;const st={};for(const k in p.st)st[k]=clamp(p.st[k]+b,1,10);p.st=st;p.jumpH=jumpHeight(st);}}
// 生涯模式的比賽：這一輪練出來的能力加成只加在玩家自己身上（MATCH.boost 由 ui/career.js 放進來）。要在 applyProfile 之後呼叫，不然會被角色檔案的能力蓋掉
export function applyBoost(){if(MATCH.mode==='tour'&&MATCH.career&&MATCH.boost){const h=WORLD.players.find(p=>p.human);if(h){const st={...h.st};for(const k in MATCH.boost)if(k in st)st[k]=clamp(st[k]+MATCH.boost[k],1,10);h.st=st;h.jumpH=jumpHeight(st);
    const M=MATCH.mateBoost||{};for(const p of WORLD.players)if(p!==h&&p.team===h.team&&p.ch&&M[p.ch.id]){const s2={...p.st};for(const k in s2)if(typeof s2[k]==='number')s2[k]=clamp(s2[k]+M[p.ch.id],1,10);p.st=s2;p.jumpH=jumpHeight(s2);}}}}   /* 生涯默契高的隊友在場上也變強（model/career.js 的 carMateBoost）*/
// 背水一戰（2026-12-03 使用者：「要是分差太大，對手能不能突然變強，我還是能打出 25 比 9 之類的比數」）
//   落後 RAGE.on 分以上 → 這一隊的電腦參數（失誤、接球品質、移動、判斷、攔網）往 DIFF.rage 拉，落後越多拉越滿（RAGE.full 分拉滿）；追到只差 RAGE.off 分才解除。
//   2026-12-26 改：以前電腦參數一路拉到修羅、每項屬性 +3（只有對手有），領先的人覺得被罰。現在主要是「換打法」（data/balance.js RAGE）：多吊球和打手、換攻擊點、發球更冒險；
//     參數只往修羅拉一點點、屬性不加，而且我方落後時隊友也一樣。修羅難度的對手平常就用 DIFF.god。每一分算一次，結果放在球員的 p.dk（data/difficulty.js D）。
export function diffApply(start){if(!realMatch())return;const R=WORLD.rage||(WORLD.rage=[0,0]);
  for(const t of [0,1]){const gap=WORLD.score[1-t]-WORLD.score[t],was=R[t]>0;
    const k=MATCH.mode!=='power'&&(gap>=RAGE.on||was&&gap>RAGE.off)?clamp(RAGE.min+(1-RAGE.min)*(gap-RAGE.on)/(RAGE.full-RAGE.on),RAGE.min,1):0;
    if(k>0&&!was)say(`${COL[t].name}背水一戰！`,'#ff5a7a',true);else if(!k&&was)say(`${COL[t].name}的背水一戰結束`,'#a9b6cb');R[t]=k;
    // 聰明程度（困難以上的對手）：會照攔網人數選球路、很快記住落點（data/balance.js SMART）
    const df=MATCH.diff&&MATCH.diff[t],sm=SMART[df]||0,b0=df==='god'?DIFF.god:DIFF.normal,base=df==='god'||sm?{...b0,smart:sm}:null;
    for(const p of team(t))p.dk=p.human?null:k>0?{...diffMix(b0,DIFF.rage,k*RAGE.mix),smart:sm,trick:b0.trick}:base;}}
export function init_sim_modes_match(){}
