// 動漫風角色著色（2026-11-30，暫時版）：套在自訂角色（VRM）的 MeshToonMaterial 上，改掉最後算顏色的那一行
//   使用者：「現在人物跟特效講實話，有那麼一點沒有質感」。參考的是動漫風遊戲角色常見的畫法（做法自己寫，沒有用別人的著色器檔）：
//   1. 光從鏡頭的左上前方來（跟著鏡頭走，不看場上的燈）：角色不管站哪裡、鏡頭怎麼轉，臉和身體的明暗都乾淨
//   2. 明暗只分兩階，交界是一條清楚的線；暗面不是變灰，是偏向另一個顏色（皮膚偏暖粉、衣服頭髮偏冷紫）
//   3. 臉：交界放得很寬很淡，不會有鼻子、頭髮蓋下來的髒陰影；眼睛、眉毛、嘴巴完全不吃光
//   4. 輪廓光：邊緣一圈亮（亮面比較明顯）
//   5. 頭髮：一條跟著鏡頭的高光帶
//   6. 描邊：把模型沿法線往外推一點、只畫背面；顏色用貼圖本身壓暗（不是純黑）
//      2026-12-04 使用者：「優化角色模型的邊框…畫面看起來糊糊的」：以前比賽距離（10 公尺）的描邊只有半個畫素，被反鋸齒抹成一圈灰，看起來糊。
//      現在粗細照畫面算：不管遠近都是 outlinePx 個畫素（以 1080 高的畫面為準，畫面越大跟著變粗），最細、最粗各有上限
//   數字都在 TOON 裡，改這裡就好
import { TH } from '../renderer.js';

export const TOON={
  light:[-.45,.5,.74],                 // 光的方向（鏡頭座標：左、上、朝鏡頭）
  gain:1.0,                            // 亮面＝貼圖原本的顏色 × 這個數字
  shadeSkin:[.97,.78,.76],             // 皮膚的暗面顏色（乘上去）
  shadeFace:[1.0,.88,.86],             // 臉的暗面（更淡）
  shadeCloth:[.70,.68,.88],            // 衣服的暗面
  shadeHair:[.70,.66,.86],             // 頭髮的暗面
  edge:.03,                            // 明暗交界的寬度（越小線越硬）
  faceEdge:.55,                        // 臉的交界寬度（很寬＝幾乎看不到線）
  rim:.30,                             // 輪廓光強度
  hairHi:.20,                          // 頭髮高光強度
  outlinePx:1.5,                       // 描邊粗細（畫素，1080 高的畫面）
  outline:.0028,outlineMaxW:.03,       // 最細、最粗（公尺）
  outlineCol:[.34,.24,.30]};           // 描邊顏色＝貼圖 × 這個顏色

const v3=a=>`vec3(${a.map(x=>(+x).toFixed(3)).join(',')})`;
// 這個材質是哪一種：照名字分（VRoid 的材質名稱結尾是 _SKIN／_HAIR／_CLOTH／_EYE／_FACE）
export function toonKind(matName,objName){const n=matName||'',all=n+' '+(objName||'');
  if(/_EYE|EyeIris|EyeWhite|EyeHighlight|_FACE\b|FaceMouth|FaceBrow|Eyeline|Eyelash/i.test(n))return'flat';
  if(/SKIN/i.test(n))return/face/i.test(n)?'face':'skin';
  if(/HAIR/i.test(n))return'hair';
  if(/eye|mouth|brow|lash/i.test(all))return'flat';
  if(/face/i.test(all))return'face';
  if(/skin|body/i.test(n))return'skin';
  return'cloth';}
function fragCode(kind){const T=TOON;
  if(kind==='flat')return'gl_FragColor = vec4( diffuseColor.rgb*'+T.gain.toFixed(3)+', diffuseColor.a );';
  const shade=kind==='face'?T.shadeFace:kind==='skin'?T.shadeSkin:kind==='hair'?T.shadeHair:T.shadeCloth,w=kind==='face'?T.faceEdge:T.edge,c0=kind==='face'?-.25:.02;
  return`{vec3 aN=normalize(normal),aV=normalize(vViewPosition),aL=normalize(${v3(T.light)});
    float aLit=smoothstep(${(c0-w).toFixed(3)},${(c0+w).toFixed(3)},dot(aN,aL));
    vec3 aC=diffuseColor.rgb*mix(${v3(shade)},vec3(1.),aLit)*${T.gain.toFixed(3)};
    float aF=pow(1.-clamp(dot(aN,aV),0.,1.),4.);aC+=${(kind==='face'?T.rim*.4:T.rim).toFixed(3)}*aF*(.3+.7*aLit)*mix(vec3(1.),diffuseColor.rgb,.35);
    ${kind==='hair'?`float aH=smoothstep(.10,0.,abs(aN.y-.42))*smoothstep(.25,.7,aN.z);aC+=${T.hairHi.toFixed(3)}*aH*mix(vec3(1.),diffuseColor.rgb,.5);`:''}
    gl_FragColor = vec4( aC, diffuseColor.a );}`;}
// 把一個 MeshToonMaterial 換成動漫風的算法
export function animeMat(m,kind){m.userData.kind=kind;
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',fragCode(kind));};
  m.customProgramCacheKey=()=>'anime-'+kind;return m;}
// 描邊用的材質（一個原本的材質對一個）。眼睛眉毛、半透明的東西不描
const HIDE=()=>{const m=new TH.MeshBasicMaterial();m.visible=false;return m;};
export function animeOutline(mt,scale){if(!mt||mt.userData.kind==='flat'||mt.userData.wasT)return HIDE();const T=TOON,c=mt.color?mt.color.clone():new TH.Color('#fff');c.r*=T.outlineCol[0];c.g*=T.outlineCol[1];c.b*=T.outlineCol[2];
  const m=new TH.MeshBasicMaterial({color:c,map:mt.map||null,side:TH.BackSide,skinning:true,alphaTest:mt.alphaTest||0});const w=(T.outlinePx*2/1080/scale).toFixed(7),lo=(T.outline/scale).toFixed(6),hi=(T.outlineMaxW/scale).toFixed(6);
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`float oD=length((modelViewMatrix*vec4(position,1.)).xyz);vec3 transformed=vec3(position)+normalize(normal)*clamp(oD*${w}/projectionMatrix[1][1],${lo},${hi});`);};
  m.customProgramCacheKey=()=>'anime-outline-px-'+w;m.userData.outline=1;return m;}
