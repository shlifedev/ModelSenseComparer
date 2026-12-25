/* 행동. 마우스, 키보드, 패드, 터치, 시연이 모두 여기만 부른다. */
const Hist = { past: [], future: [] };
const itemAt = (at) => {
  if (!at) return null;
  if (at.type === 'slot') return eqOf(S)[at.slot] || null;
  if (at.type !== 'grid') return null;
  for (const id of idsIn(S, at.c)) { const l = S.loc[id], [w, h] = dims(id, l.r); if (at.x >= l.x && at.x < l.x + w && at.y >= l.y && at.y < l.y + h) return id; }
  return null;
};
function atEl(at) { if (!at) return null; if (at.type === 'slot') return $(`.slot[data-slot=${at.slot}]`); if (at.type === 'tab') return $(`.tabs [data-tab="${at.i}"]`); if (at.type === 'basket') return $('#btnBasket'); if (at.type === 'el') return at.el; return null; }
function cellRect(c, x, y, w = 1, h = 1) { const g = gridEl(c); if (!g) return null; const r = g.getBoundingClientRect(); return { left: r.left + x * V.c, top: r.top + y * V.c, width: w * V.c, height: h * V.c, right: r.left + (x + w) * V.c, bottom: r.top + (y + h) * V.c }; }
function atRect(at) {
  if (!at) return null;
  if (at.type === 'grid') {
    if (V.held) { const z = gridSize(at.c); return cellRect(at.c, clamp(at.x, 0, Math.max(0, z.cols - V.held.W)), clamp(at.y, 0, Math.max(0, z.rows - V.held.H)), V.held.W, V.held.H); }
    const id = itemAt(at); if (id) { const l = S.loc[id], [w, h] = dims(id, l.r); return cellRect(at.c, l.x, l.y, w, h); }
    return cellRect(at.c, at.x, at.y);
  }
  const e = atEl(at); return e && e.getBoundingClientRect();
}
const sameAt = (a, b) => a && b && a.type === b.type && a.c === b.c && a.x === b.x && a.y === b.y && a.slot === b.slot && a.i === b.i && a.el === b.el;
const ringOn = () => (V.dev === 'pad' || V.dev === 'key') && !!V.at;

function drawFocus() {
  const f = $('#focus'), r = ringOn() && atRect(V.at); if (!r || !r.width) { f.hidden = true; return; }
  const first = f.hidden; f.hidden = false; if (first) f.style.transition = 'none';
  f.style.width = r.width + 'px'; f.style.height = r.height + 'px'; f.style.transform = `translate(${r.left}px,${r.top}px)`; if (first) { void f.offsetWidth; f.style.transition = ''; }
}
function replan() { V.plan = V.held ? planDrop(S, V.held, V.at && V.at.type === 'el' ? null : V.at) : null; drawPlan(); }

