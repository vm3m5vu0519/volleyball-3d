// 中介骨架：讓一般 VRM 模型（VRoid 範例、替身隊友、對手、玩家上傳的）也能用同事那套全身動作（bodyMotion.js）。
//   做法：照模型的關節位置另外搭一副新規格的骨架（關節名稱、左右、手臂放下的角度都跟晴一樣），動作、手貼球、限速全部在這副骨架上算，
//   最後每格把「轉了多少」抄回模型自己的骨頭（pxSync，在 vrmPost 一開始）。模型少的關節（腰、上胸、脖子中段）放在下一節的同一個位置，轉動併進那一節。
//   少了必要的骨頭（例如手指不齊）就回 null，照舊用 animator.js 的姿勢。
import { TH } from '../renderer.js';
const PX_ARM=1.06;   // 晴的手臂在綁定姿勢往下約 61 度：基準一樣，肩膀、手腕的扭轉才會一樣
const PX_HEAD=589.5,PX_SHO=553.3,PX_HIP=367.8,PX_SOLE=7;   // 片段骨架（晴）的頭、肩、骨盆高度，和腳掌前緣離地（像素）
const pxFing=['Index','Middle','Ring','Little','Thumb'],pxV=()=>new TH.Vector3(),pxQ=()=>new TH.Quaternion();
const PX_MAP={Hips:'C_Hips',Spine:'C_Spine',Neck:'C_Neck',Head:'C_Head'};
for(const[s,n]of[['L','Left'],['R','Right']])Object.assign(PX_MAP,{[n+'Shoulder']:s+'_Shoulder',[n+'Arm']:s+'_UpperArm',[n+'ForeArm']:s+'_LowerArm',[n+'Hand']:s+'_Hand',[n+'HandMiddle1']:s+'_Middle1',[n+'UpLeg']:s+'_UpperLeg',[n+'Leg']:s+'_LowerLeg',[n+'Foot']:s+'_Foot',[n+'ToeBase']:s+'_ToeBase'});
// 手指：手骨底下三節一串的那幾條，拇指照名字，其他四根照前後位置排（食指在前）
function pxHand(hand,frame){const ch=[];for(const c0 of hand.children){let c=c0;while(c&&c.isBone&&c.children.filter(x=>x.isBone).length===1&&/meta|carpal|_?0$/i.test(c.name))c=c.children.find(x=>x.isBone);if(!c||!c.isBone)continue;const L=[c];while(L.length<3){const n=L[L.length-1].children.find(x=>x.isBone);if(!n)break;L.push(n);}if(L.length===3)ch.push(L);}
  const th=ch.find(L=>/thumb|oya/i.test(L[0].name)),r=ch.filter(L=>L!==th).sort((a,b)=>frame(b[0]).z-frame(a[0]).z);return th&&r.length>=4?[...r.slice(0,4),th]:null;}
