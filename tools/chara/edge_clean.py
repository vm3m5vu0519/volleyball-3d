# 頭髮顏色深的人（DARK）用「扣掉白底」：頭髮框裡靠外側的像素照它混到多少白底變透明，細髮絲留著；其他人用下面的做法。
# 立繪去背的白邊和鋸齒清乾淨：外圈幾個像素如果比裡面亮很多（原圖的白底滲進來），就換成裡面的顏色；邊緣往內收一點再抹順。
#   白頭髮、白衣服裡面本來就是白的，不會被改。用法：python tools/chara/edge_clean.py <來源資料夾> <輸出資料夾> [代號…]
import sys,glob,os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
# 頭髮在哪裡：跟 live-map.py 量的框一樣（從那支檔案讀，不寫兩份）
_t=open('tools/chara/live-map.py',encoding='utf8').read();_e={};exec(_t[_t.index("X={'haru'"):_t.index('def lab(')],_e);BOX={k:v['box'] for k,v in _e['X'].items()}
HOLE={'haru':[(.32,.246,.375,.232,.425,.219,.428,.279,.395,.266)]}
DARK=('mio','ran','sora','akane')
BOX['akane']=[[.05,.07,.5,.0,.47,.12,.42,.17,.36,.21,.25,.23,.25,.34,.05,.36]]   # 橘髮和膚色都在橘↔白中間，分不開：只處理馬尾
BOX['mio']=[[.26,0,.75,0,.76,.165,.72,.17,.6,.13,.43,.13,.4,.17,.3,.2,.26,.2],BOX['mio'][1],BOX['mio'][2]]   # 不含肩膀
FACE={'mio':(.53,.12,.17,.055),'ran':(.46,.14,.16,.055),'sora':(.655,.125,.1,.05),'akane':(.59,.14,.13,.06)}
def unwhite(rgb,a,k,s):
  from PIL import ImageDraw
  H,W=a.shape;pm=Image.new('L',(W,H));[ImageDraw.Draw(pm).polygon([(p[i]*W,p[i+1]*H) for i in range(0,len(p),2)],fill=255) for p in BOX[k]];box=np.asarray(pm)>0
  solid=a>.5;d=nd.distance_transform_edt(solid);lum=rgb@np.array([.3,.59,.11],np.float32);sat=rgb.max(-1)-rgb.min(-1)
  o=box&(d>0)&(d<4)&(sat<.12)&(lum>.7);bg=np.median(rgb[o],0) if o.sum()>50 else np.array([.95,.95,.96])
  fg=box&solid&(np.linalg.norm(rgb-bg,axis=-1)>.5);g=7*s;w=nd.gaussian_filter(fg.astype(np.float32),g);ref=np.stack([nd.gaussian_filter(rgb[...,c]*fg,g) for c in range(3)],-1)/np.maximum(w,1e-4)[...,None]
  v=bg-ref;al=((bg-rgb)*v).sum(-1)/np.maximum((v*v).sum(-1),.02);res=np.linalg.norm(rgb-(al[...,None]*ref+(1-al[...,None])*bg),axis=-1);al=np.clip((al-.10)/.62,0,1);fx,fy,fw,fh=FACE[k];yy,xx=np.mgrid[0:H,0:W];okc=(res<.13)&(((xx/W-fx)/fw)**2+((yy/H-fy)/fh)**2>1)
  # 只動「從外面連進來」的白，跟頭髮縫裡幾乎就是白底的小塊；頭髮上的反光不碰
  hi=(al<.75)&box&solid&okc;lb,_=nd.label(hi|~solid,np.ones((3,3)));out=np.isin(lb,np.unique(lb[~solid]));gap=nd.binary_dilation((np.linalg.norm(rgb-bg,axis=-1)<.07)&box&solid&(d<46*s),iterations=2)
  m=((hi&out&(d<40*s))|(hi&gap)|((d<2.5)&box&solid&okc))&(w>.02);A=np.where(m,np.minimum(a,al),a);aa=np.maximum(al,.02)[...,None];c=np.clip((rgb-(1-aa)*bg)/aa,0,1);c=np.where((al<.5)[...,None],ref,c)
  return np.where(m[...,None],c,rgb),A
