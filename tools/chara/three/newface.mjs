// 把 2026-12-28 的新臉（手寫剖面的 face-form.js、平的眼睛面、獨立的虹膜平面、小一號的耳朵）套到另一位角色的 src/face.js
// 用法：node tools/chara/three/newface.mjs <art/three/角色>（已經套過就不動）
import fs from 'node:fs'; import path from 'node:path';
const D = path.join(process.argv[2], 'src'), F = path.join(D, 'face.js'), FORM = 'art/three/mio2/src/face-form.js';
let s = fs.readFileSync(F, 'utf8').replace(/\r/g, ''); if (s.includes("from './face-form.js'")) { console.log('已經是新臉'); process.exit(0) }
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw Error(`找到 ${n} 處：${a.slice(0, 80)}`); s = s.replace(a, () => b) };
const M = fs.readFileSync('art/three/mio2/src/face.js', 'utf8').replace(/\r/g, ''), line = re => { const l = M.split('\n').filter(x => re.test(x)); if (l.length !== 1) throw Error('樣本找不到 ' + re); return l[0] };
rep("import { ART } from './art-tex.js'\n", "import { ART } from './art-tex.js'\nimport { form, formMix } from './face-form.js'\n");
rep('calm = (x, r) => r < 412 || r > 540 ? calm1', 'calmOld = (x, r) => r < 412 || r > 540 ? calm1');
rep('const CK = clamp(', line(/^const calm = \(x, r\)/) + '\nconst CK = clamp(');
rep('const eyeAt = (lx, ly, out) => surf(EX + (lx * TC + ly * TS) * EZX, EY + (ly * TC - lx * TS) * EZY, out)', [line(/^const WING = /), line(/^\/\/ 虹膜自己一個平面/), line(/^const irisAt = /)].join('\n'));
{ const m = s.match(/-\.45 - \.8 \* smooth\(.*?- 1\.15 \* \(1 - Math\.min\(1, t\) \*\* 2\)/) || s.match(/-[.\d]+(?: - [^;]*?)? - 1\.15 \* \(1 - Math\.min\(1, t\) \*\* 2\)/); if (!m) throw Error('找不到眼白'); rep(m[0], '-.3 - 3.5 * (1 - Math.min(1, t) ** 6)') }
rep('return eyeAt(x, y, -.05 - 1.15 * (1 - k * k) + .12 * (1 - t) - 1.1 * smooth(4, 34, over))', 'return irisAt(x, y, 1.75 + .5 * (1 - t * t) + 1.0 * smooth(4, 34, over))');
rep('(1 - smooth(40, 60, Math.abs(x))) * smooth(422, 434, r)', '(1 - smooth(60, 80, Math.abs(x))) * smooth(340, 352, r)');
rep('return [x - (LK.lobeIn || 0)', 'const ES = LK.ear ?? .8; return [31 + (x - 31) * ES - (LK.lobeIn || 0)');
rep('Y(120.5) + y, -8.5 + z] } })', 'Y(120.5) + y * ES, -10.5 + z * ES] } })');
rep('back = LK.headThin ?? 1.6', 'back = LK.headThin ?? .5'); rep('u > .27 && u < .73 ? -1', 'u > .285 && u < .715 ? -1');
{ const m = M.match(/put\(`lid\$\{i\}\$\{q\}`.*?\*\/\)/)[0]; rep('put(`lid${i}${q}`, 0, -(y - y0) * EZY * S, .5 * shut)', m) }
fs.writeFileSync(F, s); fs.copyFileSync(FORM, path.join(D, 'face-form.js')); console.log('套好', D);
