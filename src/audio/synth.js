// 音效播放：總線、先算好的音色、左右和遠近、比賽裡用的 SFX（音色配方在 recipes.js，自動觸發的在 watch.js，介面聲在 bank.js，歡呼在 crowd.js）
// 沒有背景音樂（2026-12-27 使用者：背景音樂拿掉）；全部用程式算出來，不下載任何聲音檔
import { clamp } from '../core/math.js';
import { M, BR } from '../data/court.js';
import { S } from '../model/settings.js';
import { MATCH } from '../sim/modes/config.js';
import { gameOver } from '../sim/rules/rally.js';
import { WORLD, inMatch } from '../sim/world.js';
import { uiSnd } from './bank.js';
import { cheer, crowdMake } from './crowd.js';
import { dspNew } from './dsp.js';
import { SND, SND_ORDER } from './recipes.js';
import { watchTick } from './watch.js';
import { cam } from '../view/renderer.js';

export let AC=null;export let MASTER=null;export let NOISE=null;export let AMB=null;
export const COARSE=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;   // 手機、平板
// 手機用比較大的緩衝（latencyHint 'playback'）：忙著畫 3D 時才不會斷斷續續、劈啪響（2026-12-06 朋友回報手機有雜音）
export function ensureAudio(){if(AC){if(AC.state!=='running'&&AC.resume&&!document.hidden){const p=AC.resume();if(p&&p.catch)p.catch(()=>{});}return;}   /* iPhone 接電話後是 interrupted */ try{AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:COARSE?'playback':'interactive'});}catch(e){return;}
  MASTER=masterBus(AC);
  const n=AC.sampleRate*4,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=sndRnd()*2-1;NOISE=b;ambience();sndWarm();crowdMake();}

// ── 總線 ──
//   大聲的（擊球、哨音、大招）→ 壓縮器 ┐　只管很多聲音疊在一起的時候。門檻不能低、反應不能快：不然扣球最前面那聲「啪」會被壓掉 8 dB（量過）
//   小聲的（鞋聲、介面、底噪）─────────┼→ 軟性限幅（最大 0.885，也就是 −1 dBFS 以下）→ 喇叭
//   場館殘響 ─────────────────────────┘
//   小聲的不經過壓縮器：重扣那一下不會把鞋聲、底噪一起壓掉。回傳大聲的入口，.soft＝小聲的入口，.rev＝殘響的入口
export function masterBus(ac){const sum=ac.createGain(),ws=ac.createWaveShaper(),N=4097,c=new Float32Array(N);sum.gain.value=.5;   /* 曲線的橫軸是 ±2，先減半送進去 */
  for(let i=0;i<N;i++){const x=(i/(N-1)*2-1)*2,a=Math.abs(x);c[i]=Math.sign(x)*(a<.62?a:.62+.265*Math.tanh((a-.62)/.265));}ws.curve=c;sum.connect(ws);ws.connect(ac.destination);
  const cp=ac.createDynamicsCompressor(),post=ac.createGain();cp.threshold.value=-4;cp.knee.value=4;cp.ratio.value=8;cp.attack.value=.012;cp.release.value=.12;post.gain.value=.78;   /* 壓縮器會自己把整體補大約 2 dB，這裡扣回來 */cp.connect(post);post.connect(sum);
  const cut=()=>{if(!COARSE)return null;const h=ac.createBiquadFilter();h.type='highpass';h.frequency.value=105;h.Q.value=.6;return h;};   /* 手機喇叭放很低的重低音會破，先切掉 */
  const head=ac.createGain(),soft=ac.createGain(),h1=cut(),h2=cut();if(h1){head.connect(h1);h1.connect(cp);soft.connect(h2);h2.connect(sum);}else{head.connect(cp);soft.connect(sum);}
  // 場館：空的木地板體育館。前 60 毫秒是牆和天花板的幾個早期反射，後面越來越暗的尾巴
  const rev=ac.createConvolver(),wet=ac.createGain();rev.buffer=roomIR(ac,COARSE?.5:1.15);wet.gain.value=.4;rev.connect(wet);wet.connect(sum);head.wet=wet;
  head.soft=soft;head.rev=rev;return head;}
