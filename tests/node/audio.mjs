// 聲音檢查：離線算每個音效的長度、峰值、響度、亮度；循環接點；音量與靜音；背景分頁；抓不到檔案；每格時間
//   node tests/node/audio.mjs　　（結果只有數字，沒有人用耳朵聽）
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), { port, close } = await serve([ROOT]), URL0 = `http://localhost:${port}/test.html`;
let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-gl=swiftshader'] });
const open = async (rt) => { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); if (rt) await p.route('**/sound/**', rt); await p.goto(URL0); await p.waitForFunction(() => typeof PAGES !== 'undefined' && typeof PF !== 'undefined' && PF.n > 3, null, { timeout: 60000 }); return p; };

// ── 一、音效 ──
const p = await open();
const R = await p.evaluate(async () => {
  window.__manual = 1; const keep = { AC, MASTER, NOISE, AMB }, SR = 48000, o = {}, oldBall = WORLD.ball, oldSt = WORLD.state;
  const go = async (fn, cp) => { const ac = new OfflineAudioContext(2, SR * 3, SR); AC = ac; MASTER = masterBus(ac); recent = []; const bf = ac.createBuffer(1, SR * 4, SR), d = bf.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; NOISE = bf; fn();
    const r = await ac.startRendering(), x = r.getChannelData(0), y = r.getChannelData(1); let pk = 0, clip = 0; for (const c of [x, y]) for (const v of c) if (Math.abs(v) > .9) clip++; const m = new Float32Array(x.length); for (let i = 0; i < m.length; i++) { pk = Math.max(pk, Math.abs(x[i]), Math.abs(y[i])); m[i] = (x[i] + y[i]) / 2; }
    let end = 0, best = 0; const W = 480 * 5, wins = []; for (let i = 0; i + 480 <= m.length; i += 480) { let s = 0; for (let k = 0; k < 480; k++)s += m[i + k] ** 2; const v = Math.sqrt(s / 480); wins.push(v); if (v > pk * .01) end = i + 480; } for (let i = 0; i + 5 <= wins.length; i++) { let s = 0; for (let k = 0; k < 5; k++)s += wins[i + k] ** 2; best = Math.max(best, Math.sqrt(s / 5)); }
    // 亮度：用過零率和高低頻能量比估（一階濾波）
    let lo = 0, a = 0, L = 0, H = 0; const al = 1 - Math.exp(-2 * Math.PI * 500 / SR); for (let i = 0; i < Math.min(m.length, SR * .5); i++) { lo += al * (m[i] - lo); L += lo * lo; const h = m[i] - lo; H += h * h; }
    // 人耳加權（ITU BS.1770 的 K 加權，48 kHz）：低音打折、高音加分，比較接近聽起來多大聲
    const bq = (q, b0, b1, b2, a1, a2) => { const w = new Float32Array(q.length); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let i = 0; i < q.length; i++) { const v = b0 * q[i] + b1 * p1 + b2 * p2 - a1 * q1 - a2 * q2; p2 = p1; p1 = q[i]; q2 = q1; q1 = v; w[i] = v; } return w; }, kw = bq(bq(m, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621);
    let kb = 0; for (let i = 0; i + 2400 <= kw.length; i += 480) { let s = 0; for (let k = 0; k < 2400; k++)s += kw[i + k] ** 2; kb = Math.max(kb, s / 2400); }
    return { k: +(10 * Math.log10(kb + 1e-12)).toFixed(1), clip, len: +(end / SR).toFixed(2), peak: +pk.toFixed(3), db: +(20 * Math.log10(best + 1e-9)).toFixed(1), hi: +(H / (L + H)).toFixed(2), dc: +Math.abs(m.reduce((q, v) => q + v, 0) / m.length).toFixed(5) }; };
  S.sound = 1; delete S.sfxVol; WORLD.ball = null; WORLD.state = 'play'; CROWD.yay = await crowdRender('yay', 44100); CROWD.ooh = await crowdRender('ooh', 44100);
  const avg = async f => { const r = []; for (let i = 0; i < 5; i++)r.push(await go(f)); const q = {}; for (const k in r[0]) q[k] = +(r.reduce((a, x) => a + x[k], 0) / 5).toFixed(3); q.peak = Math.max(...r.map(x => x.peak)); return q; };
  for (const [n, f] of [['墊球 輕', () => SFX.hit(0)], ['墊球 重', () => SFX.hit(1)], ['托球', () => SFX.set()], ['扣球 輕', () => SFX.spike(0)], ['扣球 重', () => SFX.spike(1)], ['完美扣球', () => SFX.sup(1)], ['攔網 輕', () => SFX.block(0)], ['攔網 重', () => SFX.block(1)], ['攔死', () => SFX.stuff()], ['落地 輕', () => SFX.floor(0)], ['落地 重', () => SFX.floor(1)], ['掛網', () => SFX.net()], ['鞋聲', () => SFX.squeak()], ['哨音', () => SFX.whistle()], ['叫球', () => SFX.call()], ['歡呼（我方）', () => cheer('yay')], ['歡呼（對方）', () => cheer('ooh')], ['最吵：完美扣球＋攔死＋落地＋哨音＋歡呼', () => { SFX.sup(1); SFX.stuff(); SFX.floor(1); SFX.whistle(); cheer('yay'); }]]) o[n] = await avg(f);
  // 靜音、音量
  S.sound = 0; const mute = await go(() => { SFX.sup(1); SFX.point(); uiSnd('win'); }); S.sound = 1; S.sfxVol = 0; const zero = await go(() => { SFX.sup(1); }); S.sfxVol = 40; const half = await go(() => SFX.spike(1)); S.sfxVol = 100; const full = await go(() => { SFX.sup(1); SFX.stuff(); SFX.floor(1); }); delete S.sfxVol;
  // 歡呼像不像人聲：自相關有沒有音高（雜訊的話很低）、頻譜平坦度
  const flat = buf => { const d = buf.getChannelData(0), N = 4096, at = Math.round(.6 * buf.sampleRate), P = []; for (let k = 20; k < 330; k++) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / N), v = d[at + i] * w, a = 2 * Math.PI * k * i / N; re += v * Math.cos(a); im += v * Math.sin(a); } P.push(re * re + im * im + 1e-12); } return +(Math.exp(P.reduce((a, x) => a + Math.log(x), 0) / P.length) / (P.reduce((a, x) => a + x, 0) / P.length)).toFixed(3); };
  const F = { yay: flat(CROWD.yay), noise: flat(NOISE) };
  Object.assign(window, {}); AC = keep.AC; MASTER = keep.MASTER; NOISE = keep.NOISE; AMB = keep.AMB; WORLD.ball = oldBall; WORLD.state = oldSt; CROWD.yay = CROWD.ooh = null; return { o, mute, zero, half, full, F }; });
