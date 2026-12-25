/* 화면. S(게임 상태)와 V(보는 상태)를 읽어 그린다. */
let S = null;
const V = { mode: 'wide', pane: 'bag', dev: 'mouse', text: 0, at: null, sel: new Set(), held: null, plan: null, query: '', hits: null, Q: null, multi: false, wantSlot: null, subject: null, c: 43, padKind: 'xbox', padEmu: false, demo: false, vol: 0.6, calm: false, padPref: 'auto' };
const TEXT = [1, 1.18, 1.38];
const app = $('#app'), els = new Map();
const stashId = () => 's' + S.tab;
const gridEl = (c) => c === 'bag' ? $('#g-bag') : c === stashId() ? $('#g-stash') : null;
const paneOf = (c) => c === 'eq' ? 'eq' : c === 'bag' ? 'bag' : 'stash';
const isShown = (c) => V.mode === 'wide' || V.pane === paneOf(c);

function setupDom() {
  document.body.insertAdjacentHTML('beforeend', svgDefs()); makeWeave(); $('.logo').innerHTML = crossLogo();
  $('#legend').innerHTML = Object.keys(RARITY).map((r) => `<span class="rar">${swatch(r)}${RARITY[r].name}</span>`).join('');
  $('#g-bag').style.backgroundImage = gridCloth(BAG.cols, BAG.rows, 11); $('#g-stash').style.backgroundImage = gridCloth(STASH.cols, STASH.rows, 23);
  for (const g of $$('.grid')) g.insertAdjacentHTML('beforeend', '<div class="layer items"></div><div class="layer ghosts"></div>');
  $('.tabs').innerHTML = STASH_TABS.map((t, i) => `<button role="tab" data-nav data-tab="${i}">${t.name}<span class="n" hidden></span></button>`).join('');
  /* 재단본: 장비 칸 뒤에 깔리는 옷본 */
  $('#doll').innerHTML = `<svg viewBox="0 0 80 80"><path d="M34 3C34 0 46 0 46 3L47 16L56 19L77 30L79 60L64 60L62 40L56 36L57 58L61 79L42 79L40 63L38 79L19 79L23 58L24 36L18 40L16 60L1 60L3 30L24 19L33 16Z" fill="#fbfaf3" fill-opacity=".9" stroke="#4b6673" stroke-width=".6" stroke-dasharray="1.6 1.1"/><path d="M40 0V80M0 40H80" stroke="#b3263f" stroke-width=".22" stroke-dasharray="1 1" opacity=".5"/><g id="setlines"></g></svg>` +
    SLOT_IDS.map((s) => { const q = SLOTS[s]; return `<div class="slot${q.w < 2 ? ' small' : ''}" data-slot="${s}" style="left:calc(var(--e)*${q.x});top:calc(var(--e)*${q.y});width:calc(var(--e)*${q.w});height:calc(var(--e)*${q.h})"><div class="bed"><span>${q.name.replace(' ', '<br>')}</span></div></div>`; }).join('');
}

