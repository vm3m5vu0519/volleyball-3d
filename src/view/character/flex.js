// 上半身的彈性（2026-12-25 從同事新版「晴」的 flex.js 搬進來，之前只搬了動作片段，這層漏掉了，所以遊戲裡看起來比原版硬）：
//   片段決定胸、頭、手在哪裡；這裡加上真人身體會有的反應——腰背晚一點跟上再回彈、落地時肩膀往下沉再彈起、
//   沒在碰球的手臂和手掌被帶著甩、呼吸。全部只影響畫面。單位：像素（408＝1 公尺）、弧度、秒。
import { clamp } from '../../core/math.js';
import { TH } from '../renderer.js';

const FX_D=1/120,fxV=()=>new TH.Vector3(),fxS=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
let fxT=null;
const fxTurn=(now,was,out)=>{const r=fxT.r;r.copy(was).invert().premultiply(now);if(r.w<0)r.set(-r.x,-r.y,-r.z,-r.w);return out.set(r.x,r.y,r.z).multiplyScalar(2);};
const fxSpring=(x,v,w,z,f,dt,top)=>{v.addScaledVector(x,-w*w*dt).multiplyScalar(1/(1+2*z*w*dt)).addScaledVector(f,dt);x.addScaledVector(v,dt);const l=x.length();if(l>top){x.multiplyScalar(top/l);v.multiplyScalar(.6);}};
export class BodyFlex{
  constructor(){if(!fxT)fxT={a:fxV(),b:fxV(),d:fxV(),q:new TH.Quaternion(),r:new TH.Quaternion()};
    for(const k of['low','lowV','up','upV','head','headV','sh','shV','acc','spin'])this[k]=fxV();
    this.arm={L:[fxV(),fxV()],R:[fxV(),fxV()]};this.hand={L:fxV(),R:fxV()};this.free={L:0,R:0};this.wv={L:fxV(),R:fxV()};this.last=null;this.effort=0;this.br=Math.random()*6;}
  reset(){this.last=null;for(const x of[this.low,this.lowV,this.up,this.upV,this.head,this.headV,this.sh,this.shV,this.acc,this.spin,...this.arm.L,...this.arm.R,this.hand.L,this.hand.R])x.set(0,0,0);}
  // p：世界座標的姿勢（直接改）；speed：每秒幾像素；ball：球心 [x,y,z] 或 null；hold：頓點停格時不往前算，只套用目前的彈性
  // tone：肌肉繃多緊（0＝放鬆、1＝繃緊）。扣球、攔網在空中時全身是繃住的，不能跟著晃，不然看起來軟軟的沒有力氣
  update(dt,p,speed,ball,hold,tone=0){
    this.tone=this.tone===undefined?tone:this.tone+(tone-this.tone)*(1-Math.exp(-dt*(tone>this.tone?30:6)));
    const{a,b,d:f,q}=fxT,hp=fxV().set(...p.hp),hq=new TH.Quaternion(...p.hq),cq=new TH.Quaternion(...p.cq),yaw=Math.atan2(2*(hq.w*hq.y+hq.x*hq.z),1-2*(hq.y*hq.y+hq.x*hq.x)),w={L:fxV().set(...p.L.w),R:fxV().set(...p.R.w)};let L=this.last;
    if(!L||hp.distanceTo(L.hp)>160){this.reset();this.last={hp,hv:fxV(),cq:cq.clone(),cs:fxV(),w,wv:{L:fxV(),R:fxV()},n:0};return;}
    const up=fxS(95,210,p.hp[1]),amt=(.25+.75*up)*.55*(1-.9*this.tone),side=fxV().set(Math.cos(yaw),0,-Math.sin(yaw)),fwd=fxV().set(Math.sin(yaw),0,Math.cos(yaw)),A=this.acc;
    if(!hold&&dt>0){
      // 遊戲的起跑、煞車、轉向幾乎是一格完成，比真人大十倍以上：水平的力量只收一小部分，不然上身會整個甩出去
      const hv=hp.clone().sub(L.hp).divideScalar(dt);hv.x*=.22;hv.z*=.22;const cs=fxTurn(cq,L.cq,fxV()).divideScalar(dt),soft=1-Math.exp(-dt*45),go=++L.n>2;   // 剛開始兩格還沒有正確的速度
      if(go){A.lerp(b.copy(hv).sub(L.hv).divideScalar(dt).clampLength(0,16000),soft);this.spin.lerp(b.copy(cs).sub(L.cs).divideScalar(dt).clampLength(0,420),soft);}
      this.effort+=(Math.min(1,Math.abs(speed)/2200+Math.max(0,p.hp[1]-400)/160)-this.effort)*(1-Math.exp(-dt*(speed>300?.5:.12)));this.br+=dt*6.2832*(.27+.5*this.effort);
      // 前後：腳往上推的時候往前折、加速時上身留在後面；左右：被往旁邊帶的時候往外倒
      const pitch=A.y*.0044-A.dot(fwd)*.0030,roll=A.dot(side)*.0030;
      for(let left=dt;left>1e-6;left-=FX_D){const h=Math.min(FX_D,left);
        f.copy(this.spin).multiplyScalar(-.42).addScaledVector(side,pitch*.8).addScaledVector(fwd,roll);fxSpring(this.low,this.lowV,14,.62,f,h,.12);
        f.copy(this.spin).multiplyScalar(-.55).addScaledVector(side,pitch).addScaledVector(fwd,roll*1.2).addScaledVector(this.low,-40);fxSpring(this.up,this.upV,17,.60,f,h,.13);
        f.copy(this.spin).multiplyScalar(-.55).addScaledVector(side,pitch*.7).addScaledVector(this.upV,-4);fxSpring(this.head,this.headV,14,.70,f,h,.12);
        f.set(A.dot(fwd)*-.0022-this.spin.y*.10,-A.y*.0046,this.spin.y*.10);fxSpring(this.sh,this.shV,19,.55,f,h,.14);}
      for(const s of['L','R']){const g=p[s],near=ball?fxS(200,110,Math.hypot(g.w[0]+g.d[0]*38-ball[0],g.w[1]+g.d[1]*38-ball[1],g.w[2]+g.d[2]*38-ball[2])):0,floor=fxS(70,24,g.w[1]),other=fxS(52,30,w.L.distanceTo(w.R)),free=1-Math.max(near,floor,other);
        this.free[s]+=(free-this.free[s])*(1-Math.exp(-dt*(free<this.free[s]?30:7)));
        const wv=w[s].clone().sub(L.w[s]).divideScalar(dt),[x,xv]=this.arm[s];if(go){f.copy(wv).sub(L.wv[s]).divideScalar(dt).clampLength(0,20000).multiplyScalar(-.16).addScaledVector(A,-.35);for(let left=dt;left>1e-6;left-=FX_D)fxSpring(x,xv,16,.60,f,Math.min(FX_D,left),16);
          this.hand[s].lerp(b.copy(wv).sub(hv).multiplyScalar(-.00052).clampLength(0,.35),1-Math.exp(-dt*16));}L.wv[s].copy(wv);}
      L.hp=hp;L.hv=hv;L.cq=cq.clone();L.cs=cs;L.w=w;}
    // ---- 加到姿勢上
    const breath=Math.sin(this.br),deep=.016+.030*this.effort,tilt=(o,n,k)=>{a.copy(o).multiplyScalar(k*amt);const l=a.length();if(l>1e-5)n.premultiply(q.setFromAxisAngle(a.divideScalar(l),l));};
    tilt(this.low,cq,.45);tilt(this.up,cq,.75);cq.premultiply(q.setFromAxisAngle(side,-breath*deep*up));p.cq=[cq.x,cq.y,cq.z,cq.w];
    const n=new TH.Quaternion(...p.nq);tilt(this.low,n,.25);tilt(this.up,n,.45);tilt(this.head,n,.75);n.premultiply(q.setFromAxisAngle(side,breath*deep*.35*up));p.nq=[n.x,n.y,n.z,n.w];
    p.shrug=[clamp(this.sh.y*amt+breath*(.018+.035*this.effort),-.22,.22),clamp(this.sh.x*amt,-.2,.2),clamp(this.sh.z*amt,-.2,.2)];
    p.bend=[this.low.clone().multiplyScalar(.5*amt),this.up.clone().multiplyScalar(.5*amt)];
    for(const s of['L','R']){const g=p[s],k=this.free[s]*amt,x=this.arm[s][0],o=[x.x,x.y,x.z];b.set(...g.d).addScaledVector(this.hand[s],k).normalize();p[s]={...g,w:g.w.map((v,i)=>v+o[i]*k),e:g.e.map((v,i)=>v+o[i]*.012*k),d:[b.x,b.y,b.z],curl:clamp(g.curl+.05*k*Math.sin(this.br*.5+(s==='L'?0:2)),0,1.6)};}
  }}
