// 資料表檢查：新角色、新學校、新特質、新技能條件、新特效、新模式有沒有漏掉哪一張表。npm run build 會先跑，有漏就不建置
//   用法：node tools/check-data.mjs   （要加什麼、改哪些檔：docs/ARCHITECTURE.md「要加新的 X，改哪裡」）
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.removeAllListeners('warning');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src');
const get = f => import(pathToFileURL(path.join(SRC, f)));
const bad = new Map(), err = (g, m) => (bad.get(g) || bad.set(g, []).get(g)).push(m), need = (ok, g, m) => { if (!ok) err(g, m); return !!ok; };
const src = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'studio') walk(p); } else if (e.name.endsWith('.js')) src.push([path.relative(SRC, p).replaceAll('\\', '/'), fs.readFileSync(p, 'utf8').replace(/^\s*\/\/.*$/gm, '')]); } })(SRC);

const { ROLES } = await get('data/roles.js'), { CHAR_LIST } = await get('data/chars/index.js'), { STAT } = await get('data/characters.js');
const { PSTYLE } = await get('data/playstyles.js'), { FEAT_CARD } = await get('data/feats.js'), { SKSETS } = await get('data/skills/index.js');
const { COND, MOD, WHEN, WHO, RST } = await get('data/skills/vocab.js'), { TRAITS, ROLE_TRAITS } = await get('data/traits.js'), { SPEC } = await get('data/spec.js');
const { BUILTIN, TEMP_SKINS } = await get('data/skins.js'), { VOICE_KEY } = await get('data/storyVoice.js'), { STORY, STORY_JOIN, STORY_BEFORE, storyCheck } = await get('data/story.js');
const { CAR_MATES, CAR_MATCH_Y, CAR_RIVALS, CAR_STAT, CAR_YEARS } = await get('data/career.js'), { TIERS, SCHOOLS, SCOUT } = await get('data/tournament.js'), { ACE_ART, aceArtOf } = await get('data/aceArt.js');
const { ENT_LINE, ENT_NOTE } = await get('data/entrances.js'), { FXS, FXSM, FX_PARTS } = await get('data/fxstyles.js'), { MODE_RULE } = await get('data/modes.js');
const SKIN = new Set([...BUILTIN, ...TEMP_SKINS].map(s => s.id)), PK = Object.keys(STAT);

