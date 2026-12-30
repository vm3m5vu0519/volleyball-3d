// 超能力排球（暫時版）：按下去發動（真人和電腦共用）、電腦什麼時候用、怎麼躲冰牆、怎麼防火球。只有 WORLD.pw 有東西時才會被呼叫
import { clamp, rnd } from '../../core/math.js';
import { BUMPY, G, HANDUP, M } from '../../data/court.js';
import { PWC } from '../../data/powers.js';
import { predict } from '../ball/physics.js';
import { pwArmed, pwBall, pwFakes, pwFakeStep, pwFull, pwFx, pwIce, pwIceOn, pwIceStep, pwSeen, pwSpend } from '../modes/power.js';
import { jumpProf, spd } from '../player/motion.js';
import { IO } from '../ports.js';
import { WORLD, sd, team } from '../world.js';
import { openAt, openSpot } from './react.js';

// ---- 發動 ----
// 瞬間移動要去哪裡：球托給我 → 起跳點；其他 → 球會掉到手臂高度的地方。球不會掉在我們這邊就是 null（不能用）
function blinkTo(p){const B=WORLD.ball,s=sd(p.team),mine=B.lastTeam===p.team;if(mine&&B.lastP===p&&!B.blockTouch)return null;if(mine&&B.touches>=3)return null;
  if(mine&&B.touches===2&&B.setInfo&&B.setInfo.hitter===p){const L=predict(HANDUP+jumpProf(p,.7).hApex-.05);return L&&Math.sign(L.x)===s?{x:s*(Math.abs(L.x)+.35),z:L.z,t:L.t}:null;}
  // 分身球：三顆都看得到，閃到離自己最近的那一顆（可能是假的）；電腦閃到它以為是真的那顆
  const F=!mine&&pwFakes(),L=[predict(BUMPY)];if(F){if(!p.human){const k=pwSeen(p.team);if(k)L[0]=k.L;}else for(const f of F){const t=(f.vy+Math.sqrt(f.vy*f.vy+2*G*Math.max(0,f.y-BUMPY)))/G;L.push({x:f.x+f.vx*t,z:f.z+f.vz*t,t});}}
  const ok=L.filter(o=>o&&o.t>.03&&Math.sign(o.x)===s&&Math.abs(o.x)<M.half+M.gx-1.5&&Math.abs(o.z)<M.wid+M.gz-1.5);if(!ok.length)return null;
  const o=ok.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<=Math.hypot(b.x-p.x,b.z-p.z)?a:b);return{x:s*Math.max(.4,Math.abs(o.x)+.3),z:o.z,t:o.t};}
// 回傳 true＝真的用出去了
export function pwUse(p){const B=WORLD.ball;if(!p||!p.pw||!pwFull(p)||p.pwA||!B||WORLD.state!=='play'&&WORLD.state!=='serve')return false;
  if(p.pw==='fire'||p.pw==='clone'){pwSpend(p);p.pwA=1;pwFx('arm',{p:p.id});if(IO.SFX.call)IO.SFX.call();return true;}
  if(WORLD.state!=='play')return false;
  if(p.pw==='ice'){if(WORLD.pw.ice[p.team])return false;const h=!p.human&&B.setInfo&&B.setInfo.hitter;pwSpend(p);pwIce(p,h&&h.team!==p.team?h.z*.72+(rnd()-.5)*1.2:p.z);if(IO.SFX.call)IO.SFX.call();return true;}
  if(p.stun>0||p.dive>0||p.y>1.2)return false;
  const L=blinkTo(p);if(!L||Math.hypot(L.x-p.x,L.z-p.z)<.8)return false;pwSpend(p);
  pwFx('blink',{p:p.id,x0:p.x,z0:p.z,x1:L.x,z1:L.z,y0:p.y});p.x=p.ox=L.x;p.z=p.oz=L.z;p.y=p.vy=p.vx=p.vz=0;p.lungeT=0;p.loadT=0;p.jumpAt=0;p.landT=0;p.rec=0;p.jk='';p.pwH=WORLD.time+PWC.hold;
  p.gx=p.tx=p.x;p.gz=p.tz=p.z;p.yaw=B.lastTeam===p.team&&B.touches===2?(p.team?-Math.PI/2:Math.PI/2):Math.atan2(-B.vx,-B.vz);if(IO.SFX.call)IO.SFX.call();return true;}
