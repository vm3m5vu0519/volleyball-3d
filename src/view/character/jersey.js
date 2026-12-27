// 把範例角色的便服改成排球服：有號碼的球衣、短褲、露出的膝蓋和小腿、護膝、短襪（暫時版，用在還沒有自己模型的隊友替身和對手）
//   作法：上衣、褲子原本的面照用，只把貼圖座標改成「從正面／背面直直看過去」，再貼一張程式畫的球衣；褲子在褲口以下收細、塗成皮膚色和護膝
//   spec（data/skins.js 的 jersey）：base 身體、side 側邊和胸前直條、sleeve 袖子、trim 滾邊、num 號碼底色、no 號碼字色、shorts 短褲、stripe 褲子側條、pad 護膝、sock 襪子、shoe 鞋子、mid＝1 胸前直條、broad 肩膀手臂放寬幾成、head 頭縮到幾成、collar 立領顏色、arm [臂套顏色, 邊線顏色]、leg 小腿顏色（緊身褲）、bang 瀏海留幾成長、mature 眼睛壓扁到幾成（看起來比較成熟）
//   顏色可以寫 'T'（隊伍色）、'D'（隊伍深色）
import { TH } from '../renderer.js';
import { findBone } from './skeleton.js';

const JW=.42,JL=.27,SKIN_C='#fbe2d2';
const jSm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
// 複製一張貼圖、在上面改；沒有圖就不動
function jTex(t,draw){if(!t||!t.image)return t;const c=document.createElement('canvas');c.width=t.image.width;c.height=t.image.height;const x=c.getContext('2d');x.drawImage(t.image,0,0);draw(x,c.width,c.height);return jCopy(new TH.CanvasTexture(c),t);}
function jCopy(n,t){n.flipY=t.flipY;n.wrapS=t.wrapS;n.wrapT=t.wrapT;n.encoding=t.encoding;n.anisotropy=4;return n;}
const jOver=(x,w,h,col,a,op='source-atop')=>{x.save();x.globalCompositeOperation=op;x.globalAlpha=a;x.fillStyle=col;x.fillRect(0,0,w,h);x.restore();};
// 骨頭在建模姿勢的位置（跟頂點同一個座標）
function jRest(sc,mesh,n){const b=findBone(sc,n),i=mesh.skeleton.bones.findIndex(q=>b&&q.name===b.name);return i<0?null:new TH.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());}

