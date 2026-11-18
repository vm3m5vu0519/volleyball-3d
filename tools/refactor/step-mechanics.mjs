// 一次性：把散在模擬層的「屬性 → 數字」算式換成 model/mechanics.js 的函式。
// 每一處都是「原本的子算式」原封不動換成「回傳同一個子算式的函式」，運算順序不變 → 結果逐位元相同。
import { read, write, exportIndex, fixImports } from './relink.mjs';

const R = [
  ['sim/actions/attack.js', '(14+p.st.pow*1.1)', 'spikeSpeedBase(p)', 1],
  ['sim/actions/attack.js', 'q>.85&&p.st.pow>=8', 'q>.85&&heavySpike(p)', 1],
  ['sim/actions/pass.js', '(1.05+p.st.rcv*.025)', 'diveReachMul(p)', 1],
  ['sim/actions/pass.js', 'r=.65+p.st.jmp*.02', 'r=passReachUp(p)', 1],
  ['sim/actions/pass.js', 'const rr=.9+p.st.rcv*.035', 'const rr=passReach(p)', 1],
  ['sim/actions/pass.js', '(1.3-p.st.rcv*.06)', 'passMissMul(p)', 1],
  ['sim/actions/pass.js', '1.15-(v-13)/26+p.st.rcv*.025', '1.15-(v-13)/26+digAbsorb(p)', 1],
  ['sim/actions/pass.js', "(z.k==='air'?p.st.pow:z.k==='over'?p.st.set:p.st.rcv)*.035", 'aiTouchSkill(p,z.k)', 1],
  ['sim/actions/pass.js', "(1-.3*pr(p,'d_float'))+p.st.rcv*.02", "(1-.3*pr(p,'d_float'))+floatResist(p)", 1],
  ['sim/actions/serve.js', '(13+p.st.pow*.7)', 'jumpServeSpeedBase(p)', 1],
  ['sim/actions/serve.js', 'WORLD.ball.power=p.st.pow*.5', 'WORLD.ball.power=servePower(p)', 1],
  ['sim/actions/serve.js', '(12.5+p.st.pow*.3)', 'floatServeSpeedBase(p)', 1],
  ['sim/actions/serve.js', "kind==='jf'?1.35+p.st.pow*.02:1", "kind==='jf'?jumpFloatBase(p):1", 1],
  ['sim/actions/set.js', '(1.3-p.st.set*.05)', 'setErrMul(p)', 2],
  ['sim/ai/brain.js', '(.9-b.st.blk*.05)', 'aiBlockReadErr(b)', 1],
  ['sim/ai/brain.js', '(.75+b.st.blk*.025)', 'aiBlockJumpMul(b)', 1],
  ['sim/ai/brain.js', '(.34-b.st.blk*.022)', 'aiBlockTimingSpread(b)', 1],
  ['sim/ai/brain.js', 'dd<3.6+ch.st.rcv*.06', 'dd<aiDiveRange(ch)', 1],
  ['sim/ai/brain.js', 'Math.min(6.5+ch.st.rcv*.15,', 'Math.min(diveSpeedCap(ch),', 1],
  ['sim/ai/planner.js', 'tool:.25+p.st.pow*.01', 'tool:aiToolShotWeight(p)', 1],
  ['sim/ai/readBlock.js', 'hw=.3+b.st.blk*.022+', 'hw=blockHalfWidth(b)+', 1],
  ['sim/ai/readBlock.js', 'clamp((p.st.pow+p.st.jmp)/20,.3,1.1)', 'clamp(attackIQ(p),.3,1.1)', 1],
  ['sim/duel/attackBlock.js', 'return p.st.pow*.5+', 'return attackPowerBase(p)+', 1],
  ['sim/duel/attackBlock.js', '(.3+b.st.blk*.022)', 'blockHalfWidth(b)', 1],
  ['sim/duel/attackBlock.js', 'reach=.04+r.b.st.blk*.015', 'reach=blockReach(r.b)', 1],
  ['sim/duel/attackBlock.js', 'B=r.b.st.blk*.8+', 'B=blockStrengthBase(r.b)+', 1],
  ['sim/player/dive.js', '(4.2+p.st.rcv*.06)', 'diveRange(p)', 1],
  ['sim/player/dive.js', 'Math.min(6.5+p.st.rcv*.15,', 'Math.min(diveSpeedCap(p),', 1],
  ['sim/player/motion.js', '(5.2+p.st.spd*.34)', 'runSpeedBase(p)', 1],
  ['sim/step.js', 'rnd()<.15+s.st.pow*.04?', 'rnd()<aiJumpServeChance(s)?', 1],
  ['sim/player/factory.js', 'jumpH:.62+st.jmp*.045', 'jumpH:jumpHeight(st)', 1],
];
const files = new Map();
for (const [f, a, b, n] of R) {
  const s = files.get(f) ?? read(f);
  const c = s.split(a).length - 1;
  if (c !== n) throw new Error(`${f}: 「${a}」出現 ${c} 次，預期 ${n} 次`);
  files.set(f, s.split(a).join(b));
}
for (const [f, s] of files) write(f, s);
const idx = exportIndex();
for (const f of files.keys()) fixImports(f, idx);
console.log(`改了 ${R.length} 處、${files.size} 個檔`);