const Act = {
  setAt(at, o = {}) {
    const old = V.at; if (sameAt(old, at) && !o.force) return; V.at = at;
    if (!V.held) { const id = itemAt(at); if (id) { if (id !== V.subject) V.wantSlot = null; V.subject = id; } else if (ringOn() && at && at.type !== 'el') V.subject = null; }
    if (V.held) replan();
    if (!o.quiet && ringOn()) { Sfx.play('move'); if (!V.held) { const id = itemAt(at); announce(id ? itemLabel(id) : at.type === 'grid' ? `빈칸 ${at.y + 1}줄 ${at.x + 1}칸` : at.type === 'slot' ? `${SLOTS[at.slot].name}, 비어 있음` : ''); } }
    drawFocus(); drawVerdict(); drawTag(); drawBar();
    if (ringOn() && V.mode === 'tall' && at && at.type === 'grid') { const r = atRect(at), sc = gridEl(at.c).parentNode, b = sc.getBoundingClientRect(); if (r.bottom > b.bottom) sc.scrollTop += r.bottom - b.bottom + 6; else if (r.top < b.top) sc.scrollTop -= b.top - r.top + 6; drawFocus(); }
  },
  refresh() { render(); if (V.held) replan(); drawFocus(); drawTag(); drawBar(); },

  pick(ids, o = {}) {
    if (V.held || !ids.length) return; Hold.stop();
    const primary = o.primary || ids[0], h = makeHeld(S, ids, primary); V.held = h; h.mode = o.mode || 'carry'; h.follow = o.follow || 'cell';
    const p = h.parts.find((q) => q.id === primary);
    h.gx = p.dx + clamp(o.gx != null ? o.gx : p.w / 2, 0, p.w); h.gy = p.dy + clamp(o.gy != null ? o.gy : p.h / 2, 0, p.h); h.px = o.px; h.py = o.py; h.lift = o.lift || 0;
    V.sel.clear(); V.subject = primary;
    const f = h.from[primary]; if (h.follow === 'cell') { const all = ids.map((i) => h.from[i]); V.at = f.c === 'eq' ? { type: 'slot', slot: f.slot } : new Set(all.map((a) => a.c)).size === 1 ? { type: 'grid', c: f.c, x: Math.min(...all.map((a) => a.x)), y: Math.min(...all.map((a) => a.y)) } : { type: 'grid', c: f.c, x: f.x, y: f.y }; }
    const r = els.get(primary) && els.get(primary).getBoundingClientRect(); if (r) { Carry.x = r.left + r.width / 2; Carry.y = r.top + r.height / 2; }
    marks(); Carry.start(); replan(); drawFocus(); drawVerdict(); drawBar(); Sfx.play('pick', sizeOf(primary)); buzz(12);
    announce(`${ids.length > 1 ? ids.length + '개를' : josa(ITEMS[primary].name, '을/를')} 집었어요`);
  },
  /* 포인터가 움직였을 때: 물건의 왼쪽 위 칸을 계산한다 */
  point(at, px, py) { const h = V.held; if (!h) return; h.follow = 'pointer'; h.px = px; h.py = py; if (!sameAt(at, V.at)) { V.at = at; replan(); drawVerdict(); drawBar(); } },
  rotate() {
    if (V.held) {
      const h = V.held, H = h.H, { gx, gy } = h; rotateHeld(h); h.gx = H - gy; h.gy = gx;
      if (h.follow === 'pointer') Pointer.retarget(); Carry.build(true); replan(); drawFocus(); Sfx.play('turn'); buzz(8); return true;
    }
    const id = itemAt(V.at) || V.subject; if (!id) return; const p = planTurn(S, id); if (!p.ok) return Act.no(p.reason, els.get(id)); Act.commit(p, { sfx: 'turn' }); return true;
  },
  cancel() {
    if (!V.held) return; const before = rectsNow(), ids = V.held.ids, f = V.held.from[V.held.primary]; V.held = null; V.plan = null;
    render(); drawPlan(); flip(before); Fx.held(null); Sfx.play('back'); if (ringOn()) V.at = f.c === 'eq' ? { type: 'slot', slot: f.slot } : f.c === stashId() || f.c === 'bag' ? { type: 'grid', c: f.c, x: f.x, y: f.y } : V.at;
    drawFocus(); drawTag(); drawBar(); announce('제자리에 돌려놨어요');
  },
  no(reason, el) { Sfx.play('bad'); buzz([10, 30, 10]); shake(el); toast(reason); announce(reason); return false; },
  drop() {
    const h = V.held, p = V.plan; if (!h) return;
    if (!p || !p.ok) { if (h.mode === 'drag') { Act.cancel(); if (p && V.at) { Sfx.play('bad'); toast(p.reason); } } else Act.no(p ? p.reason : '놓을 자리를 가리켜 주세요', $('#held .swing')); return false; }
    if (p.kind === 'back') { Act.cancel(); return true; }
    if (p.kind === 'discard') { Act.discard(h.ids); return true; }
    const at = V.at; Act.commit(p, { dropped: h.ids, sfx: { swap: 'swap', socket: 'button', equip: 'wear' }[p.kind] || 'place' });
    if (at && at.type === 'grid' && p.at) V.at = { type: 'grid', c: p.at.c, x: p.at.x, y: p.at.y }; Act.setAt(V.at, { force: true, quiet: true }); return true;
  },
  commit(p, o = {}) {
    const before = rectsNow(), sets = calc(S, eqOf(S)).sets, primary = p.moves[0].id; Hist.past.push(JSON.stringify(S)); if (Hist.past.length > 80) Hist.past.shift(); Hist.future = [];
    applyMoves(S, p.moves); if (p.after$) p.after$();
    V.held = null; V.plan = null; V.sel.clear(); Fx.held(null); if (V.query) V.hits = runQuery(S, V.Q); drawPlan(); render();
    flip(before, { dropped: o.dropped, sort: p.kind === 'sort', trail: true });
    p.moves.forEach((m) => { const e = els.get(m.id), c = m.to.c; if (c === 'trash') return; if (!e || !e.offsetParent) { const btn = c[0] === 's' && c !== 'sock' && V.mode === 'wide' ? $(`.tabs [data-tab="${c[1]}"]`) : c === 'sock' ? null : $(`.panes [data-pane=${paneOf(c)}]`); flyTo(m.id, before.get(m.id), btn && btn.offsetParent ? btn : null); } else if (o.dropped && o.dropped.includes(m.id)) settle(m.id); });
    if (p.host) settle(p.host);
    const now = calc(S, eqOf(S)).sets, grew = Object.keys(now).some((k) => now[k] > (sets[k] || 0) && SETS[k].tiers[now[k]]);
    if (o.sfx) Sfx.play(o.sfx, sizeOf(primary)); if (grew) setTimeout(() => Sfx.play('set'), 160); buzz(o.sfx === 'wear' || o.sfx === 'button' ? 26 : 16); save();
    const nm = ITEMS[primary].name; if (o.say !== null) announce(o.say || { place: `${josa(nm, '을/를')} 놓았어요`, swap: `${josa(nm, '과/와')} 자리를 바꿨어요`, equip: `${josa(nm, '을/를')} ${WORN[BASES[ITEMS[primary].base].wear]} 있어요`, socket: `${josa(nm, '을/를')} 박았어요`, send: `${josa(nm, '을/를')} 옮겼어요` }[p.kind] || '됐어요');
    drawFocus(); drawTag(); drawBar();
  },
  equip(id = itemAt(V.at) || V.subject) {
    if (!id || V.held) return; const it = ITEMS[id], l = S.loc[id];
    if (l.c === 'eq') { const p = [planSend(S, [id], 'bag'), planSend(S, [id], stashId())].find((q) => q.ok); return p ? Act.commit(p, { sfx: 'place' }) : Act.no('벗어서 둘 자리가 없어요', els.get(id)); }
    if (it.kind === 'gem') { const j = J(id); if (!j.spots.length) return Act.no('입은 장비에 빈 구멍이 없어요', els.get(id)); return Act.commit(socketPlan(S, id, j.spots[0].host), { sfx: 'button' }); }
    const p = planEquip(S, id, V.wantSlot && slotsFor(id).includes(V.wantSlot) ? V.wantSlot : J(id).slot); return p.ok ? Act.commit(p, { sfx: 'wear' }) : Act.no(p.reason, els.get(id));
  },
  send(ids = Act.targets()) {
    if (!ids.length || V.held) return; const to = S.loc[ids[0]].c === 'bag' ? [stashId(), ...STASH_TABS.map((t) => t.id)] : S.loc[ids[0]].c === 'eq' ? ['bag', stashId(), ...STASH_TABS.map((t) => t.id)] : ['bag'];
    for (const c of to) { const p = planSend(S, ids, c); if (p.ok) { Act.commit(p, { sfx: 'place' }); if (c !== stashId() || !isShown(c)) toast(`${gridName(c)}에 넣었어요`); return; } } Act.no(`${to[0] === 'bag' ? '보따리' : '창고'}에 자리가 없어요`, els.get(ids[0]));
  },
  targets() { if (V.sel.size) return [...V.sel]; const id = itemAt(V.at) || V.subject; return id && !['trash', 'gone', 'sock'].includes(S.loc[id].c) ? [id] : []; },
  unsocket(id = itemAt(V.at) || V.subject) {
    const g = id && (S.sock[id] || []).filter(Boolean); if (!g || !g.length) return Act.no('박힌 보석이 없어요', id && els.get(id));
    const p = ['bag', stashId(), ...GRID_IDS].map((c) => planSend(S, [g[g.length - 1]], c)).find((q) => q.ok); if (!p) return Act.no('보석을 둘 자리가 없어요'); Act.commit(p, { sfx: 'button', say: `${josa(ITEMS[p.moves[0].id].name, '을/를')} 뺐어요` }); settle(id);
  },
  discard(ids = Act.targets()) {
    if (!ids.length) return; const before = rectsNow(), n = idsIn(S, 'trash').length; Act.commit({ kind: 'discard', moves: ids.map((id, i) => ({ id, to: { c: 'trash', n: n + i } })) }, { sfx: 'toss', say: null });
    ids.forEach((id) => flyTo(id, before.get(id), $('#btnBasket'))); V.subject = null; const t = ids.length > 1 ? `${ids.length}개를 버렸어요` : `${josa(ITEMS[ids[0]].name, '을/를')} 버렸어요`; toast(t, true); announce(t + '. 되돌릴 수 있어요'); Act.setAt(V.at, { force: true, quiet: true });
  },
  restore(ids) {
    let all = true; for (const id of ids) { const p = ['bag', stashId(), ...GRID_IDS].map((c) => planSend(S, [id], c)).find((q) => q.ok); if (!p) { all = false; break; } Act.commit(p, { sfx: 'back', say: `${josa(ITEMS[id].name, '을/를')} 되찾았어요` }); toast(`${josa(ITEMS[id].name, '을/를')} ${gridName(p.into)}에 넣었어요`); }
    if (!all) Act.no('되찾아 넣을 자리가 없어요');
  },
  dissolve(id) {
    const it = ITEMS[id], gems = (S.sock[id] || []).filter(Boolean), moves = [{ id, to: { c: 'gone' } }]; const T = JSON.parse(JSON.stringify(S)); applyMoves(T, [{ id, to: { c: 'gone' } }]);
    for (const g of gems) { const p = ['bag', ...GRID_IDS].map((c) => planSend(T, [g], c)).find((q) => q.ok); if (!p) return Act.no('박힌 보석을 둘 자리가 없어요', els.get(id)); applyMoves(T, p.moves); moves.push(p.moves[0]); }
    const gain = Math.max(1, Math.round(it.w * it.h * RARITY[it.rarity].rank * 0.7)), r = els.get(id) && els.get(id).getBoundingClientRect();
    if (r) for (let i = 0; i < 5; i++) Fx.thread({ x: r.left + r.width * (0.15 + i * 0.17), y: r.top + r.height * (0.2 + (i % 3) * 0.3) }, mid($('.yarn').getBoundingClientRect()), threadColor(id), { delay: i * 55, dur: 420 });
    Act.commit({ kind: 'dissolve', moves, after$: () => { S.thread += gain; } }, { sfx: 'undone', say: null }); V.subject = null; toast(`${josa(it.name, '을/를')} 풀어 실 ${gain}타래를 얻었어요`, true); announce(`실 ${gain}타래를 얻었어요`); Act.setAt(V.at, { force: true, quiet: true });
  },
  sort(c) {
    if (V.held) return; const p = planSort(S, c); if (!p.ok) { Sfx.play('back'); return toast(p.reason); }
    Act.commit(p, { sfx: 'sort', say: `${josa(gridName(c), '을/를')} 가지런히 했어요` }); toast(`한 덩어리 빈자리 ${p.before.big} → ${p.after.big}칸`, true); if (V.at && V.at.type === 'grid') Act.setAt(V.at, { force: true, quiet: true });
  },
  time(from, to, text) {
    if (V.held) return Act.cancel(); if (!from.length) return toast(text === '되돌렸어요' ? '되돌릴 일이 없어요' : '다시 할 일이 없어요');
    const before = rectsNow(), tab = S.tab, old = S; to.push(JSON.stringify(S)); S = JSON.parse(from.pop()); S.tab = tab; V.sel.clear(); if (V.query) V.hits = runQuery(S, V.Q);
    for (const id in S.loc) if (!before.has(id) && (old.loc[id].c === 'trash' || old.loc[id].c === 'gone')) before.set(id, $(old.loc[id].c === 'gone' ? '.yarn' : '#btnBasket').getBoundingClientRect());
    render(); flip(before, { trail: true }); Sfx.play('back'); announce(text); save(); Act.setAt(V.at, { force: true, quiet: true });
    for (const id in S.loc) { const a = old.loc[id], b = S.loc[id]; if (a.c !== b.c && GRID_IDS.includes(b.c) && !(els.get(id) && els.get(id).offsetParent)) { toast(`${ITEMS[id].name}: ${gridName(b.c)}에 돌아왔어요`); break; } }
  },
  undo() { Act.time(Hist.past, Hist.future, '되돌렸어요'); }, redo() { Act.time(Hist.future, Hist.past, '다시 했어요'); },
  toggleSel(id) { if (!id || S.loc[id].c === 'eq') return id && Act.no('입은 것은 하나씩 옮겨요', els.get(id)); V.sel.has(id) ? V.sel.delete(id) : V.sel.add(id); Sfx.play('button'); marks(); drawVerdict(); drawBar(); announce(`${V.sel.size}개 모음`); },
  tab(i) { i = (i + 4) % 4; if (S.tab === i && V.mode === 'wide') return; S.tab = i; if (V.mode === 'tall') { V.pane = 'stash'; layout(); } if (V.at && V.at.type === 'grid' && V.at.c[0] === 's') { V.at = { ...V.at, c: stashId() }; } else if (V.at && V.at.type === 'tab') V.at = { type: 'tab', i }; Act.refresh(); Act.setAt(V.at, { force: true, quiet: true }); Sfx.play('back'); $$('#g-stash .it').forEach((e) => !Fx.calm && e.animate([{ opacity: 0, translate: '0 .5rem' }, { opacity: 1, translate: '0' }], { duration: 140 })); },
  pane(p, keep) { if (V.pane === p) return; V.pane = p; layout(); if (!keep && (ringOn() || V.held && V.held.follow === 'cell')) V.at = Nav.home(p); Act.refresh(); Act.setAt(V.at, { force: true, quiet: true }); },
  side(s) { const id = V.held ? V.held.primary : V.subject; if (!id || ITEMS[id].kind !== 'ring' || S.loc[id].c === 'eq') return; V.wantSlot = s || (J(id, V.wantSlot).slot === 'ringL' ? 'ringR' : 'ringL'); Sfx.play('turn'); drawVerdict(); drawTag(); },
  main() { /* 결정 버튼 하나로 집고 놓는다 */
    if (V.held) return Act.drop(); const a = V.at; if (!a) return; if (a.type === 'el') return a.el.click(); if (a.type === 'tab') return Act.tab(a.i); if (a.type === 'basket') return $('#btnBasket').click();
    const id = itemAt(a); if (!id) return; Act.pick(V.sel.has(id) ? [...V.sel] : [id], { primary: id });
  },
  search(q) { V.query = q.trim(); V.Q = V.query ? parseQuery(V.query) : null; V.hits = V.Q && !V.Q.empty ? runQuery(S, V.Q) : null; drawHeard(); marks(); drawSide(eqOf(S)); drawBar(); },
};
function drawHeard() {
  const h = $('#heard'); if (!V.hits) { h.hidden = true; return; } h.hidden = false; const n = V.hits.size, here = [...V.hits].filter((id) => S.loc[id].c === 'bag' || S.loc[id].c === stashId()).length;
  h.innerHTML = `${V.Q.chips.map((c) => `<i>${esc(c)}</i>`).join('')}<span>${n ? `${n}개 찾았어요` : '맞는 물건이 없어요'}</span>${n ? '<button class="btn" data-nav id="hNext">다음 것 보기</button>' : ''}${here > 1 ? '<button class="btn" data-nav id="hAll">보이는 것 모으기</button>' : ''}<button class="btn" data-nav id="hClear">지우기</button>`;
  const nx = $('#hNext'), al = $('#hAll'); if (nx) nx.onclick = nextHit; if (al) al.onclick = () => { V.sel = new Set([...V.hits].filter((id) => ['bag', stashId()].includes(S.loc[id].c))); marks(); drawVerdict(); drawBar(); }; $('#hClear').onclick = () => { $('#q').value = ''; Act.search(''); };
  announce(`${V.Q.chips.join(', ')}. ${n}개`);
}
let hitI = -1;
function nextHit() {
  const order = ['eq', 'bag', 's0', 's1', 's2', 's3'], l = [...(V.hits || [])].sort((a, b) => order.indexOf(S.loc[a].c) - order.indexOf(S.loc[b].c) || (S.loc[a].y || 0) - (S.loc[b].y || 0) || (S.loc[a].x || 0) - (S.loc[b].x || 0)); if (!l.length) return;
  hitI = (hitI + 1) % l.length; const id = l[hitI], c = S.loc[id].c; if (c[0] === 's' && S.tab !== +c[1]) { S.tab = +c[1]; render(); } if (V.mode === 'tall' && V.pane !== paneOf(c)) Act.pane(paneOf(c), true); drawHeard();
  V.at = c === 'eq' ? { type: 'slot', slot: S.loc[id].slot } : { type: 'grid', c, x: S.loc[id].x, y: S.loc[id].y }; V.subject = id; Act.setAt(V.at, { force: true, quiet: true }); const e = els.get(id); if (e && !Fx.calm) e.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 380 }); marks();
}

