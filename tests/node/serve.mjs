// 簡易靜態伺服器（測試用）。roots 依序找檔案，第一個找到的就送出。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.png': 'image/png', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.data': 'application/octet-stream', '.tflite': 'application/octet-stream', '.binarypb': 'application/octet-stream' };

export function serve(roots, port = 0) {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let u = decodeURIComponent((req.url || '/').split('?')[0]);
      if (u === '/') u = '/test.html';
      for (const r of roots) {
        const f = path.normalize(path.join(r, u));
        if (!f.startsWith(path.normalize(r))) continue;
        if (fs.existsSync(f) && fs.statSync(f).isFile()) {
          rsp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
          fs.createReadStream(f).pipe(rsp);
          return;
        }
      }
      rsp.writeHead(404); rsp.end();
    });
    srv.listen(port, '127.0.0.1', () => res({ srv, port: srv.address().port, close: () => new Promise(r => srv.close(r)) }));
  });
}

// 直接執行：node tests/node/serve.mjs [port]  → 提供專案根目錄（給舊的 Python 測試用 8765）
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const { port } = await serve([root], +(process.argv[2] || 8765));
  console.log('http://localhost:' + port + '/test.html');
}
