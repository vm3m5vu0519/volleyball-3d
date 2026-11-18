
// ---------------- 陣容存檔 ----------------
let prep=Object.assign({side:0,role:'oh',chars:{}},load('fb-prep',{}));
ROLES.forEach(r=>{if(!prep.chars[r]||!CHARS[r].some(c=>c.id===prep.chars[r]))prep.chars[r]=CHARS[r][0].id;});if(!PLAYABLE.includes(prep.role))prep.role='oh';
function savePrep(){store('fb-prep',prep);}
const charOf=(r,id)=>CHARS[r].find(c=>c.id===id)||CHARS[r][0];

// ---------------- 3 物理 ----------------
WORLD.players=[];WORLD.human=null;WORLD.ball=null;WORLD.state='menu';PRES.paused=false;WORLD.score=[0,0];WORLD.serveTeam=0;WORLD.serverIdx=[0,0];WORLD.served=[false,false];WORLD.server=null;WORLD.ME=0;
WORLD.stT=0;WORLD.time=0;PRES.slowT=0;PRES.hitstop=0;PRES.shake=0;PRES.msgs=[];PRES.flash=0;PRES.parts=[];PRES.bulletT=0;let cutin=null,teamBuff=[0,0];
WORLD.PID=0;WORLD.SERIAL=0;
const sd=t=>t?1:-1,tnet=t=>-sd(t),team=t=>WORLD.players.filter(p=>p.team===t),roleOf=(t,r)=>WORLD.players.find(p=>p.team===t&&p.role===r);
const has=()=>false;
function mkP(t,role,ch,isH){const st=ch.st;
  return{id:WORLD.PID++,team:t,role,ch,st,name:ch.name,human:!!isH,x:0,z:0,y:0,vx:0,vz:0,vy:0,yaw:t?-Math.PI/2:Math.PI/2,
  jumpH:.62+st.jmp*.045,run:0,app:0,hangT:0,ox:0,oy:0,oz:0,arm:null,armT:0,swing:0,pose:'',dive:0,diveT:.5,rec:0,stun:0,pop:null,talk:'',talkT:0,jumpAt:0,tx:0,tz:0,
  blockTried:-1,rolls:{},num:0,touchFx:0,touchN:'',skill:.92+rnd()*.16,ready:false,readyT:0,charging:false,chargeT:0,power:0,loadT:0,landT:0,
  swingReq:null,hitDone:false,prevD:9,calledAt:-9,approach:false,act:null,sk:0,skOn:null,skT:0};}
const spd=p=>(5.2+p.st.spd*.34)*(p.human?1.05:D(p).spd*p.skill)*(p.approach?1.25:1);
// 攔網跳：低、快、幾乎不滯空（真實攔網起跳到落地約 0.6–0.7 秒）；扣球跳才有明顯滯空
const pGravK=(vy,hang,jk)=>jk==='blk'?(vy<0?1.35:Math.abs(vy)<PHANGV?.9:1.05):hang>0?.1:Math.abs(vy)<PHANGV?PHANGK:1;
const _jp={};
function jumpProf(p,app=0,jk=''){const v=jk==='blk'?Math.sqrt(2*PG*p.jumpH*.78):Math.sqrt(2*PG*p.jumpH)*(1+.12*app),k=jk+v.toFixed(3);if(_jp[k])return _jp[k];let vy=v,y=0,t=0,top=0,tt=0;const dt=1/120;
  while(t<3){vy-=PG*pGravK(vy,0,jk)*dt;y+=vy*dt;t+=dt;if(y>top){top=y;tt=t;}if(y<=0)break;}return _jp[k]={v,tApex:tt,hApex:top,air:t};}
function timeToApex(p){let vy=p.vy,t=0;const dt=1/120;while(vy>0&&t<2){vy-=PG*pGravK(vy,0,p.jk)*dt;t+=dt;}return t;}
function heightAfter(p,tt){let vy=p.vy,y=p.y,t=0;const dt=1/120;while(t<tt){vy-=PG*pGravK(vy,0,p.jk)*dt;y+=vy*dt;t+=dt;}return Math.max(0,y);}
function newBall(){return{x:0,y:1,z:0,vx:0,vy:0,vz:0,ox:0,oy:1,oz:0,held:null,toss:false,lastTeam:null,lastP:null,touches:0,cool:0,atk:false,heavy:false,float:0,fseed:rnd()*9,
  call:[null,null],setInfo:null,setter:null,passQ:1,serve:false,power:0,tip:false,trail:[],serial:++WORLD.SERIAL,blockTouch:false,drive:false,quickMB:null,letGo:null};}
// 球：真實重力、沒有滯空，看起來跟真的排球一樣快
function stepB(b,dt){if(b.spS||b.spT)applySpin(b,dt);b.vy-=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;}
function flight(y0,vy,ty){const b={x:0,z:0,vx:0,vz:0,y:y0,vy};let t=0,top=y0;const dt=1/120;while(t<10){stepB(b,dt);t+=dt;if(b.y>top)top=b.y;if(b.vy<0&&b.y<=ty)break;}return{t,top};}
function lobTo(tx,ty,tz,apex){const y0=WORLD.ball.y;apex=Math.max(apex,y0+.2,ty+.2);const vy=Math.sqrt(2*G*(apex-y0)),t=flight(y0,vy,ty).t;
  WORLD.ball.vy=vy;WORLD.ball.vx=(tx-WORLD.ball.x)/t;WORLD.ball.vz=(tz-WORLD.ball.z)/t;WORLD.ball.drive=false;WORLD.PC={};}
function driveTo(tx,tz,speed){const dx=tx-WORLD.ball.x,dz=tz-WORLD.ball.z,dist=Math.hypot(dx,dz);let t=Math.max(.2,dist/speed);
  for(let i=0;i<30;i++){const vy=(-WORLD.ball.y+.5*G*t*t)/t;WORLD.ball.vx=dx/t;WORLD.ball.vz=dz/t;WORLD.ball.vy=vy;
    if(Math.sign(WORLD.ball.x)!==Math.sign(tx)&&WORLD.ball.x!==0){const tn=-WORLD.ball.x/WORLD.ball.vx,yn=WORLD.ball.y+vy*tn-.5*G*tn*tn;if(yn<NETH+.15){t*=1.06;continue;}}break;}
  WORLD.ball.drive=true;WORLD.PC={};}
