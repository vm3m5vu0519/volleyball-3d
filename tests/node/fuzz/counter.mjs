// 對策技能驗證：玩家帶某一招 vs 不帶（那一招是誰的，玩家就用誰，其他格子是他的預設組合），特殊敵人的扣球得分率、發球得分、我方勝率（每個條件獨立的 process 跑）
// 用法：node --no-warnings tests/node/fuzz/counter.mjs <學校 id> <技能 id，例如 oh1-46；對照組寫「角色 id」，例如 oh1> [場數]
import { createSim } from '../headless.mjs';
const [id,skill,N0]=process.argv.slice(2);const N=+N0||60;
const sim=await createSim({seed:9,profile:true});
const PF=await sim.imp('model/profile.js'),{TS}=await sim.imp('model/loadout.js');
const s=TS[skill],ch=s?s.ch:PF.findChar(skill).id,lo=PF.kitLo(ch,0);
if(s&&!PF.loIds(lo).includes(s.id)){if(s.act)lo.act=s.id;else lo.pas[3]=s.id;}else if(!s)console.log(`對照組：${ch} 的預設組合`);
let w=0,st={kill:0,atk:0,ace:0,srv:0,blkd:0};
for(let m=0;m<N;m++){const p=PF.profCur();for(const k in p.lv){p.lv[k]=10;p.xp[k]=0;}p.set=0;PF.setLook(p,ch);p.set=0;p.sets[0]={...lo,pas:lo.pas.slice()};
  sim.newMatch({mode:'tour',school:id});let f=0;while(sim.step()&&f<60*60*60)f++;const W=sim.W;if(W.score[0]>W.score[1])w++;
  for(const q of W.players)if(q.team===1&&q.traits&&q.traits.length){const ms=q.ms||{};for(const k in st)st[k]+=ms[k]||0;}}
console.log(`${id} 帶 ${skill}: 勝率 ${Math.round(w*100/N)}%  特殊敵人 扣球得分率 ${(100*st.kill/st.atk).toFixed(1)}% (${st.kill}/${st.atk})  發球得分 ${st.ace}/${st.srv}  被攔死 ${st.blkd}`);
