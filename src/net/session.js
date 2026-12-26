// 多人連線：房間、座位、開賽、訊息分派（房主權威）
import { SFX } from '../audio/synth.js';
import { shadowSetup } from '../sim/ai/shadow.js';
import { clamp, rnd } from '../core/math.js';
import { CHARS } from '../data/characters.js';
import { COL, teamNames } from '../data/court.js';
import { initMood } from '../sim/ai/mood.js';
import { featInit } from '../sim/feats/state.js';
import { CAMC } from '../input/camera.js';
import { g3 } from '../input/devices.js';
import { charOf, prep } from '../model/lineup.js';
import { netPush } from './client.js';
import { netAway, netAwayMsg, netBack, netEnd, netHold, netRetryStop, seatDone, seatForget, seatKeep } from './rejoin.js';
import { netSend, rtcDrop, rtcMsg, rtcOffer } from './transport.js';
import { say } from '../sim/feedback.js';
import { MATCH } from '../sim/modes/config.js';
import { pickAces } from '../sim/modes/match.js';
import { applyPf, applyStyles, treeApply } from '../sim/modes/roster.js';
import { netPfOk, profCur, profNet } from '../model/profile.js';
import { mkP } from '../sim/player/factory.js';
import { PRES } from '../sim/pres.js';
import { giveNums, setupServe, teamRoles } from '../sim/rules/rally.js';
import { WORLD, inMatch, sd } from '../sim/world.js';
import { netStatus, renderNet } from '../ui/lobby.js';
import { netPauseSet, netPauseUI } from '../ui/pause.js';
import { show, toMenu } from '../ui/screens.js';
import { rebuildRigs } from '../view/character/rig.js';
import { SKINS } from '../view/character/skins.js';
export let NET;

// 座位：每隊 4 或 6 格（6 人制照輪轉順序：舉球、主攻、中柱、對角、主攻、中柱）；slotIdx 給的是這隊第一個該角色的格子
export const netN=()=>NET.team===6?6:4;
export const slotRoles=()=>teamRoles(netN());
export const slotIdx=(t,r)=>t*netN()+slotRoles().indexOf(r);
export function netReset(){rtcDrop();netRetryStop();seatForget();if(NET.ws){try{netSend({t:'bye'});/* 自己離開：伺服器不用保留位子 */NET.ws.onclose=null;NET.ws.close();}catch(e){}}NET.gone.clear();NET.hid.clear();Object.assign(NET,{tok:'',on:false,host:false,client:false,ws:null,id:0,code:'',slots:[],peers:{},q:[],started:false,trig:new Set(),ev:[],last:{},frozen:false,menu:false});PRES.paused=false;netPauseUI();
  MATCH.mode='free';}
export function netLeave(){const wasMatch=inMatch();netReset();if(wasMatch){WORLD.state='menu';WORLD.human=null;}netStatus('已離開房間');renderNet();show('vNet');}
// 房主：座位表（紅藍各 4 或 6 個位置），owner＝玩家 id，沒人坐就是 AI
// 換人數時：原本坐下的人盡量換到同一隊、同角色的格子
// 伺服器上有額外角色（b-x- 開頭）時，多人連線預設就用它們：照座位順序一個位置放一個，不夠就從頭再排；之後每個座位還是可以自己換
export function netInitSlots(){const old=NET.slots||[],oldN=old.length/2;NET.slots=[];const rs=slotRoles();const X=Object.keys(SKINS).filter(id=>/^b-x-/.test(id));
  for(const t of [0,1])rs.forEach((r,k)=>{const c=CHARS[r][(t*2+k)%CHARS[r].length];NET.slots.push({owner:null,name:'',ch:c.id,skin:X.length?X[(t*rs.length+k)%X.length]:''});});
  const seated=old.map((s,i)=>({s,t:oldN?Math.floor(i/oldN):0,r:teamRoles(oldN)[oldN?i%oldN:0]})).filter(x=>x.s&&x.s.owner);
  if(!seated.length)seated.push({s:{owner:NET.id,name:NET.name,ch:prep.chars[prep.role],pf:profNet(profCur())},t:0,r:prep.role});
  seated.forEach(x=>{if(!x.s.at)x.s.at=NET.seatN=(NET.seatN|0)+1;}); /* 房主一開房就坐下：他是紅隊隊長 */
  for(const x of seated){const k=NET.slots.findIndex((s,i)=>!s.owner&&Math.floor(i/netN())===x.t&&rs[i%netN()]===x.r);if(k>=0)NET.slots[k]={...x.s,skin:x.s.skin||NET.slots[k].skin};}}
