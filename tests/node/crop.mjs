// 把長條圖的幾格裁出來放大（用法：node tests/node/crop.mjs 輸出.jpg 格,格,... 圖1 圖2 ...）
import fs from 'node:fs';import { chromium } from '@playwright/test';
const [out,cells,...imgs]=process.argv.slice(2),C=cells.split(',').map(Number),Z=440;
const b=await chromium.launch(),p=await b.newPage({viewport:{width:C.length*Z,height:imgs.length*Z}});
const html='<body style="margin:0;background:#000">'+imgs.map(f=>'<div style="display:flex">'+C.map(i=>`<div style="width:${Z}px;height:${Z}px;overflow:hidden"><img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}" style="transform-origin:0 0;transform:scale(${Z/280}) translate(${-(i%8)*280}px,${-(i/8|0)*280}px)"></div>`).join('')+'</div>').join('');
await p.setContent(html);await p.waitForTimeout(400);await p.screenshot({path:out,type:'jpeg',quality:85});await b.close();
