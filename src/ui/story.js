// 劇情播放器（2026-12-07，暫時版）：蓋滿畫面的一層。立繪進出場、說話的人亮其他人暗、打字效果、選項、自動播、跳過、紀錄。
// 點一下或按空白鍵／Enter：字還在跑就先顯示整句，不然下一句；Esc＝跳過整段（選項的旗標不會立）。播完呼叫 done。
import { artById } from '../data/lobbyArt.js';
import { RIVAL_NICK, STORY_BEFORE, STORY_BG, STORY_RAR, STORY_TIP } from '../data/story.js';
import { SFX } from '../audio/synth.js';
import { chibiUrl } from '../data/lobbyArt.js';
import { aceBust, aceOf } from './aceArt.js';
import { emoArt, propArt, sceneArt, scenePre } from './sceneArt.js';
import { playReveal } from './reveal.js';
import { profCur } from '../model/profile.js';
import { ENT_LINE } from '../data/entrances.js';
import { ROLE } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { MATCH } from '../sim/modes/config.js';
import { storyIsTour, storyJoins, storyTour } from '../model/storyCast.js';
import { STP, saveSP, storyCond, storyHas, storySteps } from '../model/story.js';

export const STY={on:false,el:null,steps:[],i:0,done:null,id:'',extra:null,figs:{},typing:0,full:'',auto:false,autoT:0,log:[],wait:null};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q=c=>STY.el.querySelector(c);
function build(){const el=document.createElement('div');el.id='story';el.innerHTML='<div class="stCam"><div class="stBg"></div><div class="stFigs"></div></div><div class="stProp" hidden></div><div class="stCb" hidden></div><div class="stTitle" hidden></div><div class="stCh" hidden></div>'
  +'<div class="stBox"><b class="stName"></b><p class="stTxt"></p><i class="stMeE" hidden></i><i class="stNext">▼</i></div>'
  +'<div class="stBar"><button data-a="auto" aria-pressed="false">自動</button><button data-a="log">紀錄</button><button data-a="skip">跳過 ▶▶</button></div><div class="stLog" hidden></div>';
  el.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){e.stopPropagation();act(b.dataset.a);return;}
    const o=e.target.closest('.stOpt');if(o){e.stopPropagation();pick(+o.dataset.k);return;}
    if(e.target.closest('.stLog')){q('.stLog').hidden=true;return;}tap();});
  document.body.appendChild(el);return el;}
function onKey(e){if(!STY.on)return;if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!STY.wait)tap();else if(!e.repeat&&performance.now()-STY.chAt>450){const o=[...STY.el.querySelectorAll('.stOpt')],k=o.indexOf(document.activeElement);pick(k<0?0:k);}}else if(STY.wait&&/^Arrow(Up|Down)$/.test(e.key)){e.preventDefault();e.stopPropagation();const o=[...STY.el.querySelectorAll('.stOpt')],k=o.indexOf(document.activeElement);if(o.length)o[(k+(e.key==='ArrowDown'?1:o.length-1)+o.length)%o.length].focus();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}else e.stopPropagation();}
function act(a){if(a==='skip')finish();else if(a==='auto'){STY.auto=!STY.auto;q('[data-a=auto]').setAttribute('aria-pressed',STY.auto);if(STY.auto&&!STY.typing&&!STY.wait)next();}
  else if(a==='log'){const L=q('.stLog');L.innerHTML='<h4>對話紀錄<small>點一下關閉</small></h4>'+STY.log.map(x=>`<p><b>${esc(x[0])}</b>${esc(x[1])}</p>`).join('');L.hidden=!L.hidden;L.scrollTop=L.scrollHeight;}}
