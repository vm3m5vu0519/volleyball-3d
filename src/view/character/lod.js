// 省面版切換：新規格角色（自己帶著色資料，見 cel.js）離鏡頭遠時畫低面數版，近的、特寫、大招頭像畫完整版
//   低面數的面由 tools/chara/three/lod.mjs 先算好（模型旁邊的 .lod.wasm），頂點跟完整版共用同一份，骨架完全一樣，只是少畫一些面
//   每一級都記著最多跟原版差幾公尺（err）：換算成畫面上差幾個像素，小到看不出來才換，所以切換時不會閃
//   在「這一格要用哪台鏡頭畫」的那一刻才決定（場景的 onBeforeRender），第二台鏡頭（大招頭像）不受影響；影子固定用最省的一級
import { TH, cam, renderer, scene, sun } from '../renderer.js';
import { S } from '../../model/settings.js';
import { PRES } from '../../sim/pres.js';
import { gameOver } from '../../sim/rules/rally.js';
import { WORLD } from '../../sim/world.js';
import { isCel } from './cel.js';
import { joinIndex } from './vrm.js';

export const LOD_PX=[.22,.32];   // 換成第 1、2 級時，畫面上最多差幾個像素
// 一律畫完整版的：自己操作的那位（me）、離鏡頭 near 公尺以內的人（隊友大多在這裡面；低畫質不算這一條）；贏球特寫、結算畫面全部的人
export const LODC={me:1,near:9};
const lodFull=(R,d)=>LODC.me&&(R.pl===WORLD.human||WORLD.state==='over'||WORLD.state==='point'&&gameOver())||S.gfx>=1&&d<LODC.near*(R.lod.k?1:1.08);   // 1.08：站在邊界時不會一直換來換去
let lodT=null;
// 檔案 → {size, err, meshes}；跟模型對不上（換過模型沒重跑工具）就不用，照舊畫完整版
export function readLod(buf,size){try{const h=new DataView(buf),l=h.getUint32(4,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,l)));if(j.v!==1||j.size!==size)return null;
  for(const m of j.meshes)for(const L of m.lods)L.ix=new Uint32Array(buf,8+l+L.at,L.n);return j;}catch(e){return null;}}
// 掛到模型的幾何上：userData.lod[k]＝{err, index, runs:[[部件, 起點, 幾個]…]}
export function putLod(sc,j){const ms=[];sc.traverse(o=>{if(o.isSkinnedMesh)ms.push(o);});if(ms.length!==j.meshes.length||ms.some((m,i)=>m.geometry.index.count!==j.meshes[i].ni||m.geometry.attributes.position.count!==j.meshes[i].nv))return;
  ms.forEach((m,i)=>{m.geometry.userData.lod=j.meshes[i].lods.map((L,k)=>({err:j.err[k],index:new TH.BufferAttribute(L.ix,1),runs:L.runs}));});}
// 套件穿脫（dress.js）：低面數版也只留穿在身上的那幾件
export const cutLod=(g,slots)=>g.userData.lod&&g.userData.lod.map(L=>{const R=L.runs.filter(r=>slots.has(r[0])),I=new Uint32Array(R.reduce((s,r)=>s+r[2],0)),runs=[];let k=0;for(const[s,a,n]of R){I.set(L.index.array.subarray(a,a+n),k);runs.push([s,k,n]);k+=n;}return{err:L.err,index:new TH.BufferAttribute(I,1),runs};});
// 第 0 級＝原本的幾何；其他級共用頂點、換一份面（同一個模型的所有球員共用，只做一次）
function lodGeos(g){return g.userData.geos||(g.userData.geos=[g,...(g.userData.lod||[]).map(L=>{const o=new TH.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);o.morphAttributes=g.morphAttributes;o.morphTargetsRelative=g.morphTargetsRelative;o.setIndex(L.index);o.userData.of=g;return o;})]);}
// 建好角色後呼叫：記下要跟著換的網格
export function lodSetup(R){const L=[];let err=null;R.g.traverse(o=>{if(!o.isMesh||!isCel(o)||!o.geometry.userData.lod)return;err=err||o.geometry.userData.lod.map(x=>x.err);L.push({o,g:lodGeos(o.geometry)});});R.lod=L.length?{L,err,k:0}:null;lodHook();}
// 半透明時先畫的那層深度（render.js 的 seeZ）要跟著換同一級，不然兩層表面對不齊，人會碎成一片片
const lodPut=(R,k)=>{for(const x of R.lod.L)x.o.geometry=x.g[k];if(R.zs&&R.zs.on)for(const z of R.zs)z.geometry=z.src.geometry;};
let lodRigs=()=>[];export const lodFrom=f=>{lodRigs=f;};
function lodHook(){if(!scene||scene.userData.lod)return;scene.userData.lod=1;lodT={f:new TH.Frustum(),m:new TH.Matrix4(),s:new TH.Sphere(),v:new TH.Vector2()};
  // 畫圖前 three.js 會把每個人幾百根骨頭的位置再算一遍；動作剛算完、人也沒再移動的話跳過（省處理器）
  const um=scene.updateMatrixWorld;scene.updateMatrixWorld=function(f){const hold=[];if(!window.__noLod)for(const R of lodRigs()){const V=R.glb&&R.glb.vx;if(!V||!V.ok)continue;V.ok=0;R.g.updateMatrix();if(R.g.parent!==scene||!R.g.matrix.equals(V.at))continue;hold.push(R.glb.m);R.glb.m.updateMatrixWorld=()=>{};}
    um.call(this,f);for(const m of hold)delete m.updateMatrixWorld;};
  scene.onBeforeRender=(r,s,c)=>{lodT.f.setFromProjectionMatrix(lodT.m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));const main=c===cam,h=main?r.getDrawingBufferSize(lodT.v).y:0;
    for(const R of lodRigs()){const G=R.glb;if(!G)continue;if(R.shadow)for(const o of R.shadow)o.visible=false;G.B.Hips.getWorldPosition(lodT.s.center);lodT.s.radius=2.4;   // 半徑含伸直的手和地上的影子
      G.m.visible=lodT.f.intersectsSphere(lodT.s);if(!R.lod||!G.m.visible)continue;const Q=R.lod;let k=0;
      // 登場特寫、大招頭像、檢查用的 __noLod：一律完整版
      if(main&&!PRES.intro&&!window.__noLod){const D=lodT.s.center.distanceTo(c.position),full=lodFull(R,D),d=Math.max(.05,D-.9),px=h*c.projectionMatrix.elements[5]/2/d,want=i=>Q.err[i]*px<LOD_PX[i]*(Q.k>i?1.18:1);   /* 正在用省面版的，靠近一點才換回來，不會在邊界來回跳 */k=full?0:want(1)?2:want(0)?1:0;if(window.__lodAt!==undefined)k=window.__lodAt;Q.k=k;}else Q.k=0;
      lodPut(R,k);Q.now=k;}};
  // 影子：這時候要畫的本體已經選好了，先換成最省的那一級去投影子；畫本體前每個網格自己換回來（cel.js 的 celHook）
  const sh=sun.shadow,up=sh.updateMatrices;sh.updateMatrices=function(...a){for(const R of lodRigs()){if(!R.glb||!R.glb.m.visible)continue;if(R.shadow)for(const o of R.shadow)o.visible=true;if(R.lod&&!window.__noLod)lodPut(R,R.lod.L[0].g.length-1);}return up.apply(this,a);};}