// ---- 角色：每一位在各張表都要有 ----
const ids = CHAR_LIST.map(c => c.id), chs = CHAR_LIST.map(c => c.ch), PRE = { oh: 'oh', mb: 'mb', op: 'op', set: 's' }, hasArt = fs.existsSync(path.join(ROOT, 'skins/_temp/art'));
need(new Set(ids).size === ids.length, '角色', '立繪代號重複'); need(new Set(chs).size === chs.length, '角色', '場上代號重複');
const join = Object.values(STORY_JOIN).flat();
for (const c of CHAR_LIST) {
  const g = `角色 ${c.id}（${c.name}）`, F = `data/chars/${c.id}.js`;
  if (!need(ROLES.includes(c.role), g, `${F} 的 role「${c.role}」不是四個位置之一`)) continue;
  need(new RegExp(`^${PRE[c.role]}\\d+$`).test(c.ch), g, `${F} 的 ch「${c.ch}」要是「${PRE[c.role]}＋數字」`);
  for (const k of ['name', 'en', 'no', 'color', 'type', 'note', 'hair', 'style', 'waitHair', 'quote', 'mini']) need(c[k] !== undefined && c[k] !== '', g, `${F} 少了 ${k}`);
  need(c.st && PK.every(k => c.st[k] >= 1 && c.st[k] <= 10), g, `${F} 的 st 六項要在 1～10`);
  need(PSTYLE[c.ps], g, `${F} 的 ps「${c.ps}」不在 data/playstyles.js`);
  for (const t of [1, 2, 3]) { const L = c.feats && c.feats[t] || []; need(L.length, g, `${F} 的 feats[${t}] 是空的`); for (const id of L) need(FEAT_CARD[id], g, `${F} 的 feats 有不存在的卡「${id}」（data/feats.js）`); }
  need(SKSETS[c.ch] && SKSETS[c.ch].list, g, `沒有技能：data/skills/${c.ch}.js，並加進 data/skills/index.js`);
  need(SKIN.has(c.skin), g, `${F} 的 skin「${c.skin}」不在 data/skins.js`); need(TEMP_SKINS.some(s => s.ch === c.ch), g, `沒有自己的 3D 模型：data/skins.js 的 TEMP_SKINS 加一筆 ch:'${c.ch}'`);
  need(c.art && c.art.w > 0 && c.art.h > 0 && (c.art.face || []).length === 3 && c.art.credit, g, `${F} 的 art 要有 url、w、h、face 三個數字、credit`);
  need((c.poke || []).length, g, `${F} 少了 poke（主選單點他時說的話）`); need((c.voice || []).length === VOICE_KEY.length, g, `${F} 的 voice 要 ${VOICE_KEY.length} 句，現在 ${(c.voice || []).length} 句`);
  const k = c.career || {}; need(CAR_STAT.includes(k.teach) && k.train && CAR_STAT.includes(k.train[0]) && k.train[1] && k.bond && (k.tale || []).length === 2, g, `${F} 的 career 要有 teach、train、bond、tale 兩段`); need(!k.join || k.join <= CAR_YEARS, g, `${F} 的 career.join 超過 ${CAR_YEARS} 年`);
  need(CAR_MATES.includes(c.id), g, '沒排進生涯的順序：data/career.js 的 CAR_MATES'); need(join.filter(x => x === c.id).length === 1, g, 'data/story.js 的 STORY_JOIN 要剛好出現一次（在哪一場加入）');
  for (const s of [`bond.${c.id}.2`, `bond.${c.id}.4`, `career.pal.${c.id}`]) need(STORY[s], g, `沒有劇情「${s}」（data/careerStory.js）`);
  if (hasArt) for (const f of [c.art.url, c.art.expr && c.art.expr.url, `skins/_temp/art/chibi/${c.id}.webp`, `skins/_temp/art/live/${c.id}.png`]) need(!f || fs.existsSync(path.join(ROOT, f)), g, '沒有圖檔 ' + f);
}
for (const [w, L] of [['data/career.js 的 CAR_MATES', CAR_MATES], ['data/story.js 的 STORY_JOIN', join], ['data/skins.js 的 TEMP_SKINS', TEMP_SKINS.filter(s => s.ch).map(s => CHAR_LIST.find(c => c.ch === s.ch)?.id || s.ch)]]) for (const id of L) need(ids.includes(id), '角色', `${w} 有不存在的角色「${id}」`);
for (const ch in SKSETS) need(chs.includes(ch), '角色', `data/skills/index.js 有不存在的角色「${ch}」`);

