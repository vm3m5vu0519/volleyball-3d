// 第 3 階段：把串接版（src/gN.js，依 build 順序串成一份腳本）拆成 ES 模組，執行順序完全不變。
//
// 單位：每個頂層敘述（多重宣告 const a=…,b=… 會拆成每個名稱一個單位）。
// 每個單位依「版面表」（layout）決定放到哪個模組：
//   - function 宣告、沒有副作用的宣告 → 模組頂層（跟順序無關；function 本來就會提升）
//   - 其他（有副作用的宣告、一般敘述）→ init 片段。依原本的全域順序，連續落在同一模組的單位合成一段，
//     main.js 依原順序呼叫每一段 → 執行順序和串接版一模一樣
//   - 狀態容器的初始值（WORLD.players=[] 這種「容器.屬性=沒有副作用的值」）：若能證明在原本位置之前
//     沒有任何程式（包含遞移呼叫到的函式）會碰到那個屬性，就直接寫進容器的物件字面值
// 打包時 esbuild 用 ESM 格式、不搖樹，輸出是一份平的腳本，頂層名稱和以前一樣是全域。
//
// 用法：node tools/refactor/modularize.mjs <layout.mjs> [輸出資料夾，預設 src]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load, globals } from './analyze.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const layoutPath = path.resolve(process.argv[2]);
const OUT = path.resolve(process.argv[3] || path.join(ROOT, 'src'));
const LM = await import(pathToFileURL(layoutPath).href);
const layout = { ...LM.default, headers: LM.headers || LM.default.headers };

const L = load();
const { vars } = globals(L);
const BUILTIN_OBJ = new Set(['Math', 'Number', 'Object', 'Array', 'String', 'JSON', 'Infinity', 'NaN', 'undefined', 'Boolean', 'Symbol']);
const isFnDecl = n => { const v = vars.get(n); return v && v.kind === 'function'; };
function pure(n) {
  if (!n) return true;
  switch (n.type) {
    case 'Literal': return true;
    case 'TemplateLiteral': return n.expressions.every(pure);
    case 'ArrowFunctionExpression': case 'FunctionExpression': return true;
    case 'ObjectExpression': return n.properties.every(p => p.type === 'Property' && (!p.computed || pure(p.key)) && pure(p.value));
    case 'ArrayExpression': return n.elements.every(e => e && e.type !== 'SpreadElement' && pure(e));
    case 'UnaryExpression': return n.operator !== 'delete' && pure(n.argument);
    case 'BinaryExpression': case 'LogicalExpression': return pure(n.left) && pure(n.right);
    case 'ConditionalExpression': return pure(n.test) && pure(n.consequent) && pure(n.alternate);
    case 'Identifier': return BUILTIN_OBJ.has(n.name) && !vars.has(n.name) || isFnDecl(n.name);
    case 'MemberExpression': return !n.computed && n.object.type === 'Identifier' && BUILTIN_OBJ.has(n.object.name) && !vars.has(n.object.name);
    default: return false;
  }
}
const src = (a, b) => L.code.slice(a, b);
const CONTAINERS = new Set(layout.containers || []);

// ---------- 切成單位 ----------
const units = [];
for (const part of L.parts) {
  const stmts = L.ast.body.filter(st => st.range[0] >= part.start && st.range[1] <= part.end);
  let cursor = part.start;
  for (const st of stmts) {
    const lead = src(cursor, st.range[0]); cursor = st.range[1];
    const base = { file: part.f, lead, start: st.range[0], end: st.range[1] };
    if (st.type === 'FunctionDeclaration') { units.push({ ...base, kind: 'fn', names: [st.id.name], text: src(...st.range) }); continue; }
    if (st.type === 'VariableDeclaration') {
      st.declarations.forEach((d, i) => {
        if (d.id.type !== 'Identifier') throw new Error(`${part.f}: 解構宣告`);
        const isPure = pure(d.init);
        units.push({ ...base, lead: i ? '' : lead, start: d.range[0], end: d.range[1], kind: isPure ? 'decl' : 'let', declKind: st.kind, names: [d.id.name],
          text: isPure ? `${st.kind} ${src(...d.range)};` : (d.init ? `${d.id.name}=${src(...d.init.range)};` : ''), init: d.init });
      });
      continue;
    }
    // 容器.屬性 = 沒有副作用的值
    if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && st.expression.operator === '=' &&
      st.expression.left.type === 'MemberExpression' && !st.expression.left.computed && st.expression.left.object.type === 'Identifier' &&
      CONTAINERS.has(st.expression.left.object.name) && pure(st.expression.right)) {
      units.push({ ...base, kind: 'cinit', names: [], cont: st.expression.left.object.name, prop: st.expression.left.property.name, value: src(...st.expression.right.range), text: src(...st.range) });
      continue;
    }
    units.push({ ...base, kind: 'stmt', names: [], text: src(...st.range) });
  }
  units[units.length - 1].tail = src(cursor, part.end);
}

