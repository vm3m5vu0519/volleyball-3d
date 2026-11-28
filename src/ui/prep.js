// 賽前準備頁、說明頁
import { $ } from '../core/dom.js';
import { CHARS } from '../data/characters.js';
import { DIFF_N } from '../data/difficulty.js';
import { PLAYABLE, ROLE, ROLES } from '../data/roles.js';
import { SCHOOLS } from '../data/tournament.js';
import { g3 } from '../input/devices.js';
import { k1 } from '../input/keys.js';
import { profCur } from '../model/profile.js';
import { prep, savePrep } from '../model/lineup.js';
import { S, saveS } from '../model/settings.js';
import { MATCH } from '../sim/modes/config.js';
import { newGame } from '../sim/rules/rally.js';
import { openProfile } from './profile.js';
import { PV, pickChar, pvShow } from './preview.js';
import { show } from './screens.js';
import { CHAR_SKIN } from '../data/skins.js';
import { rebuildRigs } from '../view/character/rig.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { press, statBars, syncSeg } from './settings.js';

// 賽前準備頁：模式（自由比賽／從全國大賽畫面進來）、對手強度
export function renderMode(){const box=$('pMode');if(!box)return;if(MATCH.mode!=='tour')MATCH.mode='free';const tu=MATCH.mode==='tour',sc=tu&&SCHOOLS[MATCH.school];$('pModeSec').hidden=tu;
  {const tg=$('pCareerTag');tg.hidden=!tu;if(sc)tg.textContent=`全國大賽・對手：${sc.name}（${sc.theme}・${sc.sets>1?'三局兩勝':sc.win+' 分'}）`;}
  box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===MATCH.mode));
  $('pFree').hidden=MATCH.mode!=='free';
  $('pDiff').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.diff));
  $('pGo').textContent=sc?`出賽：對 ${sc.name} ▶`:'開始比賽 ▶';}
