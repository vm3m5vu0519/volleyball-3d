# 會動的立繪：替每張立繪做一張小的動作圖（跟立繪同比例、高 512，PNG）。遊戲用它決定每個地方動多少（src/ui/liveArt.js）。
#   R＝頭髮會甩多少（髮根 0、髮尾 255）　G＝頭（轉頭時跟著動的範圍，脖子以下漸漸變 0）
#   用法：python tools/chara/live-map.py [代號…]　輸出 skins/_temp/art/live/<代號>.png，檢查圖 out/live/check.png
# 頭髮用顏色找：從臉正上方取髮色，再加每個人髮尾的顏色，只留跟頭頂連在一起的那塊。
import json,re,sys,os
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
import glob
src='\n'.join(open(f,encoding='utf8').read() for f in glob.glob('src/data/chars/*.js') if not f.endswith('index.js'))
A={}
for m in re.finditer(r"\bid:'(\w+)'.*?url:'([^']+)',w:(\d+),h:(\d+),face:\[([^\]]+)\],\s*expr:\{url:'([^']+)',box:\[([^\]]+)\]",src,re.S):
  A[m[1]]=dict(url=m[2],face=[float(x) for x in m[5].split(',')],box=[float(x) for x in m[7].split(',')])
# c＝髮尾、內層的顏色；tol＝顏色差多少以內算頭髮；box＝頭髮可能在的範圍（量格線框的，佔圖寬、圖高），衣服跟頭髮同色的人靠它分開；drop＝被手臂袖子擋住又露出來的那段，從哪個高度才開始動
X={'haru':dict(c=['#ff8a3a','#f0701a'],tol=20,box=[[.3,0,.8,0,.8,.165,.62,.165,.55,.17,.35,.172]]),
 'mio':dict(c=['#5ab4ff','#8fd0ff','#1c2f6a'],tol=24,box=[[.26,0,.75,0,.78,.23,.64,.18,.6,.165,.43,.165,.4,.2,.27,.24],[0,.365,.28,.365,.29,.5,0,.5],[.72,.37,1,.37,1,.52,.72,.52]],drop=.36),
 'ran':dict(c=['#5fd8b0','#8fe8cc','#3aa88a'],tol=24,box=[[.25,0,.75,0,.9,.27,1,.3,1,.46,.7,.45,.61,.36,.63,.33,.68,.27,.72,.2,.62,.17,.57,.25,.5,.18,.36,.18,.32,.25,.22,.25],[0,.25,.2,.25,.2,.33,.22,.4,0,.43]]),
 'momo':dict(c=['#ff8ac0','#f7b8d8','#f06aa8'],tol=22,box=[[.27,0,.8,0,.8,.125,.76,.185,.7,.2,.62,.2,.55,.17,.5,.195,.44,.175,.27,.17]]),
 'jin':dict(c=['#c02030','#f4f4f4'],tol=22,box=[[.33,0,.75,0,.73,.13,.66,.155,.57,.13,.45,.13,.4,.15,.33,.11]]),
 'sora':dict(c=['#2f7dff','#1b4fd8'],tol=24,box=[[.47,0,.86,0,.86,.15,.72,.165,.47,.165]]),'nagi':dict(c=['#8a6248'],tol=22,box=[[.36,0,.75,0,.75,.165,.6,.168,.52,.15,.43,.168,.36,.14]]),
 'hikari':dict(c=['#e8c890'],tol=22,box=[[.32,0,.74,0,.74,.16,.32,.16]]),'akane':dict(c=['#ff8a4a','#d85a20','#a84028'],tol=26,box=[[.4,0,.73,0,.73,.17,.62,.19,.5,.185,.45,.18,.38,.2,.36,.22,.24,.225,.25,.34,.1,.36,.1,.24,.2,.15]]),
 'yuki':dict(c=['#c8b8f0','#9a88d8'],tol=22,box=[[.3,0,.68,0,.68,.155,.55,.16,.43,.155,.3,.16],[.55,.15,.66,.15,.62,.3,.59,.34,.545,.34,.545,.25]]),
 'gaku':dict(c=['#a8a4b0'],tol=18,box=[[.28,0,.64,0,.64,.11,.55,.1,.3,.08]]),'saku':dict(c=['#e8d8a8'],tol=20,box=[[.34,0,.64,0,.64,.11,.6,.125,.34,.125]])}
