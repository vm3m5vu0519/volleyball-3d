// 攻防核心：攻擊力 vs 攔網牆判定
import { clamp, lerp, rnd } from '../../core/math.js';
import { featBlock } from '../feats/effects.js';
import { featBlkT, featBlkd, featWin } from '../feats/state.js';
import { BLKR } from '../../data/balance.js';
import { BR, HANDUP, LINES, M, NETH } from '../../data/court.js';
import { TS, pr, skM, skRk } from '../../model/loadout.js';
import { attackPowerBase, blockHalfWidth, blockReach, blockStrengthBase } from '../../model/mechanics.js';
import { stepB } from '../ball/physics.js';
import { doShake, freeze, pop, say, slowmo, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { blame, ms, perf } from '../modes/stats.js';
import { trainEv } from '../modes/training.js';
import { IO } from '../ports.js';
import { skHas, skTake } from '../skills/runtime.js';
import { ncBlockStr, ncSoft, ncSoftVel } from '../skills/cards.js';
import { fault } from '../rules/rally.js';
import { backRow, is6 } from '../rules/rotation.js';
import { WORLD, sd, team } from '../world.js';

// 1) 攻擊力 P：力量屬性、助跑、起跳高度、擊球品質（時機）
// 2) 攔網牆：每位起跳的攔網手在網面（x=0）上有一塊手臂矩形：指尖區／手掌區／手臂區
// 3) 球穿過網面的位置＋（攔網力量 B − 攻擊力 P）決定結果
// 4) 旋球：扣球前滑鼠甩動 → 側旋／上旋（簡化 Magnus：加速度跟速度方向垂直）；側旋會讓判定用的過網位置往旋轉方向偏（擦著手旋出去）
// 5) 軌跡：打在手的哪裡（越靠邊、越靠指尖越不穩）、斜線角度（斜著打到手容易彈開）、球速、下壓角度（很陡的球遇到伸過網的手容易被蓋回去）都會影響結果
// 6) 時機：攔網手不在最高點時，手臂矩形變窄、力量變弱
export const BLK={handH:.42,tipH:.08,armK:.55,edge:.55,spinZ:.45,netX:1.15};   // netX：離網這麼近以內，起跳的手才算在網上（HUD 的攔網預覽、攔網時機提示也讀這個）
export function attackPower(p,q,SK){
  const jf=clamp(p.y/Math.max(.3,p.jumpH||.9),0,1);           // 起跳高度比：越接近最高點越大
  return attackPowerBase(p)+(p.app||0)*2.5+jf*2+q*3+(SK==='power'?2+skRk(p,'power')*.6*skM(p,'power'):SK==='precise'?1+skM(p,'precise'):SK==='pierce'?4*skM(p,'pierce'):SK==='curve'?2.5*skM(p,'curve'):0)+pr(p,'a_pow')*.3;}
// 攔網牆：回傳每位攔網手的矩形（網面座標：z 橫向、y 高度）
export function blockRects(defT){const R=[];
  for(const b of team(defT)){if(b.y<.12||Math.abs(b.x)>BLK.netX||b.stun>0)continue;
    const wall=skHas(b,'wall'),apex=1-Math.min(1,Math.abs(b.vy)/3);
    const hw=(blockHalfWidth(b)*(1+.04*pr(b,'b_reach'))+(wall?(.08+.03*skRk(b,'wall'))*skM(b,'wall'):0))*(.7+.3*apex),top=b.y+HANDUP+.3+apex*.06+(wall?.05:0)+(pr(b,'c_high')?.15:0);
    R.push({b,cz:b.z,hw,top,hb:top-BLK.handH,aw:hw*BLK.armK,apex,wall,pen:clamp(1-Math.abs(b.x)/BLK.netX,0,1)});}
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
  for(const o of R)if(o!==r&&Math.abs(zc-o.cz)<o.hw+.25)B+=BLKR.mate;    // 雙人攔網：隔壁那位的手也在附近
  return B;}
// 回傳 true＝攔網有碰到球（已處理），false＝沒碰到，照常過網
export function blockResolve(zc,yc,atkT,defT){
  const R=blockRects(defT);if(!R.length)return false;const sS=WORLD.ball.spS||0,sT=WORLD.ball.spT||0;
  // 旋球：側旋越強，判定用的過網位置往旋轉方向偏越多（最多約半公尺）
  const sh=WORLD.ball.atk?(WORLD.ball.spS||0)*BLK.spinZ*(Math.sign(WORLD.ball.vx)||-sd(defT)):0,Z=blockZone(R,zc+sh,yc);
  if(!Z){if(sh&&blockZone(R,zc,yc)){WORLD.ball.vz+=sh*4;say('球轉彎，繞過攔網！','#c9bde0',true);}return false;}
  // 6 人制：後排球員不能參與攔網（碰到就是犯規）
  if(backRow(Z.r.b)){blame(Z.r.b);fault(atkT,'後排球員攔網犯規');return true;}
  const {r,k,u}=Z,b=r.b,au=Math.abs(u),v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz)||1,ang=Math.min(1,Math.atan2(Math.abs(WORLD.ball.vz),Math.abs(WORLD.ball.vx))),
    steep=clamp(-WORLD.ball.vy/v,0,1),hpos=clamp((yc-r.hb)/(r.top-r.hb),0,1);
  const P=WORLD.ball.tip?2:(WORLD.ball.power||6)+clamp((v-22)*.12,-1,1.5);   // 球越快攔網越難控制
  let B=blockStrength(r,R,zc+sh)-(au*au*1.5+hpos*1.2+Math.sin(ang)*3)+1.5+(is6()?BLKR.base6:BLKR.base);    // 打在手邊、指尖、斜著打到手：攔網比較不穩（+1.5：打在手中間時強度和上一版差不多）
  B+=featBlock(b); // 場上解鎖：超快攻連動（讀得到的人不受影響）、破牆（sim/feats/effects.js）
  if(skTake(b,['kill'])){B+=3*skM(b,'kill');pop(b,'攔死！',TS.kill.col);}
  const NV=ncBlockStr(b);if(NV)B+=NV;const SOFT=ncSoft(b); // 新卡（sim/skills/cards.js）：還以顏色、軟手攔網
  b.swing=.4;b.pose='block';b.touchFx=.8;b.touchN='攔';WORLD.ball.cool=.12;WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.letGo=null;WORLD.ball.spS=0;WORLD.ball.spT=0;WORLD.ball.trail=[];WORLD.PC={};
  const fxAt=(c,n)=>{HOOKS.burst(0,yc,zc,c,n,3);};
  const own=(vx,vy)=>{WORLD.ball.blkAtk=WORLD.ball.lastP;WORLD.ball.blkSet=WORLD.ball.prevP;WORLD.ball.hitK='blk';WORLD.ball.prevP=null;WORLD.ball.drive=false;WORLD.ball.vx=vx;WORLD.ball.vy=vy;WORLD.ball.lastTeam=defT;WORLD.ball.lastP=b;WORLD.ball.touches=0;WORLD.ball.blockTouch=true;WORLD.ball.reactT=WORLD.time+BLKR.react;WORLD.ball.atk=false;WORLD.ball.perfect=false;WORLD.ball.heavy=false;};
  const res=k=>{ms(b,'bt'); /* 結算表：攔網碰到球的次數（只是計數，不影響判定） */BSTAT[k]=(BSTAT[k]||0)+1;if(k!=='stuff')trainEv('block',b,k);};
  // 力量對決：d 越大攔網越穩（手臂區較穩、手掌外緣較不穩）
  let d=B-P+(rnd()-.5)*BLKR.luck+(k==='arm'?1:k==='edge'?-1-.3*pr(WORLD.ball.attacker,'a_tool')+.3*pr(b,'b_soft'):0);
  // 完美擊球（完整助跑＋時機 PERFECT＋接近最高點）：攔網手跳早跳晚、手沒伸過網時，有機會把手撞開
  const smash=WORLD.ball.perfect&&k!=='tip';if(smash)d-=1.2+(1-r.apex)*2.5+(1-r.pen)*1.2;
  const f=SOFT?.5:k==='tip'?.1:clamp((d+1.2)/3.8,0,1);                     // 攔網手的穩固程度：0＝被打穿、1＝完全擋住
  // 反彈方向照「球打在手的哪一點」算：手掌的法向量朝攻擊方，越靠邊越往外轉、越靠指尖越往上翻、手伸過網越往下壓
  const a=Math.sign(WORLD.ball.vx)||sd(defT),vin={x:WORLD.ball.vx,y:WORLD.ball.vy,z:WORLD.ball.vz};
  let nx=-a,ny=k==='tip'?1.2:(hpos-.45)*.9-(k==='arm'?0:(r.pen-.4)*.8),nz=Math.sign(u)*Math.pow(au,1.5)*1.1;{const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;}
  const vn=vin.x*nx+vin.y*ny+vin.z*nz,e=.15+.55*f,w=f*f*(3-2*f),lift=4*f*(1-f)*Math.abs(vn)*.35;
  // 擋不住：球大致照原方向擠過去（減速）；擋得住：照手的朝向反彈；中間按穩固程度混合，半擋的球會被手撐高
  const TH=smash?BLKR.smash:is6()?BLKR.thru6:BLKR.thru,TY=smash?BLKR.smash:is6()?BLKR.thruY6:BLKR.thruY;let vx=lerp(vin.x*TH,vin.x-(1+e)*vn*nx,w),vy=lerp(vin.y*TY,vin.y-(1+e)*vn*ny,w)+lift,vz=lerp(vin.z*.7,vin.z-(1+e)*vn*nz,w);
  // 旋球打在手上：側旋讓球往旋轉方向滑出去，上旋讓彈回去的球往下壓
  vz+=sS*a*Math.abs(vn)*.18;if(vx*a<0)vy-=sT*Math.abs(vn)*.12;
  if(SOFT){const V=ncSoftVel(a,vin);vx=V.vx;vy=V.vy;vz=V.vz;} // 新卡：軟手攔網，球往上撐高、落在自己場內
  {const sp=Math.hypot(vx,vy,vz);if(sp>20){vx*=20/sp;vy*=20/sp;vz*=20/sp;}}
  const back=vx*a<0;WORLD.ball.x=(back?-a:a)*.15;own(vx,vy);WORLD.ball.vz=vz;b.hit={k:k==='arm'?'blockArm':'block',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,t:WORLD.time};
  // 彈回攻方的球：手會吸掉一部分力量，大多落在攻方場內（以前常常直接飛出底線，變成攻方得分）；偶爾還是會彈出去
  if(back&&(f>.6||rnd()<.85))for(let i=0;i<8;i++){const L=landOf(WORLD.ball);if(L&&Math.abs(L.x)<=M.half-.3&&Math.abs(L.z)<=M.wid-.2)break;WORLD.ball.vx*=.8;WORLD.ball.vz*=.8;if(WORLD.ball.vy>0)WORLD.ball.vy*=.8;}
  // 擦手往後飛、眼看要出界的球：手吸掉一部分力量，多半掉在守方場內可以救的地方（以前一律飛出去＝攻方得分）；完美擊球、瞄準手邊緣打的照樣常常出界
  if(!back&&!SOFT&&!smash&&rnd()<(WORLD.ball.toolAim?BLKR.keepTool:BLKR.keep))for(let i=0;i<10;i++){const L=landOf(WORLD.ball);if(L&&Math.abs(L.x)<=M.half-.4&&Math.abs(L.z)<=M.wid-.3)break;WORLD.ball.vx*=.86;WORLD.ball.vz*=.8;}
  if(smash&&!SOFT)pop(WORLD.ball.attacker||b,'完美擊球！','#ffd23f');
  // 結果：看球彈到哪裡（落點用同一套飛行模擬預測）
  if(back&&f>.6&&WORLD.ball.vy<-1){WORLD.ball.drive=true;WORLD.ball.atk=true;WORLD.ball.power=6;freeze(b.human?.1:.06);slowmo(.12);/* 攔死對方：停頓加短慢動作，2026-12-26 還原成以前的重量 */
    perf(b,'block');trainEv('block',b,'stuff');say('攔網得分！','#7af0c0',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'stuff');pop(b,'BLOCK!','#7af0c0');talk(b,LINES.block);fxAt('#7af0c0',22);doShake(.4);IO.SFX.stuff();res('stuff');featBlkd(b,WORLD.ball.blkAtk);featWin(b,'stuff',WORLD.ball.blkAtk);return true;}
  if(back){say(Math.abs(vz)>4?'碰手彈開！':'攔回去了！可以再碰三次',Math.abs(vz)>4?'#ffb347':'#7af0c0',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'back');pop(b,'BLOCK','#7af0c0');fxAt('#7af0c0',14);doShake(.25);IO.SFX.block();res('back');featBlkd(b,WORLD.ball.blkAtk);return true;}
  const L=landOf(WORLD.ball),out=!L||Math.abs(L.z)>M.wid||Math.abs(L.x)>M.half;
  if(out){say(smash?'撞飛攔網！':'打到攔網的手，飛出界！','#ff8a2a',true);if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'tool');doShake(.3);fxAt('#ff8a2a',12);IO.SFX.block();res('toolOut');return true;}
  if(k==='tip'&&!SOFT){say('擦到攔網的手！還可以碰三次','#c9f0ff');fxAt('#c9f0ff',8);IO.SFX.block();res('tip');featBlkT(b,WORLD.ball.blkAtk);return true;}
  if(f<.2){say(smash?'撞穿攔網！':'打穿攔網！','#ff8a2a');if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'tool');fxAt('#ff8a2a',10);IO.SFX.block();res('through');return true;}
  say(Math.abs(vz)>4?'碰手彈開！':'攔網把球頂起來！還可以碰三次','#c9f0ff');if(typeof HOOKS.blockFx==='function')HOOKS.blockFx(0,yc,zc,'soft');fxAt('#c9f0ff',12);IO.SFX.block();res(Math.abs(vz)>4?'toolIn':'soft');featBlkT(b,WORLD.ball.blkAtk);return true;}
// 球的落點（照現在的速度、含旋轉，模擬到落地）
export function landOf(b0){const b={x:b0.x,y:b0.y,z:b0.z,vx:b0.vx,vy:b0.vy,vz:b0.vz,spS:b0.spS||0,spT:b0.spT||0,spX:b0.spX||0};for(let i=0;i<600;i++){stepB(b,1/60);if(b.y<=BR)return{x:b.x,z:b.z};}return null;}
export let BSTAT={};
