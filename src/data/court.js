// 場地與物理常數（公尺）：網在 x=0，紅隊 x<0、藍隊 x>0；z 是球場寬度方向；y 向上。隊伍顏色、場地線



// gz／gx＝體育館的牆離邊線／底線多遠（公尺）。2026-12-01 使用者：「場地放大一點，這樣我攔網出界至少能救到」→ 6／7 改成 9／10（球碰到牆才算出界，場外多 3 公尺可以追）
export const M={half:9,wid:4.5,per:4,gz:9,gx:10};
// 體育館的牆和天花板（公尺）：|z|＝W、|x|＝L、天花板高 H。畫面（view/renderer.js）和撞牆（sim/ball/collide.js）都讀這裡
export const GYM={W:M.wid+M.gz,L:M.half+M.gx,H:11};
// 球用真實重力、不滯空；人在最高點有一點滯空，扣球比較好抓
export const NETH=2.43;export let G=9.8,PG=14;/* 球、人的重力。只有超能力排球的低重力會改（sim/modes/power.js），其他模式一直是這兩個數字 */export function setGrav(k,pk){G=9.8*k;PG=14*pk;}export const BR=.105;export const HANDUP=2.2;export const SRVY=2.02;/* 站著發球的擊球高度：角色站直手掌實際搆得到 1.9～2.0 公尺。以前用 HANDUP+.12＝2.32，人會被拉到浮在半空去打 */export const BUMPY=.82;export const OVERY=2.05;export const PHANGV=1.6;export const PHANGK=.35;
export const COL=[{shirt:'#ff5a6a',dark:'#5a1020',band:'#fff6d6',ui:'#ff7a8a',name:'紅隊'},{shirt:'#4a8cff',dark:'#14306e',band:'#ffe066',ui:'#7ab0ff',name:'藍隊'}];
// 隊名可以換（全國大賽：對手顯示校名）；每場開始先還原
const COL0=COL.map(c=>c.name);
export function teamNames(a,b){COL[0].name=a||COL0[0];COL[1].name=b||COL0[1];}
export const LINES={call:['我的！','我來！','交給我！'],spike:['喝！','看招！'],block:['擋下來！'],dive:['嘿呀！'],win:['好球！','讚！'],lose:['抱歉！','下一球！']};
