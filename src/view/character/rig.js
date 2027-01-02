// 建立角色模型（內建人偶／VRM）、重定向、手部、頭部朝向
import { angDiff, clamp } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { BODYV } from '../size.js';
import { ROLES } from '../../data/roles.js';
import { SCHOOLS } from '../../data/tournament.js';
import { MATCH } from '../../sim/modes/config.js';
import { S } from '../../model/settings.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { accAttach } from './accessories.js';
import { ACC_ON } from '../../data/accessories.js';
import { blendMocap } from './mocap.js';
import { bodySetup } from './bodyMotion.js';
import { pxBuild, pxLink } from './bodyProxy.js';
import { jerseyTex, mouthClean } from './jersey.js';
import { WAIT_HAIR } from '../../data/skins.js';
import { celGeo, celHook, celKind, celMat, celOutline, isCel } from './cel.js';
import { ALIAS, HIPY, L1, L2, capsule, findBone } from './skeleton.js';
import { skinOf } from './skins.js';
import { lodFrom, lodSetup, lodWarm, shadowSetup } from './lod.js';
import { vrmSetup } from './vrmRuntime.js';
import { OUTM, TH, cam, gm, gmS, renderer, scene, tm } from '../renderer.js';
import { animeMat, animeOutline, toonKind } from './toon.js';
export let RT, HP, HL, BLOBM, BLOBG;

export let rigs=[];
// 球衣顏色：全國大賽的對手穿自己學校的（data/tournament.js 的 kit），其他照紅隊、藍隊
const kitOf=p=>{const s=MATCH.mode==='tour'&&p.team!==WORLD.ME&&SCHOOLS[MATCH.school];return s&&s.kit?s.kit:COL[p.team];};
export function buildRig(p,sc=scene){
  const c=kitOf(p),root=new TH.Group(),hips=new TH.Group();hips.position.y=HIPY;root.add(hips);
  const body=tm(c.shirt),dark=tm(c.dark),skin=tm('#f1c9a5');const simple=[];
  const add=(par,geo,mat,x=0,y=0,z=0)=>{const o=new TH.Mesh(geo,mat);o.position.set(x,y,z);par.add(o);simple.push(o);return o;};
  const legs=[-1,1].map(s=>{const th=new TH.Group();th.position.set(s*.092,-.06,0);hips.add(th);add(th,capsule(.075,L1),dark);
    const kn=new TH.Group();kn.position.y=-L1;th.add(kn);add(kn,capsule(.055,L2),skin);const ft=new TH.Group();ft.position.y=-L2;kn.add(ft);add(ft,new TH.BoxGeometry(.1,.07,.24),dark,0,-.03,.05);return{th,kn,ft};});
  const spine=new TH.Group();spine.position.y=.03;hips.add(spine);add(spine,new TH.CylinderGeometry(.17,.15,.55,12).translate(0,.28,0),body);
  const head=new TH.Group();head.position.y=.64;spine.add(head);add(head,new TH.SphereGeometry(.11,14,10),skin,0,.12,0);
  const arms=[-1,1].map(s=>{const sh=new TH.Group();sh.position.set(s*.205,.48,0);spine.add(sh);add(sh,capsule(.05,.3),skin);const el=new TH.Group();el.position.y=-.3;sh.add(el);add(el,capsule(.04,.27),skin);const hd=new TH.Group();hd.position.y=-.27;el.add(hd);return{sh,el,hd};});
  const aura=new TH.Mesh(new TH.SphereGeometry(.7,18,14),new TH.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.2,blending:TH.AdditiveBlending,depthWrite:false}));aura.position.y=1;aura.scale.set(.85,1.45,.85);root.add(aura);
  sc.add(root);const R={g:root,hips,spine,head,legs,arms,aura,simple,pl:p,mw:0};
  const hair=hairGroup(p);
  if(!attachGLB(R,p,hair)){head.add(hair);hair.position.y=.12;hair.scale.setScalar(1.05);}
  return R;}
// 髮型＋頭帶（v7 的角色辨識度）：掛在頭骨上
export function hairGroup(p){const g=new TH.Group(),hm=tm(WAIT_HAIR[p.ch.id]||p.ch.hair),st=p.ch.style;
  const P=(geo,x,y,z,rx=0,rz=0,sx=1,sy=1,sz=1)=>{const m=new TH.Mesh(geo,hm);m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.scale.set(sx,sy,sz);g.add(m);const o=new TH.Mesh(geo,OUTM);o.scale.setScalar(1.08);m.add(o);return m;};
  P(new TH.SphereGeometry(.112,20,12,0,Math.PI*2,0,Math.PI*.55),0,.005,-.01,-.35);
  if(st==='spiky')[[-.05,.1,-.02,-.6,-.5],[0,.12,-.04,-.6,0],[.05,.1,-.02,-.6,.5],[-.03,.08,-.09,-.9,-.3],[.035,.07,-.1,-.9,.3]].forEach(([x,y,z,rx,rz])=>P(new TH.ConeGeometry(.04,.13,6),x,y,z,rx,rz));
  if(st==='buns'){P(new TH.SphereGeometry(.045,10,8),-.08,.08,-.03);P(new TH.SphereGeometry(.045,10,8),.08,.08,-.03);}
  if(st==='bowl')P(new TH.CylinderGeometry(.118,.118,.05,22,1,true),0,.01,0);
  if(st==='pony')P(new TH.CylinderGeometry(.04,.015,.3,8).translate(0,-.15,0),0,.04,-.11,.35);
  if(st==='short'){P(new TH.BoxGeometry(.03,.12,.14),-.1,-.02,-.01);P(new TH.BoxGeometry(.03,.12,.14),.1,-.02,-.01);}
  const band=new TH.Mesh(new TH.TorusGeometry(.112,.013,6,28),tm(COL[p.team].band));band.position.y=.02;band.rotation.x=Math.PI/2-.25;g.add(band);
  return g;}