// 這段劇情是哪一所學校的：先看場景代號（hedi.pre → hedi），自訂或試播的才退回上一場比賽的學校
const stSchool=()=>SCHOOLS[String(STY.sid||'').split('.')[0]]||SCHOOLS[MATCH.school]||SCHOOLS.hedi;
// 對手的半身圖（2026-12-26，暫時版）：ui/aceArt.js 程式畫的，每一位王牌髮型、表情、球衣都不一樣
function rivalArt(w){const nm=RIVAL_NICK[w]||fill(w);for(const id in SCHOOLS)if(SCHOOLS[id].stars.some(x=>x.name===nm))return{rv:1,color:SCHOOLS[id].col,name:nm,school:SCHOOLS[id].name};return null;}
const figArt=w=>artById(w)||(w==='me'||w==='n'?null:rivalArt(w));
// 對這位王牌該怎麼打（一句）。資料裡的他／她照這位王牌改
export const aceTip=st=>{const t=STORY_TIP[(st.traits||[])[0]];return t?t.replace(/[他她](?!們)/g,aceOf(st.name).w.f?'她':'他'):'';};
// 把 {王牌} 這類代稱換成這一場對手抽到的王牌（沒有就留空）
function fill(t){if(!t||t.indexOf('{')<0)return t;const sc=stSchool(),st=(sc&&sc.stars&&sc.stars[0])||{},tr=TRAITS[(st.traits||[])[0]]||{};
  return t.replace(/{王牌}/g,st.name||'對手的王牌').replace(/{位置}/g,(ROLE[st.role]||{}).name||'').replace(/{特質說明}/g,ENT_LINE[(st.traits||[])[0]]||'很強').replace(/{對策}/g,aceTip(st)||'把自己的球打好，一分一分拿。').replace(/{特質}/g,tr.name||'王牌');}
const nameOf=w=>{w=fill(w);if(w==='me'){const pf=profCur();return pf?pf.name:'你';}if(w==='n')return'';const a=artById(w);return a?a.name:w;};
// 對手的畫風跟隊友的立繪不同，所以不站在一起：對手固定在右邊一塊學校顏色的斜色塊裡，這時隊友只留一位（最後說話的）在左邊
function vsSide(){const K=Object.keys(STY.figs),rv=K.find(k=>STY.figs[k].dataset.pos==='rv'),M=K.filter(k=>k!==rv);if(!M.includes(STY.mate))STY.mate=M[M.length-1]||'';STY.el.classList.toggle('vs',!!rv);STY.el.classList.toggle('vsm',!!rv&&!!M.length);for(const k of M)STY.figs[k].classList.toggle('on',k===STY.mate);}
function fig(w,pos){const a=figArt(w);if(!a)return;let f=STY.figs[w];if(a.rv)pos='rv';else STY.mate=w;
  if(!f){const used=Object.values(STY.figs).map(x=>x.dataset.pos);pos=pos||['left','right','center'].find(p=>!used.includes(p))||'center';
    for(const k in STY.figs)if(STY.figs[k].dataset.pos===pos){STY.figs[k].remove();delete STY.figs[k];}
    f=document.createElement('div');f.className='stFig'+(a.rv?' rv':'');f.dataset.pos=pos;f.style.setProperty('--lb',a.color);f.innerHTML=a.rv?`<div class="rvIn"><em>${esc(a.school.slice(0,1))}</em>${aceBust(a.name)}</div>`:`<img src="${a.url}" alt="">`;q('.stFigs').appendChild(f);STY.figs[w]=f;if(STY.act0[w]){doAct(w,STY.act0[w]);delete STY.act0[w];}face(f,a,w);}
  else if(pos&&f.dataset.pos!==pos){f.dataset.pos=pos;}
  vsSide();}
// 表情：立繪上疊一小塊臉（照 a.expr 的圖集；列＝表情，欄＝0 平常／1 閉眼／2 張嘴）。圖集載不到就不疊，維持原圖
function face(f,a,w){const x=a.expr;if(!x)return;const b=x.box,i=document.createElement('i');i.className='stFace';i.hidden=true;
  i.style.cssText=`left:${b[0]*100}%;top:${b[1]*100}%;width:${b[2]*100}%;height:${b[3]*100}%;background-image:url(${x.url});background-size:300% ${x.list.length*100}%`;
  f.appendChild(i);f._fc={el:i,x,row:Math.max(0,x.list.indexOf(STY.ex[w]||'')),col:-1,blink:performance.now()+1200+Math.random()*2500};
  const im=new Image();im.onload=()=>{i.hidden=false;faceDraw(f,0);};im.src=x.url;}