export function pwPress(p){if(!pwUse(p)&&!p.pwA)p.pwNo=WORLD.time;}   // pwNo：還不能用，量表抖一下

// ---- 每一格（sim/step.js 在電腦判斷之前呼叫）----
export function pwStep(dt){pwIceStep(dt);pwFakeStep(dt);if(WORLD.state!=='play')return;for(const p of WORLD.players)if(!p.human&&pwFull(p)&&!p.pwA&&p.stun<=0&&pwNeed(p))pwUse(p);}
// 每一球每個人只決定一次要不要用
const pwRoll=p=>{const s=WORLD.ball.serial;if(!p.pwR||p.pwR.s!==s)p.pwR={s,r:rnd()};return p.pwR.r;};
function pwNeed(p){const B=WORLD.ball,mine=B.lastTeam===p.team,I=B.setInfo;if(B.lastTeam===null)return false;
  if(p.pw==='fire'||p.pw==='clone'){if(!mine)return false;const h=B.touches===2&&I&&I.hitter===p&&p.y<.3,s=B.touches===1&&B.setter===p&&p.role==='set';return(h||s)&&pwRoll(p)<.92;}
  if(p.pw==='ice')return!mine&&B.touches===2&&!!I&&!!I.hitter&&!WORLD.pw.ice[p.team]&&Math.sign(B.x)!==sd(p.team)&&pwRoll(p)<.85;
  // 瞬間移動：隊上沒有人來得及才用（反應時間還沒到就還不知道球往哪裡）
  if(mine&&(B.touches<1||B.touches>2||B.blockTouch)||!mine&&WORLD.time<(B.reactT||0)||mine&&B.lastP===p)return false;
  const K=!mine&&pwSeen(p.team),L=K?K.L:predict(BUMPY),L0=K?K.L0:predict(0);if(!L||!L0||Math.sign(L.x)!==sd(p.team)||L.t<.06||L.t>1.2)return false;
  if(!mine&&(Math.abs(L0.x)>M.half+.12||Math.abs(L0.z)>M.wid+.12)&&!B.blockTouch)return false;
  const go=team(p.team).filter(q=>q!==B.lastP||B.blockTouch),arr=Math.min(...go.map(q=>q.stun>0||q.rec>0?9:Math.max(0,Math.hypot(q.x-L.x,q.z-L.z)-.5)/spd(q)+(q.y>.1?.25:0)));
  return arr>L.t-(mine?-.05:.06);}