src,dst=sys.argv[1:3];ids=sys.argv[3:]
for f in sorted(glob.glob(src+'/*.webp')):
  k=os.path.basename(f)[:-5]
  if ids and k not in ids:continue
  im=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255;rgb=im[...,:3].copy();a=im[...,3];s=im.shape[0]/1600
  solid=a>.5;d=nd.distance_transform_edt(solid);R=5.5*max(.8,s)
  lum=rgb@np.array([.3,.59,.11],np.float32);sat=rgb.max(-1)-rgb.min(-1)
  # 每個外圈像素對應到往內約 6 像素的顏色（取裡面那圈的平均，避免抓到單一高光）
  inner=d>R;w=inner.astype(np.float32);G=1.6
  _,ix=nd.distance_transform_edt(~inner,return_indices=True);bl=np.stack([nd.gaussian_filter(rgb[...,c]*w,G) for c in range(3)],-1)/np.maximum(nd.gaussian_filter(w,G),1e-4)[...,None];ref=bl[ix[0],ix[1]];rl=ref@np.array([.3,.59,.11],np.float32)
  far=np.hypot(ix[0]-np.arange(im.shape[0])[:,None],ix[1]-np.arange(im.shape[1])[None])
  ring=(d<=R)&(a>.02)&(far<R*3)
  # 細髮絲（整條都在外圈裡、找不到裡面）：只在很白、旁邊又是深色頭髮時壓暗
  t=np.clip((lum-rl-.10)/.18,0,1)*np.clip((.34-sat)/.14,0,1)*np.clip((R+1-d)/2,0,1)*ring
  rgb=rgb*(1-t[...,None])+ref*t[...,None]
  # 邊緣抹順：以 0.5 的輪廓為準，平滑後往內收約 0.7 像素
  sd=np.where(solid,d-.5,-(nd.distance_transform_edt(~solid)-.5));sm=nd.gaussian_filter(sd,.9*max(.8,s));A=np.clip(sm-.7*s+.5,0,1);A=np.minimum(np.where(d>4,a,A),np.where(solid|(sd>-1.5),1,0));A=np.where(d>4,a,A)
  # 手臂和身體中間沒挖乾淨的底色（座標是佔圖寬、圖高）
  for q in HOLE.get(k,[]):
    from PIL import ImageDraw as D3;pm=Image.new('L',(a.shape[1],a.shape[0]));D3.Draw(pm).polygon([(q[i]*a.shape[1],q[i+1]*a.shape[0]) for i in range(0,len(q),2)],fill=255);h_=(np.asarray(pm)>0)&((a<.98)|(lum>.45)&(sat<.17));A=A*(1-np.clip(nd.gaussian_filter(nd.binary_closing(h_,iterations=2).astype(np.float32),.8)*1.6,0,1))
  # 透明的地方也填上旁邊的顏色，縮放和推動時才不會混進白色
  if k in DARK:
    r2,a2=unwhite(im[...,:3].copy(),a,k,s);H_,W_=a.shape;from PIL import ImageDraw as D_;pm=Image.new('L',(W_,H_));[D_.Draw(pm).polygon([(p[i]*W_,p[i+1]*H_) for i in range(0,len(p),2)],fill=255) for p in BOX[k]];mx=nd.gaussian_filter((np.asarray(pm)>0).astype(np.float32),3);rgb=rgb*(1-mx[...,None])+r2*mx[...,None];A=A*(1-mx)+a2*mx;d=np.where(mx>.5,np.where(A>.35,9,0),d)
  _,jx=nd.distance_transform_edt(~((d>1.5)),return_indices=True);fill=rgb[jx[0],jx[1]];rgb=np.where((d<=1.5)[...,None],fill,rgb)
  out=np.concatenate([rgb,A[...,None]],-1);o=Image.fromarray((np.clip(out,0,1)*255+.5).astype('u1'),'RGBA');o.save(f'{dst}/{k}.webp',quality=90,method=6,exact=True)
  print(k,'換色',round(100*(t>.3).sum()/max(1,ring.sum()),1),'% 外圈',os.path.getsize(f'{dst}/{k}.webp')//1024,'KB')
