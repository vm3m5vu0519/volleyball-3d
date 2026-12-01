// 多人連線長時間測試（找「玩到一半有一方開始卡」）：
//   自己開一個伺服器（out/soak/srv，跟正在跑的 8787 分開），房主和每位成員各開一個獨立的瀏覽器（記憶體才分得開），
//   每個人都由腳本玩家用真的鍵盤事件操作（走位、接球、起跳、扣球、攔網、發球、技能、偶爾開暫停選單），連打好幾場；
//   每隔幾秒記一次：JS 記憶體（先強制回收再量）、瀏覽器各個程序的記憶體、DOM 節點、three.js 的幾何／貼圖／場景物件數、
//   每格時間（平均、95%、最慢、超過 50 毫秒的格數）、模擬／畫圖／介面各花多久、快照大小和頻率、成員端積了幾張快照、伺服器記憶體。
//   最後算每一項「後三分之一 ÷ 前三分之一」，會一直變大的列出來。結果：out/soak/report.json、out/soak/report.html
// 用法：npm run build && npm run stage，然後
//   node tests/node/net-soak.mjs [--min 10] [--clients 1] [--team 4] [--ws] [--gpu|--soft] [--every 10] [--win 15] [--no-pause] [--gfx 2]
//   --solo 60：成員先自己打 60 秒單人賽再加入連線（使用者回報的情境）；--lag 80 --jitter 60：每個人收到的訊息都晚 80～140 毫秒（模擬真實網路）
//   --ws：關掉直連，全部經伺服器中轉（朋友之間直連不上時走的路）；--gfx：固定畫質（不給就照遊戲自己的自動畫質）
import { chromium } from '@playwright/test';
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const H = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; }, has = k => argv.includes(k);
const MIN = +opt('--min', 10), NC = +opt('--clients', 1), TEAM = +opt('--team', 4), EVERY = +opt('--every', 10), WIN = +opt('--win', 15), PORT = +opt('--port', 8799);
const SOLO = +opt('--solo', 0), LAG = +opt('--lag', 0), JIT = +opt('--jitter', 0);
const WS_ONLY = has('--ws'), SOFT = has('--soft'), PAUSE = !has('--no-pause'), GFX = opt('--gfx', ''), TAG = opt('--tag', WS_ONLY ? 'ws' : 'rtc');
const OUT = path.join(H, 'out', 'soak'), SRV = path.join(OUT, 'srv'), PLAY = path.join(H, 'out', 'play');
if (!fs.existsSync(path.join(PLAY, 'index.html'))) { console.error('找不到 out/play：先 npm run build && npm run stage'); process.exit(2); }

// ── 伺服器：複製 server.js、index.html，大資料夾用連結，存檔資料庫用自己的 ──
fs.mkdirSync(SRV, { recursive: true });
for (const f of ['server.js', 'savedb.js', 'index.html']) fs.copyFileSync(path.join(PLAY, f), path.join(SRV, f));
for (const d of ['lib', 'skins', 'pose', 'data']) { const to = path.join(SRV, d); if (fs.existsSync(path.join(PLAY, d)) && !fs.existsSync(to)) fs.symlinkSync(path.join(PLAY, d), to, 'junction'); }
const srvMem = []; let srvUp = false;
const srv = spawn(process.execPath, ['-e', "setInterval(()=>console.log('RSS '+process.memoryUsage().rss),5000);require('./server.js')"], { cwd: SRV, env: { ...process.env, PORT: String(PORT) } });
srv.stdout.on('data', d => { for (const l of String(d).split('\n')) { if (l.startsWith('RSS ')) srvMem.push(+l.slice(4)); if (l.includes('已啟動')) srvUp = true; } });
srv.stderr.on('data', d => console.error('[伺服器] ' + String(d).trim()));
const bye = () => { try { srv.kill(); } catch (e) {} };
process.on('exit', bye); process.on('SIGINT', () => { bye(); process.exit(130); });
for (let i = 0; i < 100 && !srvUp; i++) await new Promise(r => setTimeout(r, 100));
if (!srvUp) { console.error('伺服器沒開起來'); process.exit(2); }
const URL = `http://localhost:${PORT}/`;

