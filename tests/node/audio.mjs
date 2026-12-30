// 聲音檢查：每個音效經過整條總線離線算 3 次（峰值、響度、亮度、頭尾、3 次有沒有不一樣）；大小聲順序；靜音和音量；背景分頁；沒有背景音樂、不下載聲音檔；打一場時同時幾個聲音、每格花多少時間
//   node tests/node/audio.mjs [音效|比賽]　　不寫就兩部分都跑（結果只有數字，不能代替用耳朵聽）　先 node build.mjs 產生 test.html
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), LIB = fs.existsSync(path.join(ROOT, 'node_modules')) ? [] : [path.resolve(ROOT, '..', '..', '..')], { port, close } = await serve([ROOT, ...LIB]), URL0 = `http://localhost:${port}/test.html`;
const PART = process.argv[2] || ''; let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [], got = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (/\.(mp3|ogg|wav|m4a)|\/sound\//.test(r.url())) got.push(r.url()); });
await p.goto(URL0); await p.waitForFunction(() => typeof PF !== 'undefined' && PF.n > 3, null, { timeout: 60000 });
ok(await p.evaluate(() => !AC), '還沒點畫面之前沒有開聲音'); await p.mouse.click(5, 5);
await p.waitForFunction(() => AC && AC.state === 'running' && Object.keys(SND).every(k => BANK[k] && BANK[k].L.length >= Math.max(1, SND[k].n)), null, { timeout: 60000 }); ok(true, '點一下之後開聲音，每個音效都先算好了');

// ── 一、每個音效 ──
if (PART !== '比賽') {
const R = await p.evaluate(async () => {
  window.__manual = 1; const keep = [AC, MASTER], st = WORLD.state; S.sound = 1; delete S.sfxVol; const SR = 48000, o = {};
  // 人耳加權（ITU BS.1770 的 K 加權，48 kHz）：低音打折、高音加分，比較接近聽起來多大聲
  const bq = (q, b0, b1, b2, a1, a2) => { const w = new Float32Array(q.length); let p1 = 0, p2 = 0, q1 = 0, q2 = 0; for (let i = 0; i < q.length; i++) { const v = b0 * q[i] + b1 * p1 + b2 * p2 - a1 * q1 - a2 * q2; p2 = p1; p1 = q[i]; q2 = q1; q1 = v; w[i] = v; } return w; };
  const go = async (fn, sec = 4) => { const ac = new OfflineAudioContext(2, SR * (sec + .75), SR); AC = ac; MASTER = masterBus(ac); VOX.clear(); for (const k in lastAt) delete lastAt[k];
    ac.suspend(.75).then(() => { fn(); ac.resume(); });   // 先空轉 0.75 秒：壓縮器剛開機時會把第一聲壓掉
    const r = await ac.startRendering(), z = 35900, x = r.getChannelData(0).subarray(z), y = r.getChannelData(1).subarray(z), m = new Float32Array(x.length); let pk = 0, hi = 0, all = 0, l = 0; for (let i = 0; i < m.length; i++) { pk = Math.max(pk, Math.abs(x[i]), Math.abs(y[i])); m[i] = (x[i] + y[i]) / 2; l += .19 * (m[i] - l); hi += (m[i] - l) ** 2; all += m[i] ** 2; }
    const kw = bq(bq(m, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621); let kb = 0; for (let i = 0; i + 2400 <= kw.length; i += 480) { let s = 0; for (let k = 0; k < 2400; k++)s += kw[i + k] ** 2; kb = Math.max(kb, s / 2400); }
    return { m, pk: 20 * Math.log10(pk + 1e-9), k: 10 * Math.log10(kb + 1e-12), hi: hi / (all + 1e-12), end: Math.max(Math.abs(x[x.length - 1]), Math.abs(y[y.length - 1])) }; };
  const run = async (f, sec) => { const r = []; for (let i = 0; i < 3; i++)r.push(await go(f, sec)); let df = 9; for (let i = 1; i < 3; i++) { let d = 0, e = 0; for (let j = 0; j < r[0].m.length; j++) { d += (r[0].m[j] - r[i].m[j]) ** 2; e += r[0].m[j] ** 2; } df = Math.min(df, Math.sqrt(d / (e + 1e-12))); } const av = f => +(r.reduce((a, x) => a + x[f], 0) / 3).toFixed(2); return { pk: +Math.max(...r.map(x => x.pk)).toFixed(1), k: av('k'), hi: av('hi'), end: Math.max(...r.map(x => x.end)), df: +df.toFixed(2) }; };
  for (const k in SND) o[k] = await run(() => sndPlay(k, { pri: k[0] === 'u' || ['jump', 'land', 'squeak'].includes(k) ? 0 : 2 }), (SND[k].sec || 2.2) + .9);
  o.最吵 = await run(() => { for (const k of ['sup', 'stuff', 'floor1', 'whGame', 'atk_awk', 'blk_awk', 'dive', 'matchPt']) sndPlay(k, { pri: 2 }); });
  // 每個算好的版本：頭尾都是 0（不會喀一聲）、沒有直流
  let edge = 0, dc = 0; for (const k in BANK) for (const v of BANK[k].L) for (let c = 0; c < v.b.numberOfChannels; c++) { const d = v.b.getChannelData(c); edge = Math.max(edge, Math.abs(d[0]), Math.abs(d[d.length - 1])); let s = 0; for (const q of d) s += q; dc = Math.max(dc, Math.abs(s / d.length)); }
  S.sound = 0; const mute = (await go(() => { SFX.sup(1); SFX.point(); uiSnd('go'); })).pk; S.sound = 1; S.sfxVol = 0; const zero = (await go(() => SFX.sup(1))).pk; S.sfxVol = 40; const half = (await go(() => SFX.set())).k; S.sfxVol = 100; const full = (await go(() => { SFX.sup(1); SFX.stuff(); SFX.floor(1); SFX.point(); })).pk; delete S.sfxVol;
  const lv = {}; for (const [n, f] of Object.entries({ hit: SFX.hit, spike: SFX.spike, block: SFX.block, floor: SFX.floor })) { lv[n] = []; for (const k of [0, .5, 1]) lv[n].push((await go(() => f(k))).k.toFixed(1)); }
  [AC, MASTER] = keep; WORLD.state = st; VOX.clear(); window.__manual = 0; return { o, edge, dc, mute, zero, half, full, lv }; });
const o = R.o; console.log('音效　　峰值 dBFS　響度　高頻比例　3 次差異'); for (const k in o) console.log('  ' + k.padEnd(9), String(o[k].pk).padStart(6), String(o[k].k).padStart(7), String(o[k].hi).padStart(6), String(o[k].df).padStart(6));
ok(Object.values(o).every(v => v.pk <= -1 && v.pk > -45), '每個音效都有聲音、峰值都不超過 −1 dBFS'); ok(R.edge < 1e-4 && R.dc < .003 && Object.values(o).every(v => v.end < 1e-3), `頭尾都是零（不會喀一聲）、沒有直流偏移 ${R.edge.toExponential(1)} ${R.dc.toFixed(4)}`); ok(Object.values(o).every(v => v.df > .01), '同一種音效每次都有一點不同');
{ const L = ['sup', 'spike2', 'stuff', 'floor1', 'hit1', 'set']; ok(L.every((k, i) => !i || o[L[i - 1]].k - o[k].k > .4) && o.spike2.k - o.hit1.k >= 3, '大小聲順序：' + L.map(k => k + ' ' + o[k].k).join(' > ')); }
for (const k in R.lv) ok(R.lv[k].every((v, i) => !i || v - R.lv[k][i - 1] > 1), `${k}：力道 0、0.5、1 越重越大聲 ${R.lv[k].join('、')}`);
ok(o.spike2.hi > o.hit1.hi && o.hit1.hi > o.floor1.hi * .5, '扣球比墊球亮'); ok(R.mute < -100 && R.zero < -100, '總靜音、音量 0 都完全沒聲音'); ok(o.set.k - R.half > 8, '音量 40 比 80 小聲'); ok(R.full <= -1, `音量 100、疊在一起也不超過 −1 dBFS（${R.full.toFixed(1)}）`);
}

// ── 二、真的打一場（電腦對電腦）、背景分頁 ──
if (PART !== '音效') {
await p.evaluate(() => { MATCH.mode = 'free'; newGame(); show(null); human.human = false; window.MX = { max: 0, hist: [], n: {}, late: 0 }; window.CNT = setInterval(() => { MX.max = Math.max(MX.max, VOX.size); MX.hist.push(VOX.size); for (const v of VOX) if (!v.seen) { v.seen = 1; MX.n[v.k] = (MX.n[v.k] || 0) + 1; } }, 25); });
await p.waitForTimeout(15000); const m = await p.evaluate(async () => { clearInterval(CNT); PRES.paused = true; await new Promise(r => setTimeout(r, 5000)); const left = VOX.size; PRES.paused = false; const N = 20000, t0 = performance.now(); for (let i = 0; i < N; i++)ambTick(); return { ...MX, hist: 0, avg: MX.hist.reduce((a, x) => a + x, 0) / MX.hist.length, left, us: (performance.now() - t0) / N * 1000 }; });
console.log('打 15 秒　', JSON.stringify(m)); ok(m.max <= 28 && m.left === 0, `同時最多 ${m.max} 個聲音（平均 ${m.avg.toFixed(1)}），停下來 5 秒後剩 ${m.left} 個`); ok(m.us < 100, `每格聲音這段花 ${m.us.toFixed(2)} 微秒（一格有 16667 微秒）`);
// 大招、換局、賽點、輸贏：直接改比賽狀態，看有沒有放對聲音
const q = await p.evaluate(() => { window.__manual = 1; const o = {}, look = (n, f) => { VOX.clear(); for (const k in lastAt) delete lastAt[k]; f(); ambTick(); o[n] = [...VOX].map(v => v.k); }; MATCH.mode = 'free'; newGame(); const H = WORLD.human; ambTick(); ambTick(); WORLD.state = 'play'; WORLD.ball.held = null; ambTick(); ambTick();
  const byBr = br => Object.keys(TS).find(k => TS[k].br === br && TS[k].a === 1 && !TS[k].old); for (const [id, br] of ['atk', 'def', 'blk', 'set', 'cnt'].map(b => [byBr(b), b])) { H.sk = 300; H.skS = {}; H.eq = id; ambTick(); look(br + ' 發動', () => skActivate(H, 0)); look(br + ' 用掉', () => skTake(H, [id])); }
  { const O = WORLD.players.find(p => p !== H); O.sk = 300; O.skS = {}; O.eq = byBr('atk'); ambTick(); look('別人的大招', () => skActivate(O, 0)); }
  H.sk = 300; H.skS = {}; H.eq = byBr('atk'); if (H.ft) { H.ft.has.awake = 1; ambTick(); look('覺醒', () => skActivate(H, 0)); }
  WORLD.score = [winPts() - 1, 3]; WORLD.state = 'point'; ambTick(); look('賽點', () => { WORLD.state = 'serve'; }); WORLD.state = 'point'; ambTick(); look('賽點只響一次', () => { WORLD.state = 'serve'; });
  MATCH.sets = 3; WORLD.sets = [0, 0]; WORLD.state = 'play'; ambTick(); look('局末', () => { WORLD.ball.lastTeam = 1; WORLD.score = [winPts() - 1, 3]; HOOKS.point(0, '測試'); }); look('換局', () => { WORLD.score = [0, 0]; WORLD.state = 'serve'; }); MATCH.sets = 1; WORLD.state = 'play'; WORLD.score = [winPts() - 1, 3]; ambTick(); look('終場哨', () => HOOKS.point(0, '測試')); const me = WORLD.ME; look('贏', () => { WORLD.ME = 0; WORLD.state = 'over'; }); WORLD.state = 'point'; ambTick(); look('輸', () => { WORLD.ME = 1; WORLD.state = 'over'; }); WORLD.ME = me; WORLD.state = 'menu'; window.__manual = 0; return o; });
console.log('事件　', JSON.stringify(q)); ok(!q.別人的大招.length, '別人的大招不出聲 ' + q.別人的大招.join('、')); for (const [n, k] of Object.entries({ 'atk 發動': 'atk_on', 'atk 用掉': 'atk_use', 'def 發動': 'def_on', 'def 用掉': 'def_use', 'blk 發動': 'blk_on', 'blk 用掉': 'blk_use', 'set 發動': 'set_on', 'set 用掉': 'set_use', 'cnt 發動': 'cnt_on', 賽點: 'matchPt', 局末: 'whSet', 換局: 'setNew', 終場哨: 'whGame', 贏: 'win', 輸: 'lose' })) ok(q[n].includes(k), `${n}：${q[n].join('、')}`); ok(q.覺醒 && q.覺醒.some(k => k.endsWith('_awk')), '覺醒：' + q.覺醒); ok(!q.賽點只響一次.includes('matchPt'), '賽點一局只提示一次');
const h = await p.evaluate(async () => { const until = async st => { const t = performance.now(); while (AC.state !== st && performance.now() - t < 8000) await new Promise(r => setTimeout(r, 20)); return AC.state === st; }; let hid = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid }); document.dispatchEvent(new Event('visibilitychange')); const a = await until('suspended'); hid = false; document.dispatchEvent(new Event('visibilitychange')); const c = await until('running'); delete document.hidden; return [a, c]; });
ok(h[0] && h[1], '切到背景分頁整個停住，回來繼續'); }
ok(!got.length, '沒有下載任何聲音檔 ' + got.join(' ')); ok(!errs.length, '沒有頁面錯誤 ' + errs.slice(0, 3).join('；'));
await b.close(); await close(); console.log(bad ? `✗ ${bad} 項沒過` : '✓ 全部通過'); process.exit(bad ? 1 : 0);