def lab(rgb):
  c=np.where(rgb>.04045,((rgb+.055)/1.055)**2.4,rgb/12.92)@np.array([[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]]);c=c/np.array([.9505,1,1.089])
  f=np.where(c>.008856,np.cbrt(c),7.787*c+16/116);return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in(1,3,5)])
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
ids=sys.argv[1:] or list(A);tiles=[]
for k in ids:
  a=A[k];o=X.get(k,dict(c=[],tol=16,box=[[0,0,1,0,1,.2,0,.2]]));im=Image.open(a['url']).convert('RGBA');H=512;W=round(im.width*H/im.height);q=np.asarray(im.resize((W,H),Image.LANCZOS))/255.
  al=q[...,3];L=lab(q[...,:3]);yy,xx=np.mgrid[0:H,0:W];fx,fy=a['face'][0]*W,a['face'][1]*H;b=a['box'];bx,by,bw,bh=b[0]*W,b[1]*H,b[2]*W,b[3]*H
  top=np.argmax(al[:,int(fx)-3:int(fx)+4].max(1)>.6);R=max(bw*.62,fy+bh*.5-top)            # 頭的大小：頭頂到下巴的一半多
  seed=(al>.9)&(yy>top+3)&(yy<by-1)&(abs(xx-fx)<bw*.5);S=L[seed]
  cs=S[np.random.RandomState(1).choice(len(S),6)];            # 髮色分六群
  for _ in range(12):
    n=np.argmin(((S[:,None]-cs[None])**2).sum(-1),1);cs=np.array([S[n==i].mean(0) if (n==i).any() else cs[i] for i in range(6)])
  P=np.vstack([cs]+[lab(hx(c)[None]) for c in o['c']]);d=np.sqrt((((L[:,:,None]-P[None,None])*np.array([.55,1,1]))**2).sum(-1)).min(-1)
  pm=Image.new('L',(W,H));[ImageDraw.Draw(pm).polygon([(p[i]*W,p[i+1]*H) for i in range(0,len(p),2)],fill=255) for p in o['box']];inb=np.asarray(pm)>0
  hair=(d<o['tol'])&(al>.35)&inb
  face=((xx-(bx+bw/2))/(bw*.56))**2+((yy-(by+bh*.45))/(bh*.95))**2<1;hair&=~(face&(d>o['tol']*.5))
  hair=nd.binary_opening(hair,iterations=1)|(hair&(yy<fy));lb,n=nd.label(hair);sz=nd.sum(hair,lb,range(n+1));hair&=sz[lb]>40;hair=nd.binary_closing(hair,iterations=2)
  # 髮根→髮尾：離頭頂中心越遠動越多；瀏海只動一點
  cx,cy=fx,(top+fy)/2;r=np.hypot(xx-cx,(yy-cy)*np.where(yy>cy,1,1.4));ln=max(R*1.1,np.percentile(r[hair],98)) if hair.any() else R
  w=np.clip((r-R*.55)/(ln-R*.55),0,1)**1.15*hair
  if 'drop' in o:w=np.where(yy>o['drop']*H,np.clip((yy/H-o['drop'])/.13,0,1)**1.2*hair,w*.5)
  w*=np.clip(ln/H/.36,.42,1)                                  # 短髮甩得少、長髮甩得多
  fr=face*1.;w*=1-.8*nd.gaussian_filter(fr,4)
  # 往輪廓外延伸：髮尾擺到原本空白的地方時，那裡也要知道自己該動多少；離頭髮越遠越少
  dist,ix=nd.distance_transform_edt(~hair,return_indices=True);w=w[ix[0],ix[1]]*np.where((al<.35)|hair,1-sm(8,22,dist),1-sm(0,9,dist));w=nd.gaussian_filter(w,2.6)
  # 靠在身體旁邊的長髮：貼著身體的地方不動、離身體越遠越自由，不然推頭髮會把大腿、手臂一起推歪
  if ln/H>.3:body=nd.binary_opening((al>.5)&~nd.binary_dilation(hair,iterations=1)&(yy>by+bh),iterations=2);w*=sm(1,15,nd.distance_transform_edt(~body));w=nd.gaussian_filter(w,1.5)*(1-body)
  chin=by+bh*1.02;g=1-sm(chin-bh*.1,chin+bh*.75,yy);g=np.maximum(g,nd.gaussian_filter(hair*1.,6)*(1-sm(chin,chin+bh*3,yy)))
  M=np.stack([w,g,np.zeros_like(w)],-1);Image.fromarray((np.clip(M,0,1)*255).astype('u1')).save(f'skins/_temp/art/live/{k}.png',optimize=True)
  v=(q[...,:3]*al[...,None]+(1-al[...,None])*.92);v2=v*.45+.55*np.stack([w,g*.5,hair*.6],-1);t=Image.fromarray((np.hstack([v,v2])*255).astype('u1')).crop((0,0,W*2,H));ImageDraw.Draw(t).text((3,3),k,fill='red');tiles.append(t)
  print(k,'頭髮佔',round(hair.mean()*100,1),'%',os.path.getsize(f'skins/_temp/art/live/{k}.png')//1024,'KB')
c=4;Wm=max(t.width for t in tiles);s=Image.new('RGB',(Wm*c,512*(-(-len(tiles)//c))),'white')
for i,t in enumerate(tiles):s.paste(t,(i%c*Wm,i//c*512))
os.makedirs('out/live',exist_ok=True);s.save('out/live/check.png')