export function renderPrep(){
  const side=$('pSide');side.querySelectorAll('.pill').forEach(b=>b.onclick=()=>{prep.side=+b.dataset.v;savePrep();renderPrep();});press(side,String(prep.side));
  const rb=$('pRole'),face=id=>{const th=PV.thumbs[id],c=ROLES.map(r=>CHARS[r].find(c=>c.id===id)).find(Boolean);return `<img class="th" data-th="${id}" alt="" ${th?`src="${th}"`:'hidden'}><span class="sw" style="background:${c.hair}" ${th?'hidden':''}></span>`;};
  const pf=profCur();
  rb.innerHTML=ROLES.map(r=>{const me=r===prep.role&&pf,c=me?{id:pf.look,name:pf.name}:CHARS[r].find(c=>c.id===prep.chars[r])||CHARS[r][0],can=PLAYABLE.includes(r);
    return `<button class="slot" data-v="${r}" ${can?'':'disabled'}>${face(c.id)}${r===prep.role?'<span class="you">YOU</span>':''}<span class="sr">${ROLE[r].name}</span><span class="sn"></span></button>`;}).join('');
  rb.querySelectorAll('.slot').forEach(b=>{const r=b.dataset.v,me=r===prep.role&&pf;b.querySelector('.sn').textContent=me?pf.name:(CHARS[r].find(c=>c.id===prep.chars[r])||CHARS[r][0]).name;});
  rb.querySelectorAll('.slot').forEach(b=>b.onclick=()=>{prep.role=b.dataset.v;savePrep();PV.role=null;renderPrep();});press(rb,prep.role);
  // 每個位置的外觀：跟著球員，或指定任何一個角色模型（伺服器上的角色選了才下載）
  const sb=$('pSkins');if(sb){sb.innerHTML='';prep.skinPin=prep.skinPin||{};const ids=Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote);
    ROLES.forEach(r=>{const sel=document.createElement('select');sel.className='slotSkin';sel.title=ROLE[r].name+'的外觀';
      const o=(v,t)=>{const e=document.createElement('option');e.value=v;e.textContent=t;sel.appendChild(e);};o('__char','外觀：跟著球員');
      ids.forEach(id=>o(id,SKINS[id].name+(SKINS[id].gltf?'':`（${Math.round(SKINS[id].size/1048576)} MB，選了才下載）`)));
      sel.value=prep.skinPin[r]&&prep.skins[r]&&SKINS[prep.skins[r]]?prep.skins[r]:'__char';
      sel.onchange=async()=>{const v=sel.value;if(v==='__char'){delete prep.skinPin[r];const c=CHAR_SKIN[prep.chars[r]];if(c)prep.skins[r]=c;}
        else{prep.skinPin[r]=1;prep.skins[r]=v;savePrep();if(!SKINS[v].gltf){sel.disabled=true;sel.options[sel.selectedIndex].textContent='下載中…';await loadRemote(v);}}
        savePrep();rebuildRigs();PV.role=null;if(!$('vPrep').hidden){renderPrep();pvShow(r,prep.chars[r]);}};
      sb.appendChild(sel);});}
  const tb=$('pTeam');if(tb){tb.querySelectorAll('.pill').forEach(b=>b.onclick=()=>{S.team=+b.dataset.v;saveS();renderPrep();});press(tb,String(+S.team===6?6:4));}
  const six=+S.team===6,box=$('pChars');box.innerHTML='';
  ROLES.forEach(r=>{const line=document.createElement('div');line.className='line';
    line.innerHTML=`<div class="lbl">${ROLE[r].name}${r===prep.role?'<small>你</small>':'<small style="color:var(--dim)">隊友</small>'}</div><div class="cards"></div>`;
    const cards=line.querySelector('.cards');
    // 自己的位置：用自己的角色檔案（能力靠熟練度，技能組合在「我的角色」換）
    if(r===prep.role&&pf){const b=document.createElement('button');b.className='cc';b.dataset.v='__me';
      b.innerHTML=`<div class="top"><img class="th" data-th="${pf.look}" alt="" ${PV.thumbs[pf.look]?`src="${PV.thumbs[pf.look]}"`:'hidden'}><span class="sw" ${PV.thumbs[pf.look]?'hidden':''}></span><div><div class="nm"></div><div class="ty">我的角色</div><small style="color:var(--dim)">換角色、技能組合 ▶</small></div></div>`;
      b.querySelector('.nm').textContent=pf.name;b.onclick=()=>{if(PV.cid==='__me'&&PV.role===r)openProfile();else pvShow(r,'__me');};cards.appendChild(b);press(cards,'__me');box.appendChild(line);return;}
    CHARS[r].forEach(c=>{const b=document.createElement('button');b.className='cc';b.dataset.v=c.id;const th=PV.thumbs[c.id];
      b.innerHTML=`<div class="top"><img class="th" data-th="${c.id}" alt="" ${th?`src="${th}"`:'hidden'}><span class="sw" style="background:${c.hair}" ${th?'hidden':''}></span><div><div class="nm">${c.name}</div><div class="ty">${c.type}</div><small style="color:var(--dim)">隊友（AI）</small></div></div>`;
      b.onclick=()=>{pickChar(r,c.id);renderPrep();pvShow(r,c.id);};cards.appendChild(b);});
    press(cards,prep.chars[r]);box.appendChild(line);});
  if(!PV.role||!$('pChars').contains(document.activeElement))pvShow(prep.role,pf?'__me':prep.chars[prep.role]);
  renderMode();
}
export function renderHelp(){
  const K=a=>`<kbd>${k1(a)}</kbd>`,air='<i>空中</i>',hold='<i>按住</i>';
  const G=[{t:'移動與鏡頭',rows:[['滑鼠','轉鏡頭（點一下畫面鎖定游標）'],[`${K('fwd')}${K('left')}${K('back')}${K('right')}`,'往鏡頭方向跑'],[K('jump'),'跳；往網前跑幾步再跳＝助跑，跳更高、打更重'],[K('cam'),'切換鏡頭：動作視角／固定視角／轉播']]},
   {t:'進攻',sub:'球托給你時',rows:[[`${K('jump')} → ${air}${K('atk')}`,'扣球：按下去就一定打得到，在跳躍最高點出手最強'],['準星','畫面中央的準星指到哪裡，球就往哪裡打'],['攔網牆','起跳後網上會出現對方攔網手的紅色矩形：打縫隙或頭上＝乾淨過網；虛線外側＝可能打手出界；打正中間要看力量'],['力量','助跑越長、跳越高、在最高點出手，球越重越難攔'],['旋球','空中按滑鼠左鍵＝左旋扣球、右鍵＝右旋扣球（球會往那邊彎），鍵盤扣球鍵＝不旋；出手前滑鼠甩動會再加旋轉，往下甩＝上旋'],[`${K('call')}`,'要球：舉球員會把下一球舉給你'],[`${K('stype')}／滾輪`,'要哪種球（只有你看得到）：中間手 自動／A快／B快／背快／高球；左右攻 自動／高球／平快／半快（快攻要先衝到黃圈、舉球前就起跳；一傳不好會降級）'],[`${air}${K('tip')}`,'輕打：把球輕輕推到準星位置'],[K('call'),'叫球（按一下開、再按一下關）：開著時舉球手優先托給你；好幾個人都開著就由舉球手挑']]},
   {t:'舉球',sub:'你選舉球手時，隊友一傳後輪到你',rows:[['黃圈','地上的黃圈是球落到頭上的位置，跑過去（一傳會傳高一點，球飛過來時畫面變慢，慢的程度在設定「舉球思考時間」調整）'],['準星','對準要托給的攻手（頭上出現黃色標記）'],[K('atk'),'舉球（差一點會自動跨一步）'],[`${K('jump')} → ${air}${K('rcv')}`,'跳舉：一傳靠網又高時跳起來，在空中按右鍵托球，節奏更快'],[`${K('jump')} → ${air}${K('atk')}`,'二次攻擊：跳起來按左鍵直接扣過網'],[`${K('jump')} → ${air}${K('tip')}`,'二次球：舉球員直接吊過網'],[`${K('s1')}${K('s2')}${K('s3')}`,'直接指定托給左攻／中間／右攻（不按就看準星）；對方發球或進攻時就能先選好下一球'],[`${K('stype')}／滾輪`,'切換攻擊方式：自動、高球（最穩）、平快（邊線低平快）、半快（左攻網前偏中間、右攻你背後）、A快（你正前方）、B快（你前方約 2 公尺）、背快（你背後約 1 公尺）；快攻家族只有中間手，選給左右攻會改平快／半快；一傳太差時改托修正高球'],[K('tip'),'二次吊球：直接把球推過網'],[`${hold}${K('rcv')}`,'墊球舉：比較保險，但沒那麼準']]},
   {t:'接球・防守',rows:[[`${hold}${K('rcv')}`,'接球姿勢：球掉進手臂就自動墊給舉球手'],[`<i>跑動中</i>${K('rcv')}`,'球太遠時飛撲'],[`<i>網前</i>${K('block')}`,'攔網：對方攻手起跳時按，原地起跳、手自動舉高、會往球的位置橫移']]},
   {t:'發球',sub:'輪到你發球時',rows:[[K('stype')+'／滾輪','切換發球類型：飄球、跳發、平飄、跳飄（畫面上會顯示目前選的）'],[K('atk'),'拋球（發目前選的類型），球到手上方再按一次'],[`${hold}${K('mod')}＋${K('atk')}`,'跳發：快又重'],[K('rcv'),'跳飄球：右鍵拋球，自動助跑起跳，在空中再按一次（左右鍵都可以）。球不旋轉、弧線平、會飄，最難接'],['準星','發球落點']]},
   {t:'技能',sub:'右下角量表滿了才能用',rows:[[K('skill'),'發動技能：在「我的角色」挑技能卡帶上場：主動卡 1 張＋被動卡 3 張（全部都能選，看對手換；練越多開越多格，第 2 張主動卡按另一個鍵）'],['集氣','碰到球、得分、每打完一球都會集氣；一場至少能放一兩次']]},
   {t:'其他',rows:[[K('pause'),'暫停（Esc 也會放開滑鼠；多人連線時不會暫停）']]}];
  const notes=[['畫面提示',['球後面的白線是飛行軌跡，前面的點是接下來會飛的路線：黃色會落在我方，藍色落在對方','球跑出畫面時，畫面邊緣會有黃色箭頭指向球','地上的光圈是落點；黃色起跳圈出現時，跑過去在「跳！」時起跳']],
    ['成長（熟練度）',['主選單「我的角色」：最多 3 個角色；能力＝基本 3＋自己配的 18 點＋熟練度，最高 10；可以選左右撇子、編成隊友','做什麼動作就漲什麼：扣球漲力量、接球漲接球、攔網漲攔網…不用自己加點；一場每條最多漲 3 級','自由比賽、訓練、多人連線都會累積，同一個角色每個模式都能用','每場兩隊有一樣多位「王牌」（頭上有 ★），屬性 +2：普通 1 位、困難 2 位、地獄 3 位；全國大賽對手有幾位特殊敵人，我方就有幾位']],
    ['全國大賽',['主選單「全國大賽」：地區預賽 3 所、縣市決賽 3 所、全國大賽 4 所，照順序打，打贏才開下一所；決賽三局兩勝','每所學校有特殊敵人（左撇子、怪力、彈力、接球鐵壁、魔術舉球、百變攻手、發球怪物、巨塔），出賽前看對手情報，挑對策技能帶上場','輸了可以換技能重打，進度不會掉；進度記在你的角色上']],
    ['多人連線',['主選單「多人連線」：房主建立房間，朋友輸入代碼加入，各自選位置，沒人坐的位置由 AI 打','需要先執行 server.js（離線包裡有「多人連線伺服器.bat」），再用 cloudflared 分享網址']],
    ['規則',['4 對 4，先取設定分數且領先 2 分獲勝','得分的一方發球；換發時換下一位發球（四個人輪流，舉球員也要發）','每隊最多碰三次，同一人不能連碰，攔網不算次數']]];
  $('helpList').innerHTML=G.map(g=>`<div class="cg"><h4>${g.t}${g.sub?`<small>${g.sub}</small>`:''}</h4>${g.rows.map(([k,t])=>`<div class="cr"><span class="ck">${k}</span><span>${t}</span></div>`).join('')}</div>`).join('')
    +notes.map(([t,l])=>`<div class="cg"><h4>${t}</h4><ul>${l.map(x=>`<li>${x}</li>`).join('')}</ul></div>`).join('');}

export function init_ui_prep(){
if($('pMode')){$('pMode').onclick=e=>{const b=e.target.closest('button');if(!b)return;MATCH.mode=b.dataset.v;renderMode();};
  $('pDiff').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.diff=b.dataset.v;saveS();if(typeof syncSeg==='function')syncSeg();renderMode();};}

}

export function init_ui_prep_2(){
$('pGo').onclick=()=>{show(null);newGame();g3.focus();try{const r=g3.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}};
}
