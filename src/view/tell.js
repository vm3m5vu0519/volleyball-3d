// 發球預告指示
import { TH, ctex, scene } from './renderer.js';
export let tellTex, tellM, tellD;

export function init_view_tell(){
// 對方扣球的預判提示：攻手在空中時，地上出現一道很淡的光帶指向他要打的方向
tellTex=ctex(64,256,(c,w,h)=>{const g=c.createLinearGradient(0,h,0,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.55,'rgba(255,255,255,.55)');g.addColorStop(.82,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  const e=c.createLinearGradient(0,0,w,0);e.addColorStop(0,'rgba(0,0,0,1)');e.addColorStop(.3,'rgba(0,0,0,0)');e.addColorStop(.7,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,1)');c.globalCompositeOperation='destination-out';c.fillStyle=e;c.fillRect(0,0,w,h);});
tellM=new TH.Mesh(new TH.PlaneGeometry(1,1),new TH.MeshBasicMaterial({map:tellTex,transparent:true,opacity:.2,depthWrite:false,side:TH.DoubleSide}));tellM.rotation.order='YXZ';tellM.renderOrder=2;scene.add(tellM);
tellD=new TH.Mesh(new TH.RingGeometry(.9,1,40),new TH.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.12,depthWrite:false}));tellD.rotation.x=-Math.PI/2;tellD.renderOrder=2;scene.add(tellD);
}