// 舊檔的分段標題（// ------ 3 物理 ------、/* ==== */ 檔頭）拆開後就不對了：拿掉（只是註解）
const BANNER = /^[ \t]*\/\/[ \t]*(-{6,}|={6,}).*(-{6,}|={6,})[ \t]*\r?\n?/gm;
const FILE_HEAD = /\/\*\s*={10,}[\s\S]*?={10,}\s*\*\/\r?\n?/g;
for (const u of units) { u.lead = u.lead.replace(FILE_HEAD, '').replace(BANNER, ''); if (u.tail) u.tail = u.tail.replace(BANNER, ''); }

// ---------- 決定模組 ----------
const nameMod = new Map();
for (const [mod, names] of Object.entries(layout.modules)) for (const n of names) {
  if (nameMod.has(n)) throw new Error(`${n} 同時在 ${nameMod.get(n)} 和 ${mod}`);
  nameMod.set(n, mod);
}
const problems = [];
let prev = null, prevFile = null;
for (const u of units) {
  if (u.names.length) {
    u.mod = nameMod.get(u.names[0]) || (layout.byFile && layout.byFile(u.file));
    if (!u.mod) problems.push(`沒有指定模組：${u.names[0]}（${u.file}）`);
  } else {
    const o = (layout.anon || []).find(([re]) => re.test(u.text));
    u.mod = o ? o[1] : u.kind === 'cinit' && layout.containerHome ? layout.containerHome[u.cont] : prevFile === u.file ? prev : null;
    if (!u.mod) u.mod = layout.byFile && layout.byFile(u.file);
    if (!u.mod) problems.push(`沒有指定模組：${u.file} 的敘述 ${u.text.slice(0, 60)}`);
  }
  prev = u.mod; prevFile = u.file;
}
for (const n of nameMod.keys()) if (!vars.has(n)) problems.push(`版面表裡的名稱不存在：${n}`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
const declMod = new Map(); for (const u of units) for (const n of u.names) declMod.set(n, u.mod);
// ES 模組不能指派別的模組的變數：找出版面表造成的跨模組寫入
{
  const unitAt = pos => units.find(u => pos >= u.start && pos < u.end) || units.find(u => pos >= u.start - u.lead.length && pos < u.end);
  const bad = new Map();
  for (const v of vars.values()) for (const r of v.refs) {
    if (!r.w || r.init) continue;
    const u = unitAt(r.range[0]); const m = u && u.mod, dm = declMod.get(v.name);
    if (m && dm && m !== dm) { const k = `${v.name}（${dm}）← ${m}`; bad.set(k, (bad.get(k) || 0) + 1); }
  }
  if (bad.size) { console.error('跨模組寫入（要把寫入的程式和變數放在同一個模組，或改用容器）：\n  ' + [...bad.keys()].join('\n  ')); process.exit(1); }
}

// ---------- 容器初始值能不能提前 ----------
// 函式 → 它（遞移）會碰到的文字；只要在「容器宣告」到「原本位置」之間執行的程式可能碰到 容器.屬性，就不提前
const fnText = new Map(); for (const u of units) if (u.kind === 'fn') fnText.set(u.names[0], u.text);
const refsIn = (a, b) => { const s = new Set(); for (const v of vars.values()) for (const r of v.refs) if (r.range[0] >= a && r.range[1] <= b) s.add(v.name); return s; };
const fnRefs = new Map(); for (const u of units) if (u.kind === 'fn') fnRefs.set(u.names[0], refsIn(u.start, u.end));
function reachText(a, b) {
  const seen = new Set(), texts = [src(a, b)], todo = [...refsIn(a, b)];
  while (todo.length) { const n = todo.pop(); if (seen.has(n)) continue; seen.add(n); if (fnText.has(n)) { texts.push(fnText.get(n)); todo.push(...fnRefs.get(n)); } }
  return texts.join('\n');
}
// 精確版：只看「初始化當下真的會執行」的程式碼。
//   - 函式運算式／箭頭函式的內容不算（只是建立），除非是立即呼叫（IIFE），或當成參數傳給一般呼叫（forEach 這類會同步執行）
//   - 傳給 addEventListener／setTimeout／requestAnimationFrame／then 的回呼不算；指定給屬性（x.onclick=…）的也不算
//   - 執行到的頂層函式名稱：遞移進去看它的內容（同樣規則）
// 只要執行到的程式碼裡出現 容器.屬性（或容器[…] 動態存取），就算有風險
const ASYNC_CALLEES = new Set(['addEventListener', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'then', 'catch', 'finally', 'removeEventListener']);
const fnNode = new Map(); for (const st of L.ast.body) if (st.type === 'FunctionDeclaration') fnNode.set(st.id.name, st);
function touches(node, cont, prop) {
  const seenFn = new Set();
  const visit = (n, parent, key) => {
    if (!n || typeof n.type !== 'string') return false;
    if (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionDeclaration') {
      const runs = parent && parent.type === 'CallExpression' && (key === 'callee' ||
        key === 'arguments' && !(parent.callee.type === 'Identifier' && ASYNC_CALLEES.has(parent.callee.name) || parent.callee.type === 'MemberExpression' && !parent.callee.computed && ASYNC_CALLEES.has(parent.callee.property.name)));
      if (!runs && parent) return false;
    }
    if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && n.object.name === cont && (n.computed || n.property.name === prop)) return true;
    if (n.type === 'Identifier' && fnNode.has(n.name) && !seenFn.has(n.name)) { seenFn.add(n.name); if (visit(fnNode.get(n.name).body, null, null)) return true; }
    for (const k in n) {
      if (k === 'loc' || k === 'range' || k === 'type') continue;
      const v = n[k];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string' && visit(c, n, k)) return true; }
      else if (v && typeof v.type === 'string' && visit(v, n, k)) return true;
    }
    return false;
  };
  return visit(node, null, null);
}
const stmtNode = new Map(); for (const st of L.ast.body) stmtNode.set(st.range[0], st);
const nodeOfUnit = u => { const st = L.ast.body.find(s => s.range[0] <= u.start && s.range[1] >= u.end); return st; };
const contDecl = new Map(); for (const u of units) if (u.names.length && CONTAINERS.has(u.names[0])) contDecl.set(u.names[0], u);
const hoisted = new Map(); // 容器 → [[屬性, 值]]
for (let i = 0; i < units.length; i++) {
  const u = units[i]; if (u.kind !== 'cinit') continue;
  const d = contDecl.get(u.cont); if (!d) continue;
  const between = units.filter(x => x.start > d.end && x.end < u.start && (x.kind === 'let' || x.kind === 'stmt' || x.kind === 'cinit' && !x.hoisted));
  const risky = between.some(x => {
    if (x.kind === 'cinit') return x.cont === u.cont && x.prop === u.prop;
    const st = nodeOfUnit(x);
    // 多重宣告拆開的單位：只看自己那個宣告子的初始值
    const n = st.type === 'VariableDeclaration' ? st.declarations.find(d => d.range[0] === x.start) : st;
    return touches(n, u.cont, u.prop);
  });
  if (risky) continue;
  if ((hoisted.get(u.cont) || []).some(([p]) => p === u.prop)) continue;
  u.hoisted = true; (hoisted.has(u.cont) ? hoisted.get(u.cont) : hoisted.set(u.cont, []).get(u.cont)).push([u.prop, u.value]);
}