// ── 網頁裡的量測和腳本玩家（每個分頁載入前就放進去）──
function inPage(cfg) {
  const ST = window.__ST = { ft: [], tx: 0, txN: 0, txMax: 0, rx: 0, rxN: 0, rxMax: 0, au: 0, gaps: [], lastRx: 0, long: 0 };
  // 每格時間
  let lt = 0; const raf = t => { if (lt) ST.ft.push(t - lt); lt = t; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  try { new PerformanceObserver(l => { ST.long += l.getEntries().length; }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  // 送出和收到的資料量（WebSocket＋直連）
  for (const C of [window.WebSocket, window.RTCDataChannel]) { if (!C) continue; const P = C.prototype, send = P.send;
    P.send = function (s) { const n = s.length || s.byteLength || 0; ST.tx += n; ST.txN++; if (n > ST.txMax) ST.txMax = n; return send.call(this, s); };
    const d = Object.getOwnPropertyDescriptor(P, 'onmessage');
    Object.defineProperty(P, 'onmessage', { configurable: true, get() { return d.get.call(this); }, set(f) { let rel = 0; const real = f; if (f && (cfg.lag || cfg.jit)) f = function (e) { const at = Math.max(rel, performance.now() + cfg.lag + Math.random() * cfg.jit); rel = at; setTimeout(() => real.call(this, e), at - performance.now()); }; d.set.call(this, f && function (e) { const n = e.data.length || 0, now = performance.now(); ST.rx += n; ST.rxN++; if (n > ST.rxMax) ST.rxMax = n; if (n > 200) { if (ST.lastRx) ST.gaps.push(now - ST.lastRx); ST.lastRx = now; } return f.call(this, e); }); } }); }
  // 音效節點建立了幾個
  for (const AC of [window.AudioContext, window.webkitAudioContext]) { if (!AC) continue; for (const k of ['createOscillator', 'createBufferSource', 'createGain', 'createBiquadFilter']) { const f = AC.prototype[k]; if (f) AC.prototype[k] = function () { ST.au++; return f.apply(this, arguments); }; } }
  const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
  window.__sample = () => { const o = {}, f = ST.ft.slice().sort((a, b) => a - b), g = ST.gaps.slice().sort((a, b) => a - b); ST.ft = []; ST.gaps = [];
    o.frames = f.length; o.ftAvg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; o.ftP95 = pct(f, .95); o.ftMax = f.length ? f[f.length - 1] : 0; o.ft50 = f.filter(x => x > 50).length; o.ft100 = f.filter(x => x > 100).length;
    o.long = ST.long; ST.long = 0;
    o.tx = ST.tx; o.txN = ST.txN; o.txMax = ST.txMax; o.rx = ST.rx; o.rxN = ST.rxN; o.rxMax = ST.rxMax; ST.tx = ST.txN = ST.txMax = ST.rx = ST.rxN = ST.rxMax = 0; o.au = ST.au; ST.au = 0;
    o.gapP95 = pct(g, .95); o.gapMax = g.length ? g[g.length - 1] : 0;
    try { o.pfSim = PF.n ? PF.sim / PF.n : 0; o.pfRen = PF.n ? PF.ren / PF.n : 0; o.pfHud = PF.n ? PF.hud / PF.n : 0; o.pfWorst = PF.worst; PF.sim = PF.ren = PF.hud = PF.n = PF.worst = 0; } catch (e) {}
    try { const I = renderer.info; o.geo = I.memory.geometries; o.tex = I.memory.textures; o.prog = I.programs ? I.programs.length : 0; o.calls = I.render.calls; o.tris = I.render.triangles; let n = 0, vis = 0; scene.traverse(x => { n++; if (x.visible) vis++; }); o.objs = n; o.vis = vis; } catch (e) {}
    try { o.state = WORLD.state; o.score = WORLD.score.join('-'); o.players = WORLD.players.length; o.parts = PRES.parts.length; o.msgs = PRES.msgs.length; o.gfx = +S.gfx; o.keysP = WORLD.players[0] ? Object.keys(WORLD.players[0]).length : 0; o.keysB = WORLD.ball ? Object.keys(WORLD.ball).length : 0;
      o.perr = NET.perrMax || 0; o.perrAvg = NET.perrN ? NET.perrSum / NET.perrN : 0; o.psnap = NET.psnap || 0; NET.perrMax = NET.perrSum = NET.perrN = NET.psnap = 0; o.ace = WORLD.human && WORLD.human.ace ? 1 : 0; o.spd = WORLD.human ? +spd(WORLD.human).toFixed(3) : 0; o.spdH = NET.au && NET.au.sp || 0;
      o.q = NET.q.length; o.ev = NET.ev.length; o.buf = NET.buf || 0; o.hist = NET.hist ? NET.hist.length : 0; o.rtc = rtcCount(); o.started = NET.started ? 1 : 0; o.lastKeys = Object.keys(NET.last).length; } catch (e) {}
    o.dom = document.getElementsByTagName('*').length; o.canv = document.getElementsByTagName('canvas').length; o.hidden = document.hidden ? 1 : 0;
    return o; };
  // ── 腳本玩家：真的鍵盤事件 ──
  const down = new Set(), ev = (t, code) => dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
  const hold = (code, on) => { if (on && !down.has(code)) { down.add(code); ev('keydown', code); } else if (!on && down.has(code)) { down.delete(code); ev('keyup', code); } };
  const tap = code => { ev('keydown', code); setTimeout(() => ev('keyup', code), 60); };
  const B = window.__bot = { on: true, plan: {}, nextSkill: 0, nextMisc: 0, pauseAt: 0, taps: 0 };
  setInterval(() => { let me, W; try { W = WORLD; me = W.human; } catch (e) { return; }
    if (!B.on || !me || !(W.state === 'play' || W.state === 'serve') || (typeof NET !== 'undefined' && NET.menu)) { for (const c of [...down]) hold(c, false); return; }
    const now = performance.now(), sg = me.team ? 1 : -1, b = W.ball, f = CAMC.camFwd, go = (x, z) => { const dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz); if (l < .25) { for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) hold(c, false); return; }
      const fw = (dx * f.x + dz * f.z) / l, rt = (dx * -f.z + dz * f.x) / l; hold('KeyW', fw > .35); hold('KeyS', fw < -.35); hold('KeyD', rt > .35); hold('KeyA', rt < -.35); };
    if (W.SERIAL !== B.plan.serial) B.plan = { serial: W.SERIAL, chase: Math.random() < .75, hx: sg * (2 + Math.random() * 5), hz: (Math.random() - .5) * 7, jump: Math.random() < .7, blk: Math.random() < .5, mash: Math.random() < .12 };
    const P = B.plan;
    if (W.state === 'serve') { hold('KeyK', false); if (W.server === me) { hold('ShiftLeft', P.jump); if (Math.random() < .12) { tap('KeyJ'); B.taps++; } } else go(P.hx, P.hz); }
    else if (b) { let L = null; try { L = predict(1); } catch (e) {} const mine = L && Math.sign(L.x) === sg, d = Math.hypot(b.x - me.x, b.z - me.z);
      if (mine && P.chase) go(L.x, L.z); else if (!mine && P.blk && Math.abs(b.x) < 4) go(sg * .9, b.z); else go(P.hx, P.hz);
      hold('KeyK', !!mine && d < 3.2 && b.y < 4 && me.y === 0);
      if (mine && P.jump && d < 2.2 && b.y > 2.6 && b.vy < 1 && me.y === 0 && Math.abs(me.x) < 4.5) { tap('Space'); B.taps++; }
      if (me.y > .3) { if (Math.random() < .5) tap(Math.random() < .15 ? 'KeyF' : 'KeyJ'); }
      if (!mine && P.blk && Math.abs(me.x) < 1.6 && Math.abs(b.x) < 2.5 && b.y > 2.2 && me.y === 0 && Math.random() < .3) tap('KeyE');
      if (P.mash && Math.random() < .3) tap(['Space', 'KeyJ', 'KeyK', 'KeyE', 'KeyF', 'KeyV'][Math.random() * 6 | 0]); }
    if (now > B.nextSkill) { B.nextSkill = now + 2500 + Math.random() * 5000; tap(Math.random() < .7 ? 'KeyQ' : 'KeyX'); }
    if (now > B.nextMisc) { B.nextMisc = now + 4000 + Math.random() * 9000; tap(['KeyR', 'Digit1', 'Digit2', 'Digit3', 'KeyV', 'KeyC'][Math.random() * 6 | 0]); }
    if (cfg.pause && B.pauseAt && now > B.pauseAt) { B.pauseAt = 0; tap('Escape'); setTimeout(() => { try { if (NET.menu) tap('Escape'); } catch (e) {} }, 1800); }
  }, 50);
}

// ── 開瀏覽器 ──
const stamp = Date.now(), peers = [];
async function open(name, i) { const dir = path.join(OUT, `prof-${stamp}-${i}`);
  const args = ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    ...(SOFT ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])];
  const ctx = await chromium.launchPersistentContext(dir, { headless: true, args, viewport: { width: 1280, height: 720 } });
  const p = ctx.pages()[0] || await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); }); p.on('crash', () => errs.push('分頁當掉'));
  await p.addInitScript(inPage, { pause: PAUSE, lag: LAG, jit: JIT });
  if (WS_ONLY || GFX !== '') await p.addInitScript(([ws, g]) => { const t = setInterval(() => { try { if (typeof S === 'object' && S) { if (ws) S.netDirect = false; if (g !== '') { S.gfx = +g; try { applyGfx(); } catch (e) {} } clearInterval(t); } } catch (e) {} }, 50); }, [WS_ONLY, GFX]);
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof NET === 'object' && document.getElementById('mNet'), null, { timeout: 90000 }); await p.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  const o = { name, p, ctx, cdp, errs, dir, rows: [] }; peers.push(o); return o; }
const host = await open('房主', 0); const clients = []; for (let i = 0; i < NC; i++) clients.push(await open('成員' + (NC > 1 ? i + 1 : ''), i + 1));
const gl = await host.p.evaluate(() => { try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; } catch (e) { return String(e); } });
console.log(`畫圖裝置：${gl}`);