function sendTo(tx,ty,tz,t){WORLD.ball.vx=(tx-WORLD.ball.x)/t;WORLD.ball.vz=(tz-WORLD.ball.z)/t;WORLD.ball.vy=(ty-WORLD.ball.y+.5*G*t*t)/t;WORLD.ball.drive=true;WORLD.PC={};}
WORLD.PC={};
function predict(yT){if(!WORLD.ball)return null;const k=yT.toFixed(2);if(k in WORLD.PC)return WORLD.PC[k];
  const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz,spS:WORLD.ball.spS||0,spT:WORLD.ball.spT||0,spX:WORLD.ball.spX||0},dt=1/60;let t=0,r=null;
  for(let i=0;i<600;i++){const py=b.y;stepB(b,dt);t+=dt;if(b.vy<0&&b.y<=yT){const f=(py-yT)/((py-b.y)||1);r={x:b.x-b.vx*dt*(1-f),z:b.z-b.vz*dt*(1-f),t:t-dt*(1-f)};break;}}
  return WORLD.PC[k]=r;}
function burst$fn(x,y,z,c,n=10,s=3){for(let i=0;i<n;i++)PRES.parts.push({x,y,z,vx:(rnd()-.5)*s,vy:rnd()*s,vz:(rnd()-.5)*s,t:.5+rnd()*.4,c});}
// 接球的白色雲狀粒子（Free Ball 的接球回饋）
function cloud$fn(x,y,z){for(let i=0;i<16;i++)PRES.parts.push({x,y,z,vx:(rnd()-.5)*2.4,vy:rnd()*1.6,vz:(rnd()-.5)*2.4,t:.45+rnd()*.3,c:'#ffffff',big:1});}
function say(text,col='#ffcf3a',big=false){PRES.msgs.push({text,col,t:1.6,big});if(PRES.msgs.length>3)PRES.msgs.shift();}
function pop(p,text,col){p.pop={text,col,t:1.1};}
function talk(p,arr){if(!p||p.talkT>.5)return;p.talk=Array.isArray(arr)?pick(arr):arr;p.talkT=1.1;}
function doShake(n){if(S.shake)PRES.shake=Math.max(PRES.shake,n);}
function slowmo(t){PRES.slowT=Math.max(PRES.slowT,t);}
function freeze(t){PRES.hitstop=Math.max(PRES.hitstop,t);}

// ---------------- 規則 ----------------
// Free Ball：接發球時玩家站後排中間；原本站中間的人換到玩家的位置
// 站位：每個人照自己位置站（左攻左、右攻右、中間中、舉球員網前）。以前玩家會跟中間手換到中間接球，玩家選右攻也站中間，已取消
const spot=(p,k)=>SPOT[p.role][k];
function newGame(){
  WORLD.players=[];WORLD.PID=0;WORLD.ME=prep.side;matchSetup();perfReset();
  for(const t of [0,1])for(const r of ROLES){
    if(t===WORLD.ME){const p=mkP(t,r,charOf(r,prep.chars[r]),r===prep.role);if(p.human)WORLD.human=p;WORLD.players.push(p);}
    else WORLD.players.push(mkP(t,r,pick(CHARS[r].filter(c=>c.id!==prep.chars[r])),false));}
  WORLD.players.forEach((p,i)=>p.num=[4,1,7,3][i%4]+(p.team?8:0));applyBonus();applyGrowth();pickAces();treeApply();
  WORLD.score=[0,0];WORLD.served=[false,false];WORLD.serverIdx=[0,0];PRES.msgs=[];PRES.parts=[];
  WORLD.serveTeam=rnd()<.5?0:1;WORLD.served[WORLD.serveTeam]=true;rebuildRigs();
  CAMC.camYaw=CAMC.camYawT=WORLD.ME?-Math.PI/2:Math.PI/2;CAMC.camPitch=CAMC.camPitchT=.3;setupServe(WORLD.serveTeam);say(`${COL[WORLD.serveTeam].name}先發球`,COL[WORLD.serveTeam].ui,true);aceSay();SFX.whistle();}
function setupServe(t){if(MATCH.mode==='train'){if(trainSetup(t))return;t=WORLD.serveTeam;}
  WORLD.state='serve';WORLD.stT=0;
  const first=!WORLD.players.some(p=>p.placed);WORLD.players.forEach(p=>{const s=spot(p,'r');if(first||p.human){p.x=sd(p.team)*s.d;p.z=s.z;}p.placed=1;p.y=p.vy=p.vx=p.vz=0;p.dive=p.rec=p.stun=p.swing=p.loadT=p.landT=0;p.diveQ=null;p.jk='';p.arm=null;p.jumpAt=0;p.pose='';p.run=0;p.app=0;
    p.yaw=p.team?-Math.PI/2:Math.PI/2;p.tx=sd(p.team)*s.d;p.tz=s.z;p.blockTried=-1;p.act=null;p.swingReq=null;p.charging=false;p.approach=false;});
  // 輪發：四個人照順序輪流發球（舉球員也要發；他發球時由別人代舉）
  const order=team(t);WORLD.server=order[WORLD.serverIdx[t]%order.length];
  WORLD.server.x=sd(t)*(M.half+1.4);WORLD.server.z=WORLD.server.human?0:(rnd()-.5)*3;WORLD.server.tx=WORLD.server.x;WORLD.server.tz=WORLD.server.z;
  WORLD.ball=newBall();WORLD.ball.held=WORLD.server;placeHeld();WORLD.ball.ox=WORLD.ball.x;WORLD.ball.oy=WORLD.ball.y;WORLD.ball.oz=WORLD.ball.z;
  WORLD.players.forEach(p=>{p.ox=p.x;p.oy=p.y;p.oz=p.z;});WORLD.PC={};}
