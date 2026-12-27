// 服飾與配件：量測、材質、號碼布、掛到骨頭上
import { $ } from '../../core/dom.js';
import { clamp, lerp } from '../../core/math.js';
import { load, store } from '../../core/storage.js';
import { ACC_DEF, ACC_ITEMS } from '../../data/accessories.js';
import { PRES } from '../../sim/pres.js';
import { rebuildRigs } from './rig.js';
import { SKINS } from './skins.js';
import { TH, gmS } from '../renderer.js';
// 配件有變時要重畫角色的頁面自己登記
let accTell=()=>{};export const onAcc=f=>{accTell=f;};
export let ACC, GC, _aw, _ab;

export function accOf(id){if(!ACC[id]){const d=ACC_DEF[id]||{knee:1},it={};for(const k in ACC_ITEMS)it[k]={on:!!d[k],c:ACC_ITEMS[k].c};ACC[id]={items:it,glb:[]};}
  const a=ACC[id];for(const k in ACC_ITEMS)if(!a.items[k])a.items[k]={on:false,c:ACC_ITEMS[k].c};return a;}
export function accSave(){store('v3d-acc',ACC);}
export const ACCG={};   // 匯入的 GLB：id → 解析好的場景
export function accIdb(){return new Promise((ok,no)=>{try{const r=indexedDB.open('vb-acc',1);r.onupgradeneeded=()=>r.result.createObjectStore('acc',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);}catch(e){no(e);}});}
export async function accLoadGlbs(){try{const db=await accIdb();const all=await new Promise((ok,no)=>{const q=db.transaction('acc').objectStore('acc').getAll();q.onsuccess=()=>ok(q.result||[]);q.onerror=()=>no(q.error);});
  for(const r of all)await new Promise(ok=>{try{new TH.GLTFLoader().parse(r.data.slice(0),'',g=>{ACCG[r.id]=g.scene;ok();},()=>ok());}catch(e){ok();}});}catch(e){}
  if(Object.keys(ACCG).length){if(PRES.GLBSRC)rebuildRigs();accTell();}}
export function accMeasure(sk,m){if(sk._accPts)return sk._accPts;m.updateMatrixWorld(true);const inv=new TH.Matrix4().copy(m.matrixWorld).invert(),pts={},v=new TH.Vector3();
  m.traverse(o=>{if(!o.isSkinnedMesh||!o.visible)return;const g=o.geometry,P=g.attributes.position,SI=g.attributes.skinIndex,SW=g.attributes.skinWeight;if(!P||!SI)return;
    const bones=o.skeleton.bones,step=P.count>20000?3:2;
    for(let i=0;i<P.count;i+=step){let bi=0,bw=-1;for(let k=0;k<4;k++){const w=GC[k].call(SW,i);if(w>bw){bw=w;bi=GC[k].call(SI,i);}}const b=bones[bi];if(!b)continue;
      v.fromBufferAttribute(P,i);o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);(pts[b.name]||(pts[b.name]=[])).push(v.x,v.y,v.z);}});
  return sk._accPts=pts;}
export function accPct(a,q){if(!a.length)return 0;a.sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(a.length*q))];}
// 一段骨頭（a→b）上 t0～t1 範圍內的頂點到骨頭軸的距離（取第 q 百分位）＝這一段的粗細
export function accRadius(pts,bones,a,b,t0,t1,q,mw){const ax=_ab.subVectors(b,a),L2=ax.lengthSq(),d=[];if(L2<1e-6)return .05;
  for(const bn of bones){const P=pts[bn.name];if(!P)continue;for(let i=0;i<P.length;i+=3){_aw.set(P[i],P[i+1],P[i+2]).applyMatrix4(mw);const t=_aw.clone().sub(a).dot(ax)/L2;if(t<t0||t>t1)continue;
    d.push(_aw.sub(a).addScaledVector(ax,-t).length());}}
  return clamp(accPct(d,q)||.05,.02,.3);}
