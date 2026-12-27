// 會動的立繪（2026-12-26，暫時版）：近看的畫面都用立繪，3D 只負責比賽。
//   一張立繪＋一張小的動作圖（tools/chara/live-map.py：哪裡是頭髮、哪裡是頭）＋表情圖（眨眼、張嘴），畫的時候把圖推一點點：
//   呼吸（胸口以上微微起伏）、頭慢慢偏、朝滑鼠轉一點、髮尾慢半拍地擺、2～6 秒眨一次眼。幅度都很小，腳不動。
//   所有畫面共用一塊看不見的畫布來算，再貼到各自的 <canvas>；看不到的不算。
//   圖不能拿來算的時候（直接開網頁檔、瀏覽器不支援）就貼一張不動的立繪，不會空白。
//   系統設成「減少動態」時整個人一起變小幅、變慢（不是只關一部分，免得只剩臉在動）；遊戲設定關掉介面動畫就完全不動。
import { artById } from '../data/lobbyArt.js';

const LVA={gl:null,cv:null,pg:null,u:{},tex:new Map(),els:new Set(),run:false,bad:false,mx:0,my:0,wired:false,max:9};
const lvaMapUrl=a=>a.url.replace(/([^/]+)\.webp$/,'live/$1.png');
const LVA_VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const LVA_FS=`precision highp float;varying vec2 v;uniform sampler2D A,M,E;uniform float ar,t,br,ang,lag,k,bl,mo,hasE,rows;uniform vec2 hd,nk;uniform vec4 bx;
void main(){vec2 m=texture2D(M,v).rg;vec2 p=v*vec2(ar,1.),d=vec2(0.);float y=v.y;
  float up=1.-smoothstep(nk.y+.02,.5,y);                                     // 胸口以上
  d.y-=br*.0036*up*k;d.x+=br*.03*(p.x-nk.x)*exp(-pow((y-nk.y-.09)/.06,2.))*.35*k;   // 呼吸：往上一點、胸口寬一點
  d.x+=sin(t*.55)*.0034*(1.-y)*k;                                            // 重心慢慢換，腳不動
  vec2 q=p-nk;d+=m.g*(vec2(-q.y,q.x)*ang+hd)*k;                              // 頭：以脖子為中心偏一點
  float e=smoothstep(0.,.025,p.x)*smoothstep(0.,.025,ar-p.x);                // 圖的邊緣不推，免得被切掉
  float w=m.r*e*k,ph=y*8.5;
  d.x+=w*(.0125*sin(t*1.15-ph)+.0055*sin(t*2.35-ph*1.8+p.x*13.)+lag);d.y+=w*.0045*sin(t*1.7-ph*1.3+p.x*9.);
  vec2 s=(p-d)/vec2(ar,1.);vec4 c=texture2D(A,s);
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)c=vec4(0.);
  if(hasE>.5){vec2 f=(s-bx.xy)/bx.zw;if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){vec2 g=smoothstep(vec2(0.),vec2(.06),f)*smoothstep(vec2(0.),vec2(.06),1.-f);float in1=g.x*g.y;
    vec2 a=clamp(f,.004,.996);if(mo>.001)c=mix(c,texture2D(E,vec2((a.x+2.)/3.,a.y/rows)),mo*in1);if(bl>.001)c=mix(c,texture2D(E,vec2((a.x+1.)/3.,a.y/rows)),bl*in1);}}
  gl_FragColor=c;}`;
