// 劇情的選角（2026-12-26，暫時版）：大賽劇情裡的隊友＝真的會上場的那三位（model/lineup.js 的 teamChars），主角長得像誰，誰就不會以夥伴身分出現。
//   劇本（data/story.js）照預設陣容寫：茜＝帶頭的、澪＝動腦的、嵐＝網前的。三位都是本人就照劇本播；玩家換了隊友，就用每個人自己的台詞（data/storyVoice.js）重新組一段，不會拿別人的台詞換名字。
//   播的時候多給幾個旗標，劇本的 [旗標] 可以用：
//     cA／cB／cC　那個位子是不是劇本寫的本人（茜／澪／嵐）——只有本人才會講的話用 [cC]，換人時改播 [!cC]
//     j_代號　　　這位可以在這時候加入（不是主角、也還沒在場上）；g1／g2＝岳在河堤（晴不能加入時補位）或鐵壁加入
//     h_代號　　　這位可以在日常段落露臉（不是主角、也沒有佔用上面三個位子）
import { LOBBY_ART, artById, artOfChar } from '../data/lobbyArt.js';
import { ROLES } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { STORY_JOIN } from '../data/story.js';
import { STORY_VOICE, VOICE_KEY } from '../data/storyVoice.js';
import { prep, teamChars } from './lineup.js';
import { profCur } from './profile.js';
import { storySteps } from './story.js';

const SC_SLOT=['akane','mio','ran'], SC_BOY=['gaku','jin','saku'];
// 單一個字的名字會跟一般的詞撞到（天空、光是、下雪），這些情況不算提到人
const SC_NM={sora:'(?<![天高時夜太])空(?![間氣中著位的格檔調白])',hikari:'(?<![燈陽月風觀眼發曝目閃])光(?![亮線是著圈聽])',yuki:'(?<!下)雪(?![糕花白])',jin:'迅(?!速)'};
const scSrc=id=>SC_NM[id]||(artById(id)||{name:'\u0000'}).name, SC_RX={};
export const storyNames=(t,id)=>!!t&&(SC_RX[id]=SC_RX[id]||new RegExp(scSrc(id))).test(t);
export function storyRename(t,from,to){if(!storyNames(t,from))return t;const a=artById(to);t=t.replace(new RegExp(scSrc(from),'g'),a?a.name:to);return SC_BOY.includes(to)?t.replace(/她/g,'他').replace(/妳/g,'你'):t;}
export const storyMe=()=>{const pf=profCur(),a=pf&&artOfChar(pf.look);return a?a.id:'haru';};
// 場上的隊友（立繪代號），不含主角自己和長得一樣的
export function storyField(){if(!prep)return SC_SLOT.slice();const T=teamChars(),me=storyMe();return ROLES.filter(r=>r!==prep.role).map(r=>(artOfChar(T[r])||{}).id).filter((x,i,L)=>x&&x!==me&&L.indexOf(x)===i);}
export function storyCast(){const me=storyMe(),F=storyField(),map={},left=F.filter(x=>!SC_SLOT.includes(x)),spare=LOBBY_ART.map(a=>a.id).filter(x=>x!==me&&!F.includes(x)&&!SC_SLOT.includes(x));
  for(const s of SC_SLOT)map[s]=F.includes(s)?s:left.shift()||spare.shift();
  const on=Object.values(map),free=id=>id!==me&&!on.includes(id),x={cA:map.akane==='akane',cB:map.mio==='mio',cC:map.ran==='ran'};
  for(const a of LOBBY_ART)x['j_'+a.id]=x['h_'+a.id]=free(a.id);x.g1=!x.j_haru&&x.j_gaku;x.g2=x.j_haru&&x.j_gaku;return {me,map,on,x};}
export const storyIsTour=id=>id==='prologue'||id==='ending'||/^inter\./.test(id)||!!SCHOOLS[String(id).split('.')[0]];
// 換人：說話的人、指令裡的代號、台詞裡的名字
const scSwap=(steps,map,me)=>steps.map(s=>{const o={...s};if(o.who&&map[o.who])o.who=map[o.who];const tx=t=>Object.keys(map).reduce((r,k)=>map[k]===k?r:storyRename(r,k,map[k]),t);if(o.text)o.text=tx(o.text);if(o.opts)o.opts=o.opts.map(p=>({...p,text:tx(p.text)}));
  if(o.a&&o.t!=='title')o.a=o.a.map(v=>map[v]||v).filter((v,i,L)=>o.t!=='chibi'||v!==me&&L.indexOf(v)===i);return o;});
// 一段大賽劇情實際要播的內容；這段的主要人物不能出現（主角就長那樣、或已經在場上）時回傳 null＝不播
export function storyTour(id){const C=storyCast(),c0=C.x.cA&&C.x.cB&&C.x.cC;if(id==='inter.2'&&!(c0&&C.x.j_jin)||id==='inter.3'&&!(c0&&C.x.j_yuki&&C.x.j_nagi))return null;
  return {steps:c0?scSwap(storySteps(id),C.map,C.me):storyAlt(id,C),extra:C.x};}
