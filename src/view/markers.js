// 地面標記：落點、陰影、自己腳下的圈、準星
import { TH, ctex, scene } from './renderer.js';
export let ARCA, ARCB, blob, ring, ring2, disc, dropL, meRing, cueM, aimM;

export const flatM=(c,o,top)=>new TH.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:TH.DoubleSide});   // 2026-11-25 使用者：舉球的藍色打點圈會蓋過人物 → 地面標記一律照深度畫（人站在上面時被人擋住），top 只決定先後順序
export const flat=(geo,c,o,top)=>{const m=new TH.Mesh(geo,flatM(c,o,top));m.rotation.x=-Math.PI/2;if(top)m.renderOrder=10;scene.add(m);return m;};
export function arcTex(rings){return ctex(256,256,(c,w,h)=>{c.translate(w/2,h/2);c.strokeStyle='#fff';c.lineCap='round';c.shadowColor='#fff';c.shadowBlur=6;rings.forEach(([r,lw,n,gap])=>{c.lineWidth=lw;for(let i=0;i<n;i++){const a0=i/n*Math.PI*2;c.beginPath();c.arc(0,0,r,a0,a0+(Math.PI*2/n)*(1-gap));c.stroke();}});});}

export function init_view_markers(){
ARCA=arcTex([[110,9,3,.18],[78,6,4,.3]]);ARCB=arcTex([[124,4,6,.45]]);
blob=flat(new TH.CircleGeometry(.2,24),'#000',.45);ring=flat(new TH.PlaneGeometry(1.25,1.25),'#fff',1,true);ring2=flat(new TH.PlaneGeometry(1.25,1.25),'#fff',.8,true);disc=flat(new TH.CircleGeometry(.36,40),'#ff2d55',.15,true);
ring.material.map=ARCA;ring2.material.map=ARCB;
dropL=new TH.Mesh(new TH.CylinderGeometry(.01,.01,1,6).translate(0,.5,0),new TH.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.45,depthWrite:false}));scene.add(dropL);
meRing=flat(new TH.RingGeometry(.42,.52,32),'#ffcf3a',.85);cueM=flat(new TH.RingGeometry(.3,.42,32),'#ffd60a',1,true);aimM=flat(new TH.PlaneGeometry(1.1,1.1),'#c8ff3a',.95,true);aimM.material.map=ARCA;
}
