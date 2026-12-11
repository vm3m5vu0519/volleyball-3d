// 帳號＋伺服器存檔同步（伺服器端見 net/savedb.js，存在 SQLite）
// 只有從遊戲伺服器開的網頁才會啟動：tools/stage-server.mjs 在頁面放 window.VB_SAVE=1；雙擊離線版、測試伺服器都不會連線。
// - 每台瀏覽器第一次來，伺服器發一組憑證（vb-save-token），之後憑它找資料。綁手機號碼後可以用「連結碼」在別台電腦登入。
// - 瀏覽器的 localStorage／IndexedDB 仍然是主要存檔（離線也能玩），伺服器跟著同步一份。
// - 同步內容：localStorage 裡 fb-／vb-／v3d- 開頭的所有存檔，IndexedDB 的匯入角色（vb-skins）和配件模型（vb-acc）。
// 頂層名稱都用 cloud 開頭：遊戲打包保留頂層全域名稱，避免撞名。

export const cloudOn = (() => { try { return globalThis.VB_SAVE === 1 && /^https?:$/.test(location.protocol) && typeof fetch === 'function'; } catch (e) { return false; } })();
const cloudSt = { tok: null, known: null, tm: 0, busy: false, again: false, hold: false, started: false, KEY: /^(fb-|vb-|v3d-)/, TOK: 'vb-save-token', IDB: [['vb-skins', 'skins'], ['vb-acc', 'acc']] };
const cloudUrl = p => 'api/' + p;   // 相對路徑：遊戲 / 和工作室 /studio 都對到 /api

async function cloudFetch(p, opt = {}, tok = cloudSt.tok) {
  const h = Object.assign({}, opt.headers || {}); if (tok) h.authorization = 'Bearer ' + tok;
  if (opt.json !== undefined) { h['content-type'] = 'application/json'; opt = Object.assign({}, opt, { method: opt.method || 'POST', body: JSON.stringify(opt.json) }); }
  const r = await fetch(cloudUrl(p), Object.assign({}, opt, { headers: h }));
  if (!r.ok) { let m = ''; try { m = (await r.json()).err; } catch (e) {} throw Object.assign(new Error(m || ('伺服器回應 ' + r.status)), { status: r.status }); }
  return r;
}
const cloudJson = (p, opt, tok) => cloudFetch(p, opt, tok).then(r => r.json());

function cloudLocalKv() {
  const o = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (cloudSt.KEY.test(k) && k !== cloudSt.TOK) o[k] = localStorage.getItem(k); } } catch (e) {}
  return o;
}

// 跟上次伺服器確認過的內容比，只送有變的（keepalive：關網頁時也送得出去）
async function cloudPushKv(keepalive) {
  if (!cloudSt.known || !cloudSt.tok || cloudSt.hold) return;
  if (cloudSt.busy) { cloudSt.again = true; return; }
  const cur = cloudLocalKv(), set = {}, del = [];
  for (const k in cur) if (cloudSt.known[k] !== cur[k]) set[k] = cur[k];
  for (const k in cloudSt.known) if (!(k in cur)) del.push(k);
  if (!Object.keys(set).length && !del.length) return;
  cloudSt.busy = true;
  try { await cloudFetch('save', { json: { set, del }, keepalive: !!keepalive }); Object.assign(cloudSt.known, set); for (const k of del) delete cloudSt.known[k]; } catch (e) {} finally { cloudSt.busy = false; }
  if (cloudSt.again) { cloudSt.again = false; cloudKv(); }
}

/** storage.store 寫完之後呼叫：稍等一下再一起送 */
export function cloudKv() { if (!cloudOn) return; clearTimeout(cloudSt.tm); cloudSt.tm = setTimeout(() => cloudPushKv(false), 800); }

const cloudSize = d => d instanceof ArrayBuffer ? d.byteLength : ArrayBuffer.isView(d) ? d.byteLength : (typeof Blob !== 'undefined' && d instanceof Blob) ? d.size : 0;
async function cloudPut(store, rec) {
  if (!rec || rec.id == null || !cloudSt.tok || cloudSt.hold) return;
  const { data, ...meta } = rec, body = cloudSize(data) ? data : new Uint8Array(0);
  try { await cloudFetch(`file/${store}/${encodeURIComponent(rec.id)}?meta=${encodeURIComponent(JSON.stringify(meta))}`, { method: 'PUT', body }); } catch (e) {}
}
async function cloudDel(store, id) { if (!cloudSt.tok || cloudSt.hold) return; try { await cloudFetch(`file/${store}/${encodeURIComponent(id)}`, { method: 'DELETE' }); } catch (e) {} }
/** IndexedDB 存了一筆模型之後呼叫（store：'skins' 或 'acc'） */
export function cloudFile(store, rec) { if (cloudOn) cloudPut(store, rec); }
/** IndexedDB 刪掉一筆模型之後呼叫 */
export function cloudFileDel(store, id) { if (cloudOn) cloudDel(store, id); }

function cloudIdb(name, store, mode, fn) {
  return new Promise((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: 'id' });
    r.onerror = () => no(r.error);
    r.onsuccess = () => { const db = r.result; try { const t = db.transaction(store, mode), s = t.objectStore(store), q = fn(s); t.oncomplete = () => { db.close(); ok(q && q.result); }; t.onerror = () => { db.close(); no(t.error); }; } catch (e) { db.close(); no(e); } };
  });
}

