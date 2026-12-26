// 連線：WebSocket（經伺服器中轉）＋ WebRTC 直連（房主和每位成員之間，連得上就用）
import { $ } from '../core/dom.js';
import { store } from '../core/storage.js';
import { S } from '../model/settings.js';
import { netEnd, netRetry } from './rejoin.js';
import { NET, netMsg, netReset } from './session.js';
import { say } from '../sim/feedback.js';
import { netStatus, renderNet } from '../ui/lobby.js';
import { toMenu } from '../ui/screens.js';

export function netDefaultURL(){if(location.protocol==='http:'||location.protocol==='https:'){if(!/claude\.ai|claudeusercontent|anthropic/.test(location.host))return(location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws';}return'';}
const wsSend=o=>{if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(o));};
// ── 直連（WebRTC 資料通道）──
// 伺服器（和 cloudflared 通道）只是中轉站：成員 → 通道 → 伺服器 → 通道 → 房主，來回多繞一大圈。
// 房主和每位成員另外建一條 WebRTC 資料通道（瀏覽器之間直接傳），連上之後比賽資料走這條：房主的快照和所有廣播、成員的輸入。
//   建立連線要交換的資料（SDP、ICE）走原本的 WebSocket（伺服器本來就支援房主指定收件人 to，所以伺服器不用改）。
//   連不上（有些網路、防火牆不允許）就維持走伺服器，功能一樣。資料通道設成可靠、照順序：快照只送差異，不能掉。
//   房主只在「不在比賽中」時把某位成員切到直連（比賽中換線，兩條線的訊息到達順序會亂）；直連中途斷掉就換回伺服器並重送一次完整快照。
//   直連時雙方看得到對方的 IP 位址（跟一般點對點連線遊戲一樣）；找路用 Google 的公用 STUN 伺服器。S.netDirect=false 可以關掉。
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
const dcOk=r=>!!r&&!!r.dc&&r.dc.readyState==='open';
// 給伺服器紀錄用（diag.js）：直連沒連成時看得出卡在哪——ICE 狀態、兩邊各找到哪幾種路徑（host＝區域網路、srflx＝經 STUN 查到的外部位址、relay＝TURN 中轉）。不含 IP。
const candT=(r,k,c)=>{const m=/ typ (\w+)/.exec(c&&c.candidate||'');if(m)(r[k]=r[k]||new Set()).add(m[1]);};
export const rtcInfo=()=>{if(typeof RTCPeerConnection==='undefined')return'瀏覽器不支援';if(S.netDirect===false)return'設定關閉';if(!NET.rtc||!NET.rtc.size)return'沒有發起';
  return[...NET.rtc.values()].map(r=>r.pc.iceConnectionState+'/'+(r.dc?r.dc.readyState:'-')+' 自己:'+[...(r.lc||[])].join('+')+' 對方:'+[...(r.rc||[])].join('+')).join(' | ').slice(0,160);};
export const rtcCount=()=>{let n=0;if(NET.rtc)for(const r of NET.rtc.values())if(dcOk(r))n++;return n;};
export function rtcDrop(id){const R=NET.rtc,L=id===undefined?[...R.keys()]:[id];for(const k of L){const r=R.get(k);if(!r)continue;R.delete(k);try{if(r.dc){r.dc.onclose=null;r.dc.close();}r.pc.close();}catch(e){}}}
const rtcLost=r=>{if(NET.host&&r.use&&NET.started)NET.last={};r.use=false;if(!NET.started)renderNet();};
// 房主：有人加入就對他發起直連
export function rtcOffer(id){if(typeof RTCPeerConnection==='undefined'||S.netDirect===false)return;rtcDrop(id);
  let pc;try{pc=new RTCPeerConnection(ICE);}catch(e){return;}const dc=pc.createDataChannel('g'),r={pc,dc,use:false};NET.rtc.set(id,r);
  pc.onicecandidate=e=>{if(e.candidate){candT(r,'lc',e.candidate);wsSend({t:'rtc',to:id,ice:e.candidate});}};
  dc.onopen=()=>{if(!NET.started)renderNet();};dc.onclose=()=>rtcLost(r);
  dc.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}if(m.t!=='in')return;m.from=id;netMsg(m);}; // 直連只收輸入，其他照舊走伺服器
  pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>wsSend({t:'rtc',to:id,sdp:pc.localDescription})).catch(()=>{});}
