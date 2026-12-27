// 帳號（設定頁裡的一列＋對話框）：綁手機號碼、產生連結碼、在這台電腦登入、登出
// 只有從遊戲伺服器開的網頁才會出現（core/cloud.js 的 cloudOn）；離線版、測試畫面完全不變。
import { cloudAccount, cloudBindPhone, cloudLinkCode, cloudLocal, cloudLogin, cloudLoginCancel, cloudLogout, cloudName, cloudOn, cloudUseLocal, cloudUseRemote } from '../core/cloud.js';
import { $ } from '../core/dom.js';

const acEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 一份存檔的摘要：角色名字、打過幾場、大賽贏過幾所學校
function acSummary(kv) {
  let d = null; try { d = JSON.parse((kv || {})['vb-profiles'] || 'null'); } catch (e) {}
  const pfs = (d && Array.isArray(d.slots) ? d.slots : []).filter(Boolean);
  if (!pfs.length) return '（沒有角色檔案）';
  return pfs.map(pf => `${acEsc(pf.name || '無名球員')}：${pf.games | 0} 場、大賽贏 ${Object.keys((pf.tour && pf.tour.clear) || {}).length} 校`).join('<br>');
}

// 這份存檔有沒有真的玩過：任何一個角色打過比賽或大賽贏過學校
function acPlayed(kv) { let d = null; try { d = JSON.parse((kv || {})['vb-profiles'] || 'null'); } catch (e) {} return !!(d && Array.isArray(d.slots) && d.slots.some(pf => pf && ((pf.games | 0) > 0 || Object.keys((pf.tour && pf.tour.clear) || {}).length))); }

function acDialog(html) {
  let el = $('vAcc');
  if (!el) { el = document.createElement('div'); el.className = 'page'; el.id = 'vAcc'; el.style.zIndex = '40'; el.innerHTML = '<div class="wrap"><div class="box"></div></div>'; document.body.appendChild(el); }
  el.querySelector('.box').innerHTML = html; el.hidden = false;
  return el.querySelector('.box');
}
const acClose = () => { const el = $('vAcc'); if (el) el.hidden = true; };
const acMsg = (box, m, bad) => { const p = box.querySelector('.acMsg'); if (p) { p.textContent = m; p.style.color = bad ? '#ff7a7a' : ''; } };

async function acRender() {
  const row = $('acRow'); if (!row) return;
  const info = row.querySelector('.acInfo'), btns = row.querySelector('.acBtns');
  let a; try { a = await cloudAccount(); } catch (e) { info.textContent = '連不上伺服器存檔'; btns.innerHTML = ''; return; }
  info.textContent = a.phone ? `手機 ${a.phone}・已同步` : a.name ? `${a.name}・已同步` : '還沒取名字，只存在這台';
  { const n = row.querySelector('.acNote'); if (n) n.textContent = a.phone ? '別台電腦用手機號碼加連結碼登入，就能接著玩。' : a.name ? '換網址或換裝置，輸入同一個名字就接得回來。' : '取一個名字，換手機或電腦也能接著玩。'; }
  if (!a.phone && !a.name && !acSt.asked) { acSt.asked = true; let skip = false; try { skip = navigator.webdriver || sessionStorage.getItem('ac-name-skip') === '1'; } catch (e) {} if (!skip) acNameDlg(true); }
  btns.innerHTML = (a.phone ? '<button class="tb" data-a="link">產生連結碼</button>' : '<button class="tb" data-a="bind">綁定手機號碼</button>') +
    (a.phone ? '' : `<button class="tb" data-a="name">${a.name ? '換名字登入' : '用名字登入'}</button>`) + (a.phone ? '<button class="tb" data-a="login">換別的帳號登入</button>' : '<button class="tb" data-a="login">用手機登入</button>') + (a.phone ? '<button class="tb" data-a="logout">登出</button>' : '');
  btns.querySelectorAll('button').forEach(b => b.onclick = () => ({ bind: acBind, link: acLink, login: acLoginDlg, logout: acLogoutDlg, name: () => acNameDlg(false) })[b.dataset.a]());
}

