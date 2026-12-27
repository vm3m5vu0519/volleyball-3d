// 自動觸發的聲音：每格「看」比賽狀態，發現有事就出聲。這裡只看、不改任何東西；連線的成員端看到的狀態一樣，所以不用另外傳
//   得分、換局、賽點、輸贏的短句｜發球哨｜大招發動、用掉、覺醒｜鞋子（急停、變向、起跳、落地、撲地）
import { TS } from '../model/loadout.js';
import { MATCH } from '../sim/modes/config.js';
import { winPts } from '../sim/modes/match.js';
import { featAwake } from '../sim/feats/state.js';
import { gameOver } from '../sim/rules/rally.js';
import { PRES } from '../sim/pres.js';
import { WORLD, inMatch } from '../sim/world.js';
import { AC, blowWh, sndPlay, sndRnd, spotAt, whAt } from './synth.js';

export function isMatchPoint(){if(MATCH.mode==='train'||!WORLD.score)return false;const [a,b]=WORLD.score,h=Math.max(a,b);return h>=winPts()-1&&a!==b&&!gameOver();}
let seenSc=null,seenSt='',seenP=null,ptSaid=false,lastT=0,wakeT=0;
export const scoreSeen=()=>seenSc;   // 上一格看到的比分（歡呼用來判斷是哪一隊得分）

// ── 比分：看有沒有變，連線的成員端也一樣有 ──
function scoreWatch(now){const st=WORLD.state,sc=WORLD.score,fresh=seenP!==WORLD.players,ch=!!(sc&&seenSc&&(sc[0]!==seenSc[0]||sc[1]!==seenSc[1]));if(st===seenSt&&!ch&&!fresh)return;
  const me=WORLD.ME||0,sum=sc?sc[0]+sc[1]:0,was=seenSc?seenSc[0]+seenSc[1]:0;
  if(sc&&MATCH.mode!=='train'&&!fresh){
    if(st==='over'){if(seenSt&&seenSt!=='over')sndPlay(sc[me]>sc[1-me]?'win':'lose',{wait:.15,pri:2});}
    else if(st==='point'&&sum===was+1&&!gameOver())sndPlay(sc[me]>seenSc[me]?'ptUs':'ptThem',{wait:.32});}
  if(fresh||sum<was)ptSaid=false;
  if(st==='serve'&&seenSt!=='serve'&&MATCH.mode!=='train'){let w=.5;
    if(!fresh&&sum===0&&(was>0||seenSt==='point')){sndPlay('setNew',{pri:2});w=1.5;}   // 換局
    else if(!ptSaid&&isMatchPoint()){ptSaid=true;sndPlay('matchPt',{pri:2});w=1.4;}   // 一局只提示一次，平分來回時不會一直響
    if(now-whAt>1500)blowWh('whServe',{wait:w,vol:.7});}
  seenSc=sc?[sc[0],sc[1]]:null;seenSt=st;}

// ── 球員：大招和鞋子 ──
const feet=[];let sqAt=0,stAt=0;
const footNew=p=>({x:p.vx||0,z:p.vz||0,y:p.y||0,pk:0,dv:p.dive||0,turn:false,at:0,seq:p.skSeq|0,n:Object.assign({},p.skN),on:Object.assign({},p.skS)});
const skVol=p=>p===WORLD.human?1:p.team===WORLD.ME?.62:.52;
const brOf=id=>TS[id]&&TS[id].br||'cnt';
function skillWatch(p,f){const seq=p.skSeq|0;
  if(seq!==f.seq){f.seq=seq;let id=null;for(const k in p.skN)if((p.skN[k]|0)>(f.n[k]|0))id=k;f.n=Object.assign({},p.skN);f.on=Object.assign({},p.skS);
    if(id)sndPlay(brOf(id)+(featAwake(p,id)?'_awk':'_on'),{vol:skVol(p),pri:2,at:p===WORLD.human?undefined:spotAt(p.x,p.y+1.4,p.z)});return;}
  let ch=false;for(const k in f.on)if(!p.skS||!p.skS[k]){ch=true;if(WORLD.state==='play')sndPlay(brOf(k)+'_use',{vol:skVol(p),pri:2,at:spotAt(p.x,p.y+1.4,p.z)});}   // 一球結束自動收掉的不出聲（那時狀態已經不是 play）
  if(ch)f.on=Object.assign({},p.skS);}
