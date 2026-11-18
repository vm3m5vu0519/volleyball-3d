// 模組工具：讀寫 src/ 底下所有模組、改寫 import（搬動 export 的名稱之後，自動改所有 import 的路徑）。
// import 格式是 modularize.mjs 產生的：一行一個 `import { a, b } from './x.js';`
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = path.join(ROOT, 'src');

export function listModules() {
  const out = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) out.push(path.relative(SRC, p).replace(/\\/g, '/')); } })(SRC);
  return out.sort();
}
export const read = m => fs.readFileSync(path.join(SRC, m), 'utf8');
export const write = (m, s) => { fs.mkdirSync(path.dirname(path.join(SRC, m)), { recursive: true }); fs.writeFileSync(path.join(SRC, m), s); };
export const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); return r.startsWith('.') ? r : './' + r; };
const IMP = /^import \{([^}]*)\} from '([^']+)';\r?\n?/gm;

// 解析：模組 → [{names, target}]
export function imports(m, s = read(m)) {
  const r = [];
  for (const x of s.matchAll(IMP)) r.push({ names: x[1].split(',').map(t => t.trim()).filter(Boolean), target: path.posix.normalize(path.posix.join(path.posix.dirname(m), x[2])), text: x[0] });
  return r;
}

// 依「名稱 → 宣告所在模組」重寫一個模組的所有 import（保持依路徑排序）
export function rewriteImports(m, s, ownerOf, extra = []) {
  const want = new Map();
  for (const im of imports(m, s)) for (const n of im.names) { const t = ownerOf(n, im.target); if (t !== m) (want.get(t) || want.set(t, new Set()).get(t)).add(n); }
  for (const [t, n] of extra) if (t !== m) (want.get(t) || want.set(t, new Set()).get(t)).add(n);
  const lines = [...want.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([t, ns]) => `import { ${[...ns].sort().join(', ')} } from '${rel(m, t)}';`);
  // 拿掉舊的 import，放到第一個 import 原本的位置（沒有的話放在檔頭說明後面）
  let first = -1; const s2 = s.replace(IMP, (all, a, b, off) => { if (first < 0) first = off; return ''; });
  if (first < 0) { const hd = s2.match(/^(\/\/[^\n]*\n)*/)[0].length; first = hd; }
  return s2.slice(0, first) + (lines.length ? lines.join('\n') + '\n' : '') + s2.slice(first);
}

// 依作用域分析重算一個模組的 import：沒宣告就用到的名稱 → 找出 export 它的模組
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
export function exportIndex() {
  const idx = new Map();
  for (const m of listModules()) {
    // import 先拿掉（搬動中途可能同時 import 又宣告同一個名稱）
    const ast = acorn.parse(read(m).replace(/^import \{[^}]*\} from '[^']+';\r?\n?/gm, ''), { ecmaVersion: 'latest', sourceType: 'module' });
    for (const st of ast.body) if (st.type === 'ExportNamedDeclaration' && st.declaration) {
      const d = st.declaration;
      if (d.id) idx.set(d.id.name, m); else if (d.declarations) for (const x of d.declarations) idx.set(x.id.name, m);
    } else if (st.type === 'ExportNamedDeclaration' && st.specifiers) for (const sp of st.specifiers) idx.set(sp.exported.name, m);
    // export let a, b;
  }
  return idx;
}
export function fixImports(m, idx = exportIndex()) {
  let s = read(m);
  const noImp = s.replace(/^import \{[^}]*\} from '[^']+';\r?\n?/gm, '');
  const ast = acorn.parse(noImp, { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
  const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
  const free = new Set(sm.globalScope.through.map(r => r.identifier.name));
  const want = new Map();
  for (const n of free) { const t = idx.get(n); if (t && t !== m) (want.get(t) || want.set(t, new Set()).get(t)).add(n); }
  const lines = [...want.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([t, ns]) => `import { ${[...ns].sort().join(', ')} } from '${rel(m, t)}';`);
  let at = s.search(/^import \{/m);
  if (at < 0) at = noImp.match(/^(\/\/[^\n]*\n)*/)[0].length;
  const head = noImp.slice(0, at), rest = noImp.slice(at);
  write(m, head + (lines.length ? lines.join('\n') + '\n' : '') + rest);
}
