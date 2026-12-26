// 存檔資料庫：帳號＋存檔，SQLite（Node.js 22.13 以上內建 node:sqlite，不用安裝套件）
// 資料庫檔：save/volleyball.db（跟 server.js 同一個資料夾的 save/；可以用環境變數 VB_DB 換位置）。備份就是複製整個 save/。
//
// 帳號怎麼認人（不發簡訊）：
//   - 每台瀏覽器第一次開遊戲，伺服器發一組隨機憑證（token），存在那台瀏覽器的 localStorage，之後都憑它找資料。
//   - 帳號一開始沒有手機號碼（只有這台瀏覽器能用）；綁定手機號碼之後，可以在別台電腦登入同一個帳號。
//   - 別台電腦登入 = 手機號碼＋「連結碼」：在已經登入的電腦按「產生連結碼」得到 6 位數，10 分鐘內有效、只能用一次。
//     兩台都不見了：管理者在伺服器上執行 node server.js code 09xxxxxxxx 產生連結碼。
//   - 資料庫不存原始手機號碼：只存 HMAC 雜湊（金鑰在 save/secret.key）和遮住中間的顯示用號碼；憑證、連結碼也都只存雜湊。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const KEY_OK = /^(fb-|vb-|v3d-)[\w.-]{1,60}$/, STORES = new Set(['skins', 'acc']), FID_OK = /^[\w.-]{1,64}$/;
const KV_MAX = 8 << 20, FILE_MAX = 100 << 20, ACCOUNT_FILES_MAX = 1024 << 20;   // 一次存檔 8MB、一個模型 100MB、一個帳號的模型共 1GB
const LINK_MS = 10 * 60 * 1000, FAIL_MAX = 5;