// 座位的外觀（s.skin）：只收內建和伺服器上的角色（b- 開頭），大家的電腦才都有；存在自己瀏覽器的上傳模型別人看不到
export const netSkinOk=v=>typeof v==='string'&&/^b-[\w-]{1,60}$/.test(v);
// 隊長：每一隊最早坐下的人（s.at＝坐下的順序；同隊換位置不會變）。這一隊沒人坐的位置（AI 隊友）由隊長決定用哪一種球員、什麼外觀；整隊都沒人就由房主決定。
//   2026-12-01 使用者：「多人遊戲兩邊第一個加入的人可以調整 ai 隊友，看要哪一個哪一種類型的」
export function netCaptain(t){const N=netN();let best=null;NET.slots.forEach((s,i)=>{if(s&&s.owner&&Math.floor(i/N)===t&&(!best||(s.at||0)<(best.at||0)))best=s;});return best?best.owner:null;}
export const netAiCan=(id,i)=>{const s=NET.slots[i];if(!s||s.owner)return false;const c=netCaptain(Math.floor(i/netN()));return c?c===id:NET.host&&id===NET.id;};
// AI 隊友換球員類型（角色模板，data/characters.js：每個位置三種）
export function netAiCh(id,i,ch){if(!NET.host||!netAiCan(id,i))return;const r=slotRoles()[i%netN()];if(!CHARS[r].some(c=>c.id===ch))return;NET.slots[i].ch=ch;netLobby();}
// 換外觀：坐在那個位置的人可以換自己的；沒人坐的位置（AI）由那一隊的隊長換
export function netSkin(id,i,skin){const s=NET.slots[i];if(!s||!NET.host||(s.owner?s.owner!==id:!netAiCan(id,i)))return;s.skin=netSkinOk(skin)?skin:'';netLobby();}
export function netSeat(id,name,i,ch,skin,pf){if(i<0||i>=NET.slots.length)return;const s=NET.slots[i];if(s.owner&&s.owner!==id)return;
  let at=0;NET.slots.forEach((x,k)=>{if(x.owner===id){if(Math.floor(k/netN())===Math.floor(i/netN()))at=x.at||0;x.owner=null;x.name='';x.pf=null;x.at=0;}});s.owner=id;s.at=at||(NET.seatN=(NET.seatN|0)+1);s.name=name;s.pf=netPfOk(pf);if(netSkinOk(skin))s.skin=skin;if(ch&&CHARS[slotRoles()[i%netN()]].some(c=>c.id===ch))s.ch=ch;netLobby();}
