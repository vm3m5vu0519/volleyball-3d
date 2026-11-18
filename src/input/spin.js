// 滑鼠移動紀錄（旋球用）


// 本機：記錄最近 0.12 秒的滑鼠移動量；多人連線時房主用遠端玩家送來的值（見 net/host.js 的 remoteIntent）
export const MOUSE_HIST=[];
export function mouseRecent(ms=120){const t=performance.now()-ms;let dx=0,dy=0;for(const m of MOUSE_HIST)if(m[0]>=t){dx+=m[1];dy+=m[2];}return[dx,dy];}
// 扣球用哪個鍵：左鍵 -1（左旋）、右鍵 +1（右旋）、其他 0；多人連線時房主用遠端送來的（見 net/host.js 的 remoteIntent）


export function init_input_spin(){
addEventListener('mousemove',e=>{if(!document.pointerLockElement)return;MOUSE_HIST.push([performance.now(),e.movementX||0,e.movementY||0]);if(MOUSE_HIST.length>60)MOUSE_HIST.shift();});
}
