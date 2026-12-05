// 大招演出（cut-in）：只用網頁元素和 CSS 動畫，不碰 3D 場景；遊戲和角色工作室共用
// mini:true＝精簡版（側邊小標籤）
// playCutin({name:角色名, skill:技能名, col:主色, col2:副色, tag:小字, style, dur, img:角色特寫圖（可以沒有）, art:立繪（data/lobbyArt.js 的一筆，有的話優先用，照 face 裁成頭肩特寫）, right:從右邊進場})
let host=null;
const CSS=`
.cutin{position:fixed;left:0;right:0;top:80%;height:min(21vh,180px);transform:translateY(-50%);z-index:60;pointer-events:none;overflow:hidden;
  clip-path:polygon(0 18%,100% 0,100% 82%,0 100%);animation:ciBand var(--d) cubic-bezier(.2,.9,.2,1) both;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif}
.cutin .ciBg{position:absolute;inset:0;background:linear-gradient(100deg,#07070d 0%,#12121e 38%,var(--c) 39%,var(--c) 41%,#12121e 42%,#07070d 100%)}
.cutin.burst .ciBg{background:repeating-conic-gradient(from 0deg at 72% 50%,#0a0a14 0deg 5deg,#3a3a4a 5deg 7deg)}
.cutin .ciLines{position:absolute;inset:-20% 0;background:repeating-linear-gradient(90deg,transparent 0 46px,rgba(255,255,255,.09) 46px 49px,transparent 49px 120px);transform:skewX(-24deg);animation:ciLines .35s linear infinite}
.cutin .ciEdge{position:absolute;left:0;right:0;height:5px;background:var(--c);box-shadow:0 0 18px var(--c)}.cutin .ciEdge.t{top:9%;transform:rotate(-2.2deg)}.cutin .ciEdge.b{bottom:9%;transform:rotate(-2.2deg)}
.cutin .ciImg{position:absolute;top:-8%;bottom:-8%;right:6%;aspect-ratio:1;background-size:cover;background-position:center;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 22%,#000 78%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 22%,#000 78%,transparent 100%);
  animation:ciImg var(--d) cubic-bezier(.1,.9,.2,1) both;filter:contrast(1.1) saturate(1.15)}
.cutin .ciTxt{position:absolute;left:7%;top:50%;transform:translateY(-50%) skewX(-10deg);animation:ciTxt var(--d) cubic-bezier(.1,.9,.2,1) both;text-shadow:0 3px 0 #000,0 0 22px rgba(0,0,0,.8)}
.cutin .ciTag{display:inline-block;font-size:clamp(12px,1.6vw,18px);font-weight:900;letter-spacing:.3em;color:#000;background:var(--c2);padding:2px 12px;text-shadow:none}
.cutin .ciSk{font-size:clamp(34px,7vw,92px);font-weight:900;font-style:italic;line-height:1.05;color:#fff;-webkit-text-stroke:2px #000;paint-order:stroke fill;letter-spacing:.04em}
.cutin .ciSk::first-letter{color:var(--c)}
.cutin .ciNm{font-size:clamp(14px,2.2vw,26px);font-weight:900;color:var(--c);letter-spacing:.12em}
.cutin .ciFlash{position:absolute;inset:0;background:#fff;animation:ciFlash var(--d) linear both}
.cutin.right .ciImg{right:auto;left:6%}.cutin.right .ciTxt{left:auto;right:7%;text-align:right}
.cutin.right{clip-path:polygon(0 0,100% 18%,100% 100%,0 82%)}.cutin.right .ciEdge{transform:rotate(2.2deg)}
/* 立繪特寫：透明底，比 3D 特寫大一點、往上多露一點，不加左右漸層以外的濾鏡 */
.cutin .ciImg.art{top:-14%;bottom:-14%;background-repeat:no-repeat;background-size:var(--bw) auto;background-position:var(--bx) var(--by);filter:drop-shadow(0 0 10px rgba(0,0,0,.6));-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 12%,#000 88%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 12%,#000 88%,transparent 100%)}
.cutin.mini .ciImg.art{top:0;bottom:0}
/* 精簡版：畫面側邊的小標籤，不擋球場中央（隊友、對手發動，或多人連線時用） */
.cutin.mini{top:15%;left:0;right:auto;width:min(430px,48vw);height:84px;transform:none;clip-path:polygon(0 0,100% 0,calc(100% - 28px) 100%,0 100%);animation:ciMini var(--d) cubic-bezier(.2,.9,.2,1) both}
.cutin.mini.right{left:auto;right:0;clip-path:polygon(28px 0,100% 0,100% 100%,0 100%);animation-name:ciMiniR}
.cutin.mini .ciBg{background:linear-gradient(90deg,#07070d,#1a1a2a)}.cutin.mini .ciEdge.t{display:none}.cutin.mini .ciEdge.b{bottom:0;transform:none;height:4px}
.cutin.mini .ciImg{top:0;bottom:0;left:0;right:auto;animation:none;-webkit-mask-image:linear-gradient(90deg,#000 60%,transparent);mask-image:linear-gradient(90deg,#000 60%,transparent)}
.cutin.mini.right .ciImg{left:auto;right:0;-webkit-mask-image:linear-gradient(270deg,#000 60%,transparent);mask-image:linear-gradient(270deg,#000 60%,transparent)}
.cutin.mini .ciTxt{left:96px;right:auto;animation:none;transform:translateY(-50%) skewX(-10deg)}.cutin.mini.right .ciTxt{left:auto;right:96px}
.cutin.mini .ciLines,.cutin.mini .ciFlash{display:none}.cutin.mini .ciTag{font-size:10px;padding:0 8px;letter-spacing:.2em}.cutin.mini .ciSk{font-size:28px;-webkit-text-stroke:1px #000}.cutin.mini .ciNm{font-size:13px}
@keyframes ciMini{0%{transform:translateX(-100%)}12%{transform:translateX(0)}86%{transform:translateX(0);opacity:1}100%{transform:translateX(-100%);opacity:0}}
@keyframes ciMiniR{0%{transform:translateX(100%)}12%{transform:translateX(0)}86%{transform:translateX(0);opacity:1}100%{transform:translateX(100%);opacity:0}}
@keyframes ciBand{0%{opacity:0;transform:translateY(-50%) scaleY(.05)}8%{opacity:1;transform:translateY(-50%) scaleY(1.06)}14%{transform:translateY(-50%) scaleY(1)}86%{opacity:1;transform:translateY(-50%) scaleY(1)}100%{opacity:0;transform:translateY(-50%) scaleY(.02)}}
@keyframes ciImg{0%{transform:translateX(60%) scale(1.25);opacity:0}16%{transform:translateX(0) scale(1.08);opacity:1}86%{transform:translateX(-5%) scale(1.12);opacity:1}100%{transform:translateX(-40%) scale(1.12);opacity:0}}
@keyframes ciTxt{0%{transform:translate(-80%,-50%) skewX(-10deg);opacity:0}18%{transform:translate(0,-50%) skewX(-10deg);opacity:1}86%{transform:translate(3%,-50%) skewX(-10deg);opacity:1}100%{transform:translate(60%,-50%) skewX(-10deg);opacity:0}}
@keyframes ciFlash{0%{opacity:.9}12%{opacity:0}100%{opacity:0}}
@keyframes ciLines{to{background-position:-120px 0}}
@media (prefers-reduced-motion:reduce){.cutin .ciLines{animation:none}}
`;
// 第一次放演出時，瀏覽器要現場排版大字（粗斜體、描邊的中文）、建立動畫圖層，實測那一格多卡 80～100 毫秒。
// 比賽開始、發球前先用幾乎透明的演出跑一次（大小兩種、所有技能名稱的字），真正發動時就不會頓。
export function cutinWarm(names){for(const mini of [false,true]){const el=playCutin({skill:names||'技能',name:'熱身',dur:.5,mini,style:mini?'slash':'burst'});el.style.opacity='.01';}}
export function playCutin(o){
  if(!host){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);host=document.createElement('div');document.body.appendChild(host);}
  const d=Math.max(.5,+o.dur||1.25),el=document.createElement('div');el.className='cutin '+(o.style==='burst'?'burst':'slash')+(o.right?' right':'')+(o.mini?' mini':'');
  el.style.setProperty('--c',o.col||'#ffd400');el.style.setProperty('--c2',o.col2||'#ffffff');el.style.setProperty('--d',d+'s');
  el.innerHTML='<div class="ciBg"></div><div class="ciLines"></div><div class="ciImg"></div><div class="ciEdge t"></div><div class="ciEdge b"></div><div class="ciTxt"><span class="ciTag"></span><div class="ciSk"></div><div class="ciNm"></div></div><div class="ciFlash"></div>';
  const q=c=>el.querySelector(c);q('.ciTag').textContent=o.tag||'SKILL';q('.ciSk').textContent=o.skill||'';q('.ciNm').textContent=o.name||'';
  const im=q('.ciImg'),A=o.art;
  if(A&&A.url&&A.face){const b=A.face[2]*A.h,l=A.face[0]*A.w-b/2,t=A.face[1]*A.h-b*.42;im.classList.add('art');im.style.backgroundImage=`url(${A.url})`;
    im.style.setProperty('--bw',(A.w/b*100).toFixed(1)+'%');im.style.setProperty('--bx',(l/(A.w-b)*100).toFixed(1)+'%');im.style.setProperty('--by',(t/(A.h-b)*100).toFixed(1)+'%');}
  else if(o.img)im.style.backgroundImage=`url(${o.img})`;else im.remove();
  host.appendChild(el);setTimeout(()=>el.remove(),d*1000+80);return el;}