export function roomIR(ac,sec){const sr=ac.sampleRate,n=Math.round(sr*sec),b=ac.createBuffer(2,n,sr);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let y=0,z=0;const t0=sr*.018;
    for(let i=0;i<n;i++){const t=i/sr,k=Math.exp(-t*7)*.55+.13;y+=(sndRnd()*2-1-y)*k;z+=(y-z)*.04;d[i]=i<t0?0:(y-z)*Math.exp(-t*(6.2/sec))*Math.min(1,(i-t0)/(sr*.03))*Math.min(1,(n-1-i)/(sr*.05));}
    for(let i=0;i<9;i++){const p=Math.round(sr*(.013+.052*(i+sndRnd())/9)),g=(.5-.04*i)*(sndRnd()<.5?-1:1);for(let j=0;j<24&&p+j<n;j++)d[p+j]+=g*Math.exp(-j/7);}}return b;}

// 聲音用自己的亂數：不動到遊戲共用的 Math.random，固定種子的測試才不會因為多播一聲就整場不一樣
let sndSeed=Date.now()|0;
export const sndRnd=()=>{sndSeed=sndSeed+0x6D2B79F5|0;let t=Math.imul(sndSeed^sndSeed>>>15,1|sndSeed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

// ── 先算好的音色 ──
// 每個音效有好幾個版本（SND[名稱].n），開聲音之後趁空檔慢慢算好；還沒算到就要用，當場算一個（短音效約 1～4 毫秒）
export const BANK={};let bakeQ=[],bakeJ=null,bakeT=0;
export const SND_REF=-8;   // lv 是 0 的音效（完美扣球）的響度
function sndJob(k,i){const s=SND[k],sr=Math.min(48000,AC.sampleRate),ch=[];for(let c=0;c<(s.st?2:1);c++){const d=dspNew(sr,s.sec,(sndRnd()*1e9|0)+i*7919);s.mk(d);d.end(.9);ch.push(d);}
  return{k,ops:ch.flatMap(d=>d.ops),n:0,done(){const b=AC.createBuffer(ch.length,ch[0].out.length,sr);ch.forEach((d,c)=>b.getChannelData(c).set(d.out));(BANK[k]||(BANK[k]={L:[],last:-1})).L.push({b,g:Math.pow(10,(s.lv+SND_REF-sndLoud(ch,sr))/20)});}};}
// 響度：人耳加權（低音打折、高音加分）後最大聲的 50 毫秒。照這個配音量，每個版本聽起來一樣大
export function sndLoud(ch,sr){const W=Math.round(sr*.05),a=1-Math.exp(-2*Math.PI*60/sr),h=1-Math.exp(-2*Math.PI*1700/sr),n=ch[0].out.length,E=new Float32Array(Math.ceil(n/240)+1);for(const c of ch){const x=c.out;let l=0,m=0;for(let i=0;i<n;i++){l+=a*(x[i]-l);const y=x[i]-l;m+=h*(y-m);const z=y+(y-m)*.58;E[i/240|0]+=z*z/ch.length;}}
  const w=Math.max(1,Math.round(W/240));let s=0,b=0;for(let i=0;i<E.length;i++){s+=E[i];if(i>=w)s-=E[i-w];if(s>b)b=s;}return 10*Math.log10(b/(w*240)+1e-12);}
export function sndWarm(){const add=k=>{const n=SND[k].n,m=COARSE?Math.ceil(n/2):n;for(let i=BANK[k]?BANK[k].L.length:0;i<m;i++)bakeQ.push([k,i]);};bakeQ=[];SND_ORDER.forEach(add);for(const k in SND)if(!SND_ORDER.includes(k))add(k);
  if(!bakeT)bakeT=setTimeout(sndBake,30);}
// 一次只算幾毫秒，算不完下次再算：畫面不會頓
function sndBake(){bakeT=0;if(!AC)return;const t=performance.now(),lim=inMatch()?2:4;while(performance.now()-t<lim){if(!bakeJ){const q=bakeQ.shift();if(!q)return;bakeJ=sndJob(q[0],q[1]);}if(bakeJ.n<bakeJ.ops.length)bakeJ.ops[bakeJ.n++]();else{bakeJ.done();bakeJ=null;}}
  bakeT=setTimeout(sndBake,16);}
function sndPick(k){let B=BANK[k];if(!B||!B.L.length){const j=sndJob(k,0);j.ops.forEach(o=>o());j.done();B=BANK[k];}
  const n=B.L.length;let i=n>1?Math.floor(sndRnd()*(n-1)):0;if(n>1&&i>=B.last&&B.last>=0)i++;B.last=i;return B.L[i];}   // 不會連續兩次用同一個版本

// ── 左右和遠近 ──
const SP0={pan:0,vol:1,d:4};
export function spotAt(x,y,z){try{if(!inMatch()||!cam)return SP0;const e=cam.matrixWorldInverse.elements,a=e[0]*x+e[4]*y+e[8]*z+e[12],b=e[1]*x+e[5]*y+e[9]*z+e[13],c=e[2]*x+e[6]*y+e[10]*z+e[14],d=Math.hypot(a,b,c);
  return d>=0?{pan:clamp(a/(Math.abs(c)+4)*.95,-.85,.85),vol:clamp(1.3-d/22,.32,1),d}:SP0;}catch(e){return SP0;}}
export const spotBall=()=>WORLD.ball?spotAt(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z):SP0;

// ── 播放 ──
// 音效音量：設定 80 是原本的大小（S.sfxVol 0～100，沒設過當 80）
export const sfxGain=()=>{if(!S.sound)return 0;const v=S.sfxVol===undefined?80:+S.sfxVol;return Math.pow((v>=0?Math.min(100,v):80)/80,2);};
export const VOX=new Set();const VOX_MAX=COARSE?16:28,lastAt={};
// k＝音效名稱；vol＝倍率；at＝位置（spotAt 的結果，不給就是正中間）；wait＝幾秒後；pri＝重要程度（0 鞋聲、介面，1 一般，2 擊球）：聲音太多時先丟不重要的
export function sndPlay(k,{vol=1,at=SP0,wait=0,pri=1,rate=0}={}){const G=sfxGain();if(!(G>0)||!AC||!NOISE||!SND[k]||typeof document!=='undefined'&&document.hidden)return null;   /* 背景分頁時聲音停住，不擋的話回來會一次全部響 */
  const now=AC.currentTime;if(!wait&&now-(lastAt[k]??-1)<.03)return null;if(!wait)lastAt[k]=now;   /* 同一瞬間同一種只響一次 */
  if(VOX.size>=VOX_MAX-(pri?0:8)){let w=null;for(const v of VOX)if(v.pri<pri&&(!w||v.pri<w.pri))w=v;if(!w)return null;w.stop();}
  const B=sndPick(k),s=AC.createBufferSource(),g=AC.createGain(),L=[s,g];s.buffer=B.b;const tone=SND[k].st||k[0]==='u'||k[0]==='w';s.playbackRate.value=(1+(sndRnd()*2-1)*(tone?.004:.045))*(rate||1);   /* 有音高的只差一點點，不然會走音 */
  g.gain.value=B.g*vol*at.vol*G*(1+(sndRnd()*2-1)*(tone?.05:.11));let o=s;
  if(at.d>10){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=16000*Math.exp(-(at.d-10)/12);f.Q.value=.5;o.connect(f);o=f;L.push(f);}   /* 遠的聲音比較悶 */
  o.connect(g);const bus=pri?MASTER:MASTER.soft;if(at.pan&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=at.pan;g.connect(p);p.connect(bus);L.push(p);}else g.connect(bus);
  const rv=SND[k].rev;if(rv){const r=AC.createGain();r.gain.value=rv*(.7+Math.min(1,at.d/22)*.9);g.connect(r);r.connect(MASTER.rev);L.push(r);}   /* 越遠殘響比例越高 */
  const v={k,pri,stop(){try{g.gain.setTargetAtTime(0,AC.currentTime,.008);s.stop(AC.currentTime+.05);}catch(e){}VOX.delete(v);}};s.onended=()=>{VOX.delete(v);for(const x of L)try{x.disconnect();}catch(e){}};
  VOX.add(v);s.start(now+wait+(wait?0:.002));return v;}

// ── 力道 ──
// 觸發點沒有傳力道，自己看球速（公尺／秒）。上一格的球速＝飛過來多快（接球用），現在的球速＝打出去多快（扣球、發球用）
let ballV=0;
const ballNow=()=>{const b=WORLD.ball;return b&&!b.held?Math.hypot(b.vx||0,b.vy||0,b.vz||0):0;};
export const forceOf=(v,lo,hi)=>clamp((v-lo)/(hi-lo),0,1);
// 範圍照電腦對打 36 分鐘量到的球速分布：扣球中間值 18、最快 27 左右；完美扣球中間值 27
const F_IN=()=>forceOf(Math.max(ballV,ballNow()),6,28),F_OUT=()=>forceOf(ballNow(),11,28);
// 依力道選音色（L＝由輕到重），同一級裡面再差 4 分貝
function byForce(L,cut,k,vol=1){let i=0;while(i<cut.length&&k>=cut[i])i++;const a=i?cut[i-1]:0,z=i<cut.length?cut[i]:1;sndPlay(L[i],{at:spotBall(),pri:2,vol:vol*Math.pow(10,((k-a)/(z-a||1)*4-2)/20)});}
const ballSndAt=(k,vol=1)=>sndPlay(k,{at:spotBall(),pri:2,vol});
// 哨音；whAt＝上一次吹的時間（剛吹過就不再吹發球哨）
export let whAt=-1e9;
export function blowWh(k,o){whAt=performance.now();sndPlay(k,{pri:2,...o});}
// 這一局打完，整場比賽就結束了嗎（一局制，或再贏這一局就夠了）
export const matchEnds=()=>{const n=MATCH.sets||1,w=WORLD.score[0]>WORLD.score[1]?0:1;return n<=1||((WORLD.sets||[0,0])[w]|0)+1>=Math.ceil(n/2);};
export const SFX={
  hit:(k=F_IN())=>byForce(['hit0','hit1'],[.45],k),
  set:()=>ballSndAt('set'),
  tip:()=>ballSndAt('tip'),
  palm:()=>ballSndAt('palm'),                       // 平飄、站著發球
  knock:()=>ballSndAt('knock'),                     // 被重扣打飛
  spike:(k=F_OUT())=>byForce(['spike0','spike1','spike2'],[.3,.68],k),
  sup:(k=F_OUT())=>ballSndAt('sup',.84+.16*k),      // 完美扣球
  block:(k=F_IN())=>byForce(['block0','block1'],[.55],k),
  stuff:()=>ballSndAt('stuff'),
  net:()=>ballSndAt('net'),
  // 比賽中球落地：場內是木地板，場外比較乾
  floor:(k=forceOf(ballNow(),6,30))=>{const b=WORLD.ball;if(inMatch()&&b&&(Math.abs(b.x)>M.half+BR||Math.abs(b.z)>M.wid+BR))ballSndAt('out',.6+.4*k);else byForce(['floor0','floor1'],[.4],k);},
  // 球彈來彈去（得分後）、碰到牆、網柱、人：v＝撞上去的速度
  bounce:(v=5,kind='floor')=>{const k=clamp(v/9,.08,1);if(kind==='floor')ballSndAt(k>.85?'floor1':'floor0',k>.85?.6:Math.pow(k,1.1)*1.15);else ballSndAt(kind,Math.pow(k,1.2));},
  whistle:()=>blowWh('whServe'),
  // 得分：哨音長短看是一般得分、這一局結束、還是整場結束
  point:()=>{blowWh(inMatch()&&gameOver()?matchEnds()?'whGame':'whSet':'whPoint');cheer();},
  // 場上叫球、切換選項；在選單裡（裝卡、配點）換成帶上技能的聲音
  call:()=>inMatch()?sndPlay('uTab',{pri:0,vol:1.5}):uiSnd('equip'),
  talent:()=>uiSnd('level')};

// 場館環境音：很低的空調底噪
export function ambience(){try{const s=AC.createBufferSource();s.buffer=NOISE;s.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=420;f.Q.value=.3;AMB=AC.createGain();AMB.gain.value=ambVol();s.connect(f);f.connect(AMB);AMB.connect(MASTER.soft);s.start();}catch(e){}}
export function ambVol(){return (WORLD.state==='menu'?0:COARSE?.0014:.0028)*sfxGain();}
// 每格呼叫：看場上發生什麼事（watch.js）；進出主選單時底噪慢慢開關（不要突然出現或消失）
export function ambTick(){if(!AC||!MASTER)return;try{watchTick();}catch(e){}ballV=ballNow();if(!AMB)return;const v=ambVol();if(Math.abs(AMB._v-v)>1e-4||AMB._v===undefined){AMB._v=v;AMB.gain.setTargetAtTime(v,AC.currentTime,.4);}}