// 發球前球拿在拋球手的掌心（位置從角色骨架讀，上一格算好的）
function placeHeld(){const s=WORLD.ball.held,h=s.holdP;if(h&&Math.hypot(h.x-s.x,h.z-s.z)<1.2){WORLD.ball.x=h.x;WORLD.ball.y=h.y+BR*.85;WORLD.ball.z=h.z;}else{WORLD.ball.x=s.x+tnet(s.team)*.32;WORLD.ball.y=1.05;WORLD.ball.z=s.z+.22;}WORLD.ball.vx=WORLD.ball.vy=WORLD.ball.vz=0;}
// 拋球：從手上拋起，算好水平速度，讓球落到擊球手的正上方（站發）或身體前方約 1.5 公尺（跳發，人會助跑跟上）
const jumpSrv=k=>k==='jump'||k==='jf'; // 跳起來發的球：跳發（大力）、跳飄（不旋、會飄）
function srvContact(p,kind){const f=tnet(p.team),side=p.hitS&&Math.abs(p.hitS.z-p.z)>.03?Math.sign(p.hitS.z-p.z):-f;if(kind==='jf')return{x:p.x+f*1.05,y:HANDUP+.12+p.jumpH*.6,z:p.z+side*.3};return{x:p.x+f*(kind==='jump'?1.75:.3),y:kind==='jump'?HANDUP+.15+p.jumpH*.85:HANDUP+.12,z:p.z+side*.3};}
function startToss(p,kind){WORLD.ball.held=p;placeHeld();WORLD.ball.held=null;WORLD.ball.toss=true;WORLD.ball.tossKind=kind;
  const vy=kind==='jump'?7.2:kind==='jf'?6.3:5.4,c=srvContact(p,kind),y0=WORLD.ball.y,a=.5*G,b=-vy,cc=c.y-y0,disc=b*b-4*a*cc,t=disc>0?(-b+Math.sqrt(disc))/(2*a):.9;
  WORLD.ball.vy=vy;WORLD.ball.vx=(c.x-WORLD.ball.x)/t;WORLD.ball.vz=(c.z-WORLD.ball.z)/t;WORLD.ball.tossT=t;p.tossAt=WORLD.time;}
function point$fn(w,why){
  if(WORLD.state!=='play')return;WORLD.state='point';WORLD.stT=0;WORLD.score[w]++;skPoint(w);
  if(WORLD.ball.lastTeam===w&&!WORLD.ball.blockTouch){if(WORLD.ball.atk&&WORLD.ball.attacker){perf(WORLD.ball.attacker,'kill');trainEv('kill',WORLD.ball.attacker);}else if(WORLD.ball.serve&&WORLD.ball.lastP)perf(WORLD.ball.lastP,'ace');}
  say(why||`${COL[w].name}得分！`,COL[w].ui,true);SFX.point();PRES.flash=.12;
  if(w!==WORLD.serveTeam){if(WORLD.served[w])WORLD.serverIdx[w]++;WORLD.served[w]=true;}WORLD.serveTeam=w;
  window.ptWin=w;
  talk(pick(team(w)),LINES.win);}
const fault=(w,why)=>HOOKS.point(w,why);
const gameOver=()=>(WORLD.score[0]>=winPts()||WORLD.score[1]>=winPts())&&Math.abs(WORLD.score[0]-WORLD.score[1])>=2;

// ---------------- 擊球判定 ----------------
function zoneOf(p){
  if(p.stun>0||p.rec>0)return null;
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),by=WORLD.ball.y-p.y,hd=Math.hypot(WORLD.ball.x-p.x,WORLD.ball.z-p.z);
  // 撲球：判定範圍和品質都下修；來球越快越難撲好（g2 touch 另外依球速再扣）
  if(p.dive>0){const r=(1.05+p.st.rcv*.025)*(1+.06*pr(p,'d_dive'))*(p.skOn==='guard'?1+.3*skM(p,'guard'):1),d=Math.hypot(WORLD.ball.x-(p.x+fx*.9),WORLD.ball.z-(p.z+fz*.9));if(d<r&&WORLD.ball.y<.95){const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);return{k:'dig',q:clamp(1-d/r,0,1)*.6*clamp(1.25-v/30,.45,1)+.04};}return null;}
  if(p.y>.2){const hx=p.x+fx*.3,hz=p.z+fz*.3,hy=p.y+HANDUP+.05,d=Math.hypot(WORLD.ball.x-hx,WORLD.ball.z-hz,(WORLD.ball.y-hy)*.9),r=.65+p.st.jmp*.02;
    if(d<r){const apex=clamp(1-Math.abs(p.vy)/2.4,0,1);return{k:'air',q:clamp(1-d/r,0,1)*.55+apex*.45};}return null;}
  if(p.human&&setPhase(p)){if(by>1.25&&by<2.95&&hd<1.2){const d=Math.hypot(hd,(by-OVERY)*.8);return{k:'over',q:clamp(1-d/1.25,0,1)};}}
  else if(by>1.55&&by<2.7&&hd<.8){const d=Math.hypot(hd,(by-OVERY)*.8);return{k:'over',q:clamp(1-d/.85,0,1)};}
  const rr=.9+p.st.rcv*.035;
  // 快球一幀會飛 0.5 公尺以上：用這一幀球路上離手臂最近的點判定，球不會「穿過」人
  let bx=WORLD.ball.x,byy=WORLD.ball.y,bz=WORLD.ball.z;
  if(WORLD.ball.px!==undefined){const ax=p.x+fx*.35,ay=p.y+BUMPY,az=p.z+fz*.35,sx=WORLD.ball.x-WORLD.ball.px,sy=WORLD.ball.y-WORLD.ball.py,sz=WORLD.ball.z-WORLD.ball.pz,L2=sx*sx+sy*sy+sz*sz;
    if(L2>.04){const k=clamp(((ax-WORLD.ball.px)*sx+(ay-WORLD.ball.py)*sy+(az-WORLD.ball.pz)*sz)/L2,0,1);bx=WORLD.ball.px+sx*k;byy=WORLD.ball.py+sy*k;bz=WORLD.ball.pz+sz*k;}}
  const by2=byy-p.y,hd2=Math.hypot(bx-p.x,bz-p.z);
  if(by2>.2&&by2<1.35&&hd2<rr){const d=Math.hypot(bx-(p.x+fx*.35),bz-(p.z+fz*.35),(by2-BUMPY)*.8);return{k:'bump',q:clamp(1-d/(rr+.05),0,1)};}
  return null;}