export function accMat(c,o={}){return new TH.MeshToonMaterial(Object.assign({color:new TH.Color(c),gradientMap:gmS},o));}
export function accBibTex(num,bg,fg){const cv=document.createElement('canvas');cv.width=128;cv.height=144;const g=cv.getContext('2d');
  g.fillStyle=bg;g.beginPath();const r=18;g.moveTo(r,0);g.arcTo(128,0,128,144,r);g.arcTo(128,144,0,144,r);g.arcTo(0,144,0,0,r);g.arcTo(0,0,128,0,r);g.fill();
  g.strokeStyle=fg;g.lineWidth=6;g.stroke();g.fillStyle=fg;g.font='900 92px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(num),64,80);
  const t=new TH.CanvasTexture(cv);t.anisotropy=4;return t;}
// 角色建立時呼叫（模型還在原始姿勢）：做配件、掛到骨頭上
export function accAttach(R,p,sk,m,tc){if(!sk||!R.glb)return;const id=Object.keys(SKINS).find(k=>SKINS[k]===sk);if(!id)return;const A=accOf(id),B=R.glb.B;m.updateMatrixWorld(true);
  const key=JSON.stringify(A.items)+'|'+JSON.stringify(A.glb),tpl=(sk._accTpl||(sk._accTpl={}));
  if(!tpl[key]){tpl[key]=accBuild(sk,m,B,A);}
  const bname=new Map(Object.entries(B).map(([k,b])=>[b,k]));
  for(const e of tpl[key]){const bone=B[e.bone];if(!bone)continue;const o=e.bib?accBibMesh(e,p,tc):e.obj.clone(true);
    o.traverse(q=>{if(q.isMesh){q.castShadow=true;q.frustumCulled=false;}});m.add(o);o.updateMatrixWorld(true);bone.attach(o);(R.acc||(R.acc=[])).push(o);}}
export function accBibMesh(e,p,tc){const c=e.c==='team'?tc:e.c,tex=accBibTex(p.num||1,'#ffffff',c);
  const g=new TH.Group();g.add(new TH.Mesh(new TH.PlaneGeometry(e.w,e.w*1.12),new TH.MeshToonMaterial({map:tex,gradientMap:gmS,transparent:true,alphaTest:.3})));
  g.position.copy(e.pos);g.quaternion.copy(e.q);return g;}
