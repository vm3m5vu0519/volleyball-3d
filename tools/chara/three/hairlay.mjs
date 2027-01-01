// 頭髮一塊一塊做：用同事 12-29 那包的頭髮工具（hairkit：scalp 貼頭皮的底、comb 一片有厚度有梳痕的髮片、lock 一撮小束；hairpaint：攤平後沿髮流畫髮絲）
//   他的程式只引用、不複製進倉庫（在 out/colleague-1229）。每塊頭髮的形狀寫在角色自己的檔（外觀.json 的 hairdo）
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { makeHull } from './hull.mjs';
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../out/colleague-1229/volleyball-characters/editor/src'), at = f => import(pathToFileURL(path.join(KIT, f)).href);
export const K = .002455;   // 他的圖紙 1 格＝幾公尺
/** 回傳 { parts:[{id,P,N,UV,I,si,sw,file,w,h}], chains:[{name,pts}] }；bone(name) 給骨頭編號，chains 先建好再呼叫 */
export async function hairlay({ def, skull, tmp, addChains }) {
  const geo = await at('geo.js'), kit = await at('hairkit.js'), HU = makeHull(def.HULL); geo.setMats(def.MATS); const list = def.make({ geo, kit, HU, skull, K });
  const chains = []; for (const p of list) for (const c of kit.gather(p.build)) chains.push({ name: c.name, pts: c.pts.map(q => q.map(v => v * K)), thin: c.thin }); const bi = addChains(chains), out = [], jobs = [];
  for (const p of list) { const b = new geo.Builder(bi); p.build(b); const nv = b.p.length / 3, flat = b.flatten(); out.push({ id: p.id, nv, b, flat }); jobs.push({ charts: b.charts, flat: Array.from(flat, v => +v.toFixed(5)), base: b.p.map(v => +v.toFixed(3)), colours: b.c.map(v => +v.toFixed(4)), opt: p.draw }); }
  // 畫髮絲要用瀏覽器的畫布
  const { chromium } = await import('@playwright/test'), br = await chromium.launch(), pg = await br.newPage(), src = fs.readFileSync(path.join(KIT, 'hairpaint.js'), 'utf8').replace(/^import .*$/m, 'const THREE={CanvasTexture:class{constructor(c){this.image=c}}};').replace(/^export /gm, '');
  try { await pg.addScriptTag({ content: src + ';window.paintHair=paintHair;' });
    for (let i = 0; i < out.length; i++) { const j = jobs[i], o = { ...j.opt }, sh = o.shine, r = await pg.evaluate(({ j, o, sh }) => { if (sh) { const [r0, dx, back, keepIn, keepOut, tall] = sh; o.shine = { row: (x, z) => r0 - dx * Math.min(1, Math.abs(x) / 45) ** 2 - (z < -10 ? back : 0), tall: () => tall, wide: [1.6, 5], close: .7, keep: (x) => Math.abs(x) < 30 ? keepIn : keepOut }; } const q = paintHair({ charts: j.charts, flat: Float32Array.from(j.flat), base: Float32Array.from(j.base) }, Float32Array.from(j.colours), o); return { url: q.map.image.toDataURL('image/png'), w: q.w, h: q.h, rect: q.rect, cw: q.map.image.width, ch: q.map.image.height }; }, { j, o, sh });
      const { b, flat, nv, id } = out[i], UV = new Float32Array(nv * 2); b.charts.forEach((c, k) => { const [x, y, w, h] = r.rect[k]; for (let v = c.start; v < c.end; v++) { UV[v * 2] = (x + flat[v * 2] * w) / r.w; UV[v * 2 + 1] = (y + flat[v * 2 + 1] * h) / r.h; } });
      const file = path.join(tmp, id + '.png'); fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); out[i] = { id, nv, P: Float32Array.from(b.p, v => v * K), N: Float32Array.from(b.n), UV, I: Uint32Array.from(b.ix), si: Uint16Array.from(b.si), sw: Float32Array.from(b.sw), file, w: r.cw, h: r.ch }; } } finally { await br.close(); }
  return { parts: out, chains, HU };
}