// 整份對一次：伺服器沒有或不一樣的送上去，瀏覽器沒有的從伺服器刪掉
async function cloudUploadAll(snap) {
  cloudSt.known = Object.assign({}, snap.kv || {});
  await cloudPushKv(false);
  for (const [name, store] of cloudSt.IDB) {
    let local;
    try { local = (await cloudIdb(name, store, 'readonly', s => s.getAll())) || []; } catch (e) { continue; }
    const srv = new Map(((snap.files || {})[store] || []).map(f => [f.id, f]));
    for (const rec of local) { const f = srv.get(String(rec.id)); if (!f || f.size !== cloudSize(rec.data)) await cloudPut(store, rec); srv.delete(String(rec.id)); }
    for (const id of srv.keys()) await cloudDel(store, id);
  }
}

async function cloudBoot() {
  try { cloudSt.tok = localStorage.getItem(cloudSt.TOK); } catch (e) { return; }
  let snap = null;
  if (cloudSt.tok) { try { snap = await cloudJson('save'); } catch (e) { if (e.status !== 401) return; cloudSt.tok = null; } }   // 401：憑證被作廢了，開新帳號
  if (!cloudSt.tok) {
    try { const r = await cloudJson('account/new', { json: {} }, null); cloudSt.tok = r.token; localStorage.setItem(cloudSt.TOK, r.token); snap = { kv: {}, files: {} }; } catch (e) { return; }
  }
  await cloudUploadAll(snap);
  if (!cloudSt.started) {   // 有些地方直接寫 localStorage（例如匯入調校檔），定期補送；關網頁前再送一次
    cloudSt.started = true;
    setInterval(() => cloudPushKv(false), 30000);
    addEventListener('pagehide', () => cloudPushKv(true));
  }
}
if (cloudOn) setTimeout(cloudBoot, 1500);

// ---------- 給帳號畫面用（ui/account.js） ----------
/** 目前帳號：{phone}（phone 是遮住中間的號碼；沒綁就是 null） */
export const cloudAccount = () => cloudJson('account');
export const cloudBindPhone = phone => cloudJson('account/phone', { json: { phone } });
/** 產生連結碼：{code, minutes} */
export const cloudLinkCode = () => cloudJson('account/link', { json: {} });
/** 這台瀏覽器現在的存檔（給「要用哪一份」比較用） */
export const cloudLocal = () => cloudLocalKv();
/** 在這台電腦登入：回傳 {token, phone, kv, files}，還沒切換，等玩家選要用哪一份 */
export async function cloudLogin(phone, code) { cloudSt.hold = true; try { return await cloudJson('account/login', { json: { phone, code } }, null); } catch (e) { cloudSt.hold = false; throw e; } }
/** 用名字登入（沒有密碼）。名字已經有人用：回傳 {token, name, kv, files}，還沒切換，等玩家選要用哪一份；沒人用：記在目前的帳號上，回傳 {name, created} */
export async function cloudName(name) { cloudSt.hold = true; let r; try { r = await cloudJson('account/name', { json: { name } }); } catch (e) { cloudSt.hold = false; throw e; } if (!r.token) cloudSt.hold = false; return r; }
/** 登入後取消（不切換） */
export function cloudLoginCancel() { cloudSt.hold = false; }

async function cloudSwitch(login) {
  const old = cloudSt.tok;
  cloudSt.tok = login.token; localStorage.setItem(cloudSt.TOK, login.token);
  if (old && old !== login.token) { try { await cloudFetch('account/logout', { json: {} }, old); } catch (e) {} }   // 舊的（沒綁手機的）帳號刪掉
}
/** 選「用帳號的存檔」：把伺服器的存檔載進這台瀏覽器，之後要重新整理網頁 */
export async function cloudUseRemote(login) {
  const files = [];
  for (const [, store] of cloudSt.IDB) for (const f of (login.files || {})[store] || []) {
    const r = await cloudFetch(`file/${store}/${encodeURIComponent(f.id)}`, {}, login.token);
    files.push([store, Object.assign({}, f.meta || {}, { id: f.id, data: await r.arrayBuffer() })]);
  }
  await cloudSwitch(login);
  for (const k of Object.keys(cloudLocalKv())) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(login.kv || {})) localStorage.setItem(k, v);
  for (const [name, store] of cloudSt.IDB) { try { await cloudIdb(name, store, 'readwrite', s => { s.clear(); for (const [st, rec] of files) if (st === store) s.put(rec); }); } catch (e) {} }
  cloudSt.known = Object.assign({}, login.kv || {}); cloudSt.hold = false;
}
/** 選「用這台電腦的存檔」：把這台的存檔整份蓋到帳號上 */
export async function cloudUseLocal(login) {
  await cloudSwitch(login); cloudSt.hold = false;
  await cloudUploadAll({ kv: login.kv, files: login.files });
}
/** 登出：這台瀏覽器改成一個新的、沒綁手機的帳號（存檔留在這台） */
export async function cloudLogout() {
  try { await cloudFetch('account/logout', { json: {} }); } catch (e) {}
  cloudSt.tok = null; cloudSt.known = null; try { localStorage.removeItem(cloudSt.TOK); } catch (e) {}
  await cloudBoot();
}