function missChance(p){
  if(p.human||WORLD.ball.lastTeam===p.team||WORLD.ball.lastTeam===null)return 0;
  const v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);let s;
  if(WORLD.ball.serve)s=WORLD.ball.float>0?.05:WORLD.ball.drive?.08:.03;
  else if(WORLD.ball.atk)s=clamp((v-17)/26,0,.3)+(WORLD.ball.heavy?.06:0);
  else if(WORLD.ball.tip)s=.14;else s=.04;
  return clamp(s*D(p).miss*(1.3-p.st.rcv*.06),0,.9);}
function touch(p,z,intent){
  const t=p.team;let q=z.q;const fresh=WORLD.ball.lastTeam!==t;
  if(!fresh&&WORLD.ball.lastP===p&&!WORLD.ball.blockTouch){fault(1-t,'連擊犯規');return;}
  const wasAtk=fresh&&(WORLD.ball.atk||WORLD.ball.serve),heavy=fresh&&WORLD.ball.heavy,v=Math.hypot(WORLD.ball.vx,WORLD.ball.vy,WORLD.ball.vz);
  if(fresh){WORLD.ball.touches=0;WORLD.ball.setInfo=null;WORLD.ball.setter=null;WORLD.ball.quickMB=null;}
  WORLD.ball.touches++;if(WORLD.ball.touches>3){fault(1-t,'四次擊球');return;}
  WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.spS=0;WORLD.ball.spT=0;WORLD.ball.trailC=null;WORLD.ball.mark=null;WORLD.ball.trail=[]; /* 拖尾只畫這次碰球之後的軌跡（不然會連到上一段，變成空中一條白線） */WORLD.ball.lastTeam=t;WORLD.ball.lastP=p;WORLD.ball.blockTouch=false;WORLD.ball.cool=.2;WORLD.ball.letGo=null;if(WORLD.ball.touches===1){WORLD.ball.passSer=WORLD.ball.serial;for(const hs of team(t))if(hs.human&&hs.setPick&&hs.setPick.s===-1)hs.setPick.s=WORLD.ball.serial;}
  const flt=fresh?(WORLD.ball.float||0):0; /* 跳飄球：飄得越兇越難接 */
  WORLD.ball.serve=false;WORLD.ball.atk=false;WORLD.ball.heavy=false;WORLD.ball.float=0;WORLD.ball.tip=false;
  p.touchFx=.8;p.touchN=String(WORLD.ball.touches);
  if(wasAtk)q*=clamp(1.15-(v-13)/26+p.st.rcv*.025,.3,1);
  // AI 品質：來球難度（z.q、球速）＋能力＋比較大的隨機起伏（讓一傳有好有壞，後面的節奏才會不同）
  if(!p.human)q=clamp(q*.5+.19+(z.k==='air'?p.st.pow:z.k==='over'?p.st.set:p.st.rcv)*.035+(rnd()-.5)*.6+D(p).q,0,1);
  if(flt>1.05)q*=clamp(1.08-(flt-1)*.75*(1-.3*pr(p,'d_float'))+p.st.rcv*.02,.5,1);
  if(fresh&&z.k!=='air'){q=Math.min(1,q+.025*pr(p,'d_pass')+(p.skOn==='eye'?(.06+.04*skRk(p,'eye'))*skM(p,'eye'):0));if(z.k==='dig'&&p.skOn==='guard')q=Math.max(q,.5);}
  if(z.shank){q=.03+rnd()*.15;pop(p,'接壞了','#a9b0cc');}
  if(z.k==='air'&&WORLD.ball.setInfo&&WORLD.ball.setInfo.boost&&WORLD.ball.setInfo.hitter===p)q=Math.min(1,q+WORLD.ball.setInfo.boost); // 神準舉球：攻手品質加一點
  p.swing=.35;
  if(heavy&&q<.55){p.stun=.8;p.vx=-tnet(t)*2.6;p.vz=0;p.vy=2.6;p.pose='stun';
    WORLD.ball.vy=4.5+rnd()*1.5;WORLD.ball.vx=-tnet(t)*(.8+rnd()*1.5);WORLD.ball.vz=(rnd()-.5)*2.5;WORLD.ball.drive=false;WORLD.PC={};
    pop(p,'被打飛！','#ff8a2a');HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ff8a2a',16,4);doShake(.3);SFX.block();return;}
  let act;
  // 跳舉：舉球手在空中碰第二球＝舉球（按輕打鍵＝吊二次球）
  if(z.k==='air'&&!fresh&&WORLD.ball.touches===2&&p===WORLD.ball.setter&&intent!=='tip'&&(intent==='jset'||p.human&&p.role==='set'&&intent!=='atk'))act='set';
  else if(intent==='tip'&&(z.k==='air'||WORLD.ball.touches===3||fresh===false&&WORLD.ball.touches>=2))act='tip';
  else if(z.k==='air'&&(intent==='atk'||intent==='tip'||(!p.human&&WORLD.ball.touches>=2&&p!==WORLD.ball.setter)))act=intent==='tip'?'tip':'spike';
  else act=WORLD.ball.touches===1?'pass':WORLD.ball.touches===2?'set':'over';
  p.pose=act==='spike'||act==='tip'&&z.k==='air'?'spike':z.k==='over'||act==='set'&&z.k!=='bump'?'over':z.k==='dig'?'dig':'bump';
  if(p.pose==='bump')actKey(p,'bump',.06);else if(p.pose==='over')actKey(p,'set',.08);
  else if(p.pose==='spike'&&!(p.act&&p.act.slot==='spike'))actKey(p,'spike',.08);
  if(act==='pass')doPass(p,q,wasAtk);else if(act==='set')doSet(p,q);else if(act==='spike')doSpike(p,q);else if(act==='tip')doTip(p,q);else doOver(p,q);
  skTouch(p,act,q);if(WORLD.ball.touches===1&&fresh){if(wasAtk)perf(p,'dig');else if(q>.7)perf(p,'goodPass');if(WORLD.ball.serve||wasAtk)trainEv('pass',p,q);}if(act==='set')perf(p,'set');
  if(WORLD.state==='play'&&(p.human||act==='spike')){const lab=q>.82?['PERFECT','#ffd23f']:q>.5?['GOOD','#3ee0a0']:['BAD','#a9b0cc'];pop(p,lab[0],lab[1]);}
  // 頓點：接到、扣到的瞬間整場停一下，你自己的動作停得比較明顯
  freeze(act==='spike'?(p.human?(q>.82?.13:.09):.05):p.human?.07:wasAtk?.035:0);if(p.human)doShake(act==='spike'?.25:.08);
  if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,act,q,z.k,v,wasAtk);
  PRES.ballPop=act==='spike'?1:.6;if(p.human){if(act==='spike'||act==='tip')PRES.fovKick=act==='spike'?(q>.82?7:4.5):2;else PRES.camKick=z.k==='over'?.05:.11;}}
