// 開一個看得到的視窗，用指定角色上場，照使用者打法寫的腳本打一場給人看，同時監控問題（錯誤、卡頓、球或人位置壞掉、卡住、頭髮亂甩）。
//   角色代號寫 team：不指定外觀，讓做好的角色各自在自己的位置上場（晴 主攻、嵐 攔中、澪 舉球）
//   node build.mjs && node tests/node/watch-play.mjs [角色代號 b-t-mio] [難度 normal] [最多幾分鐘 8]   → out/watch/（截圖、report.json）
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test';
import { serve } from './serve.mjs'; import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'watch'), [SKIN = 'b-t-mio', DIFF = 'normal', MIN = '8'] = process.argv.slice(2);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ headless: false, args: ['--start-maximized', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
const page = await (await browser.newContext({ viewport: null })).newPage(), errs = [], cons = [], bad = [];
page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.type() + ' ' + m.text().slice(0, 200)); });
page.on('requestfailed', r => bad.push('失敗 ' + r.url())); page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(4000);
if (SKIN === 'team') { await page.waitForFunction(() => TEMP_SKINS.filter(b => b.ch).every(b => SKINS[b.id]), null, { timeout: 90000 }); await page.evaluate(() => { for (const [r, c] of [['oh', 'oh1'], ['mb', 'mb3'], ['set', 's1']]) pickChar(r, c); }); }
else console.log('載入角色', await page.evaluate(async id => { const t = performance.now(), b = [...BUILTIN, ...TEMP_SKINS].find(x => x.id === id); if (!SKINS[id] || !SKINS[id].gltf) SKINS[id] = Object.assign(await loadOne(b), { builtin: 1, flatHair: b.flatHair, tall: b.tall }); return b.name + ' ' + Math.round(performance.now() - t) + ' 毫秒'; }, SKIN));
await page.evaluate(d => { S.diff = d; }, DIFF); await page.click('#mStart'); await page.waitForTimeout(700); await page.click(`#pDiff [data-v="${DIFF}"]`).catch(() => {}); await page.click('#pGo'); await page.waitForTimeout(900);
await page.evaluate(({ id, src, P }) => {
  if (id !== 'team') { WORLD.human.skinId = id; WORLD.human.noSkin = false; } rebuildRigs(); window.__cast = players.map(p => p.team + ' ' + p.role + ' ' + (p.ch && p.ch.name) + ' ' + ((skinOf(p) || {}).name));
  const G = { W: WORLD, INTENT, predict, team, sd, spot, jumpProf, laneFor, setPhase, timeToApex, backRow, BUMPY, OVERY, HANDUP, M, rnd: Math.random }, MB = (0, eval)('(' + src + ')')(G, P); window.__botStat = MB.S;
  const X = window.__mon = { n: 0, dt: [], long: [], nan: 0, out: 0, stuck: [], hair: [], bot: '', events: [] }; let last = performance.now(), key = '', since = last;
  const loop = t => { const d = t - last; last = t; X.n++; X.dt.push(d); if (X.dt.length > 40000) X.dt.shift(); const W = WORLD;
    if (d > 50) X.long.push([Math.round(d), W.state, W.score && W.score.join(':'), Math.round(t / 1000)]);
    try { if (PRES.paused) PRES.paused = false; MB.think(); } catch (e) { X.bot = String(e && e.stack || e).slice(0, 300); }
    for (const p of players) { if (![p.x, p.y, p.z, p.yaw].every(Number.isFinite)) X.nan++; if (Math.abs(p.x) > 20 || Math.abs(p.z) > 16 || p.y < -.2 || p.y > 3) X.out++; } if (W.ball && ![W.ball.x, W.ball.y, W.ball.z].every(Number.isFinite)) X.nan++;
    const k = W.state + (W.score || '').toString() + (W.ball ? W.ball.serial + '.' + W.ball.touches : ''); if (k !== key) { key = k; since = t; } else if (t - since > 15000) { X.stuck.push([k, Math.round(t / 1000)]); since = t; }
    if (X.n % 6 === 0) { const r = rigs[players.indexOf(W.human)], V = r && r.glb && r.glb.vx; if (V) { let m = 0, c = 0; const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(); r.glb.m.traverse(o => { const q = /^Kami_pony(\d+)_0$/.exec(o.name); if (!q) return; const e = r.glb.m.getObjectByName('Kami_pony' + q[1] + '_end'); if (!e) return; o.getWorldPosition(p0); e.getWorldPosition(p1).sub(p0); m += Math.acos(Math.max(-1, Math.min(1, -p1.y / (p1.length() || 1)))) * 57.3; c++; }); if (c) X.hair.push([Math.round(m / c), W.human.dive > 0 || W.human.rec > 0 ? 1 : 0, Math.round(Math.hypot(W.human.vx, W.human.vz) * 10) / 10, W.human.y > 0 ? 1 : 0]); } }
    requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}, { id: SKIN, src: makeMimic.toString(), P: MIMIC_P });
console.log('場上', (await page.evaluate(() => __cast)).join('｜')); const t0 = Date.now(); let i = 0, st; const log = [];
while (Date.now() - t0 < +MIN * 60000) { await page.waitForTimeout(4000); if (page.isClosed()) break;
  st = await page.evaluate(() => ({ state: WORLD.state, sc: WORLD.score && WORLD.score.join(':'), stat: window.__botStat, bot: __mon.bot, long: __mon.long.length, fps: Math.round(1000 / (__mon.dt.slice(-200).reduce((a, b) => a + b, 0) / Math.min(200, __mon.dt.length))), mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, tri: renderer.info.render.triangles, call: renderer.info.render.calls })).catch(e => ({ err: e.message })); if (st.err) break;
  log.push(st); if (i % 5 === 0) console.log(((Date.now() - t0) / 1000 | 0) + 's', JSON.stringify(st)); if (i < 60) await page.screenshot({ path: path.join(OUT, `s${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 }).catch(() => {}); i++;
  if (st.state === 'over') { await page.waitForTimeout(6000); await page.screenshot({ path: path.join(OUT, 'end.jpg'), type: 'jpeg', quality: 80 }).catch(() => {}); break; } }
const X = await page.evaluate(() => __mon).catch(() => null);
if (X) { const s = [...X.dt].sort((a, b) => a - b), q = p => +(s[Math.floor(s.length * p)] || 0).toFixed(1), h = X.hair.filter(a => !a[1]).map(a => a[0]).sort((a, b) => a - b), still = X.hair.filter(a => !a[1] && a[2] < .3 && !a[3]).map(a => a[0]).sort((a, b) => a - b), hq = (L, p) => L[Math.floor(L.length * p)];
  const R = { 比分: st && st.sc, 操作次數: st && st.stat, 影格毫秒: { 中位: q(.5), p95: q(.95), p99: q(.99), 最慢: q(.9999) }, 超過50毫秒: X.long.length, 最慢幾次: [...X.long].sort((a, b) => b[0] - a[0]).slice(0, 10), 位置壞掉: X.nan, 跑出場外: X.out, 卡住: X.stuck, 腳本錯誤: X.bot, 頭髮離垂直幾度: { 全部中位: hq(h, .5), p95: hq(h, .95), 站著中位: hq(still, .5), 站著p95: hq(still, .95) }, 頁面錯誤: [...new Set(errs)], 主控台: [...new Set(cons)].slice(0, 15), 下載失敗: [...new Set(bad)] };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ ...R, log }, null, 1)); console.log(JSON.stringify(R, null, 1)); }
await browser.close().catch(() => {}); process.exit(0);