function open(root) {
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch (e) { console.log('沒有存檔資料庫：需要 Node.js 22.13 以上（目前 ' + process.version + '）'); return null; }
  const dir = path.join(root, 'save'); fs.mkdirSync(dir, { recursive: true });
  const kf = path.join(dir, 'secret.key');
  if (!fs.existsSync(kf)) fs.writeFileSync(kf, crypto.randomBytes(32).toString('hex'));
  const SECRET = fs.readFileSync(kf, 'utf8').trim();
  const db = new DatabaseSync(process.env.VB_DB || path.join(dir, 'volleyball.db'));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, phone_hash TEXT UNIQUE, phone_show TEXT, created INTEGER, seen INTEGER);
    CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY, account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, created INTEGER, seen INTEGER, agent TEXT);
    CREATE TABLE IF NOT EXISTS links(account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, code_hash TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS kv(account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, key TEXT, value TEXT, updated INTEGER, PRIMARY KEY(account, key));
    CREATE TABLE IF NOT EXISTS files(account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, store TEXT, id TEXT, meta TEXT, data BLOB, size INTEGER, updated INTEGER, PRIMARY KEY(account, store, id));`);
  // 名字登入（2026-12-11）：舊資料庫補欄位。name_key＝整理過、轉小寫的名字（不能重複），name_show＝玩家打的樣子
  for (const c of ['name_key TEXT', 'name_show TEXT']) { try { db.exec('ALTER TABLE accounts ADD COLUMN ' + c); } catch (e) {} }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS accounts_name ON accounts(name_key)');
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');
  const phoneHash = p => crypto.createHmac('sha256', SECRET).update(p).digest('hex');
  const Q = {
    newAcc: db.prepare('INSERT INTO accounts(created, seen) VALUES(?, ?)'),
    newTok: db.prepare('INSERT INTO tokens(hash, account, created, seen, agent) VALUES(?, ?, ?, ?, ?)'),
    tok: db.prepare('SELECT t.account AS id, a.phone_show AS phone, a.name_show AS name FROM tokens t JOIN accounts a ON a.id = t.account WHERE t.hash = ?'),
    seen: db.prepare('UPDATE tokens SET seen = ? WHERE hash = ?'),
    accSeen: db.prepare('UPDATE accounts SET seen = ? WHERE id = ?'),
    byPhone: db.prepare('SELECT id FROM accounts WHERE phone_hash = ?'),
    setPhone: db.prepare('UPDATE accounts SET phone_hash = ?, phone_show = ? WHERE id = ?'),
    delTok: db.prepare('DELETE FROM tokens WHERE hash = ?'),
    delAnon: db.prepare('DELETE FROM accounts WHERE id = ? AND phone_hash IS NULL AND name_key IS NULL'),
    byName: db.prepare('SELECT id, name_show AS name, phone_hash FROM accounts WHERE name_key = ?'),
    setName: db.prepare('UPDATE accounts SET name_key = ?, name_show = ? WHERE id = ?'),
    setLink: db.prepare('INSERT INTO links(account, code_hash, expires) VALUES(?, ?, ?) ON CONFLICT(account) DO UPDATE SET code_hash = excluded.code_hash, expires = excluded.expires'),
    link: db.prepare('SELECT code_hash, expires FROM links WHERE account = ?'),
    delLink: db.prepare('DELETE FROM links WHERE account = ?'),
    kvAll: db.prepare('SELECT key, value FROM kv WHERE account = ?'),
    kvSet: db.prepare('INSERT INTO kv(account, key, value, updated) VALUES(?, ?, ?, ?) ON CONFLICT(account, key) DO UPDATE SET value = excluded.value, updated = excluded.updated'),
    kvDel: db.prepare('DELETE FROM kv WHERE account = ? AND key = ?'),
    fList: db.prepare('SELECT store, id, meta, size, updated FROM files WHERE account = ?'),
    fGet: db.prepare('SELECT meta, data FROM files WHERE account = ? AND store = ? AND id = ?'),
    fSet: db.prepare('INSERT INTO files(account, store, id, meta, data, size, updated) VALUES(?, ?, ?, ?, ?, ?, ?) ON CONFLICT(account, store, id) DO UPDATE SET meta = excluded.meta, data = excluded.data, size = excluded.size, updated = excluded.updated'),
    fDel: db.prepare('DELETE FROM files WHERE account = ? AND store = ? AND id = ?'),
    fSum: db.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE account = ? AND NOT (store = ? AND id = ?)'),
  };
  const tx = f => { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return { db, Q, tx, sha, phoneHash };
}

// 名字整理：全形半形統一、前後空白去掉、中間連續空白併成一個；2～16 個字
function normName(s) { const n = String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, ' ').trim(); const len = [...n].length; return len >= 2 && len <= 16 && !/[\u0000-\u001f<>]/.test(n) ? n : ''; }
// 手機號碼整理：台灣手機 09xxxxxxxx（+886 9… 也行），其他國家 + 開頭 8～15 碼
function normPhone(s) {
  s = String(s || '').replace(/[\s()-]/g, '');
  if (/^\+8869\d{8}$/.test(s)) s = '0' + s.slice(4);
  if (/^09\d{8}$/.test(s)) return s;
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s;
  return null;
}
const showPhone = p => p.startsWith('09') ? p.slice(0, 4) + '-***-' + p.slice(7) : p.slice(0, 4) + '****' + p.slice(-3);

function body(req, max) {
  return new Promise((ok, no) => {
    const a = []; let n = 0;
    req.on('data', d => { n += d.length; if (n > max) { no(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else a.push(d); });
    req.on('end', () => ok(Buffer.concat(a))); req.on('error', no);
  });
}
const jsonBody = async (req, max) => { try { return JSON.parse((await body(req, max)).toString('utf8') || '{}'); } catch (e) { if (e.code) throw e; return {}; } };
function send(res, code, o) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); }
const err = (res, code, msg) => send(res, code, { err: msg });

function create(root) {
  const S = open(root);
  const fails = new Map();   // 手機雜湊 → {n, until}：連結碼打錯 5 次鎖 10 分鐘
  const newToken = (account, req) => { const t = crypto.randomBytes(32).toString('hex'), now = Date.now(); S.Q.newTok.run(S.sha(t), account, now, now, String(req.headers['user-agent'] || '').slice(0, 200)); return t; };
  const newLink = account => { const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); S.Q.setLink.run(account, S.sha(account + ':' + code), Date.now() + LINK_MS); return code; };
  const snapshot = id => {
    const kv = {}; for (const r of S.Q.kvAll.all(id)) kv[r.key] = r.value;
    const files = {}; for (const r of S.Q.fList.all(id)) (files[r.store] = files[r.store] || []).push({ id: r.id, size: r.size, updated: r.updated, meta: JSON.parse(r.meta || '{}') });
    return { kv, files };
  };
  function auth(req) {
    const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization || ''); if (!m) return null;
    const h = S.sha(m[1]), a = S.Q.tok.get(h); if (!a) return null;
    const now = Date.now(); S.Q.seen.run(now, h); S.Q.accSeen.run(now, a.id);
    return { id: a.id, phone: a.phone, name: a.name, tokHash: h };
  }

  async function handle(req, res) {
    if (!S) return err(res, 503, '伺服器沒有存檔資料庫（需要 Node.js 22.13 以上）');
    let url, p; const M = req.method;
    try { url = new URL(req.url, 'http://x'); p = url.pathname.split('/').slice(2).map(decodeURIComponent); } catch (e) { return err(res, 400, '網址不正確'); }   // 解不開的網址（例如 /api/%）以前會讓整台伺服器停掉
    try {
      // 開新帳號（這台瀏覽器第一次來）
      if (p[0] === 'account' && p[1] === 'new' && M === 'POST') { const now = Date.now(); const id = Number(S.Q.newAcc.run(now, now).lastInsertRowid); return send(res, 200, { token: newToken(id, req) }); }
      // 用手機號碼＋連結碼登入（換電腦）；回傳新憑證和帳號的存檔，由玩家決定要用哪一份
      if (p[0] === 'account' && p[1] === 'login' && M === 'POST') {
        const b = await jsonBody(req, 4096), ph = normPhone(b.phone), code = String(b.code || '');
        if (!ph) return err(res, 400, '手機號碼格式不對');
        const hh = S.phoneHash(ph), f = fails.get(hh), now = Date.now();
        if (f && f.until > now) return err(res, 429, '連結碼打錯太多次，10 分鐘後再試');
        const acc = S.Q.byPhone.get(hh), l = acc && S.Q.link.get(acc.id);
        if (!acc || !l || l.expires < now || !/^\d{6}$/.test(code) || S.sha(acc.id + ':' + code) !== l.code_hash) {
          const g = f && now - f.first < LINK_MS ? f : { n: 0, first: now, until: 0 }; g.n++;   // 10 分鐘內累計
          if (g.n >= FAIL_MAX) { g.until = now + LINK_MS; g.n = 0; g.first = now; } fails.set(hh, g);
          return err(res, 403, '手機號碼或連結碼不對（連結碼 10 分鐘內有效、只能用一次）');
        }
        S.Q.delLink.run(acc.id); fails.delete(hh);
        return send(res, 200, { token: newToken(acc.id, req), phone: showPhone(ph), ...snapshot(acc.id) });
      }

      const a = auth(req);
      // 用名字登入（最簡單的做法，沒有密碼：知道名字的人就能讀寫那份存檔；綁了手機的帳號不能這樣登入）。
      // 名字已經有人用 → 回傳那個帳號的新憑證和存檔（跟連結碼登入一樣，由玩家決定用哪一份）；沒人用 → 把名字記在目前這個帳號上
      if (p[0] === 'account' && p[1] === 'name' && M === 'POST') {
        const b = await jsonBody(req, 4096), nm = normName(b.name);
        if (!nm) return err(res, 400, '名字要 2～16 個字，不能有 < > 或換行');
        const key = nm.toLowerCase(), o = S.Q.byName.get(key);
        if (o) {
          if (a && a.id === o.id) return send(res, 200, { name: o.name, same: true });
          if (o.phone_hash) return err(res, 409, '這個名字的帳號有綁手機，請用手機號碼和連結碼登入');
          return send(res, 200, { token: newToken(o.id, req), name: o.name, ...snapshot(o.id) });
        }
        if (!a) return err(res, 401, '憑證無效');
        S.Q.setName.run(key, nm, a.id); return send(res, 200, { name: nm, created: true });
      }
      if (!a) return err(res, 401, '憑證無效');
      if (p[0] === 'account' && !p[1] && M === 'GET') return send(res, 200, { phone: a.phone || null, name: a.name || null });
      // 綁定手機號碼（之後才能在別台電腦登入）
      if (p[0] === 'account' && p[1] === 'phone' && M === 'POST') {
        const b = await jsonBody(req, 4096), ph = normPhone(b.phone);
        if (!ph) return err(res, 400, '手機號碼格式不對（台灣手機 09 開頭 10 碼；其他國家用 + 開頭）');
        const hh = S.phoneHash(ph), o = S.Q.byPhone.get(hh);
        if (o && o.id !== a.id) return err(res, 409, '這個號碼已經有帳號了：請在原本的電腦產生連結碼，用「登入」');
        S.Q.setPhone.run(hh, showPhone(ph), a.id); return send(res, 200, { phone: showPhone(ph) });
      }
      if (p[0] === 'account' && p[1] === 'link' && M === 'POST') {
        if (!a.phone) return err(res, 400, '先綁定手機號碼');
        return send(res, 200, { code: newLink(a.id), minutes: LINK_MS / 60000 });
      }
      // 登出：這台瀏覽器的憑證作廢；沒有綁手機的帳號（換成別的帳號時）連資料一起刪掉
      if (p[0] === 'account' && p[1] === 'logout' && M === 'POST') { S.tx(() => { S.Q.delTok.run(a.tokHash); S.Q.delAnon.run(a.id); }); return send(res, 200, { ok: true }); }

      if (p[0] === 'save' && !p[1] && M === 'GET') return send(res, 200, snapshot(a.id));
      if (p[0] === 'save' && !p[1] && M === 'POST') {
        const b = await jsonBody(req, KV_MAX), now = Date.now();
        S.tx(() => {
          if (b.replace) for (const r of S.Q.kvAll.all(a.id)) if (!(b.set && r.key in b.set)) S.Q.kvDel.run(a.id, r.key);
          for (const [k, v] of Object.entries(b.set || {})) if (KEY_OK.test(k) && typeof v === 'string') S.Q.kvSet.run(a.id, k, v, now);
          for (const k of Array.isArray(b.del) ? b.del : []) S.Q.kvDel.run(a.id, String(k));
        });
        return send(res, 200, { ok: true });
      }
      if (p[0] === 'file' && STORES.has(p[1]) && FID_OK.test(p[2] || '') && !p[3]) {
        const [, store, id] = p;
        if (M === 'GET') { const r = S.Q.fGet.get(a.id, store, id); if (!r) return err(res, 404, '沒有這個檔案'); res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-meta': encodeURIComponent(r.meta || '{}') }); return res.end(Buffer.from(r.data)); }
        if (M === 'DELETE') { S.Q.fDel.run(a.id, store, id); return send(res, 200, { ok: true }); }
        if (M === 'PUT') {
          let meta = {}; try { meta = JSON.parse(url.searchParams.get('meta') || '{}'); } catch (e) {}
          const data = await body(req, FILE_MAX);
          if (S.Q.fSum.get(a.id, store, id).n + data.length > ACCOUNT_FILES_MAX) return err(res, 413, '這個帳號的模型太多了（上限 1GB）');
          S.Q.fSet.run(a.id, store, id, JSON.stringify(meta).slice(0, 4096), data, data.length, Date.now()); return send(res, 200, { ok: true });
        }
      }
      return err(res, 404, '沒有這個功能');
    } catch (e) {
      if (e.code === 413) return err(res, 413, '資料太大');
      console.log('存檔錯誤', e); return err(res, 500, '伺服器存檔失敗');
    }
  }

  // 管理者：node server.js code 09xxxxxxxx → 印出這個帳號的連結碼（玩家兩台電腦都不見時用）
  function adminCode(phone) {
    if (!S) return null; const ph = normPhone(phone); if (!ph) return '手機號碼格式不對';
    const acc = S.Q.byPhone.get(S.phoneHash(ph)); if (!acc) return '沒有這個號碼的帳號';
    return `連結碼 ${newLink(acc.id)}（${LINK_MS / 60000} 分鐘內有效，用一次就失效）`;
  }
  return { handle, adminCode, ok: !!S };
}

module.exports = { create, normPhone };