console.log('音效　　　　長度(秒)　峰值　最響50毫秒(dB)　同左、人耳加權　高頻比例'); for (const [k, v] of Object.entries(R.o)) console.log('  ' + k.padEnd(10, '　'), v.len, v.peak, v.db, v.k, v.hi, v.clip ? '頂到上限的取樣 ' + v.clip : '');
const o = R.o; ok(Object.values(o).every(v => v.peak < .93 && v.peak > .02), '每個音效都有聲音、峰值都在 0.93 以下'); ok(Object.entries(o).every(([k, v]) => v.clip <= (k.startsWith('最吵') ? 100 : 5)), '沒有頂到軟性限幅的上限（那樣就是破音）'); ok(Object.values(o).every(v => v.dc < .003), '沒有直流偏移');
for (const k of ['墊球', '扣球', '攔網', '落地']) ok(o[k + ' 重'].db - o[k + ' 輕'].db > 1, `${k}：重的比輕的大聲 ${(o[k + ' 重'].db - o[k + ' 輕'].db).toFixed(1)} dB`);
{ const h = k => o[k].hi, d = k => o[k].db; ok(h('扣球 重') - h('墊球 重') > .1 && h('攔網 重') - h('墊球 重') > .1 && h('墊球 重') - h('落地 重') > .05, '扣球、攔網明顯比墊球亮，墊球又比落地亮'); 
  // 大小聲的順序（2026-12-26）：重扣 > 攔死 > 重落地 > 重墊 > 托球，重扣比重墊至少大 3 dB。原始和人耳加權兩種量法都要成立
  for (const [q, t] of [['db', '原始'], ['k', '人耳加權']]) { const L = ['扣球 重', '攔死', '落地 重', '墊球 重', '托球'].map(n => o[n][q]); ok(L.every((v, i) => !i || L[i - 1] - v > .5) && L[0] - L[3] >= 3, `大小聲順序（${t}）：重扣 ${L[0]} > 攔死 ${L[1]} > 重落地 ${L[2]} > 重墊 ${L[3]} > 托球 ${L[4]}`); }
  ok(o['完美扣球'].db > o['扣球 重'].db && o['完美扣球'].k > o['扣球 重'].k, '完美扣球比一般重扣更大聲'); }