export function jerseyDress(g,look){const J=look.jersey,sc=TH.SkeletonUtils.clone(g.scene),ms=[];sc.traverse(o=>{if(o.isSkinnedMesh&&!Array.isArray(o.material))ms.push(o);});
  const mt=o=>o.material.name||'',top=ms.filter(o=>/tops/i.test(mt(o))),bot=ms.filter(o=>/bottoms/i.test(mt(o))),shoe=ms.filter(o=>/shoes/i.test(mt(o)));if(!top.length)return g;
  const M=top[0],P={};for(const n of['LeftUpLeg','LeftLeg','LeftFoot','LeftArm','LeftHand'])for(const o of[M,...ms])P[n]=P[n]||jRest(sc,o,n);if(!P.LeftArm||!P.LeftLeg||!P.LeftFoot||!P.LeftHand)return g;
  // 腳尖朝哪邊＝正面
  let zl=0,zh=0;const zb=shoe[0]||bot[0];if(zb){const A=zb.geometry.attributes.position,I=zb.geometry.index.array;zl=1e9;zh=-1e9;for(const i of I){const z=A.getZ(i);zl=Math.min(zl,z);zh=Math.max(zh,z);}}const fs=zl+zh>=0?1:-1;
  const xs=Math.abs(P.LeftArm.x),ay=P.LeftArm.y,az=P.LeftArm.z,xh=Math.abs(P.LeftHand.x),k=J.broad||0,dx=xs*k*.5;
  // 肩膀往外、手臂加粗（頂點和骨頭一起移，動作不會跑掉）
  const wide=(p)=>{if(!k)return;const a=Math.abs(p.x),s=Math.sign(p.x);if(p.y<ay-.42)return;const up=jSm(ay-.40,ay-.10,p.y);if(a>xs-.05&&Math.abs(p.y-ay)<.16){const f=1+k*jSm(xs-.05,xs+.03,a)*(1-jSm(xh-.10,xh-.01,a));p.y=ay+(p.y-ay)*f;p.z=az+(p.z-az)*f;}
    if(p.y<ay+.13)p.x+=s*dx*Math.min(1,a/xs)*up;};
  if(k){const done=new Set();for(const o of ms){if(/hair/i.test(mt(o)))continue;const A=o.geometry.attributes.position;if(!/body/i.test(mt(o)))continue;let n=done[A.uuid||(A.uuid=TH.MathUtils.generateUUID())];if(!n){n=new TH.BufferAttribute(new Float32Array(A.count*3),3);const v=new TH.Vector3();for(let i=0;i<A.count;i++){v.fromBufferAttribute(A,i);wide(v);n.setXYZ(i,v.x,v.y,v.z);}done[A.uuid]=n;}const q=new TH.BufferGeometry();for(const a in o.geometry.attributes)q.setAttribute(a,o.geometry.attributes[a]);q.setAttribute('position',n);q.setIndex(o.geometry.index);o.geometry=q;}
    for(const s of['Left','Right']){const b=findBone(sc,s+'Arm');if(!b)continue;const sub=new Set();b.traverse(q=>{if(q.isBone)sub.add(q.name);});const sg=Math.sign((jRest(sc,M,s+'Arm')||jRest(sc,ms.find(o=>jRest(sc,o,s+'Arm')),s+'Arm')).x),T=new TH.Matrix4().makeTranslation(-sg*dx,0,0);
      b.position.x+=sg*dx;const seen=new Set();for(const o of ms){if(seen.has(o.skeleton))continue;seen.add(o.skeleton);o.skeleton.boneInverses=o.skeleton.boneInverses.map((m,i)=>sub.has(o.skeleton.bones[i].name)?m.clone().multiply(T):m);}}}
  faceShape(ms,mt,J,fs);const extra=[];
  if(J.arm){const x0=xs+dx+.135,x1=xh+dx-.012,B=ms.filter(o=>/body/i.test(mt(o))),pos=[],nor=[],uv=[],si=[],sw=[];for(const o of B){const A=o.geometry.attributes,I=o.geometry.index.array;if(A.position!==B[0].geometry.attributes.position||o.skeleton!==B[0].skeleton)continue;for(let f=0;f<I.length;f+=3){const t=[I[f],I[f+1],I[f+2]];if(t.some(i=>{const a=Math.abs(A.position.getX(i));return a<x0||a>x1||Math.abs(A.position.getY(i)-ay)>.16;}))continue;for(const i of t){const n=[A.normal.getX(i),A.normal.getY(i),A.normal.getZ(i)],p=[A.position.getX(i),A.position.getY(i),A.position.getZ(i)];p.forEach((v,q)=>pos.push(v+n[q]*.0045));nor.push(...n);uv.push((Math.abs(p[0])-x0)/(x1-x0),.5);si.push(A.skinIndex.getX(i),A.skinIndex.getY(i),A.skinIndex.getZ(i),A.skinIndex.getW(i));sw.push(A.skinWeight.getX(i),A.skinWeight.getY(i),A.skinWeight.getZ(i),A.skinWeight.getW(i));}}}if(pos.length)extra.push(['jersey_arm',B[0],pos,nor,uv,si,sw]);}
  if(J.collar){const nk=jRest(sc,M,'Neck')||jRest(sc,ms.find(o=>jRest(sc,o,'Neck')),'Neck'),bi=M.skeleton.bones.findIndex(b=>/UpperChest$/.test(b.name)),pos=[],nor=[],uv=[],si=[],sw=[],R=28,V=[];for(let i=0;i<=R;i++){const a=(-1+2*i/R)*(Math.PI-1.15),d=[Math.sin(a),-Math.cos(a)*-1],e=Math.abs(a)/(Math.PI-1.15),hi=.046+.022*Math.pow(e,3),r1=.106+.030*Math.pow(e,3),ring=[[.070,-.030],[r1,hi],[r1-.007,hi+.002],[.064,-.028]];V.push(ring.map(([r,y])=>[nk.x+d[0]*r*1.02,nk.y+y,nk.z+.004*fs-fs*d[1]*r*1.02]));}
    const quad=(a,b,c,d,n)=>{for(const p of[a,b,c,b,d,c]){pos.push(...p);nor.push(...n);uv.push(.5,.5);si.push(Math.max(0,bi),0,0,0);sw.push(1,0,0,0);}},nrm=(a,b,c)=>new TH.Vector3().subVectors(new TH.Vector3(...b),new TH.Vector3(...a)).cross(new TH.Vector3().subVectors(new TH.Vector3(...c),new TH.Vector3(...a))).normalize();
    const flip=(()=>{const a=V[R>>1],b=V[(R>>1)+1],n=nrm(a[0],a[1],b[0]);return n.x*(a[0][0]-nk.x)+n.z*(a[0][2]-nk.z)<0;})();for(let i=0;i<R;i++)for(let q=0;q<4;q++){const a=V[i][q],b=V[i][(q+1)%4],c=V[i+1][q],d=V[i+1][(q+1)%4];flip?quad(a,c,b,d,nrm(a,c,b).toArray()):quad(a,b,c,d,nrm(a,b,c).toArray());}if(bi>=0)extra.push(['jersey_col',M,pos,nor,uv,si,sw]);}
  if(J.head){const b=findBone(sc,'Head');if(b)b.scale.multiplyScalar(J.head);}
  // 拆成一片一片，每片自己決定貼正面還是背面
  const split=(o,uv,move)=>{const A=o.geometry.attributes,I=o.geometry.index.array,n=I.length,pos=new Float32Array(n*3),nor=new Float32Array(n*3),U=new Float32Array(n*2),si=new Uint16Array(n*4),sw=new Float32Array(n*4),v=new TH.Vector3();
    for(let f=0;f<n;f+=3){let nz=0;for(let q=0;q<3;q++)nz+=A.normal.getZ(I[f+q]);for(let q=0;q<3;q++){const i=I[f+q],e=f+q;v.fromBufferAttribute(A.position,i);wide(v);move&&move(v);pos.set([v.x,v.y,v.z],e*3);nor.set([A.normal.getX(i),A.normal.getY(i),A.normal.getZ(i)],e*3);U.set(uv(v,nz*fs<0),e*2);si.set([A.skinIndex.getX(i),A.skinIndex.getY(i),A.skinIndex.getZ(i),A.skinIndex.getW(i)],e*4);sw.set([A.skinWeight.getX(i),A.skinWeight.getY(i),A.skinWeight.getZ(i),A.skinWeight.getW(i)],e*4);}}
    const G=new TH.BufferGeometry();G.setAttribute('position',new TH.BufferAttribute(pos,3));G.setAttribute('normal',new TH.BufferAttribute(nor,3));G.setAttribute('uv',new TH.BufferAttribute(U,2));G.setAttribute('skinIndex',new TH.BufferAttribute(si,4));G.setAttribute('skinWeight',new TH.BufferAttribute(sw,4));G.setIndex(new TH.BufferAttribute(Uint32Array.from({length:n},(_,i)=>i),1));o.geometry=G;};
  const box=L=>{let a=1e9,b=-1e9,x=0;for(const o of L){const A=o.geometry.attributes.position;for(const i of o.geometry.index.array){const y=A.getY(i);a=Math.min(a,y);b=Math.max(b,y);x=Math.max(x,Math.abs(A.getX(i)));}}return[a,b,x];};
  const[t0,t1,cuff]=box(top),D={t0,t1,xs:xs+dx,cuff:cuff+dx,ay,enc:null};
  const name=(o,n)=>{const old=o.material;o.material=old.clone();o.material.name=n;o.material.transparent=false;o.material.alphaTest=0;D.src=D.src||old.map;};
  for(const o of top){split(o,(p,bk)=>{const u=.5+(bk?-1:1)*fs*p.x/JW*.5;return[(u+(bk?1:0))/2,1-(p.y-t0)/(t1-t0)];});name(o,'jersey_top');}
  if(bot.length){const[b0,b1]=box(bot),hy=P.LeftUpLeg.y,ky=P.LeftLeg.y,fy=P.LeftFoot.y,hem=hy+(ky-hy)*.66;Object.assign(D,{b0,b1,hem,ky,fy});
    const X=['LeftUpLeg','LeftLeg','LeftFoot'].map(n=>P[n]),ax=y=>{const[a,b]=y>ky?[X[0],X[1]]:[X[1],X[2]],t=Math.min(1,Math.max(0,(y-a.y)/(b.y-a.y||1)));return[Math.abs(a.x+(b.x-a.x)*t),a.z+(b.z-a.z)*t];};
    for(const o of bot){split(o,p=>[.5+p.x/JL*.5,1-(p.y-b0)/(b1-b0)],p=>{const s=Math.sign(p.x)||1,[cx,cz]=ax(p.y),f=p.y<hem?.84+.10*jSm(ky+.09,ky+.04,p.y)*jSm(ky-.11,ky-.06,p.y):1+.10*jSm(hem+.16,hem,p.y);if(p.y>hy-.04)return;p.y=Math.max(p.y,fy+.012);   /* 褲腳收到腳踝，鞋子才整隻看得到 */p.x=s*cx+(p.x-s*cx)*f;p.z=cz+(p.z-cz)*f;});name(o,'jersey_bot');}}
  for(const o of ms){const n=mt(o);if(/necktie|AccessoryNeck/i.test(n)){o.visible=false;o.parent.remove(o);continue;}if(top.includes(o)||bot.includes(o))continue;const old=o.material,m=old.clone();m.name=old.name;
    if(shoe.includes(o))m.map=jTex(old.map,(x,w,h)=>jOver(x,w,h,J.shoe||'#f2f2f6',.86));
    else if(/hair/i.test(n))m.map=jTex(old.map,(x,w,h)=>{jOver(x,w,h,'#808080',1,'saturation');jOver(x,w,h,'#f4f4f8',.40);});
    else if(/body/i.test(n))m.map=jTex(old.map,(x,w,h)=>jOver(x,w,h,SKIN_C,.55));
    else if(/face/i.test(n)&&/skin/i.test(n)||n==='Face')m.map=jTex(old.map,(x,w,h)=>jOver(x,w,h,SKIN_C,.35));
    else if(look.eye&&/iris/i.test(n))m.map=jTex(old.map,(x,w,h)=>{jOver(x,w,h,look.eye,1,'color');jOver(x,w,h,look.eye,.35);});
    else if(old.map)m.map=jCopy(new TH.Texture(old.map.image),old.map);
    else{m.dispose();continue;}
    if(m.map&&m.map!==old.map){m.map.encoding=TH.LinearEncoding;m.map.needsUpdate=true;}   /* 這個畫面不做亮度轉換：貼圖照原色讀，皮膚才不會變橘、深色才不會死黑 */
    // 透明的地方要跟原本一樣透明：色彩混合會把透明底也塗滿，拿原圖再裁一次
    if(m.map!==old.map&&old.map&&m.map.image.getContext){const x=m.map.image.getContext('2d');x.save();x.globalCompositeOperation='destination-in';x.drawImage(old.map.image,0,0);x.restore();}
    o.material=m;}
  for(const[n,src,p,nn,u,si,sw]of extra){const q=new TH.BufferGeometry();q.setAttribute('position',new TH.BufferAttribute(new Float32Array(p),3));q.setAttribute('normal',new TH.BufferAttribute(new Float32Array(nn),3));q.setAttribute('uv',new TH.BufferAttribute(new Float32Array(u),2));q.setAttribute('skinIndex',new TH.BufferAttribute(new Uint16Array(si),4));q.setAttribute('skinWeight',new TH.BufferAttribute(new Float32Array(sw),4));q.setIndex(new TH.BufferAttribute(Uint32Array.from({length:p.length/3},(_,i)=>i),1));
    const m=new TH.MeshStandardMaterial();m.name=n;const o=new TH.SkinnedMesh(q,m);o.name=n;o.position.copy(src.position);o.quaternion.copy(src.quaternion);o.scale.copy(src.scale);o.bind(src.skeleton,src.bindMatrix);src.parent.add(o);}
  D.mouth=mouthOf(ms);
  return{...g,scene:sc,jersey:D};}