// 成員先打單人（走真的選單：比賽 → 開始比賽），打完用暫停選單回主選單
if (SOLO) { for (const c of clients) { await c.p.evaluate(() => { newGame(); }); }
  console.log(`成員先打單人 ${SOLO} 秒…`); await clients[0].p.waitForTimeout(SOLO * 1000);
  for (const c of clients) { const s = await c.p.evaluate(() => ({ st: WORLD.state, sc: WORLD.score.join('-'), tex: renderer.info.memory.textures })); console.log(`  ${c.name} 單人打到 ${s.sc}，貼圖 ${s.tex}`);
    await c.p.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); }); await c.p.waitForTimeout(400); await c.p.evaluate(() => document.getElementById('bTitle').click()); await c.p.waitForTimeout(800); } }
// ── 開房、坐下、開賽 ──
await host.p.click('#mNet'); await host.p.fill('#nName', '房主'); await host.p.click('#nCreate'); await host.p.waitForFunction(() => NET.on && NET.code, null, { timeout: 15000 });
const code = await host.p.evaluate(() => NET.code);
await host.p.evaluate(([team, win]) => { NET.team = team; NET.win = win; netInitSlots(); netLobby(); }, [TEAM, WIN]);
for (const [i, c] of clients.entries()) { await c.p.click('#mNet'); await c.p.fill('#nName', c.name); await c.p.waitForSelector(`[data-nrjoin="${code}"]`, { timeout: 15000 }); await c.p.click(`[data-nrjoin="${code}"]`); await c.p.waitForFunction(() => NET.on && NET.client, null, { timeout: 15000 });
  // 成員輪流坐兩隊：第一位坐對面（跟房主對打），之後交錯
  const t = i % 2 ? 0 : 1; await c.p.locator('#nSlots .nTeam').nth(t).locator('.nSlot:not([disabled])').nth(Math.floor(i / 2) + (t ? 0 : 1)).click(); await c.p.waitForTimeout(300); }
