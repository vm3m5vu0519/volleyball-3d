// 分層檢查（docs/ARCHITECTURE.md §2）：下層不能 import 上層。
//   core < data < model < sim < (input、net、audio、view、ui) < app
// sim／model／data／core 也不能直接用 THREE、document、localStorage（core/dom、storage、idb、cloud 本來就是包裝，例外；透過 IO 取用的不算）。
// 用法：node tools/check-layers.mjs [-v] [--strict]   （-v：列出每一處；--strict：有違規就失敗）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const RANK = { core: 0, data: 1, model: 2, sim: 3, input: 4, net: 4, audio: 4, view: 4, ui: 4, app: 5, studio: 5 };
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(SRC);
const layer = f => path.relative(SRC, f).split(path.sep)[0];
const show = f => path.relative(SRC, f).replace(/\\/g, '/');
const bad = new Map();
const add = (k, x) => (bad.get(k) || bad.set(k, []).get(k)).push(x);
for (const f of files) {
  const L = layer(f); if (!(L in RANK)) continue;
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/^import \{([^}]*)\} from '([^']+)';/gm)) {
    const t = path.resolve(path.dirname(f), m[2]), TL = layer(t);
    if (RANK[TL] > RANK[L]) add(`${L} → ${TL}`, `${show(f)} ← ${show(t)}: ${m[1].trim()}`);
  }
}
for (const f of files) {
  const L = layer(f); if (!['core', 'data', 'model', 'sim'].includes(L)) continue;
  if (/core[\\/](dom|storage|idb|cloud)\.js$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8').replace(/\/\/[^\n]*/g, '').replace(/\bIO\.\w+/g, 'IO');
  for (const [re, what] of [[/\bTHREE\.|\bTH\./, 'THREE'], [/\bdocument\./, 'document'], [/\blocalStorage\b/, 'localStorage']]) if (re.test(s)) add(`${L} 用到 ${what}`, show(f));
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
let n = 0;
for (const [k, list] of [...bad.entries()].sort()) { n += list.length; console.log(`${k}（${list.length}）`); if (process.argv.includes('-v')) for (const x of list) console.log('    ' + x); }
console.log(n ? `共 ${n} 處違反分層（-v 看細節）` : '分層檢查通過');
if (n && process.argv.includes('--strict')) process.exit(1);
