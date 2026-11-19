// 主選單按鈕
import { $ } from '../core/dom.js';
import { prep } from '../model/lineup.js';
import { MATCH } from '../sim/modes/config.js';
import { openMocap } from './mocapTool.js';
import { show } from './screens.js';
import { openSettings } from './settings.js';
import { renderTrain } from './training.js';
import { openTree } from './tree.js';

export function init_ui_menu(){
$('mTrain').onclick=()=>{renderTrain();show('vTrain');};
$('mTree').onclick=()=>openTree(prep.chars[prep.role]||null);
}

export function init_ui_menu_2(){
$('mStart').onclick=()=>{if(MATCH.mode==='career')MATCH.mode='free';show('vPrep');};$('mCareer').onclick=()=>show('vCareer');$('mHelp').onclick=()=>show('vHelp');$('mSettings').onclick=openSettings;$('mMocap').onclick=()=>openMocap();
}
