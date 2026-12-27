// 擊球和大絕覺醒的演出：直接在場上放出來截圖（out/ui/im-*.png），每種拍兩格
//   node build.mjs && node tests/node/impact-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(7000);
const put = 'const h=WORLD.human,b=WORLD.ball,s=h.x<0?1:-1;b.x=h.x+s*2.5;b.y=3;b.z=h.z;b.vx=s*16;b.vy=-7;b.vz=2;';
const two = async n => { await page.screenshot({ path: path.join(OUT, `im-${n}-a.png`) }); await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `im-${n}-b.png`) }); await ev('window.__slow=3'); await page.waitForTimeout(1500); await ev('window.__slow=.04'); };
// 用哪一招：從資料挑第一招「下一次扣球」、沒有條件的主動
const SK = await ev('(TSK.find(s=>s.a===1&&!s.c&&!s.if&&Object.keys(s.ev||{}).join()==="spk")||{}).id'); ok(!!SK, '測試用的主動技能：' + SK + '「' + await ev(`TS["${SK}"].name`) + '」');
// 特效的時間放慢到 4%（只在這個測試裡），才拍得到剛打到那一瞬間
await ev('(()=>{const f=HOOKS.fx2Frame;window.__slow=.04;HOOKS.fx2Frame=dt=>f(dt*window.__slow);})()');
ok(await ev('typeof FX2.spikeFx==="function"'), '新的擊球演出有掛上');
const n0 = await ev('FX2.live.length'); await ev(`(()=>{${put}spikeFx(h,.6);})()`); ok(await ev('FX2.live.length') - n0 > 5, '一般扣球：放出一批面片'); await two('1-spike');
// 輕吊、一般扣、重扣：圈的大小、刀光長度、片數、震動要一級比一級大
{ const T = JSON.parse(await ev(`(()=>{const m=t=>{const L=spikeSpec(0,'#fff',t),g=x=>Math.max(0,...L.filter(o=>o.tex===x).map(o=>o.s1));PRES.shake=0;hitPower(WORLD.human,t);const r=[g('ring'),g('slash'),L.length,PRES.shake,PRES.hitPow].map(v=>+v.toFixed(2));PRES.shake=0;return r;};return JSON.stringify([0,1,2].map(m));})()`));
  ok(T[0].every((v, i) => v < T[1][i] && T[1][i] < T[2][i]), '力道三級 [圈、刀光、片數、震動、鏡頭]：輕吊 ' + T[0] + '｜一般 ' + T[1] + '｜重扣 ' + T[2]);
  await ev(`(()=>{${put}tipFx(h);})()`); await two('0-tip'); await ev(`(()=>{${put}touchFx(h,'set',.6,'over',false);})()`); await two('6-set'); await ev(`(()=>{${put}touchFx(h,'pass',.6,'bump',false);})()`); await two('6-pass'); }
await ev(`(()=>{${put}spikeFx(h,.95);})()`); await two('2-perfect');
await ev(`(()=>{${put}awakeFx(h,TS["${SK}"]);})()`); await two('3-awake');
await ev(`(()=>{${put}awakeUse(h,TS["${SK}"]);})()`); await two('4-awake-use');
// 真的走一次流程：覺醒後發動 → 身上有演出；用掉那一刻有演出
await ev(`(()=>{${put}touchFx(h,'pass',.95,'dig',true);})()`); await two('6-recv');
await ev(`(()=>{${put}b.x=0;blockFx2(0,2.6,h.z,'stuff');})()`); await two('7-stuff');
await ev(`(()=>{const h=WORLD.human;landFx2(-h.x*.6,h.z,22,true);fxSpawn({tex:'ring',flat:true,col:'#ffe7a0',x:-h.x*.6,y:.03,z:h.z,s0:.3,s1:4,life:.5,a:.9});})()`); await two('8-land');
ok(await ev('["touchFx","blockFx","landFx"].every(k=>typeof FX2[k]==="function")'), '接球、攔網、落地的新演出有掛上');
await ev('window.__slow=1'); console.log('  畫質設定：' + await ev('S.gfx')); await ev('S.gfx=Math.max(1,S.gfx)');
const F = JSON.parse(await ev('(()=>{const h=WORLD.human,id="' + SK + '";h.eq=id;h.tree={[id]:1};h.skS={};h.skOn=null;h.sk=200;featSet(h,[["dig",1,"iron"],["kill",1,"edge"],["pass",1,"awake"]]);featNote(h,"pass");const a=FX2.live.length;skActivate(h,0);return JSON.stringify({aw:featHas(h,"awake"),a});})()'));
await page.waitForTimeout(120); let n1 = 0; for (let i = 0; i < 12 && n1 <= F.a + 15; i++) { await page.waitForTimeout(80); n1 = Math.max(n1, await ev('FX2.live.length')); } const _n1 = await ev('FX2.live.length'); ok(F.aw && n1 > F.a + 15, `覺醒後發動大絕：腳下有演出（面片 ${F.a} → ${n1}）`); await page.screenshot({ path: path.join(OUT, 'im-5-flow.png') });
const n2 = await ev(`(()=>{const a=FX2.live.length;skTake(WORLD.human,["${SK}"]);return FX2.live.length-a;})()`); ok(n2 > 30, `升級版用掉那一刻：多一層演出（${n2} 片）`);
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close && S.close(); process.exit(bad || errs.length ? 1 : 0);
