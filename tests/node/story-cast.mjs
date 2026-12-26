// 劇情選角的檢查（無畫面）：劇情裡說話的隊友真的在場上、主角長得像誰就不會再以夥伴身分出現、生涯前三週每週都有得選。
//   node tests/node/story-cast.mjs
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { CHARS } = await import('../../src/data/characters.js'), { ROLES } = await import('../../src/data/roles.js'), { LOBBY_ART, artOfChar } = await import('../../src/data/lobbyArt.js'), { SCHOOL_ORDER, SCHOOLS } = await import('../../src/data/tournament.js'), { STORY, STORY_BEFORE, RIVAL_NICK } = await import('../../src/data/story.js');
const LU = await import('../../src/model/lineup.js'), { PROF } = await import('../../src/model/profile.js'), SC = await import('../../src/model/storyCast.js'), { storySteps } = await import('../../src/model/story.js'), M = await import('../../src/model/career.js'), { CAR_EVENTS, CAR_MATES } = await import('../../src/data/career.js');
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; }, list = L => L.length ? '：' + [...new Set(L)].slice(0, 12).join('；') + (L.length > 12 ? ` …共 ${L.length}` : '') : '';
LU.init_model_lineup(); LU.init_model_lineup_2?.(); LU.init_model_lineup_3?.(); PROF.cur = 0;
const ids = LOBBY_ART.map(a => a.id), nameOf = id => LOBBY_ART.find(a => a.id === id).name, base = { ...LU.prep.chars }, AUTO = ['win', 'shutout', 'close'];
const hidden = (s, x) => { if (!s.if) return false; const neg = s.if[0] === '!', k = s.if.replace('!', ''); return k in x && !!x[k] === neg; };   // 選角旗標關掉的行不會播；玩家選的旗標兩邊都算會播
const RV = new Set(Object.values(SCHOOLS).flatMap(s => s.stars.map(x => x.name)).concat(Object.keys(RIVAL_NICK), ['{王牌}', 'me', 'n', '門口的聲音', '後座的聲音', '校刊社的人']));
const scenes = ['prologue', ...SCHOOL_ORDER.flatMap(s => [...(STORY_BEFORE[s + '.pre'] ? [STORY_BEFORE[s + '.pre']] : []), s + '.pre', s + '.lose', s + '.win']), 'ending'];
const off = [], self = [], selfName = [], unknown = [], twice = [], empty = []; let n = 0;
const lineups = [base, ...[0, 1, 2].map(k => Object.fromEntries(ROLES.map(r => [r, CHARS[r][k].id]))), ...[1, 2].map(k => Object.fromEntries(ROLES.map((r, i) => [r, CHARS[r][(i + k) % 3].id])))];
for (const look of ids.map(i => LOBBY_ART.find(a => a.id === i).ch)) for (const role of ROLES) for (const L of lineups) for (const pick of [false, true]) {
  PROF.slots[0] = { name: '測試', look }; Object.assign(LU.prep, { role, chars: { ...L }, pick: pick ? Object.fromEntries(ROLES.map(r => [r, 1])) : {} }); const me = artOfChar(look).id, field = SC.storyField(), joined = new Set(), tag = `${nameOf(me)}/${role}/${ROLES.map(r => L[r]).join('-')}${pick ? '/自選' : ''}`;
  for (const id of scenes) { const T = SC.storyTour(id); if (!T) continue; n++; const vis = T.steps.filter(s => !hidden(s, T.extra)), J = SC.storyJoins(id); if (!vis.some(s => s.t === 'say')) empty.push(`${id} ${tag}`);
    for (const j of J) { if (id !== 'prologue' && joined.has(j)) twice.push(`${id} ${j} ${tag}`); }
    if (id === 'prologue') J.forEach(j => joined.add(j));
    const may = /\.(pre|lose)$/.test(id) || id === 'prologue' ? new Set(field) : /\.win$/.test(id) ? new Set([...field, ...J]) : new Set([...field, ...joined]);
    if (field.length < 3) SC.storyCast().on.forEach(x => may.add(x));   // 自選了跟主角同一張臉的隊友：場上只剩兩張不同的臉，第三位由候補說話
    for (const s of vis) { const w = s.t === 'say' ? s.who : ['show', 'emo', 'act', 'cam'].includes(s.t) ? s.a[s.t === 'cam' ? 1 : 0] : null, txt = [s.text, ...(s.opts || []).map(o => o.text)].join(' ');
      if (w === me || s.t === 'chibi' && s.a.includes(me)) self.push(`${id} ${tag}`); else if (w && ids.includes(w)) { if (!may.has(w)) off.push(`${id} 的${nameOf(w)} ${tag}`); } else if (s.t === 'say' && !RV.has(w)) unknown.push(`${id} ${w}`);
      if (SC.storyNames(txt, me)) selfName.push(`${id}「${txt.trim()}」${tag}`); }
    J.forEach(j => joined.add(j)); } }