export function netLobby(){if(!NET.host)return;netSend({t:'lobby',slots:NET.slots,win:NET.win,diff:NET.diff,team:NET.team,peers:NET.peers});renderNet();}
export function netMsg(m){
  if(m.t==='room'){NET.tok=m.tok||'';NET.on=true;NET.id=m.id;NET.code=m.code;NET.host=m.host;NET.client=!m.host;
    if(NET.host){NET.peers={[m.id]:NET.name};netInitSlots();netLobby();netStatus('房間建立好了，把網址和代碼給朋友');}else netStatus('已加入房間，選一個位置');renderNet();return;}
  if(m.t==='rtc'){rtcMsg(m);return;}
  if(m.t==='err'){netStatus(m.msg,true);if(!NET.on)netReset();return;}
  if(m.t==='closed'){const W={left:['房主離開了','房主離開了房間，這場比賽到這裡結束。'],lost:['房主斷線了','比賽是在房主的電腦上進行的，他斷線之後沒辦法繼續。'],taken:['已經在另一個分頁打開','同一個位子只能在一個分頁玩，這個分頁停下來了。']}[m.why]||['房間關閉了','房主離開或斷線了，這場比賽到這裡結束。'];netEnd(...W);return;}
  if(NET.host){
    if(m.t==='peer+'){NET.peers[m.id]=m.name;if(m.re)netBack(m.id);netLobby();rtcOffer(m.id);return;}
    if(m.t==='peer-'&&m.away&&NET.started){netHold(m.id,m.name);netLobby();return;}   /* 比賽中斷線：位子留著，電腦先代打 */
    if(m.t==='away'){netAwayMsg(m.from,!!m.v);return;}
    if(m.t==='peer-'){rtcDrop(m.id);NET.gone.delete(m.id);NET.hid.delete(m.id);delete NET.peers[m.id];NET.slots.forEach(x=>{if(x.owner===m.id){x.owner=null;x.name='';x.at=0;}});
      for(const p of WORLD.players)if(p.owner===m.id){p.owner=null;p.human=false;p.rc=null;p.pname='';p.away=false;p.awayAt=0;if(WORLD.state!=='menu')say(`${m.name||'有玩家'}離線，由 AI 接手`,'#a9b0cc');}
      netLobby();return;}
    if(m.t==='seat'){netSeat(m.from,NET.peers[m.from]||'玩家',m.i,m.ch,m.skin,m.pf);return;}
    if(m.t==='skin'){netSkin(m.from,m.i,m.skin);return;}
    if(m.t==='ai'){netAiCh(m.from,m.i,m.ch);return;}
    if(m.t==='npause'){netPauseSet(!!m.v,NET.peers[m.from]||'玩家');return;}
    if(m.t==='in'){const p=WORLD.players.find(x=>x.owner===m.from&&x.rc);if(!p)return;const rc=p.rc;if(m.n<rc.n)return; /* 換線時晚到的舊輸入 */rc.held=new Set(m.h||[]);(m.tr||[]).forEach(a=>rc.trig.add(a));
      if(m.n!==undefined){rc.n=m.n;rc.at=performance.now();}rc.cy=+m.cy||0;rc.cp=+m.cp||0;rc.cf=m.cf||[1,0];rc.cg=m.cg||[0,0,false];rc.sp=m.sp||[0,0];return;}
    if(m.t==='pong'){return;}
    return;}
  // 其他玩家
  if(m.t==='npause'){NET.frozen=!!m.v;netPauseUI(m.by);return;}
  if(m.t==='lobby'){NET.slots=m.slots;NET.win=m.win;NET.diff=m.diff;NET.team=m.team||4;NET.peers=m.peers||{};renderNet();return;}
  if(m.t==='start'&&m.back&&NET.started&&m.mid===NET.mid&&WORLD.human){NET.slots=m.slots;NET.frozen=!!m.frozen;NET.rxAt=performance.now();netPauseUI(m.by);return;}   /* 斷線回來，還是同一場：接著看就好 */
  if(m.t==='start'){NET.mid=m.mid;NET.frozen=!!m.frozen;NET.menu=false;netPauseUI();NET.slots=m.slots;NET.win=m.win;NET.diff=m.diff;NET.team=m.team||4;netStartLocal(m.serve,m.rot);seatKeep();if(m.back){WORLD.profDone=seatDone();netPauseUI(m.by);}return;}
  if(m.t==='s'){if(!NET.started)return;/* 還沒收到開賽（重新整理剛回來、已經回房間）：場上不是這一場的人，套下去畫面會出錯停住。開賽之後房主會補一張完整的 */NET.rxAt=performance.now();netPush(m);netSeen(m);return;} /* 不丟快照：內容是差異，丟了會漏掉變化；積太多時成員端一次套用完（client.js） */
  if(m.t==='lobbyback'){seatForget();if(inMatch()||WORLD.state==='over'){WORLD.state='menu';WORLD.human=null;NET.started=false;toMenu('vNet');}renderNet();return;}}
