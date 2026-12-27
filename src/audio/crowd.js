// 歡呼：場館是空的，只有場上隊友和場邊幾個人在喊，不是滿場觀眾
// 做法：十幾個「人」各自一個帶鋸齒的嗓音（男低女高、起音和結束時間都不一樣、音高先升後降），經過母音的共振（啊、欸、喔），再加幾個人零零落落的拍手。
// 用離線算圖先做好兩段放著（不佔主執行緒），得分時直接播：yay＝我方得分；ooh＝對方得分（短、低、沒有拍手）。還沒做好就先不出聲
import { S } from '../model/settings.js';
import { WORLD } from '../sim/world.js';
import { SND } from './recipes.js';
import { AC, BANK, SND_REF, sndLoud, sndPlay, sndRnd } from './synth.js';
import { scoreSeen } from './watch.js';

let crowdBusy=false;
const VOWEL=[[[800,1],[1250,.6],[2700,.25]],[[520,1],[1850,.5],[2600,.25]],[[480,1],[880,.6],[2500,.12]]];   // 啊、欸、喔
export function crowdRender(kind,sr){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OC)return Promise.resolve(null);const yay=kind==='yay',len=yay?2:1.4,ac=new OC(2,Math.round(len*sr),sr),R=sndRnd,mst=ac.createGain();mst.gain.value=1;mst.connect(ac.destination);
  const n=Math.round(sr*.5),nb=ac.createBuffer(1,n,sr),nd=nb.getChannelData(0);for(let i=0;i<n;i++)nd[i]=R()*2-1;
  const grp=(yay?[0,0,1,2]:[2,2]).map((v,i,A)=>{const inp=ac.createGain(),o=ac.createGain();o.gain.value=1;for(const [f,g] of VOWEL[v]){const b=ac.createBiquadFilter(),q=ac.createGain();b.type='bandpass';b.frequency.setValueAtTime(f*.82,0);b.frequency.linearRampToValueAtTime(f*(.98+R()*.08),.28);b.frequency.linearRampToValueAtTime(f*.85,len);b.Q.value=5;q.gain.value=g;inp.connect(b);b.connect(q);q.connect(o);}
    if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=A.length>1?(i/(A.length-1)*2-1)*.6:0;o.connect(p);p.connect(mst);}else o.connect(mst);return inp;});
  const N=yay?13:7;for(let i=0;i<N;i++){const fem=R()<.6,f0=(fem?245+R()*110:125+R()*80)*(yay?1.1:.92),t0=R()*R()*.3,d=Math.min(len-t0-.05,(yay?.65:.45)+R()*(yay?.75:.5)),o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();o.type='sawtooth';
    o.frequency.setValueAtTime(f0*(yay?.82:1.05),t0);o.frequency.linearRampToValueAtTime(f0*(yay?1.12+R()*.12:1),t0+.16+R()*.12);o.frequency.linearRampToValueAtTime(f0*(yay?.93:.72),t0+d);l.frequency.value=4.5+R()*3;lg.gain.value=f0*.016;l.connect(lg);lg.connect(o.frequency);
    const v=(.5+R()*.5)*.2;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.05+R()*.1);g.gain.setValueAtTime(v*.85,t0+d*.5);g.gain.linearRampToValueAtTime(0,t0+d);o.connect(g);g.connect(grp[i%grp.length]);
    const br=ac.createBufferSource(),bg=ac.createGain();br.buffer=nb;br.loop=true;bg.gain.value=.16;br.connect(bg);bg.connect(g);br.start(t0,R()*.4);br.stop(t0+d);   /* 每個人的氣音 */
    o.start(t0);l.start(t0);o.stop(t0+d+.01);l.stop(t0+d+.01);}
  if(yay)for(let i=0;i<5;i++){const f=1000+R()*900,iv=.19+R()*.1,p0=(R()*2-1)*.7,v=.16+R()*.12;for(let t=.3+R()*.4;t<len-.35;t+=iv*(.88+R()*.24)){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),k=v*Math.min(1,(len-.2-t)/1)*(.7+R()*.5);s.buffer=nb;b.type='bandpass';b.frequency.value=f*(.92+R()*.16);b.Q.value=1.2;g.gain.setValueAtTime(k,t);g.gain.exponentialRampToValueAtTime(.0008,t+.045);s.connect(b);b.connect(g);if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=p0;g.connect(p);p.connect(mst);}else g.connect(mst);s.start(t,R()*.4,.05);}}
  return new Promise(ok=>{ac.oncomplete=e=>ok(e.renderedBuffer);const p=ac.startRendering();if(p&&p.then)p.then(ok,()=>ok(null));}).then(b=>{if(!b)return null;let pk=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a;}}   /* 峰值統一 0.8，最後 0.25 秒淡出 */
    const F=Math.round(sr*.25);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=.8/(pk||1)*Math.min(1,i/60)*Math.min(1,(d.length-1-i)/F);}return b;});}
export async function crowdMake(){if(crowdBusy||BANK.yay||!AC)return;crowdBusy=true;try{const sr=Math.min(44100,AC.sampleRate);for(const k of['yay','yay','ooh']){const b=await crowdRender(k,sr);if(!b)break;const L=[0,1].map(c=>({out:b.getChannelData(c)}));(BANK[k]||(BANK[k]={L:[],last:-1})).L.push({b,g:Math.pow(10,(SND[k].lv+SND_REF-sndLoud(L,sr))/20)});}}catch(e){}crowdBusy=false;}
// 我方得分喊得大聲一點，對方得分只有短短的「喔」；分不出來（訓練、試播）就當我方
export function cheer(k){if(!S.sound||!AC)return;if(!k){const a=scoreSeen(),b=WORLD.score,m=WORLD.ME||0;k=a&&b&&b[1-m]>a[1-m]&&b[m]===a[m]?'ooh':'yay';}if(BANK[k])sndPlay(k,{wait:.12,pri:1,rate:.95+sndRnd()*.1});}
