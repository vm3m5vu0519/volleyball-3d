// 多人連線大廳畫面
import { $ } from '../core/dom.js';
import { load } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { COL } from '../data/court.js';
import { ROLE } from '../data/roles.js';
import { prep } from '../model/lineup.js';
import { netWrapFx } from '../net/host.js';
import { NET, netInitSlots, netLeave, netLobby, netN, netSeat, netStart, slotRoles } from '../net/session.js';
import { netConnect, netDefaultURL, netSend } from '../net/transport.js';
import { WORLD } from '../sim/world.js';
import { putStats } from './results.js';
import { show } from './screens.js';
import { press } from './settings.js';

export function netStatus(s,bad){const e=$('nStat');if(e){e.textContent=s;e.style.color=bad?'#ff8a7a':'var(--dim)';}}
export function netOver(){$('resG').innerHTML='';putStats(true);if(document.pointerLockElement)document.exitPointerLock();const win=WORLD.score[WORLD.ME]>WORLD.score[1-WORLD.ME];
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=`${WORLD.score[0]} - ${WORLD.score[1]}`;$('resN').textContent=NET.host?'可以再來一場，或回到房間換位置':'等房主決定再來一場或回房間';
  $('bAgain').hidden=!NET.host;$('bNext').hidden=true;$('bMenu').textContent='回到房間';show('vOver');}
export function renderNet(){const conn=$('nConn'),room=$('nRoom');if(!conn)return;conn.hidden=NET.on;room.hidden=!NET.on;
  if(!$('nUrl').value)$('nUrl').value=netDefaultURL();if(!$('nName').value)$('nName').value=load('vb-netname','')||'';
  $('nWarn').hidden=!!netDefaultURL();
  if(!NET.on)return;
  $('nCodeShow').textContent=NET.code;$('nLink').textContent=location.protocol.startsWith('http')&&netDefaultURL()?location.origin+'/':'(伺服器網址)';
  const g=$('nSlots');g.innerHTML='';
  for(const t of [0,1]){const col=document.createElement('div');col.className='nTeam';col.innerHTML=`<h4 style="color:${COL[t].ui}">${COL[t].name}</h4>`;
    slotRoles().forEach((r,k)=>{const i=t*netN()+k,s=NET.slots[i]||{},me=s.owner===NET.id,b=document.createElement('button');b.className='nSlot'+(me?' me':s.owner?' taken':'');
      const ch=(CHARS[r].find(c=>c.id===s.ch)||CHARS[r][0]);
      b.innerHTML=`<span class="nr">${ROLE[r].name}</span><span class="nn">${s.owner?(me?'你・':'')+s.name:'AI'}</span><span class="nc">${ch.name}</span>`;
      b.disabled=!!s.owner&&!me;b.onclick=()=>{const chId=prep.chars[r];if(NET.host)netSeat(NET.id,NET.name,i,chId);else netSend({t:'seat',i,ch:chId});};col.appendChild(b);});
    g.appendChild(col);}
  const n=Object.keys(NET.peers).length;$('nPeers').textContent=`房間裡 ${n} 人：`+Object.values(NET.peers).join('、');
  $('nHostOpt').hidden=!NET.host;$('nWait').hidden=NET.host;$('nGo').hidden=!NET.host;
  if(NET.host){press($('nWin'),String(NET.win));press($('nDiff'),NET.diff);if($('nTeam'))press($('nTeam'),String(netN()));}}

export function init_ui_lobby(){
(function netUI(){if(!$('vNet'))return;
  $('mNet').onclick=()=>{show('vNet');renderNet();};
  $('nCreate').onclick=()=>netConnect(true);$('nJoin').onclick=()=>netConnect(false);$('nLeave').onclick=netLeave;
  $('nGo').onclick=netStart;
  $('nWin').onclick=e=>{const b=e.target.closest('button');if(!b)return;NET.win=+b.dataset.v;netLobby();};
  $('nDiff').onclick=e=>{const b=e.target.closest('button');if(!b)return;NET.diff=b.dataset.v;netLobby();};
  if($('nTeam'))$('nTeam').onclick=e=>{const b=e.target.closest('button');if(!b||+b.dataset.v===netN())return;NET.team=+b.dataset.v;netInitSlots();netLobby();};
  $('nCopy').onclick=()=>{const t=`${$('nLink').textContent} 房間代碼 ${NET.code}`;try{navigator.clipboard.writeText(t).then(()=>netStatus('已複製'),()=>{});}catch(e){}};
  netWrapFx();})();

}
