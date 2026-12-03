// 怪招量測（修羅難度的對手）：每場各出現幾次、有沒有真的打到球、打到之後那一分誰拿（無畫面，全電腦對打）
//   node tests/node/tricks.mjs [--n 幾場] [--team 4|6] [--diff god]
import { createSim, reseed } from './headless.mjs';
const argv=process.argv.slice(2),opt=(k,d)=>{const i=argv.indexOf(k);return i<0?d:argv[i+1];};
const N=+opt('--n',12),team=+opt('--team',4),diff=opt('--diff','god');
const sim=await createSim({seed:5,teamSize:team});const {W}=sim;
const {TSTAT}=await sim.imp('sim/ai/brain.js'),{JSTAT}=await sim.imp('sim/player/jump.js'),{RSTAT2}=await sim.imp('sim/ai/react.js');
const S={kill:{hit:0,win:0},decoy:{jump:0}};let pts=0,a=0,b=0,exc=0;
for(let i=0;i<N;i++){reseed(900+i);sim.newMatch({diff,win:25,teamSize:team});let pend=null,ls=-1,sc=0,dj=null;
  try{for(let f=0;f<60*60*40;f++){const B=W.ball,o=1-W.ME;
    if(B&&B.atk&&B.attacker&&B.serial!==ls){ls=B.serial;const p=B.attacker;if(p.team===o){const k=B.touches===1?'kill':null;if(k){S[k].hit++;pend=k;}}}
    if(B&&B.dcy&&B.dcy.p&&B.dcy.p.y>.3&&dj!==B.dcy.s){dj=B.dcy.s;S.decoy.jump++;}
    const t=W.score[0]+W.score[1];if(t!==sc){if(pend&&W.score[o]>(W._o||0))S[pend].win++;pend=null;sc=t;W._o=W.score[o];}
    if(!sim.step())break;}}catch(e){exc++;console.log('EXC',e.stack.split('\n').slice(0,3).join(' | '));}
  pts+=sc;a+=W.score[W.ME];b+=W.score[1-W.ME];W._o=0;}
const pc=(x,y)=>y?Math.round(x*100/y)+'%':'—';
console.log(`${team} 人制　對手 ${diff}　${N} 場　平均 ${(a/N).toFixed(1)}:${(b/N).toFixed(1)}　例外 ${exc}`);
console.log(`假跳：決定 ${(TSTAT.decoy/N).toFixed(1)} 次/場，真的跳起來 ${pc(S.decoy.jump,TSTAT.decoy)}；攔網被騙（含其他起跳）${(RSTAT2.bite/N).toFixed(1)} 次/場`);
console.log(`舉球員跳舉 ${((JSTAT.jset||0)/N).toFixed(1)} 次/場、二次吊球 ${((JSTAT.dump||0)/N).toFixed(1)} 次/場（兩隊合計）`);
console.log(`網前打掉：決定 ${(TSTAT.kill/N).toFixed(1)} 次/場，打到 ${pc(S.kill.hit,TSTAT.kill)}，打到之後得分 ${pc(S.kill.win,S.kill.hit)}`);
