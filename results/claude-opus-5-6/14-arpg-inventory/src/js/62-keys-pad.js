/* 키보드와 게임패드. 흉내 모드는 진짜 패드와 같은 모양의 상태를 만들어 같은 길로 넣는다. */
const DIRS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const EMU = { KeyW: 12, KeyS: 13, KeyA: 14, KeyD: 15, ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15, KeyJ: 0, KeyK: 1, KeyU: 2, KeyI: 3, KeyQ: 4, KeyE: 5, Digit1: 6, Digit3: 7, Backspace: 8, Enter: 9, KeyF: 10, KeyH: 11, PageUp: 'ru', PageDown: 'rd' };
const emu = { buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0], id: 'emu', latch: new Set() }; // latch: 한 프레임보다 짧게 눌러도 놓치지 않는다

const Keys = {
  bind() {
    document.addEventListener('keydown', (e) => {
      if (!e.isTrusted) return; Sfx.boot(); const typing = e.target.id === 'q', c = e.code;
      if (e.isComposing) return; if (!typing || V.demo) Demo.poke(e);
      if (typing) { if (c === 'Escape') { e.target.blur(); } else if (c === 'Enter') { nextHit(); e.target.blur(); setDev('key'); drawFocus(); } else if (c === 'ArrowDown') { e.preventDefault(); e.target.blur(); setDev('key'); nextHit(); } return; }
      if ((e.ctrlKey || e.metaKey) && c === 'KeyZ') { e.preventDefault(); return e.shiftKey ? Act.redo() : Act.undo(); } if ((e.ctrlKey || e.metaKey) && c === 'KeyY') { e.preventDefault(); return Act.redo(); }
      if ((e.ctrlKey || e.metaKey) && c === 'KeyF') { e.preventDefault(); return $('#q').focus(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (c === 'F2' || (c === 'KeyP' && !V.padEmu)) { e.preventDefault(); return Pad.emulate(!V.padEmu); }
      if (V.padEmu) { if (c === 'Escape') return Pad.emulate(false); if (c in EMU) { e.preventDefault(); setDev('pad'); const k = EMU[c]; if (k === 'ru') emu.axes[3] = -1; else if (k === 'rd') emu.axes[3] = 1; else { emu.buttons[k] = { pressed: true, value: 1 }; if (!e.repeat) emu.latch.add(k); } Pad.draw(); } return; }
      if (Nav.sheetOpen()) { if (c === 'Escape') return Sheet.close(); if (DIRS[c]) { e.preventDefault(); setDev('key'); Nav.move(DIRS[c]); } return; }
      if (DIRS[c]) { e.preventDefault(); setDev('key'); return Nav.move(DIRS[c]); }
      const onBtn = e.target.closest && e.target.closest('button'); if (onBtn && !V.held && (c === 'Enter' || c === 'Space')) return;
      if (e.repeat && c !== 'KeyR') return;
      const run = { Enter: () => { setDev('key'); if (!V.at) Nav.move('down'); else Act.main(); }, Space: () => { setDev('key'); if (!V.at) Nav.move('down'); else Act.main(); }, KeyR: () => Act.rotate(), Escape: () => { if (V.held) Act.cancel(); else if (V.sel.size) { V.sel.clear(); Act.refresh(); } else if (V.query) $('#hClear').click(); }, KeyE: () => Act.equip(), KeyV: () => Act.send(), KeyX: () => Act.toggleSel(itemAt(V.at) || V.subject), KeyG: () => Act.unsocket(), Delete: () => Act.discard(V.held ? V.held.ids : undefined), Backspace: () => Act.discard(V.held ? V.held.ids : undefined), KeyT: () => Act.sort(V.at && V.at.type === 'grid' ? V.at.c : V.mode === 'tall' && V.pane === 'stash' ? stashId() : 'bag'), KeyC: () => Act.side(), KeyF: () => Hold.start(itemAt(V.at) || V.subject), PageDown: () => { $('#ver').scrollTop += 60; }, PageUp: () => { $('#ver').scrollTop -= 60; }, Slash: () => $('#q').focus(), Digit1: () => Act.tab(0), Digit2: () => Act.tab(1), Digit3: () => Act.tab(2), Digit4: () => Act.tab(3), BracketLeft: () => { setDev('key'); Nav.region(-1); }, BracketRight: () => { setDev('key'); Nav.region(1); } }[c];
      if (run) { e.preventDefault(); run(); }
    });
    document.addEventListener('keyup', (e) => { const k = EMU[e.code]; if (V.padEmu && k !== undefined) { if (k === 'ru' || k === 'rd') emu.axes[3] = 0; else emu.buttons[k] = { pressed: false, value: 0 }; Pad.draw(); } if (e.code === 'KeyF' && !V.padEmu) Hold.stop(); });
    window.addEventListener('blur', () => { emu.buttons.forEach((_, i) => { emu.buttons[i] = { pressed: false, value: 0 }; }); emu.axes[3] = 0; Hold.stop(); Pad.draw(); });
    document.addEventListener('focusin', (e) => { const g = e.target; if (g.classList && (g.classList.contains('grid') || g.id === 'doll') && g.matches(':focus-visible') && !V.held) { setDev('key'); const at = g.id === 'doll' ? { type: 'slot', slot: 'main' } : { type: 'grid', c: g.dataset.c, x: 0, y: 0 }; if (!V.at || V.at.type !== at.type || V.at.c !== at.c) Act.setAt(at); } });
  },
};

const Pad = {
  prev: [], t: {}, rep: null, down: {},
  loop() {
    let g = null; try { g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.connected !== false && p.buttons.length > 8); } catch (e) { /* 권한이 없으면 패드 없이 간다 */ }
    const src = [g, (V.padEmu || Demo.pad) && emu].filter(Boolean);
    if (src.length) { const b = Array.from({ length: 17 }, (_, i) => src.some((s) => s.buttons[i] && (s.buttons[i].pressed || s.buttons[i].value > 0.5)) || ((V.padEmu || Demo.pad) && emu.latch.has(i))), ax = [0, 1, 2, 3].map((i) => src.reduce((m, s) => Math.abs(s.axes[i] || 0) > Math.abs(m) ? s.axes[i] : m, 0)); emu.latch.clear(); if (g) Pad.kindOf(g.id); Pad.step(b, ax, performance.now()); }
    requestAnimationFrame(Pad.loop);
  },
  kindOf(id) { const k = V.padPref !== 'auto' ? V.padPref : /054c|playstation|dualsense|dualshock|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|switch|pro controller/i.test(id) ? 'nin' : 'xbox'; if (k !== V.padKind) { V.padKind = k; drawBar(); } },
  step(b, ax, now) {
    const p = Pad.prev, hit = (i) => b[i] && !p[i], rel = (i) => !b[i] && p[i];
    let d = b[12] ? 'up' : b[13] ? 'down' : b[14] ? 'left' : b[15] ? 'right' : Math.hypot(ax[0], ax[1]) > 0.55 ? (Math.abs(ax[0]) > Math.abs(ax[1]) ? (ax[0] > 0 ? 'right' : 'left') : (ax[1] > 0 ? 'down' : 'up')) : null;
    if (d || b.some((v, i) => v && !p[i]) || Math.abs(ax[3]) > 0.4) { if (V.dev !== 'pad') { setDev('pad'); if (!V.at) V.at = Nav.home(V.mode === 'tall' ? V.pane : 'bag'); Act.setAt(V.at, { force: true, quiet: true }); } Sfx.boot(); if (!Demo.pad) Demo.poke(); }
    if (d !== (Pad.rep && Pad.rep.d)) { Pad.rep = d ? { d, next: now + 270 } : null; if (d) Nav.move(d); } else if (Pad.rep && now >= Pad.rep.next) { Pad.rep.next = now + 75; Nav.move(d); }
    if (Math.abs(ax[3]) > 0.25) { const el = Nav.sheetOpen() ? $('.dlg') : $('#ver'); el.scrollTop += ax[3] * rem() * 0.7; }
    if (Nav.sheetOpen()) { if (hit(0)) Act.main(); if (hit(1) || hit(9)) Sheet.close(); Pad.prev = b; return; }
    if (hit(0)) Act.main();
    if (hit(1)) V.held ? Act.cancel() : V.sel.size ? (V.sel.clear(), Act.refresh()) : Act.undo();
    /* X: 짧게 누르면 입고, 길게 누르면 푼다. Y: 짧게 모으고, 길게 보석을 뺀다. */
    if (hit(2)) { if (V.held) { Act.discard(V.held.ids); Pad.down.x = false; } else { Pad.down.x = now; Hold.start(itemAt(V.at), 220); } }
    if (rel(2) && Pad.down.x) { const t = now - Pad.down.x; Pad.down.x = false; const on = !!V.hold; Hold.stop(); if (t < 260 && (on || S.loc[itemAt(V.at)])) Act.equip(itemAt(V.at)); }
    if (hit(3)) { if (V.held) { Act.rotate(); Pad.down.y = false; } else Pad.down.y = now; }
    if (Pad.down.y && b[3] && now - Pad.down.y > 480) { Pad.down.y = false; Act.unsocket(itemAt(V.at)); }
    if (rel(3) && Pad.down.y) { Pad.down.y = false; Act.toggleSel(itemAt(V.at)); }
    if (hit(4)) Nav.region(-1); if (hit(5)) Nav.region(1); if (hit(6)) Act.tab(S.tab - 1); if (hit(7)) Act.tab(S.tab + 1);
    if (hit(8)) Act.sort(V.at && V.at.type === 'grid' ? V.at.c : V.mode === 'tall' && V.pane === 'stash' ? stashId() : 'bag'); if (hit(9)) Sheet.settings(); if (hit(10)) Act.send(); if (hit(11)) Act.side();
    Pad.prev = b;
  },
  emulate(on) {
    V.padEmu = on; $('#btnPad').setAttribute('aria-pressed', on); emu.buttons.forEach((_, i) => { emu.buttons[i] = { pressed: false, value: 0 }; });
    if (on) { if (V.padPref === 'auto') V.padKind = 'xbox'; setDev('pad'); if (!V.at || V.at.type === 'el') V.at = Nav.home(V.mode === 'tall' ? V.pane : 'bag'); if (document.activeElement) document.activeElement.blur(); Act.setAt(V.at, { force: true, quiet: true }); toast('키보드가 패드가 됐어요. 그만두려면 Esc'); } else { setDev('key'); toast('패드 흉내를 껐어요'); } Pad.draw(); drawBar();
  },
  draw() {
    const v = $('#padview'); v.hidden = !(V.padEmu || Demo.pad); if (v.hidden) return; const L_ = PADG[V.padKind], on = (i) => emu.buttons[i].pressed ? ' on' : '', B = (i, x, y, k, r = 11) => `<circle class="k${on(i)}" cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}">${k}</text>`, Q = (i, x, y, w, k) => `<rect class="k${on(i)}" x="${x}" y="${y}" width="${w}" height="16" rx="4"/><text x="${x + w / 2}" y="${y + 8.500}">${k}</text>`, T_ = (x, y, s) => `<text x="${x}" y="${y}" opacity=".85">${s}</text>`;
    v.innerHTML = `<svg viewBox="0 0 300 132">${Q(6, 8, 4, 44, '1')}${Q(4, 8, 24, 44, 'Q')}${Q(7, 248, 4, 44, '3')}${Q(5, 248, 24, 44, 'E')}${T_(72, 12, L_.lt)}${T_(72, 32, L_.lb)}${T_(230, 12, L_.rt)}${T_(230, 32, L_.rb)}${B(12, 62, 62, 'W')}${B(14, 38, 86, 'A')}${B(13, 62, 110, 'S')}${B(15, 86, 86, 'D')}${B(3, 238, 60, 'I')}${B(2, 214, 84, 'U')}${B(1, 262, 84, 'K')}${B(0, 238, 108, 'J')}${T_(258, 56, L_.names[3])}${T_(196, 84, L_.names[2])}${T_(282, 84, L_.names[1])}${T_(258, 114, L_.names[0])}${Q(8, 110, 52, 36, '⌫')}${Q(9, 154, 52, 36, '↵')}${T_(128, 76, '정렬')}${T_(172, 76, '설정')}${Q(10, 110, 90, 36, 'F')}${Q(11, 154, 90, 36, 'H')}${T_(128, 114, 'L 누름')}${T_(172, 114, 'R 누름')}</svg>`;
  },
};
const PADG = { xbox: { names: ['A', 'B', 'X', 'Y'], col: ['#2f7d32', '#b3263f', '#1f5fa8', '#9a6a00'], lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', menu: 'Menu' }, ps: { names: ['✕', '○', '□', '△'], col: ['#3a5fa8', '#b3263f', '#9c4a86', '#24806a'], lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Create', menu: 'Options' }, nin: { names: ['B', 'A', 'Y', 'X'], col: ['#454f59', '#454f59', '#454f59', '#454f59'], lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', menu: '+' } };

/* 버튼 안내. 설명이면서 동시에 누를 수 있는 단추다. */
const G_ = {
  key: (k) => `<kbd>${k}</kbd>`, pad: (i) => { const g = PADG[V.padKind]; return typeof i === 'number' ? `<span class="pb round" style="background:${g.col[i]}">${g.names[i]}</span>` : `<span class="pb">${g[i] || i}</span>`; },
  mouse: (b) => `<svg class="mg" viewBox="0 0 24 34" aria-label="${b === 'l' ? '왼쪽 클릭' : '오른쪽 클릭'}"><rect x="2" y="2" width="20" height="30" rx="10" fill="#fff" stroke="#17212d" stroke-width="2"/><path d="${b === 'l' ? 'M12 2V14H2V12A10 10 0 0 1 12 2Z' : 'M12 2V14H22V12A10 10 0 0 0 12 2Z'}" fill="#b3263f"/></svg>`,
};
function barList() {
  const h = V.held, id = h ? null : itemAt(V.at) || (V.dev === 'touch' || V.dev === 'mouse' ? V.subject : null), it = id && ITEMS[id], l = id && S.loc[id], M = V.dev === 'mouse', p = V.plan;
  const A = (label, act, run, m, k, pd, o = {}) => ({ label, act, run, g: V.dev === 'touch' ? '' : V.dev === 'pad' ? (pd == null ? null : G_.pad(pd)) : M && m ? G_.mouse(m) : k ? G_.key(k) : null, ...o });
  if (Nav.sheetOpen()) return [A('고르기', 'ok', () => {}, 'l', 'Enter', 0), A('닫기', 'close', () => Sheet.close(), null, 'Esc', 1)];
  if (h) { const w = p && p.ok ? { swap: '바꾸기', socket: '박기', equip: BASES[ITEMS[h.primary].base].wear.replace('면', '기').replace('으기', '기'), discard: '버리기', scatter: '나눠 놓기' }[p.kind] || '놓기' : '놓기';
    if (V.dev === 'touch') return [A('여기 대면 회전', 'rotate', () => Act.rotate(), null, null, 3, { zone: 1 }), A('여기 놓으면 버리기', 'discard', () => Act.discard(h.ids), null, null, 2, { zone: 1 }), A('취소', 'cancel', () => Act.cancel(), null, null, 1, { zone: 1 })];
    return [A(w, 'drop', () => Act.drop(), 'l', 'Enter', 0, { off: !(p && p.ok) }), A('돌리기', 'rotate', () => Act.rotate(), null, 'R', 3), A('취소', 'cancel', () => Act.cancel(), null, 'Esc', 1), A('버리기', 'discard', () => Act.discard(h.ids), null, 'Del', 2), A('자리 건너뛰기', 'region', () => Nav.region(1), null, V.dev === 'key' ? ']' : null, 'rb'), A('창고 탭', 'tab', () => Act.tab(S.tab + 1), null, '1-4', 'rt')]; }
  const out = [], n = V.sel.size;
  if (V.dev === 'touch') {
    if (id || n) { if (!n) out.push(A(l.c === 'eq' ? '벗기' : it.kind === 'gem' ? '박기' : '입기', 'equip', () => Act.equip(id))); out.push(A(n ? `${n}개 보내기` : l.c === 'bag' ? '창고로' : '보따리로', 'send', () => Act.send())); if (!n && l.c !== 'eq' && it.w !== it.h) out.push(A('돌리기', 'rotate', () => Act.rotate())); if (!n && (S.sock[id] || []).some(Boolean)) out.push(A('보석 빼기', 'gem', () => Act.unsocket(id))); }
    out.push(A(V.multi ? '모으기 끝' : '여럿', 'multi', () => { V.multi = !V.multi; if (!V.multi) V.sel.clear(); marks(); drawVerdict(); drawBar(); if (V.multi) toast('모을 물건을 하나씩 두드려요'); }, null, null, null, { pressed: V.multi }));
    if (id || n) { out.push(A('버리기', 'discard', () => Act.discard())); if (!n && l.c !== 'eq') out.push(A('꾹 풀기', 'melt', null, null, null, null, { hold: id })); } return out;
  }
  if (id) {
    out.push(A(n > 1 && V.sel.has(id) ? `${n}개 집기` : '집기', 'pick', () => Act.pick(V.sel.has(id) ? [...V.sel] : [id], { primary: id }), 'l', 'Enter', 0), A(l.c === 'eq' ? '벗기' : it.kind === 'gem' ? '박기' : '입기', 'equip', () => Act.equip(id), 'r', 'E', 2));
    if (l.c !== 'eq') out.push(A('풀기', 'melt', null, null, 'F', 2, { hold: id }), A('모으기', 'sel', () => Act.toggleSel(id), null, 'X', 3)); out.push(A(l.c === 'bag' ? '창고로' : '보따리로', 'send', () => Act.send(), null, 'V', 'L3'));
    if ((S.sock[id] || []).some(Boolean)) out.push(A('보석 빼기', 'gem', () => Act.unsocket(id), null, 'G', 3, V.dev === 'pad' ? { note: '꾹' } : {})); if (it.kind === 'ring' && l.c !== 'eq') out.push(A('반대쪽 비교', 'side', () => Act.side(), null, 'C', 'R3')); else if (V.dev !== 'pad') out.push(A('버리기', 'discard', () => Act.discard(), null, 'Del', null));
  } else if (V.at && ['el', 'tab', 'basket'].includes(V.at.type)) out.push(A('누르기', 'ok', () => Act.main(), 'l', 'Enter', 0));
  if (V.dev === 'pad') out.push(A('자리', 'region', () => Nav.region(1), null, null, 'rb'), A('창고 탭', 'tab', () => Act.tab(S.tab + 1), null, null, 'rt'));
  out.push(A('가지런히', 'sort', () => Act.sort(V.at && V.at.type === 'grid' ? V.at.c : 'bag'), null, 'T', 'view')); if (Hist.past.length) out.push(A('되돌리기', 'undo', () => Act.undo(), null, 'Ctrl Z', 1)); if (!id) out.push(A('찾기', 'find', () => $('#q').focus(), null, '/', null), A('패드 흉내', 'pad', () => Pad.emulate(true), null, 'P', null));
  return out;
}
let barSig = '';
function drawBar() {
  const list = barList().filter((a) => a.g !== null), sig = V.dev + V.padKind + JSON.stringify(list.map((a) => [a.label, a.off, a.pressed, a.hold, a.g])); const bar = $('#bar'); bar._list = list; if (sig === barSig) return; barSig = sig;
  bar.innerHTML = list.map((a, i) => `<button tabindex="-1" data-i="${i}" data-act="${a.act}" class="${a.off ? 'off ' : ''}${a.zone ? 'zone' : ''}"${a.pressed != null ? ` aria-pressed="${a.pressed}"` : ''}>${a.hold ? '<i class="holdfill"></i>' : ''}${a.g}${a.hold && V.dev !== 'touch' ? '<span class="holdt">꾹</span>' : a.note ? `<span class="holdt">${a.note}</span>` : ''}<span>${a.label}</span></button>`).join('');
  /* 줄이 넘치면 뒤쪽 안내부터 뺀다 */
  if (V.dev !== 'touch' && V.mode === 'wide') { let k = bar.children.length; while (bar.scrollWidth > bar.clientWidth + 1 && k > 3) bar.children[--k].hidden = true; }
}
function bindBar() {
  const bar = $('#bar'), of = (e) => { const b = e.target.closest('button'); return b && bar._list[+b.dataset.i]; };
  /* 장치를 바꿔 누르면 줄이 다시 그려진다. 그래도 처음 누른 단추가 실행되게 누를 때 기억해 둔다. */
  let act = null;
  document.addEventListener('pointerdown', (e) => { act = e.target.closest('#bar') ? of(e) : null; if (act && act.hold) Hold.start(act.hold); }, true);
  document.addEventListener('pointerup', (e) => { const a = act, r = bar.getBoundingClientRect(); act = null; if (a && a.run && e.clientY >= r.top && e.clientY <= r.bottom) a.run(); });
  bar.addEventListener('click', (e) => { if (e.detail === 0) { const a = of(e); if (a && a.run) a.run(); } });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => bar.addEventListener(n, () => { if (V.hold && !(V.dev === 'pad')) { if (Hold.stop()) return; } }));
}