export function rtcMsg(m){
  if(NET.host){const r=NET.rtc.get(m.from);if(!r)return;if(m.sdp)r.pc.setRemoteDescription(m.sdp).catch(()=>{});else if(m.ice){candT(r,'rc',m.ice);r.pc.addIceCandidate(m.ice).catch(()=>{});}return;}
  if(m.sdp){if(typeof RTCPeerConnection==='undefined'||S.netDirect===false)return;rtcDrop(0);let pc;try{pc=new RTCPeerConnection(ICE);}catch(e){return;}const r={pc,dc:null,use:true};NET.rtc.set(0,r);
    pc.onicecandidate=e=>{if(e.candidate){candT(r,'lc',e.candidate);wsSend({t:'rtc',ice:e.candidate});}};
    pc.ondatachannel=e=>{const dc=r.dc=e.channel;dc.onmessage=ev=>{let x;try{x=JSON.parse(ev.data);}catch(z){return;}netMsg(x);};
      dc.onopen=()=>{if(!NET.started)netStatus('已和房主直接連線（不經過伺服器中轉）');};dc.onclose=()=>rtcLost(r);};
    pc.setRemoteDescription(m.sdp).then(()=>pc.createAnswer()).then(a=>pc.setLocalDescription(a)).then(()=>wsSend({t:'rtc',sdp:pc.localDescription})).catch(()=>{});}
  else if(m.ice){const r=NET.rtc.get(0);if(r){candT(r,'rc',m.ice);r.pc.addIceCandidate(m.ice).catch(()=>{});}}}
export function netSend(o){
  if(NET.client){const r=NET.rtc.get(0);if(o.t==='in'&&dcOk(r)){r.dc.send(JSON.stringify(o));return;}wsSend(o);return;}
  if(!NET.host||o.t==='lock'||o.t==='meta'||o.t==='diag'||o.to!==undefined||!NET.rtc.size){wsSend(o);return;}
  // 房主廣播：直連的人走直連，其他人經伺服器個別送
  let s=null,any=false;for(const r of NET.rtc.values()){if(dcOk(r)&&!r.use&&!NET.started)r.use=true;if(r.use&&dcOk(r))any=true;}
  if(!any){wsSend(o);return;}
  for(const k in NET.peers){const id=+k;if(id===NET.id||NET.gone.has(id))continue;const r=NET.rtc.get(id);
    if(r&&r.use&&dcOk(r)){if(r.dc.bufferedAmount>2e6){try{r.dc.close();}catch(e){}rtcLost(r);}else{try{r.dc.send(s||(s=JSON.stringify(o)));continue;}catch(e){rtcLost(r);}}}
    wsSend({...o,to:id});}}
// 目前開著的房間（伺服器的 /rooms）；連不上回傳 null
export async function netRooms(){const u=($('nUrl').value||'').trim()||netDefaultURL();if(!u)return null;
  try{const r=await fetch(u.replace(/^ws/,'http').replace(/\/ws\/?$/,'').replace(/\/$/,'')+'/rooms',{cache:'no-store'});if(!r.ok)return null;const a=await r.json();return Array.isArray(a)?a:null;}catch(e){return null;}}
export function netConnect(create,code){
  const url=($('nUrl').value||'').trim();if(!url){netStatus('請先填伺服器網址（用 server.js 開的網頁會自動填好）',true);return;}
  const name=($('nName').value||'').trim()||'玩家';NET.name=name;store('vb-netname',name);
  if(NET.ws&&!NET.on){const o=NET.ws;o.onopen=o.onclose=o.onerror=o.onmessage=null;try{o.close();}catch(e){}NET.ws=null;}   // 還沒連上的舊連線先關掉，不然它逾時的時候會把新的房間踢掉
  let ws;try{ws=new WebSocket(NET.url=url.replace(/^http/,'ws').replace(/\/?$/,url.endsWith('/ws')?'':'/ws'));}catch(e){netStatus('網址格式不對：'+e.message,true);return;}
  netStatus('連線中…');NET.ws=ws;
  ws.onopen=()=>{netSend(create?{t:'create',name}:{t:'join',name,code:(code||$('nCode').value||'').trim().toUpperCase()});};
  ws.onerror=()=>netStatus('連不上伺服器。確認 server.js 有在跑、網址正確（trycloudflare 網址要用 https 開頭）',true);
  netWire(ws);}
// 連上之後的收訊息和斷線處理（重新連線接上時也用同一套）。比賽中的成員斷線會自動重連（rejoin.js），其他情況照舊回連線頁
function netWire(ws){
  ws.onclose=()=>{if(NET.ws===ws&&NET.on){if(NET.client&&NET.started&&NET.tok){netRetry();return;}netEnd('連線中斷','你和伺服器的連線斷了'+(NET.host?'，你是房主，所以房間也關閉了。':'。'));}};
  ws.onmessage=e=>{if(NET.ws!==ws)return;let m;try{m=JSON.parse(e.data);}catch(x){return;}netMsg(m);};}
export function init_net_transport(){NET.wire=netWire;}
