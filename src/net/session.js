// 多人連線：房間、座位、開賽、訊息分派（房主權威）
import { SFX } from '../audio/synth.js';
import { rnd } from '../core/math.js';
import { CHARS } from '../data/characters.js';
import { COL } from '../data/court.js';
import { ROLES } from '../data/roles.js';
import { CAMC } from '../input/camera.js';
import { g3 } from '../input/devices.js';
import { charOf, prep } from '../model/lineup.js';
import { netSend } from './transport.js';
import { say } from '../sim/feedback.js';
import { MATCH } from '../sim/modes/config.js';
import { pickAces } from '../sim/modes/match.js';
import { treeApply } from '../sim/modes/roster.js';
import { mkP } from '../sim/player/factory.js';
import { PRES } from '../sim/pres.js';
import { setupServe } from '../sim/rules/rally.js';
import { WORLD, inMatch, sd } from '../sim/world.js';
import { netStatus, renderNet } from '../ui/lobby.js';
import { show, toMenu } from '../ui/screens.js';
import { rebuildRigs } from '../view/character/rig.js';
export let NET;

export const slotIdx=(t,r)=>t*4+ROLES.indexOf(r);
export function netReset(){if(NET.ws){try{NET.ws.onclose=null;NET.ws.close();}catch(e){}}Object.assign(NET,{on:false,host:false,client:false,ws:null,id:0,code:'',slots:[],peers:{},q:[],started:false,trig:new Set(),ev:[],last:{}});
  MATCH.mode='free';}
export function netLeave(){const wasMatch=inMatch();netReset();if(wasMatch){WORLD.state='menu';WORLD.human=null;}netStatus('已離開房間');renderNet();show('vNet');}
// 房主：座位表（8 格＝紅藍各 4 個位置），owner＝玩家 id，沒人坐就是 AI
export function netInitSlots(){NET.slots=[];for(const t of [0,1])for(const r of ROLES){const c=CHARS[r][(t*2+ROLES.indexOf(r))%CHARS[r].length];NET.slots.push({owner:null,name:'',ch:c.id});}
  NET.slots[slotIdx(0,prep.role)]={owner:NET.id,name:NET.name,ch:prep.chars[prep.role]};}
export function netSeat(id,name,i,ch){if(i<0||i>=8)return;const s=NET.slots[i];if(s.owner&&s.owner!==id)return;
  NET.slots.forEach(x=>{if(x.owner===id){x.owner=null;x.name='';}});s.owner=id;s.name=name;if(ch&&CHARS[ROLES[i%4]].some(c=>c.id===ch))s.ch=ch;netLobby();}
export function netLobby(){if(!NET.host)return;netSend({t:'lobby',slots:NET.slots,win:NET.win,diff:NET.diff,peers:NET.peers});renderNet();}
export function netMsg(m){
  if(m.t==='room'){NET.on=true;NET.id=m.id;NET.code=m.code;NET.host=m.host;NET.client=!m.host;
    if(NET.host){NET.peers={[m.id]:NET.name};netInitSlots();netLobby();netStatus('房間建立好了，把網址和代碼給朋友');}else netStatus('已加入房間，選一個位置');renderNet();return;}
  if(m.t==='err'){netStatus(m.msg,true);if(!NET.on)netReset();return;}
  if(m.t==='closed'){netReset();toMenu('vNet');netStatus('房主離開了，房間已關閉',true);renderNet();return;}
  if(NET.host){
    if(m.t==='peer+'){NET.peers[m.id]=m.name;netLobby();say&&0;return;}
    if(m.t==='peer-'){delete NET.peers[m.id];NET.slots.forEach(x=>{if(x.owner===m.id){x.owner=null;x.name='';}});
      for(const p of WORLD.players)if(p.owner===m.id){p.owner=null;p.human=false;p.rc=null;p.pname='';if(WORLD.state!=='menu')say(`${m.name||'有玩家'}離線，由 AI 接手`,'#a9b0cc');}
      netLobby();return;}
    if(m.t==='seat'){netSeat(m.from,NET.peers[m.from]||'玩家',m.i,m.ch);return;}
    if(m.t==='in'){const p=WORLD.players.find(x=>x.owner===m.from&&x.rc);if(!p)return;const rc=p.rc;rc.held=new Set(m.h||[]);(m.tr||[]).forEach(a=>rc.trig.add(a));
      rc.cy=+m.cy||0;rc.cp=+m.cp||0;rc.cf=m.cf||[1,0];rc.cg=m.cg||[0,0,false];rc.sp=m.sp||[0,0];return;}
    if(m.t==='pong'){return;}
    return;}
  // 其他玩家
  if(m.t==='lobby'){NET.slots=m.slots;NET.win=m.win;NET.diff=m.diff;NET.peers=m.peers||{};renderNet();return;}
  if(m.t==='start'){NET.slots=m.slots;NET.win=m.win;NET.diff=m.diff;netStartLocal(m.serve);return;}
  if(m.t==='s'){NET.q.push(m);if(NET.q.length>8)NET.q.splice(0,NET.q.length-4);return;}
  if(m.t==='lobbyback'){if(inMatch()||WORLD.state==='over'){WORLD.state='menu';WORLD.human=null;NET.started=false;toMenu('vNet');}renderNet();return;}}
