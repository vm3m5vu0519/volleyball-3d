// 接球、一傳品質
import { clamp, rnd } from '../../core/math.js';
import { BR, BUMPY, HANDUP, M, NETH, OVERY } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { SPOT } from '../../data/roles.js';
import { pr, skM, skRk } from '../../model/loadout.js';
import { aiTouchSkill, digAbsorb, diveReachMul, floatResist, passMissMul, passReach, passReachUp } from '../../model/mechanics.js';
import { doOver, doSpike, doTip } from './attack.js';
import { BUMP_P, doSet, planSet, setPhase } from './set.js';
import { isFastT, isQ } from '../../data/sets.js';
import { lobTo } from '../ball/physics.js';
import { doShake, freeze, pop, say, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { blame, ms, perf, pfx } from '../modes/stats.js';
import { trainEv } from '../modes/training.js';
import { IO } from '../ports.js';
import { PRES } from '../pres.js';
import { fault } from '../rules/rally.js';
import { skTouch, teamLead } from '../skills/runtime.js';
import { DEF6, backRow, frontZoneTakeoff, is6 } from '../rules/rotation.js';
import { WORLD, sd, team, tnet } from '../world.js';


export function zoneOf(p){
  if(p.stun>0||p.rec>0)return null;
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),by=WORLD.ball.y-p.y,hd=Math.hypot(WORLD.ball.x-p.x,WORLD.ball.z-p.z);
  // 撲球：判定範圍和品質都下修；來球越快越難撲好（g2 touch 另外依球速再扣）
  if(p.dive>0){const r=diveReachMul(p)*(1+.06*pr(p,'d_dive'))*(p.skOn==='guard'?1+.3*skM(p,'guard'):1),d=Math.hypot(WORLD.ball.x-(p.x+fx*.9),WORLD.ball.z-(p.z+fz*.9));if(d<r&&WORLD.ball.y<.95){const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);return{k:'dig',q:clamp(1-d/r,0,1)*.6*clamp(1.25-v/30,.45,1)+.04};}return null;}
  if(p.y>.2){const hx=p.x+fx*.3,hz=p.z+fz*.3,hy=p.y+HANDUP+.05,d=Math.hypot(WORLD.ball.x-hx,WORLD.ball.z-hz,(WORLD.ball.y-hy)*.9),r=passReachUp(p);
    if(d<r){const apex=clamp(1-Math.abs(p.vy)/2.4,0,1);return{k:'air',q:clamp(1-d/r,0,1)*.55+apex*.45};}return null;}
  if(p.human&&setPhase(p)){if(by>1.25&&by<2.95&&hd<1.2){const d=Math.hypot(hd,(by-OVERY)*.8);return{k:'over',q:clamp(1-d/1.25,0,1)};}}
  else if(by>1.55&&by<2.7&&hd<.8&&!(WORLD.ball.bumpSet&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team)){ /* 低手舉球：讓球掉到腰的高度再墊 */const d=Math.hypot(hd,(by-OVERY)*.8);return{k:'over',q:clamp(1-d/.85,0,1)};}
  const rr=passReach(p)*(WORLD.ball.tip&&pr(p,'c_tip')?1.35:1); // 吊球剋星
  // 快球一幀會飛 0.5 公尺以上：用這一幀球路上離手臂最近的點判定，球不會「穿過」人
  let bx=WORLD.ball.x,byy=WORLD.ball.y,bz=WORLD.ball.z;
  if(WORLD.ball.px!==undefined){const ax=p.x+fx*.35,ay=p.y+BUMPY,az=p.z+fz*.35,sx=WORLD.ball.x-WORLD.ball.px,sy=WORLD.ball.y-WORLD.ball.py,sz=WORLD.ball.z-WORLD.ball.pz,L2=sx*sx+sy*sy+sz*sz;
    if(L2>.04){const k=clamp(((ax-WORLD.ball.px)*sx+(ay-WORLD.ball.py)*sy+(az-WORLD.ball.pz)*sz)/L2,0,1);bx=WORLD.ball.px+sx*k;byy=WORLD.ball.py+sy*k;bz=WORLD.ball.pz+sz*k;}}
  const by2=byy-p.y,hd2=Math.hypot(bx-p.x,bz-p.z);
  if(by2>.2&&by2<1.35&&hd2<rr){const ax=p.x+fx*.35,az=p.z+fz*.35,d=Math.hypot(bx-ax,bz-az,(by2-BUMPY)*.8),dt=1/60,
      nx=WORLD.ball.x+WORLD.ball.vx*dt,ny=WORLD.ball.y+WORLD.ball.vy*dt-4.9*dt*dt-p.y,nz=WORLD.ball.z+WORLD.ball.vz*dt,dn=Math.hypot(nx-ax,nz-az,(ny-BUMPY)*.8);
    // closer：球下一幀會更靠近手臂平台（還在掉進來）。玩家等到最靠近的那一刻才碰（不然球一進判定區邊緣就接，站得再準品質也只有 0.5 左右）
    return{k:'bump',q:clamp(1-d/(rr+.05),0,1),closer:dn<d-.002&&ny>.2};}
  return null;}
