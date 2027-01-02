// 先把肩膀的反推和修正形狀算好存檔（out/weld-cache），匯出時直接用：瀏覽器裡算要 9 分鐘。身體的原始檔沒改就什麼都不做
//   node tools/chara/three/weld_pre.mjs [來源資料夾，預設 art/three/haru-ref]
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), BASE = path.join(ROOT, 'art', 'three', 'haru')
// 跟身體形狀有關的原始檔，任何一個改了就要重算。body.js 只看腰帶以前（軀幹、手臂、領子）：腰帶、短褲、護膝、鞋子不影響肩膀
const KEYF = ['weld.js', 'poses.js', 'body.js', 'rig.js', 'geo.js', 'hand.js', 'look.js']
export const weldFile = src => path.join(ROOT, 'out', 'weld-cache', createHash('sha1').update(KEYF.map(f => [src, BASE].map(d => path.join(d, 'src', f)).find(fs.existsSync)).filter(Boolean).map(f => { const t = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); return path.basename(f) === 'body.js' ? t.split('  // belt with orange loops')[0] : t }).join('\0')).digest('hex').slice(0, 16) + '.json')
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'art', 'three', 'haru-ref')), F = weldFile(SRC), t = Date.now()
  if (!fs.existsSync(F)) {
    const D = path.join(ROOT, 'out', 'weld-cache', 'src' + process.pid); fs.mkdirSync(D, { recursive: true })
    for (const d of [BASE, SRC]) for (const f of fs.readdirSync(path.join(d, 'src'))) fs.copyFileSync(path.join(d, 'src', f), path.join(D, f))
    fs.writeFileSync(path.join(D, 'package.json'), '{"type":"module"}')
    // 身體和領子兩片各用一個程序同時算；領子要等身體算好的係數（CO 檔）。只要計算的副作用，不要真的建網格
    const CO = path.join(D, 'co.json'), code = fn => `import fs from 'node:fs'; const B = await import('./body.js'); let done = 0;
      ${fn === 'under' ? "globalThis.__gotCo = c => { fs.writeFileSync('co.tmp', JSON.stringify(c)); fs.renameSync('co.tmp', 'co.json'); };" : "globalThis.__waitCo = () => { const a = new Int32Array(new SharedArrayBuffer(4)); for (let k = 0; k < 3000; k++) { if (fs.existsSync('co.json')) return JSON.parse(fs.readFileSync('co.json', 'utf8')); Atomics.wait(a, 0, 0, 200); } throw Error('等不到身體的係數'); };"}
      const no = new Proxy(() => 0, { get: (o, k) => k === 'n' || k === 'ix' ? [] : () => 0 }); let err; try { B.${fn}(no) } catch (e) { err = e } const o = B.solvedOut(); if (Object.keys(o.fit).length !== 1) throw err || Error('沒算到'); fs.writeFileSync('${fn}.json', JSON.stringify(o));`
    await Promise.all(['under', 'outfit'].map(fn => new Promise((ok, no) => { fs.writeFileSync(path.join(D, fn + '_run.js'), code(fn)); spawn(process.execPath, [fn + '_run.js'], { cwd: D, stdio: 'inherit' }).on('exit', c => c ? no(Error(fn + ' 失敗')) : ok()) })))
    const [a, b] = ['under', 'outfit'].map(f => JSON.parse(fs.readFileSync(path.join(D, f + '.json'), 'utf8'))), n = a.tab.length - 1, kb = Object.keys(b.fix)[0]
    b.fix[kb] = b.fix[kb].map(v => v ? v + n : 0); const o = { tab: [...a.tab, ...b.tab.slice(1)], nor: [...a.nor, ...b.nor.slice(1)], at: a.at, co: a.co, fit: { ...a.fit, ...b.fit }, fix: { ...a.fix, ...b.fix } }
    fs.rmSync(D, { recursive: true, force: true }); fs.writeFileSync(F, JSON.stringify(o)); console.log('肩膀算好', Math.round((Date.now() - t) / 1000) + ' 秒')
  } else console.log('肩膀沒改，用存檔')
}
