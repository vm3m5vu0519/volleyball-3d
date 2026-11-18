// 骨架尺寸、骨頭名稱對照與尋找
import { TH } from '../renderer.js';


// 遊戲邏輯驅動一副隱形骨架（髖、膝、腳、脊椎、肩、肘、手、頭），每一幀把模型的每節骨頭轉到和骨架同一個方向。
// 骨頭名稱支援 Mixamo（mixamorig:*）與 Unreal／Quaternius（pelvis、thigh_l…），所以換任何人形 GLB 都能直接用。
export const L1=.45;export const L2=.45;export const FOOT=.075;export const HIPY=.98;
export const ALIAS={Hips:['Hips','pelvis'],Spine:['Spine','spine_01'],Neck:['Neck','neck_01'],Head:['Head','head'],HeadTop_End:['HeadTop_End'],
  LeftShoulder:['LeftShoulder','clavicle_l'],RightShoulder:['RightShoulder','clavicle_r'],LeftArm:['LeftArm','upperarm_l'],RightArm:['RightArm','upperarm_r'],
  LeftForeArm:['LeftForeArm','lowerarm_l'],RightForeArm:['RightForeArm','lowerarm_r'],LeftHand:['LeftHand','hand_l'],RightHand:['RightHand','hand_r'],
  LeftHandMiddle1:['LeftHandMiddle1','middle_01_l'],RightHandMiddle1:['RightHandMiddle1','middle_01_r'],LeftUpLeg:['LeftUpLeg','thigh_l'],RightUpLeg:['RightUpLeg','thigh_r'],
  LeftLeg:['LeftLeg','calf_l'],RightLeg:['RightLeg','calf_r'],LeftFoot:['LeftFoot','foot_l'],RightFoot:['RightFoot','foot_r'],LeftToeBase:['LeftToeBase','ball_l'],RightToeBase:['RightToeBase','ball_r']};
// 找骨頭：先看模型自帶的人形對照表（VRM），再看常見命名，最後用關鍵字猜
export function findBone(root,n){const hm=root.userData&&root.userData.hmap;
  if(hm&&hm[n]){const o=root.getObjectByName(hm[n]);if(o&&o.isBone)return o;}
  for(const a of ALIAS[n]||[n])for(const k of [a,'mixamorig'+a,'mixamorig:'+a,'mixamorig_'+a]){const o=root.getObjectByName(k);if(o&&o.isBone)return o;}
  return fuzzyBone(root,n);}
export const FZ={Hips:[/hips?$|pelvis/],Spine:[/^spine$|spine0?1?$|spine_?01|abdomen|^waist|上半身$/],Neck:[/neck|首/],Head:[/^head$|head$|頭$/],Shoulder:[/shoulder|clavicle|collar|肩$/],Arm:[/upper_?arm|^arm$|uparm|腕$/],ForeArm:[/fore_?arm|lower_?arm|lowarm|elbow|ひじ/],
  Hand:[/hand$|wrist|手首/],HandMiddle1:[/middle_?(proximal|1|01)/],UpLeg:[/up_?leg|upper_?leg|thigh|^leg$|足$/],Leg:[/^leg$|lower_?leg|calf|shin|knee|ひざ/],Foot:[/foot$|ankle|足首/],ToeBase:[/toe/]};
export function fuzzyBone(root,n){const side=n.startsWith('Left')?'l':n.startsWith('Right')?'r':'',part=side?n.replace(/^(Left|Right)/,''):n,pats=FZ[part];if(!pats)return null;
  let best=null;root.traverse(o=>{if(best||!o.isBone)return;let s=o.name.toLowerCase().replace(/mixamorig:?|j_bip_|def-|org-|bip0?1_?/g,'');
    const L=/(^|[^a-z])l([^a-z]|$)|left|[._]l$|^l[._]|左/.test(s),Rr=/(^|[^a-z])r([^a-z]|$)|right|[._]r$|^r[._]|右/.test(s);
    if(side==='l'&&!L||side==='r'&&!Rr||!side&&(L||Rr))return;
    s=s.replace(/left|right|左|右/g,'').replace(/(^|[^a-z])[lr]([^a-z]|$)/g,'$1$2').replace(/^[._\s-]+|[._\s-]+$/g,'');
    if(part==='UpLeg'&&/lower|low|calf|knee/.test(s))return;if(part==='Arm'&&/fore|lower|low/.test(s))return;
    if(pats.some(p=>p.test(s)))best=o;});return best;}
export function capsule(r,l){return new TH.CylinderGeometry(r,r*.85,l,10).translate(0,-l/2,0);}

export function init_view_character_skeleton(){
// VRoid／VRM 的骨頭名稱（J_Bip_*）
{const V={Hips:'C_Hips',Spine:'C_Spine',Neck:'C_Neck',Head:'C_Head',LeftShoulder:'L_Shoulder',RightShoulder:'R_Shoulder',LeftArm:'L_UpperArm',RightArm:'R_UpperArm',LeftForeArm:'L_LowerArm',RightForeArm:'R_LowerArm',
  LeftHand:'L_Hand',RightHand:'R_Hand',LeftHandMiddle1:'L_Middle1',RightHandMiddle1:'R_Middle1',LeftUpLeg:'L_UpperLeg',RightUpLeg:'R_UpperLeg',LeftLeg:'L_LowerLeg',RightLeg:'R_LowerLeg',LeftFoot:'L_Foot',RightFoot:'R_Foot',LeftToeBase:'L_ToeBase',RightToeBase:'R_ToeBase'};
  for(const k in V)ALIAS[k].push('J_Bip_'+V[k]);}
}
