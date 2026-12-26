// 音效：WebAudio 即時合成、環境音、歡呼（音樂在 music.js，素材音效在 bank.js）
import { clamp } from '../core/math.js';
import { S } from '../model/settings.js';
import { WORLD, inMatch } from '../sim/world.js';
import { sndLoad, uiSnd } from './bank.js';
import { audioVol, musicTick, scoreSeen } from './music.js';
import { cam } from '../view/renderer.js';

// 擊球＝短促的「啪」：一段濾波雜訊（皮革拍擊）＋一個快速下滑的低頻（球體的悶響）；扣球再加高頻的爆裂和一點破音
// 聲音會依球在畫面左右、離鏡頭遠近做立體聲和音量
// 2026-12-06 使用者的朋友回報手機上「爆音、有雜音」。手邊沒有那支手機，沒辦法重現；離線量過最吵的組合，原本的峰值大約 0.5，沒有被硬切，所以不是音量破表。
//   照手機上常見的原因做了這幾件事（tests/node/audio-peak.mjs 量峰值和底噪）：
//   - 手機忙著畫 3D 時聲音緩衝會斷斷續續（劈啪聲）：手機改用比較大的緩衝（latencyHint 'playback'，音效會晚一點點）。
//   - 手機喇叭小，扣球、落地那種很低的重低音會破：手機在總線前面切掉 110 Hz 以下。
//   - 場館底噪是一直在放的濾波雜訊，手機上聽起來就是沙沙聲：音量降到原本的六成以下、手機再減半、4 秒才重複一次、主選單不放。
//   - 總線最後加軟性限幅（輸出最大 0.92），同一瞬間最多疊 5 個音效，當保險。
export let AC=null;export let MASTER=null;export let NOISE=null;export let AMB=null;
export function ensureAudio(){if(AC){if(AC.state!=='running'&&AC.resume&&!document.hidden){const p=AC.resume();if(p&&p.catch)p.catch(()=>{});}return;}   /* iPhone 接電話後是 interrupted */ try{AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:COARSE?'playback':'interactive'});}catch(e){return;}
  MASTER=masterBus(AC);
  const n=AC.sampleRate*4,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=sndRnd()*2-1;NOISE=b;ambience();sndLoad('ui');crowdMake();}
// 總線：回傳要接進來的那個節點
export function masterBus(ac){const pre=ac.createGain();pre.gain.value=.5;const cp=ac.createDynamicsCompressor();cp.threshold.value=-20;cp.knee.value=10;cp.ratio.value=8;cp.attack.value=.001;cp.release.value=.12;
  const ws=ac.createWaveShaper(),N=2048,c=new Float32Array(N);for(let i=0;i<N;i++){const x=i/(N-1)*2-1;c[i]=Math.tanh(x*1.6)/Math.tanh(1.6)*.92;}ws.curve=c;   /* 輸出最大 0.92，永遠碰不到滿格 */
  const post=ac.createGain();post.gain.value=1;   /* 壓縮器自己會把小聲的補大約 3 倍，前面降 0.5，合起來比原本略小聲 */let head=pre;if(COARSE){head=ac.createBiquadFilter();head.type='highpass';head.frequency.value=110;head.Q.value=.5;head.connect(pre);}pre.connect(cp);cp.connect(post);post.connect(ws);ws.connect(ac.destination);
  // 體育館的回音：兩段短延遲、去掉高頻，很小聲。沒有的話每一下擊球都像在耳邊的錄音間
  for(const [dt,g,p] of [[.041,.11,-.6],[.067,.08,.6]]){const d=ac.createDelay(.2),l=ac.createBiquadFilter(),v=ac.createGain(),fb=ac.createGain();d.delayTime.value=dt;l.type='lowpass';l.frequency.value=1700;v.gain.value=g;fb.gain.value=.42;head.connect(d);d.connect(l);l.connect(fb);fb.connect(d);l.connect(v);
    if(ac.createStereoPanner){const s=ac.createStereoPanner();s.pan.value=p;v.connect(s);s.connect(pre);}else v.connect(pre);}
  head.mix=ws;   /* 音樂直接接在最後的軟性限幅前面，不經過壓縮器：音樂不會把擊球聲壓扁 */return head;}
