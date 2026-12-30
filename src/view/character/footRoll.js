// 踩地的腳：腳踝勾到極限就讓腳跟離地（2026-12-30）。腳掌前緣的位置不動，只把腳跟抬起來、腳趾留在地上，跟真人蹲低、跨大步時一樣。
//   以前腳掌釘平在地上、骨盆再壓低或往前移，腳踝會勾到 80～120 度。真人負重時大約 40 幾度就到底。
//   單位像素；H＝大腿根的位置、g＝這條腿的姿勢（b 腳掌前緣、fq 腳掌朝向、k 膝蓋朝向）、a／c＝大腿、小腿長、toe＝腳踝到腳掌前緣的位移、sole＝鞋底差
import { clamp } from '../../core/math.js';
import { gmAx, gmMul, gmRot, gmSm } from './groundMotion.js';

const FR_FREE=38,FR_MAX=47,FR_MIN=-75,FR_D=57.29578;   // 開始抬腳跟、最多勾幾度
const frInv=q=>[-q[0],-q[1],-q[2],q[3]];
// 這樣擺的話腳踝勾幾度（負的＝踮腳）
export function ankleBend(H,g,fq,a,c,toe,sole){const t=gmRot(fq,toe),A=[g.b[0]-t[0],g.b[1]+sole-t[1],g.b[2]-t[2]],v=[A[0]-H[0],A[1]-H[1],A[2]-H[2]],l=Math.hypot(v[0],v[1],v[2])||1,d=clamp(l,Math.abs(a-c)+2,(a+c)*.998);v[0]/=l;v[1]/=l;v[2]/=l;
  const k=g.k,o=k[0]*v[0]+k[1]*v[1]+k[2]*v[2],P=[k[0]-v[0]*o,k[1]-v[1]*o,k[2]-v[2]*o],n=Math.hypot(P[0],P[1],P[2])||1,x=(a*a-c*c+d*d)/(2*d),y=Math.sqrt(Math.max(0,a*a-x*x))/n,s=[v[0]*(d-x)-P[0]*y,v[1]*(d-x)-P[1]*y,v[2]*(d-x)-P[2]*y],S=gmRot(frInv(fq),s);return Math.atan2(-S[2],-S[1])*FR_D;}
// 回傳改好的 g（沒超過就原樣回傳）。腳跟抬起來，小腿會再往前倒一點，所以來回修幾次
export function footRoll(H,g,a,c,toe,sole){const e0=ankleBend(H,g,g.fq,a,c,toe,sole);if(e0<FR_MIN){let f=0,fq=g.fq,e=e0;for(let i=0;i<4;i++){let d=e-FR_MIN;if(d<-180)d+=360;f=clamp(f+d*1.1,-125,20);fq=gmMul(g.fq,gmAx(1,0,0,f));e=ankleBend(H,g,fq,a,c,toe,sole);}return{...g,fq};}if(e0<=FR_FREE)return g;const want=FR_FREE+(FR_MAX-FR_FREE)*(1-Math.exp(-(e0-FR_FREE)/(FR_MAX-FR_FREE)));let f=0,fq=g.fq,e=e0;
  for(let i=0;i<4;i++){f=clamp(f+(e-want)*1.1,0,g.b[1]>24?120:70);fq=gmMul(g.fq,gmAx(1,0,0,f));e=ankleBend(H,g,fq,a,c,toe,sole);}
  return{...g,fq,to:clamp((g.to||0)+f/FR_D*gmSm(24,9,g.b[1]),-.3,1)};}
