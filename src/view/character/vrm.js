// VRM 解析：骨頭對照、顏色
import { S } from '../../model/settings.js';
import { findBone } from './skeleton.js';
import { celTex } from './cel.js';
import { putLod, readLod } from './lod.js';
import { tagNodes } from './vrmRuntime.js';
import { TH } from '../renderer.js';

// VRM 人形骨頭名稱 → 遊戲用的名稱
export const VRMB={hips:'Hips',spine:'Spine',neck:'Neck',head:'Head',leftShoulder:'LeftShoulder',rightShoulder:'RightShoulder',leftUpperArm:'LeftArm',rightUpperArm:'RightArm',
  leftLowerArm:'LeftForeArm',rightLowerArm:'RightForeArm',leftHand:'LeftHand',rightHand:'RightHand',leftMiddleProximal:'LeftHandMiddle1',rightMiddleProximal:'RightHandMiddle1',
  leftUpperLeg:'LeftUpLeg',rightUpperLeg:'RightUpLeg',leftLowerLeg:'LeftLeg',rightLowerLeg:'RightLeg',leftFoot:'LeftFoot',rightFoot:'RightFoot',leftToes:'LeftToeBase',rightToes:'RightToeBase'};
export const NEED=['Hips','Spine','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
export const BONE_ZH={Hips:'骨盆',Spine:'脊椎',LeftArm:'左上臂',LeftForeArm:'左前臂',LeftHand:'左手',RightArm:'右上臂',RightForeArm:'右前臂',RightHand:'右手',LeftUpLeg:'左大腿',LeftLeg:'左小腿',LeftFoot:'左腳',RightUpLeg:'右大腿',RightLeg:'右小腿',RightFoot:'右腳'};
export function vrmMap(g){const j=g.parser&&g.parser.json,ex=j&&j.extensions||{},hm={},nm=i=>{const n=j.nodes[i]&&j.nodes[i].name;return n?TH.PropertyBinding.sanitizeNodeName(n):null;};
  if(ex.VRM&&ex.VRM.humanoid&&Array.isArray(ex.VRM.humanoid.humanBones))ex.VRM.humanoid.humanBones.forEach(b=>{if(VRMB[b.bone]&&b.node!=null)hm[VRMB[b.bone]]=nm(b.node);});
  const h1=ex.VRMC_vrm&&ex.VRMC_vrm.humanoid&&ex.VRMC_vrm.humanoid.humanBones;if(h1)for(const k in h1)if(VRMB[k]&&h1[k]&&h1[k].node!=null)hm[VRMB[k]]=nm(h1[k].node);
  const meta=ex.VRM&&ex.VRM.meta||ex.VRMC_vrm&&ex.VRMC_vrm.meta||null;return{hm,title:meta&&(meta.title||meta.name)||''};}
// 舊版 VRoid（VRM0）把頭髮、衣服的顏色存在 MToon 參數 _Color，不在標準顏色裡；沒讀進來頭髮會變全白
export function vrm0Colors(g){const j=g.parser&&g.parser.json,mp=j&&j.extensions&&j.extensions.VRM&&j.extensions.VRM.materialProperties;if(!mp)return;const M={};
  mp.forEach((m,i)=>{const c=m.vectorProperties&&m.vectorProperties._Color;if(c)M[m.name||((j.materials[i]||{}).name)]=c;});
  g.scene.traverse(o=>{if(!o.isMesh)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(mt=>{const c=mt&&M[mt.name];if(c&&mt.color&&!mt.userData.v0c){mt.color.setRGB(c[0],c[1],c[2]);mt.userData.v0c=1;}});});}
// 貼圖太大就縮小（畫質高 2048、中 1024、低 512）：下載來的角色常用 2048～4096 的貼圖，一個角色就吃 100～240 MB 顯示記憶體，
// 八個人上場會超過內建顯示卡的記憶體、整個畫面卡住。縮小後場上看不太出差別。
export function shrinkTex(g){const cx=(g.parser&&g.parser.json&&g.parser.json.extensions||{}).VB_cel,all=cx&&cx.morphs,/* 全身的衣服和頭髮拼在同一張：放寬一級，不然一件衣服只剩一百多格 */lim=(+S.gfx>=3?4096:+S.gfx>=2?2048:+S.gfx>=1?1024:512)*(all&&+S.gfx<3?2:1),seen=new Set(),done=new Map();let n=0;
  // 好幾張貼圖可能共用同一張圖：同一張圖只縮一次、每張貼圖都換成縮好的那張，最後才釋放原圖
  g.scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[]))for(const k in m){const t=m[k];if(!t||!t.isTexture||!t.image||seen.has(t))continue;seen.add(t);
    const im=t.image,w=im.width||0,h=im.height||0;if(Math.max(w,h)<=lim)continue;
    try{let c=done.get(im);if(!c){const f=lim/Math.max(w,h);c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*f));c.height=Math.max(1,Math.round(h*f));c.getContext('2d').drawImage(im,0,0,c.width,c.height);done.set(im,c);}
      t.image=c;t.needsUpdate=true;n++;}catch(e){}}});
  for(const im of done.keys())if(im.close)try{im.close();}catch(e){}
  return n;}
