// 大廳立繪的測試＋截圖（暫時版，2026-12-05；src/ui/lobbyArt.js、src/data/lobbyArt.js）
//   有圖時立繪出現、設定關掉就不出現（重新整理後也記得）、圖載不到時主選單跟以前一樣、
//   主選單每個按鈕都點得到（elementFromPoint）而且沒有被立繪的人蓋住（桌機和手機橫放：人的框跟按鈕不重疊；手機直放：立繪在選單後面）、
//   名牌文字正常、沒有頁面錯誤、沒有水平捲動、減少動態時不動、鍵盤焦點照舊在「開始比賽」。
// 用法：npm run build && node tests/node/lobby.mjs   （截圖存到 out/lobby/：<尺寸>-on.png、<尺寸>-off.png、<尺寸>-noimg.png）
// 沒有顯示卡，用軟體繪圖。截圖時背景 3D 照常畫（看立繪跟背景合不合），其他檢查把它停掉（window.__manual）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'lobby');
fs.mkdirSync(OUT, { recursive: true });
const SV = await serve([ROOT]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const T0 = Date.now(); let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + '[' + ((Date.now() - T0) / 1000).toFixed(0) + 's] ' + m); if (!c) fail++; };
const errs = [];
const BTN = ['mStart', 'mTour', 'mStage', 'mNet', 'mTrain', 'mTree', 'mSettings', 'mTeam', 'mRoster', 'mMore'];
const SIZES = [
  ['pc1280', { viewport: { width: 1280, height: 720 } }, 'side'],
  ['pc1920', { viewport: { width: 1920, height: 1080 } }, 'side'],
  ['m390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'behind'],
  ['ml844', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'side'],
];

async function open(ctxOpt, { noimg, reduce } = {}) {
  const ctx = await browser.newContext({ ...ctxOpt, reducedMotion: reduce ? 'reduce' : 'no-preference' }), page = await ctx.newPage(); page.setDefaultTimeout(20000);
  page.on('pageerror', e => errs.push(e.message));
  if (noimg) await ctx.route(/skins\/_temp\/art\//, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`http://127.0.0.1:${SV.port}/test.html`);
  await page.waitForFunction(() => typeof lobbyArtSync === 'function' && typeof openSettings === 'function' && document.getElementById('vMenu'), null, { timeout: 90000 });
  await page.evaluate(() => document.fonts.ready.then(() => 1)).catch(() => { });   // 等字型載完，按鈕大小才固定
  await page.waitForTimeout(1500);
  return { ctx, page };
}
// 主選單現況：立繪在不在、框在哪、每個按鈕中心點點到的是不是它自己、有沒有水平捲動
const look = page => page.evaluate(BTN => {
  const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const el = document.getElementById('lbArt'), img = el && el.querySelector('.lbFig canvas, .lbFig img'), tag = el && el.querySelector('.lbTag');
  const btn = BTN.map(id => { const b = document.getElementById(id), q = b.getBoundingClientRect(); b.scrollIntoView({ block: 'nearest' }); const c = b.getBoundingClientRect();
    const pts = [[.5, .5], [.12, .5], [.88, .5]].map(([fx, fy]) => { const t = document.elementFromPoint(c.left + c.width * fx, c.top + c.height * fy); return !!t && (t === b || b.contains(t)); });
    return { id, hit: pts.every(Boolean), rect: r(b), h: q.height, w: q.width }; });
  document.getElementById('vMenu').scrollTop = 0;
  const menu = document.getElementById('vMenu'), wrap = menu.querySelector('.wrap');
  return { art: !!el, n: document.querySelectorAll('#lbArt').length, loaded: !!img && (img._lva ? (LVA.tex.get(img.dataset.id) || {}).st > 0 : img.complete && img.naturalWidth > 0), fig: r(el && el.querySelector('.lbFig')), tag: r(tag), tagText: tag ? tag.innerText : '',
    tagShown: !!tag && getComputedStyle(tag).display !== 'none', pe: el ? getComputedStyle(el).pointerEvents : '', z: el && wrap ? [getComputedStyle(el).zIndex, getComputedStyle(wrap).zIndex] : null,
    live: !!(img && img._lva), anim: img ? getComputedStyle(img).animationName + '/' + getComputedStyle(el.querySelector('.lbFig')).animationName : '', btn, vw: innerWidth, vh: innerHeight,
    hscroll: document.documentElement.scrollWidth > innerWidth + 1 || menu.scrollWidth > menu.clientWidth + 1, focus: document.activeElement && document.activeElement.id,
    logo: r(menu.querySelector('.logo')), nav: r(menu.querySelector('.menuNav')), mini: r(menu.querySelector('.menuMini')), S: S.lobbyArt, saved: JSON.parse(localStorage.getItem('fb-set') || '{}').lobbyArt };
}, BTN);
const hitX = (a, b) => a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
// 立繪圖檔裡人大約佔中間七成寬（兩邊是透明的）：拿這個比較窄的框跟按鈕比
const body = f => f && ({ x: f.x + f.w * .12, r: f.r - f.w * .1, y: f.y, b: f.b });
const settle = async page => { await page.waitForTimeout(1600); };   // 等進場動畫跑完
const shot = async (page, name) => { await page.evaluate(() => { window.__manual = false; }); await page.waitForTimeout(2500); await page.screenshot({ path: path.join(OUT, name + '.png') }); await page.evaluate(() => { window.__manual = true; }); };
const setArt = (page, v) => page.evaluate(v => { openSettings(); document.querySelector(`.seg[data-k="lobbyArt"] .opt[data-v="${v}"]`).click(); const pr = [...document.querySelectorAll('.seg[data-k="lobbyArt"] .opt')].map(b => b.getAttribute('aria-pressed')).join(','); closeSettings(); return pr; }, v);

for (const [name, opt, mode] of SIZES) {
  const { ctx, page } = await open(opt);
  await settle(page); await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations === 1).map(a => a.finished.catch(() => 0)))); // 進場動畫停了再量
  // ── 開 ──
  const base0 = await page.evaluate(() => localStorage.getItem('fb-set'));
  let s = await look(page);
  ok(s.art && s.loaded && s.n === 1, `${name}：有圖 → 立繪出現（${s.fig ? Math.round(s.fig.w) + '×' + Math.round(s.fig.h) : '-'}，畫面 ${s.vw}×${s.vh}）`);
  ok(s.S === undefined && (base0 === null || JSON.parse(base0).lobbyArt === undefined), `${name}：沒改過設定 → S 和存檔裡都沒有多一個鍵`);
  ok(s.pe === 'none' && s.z && +s.z[1] > (+s.z[0] || 0), `${name}：立繪不接滑鼠、疊在選單下面（z ${s.z}）`);
  ok(s.btn.every(b => b.hit), `${name}：10 個按鈕都點得到` + (s.btn.every(b => b.hit) ? '' : '　被擋：' + s.btn.filter(b => !b.hit).map(b => b.id)));
  ok(!s.hscroll, `${name}：沒有水平捲動`);
  ok(s.focus === 'mStart', `${name}：鍵盤焦點照舊在「開始比賽」（${s.focus}）`);
  ok(s.tagShown && /晴/.test(s.tagText) && /5/.test(s.tagText) && /左攻手/.test(s.tagText) && !/undefined|NaN|null/.test(s.tagText), `${name}：名牌「${s.tagText.replace(/\s+/g, ' ')}」`);
  if (mode === 'side') {
    const bd = body(s.fig), over = s.btn.filter(b => hitX(bd, b.rect)).map(b => b.id);
    ok(!over.length && !hitX(bd, s.logo), `${name}：人沒有蓋到按鈕和標題` + (over.length ? '　重疊：' + over : ''));
    const tOver = s.btn.filter(b => hitX(s.tag, b.rect)).map(b => b.id);
    ok(!tOver.length && !hitX(s.tag, s.logo), `${name}：名牌沒有蓋到按鈕和標題` + (tOver.length ? '　重疊：' + tOver : ''));
    ok(s.fig.h >= s.vh * .85 && s.fig.r <= s.vw + 2 && s.fig.x > s.nav.r - 4, `${name}：立繪在選單右邊、高度是畫面的 ${(s.fig.h / s.vh * 100).toFixed(0)}%`);
    ok(s.tag.x >= 0 && s.tag.r <= s.vw && s.tag.b <= s.vh && s.tag.y >= 0, `${name}：名牌完整在畫面裡`);
  } else {
    ok(!hitX(s.tag, s.logo) && !s.btn.some(b => hitX(s.tag, b.rect)) && s.tag.r <= s.vw && s.tag.x >= 0, `${name}：名牌沒有蓋到按鈕和標題`);
  }
  ok((/lbFloat/.test(s.anim) || s.live) && /lbIn/.test(s.anim), `${name}：有進場和呼吸動畫（${s.anim}）`);
  // 按鈕真的按得下去：設定、說明各開一次
  for (const id of ['#mMore', '#mHelp']) if (opt.hasTouch) await page.tap(id); else await page.click(id);   // 手機用手指點（用滑鼠點會讓遊戲切回電腦版的排版）
  ok(await page.evaluate(() => !document.getElementById('vHelp').hidden && document.getElementById('vMenu').hidden), `${name}：真的點「操作說明」→ 換頁`);
  await page.evaluate(() => toMenu('vMenu'));
  await shot(page, name + '-on');
  const onBtn = s.btn;
  // ── 關 ──
  const pr = await setArt(page, 0); s = await look(page);
  ok(!s.art && s.S === 0 && s.saved === 0 && pr === 'false,true', `${name}：設定關 → 立繪消失、有存檔`);
  ok(s.btn.every(b => b.hit) && !s.hscroll, `${name}：關掉後按鈕照常`);
  if (process.env.DBG) console.log(s.btn.map((b, i) => [b.id, b.w, onBtn[i].w, b.h, onBtn[i].h].join(' ')).join(' | '));
  ok(s.btn.every((b, i) => Math.abs(b.w - onBtn[i].w) < 1 && Math.abs(b.h - onBtn[i].h) < 1), `${name}：有立繪時按鈕跟沒有立繪時一樣大（一樣好按；最矮的是原本就有的小按鈕 ${Math.min(...s.btn.map(b => b.h)).toFixed(0)} px）`);
  await shot(page, name + '-off');
  await page.reload(); await page.waitForFunction(() => typeof lobbyArtSync === 'function'); await page.waitForTimeout(1500);
  s = await look(page); ok(!s.art, `${name}：重新整理後還是關的`);
  const pr2 = await setArt(page, 1); await page.waitForFunction(() => { const im = document.querySelector('#lbArt .lbFig canvas, #lbArt .lbFig img'); return !!im && (im._lva ? (LVA.tex.get(im.dataset.id) || {}).st > 0 : im.complete && im.naturalWidth > 0); }, null, { timeout: 6000 }).catch(() => 0); await page.waitForTimeout(300); s = await look(page);   /* 立繪設計上最多等 1.8 秒才出現，電腦忙的時候固定等 0.6 秒會誤判 */
  ok(s.art && s.loaded && s.n === 1 && pr2 === 'true,false', `${name}：再打開 → 立繪回來（這時才下載圖）`);
  // 進別頁再回主選單：還在、只有一份
  await page.evaluate(() => { show('vPrep'); toMenu('vMenu'); }); s = await look(page); ok(s.art && s.n === 1, `${name}：進出賽頁再回來，立繪還在而且只有一份`);
  await ctx.close();

  // ── 圖載不到 ──
  const B = await open(opt, { noimg: true }); await settle(B.page);
  s = await look(B.page);
  ok(!s.art && s.btn.every(b => b.hit) && !s.hscroll && s.focus === 'mStart', `${name}：圖載不到 → 沒有立繪，主選單正常`);
  await shot(B.page, name + '-noimg');
  await B.ctx.close();
}

// 減少動態：不動
{ const { ctx, page } = await open(SIZES[0][1], { reduce: true }); await settle(page); const s = await look(page);
  ok(s.art && !/lbFloat|lbIn/.test(s.anim), `減少動態：立繪在、沒有動畫（${s.anim}）`); await ctx.close(); }

// 直接開網頁檔（file://，旁邊沒有圖）：不能壞
{ const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(); const e2 = []; page.on('pageerror', e => e2.push(e.message));
  await page.goto('file:///' + path.join(ROOT, 'dist', 'volleyball-3d.html').replace(/\\/g, '/')); await page.waitForTimeout(6000);
  const r = await page.evaluate(() => ({ menu: !!document.getElementById('vMenu') && !document.getElementById('vMenu').hidden, art: !!document.getElementById('lbArt'), fn: typeof lobbyArtSync }));
  ok(r.menu && !r.art && r.fn === 'function' && !e2.length, `單獨開 dist 網頁檔：主選單正常、沒有立繪、沒有錯誤${e2.length ? '　' + e2[0] : ''}`); await ctx.close(); }

ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await browser.close(); await SV.close();
console.log(fail ? `\n有 ${fail} 項沒過` : '\n全部通過'); process.exit(fail ? 1 : 0);