/* 배치: 칸 크기를 화면과 글자 크기에서 거꾸로 구한다 */
function layout() {
  const W_ = VW(), H_ = VH(), tall = W_ / H_ < 1.15 || W_ < 860;
  V.mode = tall ? 'tall' : 'wide'; app.dataset.mode = V.mode; app.dataset.pane = V.pane; app.dataset.dev = V.dev === 'key' ? 'mouse' : V.dev;
  const short = tall && W_ > H_ && H_ < 560; app.classList.toggle('short', short);
  _rem = 16 * (short ? clamp(H_ / 400, 0.88, 1.2) : tall ? clamp(Math.min(W_ / 390, H_ / 740), 0.9, 2.6) : clamp(Math.min(W_ / 1280, H_ / 720), 0.8, 4));
  const root = document.documentElement.style, t = TEXT[V.text]; root.fontSize = _rem + 'px'; root.setProperty('--t', t);
  const m = $('main').getBoundingClientRect(), gap = 0.6 * _rem, padX = 1.2 * _rem, padY = 1 * _rem;
  if (!tall) {
    const head = $('#p-stash .ph').offsetHeight + 0.35 * _rem, ver = 12.6 * _rem * (0.45 + 0.55 * t);
    let c = Math.min((m.height - head - padY - 4) / STASH.rows, (m.height - head - padY - gap - ver) / BAG.rows);
    const eRatio = 0.86, minE = 17.5 * _rem * (0.6 + 0.4 * t);
    c = Math.min(c, (m.width - 2 * gap - 3 * padX - 8) / (20 + 8 * eRatio));
    if (c * 8 * eRatio < minE) c = Math.min(c, (m.width - 2 * gap - 3 * padX - minE - 8) / 20);
    c = Math.floor(c);
    const e = Math.floor(Math.min(c * eRatio, (m.height - head - padY - 11.5 * _rem * t) / 8));
    root.setProperty('--colE', Math.max(minE, e * 8) + padX + 'px'); root.setProperty('--colS', c * 10 + padX + 4 + 'px');
    const left = m.width - (Math.max(minE, e * 8) + padX) - (c * 10 + padX + 4) - 2 * gap;
    root.setProperty('--colB', Math.floor(Math.min(left, (c * 10 + padX) * 1.35)) + 'px'); V.c = c; V.e = e;
  } else {
    const c = Math.floor(short ? Math.max(26, Math.min((m.height - 3.6 * _rem) / 8, m.width * 0.52 / 10)) : Math.min((m.width - 0.9 * _rem) / 10, 64 * _rem / 16));
    const ver = (V.pane === 'stash' ? 7.4 : 9.5) * _rem * t, paneMax = short ? m.height : Math.max(12 * _rem, m.height - ver - 0.4 * _rem);
    V.c = c; V.e = Math.floor(Math.min((m.width - _rem) / 8, (paneMax - 3.2 * _rem - 6.5 * _rem * t) / 8, c * 1.05)); V.e = Math.max(V.e, 24);
    root.setProperty('--paneMax', Math.floor(paneMax) + 'px');
  }
  root.setProperty('--c', V.c + 'px');
  if (!tall) $('#legend').hidden = m.height - 12 * V.c - $('#p-stash .ph').offsetHeight - 1.6 * _rem < 1.7 * _rem * t || c10() < 25 * _rem * t; root.setProperty('--e', V.e + 'px');
  $('#g-bag').style.width = V.c * BAG.cols + 'px'; $('#g-bag').style.height = V.c * BAG.rows + 'px'; $('#g-stash').style.width = V.c * STASH.cols + 'px'; $('#g-stash').style.height = V.c * STASH.rows + 'px';
}
function c10() { return V.c * 10; }
let relayoutT; function relayout() { cancelAnimationFrame(relayoutT); relayoutT = requestAnimationFrame(() => { layout(); drawGround(); Fx.size(); render(); drawBar(); }); }

const judgeMemo = new Map();
function J(id, slot) { const k = id + (slot || ''); if (!judgeMemo.has(k)) judgeMemo.set(k, judge(S, id, slot)); return judgeMemo.get(k); }

