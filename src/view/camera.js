// 鏡頭模式、轉播鏡頭、震動
import { angDiff, clamp, lerp } from '../core/math.js';
import { HANDUP, M } from '../data/court.js';
import { CAMC, camLook } from '../input/camera.js';
import { S } from '../model/settings.js';
import { predict } from '../sim/ball/physics.js';
import { jumpProf } from '../sim/player/motion.js';
import { PRES } from '../sim/pres.js';
import { WORLD, sd, tnet } from '../sim/world.js';
import { TH, cam } from './renderer.js';
export let camS, _P, _L, _T, pointLook, camPrev;

// 動作視角（預設）：發球、接球、助跑、空中扣球、攔網、得分各有自己的機位，切換時平滑過去
export const CAMN=['動作視角','固定視角','轉播','第一人稱'];export let orbit=0;export let camShot='';export let camShotT=0;
export function cueInfo(){if(!WORLD.human||WORLD.state!=='play'||!WORLD.ball.setInfo||WORLD.ball.setInfo.hitter!==WORLD.human||WORLD.ball.lastTeam!==WORLD.human.team||WORLD.ball.touches!==2)return null;
  const app=WORLD.human.y>0?WORLD.human.app:WORLD.human.run,J=jumpProf(WORLD.human,app),Lh=predict(HANDUP+J.hApex-.05);if(!Lh||Math.sign(Lh.x)!==sd(WORLD.human.team))return null;
  return{x:Lh.x-tnet(WORLD.human.team)*.3,z:Lh.z,toJump:Lh.t-J.tApex,hy:HANDUP+J.hApex};}
export function shotFor(){const h=WORLD.human;if(!h)return'ground';
  if(WORLD.state==='point')return camShot||'ground';
  if(WORLD.state==='serve')return WORLD.server===h?'serve':'wait';
  if(h.y>.2){const blk=Math.abs(h.x)<1.6&&WORLD.ball.lastTeam!==h.team&&Math.sign(WORLD.ball.x)!==sd(h.team);return blk?'block':'air';}
  if(h.dive>0||h.rec>0)return'dive';
  if(cueInfo())return'approach';
  if(WORLD.state==='play'&&WORLD.ball.lastTeam!==h.team&&WORLD.ball.call&&WORLD.ball.call[h.team]===h)return'receive';
  if(WORLD.state==='play'&&WORLD.ball.setter===h&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===h.team)return'set';
  if(WORLD.state==='play'&&Math.abs(h.x)<4)return'net';
  return'ground';}
// 滑鼠控制鏡頭方向（像開放世界遊戲），每個動作只調整鏡頭的距離、高度、俯角，切換時平滑過去
// 鏡頭貼在背後偏低、廣角；空中稍微拉高好瞄準
// [後方距離, 額外高度, 額外俯角, 視角]：照實測（規格表 §4）
export const SHOTP={serve:[4.2,.1,-.06,66],wait:[4.6,.35,.1,70],receive:[4.6,.35,.1,70],set:[4.4,.35,.1,70],approach:[3.9,.4,.1,70],net:[3.9,.4,.1,70],air:[3.9,.5,.12,70],block:[4.2,.6,.1,70],dive:[4.5,.3,.1,70],point:[4.6,.35,.08,70],ground:[4.6,.35,.1,70]};
// 第一人稱的「自動看球」（設定 S.fpTrack：1＝進攻時自動看球（預設）、2＝全程自動看球、0＝關）
//   要看球才抓得到時機，但準星又要拿來瞄落點，兩件事搶同一個鏡頭。使用者試玩：進攻時自己根本找不到球 → 進攻時鏡頭鎖在球上，
//   像頭戴攝影機拍的排球：助跑時眼睛盯著球，跳到空中再轉頭看對方場地、找空檔打下去（使用者：到空中要能轉視角）
//   所以進攻分兩段：在地上助跑＝鏡頭鎖球；空中＝一開始還看著球，玩家一動滑鼠／手指鏡頭就交給玩家（FPT.free），準星回到畫面中央，看哪打哪
//   空中完全沒動：鏡頭繼續看球，落點用預設的標記（對方場地中間偏自己這側，FPT.ax、FPT.az；view/render.js 把它當成準星落點）
//   進攻＝球舉給我（助跑）或我方的球而我已經起跳。防守時：設定 1 自己轉鏡頭、設定 2 也自動看球（這時自己動滑鼠 0.8 秒內不搶）
//   自己發球：照舊用畫面中央的準星
export const FPT={on:false,ax:0,az:0,ly:0,lp:0,was:''};
export function fpMode(h){const B=WORLD.ball;if(!B||!h)return'free';
  if(WORLD.state==='serve')return WORLD.server===h?'free':'ball';
  if(WORLD.state!=='play')return'free';
  if(B.lastTeam===h.team&&B.touches>=1&&((B.setInfo&&B.setInfo.hitter===h&&B.touches===2)||h.y>.12||h.loadT>0))return'atk';
  return'ball';}
