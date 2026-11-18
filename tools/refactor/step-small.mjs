// 一次性：剩下幾個小的分層問題（只搬沒有副作用的宣告，執行順序不受影響）
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';
import { SRC, listModules, read, write, exportIndex, fixImports } from './relink.mjs';

// 從模組拿出一個 export 宣告（連同正上方的註解行）
function take(m, name) {
  const s = read(m);
  const ast = acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
  const st = ast.body.find(x => x.type === 'ExportNamedDeclaration' && x.declaration && (x.declaration.id ? x.declaration.id.name === name : x.declaration.declarations.some(d => d.id.name === name)));
  if (!st) throw new Error(`${m} 找不到 ${name}`);
  if (st.declaration.declarations && st.declaration.declarations.length > 1) throw new Error(`${name} 是多重宣告`);
  let a = st.range[0], b = st.range[1];
  // 正上方連續的註解行
  for (;;) { const ls = s.lastIndexOf('\n', a - 2); const line = s.slice(ls + 1, a); if (/^\s*\/\/[^\n]*\r?\n$/.test(line)) a = ls + 1; else break; }
  if (s[b] === '\r') b++; if (s[b] === '\n') b++;
  write(m, s.slice(0, a) + s.slice(b));
  return s.slice(a, b);
}
const put = (m, text, header) => {
  const p = path.join(SRC, m);
  const cur = fs.existsSync(p) ? read(m) : (header ? '// ' + header + '\n\n' : '');
  write(m, cur.replace(/\s*$/, '\n') + text.replace(/\s*$/, '\n'));
};

// （pc 已搬到 data/skilltree.js）
const roster = '把角色檔案（成長的屬性點、技能樹）套用到這場比賽的場上球員；對手的配點強度';
put('sim/modes/roster.js', take('model/growth.js', 'applyGrowth'), roster);
put('sim/modes/roster.js', take('model/loadout.js', 'oppLevel'));
put('sim/modes/roster.js', take('model/loadout.js', 'treeApply'));
put('sim/modes/demo.js', take('app/demo.js', 'demo').replace(/\brebuildRigs\(\)/g, 'IO.rebuildRigs()'), '主選單背景的展示比賽');
fs.rmSync(path.join(SRC, 'app/demo.js'));
put('view/render.js', take('app/loop.js', 'DRS'));
put('core/base64.js', take('app/boot.js', 'b64buf'), 'base64 → ArrayBuffer');

const idx = exportIndex();
for (const m of listModules()) fixImports(m, idx);
console.log('完成');