ok(R.mute.peak < 1e-5 && R.zero.peak < 1e-5, '總靜音、音效音量 0 都完全沒聲音'); ok(R.half.peak < o['扣球 重'].peak * .8, '音效音量 40 比 80 小聲'); ok(R.full.peak < .93, `音效音量 100 最吵也沒破（${R.full.peak}）`); ok(R.F.yay < R.F.noise * .5, `歡呼有人聲的音高，不是雜訊（頻譜平坦度 ${R.F.yay}，雜訊 ${R.F.noise}）`);

// ── 二、音樂：先點一下（瀏覽器規定要有動作才能出聲）──
await p.evaluate(() => { window.__manual = 0; }); await p.mouse.click(5, 5); await p.waitForFunction(() => AC && MUSIC.cur === 'menu', null, { timeout: 20000 });
ok(true, '點一下之後放主選單音樂');
const L = await p.evaluate(async () => { const o = {}; for (const k in MUS_LEN) { const r = await fetch('sound/music-' + k + '.mp3'), a = await r.arrayBuffer(), kb = Math.round(a.byteLength / 1024), b = await AC.decodeAudioData(a), d = b.getChannelData(0), sr = b.sampleRate, s = Math.round(MUS_PAD * sr), e = Math.round((MUS_PAD + MUS_LEN[k]) * sr), n = Math.round(.05 * sr); let c = 0, x = 0, y = 0, rms = 0, pk = 0; for (let i = -n; i < n; i++) { const u = d[s + i], v = d[e + i]; c += u * v; x += u * u; y += v * v; } for (let i = s; i < e; i++) { rms += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
  // 人耳加權後每 50 毫秒的音量，取比較大聲的 5%，再乘上比賽中實際的音樂音量（預設設定）
  const bq = (q, b0, b1, b2, a1, a2) => { const w = new Float32Array(q.length); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let i = 0; i < q.length; i++) { const v = b0 * q[i] + b1 * p1 + b2 * p2 - a1 * q1 - a2 * q2; p2 = p1; p1 = q[i]; q2 = q1; q1 = v; w[i] = v; } return w; }, mo = d.slice(), rt = b.getChannelData(1); for (let i = 0; i < mo.length; i++)mo[i] = (mo[i] + rt[i]) / 2; const kw = bq(bq(mo, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621), lv = []; for (let i = 0; i + 2400 < kw.length; i += 2400) { let q = 0; for (let j = 0; j < 2400; j++)q += kw[i + j] ** 2; lv.push(10 * Math.log10(q / 2400 + 1e-12)); } lv.sort((p, q) => p - q); const loud = +(lv[lv.length * .95 | 0] + 20 * Math.log10(musGain(k))).toFixed(1);
  // 接點那一步的跳動，跟整首平常每一步的跳動（取最大的千分之一）比
  const st = []; for (let i = s; i < e; i += 7)st.push(Math.abs(d[i + 1] - d[i])); st.sort((p, q) => p - q); o[k] = { loud, kb, sec: MUS_LEN[k], have: +(b.duration).toFixed(2), match: +(c / Math.sqrt(x * y)).toFixed(3), jump: +Math.abs(d[s] - d[e - 1]).toFixed(4), usual: +st[st.length * .999 | 0].toFixed(4), db: +(10 * Math.log10(rms / (e - s))).toFixed(1), peak: +pk.toFixed(2) }; } return o; });
console.log('音樂　', JSON.stringify(L, null, 0).replaceAll('},', '},\n　　　'));
ok(Object.values(L).every(v => v.kb <= 1000), '每首都在 1 MB 以內'); ok(Object.values(L).every(v => v.match > .95 && v.jump <= v.usual && v.have > v.sec + .4), '循環接點前後的波形一樣，沒有跳動（爆音）'); ok(Object.values(L).every(v => v.peak < .95), '音樂沒有破音');
{ const q = Math.min(...['托球', '墊球 輕', '落地 輕', '扣球 輕', '攔網 輕'].map(n => o[n].k)); for (const k of ['match', 'point']) ok(q - L[k].loud >= 4, `預設音量下，最輕的擊球（${q}）比${k === 'match' ? '比賽' : '賽末點'}音樂大聲的段落（${L[k].loud}）還大 ${(q - L[k].loud).toFixed(1)} dB`); }
// 各畫面放哪一首
const want = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), o = {}, till = async f => { for (let i = 0; i < 100 && !f(); i++)await w(100); }, wait = async k => { await till(() => MUSIC.cur === k); return MUSIC.cur; }; show('vCareer'); o.career = await wait('career'); show('vPrep'); o.prep = await wait('prep');
  MATCH.mode = 'free'; newGame(); show(null); o.match = await wait('match'); await till(() => MUSIC.gain > .1); const g0 = MUSIC.gain; PRES.slowT = 30; await till(() => MUSIC.gain < g0 * .4); o.duck = [g0, MUSIC.gain]; PRES.slowT = 0; await till(() => MUSIC.gain > g0 * .95); o.back = MUSIC.gain; PRES.paused = true;
  WORLD.score = [winPts() - 1, 3]; o.point = await wait('point'); S.sound = 0; await till(() => !MUSIC.src); o.muted = [MUSIC.src === null, MUSIC.gain]; S.sound = 1; o.unmute = await wait('point'); S.musVol = 0; await till(() => !MUSIC.src); o.mus0 = MUSIC.src === null; delete S.musVol; await wait('point'); PRES.paused = false;
  WORLD.score = WORLD.ME ? [3, winPts()] : [winPts(), 3]; endMatch(); o.win = await wait('win'); o.crowd = !!(CROWD.yay && CROWD.ooh); o.ui = !!sndGet('ui'); return o; });
