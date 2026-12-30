// 把同事編輯器的程式和動作資料原樣搬進遊戲：內容一行都不改，只拿掉 import／export，外面包一層函式。
//   包起來有兩個理由：遊戲打包後頂層名稱全是全域，他的 A、V、W 會跟遊戲的撞名；three.js 由外面傳進去（遊戲用全域 THREE）
//   node tools/chara/three/sync_upstream.mjs <editor/src 資料夾>     他出新版時重跑一次就好，不要手改產生的檔
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), SRC = path.resolve(process.argv[2]), rd = f => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\r\n/g, '\n');
const HEAD = '// 同事 2026-12-29 編輯器的內容，由 tools/chara/three/sync_upstream.mjs 原樣搬來（只包一層函式），不要手改\n';
const line = (f, re) => { const l = rd(f).split('\n').find(x => re.test(x)); if (!l) throw Error(f + ' 找不到 ' + re); return l.replace(/^export /, ''); };
function open(src) { const out = []; let s = src.replace(/^import [^\n]*\n/gm, '').replace(/^export \{([^}]*)\}[^\n]*\n/gm, (_, a) => { out.push(...a.split(',').map(x => x.trim())); return ''; }).replace(/^export (const|let|function|class) ([A-Za-z_$][\w$]*)/gm, (_, k, n) => { out.push(n); return k + ' ' + n; });
  s = s.replace(/^export default /m, () => { out.push('DATA'); return 'const DATA = '; }); if (/^(import|export)\b/m.test(s)) throw Error('還有沒處理的 import／export'); return { s, out: [...new Set(out)] }; }
const bio = open(rd('bio.js')), mo = open(rd('motion.js')), base = ['clamp', 'lerp', 'smooth'].map(n => line('geo.js', new RegExp('^export const ' + n + ' '))).concat(line('rig.js', /^export const HALF /)).join('\n');
const DIR = path.join(ROOT, 'src/view/cast/upstream'); fs.mkdirSync(DIR, { recursive: true }); fs.rmSync(path.join(DIR, 'base.js'), { force: true });
fs.writeFileSync(path.join(ROOT, 'src/data/bio.js'), HEAD + `export const BIO = (() => {\n${bio.s}\nreturn { ${bio.out.join(', ')} };\n})();\n`);
fs.writeFileSync(path.join(DIR, 'motion.js'), HEAD + `export function castLib(THREE, { ${bio.out.join(', ')} }) {\n${base}\n${mo.s}\nreturn { ${mo.out.join(', ')} };\n}\n`);
console.log('搬好了：data/bio.js（' + bio.out + '）、view/cast/upstream/motion.js（' + mo.out + '）');