// ---- 站位（sim/ai/brain.js：原本的站位算完之後再改）----
export function pwBrain(t){const B=WORLD.ball;if(WORLD.state!=='play'||!B||B.lastTeam!==1-t)return;
  const ai=team(t).filter(p=>!p.human&&p.stun<=0&&p.y===0&&p.dive<=0),I=B.setInfo,h=I&&I.hitter,c=WORLD.pw.ice[t];
  // 火球飛過來：離接球的人最近的隊友靠過去一起頂
  if(pwBall('fire')){const ch=B.call[t],L=predict(BUMPY);if(ch&&L){const m=ai.filter(p=>p!==ch).sort((a,b)=>Math.hypot(a.x-L.x,a.z-L.z)-Math.hypot(b.x-L.x,b.z-L.z))[0];if(m){const a=Math.sign(m.z-L.z)||1;m.tx=sd(t)*(Math.abs(L.x)+.5);m.tz=L.z+a*1.15;}}return;}
  if(!(h&&h.team!==t&&B.touches===2))return;
  // 冰牆立著：牆後面的人不用跳攔網，一個退下來等吊球、一個去守牆的邊邊
  if(c&&Math.abs(h.z*.6-c.z)<c.hw+.3){const F=ai.filter(p=>Math.abs(p.tx)<1.6).sort((a,b)=>Math.abs(a.z-c.z)-Math.abs(b.z-c.z));
    if(F[0]){F[0].tx=sd(t)*2.7;F[0].tz=clamp(h.z*.5,-3,3);}if(F[1]){const e=c.z>0?-1:1;F[1].tz=clamp(c.z+e*(c.hw+.45),-M.wid+.4,M.wid-.4);}return;}
  // 對方攻手身上冒火：後面兩個人靠攏，等一下才能一起頂（不是每次都做到，靠攏了旁邊就空出來）
  const a=pwArmed(h);if(a&&a.pw==='fire'&&pwRoll(a)<.7){const D=team(t).filter(p=>p.stun<=0&&(p.human?Math.abs(p.x):Math.abs(p.tx))>2.8);let o=null;
    for(const p of D)if(!p.human){const q=D.filter(x=>x!==p).sort((x,y)=>Math.hypot(x.x-p.x,x.z-p.z)-Math.hypot(y.x-p.x,y.z-p.z))[0];if(q){o=[p,q];break;}}
    if(o){const [p,q]=o,qx=q.human?q.x:q.tx,qz=q.human?q.z:q.tz,mx=q.human?qx:(p.tx+qx)/2,mz=q.human?qz:(p.tz+qz)/2,e=Math.sign(p.tz-qz)||1;p.tx=mx;p.tz=mz+e*(q.human?1.5:.8);if(!q.human){q.tx=mx;q.tz=mz-e*.8;}}}}
// 冰牆擋在攻手前面時，攔網的人少跳（乘在起跳機率上）
export function pwBlk(b,h){const c=WORLD.pw.ice[b.team];return c&&Math.abs(b.z-c.z)<c.hw&&Math.abs(h.z*.6-c.z)<c.hw+.3?.1:1;}

// ---- 攻手怎麼打（起跳時、出手時各看一次）----
// 前面有冰牆：找牆擋不到的地方打、吊過去，或是牆快碎了直接重扣打碎；帶著火球、分身球就不要改成吊球
export function pwPlan(p,pl){const t=p.team,x=Math.max(.3,Math.abs(p.x)),z=p.z,a=pwArmed(p),fire=!!a&&a.pw==='fire',c=WORLD.pw.ice[1-t],soft=k=>k==='tip'||k==='roll';
  if(!c||c.until-WORLD.time<.35){if(a&&soft(pl.k)&&!pl.pwI){const s=openSpot(t,4,7.4,4);return{k:'power',B:pl.B,aim:s,re:1};}return pl;}
  if(pl.pwI)return pl;const A=pl.aim;if(A&&!soft(pl.k)&&!pwIceOn(1-t,x,z,A.d,A.z))return pl;if(soft(pl.k)&&!fire)return pl;
  if(rnd()<.22)return{...pl,pwI:1};   // 沒注意到，照打
  let best=null;for(const d of [3.4,5,6.6,7.8])for(let zz=-3.9;zz<=3.91;zz+=.78){if(pwIceOn(1-t,x,z,d,zz))continue;const s=openAt(t,d,zz)+rnd()*3;if(!best||s>best.s)best={s,d,z:zz};}
  const w={side:best?1.1+best.s*.25:0,tip:fire?0:.75,roll:fire?0:.6,smash:fire?1.2:c.hp<2?1:p.st.pow>=7?.45:.15};let r=rnd()*(w.side+w.tip+w.roll+w.smash);
  if((r-=w.side)<0)return{k:'deep',B:pl.B,aim:{d:best.d,z:best.z},re:1,pwI:1};if((r-=w.tip)<0)return{k:'tip',B:pl.B,aim:openSpot(t,1.4,3.6,2),re:1,pwI:1};
  if((r-=w.roll)<0)return{k:'roll',B:pl.B,aim:openSpot(t,4.2,6.4,3),re:1,pwI:1};return{...pl,k:'deep',re:1,pwI:1};}
// 舉球員多給誰：準備好或能量滿的攻手
export const pwWant=p=>p.pwA?2.2:(p.pw==='fire'||p.pw==='clone')&&pwFull(p)?1.7:1;
