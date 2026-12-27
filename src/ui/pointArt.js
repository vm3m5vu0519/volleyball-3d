// 得分慶祝用立繪（2026-12-26，暫時版；使用者：近看的 3D 都不及格，近看的畫面換成立繪）
//   - 我方有人扣球、攔網、發球直接得分：那個人的立繪從畫面旁邊滑進來約 1.4 秒。只在得分後的空檔出現，球在打的時候不會有東西擋住。
//   - 贏下最後一球：打出那一球的人站到畫面右邊，跟「勝利！」的橫條一起；鏡頭不再推到 3D 模型臉前（view/camera.js）。
//   跟著設定「大招演出」：完整＝都有、精簡＝只有贏球那一次、關＝都沒有。
import { artOfChar } from '../data/lobbyArt.js';
import { S } from '../model/settings.js';
import { realMatch } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { liveArt, liveWarm } from '../view/liveArt.js';
import { finale } from '../view/hud/board.js';

const PA={st:'',sum:new Map(),el:null,t:0,fin:false,warm:null};
const PA_K=['kill','blk','ace'];
const paSum=p=>{const o=p.ms||{};return PA_K.reduce((n,k)=>n+(o[k]||0),0);};
// 這一分是誰打的：看我方哪一位的得分數剛剛變多（連線的成員端也看得出來，數據跟著快照來）
function paWho(){let w=null;for(const p of WORLD.players){const n=paSum(p),b=PA.sum.get(p);if(b!==undefined&&n>b&&p.team===WORLD.ME)w=p;PA.sum.set(p,n);}return w;}
function paDrop(){const e=PA.el;PA.el=null;if(e){e.classList.add('out');setTimeout(()=>e.remove(),320);}}
function paShow(p,a,win){{const o=document.getElementById('oppIntro');if(o)o.classList.remove('on');}   // 開場的對手陣容還在就先收掉，不疊在一起
  if(PA.el){PA.el.remove();PA.el=null;}const el=document.createElement('div');el.className='ptArt'+(win?' win':'');el.style.setProperty('--ac',a.color);el.setAttribute('aria-hidden','true');
  el.innerHTML='<i class="ptB"></i>';const c=liveArt(a);el.style.setProperty('--fx',a.face[0]);el.style.setProperty('--ar',a.w/a.h);el.appendChild(c);if(!win){const n=document.createElement('b');n.textContent=p.human?'你':a.name;el.appendChild(n);}document.body.appendChild(el);PA.el=el;}
export function pointArtFrame(dt){const st=WORLD.state;
  if(st!=='point'){if(PA.el)paDrop();PA.fin=false;if(PA.st==='point'||st==='serve'&&PA.st!=='serve'||!PA.sum.size)for(const p of WORLD.players)PA.sum.set(p,paSum(p));if(PA.sum.size>24)PA.sum.clear();PA.st=st;
    // 發球前的空檔先把自己這隊的立繪準備好，一次一位
    if(st==='serve'&&realMatch()&&+S.cutin!==0&&(PA.wt=(PA.wt||0)+dt)>.5){PA.wt=0;const w=PA.wm||(PA.wm=new Set()),p=WORLD.players.find(q=>q.team===WORLD.ME&&q.ch&&!q.star&&!w.has(q.ch.id));if(p){w.add(p.ch.id);liveWarm(artOfChar(p.ch.id));}}
    return;}
  const first=PA.st!=='point';PA.st=st;if(!realMatch())return;const v=S.cutin===undefined?1:+S.cutin;
  if(first){PA.who=paWho();PA.t=0;PA.on=false;}
  PA.t+=dt;if(!v)return;const F=finale(),p=PA.who||(F&&F.win?WORLD.players.find(q=>q.team===WORLD.ME&&q===WORLD.ball.lastP)||WORLD.human:null),a=p&&p.ch&&!p.star?artOfChar(p.ch.id):null;
  if(!a)return;
  if(F){if(F.win&&!PA.on&&PA.t>.45){PA.on=true;paShow(p,a,true);}return;}
  if(v===1&&!PA.on&&PA.t>.18){PA.on=true;paShow(p,a,false);}else if(PA.on&&PA.el&&PA.t>1.65)paDrop();}
