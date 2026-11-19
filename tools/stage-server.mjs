// 組出可以直接架站的資料夾 out/play（給 deploy/部署伺服器.bat 用，也可以單獨跑）
//   npm run build && node tools/stage-server.mjs      → out/play/ 裡面 node server.js 8787 就能開
// 內容：遊戲網頁（three.js 改讀本機 lib/，不靠 CDN）、角色工作室、多人連線伺服器、角色模型、動作擷取模型、動作資料
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const H = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const O = path.join(H, 'out', 'play');
const need = f => { if (!fs.existsSync(path.join(H, f))) throw new Error(`找不到 ${f}：請先執行 npm install 和 npm run build`); return path.join(H, f); };

const CDN3 = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', CDNX = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
const local = s => s.replaceAll(CDN3, 'lib/three/three.min.js').replaceAll(CDNX, 'lib/three/examples/js/');

// 只清空裡面的東西、不刪資料夾本身：伺服器開著時（工作目錄在 out/play）Windows 不讓刪資料夾
fs.mkdirSync(O, { recursive: true });
for (const f of fs.readdirSync(O)) fs.rmSync(path.join(O, f), { recursive: true, force: true });
fs.writeFileSync(path.join(O, 'index.html'), local(fs.readFileSync(need('dist/volleyball-3d.html'), 'utf8')));
if (fs.existsSync(path.join(H, 'dist/studio.html'))) fs.writeFileSync(path.join(O, 'studio.html'), local(fs.readFileSync(path.join(H, 'dist/studio.html'), 'utf8')));
fs.copyFileSync(need('net/server.js'), path.join(O, 'server.js'));
for (const d of ['skins', 'pose', 'data']) if (fs.existsSync(path.join(H, d))) fs.cpSync(path.join(H, d), path.join(O, d), { recursive: true });

// three.js r128：網頁用到的檔案都從 CDN 網址換成本機
const T = need('node_modules/three'), L = path.join(O, 'lib', 'three');
fs.mkdirSync(L, { recursive: true });
fs.copyFileSync(path.join(T, 'build', 'three.min.js'), path.join(L, 'three.min.js'));
fs.copyFileSync(path.join(T, 'LICENSE'), path.join(L, 'LICENSE'));
const used = new Set();
for (const f of ['index.html', 'studio.html']) { const p = path.join(O, f); if (fs.existsSync(p)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/lib\/three\/examples\/js\/([\w/]+\.js)/g)) used.add(m[1]); }
for (const f of used) { fs.mkdirSync(path.join(L, 'examples', 'js', path.dirname(f)), { recursive: true }); fs.copyFileSync(path.join(T, 'examples', 'js', f), path.join(L, 'examples', 'js', f)); }

// 還留著外部網址的程式庫（字型除外）就警告
const left = [...new Set([...fs.readFileSync(path.join(O, 'index.html'), 'utf8').matchAll(/<script[^>]+src="(https?:[^"]+)"/g)].map(m => m[1]))];
if (left.length) console.warn('注意：還有外部程式庫', left);
console.log(`out/play 完成（three.js 本機 ${used.size + 1} 個檔）`);
