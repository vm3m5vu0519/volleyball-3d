// 動作清單：每個動作有哪些版本、哪些版本比賽可以選用
//   不能選用的：跳發兩種跟著發球種類走；「低球」是球很低時自動用；攔網看球在哪一邊；飛撲在比賽裡是另外排的時間；托球「女 1」那段人自己跳起來 20 公分，站著托球會浮空
import { BODY_CLIPS } from '../../data/bodyClips.js';
import { BM_PICK, bmClip, bodyDur } from '../../view/character/bodyMotion.js';
import { MOCAP } from '../../view/character/mocap.js';
import { LB } from './state.js';

// id：動作；v：[片段, 名稱]；my：影片擷取存在哪一格（MOCAP）；key：自己操控的按鍵
//   展示：展示台用的站姿和小動作（view/showcase.js），比賽不用；每個人不一樣，長度跟著場上的角色
export const LB_MOVES=[
  {id:'stand',n:'站立',v:[['stand','']]},{id:'walk',n:'走路',v:[['walk','']]},{id:'run',n:'跑步',v:[['run','']]},
  {id:'jump',n:'跳躍',my:'jump',v:[['jump','原版']]},
  {id:'serve',n:'發球',my:'serve',v:[['serve','站發 1'],['serve1','站發 2'],['spikeJ','大力跳發'],['spikeF','跳飄']]},
  {id:'spike',n:'扣球',my:'spike',v:[['spike','強攻'],['spike1','沙灘'],['spike2','後排']]},
  {id:'bump',n:'接球',my:'bump',v:[['bump','男 1'],['bump1','女 1'],['bumpLow','低球']]},
  {id:'set',n:'托球',my:'set',v:[['set','男 1'],['set1','男 2'],['set2','女 2'],['set3','女 1']]},
  {id:'block',n:'攔網',my:'block',v:[['block','中間'],['blockL','偏左'],['blockR','偏右']]},
  {id:'dive',n:'飛撲',my:'dive',v:[['dive','雙手魚躍'],['dive1','魚躍滾翻'],['dive2','單手貼地']]},
  {id:'cheer',n:'歡呼',v:[['cheer','']]},
  {id:'stage',n:'展示',v:[['showL','整套'],['showI','主待機'],['show0','小動作 1'],['show1','小動作 2'],['showP','選中反應']]}];
export const lbShowKey=k=>/^show/.test(k)?k==='showL'?'live':k==='showI'?'idle':k==='showP'?'pick':'act'+k.slice(4):'';
const lbShowClip=k=>{const s=lbShowKey(k),A=LB.act,g=s&&A&&A.ok&&A.segs().find(x=>x[0]===(s==='live'?'idle':s));return{show:s,fps:60,loop:!g||g[2]?1:0,n:Math.round((g?g[1]:10)*60)+(g&&!g[2]?1:0)};};
export const LB_TRY='__try';   // 影片抽屜裡還沒存的那一段
let lbTry=null;export const lbTrySet=(c,slot)=>{lbTry=c?{c,slot}:null;};
export const lbTryNow=()=>lbTry;
export const lbMove=id=>LB_MOVES.find(m=>m.id===id);
export const lbHasMy=m=>!!(m.my&&MOCAP[m.my]&&MOCAP[m.my].body);
export const lbForms=m=>lbHasMy(m)?[...m.v,[m.my+'My','我的影片']]:m.v;
export const lbClip=k=>k===LB_TRY?lbTry&&lbTry.c.body:lbShowKey(k)?lbShowClip(k):bmClip(k);
export const lbLen=k=>{const c=lbClip(k);return c.loop?c.n/c.fps:bodyDur(c);};
// 這個版本比賽能不能選用（回傳動作種類，不能就是空的）
// 發球不給選：手拿球的位置會差十幾公分，拋球就跟著變，等於動到手感
export const lbPickOf=(m,k)=>m.my&&m.my!=='serve'&&BM_PICK[m.my]&&(k===m.my+'My'||BM_PICK[m.my].includes(k)&&(m.my!=='jump'||lbHasMy(m)))?m.my:'';
export const lbHitAt=k=>{const c=lbClip(k);return c&&!c.loop&&c.key!==undefined?c.key:null;};
// 擊球特效多大（0＝沒有）
const lbPow={spike:1,spike1:.85,spike2:1,block:.75,blockL:.75,blockR:.75,serve:.55,serve1:.5,spikeJ:.8,spikeF:.75,bump:.28,bump1:.28,bumpLow:.32,dive:.5,dive1:.5,dive2:.45};
export const lbPower=k=>lbPow[k]||0;
// 需要把鏡頭拉遠一點的動作（人或球會到高處）
export const lbHigh=k=>/^(spike|serve)/.test(k)?1.2:/^(block|cheer|jump)/.test(k)?1:/^show/.test(k)?LB.act&&LB.act.ball.on&&LB.act.ball.p.y>1.3?.9:.25:/^set/.test(k)?.8:/^bump/.test(k)?.45:0;
export const lbIsLoop=k=>lbShowKey(k)?!!lbShowClip(k).loop:!!(BODY_CLIPS[k]&&BODY_CLIPS[k].loop);
