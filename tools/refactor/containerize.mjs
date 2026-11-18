// 第 1 階段：把「被別的檔重新指派」的頂層名稱搬進狀態容器（物件屬性），之後才能轉成 ES 模組
// （ES 模組裡 import 進來的變數不能被別的模組重新指派）。
//
// 保證行為不變的做法：
//   - let 宣告：在原本的位置改成「容器.名稱 = 初始值」，同一行其他宣告維持原樣 → 初始化順序、時機都一樣
//   - function 宣告：改名成 名稱$fn（仍然提升 hoist），容器屬性在最前面（g0.js）就指向它 → 和原本「全域函式可被換掉」完全等價
//   - 每一個參照都用作用域分析找出來（不是文字取代），區域變數同名的不動；簡寫屬性 {a} 改成 {a:容器.a}
//   - 改寫前檢查：容器名稱在每個改寫位置都沒有被區域變數遮住
// 用法：node tools/refactor/containerize.mjs        （直接改 src/，並產生 src/g0.js）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, globals, ORDER } from './analyze.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'src');

// 名稱 → 容器
export const PLAN = {
  // 模擬（比賽）狀態
  WORLD: ['players', 'human', 'ball', 'state', 'score', 'serveTeam', 'serverIdx', 'served', 'server', 'ME', 'stT', 'time', 'PID', 'SERIAL', 'PC', 'lastLand'],
  // 表現／主迴圈狀態（子彈時間、震動、訊息、粒子、內插…）
  PRES: ['paused', 'slowT', 'hitstop', 'shake', 'msgs', 'flash', 'parts', 'bulletT', 'ballPop', 'fovKick', 'camKick', 'ALPHA', 'bounceSnd', 'GLBSRC'],
  // 鏡頭角度
  CAMC: ['camYaw', 'camPitch', 'camFwd', 'camYawT', 'camPitchT'],
  // 輸入（連線房主會暫時換成遠端玩家的）
  INP: ['A', 'T', 'capture', 'spinNow', 'spinBtn'],
  // 會被別的檔包裝替換的函式
  HOOKS: ['drawHUD', 'fx2Frame', 'hitFx', 'blockFx', 'landFx', 'burst', 'cloud', 'point'],
};
const CONT = {}; for (const [c, ns] of Object.entries(PLAN)) for (const n of ns) CONT[n] = c;

const L = load();
const { vars } = globals(L);

// 父節點表（判斷簡寫屬性、宣告位置）
const parent = new Map();
(function walk(n, p) {
  if (!n || typeof n.type !== 'string') return; parent.set(n, p);
  for (const k in n) { if (k === 'loc' || k === 'range') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, n)); else if (v && typeof v.type === 'string') walk(v, n); }
})(L.ast, null);

// 每個參照所在的作用域：容器名稱不能被遮住
const scopeOf = new Map();
for (const sc of L.sm.scopes) for (const r of sc.references) scopeOf.set(r.identifier, sc);
const shadowed = (id, name) => { for (let sc = scopeOf.get(id); sc && sc.type !== 'global'; sc = sc.upper) if (sc.set.has(name)) return true; return false; };
for (const c of Object.keys(PLAN)) if (vars.has(c)) throw new Error(`容器名稱 ${c} 已經是頂層名稱`);

const edits = []; // {start,end,text}
const problems = [];
const idNode = new Map();
(function collectIds() { for (const [n] of parent) if (n.type === 'Identifier') idNode.set(n.range[0] + ':' + n.range[1], n); })();

for (const [name, c] of Object.entries(CONT)) {
  const v = vars.get(name);
  if (!v) { problems.push(`找不到 ${name}`); continue; }
  const gv = L.sm.globalScope.set.get(name);
  const def = gv.defs[0];
  // 參照
  for (const r of v.refs) {
    if (r.init) continue; // let 的宣告本身另外處理
    const id = idNode.get(r.range[0] + ':' + r.range[1]);
    if (shadowed(id, c)) problems.push(`${name}@${r.file}: 容器 ${c} 被區域變數遮住`);
    const p = parent.get(id);
    if (p && p.type === 'Property' && p.shorthand && p.value === id) edits.push({ start: r.range[0], end: r.range[1], text: `${name}:${c}.${name}` });
    else edits.push({ start: r.range[0], end: r.range[1], text: `${c}.${name}` });
  }
  if (def.type === 'FunctionName') {
    // function 名稱(){…} → function 名稱$fn(){…}；容器在 g0 指向它
    edits.push({ start: def.name.range[0], end: def.name.range[1], text: `${name}$fn` });
  } else if (def.type === 'Variable') {
    const decl = def.parent, d = def.node; // VariableDeclaration, VariableDeclarator
    if (decl.kind !== 'let') problems.push(`${name}: 不是 let（${decl.kind}）`);
    if (parent.get(decl).type !== 'Program') problems.push(`${name}: 不在頂層`);
    (decl.__moved ||= []).push(d);
  } else problems.push(`${name}: 不支援的宣告 ${def.type}`);
}