// 在模型座標裡量、做配件（同一個角色只做一次）。回傳 [{ bone: 骨頭名稱, obj }]
export function accBuild(sk,m,B,A){const pts=accMeasure(sk,m),out=[],mw=new TH.Matrix4(),Minv=new TH.Matrix4().copy(m.matrixWorld).invert(),
  W=b=>b.getWorldPosition(new TH.Vector3()).applyMatrix4(Minv),up=new TH.Vector3(0,1,0);
  const bname=new Map(Object.entries(B).map(([k,b])=>[b,k]));
  const fw=W(B.LeftToeBase||B.LeftFoot).sub(W(B.LeftFoot));fw.y=0;if(fw.lengthSq()<1e-6)fw.set(0,0,1);fw.normalize();const rt=new TH.Vector3().crossVectors(up,fw);
  const kids=b=>{const L=[];b.traverse(o=>{if(o.isBone&&o!==b&&!Object.values(B).includes(o))L.push(o);});return L;};
  const put=(obj,bone)=>{out.push({bone:bname.get(bone),obj});};
  // 讓物件的 +Y 對準 dir、+Z 盡量朝前
  const orient=(obj,dir)=>{const y=dir.clone().normalize(),z=fw.clone().addScaledVector(y,-fw.dot(y));if(z.lengthSq()<1e-4)z.copy(up).addScaledVector(y,-up.dot(y));z.normalize();
    obj.quaternion.setFromRotationMatrix(new TH.Matrix4().makeBasis(new TH.Vector3().crossVectors(y,z),y,z));};
  const col=k=>{const c=A.items[k].c;return c==='team'?'#3a6fd8':c;};
  const tube=(rT,rB,h,c,o)=>{const g=new TH.CylinderGeometry(rT,rB,h,24,1,true);return new TH.Mesh(g,accMat(c,Object.assign({side:TH.DoubleSide},o)));};
  for(const sd of ['Left','Right']){const U=B[sd+'UpLeg'],Lg=B[sd+'Leg'],F=B[sd+'Foot'],FA=B[sd+'ForeArm'],H=B[sd+'Hand'];
    if(A.items.knee.on&&U&&Lg&&F){const k=W(Lg),a=W(U),f=W(F),len=k.distanceTo(f),r=Math.max(accRadius(pts,[U,Lg],a,k,.88,1,.8,mw),accRadius(pts,[Lg],k,f,0,.12,.8,mw));
      const g=new TH.Group(),h=len*.24;g.add(tube(r*1.07,r*1.05,h,col('knee')));
      const pad=new TH.Mesh(new TH.CylinderGeometry(r*1.2,r*1.15,h*.92,20,1,true,-1.15,2.3),accMat(col('knee'),{side:TH.DoubleSide}));g.add(pad);
      const rim=new TH.Mesh(new TH.TorusGeometry(r*1.07,.006,6,28),accMat('#2a2a33'));rim.rotation.x=Math.PI/2;rim.position.y=h/2;g.add(rim);const rim2=rim.clone();rim2.position.y=-h/2;g.add(rim2);
      orient(g,k.clone().sub(f));g.position.copy(k).addScaledVector(k.clone().sub(f).normalize(),-h*.12);put(g,Lg);}
    if(A.items.calf.on&&Lg&&F){const k=W(Lg),f=W(F),d=f.clone().sub(k),rT=accRadius(pts,[Lg],k,f,.25,.35,.85,mw),rB=accRadius(pts,[Lg],k,f,.78,.88,.85,mw),h=d.length()*.55;
      const g=new TH.Group();g.add(tube(rT*1.05,rB*1.06,h,col('calf')));orient(g,d.clone().negate());g.position.copy(k).addScaledVector(d,.56);put(g,Lg);}
    if(A.items.sleeve.on&&FA&&H){const e=W(FA),w=W(H),d=w.clone().sub(e),rT=accRadius(pts,[FA],e,w,.15,.25,.85,mw),rB=accRadius(pts,[FA],e,w,.75,.85,.85,mw),h=d.length()*.62;
      const g=new TH.Group();g.add(tube(rT*1.06,rB*1.07,h,col('sleeve')));orient(g,d.clone().negate());g.position.copy(e).addScaledVector(d,.52);put(g,FA);}
    if(A.items.wrist.on&&FA&&H){const e=W(FA),w=W(H),d=w.clone().sub(e),r=accRadius(pts,[FA,H],e,w,.84,1,.85,mw);
      const g=new TH.Group(),hb_=Math.max(.035,r*1.1),t=new TH.Mesh(new TH.CylinderGeometry(r*1.16,r*1.16,hb_,24),accMat(col('wrist')));g.add(t);
      for(const sgn of [-1,1]){const st=new TH.Mesh(new TH.TorusGeometry(r*1.165,.0035,5,24),accMat('#2a2a33'));st.rotation.x=Math.PI/2;st.position.y=sgn*hb_*.32;g.add(st);}
      orient(g,d.clone().negate());g.position.copy(e).addScaledVector(d,.9);put(g,FA);}}
  // 頭：臉的中心與半徑（權重在頭骨上的頂點），頭髮外緣（頭底下的頭髮骨頭）
  const Hd=B.Head;if(Hd&&(A.items.band.on||A.items.bow.on||A.items.cap.on)){const P=pts[Hd.name]||[],hb=kids(Hd),c=new TH.Vector3();let n=0;
    for(let i=0;i<P.length;i+=3){c.x+=P[i];c.y+=P[i+1];c.z+=P[i+2];n++;}if(n){c.multiplyScalar(1/n).applyMatrix4(mw);
      const ys=[];for(let i=1;i<P.length;i+=3){_aw.set(P[i-1],P[i],P[i+1]).applyMatrix4(mw);ys.push(_aw.y);}const base=W(Hd).y,top=accPct(ys,.985);
      const hh=Math.max(.14,top-base),bandY=base+hh*.62;
      // 中心改用額頭高度那一圈臉的平均位置
      {let sx=0,sz=0,k=0;for(let i=0;i<P.length;i+=3){_aw.set(P[i],P[i+1],P[i+2]).applyMatrix4(mw);if(Math.abs(_aw.y-bandY)>hh*.08)continue;sx+=_aw.x;sz+=_aw.z;k++;}if(k){c.x=sx/k;c.z=sz/k;}c.y=base+hh*.5;}
      const ring=(y,bones,q)=>{const d=[];for(const bn of bones){const Q=pts[bn.name];if(!Q)continue;for(let i=0;i<Q.length;i+=3){_aw.set(Q[i],Q[i+1],Q[i+2]).applyMatrix4(mw);if(Math.abs(_aw.y-y)>hh*.08)continue;d.push(Math.hypot(_aw.x-c.x,_aw.z-c.z));}}return accPct(d,q);};
      const rFace=ring(bandY,[Hd],.9)||hh*.45,rHair=Math.max(rFace,ring(bandY,hb,.97)||0);
      // 往後最遠的頭髮（蝴蝶結貼在頭髮外面）
      const backAt=y=>{const d=[];for(const bn of [Hd,...hb]){const Q=pts[bn.name];if(!Q)continue;for(let i=0;i<Q.length;i+=3){_aw.set(Q[i],Q[i+1],Q[i+2]).applyMatrix4(mw);if(Math.abs(_aw.y-y)>hh*.08)continue;const lat=Math.abs(_aw.clone().sub(c).dot(rt));if(lat>hh*.2)continue;d.push(-_aw.clone().sub(c).dot(fw));}}return accPct(d,.98)||rHair;};
      // 頭圍：每 15° 量一次頭的表面（臉＋貼著頭的頭髮，離中心超過臉半徑 1.6 倍的頭髮不算），頭帶沿著量到的點；前面低、後面高
      let RR=null;const headRing=()=>{if(RR)return RR;
        // 每 15° 量一次頭的表面
        const N=24,rad=[],src=[Hd,...hb];const fr=rFace*1.6;
        for(let a=0;a<N;a++)rad.push([]);
        for(const bn of src){const Q=pts[bn.name];if(!Q)continue;for(let i=0;i<Q.length;i+=3){_aw.set(Q[i],Q[i+1],Q[i+2]).applyMatrix4(mw);const dx=_aw.x-c.x,dz=_aw.z-c.z,dd=Math.hypot(dx,dz);if(dd>fr)continue;
          const ff=dx*fw.x+dz*fw.z,rr=dx*rt.x+dz*rt.z,ang=Math.atan2(rr,ff),yy=bandY-.022*Math.cos(ang);if(Math.abs(_aw.y-yy)>hh*.06)continue;rad[((Math.round(ang/(2*Math.PI)*N)%N)+N)%N].push(dd);}}
        let R=rad.map(a=>accPct(a,.92)||0);const avg=R.filter(x=>x>0).reduce((a,b)=>a+b,0)/Math.max(1,R.filter(x=>x>0).length)||rFace;R=R.map(x=>x>0?x:avg);
        R=R.map((x,k)=>(R[(k+N-1)%N]+2*x+R[(k+1)%N])/4);   // 平滑
        return RR=R;};
      if(A.items.band.on){const R=headRing(),N=R.length;
        const cp=R.map((r0,k)=>{const ang=k/N*2*Math.PI,rr=r0+.007;return new TH.Vector3(c.x,bandY-.022*Math.cos(ang),c.z).addScaledVector(fw,Math.cos(ang)*rr).addScaledVector(rt,Math.sin(ang)*rr);});
        const curve=new TH.CatmullRomCurve3(cp,true),g=new TH.Group(),wd=Math.max(.012,hh*.07);
        const mk=dy=>new TH.Mesh(new TH.TubeGeometry(curve,96,wd*.32,6,true),accMat(col('band')));for(const dy of [-wd*.3,0,wd*.3]){const t=mk();t.position.y=dy;g.add(t);}
        const back=cp[N/2],bd=fw.clone().negate();
        for(const sg of [-1,1]){const tail=new TH.Mesh(new TH.BoxGeometry(wd*.9,hh*.5,.005),accMat(col('band')));tail.position.copy(back).addScaledVector(bd,.012).addScaledVector(rt,sg*wd*.6);tail.position.y-=hh*.24;
          tail.quaternion.setFromRotationMatrix(new TH.Matrix4().makeBasis(rt,up,fw));tail.rotateZ(sg*.16);tail.rotateX(.12);g.add(tail);}
        const knot=new TH.Mesh(new TH.SphereGeometry(wd*.9,10,8),accMat(col('band')));knot.position.copy(back).addScaledVector(bd,.01);g.add(knot);
        put(g,Hd);}
      if(A.items.bow.on){const g=new TH.Group(),s=hh*.2,m1=accMat(col('bow'));
        for(const k of [-1,1]){const l=new TH.Mesh(new TH.SphereGeometry(1,14,10),m1);l.scale.set(s*.95,s*.62,s*.32);l.position.x=k*s*.85;l.rotation.z=k*.35;g.add(l);
          const tl=new TH.Mesh(new TH.BoxGeometry(s*.42,s*1.3,s*.08),m1);tl.position.set(k*s*.35,-s*.95,0);tl.rotation.z=k*.4;g.add(tl);}
        const kn=new TH.Mesh(new TH.SphereGeometry(s*.34,12,8),accMat(new TH.Color(col('bow')).multiplyScalar(.82)));g.add(kn);
        g.quaternion.setFromRotationMatrix(new TH.Matrix4().makeBasis(rt,up,fw));const back=fw.clone().negate();
        const by=base+hh*.58,bk=backAt(by);g.position.copy(c).addScaledVector(back,bk+s*.2);g.position.y=by;if(window.__accDbg)console.log("BOW",JSON.stringify({fw:fw.toArray(),c:c.toArray(),bk,rHair,pos:g.position.toArray()}));g.rotateY(Math.PI);g.rotateX(.35);put(g,Hd);}
      if(A.items.cap.on){
        // 帽子：用頭圍量到的大小（前後、左右分開）蓋住頭頂、下緣到額頭，帽簷往前
        const R=headRing(),N=R.length,rf=R[0],rb=R[N/2],rs=(R[N/4]+R[3*N/4])/2,g=new TH.Group(),m1=accMat(col('cap')),y0=bandY+.012,ht=Math.max(.06,top+.02-y0);
        const dome=new TH.Mesh(new TH.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2),m1);dome.scale.set(rs+.012,ht,(rf+rb)/2+.012);g.add(dome);
        dome.position.z=(rf-rb)/2;
        const brim=new TH.Mesh(new TH.CylinderGeometry(1,1,.016,28,1,false,-Math.PI/2.3,Math.PI/1.15),m1);brim.scale.set(rs*.92,1,rf*.95);brim.position.set(0,0,(rf-rb)/2+rf*.45);brim.rotation.x=.16;g.add(brim);
        const btn=new TH.Mesh(new TH.SphereGeometry(.012,8,6),m1);btn.position.set(0,ht,(rf-rb)/2);g.add(btn);
        const strip=new TH.Mesh(new TH.TorusGeometry(1,.004,5,40),accMat(new TH.Color(col('cap')).multiplyScalar(.7)));strip.rotation.x=Math.PI/2;strip.scale.set(rs+.013,(rf+rb)/2+.013,1);strip.position.set(0,.004,(rf-rb)/2);g.add(strip);
        g.quaternion.setFromRotationMatrix(new TH.Matrix4().makeBasis(rt,up,fw));g.position.set(c.x,y0,c.z);put(g,Hd);}}}
  // 背號：胸背高度、往後貼在衣服外面
  if(A.items.bib.on&&B.Spine&&B.Neck){const s0=W(B.Spine),n0=W(B.Neck),y=lerp(s0.y,n0.y,.45),bones=[B.Spine,...kids(B.Spine).filter(b=>!/hair|bust|breast|skirt|sode/i.test(b.name))],d=[];
    for(const bn of bones){const Q=pts[bn.name];if(!Q)continue;for(let i=0;i<Q.length;i+=3){_aw.set(Q[i],Q[i+1],Q[i+2]).applyMatrix4(mw);if(Math.abs(_aw.y-y)>.05)continue;
      const lat=Math.abs(_aw.clone().sub(s0).dot(rt));if(lat>.06)continue;d.push(-_aw.clone().sub(s0).dot(fw));}}
    const back=Math.max(.06,accPct(d,.97)||.1),w=Math.max(.14,Math.min(.24,s0.distanceTo(n0)*1.1));
    const q=new TH.Quaternion().setFromRotationMatrix(new TH.Matrix4().makeBasis(rt.clone().negate(),up,fw.clone().negate())),pos=s0.clone().addScaledVector(fw,-(back+.012));pos.y=y;
    out.push({bone:'Spine',bib:1,w,pos,q,c:A.items.bib.c});}
  // 匯入的 GLB 配件
  for(const it of A.glb||[]){const src=ACCG[it.id],bone=B[it.bone];if(!src||!bone)continue;const o=src.clone(true);const bx=new TH.Box3().setFromObject(o),sz=bx.getSize(new TH.Vector3()),ctr=bx.getCenter(new TH.Vector3());
    const k=(it.s||1)*.25/Math.max(.001,sz.x,sz.y,sz.z);o.position.sub(ctr);const g=new TH.Group(),inner=new TH.Group();inner.add(o);inner.scale.setScalar(k);inner.rotation.set((it.r||[0,0,0])[0],(it.r||[0,0,0])[1],(it.r||[0,0,0])[2]);g.add(inner);
    o.traverse(q=>{if(q.isMesh&&q.material){const ms=Array.isArray(q.material)?q.material:[q.material];q.material=ms.map(mt=>new TH.MeshToonMaterial({color:mt.color?mt.color.clone():new TH.Color('#fff'),map:mt.map||null,gradientMap:gmS,transparent:!!mt.transparent,opacity:mt.opacity??1,side:mt.side??TH.FrontSide}));if(q.material.length===1)q.material=q.material[0];}});
    const P0=W(bone),off=it.p||[0,0,0];g.quaternion.setFromRotationMatrix(new TH.Matrix4().makeBasis(rt,up,fw));g.position.copy(P0).addScaledVector(rt,off[0]).addScaledVector(up,off[1]).addScaledVector(fw,off[2]);put(g,bone);}
  return out;}
export let accT=0;export function accChanged(){accSave();accTell();clearTimeout(accT);accT=setTimeout(()=>{if(PRES.GLBSRC)rebuildRigs();},350);}

export function init_view_character_accessories(){
ACC=load('v3d-acc',{});
// 背號布預設拿掉（2026-11）：以前存過的設定也關掉一次；之後想要可以在「角色外觀」的配件裡自己打開
if(!load('v3d-acc-nobib',0)){for(const k in ACC)if(ACC[k]&&ACC[k].items&&ACC[k].items.bib)ACC[k].items.bib.on=false;store('v3d-acc',ACC);store('v3d-acc-nobib',1);}
// 量模型：每根骨頭（取權重最大的那根）收一份頂點樣本，存成模型座標，同一個角色共用
GC=[TH.BufferAttribute.prototype.getX,TH.BufferAttribute.prototype.getY,TH.BufferAttribute.prototype.getZ,TH.BufferAttribute.prototype.getW];
_aw=new TH.Vector3();_ab=new TH.Vector3();
}

export function init_view_character_accessories_2(){
accLoadGlbs();
}
