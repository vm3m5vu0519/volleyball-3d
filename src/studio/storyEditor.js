// 劇情編輯器（2026-12-07，暫時版）：編全國大賽的文字劇本。左邊選場景、中間改文字、右邊是寫法說明。
// 「存到遊戲」寫進瀏覽器的 v3d-story-custom：同一個網址下的遊戲就會用改過的版本；「在遊戲裡試播」另開遊戲分頁直接播這一段；可以匯出／匯入 JSON 分享。
import { load, store } from '../core/storage.js';
import { LOBBY_ART } from '../data/lobbyArt.js';
import { STORY, STORY_BG, storyCheck, storyParse } from '../data/story.js';
import { SCHOOLS, SCHOOL_ORDER } from '../data/tournament.js';

const $ = id => document.getElementById(id), KEY = 'v3d-story-custom', PART = { pre: '賽前', win: '贏了之後', lose: '輸了之後' };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let custom = load(KEY, {}) || {}, cur = 'prologue';
const label = id => { if (id === 'prologue') return '序章'; if (id === 'ending') return '尾聲'; const [s, k] = id.split('.'); return SCHOOLS[s] && PART[k] ? `${SCHOOLS[s].name}・${PART[k]}` : id; };
const ids = () => { const base = ['prologue', ...SCHOOL_ORDER.flatMap(s => ['pre', 'win', 'lose'].map(k => s + '.' + k)), 'ending'].filter(id => STORY[id]); return base.concat(Object.keys(custom).filter(id => !base.includes(id))); };
const textOf = id => typeof custom[id] === 'string' ? custom[id] : (STORY[id] || '').replace(/^\n/, '');
const say = (t, bad) => { $('seMsg').textContent = t; $('seMsg').style.color = bad ? '#ff8a8a' : ''; };
function list() { $('seList').innerHTML = ids().map(id => `<button data-id="${esc(id)}" aria-pressed="${id === cur}">${typeof custom[id] === 'string' ? '<i>●</i>' : ''}${esc(label(id))}<small>${esc(id)}</small></button>`).join(''); }
function open(id) { cur = id; $('seText').value = textOf(id); $('seName').textContent = label(id); $('seState').textContent = typeof custom[id] === 'string' ? '（已改過）' : STORY[id] ? '（內建）' : '（自己加的）'; list(); say(''); }
function check() { const e = storyCheck($('seText').value, LOBBY_ART.map(a => a.id)), n = storyParse($('seText').value).filter(s => s.t === 'say').length; say(e.length ? '有問題：' + e.join('；') : `沒有問題（${n} 句台詞）`, e.length > 0); return !e.length; }
function save() { const t = $('seText').value; if (STORY[cur] && t.trim() === STORY[cur].trim()) delete custom[cur]; else custom[cur] = t; store(KEY, custom); open(cur); }
export function initStoryEditor() {
  if (!$('seOpen')) return;
  $('seHelpIds').textContent = LOBBY_ART.map(a => `${a.id}（${a.name}）`).join('、'); $('seHelpBg').textContent = Object.keys(STORY_BG).map(k => `${k}（${STORY_BG[k]}）`).join('、');
  $('seOpen').onclick = () => { custom = load(KEY, {}) || {}; $('seWrap').hidden = false; open(cur); };
  $('seClose').onclick = () => { $('seWrap').hidden = true; };
  $('seList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) open(b.dataset.id); };
  $('seCheck').onclick = check;
  $('seSave').onclick = () => { const ok = check(); save(); say(ok ? '已存到這個瀏覽器，遊戲重新整理後生效' : '已存，但還有問題要修（遊戲會把看不懂的行當旁白）', !ok); };
  $('sePlay').onclick = () => { save(); window.open(new URL('./', location.href).href.replace(/studio(\.html)?\/?$/, '') + '#story=' + encodeURIComponent(cur), 'v3dStoryPreview'); say('已存檔並在另一個分頁試播'); };
  $('seReset').onclick = () => { delete custom[cur]; store(KEY, custom); if (!STORY[cur]) cur = 'prologue'; open(cur); say('這一段已還原'); };
  $('seNew').onclick = () => { const id = $('seNewId').value.trim(); if (!/^[\w.]{2,30}$/.test(id)) { say('代號只能用英文、數字、底線和點（2～30 個字）', true); return; } if (!custom[id] && !STORY[id]) { custom[id] = '@bg gym\n@show haru left\nharu: （在這裡寫台詞）\n'; store(KEY, custom); } $('seNewId').value = ''; open(id); };
  $('seExport').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(custom, null, 1)], { type: 'application/json' })); a.download = 'volleyball-story.json'; a.click(); say('已匯出（只包含改過和自己加的場景）'); };
  $('seImport').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (d && typeof d === 'object' && !Array.isArray(d)) { custom = {}; for (const k in d) if (typeof d[k] === 'string') custom[k] = d[k]; store(KEY, custom); open(cur in custom || STORY[cur] ? cur : 'prologue'); say('已匯入 ' + Object.keys(custom).length + ' 段'); } else say('檔案格式不對', true); } catch (err) { say('讀不懂這個檔案', true); } e.target.value = ''; }); };
}
