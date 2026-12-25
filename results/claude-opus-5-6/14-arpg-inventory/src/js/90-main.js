/* 시작 */
(() => {
  const demo = new URLSearchParams(location.search).get('demo') === '1'; S = buildWorld();
  V.nosave = demo;
  if (!demo) try { const d = JSON.parse(localStorage.getItem('solgi.v1') || 'null'); if (d) { ['text', 'vol', 'calm', 'padPref'].forEach((k) => { if (d[k] != null) V[k] = d[k]; }); if (d.S && !checkState(d.S).length) S = d.S; } } catch (e) { S = buildWorld(); }
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) V.dev = 'touch';
  setupDom(); applyPrefs(); layout(); drawGround(); Fx.size(); render(); drawBar();
  Pointer.bind(); Keys.bind(); bindBar(); Pad.loop();
  const q = $('#q'); q.addEventListener('input', () => { hitI = -1; Act.search(q.value); }); q.addEventListener('focus', () => q.select());
  $('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) Act.tab(+b.dataset.tab); }); $('.panes').addEventListener('click', (e) => { const b = e.target.closest('[data-pane]'); if (b) Act.pane(b.dataset.pane); });
  document.addEventListener('click', (e) => { const s = e.target.closest('[data-sort]'), d = e.target.closest('[data-side]'); if (s) Act.sort(s.dataset.sort === 'bag' ? 'bag' : stashId()); if (d) Act.side(d.dataset.side); if (e.target.id === 'sheet') Sheet.close(); });
  $('#btnUndo').onclick = Act.undo; $('#btnBasket').onclick = Sheet.basket; $('#btnSet').onclick = Sheet.settings; $('#btnWords').onclick = Sheet.words; $('#btnPad').onclick = () => Pad.emulate(!V.padEmu);
  $$('.scroller').forEach((s) => s.addEventListener('scroll', () => { drawFocus(); drawTag(); })); addEventListener('resize', relayout);
  /* 패드 그림은 가리면 치울 수 있게 끌어 옮긴다 */
  const pv = $('#padview'); pv.addEventListener('pointerdown', (e) => { const r = pv.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; pv.setPointerCapture(e.pointerId); pv.onpointermove = (m) => { pv.style.left = clamp(m.clientX - ox, 0, VW() - r.width) + 'px'; pv.style.top = clamp(m.clientY - oy, 0, VH() - r.height) + 'px'; pv.style.right = pv.style.bottom = 'auto'; }; pv.onpointerup = () => { pv.onpointermove = null; }; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  if (demo) Demo.start();
})();
