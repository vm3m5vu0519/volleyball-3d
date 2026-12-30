// Keyboard state by physical key, so it also works while a Chinese input method is on. Every key is on screen too and can be held with a finger.
const MOVE = [['KeyQ', 'Q', '鏡頭左轉'], ['KeyW', 'W', '前進'], ['KeyE', 'E', '鏡頭右轉'], ['KeyA', 'A', '往左'], ['KeyS', 'S', '後退'], ['KeyD', 'D', '往右']]
const ACTS = [['ShiftLeft', 'Shift', '跑步'], ['Space', '空白鍵', '跳躍'], ['KeyJ', 'J', '墊球'], ['KeyK', 'K', '托球'], ['KeyL', 'L', '扣球'], ['KeyU', 'U', '發球'], ['KeyH', 'H', '攔網'], ['KeyN', 'N', '雙手魚躍'], ['KeyM', 'M', '魚躍滾翻'], ['KeyB', 'B', '單手貼地'], ['KeyI', 'I', '指尖轉球'], ['KeyO', 'O', '歡呼'], ['KeyP', 'P', '招牌姿勢'], ['KeyT', 'T', '慢動作'], ['KeyR', 'R', '回到起點'], ['Escape', 'Esc', '離開']]
const ALIAS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', ShiftRight: 'ShiftLeft' }
export function makeKeys(panel, toggle, press) {
  const down = new Set(), touch = new Set(), caps = {}, names = {}, paint = c => { const b = caps[ALIAS[c] || c]; if (b) b.classList.toggle('down', [...down, ...touch].some(k => (ALIAS[k] || k) === (ALIAS[c] || c))) }
  const hit = c => { const r = press(c); if (c === 'KeyT') caps.KeyT.setAttribute('aria-pressed', r) }
  const cap = ([c, k, n], cls) => {
    const b = document.createElement('button'), kb = document.createElement('kbd'), t = document.createElement('span'); b.type = 'button'; b.className = cls; kb.textContent = k; t.textContent = n; b.append(kb, t); caps[c] = b; names[c] = t
    // on a touch screen running is a switch, because two thumbs are already busy
    b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (c === 'ShiftLeft') touch.has(c) ? touch.delete(c) : touch.add(c); else { touch.add(c); hit(c) } paint(c) }
    b.onpointerup = b.onpointercancel = () => { if (c !== 'ShiftLeft') touch.delete(c); paint(c) }; b.oncontextmenu = e => e.preventDefault(); b.onclick = e => { if (e.detail === 0) { hit(c) } }; return b
  }
  const pad = document.createElement('div'), acts = document.createElement('div'), note = document.createElement('p'); pad.className = 'pad'; acts.className = 'acts'; pad.append(...MOVE.map(k => cap(k, 'cap'))); acts.append(...ACTS.map(k => cap(k, 'row'))); note.textContent = '先點一下畫面，鍵盤才會有反應'; panel.append(note, pad, acts)
  const focus = () => { note.hidden = document.hasFocus() || !matchMedia('(hover:hover)').matches }; const clear = () => { const l = [...down]; down.clear(); l.forEach(paint); focus() }
  const open = v => { panel.hidden = !v; toggle.setAttribute('aria-pressed', v); if (!v) { touch.clear(); for (const c in caps) paint(c) } }; toggle.onclick = () => open(panel.hidden); open(matchMedia('(hover:hover) and (min-width:700px) and (min-height:560px)').matches)
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    const c = e.code, t = e.target, slider = t.tagName === 'INPUT', btn = t.tagName === 'BUTTON'
    if (!caps[ALIAS[c] || c] || slider && c.startsWith('Arrow') || btn && c === 'Space') return
    e.preventDefault(); if (e.repeat || down.has(c)) return; down.add(c); paint(c); hit(c)
  })
  addEventListener('keyup', e => { down.delete(e.code); paint(e.code) }); addEventListener('blur', clear); addEventListener('focus', focus); document.addEventListener('visibilitychange', clear); focus()
  // a button that was clicked with the mouse gives the space bar back
  addEventListener('click', e => { if (e.detail > 0 && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur() }); addEventListener('pointerdown', () => { window.focus(); setTimeout(focus, 50) })
  return { name: (c, n) => { names[c].textContent = n }, on: (...c) => c.some(k => down.has(k) || touch.has(k)), down, touch }
}
