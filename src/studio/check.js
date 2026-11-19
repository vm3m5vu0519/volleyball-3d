// 角色模型的遊戲相容檢查（純函式，不碰畫面，Node 也能跑）
// 輸入：glTF JSON（含 VRM 擴充）＋從場景量到的數字；輸出：檢查項目清單。
// 門檻定在 docs/studio-design.md §3，改這裡要同步改文件。

// 遊戲動作一定要用到的骨頭（對應 src/view/character/vrm.js 的 NEED，VRM 名稱）
export const NEED_VRM = ['hips', 'spine', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand',
  'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
// 有的話動作會比較自然
export const NICE_VRM = ['neck', 'head', 'leftShoulder', 'rightShoulder', 'leftToes', 'rightToes', 'chest'];

export const LIMITS = {
  tris: { warn: 70000, bad: 150000 },     // 三角形數（場上同時 8～12 人）
  mb: { warn: 15, bad: 40 },              // 檔案大小（MB）
  tex: { warn: 2048, bad: 4096 },         // 最大貼圖邊長
  height: { min: 1.2, max: 2.3 },         // 身高（公尺）
};

// 讀 VRM 版本、人形骨頭、作者與授權
export function readVrm(json) {
  const ex = (json && json.extensions) || {};
  const bones = {};
  let ver = null, meta = null;
  if (ex.VRMC_vrm) {
    ver = '1.0'; meta = ex.VRMC_vrm.meta || null;
    const hb = (ex.VRMC_vrm.humanoid && ex.VRMC_vrm.humanoid.humanBones) || {};
    for (const k in hb) if (hb[k] && hb[k].node != null) bones[k] = hb[k].node;
  } else if (ex.VRM) {
    ver = '0.x'; meta = ex.VRM.meta || null;
    for (const b of (ex.VRM.humanoid && ex.VRM.humanoid.humanBones) || []) if (b && b.node != null) bones[b.bone] = b.node;
  }
  return { ver, bones, meta };
}

export function licenseText(ver, meta) {
  if (!meta) return '沒有寫';
  if (ver === '0.x') return [meta.licenseName, meta.commercialUssageName && '商用：' + meta.commercialUssageName].filter(Boolean).join('，') || '沒有寫';
  return [meta.licenseUrl, meta.commercialUsage && '商用：' + meta.commercialUsage].filter(Boolean).join('，') || '沒有寫';
}

// stats：{ tris, bytes, maxTex, height }
export function checkModel(json, stats) {
  const out = [];
  const add = (lv, t) => out.push({ lv, t });
  const v = readVrm(json);
  if (!v.ver) add('bad', '不是 VRM（沒有人形骨架資料）。GLB 要先轉成 VRM 才能直接用。');
  else add('ok', 'VRM ' + v.ver);
  if (v.ver) {
    const miss = NEED_VRM.filter(b => !(b in v.bones));
    if (miss.length) add('bad', '缺少必要骨頭：' + miss.join('、'));
    else add('ok', '必要骨頭齊全（' + NEED_VRM.length + ' 根）');
    const nice = NICE_VRM.filter(b => !(b in v.bones));
    if (nice.length) add('warn', '缺少建議骨頭：' + nice.join('、'));
  }
  const lim = (val, L, fmt, what) => add(val > L.bad ? 'bad' : val > L.warn ? 'warn' : 'ok', what + ' ' + fmt(val));
  if (stats.tris != null) lim(stats.tris, LIMITS.tris, n => n.toLocaleString(), '三角形');
  if (stats.bytes != null) lim(stats.bytes / 1048576, LIMITS.mb, n => n.toFixed(1) + ' MB', '檔案');
  if (stats.maxTex != null) lim(stats.maxTex, LIMITS.tex, n => n + ' px', '最大貼圖');
  if (stats.height != null) {
    const h = stats.height, H = LIMITS.height;
    add(h < H.min || h > H.max ? 'warn' : 'ok', '身高 ' + h.toFixed(2) + ' m' + (h < H.min || h > H.max ? '（單位可能不是公尺）' : ''));
  }
  if (v.ver) add(v.meta ? 'ok' : 'warn', '授權：' + licenseText(v.ver, v.meta));
  return out;
}