// ---- 學校 ----
const inTier = TIERS.flatMap(t => t.schools);
for (const id in SCHOOLS) {
  const s = SCHOOLS[id], g = `學校 ${id}（${s.name}）`; need(inTier.filter(x => x === id).length === 1, g, 'data/tournament.js 的 TIERS 要剛好排進一次');
  for (const k of ['name', 'theme', 'col', 'bonus', 'lv', 'win', 'sets', 'note']) need(s[k] !== undefined, g, `data/tournament.js 的 SCHOOLS 少了 ${k}`);
  const o = SCOUT[id]; need(o && o.slogan && o.rec && (o.rate || []).length === 5 && o.tac && (o.tips || []).length, g, 'data/tournament.js 的 SCOUT 沒有這所（slogan、rec、rate 五項、tac、tips）');
  for (const k of ['pre', 'win', 'lose']) need(STORY[id + '.' + k], g, `沒有劇情「${id}.${k}」（data/story.js）`);
  need(Object.values(CAR_MATCH_Y).some(y => Object.values(y).flat().includes(id)), g, 'data/career.js 的 CAR_MATCH、CAR_MATCH_Y 沒有排進任何一年');
  need((s.stars || []).length, g, '沒有王牌（stars）'); for (const p of s.stars || []) { const c = CHAR_LIST.find(x => x.ch === p.look); need(ROLES.includes(p.role) && c && c.role === p.role, g, `王牌 ${p.name} 的 look「${p.look}」要是同一個位置（${p.role}）的角色`); need(p.title && p.quote, g, `王牌 ${p.name} 少了 title 或 quote`); need((p.traits || []).length, g, `王牌 ${p.name} 沒有特質`); for (const t of p.traits || []) need(TRAITS[t], g, `王牌 ${p.name} 的特質「${t}」不存在`); }
}
// 王牌的立繪可以沒有（退回程式畫的），但有寫進表的就要是真的王牌、圖也要在
const aceNames = Object.values(SCHOOLS).flatMap(x => (x.stars0 || x.stars).map(a => a.name));
for (const n in ACE_ART) { const a = aceArtOf(n), g = `王牌立繪（${n}）`; need(aceNames.includes(n), g, 'data/aceArt.js 有這位，但 data/tournament.js 沒有這個人'); if (hasArt) for (const u of [a.url, a.face]) need(fs.existsSync(path.join(ROOT, u)), g, '沒有圖檔 ' + u + '（頭像用 tools/chara/ace-face.py 切）'); }
for (const id of inTier) need(SCHOOLS[id], '學校', `TIERS 有不存在的學校「${id}」`);
for (const y in CAR_MATCH_Y) for (const id of Object.values(CAR_MATCH_Y[y]).flat()) need(SCHOOLS[id], '學校', `生涯第 ${y} 年有不存在的學校「${id}」`);
for (const r in CAR_RIVALS) { need(SCHOOLS[CAR_RIVALS[r].school], '生涯宿敵', `${r} 的學校「${CAR_RIVALS[r].school}」不存在`); for (const k of ['1', '2', '3', 'win', 'lose', 'win2', 'win3', 'lose2', 'lose3', 'end']) need(STORY[`rv.${r}.${k}`], '生涯宿敵', `沒有劇情「rv.${r}.${k}」（data/careerStory.js）`); }

// ---- 劇情 ----
for (const k in STORY) for (const m of storyCheck(STORY[k], ids)) err('劇情 ' + k, m);
for (const k of [...Object.keys(STORY_JOIN), ...Object.keys(STORY_BEFORE), ...Object.values(STORY_BEFORE)]) need(STORY[k], '劇情', `STORY_JOIN／STORY_BEFORE 提到不存在的「${k}」`);

// ---- 特殊敵人的特質 ----
const SPS = new Set(SPEC.map(s => s.id));
for (const t in TRAITS) { /* 影子、倒影是學玩家的打法，沒有自己的專精和特效（ENT_NOTE 有寫） */ const T = TRAITS[t], g = `特質 ${t}（${T.name}）`; for (const s of T.sp || []) need(SPS.has(s), g, `sp「${s}」不在 data/spec.js`); need(T.sp && T.sp.length || ENT_NOTE[t], g, '少了 sp（這種王牌的專精）'); need(!T.ps || PSTYLE[T.ps], g, `ps「${T.ps}」不在 data/playstyles.js`); need(FXSM[T.fx] || !T.fx && ENT_NOTE[t], g, `fx「${T.fx}」不在 data/fxstyles.js`); need(ENT_LINE[t], g, 'data/entrances.js 的 ENT_LINE 沒有這種特質的登場台詞'); }
for (const r in ROLE_TRAITS) for (const t of ROLE_TRAITS[r]) need(TRAITS[t], '特質', `ROLE_TRAITS.${r} 有不存在的「${t}」`);