function fpTrack(h,hx,hz,hy,dt){const m=fpMode(h),B=WORLD.ball,lv=S.fpTrack===undefined?1:+S.fpTrack,side=-sd(h.team);
  const track=m==='atk'?lv>=1:m==='ball'?lv>=2:false,dy=CAMC.camYawT-FPT.ly,dp=CAMC.camPitchT-FPT.lp;   // 這一格玩家自己轉了多少
  const air=h.y>.12;
  if(m!==FPT.was){FPT.was=m;FPT.free=false;if(m==='atk'){FPT.ax=side*5.5;FPT.az=clamp(hz*.6,-M.wid+.8,M.wid-.8);}}
  if(!air)FPT.free=false;else if(m==='atk'&&Math.abs(dy)+Math.abs(dp)>.003)FPT.free=true;   // 空中一轉頭，這一跳就交給玩家
  FPT.on=m==='atk'&&track&&!FPT.free;
  if(track&&(m==='atk'?!FPT.free:performance.now()-(CAMC.manT||0)>800)){
    if(FPT.on&&!air){CAMC.camYawT=FPT.ly;CAMC.camPitchT=FPT.lp;}   // 助跑時鏡頭不吃玩家的轉動（盯著球）
    const bx=lerp(B.ox,B.x,PRES.ALPHA),by=lerp(B.oy,B.y,PRES.ALPHA),bz=lerp(B.oz,B.z,PRES.ALPHA),dx=bx-hx,dz=bz-hz,d=Math.hypot(dx,dz),k=1-Math.exp(-dt*(FPT.on?10:7));
    if(d>.25)CAMC.camYawT+=angDiff(CAMC.camYawT,Math.atan2(dx,dz))*k;
    // 球放在畫面中央偏上，下面看得到場地和落點標記；防守時球快到手上（3 公尺內、人在地上）視線往下帶，球和伸出去的手同時看得到
    const tb=-Math.atan2(by-(cs.l+hy),Math.max(.4,d))+(FPT.on?.2:.12),w=!FPT.on&&h.y<=.05?clamp((3-Math.hypot(d,by-(cs.l+hy)))/3,0,.6):0;
    CAMC.camPitchT+=(clamp(tb+(.6-tb)*w,-1.3,.9)-CAMC.camPitchT)*k;}
  FPT.ly=CAMC.camYawT;FPT.lp=CAMC.camPitchT;}
// 鏡頭震動：幾個不同頻率的正弦相加（連續的晃，不是每格亂跳），幅度跟以前每格亂跳的那版一樣大（取平方會讓球落地的小震動整個消失）。不用比賽的亂數
//   得分那一刻不左右抖：鏡頭只往下輕輕沉一下再回來（2026-12-27 使用者：得分後畫面會抖）。球落地後大家在看結果，快速的晃只會覺得是畫面壞掉
let shkT=0,shkN=0,shkP=0;const SHK=[0,0,0];
function shakeOff(dt,k){shkT+=dt;const n=Math.min(1,PRES.shake);if(n>shkN+.001)shkP=n;shkN=n;
  if(WORLD.state==='point'){const u=n>0&&shkP>0?1-n/shkP:0;SHK[0]=SHK[2]=0;SHK[1]=-Math.min(.3,shkP)*k*Math.sin(Math.PI*u);return SHK;}
  const a=n>0?n*k:0,t=shkT;SHK[0]=a*(Math.sin(t*47)+.5*Math.sin(t*83+1.3));SHK[1]=a*(Math.sin(t*53+2.1)+.5*Math.sin(t*91+.4));SHK[2]=a*.6*Math.sin(t*41+4);return SHK;}