PRES.ballPop=0;PRES.fovKick=0;PRES.camKick=0;
function doPass(p,q,wasAtk){
  const t=p.team,sdt=sd(t),err=(1-q)*2.6;
  // 一傳自動送向舉球手現在的位置
  const st=team(t).find(x=>x.role==='set'&&x!==p&&x.stun<=0),ss=st&&Math.abs(st.x)<3.2?{d:clamp(Math.abs(st.x),.6,2.4),z:clamp(st.z,-M.wid+.6,M.wid-.6)}:SPOT.set.a;
  let tx=sdt*Math.max(.5,ss.d+(rnd()-.3)*err*.85),tz=ss.z+(rnd()-.5)*err*1.6,apex=2.85+(1-q)*.5;if(st&&st.human)apex+=1.9; // 玩家舉球：一傳傳高，多一點判斷時間
  if(q<.2&&rnd()<.35){tx=sd(1-t)*(1+rnd()*2);say('一傳直接過網！','#a9b0cc');}
  lobTo(tx,0,clamp(tz,-M.wid+.3,M.wid-.3),apex);WORLD.ball.passQ=q;SFX.hit();HOOKS.cloud(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z);
  const mb=team(t).find(x=>x.role==='mb'&&!x.human&&x!==p&&x.stun<=0);if(mb&&q>.6&&rnd()<.35)WORLD.ball.quickMB=mb;
  WORLD.ball.fastPlan=q>.62&&rnd()<.3&&!(st&&st.human); // AI 舉球員打算托平快：左右攻要提早往前站
  if(wasAtk&&q>.6)talk(p,'接到了！');}
function chooseSetter(t){const tm=team(t).filter(p=>p!==WORLD.ball.lastP&&p.stun<=0);const Ls=predict(OVERY)||{x:WORLD.ball.x,z:WORLD.ball.z,t:1},dist=p=>Math.hypot(p.x-Ls.x,p.z-Ls.z);
  const s=tm.find(p=>p.role==='set');if(s&&dist(s)/spd(s)<(Ls.t||1)+.6)return s;
  const ai=tm.filter(p=>!p.human);return ai.length?ai.reduce((a,b)=>dist(a)<dist(b)?a:b):tm[0];}
// 舉球手決定托給誰：玩家叫球或正在助跑就給玩家；不然看對方攔網站哪邊，往空的那邊托
const setMemo=[[],[]];
// 玩家當舉球手：這一球是不是該你舉（隊友一傳後、你被指定為舉球的人）
// 舉球的攻擊方式：玩家選（自動＝照一傳和對方攔網判斷）
const SET_TYPES=['auto','high','fast','quick'],SET_TN={auto:'自動',high:'高球',fast:'平快',quick:'快攻',safe:'修正球'};
function setTypeStep(p,k){const i=SET_TYPES.indexOf(p.setType||'auto');p.setType=SET_TYPES[(i+k+SET_TYPES.length)%SET_TYPES.length];SFX.call&&SFX.call();}
// 實際會托出的方式（一傳太差時快攻、平快做不出來，改托修正高球）
function setTypeFor(p,h){let t=p.setType||'auto';const pq=WORLD.ball.passQ??.7;
  if(t==='auto')t=pq<.35?'safe':h.role==='mb'&&pq>.45?'quick':'high';
  else if(t==='quick'&&h.role!=='mb')t='fast'; // 快攻只有中間手打得到；左右攻選快攻自動改托平快（邊線低快球）
  if((t==='quick'&&pq<.45)||(t==='fast'&&pq<.3))t='safe';
  return t;}
function setPhase(p){return WORLD.state==='play'&&WORLD.ball&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team;}
// 玩家舉球的目標：鏡頭（準星）方向最接近的攻手；中間快攻在空中時直接托快攻
function setTarget(p){const cands=team(p.team).filter(x=>x!==p&&x.stun<=0);if(!cands.length)return null;
  if(p.setPick&&p.setPick.s===WORLD.ball.passSer){const c=cands.find(x=>x.role===p.setPick.r);if(c)return c;}
  const d=cam.getWorldDirection(new TH.Vector3());d.y=0;if(d.lengthSq()<1e-6)return cands[0];d.normalize();
  let best=null,bs=-9;for(const c of cands){const a=spot(c,'a'),tx=c.y>.25?c.x:sd(c.team)*a.d,tz=c.y>.25?c.z:a.z,dx=tx-p.x,dz=tz-p.z,l=Math.hypot(dx,dz)||1,s=(dx*d.x+dz*d.z)/l;if(s>bs){bs=s;best=c;}}
  return best;}
