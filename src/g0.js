
// ---------------- 狀態容器 ----------------
// 原本散在各檔、會被其他檔重新指派的頂層變數都收在這裡（轉成 ES 模組的前置作業）。
//   WORLD：比賽（模擬）狀態　PRES：表現／主迴圈狀態　CAMC：鏡頭角度　INP：輸入　HOOKS：可被包裝替換的函式
// 初始值仍在原本宣告的位置設定，執行順序和以前一樣。
const WORLD={};
const PRES={};
const CAMC={};
const INP={};
const HOOKS={drawHUD:drawHUD$fn,fx2Frame:fx2Frame$fn,hitFx:hitFx$fn,blockFx:blockFx$fn,landFx:landFx$fn,burst:burst$fn,cloud:cloud$fn,point:point$fn};
// 舊名稱相容（測試腳本、主控台、連線用的 eval 名稱清單）：window.players 等同 WORLD.players
for(const [c,ns] of [[WORLD,["players","human","ball","state","score","serveTeam","serverIdx","served","server","ME","stT","time","PID","SERIAL","PC","lastLand"]],[PRES,["paused","slowT","hitstop","shake","msgs","flash","parts","bulletT","ballPop","fovKick","camKick","ALPHA","bounceSnd","GLBSRC"]],[CAMC,["camYaw","camPitch","camFwd","camYawT","camPitchT"]],[INP,["A","T","capture","spinNow","spinBtn"]],[HOOKS,["drawHUD","fx2Frame","hitFx","blockFx","landFx","burst","cloud","point"]]])for(const n of ns)Object.defineProperty(window,n,{get:()=>c[n],set:v=>{c[n]=v;},configurable:true});
