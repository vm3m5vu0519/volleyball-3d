// 連線：成員端（只收快照、自己不跑模擬）也看得到得分的演出（色條、半場亮起、落點圈、贏球彩帶）
//   npm run build && node tests/node/fx-net.mjs [輸出資料夾＝shots/net]
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { chromium } from '@playwright/test';
const H = process.cwd(), OUT = path.resolve(process.argv[2] || 'shots/net'), SRV = path.join(H, 'out', 'fxsrv'), PORT = +(process.env.PORT || 8831); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SRV, { recursive: true });
// 伺服器用複本跑：存檔、紀錄都寫在 out/fxsrv，不碰真的存檔
for (const f of fs.readdirSync(path.join(H, 'net'))) if (f.endsWith('.js')) fs.copyFileSync(path.join(H, 'net', f), path.join(SRV, f));
fs.copyFileSync(path.join(H, 'test.html'), path.join(SRV, 'index.html')); const { serve } = await import('./serve.mjs'), ST = await serve([H]);
const srv = spawn(process.execPath, ['server.js'], { cwd: SRV, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => { try { srv.kill(); } catch {} });
await new Promise((r, j) => { srv.stdout.on('data', d => String(d).includes('已啟動') && r()); setTimeout(() => j(new Error('伺服器沒開起來')), 15000); });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = [];
const open = async () => { const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  // 程式庫和素材從這份副本拿，只有連線走上面那個伺服器
  await p.route(`http://localhost:${PORT}/**`, r => { const u = new URL(r.request().url()); return /^\/(node_modules|skins|pose|data|art|media)\//.test(u.pathname) ? r.fetch({ url: `http://127.0.0.1:${ST.port}${u.pathname}` }).then(x => r.fulfill({ response: x })) : r.continue(); });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof NET === 'object' && document.getElementById('mNet') && !document.getElementById('boot'), null, { timeout: 90000 }); await p.evaluate(() => { S.gfx = 2; applyGfx(); try { MD.on = false; } catch {} }); return p; };
const A = await open(), C = await open(), clk = (p, s) => p.evaluate(s => document.querySelector(s).click(), s);
await clk(A, '#mNet'); await clk(A, '#nCreate'); await A.waitForFunction(() => NET.on && NET.code, null, { timeout: 20000 }); const code = await A.evaluate(() => NET.code);
await clk(C, '#mNet'); await C.waitForSelector(`[data-nrjoin="${code}"]`, { state: 'attached', timeout: 15000 }); await clk(C, `[data-nrjoin="${code}"]`); await C.waitForFunction(() => NET.on && NET.client, null, { timeout: 20000 });
await C.evaluate(() => document.querySelectorAll('#nSlots .nTeam')[1].querySelector('.nSlot').click()); await A.waitForFunction(() => NET.slots.some(s => s.owner && s.owner !== NET.id), null, { timeout: 15000 });
await clk(A, '#nGo'); await C.waitForFunction(() => NET.started && WORLD.players.length > 0, null, { timeout: 40000 });
await A.evaluate(() => { WORLD.players.forEach(p => p.human = false); });   // 房主這邊全部交給電腦打
for (const q of [A, C]) await q.waitForFunction(() => WORLD.players.every(p => skinOf(p)), null, { timeout: 90000, polling: 500 }).catch(() => console.log('有人的外觀沒載入'));
const wait = () => C.waitForFunction(() => FX2.sweep > 0 && WORLD.state === 'point', null, { timeout: 90000, polling: 30 }).then(() => true, () => false), info = () => C.evaluate(() => ({ 成員端: !!NET.client, 狀態: WORLD.state, 比分: WORLD.score.join(':'), 色條: +FX2.sweep.toFixed(2), 落點圈: FX.marks.length }));
let ok = true; const a = await wait(); ok &&= a; console.log(a ? '✓' : '✗', '成員端：得分有演出', JSON.stringify(await info())); await C.screenshot({ path: path.join(OUT, '成員-得分.png') });
await C.waitForFunction(() => WORLD.state !== 'point', null, { timeout: 30000 }).catch(() => {}); await A.evaluate(() => { WORLD.score[0] = winPts() - 1; WORLD.score[1] = 3; WORLD.players.forEach(p => p.human = false); });
for (let i = 0; i < 6; i++) { if (!await wait()) { ok = false; break; } if (await C.evaluate(() => gameOver())) { console.log('✓ 成員端：贏球', JSON.stringify(await info())); await C.waitForTimeout(500); await C.screenshot({ path: path.join(OUT, '成員-結束.png') }); break; } await C.waitForFunction(() => WORLD.state !== 'point', null, { timeout: 30000 }).catch(() => {}); }
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 4).join(' | ') : '沒有頁面錯誤'); await b.close(); ST.close(); process.exit(ok && !errs.length ? 0 : 1);