const COARSE=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;   // 手機、平板（喇叭小，底噪聽起來像雜訊）
// 聲音用自己的亂數：不動到遊戲共用的 Math.random，固定種子的測試才不會因為多播一聲就整場不一樣
let sndSeed=Date.now()|0;
export const sndRnd=()=>{sndSeed=sndSeed+0x6D2B79F5|0;let t=Math.imul(sndSeed^sndSeed>>>15,1|sndSeed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let recent=[];
export function spot3(){try{if(typeof cam==='undefined'||!WORLD.ball)return{pan:0,vol:1};const v=new THREE.Vector3(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z),dist=cam.position.distanceTo(v);v.project(cam);
  return{pan:clamp(v.x*.8,-.9,.9),vol:clamp(1.25-dist/22,.35,1)};}catch(e){return{pan:0,vol:1};}}
// 音效音量：設定 80 是原本的大小（S.sfxVol，見 music.js）
export const sfxGain=()=>S.sound?Math.pow(audioVol('sfxVol')/80,2):0;
export function out(vol,pan){const g=AC.createGain();g.gain.value=vol*sfxGain();let node=g;if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(MASTER);}else g.connect(MASTER);return node;}
export function nz(dst,t,dur,type,f,q,peak,att=.002){const s=AC.createBufferSource();s.buffer=NOISE;s.playbackRate.value=.9+sndRnd()*.2;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;
  const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,sndRnd());s.stop(t+dur+.02);}
export function tn(dst,t,f0,f1,dur,peak,type='sine'){const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+.003);g.gain.exponentialRampToValueAtTime(.001,t+Math.max(dur,.01));o.connect(g);g.connect(dst);o.start(t);o.stop(t+dur+.02);}
export function play(fn,vol=1,pos=true){if(!S.sound||!AC||!NOISE||typeof document!=='undefined'&&document.hidden)return;   /* 背景分頁時聲音停住，不擋的話回來會一次全部響 */
  const now=AC.currentTime;recent=recent.filter(x=>now-x<.06);if(recent.length>=5)return;recent.push(now);   /* 同一瞬間疊太多只會糊成一團爆音 */
  const p=pos?spot3():{pan:0,vol:1},d=out(vol*p.vol,p.pan);fn(d,AC.currentTime+.005);}
