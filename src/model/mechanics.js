// 角色機制：屬性（st：pow 力量、jmp 彈跳、spd 速度、rcv 接球、set 舉球、blk 攔網）怎麼換算成動作參數。
// 所有「屬性影響手感」的公式都在這裡；模擬層只呼叫這些函式，不直接拿屬性算數字。
// 調平衡只要看兩個地方：data/characters.js（基礎屬性）和這個檔（公式）。
// 注意：這些公式是從原本散在各處的算式原封不動搬過來的（運算順序也一樣），改數字就會改手感。
// p 是場上球員（p.st 是有效屬性：基礎＋成長＋王牌等加成）。

// ── 力量 pow ──
import { D } from '../data/difficulty.js';
import { aiMul, tg } from './tune.js';
// 專精（data/spec.js）：p.sp＝{細項:等同能力點}，只加在那個細項管的公式上；沒有專精的球員（對手、舊資料）是 0，數字跟以前一樣
const X = (p, k) => (p.sp && p.sp[k]) || 0;
export const SP_JUMP = .045;                                       // 「彈跳」細項每 1 點加的起跳高度（跟 jumpHeight 的係數一樣）

export const spikeSpeedBase = p => 14 + (p.st.pow + X(p, 'spk')) * 1.1;           // 扣球球速基礎（之後乘上時機、助跑…）
export const heavySpike = p => (p.st.pow + X(p, 'spk')) >= 8;                      // 力量 8 以上、時機好的扣球是重球
export const attackPowerBase = p => (p.st.pow + X(p, 'pen')) * .5;                 // 攻擊力（對攔網判定）基礎
export const jumpServeSpeedBase = p => 13 + (p.st.pow + X(p, 'srv')) * .7;         // 跳發球速基礎
export const servePower = p => (p.st.pow + X(p, 'srv')) * .5;                      // 跳發的球威（影響接發）
export const floatServeSpeedBase = p => 12.5 + (p.st.pow + X(p, 'srv')) * .3;      // 平飄球速基礎
export const jumpFloatBase = p => 1.35 + (p.st.pow + X(p, 'srv')) * .02;           // 跳飄的飄度基礎
export const aiToolShotWeight = p => (.25 + (p.st.pow + X(p, 'pen')) * .01) * aiMul(p, 'atk', .4, 1.8);         // AI 打手出界的偏好（攔網跳起來時）
export const aiJumpServeChance = p => (.15 + p.st.pow * .04) * aiMul(p, 'srv', .1, 2.4);        // AI 選跳發的機率

// ── 彈跳 jmp ──
export const jumpHeight = st => .62 + st.jmp * .045;               // 起跳高度（公尺）；建立球員時算一次
export const jumpHeightTop = st => .62 + Math.min(10, st.jmp) * .045 + Math.max(0, st.jmp - 10) * .03;   // 能力可以超過 10 的時候用這個（王牌、修羅）：10 以上每點只加 .03
export const passReachUp = p => .65 + (p.st.jmp + X(p, 'air')) * .02;              // 空中碰球的可及範圍

// ── 速度 spd ──
export const runSpeedBase = p => 5.2 + (p.st.spd + X(p, 'run')) * .34;             // 跑速基礎（公尺／秒）

// ── 接球 rcv ──
export const diveReachMul = p => 1.05 + (p.st.rcv + X(p, 'reach')) * .025;           // 飛撲中的碰球範圍倍率
export const passReach = p => .9 + (p.st.rcv + X(p, 'reach')) * .035;                // 接球可及範圍
export const passMissMul = p => 1.3 - (p.st.rcv + X(p, 'pass')) * .06;              // 接球失誤率倍率（越高越不會漏接）
export const digAbsorb = p => (p.st.rcv + X(p, 'dig')) * .025;                     // 接扣球的品質加成（化解球速）
export const floatResist = p => (p.st.rcv + X(p, 'pass')) * .02;                    // 接飄球的品質加成
export const diveRange = p => 4.2 + (p.st.rcv + X(p, 'dive')) * .06;                // 真人飛撲的最遠距離
export const aiDiveRange = p => (3.6 + (p.st.rcv + X(p, 'dive')) * .06) * tg('dive') * (D(p).dive ?? 1);              // AI 決定飛撲的距離
export const diveSpeedCap = p => (6.5 + (p.st.rcv + X(p, 'dive')) * .15) * (D(p).dive ?? 1);             // 飛撲最高速度

// ── 舉球 set ──
export const setErrMul = p => 1.3 - (p.st.set + X(p, 'acc')) * .05;                // 舉球誤差倍率

// ── 攔網 blk ──
export const blockHalfWidth = p => .3 + (p.st.blk + X(p, 'wall')) * .022;           // 攔網手臂矩形的半寬
export const blockReach = p => .04 + (p.st.blk + X(p, 'wall')) * .015;              // 攔網手往球移動的距離
export const blockStrengthBase = p => (p.st.blk + X(p, 'stuff')) * .8;               // 攔網力量（對攻擊力判定）基礎
export const aiBlockReadErr = p => .9 - (p.st.blk + X(p, 'read')) * .05;            // AI 讀攻擊方向的誤差
export const aiBlockJumpMul = p => (1.12 + p.st.blk * .025) * aiMul(p, 'blk', .35, 1.35);         // AI 起跳攔網的機率倍率（×難度 blk .75：攔網 5 約 93%，以前約 66%，太常不跳）
export const aiBlockTimingSpread = p => .34 - (p.st.blk + X(p, 'read')) * .022;     // AI 起跳時機的誤差

// ── 綜合 ──
export const aiTouchSkill = (p, k) => (k === 'air' ? p.st.pow : k === 'over' ? p.st.set : p.st.rcv) * .035; // AI 碰球品質：空中看力量、高手傳球看舉球、其他看接球
export const attackIQ = p => (p.st.pow + p.st.jmp) / 20;           // AI 攻手讀攔網的能力（之後再夾在 .3–1.1）