function faceDraw(f,col){const c=f._fc;if(!c)return;c.col=col;const n=c.x.list.length;c.el.style.backgroundPosition=`${col*50}% ${n>1?c.row/(n-1)*100:0}%`;}
function faceSet(w,name){STY.ex[w]=name;const f=STY.figs[w];if(f&&f._fc){f._fc.row=Math.max(0,f._fc.x.list.indexOf(name||''));faceDraw(f,0);}}
// 每 70 毫秒看一次：該眨眼的眨眼（2～6 秒一次，閉 130 毫秒），正在說話的人嘴巴一開一合
function faceTick(){const t=performance.now();for(const w in STY.figs){const f=STY.figs[w],c=f._fc;if(!c||c.el.hidden)continue;
    if(t>c.blink+130)c.blink=t+2000+Math.random()*4000;
    const col=t>c.blink?1:(STY.typing&&STY.who===w&&Math.floor(t/140)%2?2:0);if(col!==c.col)faceDraw(f,col);}}
// 演出：情緒符號、動作、鏡頭、道具、小人劇場、背景
const motionOk=()=>!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches);
function setBg(id){STY.el.dataset.bg=id;const b=q('.stBg');b.classList.add('art');b.innerHTML=sceneArt(id);}
function emo(w,k){if(w==='me'){const m=q('.stMeE');m.hidden=false;m.innerHTML=emoArt(k);m.dataset.n=1;m.classList.remove('go');void m.offsetWidth;m.classList.add('go');return;}const f=STY.figs[w];if(!f)return;const o=f.querySelector('.stEmo');if(o)o.remove();
  const a=figArt(w),e=document.createElement('i');e.className='stEmo';e.dataset.n=1;e.innerHTML=emoArt(k);const fc=(a&&a.face)||artFaceOf(a);if(a&&a.rv){e.style.left='31%';e.style.top='22%';f.appendChild(e);return;}e.style.left=(fc[0]*100+(f.dataset.pos==='right'?-1:1)*fc[2]*75)+'%';e.style.top=Math.max(1.500,fc[1]*100-fc[2]*42)+'%';f.appendChild(e);}
const artFaceOf=a=>a&&a.rv?[.5,.4,.42]:[.5,.11,.25];   // [臉的左右、上下、大小]
function doAct(w,k){const f=STY.figs[w];if(!f){STY.act0[w]=k;return;}f.classList.remove('a-jump','a-shake','a-nod','a-dash','a-back');void f.offsetWidth;f.classList.add('a-'+k);}
function camTo(w){const c=q('.stCam'),f=w&&STY.figs[w];if(!f){c.style.transform='';return;}const rv=f.classList.contains('rv');c.style.transformOrigin=({left:'18%',right:'82%',center:'50%',rv:'76%'})[f.dataset.pos]+(rv?' 50%':' 24%');c.style.transform=rv?'scale(1.08)':'scale(1.28)';}
const SE_FN={whistle:()=>SFX.whistle(),spike:()=>SFX.spike(),floor:()=>SFX.floor(),cheer:()=>SFX.point(),door:()=>{SFX.block();setTimeout(()=>SFX.floor(),120);}};
function chibiRow(L){const c=q('.stCb');c.innerHTML=L.map((id,k)=>{const a=artById(id);return a?`<u style="--k:${k};--n:${L.length};background-image:url(${chibiUrl(a)})"></u>`:'';}).join('');c.hidden=false;STY.el.classList.add('cb');}
function chibiOff(){if(STY.el.classList.contains('cb')){STY.el.classList.remove('cb');q('.stCb').hidden=true;}}
// 沒有特別寫演出的台詞，照句子自動配：大喊＝跳一下加星星、整句刪節號＝點點、罵人＝生氣
function autoEmo(w,t){if(!STY.figs[w]||STY.figs[w].querySelector('.stEmo'))return;if(/！！|——！|————/.test(t)){doAct(w,'jump');emo(w,'spark');}else if(/^……/.test(t)&&t.length<12)emo(w,'dots');else if(/笨蛋|可惡|吵死|^嘖/.test(t)){doAct(w,'shake');emo(w,'anger');}else if(/嘿嘿|好耶|呵呵/.test(t))emo(w,'note');else if(/^(咦|欸欸|哇)/.test(t))emo(w,'surprise');}
function speak(w){STY.who=w;if(STY.figs[w]&&STY.figs[w].dataset.pos!=='rv')STY.mate=w;vsSide();const has=!!STY.figs[w];for(const k in STY.figs)STY.figs[k].classList.toggle('dim',has&&k!==w||(!has&&w!=='n'&&w!=='me')||(w==='me'&&STY.figs[k].classList.contains('rv')));if(STY.figs[w]){STY.figs[w].classList.remove('talk');void STY.figs[w].offsetWidth;STY.figs[w].classList.add('talk');}}
function type(txt){clearInterval(STY.typing);STY.full=txt;const p=q('.stTxt');let n=0;p.textContent='';q('.stNext').hidden=true;
  STY.typing=setInterval(()=>{n+=1;p.textContent=txt.slice(0,n);if(n>=txt.length)endType();},28);}
