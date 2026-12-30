// 賽前準備頁、說明頁
import { $ } from '../core/dom.js';
import { CHARS } from '../data/characters.js';
import { PLAYABLE, ROLE, ROLES } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { TCH, g3 } from '../input/devices.js';
import { k1 } from '../input/keys.js';
import { profCur } from '../model/profile.js';
import { prep, savePrep, mateId } from '../model/lineup.js';
import { S, saveS } from '../model/settings.js';
import { MATCH, realMatch } from '../sim/modes/config.js';
import { newGame } from '../sim/rules/rally.js';
import { TUT } from '../data/drills.js';
import { artById, chibiUrl } from '../data/lobbyArt.js';
import { cap, tchBtn, tutOpen } from './tutorial.js';
import { icon } from './icons.js';
import { PV, pvFace, pvShow, skinArt } from './preview.js';
import { STAT } from '../data/characters.js';
import { st100 } from '../data/proficiency.js';
import { TRAITS } from '../data/traits.js';
import { PSTYLE, tacText } from '../data/playstyles.js';
import { WORLD } from '../sim/world.js';
import { show } from './screens.js';
import { artOfChar, artFaceCss } from '../data/lobbyArt.js';
import { teamIntro } from './modeArt.js';
import { playEntrance } from './entrance.js';
import { press, syncSeg } from './settings.js';
import { renderPwPick } from './power.js';
import { PW_ON } from '../data/powers.js';

// 賽前準備頁：模式（自由比賽／從全國大賽畫面進來）、對手強度
export function renderMode(){const box=$('pMode');if(!box)return;if(MATCH.mode!=='tour'&&!(PW_ON&&MATCH.mode==='power'))MATCH.mode='free';box.hidden=!PW_ON;/* 超能力模式先藏起來（data/powers.js） */const tu=MATCH.mode==='tour',sc=tu&&SCHOOLS[MATCH.school];$('pModeSec').hidden=tu;
  {const tg=$('pCareerTag');tg.hidden=!tu;if(sc)tg.textContent=`${MATCH.career?'生涯・正式比賽':'全國大賽'}・對手：${sc.name}（${sc.theme}・${sc.sets>1?'三局兩勝':sc.win+' 分'}）`;}
  box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===MATCH.mode));
  $('pFree').hidden=tu;renderPwPick(MATCH.mode==='power');
  $('pDiff').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.diff));
  $('pGo').textContent=sc?`出賽：對 ${sc.name} ▶`:'開始比賽 ▶';}
// 四個位置的頭像格（出賽頁、展示台共用）：sel＝哪一格亮著
//   pos＝出賽頁的排法（2026-12-27）：畫成半個球場，位置名是大字、人是小頭像。以前跟展示台一樣是四張大臉，點「嵐」以為是選嵐，其實是換我去站他的位置
export function slotsHTML(sel,pos){const pf=profCur(),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  return ROLES.map(r=>{const me=r===prep.role&&pf,c=CHARS[r].find(c=>c.id===mateId(r))||CHARS[r][0],sid=pvFace(r),art=me?(pf.skin?skinArt(pf.skin):artOfChar(pf.look)):artOfChar(c.id),th=art?'':PV.thumbs[sid];
    const mine=r===prep.role,off=PLAYABLE.includes(r)||!pos?'':'disabled',tag=mine?'<span class="you">我</span>':'';
    const face=`<img class="th" data-th="${art?'':sid}" alt="" ${th?`src="${th}"`:'hidden'}><span class="sw${art?' af':''}" style="background-color:${art?art.color:c.hair};${art?artFaceCss(art,1,.8):''}" ${th?'hidden':''}></span>`,name=esc(me?pf.name:c.name);
    return pos?`<button class="slot pos" data-v="${r}" aria-pressed="${r===sel}" aria-label="${mine?'我打'+ROLE[r].name:'改打'+ROLE[r].name}" ${off}><b class="sr">${ROLE[r].name}</b><span class="pw">${face}<span class="sn">${mine?'我來打':'隊友 '+name}</span></span>${tag}</button>`
      :`<button class="slot" data-v="${r}" aria-pressed="${r===sel}">${face}${tag}<span class="sr">${ROLE[r].name}</span><span class="sn">${name}</span></button>`;}).join('');}