/* 길게 눌러 풀기: 테두리 박음질이 한 땀씩 뜯긴다 */
const Hold = {
  start(id, after = 0) {
    if (V.hold || V.held || !id || !els.get(id)) return; if (S.loc[id].c === 'eq') return Act.no('입은 채로는 풀 수 없어요', els.get(id));
    const st = $('.st', els.get(id)), d = st.getAttribute('d'), seg = d.match(/M[^M]+/g) || []; V.hold = { id, p: 0, st, d, seg, t0: performance.now() + after, n: 0 }; const me = V.hold;
    const step = (now) => { if (V.hold !== me) return; const p = clamp((now - me.t0) / 950, 0, 1); if (now < me.t0) return requestAnimationFrame(step); me.p = p; const n = Math.floor(p * 14); if (n !== me.n) { me.n = n; Sfx.play('rip', { p }); buzz(6); }
      me.st.setAttribute('d', me.seg.slice(Math.floor(me.seg.length * p)).join('') || 'M0 0'); const e = els.get(id); if (e && !Fx.calm) e.style.transform = `rotate(${Math.sin(now / 28) * p * 1.6}deg) scale(${1 - p * 0.06})`; $$('.holdfill').forEach((f) => f.style.setProperty('--p', p)); drawTag();
      if (p >= 1) { V.hold = null; e.style.transform = ''; me.st.setAttribute('d', me.d); Act.dissolve(id); return; } requestAnimationFrame(step); };
    requestAnimationFrame(step);
  },
  stop() { const h = V.hold; if (!h) return false; V.hold = null; h.st.setAttribute('d', h.d); const e = els.get(h.id); if (e) e.style.transform = ''; $$('.holdfill').forEach((f) => f.style.setProperty('--p', 0)); drawTag(); return h.p > 0.05; },
};

