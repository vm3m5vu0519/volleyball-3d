// 一次性：模擬層（sim/）不再 import 上層（audio、view、ui、input、net）。
// 改成透過 sim/ports.js 的 IO 物件呼叫；app/wire.js 在模組載入時把 IO 接到真正的實作（getter，永遠拿到當下的值）。
// 呼叫仍然是同步、直接的，順序和參數完全一樣 → 行為不變。
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
import { listModules, read, write, imports, rewriteImports, rel } from './relink.mjs';

const UPPER = /^(audio|view|ui|input|net|app)\//;
const wire = new Map(); // 名稱 → 宣告的模組
for (const m of listModules().filter(m => m.startsWith('sim/'))) {
  const s = read(m);
  const ims = imports(m, s);
  const ext = new Map(); for (const im of ims) if (UPPER.test(im.target)) for (const n of im.names) ext.set(n, im.target);
  if (!ext.size) continue;
  const ast = acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
  const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
  const modScope = sm.scopes.find(x => x.type === 'module');
  const parent = new Map();
  (function walk(n, p) { if (!n || typeof n.type !== 'string') return; parent.set(n, p); for (const k in n) { if (k === 'range') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, n)); else if (v && typeof v.type === 'string') walk(v, n); } })(ast, null);
  const edits = [];
  for (const v of modScope.variables) {
    if (!ext.has(v.name) || v.defs[0].type !== 'ImportBinding') continue;
    wire.set(v.name, ext.get(v.name));
    for (const r of v.references) {
      const id = r.identifier;
      for (let sc = r.from; sc && sc !== modScope; sc = sc.upper) if (sc.set.has('IO')) throw new Error(`${m}: IO 被區域變數遮住`);
      if (r.isWrite()) throw new Error(`${m}: 寫入 import 的 ${v.name}`);
      const p = parent.get(id);
      edits.push({ a: id.range[0], b: id.range[1], t: p && p.type === 'Property' && p.shorthand && p.value === id ? `${v.name}:IO.${v.name}` : `IO.${v.name}` });
    }
  }
  let out = s; for (const e of edits.sort((x, y) => y.a - x.a)) out = out.slice(0, e.a) + e.t + out.slice(e.b);
  out = rewriteImports(m, out, (n, t) => UPPER.test(t) ? m /* 丟掉 */ : t, [['sim/ports.js', 'IO']]);
  write(m, out);
  console.log(`${m}: ${edits.length} 處改成 IO.*（${[...ext.keys()].join(' ')}）`);
}

write('sim/ports.js', [
  '// 模擬層對外的接口：模擬需要的音效、畫面、介面、輸入、連線功能都從 IO 取用，不直接 import 上層模組。',
  '// 由 app/wire.js 在模組載入時接上（getter：永遠拿到當下的值）。無畫面執行（Node 測試、伺服器）時可以換成假的實作。',
  '',
  'export const IO={};',
  '',
].join('\n'));

const names = [...wire.keys()].sort();
let w = read('app/wire.js');
const byMod = new Map(); for (const n of names) (byMod.get(wire.get(n)) || byMod.set(wire.get(n), []).get(wire.get(n))).push(n);
w = rewriteImports('app/wire.js', w, (n, t) => t, [['sim/ports.js', 'IO'], ...names.map(n => [wire.get(n), n])]);
w += [
  '',
  '// 模擬層的 IO：依來源分組',
  ...[...byMod.entries()].sort().map(([mod, ns]) => `// ${mod}：${ns.join('、')}`),
  `for(const [k,get] of Object.entries({${names.map(n => `${n}:()=>${n}`).join(',')}}))Object.defineProperty(IO,k,{get,enumerable:true});`,
  '',
].join('\n');
write('app/wire.js', w);
console.log(`IO 共 ${names.length} 個名稱`);
