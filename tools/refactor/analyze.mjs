// 用 acorn＋eslint-scope 分析串接後的遊戲程式：每個頂層名稱在哪個檔宣告、被哪些檔讀／寫。
// 和 build.mjs 用同樣的檔案順序，所以作用域和實際執行時一模一樣（區域變數同名不會誤判）。
// 用法：node tools/refactor/analyze.mjs [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ORDER = ['g0', 'g1', 'g2', 'g3', 'g4', 'g6', 'g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g15', 'g16', 'g17', 'g13', 'g14', 'g5'];

export function load(files = ORDER, dir = process.env.VB_SRC || path.join(ROOT, 'src')) {
  const parts = []; let off = 0;
  for (const f of files) { const s = fs.readFileSync(path.join(dir, f + '.js'), 'utf8'); parts.push({ f, start: off, end: off + s.length, src: s }); off += s.length; }
  const code = parts.map(p => p.src).join('');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', ranges: true, locations: true });
  const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' });
  const fileAt = pos => parts.find(p => pos >= p.start && pos < p.end).f;
  return { parts, code, ast, sm, fileAt };
}

export function globals(L) {
  const g = L.sm.globalScope; const out = new Map();
  for (const v of g.variables) {
    if (!v.defs.length) continue;
    const d = v.defs[0];
    const info = { name: v.name, file: L.fileAt(d.name.range[0]), kind: d.type === 'FunctionName' ? 'function' : d.parent && d.parent.kind || d.type, refs: [] };
    for (const r of v.references) info.refs.push({ file: L.fileAt(r.identifier.range[0]), w: r.isWrite(), r: r.isRead(), init: !!r.init, range: r.identifier.range });
    out.set(v.name, info);
  }
  // 腳本模式下，指到頂層 function／var 的參照不會被靜態解析，會留在 through：依名稱補回去
  // （能一路穿過所有內層作用域到這裡，表示中間沒有同名的區域變數擋住）
  const implicit = new Set();
  // 有直接 eval 的函式不會做靜態解析，裡面的區域變數參照也會跑到 through：沿作用域往上找，有同名的就是區域變數
  const local = r => { for (let sc = r.from; sc && sc.type !== 'global'; sc = sc.upper) if (sc.set.has(r.identifier.name)) return true; return false; };
  for (const r of g.through) {
    if (local(r)) continue;
    const v = out.get(r.identifier.name);
    if (v) v.refs.push({ file: L.fileAt(r.identifier.range[0]), w: r.isWrite(), r: r.isRead(), init: false, range: r.identifier.range });
    else implicit.add(r.identifier.name);
  }
  return { vars: out, implicit };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const L = load(); const { vars } = globals(L);
  const xw = [...vars.values()].map(v => ({ ...v, xw: [...new Set(v.refs.filter(r => r.w && !r.init && r.file !== v.file).map(r => r.file))] })).filter(v => v.xw.length);
  console.log(`頂層名稱 ${vars.size} 個；被別的檔重新指派的 ${xw.length} 個：`);
  for (const v of xw) console.log(`  ${v.name.padEnd(12)} ${v.kind.padEnd(8)} 宣告於 ${v.file.padEnd(4)} ← ${v.xw.join(',')}`);
  const j = process.argv.indexOf('--json'); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify([...vars.values()].map(v => ({ ...v, refs: v.refs.map(r => ({ f: r.file, w: r.w, r: r.r })) })), null, 1));
}
