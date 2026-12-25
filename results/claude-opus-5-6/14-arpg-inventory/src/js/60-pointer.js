/* 마우스와 터치. 마우스는 끌거나 눌러서 집고, 손가락은 끌면 바로 집힌다. */
function setDev(d) {
  if (V.dev === d) return; const was = V.dev; V.dev = d; app.dataset.dev = d === 'key' ? 'mouse' : d;
  if (V.held && (d === 'pad' || d === 'key')) { V.held.follow = 'cell'; if (!V.at || V.at.type === 'el') { const f = V.held.from[V.held.primary]; V.at = f.c === 'eq' ? { type: 'slot', slot: f.slot } : { type: 'grid', c: f.c, x: f.x, y: f.y }; replan(); } }
  drawBar(); drawFocus(); drawTag();
}
const Pointer = {
  press: null, last: null, lasso: null, spring: null,
  hit(x, y) {
    const e = document.elementFromPoint(x, y), slot = e && e.closest('.slot'), tab = e && e.closest('.tabs [data-tab]'), pane = e && e.closest('.panes [data-pane]');
    if (e && e.closest('#btnBasket')) return { type: 'basket' }; if (tab) return { type: 'tab', i: +tab.dataset.tab }; if (pane) return { type: 'pane', pane: pane.dataset.pane, el: pane };
    const z = e && e.closest('.zone'); if (z) return { type: 'zone', act: z.dataset.act, el: z };
    if (slot) return { type: 'slot', slot: slot.dataset.slot };
    const g = e && e.closest('.grid'); if (g) { const r = g.getBoundingClientRect(), c = g.dataset.c, s = gridSize(c); return { type: 'grid', c, x: clamp(Math.floor((x - r.left) / V.c), 0, s.cols - 1), y: clamp(Math.floor((y - r.top) / V.c), 0, s.rows - 1), fx: (x - r.left) / V.c, fy: (y - r.top) / V.c }; }
    return null;
  },
  /* 든 물건이 놓일 칸: 손가락 밑이 아니라 물건이 보이는 자리로 계산한다 */
  heldTarget(x, y) {
    const h = V.held, raw = Pointer.hit(x, y); if (raw && raw.type !== 'grid' && raw.type !== 'slot') return raw;
    const yy = y - h.lift, cx = x + (h.W / 2 - h.gx) * V.c, cy = yy + (h.H / 2 - h.gy) * V.c; const at = h.lift ? Pointer.hit(x, yy) || raw : raw; if (at && at.type === 'slot') return at;
    for (const c of ['bag', stashId()]) { if (!isShown(c)) continue; const r = gridEl(c).getBoundingClientRect(), m = V.c * 0.6; if (cx < r.left - m || cx > r.right + m || cy < r.top - m || cy > r.bottom + m) continue; return { type: 'grid', c, x: Math.round((x - r.left) / V.c - h.gx), y: Math.round((yy - r.top) / V.c - h.gy) }; }
    return at && at.type !== 'grid' ? at : null;
  },
  retarget() { if (V.held && Pointer.last) Pointer.track(Pointer.last.x, Pointer.last.y); },
  track(x, y) {
    const t = Pointer.heldTarget(x, y), key = t && (t.type === 'tab' ? 't' + t.i : t.type === 'pane' ? 'p' + t.pane : t.type === 'zone' ? 'z' + t.act : null);
    $$('.spring').forEach((e) => e.classList.remove('spring')); $$('#bar .over').forEach((e) => e.classList.remove('over'));
    if (key !== Pointer.springKey) {
      clearTimeout(Pointer.spring); Pointer.springKey = key;
      if (t && t.type === 'tab') Pointer.spring = setTimeout(() => { Act.tab(t.i); Pointer.retarget(); }, 380); if (t && t.type === 'pane') Pointer.spring = setTimeout(() => { Act.pane(t.pane, true); Pointer.retarget(); }, 260);
      if (t && t.type === 'zone' && t.act === 'rotate') { Act.rotate(); }
    }
    if (t && t.type === 'zone') t.el.classList.add('over'); if (t && (t.type === 'tab' || t.type === 'pane')) (t.el || atEl(t)).classList.add('spring');
    Act.point(t && t.type === 'zone' ? (t.act === 'discard' ? { type: 'basket' } : null) : t && t.type === 'pane' ? null : t, x, y);
  },
  /* 반지는 결론 판에 왼쪽/오른쪽 단추가 있다. 판 쪽으로 곧장 가는 동안 스친 물건에 결론을 뺏기지 않게 한다. */
  hover(at, x, y) {
    const q = Pointer.path || { x, y }, id = V.subject, b = $('#p-ver').getBoundingClientRect(); Pointer.path = { x, y }; clearTimeout(Pointer.late);
    if (id && ITEMS[id].kind === 'ring' && S.loc[id].c !== 'eq' && itemAt(at) !== id && y > q.y && y < b.top) {
      const t = (b.top - y) / (y - q.y), hitX = x + (x - q.x) * t; if (hitX > b.left - 40 && hitX < b.right + 40) { Pointer.late = setTimeout(() => { if (!V.held) Act.setAt(at); }, 130); return; }
    }
    Act.setAt(at);
  },
  down(x, y, o = {}) {
    clearTimeout(Pointer.late);
    Pointer.last = { x, y }; if (o.touch && V.held) return; if (V.held) { if (o.button === 2) { Act.rotate(); return; } Pointer.placing = true; return; }
    const at = Pointer.hit(x, y); if (!at || !['grid', 'slot'].includes(at.type)) return; if (o.button === 2) return;
    const id = itemAt(at); if (id) { const e = els.get(id).getBoundingClientRect(), it = at.type === 'slot' ? [ITEMS[id].w, ITEMS[id].h] : dims(id, S.loc[id].r); Pointer.press = { id, x, y, at, ...o, gx: (x - e.left) / e.width * it[0], gy: (y - e.top) / e.height * it[1] }; if (o.touch) { Act.setAt(at); } }
    else if (at.type === 'grid' && !o.touch) Pointer.lasso = { x, y, add: o.shift || o.ctrl, base: new Set(V.sel) }; else if (o.touch && !V.multi) { V.sel.clear(); V.subject = null; V.at = null; marks(); drawVerdict(); drawBar(); }
  },
  move(x, y, o = {}) {
    Pointer.last = { x, y }; const p = Pointer.press;
    if (p && !V.held && Math.hypot(x - p.x, y - p.y) > (o.touch ? 9 : 5)) { Pointer.press = null; const ids = V.sel.has(p.id) ? [...V.sel] : [p.id]; Act.pick(ids, { primary: p.id, gx: p.gx, gy: p.gy, follow: 'pointer', mode: 'drag', px: x, py: y, lift: o.touch ? V.c * 1.15 : 0 }); drawBar(); }
    if (V.held) { Pointer.track(x, y); return; }
    if (Pointer.lasso) { Pointer.dragLasso(x, y); return; }
    if (p || o.touch) return; const at = Pointer.hit(x, y); if (at && ['grid', 'slot'].includes(at.type)) Pointer.hover({ type: at.type, c: at.c, x: at.x, y: at.y, slot: at.slot }, x, y); else if (V.at) { clearTimeout(Pointer.late); V.at = null; drawTag(); drawBar(); }
  },
  up(x, y, o = {}) {
    Pointer.last = { x, y }; const p = Pointer.press; Pointer.press = null; clearTimeout(Pointer.spring); Pointer.springKey = null;
    if (V.held) { if (V.held.mode === 'drag' || Pointer.placing) { Pointer.placing = false; Pointer.track(x, y); clearTimeout(Pointer.spring); Pointer.springKey = null; const t = Pointer.heldTarget(x, y); if (t && t.type === 'pane' && V.held.mode !== 'drag') return Act.pane(t.pane, true); Act.drop(); if (o.touch && V.at && V.at.type !== 'grid' && V.at.type !== 'slot') V.at = null; } $$('.spring').forEach((e) => e.classList.remove('spring')); return; }
    if (Pointer.lasso) { const moved = Pointer.lasso.on, add = Pointer.lasso.add; Pointer.lasso = null; V.lasso = false; $('#lasso').hidden = true; if (!moved && !add) V.sel.clear(); marks(); drawVerdict(); drawBar(); return; }
    if (!p) return;
    if (o.touch) { if (V.multi) Act.toggleSel(p.id); return; }
    if (p.ctrl) return Act.toggleSel(p.id); if (p.shift) return Act.send(V.sel.has(p.id) ? [...V.sel] : [p.id]);
    Act.pick(V.sel.has(p.id) ? [...V.sel] : [p.id], { primary: p.id, gx: p.gx, gy: p.gy, follow: 'pointer', px: x, py: y });
    Pointer.track(x, y);
  },
  cancel() { Pointer.press = null; clearTimeout(Pointer.spring); if (V.held && V.held.mode === 'drag') Act.cancel(); Pointer.lasso = null; V.lasso = false; $('#lasso').hidden = true; },
  dragLasso(x, y) {
    const l = Pointer.lasso, r = { left: Math.min(l.x, x), top: Math.min(l.y, y), right: Math.max(l.x, x), bottom: Math.max(l.y, y) }; if (!l.on && Math.hypot(x - l.x, y - l.y) < 6) return; l.on = V.lasso = true;
    const b = $('#lasso'); b.hidden = false; b.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px`; const next = l.add ? new Set(l.base) : new Set();
    for (const [id, e] of els) { if (S.loc[id].c === 'eq' || !e.offsetParent) continue; const q = e.getBoundingClientRect(), i = V.c * 0.2; if (q.left + i < r.right && q.right - i > r.left && q.top + i < r.bottom && q.bottom - i > r.top) next.add(id); }
    if (next.size !== V.sel.size) Sfx.play('move'); V.sel = next; marks(); drawVerdict(); drawBar();
  },
  bind() {
    const T = (e) => e.pointerType === 'touch' || e.pointerType === 'pen', fingers = new Map(); let main = null;
    document.addEventListener('pointerdown', (e) => {
      if (!e.isTrusted) return; Demo.poke(e); Sfx.boot(); const t = T(e); setDev(t ? 'touch' : 'mouse'); if (e.target.closest('#sheet,#demo,#padview,.toast,input')) return;
      if (t) { fingers.set(e.pointerId, 1); if (V.held && main != null && e.pointerId !== main) { Act.rotate(); e.preventDefault(); return; } if (main != null) return; main = e.pointerId; }
      if (e.target.closest('button') && !(V.held && e.target.closest('[data-tab],#btnBasket,[data-pane]'))) return;
      Pointer.down(e.clientX, e.clientY, { touch: t, button: e.button, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey });
    });
    document.addEventListener('pointermove', (e) => { if (!e.isTrusted) return; const t = T(e); if (t && e.pointerId !== main) return; if (!t && V.dev !== 'mouse') { if (Math.hypot(e.movementX, e.movementY) < 3 && !e.buttons) return; Demo.poke(e); setDev('mouse'); } if (e.target.closest && e.target.closest('#sheet,#demo,#padview') && !V.held) return; Pointer.move(e.clientX, e.clientY, { touch: t }); });
    const end = (e) => { if (!e.isTrusted) return; const t = T(e); if (t) { fingers.delete(e.pointerId); if (e.pointerId !== main) return; main = null; } Pointer.up(e.clientX, e.clientY, { touch: t }); };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); if (e.pointerId === main || !T(e)) { main = null; Pointer.cancel(); } });
    document.addEventListener('contextmenu', (e) => { if (e.target.closest('input')) return; e.preventDefault(); if (V.dev === 'touch' || V.held) return; const at = Pointer.hit(e.clientX, e.clientY), id = itemAt(at); if (id) Act.equip(id); });
    /* 든 채로 이름표를 눌렀을 때 버튼의 원래 동작이 겹치지 않게 막는다 */
    document.addEventListener('click', (e) => { if (Pointer.swallow) { Pointer.swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('pointerdown', (e) => { Pointer.swallow = !!V.held && !!e.target.closest('[data-tab],#btnBasket,[data-pane]'); }, true);
    let wheel = 0; document.addEventListener('wheel', (e) => { if (V.held) { const n = performance.now(); if (n - wheel > 180 && Math.abs(e.deltaY) > 4) { wheel = n; Act.rotate(); } } else if (e.target.closest('.tabs')) { const n = performance.now(); if (n - wheel > 180) { wheel = n; Act.tab(S.tab + Math.sign(e.deltaY)); } } else if (V.mode === 'wide' && e.target.closest('.grid,.doll')) $('#ver').scrollTop += e.deltaY; }, { passive: true });
  },
};