export function outlineMat(w){const m=new TH.MeshBasicMaterial({color:'#140d22',side:TH.BackSide,skinning:true});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed = vec3( position ) + normal * '+w.toFixed(5)+';');};return m;}
// 換場時每個人的材質會各複製一份，three.js 的 clone 不會帶走改過的著色器，動漫著色和描邊就不見了：一起帶過去（內建的、自己上傳的都要）
function keepToon(m){const c0=m.clone;m.clone=()=>{const c=c0.call(m);c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;return keepToon(c);};return m;}
export function attachGLB(R,p,hair){
  const sk=skinOf(p),src=sk?sk.gltf:PRES.GLBSRC;
  if(!src||!TH.SkeletonUtils)return false;
  const c=kitOf(p),m=TH.SkeletonUtils.clone(src.scene);
  // 自訂角色：保留原本的貼圖和顏色，只換成卡通光影；預設人偶：用隊伍顏色
  const toon=(o,mt)=>{if(!mt)return mt;const nm=(mt.name||'')+' '+(o.name||''),flat=/face|eye|mouth|brow|lash/i.test(nm);const n=new TH.MeshToonMaterial({color:mt.color?mt.color.clone():new TH.Color('#fff'),map:mt.map||null,gradientMap:gmS,skinning:!!o.isSkinnedMesh,
      transparent:!!mt.transparent,opacity:mt.opacity??1,alphaTest:mt.alphaTest||(mt.transparent?.05:0),side:mt.side??TH.FrontSide,emissive:mt.emissive?mt.emissive.clone():new TH.Color(0),emissiveMap:mt.emissiveMap||null});n.name=mt.name;const kd=toonKind(mt.name,o.name);animeMat(n,sk&&sk.flatHair&&kd==='hair'?'flat':kd);if(sk)keepToon(n);   /* 髮片頭髮（sk.flatHair）：明暗已經畫在貼圖上，不再照每片的方向算光、不描邊，否則遠看是一片雜點 */n.userData.wasT=!!mt.transparent;   /* 動漫風著色：view/character/toon.js */n.userData.op0=mt.opacity??1;if(mt.transparent)n.depthWrite=false;return n;};
  m.traverse(o=>{if(o.isMesh){o.frustumCulled=false;
    if(sk&&isCel(o)){celGeo(o.geometry);o.material=celMat(src.cels?src.cels[o.userData.cel||0]:src.cel,1,sk,celKind(o));celHook(o);if(o.material.userData.wasT)o.renderOrder=/^film/.test(o.name)?2:1;}   /* 自己帶著色資料的角色：見 cel.js */
    else if(sk)o.material=Array.isArray(o.material)?o.material.map(mt=>toon(o,mt)):toon(o,o.material);
    else{const nm=((o.material&&o.material.name)||'')+o.name,joint=/joint|dark|shoe/i.test(nm);o.material=new TH.MeshToonMaterial({color:joint?c.dark:c.shirt,gradientMap:gm,skinning:!!o.isSkinnedMesh});}}});
  if(sk){hair=null;
    // 自己上傳的：上衣染成隊伍顏色；同一模型依位置換髮色；Seed-san 背後的機械手臂和背包拿掉
    const HAIRS=['#ffffff','#d9a27a','#f2d27a','#c9b6ff'],hc=new TH.Color(HAIRS[(ROLES.indexOf(p.role)+p.team*2)%4]),tc=new TH.Color(c.shirt).lerp(new TH.Color('#ffffff'),.35);
    m.traverse(o=>{if(!o.isMesh)return;const ms=Array.isArray(o.material)?o.material:[o.material],nm=o.name+' '+(o.parent?o.parent.name:'');
      if(/robo_arm/i.test(nm)||ms.some(mt=>/^(backpack|robo_|arm_plastic|armgear|green_emit|anim_logo)/i.test(mt.name||''))){o.visible=false;return;}
      ms.forEach(mt=>{const n=mt.name||'';if(/^jersey_/.test(n)){mt.map=jerseyTex(sk,n.slice(7),c,p.num||1);mt.color.set('#ffffff');mt.emissiveMap=null;mt.emissive.set(0);}   /* 球衣、短褲：見 jersey.js */
        else if(/tops|huku/i.test(n)){if(!sk.plain)mt.color.copy(tc);}   /* 內建的範例角色（plain）保留原本的衣服顏色；自己上傳的照舊染成隊伍顏色 */
        else if(sk.hair&&/hair/i.test(n))mt.color.set(sk.hair[/HAIR_0[2-9]/.test(n)?1:0]||sk.hair[0]);else if(/hair/i.test(n)&&!sk.flatHair){const c0=mt.color,wh=c0.r>.9&&c0.g>.9&&c0.b>.9;if(wh)mt.color.copy(hc);else mt.color.lerp(hc,.15);}});});}
  let B={};Object.keys(ALIAS).forEach(n=>B[n]=findBone(m,n));
  if(['Hips','Spine','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'].some(n=>!B[n]))return false;
  const outl=[];m.traverse(o=>{if(o.isSkinnedMesh)outl.push(o);});
  // 身體、頭髮、外套用的是同一副骨架：共用一份，不要每格各算一次、各傳一次給顯示卡（骨頭多、塊數多的角色差很多）
  if(sk){const seen=[];for(const o of outl){const k=o.skeleton,f=seen.find(q=>q.bones.length===k.bones.length&&q.bones.every((b,i)=>b===k.bones[i])&&q.boneInverses.every((v,i)=>v===k.boneInverses[i]||v.equals(k.boneInverses[i])));if(f)o.skeleton=f;else seen.push(k);}}
  R.g.add(m);m.updateMatrixWorld(true);
  const wp=n=>B[n].getWorldPosition(new TH.Vector3()),legLen=wp('LeftUpLeg').distanceTo(wp('LeftLeg'))+wp('LeftLeg').distanceTo(wp('LeftFoot'));
  let body=sk?bodySetup(m):null,px=null;const RB=B;   // 照新骨架規格做的角色（見 bodyMotion.js）
  if(sk&&!body&&!window.__noProxy){px=pxBuild(R,m,B);if(px){pxLink(px);body=bodySetup(px.root,px);if(body)B=px.B;else{m.remove(px.root);px=null;}}}   // 一般模型：搭一副中介骨架來用同一套動作（見 bodyProxy.js）
  // 一般角色照腿長縮放（姿勢是照隱形骨架的腿算的）；新規格的角色自己會踩地，照身高縮放，才不會因為腳踝高、腿的比例不同變成巨人
  m.scale.multiplyScalar(body?(sk.tall||1.78)*BODYV/(body.top*body.u):(L1+L2)/Math.max(1e-4,legLen));m.updateMatrixWorld(true);
  // 描邊會讓蒙皮網格多畫一次，只在「高」畫質開
  if(S.gfx>=2&&!sk)outl.forEach(o=>{const k=o.clone();k.material=outlineMat(.012/m.scale.x);o.parent.add(k);});
  // 自訂角色的描邊：「中」畫質以上（每個蒙皮網格多畫一次）
  const un=body?body.u*m.scale.x:1;
  if(sk)outl.forEach(o=>{if(!isCel(o))return;const x=celKind(o);if(x.soft){o.castShadow=false;return;}const k=o.clone();k.material=celOutline(src.cels?src.cels[o.userData.cel||0]:src.cel,un,sk,x);if(o.morphTargetInfluences)k.morphTargetInfluences=o.morphTargetInfluences;celHook(k);k.userData.outline=1;k.castShadow=false;o.parent.add(k);});   /* 原版的墨線是造型的一部分，低畫質也畫 */
  if(sk&&S.gfx>=1)outl.forEach(o=>{if(isCel(o))return;const k=o.clone();k.material=Array.isArray(o.material)?o.material.map(mt=>animeOutline(mt,m.scale.x)):animeOutline(o.material,m.scale.x);for(const q of[].concat(k.material)){if(q.userData.outline){if(sk.jersey)mouthClean(q,o.material,sk.gltf.jersey);else if(sk.mouth&&o.morphTargetInfluences)mouthClean(q,null,sk);}keepToon(q);}k.userData.outline=1;k.castShadow=false;o.parent.add(k);});
  const J=[],inv=new TH.Matrix4();
  const add=(bone,aim,latL,latR,alt)=>{if(!B[bone])return;let tg=B[aim]?wp(aim):alt?alt():null;if(!tg)return;const b=B[bone];inv.copy(b.matrixWorld).invert();
    const a=tg.applyMatrix4(inv).normalize();let l=null;if(latL&&B[latL]&&B[latR])l=wp(latL).applyMatrix4(inv).sub(wp(latR).applyMatrix4(inv)).normalize();J.push({b,name:bone,a,l,q0:b.quaternion.clone()});};
  // 2026-12-03 使用者：「角色屁股很翹」。以前骨盆對準「骨盆→脖子」那條線：上身一前傾（站姿的脊椎前傾 0.22），模型的骨盆就整個跟著往前倒，等於從髖關節對折，
  //   屁股往後翹、腰凹進去；而且那條線在綁定姿勢不是鉛直的模型（脖子在骨盆前面一點），站直時骨盆也被轉歪。
  //   現在骨盆、脊椎量的都是「綁定姿勢的正上方」：骨盆照骨架自己的骨盆傾斜（只分到 HIP_K 成的上身前傾），前傾交給脊椎、胸去彎；骨架站直時模型就是它原本的站姿。
  const upOf=n=>()=>{const u=wp(n);u.y+=1;return u;};
  add('Hips',null,'LeftUpLeg','RightUpLeg',upOf('Hips'));add('Spine',null,B.LeftShoulder?'LeftShoulder':'LeftArm',B.RightShoulder?'RightShoulder':'RightArm',upOf('Spine'));
  ['Left','Right'].forEach(s=>{add(s+'Arm',s+'ForeArm');add(s+'ForeArm',s+'Hand');add(s+'Hand',s+'HandMiddle1');add(s+'UpLeg',s+'Leg');add(s+'Leg',s+'Foot');
    add(s+'Foot',body?'':s+'ToeBase',null,null,()=>{const f=wp(s+'Foot');f.y-=.05;f.z+=.14;return f;});});   // 新規格的角色不看腳尖骨頭：每雙鞋「腳踝到腳尖」斜度不同，直接對齊的話站著也會鞋尖翹起來，只有腳跟著地；照綁定時的腳掌＝鞋底放平
  // 關節鉸鏈：手肘、膝蓋只能往一個方向彎。用「鉸鏈軸」固定上臂、前臂、大腿、小腿的扭轉，關節不會往奇怪的方向折
  {const up=new TH.Vector3(0,1,0),lr=wp('LeftUpLeg').sub(wp('RightUpLeg')).normalize(),fw=new TH.Vector3().crossVectors(lr,up).normalize(),bk=fw.clone().negate(),iv=new TH.Matrix4();
    const H={LeftArm:['LeftForeArm',fw,'hLA'],LeftForeArm:['LeftHand',fw,'hLA'],RightArm:['RightForeArm',fw,'hRA'],RightForeArm:['RightHand',fw,'hRA'],
      LeftUpLeg:['LeftLeg',bk,'hLL'],LeftLeg:['LeftFoot',bk,'hLL'],RightUpLeg:['RightLeg',bk,'hRL'],RightLeg:['RightFoot',bk,'hRL']};
    J.forEach(j=>{const h=H[j.name];if(!h||!B[h[0]])return;const d=wp(h[0]).sub(wp(j.name)).normalize(),hw=new TH.Vector3().crossVectors(d,h[1]);if(hw.lengthSq()<1e-6)return;
      iv.copy(j.b.matrixWorld).invert();j.l=hw.normalize().transformDirection(iv);j.hk=h[2];});}
  inv.copy(B.Hips.matrixWorld).invert();const legMid=wp('LeftUpLeg').add(wp('RightUpLeg')).multiplyScalar(.5).applyMatrix4(inv);
  // 髮型：用綁定姿勢的「左右」與「上」決定方向，掛在頭骨
  const hb=B.Head||B.Neck;if(hb&&hair){const up=new TH.Vector3(0,1,0),lr=wp('LeftUpLeg').sub(wp('RightUpLeg')).normalize(),fw=new TH.Vector3().crossVectors(lr,up).normalize();
    const basis=new TH.Matrix4().makeBasis(lr,up,fw),q=new TH.Quaternion().setFromRotationMatrix(basis),hq=hb.getWorldQuaternion(new TH.Quaternion()),hs=hb.getWorldScale(new TH.Vector3());
    const top=hb.getWorldPosition(new TH.Vector3());top.y+=B.Head?.1:.2;hb.add(hair);hair.position.copy(hb.worldToLocal(top));hair.quaternion.copy(hq.invert().multiply(q));hair.scale.set(1/hs.x,1/hs.y,1/hs.z);}
  // 手指：記下每節手指的綁定姿勢和「往掌心彎」的軸，之後依動作握拳或張開
  const fing=[];['Left','Right'].forEach(sd_=>{const hb=B[sd_+'Hand'];if(!hb)return;const hp=hb.getWorldPosition(new TH.Vector3()),down=new TH.Vector3(0,-1,0);
    hb.traverse(o=>{if(!o.isBone||o===hb)return;const thumb=/thumb/i.test(o.name);if(!o.parent||!o.parent.isBone)return;const a=o.parent===hb?o.getWorldPosition(new TH.Vector3()):o.parent.getWorldPosition(new TH.Vector3()),
      b=o.children.find(c=>c.isBone),fd=(b?b.getWorldPosition(new TH.Vector3()):o.getWorldPosition(new TH.Vector3())).sub(o===hb?hp:o.getWorldPosition(new TH.Vector3()));
      if(fd.lengthSq()<1e-8)fd.copy(o.getWorldPosition(new TH.Vector3()).sub(a));fd.normalize();const ax=new TH.Vector3().crossVectors(fd,down);if(ax.lengthSq()<1e-6)return;
      const pinv=new TH.Matrix4().copy(o.matrixWorld).invert();ax.normalize().transformDirection(pinv);let depth=0;for(let q=o;q&&q!==hb;q=q.parent)depth++;fing.push({b:o,q0:o.quaternion.clone(),ax,k:thumb?[.25,.45,.4][Math.min(2,depth-1)]:[.75,.95,.7][Math.min(2,depth-1)]});});});
  const hand={};['Left','Right'].forEach(sd_=>{const hb=B[sd_+'Hand'],mb=B[sd_+'HandMiddle1'];if(!hb||!mb)return;const iq=hb.getWorldQuaternion(new TH.Quaternion()).invert();
    const hw=hb.getWorldPosition(new TH.Vector3()),fw=mb.getWorldPosition(new TH.Vector3()).sub(hw).normalize();let tb=null;hb.traverse(o=>{if(!tb&&o.isBone&&/thumb.?1|thumb.*proximal/i.test(o.name))tb=o;});
    // 掌心方向用大拇指位置和左右手的手性決定（不依賴模型預設姿勢）：右手 掌心＝大拇指×手指，左手相反
    let nw=new TH.Vector3(0,-1,0);if(tb){const t=tb.getWorldPosition(new TH.Vector3()).sub(hw);t.addScaledVector(fw,-t.dot(fw));if(t.lengthSq()>1e-8){t.normalize();nw=sd_==='Right'?new TH.Vector3().crossVectors(t,fw):new TH.Vector3().crossVectors(fw,t);}}
    const fl=fw.clone().applyQuaternion(iq),nl=nw.clone().applyQuaternion(iq);
    // 手指併攏：食指、無名指、小指的第一節往中指方向收（模型預設手是張開的）
    const adj=[];hb.traverse(o=>{if(!o.isBone||!/(index|ring|little).?1|(index|ring|little).*proximal/i.test(o.name))return;const ch=o.children.find(c=>c.isBone);if(!ch)return;
      const op=o.getWorldPosition(new TH.Vector3()),d=ch.getWorldPosition(new TH.Vector3()).sub(op);d.addScaledVector(nw,-d.dot(nw)).normalize();
      const ang=Math.atan2(new TH.Vector3().crossVectors(d,fw).dot(nw),d.dot(fw));const ax=nw.clone().transformDirection(new TH.Matrix4().copy(o.matrixWorld).invert());adj.push({b:o,ax,ang:ang*1.0});});
    // 大拇指：往手指方向收、並排朝前（真人墊球兩根大拇指併在一起朝前下）
    if(tb){const ch=tb.children.find(c=>c.isBone);if(ch){const op=tb.getWorldPosition(new TH.Vector3()),d=ch.getWorldPosition(new TH.Vector3()).sub(op);d.addScaledVector(nw,-d.dot(nw)).normalize();
      const ang=Math.atan2(new TH.Vector3().crossVectors(d,fw).dot(nw),d.dot(fw));adj.push({b:tb,ax:nw.clone().transformDirection(new TH.Matrix4().copy(tb.matrixWorld).invert()),ang:ang*.75});}}
    nl.addScaledVector(fl,-nl.dot(fl)).normalize();hand[sd_]={fl,nl,adj};});
  // 上身：脊椎到脖子中間的骨頭（胸、上胸）以前都不動，整段彎曲和扭轉全擠在脊椎那一節，上身像一塊板子。記下這條鏈，retarget 把脊椎的轉動平均分給每一節
  const chest=[];{const top=B.Neck||B.Head;let ok=false;for(let o=top&&top.parent;o&&o.isBone;o=o.parent){if(o===B.Spine){ok=true;break;}chest.unshift({b:o,q0:o.quaternion.clone()});}if(!ok)chest.length=0;
    const A=new TH.Quaternion();for(const c of chest){A.multiply(c.q0);c.A=A.clone();c.Ai=A.clone().invert();}}
  // 鎖骨：手臂舉高、往前伸的時候肩膀要跟著抬、跟著往前
  const clav={};['Left','Right'].forEach(s=>{const b=B[s+'Shoulder'];if(b&&B[s+'Arm']&&B[s+'Arm'].parent===b)clav[s+'Arm']={b,q0:b.quaternion.clone(),s:s==='Left'?1:-1};});
  R.glb={m,B:RB,RB,J,legMid,fing,hand,chest,clav,body,px};
  if(sk&&ACC_ON){try{accAttach(R,p,sk,m,COL[p.team].shirt);}catch(e){console.warn('配件',e);}}if(sk)R.glb.vx=vrmSetup(R,m,src);R.glb.B=B;if(body)lodSetup(R);R.simple.forEach(o=>o.visible=false);return true;}
export const PT_K=.5;    // 半蹲時骨架的骨盆前傾，模型的骨盆少跟幾成
export const HIP_K=.3;   // 上身前傾有幾成由骨盆跟著傾（其餘是脊椎彎）
export const PK=['hips','neck','spine','Ls','Rs','Le','Re','Lw','Rw','Lt','Rt','Lh','Rh','Lk','Rk','La','Ra','Lo','Ro','hipX','chestX','hLA','hRA','hLL','hRL'];
export function frameQ(a,l,out){RT.y.copy(a).normalize();RT.x.copy(l).addScaledVector(RT.y,-l.dot(RT.y)).normalize();RT.z.crossVectors(RT.x,RT.y);RT.m.makeBasis(RT.x,RT.y,RT.z);return out.setFromRotationMatrix(RT.m);}
export function retarget(R){
  const G=R.glb;if(!G)return;R.g.updateMatrixWorld(true);
  if(!G.P){G.P={};PK.forEach(k=>G.P[k]=new TH.Vector3());}
  const P=G.P,[aL,aR]=R.arms,[gL,gR]=R.legs,lw=(o,x,y,z,t)=>t.set(x,y,z).applyMatrix4(o.matrixWorld);
  R.hips.getWorldPosition(P.hips);lw(R.spine,0,.6,0,P.neck);R.spine.getWorldPosition(P.spine);
  aR.sh.getWorldPosition(P.Ls);aL.sh.getWorldPosition(P.Rs);aR.el.getWorldPosition(P.Le);aL.el.getWorldPosition(P.Re);aR.hd.getWorldPosition(P.Lw);aL.hd.getWorldPosition(P.Rw);
  lw(aR.hd,0,-.09,0,P.Lt);lw(aL.hd,0,-.09,0,P.Rt);gR.th.getWorldPosition(P.Lh);gL.th.getWorldPosition(P.Rh);gR.kn.getWorldPosition(P.Lk);gL.kn.getWorldPosition(P.Rk);
  gR.ft.getWorldPosition(P.La);gL.ft.getWorldPosition(P.Ra);lw(gR.ft,0,-.04,.16,P.Lo);lw(gL.ft,0,-.04,.16,P.Ro);
  P.hipX.set(1,0,0).applyQuaternion(R.hips.getWorldQuaternion(RT.q3));P.chestX.subVectors(P.Ls,P.Rs);
  P.hLA.set(-1,0,0).applyQuaternion(aR.sh.getWorldQuaternion(RT.q3));P.hRA.set(-1,0,0).applyQuaternion(aL.sh.getWorldQuaternion(RT.q3));P.hLL.set(1,0,0).applyQuaternion(gR.th.getWorldQuaternion(RT.q3));P.hRL.set(1,0,0).applyQuaternion(gL.th.getWorldQuaternion(RT.q3));
  if(R.mw>0&&R.pl&&R.pl.act)blendMocap(R,P,R.pl,R.mw);
  // 右撇子扣球、發球：隱形骨架是用左邊那隻手打的，模型左右翻過來（mir＝翻幾成，進出各約 0.12 秒）
  if(R.mir>0){const w=R.mir*R.mir*(3-2*R.mir),x0=R.g.position,yw=R.g.rotation.y,nx=Math.cos(yw),nz=-Math.sin(yw),ps=(v,o)=>{const d=2*((v.x-x0.x)*nx+(v.z-x0.z)*nz);return o.set(v.x-d*nx,v.y,v.z-d*nz);},ax=v=>{const d=2*(v.x*nx+v.z*nz);RT.w.set(-(v.x-d*nx),-v.y,-(v.z-d*nz));v.lerp(RT.w,w).normalize();},A=RT.mA||(RT.mA=new TH.Vector3()),B=RT.mB||(RT.mB=new TH.Vector3());
    for(const k of['s','e','w','t','h','k','a','o']){const l=P['L'+k],r=P['R'+k];ps(r,A);ps(l,B);l.lerp(A,w);r.lerp(B,w);}
    for(const k of['neck','spine','hips'])P[k].lerp(ps(P[k],A),w);ax(P.hipX);P.chestX.subVectors(P.Ls,P.Rs);for(const[a,b]of[['hLA','hRA'],['hLL','hRL']]){A.copy(P[a]);B.copy(P[b]);for(const[t,s]of[[P[a],B],[P[b],A]]){const d=2*(s.x*nx+s.z*nz);RT.w.set(-(s.x-d*nx),-s.y,-(s.z-d*nz));t.lerp(RT.w,w).normalize();}}}
  const D2=(a,b)=>RT.d.subVectors(P[a],P[b]);
  const dirOf=n=>{switch(n){case'Hips':{const k=R.mw>0?1:HIP_K;RT.w.set(0,1,0).applyQuaternion(R.hips.getWorldQuaternion(RT.q3));{const pt=R.hips.rotation.x,r=k<1&&pt>0?PT_K*pt*clamp((1-pt)/.5,0,1):0;if(r>0)RT.w.applyQuaternion(RT.cq.setFromAxisAngle(RT.l0.copy(P.hipX).normalize(),-r));}RT.w.multiplyScalar(1-k); /* 半蹲（準備、墊球的骨盆前傾 0.3 上下）：模型的骨盆只傾一半，其餘讓背去彎，臀部才不會往後上方翹；飛撲、趴地（前傾超過 1）照原樣 */return D2('neck','hips').normalize().multiplyScalar(k).add(RT.w);}case'Spine':return D2('neck','spine');
    case'LeftArm':return D2('Le','Ls');case'LeftForeArm':return D2('Lw','Le');case'LeftHand':return D2('Lt','Lw');case'RightArm':return D2('Re','Rs');case'RightForeArm':return D2('Rw','Re');case'RightHand':return D2('Rt','Rw');
    case'LeftUpLeg':return D2('Lk','Lh');case'LeftLeg':return D2('La','Lk');case'LeftFoot':return D2('Lo','La');case'RightUpLeg':return D2('Rk','Rh');case'RightLeg':return D2('Ra','Rk');case'RightFoot':return D2('Ro','Ra');}return null;};
  for(const j of G.J){const d=dirOf(j.name);if(!d)continue;d.normalize();const b=j.b;
    {const cv=G.clav&&G.clav[j.name];if(cv){   /* 鎖骨：上臂往上（超過水平下方約 10 度）最多抬 24 度；往前、往後最多帶 10 度 */
      cv.b.quaternion.copy(cv.q0);cv.b.updateWorldMatrix(false,false);RT.x.copy(P.chestX).normalize();RT.y.set(0,1,0);RT.z.crossVectors(RT.x,RT.y).normalize();
      const up=clamp(d.y+.18,0,1)*.42,fw=clamp(d.dot(RT.z),-1,1)*.18;RT.cq.setFromAxisAngle(RT.z,cv.s*up);RT.cq2.setFromAxisAngle(RT.y,-cv.s*fw);RT.cq.premultiply(RT.cq2);
      cv.b.parent.getWorldQuaternion(RT.q1);cv.b.getWorldQuaternion(RT.q2);RT.q2.premultiply(RT.cq);cv.b.quaternion.copy(RT.q1.invert()).multiply(RT.q2);cv.b.updateWorldMatrix(false,false);}}
    b.parent.getWorldQuaternion(RT.q1);RT.q2.copy(RT.q1).multiply(j.q0);RT.a0.copy(j.a).applyQuaternion(RT.q2);
    const lat=j.name==='Hips'?P.hipX:j.name==='Spine'?P.chestX:j.hk?P[j.hk]:null;
    if(j.l&&lat){RT.l0.copy(j.l).applyQuaternion(RT.q2);frameQ(RT.a0,RT.l0,RT.f0);RT.w.copy(d);frameQ(RT.w,lat,RT.f1);RT.rq.copy(RT.f1).multiply(RT.f0.invert());}
    else RT.rq.setFromUnitVectors(RT.a0,d);
    RT.rq.multiply(RT.q2);b.quaternion.copy(RT.q1.invert()).multiply(RT.rq);
    if(j.name==='Spine'&&G.chest&&G.chest.length){const n=G.chest.length+1;RT.cq.copy(j.q0).invert().multiply(b.quaternion);RT.cq2.set(0,0,0,1).slerp(RT.cq,1/n);   /* 脊椎的轉動分成 n 份，胸、上胸各拿一份（合起來跟以前一樣，肩膀的方向不變） */
      b.quaternion.copy(j.q0).multiply(RT.cq2);for(const c of G.chest){c.b.quaternion.copy(c.q0).multiply(RT.cq.copy(c.Ai).multiply(RT.cq2).multiply(c.A));}b.updateWorldMatrix(false,true);}
    b.updateWorldMatrix(false,false);
    if(j.name==='Hips'){RT.mid.copy(G.legMid).applyMatrix4(b.matrixWorld);RT.w.addVectors(P.Lh,P.Rh).multiplyScalar(.5).sub(RT.mid);RT.mid.setFromMatrixPosition(b.matrixWorld).add(RT.w);b.parent.worldToLocal(RT.mid);b.position.copy(RT.mid);b.updateWorldMatrix(false,false);}}
  headLook(R,G);}
export function headLook(R,G){const hb=G.B.Head;if(!hb)return;if(!G.h0)G.h0=hb.quaternion.clone();hb.quaternion.copy(G.h0);hb.updateMatrixWorld(true);
  if(!R.pl||R.pl.dive>0||R.pl.stun>0||R.pl.rec>0){if(R.hl)R.hl.y=R.hl.p=0;return;}
  // 上身前傾（半蹲、準備接球）時頭要抬起來看前方：以前頭跟著身體一起低下去看地板（2026-12-03 獨立複查）。前傾的七成五由脖子抬回來，最多 0.7 弧度
  const look=WORLD.ball&&(WORLD.state==='play'||WORLD.state==='serve'),lean=clamp(R.hips.rotation.x*(1-PT_K)+R.spine.rotation.x,0,.95)*.75;
  let ay=0,pit=0;const yaw=R.g.rotation.y,w=R.pl.y>.2?.4:.75;
  if(look){hb.getWorldPosition(HL.hp);HL.d.set(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z).sub(HL.hp);const L=HL.d.length();if(L<.3)return;
    ay=clamp(angDiff(yaw,Math.atan2(HL.d.x,HL.d.z)),-.9,.9);pit=clamp(Math.atan2(HL.d.y,Math.hypot(HL.d.x,HL.d.z)),R.pl.y>.2||R.pl.landT>0?-.12:-.4,.6);}   /* 人在空中、剛落地：不低頭看地板（球打下去之後頭一路跟著往下，下降和落地都在看地板） */
  R.hl=R.hl||{y:0,p:0};R.hl.y+=(ay*w-R.hl.y)*.25;R.hl.p+=(Math.min(pit*w+lean,.8)-R.hl.p)*.25;
  HL.qy.setFromAxisAngle(HL.up,R.hl.y);HL.ax.set(Math.cos(yaw+R.hl.y),0,-Math.sin(yaw+R.hl.y));HL.qp.setFromAxisAngle(HL.ax,-R.hl.p);
  hb.getWorldQuaternion(HL.q);HL.q.premultiply(HL.qy).premultiply(HL.qp);hb.parent.getWorldQuaternion(HL.pq);hb.quaternion.copy(HL.pq.invert().multiply(HL.q));hb.updateMatrixWorld(true);}
// 舊角色要釋放（2026-12-01 多人連線長時間測試 tests/node/net-soak.mjs 量到：每換一場顯示卡上多 174 張貼圖，一直不還）：
//   每個有骨架的網格在顯示卡上有一張「骨頭貼圖」，從場景拿掉不會自動釋放，要呼叫 skeleton.dispose()；每個角色自己複製的材質也一起釋放。
//   幾何和圖片貼圖是所有角色共用同一份（模型快取），不能釋放。先建好新的、編譯完，才釋放舊的，著色器才不會被丟掉又重編。
function freeRig(r){const sk=new Set(),mt=new Set();r.g.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton)sk.add(o.skeleton);if(o.isMesh&&o.material&&!Array.isArray(o.material)&&o.userData.ownMat)mt.add(o.material);});
  sk.forEach(x=>{try{x.dispose();}catch(e){}});mt.forEach(x=>{try{x.dispose();}catch(e){}});}
