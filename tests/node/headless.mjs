// 無畫面模擬：在 Node 直接載入 src/sim（不開瀏覽器、不打包），跑 AI 對 AI 的比賽。
// 給 mass.mjs（大量統計）用；畫面、音效、輸入、連線都換成什麼都不做的假實作。
//   const sim = await createSim({ seed, diff, teamSize });  sim.newMatch(); sim.step();  sim.W（WORLD）…
// 注意：模組只會載入一次，同一個 process 只能有一個模擬世界。

// 可重現的亂數（mulberry32）。rnd 在 core/math.js 載入時就綁定 Math.random，所以要在 import 之前換掉
import { pathToFileURL } from 'node:url';
let _s = 1;
export function reseed(s) { _s = s >>> 0 || 1; }
Math.random = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 瀏覽器全域：localStorage（設定、角色檔案）、window（ptWin、GYM）
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.window = globalThis;

const SRC = process.env.VB_SRC ? pathToFileURL(process.env.VB_SRC + '/').href : new URL('../../src/', import.meta.url).href; // VB_SRC：量別份 src（改之前的版本）
const imp = p => import(SRC + p);

// 什麼都不做、怎麼呼叫都不會出錯的假物件（音效、特效、鏡頭…）
const noop = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : noop), apply: () => noop });
const fakeIntent = { A: () => false, T: () => false, yaw: 0, pitch: 0, fwd: { x: 1, z: 0 }, aim: { x: 0, z: 0, ok: false }, spinNow: () => [0, 0], spinBtn: () => 0, consume() {} };

export async function createSim(opt = {}) {
  reseed(opt.seed || 1);
  const { IO } = await imp('sim/ports.js');
  for (const k of ['SFX', 'CAMC', 'CAMN', 'TH', 'actKey', 'cam', 'clipKey', 'fxSpawn', 'g3', 'k1', 'landMark', 'netHit', 'netOver', 'nz', 'play', 'playAct', 'rebuildRigs', 'releasePointer', 'show', 'showResults', 'skillFx', 'syncSeg', 'tn']) IO[k] = noop;
  IO.MOCAP = {}; IO.NET = { on: false, host: false, client: false };
  const { INTENT } = await imp('sim/intent.js');
  Object.assign(INTENT, { local: fakeIntent, cur: fakeIntent, eachRemote() {}, remoteOf: () => null, remoteConsume() {} });
  const settings = await imp('model/settings.js'); settings.init_model_settings();
  const lineup = await imp('model/lineup.js'); lineup.init_model_lineup(); lineup.init_model_lineup_2(); lineup.init_model_lineup_3();
  (await imp('model/profile.js')).init_model_profile();
  (await imp('model/loadout.js')).init_model_loadout();
  (await imp('sim/ball/collide.js')).init_sim_ball_collide();
  (await imp('sim/modes/match.js')).init_sim_modes_match();
  (await imp('sim/skills/runtime.js')).init_sim_skills_runtime();
  const { WORLD } = await imp('sim/world.js');
  const { MATCH } = await imp('sim/modes/config.js');
  const { newGame } = await imp('sim/rules/rally.js');
  const { update } = await imp('sim/step.js');
  const { HOOKS } = await imp('sim/hooks.js');
  const { PRES } = await imp('sim/pres.js');
  const S = settings.S;
  const sim = {
    W: WORLD, HOOKS, PRES, S, MATCH, imp,
    // 開一場新比賽：全部 AI；diff 套在對手（藍隊）
    newMatch(o = {}) {
      MATCH.mode = o.mode || 'free'; if (o.school) MATCH.school = o.school; S.diff = o.diff || opt.diff || 'normal'; S.win = o.win || 25;
      S.team = o.teamSize || opt.teamSize || 4;
      lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = !(o.profile ?? opt.profile);  // 預設不套角色檔案（玩家那位用模板能力，數據跟以前一樣）
      newGame(); for (const p of WORLD.players) p.human = false;  // 跟 trace.mjs 的 ai 情境一樣：WORLD.human 還指著那位球員，只是改成 AI 控制
    },
    step() { update(1 / 60); if (WORLD.state === 'over') return false; return true; },
  };
  return sim;
}
