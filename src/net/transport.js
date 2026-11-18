// WebSocket 連線
import { $ } from '../core/dom.js';
import { store } from '../core/storage.js';
import { NET, netMsg, netReset } from './session.js';
import { say } from '../sim/feedback.js';
import { netStatus, renderNet } from '../ui/lobby.js';
import { toMenu } from '../ui/screens.js';

export function netDefaultURL(){if(location.protocol==='http:'||location.protocol==='https:'){if(!/claude\.ai|claudeusercontent|anthropic/.test(location.host))return(location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws';}return'';}
export function netSend(o){if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(o));}
export function netConnect(create){
  const url=($('nUrl').value||'').trim();if(!url){netStatus('請先填伺服器網址（用 server.js 開的網頁會自動填好）',true);return;}
  const name=($('nName').value||'').trim()||'玩家';NET.name=name;store('vb-netname',name);
  let ws;try{ws=new WebSocket(url.replace(/^http/,'ws').replace(/\/?$/,url.endsWith('/ws')?'':'/ws'));}catch(e){netStatus('網址格式不對：'+e.message,true);return;}
  netStatus('連線中…');NET.ws=ws;
  ws.onopen=()=>{netSend(create?{t:'create',name}:{t:'join',name,code:($('nCode').value||'').trim().toUpperCase()});};
  ws.onerror=()=>netStatus('連不上伺服器。確認 server.js 有在跑、網址正確（trycloudflare 網址要用 https 開頭）',true);
  ws.onclose=()=>{if(NET.on){const was=NET.started;netReset();netStatus('連線中斷',true);if(was){toMenu('vNet');say('連線中斷','#ff8a7a');}renderNet();}};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}netMsg(m);};}
