// 「調整」：檢視（上色／素模／骨架）、圖層（頭髮／外套／影子）、表情。模型沒有的就不出現那顆按鈕
import { $ } from '../../core/dom.js';
import { TEMP_SKINS } from '../../data/skins.js';
import { kitDress, kitSlots } from '../../view/character/dress.js';
import { SKINS } from '../../view/character/skins.js';
import { toonKind } from '../../view/character/toon.js';
import { TH, gmS } from '../../view/renderer.js';
import { LB, LBH, lbBtn, lbSet } from './state.js';

const LB_FACES={joy:'開心',laugh:'大笑',sad:'難過',effort:'用力',focus:'專注',angry:'生氣',sorrow:'難過',fun:'愉快',happy:'開心',relaxed:'放鬆',surprised:'驚訝',blink:'閉眼'};
const lbCoat=/coat|jacket|outer|parka|blazer/i,lbMats=o=>[].concat(o.material);
// ---- 圖層。有分件的角色（dress.js）：整件脫掉重站；其他模型：照材質的名字藏起來
const lbKit=id=>{const s=SKINS[id],e=TEMP_SKINS.find(x=>x.id===id),g=s&&s.gltf;if(!g||!e||e.cut||e.tails||e.jersey)return null;const b=g.from||g,L=kitSlots(b);if(!L.length||g.wear&&Object.values(g.wear).includes(2))return null;return{g:b,L,on:k=>!g.wear||!!g.wear[k]};};
export function lbLookSkin(id){const K=lbKit(id),h=LB.hide;if(!K||!['hair','coat'].some(k=>h[k]!==undefined&&K.L.includes(k)&&h[k]===K.on(k)))return id;
  const w={};for(const k of K.L)if(h[k]!==undefined?h[k]:!K.on(k))w[k]=0;
  Object.defineProperty(SKINS,'__lab',{configurable:true,enumerable:false,writable:true,value:{...SKINS[id],gltf:kitDress(K.g,w)}});return'__lab';}
const lbNames={hair:(o,m)=>toonKind(m.name,o.name)==='hair',coat:(o,m)=>lbCoat.test(m.name+' '+o.name)};
const lbParts=k=>{const L=[];LB.rig.g.traverse(o=>{if(o.isMesh&&o.userData.lbOf===undefined&&lbMats(o).some(m=>m&&!m.userData.cel&&lbNames[k](o,m)))L.push(o);});return L;};
function lbLayers(){const box=$('lbLayers');if(!box)return;box.replaceChildren();const K=lbKit(LB.sel);
  for(const[k,n]of[['hair','頭髮'],['coat','外套']]){const kit=K&&K.L.includes(k),m=!K&&LB.rig?lbParts(k):[];if(!kit&&!m.length)continue;const on=()=>kit?!(LB.hide[k]!==undefined?LB.hide[k]:!K.on(k)):!LB.hide[k];
    const b=lbBtn(n,()=>{LB.hide[k]=on();if(kit)LBH.stand();else{lbHide();lbLayers();}});b.dataset.k=k;b.setAttribute('aria-pressed',String(on()));box.append(b);}
  const s=lbBtn('影子',()=>{LB.shade=!LB.shade;LBH.shade();lbLayers();});s.dataset.k='shade';s.setAttribute('aria-pressed',String(LB.shade));box.append(s);}