ok(!off.length, `大賽劇情說話的隊友都是上場的人（或這一場剛加入的）：${ids.length} 種主角 × ${ROLES.length} 個位置 × ${lineups.length} 種陣容，共 ${n} 段${list(off)}`);
ok(!self.length, `大賽：主角長得像誰，誰就不會以夥伴身分出現${list(self)}`); ok(!selfName.length, `大賽：台詞也不會提到那個名字${list(selfName)}`); ok(!unknown.length, `沒有不認識的說話的人${list(unknown)}`); ok(!twice.length, `同一位不會加入兩次${list(twice)}`); ok(!empty.length, `每一段換角之後都還有台詞${list(empty)}`);
{ PROF.slots[0] = { name: '我的角色', look: 'oh1' }; Object.assign(LU.prep, { role: 'oh', chars: { ...base }, pick: {} }); const C = SC.storyCast(); console.log(`   預設：主角＝${nameOf(C.me)}，場上＝${SC.storyField().map(nameOf).join('、')}，序章加入＝${SC.storyJoins('prologue').map(nameOf).join('、')}，之後＝${SCHOOL_ORDER.map(s => SC.storyJoins(s + '.win').map(nameOf).join('') || '（沒有）').join('、')}`); ok(C.x.cA && C.x.cB && C.x.cC, '預設陣容：三個位子都是劇本寫的本人'); }
// 換了隊友：每一句隊友的話都是那個人自己的講法（data/storyVoice.js），十二個人的句子互相不重複
{ const { STORY_VOICE, VOICE_KEY } = await import('../../src/data/storyVoice.js'), all = {}, miss = [], dup = [], wrong = [], long = []; for (const i of ids) { if ((STORY_VOICE[i] || []).length !== VOICE_KEY.length) miss.push(i); (STORY_VOICE[i] || []).forEach((t, k) => { if (/^\{對策\}$/.test(t)) return; if (all[t]) dup.push(t); all[t] = i; for (const o of ids) if (o !== i && SC.storyNames(t, o)) wrong.push(`${nameOf(i)}：${t}`); }); }
  const tell = { gaku: /^……/, hikari: /第一|快|再|現在|收到|走/ }; for (const i in tell) STORY_VOICE[i].forEach(t => { if (i === 'gaku' && !tell[i].test(t)) wrong.push(`${nameOf(i)}：${t}`); });
  for (const look of ['oh1', 's1', 'mb1']) for (const role of ROLES) for (const L of lineups) { PROF.slots[0] = { name: '測試', look }; Object.assign(LU.prep, { role, chars: { ...L }, pick: {} }); const C = SC.storyCast(); if (C.x.cA && C.x.cB && C.x.cC) continue; for (const id of scenes) { const T = SC.storyTour(id); if (!T) continue; let sec = 0; for (const s of T.steps) if (s.t === 'say') { sec += s.text.replace(/{對策}/, '字'.repeat(19)).replace(/{特質說明}/, '字'.repeat(20)).length / 9 + .6; if (C.on.includes(s.who) && !STORY_VOICE[s.who].includes(s.text)) wrong.push(`${id} ${nameOf(s.who)}：${s.text}`); } if (sec > 30) long.push(`${id} ${sec.toFixed(0)} 秒`); } }
  ok(!miss.length && !dup.length && !wrong.length, `換了隊友時，每句話都是本人的講法，沒有拿別人的台詞換名字${list([...miss, ...dup, ...wrong])}`); ok(!long.length, `換了隊友的版本也都在 30 秒內${list(long)}`); }
