// 難度量測：紅隊（玩家那隊，全電腦、照該難度給王牌）對藍隊（對手）。--me 難度：把紅隊的電腦參數換成那個難度（當成很強的玩家）
import { createSim, reseed } from './headless.mjs';
const argv=process.argv.slice(2),opt=(k,d)=>{const i=argv.indexOf(k);return i<0?d:argv[i+1];};
const diff=opt('--diff','hell'),N=+opt('--n',30),team=+opt('--team',4),me=opt('--me',null),norage=argv.includes('--norage');
const sim=await createSim({seed:5,teamSize:team});const {W}=sim;const {DIFF}=await sim.imp('data/difficulty.js');const MM=await sim.imp('sim/modes/match.js');
if(norage&&MM.RAGE)MM.RAGE.on=99;
let w=0,a=0,b=0,rg=0;const L=[];
for(let i=0;i<N;i++){reseed(70+i);sim.newMatch({diff,win:25,teamSize:team});let r=0;
  for(let f=0;f<60*60*40;f++){if(me)for(const p of W.players)if(p.team===W.ME)p.dk=DIFF[me];if(W.rage&&W.rage[1-W.ME]>0)r=1;if(!sim.step())break;}
  const s=W.score[W.ME],o=W.score[1-W.ME];a+=s;b+=o;if(s>o)w++;rg+=r;L.push(s+':'+o);}
if(argv.includes('--st')){const p=W.players.filter(p=>p.team!==W.ME);console.log(p.map(q=>q.role+(q.ace?'*':'')+JSON.stringify(q.st)+(q.traits||[]).join()).join('\n'),JSON.stringify(p[0].dk));}
console.log(`對手 ${diff}${me?'　紅隊參數 '+me:''}${norage?'　關掉背水一戰':''}：紅隊勝 ${w}/${N}　平均 ${(a/N).toFixed(1)}:${(b/N).toFixed(1)}　有觸發背水一戰 ${rg} 場　${L.slice(0,12).join(' ')}`);
