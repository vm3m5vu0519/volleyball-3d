// 生涯模式存檔（存在瀏覽器 v3d-career；3 個存檔欄位，每個人用自己的欄位）
// 一個存檔：名字、第幾季、在哪一級聯賽、這一季每一場的結果、其他球隊的勝場、累計數據、歷史紀錄
import { load, store } from '../core/storage.js';
import { CAREER_NEED, LEAGUES } from '../data/career.js';

export const CAREER={slots:[null,null,null],cur:-1};
export function careerLoad(){const d=load('v3d-career',null);if(d&&Array.isArray(d.slots))for(let i=0;i<3;i++)CAREER.slots[i]=d.slots[i]||null;CAREER.cur=d&&d.cur>=0&&CAREER.slots[d.cur]?d.cur:-1;}
export function careerSave(){store('v3d-career',{slots:CAREER.slots,cur:CAREER.cur});}
const season=()=>({games:[],others:[0,0,0,0,0]});
export function careerNew(i,name){CAREER.slots[i]={name:String(name||'').trim().slice(0,12)||'無名球員',made:Date.now(),league:0,season:1,w:0,l:0,titles:0,tot:{},hist:[],...season()};CAREER.cur=i;careerSave();return CAREER.slots[i];}
export function careerDel(i){CAREER.slots[i]=null;if(CAREER.cur===i)CAREER.cur=-1;careerSave();}
export const careerCur=()=>CAREER.cur>=0?CAREER.slots[CAREER.cur]:null;
export const careerLeague=c=>LEAGUES[Math.min(c.league,LEAGUES.length-1)];
// 下一場的對手（這一季打完回傳 null）
export function careerNext(c){const L=careerLeague(c),i=c.games.length;return i<L.teams.length?Object.assign({i,win:L.win},L.teams[i]):null;}
// 積分榜：自己＋5 支球隊，依勝場排序
export function careerTable(c){const L=careerLeague(c),n=c.games.length,me={n:c.name,me:true,w:c.games.filter(g=>g.win).length,l:c.games.filter(g=>!g.win).length};
  const rows=L.teams.map((t,i)=>{const w=(c.others[i]||0)+(i<n&&!c.games[i].win?1:0);return{n:t.n,w,l:Math.max(0,n-w)};});
  return [me,...rows].sort((a,b)=>b.w-a.w||(b.me?1:0)-(a.me?1:0));}
// 記錄一場比賽結果。ms＝玩家這一場的數據（扣球得分、攔網、發球得分、防守、助攻）
// 回傳 {end:這一季結束, up:升級, champ:奪冠, wins}
export function careerRecord(c,win,score,ms){const L=careerLeague(c),i=c.games.length;if(i>=L.teams.length)return{};
  c.games.push({win:!!win,score});if(win)c.w++;else c.l++;
  for(const k of ['kill','blk','ace','dig','ast'])c.tot[k]=(c.tot[k]||0)+((ms&&ms[k])||0);c.tot.games=(c.tot.games||0)+1;
  // 其他球隊這一輪互打：越後面的球隊越強，勝率越高
  L.teams.forEach((t,j)=>{if(j!==i&&Math.random()<.3+j*.1)c.others[j]=(c.others[j]||0)+1;});
  const out={wins:c.games.filter(g=>g.win).length};
  if(c.games.length>=L.teams.length){out.end=true;const ok=out.wins>=CAREER_NEED,top=c.league>=LEAGUES.length-1;out.champ=ok&&top;out.up=ok&&!top;
    c.hist.push({season:c.season,league:c.league,w:out.wins,l:L.teams.length-out.wins,champ:out.champ});if(out.champ)c.titles++;if(out.up)c.league++;
    c.season++;Object.assign(c,season());}
  careerSave();return out;}
