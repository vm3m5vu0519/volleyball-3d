// 球的模型、光暈、旋轉
import { rnd } from '../core/math.js';
import { BR } from '../data/court.js';
import { BALLV } from './size.js';
import { WORLD } from '../sim/world.js';
import { OUTM, TH, ctex, scene } from './renderer.js';
export let bTex, ballM, ballMesh, glow, _sq, _sa, ballOut;
// 特效出現時球畫在特效上面（特效不看深度，會蓋住球）；球在網子另一邊時先畫球、再畫網子，前後才不會看錯
//   回傳 front，render.js 用它決定特效那一層要在球之前的哪一段畫：不管球在哪一邊，特效都在球下面
export function ballOrder(cx){const front=ballMesh.position.x*cx>0||Math.abs(ballMesh.position.x)<.15;ballMesh.renderOrder=front?6.1:.6;ballMesh.children[0].renderOrder=front?6:.5;return front;}
// 自己拿著球準備發球時，球在胸前被自己的背擋住 → 不看深度、畫在最上面，稍微透明（看得出是在身體前面）
export function ballSeeThrough(on){if(ballM.depthTest===!on)return;ballM.depthTest=ballOut.depthTest=!on;ballM.opacity=on?.62:1;ballOut.opacity=on?.75:1;}

// 球、影子、落點、拖影、粒子
// 球：經典 18 片排球（6 個面、每面 3 條皮片，相鄰面的皮片方向互相垂直），皮片之間有縫線凹槽
export const BALLC=[['#f6f4ee','#1f4fb8','#f6f4ee'],['#f6f4ee','#f2b81c','#f6f4ee'],['#f6f4ee','#f6f4ee','#f6f4ee']];
export function ballGeo(r,n){const P=[],U=[],N=[],I=[];const F=[[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]];
  const order=[0,1,2,3,4,5];   // 面對應的貼圖格：Z 面直條、X 面和 Y 面橫條，相鄰面的皮片互相垂直
  F.forEach(([nn,uu,vv],fi)=>{const cell=order[fi],ox=(cell%3)/3,oy=Math.floor(cell/3)/2,base=P.length/3;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const a=i/n*2-1,b=j/n*2-1,x=nn[0]+uu[0]*a+vv[0]*b,y=nn[1]+uu[1]*a+vv[1]*b,z=nn[2]+uu[2]*a+vv[2]*b,
      // 方塊投影到球面（點分布比較均勻）
      x2=x*x,y2=y*y,z2=z*z,sx=x*Math.sqrt(1-y2/2-z2/2+y2*z2/3),sy=y*Math.sqrt(1-z2/2-x2/2+z2*x2/3),sz=z*Math.sqrt(1-x2/2-y2/2+x2*y2/3);
      P.push(sx*r,sy*r,sz*r);N.push(sx,sy,sz);U.push(ox+(i/n)/3*.998+.001/3,1-(oy+(j/n)/2*.998+.001/2));}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=base+j*(n+1)+i;I.push(q,q+1,q+n+1,q+1,q+n+2,q+n+1);}});
  const g=new TH.BufferGeometry();g.setAttribute('position',new TH.Float32BufferAttribute(P,3));g.setAttribute('normal',new TH.Float32BufferAttribute(N,3));g.setAttribute('uv',new TH.Float32BufferAttribute(U,2));g.setIndex(I);
  // 繞法統一朝外
  const a0=new TH.Vector3().fromArray(P,0);return g;}
// 畫面用的球旋轉：被打到時依球路給旋轉（扣球強烈上旋、飄球幾乎不轉），落地後變成滾動
export let _spinSer=-1;
export function ballSpinFx(mesh,dt){const b=WORLD.ball;if(!b)return;
  if(b.serial!==_spinSer&&WORLD.state==='play'){_spinSer=b.serial;const v=Math.hypot(b.vx,b.vz)||1,r=b.float>0?.6:b.atk?30:b.tip?3:9;b.wx=b.vz/v*r;b.wz=-b.vx/v*r;b.wy=(rnd()-.5)*2;}
  if(b.held)return;const w=Math.hypot(b.wx||0,b.wy||0,b.wz||0);if(w<1e-3)return;_sa.set(b.wx/w,b.wy/w,b.wz/w);_sq.setFromAxisAngle(_sa,w*dt);mesh.quaternion.premultiply(_sq);}


export function init_view_ball(){
bTex=ctex(1536,1024,(c,w,h)=>{const fw=w/3,fh=h/2;
  for(let f=0;f<6;f++){const ox=(f%3)*fw,oy=Math.floor(f/3)*fh,cols=BALLC[Math.floor(f/2)],vert=Math.floor(f/2)===0;
    for(let k=0;k<3;k++){c.fillStyle=cols[k];if(vert)c.fillRect(ox+k*fw/3,oy,fw/3+1,fh);else c.fillRect(ox,oy+k*fh/3,fw,fh/3+1);}
    // 皮革細紋
    for(let i=0;i<900;i++){c.fillStyle=`rgba(0,0,0,${Math.random()*.035})`;c.fillRect(ox+Math.random()*fw,oy+Math.random()*fh,2,2);}
    // 縫線：深色細線＋兩側淡陰影
    c.lineCap='butt';const seam=(x1,y1,x2,y2)=>{c.strokeStyle='rgba(40,40,50,.18)';c.lineWidth=12;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.strokeStyle='rgba(30,30,40,.75)';c.lineWidth=3.5;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
    for(let k=1;k<3;k++){if(vert)seam(ox+k*fw/3,oy,ox+k*fw/3,oy+fh);else seam(ox,oy+k*fh/3,ox+fw,oy+k*fh/3);}
    seam(ox,oy,ox+fw,oy);seam(ox,oy+fh,ox+fw,oy+fh);seam(ox,oy,ox,oy+fh);seam(ox+fw,oy,ox+fw,oy+fh);}});
bTex.anisotropy=8;
ballM=new TH.MeshPhongMaterial({map:bTex,shininess:28,specular:new TH.Color('#3a3a3a'),emissive:new TH.Color('#000'),transparent:true});
ballMesh=new TH.Mesh(ballGeo(BR*1.15,10),ballM);ballMesh.castShadow=false;   /* 2026-12-04 使用者：「球的陰影有兩個」→ 球正下方本來就有一個圓影（markers.js 的 blob，判斷落點用），中、高畫質時又多一個照燈光方向斜出去的真影子。只留正下方那個 */scene.add(ballMesh);{const o=new TH.Mesh(ballMesh.geometry,ballOut=Object.assign(OUTM.clone(),{transparent:true}));o.scale.setScalar(1.08);ballMesh.add(o);}
glow=new TH.Mesh(new TH.SphereGeometry(BR*2.4,16,12),new TH.MeshBasicMaterial({color:'#ff8a2a',transparent:true,opacity:.35,blending:TH.AdditiveBlending,depthWrite:false}));scene.add(glow);
}

export function init_view_ball_2(){_sq=new THREE.Quaternion();_sa=new THREE.Vector3();
}

export function init_view_ball_3(){
ballMesh.scale.setScalar(BALLV);
}