// 成員端：快照一收到就先記下「自己那位球員」最新的狀態（不等播放緩衝），給本機預測移動用（client.js predictMe）。
//   同時量：房主的模擬速度（比賽時間／實際時間，含節奏設定和慢動作）、網路抖動 → 播放緩衝 NET.buf 自動縮放（網路穩就短、延遲就小）
const AUK=['x','z','vx','vz','y','stun','dive','rec','lungeT','loadT','landT','approach'];
function netSeen(m){if(m.ht===undefined)return;const A=NET.au||(NET.au={}),i=WORLD.players.indexOf(WORLD.human),d=i>=0&&m.P&&m.P[i],G=m.G||{};
  if(d)for(const k of AUK)if(k in d)A[k]=d[k];
  if('state' in G)A.state=G.state;A.srv=G.server&&G.server.__p;A.toss=!!(m.B&&m.B.toss);
  const now=performance.now();
  if(A.ht!==undefined&&m.ht>A.ht){const gap=m.ht-A.ht;if('time' in G){const r=(G.time-A.time)/gap*1000;if(r>=0&&r<3)A.rate=A.rate===undefined?r:A.rate+(r-A.rate)*.25;}
    const e=Math.abs(now-m.ht-A.off);A.off+=(now-m.ht-A.off)*.05;A.dev+=(e-A.dev)*(e>A.dev?.25:.01);A.gap+=(gap-A.gap)*(gap>A.gap?.25:.01);
    NET.buf=clamp(A.gap*1.2+A.dev*2.2+8,40,160);}
  else if(A.ht===undefined){A.off=now-m.ht;A.dev=12;A.gap=25;}
  A.ht=m.ht;if('time' in G)A.time=G.time;const k=m.ak&&m.ak[NET.id];if(k){A.ack=k[0];A.age=k[1];A.sp=k[2];}}
// 房主：一位遠端玩家的輸入（還沒收到任何按鍵時的樣子）
export const rcNew=t=>({held:new Set(),trig:new Set(),cy:t?-Math.PI/2:Math.PI/2,cp:.3,cf:[sd(1-t)*1,0],cg:[sd(1-t)*5,0,false]});
// 開賽：房主和每個人都用同一張座位表建立球員（id 順序一致），之後只有房主在跑比賽
export function netStart(){if(!NET.host)return;NET.frozen=false;PRES.paused=false;const empty=Object.keys(NET.peers).filter(id=>!NET.slots.some(s=>s.owner===+id));
  if(empty.length){netStatus('還有人沒選位置：'+empty.map(id=>NET.peers[id]).join('、'),true);return;}
  const serve=rnd()<.5?0:1,rot=[rnd()*6|0,rnd()*6|0];NET.mid=(NET.mid|0)+1;NET.startAs={serve,rot};netSend({t:'lock',v:true});netSend({t:'start',mid:NET.mid,slots:NET.slots,win:NET.win,diff:NET.diff,team:NET.team,serve,rot});netStartLocal(serve,rot);}
