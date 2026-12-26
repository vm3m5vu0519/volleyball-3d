// 背景音樂：看現在在哪一頁、比賽打到哪，決定放哪一首；關鍵時刻自動壓低；切到背景分頁整個停住
//   這裡只「看」遊戲狀態，不改任何東西。六首的分配（2026-12-26，用節拍、響度、頻譜挑的，還沒有人用耳朵聽過）：
//   menu 主選單（約 127 拍、偏亮）｜career 生涯、訓練、輸球後（108 拍，最慢最沉）｜prep 賽前（126 拍，起伏最大）
//   match 比賽（158 拍）｜point 賽末點（181 拍，最快、低音最重）｜win 贏球結算（138 拍）
import { AC, MASTER } from './synth.js';
import { MUS_LEN, MUS_PAD, sndDrop, sndGet, sndLoad, uiSnd } from './bank.js';
import { $ } from '../core/dom.js';
import { S, saveS } from '../model/settings.js';
import { MATCH } from '../sim/modes/config.js';
import { winPts } from '../sim/modes/match.js';
import { PRES } from '../sim/pres.js';
import { WORLD, inMatch } from '../sim/world.js';

// ── 音量設定 ──　S.sound 總開關（0/1）；S.musVol、S.sfxVol 0～100，沒設過就是下面的預設（不寫進存檔）
export const VOL_DEF={musVol:60,sfxVol:80};
export const audioVol=k=>{const v=S[k]===undefined?VOL_DEF[k]:+S[k];return v>=0?Math.min(100,v):VOL_DEF[k];};
export function setAudioVol(k,v){if(k==='sound')S.sound=+v?1:0;else if(k in VOL_DEF)S[k]=Math.max(0,Math.min(100,Math.round(+v)||0));else return;saveS();}
export const MUS_BASE={menu:.88,career:.8,prep:.75,match:.4,point:.45,win:.8};   // 比賽中的音樂比選單小聲，擊球聲才清楚
export const musGain=k=>S.sound?MUS_BASE[k]*Math.pow(audioVol('musVol')/100,2):0;

// ── 現在該放哪一首 ──
const musPage=id=>{const e=$(id);return !!e&&!e.hidden;};
export function isMatchPoint(){if(MATCH.mode==='train'||!WORLD.score)return false;const [a,b]=WORLD.score,h=Math.max(a,b);return h>=winPts()-1&&a!==b;}
let ptHold=false,ptSum=0;
export function musicWant(){const sum=WORLD.score?WORLD.score[0]+WORLD.score[1]:0;if(!inMatch()||sum<ptSum)ptHold=false;ptSum=sum;
  if(inMatch()){if(MATCH.mode==='train')return'career';if(isMatchPoint())ptHold=true;return ptHold?'point':'match';}   // 進過賽末點就放到這一局結束，平分時不會一直換歌
  if(musPage('vCareer'))return'career';for(const p of['vPrep','vStage','vTour','vRoster','vNet'])if(musPage(p))return'prep';
  if(WORLD.state==='over')return MATCH.mode==='train'||!WORLD.score||WORLD.score[WORLD.ME]<=WORLD.score[1-WORLD.ME]?'career':'win';
  return'menu';}
// 壓低多少（1＝不壓）：子彈時間、打擊定格、大招演出、賽末點發球前、得分歡呼、暫停、劇情對話
export function duckOf(){if(musPage('story'))return .55;if(inMatch()){if(PRES.paused)return .45;if(PRES.slowT>0||PRES.hitstop>0||musDuck.t>performance.now())return .3;if(WORLD.state==='point')return .6;if(WORLD.state==='serve'&&isMatchPoint())return .35;}return 1;}
const musDuck={t:0};export function duckMusic(sec){musDuck.t=Math.max(musDuck.t,performance.now()+sec*1000);}   // 別的地方（大招演出）想壓低幾秒就叫這個

