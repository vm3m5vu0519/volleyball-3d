// 「大家同時起步」量測：每次有人碰到球之後，電腦球員的目標位置在第幾格換掉（換超過 0.7 公尺才算）。
// 2026-12-04 使用者：「每個人的行為都是一個行為觸發過後大家一起動」。node tests/node/stagger.mjs [--n 幾場] [--off 關掉先後]
import { createSim, reseed } from './headless.mjs';
const argv=process.argv.slice(2),N=argv.includes('--n')?+argv[argv.indexOf('--n')+1]:3,off=argv.includes('--off');
const sim=await createSim({seed:5,teamSize:4});const {W}=sim;const BR=await sim.imp('sim/ai/brain.js');if(off)BR.LAG.jump=99;
const H=new Array(25).fill(0);let ev=0,same=0,mv=0;
for(let i=0;i<N;i++){reseed(40+i);sim.newMatch({diff:'normal',win:25,teamSize:4});let ls=-1,f0=0,prev=new Map(),done=new Set(),cnt0=0,open=false;
  for(let f=0;f<60*60*40;f++){if(!sim.step())break;const B=W.ball;if(!B||W.state!=='play')continue;
    if(B.serial!==ls){if(open){ev++;if(cnt0>=3)same++;}ls=B.serial;f0=f;done=new Set();cnt0=0;open=true;}
    for(const p of W.players){if(p.human)continue;const a=prev.get(p);if(a&&!done.has(p)&&Math.hypot(p.tx-a[0],p.tz-a[1])>.7&&f-f0<25){done.add(p);H[f-f0]++;mv++;if(f-f0<=1)cnt0++;}prev.set(p,[p.tx,p.tz]);}}}
const pc=x=>Math.round(x*100/mv)+'%';
console.log(`${off?'關掉先後':'有先後'}：碰球 ${ev} 次，換位置 ${mv} 人次；碰球後 0～1 格就換的 ${pc(H[0]+H[1])}，2～6 格 ${pc(H.slice(2,7).reduce((a,b)=>a+b,0))}，7～12 格 ${pc(H.slice(7,13).reduce((a,b)=>a+b,0))}，13 格以上 ${pc(H.slice(13).reduce((a,b)=>a+b,0))}；同一格有 3 人以上一起換的碰球 ${Math.round(same*100/ev)}%`);
