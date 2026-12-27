// 「影片動作」抽屜：選影片 → 分析（找出人體關節）→ 標起點、關鍵、終點 → 存。存好的出現在那個動作的版本裡（我的影片）
//   影片只在瀏覽器裡分析，不會上傳。偵測用的檔案在 pose/，第一次分析才載入
import { SFX } from '../../audio/synth.js';
import { $ } from '../../core/dom.js';
import { clamp } from '../../core/math.js';
import { setMotionPick } from '../../model/motionPick.js';
import { DEFAULT_MOCAP, MOCAP, MSLOT, buildClip, clipDur, handFix, saveMocap } from '../../view/character/mocap.js';
import { LB_MOVES, lbMove, lbTrySet } from './moves.js';
import { lbFix, lbNames, lbPlay, lbTry } from './player.js';
import { LBH, lbBtn } from './state.js';

// 比賽真的會用到的五種。關鍵那一格：扣球、發球、接球、托球是碰到球，跳躍是離地
const LB_SLOTS=['serve','spike','bump','set','jump'],LB_LINES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32],[15,19],[16,20]];
const LV={pose:null,loading:null,world:[],img:[],fps:30,a:0,k:0,b:0,slot:'spike',busy:false,stop:false,cx:1,clip:null,url:null,at:0};
const lbName=k=>(LB_MOVES.find(m=>m.my===k)||MSLOT[k]).n,lbStat=t=>{$('lbVStat').textContent=t;};
function lbPoseLoad(){if(LV.loading)return LV.loading;
  LV.loading=new Promise((ok,no)=>{if(window.Pose)return ok();const s=document.createElement('script');s.src='pose/pose.js';s.onload=ok;s.onerror=()=>no(new Error('找不到人體偵測模型檔（pose/pose.js）'));document.head.appendChild(s);})
    .then(async()=>{const p=new Pose({locateFile:f=>'pose/'+f+(/\.(data|tflite|binarypb)$/.test(f)?'.wasm':'')});p.setOptions({modelComplexity:LV.cx,smoothLandmarks:true,enableSegmentation:false,minDetectionConfidence:.5,minTrackingConfidence:.5});p.onResults(r=>{LV.last=r;});await p.initialize();LV.pose=p;});
  LV.loading.catch(()=>{LV.loading=null;});return LV.loading;}
const lbGoTo=t=>new Promise(r=>{const v=$('lbVid');if(Math.abs(v.currentTime-t)<1e-4){r();return;}v.onseeked=()=>{v.onseeked=null;r();};v.currentTime=t;});
// 影片上疊出找到的關節
function lbDraw(i){const c=$('lbOver'),v=$('lbVid'),w=c.clientWidth,h=c.clientHeight;if(!w)return;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const g=c.getContext('2d');g.clearRect(0,0,w,h);const L=LV.img[i];if(!L||!v.videoWidth)return;
  const s=Math.min(w/v.videoWidth,h/v.videoHeight),W=v.videoWidth*s,H=v.videoHeight*s,x=(w-W)/2,y=(h-H)/2,P=k=>[x+L[k][0]*W,y+L[k][1]*H];g.lineCap='round';
  for(const[a,b]of LB_LINES){const A=P(a),B=P(b);for(const[lw,c]of[[6,'#1f1e22'],[3,'#f0802e']]){g.lineWidth=lw;g.strokeStyle=c;g.beginPath();g.moveTo(...A);g.lineTo(...B);g.stroke();}}
  g.fillStyle='#fff';for(const k of[0,11,12,13,14,15,16,23,24,25,26,27,28]){const p=P(k);g.beginPath();g.arc(p[0],p[1],3.5,0,7);g.fill();}}
