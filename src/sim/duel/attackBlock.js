// 攻防核心：攻擊力 vs 攔網牆判定
import { clamp, rnd } from '../../core/math.js';
import { HANDUP, LINES, M, NETH } from '../../data/court.js';
import { TS, pr, skM, skRk } from '../../model/loadout.js';
import { attackPowerBase, blockHalfWidth, blockReach, blockStrengthBase } from '../../model/mechanics.js';
import { lobTo } from '../ball/physics.js';
import { doShake, freeze, pop, say, slowmo, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { perf } from '../modes/stats.js';
import { trainEv } from '../modes/training.js';
import { IO } from '../ports.js';
import { skTake } from '../skills/runtime.js';
import { WORLD, sd, team } from '../world.js';

// 1) 攻擊力 P：力量屬性、助跑、起跳高度、擊球品質（時機）
// 2) 攔網牆：每位起跳的攔網手在網面（x=0）上有一塊手臂矩形：指尖區／手掌區／手臂區
// 3) 球穿過網面的位置＋（攔網力量 B − 攻擊力 P）決定結果
// 4) 旋球：扣球前滑鼠甩動 → 側旋／上旋（簡化 Magnus：加速度跟速度方向垂直）；側旋會讓判定用的過網位置往旋轉方向偏（擦著手旋出去）
// 5) 軌跡：打在手的哪裡（越靠邊、越靠指尖越不穩）、斜線角度（斜著打到手容易彈開）、球速、下壓角度（很陡的球遇到伸過網的手容易被蓋回去）都會影響結果
// 6) 時機：攔網手不在最高點時，手臂矩形變窄、力量變弱
export const BLK={handH:.42,tipH:.08,armK:.55,edge:.55,spinZ:.45};
export function attackPower(p,q,SK){
  const jf=clamp(p.y/Math.max(.3,p.jumpH||.9),0,1);           // 起跳高度比：越接近最高點越大
  return attackPowerBase(p)+(p.app||0)*2.5+jf*2+q*3+(SK==='power'?2+skRk(p,'power')*.6*skM(p,'power'):SK==='precise'?1+skM(p,'precise'):0)+pr(p,'a_pow')*.3;}
// 攔網牆：回傳每位攔網手的矩形（網面座標：z 橫向、y 高度）
export function blockRects(defT){const R=[];
  for(const b of team(defT)){if(b.y<.12||Math.abs(b.x)>1.15||b.stun>0)continue;
    const wall=b.skOn==='wall',apex=1-Math.min(1,Math.abs(b.vy)/3);
    const hw=(blockHalfWidth(b)*(1+.04*pr(b,'b_reach'))+(wall?(.08+.03*skRk(b,'wall'))*skM(b,'wall'):0))*(.7+.3*apex),top=b.y+HANDUP+.3+apex*.06+(wall?.05:0);
    R.push({b,cz:b.z,hw,top,hb:top-BLK.handH,aw:hw*BLK.armK,apex,wall,pen:clamp(1-Math.abs(b.x)/1.15,0,1)});}
  return R;}
// 判定球穿過網面的點落在哪一區
export function blockZone(R,zc,yc){let best=null;
  for(const r of R){const reach=blockReach(r.b),cz=r.cz+clamp(zc-r.cz,-reach,reach),u=(zc-cz)/r.hw,au=Math.abs(u);let k=null; // 手會往球的方向伸一點（攔網能力越好伸越多）
    if(yc>r.top&&yc<=r.top+BLK.tipH&&au<=1)k='tip';
    else if(yc<=r.top&&yc>=r.hb&&au<=1)k=au>BLK.edge?'edge':'hand';
    else if(yc<r.hb&&yc>NETH-.12&&Math.abs(zc-cz)<=r.aw)k='arm';
    if(k&&(!best||au<best.au))best={r,k,u,au};}
  return best;}
export function blockStrength(r,R,zc){let B=blockStrengthBase(r.b)+r.apex*3+r.pen*1.2+(r.wall?(2+skRk(r.b,'wall'))*skM(r.b,'wall'):0)+pr(r.b,'b_str')*.5+rnd()*2;
  for(const o of R)if(o!==r&&Math.abs(zc-o.cz)<o.hw+.25)B+=1;    // 雙人攔網：隔壁那位的手也在附近
  return B;}
// 回傳 true＝攔網有碰到球（已處理），false＝沒碰到，照常過網
export function blockResolve(zc,yc,atkT,defT){
  const R=blockRects(defT);if(!R.length)return false;
  // 旋球：側旋越強，判定用的過網位置往旋轉方向偏越多（最多約半公尺）
  const sh=WORLD.ball.atk?(WORLD.ball.spS||0)*BLK.spinZ*(Math.sign(WORLD.ball.vx)||-sd(defT)):0,Z=blockZone(R,zc+sh,yc);
  if(!Z){if(sh&&blockZone(R,zc,yc)){WORLD.ball.vz+=sh*4;say('旋球繞過攔網！','#c9bde0',true);}return false;}
  const {r,k,u}=Z,b=r.b,au=Math.abs(u),v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz)||1,ang=Math.min(1,Math.atan2(Math.abs(WORLD.ball.vz),Math.abs(WORLD.ball.vx))),
    steep=clamp(-WORLD.ball.vy/v,0,1),hpos=clamp((yc-r.hb)/(r.top-r.hb),0,1);
  const P=WORLD.ball.tip?2:(WORLD.ball.power||6)+clamp((v-22)*.12,-1,1.5);   // 球越快攔網越難控制
  let B=blockStrength(r,R,zc+sh)-(au*au*1.5+hpos*1.2+Math.sin(ang)*3)+1.5;    // 打在手邊、指尖、斜著打到手：攔網比較不穩（+1.5：打在手中間時強度和上一版差不多）
  if(r.wall)skTake(b,['wall']);
  if(skTake(b,['kill'])){B+=3*skM(b,'kill');pop(b,'攔死！',TS.kill.col);}
  b.swing=.4;b.pose='block';b.touchFx=.8;b.touchN='攔';WORLD.ball.cool=.12;WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.letGo=null;WORLD.ball.spS=0;WORLD.ball.spT=0;WORLD.ball.trail=[];WORLD.PC={};
  const fxAt=(c,n)=>{HOOKS.burst(0,yc,zc,c,n,3);};
  const own=(vx,vy)=>{WORLD.ball.drive=false;WORLD.ball.vx=vx;WORLD.ball.vy=vy;WORLD.ball.lastTeam=defT;WORLD.ball.lastP=b;WORLD.ball.touches=0;WORLD.ball.blockTouch=true;WORLD.ball.atk=false;WORLD.ball.heavy=false;};
  const res=k=>{BSTAT[k]=(BSTAT[k]||0)+1;if(k!=='stuff')trainEv('block',b,k);};
  // 指尖：擦到手，球變慢往上，落到防守方
  if(k==='tip'){WORLD.ball.x=sd(defT)*.15;own(sd(defT)*Math.max(3,Math.abs(WORLD.ball.vx)*.45),Math.max(2.5,WORLD.ball.vy+3));WORLD.ball.vz*=.6;
    say('擦到手！','#c9f0ff');fxAt('#c9f0ff',8);IO.SFX.block();res('tip');return true;}
  // 手掌外緣：打手出界或亂彈
  if(k==='edge'){const pt=clamp(.4+(P-B)*.05+(WORLD.ball.toolAim?.2:0)+(au-BLK.edge)*1.2+Math.sin(ang)*.6+(WORLD.ball.skPower?.15:0)+.06*pr(WORLD.ball.attacker,'a_tool')-.06*pr(b,'b_soft'),.15,.9);
    if(rnd()<pt){const outward=Math.sign(u)===Math.sign(r.cz||u)||Math.abs(r.cz)>M.wid-1.6;
      WORLD.ball.x=sd(defT)*.15;
      if(outward){lobTo(sd(defT)*(M.half*.5+rnd()*M.half),0,Math.sign(u)*(M.wid+.8+rnd()*1.6),yc+.6+rnd()*.8);
        say('打手出界！','#ff8a2a',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'tool');doShake(.3);res('toolOut');}
      else{lobTo(sd(defT)*(M.half-.5+rnd()*2.5),0,clamp(zc+Math.sign(u)*(2+rnd()*2),-M.wid-1,M.wid+1),yc+1.5+rnd()*1.5);
        say('碰手彈開！','#ffb347');res('toolIn');}
      WORLD.ball.lastTeam=defT;WORLD.ball.lastP=b;WORLD.ball.touches=0;WORLD.ball.atk=false;WORLD.ball.blockTouch=true;fxAt('#ff8a2a',12);IO.SFX.block();return true;}
    return contest(B-1);}
  if(k==='arm')return contest(B+1,true);
  return contest(B);
  function contest(Bv,arm){const d=Bv-P+(rnd()-.5)*3;
    if(d>2.6-steep*r.pen){WORLD.ball.x=sd(atkT)*.15;own(sd(atkT)*3.5,-2.5);WORLD.ball.drive=true;WORLD.ball.vz*=.3;WORLD.ball.atk=true;WORLD.ball.power=6;freeze(b.human?.1:.06);
      perf(b,'block');trainEv('block',b,'stuff');say('攔網得分！','#7af0c0',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'stuff');pop(b,'BLOCK!','#7af0c0');talk(b,LINES.block);fxAt('#7af0c0',22);doShake(.4);slowmo(.12);IO.SFX.stuff();res('stuff');return true;}
    if(d>.8||arm&&d>-.5){WORLD.ball.x=sd(atkT)*.15;own(sd(atkT)*1.7,3.2);WORLD.ball.vz*=.3;say('攔回！','#7af0c0',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'back');pop(b,'BLOCK','#7af0c0');fxAt('#7af0c0',14);doShake(.25);IO.SFX.block();res('back');return true;}
    if(d>-1.2){WORLD.ball.x=sd(defT)*.15;own(sd(defT)*1.2,3.8);WORLD.ball.vz=(rnd()-.5)*2;say('撐起！','#c9f0ff');if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'soft');fxAt('#c9f0ff',12);IO.SFX.block();res('soft');return true;}
    // 打穿：球擠過手，減速、方向亂掉，往下掉進防守方
    WORLD.ball.x=sd(defT)*.15;WORLD.ball.vx*=.7;WORLD.ball.vy=Math.min(WORLD.ball.vy*.6,-1)+(arm?-1.5:1.2);WORLD.ball.vz=WORLD.ball.vz*.6+(rnd()-.5)*4;WORLD.ball.lastTeam=atkT;WORLD.ball.blockTouch=true;WORLD.ball.touches=0;WORLD.ball.lastP=b;WORLD.ball.lastTeam=defT;WORLD.ball.atk=false;
    say('打穿攔網！','#ff8a2a');if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'tool');fxAt('#ff8a2a',10);IO.SFX.block();res('through');return true;}}
export let BSTAT={};
