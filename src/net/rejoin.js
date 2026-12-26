// 斷線、離開畫面的處理（2026-12-26）
//   成員斷線：自動重連最多 RE_MS，用加入房間時伺服器發給自己的隨機碼（NET.tok）認人，回到原本的編號和位子（net/server.js rejoin）。
//   房主這邊：這段時間那位球員由電腦代打（netAway），回來就交還。位子（座位表的 owner）一直留著，時間到伺服器才說他真的走了。
//   切到別的分頁：成員一切走就告訴房主（away），房主等 AWAY_WAIT 後讓電腦代打；房主自己切走見 app/loop.js（背景計時繼續跑模擬）。
import { NET, netMsg, netReset, rcNew } from './session.js';
import { netSend, rtcDrop } from './transport.js';
import { say } from '../sim/feedback.js';
import { WORLD, inMatch } from '../sim/world.js';
import { netNote } from '../ui/netNote.js';
import { netStatus, renderNet } from '../ui/lobby.js';
import { show, toMenu } from '../ui/screens.js';
import { $ } from '../core/dom.js';

const RE_MS=60000,RE_TRY=5000,AWAY_WAIT=1200;
// 房主：這位玩家暫時不在，由電腦代打／回來了，交還。只換「誰在操作」，能力、位置、比分都不動
export function netAway(p,v,why){if(!p||!!p.away===!!v)return;p.away=!!v;p.human=!v;p.swingReq=null;p.srvReq=null;p.airReq=null;p.charging=false;p.ready=false;p.diveQ=null;p.autoSrv=0;p.plan=null;p.callOn=false;p.tx=p.x;p.tz=p.z;
  if(v&&WORLD.state==='serve'&&WORLD.server===p&&WORLD.ball&&WORLD.ball.toss)p.tk=WORLD.ball.tossKind;   // 球已經拋出去：電腦照同一種發球接著打
  if(why&&inMatch())say(`${p.pname||'玩家'}${why}`,'#c9f0ff');}
// 房主：成員說他切走了／回來了（切一下馬上回來不換手）
export function netAwayMsg(id,v){if(v)NET.hid.add(id);else NET.hid.delete(id);if(!NET.started)return;const p=WORLD.players.find(q=>q.owner===id);if(!p)return;if(p.rc)p.rc.held.clear();if(v){if(!p.awayAt)p.awayAt=performance.now();}else{p.awayAt=0;if(p.rc)netAway(p,false,'回來了');}}
export function netAwayTick(){const now=performance.now();for(const p of WORLD.players)if(p.awayAt&&!p.away&&now-p.awayAt>AWAY_WAIT)netAway(p,true,'暫時離開，電腦先代打');}
// 房主：成員斷線，位子留著
export function netHold(id){NET.hid.delete(id);const p=WORLD.players.find(q=>q.owner===id);NET.gone.add(id);rtcDrop(id);if(!p)return;p.rc=null;p.awayAt=0;if(p.away)p.away=false;netAway(p,true,'斷線了，電腦先代打');}
// 房主：斷線的人回來了。先把整場的設定寄給他（他那邊如果已經是別場就重新建立），再送一次完整快照
export function netBack(id){NET.gone.delete(id);
  if(!NET.started){netSend({t:'lobbyback',to:id});return;}
  const p=WORLD.players.find(q=>q.owner===id);NET.last={};netSend({t:'start',to:id,back:1,mid:NET.mid,slots:NET.slots,win:NET.win,diff:NET.diff,team:NET.team,serve:NET.startAs.serve,rot:NET.startAs.rot,frozen:!!NET.frozen,by:NET.frozenBy||''});
  if(p){p.rc=rcNew(p.team);p.awayAt=0;netAway(p,false,'回來了');}}

// ── 成員端 ──
const R={boot:false,on:false,t0:0,n:0,ws:null,tm:0};
export const netRetrying=()=>R.on;
export const netRetryLeft=()=>Math.max(0,Math.ceil((RE_MS-(performance.now()-R.t0))/1000));
export function netRetryStop(){R.on=false;clearTimeout(R.tm);if(R.ws){const w=R.ws;R.ws=null;w.onopen=w.onclose=w.onerror=w.onmessage=null;if(NET.ws!==w)try{w.close();}catch(e){}}netNote('');}
function netGiveUp(msg){netEnd('回不到剛才的比賽',msg+'。');}
// 連線結束（房主離開、斷線、接不回來）：比賽中就開一頁說清楚發生什麼事、比分停在哪，下面有回大廳的按鈕；還沒開賽只要回連線頁說一聲
export function netEnd(title,msg){const was=NET.started||R.boot,sc=inMatch()||WORLD.state==='over'?WORLD.score.slice():null,over=WORLD.state==='over';R.boot=false;NET.menu=false;netReset();netStatus(msg,true);renderNet();
  if(!was){toMenu('vNet');return;}
  WORLD.state='menu';WORLD.human=null;$('neT').textContent=title;$('neN').textContent=msg;$('neS').textContent=sc?sc.join(' - '):'';$('neS').hidden=!sc;$('neK').hidden=!sc;$('neK').textContent=over?'最後比分':'停在這個比分，不算輸贏';show('vNetEnd');}