// 嘴巴在哪裡：[左右、高度、半寬]（建模座標），找不到就是 undefined
export function mouthOf(ms){const o=ms.find(q=>/mouth/i.test([].concat(q.material).map(m=>m.name).join()));if(!o)return;const A=o.geometry.attributes.position,b=new TH.Box3(),v=new TH.Vector3();for(const i of o.geometry.index.array)b.expandByPoint(v.fromBufferAttribute(A,i));b.getCenter(v);return[v.x,v.y,(b.max.x-b.min.x)/2];}
// 瀏海剪短、眼睛壓扁：只動建模姿勢的頂點
function faceShape(ms,mt,J,fs){if(!J.bang&&!J.mature)return;const box=re=>{const b=new TH.Box3(),v=new TH.Vector3();for(const o of ms)if(re.test(mt(o))){const A=o.geometry.attributes.position;for(const i of o.geometry.index.array)b.expandByPoint(v.fromBufferAttribute(A,i));}return b;},w=box(/EyeWhite/i),br=box(/FaceBrow/i);if(w.isEmpty())return;const ey=(w.min.y+w.max.y)/2,ex=w.max.x*.55,top=(br.isEmpty()?ey+.05:br.max.y)+.008,zc=w.max.z*fs,done=new Map();
  for(const o of ms){const n=mt(o),hair=/hair/i.test(n)&&!/back/i.test(n),face=/face|eye/i.test(n);if(!(hair&&J.bang)&&!(face&&J.mature))continue;const A=o.geometry.attributes.position;let N=done.get(A);if(!N){N=A.clone();for(let i=0;i<A.count;i++){const x=A.getX(i),y=A.getY(i),z=A.getZ(i)*fs;
        if(hair){if(y<top&&z>zc-.075){const k=(1-jSm(.075,.105,Math.abs(x)));N.setY(i,y+(top+(y-top)*J.bang-y)*k);}}
        else{const d=Math.hypot((Math.abs(x)-ex)/.036,(y-ey)/.030),k=1-jSm(1,1.9,d);N.setY(i,ey+(y-ey)*(1-(1-J.mature)*k));}}N.uuid=undefined;done.set(A,N);}
    const q=new TH.BufferGeometry();for(const a in o.geometry.attributes)q.setAttribute(a,o.geometry.attributes[a]);q.setAttribute('position',N);q.setIndex(o.geometry.index);o.geometry=q;}}
