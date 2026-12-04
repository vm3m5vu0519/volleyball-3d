// 學出來的決策（2026-12-04 使用者：要訓練「好玩的電腦」、之後做成全國大賽的影子王牌和徒弟隊友，見 docs/tournament-design.md「學出來的王牌和隊友」）。
// 這裡只是插座：有人把決策函式放進 POLICY，電腦球員的扣球落點、發球落點就照它決定；沒放（預設）時遊戲完全照舊。
//   POLICY.atk(p,B)   回傳 {k:'power'|'tip', d, z} 或 null（照原本的）；p 攻手、B 攔網狀況（actions/block.js blockRead）
//   POLICY.srv(p)     回傳 {d, z} 或 null
//   POLICY.who(p)     哪些球員照它（預設 null＝全部電腦）
// 訓練在 tests/node/rl/（不進遊戲），訓練好的權重之後放 data/。
export const POLICY={atk:null,srv:null,who:null};
export const polOn=(p,k)=>!!POLICY[k]&&!!p&&!p.human&&(!POLICY.who||POLICY.who(p));
