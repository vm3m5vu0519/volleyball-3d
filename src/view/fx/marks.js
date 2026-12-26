// 落地痕跡
import { COL, M } from '../../data/court.js';
import { S } from '../../model/settings.js';
import { winPts } from '../../sim/modes/match.js';
import { gameOver } from '../../sim/rules/rally.js';
import { WORLD, sd } from '../../sim/world.js';
import { FX } from '../post.js';
import { TH, cam, scene } from '../renderer.js';
import { FX2 } from './particles.js';
export let markG;
// 得分：得分那半邊的地板亮起隊伍顏色，從網子往底線掃過去；結束整場的那一球多撒彩帶
// 半場亮起＝沿著場地線內側一圈隊伍顏色的粗框（中間不塗：整片藍色疊在橘地板上會變髒灰）
function halfGeo(){const a=M.half/2,b=M.wid,w=.2,s=new TH.Shape(),h=new TH.Path();s.moveTo(-a+.06,-b+.06);s.lineTo(a-.06,-b+.06);s.lineTo(a-.06,b-.06);s.lineTo(-a+.06,b-.06);s.closePath();h.moveTo(-a+w,-b+w);h.lineTo(-a+w,b-w);h.lineTo(a-w,b-w);h.lineTo(a-w,-b+w);h.closePath();s.holes.push(h);return new TH.ShapeGeometry(s).rotateX(-Math.PI/2);}
let halfM,conf,confT=0,mkSeed=777;const CN=220,CP=[],mkR=()=>{mkSeed=(mkSeed*1664525+1013904223)>>>0;return mkSeed/4294967296;};let halfT=0,halfS=1,mkD;
function confGo(col,sx){confT=5;const c=new TH.Color(),L=[col,'#ffffff','#ffd23f',col];for(let i=0;i<CN;i++){CP[i]={x:sx*(1+mkR()*8),y:2.4+mkR()*8,z:(mkR()-.5)*11,v:1.5+mkR()*1.4,a:mkR()*7,w:3+mkR()*5};conf.setColorAt(i,c.set(L[i%4]));}conf.instanceColor.needsUpdate=true;}
function pointFrame(dt){
  if(halfT>0){halfT=Math.max(0,halfT-dt);const k=1-halfT/1.3,e=1-Math.pow(1-Math.min(1,k/.35),3);halfM.visible=halfT>0;halfM.scale.x=Math.max(.01,e);halfM.position.x=halfS*M.half*e/2;halfM.material.opacity=.9*(k<.35?1:1-(k-.35)/.65);}
  if(confT>0){confT-=dt;conf.visible=confT>0;for(let i=0;i<CN;i++){const q=CP[i];q.y-=q.v*dt;q.a+=q.w*dt;mkD.position.set(q.x+Math.sin(q.a*.6)*.25,Math.max(.03,q.y),q.z);if(q.y>.03)mkD.rotation.set(q.a,q.a*.7,0);else mkD.rotation.set(Math.PI/2,0,i);mkD.scale.setScalar(Math.abs(q.x-cam.position.x)+Math.abs(q.y-cam.position.y)+Math.abs(q.z-cam.position.z)<3.2?0:Math.min(1,confT));   /* 貼在鏡頭前的不畫，不然會變一大片紙 */
    mkD.updateMatrix();conf.setMatrixAt(i,mkD.matrix);}conf.instanceMatrix.needsUpdate=true;}}
// 賽點：畫面四邊淡淡染上領先那一隊的顏色（後製的暗角換顏色，不多花時間、不蓋球場）
export function matchPointTeam(){const st=WORLD.state,a=WORLD.score;if(st!=='play'&&st!=='serve'||!a)return-1;const w=winPts();for(const t of[0,1])if(a[t]>=w-1&&a[t]>a[1-t])return t;return-1;}
const EDGE={k:0,c:null};
function edgeFrame(dt){if(!FX.grade)return;const t=matchPointTeam();if(!EDGE.c)EDGE.c=new TH.Color();if(t>=0)EDGE.c.set(COL[t].shirt);EDGE.k+=((t>=0?1:0)-EDGE.k)*Math.min(1,dt*2.5);const U=FX.grade.uniforms;U.edge.value=EDGE.k;U.edgeC.value.copy(EDGE.c);}

export function landMark(x,z,v){const m=new TH.Mesh(markG,new TH.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.0,depthWrite:false}));m.position.set(x,.015,z);m.scale.setScalar(.8+Math.min(1.2,v*.08));scene.add(m);FX.marks.push({m,t:0,a:Math.min(.55,.15+v*.034)});if(FX.marks.length>4){const o=FX.marks.shift();scene.remove(o.m);o.m.material.dispose();}}
// 這一格剛得分？從狀態和比分的變化看出來（連線的成員端不會執行 HOOKS.point，只收到快照）
const PW={st:'',a:0,b:0};
function pointWatch(){const a=WORLD.score;if(!a)return;const st=WORLD.state;if(st==='point'&&PW.st!=='point'){const w=a[0]>PW.a?0:a[1]>PW.b?1:-1;if(w>=0)pointShow(w);}PW.st=st;PW.a=a[0];PW.b=a[1];}
function pointShow(w){const big=gameOver(),L=WORLD.lastLand;FX2.sweepBig=big;FX2.sweep=big?.9:.55;FX2.sweepCol=COL[w].shirt;{halfT=1.3;halfS=sd(w);halfM.material.color.set(COL[w].shirt);if(big)confGo(COL[w].shirt,sd(w));}if(L)landMark(L.x,L.z,8);}
export function marksFrame(dt){pointWatch();pointFrame(dt);edgeFrame(dt);for(let i=FX.marks.length-1;i>=0;i--){const k=FX.marks[i];k.t+=dt;const f=k.t<.08?k.t/.08:Math.max(0,1-(k.t-.08)/3);k.m.material.opacity=k.a*f;k.m.scale.multiplyScalar(1+dt*.25);
  if(f<=0&&k.t>.1){scene.remove(k.m);k.m.material.dispose();FX.marks.splice(i,1);}}}

export function init_view_fx_marks(){
// 落地痕跡：球落地處留下一圈淡淡的擦痕，不到 1 秒淡掉，最多留 2 個
markG=new TH.RingGeometry(.12,.3,24);markG.rotateX(-Math.PI/2);
halfM=new TH.Mesh(halfGeo(),new TH.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));halfM.position.y=.009;halfM.visible=false;scene.add(halfM);
mkD=new TH.Object3D();conf=new TH.InstancedMesh(new TH.PlaneGeometry(.055,.1),new TH.MeshBasicMaterial({side:TH.DoubleSide}),CN);conf.frustumCulled=false;conf.visible=false;for(let i=0;i<CN;i++)conf.setColorAt(i,new TH.Color('#fff'));scene.add(conf);

}
