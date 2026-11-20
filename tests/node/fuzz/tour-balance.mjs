// 全國大賽平衡：每所學校的勝率（玩家隊照舊 AI；玩家那位用角色檔案，熟練度每所 +LVK 級）
// 用法：LVK=1.8 node --no-warnings tests/node/fuzz/tour-balance.mjs [場數] [prof|noprof] [只跑某所學校 id]
// 大賽平衡：玩家隊（模板 AI，玩家那位用起始能力 5 的角色檔案）對每所學校的勝率
import { createSim } from '../headless.mjs';
const N=+process.argv[2]||10, PROF=process.argv[3]!=='noprof', ONLY=process.argv[4];
const sim=await createSim({seed:11,teamSize:4,profile:PROF});
const { SCHOOL_ORDER, SCHOOLS } = await sim.imp('data/tournament.js');
const PF=await sim.imp('model/profile.js');const fresh=()=>{const p=PF.profCur();const L=Math.round(+(process.env.LVK||0)*SCHOOL_ORDER.indexOf(CUR));if(p){for(const k in p.lv){p.lv[k]=L;p.xp[k]=0;}}};let CUR='';
for(const id of SCHOOL_ORDER){if(ONLY&&id!==ONLY)continue;CUR=id;let w=0,pts=[0,0],kills={};const T0=Date.now();
  for(let m=0;m<N;m++){fresh();sim.newMatch({mode:'tour',school:id,teamSize:4});
    if(m===0){const o=sim.W.players.filter(p=>p.team===1);if(!o.some(p=>p.traits&&p.traits.length))console.log('!! 沒有特質',id);}
    let f=0;while(sim.step()&&f<60*60*60)f++;const W=sim.W;
    const sw=W.sets&&(SCHOOLS[id].sets>1)?W.sets[0]>W.sets[1]:W.score[0]>W.score[1];if(sw)w++;
    for(const p of W.players){if(p.traits&&p.traits.length){const k=p.traits.join('+');const o=kills[k]||(kills[k]={kill:0,atk:0,blk:0,ace:0,srv:0});const ms=p.ms||{};for(const x in o)o[x]+=ms[x]||0;}}}
  console.log(`${SCHOOLS[id].name.padEnd(6)} 勝率 ${Math.round(w*100/N)}%　`+Object.entries(kills).map(([k,o])=>`${k}: 扣 ${o.kill}/${o.atk} 攔 ${o.blk} 發 ${o.ace}/${o.srv}`).join('｜')+`  (${((Date.now()-T0)/1000)|0}s)`);}
