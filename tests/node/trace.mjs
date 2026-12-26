// 行為比對器的「錄製」部分：在瀏覽器裡用固定亂數種子、固定時間、固定輸入跑一段比賽，
// 每一格記下整個遊戲狀態的雜湊，每隔幾格算一次畫面（3D＋HUD）像素的雜湊。
// 重構前後各錄一次，雜湊必須完全一樣 → 遊戲行為沒有任何改變。
//
// 這裡讀的全域名稱（players、ball、state、update、render…）就是重構期間必須維持的「相容介面」。

// 頁面載入前注入：可設種子的亂數、虛擬時鐘、手動步進
export const INIT = `(()=>{let s=1;const R=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
Math.random=R;window.__seed=n=>{s=n|0;};
let vt=0;performance.now=()=>vt;window.__vt=ms=>{vt+=ms;};
window.__manual=1;window.__skinOnlyUsed=1;
// 主迴圈用真實影格時間做動態解析度（DRS），固定住才不會依電腦速度改變畫面
Object.defineProperty(window,'__ftEMA',{get:()=>16.7,set(){},configurable:true});})()`;

// 在頁面裡執行的驅動程式（字串，避免被 Node 端改動）
const DRIVER = `async (o)=>{
  const fnvS=(str)=>{let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);};
  const fnvB=(u8)=>{const u=new Uint32Array(u8.buffer,u8.byteOffset,u8.byteLength>>2);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);};
  // 穩定序列化：鍵排序、跳過函式、循環參照標記、THREE 物件只取型別
  const ser=(v)=>{const seen=new WeakSet();const f=(x,d)=>{
    if(x===null||x===undefined)return 'null';const t=typeof x;
    if(t==='number')return Number.isFinite(x)?String(x):String(x);
    if(t==='string')return JSON.stringify(x);if(t==='boolean')return x?'1':'0';if(t==='function')return 'fn';
    if(t!=='object')return '?';if(x.isObject3D||x.isMaterial||x.isTexture||x.isBufferGeometry)return '<3d>';
    if(ArrayBuffer.isView(x))return 'ta'+x.length;
    if(seen.has(x))return '<c>';seen.add(x);if(d>6)return '<d>';
    if(x instanceof Set)return 'S['+[...x].map(y=>f(y,d+1)).join(',')+']';
    if(x instanceof Map)return 'M['+[...x].map(([k,y])=>f(k,d+1)+':'+f(y,d+1)).join(',')+']';
    if(Array.isArray(x))return '['+x.map(y=>f(y,d+1)).join(',')+']';
    return '{'+Object.keys(x).sort().map(k=>k+':'+f(x[k],d+1)).join(',')+'}';};return f(v,0);};
  const G=(n)=>{try{return (0,eval)(n);}catch(e){return '<none>';}};
  const NAMES=${JSON.stringify([
    'players', 'ball', 'score', 'state', 'serveTeam', 'serverIdx', 'served', 'time', 'stT', 'msgs', 'shake', 'flash', 'slowT', 'hitstop',
    'bulletT', 'camYaw', 'camPitch', 'camYawT', 'camPitchT', 'camFwd', 'cursorG', 'teamBuff', 'PC', 'prep', 'MATCH', 'BSTAT', 'NSTAT', 'RSTAT',
    'PERF', 'ballPop', 'fovKick', 'camKick', 'cutin', 'lastLand', 'SERIAL', 'PID', 'paused', 'S',
  ])};
  const probe=()=>ser(NAMES.map(n=>[n,G(n)]).concat([['parts.n',G('parts.length')],['fx2.n',G('FX2.live.length')]]));
  const pix=()=>{let a='-',b='-';try{const gl=renderer.getContext();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;const u=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,u);a=fnvB(u);}catch(e){a='err';}
    try{const c=hctx.canvas;b=fnvB(new Uint8Array(hctx.getImageData(0,0,c.width,c.height).data.buffer));}catch(e){b='err';}return a+'/'+b;};
  const keyEv=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
  __seed(o.seed);
  const H=[],P=[];let dump=null;let ki=0;const K=o.keys||[];
  for(let i=0;i<o.steps;i++){
    while(ki<K.length&&K[ki][0]<=i){keyEv(K[ki][1],K[ki][2]);ki++;}
    if(hitstop>0){hitstop-=1/60;}else{snap();update(1/60);}
    __vt(1000/60);
    const s=probe();H.push(fnvS(s));if(o.dumpAt===i)dump=s;
    if(o.renderEvery&&i%o.renderEvery===0){render(1/60);drawHUD();P.push(pix());}
    if(state==='over'&&o.stopOnOver)break;
  }
  return {H,P,dump};
}`;

