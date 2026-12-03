// 把角色檔案（能力、外觀、技能組合）套用到這場比賽的場上球員；AI 球員的技能配點強度
//   自己（單機）：用目前的角色檔案；連線：房主照每個座位帶來的角色摘要（NET.slots[i].pf）
//   AI 隊友、對手：用 12 名角色模板的能力，技能照強度自動配（跟以前一樣）
import { ROLE_ACT } from '../../data/skilltree.js';
import { mateSkLv } from '../../data/proficiency.js';
import { CHAR_SKIN } from '../../data/skins.js';
import { SP_JUMP, jumpHeight } from '../../model/mechanics.js';
import { normSp, spBonus, spSigs, spTitle } from '../../data/spec.js';
import { FXSM, fxOn, normFx } from '../../data/fxstyles.js';
import { autoSpend, bestAct } from '../../model/loadout.js';
import { findChar, loTree, profCur, profNet } from '../../model/profile.js';
import { SCHOOLS, SCOUT } from '../../data/tournament.js';
import { MATCH } from './config.js';
import { WORLD } from '../world.js';
import { rnd } from '../../core/math.js';
import { CHAR_PSTYLE, PSTYLE, ROLE_PSTYLE, TACTICS, TAC_KEYS, normTac } from '../../data/playstyles.js';
// 打法風格和球隊戰術：電腦球員七成用角色原本的打法、三成隨機換一種（同一個角色不會每場都一樣）；我方隊友照「我的球隊」的設定
//   對手的戰術每場隨機（全國大賽的學校之後可以指定）；我方照角色檔案
export function applyStyles(){const pf=MATCH.mode==='net'||MATCH.noProf?null:profCur();
  for(const p of WORLD.players){const L=ROLE_PSTYLE[p.role]||['bal'],base=CHAR_PSTYLE[p.ch&&p.ch.id]||'bal';let ps=rnd()<.7&&L.includes(base)?base:L[Math.floor(rnd()*L.length)];
    const m=pf&&p.team===WORLD.ME&&pf.mates&&pf.mates[p.role];if(m&&PSTYLE[m.ps])ps=m.ps;p.ps=ps;}
  const rt=()=>{const o={};for(const k of TAC_KEYS){const ids=Object.keys(TACTICS[k].opts);o[k]=rnd()<.35?'bal':ids[Math.floor(rnd()*ids.length)];}return o;};
  WORLD.tac=[rt(),rt()];if(pf)WORLD.tac[WORLD.ME]=normTac(pf.tac);
  // 全國大賽：對手照學校固定的戰術（球探報告寫的就是這個）；王牌的打法照他的特質
  const sc=MATCH.mode==='tour'&&SCOUT[MATCH.school];if(sc){WORLD.tac[1-WORLD.ME]=normTac(sc.tac);
    for(const p of WORLD.players)if(p.star){const L=ROLE_PSTYLE[p.role]||[],k=(p.traits||[]).map(t=>TRAIT_PS[t]).find(x=>x&&L.includes(x));if(k)p.ps=k;}}
  starSpec();starFx();spJump();}
// 「彈跳」細項：起跳高度在王牌加成都算完之後再加（applyStyles 是開賽最後一步）
export function spJump(){for(const p of WORLD.players)if(p.sp&&p.sp.vert)p.jumpH+=p.sp.vert*SP_JUMP;}
// 對手的王牌照特質帶專精（主 8 級有招牌特效、副 5 級）；加成打折：大賽照學校強度（第一所 20%、最後一所 65%），自由比賽困難 35%、地獄 55%
const TRAIT_SP={power:['spk','pen'],lefty:['pen','spk'],spring:['vert','air'],libero:['dig','reach'],magic:['acc','pass'],multi:['pen','air'],server:['srv','spk'],tower:['wall','stuff'],quick:['run','vert'],sniper:['spk','pen'],floater:['srv','pass'],reader:['read','wall']};
export function starSpec(){const o=1-WORLD.ME,sc=MATCH.mode==='tour'&&SCHOOLS[MATCH.school],d=MATCH.diff&&MATCH.diff[o],k=sc?.15+.05*sc.lv:MATCH.mode==='free'?(d==='god'?.8:d==='hell'?.55:d==='hard'?.35:0):0;if(!k)return;
  for(const p of WORLD.players){if(p.team!==o||!p.ace||!(p.traits||[]).length)continue;const sp={};p.traits.forEach((t,i)=>{const L=TRAIT_SP[t];if(!L)return;sp[L[0]]=Math.max(sp[L[0]]|0,i?5:8);sp[L[1]]=Math.max(sp[L[1]]|0,i?3:5);});spApply(p,sp,k);}}
