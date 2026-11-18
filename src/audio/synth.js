// 音效：WebAudio 即時合成、環境音、歡呼
import { clamp } from '../core/math.js';
import { S } from '../model/settings.js';
import { WORLD } from '../sim/world.js';
import { cam } from '../view/renderer.js';

// 擊球＝短促的「啪」：一段濾波雜訊（皮革拍擊）＋一個快速下滑的低頻（球體的悶響）；扣球再加高頻的爆裂和一點破音
// 聲音會依球在畫面左右、離鏡頭遠近做立體聲和音量
export let AC=null;export let MASTER=null;export let NOISE=null;export let AMB=null;
export function ensureAudio(){if(AC){if(AC.state==='suspended')AC.resume();return;}try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  MASTER=AC.createDynamicsCompressor();MASTER.threshold.value=-14;MASTER.ratio.value=4;MASTER.connect(AC.destination);
  const n=AC.sampleRate*1.5,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;NOISE=b;ambience();}
export function spot3(){try{if(typeof cam==='undefined'||!WORLD.ball)return{pan:0,vol:1};const v=new THREE.Vector3(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z),dist=cam.position.distanceTo(v);v.project(cam);
  return{pan:clamp(v.x*.8,-.9,.9),vol:clamp(1.25-dist/22,.35,1)};}catch(e){return{pan:0,vol:1};}}
export function out(vol,pan){const g=AC.createGain();g.gain.value=vol*(+S.sound||0);let node=g;if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(MASTER);}else g.connect(MASTER);return node;}
export function nz(dst,t,dur,type,f,q,peak,att=.002){const s=AC.createBufferSource();s.buffer=NOISE;s.playbackRate.value=.9+Math.random()*.2;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;
  const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,Math.random());s.stop(t+dur+.02);}
export function tn(dst,t,f0,f1,dur,peak,type='sine'){const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(peak,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(dst);o.start(t);o.stop(t+dur+.02);}
export function play(fn,vol=1,pos=true){if(!S.sound||!AC||!NOISE)return;const p=pos?spot3():{pan:0,vol:1},d=out(vol*p.vol,p.pan);fn(d,AC.currentTime+.005);}
export function beep(f,d=.08,type='square',v=.07){play((o,t)=>tn(o,t,f,f,d,v,type),1,false);}
export const SFX={
  // 接球（前臂墊球）：悶、厚
  hit:()=>play((o,t)=>{nz(o,t,.07,'lowpass',1100,.8,.9);tn(o,t,170,70,.12,.55);nz(o,t,.025,'bandpass',2400,1.2,.25);},1),
  // 舉球（手指）：輕、短、兩下
  set:()=>play((o,t)=>{nz(o,t,.035,'bandpass',1700,1.5,.5);nz(o,t+.012,.03,'bandpass',2200,2,.3);tn(o,t,260,140,.06,.15);},.85),
  // 扣球：爆裂＋低頻重擊
  spike:()=>play((o,t)=>{nz(o,t,.05,'highpass',1800,.7,1);nz(o,t,.13,'lowpass',700,.9,1);tn(o,t,140,45,.18,.9);},1.15),
  // 完美扣球：再多一層更重的低頻和尾音
  sup:()=>play((o,t)=>{nz(o,t,.06,'highpass',1500,.7,1.1);nz(o,t,.18,'lowpass',600,.8,1.1);tn(o,t,120,38,.26,1);nz(o,t+.03,.35,'bandpass',900,.6,.18);},1.3),
  // 攔網：手掌拍擊＋球彈開
  block:()=>play((o,t)=>{nz(o,t,.06,'bandpass',1300,1,.9);tn(o,t,200,90,.1,.5);},1),
  stuff:()=>play((o,t)=>{nz(o,t,.08,'bandpass',1100,.9,1.1);tn(o,t,160,50,.2,.9);nz(o,t+.05,.25,'lowpass',400,.7,.4);},1.2),
  // 球掛網：網子沙沙晃動
  net:()=>play((o,t)=>{for(let i=0;i<5;i++)nz(o,t+i*.035,.06,'bandpass',600+i*90,2,.35*(1-i*.15));},1),
  // 球落地：地板的悶響
  floor:()=>play((o,t)=>{tn(o,t,110,48,.16,.8);nz(o,t,.05,'lowpass',900,.8,.6);},1),
  // 球鞋摩擦地板（飛撲、落地）
  squeak:()=>play((o,t)=>tn(o,t,2600+Math.random()*700,1900,.07,.07,'triangle'),1),
  // 哨音：兩個接近的高頻加顫音
  whistle:()=>play((o,t)=>{[2850,3180].forEach(f=>{const os=AC.createOscillator(),lfo=AC.createOscillator(),lg=AC.createGain(),g=AC.createGain();os.frequency.value=f;lfo.frequency.value=28;lg.gain.value=90;lfo.connect(lg);lg.connect(os.frequency);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.11,t+.02);g.gain.setValueAtTime(.11,t+.42);g.gain.exponentialRampToValueAtTime(.001,t+.5);os.connect(g);g.connect(o);os.start(t);lfo.start(t);os.stop(t+.52);lfo.stop(t+.52);});},1,false),
  point:()=>{SFX.whistle();cheer();},
  call:()=>play((o,t)=>tn(o,t,880,880,.06,.08,'triangle'),1,false),
  talent:()=>{}};
// 場館環境音：很低的人聲底噪；得分時短暫歡呼
export function ambience(){try{const s=AC.createBufferSource();s.buffer=NOISE;s.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=500;f.Q.value=.6;AMB=AC.createGain();AMB.gain.value=.028*(+S.sound||0);s.connect(f);f.connect(AMB);AMB.connect(MASTER);s.start();}catch(e){}}
export function cheer(){if(!S.sound||!AC||!NOISE)return;const t=AC.currentTime,d=out(1,0),s=AC.createBufferSource();s.buffer=NOISE;s.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=.4;
  const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.25);g.gain.exponentialRampToValueAtTime(.001,t+1.8);s.connect(f);f.connect(g);g.connect(d);s.start(t);s.stop(t+1.9);}
