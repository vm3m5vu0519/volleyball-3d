// 技能卡插圖預覽：不用建置，直接把 28 張卡面排在一頁截圖 → out/skill-cards/art.png
// 用法：node tests/node/art-preview.mjs
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { TSK } from '../../src/data/skilltree.js';
import { cardArt, cardNo } from '../../src/ui/skillArt.js';
fs.mkdirSync('out/skill-cards', { recursive: true });
const html = `<body style="margin:0;background:#15131f;font-family:sans-serif"><div style="display:grid;grid-template-columns:repeat(7,150px);gap:10px;padding:12px">${
  TSK.map(s => `<div style="color:#fff3cf;text-align:center;font-size:14px"><div style="width:150px;height:195px">${cardArt(s, 'v')}</div>${cardNo(s.id)}　${s.name}</div>`).join('')}</div></body>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1150, height: 900 } });
await p.setContent(html); await p.screenshot({ path: 'out/skill-cards/art.png', fullPage: true }); await b.close();
console.log('out/skill-cards/art.png');