function lvaInit(){if(LVA.gl||LVA.bad)return;try{const cv=document.createElement('canvas'),gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'});if(!gl)throw 0;
    const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,LVA_VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,LVA_FS));gl.bindAttribLocation(pg,0,'p');gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw 0;gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    for(const n of ['A','M','E','ar','t','br','ang','lag','k','bl','mo','hasE','rows','hd','nk','bx'])LVA.u[n]=gl.getUniformLocation(pg,n);gl.uniform1i(LVA.u.A,0);gl.uniform1i(LVA.u.M,1);gl.uniform1i(LVA.u.E,2);gl.disable(gl.BLEND);
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();LVA.gl=null;LVA.tex.clear();});LVA.cv=cv;LVA.gl=gl;}catch(e){LVA.bad=true;}}
// 圖先在背景解開再交給顯示卡：直接拿 <img> 上傳會在那一格現場解壓縮，畫面卡住一百多毫秒（得分立繪滑進來時的抖動）
const lvaBmp=(i,pm)=>i&&typeof createImageBitmap==='function'?createImageBitmap(i,{premultiplyAlpha:pm?'premultiply':'none',colorSpaceConversion:'none'}).catch(()=>i):Promise.resolve(i);
const lvaGap=()=>new Promise(r=>setTimeout(r,60));
const lvaImg=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth?i:null);i.onerror=()=>r(null);i.src=u;});
function lvaTex(im,mip,pm){const gl=LVA.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!pm);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip)gl.generateMipmap(gl.TEXTURE_2D);return t;}
// 一位角色的圖：載好之後放在顯示卡裡，最多留幾位，太久沒用的先丟
function lvaGet(a){let T=LVA.tex.get(a.id);if(T){T.use=performance.now();return T;}
  T={st:0,use:performance.now()};LVA.tex.set(a.id,T);
  Promise.all([lvaImg(a.url),lvaImg(lvaMapUrl(a)),a.expr?lvaImg(a.expr.url):null]).then(async([A,M,E])=>{T.im=A;if(!A){T.st=-1;return;}if(!M||!LVA.gl){T.st=2;return;}
    try{const [bA,bM,bE]=await Promise.all([lvaBmp(A,true),lvaBmp(M,false),lvaBmp(E,true)]);if(!LVA.gl||LVA.tex.get(a.id)!==T){T.st=2;return;}
      T.A=lvaTex(bA,true,true);await lvaGap();T.M=lvaTex(bM,false,false);T.E=bE?lvaTex(bE,true,true):null;for(const b of [bA,bM,bE])if(b&&b.close)b.close();T.st=1;}catch(e){T.st=2;}});   // 2＝只能貼不動的圖
  if(LVA.tex.size>LVA.max){const old=[...LVA.tex].filter(([,t])=>t.st&&t!==T).sort((x,y)=>x[1].use-y[1].use)[0];if(old&&performance.now()-old[1].use>1500){const gl=LVA.gl;for(const k of ['A','M','E'])if(gl&&old[1][k])gl.deleteTexture(old[1][k]);LVA.tex.delete(old[0]);}}
  return T;}