export function beep(f,d=.08,type='square',v=.07){play((o,t)=>tn(o,t,f,f,d,v,type),1,false);}
// 力道 0～1：觸發點沒有傳力道，自己看球速。上一格的球速＝飛過來多快（接球用），現在的球速＝打出去多快（扣球、發球用）
let ballV=0;
const ballNow=()=>{const b=WORLD.ball;return b&&!b.held?Math.hypot(b.vx||0,b.vy||0,b.vz||0):0;};
export const forceOf=(v,lo,hi)=>clamp((v-lo)/(hi-lo),0,1);
const F_IN=()=>forceOf(Math.max(ballV,ballNow()),5,22),F_OUT=()=>forceOf(ballNow(),10,25);
const vary=()=>.94+sndRnd()*.12;   // 每一下音高差一點點，連續聽才不像同一個錄音
// 五種擊球的差別：墊球＝悶而厚（前臂）；托球＝又輕又高的兩下（手指）；扣球＝先「啪」再重低音；攔網＝兩隻手掌硬碰硬、沒有重低音；落地＝最低沉、帶木地板的共鳴
// 每種擊球的音量 [最輕, 最重]：照量出來的響度配的（tests/node/audio.mjs 會檢查順序：重扣 > 攔死 > 重落地 > 重墊 > 托球）
export const HIT_LV={spike:[1.46,2.52],sup:[2.23,2.46],stuff:[0.41,0.41],floor:[0.53,0.47],hit:[0.92,0.7],block:[1.96,2.9],set:[1.56,1.56]};
const lvOf=(n,k)=>HIT_LV[n][0]+(HIT_LV[n][1]-HIT_LV[n][0])*k;
export const SFX={
  hit:(k=F_IN())=>play((o,t)=>{const r=vary();nz(o,t,.05+.05*k,'lowpass',650+900*k,.8,.55+.6*k);tn(o,t,(175+40*k)*r,72,.1+.06*k,.4+.4*k);if(k>.35)nz(o,t,.02,'bandpass',1900,1.1,.5*k);},lvOf('hit',k)),
  set:()=>play((o,t)=>{const r=vary();nz(o,t,.022,'bandpass',2700*r,1.8,.5);nz(o,t+.016,.026,'bandpass',3300*r,2,.36);tn(o,t,430*r,300,.05,.16);tn(o,t+.016,480*r,330,.045,.1);},lvOf('set',0)),
  // 扣球：越重，爆裂聲越亮、低音越沉越長
  spike:(k=F_OUT())=>play((o,t)=>{const r=vary();nz(o,t,.05+.03*k,'highpass',2100-600*k,.7,.85+.5*k,.001);nz(o,t,.08+.05*k,'bandpass',1250*r,.8,.8+.35*k,.001);tn(o,t,140*r,45,.14+.05*k,.55+.3*k);},lvOf('spike',k)),
  // 完美扣球：再多一層更重的低頻和場館裡的尾音
  sup:(k=F_OUT())=>play((o,t)=>{const r=vary();nz(o,t,.08,'highpass',1500,.7,1.35,.001);nz(o,t,.15,'bandpass',1050*r,.7,1.15,.001);tn(o,t+.004,128*r,38,.24+.08*k,.6);tn(o,t+.004,256*r,90,.07,.25,'triangle');nz(o,t+.03,.4,'bandpass',900,.5,.24);},lvOf('sup',k)),
  // 攔網：兩隻手掌前後差一點點碰到球，中頻、短、硬
  block:(k=F_IN())=>play((o,t)=>{const r=vary();nz(o,t,.032,'bandpass',1150*r,1.6,.9+.5*k,.001);nz(o,t+.011,.04,'bandpass',1700*r,1.8,.6+.4*k,.001);tn(o,t,(310+60*k)*r,170,.06,.4+.2*k,'triangle');},lvOf('block',k)),
  // 攔死：同樣的手掌聲，後面接球被壓下去的重音
  stuff:()=>play((o,t)=>{const r=vary();nz(o,t,.04,'bandpass',1150*r,1.4,1.4,.001);nz(o,t+.011,.05,'bandpass',1700*r,1.6,1,.001);tn(o,t,330*r,150,.07,.55,'triangle');tn(o,t+.02,120*r,42,.24,.95);nz(o,t+.05,.3,'lowpass',420,.7,.4);},lvOf('stuff',0)),
  // 球掛網：網子沙沙晃動
  net:()=>play((o,t)=>{for(let i=0;i<5;i++)nz(o,t+i*.035,.06,'bandpass',600+i*90,2,.35*(1-i*.15));},1),
  // 球落地：地板的悶響＋木地板共鳴（210、335 Hz）；越快越重
  floor:(k=forceOf(ballNow(),4,22))=>play((o,t)=>{const r=vary();tn(o,t,(96+16*k)*r,40,.15+.12*k,.55+.5*k);tn(o,t,210*r,200,.06+.05*k,.16+.2*k);tn(o,t,335*r,325,.05,.08+.12*k);nz(o,t,.035+.03*k,'lowpass',600+500*k,.7,.45+.35*k);},lvOf('floor',k)),
  // 球鞋摩擦地板（飛撲、落地）
  squeak:()=>play((o,t)=>tn(o,t,2600+sndRnd()*700,1900,.07,.12,'triangle'),1),
  // 哨音：兩個接近的高頻加顫音
  whistle:()=>play((o,t)=>{[2850,3180].forEach(f=>{const os=AC.createOscillator(),lfo=AC.createOscillator(),lg=AC.createGain(),g=AC.createGain();os.frequency.value=f;lfo.frequency.value=28;lg.gain.value=90;lfo.connect(lg);lg.connect(os.frequency);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.11,t+.02);g.gain.setValueAtTime(.11,t+.42);g.gain.exponentialRampToValueAtTime(.001,t+.5);os.connect(g);g.connect(o);os.start(t);lfo.start(t);os.stop(t+.52);lfo.stop(t+.52);});},1,false),
  point:()=>{SFX.whistle();cheer();},
  // 場上叫球、切換選項；在選單裡（裝卡、配點）換成介面音效
  call:()=>{if(!inMatch())return uiSnd('equip');play((o,t)=>tn(o,t,880,880,.06,.14,'triangle'),1,false);},
  talent:()=>uiSnd('level')};