// 鞋底：在跑的時候突然停下或轉向才會「吱」；起步不響。全場每 0.26 秒最多一聲、同一個人每 1.1 秒最多一聲，三次裡只響兩次（電腦對打量過，全場大約每分鐘 28 聲）
function footWatch(p,f,dt,now){const hu=p===WORLD.human?1:.8,at=()=>spotAt(p.x,p.y,p.z);
  if(p.y>0){if(f.y<=0&&now-stAt>90){stAt=now;sndPlay('jump',{at:at(),vol:hu,pri:0});}if(p.y>f.pk)f.pk=p.y;}
  else if(f.y>0){if(now-stAt>60){stAt=now;sndPlay('land',{at:at(),vol:hu*(.55+.5*Math.min(1,f.pk/1.1)),pri:0});}f.pk=0;}
  if(p.dive>0&&!(f.dv>0))sndPlay('dive',{at:at(),vol:hu,pri:1});
  else if(p.y<=0&&!(p.dive>0)&&!(p.stun>0)){const a=Math.hypot(p.vx-f.x,p.vz-f.z);
    if(a>3.6&&Math.hypot(f.x,f.z)>2.8){if(!f.turn&&now-f.at>1100&&now-sqAt>260){f.turn=true;f.at=sqAt=now;if(sndRnd()<.65)sndPlay('squeak',{at:at(),vol:hu*(.5+Math.min(.6,(a-3.6)*.16)),pri:0});}}
    else if(a<1.6)f.turn=false;}
  const k=1-Math.exp(-dt/.12);f.x+=(p.vx-f.x)*k;f.z+=(p.vz-f.z)*k;f.y=p.y;f.dv=p.dive;}

export function watchTick(){const now=performance.now(),dt=Math.min(.1,(now-lastT)/1000);lastT=now;
  if(AC.state==='suspended'&&!document.hidden&&now>wakeT){wakeT=now+1500;try{const p=AC.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}}   // 回到前景時沒有成功恢復：每 1.5 秒再試；瀏覽器要求手指碰一下才准的話，由下面的 wake 處理
  const P=WORLD.players,reset=seenP!==P||feet.length!==P.length||WORLD.state!==seenSt&&WORLD.state==='serve';   // 換人、重新站位（瞬間移動）不能算成跑動
  scoreWatch(now);seenP=P;
  if(!inMatch()){feet.length=0;return;}if(PRES.paused)return;
  if(reset){feet.length=0;for(const p of P)feet.push(footNew(p));return;}
  for(let i=0;i<P.length;i++){skillWatch(P[i],feet[i]);footWatch(P[i],feet[i],dt,now);}}

export function init_audio_watch(){if(typeof document==='undefined')return;
  // 切到別的分頁、鎖螢幕：整個停住；回來再繼續
  const vis=()=>{if(!AC||!AC.suspend)return;try{const p=document.hidden?AC.suspend():AC.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}};
  document.addEventListener('visibilitychange',vis);addEventListener('pagehide',()=>{if(AC&&AC.suspend)try{AC.suspend();}catch(e){}});addEventListener('pageshow',vis);
  // iPhone 接完電話、從別的 App 回來，有時要等手指碰一下才准出聲：聲音停著時，碰任何地方就接回來（還沒開過聲音的不管）
  const wake=()=>{if(AC&&AC.state!=='running')vis();};for(const n of['touchend','pointerup','keydown'])document.addEventListener(n,wake,{capture:true,passive:true});
}