// 預覽、頭像、動作工具用：拿掉一個角色，把它自己的骨頭貼圖和材質還給顯示卡
export function dropRig(r,sc){if(!r)return;sc.remove(r.g);freeRig(r);r.g.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[]))if(m&&m.userData&&(m.userData.cel||m.userData.wasT!==undefined))try{m.dispose();}catch(e){}});}
export function rebuildRigs(){const old=rigs;rigs.forEach(r=>scene.remove(r.g));rigs=WORLD.players.map(p=>buildRig(p));buildBlobs();blobs.forEach(b=>b.visible=!(S.gfx>=1));rigs.forEach(r=>r.g.traverse(o=>{if((o.isSkinnedMesh||o.isMesh&&o.material&&o.material.isMeshToonMaterial)&&!o.userData.outline)o.castShadow=true;   /* 描邊跟本體同一個形狀，不用再投一次影子 */}));rigs.forEach(shadowSetup);
  rigs.forEach(Rg=>Rg.g.traverse(o=>{if(o.isMesh&&o!==Rg.aura&&o.material&&!Array.isArray(o.material)){o.material=o.material.clone();o.userData.ownMat=1;}}));
  // 預先編譯著色器，避免第一次看到角色時頓一下
  if(renderer)try{lodFrom(()=>rigs);renderer.compile(scene,cam);lodWarm();}catch(e){}
  old.forEach(freeRig);}export let blobs=[];
