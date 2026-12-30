// 走跑的步頻、步幅、騰空（2026-12-30）：人跑多快是玩法，腳要怎麼跟得上在這裡分配。
//   以前每秒最多 2.15 輪，剩下的全靠把腳前後拉長，跑到 5 公尺以上大腿就往後甩過頭（髖後伸最糟 80 度）。
//   真人是「步頻只微微增加、步長變大」，而步長變大的部分是騰空：腳踩在地上那一段的長度受腿長限制，跑愈快踩得愈短、飛得愈遠。
//   做法：兩隻腳各自換一個時間表——踩地那一段播快（跟得上地面往後退的速度），剩下的時間在空中；踩地長度最多比片段長一成多。
//   單位跟片段一樣：像素（408＝1 公尺）。時間是比賽時間（畫面是它的 0.85 倍）
import { clamp, lerp } from '../../core/math.js';

const ST_SCREEN=.85;   // 比賽預設的速度倍率：步頻照「畫面上看到的」跟真人比
// 每秒幾輪（一輪＝左右各一步）。v 每秒幾像素、len 片段一輪走多遠。慢的時候照片段的步長，快了就貼著真人的步頻（5 公尺/秒約 3.2 步，之後每快 1 公尺多 0.11 步）
export function strideRate(v,len){const a=v/len,b=(2.7+.11*v/408*ST_SCREEN)/ST_SCREEN/2;return a<=0?0:a/Math.pow(1+Math.pow(a/b,6),1/6);}
// 片段裡左腳踩地的那一段：從哪裡開始、佔一輪幾成（ph 的刻度；右腳差半輪）。k＝跑步幾成
const ST_A=[.569,.558],ST_S=[.49,.31],ST_MAX=1.12;
// 這個速度該怎麼踩：s0 片段踩地幾成、s1 實際踩地幾成、z 踩地長度的倍率
export function strideOf(v,len,k){const s0=lerp(ST_S[0],ST_S[1],k),P=v>1?v/strideRate(v,len):len,x=P/len,z=clamp(1+(x-1)*.5,1,ST_MAX);return{a:lerp(ST_A[0],ST_A[1],k),s0,s1:clamp(s0*z/x,.12,s0),z};}
const stWrap=x=>x-Math.floor(x),stLine=(u,o)=>{const n=Math.floor(u);u-=n;return n+(u<o.s1?u*o.s0/o.s1:o.s0+(u-o.s1)*(1-o.s0)/(1-o.s1));};
// 一輪的進度 ph → 左（h＝0）、右（h＝.5）腳該播片段的哪裡。轉折的地方磨圓，腳不會一格變速
export function stridePhase(ph,h,o){if(o.s1>=o.s0-.002)return ph;const u=stWrap(ph+h-o.a),w=.05;return ph-u+(stLine(u-w,o)+2*stLine(u,o)+stLine(u+w,o))/4;}
// 踩地長度的倍率只給貼近地面的腳；抬起來往後勾的那一段照片段，大腿才不會被拉到身體後面
export const strideReach=(b,z)=>z>1?[b[0],b[1],b[2]*lerp(z,1,b[2]<0?clamp((b[1]-14)/50,0,1):0)]:b;
