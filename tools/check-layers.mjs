// 分層檢查（docs/ARCHITECTURE.md §2）：下層不能 import 上層。
//   core < data < model < sim < (input、net、audio、view、ui) < app
// sim／model／data／core 也不能直接用 THREE、document、localStorage（core/dom、storage、idb、cloud 本來就是包裝，例外；透過 IO 取用的不算）。
// sim／model／data 也不能用 window.（以前的 window.GYM、window.ptWin 就是這樣繞過分層的；連線成員還會拿不到）。
// 互相 import：上層還有一團沒剪開，這裡只管「不准變多」（LIMIT）。剪開了就把數字改小。
// 用法：node tools/check-layers.mjs [-v] [--strict]   （-v：列出每一處；--strict：有違規就失敗）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

// 目前的數量，只能變少：loop＝卡在循環裡的檔案數、pair＝兩個檔直接互相 import 的組數、其他＝上層之間的方向（以後要改成走事件）
const LIMIT = { loop: 88, pair: 40, 'net → ui': 9, 'input → ui': 5 };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const RANK = { core: 0, data: 1, model: 2, sim: 3, input: 4, net: 4, audio: 4, view: 4, ui: 4, app: 5, studio: 5 };
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(SRC);
const layer = f => path.relative(SRC, f).split(path.sep)[0];
const show = f => path.relative(SRC, f).replace(/\\/g, '/');
const bad = new Map();
const dep = new Map();   // 檔 → 它 import 的檔
const add = (k, x) => (bad.get(k) || bad.set(k, []).get(k)).push(x);
for (const f of files) {
  const L = layer(f); if (!(L in RANK)) continue;
  const s = fs.readFileSync(f, 'utf8');
  // 用語法樹看，具名、預設、整包、只執行、轉匯出、動態 import 都算
  const ast = acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), from = [];
  for (const n of ast.body) if (n.source) from.push([n.source.value, s.slice(n.start, n.end).replace(/\s+/g, ' ').slice(0, 120)]);
  for (const m of s.matchAll(/\bimport\(\s*'([^']+)'/g)) from.push([m[1], 'import()']);
  for (const [src, text] of from) {
    if (!src.startsWith('.')) { add('import 外部套件', `${show(f)}: ${src}`); continue; }
    const t = path.resolve(path.dirname(f), src), TL = layer(t);
    if (!fs.existsSync(t)) { add('import 的檔案不存在', `${show(f)} ← ${src}`); continue; }
    (dep.get(show(f)) || dep.set(show(f), new Set()).get(show(f))).add(show(t));
    if (RANK[TL] > RANK[L]) add(`${L} → ${TL}`, `${show(f)} ← ${show(t)}: ${text}`);
  }
}
for (const f of files) {
  const L = layer(f); if (!['core', 'data', 'model', 'sim'].includes(L)) continue;
  if (/core[\\/](dom|storage|idb|cloud)\.js$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8').replace(/\/\/[^\n]*/g, '').replace(/\bIO\.\w+/g, 'IO');
  for (const [re, what] of [[/\bTHREE\.|\bTH\./, 'THREE'], [/\bdocument\./, 'document'], [/\blocalStorage\b/, 'localStorage'], [/\bwindow\./, 'window.']]) if (re.test(s)) add(`${L} 用到 ${what}`, show(f));
}
// 漏了 import：用到某個模組 export 的名稱卻沒有 import（esbuild 會當成瀏覽器的全域變數，不會報錯，執行時才出事）
{
  const { listModules, exportIndex, read } = await import('./refactor/relink.mjs');
  const acorn = await import('acorn'), eslintScope = await import('eslint-scope');
  const idx = exportIndex();
  for (const m of listModules()) {
    const ast = acorn.parse(read(m), { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
    const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
    const miss = [...new Set(sm.globalScope.through.map(r => r.identifier.name))].filter(x => idx.has(x) && idx.get(x) !== m);
    if (miss.length) add('漏了 import', `${m}: ${miss.join(' ')}`);
  }
}
// 循環：強連通塊裡超過一個檔就算（Tarjan）
const count = { loop: 0, pair: 0, 'net → ui': 0, 'input → ui': 0 }, knots = [];
{
  const ix = new Map(), low = new Map(), on = new Set(), st = []; let i = 0;
  const go = v => {
    ix.set(v, i); low.set(v, i++); st.push(v); on.add(v);
    for (const w of dep.get(v) || []) if (!ix.has(w)) { go(w); low.set(v, Math.min(low.get(v), low.get(w))); } else if (on.has(w)) low.set(v, Math.min(low.get(v), ix.get(w)));
    if (low.get(v) !== ix.get(v)) return;
    const g = []; let w; do { w = st.pop(); on.delete(w); g.push(w); } while (w !== v);
    if (g.length > 1) { knots.push(g); count.loop += g.length; }
  };
  for (const v of dep.keys()) if (!ix.has(v)) go(v);
  for (const [a, S] of dep) for (const b of S) { if (a < b && dep.has(b) && dep.get(b).has(a)) count.pair++; const k = `${a.split('/')[0]} → ${b.split('/')[0]}`; if (k in count) count[k]++; }
}
for (const k in LIMIT) if (count[k] > LIMIT[k]) add('互相 import 變多了', `${k}：${count[k]}（上限 ${LIMIT[k]}）`);
console.log(`循環：${knots.map(g => g.length + ' 個檔').join('、') || '沒有'}；直接互相 import ${count.pair} 組；連線→介面 ${count['net → ui']}、輸入→介面 ${count['input → ui']}`);
let n = 0;
for (const [k, list] of [...bad.entries()].sort()) { n += list.length; console.log(`${k}（${list.length}）`); if (process.argv.includes('-v')) for (const x of list) console.log('    ' + x); }
console.log(n ? `共 ${n} 處違反分層（-v 看細節）` : '分層檢查通過');
if (n && process.argv.includes('--strict')) process.exit(1);