/* 화면에 보이는 자리 그대로 움직이는 포커스 */
const Nav = {
  sheetOpen: () => !$('#sheet').hidden,
  home(p) { if (p === 'eq') return { type: 'slot', slot: V.held && slotsFor(V.held.primary)[0] || 'main' }; const c = p === 'bag' ? 'bag' : stashId(); return { type: 'grid', c, x: 0, y: 0 }; },
  targets() {
    const o = [], add = (at, r) => r && r.width && o.push({ at, r }), scope = Nav.sheetOpen() ? $('#sheet') : app;
    if (!Nav.sheetOpen() && isShown('eq')) for (const s of SLOT_IDS) add({ type: 'slot', slot: s }, atEl({ type: 'slot', slot: s }).getBoundingClientRect());
    if (V.held) { $$('.tabs button').forEach((b, i) => b.offsetParent && add({ type: 'tab', i }, b.getBoundingClientRect())); add({ type: 'basket' }, $('#btnBasket').getBoundingClientRect()); }
    else for (const e of $$('[data-nav]', scope)) if (e.offsetParent && !e.disabled) add(e.dataset.tab ? { type: 'tab', i: +e.dataset.tab } : { type: 'el', el: e }, e.getBoundingClientRect());
    return o;
  },
  move(d) {
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d], a = V.at, lost = !a || !atRect(a) || !atRect(a).width || (Nav.sheetOpen() && !(a.type === 'el' && $('#sheet').contains(a.el)));
    if (lost) { if (Nav.sheetOpen()) { const t = Nav.targets()[0]; if (t) Nav.go(t.at); } else Nav.go(V.mode === 'tall' ? Nav.home(V.pane) : Nav.home('bag')); return; }
    if (a.type === 'grid') {
      const z = gridSize(a.c), id = !V.held && itemAt(a); let x = a.x + dx, y = a.y + dy;
      if (V.held) { x = clamp(a.x, 0, Math.max(0, z.cols - V.held.W)) + dx; y = clamp(a.y, 0, Math.max(0, z.rows - V.held.H)) + dy; if (x >= 0 && y >= 0 && x + V.held.W <= z.cols && y + V.held.H <= z.rows) return Act.setAt({ type: 'grid', c: a.c, x, y }); }
      else { if (id) { const l = S.loc[id], [w, h] = dims(id, l.r); if (dx > 0) x = l.x + w; if (dx < 0) x = l.x - 1; if (dy > 0) y = l.y + h; if (dy < 0) y = l.y - 1; } if (x >= 0 && y >= 0 && x < z.cols && y < z.rows) return Act.setAt({ type: 'grid', c: a.c, x, y }); }
    }
    const from = atRect(a), src = a.type === 'grid' && !V.held ? cellRect(a.c, a.x, a.y) : from, fm = mid(src), list = Nav.targets().filter((t) => !sameAt(t.at, a));
    if (!Nav.sheetOpen()) for (const c of ['bag', stashId()]) if (isShown(c) && !(a.type === 'grid' && a.c === c)) {
      const g = gridEl(c).getBoundingClientRect(), z = gridSize(c), w = V.held ? V.held.W : 1, h = V.held ? V.held.H : 1; if (w > z.cols || h > z.rows) continue;
      let x = Math.floor((fm.x - g.left) / V.c - (w - 1) / 2), y = Math.floor((fm.y - g.top) / V.c - (h - 1) / 2); if (dx > 0) x = 0; if (dx < 0) x = z.cols - w; if (dy > 0) y = 0; if (dy < 0) y = z.rows - h;
      x = clamp(x, 0, z.cols - w); y = clamp(y, 0, z.rows - h); list.push({ at: { type: 'grid', c, x, y }, r: cellRect(c, x, y, w, h) });
    }
    let best = null; const tol = 0.35 * Math.min(from.width, from.height, V.c);
    for (const t of list) {
      const r = t.r, m = mid(r); const gap = dx > 0 ? r.left - from.right : dx < 0 ? from.left - r.right : dy > 0 ? r.top - from.bottom : from.top - r.bottom; if (gap < -tol) continue;
      const lo = dx ? Math.max(r.top, src.top) - Math.min(r.bottom, src.bottom) : Math.max(r.left, src.left) - Math.min(r.right, src.right), off = Math.max(0, lo), cen = dx ? Math.abs(m.y - fm.y) : Math.abs(m.x - fm.x);
      const s = Math.max(0, gap) + off * 2.2 + cen * 0.22; if (off > Math.max(0, gap) * 2.2 + V.c * 2.2) continue; if (!best || s < best.s) best = { s, at: t.at };
    }
    if (best) Nav.go(best.at); else { Sfx.play('bad'); const f = $('#focus'); if (!Fx.calm && !f.hidden) f.animate([{ translate: '0' }, { translate: `${dx * 5}px ${dy * 5}px` }, { translate: '0' }], { duration: 120 }); }
  },
  go(at) { Act.setAt(at); if (at.type === 'el') at.el.focus({ preventScroll: false }); else if (document.activeElement && document.activeElement !== document.body && document.activeElement.id !== 'q') document.activeElement.blur(); drawFocus(); },
  region(d) {
    if (Nav.sheetOpen()) return; const order = ['eq', 'bag', 'stash'], a = V.at, cur = !a ? 1 : a.type === 'slot' ? 0 : a.type === 'grid' ? (a.c === 'bag' ? 1 : 2) : a.type === 'tab' ? 2 : V.mode === 'tall' ? order.indexOf(V.pane) : 1; Nav.last[order[cur]] = a && (a.type === 'grid' || a.type === 'slot') ? a : Nav.last[order[cur]];
    const p = order[(cur + d + 3) % 3]; if (V.mode === 'tall') { V.pane = p; layout(); render(); }
    let at = Nav.last[p] || Nav.home(p); if (at.type === 'grid' && at.c !== 'bag') at = { ...at, c: stashId() };
    if (V.held && p === 'eq') { const id = V.held.primary, ok = slotsFor(id); at = { type: 'slot', slot: ok.length ? (ITEMS[id].kind === 'ring' && S.loc[id].c !== 'eq' ? J(id).best : ok[0]) : ITEMS[id].kind === 'gem' && J(id).spots.length ? J(id).spots[0].slot : 'main' }; }
    Nav.go(at); drawBar();
  },
  last: {},
};
function buzz(p) { try { if (V.dev === 'touch' && navigator.vibrate) navigator.vibrate(p); if (V.dev === 'pad' && !V.padEmu) { const g = [...navigator.getGamepads()].find(Boolean); if (g && g.vibrationActuator) { const d = Array.isArray(p) ? 40 : p * 2; g.vibrationActuator.playEffect('dual-rumble', { duration: d, strongMagnitude: 0.15, weakMagnitude: 0.45 }).catch(() => {}); } } } catch (e) { /* 진동이 없어도 그만 */ } }
function save() { if (V.demo || V.nosave) return; try { localStorage.setItem('solgi.v1', JSON.stringify({ S, text: V.text, vol: V.vol, calm: V.calm, padPref: V.padPref })); } catch (e) { /* 저장 못 해도 진행 */ } }
