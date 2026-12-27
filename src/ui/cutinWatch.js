// 大招演出的觸發：每一格看場上有沒有人剛發動主動技能，有就拍一張那個角色的特寫、播放 cut-in
// 不改比賽內容；單機自己發動時只是放慢一下（跟扣球慢動作同一個機制），不會整場停住。
import { ROLE } from '../data/roles.js';
import { load } from '../core/storage.js';
import { COL } from '../data/court.js';
import { cutinOf } from '../data/cutins.js';
import { artById, artOfChar } from '../data/lobbyArt.js';
import { S } from '../model/settings.js';
import { NET } from '../net/session.js';
import { skOf } from '../sim/skills/runtime.js';
import { featAwake } from '../sim/feats/state.js';
import { WORLD } from '../sim/world.js';
import { rigs } from '../view/character/rig.js';
import { cutinWarm, playCutin } from '../view/cutin.js';
import { aceBust } from './aceArt.js';
import { TS } from '../model/loadout.js';
import { SCHOOLS } from '../data/tournament.js';
import { TRAITS } from '../data/traits.js';
import { MATCH } from '../sim/modes/config.js';
import { entranceOn, entranceShown } from './entrance.js';
import { TH, renderer, scene } from '../view/renderer.js';

// 立繪（外部圖檔）：比賽開始先下載好，載得到的才用；載不到（單獨開網頁檔、圖沒放）就退回 3D 特寫
const artOk={};
function artGet(a){if(!a||artOk[a.id]!==undefined||typeof Image==='undefined')return;artOk[a.id]=false;const im=new Image();im.onload=()=>{artOk[a.id]=im.naturalWidth>0;};im.src=a.url;}
function artWarm(){custom=custom||load('v3d-cutin',{})||{};for(const p of WORLD.players)artGet(artOfChar(p.ch&&p.ch.id));for(const s of carried())artGet(artById(cutinOf(s.id,custom).art));}
// 場上這些人帶的主動技能（全部有五百多招，只準備用得到的）
const carried=()=>WORLD.players.flatMap(p=>[p.eq,p.eq2]).map(id=>TS[id]).filter(Boolean);
// 單機的一般對手穿的是一般球員的模型，不是十二位角色本人：不放立繪、名字寫位置（不然會以為對面也有「空」）
const isCast=p=>!p||NET.on||p.team===WORLD.ME;
export function cutinArt(id,p){if(id==='auto'&&!isCast(p))return null;const a=id==='auto'?artOfChar(p&&p.ch&&p.ch.id):artById(id);return a&&artOk[a.id]?a:null;}
const on=new Map();let rt=null,pc=null,custom=null,busyT=0,warmT=0;
// 特寫先拍好存起來：拍一張要多畫一次整個場景、再把畫面讀回來，實測 80～150 毫秒（電腦慢的更久），
// 以前是發動技能那一刻才拍，所以一開技能畫面就頓一下；連線時房主頓住，所有人跟著頓。
// 現在只在發球前、得分後這種沒在打球的時候拍，一次一位、間隔半秒；發動時直接用存好的，還沒拍到就不放特寫。
const shots=new WeakMap();
function warm(dt){warmT-=dt;if(warmT>0||(WORLD.state!=='serve'&&WORLD.state!=='point'))return;
  for(let i=0;i<WORLD.players.length;i++){const p=WORLD.players[i],R=rigs[i];if(!R||!R.g||shots.has(R.g)||!skOf(p)||p.star||!isCast(p)||artOfChar(p.ch&&p.ch.id)&&artOk[artOfChar(p.ch.id).id]!==false)continue;   /* 有立繪（或王牌半身圖）的人不用拍 3D 特寫 */warmT=.5;shots.set(R.g,cutinPortrait(p)||'');return;}warmT=1;}
