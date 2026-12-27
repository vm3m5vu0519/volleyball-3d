// 場地和鏡頭：灰底、橘色地板、白線、黑邊。平常是一條往後捲的跑道，自己操控時換成整個排球場（半秒淡入）
import { $ } from '../../core/dom.js';
import { TH, renderer } from '../../view/renderer.js';
import { LB, lbSm } from './state.js';

const lbU=1/408,LBC={l:null,x:null,c:null,off:0,k:0};
export const LB_GREY='#dededd',LB_SUN=[.80,.66,.40],LB_COURT={w:9*408,l:18*408,z:4.5*408};
const lbFlat=(g,w,l,c,x,o,z=0)=>{const m=new TH.Mesh(new TH.PlaneGeometry(w*lbU,l*lbU),new TH.MeshBasicMaterial({color:c,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x*lbU,-.004,z*lbU);m.renderOrder=-40+o;g.add(m);return m;};
export function lbStage(){if(LB.rend||!renderer)return!!LB.rend;
  try{LB.rend=new TH.WebGLRenderer({canvas:$('lbView'),antialias:true,powerPreference:'high-performance'});}catch(e){return false;}
  LB.rend.setPixelRatio(Math.min(devicePixelRatio||1,2));LB.sc=new TH.Scene();LB.sc.background=new TH.Color(LB_GREY);LB.cam=new TH.PerspectiveCamera(26,1,.08,60);
  LB.sc.add(new TH.HemisphereLight('#f6f8ff','#b9b4b0',.8));const d=new TH.DirectionalLight('#fff',.6);d.position.set(...LB_SUN).multiplyScalar(5);LB.sc.add(d);
  const L=LBC.l=new TH.Group(),X=LBC.x=new TH.Group(),C=LBC.c=new TH.Group();LB.sc.add(L,C);
  lbFlat(L,1240,7000,'#f0802e',0,0);for(const s of[1,-1]){lbFlat(L,90,7000,'#2a292e',s*665,1);lbFlat(L,20,7000,'#ffffff',s*560,3);}
  for(let i=-5;i<=5;i++)lbFlat(X,1100,18,'#ffffff',0,2,i*620+250);L.add(X);
  // 9×18 公尺：中線、離中線 3 公尺的攻擊線；每 1.5 公尺一條地板接縫，看得出跑多快
  const{w,l,z}=LB_COURT,B=110,T=22;C.position.z=z*lbU;C.visible=false;
  for(const s of[1,-1]){lbFlat(C,w+2*B,B,'#2a292e',0,4,s*(l+B)/2);lbFlat(C,B,l,'#2a292e',s*(w+B)/2,4);}
  lbFlat(C,w,l,'#f0802e',0,5);for(let i=1;i<12;i++)lbFlat(C,w,7,'#df7224',0,6,l*(i/12-.5));for(let i=1;i<6;i++)lbFlat(C,7,l,'#df7224',w*(i/6-.5),6);
  for(const y of[-l/2+T/2,-l/6,0,l/6,l/2-T/2])lbFlat(C,w,T,'#ffffff',0,7,y);for(const s of[1,-1])lbFlat(C,T,l,'#ffffff',s*(w-T)/2,7);
  lbDrag($('lbView'));return true;}
// v＝往前走多快（公尺／秒）
export function lbFloor(dt,v,court){if(!court){LBC.off=(LBC.off+v*dt)%(620*lbU);LBC.x.position.z=-LBC.off;}
  const to=court?1:0;if(LBC.k!==to){LBC.k=to>LBC.k?Math.min(1,LBC.k+dt/.45):Math.max(0,LBC.k-dt/.45);LBC.c.visible=LBC.k>0;LBC.l.visible=LBC.k<1;for(const m of LBC.c.children)m.material.opacity=LBC.k;}}

// ---- 鏡頭：拖曳轉、滾輪或雙指縮放。人的位置和大小照「沒被按鈕蓋住的範圍」算，所以手機、開抽屜時人都在空的地方
export const LBV={yaw:.223,pitch:.1,z:1,x:0,y:.86,zz:0,ox:0,oy:0,d:5,wide:0,turn:0,hx:0,hy:1.5,hz:0,nk:0,home:0};
export function lbCamHome(){Object.assign(LBV,{yaw:.223,pitch:.1,z:1,home:0});}
export const lbKeyTurn=v=>{LBV.turn=v;};
function lbDrag(c){const P=new Map();let gap=0;const two=()=>{const[a,b]=[...P.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  c.addEventListener('pointerdown',e=>{P.set(e.pointerId,{x:e.clientX,y:e.clientY});c.setPointerCapture(e.pointerId);c.classList.add('grab');LBV.home=0;if(P.size===2)gap=two();});
  c.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;
    if(P.size===2){const g=two();lbZoom(gap/Math.max(20,g));gap=g;return;}
    LBV.yaw-=dx*.0075;LBV.pitch=Math.min(1.1,Math.max(-.02,LBV.pitch+dy*.006));});
  const up=e=>{P.delete(e.pointerId);if(!P.size)c.classList.remove('grab');if(P.size===2)gap=two();};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
  c.addEventListener('wheel',e=>{e.preventDefault();lbZoom(Math.exp(Math.max(-120,Math.min(120,e.deltaY))*.0011));},{passive:false});}
const lbZoom=k=>{LBV.z=Math.min(2.4,Math.max(.3,LBV.z*k));};
// box：{l,r,b} 左、右、下面被面板蓋住幾個畫素；at：人在哪裡；wide：0～1 往後退
export function lbCamera(dt,box,at,head,wide,knock){const c=$('lbView'),W=c.clientWidth,H=c.clientHeight;if(!W||!H)return false;
  if(LB.rend._w!==W||LB.rend._h!==H){LB.rend._w=W;LB.rend._h=H;LB.rend.setSize(W,H,false);LB.cam.aspect=W/H;}
  const first=!LBV.on;LBV.on=1;const go=(k,to,s)=>{LBV[k]=first?to:LBV[k]+(to-LBV[k])*(1-Math.exp(-dt*s));};
  const top=H>560?64:10,free=Math.max(120,H-box.b-top),aw=Math.max(150,W-box.l-box.r),ppm=Math.min(free/1.98,aw/1.15);
  go('wide',LB.near?0:wide,3.6);go('nk',LB.near?1:0,9);const T=Math.tan(13*Math.PI/180)*2,k=lbSm(0,1,LBV.nk),nd=Math.max(.62/T,.62*H/free/T);
  go('ox',(box.r-box.l)/2,8);go('oy',(H/2-(top+free/2)),8);go('d',H/ppm/T,8);
  LBV.yaw+=LBV.turn*dt*1.9;if(LBV.home){const e=.223-LBV.yaw;LBV.yaw+=e*(1-Math.exp(-dt*4));if(Math.abs(e)<.01)LBV.home=0;}go('x',at[0],7);go('zz',at[2],7);go('y',at[1],7);if(head){const f=first||LBV.nk<.02?99:9;go('hx',head.x,f);go('hy',head.y,f);go('hz',head.z,f);}
  const d=(LBV.d*(1+(H>480?.27:.24)*LBV.wide)*(1-k)+nd*k)*LBV.z,ty=LBV.y+.25*LBV.wide,cp=Math.cos(LBV.pitch),x=LBV.x+(LBV.hx-LBV.x)*k,y=ty+(LBV.hy-ty)*k,z=LBV.zz+(LBV.hz-LBV.zz)*k,C=LB.cam;
  C.position.set(x+Math.sin(LBV.yaw)*cp*d+knock*.5,Math.max(.05,y+Math.sin(LBV.pitch)*d)+knock,z+Math.cos(LBV.yaw)*cp*d);C.lookAt(x+knock*.5,y+knock,z);
  C.setViewOffset(W,H,LBV.ox,LBV.oy,W,H);C.updateProjectionMatrix();C.updateMatrixWorld();return true;}