export function buildBlobs(){blobs.forEach(b=>scene.remove(b));blobs=WORLD.players.map(()=>{const m=new TH.Mesh(BLOBG,BLOBM);m.rotation.x=-Math.PI/2;m.renderOrder=1;scene.add(m);return m;});}

export function init_view_character_rig(){
RT={cq:new TH.Quaternion(),cq2:new TH.Quaternion(),q1:new TH.Quaternion(),q2:new TH.Quaternion(),q3:new TH.Quaternion(),f0:new TH.Quaternion(),f1:new TH.Quaternion(),rq:new TH.Quaternion(),
  a0:new TH.Vector3(),l0:new TH.Vector3(),d:new TH.Vector3(),x:new TH.Vector3(),y:new TH.Vector3(),z:new TH.Vector3(),m:new TH.Matrix4(),w:new TH.Vector3(),mid:new TH.Vector3()};
// 墊球手型（真人：前臂內側朝上、手掌朝上、一手疊在另一手掌心、大拇指並排朝前下、手腕微往下）
// 原本只控制手臂往哪伸，沒有前臂旋轉和手腕，所以兩手掌會直立貼在一起像拍手。這裡在套到模型之後：先把前臂沿自己的軸轉（掌心朝上），再把手掌轉到目標方向
HP={a:new TH.Vector3(),n:new TH.Vector3(),f:new TH.Vector3(),c:new TH.Vector3(),u:new TH.Vector3(0,1,0),x:new TH.Vector3(),q:new TH.Quaternion(),q2:new TH.Quaternion(),m1:new TH.Matrix4(),m2:new TH.Matrix4(),p1:new TH.Vector3(),p2:new TH.Vector3()};
// 頭看球：影片裡的人物一直盯著球，頭最多轉 50 度、抬 35 度
HL={d:new TH.Vector3(),hp:new TH.Vector3(),q:new TH.Quaternion(),qy:new TH.Quaternion(),qp:new TH.Quaternion(),pq:new TH.Quaternion(),ax:new TH.Vector3(),up:new TH.Vector3(0,1,0)};
BLOBM=new TH.MeshBasicMaterial({color:'#000',transparent:true,opacity:.32,depthWrite:false});BLOBG=new TH.CircleGeometry(.42,20);
}