// 場館環境音：很低的人聲底噪；得分時短暫歡呼
export function ambience(){try{const s=AC.createBufferSource();s.buffer=NOISE;s.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=420;f.Q.value=.3;AMB=AC.createGain();AMB.gain.value=ambVol();s.connect(f);f.connect(AMB);AMB.connect(MASTER);s.start();}catch(e){}}
export function ambVol(){return (WORLD.state==='menu'?0:COARSE?.001:.002)*sfxGain();}
// 每格呼叫：進出主選單時底噪慢慢開關（不要突然出現或消失）
export function ambTick(){ballV=ballNow();try{musicTick();}catch(e){}if(!AMB||!AC)return;const v=ambVol();if(Math.abs(AMB._v-v)>1e-4||AMB._v===undefined){AMB._v=v;AMB.gain.setTargetAtTime(v,AC.currentTime,.4);}}
// ── 歡呼：像一群人，不是雜訊 ──
// 做法：幾十個「人」各自一個帶鋸齒的嗓音（男低女高、起音和結束時間都不一樣、音高先升後降），經過母音的共振（啊、欸、喔），再加零零落落的拍手。
// 用離線算圖先做好兩段放著（不佔主執行緒），得分時直接播：yay＝我方得分；ooh＝對方得分（短、低、沒有拍手）。還沒做好時用舊的雜訊版
export const CROWD={yay:null,ooh:null,busy:false};
const VOWEL=[[[800,1],[1250,.6],[2700,.25]],[[520,1],[1850,.5],[2600,.25]],[[480,1],[880,.6],[2500,.12]]];   // 啊、欸、喔
export function crowdRender(kind,sr){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OC)return Promise.resolve(null);const yay=kind==='yay',len=yay?2.6:1.5,ac=new OC(2,Math.round(len*sr),sr),R=sndRnd,mst=ac.createGain();mst.gain.value=1;mst.connect(ac.destination);
  const n=Math.round(sr*.5),nb=ac.createBuffer(1,n,sr),nd=nb.getChannelData(0);for(let i=0;i<n;i++)nd[i]=R()*2-1;
  const grp=(yay?[0,0,1,2]:[2,2]).map((v,i,A)=>{const inp=ac.createGain(),o=ac.createGain();o.gain.value=1;for(const [f,g] of VOWEL[v]){const b=ac.createBiquadFilter(),q=ac.createGain();b.type='bandpass';b.frequency.setValueAtTime(f*.82,0);b.frequency.linearRampToValueAtTime(f*(.98+R()*.08),.28);b.frequency.linearRampToValueAtTime(f*.85,len);b.Q.value=5;q.gain.value=g;inp.connect(b);b.connect(q);q.connect(o);}
    if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=A.length>1?(i/(A.length-1)*2-1)*.7:0;o.connect(p);p.connect(mst);}else o.connect(mst);return inp;});
  const N=yay?34:16;for(let i=0;i<N;i++){const fem=R()<.45,f0=(fem?250+R()*130:125+R()*90)*(yay?1.12:.92),t0=R()*R()*.35,d=Math.min(len-t0-.05,(yay?1.1:.55)+R()*(yay?1.2:.6)),o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();o.type='sawtooth';
    o.frequency.setValueAtTime(f0*(yay?.8:1.05),t0);o.frequency.linearRampToValueAtTime(f0*(yay?1.15+R()*.15:1),t0+.18+R()*.15);o.frequency.linearRampToValueAtTime(f0*(yay?.95:.72),t0+d);l.frequency.value=4.5+R()*3;lg.gain.value=f0*.018;l.connect(lg);lg.connect(o.frequency);
    const v=(.5+R()*.5)*.16;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.06+R()*.12);g.gain.setValueAtTime(v*.85,t0+d*.55);g.gain.linearRampToValueAtTime(0,t0+d);o.connect(g);g.connect(grp[i%grp.length]);
    const br=ac.createBufferSource(),bg=ac.createGain();br.buffer=nb;br.loop=true;bg.gain.value=.1;br.connect(bg);bg.connect(g);br.start(t0,R()*.4);br.stop(t0+d);   /* 每個人的氣音 */
    o.start(t0);l.start(t0);o.stop(t0+d+.01);l.stop(t0+d+.01);}
  if(yay)for(let i=0;i<14;i++){const f=1100+R()*1100,iv=.17+R()*.09,p0=(R()*2-1)*.8,v=.12+R()*.12;for(let t=.25+R()*.35;t<len-.35;t+=iv*(.9+R()*.2)){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),k=v*Math.min(1,(len-.2-t)/1.2);s.buffer=nb;b.type='bandpass';b.frequency.value=f;b.Q.value=1.4;g.gain.setValueAtTime(k,t);g.gain.exponentialRampToValueAtTime(.0008,t+.045);s.connect(b);b.connect(g);if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=p0;g.connect(p);p.connect(mst);}else g.connect(mst);s.start(t,R()*.4,.05);}}
  return new Promise(ok=>{ac.oncomplete=e=>ok(e.renderedBuffer);const p=ac.startRendering();if(p&&p.then)p.then(ok,()=>ok(null));}).then(b=>{if(!b)return null;let pk=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a;}}   /* 峰值統一 0.8，最後 0.25 秒淡出 */
    const F=Math.round(sr*.25);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=.8/(pk||1)*Math.min(1,(d.length-1-i)/F);}return b;});}