function itemLabel(id) {
  const it = ITEMS[id], v = shortVerdict(J(id));
  return `${it.name}, ${RARITY[it.rarity].name} ${it.kind === 'gem' ? '보석' : BASES[it.base].type}, ${v.text}`;
}
function render() {
  judgeMemo.clear();
  const eq = eqOf(S), want = new Map();
  for (const s in eq) want.set(eq[s], $(`.slot[data-slot=${s}]`));
  for (const c of ['bag', stashId()]) for (const id of idsIn(S, c)) want.set(id, $('.items', gridEl(c)));
  $('#g-stash').dataset.c = stashId();
  for (const [id, el] of els) if (!want.has(id)) { if (V.held && V.held.ids.includes(id)) el.classList.add('away'); else { el.remove(); els.delete(id); } }
  for (const [id, parent] of want) {
    let el = els.get(id); const l = S.loc[id], worn = l.c === 'eq', r = worn ? 0 : l.r;
    if (!el) { el = document.createElement('div'); el.className = 'it' + (ITEMS[id].w * ITEMS[id].h === 1 ? ' tiny' : ''); el.dataset.id = id; el.setAttribute('role', 'img'); els.set(id, el); }
    if (el.parentNode !== parent) parent.appendChild(el);
    const sig = r + (S.sock[id] || []).join();
    if (el._sig !== sig) { el._sig = sig; el.innerHTML = itemSVG(S, id, r) + '<i class="up" hidden>▲</i>'; }
    if (worn) el.style.cssText = '';
    else { const [w, h] = dims(id, r); el.style.cssText = `left:calc(var(--c)*${l.x});top:calc(var(--c)*${l.y});width:calc(var(--c)*${w});height:calc(var(--c)*${h})`; }
    el.classList.remove('away');
    el.setAttribute('aria-label', itemLabel(id));
    const it = ITEMS[id]; $('.up', el).hidden = worn || it.kind === 'gem' || !(['up', 'leanup'].includes(J(id).grade) && J(id).d.score > 0.08);
  }
  marks(); drawSide(eq); drawVerdict();
}
function marks() {
  for (const [id, el] of els) {
    el.classList.toggle('lifted', !!V.held && V.held.ids.includes(id));
    el.classList.toggle('sel', V.sel.has(id));
    el.classList.toggle('dim', !!V.hits && !V.hits.has(id) && !(V.held && V.held.ids.includes(id)));
    el.classList.toggle('hit', !!V.hits && V.hits.has(id) && !V.sel.has(id));
  }
}
function drawSide(eq) {
  const t = calc(S, eq);
  $('#sum').innerHTML = `<div class="big2"><div><span>초당 피해</span><b>${fmt(t.dps)}</b></div><div><span>버티는 힘</span><b>${fmt(t.ehp)}</b></div></div><div class="res">` +
    RESISTS.map((r) => `<div>${resIcon(r)}<span>${STATS[r].name.replace(' 저항', '')}</span><b>${t[r]}%${t[r] >= RES_CAP ? ' 상한' : ''}</b></div>`).join('') + `<div><span>생명력</span><b></b><b>${fmt(t.life)}</b></div><div><span>이동</span><b></b><b>+${t.ms}%</b></div></div>` +
    Object.keys(t.sets).map((k) => { const n = t.sets[k], s = SETS[k], next = Object.keys(s.tiers).find((q) => +q > n), on = Object.keys(s.tiers).filter((q) => +q <= n); return `<div class="set"><b>${s.name}</b><span class="dots">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span><br>${on.length ? '켜짐: ' + on.map((q) => modsText(s.tiers[q])).join(', ') : '아직 켜진 효과가 없어요'}${next ? `<br>${next}벌이면 ${modsText(s.tiers[next])}` : ''}</div>`; }).join('');
  /* 한벌끼리는 실로 이어져 보인다 */
  $('#setlines').innerHTML = Object.keys(t.sets).filter((k) => t.sets[k] > 1).map((k) => {
    const p = SLOT_IDS.filter((s) => eq[s] && ITEMS[eq[s]].set === k).map((s) => [(SLOTS[s].x + SLOTS[s].w / 2) * 10, (SLOTS[s].y + SLOTS[s].h / 2) * 10]);
    const d = 'M' + p.map((q) => q.join(' ')).join('L'); return `<path d="${d}" fill="none" stroke="#17212d" stroke-width="2"/><path d="${d}" fill="none" stroke="${SETS[k].thread}" stroke-width="1.1" stroke-dasharray="2 .8"/>`;
  }).join('');
  $('#eqsub').textContent = `${Object.keys(eq).length}/12칸`;
  const f = freeStats(occOf(S, 'bag')); $('#bagsub').textContent = `빈칸 ${f.free}`;
  $$('.tabs button').forEach((b, i) => { b.setAttribute('aria-selected', i === S.tab); const n = V.hits ? idsIn(S, 's' + i).filter((id) => V.hits.has(id)).length : 0, e = $('.n', b); e.hidden = !V.hits || !n; e.textContent = n; });
  $$('.panes button').forEach((b) => { b.setAttribute('aria-current', b.dataset.pane === V.pane); });
  $('#yarn').textContent = S.thread; $('#btnBasket b').textContent = idsIn(S, 'trash').length; $('#btnUndo').disabled = !Hist.past.length;
}
const RI = { rF: ['#e4543a', 'M12 2C14 8 20 10 19 16A7 7 0 0 1 5 16C5 12 8 11 8 7C10 8 11 9 11.5 11C13 9 13 5 12 2Z'], rC: ['#2d7fb8', 'M12 2V22M3.500 7L20.500 17M20.500 7L3.500 17'], rL: ['#b07c00', 'M14 2L5 13H11L9 22L19 10H13Z'], rP: ['#3f8a28', 'M12 3C17 9 19 12 19 15.500A7 6.500 0 0 1 5 15.500C5 12 7 9 12 3ZM9 15H9.100M14 17H14.100'] };
const resIcon = (r) => `<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="${RI[r][1]}" fill="${r === 'rC' ? 'none' : RI[r][0]}" stroke="${r === 'rC' ? RI[r][0] : INK}" stroke-width="${r === 'rC' ? 3 : 1.6}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function swatch(r) { const [bg, th] = FABRIC[r]; return `<svg class="sw" viewBox="0 0 64 32" aria-hidden="true"><rect width="64" height="32" rx="2" fill="${bg}"/><rect width="64" height="32" fill="url(#wv-${r})"/><path d="${stitchPath(r, 64, 32)}" stroke="${th}" stroke-width="2" fill="none" stroke-linecap="round"/><g transform="translate(${RARITY[r].rank === 5 ? 23 : 32 - RARITY[r].rank * 4.6 + 4.6} 16) rotate(-90) scale(1.45)">${pips(RARITY[r].rank, 0, 0, '#fff', INK)}</g></svg>`; }
const rarTag = (it) => `<span class="rar">${swatch(it.rarity)}${RARITY[it.rarity].name}(${RARITY[it.rarity].alias}) ${it.kind === 'gem' ? '보석' : (it.hand === 2 ? '양손 ' : '') + BASES[it.base].type.replace('양손', '')}</span>`;

/* 결론 판. 등급 표시 → 한 문장 → 막대 → 물건 정보 순서로 읽힌다. */
function itemCard(id) {
  const it = ITEMS[id], li = (k, v, c = '') => `<span class="${c}">${modText(k, v)}</span>`;
  let m = it.dmg ? `<span class="imp">무기 피해 ${it.dmg[0]}~${it.dmg[1]}</span><span class="imp">초당 ${it.aps.toFixed(2)}번</span>` : '';
  for (const k in it.imp) m += li(k, it.imp[k], 'imp'); for (const k in it.aff) m += li(k, it.aff[k]);
  if (it.gem) m += `<span>무기에: ${modsText(it.inWeapon)}</span><span>다른 곳에: ${modsText(it.inArmor)}</span>`;
  (S.sock[id] || []).forEach((g) => { m += g ? `<span class="g">◆ ${modsText(it.kind === 'weapon' ? ITEMS[g].inWeapon : ITEMS[g].inArmor)}</span>` : '<span class="imp">◌ 빈 구멍</span>'; });
  const st = it.set && SETS[it.set];
  return `<div class="card"><div class="nm"><b>${it.name}</b>${rarTag(it)}</div><div class="mods">${m}</div>${st ? `<div class="flav">${st.name} ${Object.keys(st.tiers).map((n) => `${n}벌 ${modsText(st.tiers[n])}`).join(' / ')}</div>` : ''}${it.note ? `<div class="flav">${it.note}</div>` : ''}</div>`;
}
function bars(d) {
  const one = (nm, a, b, txt) => { const mx = Math.max(a, b) * 1.06, lo = Math.min(a, b) / mx * 100, hi = Math.max(a, b) / mx * 100; return `<div class="bar"><span>${nm}</span><span class="tr"><i class="base" style="left:0;width:${lo}%"></i><i class="${b >= a ? 'plus' : 'minus'}" style="left:${lo}%;width:${hi - lo}%"></i></span><b class="${b > a ? 'p' : b < a ? 'm' : ''}">${txt}</b></div>`; };
  const pc = (x) => Math.round(x * 100) ? pctText(x) : '그대로';
  let h = one('초당 피해', d.a.dps, d.b.dps, `${fmt(d.b.dps)} (${pc(d.dps)})`) + one('버티는 힘', d.a.ehp, d.b.ehp, `${fmt(d.b.ehp)} (${pc(d.ehp)})`);
  for (const r of RESISTS) { const a = d.a[r], b = d.b[r]; if (a === b || (Math.min(a, b) >= RES_CAP)) continue; const lo = Math.min(a, b), hi = Math.max(a, b); h += `<div class="bar"><span>${resIcon(r)} ${STATS[r].name.replace(' 저항', '')}</span><span class="tr"><i class="base" style="left:0;width:${Math.max(0, lo)}%"></i><i class="${b > a ? 'plus' : 'minus'}" style="left:${Math.max(0, lo)}%;width:${Math.min(100, hi) - Math.max(0, lo)}%"></i><i class="cap" style="left:${RES_CAP}%"></i></span><b class="${b > a ? 'p' : 'm'}">${a}→${b}%</b></div>`; }
  return `<div class="bars">${h}</div>`;
}
function drawVerdict() {
  const box = $('#p-ver'), el = $('#ver'), id = V.held ? V.held.primary : V.subject; let slot = V.wantSlot;
  if (V.held && V.at && V.at.type === 'slot' && slotsFor(id).includes(V.at.slot)) slot = V.at.slot;
  const sig = id ? id + slot + V.sel.size + S.loc[id].c : 'none' + V.sel.size; const top = el._sig === sig ? el.scrollTop : 0; el._sig = sig;
  box.classList.remove('good', 'bad', 'mid'); el.classList.toggle('split', (V.mode === 'wide' || app.classList.contains('short')) && el.clientWidth > 23 * _rem * TEXT[V.text]);
  if (V.sel.size > 1 && !V.held) {
    const ids = [...V.sel], cells = sum(ids.map((i) => ITEMS[i].w * ITEMS[i].h));
    el.innerHTML = `<div class="empty"><h3>${ids.length}개를 모았어요</h3><p>모두 <b>${cells}칸</b>이에요. 하나를 끌면 전부 따라와요.</p><p>${ids.slice(0, 6).map((i) => ITEMS[i].name).join(', ')}${ids.length > 6 ? ` 외 ${ids.length - 6}개` : ''}</p></div>`; return;
  }
  if (!id || !S.loc[id] || ['trash', 'gone'].includes(S.loc[id].c)) {
    el.innerHTML = `<div class="empty"><h3>무엇을 대 볼까요?</h3><p>물건을 가리키면 지금 입은 것과 견줘서 <b>결론부터</b> 말해 줘요.</p><p>▲ 표시가 붙은 물건은 지금 것보다 좋아요.</p></div><div class="leg">${Object.keys(RARITY).map((r) => `<span class="rar">${swatch(r)}${RARITY[r].name}</span>`).join('')}</div>`; return;
  }
  const j = J(id, slot), it = ITEMS[id];
  if (j.kind === 'gem') {
    const sh = shortVerdict(j); box.classList.add(sh.tone);
    el.innerHTML = `<div class="vh"><span class="vm">${sh.mark}</span><span class="vw">${j.spots.length ? '박을 데가 있어요' : '지금은 박을 데가 없어요'}</span><span class="vs">${it.name}</span></div><p class="vl">${j.line}</p><div class="vb"><div>${j.spots.slice(1, 4).map((s) => `<div class="note">‘${ITEMS[s.host].name}’에 박으면 ${modsText(s.mod)}</div>`).join('')}</div>${itemCard(id)}</div>`; el.scrollTop = top; return;
  }
  if (j.kind === 'worn') {
    el.innerHTML = `<div class="vh"><span class="vm" style="background:var(--ink)">●</span><span class="vw">지금 ${j.slot.startsWith('ring') ? SLOTS[j.slot].name.replace(' 반지', '에 ') : ''}${WORN[BASES[it.base].wear]} 있어요</span><span class="vs">${it.name}</span></div><p class="vl">${j.line}</p><div class="vb"><div>${bars(j.d)}</div>${itemCard(id)}</div>`; el.scrollTop = top; return;
  }
  const g = GRADE[j.grade]; box.classList.add(g.tone);
  const cur = eqOf(S)[j.slot], vs = cur ? `‘${ITEMS[cur].name}’${j.removed.length > 1 ? `, ‘${ITEMS[j.removed[1]].name}’` : ''} 대신` : j.removed.length ? `‘${ITEMS[j.removed[0]].name}’ 대신` : `빈 ${SLOTS[j.slot].name} 자리에`;
  const ring = j.ring || j.opts.length > 1 ? `<span class="side" role="group" aria-label="비교할 반지 칸">${['ringL', 'ringR'].map((s) => `<button data-side="${s}" aria-pressed="${j.slot === s}">${s === 'ringL' ? '왼쪽' : '오른쪽'}${j.best === s ? ' 추천' : ''}</button>`).join('')}</span>` : '';
  const said = j.line, rest = [...j.d.pros.map((o) => [1, o]), ...j.d.cons.map((o) => [0, o])].filter(([, o]) => o.more);
  el.innerHTML = `<div class="vh"><span class="vm">${g.mark}</span><span class="vw">${g.word}</span><span class="vs" style="display:flex;align-items:center;gap:.4rem;flex-wrap:wrap">${vs}${ring}</span></div><p class="vl">${said}</p><div class="vb"><div>${rest.map(([p, o]) => `<div class="note">${p ? '켜지는' : '풀리는'} 효과: ${o.more}</div>`).join('')}${j.notes.map((n) => `<div class="note">${n.text}</div>`).join('')}${bars(j.d)}</div>${itemCard(id)}</div>`;
  el.scrollTop = top;
}

/* 물건 옆 꼬리표 */
function drawTag() {
  const t = $('#tag'); let html = '', tone = '', r = null;
  if (V.hold) { html = `실 푸는 중… ${Math.round(V.hold.p * 100)}%`; tone = 'bad'; const e = els.get(V.hold.id); r = e && e.getBoundingClientRect(); }
  else if (V.held) {
    if (V.plan) { const p = V.plan, w = { place: '여기에 놓아요', back: '제자리예요', swap: p.displaced && p.displaced.length > 1 ? `${p.displaced.length}개와 자리를 바꿔요` : p.displaced && p.displaced.length ? `‘${ITEMS[p.displaced[0]].name}’, 자리를 바꿔요` : '', socket: p.host ? `‘${ITEMS[p.host].name}’에 박아요` : '', equip: '', discard: '바구니에 버려요', send: `${p.into ? gridName(p.into) : ''}에 넣어요`, scatter: '빈틈에 나눠 넣어요' }[p.kind];
      if (p.kind === 'equip') { const v = shortVerdict(J(V.held.primary, p.slot)); html = `<b>${v.mark}</b>${v.text}${v.but ? `<span>${v.but.mark} ${v.but.text}</span>` : ''}`; tone = v.tone; } else { html = p.ok ? w : `<b>✕</b>${p.reason}`; tone = p.ok ? (p.kind === 'swap' ? 'mid' : '') : 'bad'; } }
    const h = $('#held .hp'); r = h && h.getBoundingClientRect();
  } else if (V.subject && V.at && !V.lasso && V.dev !== 'touch') {
    const e = els.get(V.subject); if (e && itemAt(V.at) === V.subject) { r = e.getBoundingClientRect(); const v = shortVerdict(J(V.subject)); html = `<b>${v.mark}</b>${v.text}${v.but ? `<span>${v.but.mark} ${v.but.text}</span>` : ''}`; tone = v.tone; }
  }
  if (!html || !r || !r.width) { t.hidden = true; return; }
  t.hidden = false; if (t._h !== html) t.innerHTML = t._h = html; t.className = tone;
  const b = t.getBoundingClientRect(); let x = r.right + 0.35 * rem(), y = r.top - 0.1 * rem();
  if (x + b.width > VW() - 6) { x = clamp(r.left, 6, VW() - b.width - 6); y = r.top - b.height - 0.4 * rem(); if (y < 4) y = r.bottom + 0.4 * rem(); }
  t.style.transform = `translate(${Math.round(x)}px,${Math.round(clamp(y, 4, VH() - b.height - 4))}px)`;
}

/* 미리보기: 놓일 자리, 밀려난 물건이 갈 자리 */
function drawPlan() {
  $$('.ghost').forEach((g) => g.remove()); $$('.bump').forEach((e) => e.classList.remove('bump')); $$('.slot').forEach((s) => s.classList.remove('can', 'go', 'no'));
  $$('.zone').forEach((z) => z.classList.remove('over')); const p = V.plan; if (!V.held) return;
  if (V.held.ids.length === 1) { const k = ITEMS[V.held.ids[0]].kind; $$('.slot').forEach((s) => { const q = s.dataset.slot; if (SLOTS[q].kinds.includes(k) || (k === 'gem' && (S.sock[eqOf(S)[q]] || []).includes(null))) s.classList.add('can'); }); }
  if (!p) return;
  const add = (to, id, cls, txt) => { const g = gridEl(to.c); if (!g) return; const [w, h] = dims(id, to.r); $('.ghosts', g).insertAdjacentHTML('beforeend', `<div class="ghost ${cls}" style="left:${to.x * V.c}px;top:${to.y * V.c}px;width:${w * V.c}px;height:${h * V.c}px">${txt ? `<b>${txt}</b>` : ''}</div>`); };
  const held = new Set(V.held.ids), t = p.target || V.at;
  if (t && t.type === 'slot') { const e = $(`.slot[data-slot=${t.slot}]`); e.classList.add(p.ok ? 'go' : 'no'); (p.displaced || []).forEach((id) => els.get(id) && els.get(id).classList.add('bump')); if (p.ok) p.moves.forEach((m) => { if (!held.has(m.id) && GRID_IDS.includes(m.to.c)) add(m.to, m.id, 'out', '여기로'); }); return; }
  if (!p.ok) { if (t && t.type === 'grid') { const z = gridSize(t.c); if (V.held.W <= z.cols && V.held.H <= z.rows) V.held.parts.forEach((q) => add({ c: t.c, x: clamp(t.x, 0, z.cols - V.held.W) + q.dx, y: clamp(t.y, 0, z.rows - V.held.H) + q.dy, r: q.r }, q.id, 'no', '')); } return; }
  if (p.kind === 'socket') { const e = els.get(p.host); if (e) e.classList.add('bump'); return; }
  for (const m of p.moves) if (GRID_IDS.includes(m.to.c)) add(m.to, m.id, held.has(m.id) ? (p.kind === 'swap' ? 'swap' : 'ok') : 'out', held.has(m.id) ? '' : '여기로');
  (p.displaced || []).forEach((id) => els.get(id) && els.get(id).classList.add('bump'));
}

/* 들고 있는 물건: 핀에 꽂힌 천처럼 흔들린다 */
const Carry = { x: 0, y: 0, vx: 0, ang: 0, va: 0, on: false,
  start() {
    const h = V.held; $('#held').innerHTML = `<div class="swing"></div>`; this.build(); this.ang = 0; this.va = 0; this.fresh = true;
    if (!this.on) { this.on = true; requestAnimationFrame((t) => this.tick(t)); }
    Fx.held(() => { if (!V.held) return null; const pin = this.pin(); return V.held.ids.slice(0, 12).map((id) => { const e = els.get(id); if (!e || !e.isConnected || !e.offsetParent || e.classList.contains('away')) return null; const a = mid(e.getBoundingClientRect()); return Math.hypot(a.x - pin.x, a.y - pin.y) < V.c * 0.7 ? null : { a, b: pin, sag: Math.min(60, Math.abs(a.x - pin.x) * 0.2 + 14), c: threadColor(id) }; }).filter(Boolean); });
  },
  build(turn) {
    const h = V.held, c = V.c, sw = $('#held .swing'); if (!sw) return;
    sw.innerHTML = h.parts.map((p) => `<div class="hp" style="left:${(p.dx - h.gx) * c}px;top:${(p.dy - h.gy) * c}px;width:${p.w * c}px;height:${p.h * c}px">${itemSVG(S, p.id, p.r)}</div>`).join('') + '<i class="pin"></i>';
    if (turn && !Fx.calm) sw.animate([{ rotate: '-90deg' }, { rotate: '6deg', offset: 0.7 }, { rotate: '0deg' }], { duration: 190, easing: 'ease-out' });
  },
  pin() { return { x: this.x, y: this.y }; },
  goal() {
    const h = V.held, c = V.c;
    if (h.follow === 'pointer') return { x: h.px, y: h.py - (h.lift || 0) };
    const t = V.at; if (!t) return { x: this.x, y: this.y };
    if (t.type === 'grid') { const g = gridEl(t.c); if (g) { const r = g.getBoundingClientRect(), z = gridSize(t.c); return { x: r.left + (clamp(t.x, 0, Math.max(0, z.cols - h.W)) + h.gx) * c, y: r.top + (clamp(t.y, 0, Math.max(0, z.rows - h.H)) + h.gy) * c - c * 0.16 }; } }
    const e = atEl(t); if (e) { const m = mid(e.getBoundingClientRect()); return { x: m.x + (h.gx - h.W / 2) * c, y: m.y + (h.gy - h.H / 2) * c - c * 0.16 }; }
    return { x: this.x, y: this.y };
  },
  tick() {
    if (!V.held) { this.on = false; $('#held').innerHTML = ''; return; }
    const g = this.goal(), k = this.fresh || V.held.follow === 'pointer' ? 1 : 0.42, ox = this.x; this.x = lerp(this.x, g.x, k); this.y = lerp(this.y, g.y, k); const dx = this.fresh ? 0 : this.x - ox; this.fresh = false;
    this.va += (-dx * 0.16 / Math.max(1, _rem / 16) - this.ang) * 0.16; this.va *= 0.8; this.ang = clamp(this.ang + this.va, -14, 14); if (Fx.calm) this.ang = 0;
    const sw = $('#held .swing'); if (sw) sw.style.transform = `translate(${this.x}px,${this.y}px) rotate(${this.ang.toFixed(2)}deg)`;
    drawTag(); requestAnimationFrame(() => this.tick());
  } };
const threadColor = (id) => ({ cotton: '#d8d0b8', ramie: '#a9d6ee', silk: '#f0b63a', brocade: '#ff8fa0', suit: '#8fe0b8' })[ITEMS[id].rarity];

/* 바뀐 자리로 미끄러지듯 옮긴다 (FLIP) */
function rectsNow() { const m = new Map(); for (const [id, e] of els) if (e.offsetParent && !e.classList.contains('away')) m.set(id, e.getBoundingClientRect()); if (V.held) $$('#held .hp').forEach((h, i) => m.set(V.held.parts[i].id, h.getBoundingClientRect())); return m; }
function flip(before, o = {}) {
  const ids = [...els.keys()].filter((id) => els.get(id).offsetParent), list = [];
  for (const id of ids) { const e = els.get(id), a = before.get(id), b = e.getBoundingClientRect(); if (!a || !b.width) continue; const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2; if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(a.width - b.width) < 1) continue; list.push({ id, e, a, b, dx, dy, d: Math.hypot(dx, dy) }); }
  if (o.sort) list.sort((p, q) => p.b.top - q.b.top || p.b.left - q.b.left);
  list.forEach((m, i) => {
    const turned = (m.a.width > m.a.height) !== (m.b.width > m.b.height) && Math.abs(m.a.width - m.b.width) > 2, delay = o.sort ? i * Math.min(26, 520 / list.length) : 0, dur = o.sort ? 460 : clamp(130 + m.d * 0.25, 150, 330);
    m.e.style.zIndex = 5; const sc = turned ? 1 : m.a.width / m.b.width, tr = (x, y, r, s) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
    const mine = o.dropped && o.dropped.includes(m.id);
    const an = m.e.animate(Fx.calm ? [{ opacity: 0.4 }, { opacity: 1 }] : o.sort ? [{ transform: tr(m.dx, m.dy, turned ? -90 : 0, sc) }, { transform: tr(m.dx * 0.5, m.dy * 0.5 - V.c * 0.35, turned ? -45 : 0, 1.08), offset: 0.5 }, { transform: 'none' }] : [{ transform: tr(m.dx, m.dy, turned && !mine ? -90 : 0, mine ? sc : sc) }, ...(mine ? [{ transform: 'scale(1.03,.95)', offset: 0.8 }] : []), { transform: 'none' }], { duration: dur, delay, fill: 'backwards', easing: o.sort ? 'cubic-bezier(.45,0,.2,1)' : 'cubic-bezier(.2,.75,.3,1)' });
    an.onfinish = () => { m.e.style.zIndex = ''; };
    if (!mine && (o.sort || o.trail) && m.d > V.c * 0.6) Fx.thread(mid(m.a), mid(m.b), threadColor(m.id), { delay, dur, fade: o.sort ? 620 : 420, sag: -V.c * 0.5 });
  });
  return list.length;
}
/* 보이지 않는 곳으로 갔을 때는 그 이름표로 날아간다 */
function flyTo(id, from, el) {
  if (!from || !el || Fx.calm) return; const r = el.getBoundingClientRect(); if (!r.width) return;
  const d = document.createElement('div'); d.style.cssText = `position:fixed;z-index:52;pointer-events:none;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`; d.innerHTML = itemSVG(S, id, from.width > from.height !== (ITEMS[id].w > ITEMS[id].h) ? 1 : 0); document.body.append(d);
  const a = mid(from), b = mid(r); Fx.thread(a, b, threadColor(id), { dur: 300 });
  d.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) scale(.18)`, opacity: 0.6 }], { duration: 330, easing: 'cubic-bezier(.5,0,.6,1)' }).onfinish = () => d.remove();
}
function settle(id) { const e = els.get(id); if (!e || Fx.calm) return; e.classList.remove('settle'); void e.offsetWidth; e.classList.add('settle'); setTimeout(() => e.classList.remove('settle'), 450); }
function shake(el) { if (el && !Fx.calm) el.animate([{ translate: '0' }, { translate: '-.35rem' }, { translate: '.3rem' }, { translate: '-.15rem' }, { translate: '0' }], { duration: 220 }); }
const announce = (t) => { const l = $('#live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };
function toast(text, undo) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${esc(text)}</span>` + (undo ? '<button>되돌리기</button>' : '');
  const box = $('#toasts'); while (box.children.length > 1) box.firstChild.remove(); box.append(t); if (undo) $('button', t).onclick = () => { Act.undo(); t.remove(); };
  setTimeout(() => t.remove(), undo ? 6000 : 2600);
}
