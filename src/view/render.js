// 每一畫格的 3D 繪製
import { fxTrailCol } from './fx/custom.js';
import { clamp, lerp } from '../core/math.js';
import { BR, HANDUP, M, OVERY } from '../data/court.js';
import { cursorG } from '../input/devices.js';
import { S } from '../model/settings.js';
import { humanAim } from '../sim/actions/aim.js';
import { CUE_COL, hitCue, setCue, setPhase } from '../sim/actions/set.js';
import { predict } from '../sim/ball/physics.js';
import { PRES } from '../sim/pres.js';
import { WORLD, inMatch, sd, team } from '../sim/world.js';
import { tutOn } from '../sim/modes/training.js';
import { ballM, ballMesh, ballSpinFx, glow } from './ball.js';
import { FPT, updateCamera } from './camera.js';
import { poseRig } from './character/animator.js';
import { blobs, rigs } from './character/rig.js';
import { aimM, blob, cueM, disc, dropL, meRing, ring, ring2 } from './markers.js';
import { NP, ptsM } from './particles.js';
import { fxRender } from './post.js';
import { RS, cam, renderer } from './renderer.js';
import { ribbon, updRibbon } from './ribbon.js';
import { dummy, ray, tmpC } from './scratch.js';
import { tellD, tellM } from './tell.js';
import { pr } from '../model/loadout.js';
import { hasT } from '../data/traits.js';
import { updTraj } from './trajectory.js';