console.log('切換　', JSON.stringify(want)); ok(['career', 'prep', 'match', 'point', 'win'].every(k => want[k] === k), '生涯、賽前、比賽、賽末點、勝利都換對歌'); ok(want.duck[1] < want.duck[0] * .4 && want.back > want.duck[0] * .95, '關鍵時刻壓低、之後恢復'); ok(want.muted[0] && want.muted[1] === 0 && want.mus0 && want.unmute === 'point', '總靜音、音樂音量 0 會停掉音樂，打開又接回來'); ok(want.crowd && want.ui, '歡呼和介面音效都準備好了');
// 背景分頁
const hid = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), until = async (st, max = 15000) => { const t = performance.now(); while (AC.state !== st && performance.now() - t < max) await w(20); return AC.state === st ? Math.round(performance.now() - t) : -1; };
  let h = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); const go = v => { h = v; document.dispatchEvent(new Event('visibilitychange')); }, o = { stop: [], back: [] };
  for (let i = 0; i < 5; i++) { go(true); o.stop.push(await until('suspended')); await w(200); go(false); o.back.push(await until('running')); }
  for (const g of [0, 5, 30, 80, 0, 200]) { go(true); await w(g); go(false); await w(g); } o.fast = await until('running'); go(true); go(false); go(true); await w(800); o.end = AC.state; go(false); await until('running');
  // 瀏覽器不准自動恢復（要有手勢）：假裝 resume 失敗，碰一下才准
  const real = AC.resume.bind(AC); window.__g = false; window.__n = 0; AC.resume = () => { window.__n++; return window.__g ? real() : Promise.reject(new Error('要有手勢')); }; window.__on = () => { window.__g = true; }; for (const n of ['pointerdown', 'keydown']) window.addEventListener(n, window.__on, true);
  go(true); await until('suspended'); go(false); await w(2500); o.deny = [AC.state, window.__n]; return o; });
