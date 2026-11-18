// 玩法統計：跑情境，印出攔網結果（BSTAT）、一傳評分分布、比分。用來看調數值的效果（不是行為比對）。
// SP：扣球次數、扣球當下對方 0／1／2 人起跳攔網的次數
// 用法：node tests/node/probe.mjs [情境…] [--steps N] [--root <資料夾>]   （--root：先從這個資料夾找 test.html，例如放舊版來對照）
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { runScenario } from './trace.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; };
const extraRoot = opt('--root'), steps = +opt('--steps') || undefined, names = argv.length ? argv : ['ai_match'];
const srv = await serve([...(extraRoot ? [extraRoot] : []), ROOT]);
const url = `http://127.0.0.1:${srv.port}/test.html`;
const browser = await chromium.launch();
const before = `(()=>{window.__PG={};const o=doPass;doPass=function(){const r=o.apply(this,arguments);const g=WORLD.ball.passG;__PG[g]=(__PG[g]||0)+1;return r;};window.__SP={n:0,b0:0,b1:0,b2:0,rally:[]};const os=doSpike;doSpike=function(p){const nb=team(1-p.team).filter(b=>Math.abs(b.x)<1.4&&(b.y>.02||b.jumpAt>WORLD.time)).length;__SP.n++;__SP['b'+Math.min(2,nb)]++;return os.apply(this,arguments);};})()`;
const after = `JSON.stringify({BSTAT,PG:window.__PG,SP:window.__SP,score:WORLD.score,n:WORLD.players.length,rot:WORLD.rot,pos:WORLD.players.map(p=>p.pos).join(''),msgs:PRES.msgs.map(m=>m.text)})`;
for (const n of names) { const r = await runScenario(browser, url, n, { before, after, steps }); console.log(n, r.fatal || '', r.extra, [...new Set(r.errs)].join(' | ')); }
await browser.close(); await srv.close();
