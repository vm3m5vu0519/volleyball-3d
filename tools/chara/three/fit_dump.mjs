// 把 three.js 角色的頂點、面、權重、骨頭匯出成 JSON，給 fit.py 貼合參考影片用
// 環境變數 FIT=1：連已經烤好的貼合一起輸出（量最終分數用）；平常要量還沒貼合的形狀
// 用法：node tools/chara/three/fit_dump.mjs <art/three/角色> <輸出.json>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test';
const R = path.resolve(process.argv[2]), T = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/?still&raw`); await p.waitForFunction('window.lab', { timeout: 90000 });
const D = await p.evaluate(async fit => { const G = await import('./src/geo.js'), B = await import('./src/body.js'), { hair } = await import('./src/hair.js'), { face } = await import('./src/face.js'), { jacket } = await import('./src/jacket.js'), rig = lab.ch.rig;
  const FT = await import('./src/fit.js'), one = (nm, ...f) => { const b = new G.Builder(rig.index); for (const g of f) g(b); if (fit) FT.fitMesh(b, nm); return { p: b.raw || b.p, n: b.n, w: b.sw, j: b.si, c: b.c, ix: b.worn(), all: b.ix.length, runs: b.runs, len: b.ix.length }; };
  return { mesh: { body: one('body', face, B.neck, B.skin, B.hands, B.outfit), hair: one('hair', hair), coat: one('jacket', jacket) }, bones: rig.bones.map(b => ({ n: b.name, p: b.parent && b.parent.isBone ? rig.index[b.parent.name] : -1, r: rig.rest[b.name] })) }; }, !!process.env.FIT);
fs.writeFileSync(process.argv[3], JSON.stringify(D)); console.log('頂點', Object.entries(D.mesh).map(([n, m]) => n + ' ' + m.p.length / 3).join('、'), '骨頭', D.bones.length); await b.close(); s.close();
