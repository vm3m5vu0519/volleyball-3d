// 觀眾、LED 看板
import { COL, M } from '../data/court.js';
import { S } from '../model/settings.js';
import { WORLD } from '../sim/world.js';
import { FX } from './post.js';
import { TH, scene } from './renderer.js';
export let _cm, _cq, _cs, _cp, _ya;
export let _cT=0;
export function crowdFrame(dt){if(!FX.crowd||!FX.cw.length)return;const on=S.gfx>=1;FX.crowd.visible=FX.heads.visible=on;if(!on)return;_cT+=dt;if(_cT<1/30)return;const t=WORLD.time;_cT=0;
  FX.cheer=Math.max(0,FX.cheer-.011);
  FX.cw.forEach((s,i)=>{const mine=FX.cheerSide===0||Math.sign(s.x)===FX.cheerSide,e=FX.cheer*(mine?1:.35)*(s.fan>.25?1:0);
    const jump=e>0?Math.max(0,Math.sin(t*9+s.ph))*.22*e+.18*Math.min(1,e*3):Math.sin(t*1.3+s.ph)*.015;
    _cp.set(s.x,s.y+jump,s.z);_cq.setFromAxisAngle(_ya,Math.sin(t*2+s.ph)*.15*e);_cm.compose(_cp,_cq,_cs);FX.crowd.setMatrixAt(i,_cm);FX.heads.setMatrixAt(i,_cm);});
  FX.crowd.instanceMatrix.needsUpdate=FX.heads.instanceMatrix.needsUpdate=true;}
export function boardFrame(){if(!FX.board.length||typeof WORLD.score==='undefined')return;const key=WORLD.score.join(':')+WORLD.state;
  FX.board.forEach(b=>{if(b.last===key)return;b.last=key;const g=b.cv.getContext('2d'),w=512,h=256;g.fillStyle='#0d1118';g.fillRect(0,0,w,h);
    g.fillStyle='#ff7a2a';g.font='bold 30px "Noto Sans TC",sans-serif';g.textAlign='center';g.fillText('熱血排球',w/2,40);
    const cols=[COL[0].shirt,COL[1].shirt];
    [0,1].forEach(t=>{g.fillStyle=cols[t];g.fillRect(t?w/2+8:16,64,w/2-24,150);g.fillStyle='#ffffff';g.font='bold 118px "Noto Sans TC",sans-serif';g.fillText(String(WORLD.score[t]),t?w*3/4:w/4,182);});
    if(WORLD.state==='point'){g.fillStyle='#ffe14a';g.font='bold 24px "Noto Sans TC",sans-serif';g.fillText('POINT!',w/2,244);}
    b.tx.needsUpdate=true;});}

export function init_view_crowd(){
_cm=new TH.Matrix4();_cq=new TH.Quaternion();_cs=new TH.Vector3(1,1,1);_cp=new TH.Vector3();
_ya=new TH.Vector3(0,1,0);
// 兩端大螢幕：即時比分
(function boards(){if(true)return;   // 2026-11-24 使用者：不要多餘的背景物件。牆上的比分大螢幕不建立（boardFrame 沒有螢幕就不做事），比分看畫面上方
  const HF=M.half;[-1,1].forEach(s=>{const cv=document.createElement('canvas');cv.width=512;cv.height=256;const tx=new TH.CanvasTexture(cv);
  const m=new TH.Mesh(new TH.PlaneGeometry(6.2,3.0),new TH.MeshBasicMaterial({map:tx,fog:false}));const G_=window.GYM||{L:HF+M.gx};m.position.set(s*(G_.L-.12),6.4,0);m.rotation.y=s>0?-Math.PI/2:Math.PI/2;{const fr=new TH.Mesh(new TH.BoxGeometry(.1,3.3,6.5),new TH.MeshLambertMaterial({color:'#20242c'}));fr.position.set(s*(G_.L-.06),6.4,0);scene.add(fr);}scene.add(m);FX.board.push({cv,tx,last:''});});})();
// 球網：細分網格，被球打到會鼓起再晃回來
(function netMesh(){let net=null;scene.traverse(o=>{if(o.isMesh&&o.userData.isNet)net=o;});
  if(!net)return;const W=net.geometry.parameters.width,g=new TH.PlaneGeometry(W,1,96,12);net.geometry.dispose();net.geometry=g;const P=g.attributes.position,n=P.count;
  FX.net={m:net,P,d:new Float32Array(n),v:new Float32Array(n),u:Float32Array.from({length:n},(_,i)=>P.getX(i)),h:Float32Array.from({length:n},(_,i)=>P.getY(i)),act:0};})();
}
