// 團隊技能（隊長技能）——暫時版，使用者確認後再擴充
//   全員進攻：一傳到位時，前排所有攻手一起助跑、在舉球前後同時起跳，舉球員出手那一刻才挑「面前攔網最少」的人送過去
//   2026-11-28 使用者：可以多個團隊技能，例如每個人都起跳多點進攻的跑法，放在隊長技能之類的；只有打電腦會出現，玩家對玩家不會
//   目前只有電腦對手會用：自由比賽困難（每 7 分可以用一次）、地獄（每 4 分）；全國大賽技能等級 8 以上的學校（每 5 分）。連線不會出現
import { SCHOOLS } from '../../data/tournament.js';
import { MATCH } from '../modes/config.js';
import { backRow } from '../rules/rotation.js';
import { WORLD, team } from '../world.js';
// 這一隊幾分可以用一次（0＝不會用）
export function syncEvery(t){if(MATCH.mode==='net'||MATCH.mode==='train'||t===WORLD.ME)return 0;
  if(MATCH.mode==='tour')return((SCHOOLS[MATCH.school]||{}).lv||0)>=8?5:0;const d=MATCH.diff[t];return d==='god'?3:d==='hell'?4:d==='hard'?7:0;}
const total=()=>WORLD.score[0]+WORLD.score[1];
// 這一球能不能發動：冷卻到了、一傳到位（評分 A）、正職舉球員（電腦）上手舉、至少有兩位別的前排攻手可以跑
export function syncReady(t,q,st,passer){const n=syncEvery(t);if(!n||q<=.72||st.human||st.role!=='set'||WORLD.ball.bumpSet)return false;
  const at=WORLD.syncAt||(WORLD.syncAt=[-99,-99]);if(total()<at[t])at[t]=-99; /* 新的一場／新的一局比分歸零 */if(total()-at[t]<n)return false;
  return syncers(t).filter(p=>p!==passer).length>=2;}
export const syncUse=t=>{WORLD.syncAt[t]=total();};
export const syncers=t=>team(t).filter(p=>p.role!=='set'&&!p.human&&p.stun<=0&&!backRow(p));
export const syncSetOn=t=>{const S=WORLD.ball&&WORLD.ball.sync;return!!(S&&S.t===t);}; // 舉球那一刻（碰球次數已經加上去了）
export const syncOn=t=>{const b=WORLD.ball,S=b&&b.sync;return!!(S&&S.t===t&&b.lastTeam===t&&b.touches===1);};
export const SYNC_LATE=.12; // 全員進攻的邊線攻手比中間手晚幾秒起跳（量過 .12／.2／.28，得分率 38%／34%／40%，差不多）