let srvAimO=null;
export function render(dt){
  if(!renderer)return;
  // 動態解析度：每格平均超過 19 毫秒（低於約 52 fps）就降低 3D 畫面解析度，順暢優先；夠快時再慢慢調回
  //   2026-12-04 使用者：「畫面看起來糊糊的」。實測（內顯、1904×985）：降到 60% 只畫 1142×591 再拉大，每格卻沒有變快（卡的是運算不是畫素）。
  //   現在最低只到 75%；降了之後 2.5 秒沒有快一成以上就調回 100%，90 秒內不再降
  {const ft=window.__ftEMA,now=performance.now()/1000;if(ft!==undefined&&inMatch()){if(now<DRS.lock){}else if(DRS.k<1&&DRS.ft0&&now-DRS.t>2.5&&ft>DRS.ft0*.88){DRS.k=1;DRS.ft0=0;DRS.t=now;DRS.lock=now+90;}else if(ft>19&&DRS.k>.75&&now-DRS.t>1){if(DRS.k>=1)DRS.ft0=ft;DRS.k=Math.max(.75,DRS.k-.12);DRS.t=now;}else if(ft<12.5&&DRS.k<1&&now-DRS.t>4){DRS.k=Math.min(1,DRS.k+.08);DRS.t=now;}}
    const pr=RS*DRS.k;if(Math.abs(renderer.getPixelRatio()-pr)>.01){renderer.setPixelRatio(pr);renderer._w=0;}}
  const w=innerWidth,h=innerHeight;if(renderer._w!==w||renderer._h!==h){renderer._w=w;renderer._h=h;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}
  updateCamera(dt);
  // 自己發球、球已經拋出去：準星的出發點固定在拋球那一刻的鏡頭位置。跳發、跳飄的人會助跑起跳，鏡頭跟著往前往上，
  // 準星在地上指到的點會一路往前滑（實測落點移動 2.7 公尺），輔助線和實際落點都跟著跑；固定之後只有轉鏡頭才會改落點
  cursorG.ok=false;if(true){ray.setFromCamera({x:0,y:0},cam);const d=ray.ray.direction,tossing=WORLD.state==='serve'&&WORLD.human&&WORLD.server===WORLD.human&&WORLD.ball&&WORLD.ball.toss,o=tossing?(srvAimO||(srvAimO=ray.ray.origin.clone())):ray.ray.origin;if(!tossing)srvAimO=null;
    if(d.y<-.01){const k=-o.y/d.y;cursorG.x=o.x+d.x*k;cursorG.z=o.z+d.z*k;}else{cursorG.x=o.x+d.x*40;cursorG.z=o.z+d.z*40;}cursorG.ok=true;
    if(FPT.on){cursorG.x=FPT.ax;cursorG.z=FPT.az;}}   // 第一人稱進攻：鏡頭鎖在球上，落點用另外的標記（view/camera.js）
  WORLD.players.forEach((p,i)=>rigs[i]&&poseRig(p,rigs[i],dt));
  // 擋在鏡頭前面的隊友變半透明，看得到自己和球
  WORLD.players.forEach((p,i)=>{const Rg=rigs[i];if(!Rg)return;const cx=cam.position.x,cz=cam.position.z,dd=Math.hypot(cx-p.x,cz-p.z);let block=false;
    if(WORLD.human&&!p.human){const hx=WORLD.human.x-cx,hz=WORLD.human.z-cz,L=Math.hypot(hx,hz)||1,t=((p.x-cx)*hx+(p.z-cz)*hz)/L;block=t>0&&t<L-.3&&Math.abs((p.x-cx)*hz-(p.z-cz)*hx)/L<.9;}
    {const fp=p===WORLD.human&&(S.cam|0)===3&&WORLD.state!=='menu'&&WORLD.state!=='over',hb=Rg.glb&&Rg.glb.B&&Rg.glb.B.Head,hide=fp&&!hb;if(Rg.g.visible===hide)Rg.g.visible=!hide;
      if(hb&&!!hb.userData.fpHide!==fp){if(fp){hb.userData.fpS0=hb.scale.clone();hb.scale.multiplyScalar(.001);}else hb.scale.copy(hb.userData.fpS0);hb.userData.fpHide=fp;}}   // 第一人稱：自己的身體不畫（不然鏡頭在頭裡面）
    const fade=!p.human&&(S.cam|0)!==2&&!PRES.intro&&(dd<2.6||block),op=fade?(block?.3:clamp((dd-1.2)/1.4,.2,1)):1;   /* 王牌登場特寫（PRES.intro）時不變透明 */
    // 2026-12-04：以前只改單一材質的網格，臉、頭髮這種多材質的沒變，所以靠近鏡頭的人只剩一顆頭浮在空中（截圖複查看到好幾次）→ 多材質的也一起改
    if(Rg.op!==op){Rg.op=op;Rg.g.traverse(o=>{if(o.isMesh&&o!==Rg.aura&&o.material)for(const m of [].concat(o.material)){if(m.userData.op0===undefined){m.userData.op0=m.opacity;m.userData.wasT=!!m.transparent;}m.transparent=op<1||!!m.userData.wasT;m.opacity=op*m.userData.op0;m.depthWrite=!m.userData.wasT;}});}});
  for(let i=0;i<blobs.length;i++){const p=WORLD.players[i],b=blobs[i];if(!p)continue;b.position.set(lerp(p.ox,p.x,PRES.ALPHA),.018,lerp(p.oz,p.z,PRES.ALPHA));const k=clamp(1-p.y*.35,.45,1);b.scale.set(k,k,1);}
  const vis=!!WORLD.ball&&WORLD.state!=='menu'&&WORLD.state!=='over'&&!PRES.intro;   /* 王牌登場特寫時球不畫（會擋在鏡頭前） */ballMesh.visible=blob.visible=vis;
  if(vis){if(PRES.ballPop>0)PRES.ballPop=Math.max(0,PRES.ballPop-dt*7);ballMesh.scale.setScalar(1.55*(1+.35*PRES.ballPop));ballMesh.position.set(lerp(WORLD.ball.ox,WORLD.ball.x,PRES.ALPHA),lerp(WORLD.ball.oy,WORLD.ball.y,PRES.ALPHA),lerp(WORLD.ball.oz,WORLD.ball.z,PRES.ALPHA));ballSpinFx(ballMesh,dt);
    const gc=null;glow.visible=!!gc;
    if(gc){glow.material.color.set(gc);glow.position.copy(ballMesh.position);glow.scale.setScalar((WORLD.ball.meteor?1.5:1)*(1+.15*Math.sin(WORLD.time*40)));}ballM.emissive.set(gc||'#222');
    blob.position.set(ballMesh.position.x,.02,ballMesh.position.z);const s=clamp(1.3-WORLD.ball.y*.07,.45,1.3);blob.scale.setScalar(s);
    // 球的拖尾（2026-11-24 使用者：新增球的軌跡，比較能專注在球）：球在飛就有。一般＝藍色、越快越明顯；重扣和跳發＝桃紅（橘紅在木頭地板上會融進去）；技能＝技能的顏色
    const spd=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz),tl=WORLD.state==='play'&&WORLD.ball.trail.length>3,fast=tl&&(WORLD.ball.atk||WORLD.ball.serve&&WORLD.ball.drive)&&spd>8,myC=WORLD.ball.trailC||fxTrailCol(),tc=tl&&!!myC; /* 技能的顏色優先，再來是扣球的人自己選的尾跡顏色（view/fx/custom.js） */
    ribbon.visible=!!(tl&&(fast||tc||spd>2.5)); /* 一定要是 true/false：null 在 three.js 會被當成「顯示」，拖尾就凍在空中 */
    if(ribbon.visible){updRibbon(myC||(fast?'#ff1f8f':'#1e8fff'));ribbon.material.opacity=myC?.95:fast?.85:clamp(.22+spd*.035,.3,.62);}}
  else{glow.visible=false;ribbon.visible=false;}
  updTraj();
  // 預判提示：對方攻手在空中、已經決定落點時才出現；越接近擊球越清楚，但一直都很淡
  {let hh=null;if(S.tell!=0&&WORLD.state==='play')hh=team(1-WORLD.ME).find(q=>q.y>.15&&q.plan&&q.plan.aim);tellM.visible=tellD.visible=!!hh;
    if(hh){const tx=sd(WORLD.ME)*hh.plan.aim.d,tz=hh.plan.aim.z,sx=lerp(hh.ox,hh.x,PRES.ALPHA),sz=lerp(hh.oz,hh.z,PRES.ALPHA),dx=tx-sx,dz=tz-sz,L=Math.hypot(dx,dz)||1;
      // 看穿（對策技能）：一起跳就完整出現、比較亮；百變攻手、左撇子（沒有「左手習慣」）比較晚才看得出來
      const me=WORLD.human,rd=pr(me,'c_read')>0,late=!rd&&(hasT(hh,'multi')||hasT(hh,'lefty')&&!(pr(me,'c_lefty')>0)),k=rd?1:clamp((hh.airT||0)/(late?.75:.35),0,1)*(late?.7:1);
      tellM.position.set((sx+tx)/2,.025,(sz+tz)/2);tellM.rotation.set(-Math.PI/2,0,0);tellM.rotation.y=Math.atan2(dx,dz)+Math.PI;tellM.scale.set(hh.plan.k==='tip'?.7:1.1,L,1);
      tellM.material.opacity=(.1+.25*k)*(rd?1.4:1);tellD.position.set(tx,.026,tz);tellD.scale.setScalar(hh.plan.k==='tip'?.9:1.3);tellD.material.opacity=.06+.14*k;}}
  let showL=false;const hc=hitCue(WORLD.human);
  const spH=WORLD.human&&setPhase(WORLD.human);   // 舉球時一定標出球到頭上的位置
  if(vis&&WORLD.state==='play'&&(S.hint||spH||tutOn())&&!hc){ /* 球托給你之後只標擊球點，不另外標落地點（兩個圈會搞混） */const L=spH?predict(OVERY):predict(0);if(L){const mine=Math.sign(L.x)===sd(WORLD.ME),out=!spH&&(Math.abs(L.x)>M.half+BR||Math.abs(L.z)>M.wid+BR),you=spH||WORLD.ball.call[WORLD.ME]===WORLD.human&&mine;
    if(mine||S.hint==2){showL=true;const col=out?'#a6adc2':you?'#ffe14d':mine?'#ff6b7f':'#ffffff',r=.85+Math.min(L.t,1.5)*.6,pl=.7+.3*Math.sin(WORLD.time*14),op=mine?1:.6;
      for(const m of [ring,disc,ring2])m.position.set(L.x,.03,L.z);ring.scale.setScalar(r);disc.scale.setScalar(r);ring2.scale.setScalar(r*1.08);ring.rotation.z=WORLD.time*2.2;ring2.rotation.z=-WORLD.time*1.4;
      ring.material.color.set(col);disc.material.color.set(col);ring2.material.color.set(col);ring.material.opacity=op*pl;ring2.material.opacity=.85*op;
      dropL.visible=WORLD.ball.y>.5;dropL.position.set(ballMesh.position.x,0,ballMesh.position.z);dropL.scale.y=Math.max(.01,ballMesh.position.y);}}}
  ring.visible=disc.visible=ring2.visible=showL;if(!showL)dropL.visible=false;
  meRing.visible=false;if(WORLD.human){meRing.position.set(lerp(WORLD.human.ox,WORLD.human.x,PRES.ALPHA),.03,lerp(WORLD.human.oz,WORLD.human.z,PRES.ALPHA));meRing.material.opacity=.55+.3*Math.sin(WORLD.time*5);}
  // 舉球暗號的打點（只有被托球的玩家看得到）：顏色照球路，一閃一閃
  const cue=setCue(WORLD.human)||hc;cueM.visible=!!(cue&&!cue.other);if(cueM.visible){cueM.position.set(cue.x,.035,cue.z);cueM.material.color.set(CUE_COL[cue.k]);cueM.scale.setScalar(2+.25*Math.sin(WORLD.time*9));}
  // 瞄準落點：發球時、扣球（在空中、自己隊的第二／三球）時都顯示準星對到的落點；球已經掉過擊球點（晚打）變橘色＝會打得比較深、比較弱
  const H=WORLD.human,spAim=!!H&&WORLD.state==='play'&&H.y>0&&!H.hitDone&&WORLD.ball.lastTeam===H.team&&WORLD.ball.touches>=1&&WORLD.ball.lastP!==H;
  aimM.visible=!!H&&(WORLD.state==='serve'&&WORLD.server===H||spAim);if(aimM.visible){const a=humanAim(H.team),lateB=spAim&&WORLD.ball.vy<0&&WORLD.ball.y<H.y+HANDUP-.1;aimM.material.color.set(lateB?'#ffa040':'#c8ff3a');aimM.position.set(sd(1-H.team)*a.d,.03,a.z);aimM.scale.setScalar(1+.06*Math.sin(WORLD.time*10));aimM.rotation.z=WORLD.time*1.8;}
  let n=0;for(const q of PRES.parts){if(n>=NP)break;dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(q.t*9,q.t*7,0);dummy.scale.setScalar(q.big?(.9+(.75-q.t)*1.8):   /* 2026-12-07：接球、飛撲的煙塵原本放大到 7 倍（每顆約 34 公分的不透明白方塊，16 顆疊在鏡頭前變成一大塊白色擋住球），縮成最多約 11 公分 */Math.min(1,q.t*2)+.3);dummy.updateMatrix();ptsM.setMatrixAt(n,dummy.matrix);tmpC.set(q.c);ptsM.setColorAt(n,tmpC);n++;}
  ptsM.count=n;ptsM.instanceMatrix.needsUpdate=true;if(ptsM.instanceColor)ptsM.instanceColor.needsUpdate=true;
  fxRender(dt);}
export const DRS={k:1,t:0,ft0:0,lock:0};
