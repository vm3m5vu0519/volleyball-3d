// 組裝：把 src/ 裡的程式片段串成單一網頁 dist/volleyball-3d.html（線上版，程式庫走 CDN）
// 另外產生根目錄 test.html（測試用，程式庫改讀 node_modules/three）
// 用法：node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const H = path.dirname(fileURLToPath(import.meta.url));
const S = path.join(H, 'src');
const ORDER = ['g0', 'g1', 'g2', 'g3', 'g4', 'g6', 'g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g15', 'g16', 'g17', 'g13', 'g14', 'g5'];

const read = f => fs.readFileSync(path.join(S, f), 'utf8');
const sh = read('shell.html');
const js = ORDER.map(f => read(f + '.js')).join('');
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