await host.p.waitForFunction(n => NET.slots.filter(s => s.owner && s.owner !== NET.id).length === n, NC, { timeout: 15000 });
if (!WS_ONLY) await host.p.waitForFunction(n => rtcCount() >= n, NC, { timeout: 12000 }).catch(() => {});
console.log(`房間 ${code}：${TEAM} 人制、${WIN} 分、成員 ${NC} 位、直連 ${await host.p.evaluate(() => rtcCount())} 條${WS_ONLY ? '（指定全部走伺服器）' : ''}`);
const start = async () => { await host.p.evaluate(() => netStart()); for (const c of clients) await c.p.waitForFunction(() => NET.started && WORLD.human, null, { timeout: 30000 });
  if (PAUSE) { const who = peers[Math.random() * peers.length | 0]; await who.p.evaluate(() => { __bot.pauseAt = performance.now() + 20000 + Math.random() * 40000; }); } };
await start();

// ── 取樣 ──
const procMem = () => new Promise(res => { const ps = "Get-CimInstance Win32_Process -Filter \"Name='chrome.exe' or Name='headless_shell.exe' or Name='chrome-headless-shell.exe'\" | Select-Object ProcessId,ParentProcessId,WorkingSetSize,PrivatePageCount,CommandLine | ConvertTo-Json -Compress";
  execFile('powershell.exe', ['-NoProfile', '-Command', ps], { maxBuffer: 1 << 26, timeout: 20000 }, (e, out) => { if (e) return res(null); try { const a = JSON.parse(out); res(Array.isArray(a) ? a : [a]); } catch (x) { res(null); } }); });
