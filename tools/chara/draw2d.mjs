// 原創角色 2D 設定圖：照設定卡（cards.mjs）用程式畫成 SVG（Q 版約 2.6 頭身、粗描邊、兩階明暗），輸出 art/originals/<id>.svg 和總表 sheet.html。
//   node tools/chara/draw2d.mjs
import fs from 'node:fs';
import { CARDS, TEAM } from './cards.mjs';
const OL = '#3b2a3c', SW = 4.5;
const st = (fill, extra = '') => `fill="${fill}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="round" ${extra}`;
const sh = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); };
function eye(c, cx, side) { const s = c.eyeStyle, rx = 17, ry = s === 'sharp' ? 19 : 23, id = c.id + (side > 0 ? 'R' : 'L');
  const lidY = s === 'calm' ? -ry * .45 : s === 'sharp' ? -ry * .7 : -ry, tilt = s === 'sharp' ? -side * 7 : s === 'calm' ? 0 : -side * 2;
  return `<g transform="translate(${cx} 188) rotate(${tilt})">
  <clipPath id="ec${id}"><path d="M${-rx} ${ry} L${-rx} ${lidY + 6} Q0 ${lidY - 6} ${rx} ${lidY + 6} L${rx} ${ry} Z"/></clipPath>
  <ellipse rx="${rx}" ry="${ry}" fill="#fff" clip-path="url(#ec${id})"/>
  <g clip-path="url(#ec${id})"><ellipse cx="${side * -1.5}" cy="2" rx="${rx - 3}" ry="${ry - 2}" fill="url(#ig${c.id})"/><ellipse cx="${side * -1.5}" cy="4" rx="6.5" ry="9" fill="${sh(c.eye2, .45)}"/>
  <ellipse cx="${-5 + side * -1.5}" cy="-8" rx="5.2" ry="6.5" fill="#fff"/><circle cx="${6 + side * -1.5}" cy="9" r="2.8" fill="#fff" opacity=".9"/><path d="M${-rx} ${lidY + 6} Q0 ${lidY - 6} ${rx} ${lidY + 6} L${rx} ${lidY + 12} Q0 ${lidY + 2} ${-rx} ${lidY + 12}Z" fill="${OL}" opacity=".18"/></g>
  <path d="M${-rx - 3} ${lidY + 9} Q0 ${lidY - 9} ${rx + 3} ${lidY + 7}" fill="none" stroke="${OL}" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M${side * (rx + 2)} ${lidY + 7} l${side * 5} -5" fill="none" stroke="${OL}" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M${-rx + 5} ${ry - 1} Q0 ${ry + 3} ${rx - 5} ${ry - 1}" fill="none" stroke="${OL}" stroke-width="2" stroke-linecap="round" opacity=".55"/></g>`; }
function brow(c, cx, side) { const y = c.eyeStyle === 'calm' ? 158 : 152, t = c.brow === 'up' ? side * 6 : c.brow === 'down' ? -side * 9 : 0;
  return `<path d="M${cx - 14} ${y + (side > 0 ? -t : t) / 2} Q${cx} ${y - 5} ${cx + 14} ${y + (side > 0 ? t : -t) / 2}" fill="none" stroke="${sh(c.hair2, .75)}" stroke-width="4.5" stroke-linecap="round"/>`; }