function endType(){clearInterval(STY.typing);STY.typing=0;q('.stTxt').textContent=STY.full;q('.stNext').hidden=false;clearTimeout(STY.autoT);if(STY.auto)STY.autoT=setTimeout(()=>{if(STY.on&&STY.auto&&!STY.wait)next();},900+STY.full.length*55);}
function tap(){if(!STY.on||STY.wait)return;if(STY.typing)endType();else next();}
function pick(k){const c=STY.wait;if(!c)return;const o=c.opts[k];if(o&&o.set){STP.flags[o.set]=1;saveSP();}STY.log.push(['▶',o?o.text:'']);STY.wait=null;q('.stCh').hidden=true;STY.el.classList.remove('ch');next();}
// 往下走到下一句台詞或選項
function next(){clearTimeout(STY.autoT);while(STY.i<STY.steps.length){const s=STY.steps[STY.i++];if(!storyCond(s.if,STY.extra))continue;
    if(s.t==='say'){if(STY.said)q('.stTitle').hidden=true;STY.said=1;const a=figArt(s.who);if(a)fig(s.who);speak(s.who);q('.stFigs').querySelectorAll('.stEmo').forEach(e=>{if(e.dataset.n)delete e.dataset.n;else e.remove();});{const m=q('.stMeE');if(m.dataset.n)delete m.dataset.n;else m.hidden=true;}STY.camL=STY.camL||'';if(STY.camL&&s.who!==STY.camL&&s.who!=='me'&&s.who!=='n'){camTo('');STY.camL='';}const nm=nameOf(s.who),nb=q('.stName'),txt=fill(s.text);nb.textContent=nm;nb.hidden=!nm;nb.style.setProperty('--lb',a?a.color:s.who==='me'?'#ff7a1a':s.who==='n'?'#fff':'#c9d1e0');
      q('.stBox').classList.toggle('narr',s.who==='n');STY.log.push([nm,txt]);autoEmo(s.who,txt);{const e=STY.figs[s.who]&&STY.figs[s.who].querySelector('.stEmo');if(e)delete e.dataset.n;}if(STY.cbN>0&&--STY.cbN===0)chibiOff();type(txt);return;}
    if(s.t==='choice'){STY.wait=s;STY.chAt=performance.now();q('.stTitle').hidden=true;/* 章名不要蓋住選項 */const c=q('.stCh');c.innerHTML=s.opts.map((o,k)=>`<button class="stOpt" data-k="${k}">${esc(fill(o.text))}</button>`).join('');c.hidden=false;vsSide();STY.el.classList.add('ch');const b=c.querySelector('button');if(b)b.focus();return;}
    if(s.t==='bg'){setBg(STORY_BG[s.a[0]]?s.a[0]:'gym');q('.stProp').hidden=true;camTo('');chibiOff();}
    else if(s.t==='emo')emo(s.a[0],s.a[1]);
    else if(s.t==='act')doAct(s.a[0],s.a[1]);
    else if(s.t==='cam'){STY.camL=s.a[0]==='close'?s.a[1]:'';camTo(STY.camL);}
    else if(s.t==='prop'){const p=q('.stProp'),h=propArt(s.a[0]);p.hidden=!h;p.innerHTML=h;p.classList.remove('go');void p.offsetWidth;p.classList.add('go');}
    else if(s.t==='chibi'){chibiRow(s.a);STY.cbN=3;}
    else if(s.t==='se'){try{(SE_FN[s.a[0]]||(()=>{}))();}catch(e){}}
    else if(s.t==='show')fig(s.a[0],s.a[1]);
    else if(s.t==='face')faceSet(s.a[0],s.a[1]||'');
    else if(s.t==='hide'){const f=STY.figs[s.a[0]];if(f){f.remove();delete STY.figs[s.a[0]];vsSide();}}
    else if(s.t==='set'){if(s.a[0]){STP.flags[s.a[0]]=1;saveSP();}}
    else if(s.t==='fx'){const k=s.a[0]==='flash'?'fxFlash':'fxShake';STY.el.classList.remove(k);void STY.el.offsetWidth;STY.el.classList.add(k);}
    else if(s.t==='title'){const t=q('.stTitle');t.textContent=s.a.join(' ');t.hidden=false;STY.said=0;t.classList.remove('go');void t.offsetWidth;t.classList.add('go');}}
  finish();}