// 下載來的角色常把同一種材質切成幾十塊（一個人 60～120 塊，其實只有十幾種材質、共用同一份頂點）：每塊要各畫本體、描邊、影子，光下指令就很慢。
//   同一份頂點、同一種材質、同一副骨架的併成一塊，面的順序不變，看起來一樣。半透明的和有表情變形的不併
export function mergeParts(sc){const G=new Map();sc.traverse(o=>{if(!o.isSkinnedMesh||Array.isArray(o.material)||o.material.transparent||Object.keys(o.geometry.morphAttributes).length||!o.geometry.index||!o.parent||o.children.length||!o.visible)return;
    const k=[o.parent.uuid,o.geometry.attributes.position.uuid||(o.geometry.attributes.position.uuid=TH.MathUtils.generateUUID()),o.material.uuid,Object.keys(o.geometry.attributes).join()].join('|');(G.get(k)||G.set(k,[]).get(k)).push(o);});
  let n=0;for(const L of G.values()){const a=L[0],A=a.geometry.attributes,S=a.skeleton,ok=L.filter(o=>Object.keys(A).every(q=>o.geometry.attributes[q]===A[q])&&o.skeleton.bones.length===S.bones.length&&o.skeleton.bones.every((b,i)=>b===S.bones[i])&&o.matrix.equals(a.matrix)&&o.bindMatrix.equals(a.bindMatrix));if(ok.length<2)continue;
    a.geometry=joinIndex(ok.map(o=>o.geometry));for(const o of ok.slice(1)){o.parent.remove(o);n++;}}return n;}
// 共用同一份頂點的幾塊，把面接成一塊
export function joinIndex(gs){const g=new TH.BufferGeometry(),A=gs[0].attributes,I=new Uint32Array(gs.reduce((s,x)=>s+x.index.count,0));let k=0;for(const x of gs){I.set(x.index.array,k);k+=x.index.count;}for(const q in A)g.setAttribute(q,A[q]);g.setIndex(new TH.BufferAttribute(I,1));g.boundingSphere=gs[0].boundingSphere;return g;}
export function parseSkin(rec){return new Promise((ok,no)=>{try{new TH.GLTFLoader().parse(rec.data.slice(0),'',g=>{tagNodes(g);if(((g.parser.json.extensions||{}).VB_cel||{}).morphs)g.scene.children.sort((a,b)=>(a.userData.ni??1e9)-(b.userData.ni??1e9));/* 載入器照「先讀完的先放」排，部件表和省面版是照檔案裡的順序對的 */vrm0Colors(g);shrinkTex(g);if(!(g.parser.json.extensions||{}).VB_cel&&!window.__noMerge)mergeParts(g.scene);const v=vrmMap(g);g.scene.userData.hmap=v.hm;{const L=rec.lod&&readLod(rec.lod,rec.data.byteLength);if(L)putLod(g.scene,L);}const cx=((g.parser&&g.parser.json||{}).extensions||{}).VB_cel;if(cx)Promise.all([g.parser.getDependency('texture',cx.paint),g.parser.getDependency('texture',cx.face),...Object.values(cx.faces?cx.faces.set:{}).map(q=>g.parser.getDependency('texture',q.t))]).then(([paint,face,...fs])=>{g.cel={paint:celTex(paint),face:celTex(face)};if(cx.faces)g.cel.faces={bones:cx.faces.bones,set:Object.fromEntries(Object.keys(cx.faces.set).map((k,i)=>[k,{t:celTex(fs[i]),b:cx.faces.set[k].b}]))};done();}).catch(no);else done();function done(){
    const miss=NEED.filter(n=>!findBone(g.scene,n));ok({id:rec.id,name:rec.name,gltf:miss.length?null:g,miss,size:rec.data.byteLength,vrm:Object.keys(v.hm).length>0});}},e=>no(e));}catch(e){no(e);}});}
