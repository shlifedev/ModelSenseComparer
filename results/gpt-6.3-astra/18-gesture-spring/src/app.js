'use strict';
const $ = (s) => document.querySelector(s);
const icons = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
  book: 'M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4 2.6Q12 12.3 12 14m0 3h.01"/>',
  sound: 'M11 4 5 9H2v6h3l6 5ZM15 9q3 3 0 6m3-10q7 7 0 14',
  mute: 'M11 4 5 9H2v6h3l6 5ZM16 10l5 5m0-5-5 5',
  heart: 'M12 21C-6 10 5-1 12 6.3 19-1 30 10 12 21Z',
  down: 'M5 9l7 7 7-7',
  check: 'M4 12l5 5L20 6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  x: 'M5 5l14 14m0-14L5 19',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  trash: 'M3 6h18M9 6V3h6v3M5.5 6l1 15h11l1-15M10 10v7m4-7v7',
  mountain: 'M1 19 10 4l5 8 3-4 5 11ZM6 11l3 1 2-2 3 2',
  plus: 'M5 12h14m-7-7v14',
  minus: 'M5 12h14',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
  sky: 'M7 19a5 5 0 1 1 .4-10 6 6 0 0 1 11.5 2 4 4 0 0 1-1 8Z',
  wave: 'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
};
function icon(name) {
  const d = icons[name];
  return `<svg class="${name}Icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${d.startsWith('<') ? d : '<path d="' + d + '"/>'}</svg>`;
}
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
// Demo and verification runs use a fresh in-memory album.
const params = new URLSearchParams(location.search),
  testing = params.get('verify') === '1',
  showing = params.get('demo') === '1' && !testing;
const storeKey = 'wayfare.v1',
  dateOf = (e) => e.date.replaceAll('-', '. '),
  src = (id, small = true) => 'photos/' + id + (small ? '-sm' : '') + '.webp';
const viewport = $('#viewport'),
  feed = $('#feed'),
  cards = $('#cards'),
  menu = $('#menu'),
  detail = $('#detail'),
  slides = $('#slides'),
  sheet = $('#sheet'),
  body = $('#pageBody'),
  guide = $('#guide');
const scrollYpx = new Spring(0, 160, 24),
  opening = new Spring(0, 245, 29, 0.0004),
  dx = new Spring(),
  dy = new Spring(),
  page = new Spring(0, 300, 32),
  zoom = new Spring(1, 285, 31, 0.0005),
  panX = new Spring(),
  panY = new Spring(),
  travel = new Spring(0, 265, 31);
const zoomAxes = [zoom, panX, panY],
  dismissAxes = [opening, dx, dy],
  contacts = new Map(),
  tiles = new Map(),
  frames = new Map();
const defaultOrder = entries.map((e) => e.id);
let order = [...defaultOrder],
  favorites = new Set([1, 5, 8, 13, 21, 23, 31, 37, 43, 54, 59]),
  sorting = 'new',
  removed = [],
  dirty = false;
let list = false,
  onlyLiked = false,
  visible = [],
  L = {},
  view = null,
  gesture = null,
  lastTap = null,
  wheel = null,
  dragId = null,
  dropId = null;
let time = 0,
  frameTime = 0,
  refreshUntil = 0,
  refreshCount = 0,
  noticeUntil = 0,
  sound = null,
  focusScroll = true;
