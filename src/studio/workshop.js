// 繪圖工坊：大招演出（cut-in）編輯。選一個主動技能，改小字、名稱、樣式、顏色、秒數，按預覽看效果。
// 「存到遊戲」寫進瀏覽器的 v3d-cutin：同一個網址下的遊戲發動技能時就會用這份設定；也可以匯出／匯入 JSON。
import { load, store } from '../core/storage.js';
import { CUTIN_STYLES, cutinOf } from '../data/cutins.js';
import { TSK } from '../data/skilltree.js';
import { playCutin } from '../view/cutin.js';

const $ = id => document.getElementById(id);
const ACT = TSK.filter(s => s.act);
let custom = load('v3d-cutin', {}) || {};

// snap()：回傳目前 3D 檢視的畫面（當作角色特寫）；name()：目前載入的角色名稱
export function initWorkshop(snap, name) {
  const sk = $('ciSk'), cur = () => ACT.find(s => s.id === sk.value) || ACT[0];
  sk.innerHTML = ACT.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
  $('ciStyle').innerHTML = CUTIN_STYLES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  const conf = () => { const s = cur(), c = cutinOf(s.id, custom); return { ...c, col: c.col || s.col, text: c.text || '' }; };
  const fill = () => { const c = conf(); $('ciTag').value = c.tag; $('ciText').value = c.text; $('ciText').placeholder = cur().name; $('ciStyle').value = c.style; $('ciCol').value = c.col; $('ciCol2').value = c.col2; $('ciDur').value = c.dur; $('ciDurV').textContent = (+c.dur).toFixed(2) + ' 秒'; };
  const read = () => { const o = { tag: $('ciTag').value.slice(0, 24), style: $('ciStyle').value, col: $('ciCol').value, col2: $('ciCol2').value, dur: +$('ciDur').value }; const t = $('ciText').value.trim().slice(0, 16); if (t) o.text = t; custom[cur().id] = o; $('ciDurV').textContent = o.dur.toFixed(2) + ' 秒'; };
  const play = () => { const c = conf(); playCutin({ name: name() || '角色名稱', skill: c.text || cur().name, col: c.col, col2: c.col2, tag: c.tag, style: c.style, dur: c.dur, img: snap() }); };
  const say = t => { $('ciMsg').textContent = t; };
  sk.onchange = fill;
  for (const id of ['ciTag', 'ciText', 'ciStyle', 'ciCol', 'ciCol2', 'ciDur']) $(id).oninput = read;
  $('ciPlay').onclick = play;
  $('ciSave').onclick = () => { read(); store('v3d-cutin', custom); say('已存到這個瀏覽器，遊戲重新整理後生效'); };
  $('ciReset').onclick = () => { delete custom[cur().id]; store('v3d-cutin', custom); fill(); say('這個技能已還原成預設'); };
  $('ciExport').onclick = () => { read(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(custom, null, 1)], { type: 'application/json' })); a.download = 'volleyball-cutin.json'; a.click(); };
  $('ciImport').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (d && typeof d === 'object') { custom = d; store('v3d-cutin', custom); fill(); say('已匯入'); } } catch (err) { say('檔案讀不懂'); } }); };
  fill();
  return { play };
}
