// 套件：穿脫和換裝。模型檔的 VB_cel.parts 記錄每一件（頭髮、上衣、護膝、鞋子、外套……）佔哪些面、用到哪幾束搖擺骨
//   同一套骨架做出來的角色可以互相換：衣服跟著同名的骨頭動，頭髮和外套自己的骨頭整束搬過來
//   穿上衣服時，被蓋住的素體（cover）會收起來，不會穿出來。頂點資料共用，不另外複製
import { TH } from '../renderer.js';
import { cutLod } from './lod.js';

export const KIT_ZH={base:'素體',hair:'頭髮',band:'頭帶',ear:'耳環',top:'上衣',shorts:'短褲',belt:'腰帶',arm:'護臂',elbow:'護肘',wrist:'護腕',gloves:'手套／指套',strap:'綁帶',knee:'護膝',shoes:'鞋子',coat:'外套',socks:'襪子',chain:'腰鏈',clip:'髮夾'};
const kitJson=g=>g&&g.parser&&g.parser.json,kitOf=g=>{const j=kitJson(g),c=j&&j.extensions&&j.extensions.VB_cel;return c&&c.parts?c:null;};
const kitMeshes=r=>{const L=[];r.traverse(o=>{if(o.isSkinnedMesh)L.push(o);});return L;};
// 這個模型有哪幾件可以穿脫
export const kitSlots=g=>{const c=kitOf(g);return c?[...new Set(c.parts.map(p=>p.slot))].filter(s=>s!=='base'&&!Object.values(c.cover).some(v=>v.includes(s))):[];};
// 只留指定的那幾段面；頂點資料跟原本的共用
function kitCut(g,runs,slots){const o=new TH.BufferGeometry(),A=g.index.array,n=runs.reduce((s,r)=>s+r[1],0),I=new A.constructor(n);let k=0;for(const[a,c]of runs){I.set(A.subarray(a,a+c),k);k+=c;}for(const q in g.attributes)o.setAttribute(q,g.attributes[q]);o.setIndex(new TH.BufferAttribute(I,1));const L=cutLod(g,slots);if(L)o.userData.lod=L;return o;}
// g：身體是誰的（臉、身體）；wear：{部件: 0 脫掉, 或別的角色的模型}。沒寫到的部件穿自己的
export function kitDress(g,wear={}){const C=kitOf(g);if(!C)return g;const J=kitJson(g),own=new Set(kitSlots(g)),from={};
  for(const s of own)from[s]=g;for(const s in wear){if(!wear[s])delete from[s];else if(kitOf(wear[s])&&kitSlots(wear[s]).includes(s))from[s]=wear[s];}
  const hide=new Set(Object.keys(from).flatMap(s=>C.cover[s]||[])),sc=TH.SkeletonUtils.clone(g.scene),ms=kitMeshes(sc),holder=ms[0].parent;
  const sb=J.extensions.VRMC_springBone||{},keep=new Set(),drop=new Set(),cels=[g.cel];let colliders=sb.colliders,groups=sb.colliderGroups;
  C.parts.forEach(p=>{const on=p.slot==='base'||(own.has(p.slot)?from[p.slot]===g:!hide.has(p.slot));p.springs.forEach(s=>(on?keep:drop).add(s));p.on=on;});
  ms.forEach((m,i)=>{const runs=C.parts.filter(p=>p.mesh===i&&p.on).flatMap(p=>p.runs);if(!runs.length){m.parent.remove(m);return;}m.geometry=kitCut(m.geometry,runs,new Set(C.parts.filter(p=>p.mesh===i&&p.on).map(p=>p.slot)));m.userData.cel=0;});
  let springs=(sb.springs||[]).filter(s=>keep.has(s.name)||!drop.has(s.name));
  // 別人的部件
  [...new Set(Object.values(from))].filter(h=>h!==g).forEach((h,q)=>{const H=kitOf(h),hj=kitJson(h),hs=hj.extensions.VRMC_springBone||{},P=H.parts.filter(p=>from[p.slot]===h),names=new Set(P.flatMap(p=>p.springs)),off=1e5*(q+1),NI={},map=new Map();
    h.scene.traverse(o=>{if(o.userData.ni!=null&&!NI[o.userData.ni])NI[o.userData.ni]=o;});
    const L=(hs.springs||[]).filter(s=>names.has(s.name));
    for(const s of L){const a=NI[s.joints[0].node],pa=a&&sc.getObjectByName(a.parent.name);if(!pa)continue;const c=a.clone(true),A=[],B=[];a.traverse(o=>A.push(o));c.traverse(o=>{o.userData.ni+=off;B.push(o);});A.forEach((o,i)=>map.set(o,B[i]));pa.add(c);}
    springs=springs.concat(L.map(s=>({...s,joints:s.joints.map(x=>({...x,node:x.node+off}))})));
    if(!colliders&&hs.colliders&&L.some(s=>s.colliderGroups)){colliders=hs.colliders.map(c=>{const b=NI[c.node]&&sc.getObjectByName(NI[c.node].name);return b?{...c,node:b.userData.ni}:null;}).filter(Boolean);groups=hs.colliderGroups;}
    cels.push(h.cel);kitMeshes(h.scene).forEach((m,i)=>{const runs=P.filter(p=>p.mesh===i).flatMap(p=>p.runs);if(!runs.length)return;const o=new TH.SkinnedMesh(kitCut(m.geometry,runs,new Set(P.filter(p=>p.mesh===i).map(p=>p.slot))),m.material),hd=sc.getObjectByName('J_Bip_C_Head'),near=b=>{while(b&&b.isBone){const q=sc.getObjectByName(b.name);if(q)return q;b=b.parent;}return null;};   // 對方多出來的輔助骨（扭轉骨），這副骨架沒有就跟著上一節
      o.name=m.name+'_'+q;o.userData.cel=cels.length-1;o.bind(new TH.Skeleton(m.skeleton.bones.map(b=>map.get(b)||(/^(Kami|Coat)_/.test(b.name)?hd:near(b)||hd)),m.skeleton.boneInverses.map(x=>x.clone())),m.bindMatrix);holder.add(o);});});
  C.parts.forEach(p=>{delete p.on;});
  return{scene:sc,cel:g.cel,cels,animations:[],parser:{json:{...J,extensions:{...J.extensions,VRMC_springBone:{...sb,springs,colliders,colliderGroups:groups}}}},from:g,wear:Object.fromEntries(Object.entries(from).map(([s,h])=>[s,h===g?1:2]))};}
