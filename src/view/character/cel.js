// 同事 three.js 版角色的著色（來源 art/three/haru/src/cel.js，與同事合作；照原樣移植，不要跟 toon.js 混在一起）
//   每個頂點自己帶資料：aCol 亮面色、aTint 暗面色、aAux（種類、頭髮的高度、固定陰影、描邊粗細）、aEx（貼圖座標或髮束資料）
//   跟原版不同的只有三處：光和高光帶改成在著色器裡照鏡頭算（原版由網頁每格更新）、描邊照畫面高度和模型大小換算、多了透明度 op 和亮度 lum（比賽有泛光，全白會過曝）
import { FX } from '../post.js';
import { TH, scene } from '../renderer.js';
import { bendOf, pushOf } from './armPush.js';

const celHead=`#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
attribute vec3 aCol;
#ifdef USE_MORPHTARGETS
#define aTint vec3(.93, .80, .79)   // 有表情的只有臉：暗面色固定，省一個欄位（顯示卡一次最多 16 個）
#else
attribute vec3 aTint;
#endif
attribute vec4 aAux; attribute vec4 aEx;
varying vec3 vN, vCol, vTint, vView, vL; varying vec4 vAux; varying vec4 vEx; varying float vRing;
uniform vec3 hairA, hairB, acc; uniform vec3 cap; uniform float hairOn, accOn, noAhoge, capOn; uniform vec3 push[27];
// 頭髮離底下的肩膀多高（離「脖子根→肩關節」越遠，肩膀越低）：片段著色器的 trim 用它把髮尾修尖
varying vec4 vCut; varying float vArm;
float overShoulder(vec3 p, vec3 a, vec3 b, float on){ vec2 e = b.xz - a.xz; float t = clamp(dot(p.xz - a.xz, e) / max(dot(e, e), 1e-6), 0., 1.); vec2 d = p.xz - a.xz - e * t; return p.y - mix(a.y, b.y, t) + .06 * (1. - smoothstep(.15, .85, t)) * 1.3 - .085 * (1. - dot(d, d) / .02) + .3 * (1. - on); }
uniform highp sampler2D bend; uniform float bendH;
vec3 bent(float id, int s){ float r = floor((id + .5) / 56.), x = (id - r * 56.) * 18. + .5, y = (r + .5) / bendH; vec3 v = vec3(0.);
 for (int i = 0; i < 6; i++) { vec3 f = s == 0 ? push[i + 3] : push[i + 12]; float k = x + float(i * 3); v += f.x * texture2D(bend, vec2(k / 1008., y)).xyz + f.y * texture2D(bend, vec2((k + 1.) / 1008., y)).xyz + f.z * texture2D(bend, vec2((k + 2.) / 1008., y)).xyz; } return v; }
`,celBody=`
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#ifdef USE_MORPHTARGETS   // 只有 7 個表情：自己加，不用內建那段（它一次吃 8 個欄位，加上著色資料會超過顯示卡的 16 個上限）
transformed += morphTarget0 * morphTargetInfluences[0] + morphTarget1 * morphTargetInfluences[1] + morphTarget2 * morphTargetInfluences[2] + morphTarget3 * morphTargetInfluences[3] + morphTarget4 * morphTargetInfluences[4] + morphTarget5 * morphTargetInfluences[5] + morphTarget6 * morphTargetInfluences[6];
#endif
#include <skinning_vertex>
vec4 world = modelMatrix * vec4(transformed, 1.);
vec3 nAdd = vec3(0.);
if (aEx.z > 10.5 && aAux.x < 5.5 && (aAux.x < 1.5 || aAux.x > 3.5)) { if (position.x > 0.) { if (push[3] != vec3(0.)) { mat3 F = mat3(push[0], push[1], push[2]); world.xyz += F * bent(aEx.z * 2. - 20., 0); nAdd = F * bent(aEx.z * 2. - 19., 0); } } else if (push[12] != vec3(0.)) { mat3 F = mat3(push[9], push[10], push[11]); world.xyz += F * bent(aEx.z * 2. - 20., 1); nAdd = F * bent(aEx.z * 2. - 19., 1); } }
#ifdef USE_SKINNING
if (aAux.x > 2.5 && aAux.x < 3.5 && push[24].y > .5) {   // 從低處斜看時鼻尖會擋住遠側眼睛的下半，眼睛剩一個勾形：這個角度把鼻子壓平一點（正面、正側面、平視都不動）
  mat3 H = mat3(modelMatrix) * mat3(skinMatrix); vec3 f = normalize(H * vec3(0., 0., 1.)), h = normalize(cameraPosition - world.xyz) * mat3(normalize(H[0]), normalize(H[1]), f); float s = abs(h.x);
  world.xyz -= f * .013 * smoothstep(.2, .45, s) * (1. - smoothstep(.72, .88, s)) * smoothstep(.1, .35, -h.y) * step(0., h.z) * exp(-position.x * position.x / .000169 - (position.y - 1.467) * (position.y - 1.467) / .000196) * step(0., position.z); }
#endif
vCut = vec4(1., position.x, position.z, dot(normalize(normal.xz + 1e-4), normalize(position.xz + 1e-4))); if (aAux.x > 2.5 && aAux.x < 3.5 && push[24].y > .5) { vCut.x = 2.; vCut.w = normal.y; }   // 2＝帶修正形狀的角色的臉（平常是 1；不能借用位置那兩欄，其他角色的單位不同會撞到）
 if (aAux.x > 1.5 && aAux.x < 2.5 && push[24].x > 0.) vCut.x = min(overShoulder(world.xyz, push[18], push[19], push[20].x), overShoulder(world.xyz, push[21], push[22], push[23].x));
 if (abs(aEx.x - .7705) < .0002 && aAux.x > 1.5 && aAux.x < 2.5 && push[24].y > .5 && vCut.x < .2) vCut.x -= .055 * abs(fract(aEx.y / 9. + .3) - .5) * 2.;   // 左耳前那片很窄，照角度排的尖髮尾落不到上面，會被切成平口：照它自己的寬度再分三束
 // 手臂舉到臉旁會穿過頭髮：白髮的內側面（看起來是深橘色）離手臂近的整片不畫，不然臉旁剩一塊浮在手臂上的碎片
 bool ink = aAux.x > 7.5 && aAux.x < 8.5 && aCol.b > .8 && aAux.y > 70.;   // 髮絲線跟著它底下那片白髮一起收
 vArm = 1.; if ((ink || aAux.x > 1.5 && aAux.x < 2.5) && push[24].x > 0.) { for (int s = 0; s < 2; s++) { vec3 q = world.xyz - (s == 0 ? push[19] : push[22]), ax = s == 0 ? push[25] : push[26]; float up = s == 0 ? push[20].x : push[23].x; vArm = min(vArm, length(q - ax * clamp(dot(q, ax), 0., .3)) - .05 + .3 * (1. - smoothstep(.6, 1., up))); } if (aCol.r - aCol.b > .3 || !ink && abs(aEx.x - .77) > .001 || position.x > 0.) vArm = 1.; /* 只管她右側那片：左邊臉旁的長片要留著內側，不然會破洞 */ }
 if (aAux.x > .5 && aAux.x < 1.5) vArm = position.y;   // 皮膚借這格放原本的高度（畫腋下摺線用）
vN = normalize(normalize(mat3(modelMatrix) * objectNormal) + nAdd);
{ vec3 r = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]), b = vec3(viewMatrix[0][2], 0., viewMatrix[2][2]); r = length(r) > .001 ? normalize(r) : vec3(1., 0., 0.); b = length(b) > .001 ? normalize(b) : vec3(0., 0., 1.); vL = normalize(-.42 * r + vec3(0., .5, 0.) + .76 * b); }
// 舉手時上臂的受光方向用「從手臂軸心往外」：皮膚格子的法線有雜訊、兩段皮膚接縫也對不齊，影子會碎成鋸齒；圓柱的方向一定是一條直的影子。肩頭是球，到手肘前交回原本的法線
if (aAux.x > .5 && aAux.x < 1.5 && push[24].y > .5 && position.y > 1. && abs(position.x) > .085) { bool lf = position.x > 0.; vec3 q = world.xyz - (lf ? push[19] : push[22]), ax = lf ? push[25] : push[26]; float t = dot(q, ax), up = lf ? push[20].x : push[23].x; vec3 r = q - ax * max(t, 0.);
  // 往肩膀走時把方向慢慢轉向光：影子沿手臂收成一條尖尾巴，不會在肩關節那條線上被切斷
  r = normalize(r + 1e-5); r = normalize(r + vL * 1.35 * (1. - smoothstep(0., .13, t)) + 1e-5);
  vN = normalize(mix(vN, r, smoothstep(.1, .5, up) * smoothstep(-.015, .035, t) * (1. - smoothstep(.17, .24, t)))); }
vCol = aCol; vTint = aTint;
if (hairOn > .5 && aAux.x > 1.5 && aAux.x < 2.5) { float sat = max(aCol.r, max(aCol.g, aCol.b)) - min(aCol.r, min(aCol.g, aCol.b)); vCol = mix(hairA, hairB, smoothstep(.22, .38, sat)); if (aAux.x < 2.1) vCol = mix(vCol, hairA * .72, smoothstep(.60, .72, sat) * smoothstep(1.448, 1.492, position.y)); /* 內層挑染（原本是很鮮的顏色）的髮根是平的，往上漸漸變回主色的暗面，斜側才不會看到一塊一塊的方塊；自己加的髮束（種類記成 2.2）不變 */ vTint = vCol * vec3(.74, .70, .80); }   // 替身換髮色：主色和挑染各一個
if (hairOn > .5 && aAux.x > 7.5 && aAux.x < 11.5 && aCol.r > .5 && aCol.b > .7) vCol = vTint = hairA * .72;
if (capOn > .5 && aAux.x > 2.5 && aAux.x < 3.5 && aEx.y <= 0. && position.y > 1.472 && position.z < -.03) { vCol = cap; vTint = cap * vec3(.74, .70, .80); }   // 綁馬尾的人耳後露出的頭皮塗成髮色
//   // 頭髮分線的淺灰線也跟著換
if (accOn > .5 && (aAux.x < .5 || aAux.x > 3.5 && aAux.x < 4.5)) { float s = max(aCol.r, max(aCol.g, aCol.b)) - min(aCol.r, min(aCol.g, aCol.b)), k = smoothstep(.3, .45, s); vCol = mix(vCol, acc, k); vTint = mix(vTint, acc * vec3(.76, .68, .74), k); }   // 衣服上有顏色的配件換成這個人的代表色
 vAux = aAux; vEx = aEx; if (aAux.x < .5 && push[24].y > .5) vAux.z -= 1.5 * (1. - smoothstep(168., 182., aAux.y));   // 黑色高領不吃影子：舉手時明暗分界落在領子的小皺褶上，會碎成一塊一塊
if (aAux.x > .5 && aAux.x < 1.5 && aAux.z < 0. && push[24].y > .5 && position.y > 1.) vAux.z *= 1. - (position.x > 0. ? push[20].x : push[23].x);   // 肩膀平常不吃影子（放下手時一彎就碎）；手舉起來後法線有修正，恢復正常明暗，腋窩和手臂根部才看得出來
 // 晴的兩處髮片要看角度：右臉旁那道橘色正面原圖有、右側面原圖沒有，從側面看就沉進白髮裡；左耳前的長片從背後看往頭靠攏，不然像一片離開頭的板子
if (aAux.x > 1.5 && aAux.x < 2.5 && push[24].y > .5) { vec3 o = vec3(vN.x, 0., vN.z), e = cameraPosition - world.xyz; o = normalize(o + 1e-5); e = normalize(vec3(e.x, 0., e.z) + 1e-5);
  if (abs(aEx.x - .433) < .001) { vec3 R = normalize(mat3(modelMatrix) * (skinMatrix * vec4(-1., 0., 0., 0.)).xyz); world.xyz -= R * .028 * smoothstep(.72, .93, dot(normalize(vec3(R.x, 0., R.z)), e)); }
  else if (abs(aEx.x - .77) < .0002 && aEx.y > 481.5 || abs(aEx.x - .4) < .001 && position.x < 0. && position.z > 0.) { mat3 K = mat3(modelMatrix) * mat3(skinMatrix); vec3 R = normalize(K * vec3(-1., 0., 0.)), B = normalize(K * vec3(0., 0., -1.)); bool og = aEx.x < .5; world.xyz += (B * (og ? .034 : .014) + R * (og ? -.004 : .007)) * smoothstep(.6, .9, dot(normalize(vec3(R.x, 0., R.z)), e)) * (og ? smoothstep(0., .05, position.z) : smoothstep(78., 104., aAux.y)); }   // 右側面原圖看得到眼睛：臉側長片從正側面看往後讓
  else if (abs(aEx.x - .7705) < .0003) { mat3 K = mat3(modelMatrix) * mat3(skinMatrix); vec3 L = normalize(K * vec3(1., 0., 0.)), B = normalize(K * vec3(0., 0., -1.)); world.xyz -= L * .03 * smoothstep(.05, .6, dot(normalize(vec3(B.x, 0., B.z)), e)) * smoothstep(84., 122., aAux.y); } }
if (aAux.x > 4.5 && aAux.x < 5.5 && push[24].y > .5 && aAux.y < 170.) { vN = normalize(mat3(modelMatrix) * mat3(skinMatrix) * vec3(position.x, 0., position.z + .018)); vAux.z = -2.; }   // 領筒的反光照圓柱算，脖子的筋會讓光條變成毛邊
if (aAux.x > 4.5 && aAux.x < 5.5 && push[24].y > .5 && position.y > 1.) vAux.z -= 1.5 * smoothstep(0., -.02, position.z) * smoothstep(336., 326., aAux.y);   // 白衣背面的影子都畫在圖上了，再疊算出來的會破洞和鋸齒
 vView = cameraPosition - world.xyz;
if (aAux.x > 7.5 && aAux.x < 11.5 && aCol.r > .23 && aCol.r < .27 && aCol.g > .18 && aCol.b > .22) { // 晴頭頂的深色分線：離遠了比一個畫素還細，會斷成一點一點的黑點，越遠越淡（近看不變）
  float k = .8 * smoothstep(1.8, 4., length(vView)); vCol = mix(vCol, hairOn > .5 ? hairA : vec3(.93, .93, .95), k); vTint = mix(vTint, hairOn > .5 ? hairA * vec3(.74, .70, .80) : vec3(.71, .71, .78), k); }
vRing = -normalize(vView).y * 16.;
gl_Position = projectionMatrix * viewMatrix * world;
if (noAhoge > .5 && aAux.x > 1.5 && aAux.x < 2.5 && abs(aEx.x - .0874) < .0004) gl_Position = vec4(3., 3., 3., 1.);   // 呆毛那一束（編號 .0874）只有晴有
`;
// 本體和描邊共用
const celTrim=`varying vec4 vCut;
// 頭髮離抬高的肩膀太近就修掉，切口是一束一束的尖髮尾（不是沿肩膀一刀切平）。more：描邊要跟著修掉（多修一點點），留著會在髮尾內側冒出一段段黑短線
void trim(float more){ if (vCut.x < .06) { float a = atan(vCut.y, vCut.z) * 5.2, k = fract(a + .22 * sin(a * 1.9)); if (vCut.x < .004 + .036 * abs(k - .5) * 2. - more) discard; } }
`;
const celFrag=``+celTrim+`
uniform sampler2D face, paint; uniform float op, lum; uniform vec3 push[27]; varying vec3 vL; varying float vRing; uniform vec3 hairA, acc, eyeC, iris; uniform float eyeOn, accOn, hairOn, smile;
#define light vL
#define ringShift vRing
#ifdef CEL_CLAY
#define mode 1.
#else
#define mode 0.
#endif
#define capeShade 1.
varying vec3 vN, vCol, vTint, vView; varying vec4 vAux; varying vec4 vEx;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
varying float vArm;
void main(){ trim(0.); if (vArm < .06 && vAux.x > 1.5 && (vAux.x > 7.5 || !gl_FrontFacing || vCut.w < -.3)) discard;
  float kind = vAux.x; vec3 n = normalize(vN); bool inner = !gl_FrontFacing; if (inner) n = -n;
  if (mode > 1.5) { gl_FragColor = vec4(normalize((viewMatrix * vec4(n, 0.)).xyz) * .5 + .5, 1.); return; }
  if (kind > 13.5 && inner) { n = -n; inner = false; }   // 皮膚和五官的貼片正反不一定，都當正面
  if (kind > 11.5) { // 同事 2026-12-29 那包的模型（tools/chara/three/import_glb.mjs 轉的）。12 布、13 頭髮、14 皮膚、15 臉和五官、16 半透明布；小數＝他原本的材質種類（×.012）。公式照他編輯器 cel.js 的三段：皮膚、畫在貼圖上的、純色的
    float k0 = floor(fract(kind) / .012 + .5); vec3 V = normalize(vView), pc = texture2D(paint, vEx.xy).rgb * vCol; float raw = dot(n, light), d = raw - vAux.z, f = 1. - abs(dot(n, V)); bool drawn = vEx.w < -.5, hairK = kind > 13. && kind < 13.5;
    if (mode > .5) pc = kind > 14.5 ? mix(vec3(.25, .32, .42), vec3(.72, .79, .86), smoothstep(.5, .62, dot(pc, vec3(.3, .6, .1)))) : vec3(.72, .79, .86);
    if (kind > 13.5 && kind < 15.5) { bool fc = kind > 14.5; float s = smoothstep(.52, -.34, d); pc = mix(pc, pc * vec3(.93, .775, .755), s * (fc ? .20 : .80)); pc *= mix(vec3(1.), vec3(.95, .80, .77), smoothstep(.45, .98, f) * (fc ? .14 : .75));
      if (vEx.w > .01 && !fc) { vec2 h = normalize(light.xz * .9 + V.xz), m = normalize(n.xz + 1e-4); float seg = smoothstep(.36, .52, nz2(vec2(vAux.y * .045 + 2.7, 1.5))), g = smoothstep(.9925, .9990, dot(h, m)); pc = mix(pc, vec3(1., .985, .975), g * seg * vEx.w * smoothstep(.0, .3, raw)); } }   // 手腳上一道一道的細長高光
    else if (drawn || kind > 15.5) { bool pale = hairK && k0 > 22.5; float soft = pale ? .62 * smoothstep(-.05, .06, raw) + .38 * smoothstep(-.60, .40, raw) : hairK ? smoothstep(-.70, .45, raw) : smoothstep(-.35, .30, raw);
      vec3 sd = !hairK ? (k0 == 1. || k0 == 5. && pc.r - pc.b > .06 && pc.g > .5 ? vec3(.93, .80, .79) : vec3(.80, .81, .90)) : pale ? vec3(.735, .745, .81) : k0 > 21.5 ? vec3(.62, .76, .92) : k0 > 20.5 ? vec3(.80, .80, .88) : vec3(.80, .72, .74);
      pc *= mix(mix(sd, vec3(1.), pale ? .06 : .55), vec3(1.), soft); if (inner) pc *= .86; }
    else { vec3 base = pc, dark = mode > .5 ? vec3(.47, .56, .68) : vTint; float w = max(fwidth(d) * .75, .012), lit = smoothstep(.14 - w, .14 + w, d); pc = mix(dark, mix(mix(base, dark, .38), base, smoothstep(.50, .56, d)), lit);
      if (inner) pc = dark * .84;
      if (k0 == 4.) { float s = dot(n, normalize(light + V)); pc = mix(pc, vec3(1.), smoothstep(.90, .93, s) * lit); pc = mix(pc, dark * .62, smoothstep(.58, .62, f) * .6); pc = mix(pc, vec3(.95, .97, 1.), smoothstep(.86, .89, f) * .7); }
      if (k0 == 9.) { float g = dot(n, normalize(light * vec3(1.3, .8, .7) + V)), g2 = dot(n, normalize(light * vec3(-1.6, .5, .5) + V)); pc = mix(pc, base * 1.9 + vec3(.05, .05, .07), smoothstep(.940, .955, g) * .75 * lit); pc = mix(pc, vec3(.80, .83, .92), smoothstep(.988, .992, g) * .85 * lit); pc = mix(pc, base * 1.6 + vec3(.03, .04, .09), smoothstep(.965, .972, g2) * .7); pc = mix(pc, vec3(.42, .44, .56), smoothstep(.80, .86, f) * .55); }
      if (k0 == 0. && dot(base, vec3(1.)) < .95 && base.b - base.r > .03) { float g = dot(n, normalize(light * vec3(1.3, .8, .7) + V)); pc = mix(pc, pc * 1.35 + .012, smoothstep(.955, .965, g) * lit); }
      if (k0 == 0. || k0 == 9.) pc = mix(pc, min(pc * 1.16 + vec3(.06), vec3(1.)), smoothstep(.80, .84, f) * step(0., n.x * .9 + .35) * .5); }
    // 不乘 lum：顏色照他的原值，壓暗會讓皮膚變灰、銀髮的亮塊不見
    gl_FragColor = vec4(pc, op * vEx.z); return; }
  // two flat tones: the edge is only as soft as one pixel
  float shade = vAux.z + (kind < .5 ? vEx.y * capeShade : 0.);
  float d = dot(n, light) - shade, edge = kind > 2.5 && kind < 3.5 ? .02 : kind > .5 && kind < 1.5 ? .05 : .16;
  if (kind > 1.5 && kind < 2.5 && abs(vEx.x - .77) < .001) d += .03 * (abs(fract(vEx.y / 11.) - .5) - .25) * smoothstep(86., 60., vAux.y); // drawn jags where the light ends near the crown
  float w = max(fwidth(d) * .75, .004), lit = smoothstep(edge - w, edge + w, d); if (kind > 2.5 && kind < 3.5 && vCut.x > 1.5) { lit = mix(lit, 1., .8); if (vEx.y < 0. && (vAux.y > 430. || vCut.z < .03 && vCut.w < -.12)) lit = 0.; }   // 臉側的影子淡一點，原圖臉上沒有硬邊的影子。下顎線後面的底面一定是影子，不然仰視時像多一層下巴；只照下顎線切一刀，照面的方向判斷的話下巴尖會碎成污漬
  vec3 base = vCol, dark = vTint;
  if (kind > 2.5 && kind < 3.5 && vEx.y > 0. && vEx.z > -.001) { vec2 P = vec2(vEx.x, 1. - vEx.y);   // z 是負的＝從臉側接到後腦的那一格：不取圖，不然會掃到貼圖下方存的眼珠，下顎角出現小黑點
    if (smile > .5) { // 平常也帶笑：把嘴巴的圖彎成嘴角往上，眉頭抬高
      float x = abs(P.x - .5), m = smoothstep(.17, .10, x) * smoothstep(.60, .65, P.y) * smoothstep(.82, .76, P.y), b = smoothstep(.29, .25, P.y) * smoothstep(.08, .13, P.y) * smoothstep(.06, .09, x);
      P.y += m * (.034 * min(1., x * x / .0072) - .006); P.x = mix(P.x, .5 + (P.x - .5) / 1.16, m); float lim = mix(.277, .262, smoothstep(.10, .13, x)); if (P.y < lim) P.y = min(P.y + b * .042 * (1. - smoothstep(.09, .30, x)), lim); /* 只搬眉毛，雙眼皮那條線不動 */ }
    vec3 t = texture2D(face, P).rgb;
    if (eyeOn > .5) { // 替身換眼睛顏色：只動虹膜那一圈裡有顏色的地方，睫毛、眼白、亮點不動；眉毛染成髮色
      float hi = max(t.r, max(t.g, t.b)), s = (hi - min(t.r, min(t.g, t.b))) / max(hi, .01), q = length(vec2(abs(P.x - .5) - iris.x, P.y - iris.y)) / iris.z, lo = iris.y > .5 ? .05 : .34, m = smoothstep(lo, lo + .18, s) * smoothstep(.15, .30, hi) * (1. - smoothstep(.95, 1.04, q)), l = dot(t, vec3(.45, .45, .1));
      t = mix(t, min(eyeC * l * 1.5 + vec3(max(0., l - .62) * .9), vec3(1.)), m);
      if (iris.y < .5 && P.y > .13 && P.y < .28 && hairOn > .5) t = mix(t, mix(hairA, vec3(l), .25) * (.35 + .75 * l), (1. - smoothstep(.09, .15, hi - min(t.r, min(t.g, t.b)))) * (1. - smoothstep(.86, .92, hi)));
      if (iris.y > .5 && hairOn > .5) t = mix(t, mix(hairA, vec3(l), .15) * min(1., .3 + 1.1 * l), smoothstep(.02, .08, t.b - t.r) * step(1.04, q)); }   // 虹膜另外畫一塊的臉（澪）：臉上帶藍色的只有眉毛
    base = t; dark = t * vTint / vCol; }
  bool painted = kind > 4.5 && kind < 5.5, ball = kind > 5.5 && kind < 6.5, coat = kind > 6.5 && kind < 7.5;
  if (painted) { base = texture2D(paint, vec2(vEx.x, 1. - vEx.y)).rgb; if (accOn > .5) base = mix(base, acc, smoothstep(.3, .45, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)))); float l = dot(base, vec3(.3, .6, .1)); dark = base.r - base.b > .08 && l > .8 ? vec3(.878, .698, .651) : base * mix(vec3(.60, .58, .60), vec3(.75, .76, .84), smoothstep(.3, .8, l)); }
  if (coat && inner) { base = vec3(.93, .47, .15); dark = vec3(.70, .31, .09); }
  if (ball) { vec2 q = abs(vEx.xy); float s = min(min(1. - q.x, 1. - q.y), abs(q.y - .34)), a = fwidth(s) * .8, m = smoothstep(.022 + a, .022 - a, s); base = mix(base, vec3(.52, .54, .62), m); dark = mix(dark, vec3(.40, .42, .50), m); }
  if (mode > .5) { if (coat && inner) dark = vec3(.40, .48, .60); base = vec3(.72, .79, .86); dark = vec3(.47, .56, .68); if (kind > 2.5 && kind < 3.5 && vEx.y > 0.) { float g = dot(texture2D(face, vec2(vEx.x, 1. - vEx.y)).rgb, vec3(.3, .6, .1)); float m = smoothstep(.62, .5, g); base = mix(base, vec3(.25, .32, .42), m); dark = mix(dark, vec3(.2, .26, .36), m); } }
  vec3 col = mix(dark, base, lit), hiC = hairOn > .5 ? min(base * 1.22 + .15, vec3(1.)) : vec3(1.);   // hiC：頭髮亮絲的顏色，換過髮色的用淺一階的同色
  if (inner && !coat) col = dark * .82;
  if (kind > 1.5 && kind < 2.5 && push[24].y > .5 && vAux.y > 94. && (inner || (gl_FrontFacing ? vCut.w : -vCut.w) < -.3)) col = abs(vEx.x - .77) < .001 && vEx.y < 400. && !(vCut.y > 0. && vCut.z > -.01) ? mix(mix(dark, base, lit), mix(vec3(.80, .38, .11), vec3(.95, .49, .15), max(lit, step(.34 + .5 * smoothstep(152., 108., vAux.y), fract(atan(vCut.y, vCut.z) * 5.3 + .15 * sin(atan(vCut.y, vCut.z) * 13.))))), step(104. + 18. * abs(fract(atan(vCut.y, vCut.z) * 4.) - .5), vAux.y)) : mix(dark, base, lit);   // 頭髮看得到裡面的地方（修尖的髮尾、仰視）：整片頭髮的內面跟內層一樣是橘色，不看離肩膀多遠，不然白橘交界是硬切的，一束一束的用自己的顏色（染成橘色的話外側會有橘白碎塊）
  else if (mode < .5) {
    if (kind > 1.5 && kind < 2.5 && abs(vEx.x - .77) < .001) { // the continuous sheet: angle, distance to the cut edge
      float a = vEx.y, r = vAux.y; col = mix(col, col * vec3(.972, .984, 1.), smoothstep(84., 138., r)); col = mix(col, min(col * 1.03, vec3(1.)), smoothstep(70., 56., r));
      // shade beside the split on her right and along the locks that lie under a neighbour
      float g = 0., e, w1; vec3 S[4]; S[0] = vec3(256.6, 116., 7.); S[1] = vec3(281.5, 138., 3.6); S[2] = vec3(245.6, 100., 3.2); S[3] = vec3(226., 128., 4.);
      for (int i = 0; i < 4; i++) { e = min(a - S[i].x, S[i].x + S[i].z * smoothstep(S[i].y, 160., r) - a); if (i == 2) e = min(S[i].x - a, a - S[i].x + S[i].z * smoothstep(S[i].y, 160., r) * 2.); w1 = fwidth(a) * .8; g = max(g, smoothstep(-w1, w1, e) * step(S[i].y, r)); }
      col = mix(col, dark, g * 0.);
      // shine: fine upright strokes of uneven length in a soft band
      float c0 = 80.5 + ringShift + 4.5 * exp(-pow((a - 62.) / 24., 2.)), m = 0., near = smoothstep(1.3, .35, fwidth(a));
      for (int i = 0; i < 3; i++) { float fi = float(i), s = a / (2.5 - .72 * fi) + fi * 13.7 + (r - c0) * .012, cell = floor(s), f = abs(fract(s) - .5) * 2., q = fract(sin((cell + fi * 71.) * 12.98) * 437.5), q2 = fract(sin((cell + fi * 37.) * 78.23) * 143.7), k = (2.6 + 9. * q * q) * (1. - .85 * f * f) - abs(r - c0 - 5. * (q2 - .5)); m = max(m, smoothstep(-1.4, 2.2, k) * (i == 0 ? 1. : i == 1 ? .85 : .7) * (.55 + .45 * q2)); }
      m = mix(smoothstep(7., 1., abs(r - c0)) * .6, m, near); col = mix(col, (lit > .5 ? vec3(1.) : vec3(.905, .915, .95)) * hiC, m * mix(.62, .96, lit) * step(.5, vEx.z));
    } else if (kind > 1.5 && kind < 2.5) {
      float u = vEx.y, id = vEx.x, t = vEx.z, sd = vEx.w, h1 = fract(id * 17.31), h2 = fract(id * 43.17), h3 = fract(id * 91.7); bool pale = hairOn > .5 || vCol.b > .5 && vCol.r > .6;
      // grey runs up one side of each lock from the tip, and there is a wedge of shade at the parting
      float e = sd * u - (1.18 - 1.05 * smoothstep(.42 + .16 * h1, 1.02, t)), ae = fwidth(e) + .002; col = mix(col, dark, smoothstep(-ae, ae, e) * step(.001, abs(sd)));
      float p = .20 + .10 * h2 - t - .10 * abs(u - .3 * (h1 - .5)), ap = fwidth(p) + .002; if (abs(sd) > .001 && t < .3) col = mix(col, dark, smoothstep(-ap, ap, p) * 0.);
      if (pale && id != .31) { // clustered shine, every lock at its own height
        float c0 = 81. + ringShift + (h1 - .5) * 9., s = u * 2.6 + h2 * 7., cell = floor(s), f = abs(fract(s) - .5) * 2., amp = fract(sin((cell + h3 * 31.) * 12.98) * 437.5);
        float k = (1.5 + 10. * amp) * (1. - f * f) - abs(vAux.y - c0 - 2. * (amp - .5)) - 3.5 * step(.86, abs(u)), a1 = fwidth(k) + .001;
        float m = smoothstep(-a1 - .6, a1 + 1.4, k) * step(.18, amp); col = mix(col, hiC, m * step(vAux.y, 108.) * (.25 + .75 * lit) * step(.16, t)); }
      // fine drawn strands: thin lines that start and stop along the lock
      float w1 = fwidth(u) * .75 + .002, near = smoothstep(.22, .07, fwidth(u)); for (int i = 0; i < 3; i++) { float fi = float(i), r1 = fract(id * (23.7 + 11.3 * fi)), r2 = fract(id * (57.1 + 7.9 * fi)), u0 = (r1 - .5) * 1.35 + .10 * sin(t * 5. + r2 * 6.), a0 = .10 + .45 * r2, a1 = a0 + .22 + .35 * r1, w = w1 * smoothstep(a0, a0 + .1, t) * smoothstep(a1, a1 - .12, t); if (abs(sd) > .001) col = mix(col, dark * vec3(.74, .74, .80), smoothstep(w, w * .4, abs(u - u0)) * step(.0021, w) * (i == 2 ? .22 : .42) * near); }
    }
    if (kind > .5 && kind < 1.5 && push[24].y > .5 && vArm > 1.05 && abs(vCut.y) > .06) { // 舉手時的腋下摺線：手臂和身體是連續的一片皮膚，不畫這條線會像手臂粗了一倍。用舉起後的位置描（肩關節＋手臂方向；放下手時那塊皮膚擠在一起，照原本的座標描會碎），從外側往裡彎上去、收尖
      bool lf = vCut.y > 0.; float up = lf ? push[20].x : push[23].x; vec3 A = lf ? push[18] : push[21], J = lf ? push[19] : push[22], ax = lf ? push[25] : push[26], q = cameraPosition - vView - J, S = normalize(vec3(J.x - A.x, 0., J.z - A.z) + 1e-5), m = normalize(ax + vec3(0., 1.02, 0.));
      float l = (.085 - dot(q, S)) / .125, s = dot(q, m) + .047 - .04 * l * l, wd = .0013 * (1. - smoothstep(-.1, .72, l)) * smoothstep(.6, 1., up), aa = fwidth(s) * .7 + 1e-5; col = mix(col, vec3(.84, .62, .56), smoothstep(wd + aa, wd - aa, abs(s)) * step(1e-4, wd) * step(l, 1.)); }
    if (kind > .5 && kind < 1.5) { // 皮膚：明暗交界靠暗的那側帶一點血色，亮面中間一道很淡的長條光，手腳才不會像平塗
      float q = dot(n, normalize(light * .55 + normalize(vView))); col = mix(col, vec3(.925, .60, .52), smoothstep(edge - .22, edge, d) * (1. - lit) * .38 * step(vAux.z, .3)); col = mix(col, vec3(1., .972, .955), smoothstep(.93, .985, q) * lit * .6); }
    if (kind > 3.5 && kind < 4.5) { float s = dot(n, normalize(light + normalize(vView))); col = mix(col, vec3(1.), smoothstep(.93, .94, s)) ; }
    if ((push[24].y < .5 || kind < .5 && vAux.y > 100. && vAux.y < 168.) && dot(base, vec3(1.)) < .95 && kind != 2. && !(kind < .5 && vEx.x < -.5) && !(painted && vEx.z < -.5)) { float g = dot(n, normalize(light * vec3(1.3, .8, .7) + normalize(vView))); col = mix(col, col * 1.32 + .01, smoothstep(.966, .971, g)); } // satin glint on black cloth
    if ((kind < .5 || painted) && dot(base, vec3(1.)) < .7 && push[24].y > .5 && vAux.y > 100. && vAux.y < 172.) { vec2 h = normalize(n.xz + 1e-4); float g = dot(h, normalize(light.xz + .35 * normalize(vView).xz)), g2 = dot(h, normalize(vec2(-light.z, light.x) * .9 + normalize(vView).xz * .8)), e = pow(abs(vAux.y - 150.) / 21., 2.6); col = mix(col, col * .55, smoothstep(172., 166., vAux.y)); col = mix(col, vec3(.60, .60, .66), smoothstep(0., .002, g - .986 - .014 * e)); col = mix(col, vec3(.34, .34, .39), smoothstep(0., .001, g2 - .9945 - .0055 * e)); }   // 高領是亮皮：一寬一窄兩道直的反光（原圖每個角度都有）
    float f = 1. - abs(dot(n, normalize(vView))); // thin rim from the horizon behind her
    if (kind < 2.5) col = mix(col, min(col * 1.18 + vec3(.07), vec3(1.)), smoothstep(.80, .83, f) * step(0., n.x * .9 + .35) * .55 * (kind > .5 && kind < 1.5 ? .5 : 1.));
  }
  gl_FragColor = vec4(col * lum, op);
}`;
const celLine=`uniform float un; void main(){`+celBody+`
  // 把背面往外推：不管遠近都是一條均勻的墨線（un＝模型一個單位是幾公尺，用來換算成原版的鏡頭距離）
  vec2 view = vec2(820. * projectionMatrix[1][1] / projectionMatrix[0][0], 820.); float W0 = gl_Position.w / un * (aAux.x > 11.5 ? 11.43 : 4.33) / projectionMatrix[1][1];   // 換算成同樣大小的畫面：同事那包的編輯器鏡頭是 10 度（11.43），我們自己的是 26 度（4.33）
  vec4 m = projectionMatrix * viewMatrix * (world + vec4(vN * un, 0.)); vec2 dir = (m.xy / m.w - gl_Position.xy / gl_Position.w) * view; float l = length(dir);
  float far = clamp(900. / W0, .45, 1.5); if (aAux.x > 1.5 && aAux.x < 2.5) far *= clamp(1100. / W0, .55, 1.);
  // 畫在貼圖上的頭髮和衣服：線加粗，粗細順著身體高低慢慢變（像筆壓），不要一條均勻的細線；近看才明顯，比賽距離照舊
  if (aAux.x > 4.5 && aAux.x < 5.5) { float s = sin(position.y * 34. + position.x * 21.) * sin(position.y * 13. - position.z * 17.); far *= mix(1., 1.75 + .75 * s, smoothstep(.55, 1.2, 900. / W0)); }
  if (aAux.x > 13. && aAux.x < 13.5) far *= clamp(1100. / W0, .55, 1.); else if (aAux.x > 14.5 && aAux.x < 15.5) far = clamp(2900. / W0, .5, 3.2); else if (aAux.x > 13.5 && aAux.x < 14.5) far = clamp(1300. / W0, .45, 1.6);   // 同事那包：遠近怎麼變細照他的
  float lw = aAux.w; if (aAux.x > .5 && aAux.x < 1.5 && push[24].y > .5 && position.y > 1.12 && abs(position.x) > .09) lw = max(lw, .8 * smoothstep(.45, .85, position.x > 0. ? push[20].x : push[23].x));   // 腋下的線平常收細（不然皺摺冒黑線）；手舉起來那裡變成外輪廓，要補回來才不會斷成虛線
  if (l > 1e-6) gl_Position.xy += dir / l / view * 2. * lw * far * gl_Position.w * min(1., l * 40.);
  gl_Position.z += (aAux.x > 13.5 ? .0007 : .00012) * gl_Position.w;   // 皮膚：肩膀、膝蓋彎、下顎的小皺褶不描線
  if (aAux.x > 2.5 && aAux.x < 3.5 && push[24].y > .5) gl_Position.z -= mix(.036, .008, smoothstep(.45, .8, -vN.y)) * projectionMatrix[3][2] / gl_Position.w;   // 臉（只有帶修正形狀的角色，其他人照原本的畫法）：往後退固定 3.6 公分（不隨遠近變），下顎的小皺褶不冒黑點，斜仰時鼻樑的線不會橫在遠側眼睛上；外輪廓照畫
  else if (aEx.z > 9.5 && (aAux.x > .5 && aAux.x < 1.5 || aAux.x > 4.5 && aAux.x < 5.5)) gl_Position.z -= .035 * projectionMatrix[3][2] / gl_Position.w;   // 有修正形狀的軀幹和手臂根部：腋下的擠壓小褶同理
}`;
// 畫在貼圖上的部位（頭髮、衣服）：顏色鮮豔的地方描邊跟著底色走（粉色頭髮配深莓紅），黑白灰的布料照舊用墨色
const celLineFrag=``+celTrim+`uniform float op, lum; uniform sampler2D paint; varying vec3 vTint, vCol; varying vec4 vAux; varying vec4 vEx; vec3 inkOf(){ vec3 c = texture2D(paint, vec2(vEx.x, 1. - vEx.y)).rgb; float hi = max(c.r, max(c.g, c.b)), sa = (hi - min(c.r, min(c.g, c.b))) / max(hi, .01); vec3 k = c / max(hi, .01); return mix(vec3(.17, .15, .18), k * k * vec3(.40, .27, .33) * smoothstep(.1, .6, hi), smoothstep(c.r > c.b ? .04 : .10, c.r > c.b ? .11 : .28, sa) * smoothstep(.25, .5, hi)); } varying float vArm; void main(){ if (vArm < .06 && vAux.x > 1.5) discard; trim(-.005); if (vAux.x > 11.5) { float k0 = floor(fract(vAux.x) / .012 + .5); gl_FragColor = vec4((k0 == 5. ? vec3(.19, .18, .24) : k0 == 10. || k0 == 11. ? vec3(.36, .42, .58) : vAux.x > 14.5 && vAux.x < 15.5 ? vTint * vec3(.24, .16, .18) : k0 > 19.5 ? (min(vTint.r, vTint.b) > .5 ? vec3(.23, .19, .27) : vTint * vec3(.36, .28, .32)) : vTint * vec3(.36, .28, .34)) * lum, op); return; } gl_FragColor = vec4((vAux.x > 4.5 && vAux.x < 5.5 ? inkOf() : vAux.x > 1.5 && vAux.x < 2.5 ? vTint * vec3(.52, .46, .54) : vTint * vec3(.36, .28, .32)) * lum, op); }`;
export const isCel=o=>!!(o.geometry&&o.geometry.attributes&&(o.geometry.attributes._aaux||o.geometry.attributes.aAux));
// 模型檔裡的自訂欄位改成著色器用的名字（同一份幾何只做一次）
export function celGeo(g){for(const[a,b]of[['color','aCol'],['_atint','aTint'],['_aaux','aAux'],['_aex','aEx']])if(g.attributes[a]){g.setAttribute(b,g.attributes[a]);g.deleteAttribute(a);}return g;}
// 貼圖是原本的顏色值，直接拿來用，不做色彩空間轉換
export function celTex(t){t.encoding=TH.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;return t;}
// look：替身的換色（data/skins.js）。hair [主色, 挑染]、eye 眼睛、acc 配件、ahoge 0＝拿掉呆毛、cap 頭皮塗成什麼顏色、smile 嘴角上揚、iris 虹膜在臉部貼圖的哪裡 [離中線, 高度, 半徑]
function celMake(o){const k=o.look||{},col=c=>({value:new TH.Color(c||0)}),m=new TH.ShaderMaterial({uniforms:{face:{value:o.tex&&o.tex.face},paint:{value:o.tex&&o.tex.paint},op:{value:1},lum:{value:1},push:{value:pushOf({})},bend:{value:null},bendH:{value:1},un:{value:o.un},hairOn:{value:k.hair?1:0},hairA:col(k.hair&&k.hair[0]),hairB:col(k.hair&&(k.hair[1]||k.hair[0])),accOn:{value:k.acc?1:0},acc:col(k.acc),eyeOn:{value:k.eye?1:0},eyeC:col(k.eye),iris:{value:new TH.Vector3(...(k.iris||[.2275,.36,.082]))},noAhoge:{value:k.ahoge===0?1:0},capOn:{value:k.cap?1:0},cap:col(k.cap),smile:{value:k.smile?1:0}},skinning:true,morphTargets:!!o.morph,extensions:{derivatives:true},side:o.line?TH.BackSide:TH.DoubleSide,vertexShader:celHead+(o.line?celLine:'void main(){'+celBody+'}'),fragmentShader:o.line?celLineFrag:celFrag});
  m.name='cel';m.userData.cel=1;if(o.soft){m.transparent=true;m.depthWrite=false;m.userData.wasT=true;m.userData.op0=1;}m.clone=()=>{const c=celMake(o);c.opacity=m.opacity;c.transparent=m.transparent;Object.assign(c.userData,m.userData);return c;};   // 預設的 clone 會把貼圖也複製一份（還沒上傳，畫面會變黑）
  return m;}
// morph：這塊有表情的變形目標；soft：半透明的那幾塊（眼影、睫毛的陰影、薄布），每個點的透明度在 aEx.z
export const celMat=(tex,un,look,x)=>celMake({tex,un,look,...x});
export const celOutline=(tex,un,look,x)=>celMake({tex,un,look,line:1,...x});
export const celKind=o=>({morph:!!(o.geometry.morphAttributes.position||[]).length,soft:/^(soft|film)/.test(o.name)});
// 每次畫之前更新：靠近鏡頭時的半透明、比賽畫面（有泛光）的亮度
export function celHook(o){o.onBeforeRender=(r,s,c,g,mt)=>{o.geometry=g;   /* 投影子時暫時換成省面版，畫本體前換回來（lod.js） */const u=mt.uniforms;if(!u||!u.op)return;u.op.value=mt.transparent?mt.opacity:1;u.push.value=pushOf(o);{const t=bendOf(o);u.bend.value=t;u.bendH.value=t?t.image.height:1;}u.lum.value=s===scene&&FX.comp?.93:1;mt.uniformsNeedUpdate=true;};}
