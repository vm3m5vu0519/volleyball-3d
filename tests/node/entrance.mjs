// 王牌登場演出的測試＋截圖（2026-12-05 擴充，暫時版；src/ui/entrance.js）
//   設定三種（完整／只有字卡／關）各自的行為、同一所學校第二次降成字卡、跳過（鍵盤、滑鼠、觸控、手把）、
//   一隊好幾位王牌依序播、十所學校每一位王牌的字卡文字（資料檔寫的那一組＋每場重抽的那一組）、沒有頁面錯誤。
// 用法：npm run build && node tests/node/entrance.mjs [quick]（quick＝不等角色模型載完，省三分鐘）   （截圖存到 out/entrance/：pc-* 桌機 1280、m-* 手機直 390、ml-* 手機橫 844）
// 沒有顯示卡，用軟體繪圖；大部分檢查把背景 3D 停掉（window.__manual），要拍 3D 畫面時才打開，並把時間定住（演出照 performance.now 算秒數）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'entrance');
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^(pc|m|ml)-/.test(f)) fs.rmSync(path.join(OUT, f));
const SV = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const T0 = Date.now(); let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + '[' + ((Date.now() - T0) / 1000).toFixed(0) + 's] ' + m); if (!c) fail++; };
const errs = [];
const BADTXT = /undefined|NaN|\[object|null/;

async function open(ctxOpt, skins) {
  const ctx = await browser.newContext(ctxOpt), page = await ctx.newPage(); page.setDefaultTimeout(20000);
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${SV.port}/test.html`);
  await page.waitForFunction(() => typeof playEntrance === 'function' && typeof openSettings === 'function' && document.getElementById('vMenu'), null, { timeout: 90000 });
  await page.waitForTimeout(1200);
  if (skins && !process.argv.includes('quick')) for (let k = 0; k < 90; k++) { if (await page.evaluate('BUILTIN.every(b=>SKINS[b.id]&&SKINS[b.id].gltf)')) break; await page.waitForTimeout(1000); }
  await page.evaluate(() => {
    window.__manual = true;   // 背景的 3D 畫面先停掉（app/loop.js）
    S.gfx = 0; try { applyGfx(); } catch (e) { } S.roster = 0;
    if (!profCur()) profNew(0, '測試員', '', 'oh');
    // 時間可以定住：__fakeAt 不是 null 時 performance.now 回傳它
    const real = performance.now.bind(performance); window.__fakeAt = null; performance.now = () => window.__fakeAt === null ? real() : window.__fakeAt;
    // 白鷺的倒影等：資料檔寫的王牌每場會被重抽（model/tournament.js rollStars 只保留影子）。__keep 打開時改回資料檔寫的那一組，才測得到每一位
    const roll0 = rollStars; window.__keep = false;
    rollStars = function (id, seed) { roll0(id, seed); if (window.__keep && SCHOOLS[id]) SCHOOLS[id].stars = SCHOOLS[id].stars0.map(x => Object.assign({}, x)); };   // eslint-disable-line no-global-assign
    window.__T = {
      st() { const el = document.querySelector('#entr:not(.out)'), sk = el && el.querySelector('.enSkip,.enHint');
        return { on: entranceOn(), cls: el ? el.className : null, intro: entranceNow() ? entranceNow().name : null, introT: entranceNow() ? entranceNow().t : null, paused: PRES.paused, text: el ? el.innerText : '', skip: sk ? sk.textContent : '',
          pause: !document.getElementById('vPause').hidden, opp: !!document.getElementById('teamIntro') || document.getElementById('oppIntro').classList.contains('on'), time: WORLD.time, n: document.querySelectorAll('#entr').length }; },
      prep(sch, ent, keep) { if (entranceOn()) endEntrance(true); PRES.paused = false; if (ent !== undefined) S.ent = ent; window.__keep = !!keep; MATCH.mode = 'tour'; MATCH.school = sch; show('vPrep'); },
      go(sch, ent, keep) { __T.prep(sch, ent, keep); document.getElementById('pGo').click(); return __T.st(); },
      forget() { const pf = profCur(); if (pf && pf.tour) { delete pf.tour.seen; pf.tour.tries = {}; } },
      stars() { return entranceStars().map(p => ({ name: p.name, pos: ROLE[p.role].name, tr: (p.traits || []).map(k => TRAITS[k].name), quote: p.star.quote || '', title: p.star.title || '', school: p.star.school })); },
      freeze(t) { const el = document.querySelector('#entr:not(.out)');   /* 上一段演出淡出中的那一個（.out）不算 */ if (el) for (const an of el.getAnimations({ subtree: true })) { an.pause(); an.currentTime = t * 1000; } },
    };
  });
  return { ctx, page };
}
const st = page => page.evaluate(() => __T.st());
const frames = (page, n = 2) => page.evaluate(n => new Promise(r => { const f = () => --n <= 0 ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
const until = async (page, fn, ms) => { const t = Date.now(); for (;;) { const s = await st(page); if (fn(s)) return { s, ms: Date.now() - t }; if (Date.now() - t > ms) return { s, ms: -1 }; await page.waitForTimeout(40); } };
// 把時間定住，一位一位讀字卡（每次把時間往後跳 9 秒 → 換下一位）
async function walk(page, sch, ent, keep) {
  await page.evaluate(([sch, ent, keep]) => { __T.forget(); window.__fakeAt = 1e6; __T.go(sch, ent, keep); }, [sch, ent, keep]);
  const want = await page.evaluate(() => __T.stars()), got = [];
  for (let k = 0; k < 8; k++) { const s = await st(page); if (!s.on) break; got.push(s); await page.evaluate(() => { window.__fakeAt += 9000; }); await frames(page, 3); }
  const end = await st(page); await page.evaluate(() => { window.__fakeAt = null; });
  return { want, got, end };
}
// 拍 3D 畫面：打開背景繪圖、演出時間定在這一位的第 t 秒、CSS 動畫也定在同一秒
async function shot3d(page, name, t) {
  await page.evaluate(t => { window.__fakeAt += t * 1000; window.__manual = false; }, t); await page.waitForTimeout(400);
  await page.evaluate(t => __T.freeze(t), t); await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  await page.evaluate(t => { window.__manual = true; window.__fakeAt -= t * 1000; }, t);
}
const nextSeg = async page => { await page.evaluate(() => { window.__fakeAt += 9000; }); await frames(page, 3); };

// ══ 桌機 1280×720 ══
{ console.log('── 桌機 1280×720 ──');
  const { ctx, page } = await open({ viewport: { width: 1280, height: 720 } }, true);
  const SCH = await page.evaluate(() => SCHOOL_ORDER.map(id => ({ id, name: SCHOOLS[id].name, n: SCHOOLS[id].stars.length })));

  // 設定畫面
  await page.evaluate(() => { openSettings(); setTab('show'); document.querySelector('.seg[data-k=ent]').scrollIntoView({ block: 'center' }); });
  const fresh = await page.evaluate(() => S.ent === undefined && !('ent' in (JSON.parse(localStorage.getItem('fb-set') || '{}'))));
  let seg = await page.evaluate(() => { const g = document.querySelector('.seg[data-k=ent]'); return { label: g.parentElement.querySelector('span').textContent, opts: [...g.querySelectorAll('.opt')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '✔' : '')) }; });
  ok(seg.label === '王牌登場演出' && seg.opts.join('|') === '完整✔|只有字卡|關', `設定頁有「${seg.label}」：${seg.opts.join('／')}（預設完整）`);
  ok(fresh, '沒改過設定時不會多寫一個設定鍵（S.ent 不存在，當成完整）');
  await page.click('.seg[data-k=ent] .opt[data-v="2"]');
  ok(await page.evaluate(() => S.ent === 2 && JSON.parse(localStorage.getItem('fb-set')).ent === 2 && document.querySelector('.seg[data-k=ent] .opt[data-v="2"]').getAttribute('aria-pressed') === 'true'), '點「只有字卡」：S.ent＝2，存進 fb-set，按鈕亮起來');
  await page.screenshot({ path: path.join(OUT, 'pc-設定.png') });
  await page.click('.seg[data-k=ent] .opt[data-v="0"]'); ok(await page.evaluate(() => S.ent === 0 && JSON.parse(localStorage.getItem('fb-set')).ent === 0), '點「關」：S.ent＝0，有存');
  ok(await page.evaluate(() => { const k = S.ent; delete S.ent; syncSeg(); const on = document.querySelector('.seg[data-k=ent] .opt[data-v="1"]').getAttribute('aria-pressed') === 'true', m = (MATCH.mode = 'tour', MATCH.school = 'hedi', __T.forget(), entranceMode()); S.ent = k; syncSeg(); return on && m === 'full'; }), '沒存過這個設定（舊存檔）：當成「完整」，設定頁亮「完整」');
  await page.click('.seg[data-k=ent] .opt[data-v="1"]'); await page.evaluate(() => closeSettings());

  // 關
  let s = await page.evaluate(() => { __T.forget(); return __T.go('qingshan', 0); });
  ok(!s.on && s.n === 0 && !s.paused && s.opp, '設定「關」：完全不播（沒有演出畫面、模擬沒停、直接列先發和對手陣容）');

  // 只有字卡：兩位依序、時間
  s = await page.evaluate(() => { __T.forget(); __T.prep('qingshan', 2); return 0; }); await page.evaluate(() => document.getElementById('pGo').click()); const tc = Date.now(); s = await st(page);
  ok(s.on && s.cls === 'card' && s.intro === null && s.paused && !s.opp, '設定「只有字卡」：有字卡、不是完整演出、模擬停住、對手陣容還沒出來');
  ok(/1／2/.test(s.text) && s.text.includes('青山高中') && !BADTXT.test(s.text) && /跳過/.test(s.skip), `第一張字卡：${s.text.replace(/\s+/g, ' ').slice(0, 90)}`);
  await page.waitForTimeout(600);
  const pos = await page.evaluate(() => { const r = document.querySelector('#entr:not(.out) .enMini').getBoundingClientRect(), k = document.querySelector('#entr:not(.out) .enHint').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, cx: (r.left + r.right) / 2, skR: r.right - k.right, skB: r.bottom - k.bottom }; });
  let r = await until(page, x => /2／2/.test(x.text), 4000); const t1 = Date.now() - tc;
  ok(r.ms >= 0 && t1 > 1700 && t1 < 2900, `第一張約 2 秒後換第二張（實際 ${(t1 / 1000).toFixed(2)} 秒）`);
  r = await until(page, x => !x.on, 4000); const t2 = Date.now() - tc;
  ok(r.ms >= 0 && t2 > 3200 && t2 < 4600 && !r.s.paused && r.s.opp, `兩位王牌共約 3.5 秒後結束（實際 ${(t2 / 1000).toFixed(2)} 秒），模擬恢復、開始列先發和對手陣容`);
  ok(pos.top >= 0 && pos.top < 40 && pos.bottom < 260 && Math.abs(pos.cx - 640) < 2 && pos.skR >= 0 && pos.skR < 240 && pos.skB >= 0 && pos.skB < 30, `字卡在畫面上方中間（top ${pos.top.toFixed(0)}、bottom ${pos.bottom.toFixed(0)}），「跳過」小字在卡片下緣、對手半身圖的左邊`);
  await page.waitForTimeout(600); ok(await page.evaluate(() => !document.getElementById('entr')), '結束後演出畫面整個移掉');

  // 完整：第一次。影子 → 倒影（資料檔寫的那一組），真的照時間播
  await page.evaluate(() => { __T.forget(); __T.prep('bailu', 1, true); }); await page.evaluate(() => document.getElementById('pGo').click()); const tf = Date.now(); s = await st(page);
  ok(s.on && /^v2/.test(s.cls) && s.intro === '白鳥 雅' && s.paused, '設定「完整」第一次打白鷺：完整演出，鏡頭對著第一位王牌白鳥雅，模擬停住');
  ok(s.text.includes('他看過你打球') && s.text.includes('白鷺高中') && s.text.includes('你的影子') && s.text.includes('左攻') && /1／2/.test(s.text) && !BADTXT.test(s.text), '影子的字卡：校名、稱號、位置、「他看過你打球」和學到的習慣');
  ok(await page.evaluate(() => profCur().tour.seen.bailu === 1 && JSON.parse(localStorage.getItem('vb-profiles')).slots[PROF.cur].tour.seen.bailu === 1), '看過完整演出記在角色檔案的大賽進度（pf.tour.seen.bailu），有存檔');
  r = await until(page, x => x.intro === '鷺宮 千里', 9000); const f1 = Date.now() - tf;
  ok(r.ms >= 0 && f1 > 6800 && f1 < 8300, `第一位播完（${(f1 / 1000).toFixed(2)} 秒，設計 7.2）換第二位鷺宮千里`);
  ok(r.s.text.includes('她學的是你的打法') && r.s.text.includes('你愛打哪裡，她就打哪裡') && r.s.text.includes('鏡之舞者') && r.s.text.includes('右攻') && /2／2/.test(r.s.text) && !BADTXT.test(r.s.text), '倒影的字卡點出「她學的是你的打法」');
  r = await until(page, x => !x.on, 8000); const f2 = Date.now() - tf - f1;
  ok(r.ms >= 0 && f2 > 4900 && f2 < 6400 && !r.s.paused && r.s.opp, `第二位縮短（${(f2 / 1000).toFixed(2)} 秒，設計 4.6＋0.8），之後模擬恢復`);

  // 同一所學校第二次：降成字卡
  s = await page.evaluate(() => __T.go('bailu', 1, true));
  ok(s.on && s.cls === 'card' && s.intro === null, '同一所學校第二次（設定還是「完整」）：只播字卡');
  ok(s.text.includes('白鳥 雅') && !BADTXT.test(s.text), `影子的小字卡：${s.text.replace(/\s+/g, ' ').slice(0, 80)}`);
  s = await page.evaluate(() => { __T.forget(); profCur().tour.tries.hedi = 1; return __T.go('hedi', 1); });
  ok(s.on && s.cls === 'card', '以前打完過一場的學校（存檔的 tries）：也只播字卡');
  s = await page.evaluate(() => { __T.forget(); return __T.go('hedi', 1); });
  ok(s.on && /^v2/.test(s.cls), '沒打過、沒看過的學校：完整');

  // 跳過：鍵盤
  s = await page.evaluate(() => { __T.forget(); __T.prep('gangdu', 1); document.getElementById('pGo').click(); (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); /* 真的按鍵事件是發在目前焦點的元素上 */ return __T.st(); });
  ok(s.on && s.paused && !s.pause, '剛開始 0.35 秒內按鍵：不跳過，也不會漏到暫停選單');
  await page.waitForTimeout(600); await page.keyboard.press('KeyA'); s = await st(page);
  ok(!s.on && !s.paused && !s.pause && s.intro === null && s.opp, '演出中按任意鍵：整段結束（兩位都不播了）、模擬恢復、沒有跳出暫停選單');
  // 跳過：滑鼠
  await page.evaluate(() => { __T.forget(); __T.go('gangdu', 2); }); await page.waitForTimeout(500); await page.mouse.click(640, 400); s = await st(page);
  ok(!s.on && !s.paused && !s.pause, '字卡模式點一下滑鼠：結束');
  // 跳過：手把
  await page.evaluate(() => { __T.forget(); window.__pad = false; navigator.getGamepads = () => [null, { buttons: [{ pressed: false, value: 0 }, { pressed: window.__pad, value: window.__pad ? 1 : 0 }] }]; __T.go('gangdu', 1); });
  await page.waitForTimeout(500); s = await st(page); const on0 = s.on; await page.evaluate(() => { window.__pad = true; }); await frames(page, 3); s = await st(page);
  ok(on0 && !s.on && !s.paused, '手把任一顆按鈕：結束'); await page.evaluate(() => { delete navigator.getGamepads; });

  // 演出中模擬真的停住、結束後才走（打開真的主迴圈）
  await page.evaluate(() => { __T.forget(); __T.go('hedi', 1); window.__manual = false; });
  await page.waitForTimeout(900); const a = await st(page); await page.waitForTimeout(1200); const b = await st(page);
  const cam = await page.evaluate(() => { try { return camShot; } catch (e) { return '?'; } });
  await page.keyboard.press('Space'); await page.waitForTimeout(2500); const c = await st(page); await page.evaluate(() => { window.__manual = true; });
  ok(a.on && b.on && a.time === b.time && b.introT > a.introT && cam !== 'intro', `完整演出中：比賽時間不動（${a.time.toFixed(3)} → ${b.time.toFixed(3)}），演出時間有走（${a.introT.toFixed(2)} → ${b.introT.toFixed(2)}），鏡頭不切到 3D 特寫（2026-12-07 改成 2D 畫面）`);
  ok(!c.on && c.time > b.time, `跳過之後比賽才開始走（${b.time.toFixed(3)} → ${c.time.toFixed(3)}）`);
  await page.evaluate(() => { __T.forget(); __T.go('hedi', 2); window.__manual = false; });
  await page.waitForTimeout(700); const a2 = await st(page); await page.waitForTimeout(700); const b2 = await st(page); await page.waitForTimeout(2600); const c2 = await st(page); await page.evaluate(() => { window.__manual = true; });
  ok(a2.on && a2.time === b2.time && !c2.on && c2.time > b2.time, `字卡模式：播的時候比賽時間不動（${a2.time.toFixed(3)}），播完才走（${c2.time.toFixed(3)}）`);

  // 四位王牌依序（王者學園，字卡模式照真的時間）
  await page.evaluate(() => { __T.forget(); __T.go('wangzhe', 2, true); }); const tw = Date.now(), seen = [];
  for (;;) { const x = await st(page); if (!x.on) break; const m = x.text.match(/(\d)／(\d)/); if (m && seen[seen.length - 1] !== m[0]) seen.push(m[0]); if (Date.now() - tw > 12000) break; await page.waitForTimeout(40); }
  const tw1 = Date.now() - tw; ok(seen.join(' ') === '1／4 2／4 3／4 4／4' && tw1 > 6000 && tw1 < 7800, `王者學園四位王牌依序播：${seen.join(' → ')}，共 ${(tw1 / 1000).toFixed(2)} 秒（設計 2＋1.5×3）`);

  // 十所學校、每一位王牌：兩種模式、兩組王牌（資料檔寫的／每場重抽的）字卡文字
  let cards = 0, bad = [];
  for (const keep of [true, false]) for (const ent of [1, 2]) for (const sc of SCH) {
    const w = await walk(page, sc.id, ent, keep);
    if (w.got.length !== w.want.length || w.want.length !== sc.n || w.end.on || w.end.paused) bad.push(`${sc.name}：應該播 ${sc.n} 位，實際 ${w.got.length} 位${w.end.on ? '、沒有結束' : ''}`);
    w.got.forEach((g, i) => { const x = w.want[i]; if (!x) return; cards++; const t = g.text, miss = [sc.name, x.name, x.pos, ...x.tr, ...(x.quote ? [x.quote] : []), ...(x.title ? [x.title] : [])].filter(v => !t.includes(v));
      if (miss.length) bad.push(`${sc.name} ${x.name}（${ent === 1 ? '完整' : '字卡'}）少了：${miss.join('、')}`);
      if (BADTXT.test(t)) bad.push(`${sc.name} ${x.name} 有 undefined／NaN：${t.replace(/\s+/g, ' ').slice(0, 80)}`);
      if (/「\s*」/.test(t)) bad.push(`${sc.name} ${x.name} 有空的台詞框`);
      if ((ent === 1) !== /^v2/.test(g.cls) || (ent === 1 && g.intro !== x.name)) bad.push(`${sc.name} ${x.name} 模式或鏡頭對象不對（${g.cls}／${g.intro}）`); });
  }
  ok(!bad.length && cards === 2 * 2 * SCH.reduce((n, x) => n + x.n, 0), `十所學校每一位王牌都能播：${cards} 張字卡（資料檔那一組＋每場重抽那一組 × 完整／字卡），校名、名字、位置、特質、稱號、台詞都在，沒有 undefined／NaN／空台詞框` + (bad.length ? '\n    ' + bad.slice(0, 8).join('\n    ') : ''));
  // 重抽的那一組：台詞是空的 → 不顯示台詞那一行
  const w0 = await walk(page, 'hedi', 1, false); ok(w0.want[0].quote === '' && !/「/.test(w0.got[0].text), `每場重抽的王牌沒有台詞 → 字卡不顯示台詞那一行（${w0.got[0].text.replace(/\s+/g, ' ').slice(0, 60)}）`);

  // 多人連線、其他模式不播
  const modes = await page.evaluate(() => { const m = MATCH.mode, o = {}; S.ent = 1; __T.forget(); for (const k of ['net', 'free', 'stage', 'train']) { MATCH.mode = k; o[k] = entranceMode(); } MATCH.mode = 'tour'; o.tour = entranceMode(); const n = NET.on; NET.on = true; o.tourNet = entranceMode(); NET.on = n; MATCH.mode = m; return o; });
  ok(modes.net === 'off' && modes.free === 'off' && modes.stage === 'off' && modes.train === 'off' && modes.tourNet === 'off' && modes.tour === 'full', `只有單機的全國大賽會播：${JSON.stringify(modes)}`);
  // 介紹過的王牌，比賽中第一次發球不再跳一次登場字卡
  ok(await page.evaluate(() => { __T.forget(); __T.go('hedi', 2); const L = entranceStars(); endEntrance(false); return L.length === 1 && L.every(entranceShown); }), '開賽前介紹過的王牌記下來（比賽中不再跳一次登場字卡）');

  // 截圖（3D 打開、時間定住）
  await page.evaluate(() => { __T.forget(); window.__fakeAt = 2e6; __T.go('bailu', 1, true); }); await shot3d(page, 'pc-完整-1影子-1_9秒', 1.9); await shot3d(page, 'pc-完整-1影子-4_8秒', 4.8);
  await nextSeg(page); await shot3d(page, 'pc-完整-2倒影-4_6秒', 4.6);
  await page.evaluate(() => { __T.forget(); __T.go('leiting', 1, true); }); await shot3d(page, 'pc-完整-雷霆-3_4秒', 3.4);
  await page.evaluate(() => { __T.forget(); __T.go('bailu', 2, true); }); await shot3d(page, 'pc-字卡-1影子', 1); await nextSeg(page); await shot3d(page, 'pc-字卡-2倒影', 1);
  await page.evaluate(() => { __T.forget(); __T.go('wangzhe', 2, false); }); await shot3d(page, 'pc-字卡-重抽的王牌', 1);
  await page.evaluate(() => { endEntrance(true); window.__fakeAt = null; });
  await ctx.close(); }

// ══ 手機直的 390×844、橫的 844×390（觸控）══
for (const [pre, vp] of [['m-', { width: 390, height: 844 }], ['ml-', { width: 844, height: 390 }]]) {
  console.log(`── 手機 ${vp.width}×${vp.height}（觸控）──`);
  const { ctx, page } = await open({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
  const fit = () => page.evaluate(() => { const bad = [], box = document.querySelector('#entr:not(.out) .enCard,#entr:not(.out) .enMini'), bar = document.querySelector('#entr:not(.out) .enBarB'), lim = bar ? bar.getBoundingClientRect().top : innerHeight; if (!box) return ['沒有字卡'];   // 完整演出：字卡不能壓到下面的黑邊
    for (const e of [box, ...box.querySelectorAll('*'), ...document.querySelectorAll('#entr:not(.out) .enSkip')]) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) bad.push((e.className || e.tagName) + ' 超出左右'); if (r.height && r.bottom > lim + 1) bad.push((e.className || e.tagName) + ' 超出下緣 ' + Math.round(r.bottom - lim)); }
    return [...new Set(bad)]; });
  // 觸控跳過
  await page.evaluate(() => { __T.forget(); __T.go('gangdu', 1); }); await page.waitForTimeout(600); let s = await st(page); const on0 = s.on && /^v2/.test(s.cls);
  await page.touchscreen.tap(vp.width / 2, vp.height / 2); s = await st(page);
  ok(on0 && !s.on && (vp.width < vp.height || (!s.paused && !s.pause)), '完整演出中手指點一下：結束' + (vp.width < vp.height ? '（手機拿直的，結束後遊戲原本就會自動暫停、請玩家轉橫）' : '，沒有跳出暫停選單'));
  await page.evaluate(() => { __T.forget(); __T.go('gangdu', 2); }); await page.waitForTimeout(600); await page.touchscreen.tap(vp.width / 2, vp.height / 2); s = await st(page);
  ok(!s.on && (vp.width < vp.height || !s.paused), '字卡模式手指點一下：結束');
  // 版面＋截圖
  await page.evaluate(() => { __T.forget(); window.__fakeAt = 2e6; __T.go('bailu', 1, true); }); await page.evaluate(() => __T.freeze(6)); let bad = await fit();
  await shot3d(page, pre + '完整-1影子-4_8秒', 4.8); await nextSeg(page); await page.evaluate(() => __T.freeze(6)); bad = bad.concat(await fit()); await shot3d(page, pre + '完整-2倒影-4_6秒', 4.6);
  await page.evaluate(() => { __T.forget(); __T.go('wangzhe', 1, true); }); await page.evaluate(() => __T.freeze(6)); bad = bad.concat(await fit()); await shot3d(page, pre + '完整-王者-3_4秒', 3.4);
  ok(!bad.length, '完整演出的字卡沒有超出畫面' + (bad.length ? '：' + [...new Set(bad)].join('；') : ''));
  await page.evaluate(() => { __T.forget(); __T.go('bailu', 2, true); }); bad = await fit(); await shot3d(page, pre + '字卡-1影子', 1); await nextSeg(page); bad = bad.concat(await fit()); await shot3d(page, pre + '字卡-2倒影', 1);
  ok(!bad.length, '小字卡沒有超出畫面' + (bad.length ? '：' + [...new Set(bad)].join('；') : ''));
  await page.evaluate(() => { endEntrance(true); window.__fakeAt = null; PRES.paused = false; toMenu('vMenu'); openSettings(); setTab('show'); document.querySelector('.seg[data-k=ent]').scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, pre + '設定.png') });
  ok(await page.evaluate(() => { const g = document.querySelector('.seg[data-k=ent]').getBoundingClientRect(); return g.left >= 0 && g.right <= innerWidth + 1; }), '設定頁的「王牌登場演出」那一列沒有超出畫面');
  await ctx.close(); }

ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：\n    ' + [...new Set(errs)].slice(0, 6).join('\n    ') : ''));
await browser.close(); await SV.close();
console.log(fail ? `\n✗ ${fail} 項沒過` : '\n全部通過'); console.log('截圖：' + OUT);
process.exit(fail ? 1 : 0);