export function missChance(p){
  if(p.human||WORLD.ball.lastTeam===p.team||WORLD.ball.lastTeam===null)return 0;
  const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);let s;
  if(WORLD.ball.serve)s=WORLD.ball.float>0?.05:WORLD.ball.drive?.08:.03;
  else if(WORLD.ball.atk)s=(clamp((v-17)/26,0,.3)+(WORLD.ball.heavy?.06:0))*(is6()?DEF6.miss:1);
  else if(WORLD.ball.tip)s=.14;else s=.04;
  return clamp(s*D(p).miss*passMissMul(p),0,.9);}
export function touch(p,z,intent){
  const t=p.team;let q=z.q;const fresh=WORLD.ball.lastTeam!==t;
  if(!fresh&&WORLD.ball.lastP===p&&!WORLD.ball.blockTouch){blame(p);fault(1-t,'連擊犯規');return;}
  const srvK=fresh&&WORLD.ball.serve?WORLD.ball.srvKind:null,srvP=srvK?WORLD.ball.lastP:null,wasAtk=fresh&&(WORLD.ball.atk||WORLD.ball.serve),heavy=fresh&&WORLD.ball.heavy,v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);
  // 攻擊發球犯規（正式規則）：人在前區（離網 3 公尺內），整顆球高於網頂時直接扣或吊對方的發球；後區跳起來扣、球低於網頂打過去都合法
  if(fresh&&WORLD.ball.serve&&z.k==='air'&&(intent==='atk'||intent==='tip')&&Math.abs(p.x)<3&&WORLD.ball.y-BR>NETH){blame(p);fault(1-t,'攻擊發球犯規');return;}
  // 後排攻擊犯規（6 人制）：後排球員在前區（三公尺線前）起跳，把整顆高於網頂的球扣或吊過去；三公尺線後起跳就合法
  if(z.k==='air'&&(intent==='atk'||intent==='tip')&&backRow(p)&&frontZoneTakeoff(p)&&WORLD.ball.y-BR>NETH){blame(p);fault(1-t,'後排攻擊犯規');return;}
  {const B=WORLD.ball,k=B.hitK; /* 賽後數據：記下這球是誰打過來的（第一下沒接起來就算他的分）、上一個碰球的隊友（助攻） */
    if(fresh){B.prevHit=B.lastP&&B.lastTeam!==null&&(k==='atk'||k==='srv'||k==='blk'&&B.atk)?{p:B.lastP,k:k==='atk'?'kill':k==='srv'?'ace':'blk',a:k==='blk'?B.blkAtk:null,s:k==='atk'?B.prevP:null}:null;B.prevP=null;if(k==='atk'||k==='blk'&&B.atk)ms(p,'dig');}
    else{B.prevHit=null;B.prevP=B.lastP;}B.hitK='oth';B.blkAtk=null;B.blkSet=null;}
  if(fresh){WORLD.ball.touches=0;WORLD.ball.setInfo=null;WORLD.ball.setter=null;WORLD.ball.quickMB=null;WORLD.ball.setPlan=null;WORLD.ball.bumpSet=false;}
  WORLD.ball.touches++;if(WORLD.ball.touches>3){blame(p);fault(1-t,'四次擊球');return;}
  WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.spS=0;WORLD.ball.spT=0;WORLD.ball.trailC=null;WORLD.ball.mark=null;WORLD.ball.trail=[]; /* 拖尾只畫這次碰球之後的軌跡（不然會連到上一段，變成空中一條白線） */WORLD.ball.lastTeam=t;WORLD.ball.lastP=p;WORLD.ball.blockTouch=false;WORLD.ball.cool=.2;WORLD.ball.letGo=null;if(WORLD.ball.touches===1){WORLD.ball.passSer=WORLD.ball.serial;for(const hs of team(t))if(hs.human&&hs.setPick&&hs.setPick.s===-1)hs.setPick.s=WORLD.ball.serial;}
  const flt=fresh?(WORLD.ball.float||0):0; /* 跳飄球：飄得越兇越難接 */
  WORLD.ball.serve=false;WORLD.ball.atk=false;WORLD.ball.perfect=false;WORLD.ball.heavy=false;WORLD.ball.float=0;WORLD.ball.tip=false;
  p.touchFx=.8;p.touchN=String(WORLD.ball.touches);
  if(wasAtk)q*=clamp(1.15-(v-13)/26+digAbsorb(p),.3,1);
  // AI 品質：來球難度（z.q、球速）＋能力＋比較大的隨機起伏（讓一傳有好有壞，後面的節奏才會不同）
  if(!p.human)q=clamp(q*.5+.19+aiTouchSkill(p,z.k)+(rnd()-.5)*.6+D(p).q+(teamLead(p.team)?.03:0),0,1);
  // 接跳發、跳飄：沒站到好位置（球沒到身體正前方）、還在移動、沒擺接球姿勢，接球品質下降得比接一般發球多
  if(srvK&&z.k!=='air'){const hard=(srvK==='jump'?.2:srvK==='jf'?.24:.08)*(p.human?1:.6)*(pr(srvP,'c_seam')?1.35:1),mv=Math.hypot(p.vx,p.vz); /* AI 站位是自動的，影響打六折 */
    q*=1-hard*(1-clamp(z.q,0,1));if(mv>2.5)q*=1-hard*.35;if(p.human&&!p.ready&&hard>.15)q*=.95;}
  if(flt>1.05)q*=clamp(1.08-(flt-1)*.75*(1-.3*pr(p,'d_float'))+floatResist(p),.5,1);
  if(fresh&&z.k!=='air'){q=Math.min(1,q+.025*pr(p,'d_pass')+(p.skOn==='eye'?(.06+.04*skRk(p,'eye'))*skM(p,'eye'):0));if(z.k==='dig'&&p.skOn==='guard')q=Math.max(q,.5);}
  // 玩家站對位置（判定品質 z.q 夠好）接一傳：最差也是 C，不會因為球速、跳發等扣分一路掉到接壞過網
  if(p.human&&fresh&&z.k==='bump'&&!z.shank)q=Math.max(q,clamp(.25+(z.q-.45)*.6,.1,.4));
  if(z.shank){q=.03+rnd()*.15;pop(p,'接壞了','#a9b0cc');}
  if(HOOKS.qlog)HOOKS.qlog(p,z,q,{v,srvK,flt,wasAtk,fresh}); // 測試用：最後的接球品質（tests/node/fuzz/receive.mjs）
  if(z.k==='air'&&WORLD.ball.setInfo&&WORLD.ball.setInfo.boost&&WORLD.ball.setInfo.hitter===p)q=Math.min(1,q+WORLD.ball.setInfo.boost); // 神準舉球：攻手品質加一點
  p.swing=.35;
  if(wasAtk&&!srvK&&pr(p,'c_absorb'))q=Math.max(q,.4); // 卸力：接扣球品質最低 40%、不會被打飛
  if(heavy&&q<.55&&!pr(p,'c_absorb')){p.stun=.8;p.vx=-tnet(t)*2.6;p.vz=0;p.vy=2.6;p.pose='stun';
    WORLD.ball.vy=4.5+rnd()*1.5;WORLD.ball.vx=-tnet(t)*(.8+rnd()*1.5);WORLD.ball.vz=(rnd()-.5)*2.5;WORLD.ball.drive=false;WORLD.PC={};
    pop(p,'被打飛！','#ff8a2a');HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ff8a2a',16,4);doShake(.3);IO.SFX.block();return;}
  let act;
  // 跳舉：舉球手在空中碰第二球＝舉球（按輕打鍵＝吊二次球）
  if(z.k==='air'&&!fresh&&WORLD.ball.touches===2&&p===WORLD.ball.setter&&intent!=='tip'&&(intent==='jset'||p.human&&p.role==='set'&&intent!=='atk'))act='set';
  else if(intent==='tip'&&(z.k==='air'||WORLD.ball.touches===3||fresh===false&&WORLD.ball.touches>=2))act='tip';
  else if(z.k==='air'&&(intent==='atk'||intent==='tip'||(!p.human&&WORLD.ball.touches>=2&&p!==WORLD.ball.setter)))act=intent==='tip'?'tip':'spike';
  else act=WORLD.ball.touches===1?'pass':WORLD.ball.touches===2?'set':'over';
  p.pose=act==='spike'||act==='tip'&&z.k==='air'?'spike':z.k==='over'||act==='set'&&z.k!=='bump'?'over':z.k==='dig'?'dig':'bump';
  if(p.pose==='bump')IO.actKey(p,'bump',.06);else if(p.pose==='over')IO.actKey(p,'set',.08);
  else if(p.pose==='spike'&&!(p.act&&p.act.slot==='spike'))IO.actKey(p,'spike',.08);
  if(act==='pass')doPass(p,q,wasAtk,z);else if(act==='set')doSet(p,q,z);else if(act==='spike')doSpike(p,q,z.late||0);else if(act==='tip')doTip(p,q);else doOver(p,q);
  skTouch(p,act,q);if(WORLD.ball.touches===1&&fresh){if(wasAtk)perf(p,'dig');else if(q>.7)perf(p,'goodPass');if(WORLD.ball.serve||wasAtk)trainEv('pass',p,q);}if(act==='set')perf(p,'set');
  if(WORLD.state==='play'&&act!=='pass'&&(p.human||act==='spike')){const lab=q>.82?['PERFECT','#ffd23f']:q>.5?['GOOD','#3ee0a0']:['BAD','#a9b0cc'];pop(p,lab[0],lab[1]);}
  // 頓點：接到、扣到的瞬間整場停一下，你自己的動作停得比較明顯
  freeze(act==='spike'?(p.human?(q>.82?.13:.09):.05):p.human?.07:wasAtk?.035:0);if(p.human)doShake(act==='spike'?.25:.08);
  if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,act,q,z.k,v,wasAtk);
  PRES.ballPop=act==='spike'?1:.6;if(p.human){if(act==='spike'||act==='tip')PRES.fovKick=act==='spike'?(q>.82?7:4.5):2;else PRES.camKick=z.k==='over'?.05:.11;}}