function doSet(p,q){
  const SKs=skTake(p,['toss']);if(SKs)p._skToss=(.06+.04*skRk(p,'toss'))*skM(p,'toss');
  const t=p.team,sdt=sd(t),cands=team(t).filter(x=>x!==p&&x.stun<=0&&(x.role!=='set'||p.human));
  if(p.human&&cands.length){const h=setTarget(p);if(h){
    if(h.y>.25&&h.vy>-1&&Math.abs(h.x)<2.6){const tA=timeToApex(h),tt=clamp(tA+.12,.42,.75),hy=heightAfter(h,tt)+HANDUP,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);
      const e=(1-q)*.5;sendTo(h.x+h.vx*tt+fx*.3+(rnd()-.5)*e,hy,h.z+h.vz*tt+fz*.3+(rnd()-.5)*e,tt);finishSet(p,h,'quick');return;}
    let type=setTypeFor(p,h);const wantT=p.setType||'auto';if(SKs){if(wantT!=='auto')type=wantT==='quick'&&h.role!=='mb'?'fast':wantT;else if(type==='safe')type='high';}
    if(!SKs&&wantT!=='auto'&&type==='safe'&&wantT!=='safe')say('一傳不好，改托修正高球','#a9b0cc');
    // 各攻擊方式：高球＝高、攻手助跑完整；平快＝低平快、攔網來不及，準度要求高；快攻＝托在舉球手身邊、攻手第一時間打
    const side=h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(spot(h,'a').z,-2,2);
    const lane=type==='quick'?{d:.7,z:h.role==='mb'?clamp(spot(h,'a').z,-1,1.2):clamp(p.z+Math.sign(side-p.z||1)*1.3,-M.wid+.6,M.wid-.6)}:
      type==='safe'?{d:1.6,z:clamp(h.z,-3,3)}:type==='fast'?{d:1.0,z:side*.92}:{d:1.05,z:side};
    const hitY=HANDUP+jumpProf(h,.6).hApex-.1,ek={high:1,safe:.9,fast:1.35,quick:1.5}[type]*(type==='fast'||type==='quick'?1-.12*pr(p,'s_quick'):1),err=((1-q)*1.5*(1.3-p.st.set*.05)+(1-WORLD.ball.passQ)*.25)*ek*(SKs?0:1)*(1-.12*pr(p,'s_toss'));
    lobTo(sdt*Math.max(.45,lane.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,Math.max(hitY+.45,{quick:3.2,fast:3.45,safe:4.5,high:4.0}[type]));
    setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();finishSet(p,h,type);return;}}
  cands.splice(0,cands.length,...cands.filter(x=>x.role!=='set'));
  if(!cands.length){doOver(p,q);return;}
  const air=cands.filter(x=>x.y>.25&&x.vy>-1&&Math.abs(x.x)<2.6);
  if(air.length){const h=air.find(x=>x.human)||air[0],tA=timeToApex(h),tt=clamp(tA+.12,.42,.75),hy=heightAfter(h,tt)+HANDUP,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);
    sendTo(h.x+h.vx*tt+fx*.3,hy,h.z+h.vz*tt+fz*.3,tt);finishSet(p,h,'quick');return;}
  let h=null,type='high';
  if(!p.human)for(const hu of cands){if(!hu.human)continue;const called=WORLD.time-hu.calledAt<1.6,running=hu.run>.35&&hu.y===0;
    if(called||running||rnd()<.3||MATCH.drill==='spike'&&MATCH.mode==='train'){h=hu;break;}}
  if(!h){const opp=team(1-t),front=z=>opp.filter(o=>Math.abs(o.x)<2.2&&Math.abs(o.z-z)<1.6).length;
    const w=cands.map(c=>({c,w:(c.role==='oh'?1.3:c.role==='op'?1.2:WORLD.ball.passQ>.6?1.1:.3)/(1+front(spot(c,'a').z)*.35)})); // 不要太刻意避開攔網，三個攻擊點都會用到
    // 避免一直托給同一個人（v7：記住前兩次）
    w.forEach(x=>{if(setMemo[t].includes(x.c.id))x.w*=.35;});
    let r=rnd()*w.reduce((a,b)=>a+b.w,0);for(const x of w){r-=x.w;if(r<=0){h=x.c;break;}}h=h||cands[0];}
  setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();
  if(h.role==='mb'&&WORLD.ball.passQ>.55&&!h.human)type='quick';
  else if(h.role!=='mb'&&(WORLD.ball.fastPlan||WORLD.ball.passQ>.7&&rnd()<.3))type='fast'; // 一傳好時邊攻也會打平快
  if(WORLD.ball.passQ<.4&&!SKs)type='safe';
  // 玩家攻擊手叫球（V）＋指定球種（R／滾輪）：照他要的舉，一傳不夠好才降級
  if(h.human&&h.reqType&&h.reqType!=='auto'&&WORLD.time-h.calledAt<2){const w=h.reqType,pq=WORLD.ball.passQ;
    type=w==='quick'?(pq>=.45||SKs?'quick':pq>=.3?'fast':'safe'):w==='fast'?(pq>=.3||SKs?'fast':'safe'):'high';
    if(type!==w)say(`一傳不夠好，${REQ_N[w]}改成${{high:'高球',fast:'平快',quick:'快攻',safe:'修正球'}[type]}`,'#a9b0cc');}
  if(p.role==='set'&&p.ch.id==='s2'&&rnd()<.12&&WORLD.ball.passQ>.6&&!h.human){doTip(p,.8);return;}
  const lane=type==='quick'?{d:.7,z:h.human?clamp(h.z,-M.wid+.6,M.wid-.6):clamp(h.z,-1,1.2)}:type==='safe'?{d:1.6,z:clamp(h.z,-3,3)}:
    type==='fast'?{d:1.0,z:(h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(h.z,-2,2))*.92}:
    h.human?{d:1.05,z:clamp(h.z,-M.wid+.5,M.wid-.5)}:{d:1.05,z:h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(h.z,-2,2)};
  const hitY=HANDUP+jumpProf(h,.6).hApex-.1;
  let err=(1-q)*1.3*(1.3-p.st.set*.05)+(1-WORLD.ball.passQ)*.3;if(p.role!=='set')err=err*1.5+.25;if(SKs)err=0;
  if(type==='fast')err*=1.35;
  lobTo(sdt*Math.max(.45,lane.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,Math.max(hitY+(type==='fast'?.6:.45),type==='quick'?3.25:type==='safe'?4.5:type==='fast'?3.45:4.0));
  finishSet(p,h,type);}
