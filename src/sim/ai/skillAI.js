// AI 發動技能的時機
import { rnd } from '../../core/math.js';
import { skActivate } from '../skills/runtime.js';
import { WORLD } from '../world.js';

// AI 的發動時機（看帶的是哪種技能，不看位置）：扣球技能在球托給他時、攔網技能在對方要進攻時、防守技能在對方發球或要進攻時、舉球技能在要舉球時、發球技能在輪到他發球時
export function skAI(){if(!WORLD.ball||(WORLD.state!=='play'&&WORLD.state!=='serve'))return;for(const p of WORLD.players){if(p.human||(p.sk||0)<100||p.skOn)continue;
  const k=p.eq,si=WORLD.ball.setInfo,mine=WORLD.ball.lastTeam===p.team,oppAtk=!mine&&WORLD.ball.lastTeam!==null&&WORLD.ball.touches===2&&si;
  // 對方發球大招飛過來：帶鷹眼的人馬上開（抵銷）
  if(k==='eye'&&WORLD.state==='play'&&WORLD.ball.serve&&WORLD.ball.srvUlt&&WORLD.ball.lastTeam!==p.team){skActivate(p);continue;}
  if(WORLD.state==='serve'){if(k==='ace'&&WORLD.server===p)skActivate(p);else if((k==='eye'||k==='guard')&&WORLD.server&&WORLD.server.team!==p.team&&rnd()<.01)skActivate(p);continue;}
  if((k==='power'||k==='precise')&&mine&&si&&si.hitter===p&&WORLD.ball.touches===2)skActivate(p);
  else if((k==='wall'||k==='kill')&&oppAtk)skActivate(p);
  else if((k==='eye'||k==='guard')&&oppAtk)skActivate(p);
  else if(k==='toss'&&mine&&WORLD.ball.touches===1&&WORLD.ball.setter===p)skActivate(p);}}