// let 宣告：依宣告子切開。被搬走的 → 容器.名稱=初始值；沒搬的 → 維持 let
const decls = new Set(); for (const [n] of parent) if (n.type === 'VariableDeclaration' && n.__moved) decls.add(n);
for (const decl of decls) {
  const moved = new Set(decl.__moved);
  const segs = []; let run = [];
  const flush = () => { if (run.length) { segs.push('let ' + run.join(',') + ';'); run = []; } };
  for (const d of decl.declarations) {
    if (moved.has(d)) {
      flush();
      const name = d.id.name, c = CONT[name];
      // 初始值裡的參照也可能被改寫：用已收集的 edits 套在這段文字上
      const init = d.init ? applyEdits(L.code, d.init.range[0], d.init.range[1]) : 'undefined';
      segs.push(`${c}.${name}=${init};`);
    } else run.push(applyEdits(L.code, d.range[0], d.range[1]));
  }
  flush();
  // 原本結尾有沒有分號：用宣告本身的範圍（acorn 的 range 包含分號）
  let text = segs.join('');
  if (!L.code.slice(decl.range[0], decl.range[1]).trimEnd().endsWith(';')) text = text.replace(/;$/, '');
  // 宣告整段換掉之前，先把落在裡面的參照改寫移除（已經處理過了）
  for (let i = edits.length - 1; i >= 0; i--) if (edits[i].start >= decl.range[0] && edits[i].end <= decl.range[1]) edits.splice(i, 1);
  edits.push({ start: decl.range[0], end: decl.range[1], text, whole: true });
}

function applyEdits(code, a, b) {
  const es = edits.filter(e => e.start >= a && e.end <= b && !e.whole).sort((x, y) => y.start - x.start);
  let s = code.slice(a, b);
  for (const e of es) s = s.slice(0, e.start - a) + e.text + s.slice(e.end - a);
  return s;
}

if (problems.length) { console.error('不能自動改寫：\n  ' + problems.join('\n  ')); process.exit(1); }

// 檢查改寫範圍沒有重疊
edits.sort((x, y) => x.start - y.start);
for (let i = 1; i < edits.length; i++) if (edits[i].start < edits[i - 1].end) { console.error('改寫範圍重疊', edits[i - 1], edits[i]); process.exit(1); }

// 套用到各檔
let total = 0;
for (const p of L.parts) {
  const es = edits.filter(e => e.start >= p.start && e.end <= p.end).sort((x, y) => y.start - x.start);
  let s = p.src;
  for (const e of es) s = s.slice(0, e.start - p.start) + e.text + s.slice(e.end - p.start);
  if (es.length) fs.writeFileSync(path.join(SRC, p.f + '.js'), s);
  total += es.length;
  if (es.length) console.log(`${p.f}.js: ${es.length} 處`);
}

// g0.js：容器（最先執行）
const g0 = [
  '',
  '// ---------------- 狀態容器 ----------------',
  '// 原本散在各檔、會被其他檔重新指派的頂層變數都收在這裡（轉成 ES 模組的前置作業）。',
  '//   WORLD：比賽（模擬）狀態　PRES：表現／主迴圈狀態　CAMC：鏡頭角度　INP：輸入　HOOKS：可被包裝替換的函式',
  '// 初始值仍在原本宣告的位置設定，執行順序和以前一樣。',
  ...Object.entries(PLAN).map(([c, ns]) => {
    if (c === 'HOOKS') return `const HOOKS={${ns.map(n => `${n}:${n}$fn`).join(',')}};`;
    return `const ${c}={};`;
  }),
  '// 舊名稱相容（測試腳本、主控台、連線用的 eval 名稱清單）：window.players 等同 WORLD.players',
  `for(const [c,ns] of [${Object.entries(PLAN).map(([c, ns]) => `[${c},${JSON.stringify(ns)}]`).join(',')}])for(const n of ns)Object.defineProperty(window,n,{get:()=>c[n],set:v=>{c[n]=v;},configurable:true});`,
  '',
].join('\n');
fs.writeFileSync(path.join(SRC, 'g0.js'), g0);
console.log(`共 ${total} 處改寫，產生 src/g0.js`);
