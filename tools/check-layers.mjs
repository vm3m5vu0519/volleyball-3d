// 分層檢查（docs/ARCHITECTURE.md §2）：下層不能 import 上層。
//   core < data < model < sim < (input、net、audio、view、ui) < app
// 用法：node tools/check-layers.mjs [--strict]   （--strict：有違規就失敗）
// 目前（第 3 階段剛拆完）還有已知的違規（模擬直接呼叫特效、音效、鏡頭），會在之後的階段消掉；這裡列出來追蹤。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const RANK = { core: 0, data: 1, model: 2, sim: 3, input: 4, net: 4, audio: 4, view: 4, ui: 4, app: 5 };
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(SRC);
const layer = f => path.relative(SRC, f).split(path.sep)[0];
const bad = new Map();
for (const f of files) {
  const L = layer(f); if (!(L in RANK)) continue;
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/^import \{([^}]*)\} from '([^']+)';/gm)) {
    const t = path.resolve(path.dirname(f), m[2]), TL = layer(t);
    if (RANK[TL] > RANK[L]) {
      const k = `${L} → ${TL}`;
      (bad.get(k) || bad.set(k, []).get(k)).push(`${path.relative(SRC, f).replace(/\\/g, '/')} ← ${path.relative(SRC, t).replace(/\\/g, '/')}: ${m[1].trim()}`);
    }
  }
}
// sim／model／data／core 不能用 THREE、document
for (const f of files) {
  const L = layer(f); if (!['core', 'data', 'model', 'sim'].includes(L)) continue;
  // 這幾個模組本來就是瀏覽器 API 的包裝
  if (/core[\\/](dom|storage|idb)\.js$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8');
  for (const [re, what] of [[/\bTHREE\.|\bTH\./, 'THREE'], [/\bdocument\./, 'document'], [/\blocalStorage\b/, 'localStorage']]) if (re.test(s)) { const k = `${L} 用到 ${what}`; (bad.get(k) || bad.set(k, []).get(k)).push(path.relative(SRC, f).replace(/\\/g, '/')); }
}
let n = 0;
for (const [k, list] of [...bad.entries()].sort()) { n += list.length; console.log(`${k}（${list.length}）`); if (process.argv.includes('-v')) for (const x of list) console.log('    ' + x); }
console.log(n ? `共 ${n} 處違反分層（-v 看細節）` : '分層檢查通過');
if (n && process.argv.includes('--strict')) process.exit(1);
