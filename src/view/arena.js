// 場館幾何工具
import { ARENAS, arenaOf } from '../data/arenas.js';
import { tierOf } from '../data/tournament.js';
import { MATCH } from '../sim/modes/config.js';
import { TH } from './renderer.js';

export function mergeGeos(list){let n=0;list.forEach(g=>{n+=(g.index?g.index.count:g.attributes.position.count);});const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
  list.forEach(g0=>{const g=g0.index?g0.toNonIndexed():g0,P=g.attributes.position.array,N=g.attributes.normal.array;pos.set(P,o);nor.set(N,o);o+=P.length;});
  const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.BufferAttribute(pos,3));geo.setAttribute('normal',new TH.BufferAttribute(nor,3));return geo;}

// ---------- 場館的牆、天花板、地板反光（2026-12-26）----------
//   使用者指定素面、沒有觀眾和裝飾（2026-11-24）：空的感覺只用「色塊層次、光、反光、遠近」解決，不加物件
//   顏色先配好（冷色、中等亮度，白球和暖色地板會跳出來），不吃燈光，所以不會因為背光變成一片深褐色，也比原本的受光材質便宜
//   從下到上：防撞墊 0～2.2 公尺 → 一條細白邊 → 三層越高越亮的牆；上牆有很淡的斜光。牆角壓暗，遠的牆被空氣染淡（scene.fog）
//   配色一座場館一筆，在 data/arenas.js；換場館＝把同一批貼圖重畫、把燈和霧換色，不重建任何東西
export let ARENA=ARENAS.home;
const AR={id:'home',paint:[],mats:null};
const AW=9.5,AH=11;
function wallPaint(c,w,h){const X=m=>m/AW*w,Y=m=>h-m/AH*h,B=(col,x0,y0,x1,y1)=>{c.fillStyle=col;c.fillRect(X(x0),Y(y1),X(x1)-X(x0)+1,Y(y0)-Y(y1)+1);},A=ARENA;
  B(A.w3,0,0,AW,AH);B(A.w2,0,0,AW,7.4);B(A.w1,0,0,AW,4.6);
  c.fillStyle=`rgba(255,255,255,${A.slant})`;for(const[x,q]of[[1.2,2.4],[4.3,.8]]){c.beginPath();c.moveTo(X(x+3.4),0);c.lineTo(X(x+3.4+q),0);c.lineTo(X(x+q),Y(2.34));c.lineTo(X(x),Y(2.34));c.fill();}   // 斜光
  for(const x of[0,AW-.32]){B('rgba(38,66,118,.2)',x,2.3,x+.32,AH);}B('rgba(255,255,255,.22)',.32,2.3,.38,AH);B('rgba(24,44,84,.12)',.38,2.3,.7,AH);   // 牆柱：每 9.5 公尺一道，讓大片牆有節奏
  for(let i=0;i<5;i++)B(i%2?A.pad:A.pad2,i*1.9,0,i*1.9+1.9,2.2);B('rgba(18,34,66,.42)',0,0,AW,.16);
  B(A.rail,0,2.2,AW,2.3);B('rgba(24,44,84,.14)',0,2.3,AW,2.5);}
// 四面牆：每面分三段，靠牆角的兩段漸漸壓暗（頂點顏色）
function wallGeo(L){const P=[],U=[],K=[],I=[];for(const[x,y,z,ry,w,h,ru]of L){const b=P.length/3,c=Math.cos(ry)*w/2,s=-Math.sin(ry)*w/2;for(const[a,q]of[[-1,.78],[-.7,1],[.7,1],[1,.78]])for(const v of[0,1]){P.push(x+c*a,y+v*h,z+s*a);U.push((a+1)/2*ru,v);K.push(q,q,q);}for(let i=0;i<3;i++){const j=b+i*2;I.push(j,j+2,j+3,j,j+3,j+1);}}
  const g=new TH.BufferGeometry();g.setAttribute('position',new TH.Float32BufferAttribute(P,3));g.setAttribute('uv',new TH.Float32BufferAttribute(U,2));g.setAttribute('color',new TH.Float32BufferAttribute(K,3));g.setIndex(I);return g;}