const TRAIT_PS={power:'power',multi:'tech',server:'hunter',tower:'wall',spring:'tempo',magic:'tech',libero:'safe'};
// 專精：p.sp＝各細項的加成（model/mechanics.js 用）、p.sig＝有招牌特效的細項、p.title／p.tcol＝流派稱號和代表色（名牌、腳下光環）
export function spApply(p,sp,k=1){sp=normSp(sp);p.sp=spBonus(sp);if(k!==1)for(const i in p.sp)p.sp[i]=Math.round(p.sp[i]*k*100)/100;p.sig=spSigs(sp);const t=spTitle(sp);p.title=t?t.name:'';p.tcol=t?t.col:'';}
// 一位球員套上角色摘要 x＝{name,look,skin,st,lo}
export function applyPf(p,x){if(!p||!x)return;p.ch=Object.assign({},findChar(x.look),{name:x.name||p.ch.name,mine:true});p.name=p.ch.name;
  p.st=Object.assign({},x.st);p.jumpH=jumpHeight(p.st);p.pfLo=x.lo;p.pfCl=x.cl||null;
  if(x.hand==='L'){p.lefty=true;p.traits=[...new Set([...(p.traits||[]),'lefty'])];} /* 左撇子：只有打法（側旋反向、對方攔網容易看錯邊、打右攻順手），不加能力 */const sk=x.skin||CHAR_SKIN[x.look];if(sk&&MATCH.mode!=='net')p.skinId=sk;spApply(p,x.sp);fxApply(p,x.fx);}
// 個人特效：p.fx＝這個人自己選的扣球／尾跡／落地特效（view/fx/custom.js 看這個），都沒選就是 null
export function fxApply(p,fx){const f=normFx(fx);p.fx=fxOn(f)?f:null;}
// 對手的王牌也有自己的特效：照第一個特質配風格，全國大賽用學校的顏色當主色
const TRAIT_FX={power:'flame',lefty:'slash',spring:'wind',libero:'frost',magic:'star',multi:'void',server:'bolt',tower:'frost',quick:'wind',sniper:'slash',floater:'void',reader:'star'};
export function starFx(){const o=1-WORLD.ME,sc=MATCH.mode==='tour'&&SCHOOLS[MATCH.school];for(const p of WORLD.players){if(p.team!==o||!p.ace||p.fx)continue;const s=TRAIT_FX[(p.traits||[])[0]];if(!s)continue;
    fxApply(p,{spk:s,trail:s,land:s,c1:sc&&sc.col||FXSM[s].c1,c2:FXSM[s].c2});}}
// MATCH.noProf：測試用（無畫面模擬照舊用角色模板的能力，數據才能跟以前比）
export function applyProfile(){if(MATCH.mode==='net'||MATCH.noProf)return;const h=WORLD.human,pf=profCur();if(h&&pf){applyPf(h,profNet(pf));applyMates(pf);}}
// 隊友編成（單機）：我方電腦隊友照角色檔案的設定加點、帶指定的主動技能；mateTr＝被選成王牌時帶的特質（modes/match.js pickAces）
//   同一個位置有兩位（6 人制）時兩位都套同一份設定
export function applyMates(pf){if(!pf||!pf.mates)return;for(const p of WORLD.players){if(p.human||p.team!==WORLD.ME)continue;const m=pf.mates[p.role];if(!m)continue;
    const st=Object.assign({},p.st);for(const k in m.al)if(m.al[k])st[k]=Math.min(10,(st[k]||5)+m.al[k]);p.st=st;p.jumpH=jumpHeight(st);p.mateAct=m.act||'';p.mateTr=m.tr||'';p.mateLv=m.lv|0;spApply(p,m.sp);fxApply(p,m.fx);}}
// 對手每場能力都不一樣（2026-11-30 使用者：「進去後對面敵人隨機外觀跟能力」）：自由比賽的對手在角色模板上隨機挪點——
//   挑 OPP_VARY 次「一項 +1～2、另一項 −同樣多」（總和不變，每項 2～10），所以同一種類型每場的長處短處都不一樣
//   全國大賽也挪（使用者：「全國大賽對手跟能力也都是隨機的」）；外觀另外由 WORLD.look 決定（view/character/skins.js）
export const OPP_VARY=3;
export function oppVary(){if(MATCH.mode!=='free'&&MATCH.mode!=='tour')return;const K=['pow','jmp','spd','rcv','set','blk'];
  for(const p of WORLD.players){if(p.team===WORLD.ME)continue;const st=Object.assign({},p.st);
    for(let i=0;i<OPP_VARY;i++){const a=K[Math.floor(rnd()*6)],b=K[Math.floor(rnd()*6)],d=1+Math.floor(rnd()*2);if(a===b)continue;const n=Math.min(d,10-st[a],st[b]-2);if(n>0){st[a]+=n;st[b]-=n;}}
    p.st=st;p.jumpH=jumpHeight(st);}}
// 對手（和多人連線的 AI）的技能等級
export function oppLevel(){if(MATCH.mode==='tour')return(SCHOOLS[MATCH.school]||{lv:3}).lv;if(MATCH.mode==='net')return 4;const d=MATCH.diff[1-WORLD.ME];return{easy:1,normal:3,hard:6,hell:9,god:10}[d]||3;}
// 技能：真人用自己帶的組合；AI 照強度自動配（隊友固定 Lv 3）
export function treeApply(){for(const p of WORLD.players){if(p.pfLo){const L=loTree(p.pfLo,p.pfCl);p.tree=L.tree;p.eq=L.eq;if(L.eq2)p.eq2=L.eq2;continue;}
    const t={},a=ROLE_ACT[p.role];t[a]=1;const lv=p.team===WORLD.ME&&MATCH.mode!=='net'?mateSkLv(p.mateLv):oppLevel();autoSpend(t,p.role,lv-1+(p.ace?2:0));p.tree=t;p.eq=bestAct(t);
    if(p.mateAct){t[p.mateAct]=Math.max(t[p.mateAct]||0,1);p.eq=p.mateAct;}}}
