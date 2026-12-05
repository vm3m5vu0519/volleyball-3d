// 把候選圖拼成一張總表（給人和複查用）：node tools/chara/sheet.mjs <角色 id> <輸出.png> <檔名開頭，例如 full-62> [每列幾張]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test';
const [id, out, pre, cols = '4'] = process.argv.slice(2), dir = path.resolve('art/originals', id);
const fs_ = fs.readdirSync(path.join(dir, 'cand')).filter(f => f.startsWith(pre) && f.endsWith('.png')).sort();
const tmp = path.join(dir, '_sheet_tmp.html');
fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;color:#fff;font:20px sans-serif}div{display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px}img{width:100%;display:block}figure{margin:0;position:relative}figcaption{position:absolute;left:6px;top:4px;background:#000a;padding:2px 8px}</style><div>${fs_.map(f => `<figure><img src="cand/${f}"><figcaption>${f.replace(/\.png$/, '')}</figcaption></figure>`).join('')}</div>`);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 450 * +cols, height: 900 } });
await p.goto('file:///' + tmp.split(path.sep).join('/')); await p.waitForTimeout(800);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); await p.screenshot({ path: out, fullPage: true }); await b.close(); fs.unlinkSync(tmp);
console.log(`總表 ${out}（${fs_.length} 張）`);
