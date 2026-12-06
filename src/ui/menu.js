// 主選單按鈕
import { $ } from '../core/dom.js';
import { MATCH } from '../sim/modes/config.js';
import { openMocap } from './mocapTool.js';
import { show } from './screens.js';
import { openSettings } from './settings.js';
import { renderTrain } from './training.js';
import { openProfile } from './profile.js';
import { openTour } from './tour.js';

export function init_ui_menu(){
$('mTrain').onclick=()=>{renderTrain();show('vTrain');};
$('mTree').onclick=()=>show('vCareer');$('crTeam').onclick=()=>openProfile();$('mStage').onclick=()=>show('vStage');$('mRoster').onclick=()=>show('vRoster');
}

export function init_ui_menu_2(){
$('mStart').onclick=()=>{MATCH.mode='free';show('vPrep');};$('mTour').onclick=()=>openTour();$('mHelp').onclick=()=>show('vHelp');$('mSettings').onclick=openSettings;$('mMocap').onclick=()=>openMocap();
}