export async function crowdMake(){if(CROWD.busy||CROWD.yay||!AC)return;CROWD.busy=true;try{const sr=Math.min(44100,AC.sampleRate);CROWD.yay=await crowdRender('yay',sr);CROWD.ooh=await crowdRender('ooh',sr);}catch(e){}CROWD.busy=false;}
// 我方得分歡呼大聲，對方得分只有短短的「喔」；分不出來（訓練、試播）就當我方
export function cheer(k){if(!S.sound||!AC||!NOISE||document.hidden)return;if(!k){const a=scoreSeen(),b=WORLD.score,m=WORLD.ME||0;k=a&&b&&b[1-m]>a[1-m]&&b[m]===a[m]?'ooh':'yay';}const cb=CROWD[k];
  if(cb){const s=AC.createBufferSource();s.buffer=cb;s.playbackRate.value=.95+sndRnd()*.1;s.connect(out((k==='yay'?.42:.3)*(COARSE?.75:1),0));s.start(AC.currentTime+.08);return;}
  const t=AC.currentTime,d=out(1,0),s=AC.createBufferSource();s.buffer=NOISE;s.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=.4;
  const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(COARSE?.09:.13,t+.25);g.gain.exponentialRampToValueAtTime(.001,t+1.8);s.connect(f);f.connect(g);g.connect(d);s.start(t);s.stop(t+1.9);}