// 用名字登入（沒有密碼，最簡單）：第一次來會自動跳出來；換網址、換裝置輸入同一個名字就把存檔接回來
const acSt = { asked: false };
function acNameDlg(first) {
  const box = acDialog(`<h2>${first ? '你叫什麼名字？' : '用名字登入'}</h2><p class="sub">輸入一個名字，進度就會跟著這個名字存在伺服器上。之後換網址、換手機或電腦，輸入同一個名字就能接著玩。<br>沒有密碼：知道名字的人也能開這份存檔，請取一個別人猜不到的。</p>
    <div class="row nForm"><span>名字</span><input id="acName" maxlength="16" placeholder="2～16 個字" autocomplete="username"></div><p class="sub acMsg"></p>
    <div class="row"><button class="mb" id="acOk">確定</button><button class="mb" id="acNo">${first ? '先不要' : '取消'}</button></div>`);
  box.querySelector('#acNo').onclick = () => { if (first) { try { sessionStorage.setItem('ac-name-skip', '1'); } catch (e) {} } acClose(); };
  const go = async () => {
    let r; try { acMsg(box, '確認中…'); r = await cloudName(box.querySelector('#acName').value); } catch (e) { acMsg(box, e.message, true); return; }
    if (!r.token) { acClose(); acRender(); return; }                        // 新名字（或本來就是這個名字）：記在這台的帳號上
    const local = cloudLocal(), remoteHas = !!(r.kv && r.kv['vb-profiles']), localHas = acPlayed(local);   // 這台只有剛開起來自動建的空檔案（沒打過比賽）就不用問，直接接回帳號的
    if (!remoteHas) { await cloudUseLocal(r); acClose(); acRender(); return; }
    if (!localHas) { await acRemote(box, r); return; }
    acChoose(r, local);
  };
  box.querySelector('#acOk').onclick = go; box.querySelector('#acName').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); };
  box.querySelector('#acName').focus();
}

function acBind() {
  const box = acDialog(`<h2>綁定手機號碼</h2><p class="sub">綁定之後，可以在別台電腦用「手機號碼＋連結碼」登入同一個帳號。不會發簡訊；伺服器不存原始號碼，只存號碼的雜湊值（看不出原本的號碼）。</p>
    <div class="row nForm"><span>手機號碼</span><input id="acPhone" inputmode="tel" maxlength="16" placeholder="0912345678"></div><p class="sub acMsg"></p>
    <div class="row"><button class="mb" id="acOk">綁定</button><button class="mb" id="acNo">取消</button></div>`);
  box.querySelector('#acNo').onclick = acClose;
  box.querySelector('#acOk').onclick = async () => { try { await cloudBindPhone(box.querySelector('#acPhone').value); acClose(); acRender(); } catch (e) { acMsg(box, e.message, true); } };
  box.querySelector('#acPhone').focus();
}

async function acLink() {
  const box = acDialog('<h2>連結碼</h2><p class="sub acMsg">產生中…</p><div class="row"><button class="mb" id="acNo">關閉</button></div>');
  box.querySelector('#acNo').onclick = acClose;
  try { const r = await cloudLinkCode(); box.querySelector('.acMsg').innerHTML = `在另一台電腦開「設定 → 帳號 → 管理」，按「用手機登入」，輸入手機號碼和這組碼：<br><b style="display:block;text-align:center;font-size:44px;letter-spacing:8px;color:var(--gold);margin:10px 0">${acEsc(r.code)}</b><br>${r.minutes} 分鐘內有效、只能用一次。不要給別人看。`; }
  catch (e) { acMsg(box, e.message, true); }
}

