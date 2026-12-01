// 後製：光暈、調色
import { rnd } from '../core/math.js';
import { M } from '../data/court.js';
import { S } from '../model/settings.js';
import { HOOKS } from '../sim/hooks.js';
import { boardFrame, crowdFrame } from './crowd.js';
import { marksFrame } from './fx/marks.js';
import { netFrame } from './netMesh.js';
import { TH, cam, renderer, scene } from './renderer.js';

export const FX={crowd:null,heads:null,cw:[],cheer:0,cheerSide:0,net:null,marks:[],comp:null,bloom:null,grade:null,board:[]};
// 後製：Unreal 光暈（只讓亮的東西發光：球的光圈、天空、白色看台反光）＋ 調色（對比、飽和、暖色、暗角）
export const GradeShader={uniforms:{tDiffuse:{value:null},amt:{value:1},imp:{value:0},ca:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float amt;uniform float imp;uniform float ca;varying vec2 vUv;
  void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 col=c.rgb;
    vec2 cd=(vUv-.5)*ca*.018;col.r=texture2D(tDiffuse,vUv+cd).r;col.b=texture2D(tDiffuse,vUv-cd).b;   // 衝擊色差
    float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.0+.05*amt);          // 飽和
    col=(col-.5)*(1.0+.08*amt)+.5;                                                 // 對比
    col*=mix(vec3(1.),vec3(1.03,1.0,.97),amt);                                     // 微暖
    vec2 d=vUv-.5;float v=smoothstep(.85,.25,length(d*vec2(1.25,1.)));col*=mix(1.,.72+.28*v,amt); // 暗角
    col+=imp*.22*(1.-col);                                                          // 衝擊閃光
    gl_FragColor=vec4(clamp(col,0.,1.),c.a);}`};
export function fxSetup(){if(FX.comp!==null||!renderer||!TH.EffectComposer||!TH.UnrealBloomPass)return;try{
  const sz=renderer.getDrawingBufferSize(new TH.Vector2()),rt=renderer.capabilities.isWebGL2&&TH.WebGLMultisampleRenderTarget?new TH.WebGLMultisampleRenderTarget(sz.x,sz.y,{format:TH.RGBAFormat}):undefined;
  const c=new TH.EffectComposer(renderer,rt);c.addPass(new TH.RenderPass(scene,cam));
  FX.bloom=new TH.UnrealBloomPass(new TH.Vector2(sz.x/2,sz.y/2),.28,.4,.93);c.addPass(FX.bloom);
  FX.grade=new TH.ShaderPass(GradeShader);c.addPass(FX.grade);FX.comp=c;}catch(e){FX.comp=false;}}
export function fxRender(dt){crowdFrame(dt);if(typeof HOOKS.fx2Frame==='function')HOOKS.fx2Frame(dt);boardFrame();netFrame(dt);marksFrame(dt);
  if(S.gfx>=1&&FX.comp===null)fxSetup();
  if(S.gfx>=1&&FX.comp){const sz=renderer.getDrawingBufferSize(new TH.Vector2());if(FX.comp._w!==sz.x||FX.comp._h!==sz.y){FX.comp._w=sz.x;FX.comp._h=sz.y;FX.comp.setSize(sz.x/renderer.getPixelRatio(),sz.y/renderer.getPixelRatio());FX.comp.setPixelRatio&&FX.comp.setPixelRatio(renderer.getPixelRatio());}
    FX.bloom.enabled=S.gfx>=1;FX.bloom.strength=S.gfx==2?.18:.12;FX.comp.render(dt);}
  else renderer.render(scene,cam);}


export function init_view_post(){
// 觀眾：坐在看台每一排座位上，平常輕輕晃，得分時站起來歡呼（得分那一方的看台跳得最高）
(function crowd(){const W=M.wid,HF=M.half,seats=[];
  const addRows=(len,dist,side,rows,axis)=>{for(let k=0;k<rows;k++){const d=dist+k*.95-.12,y=.5+k*.5;for(let u=-len/2+.5;u<len/2-.5;u+=.62){if(rnd()<.32)continue;
    const j=(rnd()-.5)*.12;seats.push(axis==='z'?{x:u+j,z:side*d,y}:{x:side*d,z:u+j,y});}}};
  const G_=window.GYM||{W:W+M.gz};if(window.CROWD_OFF!==0)return;for(let k=0;k<4;k++){const d=G_.W-.4-(4-k)*.8,y=.45*(k+1);for(let u=-8.5;u<8.5;u+=.62){if(rnd()<.72)continue;seats.push({x:u+(rnd()-.5)*.12,z:d,y});}}
  const n=seats.length,bodyG=new TH.CylinderGeometry(.15,.21,.62,6),headG=new TH.SphereGeometry(.115,8,6);bodyG.translate(0,.31,0);headG.translate(0,.74,0);
  const bm=new TH.MeshLambertMaterial({color:'#ffffff'}),hm=new TH.MeshLambertMaterial({color:'#ffffff'});
  const B=new TH.InstancedMesh(bodyG,bm,n),H=new TH.InstancedMesh(headG,hm,n);B.instanceMatrix.setUsage(TH.DynamicDrawUsage);H.instanceMatrix.setUsage(TH.DynamicDrawUsage);
  const shirts=['#e8504f','#3d7fd0','#f2f2f2','#ffcc33','#2b2f3a','#ff8a2a','#6fc3a8','#e86fa8','#8a6fe8','#1d2a5a'],skin=['#f3d2b8','#e6b996','#c99572','#f6dcc8'],hair=['#2a1d18','#3b2a22','#6b4a33','#1b1b1f','#c9a26a'];
  const c=new TH.Color();seats.forEach((s,i)=>{c.set(shirts[(rnd()*shirts.length)|0]);B.setColorAt(i,c);c.set(rnd()<.6?hair[(rnd()*hair.length)|0]:skin[(rnd()*skin.length)|0]);H.setColorAt(i,c);
    s.ph=rnd()*7;s.fan=rnd();s.team=Math.sign(s.x)||1;});
  B.frustumCulled=H.frustumCulled=false;scene.add(B);scene.add(H);FX.crowd=B;FX.heads=H;FX.cw=seats;})();
}
