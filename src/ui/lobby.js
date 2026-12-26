// 多人連線大廳畫面
import { resSnd } from '../audio/bank.js';
import { $ } from '../core/dom.js';
import { artById, chibiUrl } from '../data/lobbyArt.js';
import { load } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { COL } from '../data/court.js';
import { ROLE } from '../data/roles.js';
import { prep } from '../model/lineup.js';
import { netWrapFx } from '../net/host.js';
import { NET, netAiCan, netAiCh, netCaptain, netInitSlots, netLeave, netLobby, netN, netSeat, netSkin, netSkinOk, netStart, slotRoles } from '../net/session.js';
import { SKINS } from '../view/character/skins.js';
import { seatOver } from '../net/rejoin.js';
import { netConnect, netDefaultURL, netRooms, netSend } from '../net/transport.js';
import { WORLD } from '../sim/world.js';
import { profCur, profNet } from '../model/profile.js';
import { settleProf } from '../sim/modes/stats.js';
import { profHTML, putStats } from './results.js';
import { show, toMenu } from './screens.js';
import { press } from './settings.js';

export function netStatus(s,bad){const e=$('nStat');if(e){e.textContent=s;e.style.color=bad?'#ff8a7a':'var(--dim)';}}
export function netOver(){seatOver();putStats(true);if(document.pointerLockElement)document.exitPointerLock();const win=WORLD.score[WORLD.ME]>WORLD.score[1-WORLD.ME];
  {const GR=settleProf(win);$('resG').innerHTML=profHTML(GR);resSnd(GR);} // 自己的熟練度自己記（自己的球員數據跟著快照同步過來）
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=`${WORLD.score[0]} - ${WORLD.score[1]}`;$('resN').textContent=NET.host?'可以再來一場，或回到房間換位置':'等房主決定再來一場或回房間';
  $('bAgain').hidden=!NET.host;$('bNext').hidden=true;$('bMenu').textContent='回到房間';show('vOver');}
export function renderNet(){const conn=$('nConn'),room=$('nRoom');if(!conn)return;conn.hidden=NET.on;room.hidden=!NET.on;
  if(!$('nUrl').value)$('nUrl').value=netDefaultURL();if(!$('nName').value)$('nName').value=load('vb-netname','')||'';
  $('nWarn').hidden=!!netDefaultURL();
  if(!NET.on){roomsTick(true);return;}
  if(NET.host){const seats=NET.slots.filter(s=>s&&s.owner).length,k=NET.code+':'+netN()+':'+seats;if(k!==NET.metaK){NET.metaK=k;netSend({t:'meta',team:netN(),seats});}}
  $('nCodeShow').textContent=NET.code;$('nLink').textContent=location.protocol.startsWith('http')&&netDefaultURL()?location.origin+'/':'(伺服器網址)';
  const g=$('nSlots');g.innerHTML='';
  for(const t of [0,1]){const col=document.createElement('div');col.className='nTeam';const cap=netCaptain(t),capN=cap?(cap===NET.id?'你':NET.peers[cap]||'玩家'):'';
    col.innerHTML=`<h4 style="color:${COL[t].ui}">${COL[t].name}</h4><p class="sub" style="margin:0 0 6px;font-size:11.5px">${cap?`隊長：${capN}（最先坐下的人，決定 AI 隊友）`:'還沒有人坐：AI 由房主決定'}</p>`;
    slotRoles().forEach((r,k)=>{const i=t*netN()+k,s=NET.slots[i]||{},me=s.owner===NET.id,b=document.createElement('button');b.className='nSlot'+(me?' me':s.owner?' taken':'');
      const ch=(CHARS[r].find(c=>c.id===s.ch)||CHARS[r][0]);
      b.innerHTML=`<span class="nr">${ROLE[r].name}</span><span class="nn">${s.owner?(me?'你・':'')+s.name+(s.owner===cap?'（隊長）':''):'AI'}</span><span class="nc">${s.owner?ch.name:ch.type}</span>`;
      b.disabled=!!s.owner&&!me;b.onclick=()=>{const pf=profNet(profCur()),chId=pf&&CHARS[r].some(c=>c.id===pf.look)?pf.look:prep.chars[r],sk0=pf&&pf.skin||(prep.skinPin&&prep.skinPin[r]?prep.skins[r]:''),sk=netSkinOk(sk0)?sk0:'';
        if(NET.host)netSeat(NET.id,NET.name,i,chId,sk,pf);else netSend({t:'seat',i,ch:chId,skin:sk,pf});};col.appendChild(b);
      // AI 隊友的球員類型：這一隊的隊長選（每個位置三種）
      const aiCan=netAiCan(NET.id,i),row=s.owner?col:col.appendChild(Object.assign(document.createElement('div'),{style:'display:flex;gap:6px'})); /* AI 的兩個選單排同一列（獨立複查：直排會把座位區擠出畫面） */
      if(!s.owner){const ts=document.createElement('select');ts.className='slotSkin';ts.disabled=!aiCan;ts.title='AI 隊友是哪一種球員（隊長決定）';CHARS[r].forEach(c=>{const e=document.createElement('option');e.value=c.id;e.textContent=`AI：${c.type}`;e.title=c.note;ts.appendChild(e);});ts.value=ch.id;ts.title='AI 隊友是哪一種球員（隊長決定）：'+ch.note;
        ts.onchange=()=>{if(NET.host)netAiCh(NET.id,i,ts.value);else netSend({t:'ai',i,ch:ts.value});};row.appendChild(ts);}
      // 外觀：自己的位置自己換；沒人坐的位置由那一隊的隊長換。只列大家都有的角色（內建＋伺服器上的）
      const can=me||aiCan,sel=document.createElement('select');sel.className='slotSkin';sel.disabled=!can;sel.title='這個位置的角色外觀';
      const o=(v,t)=>{const e=document.createElement('option');e.value=v;e.textContent=t;sel.appendChild(e);};o('','外觀：跟著球員');
      Object.keys(SKINS).filter(id=>netSkinOk(id)&&(SKINS[id].gltf||SKINS[id].remote)).forEach(id=>o(id,SKINS[id].name));
      if(s.skin&&!SKINS[s.skin])o(s.skin,'（這台沒有的角色）');sel.value=s.skin||'';
      sel.onchange=()=>{if(NET.host)netSkin(NET.id,i,sel.value);else netSend({t:'skin',i,skin:sel.value});};row.appendChild(sel);});
    g.appendChild(col);}
  const n=Object.keys(NET.peers).length;$('nPeers').textContent=`房間裡 ${n} 人：`+Object.values(NET.peers).join('、');
  $('nHostOpt').hidden=!NET.host;$('nWait').hidden=NET.host;$('nGo').hidden=!NET.host;
  if(NET.host){press($('nWin'),String(NET.win));press($('nDiff'),NET.diff);if($('nTeam'))press($('nTeam'),String(netN()));}}

