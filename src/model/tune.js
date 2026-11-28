// 調整面板的數值（F2 開啟，ui/tunePanel.js）：AI 行為風格、每個角色的擊球點（擊球點只影響畫面，不影響比賽判定）
// 預設值下所有倍率剛好是 1、位移剛好是 0，遊戲行為和沒有這個模組時完全一樣。
import { load, store } from '../core/storage.js';

// AI 細項：0＝消極、.5＝原本的行為、1＝積極
export const AI_ITEMS=[['blk','攔網起跳','少跳','每球都跳'],['atk','進攻方式','吊球、輕打','重扣、打手'],['srv','發球','穩穩發進','大力跳發']];
// 擊球點：每個角色、每種動作各一組（上、前、側，單位公尺）
export const HIT_ACTS=[['spike','扣球／跳發'],['bump','墊球'],['over','托球']];
const mkAI=()=>{const o={all:.5};for(const [k] of AI_ITEMS)o[k]=.5;return o;};

// 玩法數值（2026-11-28 使用者：要一個調整器，調球員移動速度、被假動作騙起攔網的機率之類的）
//   [代號, 名稱, 最小, 最大, 一格, 預設, 說明]；都是倍率，全部球員（玩家和電腦）一起套用；連線時用房主的數值
//   移動速度預設 0.93：使用者覺得原本（1.0）有點太快
export const GAME_ITEMS=[['move','球員移動速度',.6,1.2,.01,.93,'所有球員跑多快（100%＝2026-11-28 以前的速度）'],
  ['serve','發球影響力',.5,2.5,.05,1.4,'發球發得好（時機準、跳發、跳飄），對方一傳變差的程度（100%＝2026-11-28 以前）'],
  ['fake','被假動作騙起攔網',0,2.5,.05,1,'快攻手提早起跳時，電腦攔網手跟著跳的機率'],
  ['react','電腦反應時間',0,3,.05,1,'對方扣球出手、球碰到攔網之後，電腦要多久才起步'],
  ['dive','電腦飛撲距離',.5,1.5,.05,1,'電腦離落點多遠還願意飛撲救球']];
const mkG=()=>{const o={};for(const [k,,,,,d] of GAME_ITEMS)o[k]=d;return o;};
// ai[t]＝第 t 隊的 AI（面板依玩家在哪一隊顯示成「我方隊友」「對手」）；speed＝比賽速度倍率（慢動作檢查用，不存檔）
export const TUNE={ai:[mkAI(),mkAI()],g:mkG(),hit:{},speed:1,mark:null,open:false};
export const tg=k=>TUNE.g[k];

export function tuneLoad(){const d=load('v3d-tune',null);if(!d)return;
  if(Array.isArray(d.ai))d.ai.forEach((a,i)=>{if(TUNE.ai[i]&&a)for(const k in TUNE.ai[i])if(typeof a[k]==='number')TUNE.ai[i][k]=a[k];});
  if(d.g&&typeof d.g==='object')for(const [k,,lo,hi] of GAME_ITEMS)if(typeof d.g[k]==='number')TUNE.g[k]=Math.min(hi,Math.max(lo,d.g[k]));
  if(d.hit&&typeof d.hit==='object')TUNE.hit=d.hit;}
export function tuneSave(){store('v3d-tune',{ai:TUNE.ai,g:TUNE.g,hit:TUNE.hit});}
export function tuneReset(){TUNE.ai=[mkAI(),mkAI()];TUNE.g=mkG();TUNE.hit={};TUNE.speed=1;tuneSave();}

// 風格值 → 倍率：0 → lo、.5 → 剛好 1、1 → hi
export const aiMul=(p,k,lo,hi)=>{const v=TUNE.ai[p.team?1:0][k];return v===.5||v===undefined?1:v<.5?lo+(1-lo)*v*2:1+(hi-1)*(v-.5)*2;};

const ZERO=[0,0,0];
export const hitOff=(name,act)=>{const c=TUNE.hit[name];return c&&c[act]||ZERO;};
export function setHitOff(name,act,i,v){const c=TUNE.hit[name]||(TUNE.hit[name]={}),a=c[act]||(c[act]=[0,0,0]);a[i]=v;}