// 先把圖準備好，等一下出現時才不會卡（比賽開始時準備自己這隊的，ui/pointArt.js）
export function liveWarm(a){if(!a)return;lvaInit();if(!LVA.tex.has(a.id))lvaGet(a);}
const lvaCalm=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
function lvaPaint(L,now){const {el,a}=L,h=el.clientHeight;if(!h)return;const T=lvaGet(a);if(!T.st||T.st<0)return;
  const H=Math.max(2,Math.min(a.h,Math.round(h*Math.min(devicePixelRatio||1,2)))),W=Math.max(2,Math.round(H*a.w/a.h)),off=document.body.dataset.anim==='0';
  if(T.st===2||off){if(L.flat===H&&L.fa===a.id)return;el.width=W;el.height=H;const g=el.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(T.im,0,0,W,H);L.flat=H;L.fa=a.id;return;}
  L.flat=0;const gl=LVA.gl;if(!gl)return;if(el.width!==W||el.height!==H){el.width=W;el.height=H;}
  if(LVA.cv.width<W||LVA.cv.height<H){LVA.cv.width=Math.max(LVA.cv.width,W);LVA.cv.height=Math.max(LVA.cv.height,H);}
  const dt=Math.min(.05,(now-(L.last||now))/1000);L.last=now;const calm=lvaCalm(),sp=calm?.7:1;L.t+=dt*sp;const t=L.t;
  // 頭跟著滑鼠轉一點（彈簧），頭髮慢半拍跟上
  const r=el.getBoundingClientRect(),tx=calm?0:Math.max(-1,Math.min(1,(LVA.mx-(r.left+r.width*a.face[0]))/innerWidth*1.6)),ty=calm?0:Math.max(-1,Math.min(1,(LVA.my-(r.top+r.height*a.face[1]))/innerHeight*1.4));
  L.hx+=((LVA.mx||LVA.my?tx:0)-L.hx)*Math.min(1,dt*2.6);L.hy+=((LVA.mx||LVA.my?ty:0)-L.hy)*Math.min(1,dt*2.6);const px=L.hx*.0045+Math.sin(t*.55)*.002;
  L.lv+=((px-L.lx)*38-L.lv*5)*dt;L.lx+=L.lv*dt;   // 髮尾的位置：追著頭跑的彈簧
  if(now>L.bk+190)L.bk=now+2000+Math.random()*4000;const bt=now-L.bk,bl=bt<0?0:bt<45?bt/45:bt<115?1:Math.max(0,1-(bt-115)/70);
  const mo=now<L.say&&a.expr?.5+.5*Math.sin(now/62):0,u=LVA.u,x=a.expr,chin=x?x.box[1]+x.box[3]:a.face[1]+.05;
  gl.viewport(0,0,W,H);for(const [i,k] of [[0,'A'],[1,'M'],[2,'E']]){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,T[k]||T.M);}
  gl.uniform1f(u.ar,a.w/a.h);gl.uniform1f(u.t,t);gl.uniform1f(u.br,Math.sin(t*1.5)+.25*Math.sin(t*3));gl.uniform1f(u.ang,.011*Math.sin(t*.55+.6)+L.hx*.016);gl.uniform1f(u.lag,(L.lx-px)*2.2);gl.uniform1f(u.k,calm?.6:1);
  gl.uniform1f(u.bl,bl);gl.uniform1f(u.mo,bl>0?0:mo);gl.uniform1f(u.hasE,T.E?1:0);gl.uniform1f(u.rows,x?x.list.length:1);gl.uniform2f(u.hd,px,L.hy*.0025);gl.uniform2f(u.nk,a.face[0]*a.w/a.h,chin+.012);if(x)gl.uniform4f(u.bx,...x.box);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
  const g=el.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(LVA.cv,0,LVA.cv.height-H,W,H,0,0,W,H);}
function lvaTick(now){let see=0;for(const L of LVA.els){if(!L.el.isConnected){if(now-L.born>4000)LVA.els.delete(L);continue;}if(document.hidden||!L.el.getClientRects().length)continue;see++;lvaPaint(L,now);}
  if(!LVA.els.size){LVA.run=false;return;}if(see)requestAnimationFrame(lvaTick);else setTimeout(()=>requestAnimationFrame(lvaTick),150);}
// 做一個會動的立繪。a＝data/lobbyArt.js 的一筆；回傳 <canvas>，大小交給 CSS（給高度，寬度自動照比例）
export function liveArt(a,cls=''){lvaInit();const el=document.createElement('canvas');el.className='lva'+(cls?' '+cls:'');el.width=Math.round(a.w/4);el.height=Math.round(a.h/4);el.dataset.id=a.id;el.setAttribute('role','img');el.setAttribute('aria-label',a.name+'的立繪');
  const now=performance.now(),L={el,a,t:Math.random()*20,hx:0,hy:0,lx:0,lv:0,bk:now+1200+Math.random()*2500,say:0,born:now,flat:0};el._lva=L;LVA.els.add(L);
  if(!LVA.wired){LVA.wired=true;addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){LVA.mx=e.clientX;LVA.my=e.clientY;}},{passive:true});}
  if(!LVA.run){LVA.run=true;requestAnimationFrame(lvaTick);}return el;}
// 換成另一位（同一個元素，不用重建）
export function liveSet(el,a){if(el&&el._lva&&el._lva.a!==a){el._lva.a=a;el._lva.flat=0;el.dataset.id=a.id;el.setAttribute('aria-label',a.name+'的立繪');}}
// 把一段剛寫進去的 HTML 裡 <i data-live="代號"> 換成會動的立繪（保留 class、style）
export function liveFill(root){if(!root)return;root.querySelectorAll('[data-live]').forEach(o=>{const a=artById(o.dataset.live);if(!a){o.remove();return;}const c=liveArt(a,o.className);if(o.getAttribute('style'))c.setAttribute('style',o.getAttribute('style'));o.replaceWith(c);});}
// 嘴巴動一下（說話）
export function liveSay(el,ms=1200){if(el&&el._lva)el._lva.say=performance.now()+ms;}
