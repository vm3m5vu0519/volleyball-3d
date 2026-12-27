// 音效的基本工具：直接在陣列上算波形（不用 WebAudio 節點，所以在 Node 也能跑、能量測）
// 一個音效＝好幾層疊起來。每一層是一個小工作（ops），可以分好幾次算完，不會讓畫面頓一下

export const dspRng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// 濾波係數（RBJ 公式）
function dspCoef(type,f,q,sr){const w=2*Math.PI*Math.min(f,sr*.45)/sr,c=Math.cos(w),a=Math.sin(w)/(2*q),n=1/(1+a);
  if(type==='lowpass')return[(1-c)/2*n,(1-c)*n,(1-c)/2*n,-2*c*n,(1-a)*n];
  if(type==='highpass')return[(1+c)/2*n,-(1+c)*n,(1+c)/2*n,-2*c*n,(1-a)*n];
  return[a*n,0,-a*n,-2*c*n,(1-a)*n];}
// 音量變化：att 秒直線升起，之後每 dec 秒剩 37%；hold＝先撐住多久再開始變小
const dspEnv=(i,A,D,H)=>i<A?i/A:Math.exp(-Math.max(0,i-A-H)/D);

// 開一個音效：sr 取樣率、sec 長度、seed 亂數種子。回傳的物件有各種「加一層」的方法，最後 end(峰值) 收尾
export function dspNew(sr,sec,seed){const N=Math.ceil(sr*sec),out=new Float32Array(N),R=dspRng(seed),ops=[];
  const span=(t,dec,hold)=>{const a=Math.max(0,Math.round(t*sr));return[a,Math.min(N,a+Math.ceil((hold+dec*7+.02)*sr))];};
  const c={sr,out,R,ops,
    v:(x,p=.06)=>x*(1+(R()*2-1)*p),   // 加一點隨機
    // 一段濾過的雜訊；f1＝頻率慢慢移到哪裡；trem＝[每秒抖幾次, 抖多深]
    noise({t=0,f=1000,f1=0,ft=.1,q=.7,type='bandpass',g=1,att=.001,dec=.03,hold=0,trem=null,pole2=false}){const s0=R()*4294967296|0;ops.push(()=>{const[a,z]=span(t,dec,hold),r=dspRng(s0),A=Math.max(1,att*sr),D=dec*sr,H=hold*sr;let k=dspCoef(type,f,q,sr),x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,w1=0,w2=0;
      for(let i=a;i<z;i++){const j=i-a;if(f1&&!(j&63))k=dspCoef(type,f1+(f-f1)*Math.exp(-j/(ft*sr)),q,sr);const x=r()*2-1;let y=k[0]*x+k[1]*x1+k[2]*x2-k[3]*y1-k[4]*y2;x2=x1;x1=x;y2=y1;y1=y;
        if(pole2){const m=k[0]*y+k[1]*u1+k[2]*u2-k[3]*w1-k[4]*w2;u2=u1;u1=y;w2=w1;w1=m;y=m;}
        out[i]+=y*g*dspEnv(j,A,D,H)*(trem?1-trem[1]*(.5+.5*Math.sin(j/sr*trem[0]*6.2832)):1);}});return c;},
    // 一個音；f→f1 滑動（ft 秒滑掉大部分）。wave：sin／tri／saw。vib＝[每秒幾次, 多深(比例)]。lp＝[開始, 最亮, 收尾, 幾秒到最亮]（saw 用的明暗變化）
    tone({t=0,f=220,f1=0,ft=.03,g=1,att=.002,dec=.1,hold=0,wave='sin',vib=null,lp=null}){const p0=wave==='saw'?R():0;ops.push(()=>{const[a,z]=span(t,dec,hold),A=Math.max(1,att*sr),D=dec*sr,H=hold*sr;let p=p0,x1=0,x2=0,y1=0,y2=0,k=null;
      for(let i=a;i<z;i++){const j=i-a;let q=f1?f1+(f-f1)*Math.exp(-j/(ft*sr)):f;if(vib)q*=1+vib[1]*Math.sin(j/sr*vib[0]*6.2832)*Math.min(1,j/(sr*.12));const d=q/sr;p+=d;p-=Math.floor(p);let y;
        if(wave==='saw'){y=2*p-1;if(p<d){const e=p/d;y-=e+e-e*e-1;}else if(p>1-d){const e=(p-1)/d;y-=e*e+e+e+1;}   // 修掉鋸齒波轉角的刺耳雜音
          if(lp){if(!(j&63)){const s=j/sr;k=dspCoef('lowpass',s<lp[3]?lp[0]+(lp[1]-lp[0])*s/lp[3]:lp[2]+(lp[1]-lp[2])*Math.exp(-(s-lp[3])/(dec+hold*.5)),.8,sr);}const x=y;y=k[0]*x+k[1]*x1+k[2]*x2-k[3]*y1-k[4]*y2;x2=x1;x1=x;y2=y1;y1=y;}}
        else y=wave==='tri'?Math.asin(Math.sin(p*6.28318))*.6366:Math.sin(p*6.28318);
        out[i]+=y*g*dspEnv(j,A,D,H);}});return c;},
    // 敲擊的共鳴：每個 [頻率, 音量, 衰減秒數] 是一個會自己停下來的震動（球殼、木地板、金屬、鈴）
    modes({t=0,f=1,L,g=1,jit=.012}){for(const[m,mg,md]of L){const w=2*Math.PI*f*m*(1+(R()*2-1)*jit)/sr;if(w>2.8)continue;ops.push(()=>{const[a,z]=span(t,md,0),r=Math.exp(-1/(md*sr)),k=2*r*Math.cos(w),r2=r*r;let y2=0,y1=r*Math.sin(w)*mg*g;for(let i=a+1;i<z;i++){out[i]+=y1;const y=k*y1-r2*y2;y2=y1;y1=y;}});}return c;},
    // 鈴、木琴類：用一個音去抖另一個音（FM），idx 越大越亮
    fm({t=0,f=440,r=2,idx=2,id=.08,g=1,att=.002,dec=.3,hold=0,f1=0,ft=.05}){ops.push(()=>{const[a,z]=span(t,dec,hold),A=Math.max(1,att*sr),D=dec*sr,H=hold*sr;let p=0,m=0;for(let i=a;i<z;i++){const j=i-a,q=(f1?f1+(f-f1)*Math.exp(-j/(ft*sr)):f)/sr;p+=q;m+=q*r;if(p>1)p-=1;m-=Math.floor(m);out[i]+=Math.sin(p*6.28318+idx*Math.exp(-j/(id*sr))*Math.sin(m*6.28318))*g*dspEnv(j,A,D,H);}});return c;},
    // 推一點飽和：讓低音在小喇叭上也聽得到，重擊更有「爆」的感覺
    drive(k){ops.push(()=>{const m=Math.tanh(k);for(let i=0;i<N;i++)out[i]=Math.tanh(out[i]*k)/m;});return c;},
    // 回聲：[延遲秒, 音量]
    echo(L){ops.push(()=>{for(const[d,g]of L){const n=Math.round(d*sr);for(let i=N-1;i>=n;i--)out[i]+=out[i-n]*g;}});return c;},
    // 收尾：去掉直流、頭尾淡入淡出（不會有喀嚓聲）、峰值調到 pk
    end(pk=.9){ops.push(()=>{const r=Math.exp(-2*Math.PI*22/sr);let x1=0,y1=0,m=0;const F=Math.min(N>>2,Math.round(sr*.012)),I=Math.round(sr*.0003);for(let i=0;i<N;i++){const x=out[i],y=x-x1+r*y1;x1=x;y1=y;const e=(i<I?i/I:1)*(i>=N-F?(N-1-i)/F:1);out[i]=y*e;const b=Math.abs(out[i]);if(b>m)m=b;}if(m>0){m=pk/m;for(let i=0;i<N;i++)out[i]*=m;}});return c;}};
  return c;}