// 固定的鍵盤輸入腳本（真人玩家情境）
export function keySchedule(seed, steps) {
  let s = seed >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], TAP = ['KeyJ', 'KeyK', 'Space', 'KeyE', 'KeyF', 'KeyQ', 'KeyV', 'KeyR', 'KeyJ', 'KeyK'];
  const ev = []; const held = new Set();
  for (let i = 30; i < steps; i += 8 + (r() * 40 | 0)) {
    for (const k of MOVE) { const want = r() < .3; if (want && !held.has(k)) { ev.push([i, 'keydown', k]); held.add(k); } else if (!want && held.has(k)) { ev.push([i, 'keyup', k]); held.delete(k); } }
    if (r() < .7) { const k = TAP[r() * TAP.length | 0]; const dur = 2 + (r() * 25 | 0); ev.push([i, 'keydown', k]); ev.push([i + dur, 'keyup', k]); }
  }
  return ev.sort((a, b) => a[0] - b[0]);
}

export const SCENARIOS = {
  // 快速檢查用
  smoke: { steps: 600, renderEvery: 30, seed: 5, setup: { role: 'oh' }, keys: keySchedule(3, 600) },
  // AI 對 AI（玩家也交給 AI）：規則、物理、AI、技能、特效
  ai_match: { steps: 60 * 60 * 4, renderEvery: 30, seed: 11, setup: { role: 'oh', ai: true } },
  // 真人（鍵盤腳本）當外攻：輸入路徑、真人動作
  human_oh: { steps: 60 * 60 * 3, renderEvery: 30, seed: 22, setup: { role: 'oh' }, keys: keySchedule(7, 60 * 60 * 3) },
  // 真人當舉球員
  human_set: { steps: 60 * 60 * 2, renderEvery: 30, seed: 33, setup: { role: 'set' }, keys: keySchedule(9, 60 * 60 * 2) },
  // 中間手、地獄難度
  human_mb_hell: { steps: 60 * 60 * 2, renderEvery: 30, seed: 44, setup: { role: 'mb', diff: 'hell' }, keys: keySchedule(13, 60 * 60 * 2) },
  // 關卡最後一關（對手 4 名王牌）、右攻
  stage_last: { steps: 60 * 60 * 2, renderEvery: 30, seed: 55, setup: { role: 'op', stage: 5 }, keys: keySchedule(17, 60 * 60 * 2) },
  // 打完一場短比賽：結算畫面、經驗值、存檔
  short_match: { steps: 60 * 60 * 8, renderEvery: 60, seed: 66, setup: { role: 'oh', ai: true, win: 5 } },
  // 三種訓練
  train_spike: { steps: 60 * 65, renderEvery: 30, seed: 77, setup: { role: 'oh', train: 'spike' }, keys: keySchedule(19, 60 * 65) },
  train_recv: { steps: 60 * 65, renderEvery: 30, seed: 78, setup: { role: 'oh', train: 'recv' }, keys: keySchedule(23, 60 * 65) },
  train_block: { steps: 60 * 65, renderEvery: 30, seed: 79, setup: { role: 'mb', train: 'block' }, keys: keySchedule(29, 60 * 65) },
  // 6 人制：AI 對打、真人當主攻（會輪到後排）、真人當舉球員
  ai6_match: { steps: 60 * 60 * 4, renderEvery: 30, seed: 91, setup: { role: 'oh', ai: true, team: 6 } },
  human6_oh: { steps: 60 * 60 * 3, renderEvery: 30, seed: 92, setup: { role: 'oh', team: 6 }, keys: keySchedule(31, 60 * 60 * 3) },
  human6_set: { steps: 60 * 60 * 2, renderEvery: 30, seed: 93, setup: { role: 'set', team: 6 }, keys: keySchedule(37, 60 * 60 * 2) },
};