// 開賽時畫面上方列出對手陣容（每場隨機）：位置、類型、最強的一項、王牌和特質；幾秒後自己消失
export function oppIntro(){const box=$('oppIntro');if(!box||!WORLD.players||!realMatch())return;const L=WORLD.players.filter(p=>p.team!==WORLD.ME);if(!L.length)return;
  box.innerHTML=`<div class="oiT">對手陣容${WORLD.tac?`<span>${tacText(WORLD.tac[1-WORLD.ME])}</span>`:''}</div>`+L.map(p=>{const top=Object.keys(STAT).sort((a,b)=>p.st[b]-p.st[a])[0],tr=(p.traits||[]).map(t=>TRAITS[t]&&TRAITS[t].name).filter(Boolean)[0];
    return `<div class="oiC${p.ace?' ace':''}"><em>${ROLE[p.role].name}${p.ace?' ★':''}</em><b>${p.ch.type||''}</b><span>${STAT[top]} ${st100(p.st[top])}</span><i>${tr||PSTYLE[p.ps]&&PSTYLE[p.ps].name||''}</i></div>`;}).join('');
  box.classList.add('on');clearTimeout(oppIntro.t);const off=()=>{box.classList.remove('on');clearTimeout(oppIntro.t);removeEventListener('pointerdown',off,true);};removeEventListener('pointerdown',oppIntro.off||off,true);oppIntro.off=off;addEventListener('pointerdown',off,true);oppIntro.t=setTimeout(off,3300);}
export function renderPrep(){
  const side=$('pSide');side.querySelectorAll('.pill').forEach(b=>b.onclick=()=>{prep.side=+b.dataset.v;savePrep();renderPrep();});press(side,String(prep.side));
  $('pHold').prepend($('pvBox'));   // 3D 舞台是同一個畫布，出賽頁和展示台輪流用
  const rb=$('pRole'),pf=profCur();rb.innerHTML=slotsHTML(prep.role,true);
  rb.querySelectorAll('.slot').forEach(b=>b.onclick=()=>{if(b.disabled)return;prep.role=b.dataset.v;savePrep();PV.role=null;renderPrep();});
  pvShow(prep.role,pf?'__me':prep.chars[prep.role]);
  renderMode();
}
// 說明頁最上面：五張小人圖卡，一張一招，看圖就會（2026-12-25，暫時版）；細節收在下面的「全部按鍵」
const HP=[['spike','扣球','看球落下來，跳！在空中打'],['recv','接球','跑到光圈裡，按住等球來'],['block','攔網','對面要扣了，貼著網跳'],['serve','發球','拋球，掉下來再按一次'],['mini','技能','右下角量表滿了就能放']];
// 觸控版說明：一張手機畫面（搖桿和按鈕在哪裡）＋每顆按鈕做什麼。按鈕長相跟比賽裡一樣（tutorial.js 的 tchBtn、shell.html 的 .tuK.tch）
const tchHelp=()=>{const B=(a,t)=>tchBtn(a,t),J=B('jump','跳'),A=B('atk','扣球'),R=B('rcv','接球'),K=B('block','攔網'),T=B('tip','吊球');
  return [{t:'畫面上的按鈕',sub:'右下的大鍵會照情況自己換',html:`<div class="hpPh"><span class="hpL">${B('move','搖桿')}<em>跑</em></span><span class="hpM">${B('look','滑動畫面')}<em>滑動空白處＝轉鏡頭、瞄準</em></span><span class="hpR">${T}${B('skill','技能')}${A}</span><span class="hpP">${B('pause','Ⅱ')}</span></div>`},
   {t:'進攻',sub:'球托給你時',rows:[[J+'<i>→</i>'+A,'先跳，在空中扣球；跳到最高點打最重'],[T,'在空中輕輕把球推過去'],[B('look','滑動畫面'),'中央的準星指哪裡，球就打哪裡']]},
   {t:'防守',rows:[[R,'按住等球來，會自動墊給舉球員；邊跑邊按＝飛撲'],[K,'對面進攻、你在網前時大鍵會變成攔網；等他揮臂再按']]},
   {t:'發球',rows:[[B('atk','發球'),'按一下拋球，掉下來再按一次'],[B('stype','球種'),'換發球的種類']]},
   {t:'你當舉球員時',rows:[[B('s1','左')+B('s2','中')+B('s3','右'),'輪到你舉球時出現：托給左攻手、中間手、右攻手']]},
   {t:'技能・其他',rows:[[B('skill','技能'),'亮起來就能放'],[B('pause','Ⅱ'),'暫停；裡面可以換按鈕排法、切換鏡頭、開全螢幕']]}];};