// 特寫：用比賽的 3D 場景，從角色斜前方拍一張頭肩照（角色當下的樣子和動作）
export function cutinPortrait(p){if(!renderer||!scene)return null;try{const N=320,i=WORLD.players.indexOf(p),R=rigs[i];if(!R)return null;
    rt=rt||new TH.WebGLRenderTarget(N,N);pc=pc||new TH.PerspectiveCamera(30,1,.05,60);
    const yaw=R.g.rotation.y,hx=R.g.position.x,hy=R.g.position.y+1.45,hz=R.g.position.z,D=1.25;
    // 鏡頭要跟角色在球網的同一邊，不然會隔著網子拍；正前方不行就往兩側找
    let a=yaw+.5;for(const d of [.5,-.5,1.1,-1.1,1.7,-1.7]){const cx=hx+Math.sin(yaw+d)*D;if(cx*hx>0&&Math.abs(cx)>.25){a=yaw+d;break;}}
    pc.position.set(hx+Math.sin(a)*D,hy+.08,hz+Math.cos(a)*D);pc.lookAt(hx,hy,hz);pc.updateMatrixWorld(true);
    const old=renderer.getRenderTarget();renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,pc);
    const px=new Uint8Array(N*N*4);renderer.readRenderTargetPixels(rt,0,0,N,N,px);renderer.setRenderTarget(old);
    const cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d'),im=g.createImageData(N,N);
    for(let y=0;y<N;y++)im.data.set(px.subarray((N-1-y)*N*4,(N-y)*N*4),y*N*4);g.putImageData(im,0,0);return cv.toDataURL('image/jpeg',.9);}catch(e){return null;}}
// 完整版是橫跨畫面下方的大橫幅（不擋上半部的球），只在「單機、自己發動」時用；比賽不放慢（以前放慢半秒，玩起來像頓一下）；
// 隊友、對手發動，或多人連線（不能停格）時用精簡版：側邊小標籤，不擋球場。設定「大招演出」可以改成全部精簡或關掉。
export function cutinFor(p){const sk=skOf(p);if(!sk)return;custom=custom||load('v3d-cutin',{})||{};const c=cutinOf(sk.id,custom);
  const full=+S.cutin===1&&p===WORLD.human&&!NET.on,dur=full?Math.min(+c.dur||1.25,1.1):1.6;
  const AWK=featAwake(p,sk.id);   // 大絕覺醒：橫幅換成升級後的名字，小字寫多了什麼
  playCutin({name:`${COL[p.team].name}　${p.star||isCast(p)?p.ch.name:ROLE[p.role].name}`,skill:AWK?AWK.name:c.text||sk.name,col:AWK?'#ff5ad1':c.col||sk.col,col2:AWK?sk.col:c.col2,tag:AWK?'覺醒　'+AWK.sh:c.tag,style:c.style,dur,art:p.star?null:cutinArt(c.art,p),svg:p.star?aceBust(p.ch.name):'',img:(r=>r&&r.g&&shots.get(r.g)||null)(rigs[WORLD.players.indexOf(p)]),right:p.team!==WORLD.ME,mini:!full});}
let warmed=null;   // 已經準備過的是哪一場（換一場要重新準備）
// 全國大賽：對手王牌第一次輪到發球時（還沒有人介紹過就先介紹第一位）跳一張登場字卡：學校、名字、稱號、特質、台詞
const intro=new WeakSet();let introAny=null;
function starIntro(){if(MATCH.mode!=='tour'||WORLD.state!=='serve'||busyT>0||+S.ent===0||entranceOn())return;   /* 設定「王牌登場演出」關：這張也不跳；開賽前介紹過的（ui/entrance.js）不再介紹一次 */const L=WORLD.players.filter(p=>p.star&&!intro.has(p)&&!entranceShown(p));if(!L.length)return;
  const first=introAny!==WORLD.players,p=L.includes(WORLD.server)?WORLD.server:first?L[0]:null;if(!p)return;
  intro.add(p);introAny=WORLD.players;busyT=2.2;const sc=SCHOOLS[MATCH.school]||{};
  playCutin({name:`${p.star.school}　${p.ch.name}${p.star.quote&&innerWidth>700?'「'+p.star.quote+'」':''}`,skill:p.star.title||p.ch.name,col:sc.col||'#ffd23f',tag:'王牌　'+(p.traits||[]).map(t=>TRAITS[t]?TRAITS[t].name:'').filter(Boolean).join('・'),dur:2.2,svg:aceBust(p.ch.name),right:true,mini:true});}
export function cutinFrame(dt){busyT-=dt;const st=WORLD.state;if(st!=='play'&&st!=='serve'&&st!=='point'){on.clear();return;}if(+S.cutin===0)return;
  if(warmed!==WORLD.players&&st==='serve'){warmed=WORLD.players;artWarm();cutinWarm(carried().map(s=>s.name).join(''));}warm(dt);starIntro();
  for(const p of WORLD.players){const was=on.get(p)||0,now=p.skSeq|0;on.set(p,now);
    if(p.skOn&&now>was&&busyT<=0){busyT=.6;cutinFor(p);}}}   // 同時好幾個人發動時只播第一個，不疊在一起