function finishSet(p,h,type){WORLD.ball.setInfo={hitter:h,type};if(p._skToss){WORLD.ball.setInfo.boost=p._skToss;p._skToss=0;WORLD.ball.trailC='#ffd23f';HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,4);say('神準舉球！','#ffd23f',true);}const CALL={high:'高球',quick:'快攻',safe:'修正球',fast:'平快'};talk(p,(h.human?'給你・':'')+CALL[type]+'！');SFX.set();}
// 落點：玩家用畫面中央的準星（鏡頭看哪裡就打哪裡），AI 找對方空檔
// 瞄準規則：準星指到哪就打哪，但一定限制在對方場內（離邊線 0.4 公尺）；會出界只會因為擊球時機差（落點散開）
function humanAim(t){const so=sd(1-t);let x=cursorG.ok?cursorG.x:so*5,z=cursorG.ok?cursorG.z:0;
  if(Math.sign(x)!==so||Math.abs(x)<1)x=so*Math.max(1.2,Math.abs(x));
  return{d:clamp(Math.abs(x),1.2,M.half-.4),z:clamp(z,-M.wid+.4,M.wid-.4)};}
function aiAim(t){const o=1-t,opp=team(o);let best=null,bs=-1;
  for(let i=0;i<3;i++){const d=2.2+rnd()*(M.half-3.2),z=(rnd()-.5)*2*(M.wid-.9),x=sd(o)*d;const s=Math.min(...opp.map(q=>Math.hypot(q.x-x,q.z-z)))+rnd()*.8;if(s>bs){bs=s;best={d,z};}}return best;}
function blockUp(t){return team(1-t).some(b=>b.y>.3&&Math.abs(b.x)<1.2&&Math.abs(b.z-WORLD.ball.z)<1.2);}
// AI 扣球決策（v7）：先看攔網（沒人／慢了／到位），再依權重選路線
function blockRead(t){const bl=team(1-t).filter(b=>b.stun<=0&&Math.abs(b.x)<1.3&&Math.abs(b.z-WORLD.ball.z)<1.4);
  if(!bl.length)return{up:false};const b=bl[0],air=b.y>.3||b.loadT>0||b.jumpAt>0;return{up:true,air,late:!air||b.vy<-.5,b};}
const PLAN_N={short:'斜線短球',power:'重扣',deep:'長球',tool:'打手',tip:'吊球'};
function aiPlan(p){const B=blockRead(p.team);
  const w=B.up&&B.air&&!B.late?{short:.12,power:.1,deep:.3,tool:.25+p.st.pow*.01,tip:.2}:B.up&&!B.late?{short:.2,power:.3,deep:.25,tool:.1,tip:.15}:{short:.3,power:.45,deep:.2,tool:0,tip:.05};
  let r=rnd()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){r-=w[k];if(r<=0)return{k,B};}return{k:'power',B};}
function planAim(p,k,B){const t=p.team,cross=-Math.sign(p.z||1);
  if(k==='short')return{d:2+rnd()*1.6,z:cross*(1.5+rnd()*2.5)};
  if(k==='deep')return{d:6.6+rnd()*1.4,z:clamp(p.z+(rnd()-.5)*2,-M.wid+.6,M.wid-.6)};
  if(k==='tool'&&B.b)return{d:5+rnd()*2,z:clamp(B.b.z+(rnd()<.5?-1:1)*.45,-M.wid,M.wid)};
  return aiAim(t);}
function doSpike(p,q){
  const t=p.team,so=sd(1-t);let plan=null;
  const SK=skTake(p,['power','precise']);if(SK)q=Math.max(q,SK==='power'?.85:.8);
  if(!p.human&&!SK){plan=p.plan||aiPlan(p);p.plan=null;if(plan.k==='tip'){p.tipAim=plan.aim;doTip(p,q);return;}}else if(!p.human){plan=p.plan&&p.plan.k!=='tip'?p.plan:{k:'power',B:blockRead(t)};p.plan=null;}
  const a=p.human?humanAim(t):plan.aim||planAim(p,plan.k,plan.B);let d=a.d,zz=a.z;
  if(!p.human&&SK!=='precise'&&plan&&plan.k!=='deep'){const rb=aiReadBlock(p,d,zz,t);d=rb.d;zz=rb.z;if(rb.k)RSTAT[rb.k]=(RSTAT[rb.k]||0)+1;}
  const err=SK==='precise'?0:(1-q)*(p.human?.5:1.6*D(p).err)*(1-.1*pr(p,'a_aim'));d+=(rnd()-.5)*err;zz+=(rnd()-.5)*err*1.3;
  if(!p.human&&!SK&&rnd()<.22*(1-q)*(1-q)*D(p).err)d+=2.4;
  const speed=(14+p.st.pow*1.1)*(.72+.42*q)*(.88+.22*(p.app||0))*(p.human?1:.9)*(SK==='power'?1+(.05+.02*skRk(p,'power'))*skM(p,'power'):1)*(1+.03*pr(p,'a_pow'));
  driveTo(so*d,zz,speed);p.hangT=.18;
  WORLD.ball.atk=true;WORLD.ball.attacker=p;WORLD.ball.toolAim=!!(plan&&plan.k==='tool');WORLD.ball.power=attackPower(p,q,SK);WORLD.ball.skPower=SK==='power';WORLD.ball.trailC=SK==='power'?'#ff9a3c':SK==='precise'?'#5ad1ff':null;
  {const sp=spinFrom(p,t);WORLD.ball.spS=sp.s;WORLD.ball.spT=sp.t;WORLD.ball.spX=Math.sign(WORLD.ball.x)||sd(t);if(p.human&&Math.abs(sp.s)>.35)pop(p,sp.s>0?'右旋':'左旋','#c9bde0');}
  skillFx(p,SK);WORLD.ball.heavy=q>.85&&p.st.pow>=8;
  if(q>.82){slowmo(.1);doShake(.35);SFX.sup();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,5);}else{doShake(.12);SFX.spike();HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffffff',10,3);}
  talk(p,LINES.spike);}
// 輕打：把球輕輕推過攔網，落在準星位置（AI：攔網後方的空檔）
function doTip(p,q=.6){
  const t=p.team,so=sd(1-t);let d,z;
  if(p.human){const a=humanAim(t);d=clamp(a.d,1,M.half-.6);z=clamp(a.z,-M.wid+.4,M.wid-.4);}else if(p.tipAim){d=p.tipAim.d;z=p.tipAim.z;p.tipAim=null;}else{d=1.2+rnd()*2.4;z=(rnd()-.5)*2*(M.wid-.8);}
  d+=(rnd()-.5)*(1-q)*.8;lobTo(so*d,0,z,Math.max(WORLD.ball.y+.45,NETH+.8));WORLD.ball.tip=true;pop(p,'輕打','#ffffff');SFX.hit();}