export const cs={d:4.4,l:.2,pt:0,f:62};export let baseFov=70;
// 王牌登場演出的鏡頭（PRES.intro＝{p, t}，ui/entrance.js 推進時間）：
//   0～1.6 秒從遠處低角度推近到臉前（環繞約 40 度），稱號砸下來時震一下，之後很慢地繞、再貼近一點
function introCam(dt){const I=PRES.intro,p=I.p,t=I.t,e=x=>1-Math.pow(1-clamp(x,0,1),3),a=e(t/1.6),b=clamp((t-1.6)/5,0,1);
  const ang=p.yaw+lerp(-.65,.12,a)+.28*b,dist=lerp(6.4,1.85,a)-.25*b,hy=lerp(.65,1.38,a),look=1.38+.04*Math.sin(t*1.3);
  camS.p.set(p.x+Math.sin(ang)*dist,hy,p.z+Math.cos(ang)*dist);camS.l.set(p.x,lerp(1.1,look,a),p.z);
  const s=shakeOff(dt,.04);cam.position.set(camS.p.x+s[0],camS.p.y+s[1],camS.p.z+s[2]);if(PRES.shake>0)PRES.shake=Math.max(0,PRES.shake-dt*1.5);
  cam.lookAt(camS.l);const f=lerp(46,30,a)-2*b;if(Math.abs(cam.fov-f)>.01){cam.fov=f;cam.updateProjectionMatrix();}baseFov=f;camShot='intro';}
