// 行為比對：重構前（基準 commit 的 dist）vs 現在的工作目錄，逐格比對遊戲狀態與畫面像素。
// 用法：node tests/node/compare.mjs [情境…] [--base <git ref>] [--self]
//   --base-html <檔案>  基準改用這份 test.html
//   --self  兩邊都用現在的版本（檢查比對器本身是否穩定）
// 不一致時會印出第一個不一樣的格數和欄位差異，結束碼 1。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { runScenario, runUI, runNet, SCENARIOS } from './trace.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; };
const BASE = opt('--base') || '835f1f8';
const BASEF = opt('--base-html');   // 直接給一份基準網頁（建置出來的 test.html），不從 git 拿：多人同時改、還沒 commit 時用
const SELF = argv.includes('--self') ? (argv.splice(argv.indexOf('--self'), 1), true) : false;
const names = argv.length ? argv : ['ui', 'net', ...Object.keys(SCENARIOS)];

const toTest = html => html
  .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'node_modules/three/build/three.min.js')
  .replaceAll('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/', 'node_modules/three/examples/js/');

// 基準版：從 git 取出當時的 dist，轉成 test.html，放在暫存資料夾（其餘檔案從專案根目錄找）
const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-base-'));
const baseHtml = BASEF ? fs.readFileSync(BASEF, 'utf8') : SELF ? fs.readFileSync(path.join(ROOT, 'test.html'), 'utf8')
  : toTest(execFileSync('git', ['show', `${BASE}:dist/volleyball-3d.html`], { cwd: ROOT, maxBuffer: 1 << 28 }).toString('utf8'));
fs.writeFileSync(path.join(baseDir, 'test.html'), baseHtml);

execFileSync(process.execPath, [path.join(ROOT, 'build.mjs')], { cwd: ROOT, stdio: 'inherit' });

// git 工作樹副本裡沒有 node_modules：three.js 從實際裝的那個資料夾拿
const DEPS = path.resolve(createRequire(import.meta.url).resolve('three'), '..', '..', '..', '..');
const A = await serve([baseDir, ROOT, DEPS]);
const B = await serve([ROOT, DEPS]);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const urlA = `http://127.0.0.1:${A.port}/test.html`, urlB = `http://127.0.0.1:${B.port}/test.html`;

function diffDump(a, b) {
  // 找出第一段不一樣的位置，前後各印一點
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 160);
  return `  基準: …${a.slice(from, i + 160)}…\n  現在: …${b.slice(from, i + 160)}…`;
}

let fail = 0;
for (const n of names) {
  const t0 = Date.now();
  if (n === 'ui') {
    const [ua, ub] = await Promise.all([runUI(browser, urlA), runUI(browser, urlB)]);
    const bad = ua.out.map((a, i) => [a, ub.out[i]]).filter(([a, b]) => !b || a.dom !== b.dom || a.ls !== b.ls || a.shot !== b.shot)
      .map(([a, b]) => a.n + '(' + ['dom', 'ls', 'shot'].filter(k => !b || a[k] !== b[k]).join('/') + ')');
    const errs = [...new Set(ub.errs)].filter(e => !ua.errs.includes(e));
    if (!bad.length && !errs.length) console.log(`✓ ui: ${ua.out.length} 個畫面（DOM、存檔、截圖）完全一致`);
    else { fail++; console.log('✗ ui：不一樣的畫面', bad, errs.length ? '新錯誤 ' + errs : ''); }
    continue;
  }
  if (n === 'net') {
    const [na, nb] = await Promise.all([runNet(browser, urlA), runNet(browser, urlB)]);
    const sec = ((Date.now() - t0) / 1000).toFixed(0);
    if (na.fatal || nb.fatal) { fail++; console.log(`✗ net: 執行失敗
  基準: ${na.fatal || '-'}
  現在: ${nb.fatal || '-'}`); continue; }
    const first = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i === a.length && a.length === b.length ? -1 : i; };
    const bad = [];
    if (na.start !== nb.start) bad.push('開賽訊息');
    for (const side of ['host', 'client']) for (const [k, label] of [['H', '狀態'], ['P', '畫面'], ['M', '送出的訊息']]) {
      const i = first(na[side][k], nb[side][k]); if (i >= 0) bad.push(`${side === 'host' ? '房主' : '成員'}${label}從第 ${i} 個開始不一樣`);
    }
    for (const x of ['dom', 'ls', 'shot']) if (na.client.end[x] !== nb.client.end[x]) bad.push('成員結束時 ' + x + (x === 'shot' ? '' : '\n' + diffDump(na.client.endRaw[x], nb.client.endRaw[x])));
    const errs = [...new Set(nb.errs)].filter(e => !na.errs.includes(e)); if (errs.length) bad.push('新錯誤 ' + errs.join(' | '));
    if (!bad.length) console.log(`✓ net: 房主 ${na.host.H.length} 格＋成員 ${na.client.H.length} 格（狀態、畫面、送出的訊息）完全一致（${sec} 秒）`);
    else { fail++; console.log(`✗ net（${sec} 秒）\n  ` + bad.join('\n  ')); }
    continue;
  }
  const [ra, rb] = await Promise.all([runScenario(browser, urlA, n), runScenario(browser, urlB, n)]);
  const sec = ((Date.now() - t0) / 1000).toFixed(0);
  if (ra.fatal || rb.fatal) { console.log(`✗ ${n}: 執行失敗\n  基準: ${ra.fatal || '-'}\n  現在: ${rb.fatal || '-'}`); fail++; continue; }
  const errs = [...new Set(rb.errs)].filter(e => !ra.errs.includes(e));
  let k = 0; while (k < ra.H.length && ra.H[k] === rb.H[k]) k++;
  let p = 0; while (p < ra.P.length && ra.P[p] === rb.P[p]) p++;
  const okH = k === ra.H.length && ra.H.length === rb.H.length, okP = p === ra.P.length && ra.P.length === rb.P.length;
  const badEnd = ['dom', 'ls', 'shot'].filter(x => ra.end[x] !== rb.end[x]);
  if (okH && okP && !errs.length && !badEnd.length) { console.log(`✓ ${n}: ${ra.H.length} 格狀態、${ra.P.length} 張畫面完全一致（${sec} 秒）`); continue; }
  fail++;
  console.log(`✗ ${n}（${sec} 秒）`);
  if (errs.length) console.log('  新出現的錯誤：', errs);
  if (!okH) {
    console.log(`  狀態從第 ${k} 格開始不一樣（基準 ${ra.H.length} 格、現在 ${rb.H.length} 格）`);
    if (k < Math.min(ra.H.length, rb.H.length)) {
      const [da, db] = await Promise.all([runScenario(browser, urlA, n, { dumpAt: k }), runScenario(browser, urlB, n, { dumpAt: k })]);
      if (da.dump && db.dump) console.log(diffDump(da.dump, db.dump));
    }
  }
  if (!okP) console.log(`  畫面從第 ${p} 張（第 ${p * SCENARIOS[n].renderEvery} 格）開始不一樣`);
  if (badEnd.length) { console.log('  結束時不一樣：', badEnd.join('、')); for (const x of ['ls', 'dom']) if (badEnd.includes(x)) console.log(diffDump(ra.endRaw[x], rb.endRaw[x])); }
}
await browser.close(); await A.close(); await B.close();
fs.rmSync(baseDir, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