// 等網路、內建模型（GLB）和場上用到的 VRM 都載好，畫面才會固定
async function settle(page) {
  try { await page.waitForLoadState('networkidle', { timeout: 15000 }); } catch { }
  try {
    await page.waitForFunction(() => {
      if (!GLBSRC) return false;
      const use = new Set([...Object.values(prep.skins || {}), ...Object.values(OPP_SKIN)]);
      return [...use].every(id => SKINS[id]);
    }, null, { timeout: 30000, polling: 100 });
  } catch { }
  await page.waitForTimeout(800);
}

// VRM 載入器非同步建子物件，Body／Face 等子物件的順序每次可能不同（影響半透明繪製順序）→ 依名稱排好；
// 骨架在模型非同步載入時會建好幾次、建的當下會抽亂數，次數和時機每次不同 → 固定種子再重建一次
const FIX_RIGS = () => {
  const sortTree = o => o && o.traverse && o.traverse(x => x.children.sort((a, b) => (a.name > b.name) - (a.name < b.name)));
  for (const k in SKINS) { const g = SKINS[k] && SKINS[k].gltf; if (g) sortTree(g.scene); }
  __seed(4); rebuildRigs();
};

const FNV = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };

const SEED_SAVE = `(()=>{if(localStorage.getItem('vb-growth'))return;const g={};for(const id of ['oh1','oh2','mb1','op1','set1'])g[id]={lv:8,xp:0,pts:4,add:{},sx:{}};localStorage.setItem('vb-growth',JSON.stringify(g));})()`;

async function openPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  // 擋掉所有外部連線（Google 字型的中文子集是畫到新字時才下載，會讓畫面依網路速度改變）
  await ctx.route(u => !u.href.startsWith('http://127.0.0.1:'), r => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await page.addInitScript(INIT);
  // 預先給幾位角色等級和點數，讓技能樹、屬性加點、被動技能都會用到
  await page.addInitScript(SEED_SAVE);
  return { ctx, page, errs };
}

