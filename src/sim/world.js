// 比賽（模擬）狀態 WORLD：球員、球、比分、回合狀態…；隊伍小工具


// 原本散在各檔、會被其他檔重新指派的頂層變數都收在這裡（轉成 ES 模組的前置作業）。
//   WORLD：比賽（模擬）狀態　PRES：表現／主迴圈狀態　CAMC：鏡頭角度　INP：輸入　HOOKS：可被包裝替換的函式
// 初始值仍在原本宣告的位置設定，執行順序和以前一樣。
export const WORLD={players:[],human:null,ball:null,state:'menu',score:[0,0],serveTeam:0,serverIdx:[0,0],rot:[0,0],served:[false,false],server:null,ME:0,stT:0,time:0,PID:0,SERIAL:0,PC:{},lastLand:{x:0,z:0}};
export const inMatch=()=>['serve','play','point'].includes(WORLD.state);
export const sd=t=>t?1:-1;export const tnet=t=>-sd(t);export const team=t=>WORLD.players.filter(p=>p.team===t);export const roleOf=(t,r)=>WORLD.players.find(p=>p.team===t&&p.role===r);
export const has=()=>false;