function lbScrubTo(i){i=clamp(i|0,0,Math.max(0,LV.world.length-1));LV.at=i;$('lbVTime').value=i;lbGoTo(i/LV.fps).then(()=>lbDraw(i));}
function lbRebuild(){const f=i=>(i/LV.fps).toFixed(2),n=Math.max(1,LV.world.length-1);$('lbVRange').textContent=`${f(LV.a)} → ${f(LV.k)} → ${f(LV.b)} 秒`;for(const[k,v]of[['--a',LV.a],['--k',LV.k],['--b',LV.b]])$('lbVBar').style.setProperty(k,v/n);
  LV.clip=handFix(buildClip(LV.world,LV.a,LV.k,LV.b,LV.fps,LV.slot,!/^(spike|serve)$/.test(LV.slot)&&$('lbMirror').checked),LV.slot);$('lbVSave').disabled=!LV.clip;if(!LV.clip){lbStat('這段範圍裡沒找到人，換一段範圍。');return;}lbTrySet(LV.clip,LV.slot);lbTry();}
function lbSlots(){const box=$('lbSlots');box.replaceChildren();for(const k of LB_SLOTS){const b=lbBtn(lbName(k),()=>{LV.slot=k;lbSlots();if(LV.world.length)lbRebuild();});b.dataset.k=k;b.setAttribute('aria-pressed',String(k===LV.slot));box.append(b);}
  $('lbMarkK').textContent=LV.slot==='jump'?'離地':'碰球';$('lbMirrorL').hidden=/^(spike|serve)$/.test(LV.slot);}   // 扣球、發球：哪隻手打由程式自己看，比賽照角色的慣用手翻
function lbSaved(){const box=$('lbSaved'),L=Object.keys(MSLOT).filter(k=>MOCAP[k]&&!MOCAP[k].builtin);box.replaceChildren();$('lbSavedSec').hidden=!L.length;
  for(const k of L){const m=LB_MOVES.find(m=>m.my===k),d=document.createElement('div'),b=document.createElement('b');b.textContent=`${lbName(k)}　${clipDur(MOCAP[k]).toFixed(1)} 秒`;d.append(b);if(m&&MOCAP[k].body)d.append(lbBtn('試播',()=>lbPlay(m.id,k+'My',.3)));
    const x=lbBtn('刪除',()=>{delete MOCAP[k];if(DEFAULT_MOCAP[k])MOCAP[k]=DEFAULT_MOCAP[k];saveMocap();lbSaved();lbNames();lbFix();});d.append(x);box.append(d);}
  const own={};for(const k in MOCAP)if(!MOCAP[k].builtin)own[k]=MOCAP[k];$('lbJson').value=Object.keys(own).length?JSON.stringify({v:1,mocap:own}):'';}
const lbReady=on=>{$('lbVEdit').hidden=!on;};
async function lbRun(){if(LV.busy)return;const v=$('lbVid');LV.busy=true;LV.stop=false;$('lbVRun').hidden=true;$('lbVStop').hidden=false;lbReady(false);
  try{lbStat('載入人體偵測模型…（第一次要幾秒）');await lbPoseLoad();
    const N=Math.max(2,Math.floor(Math.min(v.duration,30)*LV.fps));LV.world=new Array(N).fill(null);LV.img=new Array(N).fill(null);const t0=performance.now();let found=0,i=0;
    for(;i<N&&!LV.stop;i++){await lbGoTo(i/LV.fps);LV.last=null;await LV.pose.send({image:v});const r=LV.last;
      if(r&&r.poseWorldLandmarks){LV.world[i]=r.poseWorldLandmarks.map(p=>[p.x,p.y,p.z,p.visibility]);LV.img[i]=r.poseLandmarks.map(p=>[p.x,p.y,p.visibility]);found++;}
      if(i%3===0){lbDraw(i);lbStat(`分析中 ${i+1}／${N} 格，剩約 ${Math.ceil((performance.now()-t0)/1000/(i+1)*(N-i-1))} 秒`);}}
    if(LV.stop&&i>1){LV.world.length=LV.img.length=i;}
    const n=LV.world.length;LV.a=0;LV.b=n-1;LV.k=Math.round(n/2);$('lbVTime').max=n-1;lbStat(found?`${n} 格裡有 ${found} 格找到人。拖到動作開始、碰球、結束的地方各按一下。`:'整段影片都沒找到人，換一段全身清楚入鏡的影片試試。');
    if(found){lbReady(true);lbScrubTo(LV.k);lbRebuild();}else LV.world=[];}
  catch(e){lbStat('分析失敗：'+(e&&e.message||e));}
  LV.busy=false;$('lbVRun').hidden=false;$('lbVStop').hidden=true;}