// 嘴巴附近不描邊：嘴唇往裡折的地方會露出描邊的背面，嘴角變成兩個黑點
export function mouthClean(m,src,D){if(!D||!D.mouth||src&&[].concat(src).some(q=>q.userData.kind!=='face'))return;const f=m.onBeforeCompile,k=m.customProgramCacheKey(),[x,y,r]=D.mouth.map(v=>v.toFixed(4));m.onBeforeCompile=sh=>{f(sh);sh.vertexShader=sh.vertexShader.replace('+normalize(normal)*',`+normalize(normal)*smoothstep(${(r*1.15).toFixed(4)},${(r*1.7).toFixed(4)},length(position.xy-vec2(${x},${y})))*`);};m.customProgramCacheKey=()=>k+[x,y,r];}

// 球衣、褲子的圖：同一套顏色、同一隊、同一個號碼只畫一次
//   對手每場隨機配號碼和顏色，全部留著的話每打一場多十幾 MB 顯示記憶體（大賽 20 場 206 → 650 MB，手機會當）。
//   只留最近用過的 JMAX 張（一場八個人約 24 張）；丟掉的如果還有人穿著，three.js 下次畫的時候會自己重新上傳
const jCache=new Map(),JMAX=40;
function jKeep(k,t){jCache.delete(k);jCache.set(k,t);while(jCache.size>JMAX){const [o,q]=jCache.entries().next().value;jCache.delete(o);q.dispose();}return t;}
export function jerseyTex(sk,part,c,num){const J=sk.jersey,D=sk.gltf.jersey,K=q=>q==='T'?c.shirt:q==='D'?c.dark:q,key=[part,JSON.stringify(J),sk.gltf.scene.uuid,c.shirt,part==='top'?num:0].join('|');const old=jCache.get(key);if(old)return jKeep(key,old);
  const cv=document.createElement('canvas'),x=cv.getContext('2d'),R=(col,a,b,w,h)=>{x.fillStyle=K(col);x.fillRect(a,b,w,h);};
  if(part==='top'){const H=cv.height=512;cv.width=1024;const px=512/(2*JW),Y=y=>H*(1-(y-D.t0)/(D.t1-D.t0)),tw=D.xs*.80;
    for(const bk of[0,1]){const o=512*bk,cx=o+256,X=v=>cx+v*px;x.save();x.beginPath();x.rect(o,0,512,H);x.clip();R(J.base,o,0,512,H);
      for(const s of[-1,1]){const at=(a,b,y0,y1,col)=>{const p=X(s*a),q=X(s*b);R(col,Math.min(p,q),Y(y1),Math.abs(q-p),Y(y0)-Y(y1));};
        at(tw,D.xs+.01,D.t0,D.ay-.05,J.side);at(tw-.012,tw,D.t0,D.ay-.05,J.trim);at(D.xs-.005,JW,D.t0,D.t1,J.sleeve);at(D.xs-.017,D.xs-.005,D.ay-.2,D.t1,J.trim);at(D.cuff-.022,JW,D.t0,D.t1,J.trim);}
      if(J.mid&&!bk)R(J.side,X(-.012),0,.024*px,H);
      R(J.trim,X(-.075),Y(D.t1),.15*px,.045*px);
      // 號碼：背後大的、胸前小的，底下一塊色塊
      const h=bk?.20:.095,w=h*(String(num).length>1?1.25:.95),y=bk?D.ay-.05:D.ay-.115,X0=X(-w/2);x.fillStyle=K(J.num);x.beginPath();const r=.016*px,a=X0,b=Y(y),W=w*px,Hh=Y(y-h)-Y(y);x.moveTo(a+r,b);x.arcTo(a+W,b,a+W,b+Hh,r);x.arcTo(a+W,b+Hh,a,b+Hh,r);x.arcTo(a,b+Hh,a,b,r);x.arcTo(a,b,a+W,b,r);x.fill();
      x.save();x.translate(cx,b+Hh*.53);x.scale(1,Hh/W*(w/h));x.fillStyle=K(J.no||'#ffffff');x.font='900 '+Math.round(Hh*.86)+'px Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(num),0,0,W*.9);x.restore();x.restore();}}
  else if(part==='arm'){cv.width=128;cv.height=4;R(J.arm[0],0,0,128,4);R(J.arm[1],0,0,7,4);R(J.arm[1],52,0,4,4);R(J.arm[1],122,0,6,4);}
  else if(part==='col'){cv.width=cv.height=4;R(J.collar,0,0,4,4);}
  else{const H=cv.height=1024;cv.width=256;const Y=y=>H*(1-(y-D.b0)/(D.b1-D.b0)),B=(col,a,b)=>R(col,0,Y(b),256,Y(a)-Y(b)),X=v=>128+v/JL*128;B(J.leg||SKIN_C,D.b0,D.b1);if(J.leg)for(const s of[-1,1]){const p=X(s*.115),q=X(s*JL);R(J.stripe,Math.min(p,q),Y(D.ky-.12),Math.abs(q-p),Y(D.fy+.16)-Y(D.ky-.12));}B(J.shorts,D.hem,D.b1);for(const s of[-1,1]){const p=X(s*.135),q=X(s*JL);R(J.stripe||J.side,Math.min(p,q),0,Math.abs(q-p),Y(D.hem));}
    B(J.trim,D.hem,D.hem+.014);B(J.pad||'#26262f',D.ky-.085,D.ky+.065);B('#45454f',D.ky-.045,D.ky+.03);B(J.sock||'#26262f',D.b0,D.fy+.13);B(J.trim,D.fy+.118,D.fy+.13);}
  const t=jCopy(new TH.CanvasTexture(cv),{flipY:false,wrapS:TH.ClampToEdgeWrapping,wrapT:TH.ClampToEdgeWrapping,encoding:TH.LinearEncoding});return jKeep(key,t);}