// 開賽：房主和每個人都用同一張座位表建立球員（id 順序一致），之後只有房主在跑比賽
export function netStart(){if(!NET.host)return;const empty=Object.keys(NET.peers).filter(id=>!NET.slots.some(s=>s.owner===+id));
  if(empty.length){netStatus('還有人沒選位置：'+empty.map(id=>NET.peers[id]).join('、'),true);return;}
  const serve=rnd()<.5?0:1;netSend({t:'lock',v:true});netSend({t:'start',slots:NET.slots,win:NET.win,diff:NET.diff,serve});netStartLocal(serve);}
export function netStartLocal(serveT){
  NET.started=true;NET.overShown=false;NET.q=[];NET.acc=0;NET.last={};NET.ev=[];
  MATCH.mode='net';MATCH.win=NET.win;show(null);
  WORLD.players=[];WORLD.PID=0;WORLD.human=null;const my=NET.slots.findIndex(s=>s.owner===NET.id);WORLD.ME=my>=0?Math.floor(my/4):0;
  MATCH.diff=[NET.diff,NET.diff];MATCH.bonus=[0,0];
  for(const t of [0,1])for(const r of ROLES){const s=NET.slots[slotIdx(t,r)],p=mkP(t,r,charOf(r,s.ch),!!s.owner);p.owner=s.owner;p.pname=s.owner?s.name:'';
    if(s.owner===NET.id)WORLD.human=p;else if(NET.host&&s.owner)p.rc={held:new Set(),trig:new Set(),cy:t?-Math.PI/2:Math.PI/2,cp:.3,cf:[sd(1-t)*1,0],cg:[sd(1-t)*5,0,false]};WORLD.players.push(p);}
  WORLD.players.forEach((p,i)=>p.num=[4,1,7,3][i%4]+(p.team?8:0));if(NET.host){pickAces();treeApply();}
  WORLD.score=[0,0];WORLD.served=[false,false];WORLD.serverIdx=[0,0];PRES.msgs=[];PRES.parts=[];WORLD.serveTeam=serveT;WORLD.served[WORLD.serveTeam]=true;rebuildRigs();
  CAMC.camYaw=CAMC.camYawT=WORLD.ME?-Math.PI/2:Math.PI/2;CAMC.camPitch=CAMC.camPitchT=.3;setupServe(WORLD.serveTeam);say(`${COL[WORLD.serveTeam].name}先發球`,COL[WORLD.serveTeam].ui,true);SFX.whistle();
  g3.focus();try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}

export function init_net_session(){
// 架構：房主權威（host-authoritative）。房主的瀏覽器跑整場比賽（物理、AI、判定都在這裡），
// 其他玩家只把「按了哪些鍵、鏡頭朝哪、準星指哪」送給房主，房主每秒 30 次把比賽狀態廣播回去，
// 大家的畫面用收到的狀態內插顯示。這樣不會有兩邊判定不一致的問題，連線慢的人只是畫面晚一點。
// 傳輸：WebSocket（同一個 server.js 提供網頁和 /ws），可以直接透過 cloudflared（trycloudflare）分享。
NET={on:false,host:false,client:false,ws:null,id:0,code:'',name:'',slots:[],peers:{},win:15,diff:'normal',
  q:[],acc:0,sendT:0,inT:0,trig:new Set(),ev:[],last:{},started:false,overShown:false,ping:0};
}