// 地板：木紋照舊，多一層反光。看的角度越斜，越映出對面的牆（用牆的高度算出那裡是墊子、牆還是燈），不用真的再畫一次場景
//   uGl＝反光強度（低畫質 0，直接跳過）
export const FLU={uGl:{value:1},uPad:{value:null},uW1:{value:null},uW3:{value:null},uLamp:{value:null}};
// 地板映出來的牆：把牆的顏色壓深一點
const rgb=(h,k)=>{const n=parseInt(h.slice(1),16);return new TH.Vector3((n>>16)/255*k,(n>>8&255)/255*k,(n&255)/255*k);};
function fluSet(){const A=ARENA;FLU.uPad.value=rgb(A.pad,.97);FLU.uW1.value=rgb(A.w2,.98);FLU.uW3.value=rgb(A.w3,1.12);FLU.uLamp.value=rgb(A.lamp,1);}
export function floorMat(map,GL,GW){const m=new TH.MeshLambertMaterial({color:'#ffffff',map});m.extensions={derivatives:true};m.onBeforeCompile=s=>{Object.assign(s.uniforms,FLU);s.uniforms.uBox={value:new TH.Vector2(GL,GW)};
    s.vertexShader='varying vec3 vFw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFw=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='uniform float uGl;uniform vec3 uPad,uW1,uW3,uLamp;uniform vec2 uBox;varying vec3 vFw;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
      gl_FragColor.rgb*=mix(1.05,.86,smoothstep(7.,19.,length(vFw.xz*vec2(.85,1.25))));   // 燈打在球場上：場中亮、靠牆暗
      {float lx=vFw.x*.9+vFw.z*.44,ly=vFw.z*.9-vFw.x*.44,ff=abs(mod(lx,9.)-4.5),aa=fwidth(lx)+.02;float lb=max(smoothstep(1.5+aa,1.5-aa,ff),smoothstep(2.05+aa,2.05-aa,ff)*smoothstep(1.75-aa,1.75+aa,ff));gl_FragColor.rgb*=1.+.055*lb*smoothstep(13.,6.,abs(ly));}   // 斜照進來的光：地上一條寬一條窄的淡色塊，跟牆上的斜光同一套
      if(uGl<=0.)gl_FragColor.rgb*=vec3(.86,.89,1.02);   // 低畫質沒有後製調色和影子，地板會偏黃偏亮 → 壓回來
      if(uGl>0.){vec3 vd=normalize(vFw-cameraPosition);vec2 t2=(sign(vd.xz)*uBox-vFw.xz)/(vd.xz+sign(vd.xz)*1e-4);float hy=-vd.y*min(t2.x,t2.y);
        vec3 rc=mix(uPad,uW1,smoothstep(1.8,2.7,hy));rc=mix(rc,uW3,smoothstep(4.,8.,hy));
        float lm=smoothstep(10.6,11.4,hy);if(lm>0.){vec2 hp=vFw.xz+vd.xz*(11./max(.05,-vd.y));vec2 q=abs(vec2(mod(hp.x+GRX,8.)-4.,mod(hp.y+GRZ,GRS)-GRS*.5));rc=mix(rc,uLamp,lm*(1.-smoothstep(.8,1.7,q.x))*(1.-smoothstep(.2,1.,q.y)));}
        float fr=pow(1.-abs(vd.y),3.);gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,uGl*(.015+.24*fr));}
      #include <fog_fragment>`.replace(/GRX/g,(GL).toFixed(2)).replace(/GRZ/g,(GW*.75).toFixed(2)).replace(/GRS/g,(GW*.5).toFixed(2)));};return m;}
// L＝{sun,hemi,fog,court:[場內材質],floor:[場外材質],pad:[網柱軟墊],ring:[飾帶]}：跟著場館換色的東西，由 renderer.js 交進來
export function buildArena(scene,ctex,GL,GW,GH,L){fluSet();AR.L=L;const keep=(t,fn)=>{AR.paint.push([t,fn]);return t;};const wt=keep(ctex(1024,1024,wallPaint),wallPaint);wt.wrapS=TH.RepeatWrapping;const wm=new TH.Mesh(wallGeo([[0,0,-GW,0,GL*2,GH,4],[0,0,GW,Math.PI,GL*2,GH,4],[-GL,0,0,Math.PI/2,GW*2,GH,3],[GL,0,0,-Math.PI/2,GW*2,GH,3]]),new TH.MeshBasicMaterial({map:wt,vertexColors:true}));scene.add(wm);
  // 天花板：橫樑和燈一起畫在一張貼圖上，不用另外放燈板
  const cp=(c,w,h)=>{c.fillStyle=ARENA.ceil;c.fillRect(0,0,w,h);c.fillStyle=ARENA.beam;c.fillRect(0,0,w*.05,h);c.fillRect(0,h*.47,w,h*.06);},cw=keep(ctex(512,512,cp),cp);cw.wrapS=cw.wrapT=TH.RepeatWrapping;cw.repeat.set(GL*2/8,GW*2/6.75);
  const ceil=new TH.Mesh(new TH.PlaneGeometry(GL*2,GW*2),new TH.MeshBasicMaterial({map:cw}));ceil.rotation.x=Math.PI/2;ceil.position.y=GH;scene.add(ceil);
  const lamps=[];for(let x=-GL+4;x<=GL-4;x+=8)for(const z of[-GW*.5,0,GW*.5]){const g=new TH.BoxGeometry(2.4,.12,.8);g.translate(x,GH-.12,z);lamps.push(g);}AR.lamp=new TH.MeshBasicMaterial({color:ARENA.lamp,fog:false});scene.add(new TH.Mesh(mergeGeos(lamps),AR.lamp));AR.walls=wm;}
// 換場館
export function setArena(id){if(!ARENAS[id]||!AR.L)return;AR.id=id;const A=ARENA=ARENAS[id],L=AR.L;for(const[t,fn]of AR.paint){const c=t.image;fn(c.getContext('2d'),c.width,c.height);t.needsUpdate=true;}
  {const k=AR.walls.geometry.attributes.color,q=A.hall;for(let i=0;i<k.count;i++){const j=i>>1&3,v=j===0||j===3?q:1;k.setXYZ(i,v,v,v);}k.needsUpdate=true;}
  fluSet();AR.lamp.color.set(A.lamp);L.fog.color.set(A.fog);L.sun.color.set(A.sun);L.hemi.color.set(A.sky);L.hemi.groundColor.set(A.gnd);L.court.forEach(m=>m.color.set(A.court));L.floor.forEach(m=>m.color.set(A.floor));L.pad.forEach(m=>m.color.set(A.post));L.ring.forEach(m=>m.color.set(A.ring));}
// 每格看一次現在該在哪一座（換比賽時才真的重畫）
export function arenaFrame(){const t=MATCH.mode==='tour'&&tierOf(MATCH.school),id=arenaOf(MATCH.mode,t&&t.id);if(id!==AR.id)setArena(id);}