const t0 = Date.now(); let matches = 0, lastOver = 0; const events = [];
async function sample() { const t = (Date.now() - t0) / 1000, procs = process.platform === 'win32' ? await procMem() : null;
  for (const o of peers) { let r = { t: +t.toFixed(1) };
    try { await o.cdp.send('HeapProfiler.collectGarbage'); const h = await o.cdp.send('Runtime.getHeapUsage'); r.heap = h.usedSize / 1048576; r.heapTotal = h.totalSize / 1048576;
      const m = Object.fromEntries((await o.cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); r.nodes = m.Nodes; r.listeners = m.JSEventListeners; r.docs = m.Documents;
      Object.assign(r, await o.p.evaluate(() => __sample())); } catch (e) { r.err = e.message.slice(0, 120); o.errs.push('取樣失敗：' + r.err); }
    if (procs) { const root = procs.filter(x => (x.CommandLine || '').includes(path.basename(o.dir)) && !/--type=/.test(x.CommandLine)).map(x => x.ProcessId), mine = procs.filter(x => root.includes(x.ProcessId) || root.includes(x.ParentProcessId)), mb = L => L.reduce((a, x) => a + (+x.PrivatePageCount || 0), 0) / 1048576;
      r.memAll = mb(mine); r.memRender = mb(mine.filter(x => /--type=renderer/.test(x.CommandLine))); r.memGpu = mb(mine.filter(x => /--type=gpu-process/.test(x.CommandLine))); }
    r.srv = srvMem.length ? srvMem[srvMem.length - 1] / 1048576 : 0; r.match = matches + 1; o.rows.push(r); }
  const a = host.rows[host.rows.length - 1], f = r => `${r.name || ''}JS ${(r.heap || 0).toFixed(0)}MB 全部 ${(r.memAll || 0).toFixed(0)}MB 每格 ${(r.ftAvg || 0).toFixed(1)}/${(r.ftP95 || 0).toFixed(0)}/${(r.ftMax || 0).toFixed(0)}ms 幾何 ${r.geo} 貼圖 ${r.tex} 物件 ${r.objs}`;
  console.log(`[${String(Math.round(t)).padStart(4)}s 第${matches + 1}場 ${a.score} 畫質${a.gfx}] 房主 ${f(a)} 送 ${((a.tx || 0) / EVERY / 1024).toFixed(0)}KB/s｜` + clients.map(c => { const r = c.rows[c.rows.length - 1]; return `${c.name} ${f(r)} 積 ${r.q} 緩衝 ${(r.buf || 0).toFixed(0)}ms 間隔最長 ${(r.gapMax || 0).toFixed(0)}ms`; }).join('｜')); }
const END = t0 + MIN * 60000;
while (Date.now() < END) { await new Promise(r => setTimeout(r, EVERY * 1000)); await sample();
  // 打完了：單數場按「再來一場」，雙數場回房間再開（兩條路都走）
  const st = await host.p.evaluate(() => WORLD.state).catch(() => '');
  if (st === 'over') { matches++; events.push({ t: (Date.now() - t0) / 1000, what: `第 ${matches} 場結束 ${host.rows[host.rows.length - 1].score}` }); await host.p.waitForTimeout(2500);
    if (matches % 2) await host.p.evaluate(() => document.getElementById('bAgain').click()); else { await host.p.evaluate(() => document.getElementById('bMenu').click()); await host.p.waitForTimeout(1500); await start(); continue; }
    for (const c of clients) await c.p.waitForFunction(() => NET.started && WORLD.state !== 'over', null, { timeout: 30000 }).catch(() => {}); if (PAUSE) await peers[Math.random() * peers.length | 0].p.evaluate(() => { __bot.pauseAt = performance.now() + 20000 + Math.random() * 40000; }); } }

// ── 分析：前三分之一和後三分之一比 ──
const KEYS = [['heap', 'JS 記憶體（MB，回收後）'], ['memAll', '瀏覽器全部程序（MB）'], ['memRender', '網頁程序（MB）'], ['memGpu', '顯示程序（MB）'], ['nodes', 'DOM 節點'], ['listeners', '事件監聽'], ['geo', 'three.js 幾何'], ['tex', 'three.js 貼圖'], ['prog', '著色器程式'], ['objs', '場景物件'], ['calls', '每格畫幾次'],
  ['ftAvg', '每格平均（ms）'], ['ftP95', '每格 95%（ms）'], ['ftMax', '每格最慢（ms）'], ['ft50', '超過 50ms 的格數'], ['pfSim', '模擬／連線（ms）'], ['pfRen', '畫圖（ms）'], ['pfHud', '介面（ms）'], ['tx', '送出位元組'], ['txMax', '最大一筆送出'], ['rx', '收到位元組'], ['rxMax', '最大一筆收到'], ['gapMax', '快照最長間隔（ms）'], ['perrAvg', '走位預測誤差平均（公尺）'], ['perr', '走位預測誤差最大（公尺）'], ['psnap', '走位被直接拉回的次數'], ['q', '積著沒播的快照'], ['buf', '播放緩衝（ms）'], ['keysP', '球員欄位數'], ['msgs', '畫面訊息數'], ['parts', '粒子數'], ['au', '音效節點建立數'], ['srv', '伺服器記憶體（MB）']];
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const report = { tag: TAG, minutes: MIN, team: TEAM, clients: NC, wsOnly: WS_ONLY, gl, matches, events, peers: [] }; let flags = 0;
for (const o of peers) { const R = o.rows.filter(r => !r.err && r.started), n = R.length, A = R.slice(Math.floor(n * .1), Math.floor(n * .4)), Z = R.slice(Math.floor(n * .7)), trend = [];
  console.log(`\n── ${o.name}（${n} 筆）──`);
  for (const [k, label] of KEYS) { const a = avg(A.map(r => +r[k] || 0)), z = avg(Z.map(r => +r[k] || 0)), mx = Math.max(0, ...R.map(r => +r[k] || 0)); if (!a && !z) continue; const ratio = a ? z / a : Infinity, grow = ratio > 1.25 && z - a > 1;
    trend.push({ k, label, first: +a.toFixed(2), last: +z.toFixed(2), max: +mx.toFixed(2), ratio: +ratio.toFixed(2), grow }); if (grow) flags++;
    console.log(`${grow ? '▲' : ' '} ${label.padEnd(16, '　')} 前段 ${a.toFixed(1).padStart(9)}　後段 ${z.toFixed(1).padStart(9)}　最大 ${mx.toFixed(1).padStart(9)}　×${ratio.toFixed(2)}`); }
  console.log('  錯誤：' + (o.errs.length ? [...new Set(o.errs)].slice(0, 6).join(' | ') : '沒有'));
  report.peers.push({ name: o.name, rows: o.rows, trend, errs: [...new Set(o.errs)].slice(0, 30) }); }
fs.writeFileSync(path.join(OUT, `report-${TAG}.json`), JSON.stringify(report));
// 圖表（單一網頁，直接打開看）
const COLS = ['#e4572e', '#2e86de', '#17a589', '#8e44ad', '#d4a017', '#7f8c8d'];
const chart = ([k, label]) => { const S = report.peers.map(p => p.rows.filter(r => !r.err).map(r => [r.t, +r[k] || 0])), all = S.flat(); if (!all.length || !all.some(x => x[1])) return '';
  const X = Math.max(...all.map(x => x[0])) || 1, Y = Math.max(...all.map(x => x[1])) || 1, w = 560, h = 150, px = t => (40 + t / X * (w - 50)).toFixed(1), py = v => (h - 18 - v / Y * (h - 30)).toFixed(1);
  return `<figure><figcaption>${label}<small> 最大 ${Y.toFixed(1)}</small></figcaption><svg viewBox="0 0 ${w} ${h}"><line x1="40" y1="${h - 18}" x2="${w - 10}" y2="${h - 18}" class="ax"/><line x1="40" y1="12" x2="40" y2="${h - 18}" class="ax"/><text x="36" y="16" text-anchor="end">${Y.toFixed(0)}</text><text x="36" y="${h - 18}" text-anchor="end">0</text><text x="${w - 10}" y="${h - 4}" text-anchor="end">${Math.round(X)} 秒</text>`
    + events.map(e => `<line x1="${px(e.t)}" y1="12" x2="${px(e.t)}" y2="${h - 18}" class="ev"/>`).join('') + S.map((s, i) => `<polyline fill="none" stroke="${COLS[i % 6]}" stroke-width="1.6" points="${s.map(x => px(x[0]) + ',' + py(x[1])).join(' ')}"/>`).join('') + '</svg></figure>'; };
fs.writeFileSync(path.join(OUT, `report-${TAG}.html`), `<!doctype html><meta charset="utf-8"><title>多人連線長時間測試</title><style>body{font:14px/1.5 system-ui,"Microsoft JhengHei",sans-serif;margin:20px;background:#f6f5f1;color:#222}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:12px}figure{margin:0;background:#fff;border-radius:8px;padding:8px 10px}figcaption{font-weight:600}small{font-weight:400;color:#777}text{font-size:10px;fill:#777}.ax{stroke:#bbb}.ev{stroke:#999;stroke-dasharray:3 3}i{display:inline-block;width:12px;height:12px;border-radius:2px;margin:0 4px 0 12px;vertical-align:-1px}</style>
<h1>多人連線長時間測試</h1><p>${MIN} 分鐘・${TEAM} 人制・${WS_ONLY ? '全部經伺服器中轉' : '直連'}・畫圖裝置 ${gl}・打完 ${matches} 場（虛線＝一場結束）${report.peers.map((p, i) => `<i style="background:${COLS[i % 6]}"></i>${p.name}`).join('')}</p><main>${KEYS.map(chart).join('')}</main>`);
console.log(`\n打完 ${matches} 場，會變大的項目 ${flags} 個。報告：out/soak/report-${TAG}.html、report-${TAG}.json`);
for (const o of peers) await o.ctx.close().catch(() => {}); bye();
for (const o of peers) try { fs.rmSync(o.dir, { recursive: true, force: true }); } catch (e) {}
process.exit(0);