function lbSave(){if(!LV.clip)return;const k=LV.slot;LV.clip.slot=k;LV.clip.name=MSLOT[k].n;MOCAP[k]=LV.clip;saveMocap();setMotionPick(k,k+'My');lbSaved();lbNames();lbPlay(lbMove(k).id,k+'My',.3);lbStat(`存好了：${lbName(k)}多了「我的影片」，比賽就用這個。`);SFX.talent();}
export function lbVideoOpen(){lbSlots();lbSaved();}
export function lbVideoFor(slot){if(LB_SLOTS.includes(slot))LV.slot=slot;LBH.drawer('lbVideo',true);}
export function lbVideoInit(){const v=$('lbVid');
  $('lbVFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f||LV.busy)return;if(LV.url)URL.revokeObjectURL(LV.url);LV.url=URL.createObjectURL(f);LV.world=[];LV.img=[];LV.clip=null;lbTrySet(null);lbFix();lbReady(false);$('lbVBox').hidden=false;lbDraw(0);v.src=LV.url;$('lbVGo').hidden=true;lbStat('載入影片中…');
    v.onloadeddata=()=>{v.onloadeddata=null;$('lbVGo').hidden=false;lbStat(`影片 ${v.duration.toFixed(1)} 秒${v.duration>30?'，只看前 30 秒':''}`);v.currentTime=0;};v.onerror=()=>{lbStat('這個影片格式瀏覽器播不了，請轉成 MP4（H.264）再試。');};};
  document.querySelectorAll('#lbCx button').forEach(b=>b.onclick=()=>{LV.cx=+b.dataset.v;document.querySelectorAll('#lbCx button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(LV.pose)LV.pose.setOptions({modelComplexity:LV.cx});});
  $('lbVRun').onclick=lbRun;$('lbVStop').onclick=()=>{LV.stop=true;};$('lbVTime').oninput=()=>lbScrubTo(+$('lbVTime').value);
  $('lbMarkA').onclick=()=>{LV.a=LV.at;if(LV.k<LV.a)LV.k=LV.a;if(LV.b<=LV.a)LV.b=Math.min(LV.world.length-1,LV.a+15);lbRebuild();};
  $('lbMarkK').onclick=()=>{LV.k=LV.at;if(LV.k<LV.a)LV.a=LV.k;if(LV.k>LV.b)LV.b=LV.k;lbRebuild();};
  $('lbMarkB').onclick=()=>{LV.b=LV.at;if(LV.b<=LV.a)LV.a=Math.max(0,LV.b-15);if(LV.k>LV.b)LV.k=LV.b;lbRebuild();};
  $('lbMirror').onchange=lbRebuild;$('lbVSave').onclick=lbSave;
  $('lbCopy').onclick=async()=>{const t=$('lbJson'),m=$('lbJMsg');if(!t.value){m.textContent='還沒有自己做的動作';return;}try{await navigator.clipboard.writeText(t.value);m.textContent='已複製';}catch(e){t.focus();t.select();m.textContent='已選取文字，請按 Ctrl+C 複製';}};
  $('lbPaste').onclick=()=>{const g=$('lbJMsg');try{const o=JSON.parse($('lbJson').value),m=o.mocap||o;let n=0;for(const k in m)if(MSLOT[k]&&m[k]&&Array.isArray(m[k].f)){MOCAP[k]=handFix(m[k],k);n++;}saveMocap();lbSaved();lbNames();lbFix();g.textContent=n?`匯入了 ${n} 個動作`:'裡面沒有可用的動作';}catch(e){g.textContent='格式不對：請貼上「複製全部」得到的文字';}};}
LBH.videoFor=lbVideoFor;