await p.mouse.click(5, 5); await p.waitForTimeout(100); const clk = await p.evaluate(async () => { const t = performance.now(); while (AC.state !== 'running' && performance.now() - t < 8000) await new Promise(r => setTimeout(r, 20)); const a = AC.state; window.__g = false; await AC.suspend(); return a; }); await p.keyboard.press('Shift'); const key = await p.evaluate(async () => { const t = performance.now(); while (AC.state !== 'running' && performance.now() - t < 8000) await new Promise(r => setTimeout(r, 20)); const a = AC.state; for (const n of ['pointerdown', 'keydown']) window.removeEventListener(n, window.__on, true); delete AC.resume; delete document.hidden; return a; });
console.log('背景分頁　', JSON.stringify(hid), clk, key); ok(hid.stop.every(v => v >= 0) && hid.back.every(v => v >= 0), `切到背景停住、回來繼續，5 次都成功（停要 ${Math.max(...hid.stop)} 毫秒、回來要 ${Math.max(...hid.back)} 毫秒）`); ok(hid.fast >= 0 && hid.end === 'suspended', '連續快速切換：最後在前景就有聲音、最後在背景就停住'); ok(hid.deny[0] === 'suspended' && clk === 'running' && key === 'running', '瀏覽器不准自動恢復時，下一次點擊或按鍵就接回來');
// 每格花的時間
const t = await p.evaluate(async () => { MATCH.mode = 'free'; newGame(); show(null); await new Promise(r => setTimeout(r, 1500)); const N = 20000, t0 = performance.now(); for (let i = 0; i < N; i++)ambTick(); return (performance.now() - t0) / N * 1000; }); ok(t < 100, `每格聲音這段花 ${t.toFixed(2)} 微秒（一格有 16667 微秒）`);
ok(!p.errs.length, '沒有頁面錯誤 ' + p.errs.slice(0, 3).join('；')); await p.close();

// ── 手機：碰一下才開始、切到背景停、回來從原來的地方續播（用 Chromium 模擬手機，不是真的 iPhone）──
{ const { devices } = await import('@playwright/test'), { defaultBrowserType, ...ph } = devices['iPhone 13'], cx = await b.newContext(ph), m = await cx.newPage(); m.errs = []; m.on('pageerror', e => m.errs.push(e.message)); await m.goto(URL0); await m.waitForFunction(() => typeof PF !== 'undefined' && PF.n > 3, null, { timeout: 60000 }); await m.waitForTimeout(1500);
  const a = await m.evaluate(() => ({ ac: !!AC, coarse: matchMedia('(pointer:coarse)').matches })); ok(!a.ac && a.coarse, '手機：還沒碰畫面之前沒有開聲音'); await m.touchscreen.tap(8, 8); await m.waitForFunction(() => AC && AC.state === 'running' && MUSIC.cur === 'menu', null, { timeout: 30000 }).catch(() => {});
  const s = await m.evaluate(async () => { const w = t => new Promise(r => setTimeout(r, t)), o = { cur: MUSIC.cur, st: AC.state }; let h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); const src = MUSIC.src; document.dispatchEvent(new Event('visibilitychange')); await w(600); o.hid = AC.state; const t0 = AC.currentTime; SFX.whistle(); await w(1500); o.moved = +(AC.currentTime - t0).toFixed(3); h = false; document.dispatchEvent(new Event('visibilitychange')); await w(1200); o.back = AC.state; o.went = +(AC.currentTime - t0).toFixed(2); o.same = !!src && MUSIC.src === src; await AC.suspend(); o.cut = AC.state; delete document.hidden; return o; });
  await m.touchscreen.tap(8, 8); await m.waitForTimeout(800); const w = await m.evaluate(() => AC.state); console.log('手機　', JSON.stringify(s), w);
  ok(s.cur === 'menu' && s.st === 'running', '手機：碰一下之後音樂開始'); ok(s.hid === 'suspended' && s.moved === 0, '手機：切到背景整個停住'); ok(s.back === 'running' && s.went > 0 && s.same, '手機：回來是同一首從停的地方接著放'); ok(s.cut === 'suspended' && w === 'running', '手機：被系統打斷後，再碰一下就接回來'); ok(!m.errs.length, '手機：沒有頁面錯誤 ' + m.errs.slice(0, 3).join('；')); await cx.close(); }
// ── 三、檔案抓不到：安靜略過，遊戲照常 ──
const q = await open(r => r.fulfill({ status: 404, body: '' })); await q.mouse.click(5, 5); await q.waitForTimeout(1500); await q.click('[data-go]:visible').catch(() => {}); await q.waitForTimeout(500);
const m = await q.evaluate(() => { newGame(); show(null); SFX.point(); return { cur: MUSIC.cur, ac: AC.state }; }); await q.waitForTimeout(500); ok(m.cur === '' && !q.errs.length, '素材抓不到時沒有音樂、也沒有錯誤 ' + q.errs.slice(0, 3).join('；')); await b.close(); await close();
console.log(bad ? `✗ ${bad} 項沒過` : '✓ 全部通過'); process.exit(bad ? 1 : 0);