// ---- 技能的詞彙：寫得出來的，引擎都要會算 ----
const { CK } = await get('sim/skills/kit.js'), kit = src.find(x => x[0] === 'sim/skills/kit.js')[1], sim = src.filter(x => x[0].startsWith('sim/')), use = src.filter(x => !/^data\//.test(x[0]) && x[0] !== 'ui/skillArt.js');
for (const k in COND) need(typeof CK[k] === 'function', '技能條件', `COND 有「${k}」，sim/skills/kit.js 的 CK 沒有`); for (const k in CK) need(COND[k], '技能條件', `CK 有「${k}」，data/skills/vocab.js 的 COND 沒有`);
// 有人吃：同一個檔裡拿了這個時機的加成（'spk'），也讀了這個效果（.spd 或 'spd'）。sync 只有開和關，看 .sync；info 用 kInfo(誰,'什麼')
const eats = (ev, k) => use.some(([, s]) => ev === 'sync' ? /\.ev\.sync\b/.test(s) : ev === 'info' && new RegExp(`\\bkInfo\\(\\w+, ?'${k}'`).test(s) || new RegExp(`['"]${ev}['"]`).test(s) && new RegExp(`\\.${k}\\b|['"]${k}['"]`).test(s));
for (const ev in MOD) for (const k in MOD[ev]) need(eats(ev, k), '技能效果', `MOD.${ev}.${k} 寫在 data/skills/vocab.js，但沒有任何程式讀它`);
for (const k in WHO) need(new RegExp(`case ?'${k}'|to==='${k}'`).test(kit), '技能後續', `WHO「${k}」在 kit.js 的 toWho 沒有寫`);
for (const k in WHEN) need(sim.some(([, s]) => s.includes(`'${k}'`)), '技能後續', `WHEN「${k}」沒有任何地方觸發`); for (const k in RST) need(k === 'never' || sim.some(([, s]) => s.includes(`'${k}'`)), '技能後續', `RST「${k}」沒有任何地方處理`);

// ---- 個人特效：每種風格三段都要有自己的畫法（跟不存在的風格比，畫出來的東西要比較多）----
const { fxSpec } = await get('view/fx/custom.js'), R = () => .4;
for (const f of FXS) for (const [p, n] of FX_PARTS) need(fxSpec(p, f.id, f.c1, f.c2, 1, R).length > fxSpec(p, '沒有', f.c1, f.c2, 1, R).length, '特效 ' + f.id, `「${n}」沒有畫法：view/fx/custom.js 的 fxSpec`);

// ---- 模式 ----
const real = Object.keys(MODE_RULE).filter(k => MODE_RULE[k].real); need(real.length, '模式', 'MODE_RULE 沒有任何正式比賽的模式');
for (const [f, s] of src) for (const m of s.matchAll(/\bMATCH\.mode ?(?:=|===|!==) ?'(\w+)'/g)) need(MODE_RULE[m[1]], '模式', `${f} 用了「${m[1]}」，data/modes.js 沒有`);

// ---- 角色技能（張數、寫法、強度）----
const lint = spawnSync(process.execPath, ['--no-warnings', path.join(ROOT, 'tools/skill-lint.mjs')], { encoding: 'utf8' }); if (lint.status) for (const l of (lint.stdout + lint.stderr).split('\n').filter(l => l && !/主動\/被動：/.test(l))) err('技能檢查（tools/skill-lint.mjs）', l.replace('✗ ', ''));

let n = 0; for (const [g, L] of bad) { console.log(g); for (const m of L) { n++; console.log('    ' + m); } }
console.log(n ? `資料表檢查：${n} 個問題` : `資料表檢查通過：${CHAR_LIST.length} 位角色、${Object.keys(SCHOOLS).length} 所學校、${Object.keys(TRAITS).length} 種特質、${Object.keys(COND).length} 種條件、${Object.values(MOD).reduce((a, m) => a + Object.keys(m).length, 0)} 種效果、${FXS.length} 種特效、${Object.keys(STORY).length} 段劇情`);
process.exit(n ? 1 : 0);