// 生涯：每一段換角之後沒有主角自己；事件和選項也沒有
{ const s1 = [], s2 = [], ev = []; const CS = Object.keys(STORY).filter(k => /^(career|bond)\./.test(k)).filter(k => k !== 'career.start' || true);
  for (const me of ids) { for (const id of CS) { if (id.startsWith('bond.' + me + '.') || id === 'career.pal.' + me || id === 'career.join2' && ['hikari', 'nagi'].includes(me) || id === 'career.join3' && ['yuki', 'saku'].includes(me)) continue; const S = SC.storySwapMe(id, me) || storySteps(id); for (const s of S) { if (s.who === me || (s.a || []).includes(me)) s1.push(`${id} ${nameOf(me)}`); if (SC.storyNames([s.text, ...(s.opts || []).map(o => o.text)].join(' '), me)) s2.push(`${id} ${nameOf(me)}「${s.text || ''}」`); } }
    for (const e of CAR_EVENTS) { const c = M.carNew('oh', 7, null, { me }); c.year = 3; c.pend = e.id; c.evWho = CAR_MATES.find(m => m !== me); if (e.who === me || (e.also || []).includes(me) && !e.fix || !e.fix && SC.storyNames(e.text, me)) continue; const x = M.carEvent(c); if (x.opts.length < 2) ev.push(`${e.id} 只有 ${x.opts.length} 個選項`); if (SC.storyNames([x.text, ...x.opts.flatMap(o => [o.t, o.r])].join(' '), me)) ev.push(`${e.id} 提到${nameOf(me)}`); } }
  ok(!s1.length, `生涯劇情：主角不會以夥伴身分出現${list(s1)}`); ok(!s2.length, `生涯劇情：台詞不會提到那個名字${list(s2)}`); ok(!ev.length, `生涯事件：每個至少兩個選項，也不會提到主角自己${list(ev)}`); }
// 生涯前三週：每週都有得選；第三週選搭檔，選項都是會上場的人
{ const less = [], wrong = []; let runs = 0; for (const me of ids) for (let seed = 1; seed <= 40; seed++) { PROF.slots[0] = { name: '測試', look: LOBBY_ART.find(a => a.id === me).ch }; const c = M.carNew('oh', seed * 97, null, { me }), got = {}; let g = 0; runs++;
    while (c.week <= 3 && g++ < 20) { if (c.pend) { const e = M.carEvent(c); got[c.week] = Math.max(got[c.week] || 0, e.opts.length); if (e.id === 'debut') for (const o of e.opts) if (o.fx.later && !SC.storyField().includes(o.fx.bond[0])) wrong.push(`${nameOf(me)}：${o.t}`); M.carChoose(c, seed % e.opts.length); } else M.carAct(c, ['train', 'bond', 'rest'][seed % 3], seed % 3 === 1 ? M.carMatesNow(c)[0] : 'pow'); while (M.carTale(c)) M.carTaleDone(c); }
    for (const w of [1, 2, 3]) if (!(got[w] >= 2)) less.push(`${nameOf(me)} 第 ${w} 週 ${got[w] || 0} 個`); }
  ok(!less.length, `生涯第 1～3 週，每週除了行動之外都有一次至少二選一（${runs} 輪）${list(less)}`); ok(!wrong.length, `第一場選搭檔：選項都是會上場的人${list(wrong)}`); }
console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
