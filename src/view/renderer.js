// WebGL 渲染器、場景、相機、燈光、材質工具、畫質設定
import { GYM, M, NETH } from '../data/court.js';
import { netFadeMat } from './netMesh.js';
import { g3 } from '../input/devices.js';
import { S } from '../model/settings.js';
import { FLU, buildArena, floorMat, mergeGeos } from './arena.js';
export let TH, scene, cam, gm, gmS, OUTM, sun;

export let renderer=null;
export function ctex(w,h,fn,rep){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new TH.CanvasTexture(c);t.anisotropy=8;if(rep){t.wrapS=t.wrapT=TH.RepeatWrapping;t.repeat.set(rep[0],rep[1]);}return t;}
export const MC={};export const tm=c=>MC[c]||(MC[c]=new TH.MeshToonMaterial({color:c,gradientMap:gm}));
export const lam=(c,map)=>new TH.MeshLambertMaterial({color:c,map:map||null});

export let RS=1;
export function applyGfx(){if(!renderer)return;const sh=S.gfx>=1;renderer.shadowMap.enabled=sh;renderer.shadowMap.type=TH.PCFSoftShadowMap;sun.castShadow=sh;{const z=S.gfx>=3?Math.min(4096,renderer.capabilities.maxTextureSize):2048;if(sun.shadow.mapSize.x!==z){sun.shadow.mapSize.set(z,z);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}}/* 最高：陰影 4096、3D 畫面至少用 1.5 倍解析度畫再縮回來 */FLU.uGl.value=sh?1:0;scene.traverse(o=>{if(o.material&&!Array.isArray(o.material))o.material.needsUpdate=true;});const dpr=devicePixelRatio||1;RS=S.gfx>=3?Math.min(Math.max(dpr,1.5),2):S.gfx==2?Math.min(Math.max(dpr,1.25),1.5):S.gfx==1?Math.min(dpr,1):.85; /* 低畫質 0.7→0.85（2026-12-04：自動降到低畫質之後整個畫面糊掉） */renderer.setPixelRatio(RS);renderer._w=0;}

export function init_view_renderer(){
TH=THREE;
}