export function pxBuild(R,m,B){const need=['Hips','Spine','Neck','Head','LeftShoulder','RightShoulder','LeftToeBase','RightToeBase'];if(need.some(n=>!B[n]))return null;
  // 全部換算到「角色朝 +Z、左手在 +X」的座標，單位是模型自己的
  R.g.updateMatrixWorld(true);const iv=new TH.Matrix4().copy(R.g.matrixWorld).invert(),gq=R.g.getWorldQuaternion(pxQ()).invert(),sc=m.scale.x,at=o=>pxV().setFromMatrixPosition(o.matrixWorld).applyMatrix4(iv).multiplyScalar(1/sc),raw=o=>o.getWorldQuaternion(pxQ()).premultiply(gq);
  // VRM 0.x 的模型綁定時背對鏡頭（左手在 −X）：整個當成轉了 180 度來量
  const Y=pxQ();if(at(B.LeftArm).x<at(B.RightArm).x)Y.set(0,1,0,0);const rq=o=>raw(o).premultiply(Y);
  const base=m.position.clone().multiplyScalar(1/sc),at0=o=>at(o).sub(base).applyQuaternion(Y),fl=Math.min(0,at0(B.LeftToeBase).y,at0(B.RightToeBase).y);
  const J=[],by={};const put=(name,parent,real,pos)=>{const b=new TH.Bone();b.name='J_Bip_'+name;const j={v:b,real,p:pos||at0(real)};if(parent){by[parent].v.add(b);b.position.copy(j.p).sub(by[parent].p);}else b.position.copy(j.p);by[name]=j;J.push(j);return j;};
  put('C_Hips',null,B.Hips);put('C_Spine','C_Hips',B.Spine);
  // 脊椎到脖子中間有幾節：兩節以上＝胸、上胸；一節＝胸；都沒有就不能用
  const mid=[];for(let o=B.Neck.parent;o&&o!==B.Spine;o=o.parent){if(!o.isBone)return null;mid.unshift(o);}if(!mid.length)return null;
  const top=mid[mid.length-1],lo=mid.length>1?mid[mid.length-2]:null;
  put('C_Waist','C_Spine',null,at0(lo||top));put('C_Chest','C_Waist',lo,at0(lo||top));put('C_UpperChest','C_Chest',top);put('C_Neck','C_UpperChest',B.Neck);put('C_NeckMid','C_Neck',null,at0(B.Head));put('C_Head','C_NeckMid',B.Head);
  // 單位照「頭的高度」換算：肩膀高、手臂長這樣跟片段最接近，手才伸得到片段裡的位置；腿長一點短一點由 rise（骨盆高度的差）補
  const u=(at0(B.Head).y-Math.min(0,fl))/PX_HEAD;let ank=0;
  for(const[s,n,g]of[['L','Left',1],['R','Right',-1]]){const F=pxHand(B[n+'Hand'],at0);if(!F)return null;
    // 手臂：模型的 T 字姿勢繞肩膀放下來，跟晴同一個角度；放了多少記在 pre，抄回去的時候還原
    const a=at0(B[n+'Arm']),h=at0(B[n+'Hand']),now=Math.atan2(a.y-h.y,Math.abs(h.x-a.x)),q=pxQ().setFromAxisAngle(new TH.Vector3(0,0,1),-g*(PX_ARM-now)),dn=o=>at0(o).sub(a).applyQuaternion(q).add(a);
    put(s+'_Shoulder','C_UpperChest',B[n+'Shoulder']);put(s+'_UpperArm',s+'_Shoulder',B[n+'Arm']).pre=q;put(s+'_LowerArm',s+'_UpperArm',B[n+'ForeArm'],dn(B[n+'ForeArm'])).pre=q;put(s+'_Hand',s+'_LowerArm',B[n+'Hand'],dn(B[n+'Hand'])).pre=q;
    F.forEach((L,i)=>L.forEach((o,k)=>put(`${s}_${pxFing[i]}${k+1}`,k?`${s}_${pxFing[i]}${k}`:s+'_Hand',o,dn(o)).pre=q));
    put(s+'_UpperLeg','C_Hips',B[n+'UpLeg']);put(s+'_LowerLeg',s+'_UpperLeg',B[n+'Leg']);put(s+'_Foot',s+'_LowerLeg',B[n+'Foot']);
    // 腳掌前緣：高度用離地 7 像素（高跟鞋的腳尖骨頭比較高，直接用會踩進地板）
    const f=at0(B[n+'Foot']),t=at0(B[n+'ToeBase']);t.y=Math.min(t.y,Math.max(fl,0)+PX_SOLE*u);if(t.z<f.z+.03*u*100)t.z=f.z+38*u;put(s+'_ToeBase',s+'_Foot',B[n+'ToeBase'],t);ank=f.y/u;}
  // 模型的骨頭：記下綁定時的方向，和「上一節有對應的骨頭」到它中間那幾節不會動的轉動
  const inv=new Map();for(const j of J)if(j.real)inv.set(j.real,j);
  for(const j of J){if(!j.real)continue;j.r0=rq(j.real);if(j.pre)j.r0.premultiply(j.pre);let o=j.real.parent;const mids=[];while(o&&!inv.has(o)&&o!==R.g){mids.unshift(o);o=o.parent;}j.up=inv.get(o)||null;j.mid=pxQ();if(!j.up){if(j.real.parent)j.mid.copy(raw(j.real.parent));}else for(const x of mids)j.mid.multiply(x.quaternion);j.w=pxQ();j.vw=pxQ();}
  const root=new TH.Object3D();root.name='px_root';root.quaternion.copy(m.quaternion).invert();root.add(by.C_Hips.v);m.add(root);m.updateMatrixWorld(true);
  const PB={};for(const k in PX_MAP)PB[k]=by[PX_MAP[k]].v;PB.HeadTop_End=B.HeadTop_End;
  return{root,J,B:PB,ank,u,rise:by.C_Hips.p.y/u-PX_HIP,riseW:by.L_UpperArm.p.y/u-PX_SHO};}
// 抄回模型：照骨架順序（上一節先算好），方向＝中介骨架轉了多少 × 綁定時的方向；位置只有骨盆要動
const _pxA={a:null},_pxP={v:null};
export function pxSync(R){const X=R.glb&&R.glb.px;if(!X)return;if(!_pxA.a){_pxA.a=pxQ();_pxP.v=pxV();}const a=_pxA.a;
  for(const j of X.J){const pj=j.v.parent&&j.v.parent.__px;(j.vw||(j.vw=pxQ())).copy(j.v.quaternion);if(pj)j.vw.premultiply(pj.vw);
    if(!j.real)continue;j.w.copy(j.vw).multiply(j.r0);a.copy(j.mid);if(j.up)a.premultiply(j.up.w);j.real.quaternion.copy(a.invert().multiply(j.w));}
  const h=X.J[0];h.v.updateWorldMatrix(true,false);_pxP.v.setFromMatrixPosition(h.v.matrixWorld);h.real.parent.updateWorldMatrix(true,false);h.real.position.copy(h.real.parent.worldToLocal(_pxP.v));}
export function pxLink(X){for(const j of X.J)j.v.__px=j;}