// ── 重新整理網頁也能回到座位 ──
// 開賽時把回座碼記在這個分頁的 sessionStorage（關掉分頁就沒了，別的分頁看不到），離開或房間結束就清掉。
//   只有「重新整理、上一頁／下一頁」才自動回去；複製分頁會連 sessionStorage 一起複製，那種情況不搶位子
const SEAT_K='vb-seat';
const seatRead=()=>{try{return JSON.parse(sessionStorage.getItem(SEAT_K)||'null');}catch(e){return null;}},seatWrite=o=>{try{if(o)sessionStorage.setItem(SEAT_K,JSON.stringify(o));else sessionStorage.removeItem(SEAT_K);}catch(e){}};
export function seatKeep(){if(NET.client&&NET.tok){const o=seatRead();seatWrite({url:NET.url,code:NET.code,tok:NET.tok,name:NET.name,mid:NET.mid,done:!!(o&&o.tok===NET.tok&&o.mid===NET.mid&&o.done)});}}
export function seatForget(){seatWrite(null);}
// 這一場的熟練度已經記過：結算後重新整理，不能再記一次
export function seatOver(){const o=seatRead();if(o&&NET.client&&o.tok===NET.tok){o.done=true;seatWrite(o);}}
export const seatDone=()=>{const o=seatRead();return !!(o&&o.done);};
function seatBoot(){const o=seatRead();if(!o||!o.tok||!o.url)return;let k='';try{k=performance.getEntriesByType('navigation')[0].type;}catch(e){}
  if(k!=='reload'&&k!=='back_forward'){seatForget();return;}
  NET.url=o.url;NET.code=o.code;NET.tok=o.tok;NET.name=o.name||'玩家';R.boot=true;R.on=true;R.t0=performance.now();R.n=0;netNote('正在回到剛才的比賽…');reTry();}
export function netRetry(){if(R.on)return;R.on=true;R.t0=performance.now();R.n=0;rtcDrop();NET.ws=null;netNote('連線中斷，重新連線中…');reTry();}
// 重新整理後正在找回座位時，玩家已經自己去開別的東西了：不要把他拉走
const bootOff=()=>{if(!R.boot||!(inMatch()||$('vMenu').hidden))return false;R.boot=false;netRetryStop();seatForget();return true;};
function reTry(){if(!R.on||bootOff())return;clearTimeout(R.tm);if(performance.now()-R.t0>(R.boot?20000:RE_MS)){netGiveUp('連線中斷，重新連線失敗');return;}
  let ws;const next=()=>{if(!R.on||R.ws!==ws)return;R.ws=null;ws.onopen=ws.onclose=ws.onerror=ws.onmessage=null;try{ws.close();}catch(e){}clearTimeout(R.tm);R.tm=setTimeout(reTry,Math.min(3000,400*2**R.n++));};
  try{ws=R.ws=new WebSocket(NET.url);}catch(e){R.tm=setTimeout(reTry,2000);return;}
  R.tm=setTimeout(next,RE_TRY);ws.onerror=ws.onclose=next;ws.onopen=()=>ws.send(JSON.stringify({t:'rejoin',code:NET.code,tok:NET.tok}));
  ws.onmessage=e=>{if(!R.on||R.ws!==ws||bootOff())return;let m;try{m=JSON.parse(e.data);}catch(x){return;}
    if(m.t==='err'){netGiveUp(m.msg);return;}
    if(m.t!=='room')return;NET.ws=ws;NET.rxAt=performance.now();R.ws=null;netRetryStop();NET.wire(ws);if(R.boot){R.boot=false;netMsg(m);show('vNet');}else{NET.id=m.id;NET.tok=m.tok||NET.tok;}if(document.hidden)netSend({t:'away',v:true});};}
// 成員端每一格：很久沒收到房主的畫面就說明在等誰
export function netQuiet(){if(R.on){netNote(`連線中斷，重新連線中…（${netRetryLeft()} 秒）`);return true;}
  const q=performance.now()-(NET.rxAt||0);netNote(q>1200&&NET.started&&inMatch()?'等待房主…':'');return q>600;}

export function init_net_rejoin(){
document.addEventListener('visibilitychange',()=>{if(!NET.on||!NET.client)return;
  // 切走後畫面更新會停，按住的鍵不會再送「放開」：先補送一次
  if(document.hidden&&NET.started&&NET.cur){NET.seq=(NET.seq|0)+1;NET.hk='';NET.cur={mx:0,mz:0,rd:false};netSend({t:'in',n:NET.seq,h:[],tr:[],cy:0,cp:.3,cf:[1,0],cg:[0,0,false],sp:[0,0]});}
  netSend({t:'away',v:document.hidden});});
setTimeout(seatBoot,0);   // 等其他部分都準備好
}
