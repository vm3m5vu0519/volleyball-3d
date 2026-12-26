// 伺服器送聲音檔的檢查：用暫存資料夾開一份 net/server.js（自己的埠、自己的存檔），真的抓 sound/*.mp3
//   node tests/node/sound-server.mjs　（不開瀏覽器）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-snd-')), PORT = 18000 + Math.floor(Math.random() * 2000), U = `http://127.0.0.1:${PORT}/`;
for (const f of ['server.js', 'savedb.js']) fs.copyFileSync(path.join(ROOT, 'net', f), path.join(D, f));
fs.cpSync(path.join(ROOT, 'sound'), path.join(D, 'sound'), { recursive: true }); fs.writeFileSync(path.join(D, 'index.html'), 'ok');
let bad = 0, log = ''; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const sv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: D, env: { ...process.env, PORT: String(PORT) } }); sv.stdout.on('data', d => log += d); sv.stderr.on('data', d => log += d);
for (let i = 0; i < 60; i++) { try { await fetch(U); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
const get = async (p, h = {}) => { const r = await fetch(U + p, { headers: h, cache: 'no-store' }); return { s: r.status, h: k => r.headers.get(k), b: Buffer.from(await r.arrayBuffer()) }; };
try {
  const L = fs.readdirSync(path.join(ROOT, 'sound')).filter(f => f.endsWith('.mp3')); ok(L.length === 7, '有 7 個 mp3：' + L.join('、'));
  for (const n of L) { const d = fs.readFileSync(path.join(ROOT, 'sound', n)), r = await get('sound/' + n), p = 'sound/' + n, z = d.length;
    const c = await get(p, { 'if-modified-since': r.h('last-modified') }), a = await get(p, { range: 'bytes=0-1' }), m = await get(p, { range: 'bytes=1000-4999' }), o = await get(p, { range: 'bytes=' + (z - 500) + '-' }), t = await get(p, { range: 'bytes=-300' }), big = await get(p, { range: 'bytes=100-' + (z * 9) }), x = await get(p, { range: 'bytes=' + z + '-' });
    ok(r.s === 200 && r.h('content-type') === 'audio/mpeg' && +r.h('content-length') === z && r.b.equals(d), `${n}：整個檔 200、audio/mpeg、${z} 位元組內容相同`);
    ok(c.s === 304 && !c.b.length, '　沒變過回 304，不重新下載');
    ok(a.s === 206 && a.b.equals(d.subarray(0, 2)) && a.h('content-range') === `bytes 0-1/${z}` && m.s === 206 && m.b.equals(d.subarray(1000, 5000)) && o.b.equals(d.subarray(z - 500)) && t.b.equals(d.subarray(z - 300)) && big.b.equals(d.subarray(100)) && x.s === 416, '　分段讀取：開頭兩個位元組、中間、到結尾、最後 300、超過結尾都對，範圍在檔案外回 416'); }
  const p = 'sound/ui.mp3', z = fs.statSync(path.join(ROOT, p)).size; for (const g of ['bytes=9-3', 'bytes=0-1,5-6', 'items=0-1', 'bytes=-']) ok((await get(p, { range: g })).b.length === z, '看不懂的範圍送整個檔：' + g);
  ok((await get(p, { range: 'bytes=0-9', 'if-range': 'Mon, 01 Jan 2001 00:00:00 GMT' })).s === 200, '檔案換過的續傳送整個新檔'); ok((await get('sound/沒有.mp3')).s === 404, '沒有的檔案 404'); ok((await get('sound/%2e%2e/server.js')).s === 404 && (await get('save/')).s === 404, '存檔和伺服器程式還是抓不到'); ok((await get('')).s === 200 && sv.exitCode === null, '伺服器還活著');
} catch (e) { ok(false, '出錯 ' + e.message + ' ' + log.slice(-400)); }
await new Promise(r => { sv.once('exit', r); sv.kill(); }); fs.rmSync(D, { recursive: true, force: true }); console.log(bad ? '✗ ' + bad + ' 項沒過' : '✓ 全部通過'); process.exit(bad ? 1 : 0);
