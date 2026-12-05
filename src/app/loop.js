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
import { setPhase } from '../sim/actions/set.js';
import { predict } from '../sim/ball/physics.js';
import { HOOKS } from '../sim/hooks.js';
import { PRES } from '../sim/pres.js';
import { update } from '../sim/step.js';
import { WORLD, inMatch } from '../sim/world.js';
import { mcFrame } from '../ui/mocapTool.js';
import { autoGfxFrame } from '../ui/autoGfx.js';
import { cutinFrame } from '../ui/cutinWatch.js';
import { ambTick } from '../audio/synth.js';
import { pvFrame } from '../ui/preview.js';
import { skFrame } from '../ui/skinEditor.js';
import { render } from '../view/render.js';


export const STEP=1/60;export let acc=0;export let last=0;
export function snap(){WORLD.players.forEach(p=>{p.ox=p.x;p.oy=p.y;p.oz=p.z;p.oyaw=p.yaw;});if(WORLD.ball){WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;}}
// 空中慢動作：你是這一球的攻手、在空中、球離手不到 2.2 公尺時放慢（每次跳最多 0.6 秒）
export function bulletScale(d){if(NET.on)return 1;if(WORLD.human&&+S.setSlow&&typeof setPhase==='function'&&setPhase(WORLD.human)){const L=predict(OVERY);if(L&&L.t<.55)return +S.setSlow===2?.55:.75;} // 只在球快到手上的最後一小段放慢
  if(!S.slow||!WORLD.human||WORLD.state!=='play'||WORLD.human.y<=.2){if(WORLD.human&&WORLD.human.y===0)PRES.bulletT=0;return 1;}
  if(!WORLD.human.swingReq)return 1;const dd=Math.hypot(WORLD.ball.x-WORLD.human.x,WORLD.ball.y-WORLD.human.y-HANDUP,WORLD.ball.z-WORLD.human.z);if(dd<2.6&&PRES.bulletT<.4){PRES.bulletT+=d;return .6;}return 1;}
export const PF={sim:0,ren:0,hud:0,n:0,worst:0};
export function loop(ts){const now=ts/1000;if(!last)last=now;const d=Math.min(.1,now-last);last=now;if(d>0&&d<.1)window.__ftEMA=window.__ftEMA===undefined?d*1000:window.__ftEMA*.95+d*1000*.05;
  if(window.__manual){requestAnimationFrame(loop);return;}
  const t0=performance.now();
  if(NET.client){netClientFrame(d);}
  else if(!PRES.paused&&PRES.hitstop>0){PRES.hitstop-=d;PRES.ALPHA=1;}
  else if(!PRES.paused){let sim=d*bulletScale(d)*(inMatch()?(+S.pace||.85)*TUNE.speed:1);if(PRES.slowT>0){PRES.slowT-=d;sim=d*.3;}acc+=sim;let n=0;while(acc>=STEP&&n<6){snap();update(STEP);acc-=STEP;n++;}if(n===6)acc=0;PRES.ALPHA=clamp(acc/STEP,0,1);}
  else{clearHits();PRES.ALPHA=1;}
  if(NET.host){NET.lagMs=acc/(PRES.slowT>0?.3:Math.max(.2,(+S.pace||.85)*TUNE.speed))*1000;netHostFrame(d);} // 快照裡的狀態比現在舊多少毫秒（還沒跑的那一小段模擬時間）
  netDiagFrame();
  const t1=performance.now();render(PRES.paused&&!PRES.intro?0:d);mcFrame(d);skFrame(d);pvFrame(d);cutinFrame(d);ambTick();autoGfxFrame(d);const t2=performance.now();HOOKS.drawHUD();const t3=performance.now();
  PF.sim+=t1-t0;PF.ren+=t2-t1;PF.hud+=t3-t2;PF.n++;PF.worst=Math.max(PF.worst,t3-t0);requestAnimationFrame(loop);}
