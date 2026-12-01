// 6 人制：輪轉、位置（1～6 號位）、前後排、發球時的站位重疊規則、各情境站位
//
// 位置編號（正式規則）：1 右後（發球）、2 右前、3 中前、4 左前、5 左後、6 中後；前排 2、3、4，後排 1、5、6。
// 左右沿用 4 人制的慣例：z 負的一邊是「左」（左攻那邊）、z 正的一邊是「右」，兩隊一樣。
// 輪轉順序（5-1 陣容，從 1 號位開始）：舉球、主攻、中柱、對角、主攻、中柱 —— 舉球和對角、兩個主攻、兩個中柱各自站對角。
// 得到發球權（對方發球時得分）就順時鐘轉一格：2 號位的人轉到 1 號位發球。
// p.slot＝在輪轉順序裡的第幾個（0～5），p.pos＝現在的位置號碼（每次發球前更新，連線會自動同步給其他玩家）。
import { clamp } from '../../core/math.js';
import { WORLD, team, zm } from '../world.js';

export const LINEUP6=['set','oh','mb','op','oh','mb'];
// 6 人制的防守：場上人多，AI 防守改用比較接近真人的數值（4 人制要一個人顧很大的範圍，飛撲範圍和反應故意放大，回合才打得起來）
//   dive：AI 飛撲範圍比 4 人制少幾公尺（約 3.9 → 2.4）　react：看到扣球出手後多久才起步（秒，再加 0～0.12 隨機）　miss：接重扣失誤率倍數
//   spk：扣球球速倍數。整個遊戲的球速比真實慢（真實男子扣球約 25～30 m/s，這裡約 18～21），4 人制場上空間大沒關係；
//        6 人制防守密，不加快的話扣球幾乎都被救起（大量模擬：直接得分只有 3～12%）
export const DEF6={dive:1.5,react:.18,miss:1.8,spk:1.15};
export const is6=()=>WORLD.players.length>8;
export const POS_N={1:'1 號位（右後）',2:'2 號位（右前）',3:'3 號位（中前）',4:'4 號位（左前）',5:'5 號位（左後）',6:'6 號位（中後）'};
export const backRow=p=>is6()&&(p.pos===1||p.pos===5||p.pos===6);
export const atPos=(t,n)=>team(t).find(p=>p.pos===n);
// 每個位置的基本左右位置
const COLZ={1:3,2:3,3:0,4:-3,5:-3,6:0};
// 重疊規則要比的組合：同一列前後（後排要比前排離網遠）、同一排左右（4<3<2、5<6<1）
const COLS=[[2,1],[3,6],[4,5]],ROWS=[[4,3,2],[5,6,1]];

export function rotate(t){WORLD.rot[t]=(WORLD.rot[t]+1)%6;}
export function assignPos(){for(const p of WORLD.players)if(p.slot!==undefined)p.pos=((p.slot-WORLD.rot[p.team])%6+6)%6+1;}

