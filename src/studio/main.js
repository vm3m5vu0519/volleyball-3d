// 角色工作室進入點（獨立網頁 dist/studio.html）
// 第 0 期：檢視內建角色或本機 VRM、跑遊戲相容檢查。之後的分期見 docs/studio-design.md。
// 只用 core／data 層和 studio 自己的檔案；遊戲本體的 view 模組要等第 1 期整理成可共用之後再接。
import { BUILTIN } from '../data/skins.js';
import { checkModel, readVrm } from './check.js';
import { initWorkshop } from './workshop.js';
import { initStoryEditor } from './storyEditor.js';

const T = window.THREE;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 3D 檢視 ----------
const view = $('view');
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputEncoding = T.sRGBEncoding;
view.prepend(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0x1a2233);
scene.add(new T.HemisphereLight(0xffffff, 0x445566, 0.9));
const sun = new T.DirectionalLight(0xffffff, 0.8); sun.position.set(2, 4, 3); scene.add(sun);
const grid = new T.GridHelper(4, 8, 0x4fa3ff, 0x2a3550); scene.add(grid);
const cam = new T.PerspectiveCamera(35, 1, 0.05, 100);
const orbit = { yaw: 0, pitch: 0.15, dist: 3.6, ty: 0.9 };
let model = null, drag = null;

function placeCam() {
  const { yaw, pitch, dist, ty } = orbit;
  cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
  cam.lookAt(0, ty, 0);
}
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix();
}
view.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => {
  if (!drag) return;
  orbit.yaw -= (e.clientX - drag.x) * 0.01;
  orbit.pitch = Math.max(-0.6, Math.min(1.2, orbit.pitch + (e.clientY - drag.y) * 0.01));
  drag = { x: e.clientX, y: e.clientY };
});
view.addEventListener('pointerup', () => { drag = null; });
view.addEventListener('wheel', e => { e.preventDefault(); orbit.dist = Math.max(0.8, Math.min(10, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
window.addEventListener('resize', resize);
(function loop() { placeCam(); renderer.render(scene, cam); requestAnimationFrame(loop); })();
resize();

// ---------- 載入與檢查 ----------
const msg = t => { $('msg').textContent = t || ''; };

function measure(root) {
  let tris = 0, maxTex = 0;
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    for (const m of [].concat(o.material || [])) for (const k in m) {
      const t = m[k];
      if (t && t.isTexture && t.image && !seen.has(t)) { seen.add(t); maxTex = Math.max(maxTex, t.image.width || 0, t.image.height || 0); }
    }
  });
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root);
  return { tris: Math.round(tris), maxTex, height: box.max.y - box.min.y, box };
}

function show(name, json, stats) {
  const v = readVrm(json);
  const meta = v.meta || {};
  $('info').innerHTML = [
    ['名稱', meta.title || meta.name || name],
    ['作者', meta.author || (meta.authors && meta.authors.join('、')) || '—'],
    ['人形骨頭', Object.keys(v.bones).length + ' 根'],
  ].map(([k, x]) => `<div><span class="sub">${k}</span>　${esc(x)}</div>`).join('');
  const icon = { ok: '✓', warn: '⚠', bad: '✗' };
  $('check').innerHTML = checkModel(json, stats).map(c => `<div class="ck ${c.lv}"><b>${icon[c.lv]}</b><span>${esc(c.t)}</span></div>`).join('');
}

function loadBuffer(buf, name) {
  msg('解析中…');
  new T.GLTFLoader().parse(buf, '', g => {
    if (model) scene.remove(model);
    model = g.scene;
    // VRM 0.x 面向 -Z，轉過來面對鏡頭
    if (readVrm(g.parser.json).ver === '0.x') model.rotation.y = Math.PI;
    scene.add(model);
    const st = measure(model);
    model.position.y -= st.box.min.y;
    orbit.ty = st.height * 0.55; orbit.dist = Math.max(2, st.height * 2.2);
    show(name, g.parser.json, { ...st, bytes: buf.byteLength });
    curName = (readVrm(g.parser.json).meta || {}).title || name;
    msg(name);
  }, e => { msg('載入失敗：' + (e && e.message || e)); });
}

async function loadUrl(url, name) {
  msg('下載中…');
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    loadBuffer(await r.arrayBuffer(), name);
  } catch (e) { msg('下載失敗（要用網址開啟，不能直接雙擊檔案）：' + e.message); }
}

// 內建角色清單
const list = $('list');
BUILTIN.forEach(b => {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<div class="t">${esc(b.name)}</div><div class="sub">${esc(b.credit || '')}</div>`;
  row.onclick = () => { list.querySelectorAll('.row').forEach(x => x.classList.toggle('on', x === row)); loadUrl(b.url, b.name); };
  list.appendChild(row);
});

// 本機檔案：選檔或拖進畫面
const readFile = f => f.arrayBuffer().then(b => loadBuffer(b, f.name));
$('file').onchange = e => { const f = e.target.files[0]; if (f) readFile(f); };
const drop = $('drop');
view.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('on'); });
view.addEventListener('dragleave', () => drop.classList.remove('on'));
view.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('on'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });
$('tpose').onclick = () => { if (model) model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.pose(); }); };

// 繪圖工坊：特寫＝目前畫面（畫完馬上讀，才讀得到內容）
let curName = '';
const workshop = initWorkshop(() => { try { placeCam(); renderer.render(scene, cam); return renderer.domElement.toDataURL('image/jpeg', 0.9); } catch (e) { return null; } }, () => curName);

// 給測試用
window.__studio = { loadUrl, checkModel, BUILTIN, workshop };

initStoryEditor();   // 劇情編輯器（暫時版）
