// 暫時腳本：把長條圖每 8 格裁成一張放大 2 倍的圖
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
const OUT = 'C:/Users/user/AppData/Local/Temp/claude/bb89bc08ab1a5f96/8b95f3b8-532d-41b4-9de9-22875124691a/scratchpad/crops3';
const jobs = process.argv.slice(2); // angle/name
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 2240, height: 1120 } });
for (const j of jobs) {
  const [angle, name] = j.split('/');
  const f = `C:/Users/user/Desktop/volleyball-3d/out/motions-${angle}/${name}.jpg`;
  const data = fs.readFileSync(f).toString('base64');
  await p.setContent(`<body style="margin:0;background:#000"><img id="i" src="data:image/jpeg;base64,${data}"></body>`);
  const dim = await p.evaluate(async () => { const i = document.getElementById('i'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
  const rows = Math.round(dim[1] / 280);
  for (let r = 0; r < rows; r++) {
    // 一列 8 格 → 排成 4x2、放大 2 倍
    let html = '<body style="margin:0;background:#000;width:2240px">';
    for (let c = 0; c < 8; c++) {
      html += `<div style="display:inline-block;width:560px;height:560px;overflow:hidden;vertical-align:top"><img src="data:image/jpeg;base64,${data}" style="width:${dim[0] * 2}px;height:${dim[1] * 2}px;margin-left:${-c * 560}px;margin-top:${-r * 560}px"></div>`;
    }
    html += '</body>';
    await p.setContent(html);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, `${angle}-${name}-r${r + 1}.jpg`), type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 2240, height: 1120 } });
  }
  console.log(j, dim, rows);
}
await b.close();