function doOver(p,q){const so=sd(1-p.team);lobTo(so*(4+rnd()*3.5),0,(rnd()-.5)*2*(M.wid-1),4.0);WORLD.ball.free=true;talk(p,'過去！');SFX.hit();}
const SERVEN={stand:'飄球',jump:'跳發',jfloat:'平飄',jf:'跳飄'};
// 用真正的飛行模擬（含空氣阻力、飄球晃動）算球過網時的高度
function netY(){const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz,float:WORLD.ball.float,fseed:WORLD.ball.fseed};let px=b.x;for(let i=0;i<360;i++){px=b.x;stepB(b,1/60);if(Math.sign(px)!==Math.sign(b.x)&&px!==0)return b.y;if(b.y<0)return -1;}return 9;}
function doServe(p,kind,q){
  const t=p.team,so=sd(1-t);WORLD.ball.toss=false;WORLD.ball.held=null;WORLD.ball.serve=true;WORLD.ball.serial=++WORLD.SERIAL;WORLD.ball.serveTag=null;WORLD.ball.trail=[];
  let d=4.5+rnd()*3.8,z=(rnd()-.5)*2*(M.wid-.6);
  if(p.human){const a=humanAim(t);d=a.d;z=a.z;}
  else{// AI 發球落點策略：深角、短球、兩人中間的縫、指定接球比較差的人、隨便發
    const rc=team(1-t).filter(x=>x.role!=='set'),r=rnd();
    if(r<.26){WORLD.ball.serveTag='深角';d=7.4+rnd()*1.1;z=(rnd()<.5?-1:1)*(M.wid-.5-rnd()*.7);}
    else if(r<.4&&kind!=='jump'){WORLD.ball.serveTag='短球';d=2.3+rnd()*1.3;z=(rnd()-.5)*5.5;}
    else if(r<.66&&rc.length>1){WORLD.ball.serveTag='兩人中間';const a=rc[Math.floor(rnd()*rc.length)],b=rc.filter(x=>x!==a).reduce((m,x)=>Math.hypot(x.x-a.x,x.z-a.z)<Math.hypot(m.x-a.x,m.z-a.z)?x:m);d=clamp((Math.abs(a.x)+Math.abs(b.x))/2,2.5,8.4);z=clamp((a.z+b.z)/2,-M.wid+.5,M.wid-.5);}
    else if(r<.82&&rc.length){WORLD.ball.serveTag='追人';const w=rc.reduce((m,x)=>x.st.rcv+rnd()*3<m.st.rcv+rnd()*3?x:m);d=clamp(Math.abs(w.x)+(rnd()-.5),2.5,8.5);z=clamp(w.z+(rnd()-.5)*.8,-M.wid+.4,M.wid-.4);}
    else WORLD.ball.serveTag='一般';
    if(kind==='jump')d=Math.max(d,5.6); // 跳發球速快，太短的落點會直接打網
  }
  // 時機越差，落點散得越開：PERFECT 幾乎打在準星上，BAD 可能偏 1.5 公尺以上
  const SKa=skTake(p,['ace']),am=SKa?skM(p,'ace'):0;if(SKa){q=Math.max(q,.92);pop(p,'重砲發球！',TS.ace.col);}
  const sc=Math.pow(1-q,1.5)*(kind==='jump'?3:2.4)*(1-.12*pr(p,'s_serve'));d+=(rnd()-.5)*sc;z+=(rnd()-.5)*sc*.8;
  const sv=(1+.02*pr(p,'s_serve'))*(1+.1*am);
  if(kind==='jump'){let spd=(13+p.st.pow*.7)*(.85+.25*q)*sv;driveTo(so*d,z,spd);if(!p.human)for(let i=0;i<6&&netY()<NETH+.3;i++){spd*=.95;d=Math.min(d+.25,8.6);driveTo(so*d,z,spd);} /* AI 跳發：過網太低就稍微放慢、打深一點 */WORLD.ball.power=p.st.pow*.5;HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',12,3);doShake(.2);SFX.spike();if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,'spike',q,'air',0,false);}
  else{if(typeof fxSpawn==='function'){fxSpawn({tex:'ring',col:'#ffffff',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,s0:.15,s1:1.2,life:.28,a:.8});fxSpawn({tex:'glow',col:'#ffffff',x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,s0:.7,s1:.2,life:.12,depth:false});}
    d=Math.max(d,2.5);driveTo(so*d,z,(12.5+p.st.pow*.3)*sv);WORLD.ball.drive=false;
    // 弧度至少要高過網子 0.35 公尺：落點很近網時自動把弧線拉高
    // 跳飄：跳起來在高點打，弧線最平、飄得最兇；平飄：站著打，弧度低；一般飄球：弧度高
    let ap=kind==='jf'?Math.max(WORLD.ball.y+.08,NETH+.75):kind==='jfloat'?Math.max(WORLD.ball.y+.25,3.15):Math.max(WORLD.ball.y+.5,3.7);const fl=(kind==='jf'?1.35+p.st.pow*.02:1)+(SKa?.3*am:0);
    if(kind==='jf')d=Math.max(d,5.2);
    for(let i=0;i<14;i++){lobTo(so*d,0,z,ap);WORLD.ball.float=fl;if(netY()>NETH+.3)break;ap+=.2;}
    WORLD.ball.float=fl;SFX.hit();if(kind==='jf'){doShake(.08);if(typeof HOOKS.hitFx==='function')HOOKS.hitFx(p,'spike',q*.6,'air',0,false);}}
  WORLD.ball.lastTeam=t;WORLD.ball.lastP=p;WORLD.ball.touches=0;WORLD.ball.cool=.3;WORLD.state='play';p.swing=jumpSrv(kind)?.35:.5;p.pose=jumpSrv(kind)?'spike':'serve';actKey(p,'serve',.1);
  const lab=q>.82?['PERFECT','#ffd23f']:q>.5?['GOOD','#3ee0a0']:['BAD','#a9b0cc'];pop(p,SERVEN[kind]+' '+lab[0],lab[1]);}
