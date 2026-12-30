// 臉部表情：眨眼、專注、用力、開心、難過。只有新規格的角色有（模型檔的 VB_cel.faces，由 tools/chara/three/export_vrm.mjs 存進去）
//   每種表情＝臉部骨頭的位移＋一張臉的貼圖。骨頭平滑過渡，貼圖在過半時換。只影響畫面，不碰模擬（連亂數都用自己的）
import { TH } from '../renderer.js';
import { WORLD } from '../../sim/world.js';
import { clamp } from '../../core/math.js';

// 模型建立時呼叫：N 是「模型檔的節點編號 → 這個角色的骨頭」
// 表情存在變形目標裡的模型（import_glb.mjs 轉的）：每個表情一個目標，按比例混
const faceMorphs=m=>{const L=[];m.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary&&o.morphTargetInfluences&&'shut'in o.morphTargetDictionary)L.push(o);});return L;};
export function faceSetup(R,m,src,N){const F=src&&src.cel&&src.cel.faces;R.faceX=null;if(!F)return;const bones=F.bones.map(i=>N[i]);if(bones.some(b=>!b))return;
  R.faceX={m,mo:faceMorphs(m),base:src.cel.face,cur:'',mats:null,set:F.set,w:{},b:bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()})),seed:1+(Object.keys(N).length*7919)%9973,t:0,next:1.5,bl:-1};}
const faceRnd=F=>(F.seed=(F.seed*16807)%2147483647)/2147483647;
let Q=null,V=null,D4=null;
function faceWant(p,R,s){const W=WORLD,i=W.players?W.players.indexOf(p):0;
  if(W.state==='point'&&W.stT>.12+(i%4)*.09)return p.team===W.serveTeam?(i%2?'joy':'laugh'):'sad';
  if(p.dive>0||p.stun>0)return'effort';
  if(s.pose==='spike'||s.pose==='block'||s.pose==='serve')return'effort';
  if(s.air&&(s.hitter||s.blk>0))return R.spd?'effort':'focus';
  if(s.hitter||p.charging||s.pose==='bump'||s.pose==='dig'||s.pose==='set')return'focus';
  return'';}
export function faceDrive(p,R,dt,s){const F=R.faceX;if(!F||!(dt>0))return;if(!Q){Q=new TH.Quaternion();D4=new TH.Quaternion();V=new TH.Vector3();}F.t+=dt;if(!F.id){F.id=1;F.seed+=131*(1+(WORLD.players?WORLD.players.indexOf(p):0));}
  let k=F.force!==undefined?F.force:faceWant(p,R,s);/* force：「模型與動作」頁直接指定表情 */if(k&&!F.set[k])k='';
  // 眨眼：每 2～5.5 秒一次，偶爾連眨兩下；用力和大笑時不眨
  if(F.bl<0&&F.t>F.next&&(k===''||k==='focus'||k==='sad')){F.bl=0;}
  let ey='';if(F.bl>=0){F.bl+=dt;ey=F.bl<.035?'half':F.bl<.1?'shut':F.bl<.15?'half':'';if(F.bl>=.15){F.bl=-1;F.next=F.t+(faceRnd(F)<.16?.12:2+3.5*faceRnd(F));}}
  const want=ey&&F.set[ey]?ey:k;let sum=0,top='',tw=.5;
  for(const n in F.set){const on=n===want?1:0,w0=F.w[n]||0,sp=n==='half'||n==='shut'||ey?55:on?20:9;F.w[n]=Math.abs(on-w0)<.004?on:w0+(on-w0)*(1-Math.exp(-dt*sp));sum+=F.w[n];if(F.w[n]>tw){tw=F.w[n];top=n;}}
  const nk=sum>1?1/sum:1;if(F.mo.length){for(const o of F.mo)for(const n in F.w)if(n in o.morphTargetDictionary)o.morphTargetInfluences[o.morphTargetDictionary[n]]=F.w[n]*nk;return;}
  F.b.forEach((o,i)=>{V.copy(o.p);Q.copy(o.q);for(const n in F.w){const w=F.w[n]*nk;if(w<.004)continue;const d=F.set[n].b[i];V.x+=d[0]*w;V.y+=d[1]*w;V.z+=d[2]*w;D4.set(d[3],d[4],d[5],d[6]);Q.slerp(D4,clamp(w,0,1));}o.b.position.copy(V);o.b.quaternion.copy(Q);});
  if(top!==F.cur){F.cur=top;const t=top?F.set[top].t:F.base,all=F.all||(F.all=new Set([F.base,...Object.values(F.set).map(x=>x.t)]));if(!F.mats){F.mats=[];F.m.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m&&m.uniforms&&m.uniforms.face&&all.has(m.uniforms.face.value))F.mats.push(m);});}for(const m of F.mats)m.uniforms.face.value=t;}}
