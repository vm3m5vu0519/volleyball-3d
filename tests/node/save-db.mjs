// 帳號＋存檔資料庫（SQLite）測試
// 用法：npm run build && npm run stage && node tests/node/save-db.mjs
//   （或直接測正在發佈的那份：VB_PLAY=out/share）
//   複製 out/play 到 out/save-test（全新的資料庫），開伺服器，測 API，再用兩個獨立的瀏覽器（模擬兩台電腦）
//   走一次：A 綁手機 → 產生連結碼 → B 登入 → 兩邊都有存檔，選「用帳號的」→ B 拿到 A 的存檔。截圖在 out/save-test-shots/
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAY = path.join(ROOT, process.env.VB_PLAY || 'out/play'), T = path.join(ROOT, 'out', 'save-test'), SHOT = path.join(ROOT, 'out', 'save-test-shots');
if (!fs.existsSync(path.join(PLAY, 'savedb.js'))) { console.log('先執行 npm run build && npm run stage'); process.exit(1); }
fs.rmSync(T, { recursive: true, force: true }); fs.rmSync(SHOT, { recursive: true, force: true }); fs.mkdirSync(SHOT, { recursive: true });
fs.cpSync(PLAY, T, { recursive: true, filter: s => path.relative(PLAY, s).split(path.sep)[0] !== 'save' });

const PORT = 8790, B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: T, stdio: ['ignore', 'pipe', 'pipe'] });
let srvLog = ''; srv.stdout.on('data', d => srvLog += d); srv.stderr.on('data', d => srvLog += d);
for (let i = 0; i < 50 && !srvLog.includes('localhost'); i++) await new Promise(r => setTimeout(r, 100));

let fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const api = async (p, { tok, json, method, body } = {}) => {
  const h = {}; if (tok) h.authorization = 'Bearer ' + tok; if (json) h['content-type'] = 'application/json';
  const r = await fetch(B + '/api/' + p, { method: method || (json || body ? 'POST' : 'GET'), headers: h, body: json ? JSON.stringify(json) : body });
  let j = null; try { j = await r.clone().json(); } catch (e) {}
  return { s: r.status, j, r };
};