// 這個檔案裡的 z（COLZ、p.fz、spot6 的回傳值）都是「自己面向網子的左右」（負＝左）；換成場地座標在 rally.js 的 spot()（藍隊乘 −1）。
// 發球前的站位（p.fd 離網距離、p.fz 左右）：照角色和前後排站到有利的位置，再照重疊規則修正成合法
//   發球方：前排貼網準備攔網、後排站深防守
//   接發方：舉球員往網前靠（球一發出去就跑到舉球位置）；前排主攻退後接發，中柱、對角貼網；後排主攻、中柱接發，對角站深
export function formation6(t){const serving=WORLD.serveTeam===t,F={};
  for(const p of team(t)){const n=p.pos,front=n>=2&&n<=4;let d,z=COLZ[n]*.95;
    if(serving)d=front?1.4:6.6;
    else if(p.role==='set'){d=front?1.0:3.2;z=front?Math.max(z,1.6):z*.5+1.2;}
    else if(front)d=p.role==='oh'?4.8:1.5;
    else{d=p.role==='op'?7.6:6.3;if(p.role!=='op')z=COLZ[n]*.85;}
    F[n]={p,d,z};}
  // 接發：接球的人（前排主攻、後排主攻、後排中柱）照所在的列分到左、中、右三條線，不要擠在同一列前後疊著
  if(!serving){const rc=Object.values(F).filter(f=>f.p.role!=='set'&&f.p.role!=='op'&&(f.p.role==='oh'||f.p.pos===1||f.p.pos===5||f.p.pos===6)).sort((a,b)=>COLZ[a.p.pos]-COLZ[b.p.pos]||a.d-b.d);
    const L=rc.length>=3?[-2.9,0,2.9]:rc.length===2?[-1.8,1.8]:[0];rc.slice(0,3).forEach((f,i)=>{f.z=L[i];});}
  const skip=serving?1:0; // 發球員不受站位規則限制
  for(let it=0;it<8;it++){
    for(const [f,b] of COLS){const A=F[f],B=F[b];if(!A||!B||b===skip)continue;if(B.d<A.d+.6){const m=(A.d+B.d)/2;A.d=m-.3;B.d=m+.3;}}
    for(const row of ROWS)for(let i=0;i<2;i++){const a=row[i],b=row[i+1],A=F[a],B=F[b];if(!A||!B||a===skip||b===skip)continue;if(B.z<A.z+.7){const m=(A.z+B.z)/2;A.z=m-.35;B.z=m+.35;}}}
  for(const n in F){const f=F[n];f.p.fd=clamp(f.d,.5,8.5);f.p.fz=clamp(f.z,-4.2,4.2);}}

// 發球那一刻站位重疊的隊伍（沒有就回傳 null）。AI 看的是它要去的站位（一定合法），玩家看實際位置
export function overlapTeam(){for(const t of [0,1])if(overlapOf(t))return t;return null;}
export function overlapOf(t){const F={};
  for(const p of team(t)){if(p===WORLD.server)continue;F[p.pos]=p.human?{d:Math.abs(p.x),z:p.z*zm(t),h:1}:{d:p.fd,z:p.fz};}
  const e=(A,B)=>A.h||B.h?.15:0; // 玩家站在邊界上不吹（差 15 公分以內不算）
  for(const [f,b] of COLS){const A=F[f],B=F[b];if(A&&B&&B.d<=A.d-e(A,B))return[f,b];}
  for(const row of ROWS)for(let i=0;i<2;i++){const A=F[row[i]],B=F[row[i+1]];if(A&&B&&B.z<=A.z-e(A,B))return[row[i],row[i+1]];}
  return null;}

// 各情境站位（d＝離網距離、z＝左右）：r 發球前、a 等托球（助跑起點）、c 自己隊進攻時掩護、g 防守
//   前排照角色換到專門的位置（主攻左、中柱中、對角右）；後排主攻、對角準備後排攻擊（三公尺線後起跳），後排中柱留在後面防守
const A6={oh:{d:3.8,z:-3.3},mb:{d:3.2,z:.2},op:{d:3.8,z:3.3},set:{d:.9,z:.9}};
const A6B={oh:{d:6.8,z:-.8},op:{d:6.8,z:2.6},mb:{d:6.8,z:0},set:{d:.9,z:.9}};
const C6={oh:{d:4.8,z:-2.2},mb:{d:3.2,z:0},op:{d:4.8,z:2.2},set:{d:2.4,z:1}};
export function spot6(p,k){const b=backRow(p),col=COLZ[p.pos]||0;
  if(k==='r')return{d:p.fd??5,z:p.fz??0};
  if(k==='a')return(b?A6B:A6)[p.role];
  if(k==='c')return p.role==='set'?C6.set:b?{d:6.4,z:col*.85}:C6[p.role];
  return b?{d:7.2,z:col*.9}:{d:3,z:col*.8};}

// 攻手起跳的位置在前區（離網 3 公尺內）：後排球員在這裡把高於網頂的球打過去＝後排攻擊犯規
export const frontZoneTakeoff=p=>Math.abs(p.jx??p.x)<3;