// ---------- 組模組 ----------
const mods = new Map(); const M = m => mods.get(m) || mods.set(m, { top: [], lets: [], chunks: [], refs: new Set() }).get(m);
const calls = []; // main.js 依序呼叫的 init 片段
let run = null;
const fnName = (m, k) => 'init_' + m.replace(/\.js$/, '').replace(/[^A-Za-z0-9]/g, '_') + (k ? '_' + (k + 1) : '');
for (const u of units) {
  const m = M(u.mod);
  // 提前寫進容器字面值的初始值：它參照的名稱要由容器所在的模組 import
  const refMod = u.hoisted ? M(contDecl.get(u.cont).mod) : m;
  for (const n of refsIn(u.start, u.end)) refMod.refs.add(n);
  if (u.kind === 'fn') { m.top.push(u.lead + 'export ' + u.text + (u.tail || '')); continue; }
  if (u.kind === 'decl') {
    const d = CONTAINERS.has(u.names[0]) && hoisted.has(u.names[0]) && u.init.type === 'ObjectExpression' && u.init.properties.length === 0
      ? `${u.declKind} ${u.names[0]}={${hoisted.get(u.names[0]).map(([p, v]) => `${p}:${v}`).join(',')}};` : u.text;
    m.top.push(u.lead + 'export ' + d + (u.tail || '')); continue;
  }
  if (u.hoisted) { m.top.push(u.lead.trim() ? u.lead.replace(/\s+$/, '\n') : ''); if (u.tail) m.top.push(u.tail); continue; }
  if (u.kind === 'let') m.lets.push(u.names[0]);
  if (!run || run.mod !== u.mod) { run = { mod: u.mod, body: [] }; m.chunks.push(run); calls.push([u.mod, m.chunks.length - 1]); }
  run.body.push(u.lead + u.text + (u.tail || ''));
}
// 宣告的 let 一定要在頂層（不論是否有初始值）
for (const u of units) if (u.kind === 'let' && !M(u.mod).lets.includes(u.names[0])) M(u.mod).lets.push(u.names[0]);