export function init_view_renderer_2(){try{renderer=new TH.WebGLRenderer({canvas:g3,antialias:true,powerPreference:'high-performance'});}catch(e){}
scene=new TH.Scene();cam=new TH.PerspectiveCamera(60,1,.1,400);
scene.fog=new TH.Fog('#b4c8e4',15,78);
gm=new TH.DataTexture(new Uint8Array([120,120,120,255,200,200,200,255,255,255,255,255]),3,1,TH.RGBAFormat);gm.minFilter=gm.magFilter=TH.NearestFilter;gm.needsUpdate=true;
gmS=new TH.DataTexture(new Uint8Array([200,200,200,255,255,255,255,255]),2,1,TH.RGBAFormat);gmS.minFilter=gmS.magFilter=TH.NearestFilter;gmS.needsUpdate=true;
OUTM=new TH.MeshBasicMaterial({color:'#140d22',side:TH.BackSide});
const hemi=new TH.HemisphereLight('#ffffff','#b9a898',.62);scene.add(hemi);
sun=new TH.DirectionalLight('#fff8ec',.55);sun.position.set(3,20,5);scene.add(sun);scene.add(sun.target);
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:12,bottom:-12,near:2,far:60});sun.shadow.bias=-.0006;
// 室內體育館：楓木地板（整片木頭，場內顏色略深）、白線、深藍色防撞牆、淺色牆面與高窗、天花板桁架和燈板
(function(){
  const W=M.wid,HF=M.half,GW=GYM.W,GL=GYM.L,GH=GYM.H;   // 牆：|z|=GW、|x|=GL，天花板高 GH
  // 木質體育館地板（2026-11-24 使用者：場地色系用木質的體育館，整體看起來清楚）：整片楓木條，球場內顏色深一階，線是白的
  //   一張貼圖 4×4 公尺：16 排木條（每條 25 公分寬），每條深淺略有不同、接縫錯開、加一點木紋
  const wood=(rgb,seed)=>{let r=seed;const Rn=()=>(r=(r*16807)%2147483647)/2147483647;return ctex(1024,1024,(c,w,h)=>{const rows=16,ph=h/rows;
    for(let i=0;i<rows;i++){let x=-Rn()*w*.5;while(x<w){const len=w*(.35+Rn()*.4),k=.98+Rn()*.04;c.fillStyle=`rgb(${rgb.map(v=>Math.min(255,v*k|0))})`;c.fillRect(x,i*ph,len,ph);
        c.fillStyle='rgba(60,35,10,.35)';c.fillRect(x+len-1,i*ph,2,ph);x+=len;}
      c.fillStyle='rgba(60,35,10,.3)';c.fillRect(0,i*ph,w,1.5);}
    for(let i=0;i<2600;i++){c.fillStyle=Rn()<.5?`rgba(70,40,10,${.05*Rn()})`:`rgba(255,240,210,${.05*Rn()})`;c.fillRect(Rn()*w,Rn()*h,20+Rn()*90,1.2);}});};
  const tOut=wood([214,182,136],5),tFree=wood([222,190,144],7),tCourt=wood([212,146,84],11);
  [tOut,tFree,tCourt].forEach(t=>{t.wrapS=t.wrapT=TH.RepeatWrapping;t.anisotropy=16;});tOut.repeat.set(GL/2,GW/2);tFree.repeat.set((HF+3.5)/2,(W+3)/2);tCourt.repeat.set(HF/2,W/2);   // 每張 4 公尺
  const plane=(w,d,y,t)=>{const m=new TH.Mesh(new TH.PlaneGeometry(w,d),floorMat(t,GL,GW));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;scene.add(m);return m;};
  const floors=[plane(GL*2,GW*2,0,tOut),plane((HF+3.5)*2,(W+3)*2,.002,tFree)],court=plane(HF*2,W*2,.004,tCourt),AL={sun,hemi,fog:scene.fog,court:[court.material],floor:floors.map(m=>m.material),pad:[],ring:[]};
  const groups={};const box=(col,x,y,z,sx,sy,sz,ry=0)=>{const g=new TH.BoxGeometry(sx,sy,sz);g.rotateY(ry);g.translate(x,y,z);(groups[col]=groups[col]||[]).push(g);};
  [[0,W,HF*2+.07,.07],[0,-W,HF*2+.07,.07],[HF,0,.07,W*2],[-HF,0,.07,W*2],[0,0,.07,W*2],[3,0,.07,W*2],[-3,0,.07,W*2]].forEach(([x,z,a,b])=>box('#ffffff',x,.012,z,a,.01,b));
  [-3,3].forEach(x=>[-1,1].forEach(s=>{for(let k=0;k<4;k++)box('#5b3a1c',x,.012,s*(W+.5+k*.7),.06,.01,.35);}));
  for(const col in groups){const mt=new TH.MeshLambertMaterial({color:col});const m=new TH.Mesh(mergeGeos(groups[col]),mt);m.receiveShadow=true;m.castShadow=col==='#1d3357'&&false;scene.add(m);}
  buildArena(scene,ctex,GL,GW,GH,AL);   // 牆、天花板（arena.js）
  // 球網：黑色 10 公分方格、上緣 7 公分白色帶、下緣 5 公分白帶、兩側白色標誌帶（全部畫在同一張高解析貼圖上，網子晃動時一起動）
  const NW=W*2+1.6;
  // 網目用 2 的次方尺寸，才有 mipmap：遠看不會閃爍、不會有鋸齒
  const nt=ctex(4096,512,(c,w,h)=>{const px=w/NW,py=h;c.clearRect(0,0,w,h);
    c.strokeStyle='rgba(22,24,28,.95)';c.lineWidth=2.2;
    for(let x=0;x<=w;x+=px*.1){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}for(let y=0;y<=h;y+=py*.1){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    // 網目交叉點的結（深一點）
    c.fillStyle='rgba(10,10,12,1)';for(let x=0;x<=w;x+=px*.1)for(let y=0;y<=h;y+=py*.1)c.fillRect(x-2,y-2,4,4);
    // 上緣 7 cm、下緣 5 cm 白帶（有一點陰影線），兩側 5 cm 白色標誌帶
    c.fillStyle='#f6f6f2';c.fillRect(0,0,w,py*.07);c.fillRect(0,h-py*.05,w,py*.05);
    c.fillStyle='rgba(0,0,0,.18)';c.fillRect(0,py*.066,w,py*.006);c.fillRect(0,h-py*.05,w,py*.004);
    [-W,W].forEach(z=>{const x=(z+NW/2)*px;c.fillStyle='#f6f6f2';c.fillRect(x-px*.025,0,px*.05,h);});});
  nt.anisotropy=16;nt.generateMipmaps=true;nt.minFilter=TH.LinearMipmapLinearFilter;
  const net=new TH.Mesh(new TH.PlaneGeometry(NW,1),netFadeMat(new TH.MeshLambertMaterial({map:nt,transparent:true,alphaTest:.08,depthWrite:false,side:TH.DoubleSide})));net.userData.isNet=1;net.rotation.y=Math.PI/2;net.position.set(0,NETH-.5,0);net.renderOrder=1;scene.add(net);
  // 上緣白帶做成有厚度的帶子（網子晃動時帶子不動，就像拉緊的鋼索）
  const tape=new TH.Mesh(new TH.BoxGeometry(.03,.08,W*2+.1),netFadeMat(new TH.MeshBasicMaterial({color:'#ffffff'})));tape.renderOrder=1;tape.position.set(0,NETH-.035,0);scene.add(tape);
  // 網柱：圓柱＋外包軟墊（隊色深藍＋白線），底座
  [-1,1].forEach(s=>{const z=s*(W+1);const post=new TH.Mesh(new TH.CylinderGeometry(.05,.05,2.6,16),lam('#c9ced4'));post.position.set(0,1.3,z);scene.add(post);
    const pad=new TH.Mesh(new TH.CylinderGeometry(.16,.16,1.9,20),lam('#3566b0'));pad.position.set(0,.95,z);scene.add(pad);AL.pad.push(pad.material);
    const ring=new TH.Mesh(new TH.CylinderGeometry(.165,.165,.06,20),lam('#ff8a3d'));ring.position.set(0,1.6,z);scene.add(ring);AL.ring.push(ring.material);
    const base=new TH.Mesh(new TH.CylinderGeometry(.26,.3,.06,20),lam('#44506a'));base.position.set(0,.03,z);scene.add(base);});
  // 鋼索、標誌桿（紅白相間，高出網子 80 公分）
  const cab=netFadeMat(new TH.MeshLambertMaterial({color:'#9aa0a6'}));
  [NETH,NETH-1].forEach(y=>{const c=new TH.Mesh(new TH.CylinderGeometry(.006,.006,W*2+2,6),cab);c.rotation.x=Math.PI/2;c.position.set(0,y,0);c.renderOrder=.9;scene.add(c);});
  const antT=ctex(16,256,(c,w,h)=>{for(let i=0;i<18;i++){c.fillStyle=i%2?'#f2f2f2':'#e0242c';c.fillRect(0,i*h/18,w,h/18+1);}});
  [-1,1].forEach(s=>{const a=new TH.Mesh(new TH.CylinderGeometry(.005,.005,1.8,8),new TH.MeshLambertMaterial({map:antT}));a.position.set(0,NETH-.1,s*(W+.02));scene.add(a);});
})();
}