function acLoginDlg() {
  const box = acDialog(`<h2>在這台電腦登入</h2><p class="sub">先在已經登入的電腦：設定 → 帳號 → 管理 → 產生連結碼。</p>
    <div class="row nForm"><span>手機號碼</span><input id="acPhone" inputmode="tel" maxlength="16" placeholder="0912345678"></div><div class="row nForm"><span>連結碼</span><input id="acCode" inputmode="numeric" maxlength="6" placeholder="6 位數"></div><p class="sub acMsg"></p>
    <div class="row"><button class="mb" id="acOk">登入</button><button class="mb" id="acNo">取消</button></div>`);
  box.querySelector('#acNo').onclick = acClose;
  box.querySelector('#acOk').onclick = async () => {
    let login; try { acMsg(box, '登入中…'); login = await cloudLogin(box.querySelector('#acPhone').value, box.querySelector('#acCode').value.trim()); } catch (e) { acMsg(box, e.message, true); return; }
    const local = cloudLocal(), remoteHas = !!(login.kv && login.kv['vb-profiles']), localHas = !!local['vb-profiles'];
    if (!remoteHas) { await cloudUseLocal(login); acClose(); acRender(); return; }   // 帳號是空的：直接用這台的
    if (!localHas) { await acRemote(box, login); return; }
    acChoose(login, local);
  };
  box.querySelector('#acPhone').focus();
}

// 兩邊都有存檔：問玩家要用哪一份
function acChoose(login, local) {
  const box = acDialog(`<h2>要用哪一份存檔？</h2><p class="sub">這台電腦本來就有存檔。選一份，另一份會被蓋掉。</p>
    <div class="row" style="align-items:stretch">
      <div style="flex:1;min-width:14em;padding:10px 12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.2);display:flex;flex-direction:column;gap:8px;align-items:flex-start"><h3 style="margin:0">帳號（${login.name ? '名字 ' + acEsc(login.name) : '手機 ' + acEsc(login.phone)}）</h3><p class="sub">${acSummary(login.kv)}</p><button class="mb" id="acR">用帳號的</button></div>
      <div style="flex:1;min-width:14em;padding:10px 12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.2);display:flex;flex-direction:column;gap:8px;align-items:flex-start"><h3 style="margin:0">這台電腦</h3><p class="sub">${acSummary(local)}</p><button class="mb" id="acL">用這台的</button></div>
    </div><p class="sub acMsg"></p><div class="row"><button class="mb" id="acNo">先不要登入</button></div>`);
  box.querySelector('#acNo').onclick = () => { cloudLoginCancel(); acClose(); };
  box.querySelector('#acR').onclick = () => acRemote(box, login);
  box.querySelector('#acL').onclick = async () => { acMsg(box, '上傳中…'); await cloudUseLocal(login); acClose(); acRender(); };
}
async function acRemote(box, login) {
  acMsg(box, '下載存檔中…（有匯入的角色模型會比較久）');
  try { await cloudUseRemote(login); } catch (e) { cloudLoginCancel(); acMsg(box, '下載失敗：' + e.message, true); return; }
  location.reload();
}

function acLogoutDlg() {
  const box = acDialog(`<h2>登出</h2><p class="sub">這台電腦的存檔會留著，但不再跟這個帳號同步（會變成一個只存在這台瀏覽器的新帳號）。之後可以用連結碼再登入。</p>
    <div class="row"><button class="mb" id="acOk">登出</button><button class="mb" id="acNo">取消</button></div>`);
  box.querySelector('#acNo').onclick = acClose;
  box.querySelector('#acOk').onclick = async () => { await cloudLogout(); acClose(); acRender(); };
}

export function init_ui_account() {
  if (!cloudOn) return;
  const h = $('vSet') && $('vSet').querySelector('.box h2'); if (!h) return;
  const row = document.createElement('div'); row.className = 'row'; row.id = 'acRow';
  row.innerHTML = '<span>帳號</span><span class="sub acInfo">讀取中…</span><button class="tb acTog" type="button" aria-expanded="false">管理</button><div class="acMore" hidden><p class="sub acNote"></p><span class="acBtns" style="display:flex;gap:6px;flex-wrap:wrap"></span></div>';
  { const t = row.querySelector('.acTog'), m = row.querySelector('.acMore'); t.onclick = () => { m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); t.textContent = m.hidden ? '管理' : '收起'; if (!m.hidden) row.scrollIntoView({ block: 'center' }); }; }
  h.after(row);
  new MutationObserver(() => { if (!$('vSet').hidden) acRender(); }).observe($('vSet'), { attributes: true, attributeFilter: ['hidden'] });
  setTimeout(acRender, 2500);
}
