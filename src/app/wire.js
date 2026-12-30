// 把各層接起來（模組載入時執行，早於所有 init）
import { SFX } from '../audio/synth.js';
import { CAMC } from '../input/camera.js';
import { g3 } from '../input/devices.js';
import { k1 } from '../input/keys.js';
import { localIntent } from '../input/local.js';
import { eachRemote, remoteConsume, remoteIntent } from '../net/host.js';
import { NET } from '../net/session.js';
import { HOOKS } from '../sim/hooks.js';
import { INTENT } from '../sim/intent.js';
import { IO } from '../sim/ports.js';
import { netOver } from '../ui/lobby.js';
import { profHTML, releasePointer, showResults } from '../ui/results.js';
import { PV } from '../ui/preview.js';
import { show } from '../ui/screens.js';
import { syncSeg } from '../ui/settings.js';
import { CAMN } from '../view/camera.js';
import { MOCAP, actKey, clipKey, playAct } from '../view/character/mocap.js';
import { rebuildRigs } from '../view/character/rig.js';
import { landMark } from '../view/fx/marks.js';
import { blockFx$fn, fx2Frame$fn, fxSpawn, hitFx$fn, landFx$fn } from '../view/fx/particles.js';
import { skillFx } from '../view/fx/skillFx.js';
import { drawHUD$fn } from '../view/hud.js';
import { netHit } from '../view/netMesh.js';
import { TH, cam } from '../view/renderer.js';
import { Showcase } from '../view/showcase.js';

// 畫面的特效與 HUD 也走 HOOKS（其他模組會包裝它們：特效錯誤保護、連線事件記錄、技能光環、HUD 特效層）
Object.assign(HOOKS,{drawHUD:drawHUD$fn,fx2Frame:fx2Frame$fn,hitFx:hitFx$fn,blockFx:blockFx$fn,landFx:landFx$fn});

// 模擬層的 IO：依來源分組
// audio/synth.js：SFX
// input/camera.js：CAMC
// input/devices.js：g3
// input/keys.js：k1
// net/session.js：NET
// ui/lobby.js：netOver
// ui/results.js：profHTML、releasePointer、showResults
// ui/screens.js：show
// ui/settings.js：syncSeg
// view/camera.js：CAMN
// view/character/mocap.js：MOCAP、actKey、clipKey、playAct
// view/character/rig.js：rebuildRigs
// view/fx/marks.js：landMark
// view/fx/particles.js：fxSpawn
// view/fx/skillFx.js：skillFx
// view/netMesh.js：netHit
// view/renderer.js：TH、cam
for(const [k,get] of Object.entries({CAMC:()=>CAMC,CAMN:()=>CAMN,MOCAP:()=>MOCAP,NET:()=>NET,SFX:()=>SFX,TH:()=>TH,actKey:()=>actKey,cam:()=>cam,clipKey:()=>clipKey,fxSpawn:()=>fxSpawn,g3:()=>g3,k1:()=>k1,landMark:()=>landMark,netHit:()=>netHit,netOver:()=>netOver,playAct:()=>playAct,profHTML:()=>profHTML,rebuildRigs:()=>rebuildRigs,releasePointer:()=>releasePointer,show:()=>show,showResults:()=>showResults,skillFx:()=>skillFx,syncSeg:()=>syncSeg}))Object.defineProperty(IO,k,{get,enumerable:true});

// 展示台的人用展示專用的動作（直接 import 會讓 preview 跟骨架那一團互相 import）
PV.make=(R,p)=>new Showcase(R,p);

// 玩家輸入：本機意圖，房主端的遠端意圖（sim/intent.js）
INTENT.local=localIntent;INTENT.cur=localIntent;INTENT.eachRemote=eachRemote;INTENT.remoteOf=remoteIntent;INTENT.remoteConsume=remoteConsume;
