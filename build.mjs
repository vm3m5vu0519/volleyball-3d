// 組裝：src/main.js（ES 模組）用 esbuild 打包，塞進 src/shell.html → 單一網頁 dist/volleyball-3d.html（程式庫走 CDN）
// 另外產生根目錄 test.html（測試用，程式庫改讀 node_modules/three）
//
// 打包設定刻意讓輸出等同以前的「串接版」：
//   format:'esm'＋不搖樹 → 一份平的腳本（沒有外層函式），所有頂層名稱照舊是全域（測試、主控台、連線的名稱清單都能用）
//   放在一般 <script>（不是 type=module）→ 執行方式和以前一樣
// 用法：node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const H = path.dirname(fileURLToPath(import.meta.url));
const S = path.join(H, 'src');

const r = await esbuild.build({
  entryPoints: [path.join(S, 'main.js')],
  bundle: true,
  format: 'esm',
  treeShaking: false,
  write: false,
  charset: 'utf8',
  target: 'esnext',
  legalComments: 'none',
  logLevel: 'warning',
});
const js = r.outputFiles[0].text;
if (/^\s*(export|import)\s/m.test(js)) throw new Error('打包結果不應該有 import／export');

const sh = fs.readFileSync(path.join(S, 'shell.html'), 'utf8');
const b = fs.readFileSync(path.join(S, 'Mannequin_F.glb')).toString('base64');
// 用函式當替換值，避免 $ 被當成特殊符號
const out = sh
  .replace('<script>/*GLB*/</script>', () => '<script>/* CC0 模型：Quaternius Universal Animation Library 2 — Mannequin_F（CC0 1.0） */window.GLB_B64="' + b + '";</script>')
  .replace('<script>/*GAME*/</script>', () => '<script>\n' + js + '\n</script>');

fs.mkdirSync(path.join(H, 'dist'), { recursive: true });
fs.writeFileSync(path.join(H, 'dist', 'volleyball-3d.html'), out);
const t = out
  .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'node_modules/three/build/three.min.js')
  .replaceAll('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/', 'node_modules/three/examples/js/');
fs.writeFileSync(path.join(H, 'test.html'), t);
console.log('dist/volleyball-3d.html', out.length);

// ---------- 角色工作室（獨立網頁，docs/studio-design.md）----------
// 跟遊戲分開打包：一般的 iife，不需要保留全域名稱
const rs = await esbuild.build({
  entryPoints: [path.join(S, 'studio', 'main.js')],
  bundle: true,
  format: 'iife',
  write: false,
  charset: 'utf8',
  target: 'es2020',
  legalComments: 'none',
  logLevel: 'warning',
});
const stu = fs.readFileSync(path.join(S, 'studio', 'shell.html'), 'utf8')
  .replace('<script>/*STUDIO*/</script>', () => '<script>\n' + rs.outputFiles[0].text + '\n</script>');
fs.writeFileSync(path.join(H, 'dist', 'studio.html'), stu);
fs.writeFileSync(path.join(H, 'studio.html'), stu
  .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'node_modules/three/build/three.min.js')
  .replaceAll('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/', 'node_modules/three/examples/js/'));
console.log('dist/studio.html', stu.length);