const helpCards=()=>`<div class="hpC">${HP.map(([k,t,d])=>{const T=TUT.find(x=>x.k===k),a=artById(T.coach),ks=k==='mini'?['skill']:T.keys.map(x=>x[0]).filter((x,i,A)=>A.indexOf(x)===i);
    return `<div class="hpK"><span class="scn tdS" data-bg="${k==='mini'?'final':k==='serve'?'arena':'gym'}"><i class="stBg"></i><i class="tdN"></i>${k==='mini'?'':`<i class="tdBall b-${k}"></i>`}<i class="tdC" style="--tc:url(${chibiUrl(a)})"></i></span><b>${t}</b><p>${d}</p><span class="hpY">${ks.map(x=>cap(x,k)).join('<i>→</i>')}</span></div>`;}).join('')}</div><button class="mb hpT" id="hpTut">實際玩一次（兩分鐘）▶</button>`;
export function renderHelp(){
  const K=a=>`<kbd>${k1(a)}</kbd>`,air='<i>空中</i>',hold='<i>按住</i>';
  const G=TCH.on?tchHelp():[{t:'移動與鏡頭',rows:[['滑鼠','轉鏡頭（點一下畫面鎖定游標）'],[`${K('fwd')}${K('left')}${K('back')}${K('right')}`,'往鏡頭方向跑'],[K('jump'),'跳；往網前跑幾步再跳＝助跑，跳更高、打更重'],[K('cam'),'切換鏡頭：動作視角／固定視角／轉播']]},
   {t:'進攻',sub:'球托給你時',rows:[[`${K('jump')} → ${air}${K('atk')}`,'扣球：按下去就一定打得到，在跳躍最高點出手最強'],['準星','畫面中央的準星指到哪裡，球就往哪裡打'],['攔網牆','起跳後網上會出現對方攔網手的紅色矩形：打縫隙或頭上＝乾淨過網；虛線外側＝可能打手出界；打正中間要看力量'],['力量','助跑越長、跳越高、在最高點出手，球越重越難攔'],['旋球','空中按滑鼠左鍵＝左旋扣球、右鍵＝右旋扣球（球會往那邊彎），鍵盤扣球鍵＝不旋；出手前滑鼠甩動會再加旋轉，往下甩＝上旋'],[`${K('call')}`,'要球：舉球員會把下一球舉給你'],[`${K('stype')}／滾輪`,'要哪種球（只有你看得到）：中間手 自動／A快／B快／背快／高球；左右攻 自動／高球／平快／半快（快攻要先衝到地上的圈、舉球前就起跳；一傳不好會降級）'],[`${air}${K('tip')}`,'輕打：把球輕輕推到準星位置'],[K('call'),'叫球（按一下開、再按一下關）：開著時舉球員優先托給你；好幾個人都開著就由舉球員挑']]},
   {t:'舉球',sub:'你選舉球員時，隊友一傳後輪到你',rows:[['黃圈','地上的黃圈是球落到頭上的位置，跑過去（一傳會傳高一點，球飛過來時畫面變慢，慢的程度在設定「舉球思考時間」調整）'],['準星','對準要托給的攻手（頭上出現黃色標記）'],[K('atk'),'舉球（差一點會自動跨一步）'],[`${K('jump')} → ${air}${K('rcv')}`,'跳舉：一傳靠網又高時跳起來，在空中按右鍵托球，節奏更快'],[`${K('jump')} → ${air}${K('atk')}`,'二次攻擊：跳起來按左鍵直接扣過網'],[`${K('jump')} → ${air}${K('tip')}`,'二次球：舉球員直接吊過網'],[`${K('s1')}${K('s2')}${K('s3')}`,'直接指定托給左攻手／中間手／右攻手（不按就看準星）；對方發球或進攻時就能先選好下一球'],[`${K('stype')}／滾輪`,'切換攻擊方式：自動、高球（最穩）、平快（邊線低平快）、半快（左攻網前偏中間、右攻你背後）、A快（你正前方）、B快（你前方約 2 公尺）、背快（你背後約 1 公尺）；快攻家族只有中間手，選給左右攻會改平快／半快；一傳太差時改托慢高球'],[K('tip'),'二次吊球：直接把球推過網'],[`${hold}${K('rcv')}`,'墊球舉：比較保險，但沒那麼準']]},
   {t:'接球・防守',rows:[[`${hold}${K('rcv')}`,'接球姿勢：球掉進手臂就自動墊給舉球員'],[`<i>跑動中</i>${K('rcv')}`,'球太遠時飛撲'],[`<i>網前</i>${K('block')}`,'攔網：先貼近網子（離網一公尺內手才算數，太遠網上會寫「再靠近網子」），站到對方攻手正前面。不要他一起跳就按，那樣球過網時你已經落地；等他揮臂、球快到他手上才按。原地起跳、手自動舉高、會往球的位置橫移一點']]},
   {t:'發球',sub:'輪到你發球時',rows:[[K('stype')+'／滾輪','切換發球類型：飄球、跳發、平飄、跳飄（畫面上會顯示目前選的）'],[K('atk'),'拋球（發目前選的類型），球到手上方再按一次'],[`${hold}${K('mod')}＋${K('atk')}`,'跳發：快又重'],[K('rcv'),'跳飄球：右鍵拋球，自動助跑起跳，在空中再按一次（左右鍵都可以）。球不旋轉、弧線平、會飄，最難接'],['準星','發球落點']]},
   {t:'技能',sub:'右下角量表滿了才能用',rows:[[K('skill'),'發動技能：在主選單下面的「我的球隊」挑技能卡帶上場：主動卡 2 張＋被動卡 4 張（全部都能選，看對手換；第 2 張主動卡按另一個鍵）'],['集氣','碰到球、得分、每打完一球都會集氣；一場至少能放一兩次']]},
   {t:'其他',rows:[[K('pause'),'暫停（Esc 也會放開滑鼠；多人連線時不會暫停）']]}];
  const notes=[['畫面提示',['球後面的白線是飛行軌跡，前面的點是接下來會飛的路線：黃色會落在我方，藍色落在對方','球跑出畫面時，畫面邊緣會有黃色箭頭指向球','地上的光圈是落點（設定「落點光圈」要開）','球舉給你時，球的旁邊有數字在倒數，剩 0.7 左右起跳，球剛好在手的最高點','設定「起跳提示」打開時：球舉給你，空中的擊球點外面有一個往內縮的白圈，先跑到圈的下面，白圈縮到橘色圈上、出現大字「跳！」的那一刻按跳，在空中再按扣球','還太早會顯示「等一下…」；起跳後會告訴你這次是「太早」「剛好！」還是「太晚」','攔網也有時機圈（一樣要打開「起跳提示」）：對方要扣球、你貼在網前時，畫面下方的白圈縮到橘色圈上、出現大字「攔！」的那一刻按攔網；按了之後一樣會告訴你太早、剛好還是太晚']],
    ['成長（熟練度）',['主選單下面那排的「我的球隊」（生涯頁右上角、打完的結算頁也進得去）：最多 3 個角色；能力＝基本 30＋自己配的 18 點（一點 +10）＋熟練度，最高 100；可以選左右撇子、編成隊友','做什麼動作就漲什麼：扣球漲力量、接球漲接球、攔網漲攔網…不用自己加點；一場每條最多漲 3 級','自由比賽、訓練、多人連線都會累積，同一個角色每個模式都能用','每場兩隊有一樣多位「王牌」（頭上有 ★），屬性 +20：普通 1 位、困難 2 位、地獄 3 位；全國大賽對手有幾位特殊敵人，我方就有幾位']],
    ['全國大賽',['主選單「全國大賽」：地區預賽 3 所、縣市決賽 3 所、全國大賽 4 所，照順序打，打贏才開下一所；決賽三局兩勝','每所學校有特殊敵人（左撇子、怪力、彈力、接球鐵壁、魔術舉球、百變攻手、發球怪物、巨塔），出賽前看對手情報，挑對策技能帶上場','輸了可以換技能重打，進度不會掉；進度記在你的角色上']],
    ['多人連線',['主選單「多人連線」：房主建立房間，朋友輸入代碼加入，各自選位置，沒人坐的位置由 AI 打','需要先執行 server.js（離線包裡有「多人連線伺服器.bat」），再用 cloudflared 分享網址']],
    ['規則',['4 對 4，先取設定分數且領先 2 分獲勝','得分的一方發球；換發時換下一位發球（四個人輪流，舉球員也要發）','每隊最多碰三次，同一人不能連碰，攔網不算次數']]];
  $('helpList').innerHTML=helpCards()+`<details class="hpAll"><summary>${TCH.on?'全部按鈕和進階技巧':'全部按鍵和進階技巧'}</summary><div class="help">`+(G.map(g=>`<div class="cg${g.html?' wide':''}"><h4>${g.t}${g.sub?`<small>${g.sub}</small>`:''}</h4>${g.html||''}${(g.rows||[]).map(([k,t])=>`<div class="cr"><span class="ck">${k}</span><span>${t}</span></div>`).join('')}</div>`).join('')
    +notes.map(([t,l])=>`<div class="cg"><h4>${t}</h4><ul>${l.map(x=>`<li>${x}</li>`).join('')}</ul></div>`).join(''))+'</div></details>';
  {const g=$('hpTut');if(g)g.onclick=()=>tutOpen();}}

export function init_ui_prep(){
if($('pMode')){$('pMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;MATCH.mode=b.dataset.v;renderMode();};
  $('pDiff').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.diff=b.dataset.v;saveS();if(typeof syncSeg==='function')syncSeg();renderMode();};}

}

export function init_ui_prep_2(){
$('pStage').onclick=()=>show('vStage');
// 舞台下面的「換角色」「換技能」：開「我的球隊」的外觀、技能分頁（data-openprof 由 ui/profile.js 接），返回鍵會回出賽頁
$('pHold').querySelectorAll('[data-openprof]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.openprof==='look'?'shirt':'card')));
$('pGo').onclick=()=>{show(null);newGame();playEntrance(()=>teamIntro(oppIntro));   /* 一次只出現一樣：王牌登場 → 我方先發（2.7 秒）→ 對手陣容（3.3 秒）；點一下就換下一樣 */   /* 全國大賽：開賽前王牌登場演出，播完（或不用播）才列對手陣容（ui/entrance.js） */g3.focus();if(!TCH.on)try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}};
}
