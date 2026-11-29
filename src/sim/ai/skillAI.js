// AI 發動技能的時機
import { rnd } from '../../core/math.js';
import { skActivate } from '../skills/runtime.js';
import { predict } from '../ball/physics.js';
import { WORLD } from '../world.js';

// AI 的發動時機（看帶的是哪種技能，不看位置）：扣球技能在球托給他時、攔網技能在對方要進攻時、防守技能在對方發球或要進攻時、舉球技能在要舉球時、發球技能在輪到他發球時
export function skAI(){if(!WORLD.ball||(WORLD.state!=='play'&&WORLD.state!=='serve'))return;for(const p of WORLD.players){if(p.human||(p.sk||0)<100||p.skOn)continue;
  if(WORLD.state==='play'&&WORLD.ball.serve&&WORLD.ball.lastTeam===p.team)continue; /* 自己這隊的發球還在飛：先不開 */
  const k=p.eq,si=WORLD.ball.setInfo,mine=WORLD.ball.lastTeam===p.team,oppAtk=!mine&&WORLD.ball.lastTeam!==null&&WORLD.ball.touches===2&&si;
  // 對方發球大招飛過來：帶鷹眼的人馬上開（抵銷）
  // 鷹眼：留到用掉，所以對方發球（特別是大招、跳發、跳飄）往自己飛過來時才開；對方扣球前也會開
  if(k==='eye'&&WORLD.state==='play'&&WORLD.ball.serve&&WORLD.ball.lastTeam!==p.team){const L=predict(.9),hard=WORLD.ball.srvUlt||WORLD.ball.srvKind==='jump'||WORLD.ball.srvKind==='jf';if(L&&Math.hypot(L.x-p.x,L.z-p.z)<2.2&&(hard||(p.sk||0)>=200))skActivate(p);continue;}
  if(WORLD.state==='serve'){if(k==='ace'&&WORLD.server===p)skActivate(p);else if(k==='step'&&WORLD.server&&WORLD.server.team!==p.team&&(p.sk||0)>=200&&rnd()<.01)skActivate(p);continue;}
  if((k==='power'||k==='precise'||k==='pierce'||k==='curve'||k==='feint')&&mine&&si&&si.hitter===p&&WORLD.ball.touches===2)skActivate(p);
  else if((k==='wall'||k==='kill')&&oppAtk)skActivate(p);
  else if((k==='guard'||k==='step'||k==='kipup'||k==='focus')&&oppAtk&&Math.abs(p.x)>2.5)skActivate(p);
  else if(k==='eye'&&oppAtk&&Math.abs(p.x)>3&&(p.sk||0)>=200)skActivate(p);
  else if(k==='toss'&&mine&&WORLD.ball.touches===1&&WORLD.ball.setter===p)skActivate(p);}}
