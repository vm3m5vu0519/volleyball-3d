// 技能卡插圖預覽：不用建置，每位角色一排標題＋自己的 49 張卡面，排在一頁截圖 → out/skill-cards/art.png
// 用法：node tests/node/art-preview.mjs [角色，例如 oh1；不寫＝12 位全部]
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { SKC } from '../../src/data/skilltree.js';
import { findChar } from '../../src/model/profile.js';
import { cardArt } from '../../src/ui/skillArt.js';
fs.mkdirSync('out/skill-cards', { recursive: true });
const L = process.argv[2] ? [process.argv[2]] : Object.keys(SKC), W = L.length > 1 ? 96 : 150;
// 卡面的樣式直接從遊戲的 shell.html 拿（.tcN 開頭的那幾行）
const css = fs.readFileSync('src/shell.html', 'utf8').split(/\r?\n/).filter(l => /^\.tcN[ {bkes.]/.test(l) && !/^\.tcNew/.test(l)).join('\n');
const html = `<style>:root{--pix:sans-serif}${css}</style><body style="margin:0;background:#15131f;font-family:sans-serif;color:#fff3cf">${L.map(ch => `<h2 style="margin:12px 12px 0">${findChar(ch).name}（${ch}）</h2><div style="display:grid;grid-template-columns:repeat(${L.length > 1 ? 10 : 7},${W}px);gap:10px;padding:12px">${
  SKC[ch].map(s => `<div style="text-align:center;font-size:${W / 11}px"><div style="width:${W}px;height:${W * 1.3}px;position:relative;overflow:hidden">${cardArt(s, 'v')}</div>${s.no}　${s.name}</div>`).join('')}</div>`).join('')}</body>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1150, height: 900 } });
await p.setContent(html); await p.screenshot({ path: 'out/skill-cards/art.png', fullPage: true }); await b.close();
console.log('out/skill-cards/art.png');
