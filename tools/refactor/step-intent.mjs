// 一次性：模擬層讀玩家輸入改走 sim/intent.js（INTENT.cur），拿掉 net/host.js 的 withCtx（暫換全域輸入）。
// 讀到的值和以前完全一樣：本機意圖直接看原本的輸入狀態；遠端意圖讀原本 withCtx 塞進全域的同一批欄位。
import { listModules, read, write, exportIndex, fixImports } from './relink.mjs';

const R = [
  // [檔案（null＝sim 底下全部）, 原字串, 新字串, 預期次數]
  [null, 'IO.INP.T(', 'INTENT.cur.T(', 25],
  [null, 'IO.INP.A(', 'INTENT.cur.A(', 2],
  [null, 'IO.INP.spinNow()', 'INTENT.cur.spinNow()', 1],
  [null, 'IO.INP.spinBtn()', 'INTENT.cur.spinBtn()', 1],
  [null, 'IO.inputVec()', 'moveOf(INTENT.cur)', 3],
  ['sim/actions/aim.js', 'IO.cursorG.', 'INTENT.cur.aim.', 4],
  ['sim/player/motor.js', 'want=IO.CAMC.camYaw', 'want=INTENT.cur.yaw', 1],
  ['sim/step.js', 'IO.clearHits()', 'INTENT.local.consume()', 6],
  ['sim/step.js', 'IO.netClearTrig()', 'INTENT.remoteConsume()', 1],
  ['sim/step.js', 'IO.netEach(', 'INTENT.eachRemote(', 2],
  ['sim/step.js', 'WORLD.players.forEach(p=>p.rc?IO.withCtx(p,()=>updatePlayer(p,dt)):updatePlayer(p,dt));',
    'WORLD.players.forEach(p=>{const it=INTENT.remoteOf(p);it?withIntent(p,it,()=>updatePlayer(p,dt)):updatePlayer(p,dt);});', 1],
];
const sim = listModules().filter(m => m.startsWith('sim/'));
const files = new Map(sim.map(m => [m, read(m)]));
for (const [f, a, b, n] of R) {
  const targets = f ? [f] : sim;
  let c = 0; for (const t of targets) c += files.get(t).split(a).length - 1;
  if (c !== n) throw new Error(`「${a}」出現 ${c} 次，預期 ${n} 次`);
  for (const t of targets) files.set(t, files.get(t).split(a).join(b));
}
const changed = [];
for (const [m, s] of files) if (s !== read(m)) { write(m, s); changed.push(m); }
// 有用到 IO.CAMC 以外輸入的地方都應該沒了
for (const [m, s] of files) { const left = s.match(/IO\.(INP|cursorG|inputVec|clearHits|netEach|netClearTrig|withCtx)\b/g); if (left) throw new Error(`${m} 還有 ${left.join(' ')}`); }

// app/wire.js：IO 只留模擬真的用到的名稱；接上 INTENT
const idx = exportIndex();
const used = new Set(); for (const s of files.values()) for (const m of s.matchAll(/\bIO\.(\w+)/g)) used.add(m[1]);
const names = [...used].sort();
for (const n of names) if (!idx.has(n)) throw new Error('找不到 ' + n);
let w = read('app/wire.js');
const start = w.indexOf('// 模擬層的 IO：依來源分組');
const byMod = new Map(); for (const n of names) (byMod.get(idx.get(n)) || byMod.set(idx.get(n), []).get(idx.get(n))).push(n);
w = w.slice(0, start) + [
  '// 模擬層的 IO：依來源分組',
  ...[...byMod.entries()].sort().map(([mod, ns]) => `// ${mod}：${ns.join('、')}`),
  `for(const [k,get] of Object.entries({${names.map(n => `${n}:()=>${n}`).join(',')}}))Object.defineProperty(IO,k,{get,enumerable:true});`,
  '',
  '// 玩家輸入：本機意圖，房主端的遠端意圖（sim/intent.js）',
  'INTENT.local=localIntent;INTENT.cur=localIntent;INTENT.eachRemote=eachRemote;INTENT.remoteOf=remoteIntent;INTENT.remoteConsume=remoteConsume;',
  '',
].join('\n');
write('app/wire.js', w);
for (const m of [...changed, 'app/wire.js']) fixImports(m, idx);
console.log('改了：' + changed.join(' ') + '；IO 剩 ' + names.length + ' 個');
