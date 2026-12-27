// 後製：光暈、調色
import { S } from '../model/settings.js';
import { HOOKS } from '../sim/hooks.js';
import { arenaFrame } from './arena.js';
import { boardFrame } from './crowd.js';
import { marksFrame } from './fx/marks.js';
import { netFrame } from './netMesh.js';
import { TH, cam, renderer, scene } from './renderer.js';

export const FX={net:null,marks:[],comp:null,bloom:null,grade:null,board:[]};
// 後製：Unreal 光暈（只讓亮的東西發光：球的光圈、天空、白色看台反光）＋ 調色（對比、飽和、暖色、暗角）
export const GradeShader={uniforms:{tDiffuse:{value:null},amt:{value:1},imp:{value:0},ca:{value:0},edge:{value:0},edgeC:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float amt;uniform float imp;uniform float ca;uniform float edge;uniform vec3 edgeC;varying vec2 vUv;
  void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 col=c.rgb;
    vec2 cd=(vUv-.5)*ca*.018;col.r=texture2D(tDiffuse,vUv+cd).r;col.b=texture2D(tDiffuse,vUv-cd).b;   // 衝擊色差
    float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.0+.06*amt);          // 飽和
    col=(col-.5)*(1.0+.05*amt)+.5;                                                 // 對比
    col*=mix(vec3(1.),vec3(1.01,1.0,1.0),amt);                                     // 幾乎不偏色（牆是冷色、地板是暖色，本來就有對比）
    vec2 d=vUv-.5;float v=smoothstep(.85,.25,length(d*vec2(1.25,1.)));col*=mix(1.,.86+.14*v,amt); // 暗角
    if(edge>0.){float ev=smoothstep(.56,.86,length(d*vec2(1.15,1.)));col=mix(col,edgeC,ev*.36*edge);}                 // 賽點：四邊染上領先隊伍的顏色
    col+=imp*.22*(1.-col);                                                          // 衝擊閃光
    gl_FragColor=vec4(clamp(col,0.,1.),c.a);}`};
export function fxSetup(){if(FX.comp!==null||!renderer||!TH.EffectComposer||!TH.UnrealBloomPass)return;try{
  const sz=renderer.getDrawingBufferSize(new TH.Vector2()),rt=renderer.capabilities.isWebGL2&&TH.WebGLMultisampleRenderTarget?new TH.WebGLMultisampleRenderTarget(sz.x,sz.y,{format:TH.RGBAFormat}):undefined;if(rt&&rt.samples!==undefined)rt.samples=S.gfx>=3?8:4;
  const c=new TH.EffectComposer(renderer,rt);c.addPass(new TH.RenderPass(scene,cam));
  /* 光暈用四分之一解析度算（本來就是糊的，看不出差別，省下整串模糊的時間） */FX.bloom=new TH.UnrealBloomPass(new TH.Vector2(sz.x/4,sz.y/4),.28,.4,.93);c.addPass(FX.bloom);
  GradeShader.uniforms.edgeC.value=new TH.Color();FX.grade=new TH.ShaderPass(GradeShader);c.addPass(FX.grade);{const f=FX.bloom.setSize;FX.bloom.setSize=function(w,h){f.call(this,w/2,h/2);};}FX.comp=c;}catch(e){FX.comp=false;}}
export function fxRender(dt){if(typeof HOOKS.fx2Frame==='function')HOOKS.fx2Frame(dt);arenaFrame();boardFrame();netFrame(dt);marksFrame(dt);
  if(S.gfx>=1&&FX.comp===null)fxSetup();
  if(S.gfx>=1&&FX.comp){const sz=renderer.getDrawingBufferSize(new TH.Vector2());if(FX.comp._w!==sz.x||FX.comp._h!==sz.y){FX.comp._w=sz.x;FX.comp._h=sz.y;FX.comp.setSize(sz.x/renderer.getPixelRatio(),sz.y/renderer.getPixelRatio());FX.comp.setPixelRatio&&FX.comp.setPixelRatio(renderer.getPixelRatio());}
    FX.bloom.enabled=S.gfx>=1;FX.bloom.strength=S.gfx>=2?.18:.12;FX.comp.render(dt);}
  else renderer.render(scene,cam);}


export function init_view_post(){}