function mouth(c) { const y = 226;
  if (c.mouth === 'open') return `<path d="M184 ${y - 3} Q200 ${y - 7} 216 ${y - 3} Q214 ${y + 17} 200 ${y + 17} Q186 ${y + 17} 184 ${y - 3}Z" ${st('#8c2f3f')}/><path d="M190 ${y + 9} Q200 ${y + 3} 210 ${y + 9} Q206 ${y + 15} 200 ${y + 15} Q194 ${y + 15} 190 ${y + 9}Z" fill="#ff8f9c"/>`;
  if (c.mouth === 'cat') return `<path d="M186 ${y} Q193 ${y + 9} 200 ${y} Q207 ${y + 9} 214 ${y}" fill="none" stroke="${OL}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (c.mouth === 'grin') return `<path d="M182 ${y - 2} Q200 ${y + 2} 220 ${y - 5} Q214 ${y + 13} 198 ${y + 12} Q186 ${y + 11} 182 ${y - 2}Z" ${st('#fff')}/><path d="M190 ${y + 9} L212 ${y + 6}" stroke="${OL}" stroke-width="1.6" opacity=".4"/>`;
  return `<path d="M188 ${y} Q200 ${y + 9} 212 ${y}" fill="none" stroke="${OL}" stroke-width="3.8" stroke-linecap="round"/>`; }
function hairBack(c) { const f = c.hair, d = c.hair2;
  if (c.hairStyle === 'bob') return `<path d="M98 180 C86 96 150 58 200 58 C250 58 314 96 302 180 C306 222 296 262 276 268 L124 268 C104 262 94 222 98 180Z" ${st(d)}/>`;
  if (c.hairStyle === 'ponytail') return `<path d="M262 84 C320 60 352 110 338 176 C332 226 312 270 322 318 C296 300 284 262 290 214 C294 170 292 124 262 84Z" ${st(f)}/><path d="M300 110 C322 140 316 200 306 250" fill="none" stroke="${d}" stroke-width="6" stroke-linecap="round" opacity=".7"/><path d="M100 178 C90 98 150 60 200 60 C250 60 310 98 300 178 L296 214 L104 214Z" ${st(d)}/>`;
  if (c.hairStyle === 'twin') return [-1, 1].map(s => `<path d="M${200 + s * 92} 128 C${200 + s * 150} 120 ${200 + s * 168} 190 ${200 + s * 150} 250 C${200 + s * 140} 290 ${200 + s * 150} 318 ${200 + s * 128} 338 C${200 + s * 106} 310 ${200 + s * 104} 262 ${200 + s * 112} 222 C${200 + s * 116} 190 ${200 + s * 110} 160 ${200 + s * 92} 128Z" ${st(f)}/><path d="M${200 + s * 132} 160 C${200 + s * 146} 200 ${200 + s * 130} 260 ${200 + s * 128} 300" fill="none" stroke="${d}" stroke-width="6" stroke-linecap="round" opacity=".7"/>`).join('') + `<path d="M100 178 C90 98 150 60 200 60 C250 60 310 98 300 178 L296 210 L104 210Z" ${st(d)}/>`;
  // spiky：兩側往外翹的髮尾
  return `<path d="M100 186 C86 100 150 56 200 56 C250 56 314 100 300 186 L310 198 L298 214 L308 232 L288 242 L112 242 L92 232 L102 214 L90 198Z" ${st(d)}/>`; }
function hairFront(c) { const f = c.hair, d = c.hair2; let p, extra = '';
  const cap = 'M102 190 C92 104 150 62 200 62 C250 62 308 104 298 190';
  if (c.hairStyle === 'bob') { p = `${cap} C300 214 296 236 286 250 C278 226 278 196 270 160 C262 178 250 186 234 170 C226 184 208 188 194 168 C184 186 164 188 150 168 C140 182 128 180 124 160 C120 196 122 226 114 250 C104 236 100 214 102 190Z`; }
  else if (c.hairStyle === 'ponytail') { p = `${cap} C298 200 294 206 288 212 C286 190 280 170 268 150 C250 160 236 150 226 128 C214 156 190 168 160 160 C170 150 174 140 174 130 C150 152 126 160 116 212 C106 206 102 200 102 190Z`; }
  else if (c.hairStyle === 'twin') { p = `${cap} C298 204 292 212 286 216 C284 196 278 176 268 158 C258 176 240 180 228 164 C218 182 196 184 186 164 C176 182 156 182 146 164 C136 176 124 176 120 160 C116 180 116 200 114 216 C108 212 102 204 102 190Z`; }
  else { p = `${cap} L290 204 L276 164 L262 190 L246 150 L230 184 L212 144 L196 186 L176 148 L160 188 L142 156 L128 196 L118 170 L110 206Z`; }
  if (c.extra === 'ahoge') extra += `<path d="M196 66 C186 34 210 18 236 30 C218 32 208 44 208 66Z" ${st(f)}/>`;
  if (c.extra === 'clip') extra += `<g transform="translate(262 150) rotate(-18)"><rect x="-16" y="-4" width="32" height="8" rx="4" ${st('#ffd23f', 'stroke-width="3"')}/><rect x="-16" y="8" width="32" height="8" rx="4" ${st('#ffd23f', 'stroke-width="3"')}/></g>`;
  if (c.extra === 'band') extra += `<path d="M106 150 C130 104 270 104 294 150 L292 164 C268 120 132 120 108 164Z" ${st('#ff7a2f', 'stroke-width="3.5"')}/>`;
  if (c.extra === 'ribbon') extra += [-1, 1].map(s => `<g transform="translate(${200 + s * 96} 124) scale(${s} 1)"><path d="M0 0 L26 -18 L30 6 Z" ${st('#fff', 'stroke-width="3.5"')}/><path d="M0 0 L22 22 L2 26 Z" ${st('#fff', 'stroke-width="3.5"')}/><circle r="7" ${st('#ffd23f', 'stroke-width="3.5"')}/></g>`).join('');
  return `<path d="${p}" ${st(f)}/><path d="M138 108 C160 84 220 76 262 100" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".38"/><path d="M150 122 C170 106 200 100 226 106" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".3"/>${extra}`; }
function arm(c, side) { const sx = 200 + side * 52, sy = 276, sk = c.skin, P = c.pose; let ex, ey, hx, hy;   // 肩 → 肘 → 手
  if (P === 'fist' && side > 0) { ex = sx + 34; ey = sy - 6; hx = sx + 40; hy = sy - 56; }
  else if (P === 'peace' && side > 0) { ex = sx + 34; ey = sy + 6; hx = sx + 44; hy = sy - 44; }
  else if (P === 'block') { ex = sx + side * 26; ey = sy - 30; hx = sx + side * 30; hy = sy - 86; }
  else if (P === 'ball' && side < 0) { ex = sx - 22; ey = sy + 40; hx = sx + 2; hy = sy + 70; }
  else { ex = sx + side * 20; ey = sy + 40; hx = sx + side * 24; hy = sy + 82; }
  let hand = `<circle cx="${hx}" cy="${hy}" r="13" ${st(sk)}/>`;
  if (P === 'peace' && side > 0) hand = `<path d="M${hx - 5} ${hy - 6} l-8 -26 M${hx + 4} ${hy - 7} l8 -26" stroke="${OL}" stroke-width="15" stroke-linecap="round"/><path d="M${hx - 5} ${hy - 6} l-8 -26 M${hx + 4} ${hy - 7} l8 -26" stroke="${sk}" stroke-width="7" stroke-linecap="round"/>` + hand;
  return `<path d="M${sx} ${sy} L${ex} ${ey} L${hx} ${hy}" fill="none" stroke="${OL}" stroke-width="31" stroke-linecap="round" stroke-linejoin="round"/><path d="M${sx} ${sy} L${ex} ${ey} L${hx} ${hy}" fill="none" stroke="${sk}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${sx} ${sy} L${sx + (ex - sx) * .55} ${sy + (ey - sy) * .55}" fill="none" stroke="${OL}" stroke-width="37" stroke-linecap="round"/><path d="M${sx} ${sy} L${sx + (ex - sx) * .55} ${sy + (ey - sy) * .55}" fill="none" stroke="${TEAM.jersey}" stroke-width="28" stroke-linecap="round"/><path d="M${sx + (ex - sx) * .5} ${sy + (ey - sy) * .5} L${sx + (ex - sx) * .55} ${sy + (ey - sy) * .55}" fill="none" stroke="${TEAM.panel}" stroke-width="28" stroke-linecap="butt"/>${hand}`; }
function body(c) { const T = TEAM, legs = [-1, 1].map(s => { const x = 200 + s * 24; return `<path d="M${x} 396 L${x + s * 3} 470" fill="none" stroke="${OL}" stroke-width="35" stroke-linecap="round"/><path d="M${x} 396 L${x + s * 3} 470" fill="none" stroke="${c.skin}" stroke-width="26" stroke-linecap="round"/>
    <rect x="${x + s * 2 - 16}" y="424" width="32" height="24" rx="9" ${st(T.pad)}/><rect x="${x + s * 3 - 14}" y="462" width="28" height="18" rx="4" ${st('#fff', 'stroke-width="3.5"')}/>
    <path d="M${x + s * 3 - 17} 478 h34 q${s > 0 ? 12 : 4} 2 ${s > 0 ? 12 : 4} 14 q0 8 -8 8 h-${s > 0 ? 34 : 34} q-8 0 -8 -8 q0 -12 ${s > 0 ? 4 : 12} -14z" ${st(T.shoe)}/><path d="M${x + s * 3 - 20} 496 h42" stroke="${T.shoeTrim}" stroke-width="5" stroke-linecap="round"/>`; }).join('');
  const torso = `<path d="M150 262 Q200 250 250 262 L258 300 Q252 340 246 372 L154 372 Q148 340 142 300Z" ${st(T.jersey)}/>
  <path d="M150 262 L142 300 Q148 340 154 372 L168 372 Q160 330 162 262Z M250 262 L258 300 Q252 340 246 372 L232 372 Q240 330 238 262Z" fill="${T.panel}"/>
  <path d="M180 256 Q200 276 220 256" fill="none" stroke="${T.trim}" stroke-width="7" stroke-linecap="round"/>
  <text x="200" y="336" text-anchor="middle" font-family="'Arial Black',Impact,sans-serif" font-size="44" font-weight="900" fill="${T.trim}">${c.num}</text>
  <path d="M150 262 Q200 250 250 262 L258 300 Q252 340 246 372 L154 372 Q148 340 142 300Z" fill="none" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
  <path d="M152 366 L248 366 L256 410 L206 414 L200 398 L194 414 L144 410Z" ${st(T.shorts)}/><path d="M146 404 L194 408 M206 408 L254 404" stroke="${T.panel}" stroke-width="4" stroke-linecap="round"/>`;
  const ball = c.pose === 'ball' ? `<g transform="translate(140 352)"><circle r="34" ${st('#fff8e8')}/><path d="M-34 0 Q0 -22 34 0 M-24 -24 Q4 0 -18 30 M24 -24 Q-2 4 20 28" fill="none" stroke="#f2b632" stroke-width="5" stroke-linecap="round"/><path d="M-30 14 Q0 -6 30 14" fill="none" stroke="#3a67c9" stroke-width="5" stroke-linecap="round"/><circle r="34" fill="none" stroke="${OL}" stroke-width="${SW}"/></g>` : '';
  return legs + (c.pose === 'ball' ? arm(c, 1) + torso + ball + arm(c, -1) : arm(c, -1) + arm(c, 1) + torso); }
function head(c) { return `<ellipse cx="108" cy="196" rx="12" ry="16" ${st(c.skin)}/><ellipse cx="292" cy="196" rx="12" ry="16" ${st(c.skin)}/>
  <path d="M106 176 C106 110 150 86 200 86 C250 86 294 110 294 176 C294 222 256 256 200 258 C144 256 106 222 106 176Z" ${st(c.skin)}/>
  <path d="M118 214 C140 250 180 258 200 258 C236 258 274 240 288 204 C272 232 240 246 200 246 C164 246 136 236 118 214Z" fill="${sh(c.skin, .9)}" opacity=".7"/>
  <ellipse cx="142" cy="216" rx="15" ry="8" fill="#ff8fa3" opacity=".5"/><ellipse cx="258" cy="216" rx="15" ry="8" fill="#ff8fa3" opacity=".5"/>
  ${eye(c, 160, -1)}${eye(c, 240, 1)}${brow(c, 160, -1)}${brow(c, 240, 1)}${mouth(c)}`; }
export function drawChar(c, { bg = true } = {}) { const k = c.h, ty = 560 - 540 * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 560" width="400" height="560">
<defs><linearGradient id="ig${c.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.eye2}"/><stop offset=".55" stop-color="${c.eye}"/><stop offset="1" stop-color="${sh(c.eye, 1.25)}"/></linearGradient>
<radialGradient id="bg${c.id}" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="${sh(c.hair, 1.3)}" stop-opacity=".55"/><stop offset="1" stop-color="${c.hair}" stop-opacity=".12"/></radialGradient></defs>
${bg ? `<rect width="400" height="560" rx="26" fill="#fffaf3"/><rect width="400" height="560" rx="26" fill="url(#bg${c.id})"/>` : ''}
<ellipse cx="200" cy="536" rx="${92 * k}" ry="12" fill="#000" opacity=".12"/>
<g transform="translate(${200 - 200 * k} ${ty}) scale(${k})">${hairBack(c)}${body(c)}${head(c)}${hairFront(c)}</g></svg>`; }
if (process.argv[1] && process.argv[1].endsWith('draw2d.mjs')) {
  fs.mkdirSync('art/originals', { recursive: true });
  for (const c of CARDS) fs.writeFileSync(`art/originals/${c.id}.svg`, drawChar(c));
  const html = `<!doctype html><meta charset="utf-8"><title>原創角色設定圖（暫時版）</title><style>body{margin:0;background:#201a2b;color:#fff;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif;padding:28px}h1{font-size:26px;margin:0 0 4px}p{opacity:.75;margin:0 0 22px}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:22px}.c{background:#2c2440;border-radius:22px;padding:14px;text-align:center}.c svg{width:100%;height:auto;display:block}.n{font-size:28px;font-weight:900;margin-top:10px}.n small{font-size:13px;opacity:.6;margin-left:8px;letter-spacing:2px}.r{color:#ffb866;font-weight:700}.q{opacity:.8;margin-top:4px}</style>
<h1>原創角色設定圖</h1><p>暫時版：照設定卡用程式畫的 2D 設定圖，挑定之後照同一張卡做 3D 模型。</p><div class="g">${CARDS.map(c => `<div class="c">${drawChar(c)}<div class="n">${c.name}<small>${c.kana}　#${c.num}</small></div><div class="r">${c.role}</div><div class="q">「${c.line}」</div></div>`).join('')}</div>`;
  fs.writeFileSync('art/originals/sheet.html', html); console.log('寫出 art/originals/（' + CARDS.map(c => c.id).join('、') + '、sheet.html）');
}