// ── 播放 ──
export const MUSIC={cur:'',want:'',gain:0,duck:1,src:null,g:null,bus:null,since:0};
function musStop(fade){const s=MUSIC.src,g=MUSIC.g;MUSIC.src=MUSIC.g=null;MUSIC.cur='';MUSIC.gain=0;if(!s)return;const t=AC.currentTime;g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,fade/4);try{s.stop(t+fade*1.5);}catch(e){}s.onended=()=>{try{s.disconnect();g.disconnect();}catch(e){}};}
function musStart(k,wait){const b=sndGet(k);if(!b)return;musStop(.7);const s=AC.createBufferSource(),g=AC.createGain(),t=AC.currentTime+wait;s.buffer=b;s.loop=true;s.loopStart=MUS_PAD;s.loopEnd=MUS_PAD+MUS_LEN[k];g.gain.value=0;s.connect(g);g.connect(MASTER.mix||MASTER);s.start(t,MUS_PAD);
  const v=musGain(k)*MUSIC.duck;g.gain.setValueAtTime(0,t);g.gain.setTargetAtTime(v,t,.18);Object.assign(MUSIC,{cur:k,src:s,g,gain:v});sndDrop([k]);}
let wakeT=0,musN=0,seenSc=null,seenSt='';
export const scoreSeen=()=>seenSc;   // 上一格看到的比分（歡呼用來判斷是哪一隊得分）
// 每格呼叫（synth.js 的 ambTick）：平常 0.2 秒看一次就好
export function musicTick(){if(!AC||!MASTER)return;
  const st=WORLD.state;
  // 得分、終場的短音樂：看比分有沒有變，連線的成員端也一樣有
  if(st!==seenSt||WORLD.score&&seenSc&&(WORLD.score[0]!==seenSc[0]||WORLD.score[1]!==seenSc[1])){const me=WORLD.ME||0,sc=WORLD.score;
    if(seenSc&&sc&&(st==='point'||st==='over')&&MATCH.mode!=='train'){if(st==='over'){if(seenSt&&seenSt!=='over')uiSnd(sc[me]>sc[1-me]?'win':'lose',.15);}
      else if(sc[0]+sc[1]===seenSc[0]+seenSc[1]+1)uiSnd(sc[me]>seenSc[me]?'ptUs':'ptThem',.3);}
    seenSc=sc?[sc[0],sc[1]]:null;if(st==='over'&&seenSt!=='over')MUSIC.since=performance.now();seenSt=st;}
  const d=duckOf();
  const now=performance.now();if(d===MUSIC.duck&&now<musN)return;musN=now+200;
  if(AC.state==='suspended'&&!document.hidden&&now>wakeT){wakeT=now+1500;try{const p=AC.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}}   // 回到前景時沒有成功恢復：每 1.5 秒再試；瀏覽器要求手指碰一下才准的話，由下面的 wake 處理

  MUSIC.duck=d;const w=MUSIC.want=musicWant();
  if(!(musGain(w)>0)){if(MUSIC.src)musStop(.25);return;}
  if(w!==MUSIC.cur){if(!sndGet(w)){sndLoad(w);if(st==='over'&&MUSIC.src)musStop(.5);}   /* 還在下載：先放著原本那首；終場就先停，讓勝負短音樂清楚 */
    else musStart(w,st==='over'?Math.max(0,1.3-(performance.now()-MUSIC.since)/1000):0);return;}
  if(w==='match'&&Math.max(...WORLD.score)>=winPts()-3)sndLoad('point');   // 快到賽末點先準備好
  const v=musGain(w)*d;if(Math.abs(v-MUSIC.gain)>1e-4){MUSIC.g.gain.cancelScheduledValues(AC.currentTime);MUSIC.g.gain.setTargetAtTime(v,AC.currentTime,v<MUSIC.gain?.06:.35);MUSIC.gain=v;}}   // 壓低要快、回來要慢

export function init_audio_music(){if(typeof document==='undefined')return;
  // 切到別的分頁、鎖螢幕：整個停住；回來再繼續
  const vis=()=>{if(!AC||!AC.suspend)return;try{const p=document.hidden?AC.suspend():AC.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}};
  document.addEventListener('visibilitychange',vis);addEventListener('pagehide',()=>{if(AC&&AC.suspend)try{AC.suspend();}catch(e){}});addEventListener('pageshow',vis);
  // iPhone 接完電話、從別的 App 回來，有時要等手指碰一下才准出聲：聲音停著時，碰任何地方就接回來（還沒開過聲音的不管）
  const wake=()=>{if(AC&&AC.state!=='running')vis();};for(const n of['touchend','pointerup','keydown'])document.addEventListener(n,wake,{capture:true,passive:true});
}
