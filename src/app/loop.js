// 主迴圈：固定步長模擬（STEP）＋內插、子彈時間、動態解析度、效能統計
import { clamp } from '../core/math.js';
import { HANDUP, OVERY } from '../data/court.js';
import { clearHits } from '../input/devices.js';
import { S } from '../model/settings.js';
import { TUNE } from '../model/tune.js';
import { netClientFrame } from '../net/client.js';
import { netHostFrame } from '../net/host.js';
import { netDiagFrame } from '../net/diag.js';
import { NET } from '../net/session.js';
import { netAway } from '../net/rejoin.js';
import { setPhase } from '../sim/actions/set.js';
import { predict } from '../sim/ball/physics.js';
import { HOOKS } from '../sim/hooks.js';
import { PRES } from '../sim/pres.js';
import { update } from '../sim/step.js';
import { WORLD, inMatch } from '../sim/world.js';
import { labFrame } from '../ui/lab/page.js';
import { lbOn } from '../ui/lab/state.js';
import { autoGfxFrame } from '../ui/autoGfx.js';
import { cutinFrame } from '../ui/cutinWatch.js';
import { pointArtFrame } from '../ui/pointArt.js';
import { ambTick } from '../audio/synth.js';
import { pvFrame } from '../ui/preview.js';
import { render } from '../view/render.js';


export const STEP=1/60;export let acc=0;export let last=0;
export function snap(){WORLD.players.forEach(p=>{p.ox=p.x;p.oy=p.y;p.oz=p.z;p.oyaw=p.yaw;});if(WORLD.ball){WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;}}
// 空中慢動作：你是這一球的攻手、在空中、球離手不到 2.2 公尺時放慢（每次跳最多 0.6 秒）
export function bulletScale(d){if(NET.on)return 1;if(WORLD.human&&+S.setSlow&&typeof setPhase==='function'&&setPhase(WORLD.human)){const L=predict(OVERY);if(L&&L.t<.55)return +S.setSlow===2?.55:.75;} // 只在球快到手上的最後一小段放慢
  if(!S.slow||!WORLD.human||WORLD.state!=='play'||WORLD.human.y<=.2){if(WORLD.human&&WORLD.human.y===0)PRES.bulletT=0;return 1;}
  if(!WORLD.human.swingReq)return 1;const dd=Math.hypot(WORLD.ball.x-WORLD.human.x,WORLD.ball.y-WORLD.human.y-HANDUP,WORLD.ball.z-WORLD.human.z);if(dd<2.6&&PRES.bulletT<.4){PRES.bulletT+=d;return .6;}return 1;}
export const PF={sim:0,ren:0,hud:0,n:0,worst:0};
// 推進一格（模擬＋連線）。畫面更新和背景計時共用
function simFrame(d){
  if(NET.client){netClientFrame(d);}
  else if(!PRES.paused&&PRES.hitstop>0){PRES.hitstop-=d;PRES.ALPHA=1;acc=STEP;}   /* 頓點停在碰到球的那一刻（最新的位置），時間也算到那裡，結束後從那裡接著走。只停在內插位置的話球離手還有 1 公尺就停住，停完一格跳過去；只設 ALPHA 不補 acc 的話，結束那格會往回抖 */
  else if(!PRES.paused){let sim=d*bulletScale(d)*(inMatch()?(+S.pace||.85)*TUNE.speed:1);if(PRES.slowT>0){PRES.slowT-=d;sim=d*.3;}acc+=sim;let n=0;while(acc>=STEP&&n<6){snap();update(STEP);acc-=STEP;n++;}if(n===6)acc=0;if(PRES.hitstop>0)acc=STEP;PRES.ALPHA=clamp(acc/STEP,0,1);}
  else{clearHits();PRES.ALPHA=1;}
  if(NET.host){NET.lagMs=acc/(PRES.slowT>0?.3:Math.max(.2,(+S.pace||.85)*TUNE.speed))*1000;netHostFrame(d);} // 快照裡的狀態比現在舊多少毫秒（還沒跑的那一小段模擬時間）
  netDiagFrame();}
// 房主切到別的分頁：瀏覽器會停掉畫面更新，整場比賽就停了，其他人都在等。改由背景執行緒的計時（不會被瀏覽器放慢）繼續推進模擬、送快照，不畫圖。
//   只有房主開賽後才開；單機完全不受影響。離開超過 BG_AWAY 秒，房主自己的球員由電腦代打，回來就交還
const BG_GAP=.15,BG_AWAY=1.2;let bgWk=null,bgOn=false,bgT0=0,rafAt=0;
function bgSeen(){rafAt=performance.now()/1000;const need=NET.host&&NET.started;
  if(bgOn){bgOn=false;if(WORLD.human)netAway(WORLD.human,false,'回來了');}
  if(need&&!bgWk)try{bgWk=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'],{type:'text/javascript'})));bgWk.onmessage=bgTick;}catch(e){bgWk={terminate(){}};}
  else if(!need&&bgWk){bgWk.terminate();bgWk=null;}}
function bgTick(){if(window.__manual||!NET.host||!NET.started)return;const now=performance.now()/1000;if(now-rafAt<BG_GAP)return;   // 畫面還在正常更新
  if(!bgOn){bgOn=true;bgT0=now;for(const p of WORLD.players)p.holdP=p.hitS=null;}   // 骨架不會再更新，手的位置改用算的
  if(now-bgT0>BG_AWAY&&WORLD.human&&!WORLD.human.away&&inMatch())netAway(WORLD.human,true,'（房主）暫時離開，電腦先代打');
  const d=Math.max(0,Math.min(.1,now-last));last=now;simFrame(d);}
export function loop(ts){const now=ts/1000;if(!last)last=now;const d=Math.max(0,Math.min(.1,now-last));last=now;bgSeen();if(d>0&&d<.1)window.__ftEMA=window.__ftEMA===undefined?d*1000:window.__ftEMA*.95+d*1000*.05;
  if(window.__manual){requestAnimationFrame(loop);return;}
  const t0=performance.now();
  simFrame(d);
  const t1=performance.now(),lab=lbOn();if(lab)labFrame(d);else render(PRES.paused&&!PRES.intro?0:d);/* 「模型與動作」頁蓋住整個畫面：後面的球場不用畫 */pvFrame(d);cutinFrame(d);pointArtFrame(d);ambTick();autoGfxFrame(d);const t2=performance.now();if(!lab)HOOKS.drawHUD();const t3=performance.now();
  PF.sim+=t1-t0;PF.ren+=t2-t1;PF.hud+=t3-t2;PF.n++;PF.worst=Math.max(PF.worst,t3-t0);requestAnimationFrame(loop);}
