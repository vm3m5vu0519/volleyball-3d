// 除錯與相容：把狀態容器的欄位掛到 window（window.players＝WORLD.players…），給測試腳本、主控台和連線的名稱清單使用
import { CAMC } from '../input/camera.js';
import { INP } from '../input/devices.js';
import { HOOKS } from '../sim/hooks.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';

export function init_app_debug(){
// 舊名稱相容（測試腳本、主控台、連線用的 eval 名稱清單）：window.players 等同 WORLD.players
for(const [c,ns] of [[WORLD,["players","human","ball","state","score","serveTeam","serverIdx","served","server","ME","stT","time","PID","SERIAL","PC","lastLand"]],[PRES,["paused","slowT","hitstop","shake","msgs","flash","parts","bulletT","ballPop","fovKick","camKick","ALPHA","bounceSnd","GLBSRC"]],[CAMC,["camYaw","camPitch","camFwd","camYawT","camPitchT"]],[INP,["A","T","capture","spinNow","spinBtn"]],[HOOKS,["drawHUD","fx2Frame","hitFx","blockFx","landFx","burst","cloud","point"]]])for(const n of ns)Object.defineProperty(window,n,{get:()=>c[n],set:v=>{c[n]=v;},configurable:true});

}