export function netStartLocal(serveT,rot){
  PRES.paused=false;PRES.slowT=0;PRES.hitstop=0; /* 單人賽留下來的暫停、慢動作不能帶進連線（成員端暫停著的話按鍵全部不收、畫面時間不走） */
  NET.started=true;NET.rxAt=performance.now();NET.of=null;NET.psrc=0;NET.sh=null;NET.overShown=false;NET.q=[];NET.acc=0;NET.rt=NET.aht=NET.pht=undefined;NET.au=null;NET.raw=null;NET.pd=null;NET.pw=0;NET.hist=[];/* NET.seq 不歸零：輸入編號只能一直往上。以前每次開賽歸零，房主如果先收到歸零前送出的大編號，之後的小編號全被當成過期輸入丟掉，成員就動不了 */NET.hk='';NET.buf=undefined;NET.last={};NET.ev=[];
  MATCH.mode='net';MATCH.sets=1;WORLD.sets=[0,0];WORLD.setNo=1;WORLD.setLog=[];WORLD.rage=[0,0];WORLD.tipTm=[0,0];/* 上一場大賽的局數不能帶進來 */MATCH.win=NET.win;MATCH.teamSize=netN();show(null);const N=netN();
  WORLD.players=[];WORLD.PID=0;WORLD.human=null;const my=NET.slots.findIndex(s=>s.owner===NET.id);WORLD.ME=my>=0?Math.floor(my/N):0;
  MATCH.diff=[NET.diff,NET.diff];MATCH.bonus=[0,0];
  for(const t of [0,1])slotRoles().forEach((r,k)=>{const s=NET.slots[t*N+k],p=mkP(t,r,charOf(r,s.ch),!!s.owner);if(N===6)p.slot=k;p.owner=s.owner;if(s.owner&&s.pf)applyPf(p,s.pf); /* 每個人自己的角色：能力、名字、技能組合 */p.pname=s.owner?s.name:'';
    if(s.owner===NET.id)WORLD.human=p;else if(NET.host&&s.owner)p.rc=rcNew(t);WORLD.players.push(p);});
  giveNums(()=>true);WORLD.rot=rot||[0,0];teamNames();if(NET.host){pickAces();applyStyles();initMood();featInit(MATCH.win);treeApply();shadowSetup();}WORLD.profDone=false;
  WORLD.score=[0,0];WORLD.served=[false,false];WORLD.serverIdx=[0,0];PRES.msgs=[];PRES.parts=[];WORLD.serveTeam=serveT;WORLD.served[WORLD.serveTeam]=true;rebuildRigs();
  if(NET.host)for(const p of WORLD.players)if(p.owner&&p.owner!==NET.id){if(NET.gone.has(p.owner)){p.rc=null;netAway(p,true);}else if(NET.hid.has(p.owner))p.awayAt=performance.now();}   // 開賽時人不在：電腦先代打
  CAMC.camYaw=CAMC.camYawT=WORLD.ME?-Math.PI/2:Math.PI/2;CAMC.camPitch=CAMC.camPitchT=.3;setupServe(WORLD.serveTeam);say(`${COL[WORLD.serveTeam].name}先發球`,COL[WORLD.serveTeam].ui,true);SFX.whistle();
  g3.focus();try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}

export function init_net_session(){
// 架構：房主權威（host-authoritative）。房主的瀏覽器跑整場比賽（物理、AI、判定都在這裡），
// 其他玩家只把「按了哪些鍵、鏡頭朝哪、準星指哪」送給房主，房主每秒 60 次把比賽狀態廣播回去，
// 大家的畫面用收到的狀態內插顯示。這樣不會有兩邊判定不一致的問題，連線慢的人只是畫面晚一點。
// 傳輸：WebSocket（同一個 server.js 提供網頁和 /ws），可以直接透過 cloudflared（trycloudflare）分享。
NET={on:false,host:false,client:false,ws:null,id:0,code:'',name:'',slots:[],peers:{},win:15,diff:'normal',team:4,
  rtc:new Map(),gone:new Set(),hid:new Set(),tok:'',mid:0,startAs:null,rxAt:0,q:[],acc:0,sendT:0,inT:0,trig:new Set(),ev:[],last:{},started:false,overShown:false,ping:0};
}