function finish(){if(!STY.on)return;STY.on=false;clearInterval(STY.faceT);clearInterval(STY.typing);clearTimeout(STY.autoT);STY.typing=0;STY.wait=null;removeEventListener('keydown',onKey,true);
  const id=STY.id;if(id){STP.seen[id]=1;saveSP();}const el=STY.el,done=STY.done;STY.el=null;STY.done=null;STY.figs={};
  if(el){el.classList.add('bye');setTimeout(()=>el.remove(),320);}
  // 這一段有人加入：播登場動畫（每人只播一次），播完才往下
  const J=(id?storyJoins(id):[]).filter(w=>!STP.joined[w]&&artById(w));if(J.length){J.forEach(w=>STP.joined[w]=1);saveSP();playReveal(J.map(w=>({art:artById(w),rar:STORY_RAR[w]||2})),done);return;}
  if(done)done();}
// 播一段。沒有這段、或設定關掉劇情，就直接呼叫 done。opt.once＝看過就不再自動播；opt.extra＝這次額外的旗標（賽後的 win、shutout、close）
export function playStory(id,done,opt){opt=opt||{};if(STY.on)finish();
  if((STP.off&&!opt.force)||!storyHas(id)||(opt.once&&STP.seen[id])||!document.body){if(done)done();return false;}
  // 幕間：第一次播到這一場之前，先播那一段日常
  const bf=STORY_BEFORE[id];if(bf&&!opt.nosave&&!opt.steps&&!STP.seen[bf]&&storyHas(bf)&&storyTour(bf)){return playStory(bf,()=>playStory(id,done,opt),{});}
  const cs=!opt.steps&&storyIsTour(id)?storyTour(id):null;   // 大賽：照實際上場的人換角
  if(!opt.steps&&storyIsTour(id)&&!cs){if(done)done();return false;}
  STY.steps=opt.steps||(cs?cs.steps:storySteps(id));STY.i=0;STY.done=done||null;STY.id=opt.nosave?'':id;STY.sid=id;STY.ex={};STY.act0={};STY.camL='';STY.cbN=0;STY.who='';clearInterval(STY.faceT);STY.faceT=(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches)?0:setInterval(faceTick,70);STY.extra=cs?{...cs.extra,...opt.extra}:opt.extra||null;STY.figs={};STY.log=[];STY.wait=null;STY.auto=false;STY.on=true;
  scenePre(STY.steps.filter(s=>s.t==='bg').map(s=>s.a[0]));STY.el=build();{const b0=STY.steps.find(s=>s.t==='bg');setBg(b0&&STORY_BG[b0.a[0]]?b0.a[0]:'gym');}STY.el.classList.toggle('still',!motionOk());addEventListener('keydown',onKey,true);next();return true;}
export const storyStop=()=>finish();
// 網址帶 #story=場景代號：開起來直接播那一段（劇情編輯器的「在遊戲裡試播」用），不記進度
export function init_ui_story(){const m=/^#story=(.+)$/.exec(typeof location!=='undefined'&&location.hash||'');if(m)setTimeout(()=>playStory(decodeURIComponent(m[1]),null,{nosave:true,force:true}),900);}
