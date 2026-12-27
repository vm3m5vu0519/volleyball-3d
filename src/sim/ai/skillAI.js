// AI 發動技能的時機：不看是哪一招，看這一招的「時機」和現在成不成立的條件（data/skills/vocab.js）
import { rnd } from '../../core/math.js';
import { TS } from '../../model/loadout.js';
import { predict } from '../ball/physics.js';
import { kOk } from '../skills/kit.js';
import { skActivate, skCost } from '../skills/runtime.js';
import { WORLD, team } from '../world.js';

// 發動當下就看得準的條件（起跳位置、落點、幾個人攔這些要等真的打才知道，先不管）
const NOW=/^!?(behind3?|ahead3?|tie|late|early|point|lost1|won1|run2|frun2|ours|theirs|long|myserve|first|dove|blocked|untouched|hot|cold|stuffed|dugup|tipped|smashed|full|empty|ran|broken|clean|streak|fresh)$/;
const SHOT=/^!?(quick|fast|high)$/;
// 這一招現在該不該按：回傳 true 就發動
function want(p,s){const B=WORLD.ball,mine=B.lastTeam===p.team,si=B.setInfo,oppAtk=!mine&&B.lastTeam!==null&&B.touches===2&&si,E=s.ev||{},ctx={type:si?si.type:''};
  if(s.if&&!kOk(p,s.if.filter(c=>NOW.test(c)),ctx))return false;const rich=(p.sk||0)>=200;
  if(s.a===3){   // 馬上生效：給隊友能量＝大家都還沒滿的時候；其他的在對方發球或進攻前
    const give=(s.th||[]).some(t=>t.sk>0&&/mates|setter|hitter|low/.test(t.to||''));if(give)return team(p.team).some(q=>q!==p&&(q.sk||0)<100)&&(WORLD.state==='serve'||rich);
    return WORLD.state==='serve'&&(rich||WORLD.score[1-p.team]>=WORLD.score[p.team]);}
  if(WORLD.state==='serve'){if(E.srv)return WORLD.server===p&&(!s.if||kOk(p,s.if.filter(c=>NOW.test(c)),ctx));return !!E.move&&!!WORLD.server&&WORLD.server.team!==p.team&&rich&&rnd()<.01;}
  if(B.serve&&mine)return false;   // 自己這隊的發球還在飛：先不開
  if(E.fake&&mine&&B.touches===1&&p!==B.setter&&Math.abs(p.x)<5&&p.y<=0)return true;   // 假跳：舉球出手前就要開，跳起來才騙得到人
  if(E.tip&&mine&&B.touches===1&&p===B.setter)return!!p.jset&&p.y<=0;   // 舉球員的二次吊：決定跳起來舉的時候才開（開了就真的吊，見 skAI）
  if(E.spk||E.tip)return mine&&!!si&&si.hitter===p&&B.touches===2&&(!s.if||kOk(p,s.if.filter(c=>SHOT.test(c)),ctx));
  if(E.set)return mine&&B.touches===1&&B.setter===p;
  if(E.sync)return mine&&B.touches===1||!mine&&B.serve;
  if(E.blk)return !!oppAtk&&Math.abs(p.x)<3.4;
  if(E.rcv||E.any){if(B.serve&&!mine){const L=predict(.9),hard=B.srvUlt||B.srvKind==='jump'||B.srvKind==='jf';if(L&&Math.hypot(L.x-p.x,L.z-p.z)<2.2&&(hard||rich))return true;}if(E.rcv)return false;}
  if(E.dig||E.any||E.div||E.move)return !!oppAtk&&Math.abs(p.x)>2.5;
  return false;}
export function skAI(){if(!WORLD.ball||(WORLD.state!=='play'&&WORLD.state!=='serve'))return;for(const p of WORLD.players){if(p.human||(p.sk||0)<100||p.skOn)continue;
    for(const sl of p.eq2?[0,1]:[0]){const s=TS[sl?p.eq2:p.eq];if(s&&(p.sk||0)>=skCost(s)&&want(p,s)){if(skActivate(p,sl)===true&&p.jset&&s.ev&&s.ev.tip&&p===WORLD.ball.setter&&WORLD.ball.touches===1)p.jset='dump';break;}}}}