// 房間列表：在大廳（還沒進房間）時每 3 秒問一次伺服器；點「加入」直接進去
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let RT=0,RBUSY=false;
const nrNone=(who,t,d)=>`<div class="nrEmpty"><i style="background-image:url(${chibiUrl(artById(who))})"></i><div><b>${t}</b><span>${d}</span></div></div>`;
export function roomsHTML(L){if(!L)return nrNone('ran','還看不到別人的房間','這個頁面沒有連到伺服器。跟開伺服器的朋友要網址，用那個網址打開遊戲就會連上。');
  if(!L.length)return nrNone('momo','現在沒有人開房間','按「開房間」開一間，朋友打開遊戲就會在這裡看到。');
  return L.slice().sort((a,b)=>(a.playing-b.playing)||(b.at-a.at)).map(r=>{const full=r.n>=r.max,st=r.playing?'比賽中':full?'滿了':'等人加入';
    return`<div class="nrRow${r.playing||full?' off':''}"><div class="nrN"><b>${esc(r.name||'房主')} 的房間</b><small>${r.team} 人制・${r.n} ／ ${r.max} 人・房號 ${esc(r.code)}</small></div><span class="nrS">${st}</span><button class="mb" data-nrjoin="${esc(r.code)}" ${r.playing||full?'disabled':''}>加入</button></div>`;}).join('');}
async function roomsTick(now){const box=$('nRooms');if(!box)return;clearTimeout(RT);if($('vNet').hidden||NET.on)return;
  if(!RBUSY){RBUSY=true;const L=await netRooms();RBUSY=false;if(!$('vNet').hidden&&!NET.on){const h=roomsHTML(L);if(box.dataset.h!==h){box.dataset.h=h;box.innerHTML=h;}}}
  RT=setTimeout(roomsTick,3000);}

export function init_ui_lobby(){
(function netUI(){if(!$('vNet'))return;
  $('mNet').onclick=()=>{show('vNet');renderNet();};
  document.querySelectorAll('#vNet [data-chi]').forEach(e=>e.style.backgroundImage=`url(${chibiUrl(artById(e.dataset.chi))})`);
  $('nCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('nJoin').click();});
  $('nCreate').onclick=()=>netConnect(true);$('nJoin').onclick=()=>netConnect(false);
  $('nRooms').onclick=e=>{const b=e.target.closest('[data-nrjoin]');if(b&&!b.disabled)netConnect(false,b.dataset.nrjoin);};
  $('nRefresh').onclick=()=>roomsTick(true);$('nLeave').onclick=netLeave;
  $('nGo').onclick=netStart;$('neRooms').onclick=()=>{toMenu('vNet');renderNet();};
  $('nWin').onclick=e=>{const b=e.target.closest('button');if(!b)return;NET.win=+b.dataset.v;netLobby();};
  $('nDiff').onclick=e=>{const b=e.target.closest('button');if(!b)return;NET.diff=b.dataset.v;netLobby();};
  if($('nTeam'))$('nTeam').onclick=e=>{const b=e.target.closest('button');if(!b||+b.dataset.v===netN())return;NET.team=+b.dataset.v;netInitSlots();netLobby();};
  $('nCopy').onclick=()=>{const t=`${$('nLink').textContent} 房號 ${NET.code}`;try{navigator.clipboard.writeText(t).then(()=>netStatus('已複製'),()=>{});}catch(e){}};
  netWrapFx();})();

}
