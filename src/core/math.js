// 數學小工具：clamp、lerp、角度內插、亂數


export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));export const rnd=Math.random;export const pick=a=>a[rnd()*a.length|0];export const lerp=(a,b,t)=>a+(b-a)*t;
export function angLerp(a,b,t){let d=((b-a)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;return a+d*t;}
export function angDiff(a,b){return((b-a)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;}