try {
  // ---------- API ----------
  const a1 = (await api('account/new', { json: {} })).j.token, a2 = (await api('account/new', { json: {} })).j.token;
  ok(/^[0-9a-f]{64}$/.test(a1) && a1 !== a2, '開新帳號拿到憑證');
  ok((await api('save', { tok: 'f'.repeat(64) })).s === 401, '亂填憑證 → 401');
  ok((await api('save', {})).s === 401, '沒有憑證 → 401');
  await api('save', { tok: a1, json: { set: { 'vb-x': '"1"', 'fb-y': '{"a":2}', 'hack': 'no' } } });
  let s = (await api('save', { tok: a1 })).j;
  ok(s.kv['vb-x'] === '"1"' && s.kv['fb-y'] === '{"a":2}' && !('hack' in s.kv), '存檔寫入、讀回（不是 fb-／vb-／v3d- 開頭的不收）');
  ok(Object.keys((await api('save', { tok: a2 })).j.kv).length === 0, '別的帳號看不到');
  await api('save', { tok: a1, json: { del: ['vb-x'] } });
  ok(!('vb-x' in (await api('save', { tok: a1 })).j.kv), '刪除存檔');
  const bin = new Uint8Array(300000).map((_, i) => i & 255);
  ok((await api('file/skins/sk1?meta=' + encodeURIComponent('{"name":"小明"}'), { tok: a1, method: 'PUT', body: bin })).s === 200, '上傳模型');
  s = (await api('save', { tok: a1 })).j;
  ok(s.files.skins?.[0]?.size === 300000 && s.files.skins[0].meta.name === '小明', '模型清單（大小、名字）');
  const g = await api('file/skins/sk1', { tok: a1 }), gb = new Uint8Array(await g.r.arrayBuffer());
  ok(gb.length === 300000 && gb[299999] === (299999 & 255), '下載模型內容一樣');
  ok((await api('file/skins/sk1', { tok: a2 })).s === 404, '別的帳號下載不到');
  ok((await api('file/evil/x', { tok: a1, method: 'PUT', body: bin })).s === 404, '不認得的分類不收');
  await api('file/skins/sk1', { tok: a1, method: 'DELETE' });
  ok(!(await api('save', { tok: a1 })).j.files.skins, '刪除模型');
  ok((await api('account/phone', { tok: a1, json: { phone: '12345' } })).s === 400, '手機格式不對 → 400');
  ok((await api('account/link', { tok: a1, json: {} })).s === 400, '沒綁手機不能產生連結碼');
  ok((await api('account/phone', { tok: a1, json: { phone: '+886 912-345-678' } })).j.phone === '0912-***-678', '綁手機（+886 也認得），只回遮住的號碼');
  ok((await api('account/phone', { tok: a2, json: { phone: '0912345678' } })).s === 409, '同一個號碼不能綁第二個帳號');
  const code = (await api('account/link', { tok: a1, json: {} })).j.code;
  ok(/^\d{6}$/.test(code), '產生連結碼');
  ok((await api('account/login', { json: { phone: '0912345678', code: code === '000000' ? '111111' : '000000' } })).s === 403, '連結碼錯 → 403');
  const lg = await api('account/login', { json: { phone: '0912345678', code } });
  ok(lg.s === 200 && lg.j.token !== a1 && lg.j.kv['fb-y'] === '{"a":2}', '手機＋連結碼登入，拿到新憑證和帳號存檔');
  ok((await api('account/login', { json: { phone: '0912345678', code } })).s === 403, '連結碼只能用一次');
  ok((await api('account', { tok: lg.j.token })).j.phone === '0912-***-678', '新憑證是同一個帳號');
  const c2 = (await api('account/link', { tok: a1, json: {} })).j.code; let locked = false;
  for (let i = 0; i < 5; i++) { const r = await api('account/login', { json: { phone: '0912345678', code: String((+c2 + 1 + i) % 1e6).padStart(6, '0') } }); if (r.s === 429) locked = true; }
  ok(locked || (await api('account/login', { json: { phone: '0912345678', code: c2 } })).s === 429, '打錯 5 次鎖住（對的碼也暫時不能用）');
  const adm = execFileSync(process.execPath, ['server.js', 'code', '0912345678'], { cwd: T }).toString();
  ok(/連結碼 \d{6}/.test(adm), '管理者指令產生連結碼：' + adm.trim());
  await api('account/logout', { tok: a2, json: {} });
  ok((await api('save', { tok: a2 })).s === 401, '登出後憑證作廢');
  for (const p of ['/save/volleyball.db', '/save/secret.key', '/savedb.js', '/server.js']) ok((await fetch(B + p)).status === 404, `${p} 不能下載`);
  const dbRaw = fs.readFileSync(path.join(T, 'save', 'volleyball.db')).toString('latin1') + (fs.existsSync(path.join(T, 'save', 'volleyball.db-wal')) ? fs.readFileSync(path.join(T, 'save', 'volleyball.db-wal')).toString('latin1') : '');
  ok(!dbRaw.includes('0912345678') && !dbRaw.includes(a1), '資料庫裡沒有原始手機號碼和憑證');

  // ---------- 兩台電腦 ----------
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const pc = async () => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(B + '/'); return p; };
  const tokOf = p => p.waitForFunction(() => localStorage.getItem('vb-save-token'), null, { timeout: 30000 }).then(h => h.jsonValue());
  const waitKv = async (tok, f) => { for (let i = 0; i < 60; i++) { const kv = (await api('save', { tok })).j.kv; if (f(kv)) return kv; await new Promise(r => setTimeout(r, 500)); } return null; };
  const rename = (p, n) => p.evaluate(n => { const d = JSON.parse(localStorage.getItem('vb-profiles')); d.slots[d.cur].name = n; d.slots[d.cur].games = 7; localStorage.setItem('vb-profiles', JSON.stringify(d)); }, n);
  const openSet = p => p.evaluate(() => { document.getElementById('vSet').hidden = false; const t = document.querySelector('#acRow .acTog'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); });

  const A = await pc(), ta = await tokOf(A);
  ok(!!(await waitKv(ta, kv => kv['vb-profiles'])), 'A：開遊戲自動開帳號，角色檔案上傳');
  await rename(A, 'A隊長'); await A.reload(); await tokOf(A);
  ok(!!(await waitKv(ta, kv => (kv['vb-profiles'] || '').includes('A隊長'))), 'A：改過的存檔同步上去');
  await openSet(A); await A.locator('#acRow button', { hasText: '綁定手機號碼' }).click();
  await A.fill('#acPhone', '0987654321'); await A.screenshot({ path: path.join(SHOT, '1-綁定手機.png') });
  await A.click('#acOk'); await A.locator('#acRow .acInfo', { hasText: '0987-***-321' }).waitFor({ timeout: 10000 });
  await A.screenshot({ path: path.join(SHOT, '2-設定頁帳號列.png') });
  await A.locator('#acRow button', { hasText: '產生連結碼' }).click();
  const lc = (await A.locator('#vAcc b').textContent({ timeout: 10000 })).trim();
  await A.screenshot({ path: path.join(SHOT, '3-連結碼.png') });
  ok(/^\d{6}$/.test(lc), 'A：產生連結碼 ' + lc);

  const Bp = await pc(), tb = await tokOf(Bp);
  await rename(Bp, 'B路人'); await Bp.reload(); await tokOf(Bp);
  await waitKv(tb, kv => (kv['vb-profiles'] || '').includes('B路人'));
  await openSet(Bp); await Bp.locator('#acRow button', { hasText: '用手機登入' }).click();
  await Bp.fill('#acPhone', '0987654321'); await Bp.fill('#acCode', lc); await Bp.click('#acOk');
  await Bp.locator('#vAcc h2', { hasText: '要用哪一份存檔' }).waitFor({ timeout: 10000 });
  await Bp.screenshot({ path: path.join(SHOT, '4-要用哪一份.png') });
  const txt = await Bp.locator('#vAcc').textContent();
  ok(txt.includes('A隊長') && txt.includes('B路人'), 'B：兩邊都有存檔，列出兩份讓玩家選');
  await Promise.all([Bp.waitForNavigation({ timeout: 30000 }), Bp.click('#acR')]);
  const tb2 = await tokOf(Bp);
  ok((await Bp.evaluate(() => localStorage.getItem('vb-profiles'))).includes('A隊長'), 'B：選「用帳號的」→ 拿到 A 的存檔');
  ok(tb2 !== tb && (await api('account', { tok: tb2 })).j.phone === '0987-***-321', 'B：換成同一個帳號的新憑證');
  ok((await api('save', { tok: tb })).s === 401, 'B 原本沒綁手機的帳號刪掉了');
  await Bp.waitForTimeout(3000); await openSet(Bp); await Bp.locator('#acRow .acInfo', { hasText: '0987-***-321' }).waitFor({ timeout: 10000 });
  await Bp.screenshot({ path: path.join(SHOT, '5-B登入後.png') });
  ok(!errs.length, '頁面沒有錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
  await browser.close();
} catch (e) { console.log('✗ 執行失敗', e); fail++; }
finally { srv.kill(); }
if (fail) console.log('\n伺服器輸出：\n' + srvLog);
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過');
process.exit(fail ? 1 : 0);