// 贏球不再把鏡頭推到 3D 模型臉前（2026-12-26 使用者：近看只有立繪及格）；改成鏡頭停在原地，立繪站到畫面旁邊（ui/pointArt.js）
let camPunch=0,_wv;
export function updateCamera(dt){
  if(PRES.intro&&PRES.intro.p){introCam(dt);return;}
  camLook(dt);const mode=S.cam|0;if(mode!==3||!WORLD.human)FPT.on=false;let fov=60;const bx=WORLD.ball?lerp(WORLD.ball.ox,WORLD.ball.x,PRES.ALPHA):0;
  if(WORLD.state==='menu'||WORLD.state==='over'||!WORLD.human){orbit+=dt*.07;_P.set(Math.cos(orbit)*15,5.2,Math.sin(orbit)*11);_L.set(0,1.3,0);camS.p.lerp(_P,1-Math.exp(-dt*3));camS.l.lerp(_L,1-Math.exp(-dt*3));fov=50;camShot='';}
  else if(mode===2){_P.set(bx*.4,7.6,M.wid+5.4);_L.set(bx*.35,.4,0);camS.p.lerp(_P,1-Math.exp(-dt*5));camS.l.lerp(_L,1-Math.exp(-dt*5));fov=66;camShot='broadcast';} // 轉播鏡頭在場館牆內（牆在 z=M.wid+6）
  else if(mode===3){// 第一人稱：鏡頭在自己的眼睛，看的方向就是滑鼠（或觸控）的方向；自己的身體不畫（view/render.js）。準星在畫面中央，跟其他視角一樣
    const h=WORLD.human,hx=lerp(h.ox,h.x,PRES.ALPHA),hz=lerp(h.oz,h.z,PRES.ALPHA),hy=lerp(h.oy,h.y,PRES.ALPHA),low=h.dive>0||h.rec>0;
    fpTrack(h,hx,hz,hy,dt);
    const pt=clamp(CAMC.camPitch,-1.3,1.25),fx=Math.sin(CAMC.camYaw)*Math.cos(pt),fy=-Math.sin(pt),fz=Math.cos(CAMC.camYaw)*Math.cos(pt);
    cs.l+=((low?.55:1.6)-cs.l)*(1-Math.exp(-dt*10));   // 眼睛高度：站著 1.6 公尺，飛撲、倒地時貼近地板
    // 拿著球準備發球時球就在眼前，會佔滿畫面：鏡頭先往後退、抬高一點，球拋出去再回到眼睛的位置
    const hold=WORLD.state==='serve'&&WORLD.server===h&&WORLD.ball&&!WORLD.ball.toss;cs.d+=((hold?-1.1:.12)-cs.d)*(1-Math.exp(-dt*8));
    _P.set(hx+Math.sin(CAMC.camYaw)*cs.d,cs.l+hy+(cs.d<0?-cs.d*.22:0),hz+Math.cos(CAMC.camYaw)*cs.d);
    if(camShot!=='fp'){camShot='fp';camShotT=0;camS.p.copy(_P);}else camS.p.lerp(_P,1-Math.exp(-dt*30));camShotT+=dt;
    camS.l.set(camS.p.x+fx*10,camS.p.y+fy*10,camS.p.z+fz*10);pointLook.copy(camS.l);fov=90;}
  else{const h=WORLD.human,sh=mode===1?(h.y>.2?'air':'ground'):shotFor();if(sh!==camShot){camShot=sh;camShotT=0;}camShotT+=dt;
    const P=SHOTP[sh]||SHOTP.ground,k=1-Math.exp(-dt*(h.y>0||h.loadT>0?4:2.5));cs.d+=(P[0]-cs.d)*k;cs.l+=(P[1]-cs.l)*k;cs.pt+=(P[2]-cs.pt)*k;cs.f+=(P[3]-cs.f)*k;fov=cs.f;
    const hx=lerp(h.ox,h.x,PRES.ALPHA),hz=lerp(h.oz,h.z,PRES.ALPHA),hy=lerp(h.oy,h.y,PRES.ALPHA),pt=clamp(CAMC.camPitch+cs.pt,-.2,1.25);
    _T.set(hx,1.45+hy*.75+cs.l,hz);const fx=Math.sin(CAMC.camYaw)*Math.cos(pt),fy=-Math.sin(pt),fz=Math.cos(CAMC.camYaw)*Math.cos(pt);
    // 鏡頭方向立即跟滑鼠，只有位置（跳起來、換動作）用很快的平滑，看起來不會卡也不會晃
    // 得分後鏡頭不轉、不移動，停在得分那一刻的位置看大家慶祝
    const ptCam=WORLD.state==='point';
    if(ptCam)camS.ptEnd=WORLD.time;
    // 得分結束、回到發球站位時，鏡頭位置和方向都用 1 秒慢慢滑過去，不會一下子跳走
    if(!ptCam){const tt=WORLD.time-(camS.ptEnd??-9),tr=tt<1.2,rk=clamp(tt/.6,0,1),re=rk*rk*(3-2*rk),kp=1-Math.exp(-dt*(tr?6*re:12));   // 慢慢起步再加速：一開始就全速的話第一格就跳 30 公分
      _P.set(_T.x-fx*cs.d,Math.max(.35,_T.y-fy*cs.d),_T.z-fz*cs.d);camS.p.lerp(_P,kp);
      _L.set(camS.p.x+fx*10,camS.p.y+fy*10,camS.p.z+fz*10);if(tr)camS.l.lerp(_L,1-Math.exp(-dt*7*re));else camS.l.copy(_L);}
    // 得分：鏡頭甩過球網，從高空俯看落點，3 秒後甩回發球位置（甩動時加動態模糊）
    if(false){const L=WORLD.lastLand,side=sd(h.team),a=(WORLD.stT-.3)*.12;
      // 影片：鏡頭移到網柱旁邊、約 5 公尺高，斜斜往下看網前的球員
      const zs=Math.sign(L.z)||1;_P.set(L.x*.25+side*1.2*Math.sin(a),4.8,zs*(M.wid+4.2));_L.set(L.x*.55,.8,L.z*.35);
      const k=WORLD.stT<.7?1-Math.exp(-dt*9):1-Math.exp(-dt*2.5);camS.p.lerp(_P,k);pointLook.lerp(_L,k);camS.l.copy(pointLook);fov=62;}
    else if(WORLD.state!=='point')pointLook.copy(camS.l);
    // 得分：鏡頭不動、不轉，只把視角慢慢收窄一點（落點在畫面中間附近才收，不會把球推出畫面）
    if(ptCam){if(WORLD.lastLand){_wv=_wv||new TH.Vector3();_wv.set(WORLD.lastLand.x,.1,WORLD.lastLand.z).project(cam);if(_wv.z<1&&Math.abs(_wv.x)<.6&&Math.abs(_wv.y)<.6)fov-=6*clamp(WORLD.stT/.5,0,1);}}}
  // （原本鏡頭快速移動時用 CSS 模糊整個畫面，瀏覽器重繪很重、會造成卡頓，拿掉）
  if(PRES.camKick>0)PRES.camKick=Math.max(0,PRES.camKick-dt*.6);if(PRES.fovKick>0)PRES.fovKick=Math.max(0,PRES.fovKick-dt*30);
  const s=shakeOff(dt,.05);cam.position.set(camS.p.x+s[0],camS.p.y+s[1],camS.p.z+s[2]);cam.position.y-=PRES.camKick*Math.sin(Math.min(1,PRES.camKick/.11)*Math.PI);
  // 頓點：鏡頭往前頂一小步再彈回來，畫面不會整個靜止
  camPunch+=((PRES.hitstop>0&&S.shake?1:0)-camPunch)*(1-Math.exp(-dt*(PRES.hitstop>0?22:9)));if(camPunch>.01){_wv=_wv||new TH.Vector3();_wv.subVectors(camS.l,camS.p).normalize();cam.position.addScaledVector(_wv,camPunch*.13*(WORLD.ball&&WORLD.ball.atk?PRES.hitPow||1:Math.min(1,PRES.hitPow||1)));}
  if(WORLD.human&&WORLD.state!=='menu'&&WORLD.state!=='over'){cam.position.x=clamp(cam.position.x,-M.half-M.gx+.5,M.half+M.gx-.5);cam.position.z=clamp(cam.position.z,-M.wid-M.gz+.5,M.wid+M.gz-.5);cam.position.y=Math.min(cam.position.y,10.6);}   // 比賽中鏡頭留在場館裡（牆 |x|=half+7、|z|=wid+6、天花板 11）
  cam.lookAt(camS.l);
  {const nr=mode===3&&WORLD.human&&WORLD.state!=='menu'&&WORLD.state!=='over'?.32:.1;if(cam.near!==nr){cam.near=nr;cam.updateProjectionMatrix();}}   // 第一人稱：貼在臉旁邊的肩膀、衣領不畫（不然會被切成一大塊擋住畫面），伸出去的手照畫
  const f=fov-(PRES.slowT>0||PRES.bulletT>0?4:0);baseFov+=(f-baseFov)*Math.min(1,dt*(WORLD.state==='point'||WORLD.time-(camS.ptEnd??-9)<1.2?3:8));const nf=baseFov+PRES.fovKick;if(Math.abs(cam.fov-nf)>.01){cam.fov=nf;cam.updateProjectionMatrix();}
  CAMC.camFwd=mode===2?{x:0,z:-1}:{x:Math.sin(CAMC.camYaw),z:Math.cos(CAMC.camYaw)};}

export function init_view_camera(){
camS={p:new TH.Vector3(-16,4,0),l:new TH.Vector3(0,1.5,0)};
_P=new TH.Vector3();_L=new TH.Vector3();_T=new TH.Vector3();pointLook=new TH.Vector3();camPrev=new TH.Vector3();
}
