// VRM 解析：骨頭對照、顏色
import { S } from '../../model/settings.js';
import { findBone } from './skeleton.js';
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
export function shrinkTex(g){const lim=+S.gfx>=2?2048:+S.gfx>=1?1024:512,seen=new Set(),done=new Map();let n=0;
  // 好幾張貼圖可能共用同一張圖：同一張圖只縮一次、每張貼圖都換成縮好的那張，最後才釋放原圖
  g.scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[]))for(const k in m){const t=m[k];if(!t||!t.isTexture||!t.image||seen.has(t))continue;seen.add(t);
    const im=t.image,w=im.width||0,h=im.height||0;if(Math.max(w,h)<=lim)continue;
    try{let c=done.get(im);if(!c){const f=lim/Math.max(w,h);c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*f));c.height=Math.max(1,Math.round(h*f));c.getContext('2d').drawImage(im,0,0,c.width,c.height);done.set(im,c);}
      t.image=c;t.needsUpdate=true;n++;}catch(e){}}});
  for(const im of done.keys())if(im.close)try{im.close();}catch(e){}
  return n;}
export function parseSkin(rec){return new Promise((ok,no)=>{try{new TH.GLTFLoader().parse(rec.data.slice(0),'',g=>{tagNodes(g);vrm0Colors(g);shrinkTex(g);const v=vrmMap(g);g.scene.userData.hmap=v.hm;
    const miss=NEED.filter(n=>!findBone(g.scene,n));ok({id:rec.id,name:rec.name,gltf:miss.length?null:g,miss,size:rec.data.byteLength,vrm:Object.keys(v.hm).length>0});},e=>no(e));}catch(e){no(e);}});}