// 頁面外觀：DOM 結構＋截圖（先照主迴圈的順序畫一格）
async function pageState(page) {
  return page.evaluate(() => {
    try { render(0); mcFrame(0); skFrame(0); pvFrame(1 / 60); drawHUD(); } catch (e) { }
    // 兩邊測試伺服器的連接埠不同：大廳預設網址會帶到 → 遮掉
    document.querySelectorAll('input').forEach(i => { if (i.value.includes(location.host)) i.value = i.value.replace(location.host, 'HOST'); });
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    // DOM 比對不含 <script> 的內容（程式碼本身一定會變），只比畫面結構和文字
    const body = document.body.cloneNode(true); body.querySelectorAll('script').forEach(s => s.textContent = '');
    return { dom: body.innerHTML.split(location.host).join('HOST'), ls: JSON.stringify(Object.keys(ls).sort().map(k => [k, ls[k]])) };
  }).then(async r => ({ dom: FNV(r.dom), ls: FNV(r.ls), shot: FNV((await page.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')), raw: r }));
}

// before／after：情境開始前、結束後在頁面裡執行的程式（統計用），after 的結果放在 extra
export async function runScenario(browser, url, name, { dumpAt, before, after, steps } = {}) {
  const sc = SCENARIOS[name], su = sc.setup;
  const { ctx, page, errs } = await openPage(browser);
  await page.goto(url);
  await settle(page);
  // 開賽：選位置、難度、模式 → 開始
  const pre = ({ role, diff, stage, team }) => { prep.role = role; if (diff) S.diff = diff; S.team = team || 4; if (stage !== undefined) { MATCH.mode = 'stage'; MATCH.stage = stage; } };
  await page.evaluate(`(${pre})(${JSON.stringify(su)});__seed(1)`);
  if (su.train) {
    await page.evaluate(`__seed(3);trainStart(${JSON.stringify(su.train)})`);
  } else {
    await page.click('#mStart');
    if (!(await page.isVisible('#pGo'))) await page.click('#mStart');   // 舊版開場動畫會吃掉第一下
    await page.evaluate(`(${pre})(${JSON.stringify(su)});try{savePrep();renderPrep();renderMode&&renderMode();}catch(e){};__seed(3)`);
    await page.click('#pGo');
  }
  await settle(page);
  await page.evaluate(`(()=>{const su=${JSON.stringify(su)};if(su.ai&&human)human.human=false;S.win=su.win||999;(${FIX_RIGS})();
    if(!su.ai&&!human)throw new Error('沒有真人球員：情境設定錯誤');})()`);
  if (before) await page.evaluate(before);
  const opts = { steps: steps || sc.steps, renderEvery: sc.renderEvery, seed: sc.seed, keys: sc.keys || [], dumpAt: dumpAt ?? -1, stopOnOver: true };
  const r = await page.evaluate(([src, o]) => (0, eval)('(' + src + ')')(o), [DRIVER, opts]).catch(e => ({ fatal: String(e).slice(0, 500) }));
  const extra = after && !r.fatal ? await page.evaluate(after).catch(e => String(e)) : undefined;
  const end = r.fatal ? {} : await pageState(page);
  await ctx.close();
  return { ...r, extra, end: { dom: end.dom, ls: end.ls, shot: end.shot }, endRaw: end.raw, errs };
}

// 選單畫面巡覽：每一步之後比對 DOM、存檔和截圖
// 2026-12-26 起操作說明、上傳模型收在主選單的「更多」裡；舊版沒有這顆就直接點
const viaMore = async (p, sel) => { if (await p.$('#mMore')) await p.click('#mMore'); await p.click(sel); };
export const UI_STEPS = [
  ['menu', null],
  ['settings', '#mSettings'], ['settings-close', p => p.evaluate(() => closeSettings())],
  ['help', p => viaMore(p, '#mHelp')], ['help-back', p => p.evaluate(() => toMenu('vMenu'))],
  ['tree', '#mTree'], ['tree-auto', p => p.evaluate(() => { const b = [...document.querySelectorAll('#vTree button')].find(b => /自動配點/.test(b.textContent)); b && b.click(); })],
  ['tree-char2', p => p.evaluate(() => { const b = document.querySelectorAll('#vTree [data-tc]')[1]; b && b.click(); })],
  ['tree-node', p => p.evaluate(() => { const n = document.querySelectorAll('#vTree [data-sk]')[1]; n && n.click(); })],
  ['tree-inv', p => p.evaluate(() => { const b = document.querySelector('#vTree [data-tact=inv]'); b && b.click(); })],
  ['tree-stat', p => p.evaluate(() => { const b = document.querySelector('#vTree [data-ts]'); b && b.click(); })],
  ['tree-ref', p => p.evaluate(() => { const b = document.querySelector('#vTree [data-tact=ref]'); b && b.click(); })],
  ['tree-back', p => p.evaluate(() => toMenu('vMenu'))],
  ['train', '#mTrain'], ['train-back', p => p.evaluate(() => toMenu('vMenu'))],
  ['net', '#mNet'], ['net-back', p => p.evaluate(() => toMenu('vMenu'))],
  ['prep', '#mStart'],
  ['prep-stage', p => p.evaluate(() => { const b = document.querySelector('#pMode button[data-v=stage]'); b && b.click(); })],
  ['prep-role-set', p => p.evaluate(() => { const b = document.querySelector('#pRole button[data-v=set], #pRole [data-r=set]'); b && b.click(); })],
  ['prep-char', p => p.evaluate(() => { const b = document.querySelectorAll('#pChars button')[1]; b && b.click(); })],
  ['prep-free', p => p.evaluate(() => { const b = document.querySelector('#pMode button[data-v=free]'); b && b.click(); })],
  ['skin', p => p.evaluate(() => { toMenu('vMenu'); })], ['skin-open', p => viaMore(p, '#mSkin')],
];

export async function runUI(browser, url) {
  const { ctx, page, errs } = await openPage(browser);
  await page.goto(url);
  await settle(page);
  await page.evaluate(`(${FIX_RIGS})()`);
  const out = [];
  for (const [n, act] of UI_STEPS) {
    await page.evaluate(() => __seed(9));
    if (typeof act === 'string') await page.click(act); else if (act) await act(page);
    await page.waitForTimeout(150);
    const st = await pageState(page);
    out.push({ n, dom: st.dom, ls: st.ls, shot: st.shot });
  }
  await ctx.close();
  return { out, errs };
}

// ---------------- 多人連線（不走真的網路，決定性） ----------------
// 房主頁：假的 WebSocket 把送出的訊息全部記下來；遠端玩家的輸入依腳本在固定格數注入。
// 成員頁：把房主每一格送出的訊息在同一格交給它，照主迴圈的成員路徑（netClientFrame）跑。
// 兩邊的狀態、畫面、送出的訊息都要和基準完全一樣。
const NET_DRIVER = `async (o)=>{
  const fnvS=(str)=>{let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);};
  const fnvB=(u8)=>{const u=new Uint32Array(u8.buffer,u8.byteOffset,u8.byteLength>>2);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);};
  const pix=()=>{let a='-',b='-';try{const gl=renderer.getContext();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;const u=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,u);a=fnvB(u);}catch(e){a='err';}
    try{const c=hctx.canvas;b=fnvB(new Uint8Array(hctx.getImageData(0,0,c.width,c.height).data.buffer));}catch(e){b='err';}return a+'/'+b;};
  const G=(n)=>{try{return (0,eval)(n);}catch(e){return null;}};
  const probe=()=>JSON.stringify([G('players').map(p=>Object.keys(p).sort().map(k=>{const v=p[k];return typeof v==='object'&&v!==null&&!Array.isArray(v)?k:[k,v];})),G('ball'),G('score'),G('state'),G('time'),G('msgs'),G('parts.length'),G('ALPHA'),G('camYaw'),G('NET.q.length')],(k,v)=>v instanceof Set?[...v]:v&&v.isObject3D?'3d':v);
  const sent=[];NET.ws={readyState:1,send:s=>sent.push(s),close(){}};
  const keyEv=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
  __seed(o.seed);
  const H=[],P=[],M=[];let ki=0;const K=o.keys||[];
  for(let i=0;i<o.steps;i++){
    sent.length=0;
    if(o.host){
      for(const m of (o.remote[i]||[]))netMsg(Object.assign({from:2},m));
      if(hitstop>0){hitstop-=1/60;}else{snap();update(1/60);}
      netHostFrame(1/60);
    }else{
      for(const m of (o.feed[i]||[]))netMsg(JSON.parse(m));
      while(ki<K.length&&K[ki][0]<=i){keyEv(K[ki][1],K[ki][2]);ki++;}
      netClientFrame(1/60);
    }
    __vt(1000/60);
    H.push(fnvS(probe()));M.push(sent.slice());
    if(i%o.renderEvery===0){render(1/60);drawHUD();P.push(pix());}
  }
  return {H,P,M};
}`;

// 遠端玩家（房主頁收到的 'in' 訊息）：照鍵盤腳本換算成動作
function remoteInputs(seed, steps) {
  const ks = keySchedule(seed, steps), CODE = { KeyW: 'fwd', KeyA: 'left', KeyS: 'back', KeyD: 'right', KeyJ: 'atk', KeyK: 'rcv', Space: 'jump', KeyE: 'block', KeyF: 'tip', KeyQ: 'skill', KeyV: 'call', KeyR: 'stype' };
  const held = new Set(), out = {}; let k = 0;
  for (let i = 0; i < steps; i += 2) {
    const tr = [];
    while (k < ks.length && ks[k][0] <= i) { const [, t, c] = ks[k++]; const a = CODE[c]; if (!a) continue; if (t === 'keydown') { held.add(a); tr.push(a); } else held.delete(a); }
    const yaw = -Math.PI / 2 + Math.sin(i / 90) * .4;
    out[i] = [{ t: 'in', h: [...held], tr, cy: +yaw.toFixed(3), cp: .3, cf: [+(-Math.cos(yaw - Math.PI / 2)).toFixed(3), 0], cg: [+(-4 + Math.sin(i / 50) * 2).toFixed(2), +(Math.cos(i / 70) * 3).toFixed(2), true], sp: [0, 0] }];
  }
  return out;
}

export const NET_SC = { steps: +(process.env.NET_STEPS || 60 * 60 * 2), renderEvery: 30 };

// 流程：房主開賽 → 等模型載完 → 固定骨架 → 逐格跑；成員同樣
export async function runNet(browser, url) {
  const steps = NET_SC.steps, renderEvery = NET_SC.renderEvery;
  const host = await openPage(browser);
  await host.page.goto(url); await settle(host.page);
  const startMsgs = await host.page.evaluate(() => {
    __seed(100); const sent = []; NET.ws = { readyState: 1, send: s => sent.push(s), close() { } }; NET.name = '房主';
    netMsg({ t: 'room', id: 1, code: 'ABCD', host: true }); netMsg({ t: 'peer+', id: 2, name: '朋友' });
    netMsg({ t: 'seat', from: 2, i: slotIdx(1, 'oh'), ch: CHARS.oh[1].id });
    netStart(); return sent;
  });
  await settle(host.page);
  await host.page.evaluate(`(${FIX_RIGS})()`);
  const hr = await host.page.evaluate(([src, o]) => (0, eval)('(' + src + ')')(o), [NET_DRIVER, { host: true, seed: 101, steps, renderEvery, remote: remoteInputs(31, steps) }]).catch(e => ({ fatal: String(e).slice(0, 500) }));
  await host.ctx.close();
  if (hr.fatal) return { fatal: 'host: ' + hr.fatal };

  const cli = await openPage(browser);
  await cli.page.goto(url); await settle(cli.page);
  // 成員：先收大廳和開賽訊息（開賽會建球員），等模型，固定骨架
  await cli.page.evaluate(msgs => {
    __seed(200); NET.ws = { readyState: 1, send: () => { }, close() { } }; NET.name = '朋友';
    netMsg({ t: 'room', id: 2, code: 'ABCD', host: false });
    for (const m of msgs) netMsg(JSON.parse(m));
  }, startMsgs);
  await settle(cli.page);
  await cli.page.evaluate(`(${FIX_RIGS})()`);
  const feed = {}; hr.M.forEach((ms, i) => { if (ms.length) feed[i] = ms; });
  const cr = await cli.page.evaluate(([src, o]) => (0, eval)('(' + src + ')')(o), [NET_DRIVER, { host: false, seed: 201, steps, renderEvery, feed, keys: keySchedule(37, steps) }]).catch(e => ({ fatal: String(e).slice(0, 500) }));
  const cend = cr.fatal ? {} : await pageState(cli.page);
  await cli.ctx.close();
  if (cr.fatal) return { fatal: 'client: ' + cr.fatal };
  return {
    start: FNV(startMsgs.join('\n')),
    host: { H: hr.H, P: hr.P, M: hr.M.map(m => FNV(m.join('\n'))) },
    client: { H: cr.H, P: cr.P, M: cr.M.map(m => FNV(m.join('\n'))), end: { dom: cend.dom, ls: cend.ls, shot: cend.shot }, endRaw: cend.raw },
    errs: [...host.errs, ...cli.errs],
  };
}
