// 主選單按鈕
import { $ } from '../core/dom.js';
import { MATCH } from '../sim/modes/config.js';
import { openLab } from './lab/page.js';
import { show } from './screens.js';
import { openSettings } from './settings.js';
import { renderTrain } from './training.js';
import { openProfile } from './profile.js';
import { openTour } from './tour.js';
import { icon } from './icons.js';

// 「更多」：平常用不到的工具收在一張小面板裡，點外面、按 Esc、選了一項都會收起來
export function menuMore(on){const m=$('menuMore'),b=$('mMore');if(!m||!b)return;m.hidden=!on;b.setAttribute('aria-expanded',String(!!on));if(on){const f=m.querySelector('.mmG .tb');if(f)f.focus();}}

export function init_ui_menu(){
document.querySelectorAll('#vMenu [data-ic]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.ic)));   // 小按鈕前面的圖示
$('mMore').onclick=e=>{e.stopPropagation();menuMore($('menuMore').hidden);};$('menuMore').addEventListener('click',e=>{if(e.target.id==='menuMore'||e.target.closest('.mmG .tb,.mmX'))menuMore(false);},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('menuMore').hidden){menuMore(false);$('mMore').focus();}});
$('mTrain').onclick=()=>show('vTrain');new MutationObserver(()=>{if(!$('vTrain').hidden)renderTrain();}).observe($('vTrain'),{attributes:true,attributeFilter:['hidden']});   // 不管從哪裡回到訓練頁，等級都重畫（不讓 screens.js import training.js：會多繞一圈互相 import）
{const t=$('mTeam');if(t)t.onclick=()=>openProfile();}   // 「我的球隊」直接從主選單進（以前只能從生涯頁、出賽頁繞）
$('mTree').onclick=()=>show('vCareer');$('crTeam').onclick=()=>openProfile();$('mStage').onclick=()=>{MATCH.mode='free';show('vStage');};$('mRoster').onclick=()=>show('vRoster');
}

export function init_ui_menu_2(){
$('mStart').onclick=()=>{MATCH.mode='free';show('vPrep');};$('mTour').onclick=()=>openTour();$('mHelp').onclick=()=>show('vHelp');$('mSettings').onclick=openSettings;$('mSkin').onclick=()=>openLab();
}