// 一傳評分：A 到位（落在舉球位置）、B 偏一點（偏 1–2 公尺）、C 偏很多（偏 2–4 公尺，常到 3 公尺線附近）、D 接壞（亂飛，可能直接過網）
// 偏的方向大多往後場或兩側，偶爾太貼網；評分會顯示在接球的人頭上
export const PASS_G={A:['A 到位','#ffd23f'],B:['B 偏一點','#3ee0a0'],C:['C 偏很多','#ffb347'],D:['D 接壞了','#a9b0cc']};
export const passGrade=q=>q>.72?'A':q>.48?'B':q>.24?'C':'D';
export function doPass(p,q,wasAtk,z){
  pfx(p,'rcv',1.5+4*q+(wasAtk?2:0));
  const t=p.team,sdt=sd(t),g=passGrade(q),ss=SPOT.set.a;
  const st=team(t).find(x=>x.role==='set'&&x!==p&&x.stun<=0);
  const off={A:.25*rnd(),B:1+rnd(),C:2.2+rnd()*1.8,D:3+rnd()*3}[g];
  const a=(g==='B'||g==='C')&&rnd()<.2?Math.PI*(.75+rnd()*.5):(rnd()-.5)*Math.PI*1.2; // 0＝往後場、±π/2＝往兩側、π＝貼網
  let tx=sdt*clamp(ss.d+off*Math.cos(a),.4,M.half+.5),tz=clamp(ss.z+off*Math.sin(a),-M.wid-(g==='D'?.8:-.3),M.wid+(g==='D'?.8:-.3));
  let apex={A:2.85,B:3.05,C:3.4,D:3+rnd()*1.6}[g];if(st&&st.human)apex+=1.9; // 玩家舉球：一傳傳高，多一點判斷時間
  if(g==='D'&&q<.15&&rnd()<(p.human&&z&&z.q>.3?.08:.25)){ /* 接壞才可能直接過網；玩家有站到位幾乎不會 */tx=sd(1-t)*(1+rnd()*2);say('一傳直接過網！','#a9b0cc');}
  lobTo(tx,0,tz,apex);WORLD.ball.passQ=q;WORLD.ball.passG=g;IO.SFX.hit();HOOKS.cloud(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z);
  if(WORLD.state==='play')pop(p,PASS_G[g][0],PASS_G[g][1]);
  // 一傳太偏：AI 舉球員來不及到球下面，改用低手舉（球站在腰的高度接，見 brain 的站位、zoneOf）；玩家舉球看自己用哪種方式碰球
  WORLD.ball.bumpSet=!(st&&st.human)&&rnd()<BUMP_P['ABCD'.indexOf(g)]+(st?0:.25);
  // 舉球暗號：AI 舉球時，一傳出手就決定托給誰、什麼球路（快攻的中柱先衝、平快的邊攻提早往前站；托給玩家時只有他的畫面會顯示）
  if(st&&st.human){WORLD.ball.setPlan=null;WORLD.ball.fastPlan=false;const mb=team(t).find(x=>x.role==='mb'&&!x.human&&x!==p&&x.stun<=0&&!backRow(x));if(mb&&q>.6&&rnd()<.35)WORLD.ball.quickMB=mb;}
  else{const P=planSet(t);WORLD.ball.setPlan=P;WORLD.ball.fastPlan=!!P&&isFastT(P.type);WORLD.ball.quickMB=P&&isQ(P.type)&&!P.h.human&&P.h!==p?P.h:null;}
  if(wasAtk&&q>.6)talk(p,'接到了！');}
