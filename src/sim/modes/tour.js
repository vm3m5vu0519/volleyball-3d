// 全國大賽：照學校資料（data/tournament.js）建立對手——特殊敵人（王牌）套外型、名字、特質；多局制
import { CHAR_SKIN } from '../../data/skins.js';
import { SCHOOLS } from '../../data/tournament.js';
import { TRAITS, TRAIT_CAP } from '../../data/traits.js';
import { jumpHeight } from '../../model/mechanics.js';
import { findChar } from '../../model/profile.js';
import { MATCH } from './config.js';
import { WORLD, team } from '../world.js';
import { say } from '../feedback.js';
export const school=()=>MATCH.mode==='tour'?SCHOOLS[MATCH.school]||null:null;
// 一位球員套上特質（能力加成，最多 TRAIT_CAP）
export function addTraits(p,ids){p.traits=(ids||[]).filter(id=>TRAITS[id]);const st=Object.assign({},p.st);
  for(const id of p.traits)for(const k in TRAITS[id].st)st[k]=Math.min(TRAIT_CAP,(st[k]||5)+TRAITS[id].st[k]);p.st=st;p.jumpH=jumpHeight(st);}
// 對手隊：每位特殊敵人換到同位置的第一個空位（6 人制有兩個同位置時用第一個）
export function applySchool(){const S=school();if(!S)return;const opp=team(1-WORLD.ME),used=new Set();
  for(const s of S.stars||[]){const p=opp.find(x=>x.role===s.role&&!used.has(x));if(!p)continue;used.add(p);
    p.ch=Object.assign({},findChar(s.look),{name:s.name});p.name=s.name;p.ace=true;p.star={title:s.title||'',quote:s.quote||'',school:S.name};
    addTraits(p,s.traits);}}   // 外觀不指定：跟其他對手一樣每場隨機（view/character/skins.js 看 WORLD.look）
// 多局制：這一局打完，比賽結束了嗎？還沒 → 換下一局（比分歸零，輸的那隊發球）
export function setOver(){const n=MATCH.sets||1;if(n<=1)return true;const w=WORLD.score[0]>WORLD.score[1]?0:1;
  WORLD.sets=WORLD.sets||[0,0];WORLD.sets[w]++;if(WORLD.sets[w]>=Math.ceil(n/2))return true;
  WORLD.setNo=(WORLD.setNo||1)+1;WORLD.setLog=(WORLD.setLog||[]).concat([WORLD.score.slice()]);WORLD.score=[0,0];WORLD.serveTeam=1-w;return false;}
export const lastSet=()=>(MATCH.sets||1)>1&&(WORLD.setNo||1)>=MATCH.sets;
// 新的一局開始：畫面上報局數
export function setStart(){const s=WORLD.sets||[0,0],L=WORLD.setLog||[],ls=L[L.length-1]||[0,0];
  say(`第 ${WORLD.setNo-1} 局 ${ls[0]}：${ls[1]}　局數 ${s[0]}：${s[1]}・第 ${WORLD.setNo} 局${lastSet()?'（決勝局 15 分）':''}開始`,'#ffd23f',true);}