fs.mkdirSync(OUT, { recursive: true });
const written = [];
for (const [mod, m] of mods) {
  const file = path.join(OUT, mod);
  const imps = new Map();
  for (const n of m.refs) { const dm = declMod.get(n); if (dm && dm !== mod) (imps.get(dm) || imps.set(dm, new Set()).get(dm)).add(n); }
  const rel = t => { let r = path.relative(path.dirname(file), path.join(OUT, t)).replace(/\\/g, '/'); return r.startsWith('.') ? r : './' + r; };
  const head = (layout.headers && layout.headers[mod]) ? layout.headers[mod].split('\n').map(l => '// ' + l).join('\n') + '\n' : '';
  const body = [
    head + [...imps.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([t, ns]) => `import { ${[...ns].sort().join(', ')} } from '${rel(t)}';`).join('\n'),
    m.lets.length ? `export let ${m.lets.join(', ')};` : '',
    m.top.join(''),
    ...m.chunks.map((c, k) => `\nexport function ${fnName(mod, k)}(){${c.body.join('')}\n}`),
    '',
  ].filter(Boolean).join('\n') + '\n';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  written.push(mod);
}
const main = [
  '// 進入點：依原本的順序執行各模組的初始化片段（執行順序和以前的串接版一模一樣）',
  ...[...new Set(calls.map(([m]) => m))].map(m => `import { ${calls.filter(c => c[0] === m).map(([mm, k]) => fnName(mm, k)).join(', ')} } from './${m}';`),
  '',
  ...calls.map(([m, k]) => `${fnName(m, k)}();`),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'main.js'), main);
const nh = [...hoisted.values()].reduce((s, a) => s + a.length, 0);
console.log(`模組 ${written.length} 個、init 片段 ${calls.length} 段、提前寫進容器的初始值 ${nh} 個`);
fs.writeFileSync(path.join(OUT, '.modules.json'), JSON.stringify(written.sort(), null, 1));