function persist() {
  if (testing || showing) return;
  try {
    localStorage.setItem(storeKey, JSON.stringify({ order, favorites: [...favorites], sorting }));
    dirty = false;
  } catch {
    dirty = true;
  }
}
function read() {
  if (testing || showing || dirty) return;
  try {
    const d = JSON.parse(localStorage.getItem(storeKey));
    if (d && Array.isArray(d.order) && d.order.every((id) => entries[id])) {
      order = d.order;
      favorites = new Set(d.favorites);
      sorting = d.sorting;
    }
  } catch {}
}
function tick(freq = 540) {
  if (!sound) return;
  const o = sound.createOscillator(),
    g = sound.createGain(),
    t = sound.currentTime;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.73, t + 0.075);
  g.gain.setValueAtTime(0.045, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g);
  g.connect(sound.destination);
  o.start();
  o.stop(t + 0.1);
}
function audioButton() {
  $('#audio').innerHTML = icon(sound ? 'sound' : 'mute');
  $('#audio').title = sound ? '소리 끄기' : '소리 켜기';
  $('#audio').setAttribute('aria-label', $('#audio').title);
}
$('#audio').onclick = () => {
  if (sound) {
    sound.close();
    sound = null;
  } else {
    sound = new AudioContext();
    tick();
  }
  audioButton();
};
function press(el, v) {
  el.setAttribute('aria-pressed', v);
}
const move = (el, x, y, extra = '') => (el.style.transform = `translate3d(${x}px,${y}px,0) ${extra}`);
function mark(id) {
  const el = tiles.get(id)?.el.querySelector('.heart');
  if (el) press(el, favorites.has(id));
  if (view?.id === id) press($('#detailHeart'), favorites.has(id));
}
function like(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  persist();
  mark(id);
  tick(740);
  if (onlyLiked && !view) layout();
}
function notice(text, undo = false) {
  $('#toast span').textContent = text;
  $('#undo').hidden = !undo;
  $('#toast').hidden = false;
  noticeUntil = time + (undo ? 6500 : 1750);
}
function remove(id) {
  let index = order.indexOf(id);
  if (index < 0) return;
  order.splice(index, 1);
  removed.push({ id, index });
  persist();
  layout();
  tick(250);
  notice(entries[id].place + ' 기록을 지웠어요', true);
  focusTile(Math.min(index, visible.length - 1), false);
}
function undo() {
  let d = removed.pop();
  if (!d) return;
  order.splice(d.index, 0, d.id);
  persist();
  layout();
  focusTile(visible.indexOf(d.id));
  notice('기록을 복원했어요', removed.length > 0);
  tick();
}
function tileFor(e) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.id = e.id;
  el.tabIndex = 0;
  el.role = 'button';
  el.setAttribute('aria-label', e.place + ' ' + e.title + ' 열기');
  const img = `<img src="${src(e.id)}" alt="${e.place} 풍경" draggable="false">`;
  el.innerHTML = list
    ? `<button tabindex="-1" class="delete">${icon('trash')}삭제</button><div class="front">${img}<div class="summary">
    <div class="byline"><b>${icon('pin')}${e.place}</b> ${dateOf(e)}</div>
    <h2>${e.title}</h2><p>${e.body}</p></div><button class="icon erase" aria-label="삭제 열기">${icon('trash')}</button></div>`
    : `<div class="photo">${img}<button class="heart" aria-label="${e.place} 좋아요" aria-pressed="${favorites.has(e.id)}">${icon('heart')}</button>
    <div class="caption"><div class="place">${icon('pin')}${e.place}${e.place === e.country ? '' : ', ' + e.country}</div><time class="date">${dateOf(e)}</time></div></div>`;
  const t = {
    el,
    id: e.id,
    x: new Spring(),
    y: new Spring(),
    swipe: new Spring(),
    lift: new Spring(0, 410, 34, 0.001),
    front: el.querySelector('.front'),
  };
  tiles.set(e.id, t);
  return t;
}
function point(i) {
  return { x: (i % L.cols) * (L.w + L.gap), y: Math.floor(i / L.cols) * (L.h + L.gap) };
}
function placeTiles(hard = false) {
  visible.forEach((id, i) => {
    let t = tiles.get(id),
      p = point(i);
    if (id === dragId) return;
    if (hard || !t.placed) {
      t.x.set(p.x);
      t.y.set(p.y);
      t.placed = true;
    } else if (p.x !== t.x.goal || p.y !== t.y.goal || t.x.held || t.y.held) {
      t.x.to(p.x);
      t.y.to(p.y);
    }
  });
}
function sorted() {
  const a = order.filter((id) => !onlyLiked || favorites.has(id));
  return sorting === 'custom' ? a : a.sort((a, b) => (sorting === 'old' ? b - a : a - b));
}
function layout(hard = false) {
  visible = sorted();
  cards.classList.toggle('list', list);
  $('h1').textContent = list ? '여행 일기' : '여행 앨범';
  $('#count').textContent = visible.length + (list ? '편' : '장');
  press($('#liked'), onlyLiked);
  press($('#album'), !list);
  press($('#journal'), list);
  $('#sort').innerHTML = { new: '최신순', old: '오래된순', custom: '직접 정렬' }[sorting] + icon('down');
  $('#empty').hidden = !!visible.length;
  $('#empty').textContent = onlyLiked ? '마음에 드는 사진에 하트를 눌러 보세요.' : '저장된 여행 기록이 없어요.';
  const css = getComputedStyle(cards),
    num = (k) => parseFloat(css.getPropertyValue('--' + k));
  const cols = list ? 1 : num('columns'),
    gap = list ? 13 : num('gap'),
    w = (cards.clientWidth - (cols - 1) * gap) / cols,
    h = list ? num('row') : Math.round(w / num('ratio'));
  const vh = innerHeight,
    vw = innerWidth,
    bar = viewport.offsetTop;
  const low = (vh < 511 ? 78 : 118) + parseFloat(getComputedStyle($('footer')).paddingBottom) - 49;
  const high = Math.max(low + 90, Math.min(vh * 0.87, 815)),
    mid = (high - low) * 0.47;
  const fw = Math.min(vw, (Math.max(165, vh - low - 80) * 15) / 11),
    fh = (fw * 11) / 15;
  L = {
    cols,
    gap,
    w,
    h,
    vw,
    vh,
    bar,
    low,
    mid,
    high,
    range: high - low,
    fw,
    fh,
    step: vw + 18,
    cx: vw / 2,
    cy: (vh - low + (vh < 511 ? 44 : 60)) / 2,
  };
  if (hard) {
    cards.replaceChildren();
    tiles.clear();
  }
  for (let [id, t] of tiles)
    if (!visible.includes(id)) {
      t.el.remove();
      tiles.delete(id);
    }
  for (let id of visible) {
    const t = tiles.get(id) || tileFor(entries[id]);
    t.el.style.width = w + 'px';
    t.el.style.height = h + 'px';
    if (t.el !== cards.lastChild && !gesture) cards.append(t.el);
    else if (!t.el.isConnected) cards.append(t.el);
    mark(id);
  }
  cards.style.height = Math.max(0, Math.ceil(visible.length / cols) * (h + gap) - gap) + 'px';
  L.top = cards.offsetTop + bar;
  L.left = cards.getBoundingClientRect().left;
  L.limit = Math.max(0, feed.offsetHeight - viewport.clientHeight);
  placeTiles(hard);
  if (!refreshUntil && !gesture && (scrollYpx.goal > L.limit || scrollYpx.goal < 0))
    scrollYpx.to(clamp(scrollYpx.goal, 0, L.limit));
  if (view) {
    if (!visible.includes(view.id)) {
      finishClose();
      return;
    }
    view.index = visible.indexOf(view.id);
    page.set(view.index * L.step);
    sheetMetrics();
  }
  render();
}
function tileRect(id) {
  const t = tiles.get(id);
  const inset = list ? parseFloat(getComputedStyle(t.front).paddingLeft) + 1 : 0;
  return {
    x: L.left + t.x.x + inset,
    y: L.top + t.y.x - scrollYpx.x + inset,
    w: list ? t.el.querySelector('img').offsetWidth : L.w,
    h: L.h - inset * 2,
  };
}
function renderFeed() {
  move(feed, 0, -scrollYpx.x);
  let amt = -scrollYpx.x;
  $('#refresh').style.opacity = clamp(amt / 60, 0, 1);
  move($('#refresh span'), 0, 0, 'rotate(' + (refreshUntil ? time * 0.45 : amt * 2) + 'deg)');
  const label = refreshUntil ? '기록 읽는 중…' : amt > 72 ? '놓아서 새로고침' : '당겨서 새로고침';
  if ($('#refresh span:last-child').textContent !== label) $('#refresh span:last-child').textContent = label;
  for (const t of tiles.values()) {
    if (t.id === dropId && t.lift.x === 0) {
      dropId = null;
      t.el.classList.remove('lift');
    }
    const tr = t.lift.x;
    if (t.tx === t.x.x && t.ty === t.y.x && t.tr === tr && t.ts === t.swipe.x) continue;
    t.tx = t.x.x;
    t.ty = t.y.x;
    t.tr = tr;
    t.ts = t.swipe.x;
    move(t.el, t.x.x, t.y.x, tr ? 'scale(' + (1 + tr * 0.056) + ') rotate(' + tr * 1.7 + 'deg)' : '');
    if (t.front) move(t.front, t.swipe.x, 0);
  }
}
function setMode(toList) {
  if (view || gesture) return;
  if (wheel) finishWheel();
  list = toList;
  scrollYpx.set(0);
  refreshUntil = 0;
  layout(true);
  tick();
}
function focusTile(i, scroll = true) {
  const t = tiles.get(visible[i]);
  if (!t) return;
  focusScroll = false;
  t.el.focus({ preventScroll: true });
  focusScroll = true;
  if (!scroll) return;
  const y = point(i).y + L.top;
  const dst = clamp(scrollYpx.x, y + L.h - L.vh + 12, y - L.bar - 12);
  scrollYpx.to(clamp(dst, 0, L.limit));
}
function refresh() {
  refreshUntil = time + 640;
  scrollYpx.to(-68, 0);
  tick(650);
}
function sortMenu(open) {
  menu.hidden = !open;
  $('#sort').setAttribute('aria-expanded', open);
  if (!open) return;
  const rect = $('#sort').getBoundingClientRect();
  menu.style.right = L.vw - rect.right + 'px';
  menu.style.top = rect.bottom + 'px';
  menu.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('chosen', b.dataset.sort === sorting);
    b.querySelector('svg')?.remove();
    if (b.dataset.sort === sorting) b.insertAdjacentHTML('beforeend', icon('check'));
  });
}
$('#sort').onclick = () => sortMenu(menu.hidden);
menu.onclick = (e) => {
  const opt = e.target.closest('button');
  if (!opt) return;
  sorting = opt.dataset.sort;
  sortMenu(false);
  persist();
  scrollYpx.set(0);
  layout(true);
};
$('#liked').onclick = () => {
  onlyLiked = !onlyLiked;
  scrollYpx.set(0);
  layout(true);
};
$('#album').onclick = () => setMode(false);
$('#journal').onclick = () => setMode(true);
$('#home').onclick = () => {
  onlyLiked = false;
  setMode(false);
};
$('#help').onclick = () => guide.showModal();
$('#guide button').onclick = () => guide.close();
guide.onclick = (e) => {
  if (e.target === guide) guide.close();
};
$('#hideToast').onclick = () => ($('#toast').hidden = true);
$('#undo').onclick = undo;
// A single sheet coordinate spans all detents and the text beyond the last one.
function sheetMetrics() {
  sheet.style.height = L.high + 'px';
  L.end = L.range + Math.max(0, body.offsetHeight - $('#paper').clientHeight);
  if (travel.goal > L.end) travel.to(L.end);
}
function updateEntry(i) {
  const e = entries[visible[i]];
  view.id = e.id;
  view.index = i;
  $('#number').textContent = i + 1 + ' / ' + visible.length;
  $('#prev').disabled = i === 0;
  $('#next').disabled = i === visible.length - 1;
  mark(e.id);
  body.innerHTML = `<div class="byline"><b>${icon('pin')}${e.place}${e.place === e.country ? '' : ', ' + e.country}</b><time>${dateOf(e)}</time></div>
    <h2>${e.title}</h2>
    <div class="meta"><span>${icon('time')}${e.time}</span><span>${icon('sky')}${e.weather}</span></div>
    <div class="prose"><p>${e.body.replaceAll('. ', '.</p><p>')}</p></div>
    <div class="memo"><b>${icon('wave')}기억에 남은 소리</b>${e.sound}</div>
    <div class="print"><img src="${src(e.id)}" alt="${e.place}">${dateOf(e)} &nbsp; · &nbsp; Wayfare</div>`;
  if (travel.x > L.range) travel.to(L.range);
  sheetMetrics();
}
function openPhoto(id, expanded = list, fromPointer = false) {
  const index = visible.indexOf(id);
  if (index < 0) return;
  lastTap = null;
  wheel = null;
  view = { index, id, zIndex: index, closing: false };
  $('#toast').hidden = true;
  detail.hidden = false;
  viewport.inert = true;
  $('header').inert = true;
  opening.set(0).to(1);
  dx.set(0);
  dy.set(0);
  page.set(index * L.step);
  zoom.set(1);
  panX.set(0);
  panY.set(0);
  travel.set(0);
  updateEntry(index);
  if (expanded) travel.to(L.mid);
  $('#close').classList.toggle('pointerFocus', fromPointer);
  $('#close').focus({ preventScroll: true });
  tick();
  renderDetail();
}
function dismiss(close = true, v = opening.v) {
  if (!view) return;
  if (wheel) finishWheel();
  view.closing = close;
  opening.to(close ? 0 : 1, v);
  dx.to(0);
  dy.to(0);
  if (close) {
    travel.to(0);
    resetZoom();
    page.to(view.index * L.step);
    tick(310);
  }
}
function finishClose() {
  const id = view.id;
  view = null;
  lastTap = null;
  wheel = null;
  detail.hidden = true;
  viewport.inert = false;
  $('header').inert = false;
  frames.clear();
  slides.replaceChildren();
  for (const t of tiles.values()) t.el.style.opacity = '';
  if (onlyLiked) layout();
  if (!$('#close').classList.contains('pointerFocus')) {
    const i = visible.indexOf(id);
    if (i >= 0) focusTile(i, false);
  }
}
function resetZoom() {
  zoom.to(1);
  panX.to(0);
  panY.to(0);
}
function bounds(z = zoom.x) {
  return {
    x: Math.max(0, (L.fw * z - L.vw) / 2),
    y: Math.max(0, (L.fh * z - Math.max(L.fh, L.vh - L.low - 80)) / 2),
  };
}
function zoomTo(z, x = L.cx, y = L.cy) {
  if (!view) return;
  z = clamp(z, 1, 5);
  view.zIndex = view.index;
  let b = bounds(z),
    k = z / zoom.x;
  panX.to(clamp((x - L.cx) * (1 - k) + k * panX.x, -b.x, b.x));
  panY.to(clamp((y - L.cy) * (1 - k) + k * panY.x, -b.y, b.y));
  zoom.to(z);
}
function toggleZoom(x, y) {
  zoomTo(zoom.goal > 1.08 ? 1 : 2.45, x, y);
  tick();
}
function go(i, v = page.v) {
  if (!view) return;
  if (wheel) finishWheel();
  i = clamp(i, 0, visible.length - 1);
  if (i !== view.index) {
    resetZoom();
    updateEntry(i);
    tick(485);
  }
  page.to(i * L.step, v);
}
function stepSheet(dir) {
  const stops = [0, L.mid, L.range];
  let dst = dir > 0 ? stops.find((p) => p > travel.goal + 1) : stops.reverse().find((p) => p < travel.goal - 1);
  if (dst == null) dst = clamp(travel.goal + dir * 125, 0, L.end);
  travel.to(dst);
  tick();
}
function snapSheet(v) {
  const x = travel.x,
    p = project(x, v, 0.156);
  if (x >= L.range && p >= L.range) {
    travel.to(clamp(p, L.range, L.end), v);
    return;
  }
  let stops = [0, L.mid, L.range];
  travel.to(
    stops.reduce((a, b) => (Math.abs(a - p) < Math.abs(b - p) ? a : b)),
    v
  );
}
function ensureFrame(i) {
  if (frames.has(i)) return frames.get(i);
  const el = document.createElement('div'),
    img = new Image(),
    id = visible[i];
  el.className = 'slide';
  img.alt = entries[id].place;
  img.src = src(id);
  el.append(img);
  slides.append(el);
  const big = new Image();
  big.src = src(id, false);
  big
    .decode()
    .then(() => {
      if (el.isConnected) img.src = big.src;
    })
    .catch(() => {});
  const f = { el, img };
  frames.set(i, f);
  return f;
}
// Keep the current cell as the live destination, including during background
// momentum. The center of a missing cell ends just beyond the nearest edge.
function renderDetail() {
  if (view.closing && opening.x === 0 && !opening.held) {
    finishClose();
    return;
  }
  const p = clamp(opening.x, 0, 1),
    a = reduced.matches ? 1 : p;
  const i0 = clamp(Math.round(page.x / L.step), 0, visible.length - 1);
  const r = tileRect(view.id);
  const off = r.y + r.h < L.bar || r.y > L.vh;
  const destY = clamp(r.y + r.h * 0.5, L.bar - r.h * 0.52, L.vh + r.h * 0.52);
  const cx = mix(r.x + r.w * 0.5, L.cx, a) + dx.x,
    cy = mix(destY, L.cy, a) + dy.x;
  const w = mix(r.w, L.fw, a),
    h = mix(r.h, L.fh, a);
  view.rect = { cx, cy, w, h };
  $('#shade').style.opacity = p;
  $('#hud').style.opacity = clamp((p - 0.54) / 0.46, 0, 1);
  const zoomed = zoom.x > 1.02;
  if ($('#zoom').dataset.state !== String(zoomed)) {
    $('#zoom').dataset.state = zoomed;
    $('#zoom').innerHTML = icon(zoomed ? 'minus' : 'plus');
    $('#zoom').setAttribute('aria-label', zoomed ? '축소' : '확대');
  }
  for (let [i, f] of frames)
    if (Math.abs(i - i0) > 1 && i !== view.index) {
      f.el.remove();
      frames.delete(i);
    }
  for (let i = Math.max(0, i0 - 1); i <= Math.min(i0 + 1, visible.length - 1); i++) {
    const { el, img } = ensureFrame(i),
      offset = i * L.step - page.x;
    const z = i === view.zIndex ? zoom.x : 1,
      ox = i === view.zIndex ? panX.x : 0,
      oy = i === view.zIndex ? panY.x : 0;
    // The frame is the clipping window. It enlarges to the viewport when zooming.
    let ew = w + Math.min(Math.max(0, w * (z - 1)), L.vw - w),
      eh = h + Math.min(Math.max(0, h * (z - 1)), Math.max(0, L.vh - L.low - 80 - h));
    move(el, cx + offset - ew / 2, cy - eh / 2);
    el.style.width = ew + 'px';
    el.style.height = eh + 'px';
    el.style.borderRadius = (1 - a) * 14 + 'px';
    el.style.opacity =
      (reduced.matches ? p : off ? clamp(p * 4, 0, 1) : 1) * (i === view.index ? 1 : clamp(3 * p - 2, 0, 1));
    img.style.width = w + 'px';
    img.style.height = h + 'px';
    move(img, (ew - w) / 2 + ox, (eh - h) / 2 + oy, 'scale(' + z + ')');
  }
  for (const t of tiles.values()) {
    let opacity = t.id === view.id && !list && !reduced.matches ? '0' : '';
    if (t.el.style.opacity !== opacity) t.el.style.opacity = opacity;
  }
  const d = Math.min(travel.x, L.range);
  sheet.style.opacity = reduced.matches ? p : clamp(p * 3, 0, 1);
  sheet.style.transform = `translate3d(-50%,${L.vh - (L.low + d) * a}px,0)`;
  move(body, 0, -Math.max(0, travel.x - L.range));
  $('#grip').setAttribute('aria-label', travel.goal >= L.range - 1 ? '일기 접기' : '일기 펼치기');
}
function gripTap() {
  if (travel.goal >= L.range - 1) travel.to(0);
  else stepSheet(1);
}
$('#grip').onclick = (e) => {
  if (!e.detail) gripTap();
};
$('#close').onclick = () => dismiss();
$('#next').onclick = () => go(view.index + 1);
$('#prev').onclick = () => go(view.index - 1);
$('#zoom').onclick = () => toggleZoom();
$('#detailHeart').innerHTML = icon('heart');
$('#detailHeart').onclick = () => like(view.id);
function reorder(id, dest) {
  const i = visible.indexOf(id);
  dest = clamp(dest, 0, visible.length - 1);
  if (i === dest) return;
  const all =
    sorting === 'custom' ? [...order] : [...order].sort((a, b) => (sorting === 'old' ? b - a : a - b));
  visible.splice(i, 1);
  visible.splice(dest, 0, id);
  let k = 0;
  order = all.map((x) => (!onlyLiked || favorites.has(x) ? visible[k++] : x));
  sorting = 'custom';
  $('#sort').innerHTML = '직접 정렬' + icon('down');
  placeTiles();
  tick(375);
}
function lift(g) {
  if (g !== gesture || list || view || g.id == null || g.kind !== 'pending') return;
  g.kind = 'reorder';
  g.hold = 0;
  dragId = g.id;
  const t = tiles.get(g.id);
  t.el.classList.add('lift');
  t.lift.to(1);
  viewport.classList.add('reordering');
  g.grabX = g.x - L.left - t.x.grab();
  g.grabY = g.y - L.top + scrollYpx.x - t.y.grab();
  scrollYpx.set(clamp(scrollYpx.x, 0, L.limit));
  tick(830);
}
function moveLift(g, dt) {
  const t = tiles.get(g.id);
  let edge = clamp(0.13 * L.vh, 54, 117),
    speed = clamp((g.y - L.vh + edge) / edge, 0, 1) - clamp((L.bar + edge - g.y) / edge, 0, 1);
  scrollYpx.set(clamp(scrollYpx.x + dt * speed * 875, 0, L.limit));
  let x = g.x - L.left - g.grabX,
    y = g.y - L.top + scrollYpx.x - g.grabY;
  t.x.drag(x, g.vx);
  t.y.drag(y, g.vy);
  const col = clamp(Math.round(x / (L.w + L.gap)), 0, L.cols - 1),
    row = Math.round(y / (L.h + L.gap));
  reorder(g.id, row * L.cols + col);
}
function drop(g) {
  const t = tiles.get(g.id);
  dropId = dragId;
  dragId = null;
  t.lift.to(0);
  t.x.v *= 0.21;
  t.y.v *= 0.21;
  placeTiles();
  persist();
  viewport.classList.remove('reordering');
}
// One recognizer owns a pointer sequence. A second contact pre-empts the axis lock.
const clock = () => (testing ? time : performance.now());
const unbend = (x, lo, hi, d) => elastic(x, lo, hi, d, true);
function releaseAxes(g, except = []) {
  for (const a of g.axes || []) if (a.held && !except.includes(a)) a.to(a.goal);
}
function begin(p, target) {
  const g = (gesture = new Sample(p.x, p.y, clock()));
  g.sx = p.x;
  g.sy = p.y;
  g.kind = 'pending';
  g.axes = [];
  const grab = (...axes) => {
    for (const a of axes) {
      a.grab();
      g.axes.push(a);
    }
  };
  if (!view) {
    const el = target.closest('.card');
    g.area = 'feed';
    g.id = el ? +el.dataset.id : null;
    g.scroll = unbend(scrollYpx.x, 0, L.limit, 185);
    grab(scrollYpx);
    for (const t of tiles.values()) if (t.front && t.id !== g.id && t.swipe.goal === -86) t.swipe.to(0);
    if (el && list) {
      let t = tiles.get(g.id);
      g.row = t;
      g.swipe = t.swipe.x;
      grab(t.swipe);
    }
    if (el && !list) g.hold = time + 410;
  } else if (target.closest('#sheet')) {
    g.area = 'sheet';
    g.grip = !!target.closest('#grip');
    g.base = unbend(travel.x, 0, L.end);
    grab(travel);
  } else {
    g.area = 'picture';
    g.cx = view.rect.cx;
    g.cy = view.rect.cy;
    g.p = opening.x;
    g.pg = unbend(page.x, 0, (visible.length - 1) * L.step, L.step * 0.48);
    g.index = view.index;
    g.ox = panX.x;
    g.oy = panY.x;
    grab(...dismissAxes, page, ...zoomAxes);
    g.vx = -page.v;
    g.vy = dy.v - opening.v * L.vh * 0.2;
  }
}
function pair() {
  const [a, b] = contacts.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, length: Math.max(4, Math.hypot(a.x - b.x, a.y - b.y)) };
}
function pinchStart() {
  if (!view) return;
  releaseAxes(gesture, zoomAxes);
  const p = pair();
  gesture = Object.assign(new Sample(p.x, p.y, clock()), {
    kind: 'pinch',
    area: 'picture',
    p,
    z: zoom.x,
    ox: panX.x,
    oy: panY.x,
    axes: zoomAxes,
  });
  for (const a of zoomAxes) a.grab();
  view.zIndex = view.index;
  dismiss(false);
  go(view.index);
  lastTap = null;
}
function pinchMove(g) {
  const p = pair(),
    z = elastic((g.z * p.length) / g.p.length, 1, 5, 0.55),
    k = z / g.z,
    b = bounds(z);
  const dt = Math.max(0.008, (clock() - g.t) / 1000);
  g.move(p.x, p.y, clock());
  zoom.drag(z, clamp((z - zoom.x) / dt, -8, 8));
  panX.drag(elastic(p.x - L.cx - (g.p.x - L.cx - g.ox) * k, -b.x, b.x), g.vx);
  panY.drag(elastic(p.y - L.cy - (g.p.y - L.cy - g.oy) * k, -b.y, b.y), g.vy);
}
function settlePan(vx, vy) {
  const z = clamp(zoom.x, 1, 5),
    b = bounds(z);
  zoom.to(z, 0);
  for (let [a, v, m] of [
    [panX, vx, b.x],
    [panY, vy, b.y],
  ]) {
    const dst = clamp(project(a.x, v, 0.115), -m, m);
    a.to(dst, Math.abs(a.x) >= m ? 0 : v);
  }
}
function down(e) {
  if (e.button !== 0 || guide.open || !$('#report').hidden) return;
  const target = e.target;
  if (view) $('#close').classList.add('pointerFocus');
  if (!target.closest('#menu,#sort')) sortMenu(false);
  const movingRow =
    target.closest('.delete') && active.has(tiles.get(+target.closest('.card').dataset.id)?.swipe);
  if (
    !target.closest('#detail,#viewport') ||
    (!movingRow && target.closest('button:not(#grip)')) ||
    contacts.size >= 2
  )
    return;
  if (contacts.size && (!view || gesture.area !== 'picture')) return;
  if (wheel) finishWheel();
  const p = { x: e.clientX, y: e.clientY };
  contacts.set(e.pointerId, p);
  if (e.isTrusted)
    try {
      (view ? detail : viewport).setPointerCapture(e.pointerId);
    } catch {}
  if (contacts.size === 2) pinchStart();
  else begin(p, target);
  e.preventDefault();
}
function chooseAxis(g, x, y) {
  const horiz = Math.abs(x) > Math.abs(y) * 1.17;
  g.hold = 0;
  switch (g.area) {
    case 'feed':
      if (g.row && horiz) {
        g.kind = 'swipe';
        releaseAxes(g, [g.row.swipe]);
      } else {
        g.kind = 'scroll';
        releaseAxes(g, [scrollYpx]);
      }
      break;
    case 'sheet':
      g.kind = 'sheet';
      break;
    case 'picture':
      if (zoom.x > 1.018 || g.fromPinch) {
        g.kind = 'pan';
        g.horiz = horiz;
        dismiss(false);
        zoom.to(clamp(zoom.x, 1, 5), 0);
      } else if (horiz) {
        g.kind = 'page';
        dismiss(false);
        releaseAxes(g, [page]);
      } else {
        g.kind = 'dismiss';
        releaseAxes(g, dismissAxes);
      }
  }
}
function dragPicture(g, x, y) {
  // Pan consumes the available image extent; the pager takes the excess.
  let shift = x;
  if (g.kind === 'dismiss') {
    let p = clamp(g.p - y / (L.vh * 0.92), 0.025, 1);
    const r = tileRect(view.id),
      cy0 = clamp(r.y + r.h * 0.5, L.bar - r.h * 0.52, L.vh + r.h * 0.52);
    const a = reduced.matches ? 1 : p;
    const yy = y < 0 && g.p > 0.99 ? elastic(y, 0, 0, 118) : y;
    const sy = g.cy + yy - mix(cy0, L.cy, a),
      sx = g.cx + x - mix(r.x + r.w * 0.5, L.cx, a);
    const v = p === 1 || p === 0.025 ? 0 : clamp(-g.vy / (L.vh * 0.92), -4.1, 4.1);
    opening.drag(p, v);
    dx.drag(sx, g.vx - (L.cx - r.x - r.w * 0.5) * v);
    dy.drag(sy, g.vy * (yy === y ? 1 : (1 + Math.abs(y) / 118) ** -2) - (L.cy - cy0) * v);
    return;
  }
  if (g.kind === 'pan') {
    const b = bounds(),
      px = clamp(g.ox + x, -b.x, b.x);
    shift = g.horiz ? g.ox + x - px : 0;
    panX.drag(g.horiz ? px : elastic(g.ox + x, -b.x, b.x), g.vx);
    panY.drag(elastic(g.oy + y, -b.y, b.y), g.vy);
  }
  g.shift = shift;
  page.drag(elastic(g.pg - shift, 0, (visible.length - 1) * L.step, L.step * 0.48), shift ? -g.vx : 0);
}
function motion(e) {
  const p = contacts.get(e.pointerId),
    g = gesture;
  if (!p || !g) return;
  p.x = e.clientX;
  p.y = e.clientY;
  if (g.kind === 'pinch') {
    pinchMove(g);
    return;
  }
  g.move(p.x, p.y, clock());
  const x = p.x - g.sx,
    y = p.y - g.sy;
  if (g.kind === 'pending') {
    if (Math.hypot(x, y) < 5) return;
    chooseAxis(g, x, y);
  }
  switch (g.kind) {
    case 'scroll':
      scrollYpx.drag(elastic(g.scroll - y, 0, L.limit, 185), -g.vy);
      break;
    case 'sheet':
      travel.drag(elastic(g.base - y, 0, L.end), -g.vy);
      break;
    case 'swipe':
      g.row.swipe.drag(elastic(g.swipe + x, -L.w, 0, 84), g.vx);
      break;
    case 'reorder':
      moveLift(g, 0);
      break;
    default:
      dragPicture(g, x, y);
  }
}
function finishPage(g, v) {
  let d = g.shift || 0,
    i = g.index;
  if (Math.abs(d) > 7) {
    const guess = project(page.x, -v, 0.19) / L.step;
    const intent = (-d - v * 0.16) / L.step;
    if (Math.abs(intent) > 0.29) i += Math.sign(intent);
    else if (Math.abs(guess - i) > 0.58) i = Math.round(guess);
  }
  i = clamp(i, 0, visible.length - 1);
  if (g.kind === 'pan' && i === g.index) settlePan(v, g.vy);
  go(i, d ? -v : 0);
}
function settleSwipe(t, v) {
  const x = project(t.swipe.x, v, 0.13);
  t.swipe.to(x < -Math.max(143, L.w * 0.37) ? -L.w - 8 : x < -40 ? -86 : 0, v);
}
function tap(g) {
  releaseAxes(g);
  if (g.area === 'feed' && g.id != null) {
    if (g.row && g.row.swipe.x < -4) {
      g.row.swipe.to(0);
      return;
    }
    openPhoto(g.id, list, true);
  } else if (g.area === 'sheet') {
    if (g.grip) gripTap();
    else if (travel.x < 8) stepSheet(1);
  } else if (g.area === 'picture' && !g.fromPinch) {
    if (lastTap && clock() - lastTap.t < 320 && Math.hypot(g.x - lastTap.x, g.y - lastTap.y) < 38) {
      toggleZoom(g.x, g.y);
      lastTap = null;
    } else lastTap = { x: g.x, y: g.y, t: clock() };
  }
}
function up(e) {
  let g = gesture;
  if (!contacts.has(e.pointerId) || !g) return;
  const cancel = e.type === 'pointercancel';
  let last = contacts.get(e.pointerId);
  if (!cancel && (last.x !== e.clientX || last.y !== e.clientY)) motion(e);
  contacts.delete(e.pointerId);
  const fade = cancel ? 0 : clamp(1 - (clock() - g.t - 35) / 95, 0, 1);
  let vx = g.vx * fade,
    vy = g.vy * fade;
  if (g.kind === 'pinch') {
    settlePan(0, 0);
    if (contacts.size) {
      begin([...contacts.values()][0], slides);
      gesture.fromPinch = true;
      return;
    }
  }
  gesture = null;
  switch (g.kind) {
    case 'pending':
      if (cancel) releaseAxes(g);
      else tap(g);
      break;
    case 'scroll':
      if (scrollYpx.x < -72 && !cancel) refresh();
      else
        scrollYpx.to(
          refreshUntil ? -68 : clamp(project(scrollYpx.x, -vy, 0.22), 0, L.limit),
          scrollYpx.x < 0 || scrollYpx.x > L.limit ? 0 : -vy
        );
      break;
    case 'reorder':
      drop(g);
      break;
    case 'swipe':
      settleSwipe(g.row, vx);
      break;
    case 'sheet':
      snapSheet(-vy);
      break;
    case 'pan':
    case 'page':
      finishPage(g, vx);
      break;
    case 'dismiss': {
      let close = !cancel && project(opening.x, -vy / (L.vh * 0.92), 0.175) < 0.735;
      dx.v *= fade;
      dy.v *= fade;
      dismiss(close, opening.v * fade);
      break;
    }
  }
}
document.addEventListener('pointerdown', down);
document.addEventListener('pointermove', motion);
document.addEventListener('pointerup', up);
document.addEventListener('pointercancel', up);
window.addEventListener('blur', () => {
  for (let id of contacts.keys()) up({ pointerId: id, type: 'pointercancel' });
});
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.card,#detail')) e.preventDefault();
});
cards.addEventListener('click', (e) => {
  const el = e.target.closest('.card');
  if (!el) return;
  const id = +el.dataset.id,
    t = tiles.get(id);
  if (e.target.closest('.heart')) like(id);
  else if (e.target.closest('.delete')) t.swipe.to(-L.w - 8);
  else if (e.target.closest('.erase')) t.swipe.to(t.swipe.goal < 0 ? 0 : -86);
  else if (e.detail === 0) openPhoto(id);
});
function finishWheel() {
  const w = wheel;
  wheel = null;
  if (!w) return;
  switch (w.kind) {
    case 'sheet':
      snapSheet(0);
      break;
    case 'swipe':
      settleSwipe(w.row, 0);
      break;
    case 'scroll':
      if (scrollYpx.x < -72) refresh();
      else scrollYpx.to(clamp(scrollYpx.x, 0, L.limit), 0);
      break;
    case 'page':
    case 'pan':
      finishPage(w, 0);
      break;
    case 'dismiss':
      dismiss(opening.x < 0.79, 0);
  }
}
document.addEventListener(
  'wheel',
  (e) => {
    if (guide.open || !$('#report').hidden) return;
    e.preventDefault();
    if (gesture) return;
    const scale = e.deltaMode === 1 ? 15 : e.deltaMode === 2 ? L.vh : 1;
    let x = e.deltaX * scale,
      y = e.deltaY * scale;
    if (e.shiftKey && !x) {
      x = y;
      y = 0;
    }
    const t = e.target.closest('.card'),
      row = t && tiles.get(+t.dataset.id);
    const track = !e.ctrlKey && !e.metaKey && (Math.abs(y) < 60 || x || wheel?.track);
    if (view && !e.target.closest('#sheet') && !x && (!track || e.ctrlKey || e.metaKey)) {
      if (wheel) finishWheel();
      zoomTo(zoom.goal * Math.exp(-y * (e.ctrlKey ? 0.011 : 0.0023)), e.clientX, e.clientY);
      return;
    }
    if (!wheel) {
      let area = view ? (e.target.closest('#sheet') ? 'sheet' : 'picture') : 'feed';
      let horiz = Math.abs(x) > Math.abs(y);
      let kind =
        area === 'sheet'
          ? 'sheet'
          : area === 'feed'
            ? row && list && horiz
              ? 'swipe'
              : 'scroll'
            : zoom.x > 1.02
              ? 'pan'
              : horiz
                ? 'page'
                : y < 0
                  ? 'dismiss'
                  : 'sheet';
      wheel = {
        kind,
        row,
        track,
        horiz,
        index: view?.index,
        pg: page.x,
        ox: panX.x,
        oy: panY.x,
        x: 0,
        y: 0,
        cx: view?.rect.cx,
        cy: view?.rect.cy,
        p: opening.x,
        base: kind === 'sheet' ? travel.x : kind === 'scroll' ? scrollYpx.x : row?.swipe.x,
      };
    }
    const w = wheel;
    w.until = time + 112;
    w.x -= x;
    w.y -= y;
    w.vx = -x * 30;
    w.vy = -y * 30;
    switch (w.kind) {
      case 'sheet':
        travel.drag(elastic(w.base - w.y, 0, L.end), 0);
        break;
      case 'swipe':
        w.row.swipe.drag(elastic(w.base + w.x, -L.w, 0), 0);
        break;
      case 'scroll':
        scrollYpx.drag(elastic(w.base - w.y, 0, L.limit, 185), 0);
        break;
      default:
        dragPicture(w, w.x, w.y);
    }
  },
  { passive: false }
);
document.addEventListener('keydown', (e) => {
  $('#close').classList.remove('pointerFocus');
  const key = e.key.toLowerCase(),
    control = e.metaKey || e.ctrlKey;
  if (guide.open) return;
  if (!$('#report').hidden) {
    if (key === 'escape') $('#report').hidden = true;
    return;
  }
  if (!menu.hidden && key === 'escape') {
    sortMenu(false);
    return;
  }
  if (gesture) return;
  if (key === '?') {
    guide.showModal();
    return;
  }
  if (e.target.closest('button') && ['enter', ' '].includes(key)) return;
  if (control && key !== 'z') return;
  if (wheel) finishWheel();
  const h = key === 'arrowright' ? 1 : key === 'arrowleft' ? -1 : 0,
    v = key === 'arrowdown' ? 1 : key === 'arrowup' ? -1 : 0;
  if (view) {
    const b = bounds(zoom.goal),
      z = zoom.goal > 1.01;
    if (key === 'escape') {
      if (z) resetZoom();
      else dismiss();
    } else if (key === '+' || key === '=') zoomTo(zoom.goal * 1.4);
    else if (key === '-' || key === '0') zoomTo(key === '0' ? 1 : zoom.goal / 1.4);
    else if (key === 'f') like(view.id);
    else if (h) {
      if (z && !e.shiftKey && Math.abs(panX.goal + h * b.x) > 1) panX.to(clamp(panX.goal - h * 110, -b.x, b.x));
      else go(view.index + h);
    } else if (v && z && !e.shiftKey) panY.to(clamp(panY.goal - v * 100, -b.y, b.y));
    else if (v || key === ' ') {
      let dir = key === ' ' ? 1 : -v;
      if (travel.goal > L.range || (travel.goal >= L.range && dir > 0))
        travel.to(clamp(travel.goal + dir * 128, 0, L.end));
      else stepSheet(dir);
    } else if (key === 'pagedown' || key === 'pageup')
      travel.to(clamp(travel.goal + (key === 'pagedown' ? 1 : -1) * L.mid, 0, L.end));
    else if (key === 'home' || key === 'end') travel.to(key === 'home' ? 0 : L.end);
    else return;
  } else {
    const t = e.target.closest('.card'),
      i = t ? visible.indexOf(+t.dataset.id) : -1;
    if (key === '1' || key === '2') setMode(key === '2');
    else if (key === 'r') refresh();
    else if (key === 'z' && control) undo();
    else if (key === 'f' && t) like(visible[i]);
    else if (t && ['delete', 'backspace'].includes(key) && list) remove(visible[i]);
    else if ((key === 'enter' || key === ' ') && visible.length) openPhoto(visible[Math.max(0, i)]);
    else if (h || v) {
      let j = clamp(i < 0 ? 0 : i + h + v * L.cols, 0, visible.length - 1);
      if (i >= 0 && !list && e.altKey) {
        reorder(visible[i], j);
        persist();
      }
      focusTile(j);
    } else if (key === 'home' || key === 'end') focusTile(key === 'home' ? 0 : visible.length - 1);
    else if (key === 'pagedown' || key === 'pageup')
      scrollYpx.to(clamp(scrollYpx.goal + (key === 'pagedown' ? 1 : -1) * L.vh * 0.76, 0, L.limit));
    else return;
  }
  e.preventDefault();
});
document.addEventListener('focusin', (e) => {
  if (!focusScroll || view || !e.target.matches('.card:focus-visible')) return;
  const i = visible.indexOf(+e.target.dataset.id);
  if (i >= 0) focusTile(i);
});
function render() {
  renderFeed();
  if (view) renderDetail();
}
function advance(ms) {
  time += ms;
  frameTime = ms;
  if (wheel && time >= wheel.until) finishWheel();
  if (gesture?.hold && time >= gesture.hold) lift(gesture);
  if (dragId !== null) moveLift(gesture, Math.min(50, ms) / 1000);
  if (refreshUntil && time >= refreshUntil && !gesture && !view && !wheel) {
    refreshCount++;
    refreshUntil = 0;
    read();
    layout();
    scrollYpx.to(0);
    notice('여행 기록을 새로 불러왔어요');
    tick();
  }
  if (time >= noticeUntil && !$('#toast').hidden) $('#toast').hidden = true;
  const changing = active.size || gesture || wheel || refreshUntil;
  for (const a of active) a.step(Math.min(ms, 50) / 1000);
  if (list && changing)
    for (const t of tiles.values()) {
      if (t.swipe.x <= -L.w && !active.has(t.swipe) && !t.swipe.held) {
        remove(t.id);
        break;
      }
    }
  if (changing) render();
}
window.addEventListener('resize', () => {
  if (wheel) finishWheel();
  for (let id of contacts.keys()) up({ pointerId: id, type: 'pointercancel' });
  const ratio = travel.x / L.range;
  const first = Math.floor(scrollYpx.x / (L.h + L.gap)) * L.cols;
  const before = scrollYpx.x,
    cols = L.cols;
  layout(true);
  if (before > 0 && cols !== L.cols) scrollYpx.set(clamp(point(first).y, 0, L.limit));
  if (view) {
    resetZoom();
    travel.set(clamp(ratio * L.range, 0, L.end));
  }
  render();
});
read();
audioButton();
layout(true);
