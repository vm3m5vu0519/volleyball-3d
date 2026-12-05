// 音效檢查：用離線算圖量（一）最吵的幾個音效疊在同一瞬間，輸出的峰值和被硬切的取樣數（爆音）；（二）場館底噪的音量，跟 2026-12-06 以前的做法比。
//   node tests/node/audio-peak.mjs　需要試玩伺服器（http://localhost:8787/），或用環境變數 URL 指到別的網址
import { chromium } from '@playwright/test';
const b = await chromium.launch(), p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(process.env.URL || 'http://localhost:8787/'); await p.waitForTimeout(2500);
const r = await p.evaluate(async () => {
  const mk = bus => { const ac = new OfflineAudioContext(2, 48000 * 2.5, 48000); AC = ac; MASTER = bus(ac);
    const n = ac.sampleRate * 4, bf = ac.createBuffer(1, n, ac.sampleRate), d = bf.getChannelData(0); for (let i = 0; i < n; i++)d[i] = Math.random() * 2 - 1; NOISE = bf; S.sound = 1; recent = []; AMB = null; return ac; };
  const meas = async ac => { const out = await ac.startRendering(); let pk = 0, clip = 0, rms = 0, n = 0; for (let c = 0; c < 2; c++) { const x = out.getChannelData(c); for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; if (a >= .999) clip++; if (i > 48000) { rms += a * a; n++; } } } return { peak: +pk.toFixed(3), clipped: clip, rms: +Math.sqrt(rms / n).toFixed(5) }; };
  const oldBus = ac => { const m = ac.createDynamicsCompressor(); m.threshold.value = -14; m.ratio.value = 4; m.connect(ac.destination); return m; };
  const R = { sfx: {}, amb: {} };
  for (const [nm, combo] of [['完美扣球', ['sup']], ['扣球＋攔死＋落地', ['spike', 'stuff', 'floor']], ['得分（哨音＋歡呼）＋完美扣球', ['point', 'sup']]]) { R.sfx[nm] = {};
    for (const [k, bus] of [['舊', oldBus], ['新', masterBus]]) { const ac = mk(bus); for (const s of combo) SFX[s](); R.sfx[nm][k] = await meas(ac); } }
  { const ac = mk(oldBus), s = ac.createBufferSource(); s.buffer = NOISE; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .6; const g = ac.createGain(); g.gain.value = .028; s.connect(f); f.connect(g); g.connect(MASTER); s.start(); R.amb.舊 = (await meas(ac)).rms; }
  { const ac = mk(masterBus), st = WORLD.state; WORLD.state = 'play'; ambience(); WORLD.state = st; AMB = null; R.amb.新 = (await meas(ac)).rms; }
  return R; });
let bad = 0; for (const [k, v] of Object.entries(r.sfx)) { console.log(k, '　舊', JSON.stringify(v.舊), '　新', JSON.stringify(v.新)); if (v.新.peak >= .93 || v.新.clipped) bad++; }
console.log('場館底噪音量（均方根）　舊', r.amb.舊, '　新', r.amb.新); if (!(r.amb.新 < r.amb.舊 * .7)) bad++;
console.log(bad ? '✗ 峰值太高、有被硬切的取樣，或底噪沒有比舊的小三成以上' : '✓ 峰值都在 0.93 以下、沒有被硬切的取樣、底噪比舊的小三成以上'); await b.close(); process.exit(bad ? 1 : 0);
