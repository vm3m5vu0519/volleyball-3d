// 連線診斷：比賽中每 10 秒把自己這台的狀況送給伺服器記下來（伺服器寫在 save/netlog/，不轉給其他人）。
//   2026-12-01 使用者：「應該讓 server 紀錄每一場多人的情況」——有人卡的時候，事後看得到是誰卡、卡在格數、記憶體還是網路。
//   內容：每格時間（平均／最慢／超過 50 毫秒的格數）、JS 記憶體、貼圖和幾何數、畫質、比分；
//         成員另外有：播放緩衝、網路抖動、積著的快照、走位預測誤差（平均／最大／被直接拉回幾次）、直連還是經伺服器。
//   沒連成直連時多一欄 ice：ICE 狀態和兩邊找到的路徑種類（2026-12-01 實測兩場都沒連成直連，全程經伺服器，要知道原因）。
//   每次連線第一筆多帶裝置資訊（記憶體、核心數、畫面大小、顯示卡名稱）。不含 IP、不含角色檔案。
import { S } from '../model/settings.js';
import { NET } from './session.js';
import { netSend, rtcCount, rtcInfo } from './transport.js';
import { WORLD } from '../sim/world.js';
import { renderer } from '../view/renderer.js';

const EVERY=10,D={last:0,t0:0,n:0,max:0,slow:0,code:''};
const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000;
export function netDiagFrame(){if(!NET.on||!NET.started){D.last=0;return;}const now=performance.now();if(!D.last){D.last=D.t0=now;D.n=D.max=D.slow=0;return;}
  const d=now-D.last;D.last=now;D.n++;if(d>D.max)D.max=d;if(d>50)D.slow++;if(now-D.t0<EVERY*1000)return;
  const o={ms:r1((now-D.t0)/D.n),mx:Math.round(D.max),slow:D.slow,gfx:+S.gfx,sc:WORLD.score?WORLD.score.join('-'):'',st:WORLD.state,hid:document.hidden?1:0,rtc:rtcCount()};
  try{const m=performance.memory;if(m)o.heap=Math.round(m.usedJSHeapSize/1048576);}catch(e){}
  try{o.tex=renderer.info.memory.textures;o.geo=renderer.info.memory.geometries;}catch(e){}
  if(!o.rtc)try{o.ice=rtcInfo();}catch(e){} /* 沒連成直連：記下卡在哪 */
  if(NET.client){const A=NET.au||{};o.buf=Math.round(NET.buf||0);o.dev=Math.round(A.dev||0);o.q=NET.q.length;o.pe=NET.dpN?r3(NET.dpS/NET.dpN):0;o.pm=r3(NET.dpM||0);o.pk=NET.dpK||0;NET.dpS=NET.dpN=NET.dpM=NET.dpK=0;}
  else o.n=Object.keys(NET.peers).length;
  if(D.code!==NET.code+':'+NET.id){D.code=NET.code+':'+NET.id;const dv={mem:navigator.deviceMemory||0,cpu:navigator.hardwareConcurrency||0,w:innerWidth,h:innerHeight,dpr:r1(devicePixelRatio||1),touch:navigator.maxTouchPoints>0?1:0};
    try{const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');if(e)dv.gl=String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0,120);}catch(e){}o.dv=dv;}
  D.t0=now;D.n=D.max=D.slow=0;netSend({t:'diag',d:o});}