// 換場時先把每一級的面送進顯示卡，第一次切換才不會頓
export function lodWarm(){if(!renderer||!lodT)return;const t=new TH.WebGLRenderTarget(4,4),s=new TH.Scene(),c=new TH.PerspectiveCamera(),old=renderer.getRenderTarget(),sh=renderer.shadowMap.enabled,seen=new Set();
  for(const R of lodRigs())if(R.lod)for(const x of R.lod.L)for(const g of x.g){if(seen.has(g))continue;seen.add(g);const m=new TH.Points(g,new TH.PointsMaterial());m.frustumCulled=false;s.add(m);}
  if(seen.size)try{renderer.shadowMap.enabled=false;renderer.setRenderTarget(t);renderer.render(s,c);}catch(e){}renderer.setRenderTarget(old);renderer.shadowMap.enabled=sh;t.dispose();s.children.forEach(o=>o.material.dispose());}
// 投影子只要形狀、不用材質：原本的角色一個人十幾塊，影子併成兩三塊一起畫（只在畫影子那一刻打開，本體不會多畫一次）
let shM=null;
export function shadowSetup(R){R.shadow=null;if(!R.glb||R.lod||!skinned(R)||window.__noMerge)return;const G=new Map();R.g.traverse(o=>{if(!o.isSkinnedMesh||!o.castShadow||!o.visible||o.userData.outline||Array.isArray(o.material)||!o.material.visible||!o.geometry.index||Object.keys(o.geometry.morphAttributes).length)return;const P=o.geometry.attributes.position,k=[o.parent.uuid,o.skeleton.uuid,P.uuid||(P.uuid=TH.MathUtils.generateUUID()),o.material.side].join('|');(G.get(k)||G.set(k,[]).get(k)).push(o);});
  shM=shM||{};const out=[];for(const L of G.values()){const a=L[0],A=a.geometry.attributes;if(L.length<2||L.some(o=>o.geometry.attributes.skinIndex!==A.skinIndex||o.geometry.attributes.skinWeight!==A.skinWeight||!o.matrix.equals(a.matrix)))continue;
    const key=L.map(o=>o.geometry.uuid).join(),g=a.geometry.userData.sh&&a.geometry.userData.sh.key===key?a.geometry.userData.sh.g:joinIndex(L.map(o=>o.geometry));a.geometry.userData.sh={key,g};
    const sd=a.material.side,m=shM[sd]||(shM[sd]=new TH.MeshBasicMaterial({side:sd,skinning:true})),o=new TH.SkinnedMesh(g,m);o.name='shadow';o.position.copy(a.position);o.quaternion.copy(a.quaternion);o.scale.copy(a.scale);o.bind(a.skeleton,a.bindMatrix);o.frustumCulled=false;o.castShadow=true;o.visible=false;a.parent.add(o);out.push(o);L.forEach(x=>{x.castShadow=false;});}
  R.shadow=out.length?out:null;lodHook();}
const skinned=R=>{let k=false;R.glb.m.traverse(o=>{if(o.isSkinnedMesh)k=true;});return k;};
