// 大招演出（cut-in）：只用網頁元素和 CSS 動畫，不碰 3D 場景；遊戲和角色工作室共用
import { liveArt } from './liveArt.js';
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
.cutin .ciTxt{position:absolute;left:7%;top:53%;transform:translateY(-50%) skewX(-10deg);animation:ciTxt var(--d) cubic-bezier(.1,.9,.2,1) both;text-shadow:0 3px 0 #000,0 0 22px rgba(0,0,0,.8)}
.cutin .ciTag{display:inline-block;font-size:clamp(11px,min(1.6vw,2.4vh),18px);font-weight:900;letter-spacing:.3em;color:#000;background:var(--c2);padding:2px 12px;text-shadow:none}
.cutin .ciSk{font-size:clamp(24px,min(6.4vw,7.8vh),80px);font-weight:900;font-style:italic;line-height:1.05;color:#fff;-webkit-text-stroke:2px #000;paint-order:stroke fill;letter-spacing:.04em}
.cutin .ciSk::first-letter{color:var(--c)}
.cutin .ciNm{font-size:clamp(12px,min(2.2vw,3.2vh),26px);font-weight:900;color:var(--c);letter-spacing:.12em}
.cutin .ciFlash{position:absolute;inset:0;background:#fff;animation:ciFlash var(--d) linear both}
.cutin.right .ciImg{right:auto;left:6%}.cutin.right .ciTxt{left:auto;right:7%;text-align:right}
.cutin.right{clip-path:polygon(0 0,100% 18%,100% 100%,0 82%)}.cutin.right .ciEdge{transform:rotate(2.2deg)}
/* 立繪特寫：透明底，比 3D 特寫大一點、往上多露一點，不加左右漸層以外的濾鏡 */
/* 底邊跟橫幅的下緣一樣是斜的 */
.cutinFig{position:fixed;right:5%;bottom:calc(20% - min(10.5vh,90px) + min(1.6vh,14px));height:min(38vh,340px);aspect-ratio:1.25;z-index:61;pointer-events:none;overflow:hidden;clip-path:polygon(0 0,100% 0,100% 94%,0 100%);animation:ciFig var(--d) cubic-bezier(.1,.9,.2,1) both}
.cutinFig.right{right:auto;left:5%;clip-path:polygon(0 0,100% 0,100% 100%,0 94%)}
@keyframes ciFig{0%{transform:translateX(40%);opacity:0}16%{transform:none;opacity:1}86%{transform:translateX(-2%);opacity:1}100%{transform:translateX(-14%);opacity:0}}
.cutin .ciImg.art{top:-14%;bottom:-14%;overflow:hidden;filter:none;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 12%,#000 88%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 12%,#000 88%,transparent 100%)}
.cutin.mini .ciImg.art{top:0;bottom:0}
.cutin .ciImg.svg{filter:none}.cutin .ciImg.svg svg{width:100%;height:100%;display:block}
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
export function cutinWarm(names){for(const mini of [false,true]){const el=playCutin({skill:names||'技能',name:'熱身',dur:.5,mini,style:mini?'slash':'burst'});el.style.setProperty('opacity','.01','important');}}   // 一定要 important：進出場動畫自己會改 opacity，一般的行內樣式會被動畫蓋掉，整條技能名就露出來（2026-12-26 新手試玩在教學第 2 課看到）
export function playCutin(o){
  if(!host){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);host=document.createElement('div');document.body.appendChild(host);}
  const d=Math.max(.5,+o.dur||1.25),el=document.createElement('div');el.className='cutin '+(o.style==='burst'?'burst':'slash')+(o.right?' right':'')+(o.mini?' mini':'');
  el.style.setProperty('--c',o.col||'#ffd400');el.style.setProperty('--c2',o.col2||'#ffffff');el.style.setProperty('--d',d+'s');
  el.innerHTML='<div class="ciBg"></div><div class="ciLines"></div><div class="ciImg"></div><div class="ciEdge t"></div><div class="ciEdge b"></div><div class="ciTxt"><span class="ciTag"></span><div class="ciSk"></div><div class="ciNm"></div></div><div class="ciFlash"></div>';
  const q=c=>el.querySelector(c);q('.ciTag').textContent=o.tag||'SKILL';q('.ciSk').textContent=o.skill||'';q('.ciNm').textContent=o.name||'';
  const im=q('.ciImg'),A=o.art;
  // 完整版：人從橫幅裡冒出來，頭和肩膀超出橫幅上緣、下面被橫幅切齊；精簡版是小方塊，拍頭肩
  const pos=(c,b,up)=>{const t=A.face[1]*A.h-b*up;c.style.cssText=`position:absolute;height:${(A.h/b*100).toFixed(1)}%;width:auto;max-width:none;left:50%;top:${(-t/b*100).toFixed(1)}%;translate:${(-A.face[0]*100).toFixed(1)}% 0`;return c;};
  if(A&&A.url&&A.face&&!o.mini){im.remove();const f=document.createElement('div');f.className='cutinFig'+(o.right?' right':'');f.style.setProperty('--d',d+'s');f.style.setProperty('--c',o.col||'#ffd400');f.appendChild(pos(liveArt(A),A.face[2]*A.h*1.12,.44));setTimeout(()=>f.remove(),d*1000+80);requestAnimationFrame(()=>host.appendChild(f));}
  else if(A&&A.url&&A.face){im.classList.add('art');im.appendChild(pos(liveArt(A),A.face[2]*A.h,.42));}   // 會動的立繪（liveArt.js）
  else if(o.svg){im.classList.add('svg');im.innerHTML=o.svg;}
  else if(o.img)im.style.backgroundImage=`url(${o.img})`;else im.remove();
  host.appendChild(el);setTimeout(()=>el.remove(),d*1000+80);return el;}