function lbHide(){if(!LB.rig||lbKit(LB.sel))return;for(const k of['hair','coat'])for(const o of lbParts(k))for(const m of lbMats(o))if(lbNames[k](o,m)){m.visible=!LB.hide[k];if(!Array.isArray(o.material))o.visible=!LB.hide[k];}LBH.shade();}
// ---- 檢視
let lbBn=null;
// 素模：身體整塊淺藍灰。臉另外留著五官：貼圖深的地方變深藍、淺的地方跟身體同色
function lbClay(m,flat){const c=new TH.MeshToonMaterial({color:flat?'#ffffff':'#7f8c99',gradientMap:gmS,skinning:true,side:m.side});c.name=m.name;c.visible=m.visible;if(!flat)return c;c.map=m.map;c.transparent=m.transparent;c.alphaTest=m.alphaTest;c.opacity=m.opacity;c.depthWrite=m.depthWrite;
  c.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n{ float g = dot( diffuseColor.rgb, vec3(.3,.6,.1) ); diffuseColor.rgb = mix( vec3(.18,.23,.3), vec3(.498,.549,.6), smoothstep(.3,.62,g) ); }');};return c;}
function lbView(){const R=LB.rig;if(!R)return;const clay=LB.mode===1,bone=LB.mode===2;
  R.g.traverse(o=>{if(!o.isMesh||o.userData.lbOf||o.name==='lbBone')return;const u=o.userData;if(u.lbM===undefined){u.lbM=o.material;u.lbV=o.visible;}
    if(u.outline){o.visible=u.lbV&&!bone&&!(LB.mode===1&&!lbMats(o)[0].userData.cel);return;}
    const cel=!Array.isArray(o.material)&&u.lbM.userData&&u.lbM.userData.cel;
    if(cel){const m=o.material,want=clay||bone;if(!!(m.defines&&m.defines.CEL_CLAY)!==want){m.defines=want?{CEL_CLAY:1}:{};m.needsUpdate=true;}m.transparent=bone;m.opacity=bone?.2:1;m.depthWrite=!bone;return;}
    if(!clay&&!bone){o.material=u.lbM;return;}
    const f=m=>{const c=lbClay(m,!!m.map&&/face|flat/.test(toonKind(m.name,o.name)));if(bone){c.transparent=true;c.opacity=.2;c.depthWrite=false;}return c;};o.material=Array.isArray(u.lbM)?u.lbM.map(f):f(u.lbM);});
  lbHide();lbBones(bone);}
// 骨架：每節骨頭一根細長的錐體，畫在身體前面
function lbBones(on){if(lbBn){LB.sc.remove(lbBn.g);lbBn=null;}const Y=LB.rig&&LB.rig.glb&&LB.rig.glb.body;if(!on||!Y)return;
  const g=new TH.Group(),geo=new TH.ConeGeometry(1,1,5).translate(0,.5,0),dot=new TH.SphereGeometry(1,10,8),ink=new TH.MeshBasicMaterial({color:'#1f1e22',depthTest:false,transparent:true}),or=new TH.MeshBasicMaterial({color:'#f0802e',depthTest:false,transparent:true}),B=Y.b,L=[];
  const inv=new Map(Object.keys(B).map(k=>[B[k],k]));for(const k in B){let q=B[k].parent;while(q&&!inv.has(q))q=q.parent;const f=/^f\d/.test(k),d=new TH.Mesh(dot,or);d.scale.setScalar(f?.006:.013);d.renderOrder=21;g.add(d);let c=null;if(q){c=new TH.Mesh(geo,ink);c.renderOrder=20;c.name='lbBone';g.add(c);}L.push({b:B[k],a:q,d,c,w:f?.004:.011});}
  LB.sc.add(g);lbBn={g,L,u:new TH.Vector3(),v:new TH.Vector3(),y:new TH.Vector3(0,1,0)};}
export function lbBoneStep(){if(!lbBn)return;const{u,v,y}=lbBn;for(const x of lbBn.L){v.setFromMatrixPosition(x.b.matrixWorld);x.d.position.copy(v);if(x.c){u.setFromMatrixPosition(x.a.matrixWorld);x.c.position.copy(u);v.sub(u);const l=v.length();x.c.scale.set(x.w,Math.max(1e-4,l),x.w);if(l>1e-5)x.c.quaternion.setFromUnitVectors(y,v.divideScalar(l));}}}
// ---- 表情：新規格角色用自己的表情組；一般 VRM 用檔案裡的表情（只在這頁動，比賽不用）
function lbVrmFaces(){const s=SKINS[LB.sel],j=s&&s.gltf&&s.gltf.parser&&s.gltf.parser.json,x=j&&j.extensions,o={};if(!x||LB.rig.faceX)return o;
  const g=x.VRM&&x.VRM.blendShapeMaster&&x.VRM.blendShapeMaster.blendShapeGroups,e=x.VRMC_vrm&&x.VRMC_vrm.expressions&&x.VRMC_vrm.expressions.preset;
  if(g)for(const q of g){const n=String(q.presetName||'').toLowerCase();if(LB_FACES[n]&&(q.binds||[]).length)o[n]=q.binds.map(b=>({n:(j.nodes||[]).findIndex(d=>d.mesh===b.mesh),i:b.index,w:b.weight/100}));}
  if(e)for(const n in e)if(LB_FACES[n]&&(e[n].morphTargetBinds||[]).length)o[n]=e[n].morphTargetBinds.map(b=>({n:b.node,i:b.index,w:b.weight}));return o;}
function lbMorph(set,k){const N={};LB.rig.g.traverse(o=>{if(!o.isMesh||!o.morphTargetInfluences)return;let q=o;while(q&&q.userData.ni==null)q=q.parent;if(q)(N[q.userData.ni]=N[q.userData.ni]||[]).push(o);});
  for(const n in N)for(const o of N[n])o.morphTargetInfluences.fill(0);if(!k||!set[k])return;
  for(const b of set[k])for(const o of N[b.n]||[]){if(o.morphTargetInfluences[b.i]===undefined)continue;o.morphTargetInfluences[b.i]=b.w;for(const m of lbMats(o))if(m&&!m.morphTargets){m.morphTargets=true;m.needsUpdate=true;}}}
function lbFaces(){const box=$('lbFaces');if(!box||!LB.rig)return;const F=LB.rig.faceX,V=F?null:lbVrmFaces(),ks=F?Object.keys(F.set).filter(k=>LB_FACES[k]):Object.keys(V);$('lbFaceSec').hidden=!ks.length;box.replaceChildren();if(!ks.length){LB.face=null;return;}
  if(LB.face&&!ks.includes(LB.face))LB.face=null;const add=(n,k)=>{const b=lbBtn(n,()=>{LB.face=k;if(V)lbMorph(V,k);lbFaces();});b.setAttribute('aria-pressed',String(LB.face===k));box.append(b);};
  add(F?'跟著動作':'平常',null);for(const k of ks)add(LB_FACES[k],k);if(V)lbMorph(V,LB.face);}
// 換模型、換檢視之後整個重套一次
export function lbLook(){lbView();lbLayers();lbFaces();document.querySelectorAll('#lbModes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===LB.mode)));lbSet('lbSlow',LB.slow);}
export function lbLookInit(){['上色','素模','骨架'].forEach((n,i)=>$('lbModes').append(lbBtn(n,()=>{LB.mode=i;lbLook();})));$('lbSlow').onclick=()=>{LB.slow=!LB.slow;lbSet('lbSlow',LB.slow);};}