// 換了隊友的版本：標題、場景、對手的話、新人登場照劇本，隊友的話換成各人自己的講法
const SC_ASK=['hedi','bailu','tiebi','leiting','wangzhe'], SC_CAP={haru:2,yuki:3};   // 這幾場的選項不看前後文也懂，留著；新人登場只取前幾句（後面是在回答隊友的話）
// 每一所學校輪流換人開口，十場才不會都是同一位講同一句
function storyAlt(id,C){const S=storySteps(id),[sc,kind]=id.split('.'),rot=kind&&SCHOOLS[sc]?Object.keys(SCHOOLS).indexOf(sc)%3:0,[a,b,c]=[...C.on.slice(rot),...C.on.slice(0,rot)],v=(w,k)=>({t:'say',who:w,text:STORY_VOICE[w][VOICE_KEY.indexOf(k)]}),me=t=>({t:'say',who:'me',text:t}),cm=(t,...x)=>({t,a:x}),mates=LOBBY_ART.map(x=>x.id),O=[];
  const title=S.find(x=>x.t==='title'),bgs=S.filter(x=>x.t==='bg'),ask=S.find(x=>x.t==='choice'),rv=S.filter(x=>x.t==='say'&&!x.if&&x.who!=='me'&&x.who!=='n'&&!mates.includes(x.who));
  if(title)O.push(title);if(bgs.length)O.push(bgs[bgs.length-1]);
  if(id==='prologue')O.push(cm('prop','poster'),me('（「排球社招生中」。紙都黃了。）'),cm('se','door'),cm('fx','shake'),cm('prop'),v(a,'catch'),v(b,'club'),v(a,'ask'),ask,v(a,'ok'),v(c,'hello'),v(b,'goal'),me('（……不知道為什麼，我把名字寫上去了。）'));
  else if(id==='inter.1')O.push(cm('se','cheer'),v(a,'fest'),v(b,'fest'),v(c,'fest'),cm('emo','me','heart'),me('（地區優勝的晚上。我應該會記很久。）'));
  else if(id==='ending')O.push(cm('prop','flag'),me('（牆上多了一面錦旗。舊球網也還掛著。）'),v(a,'end'),v(b,'end'),cm('prop'),v(c,'end'),cm('chibi',...[...C.on,...mates.filter(x=>C.x['h_'+x])]),me('（明年的新生，換我去門口抓人。）'),ask,v(a,'ok'),cm('fx','flash'),{t:'say',who:'n',text:'全國冠軍　排球社'});
  else if(kind==='pre'){const q=SC_ASK.includes(sc)&&ask;O.push(v(b,'pre'),v(c,'tip'),...rv.slice(0,-1));if(q){if(sc==='wangzhe')O.push(me('（最後一場。現在的我，在想什麼？）'));O.push(ask,v(a,'ok'));}O.push(...rv.slice(-1),cm('fx','shake'),v(q?b:a,'go'));}
  else if(kind==='lose')O.push(v(a,'lose'),...rv,v(b,'tip'),v(c,'again'));
  else if(sc==='wangzhe')O.push(cm('fx','flash'),cm('se','cheer'),v(a,'champ'),v(b,'champ'),v(c,'champ'),...rv,me('（白鳥站起來鼓掌。她的筆記本沒有打開。）'));
  else{O.push(cm('se','cheer'),v(a,'win'),v(b,'win2'),...rv);const J=storyJoins(id)[0],fl=J&&(J==='gaku'?(sc==='hedi'?'g1':'g2'):'j_'+J);let n=J==='gaku'&&sc==='hedi'?1:SC_CAP[J]||9;
    if(J){for(const x of S){if(x.if!==fl)continue;const w=x.t==='say'?x.who:['show','act','emo','cam','hide'].includes(x.t)?x.a[x.t==='cam'?1:0]:'me';if(SC_SLOT.includes(w))continue;if(x.t==='say'&&w===J&&!n--)break;O.push(x);}O.push(cm('prop'),v(a,'join'));}}
  return O.filter(Boolean);}
export function storyJoins(id){if(!storyIsTour(id))return STORY_JOIN[id]||[];const C=storyCast();if(id==='prologue')return C.on;const L=(STORY_JOIN[id]||[]).filter(w=>C.x['j_'+w]);return id==='hedi.win'&&C.x.g1?['gaku']:id==='tiebi.win'&&!C.x.g2?[]:L;}
// 生涯：主角長得像某位隊友、而這一段有那一位的戲時，換成另外兩位用自己的講法演一段短的（不把別人的台詞換名字）。沒有那一位就回傳 undefined＝照原本的播
const SC_CAR={'career.start':['join','goal','（十二週，三場比賽。中間要做什麼，自己決定。）'],'career.y2':['again','goal','（球場的味道跟去年一樣。人不一樣了。）'],'career.y3':['go','goal','（最後一年。球網上那幾針歪歪的線還在。）'],
  'career.join2':['join','hello','（名單上，多了兩個名字。）'],'career.join3':['join','hello','（名單上，又多了兩個名字。）'],'career.end.S':['champ','end','（那天我們打到警衛伯伯來趕人。他也打了兩球。）'],'career.end.A':['win2','end','（置物櫃的門，到最後還是會自己打開。）'],
  'career.end.B':['win','end','（沒拿到想要的那個。可是，追過的球大家都有看到。）'],'career.end.mid':['fest','again','（要搬到海邊去了。我的背號，他們說會先空著。）'],'career.end.C':['lose','again','（比賽結束得比想的早。更衣室很安靜。）']};
export function storySwapMe(id,skip){if(!skip)return undefined;const S=storySteps(id),hit=S.some(s=>s.who===skip||(s.t!=='chibi'&&s.t!=='title'&&(s.a||[]).includes(skip))||storyNames(s.text,skip)||(s.opts||[]).some(o=>storyNames(o.text,skip))),K=SC_CAR[id];
  if(!hit||!K)return S.some(s=>s.t==='chibi'&&s.a.includes(skip))?scSwap(S,{},skip):undefined;
  const L=['akane','mio','ran','jin','sora','momo'].filter(m=>m!==skip),v=(w,k)=>({t:'say',who:w,text:STORY_VOICE[w][VOICE_KEY.indexOf(k)]});
  return [S.find(s=>s.t==='title'),S.find(s=>s.t==='bg'),{t:'say',who:'me',text:K[2]},v(L[0],K[0]),v(L[1],K[1])].filter(Boolean);}
