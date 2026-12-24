'use strict';
const graph = $('drawing'),
  mini = $('mini');
let layout,
  cursor = null,
  drag = null,
  frame = 0,
  chartTheme = {},
  overviewKey = '',
  chartKey = '';
function colors() {
  const css = getComputedStyle(document.documentElement);
  for (const name of [
    'panel',
    'grid',
    'muted',
    'sub',
    'fine',
    'mint',
    'rose',
    'blue',
    'lilac',
    'gold',
    'sky',
    'accent',
    'bg',
    'border',
  ])
    chartTheme[name] = css.getPropertyValue('--' + name).trim();
}
function context(canvas, w, h) {
  const scale = Math.min(2, devicePixelRatio || 1),
    ctx = canvas.getContext('2d');
  const cw = Math.round(w * scale),
    ch = Math.round(h * scale);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
const scaleStep = (span) =>
  [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360, 480, 720].find(
    (step) => step >= span / (layout.w < 270 ? 4 : layout.w < 500 ? 5 : 8),
  ) || 720;
function domain(id, vals, start, end) {
  let a = Infinity,
    b = -Infinity;
  for (let t = start; t <= end; t++) {
    const v = vals[ring(t)];
    a = Math.min(a, v);
    b = Math.max(b, v);
  }
  if (!isFinite(b)) return [0, 1];
  let spread = b - a;
  const base = metrics[id][4];
  if (base) {
    a = Math.min(base[0], a - spread * 0.07);
    b = Math.max(base[1], b + spread * 0.09);
  } else {
    const pad = Math.max(spread * 0.18, b * 0.025);
    a -= pad;
    b += pad;
  }
  const size = Math.pow(10, Math.floor(Math.log10(b - a || 1)) - 1);
  let step = size * 5;
  if (b - a > size * 50) step *= 2;
  if (id === 8) step = 0.2;
  return [
    Math.max(0, Math.floor(a / step) * step),
    Math.min(metrics[id][1] === '%' ? 100 : Infinity, Math.ceil(b / step) * step),
  ];
}
function ruler(v) {
  if (v >= 1000) return +(v / 1000).toFixed(1) + 'k';
  return String(+v.toFixed(2));
}
function visibleEvents() {
  return events.filter(
    (e) =>
      e.t >= left() && e.t <= state.end && e.t <= db.last && (e.kind !== 'bell' || [0, 5].includes(state.r)),
  );
}
function draw() {
  const bounds = graph.getBoundingClientRect();
  const w = $('events').getBoundingClientRect().width;
  const h = bounds.height - 27;
  if (w < 10 || h < 10) return;
  const { span, end } = state,
    start = left(),
    stop = Math.min(db.last, end);
  const x = (t) => ((t - start) * w) / span;
  layout = { w, h, x, ys: [], series: [], left: bounds.left };
  const ctx = context($('plot'), bounds.width + 5, h + 27);
  ctx.translate(5, 0);
  const C = chartTheme,
    step = scaleStep(span);
  ctx.font = w < 300 ? '500 9px Plex,monospace' : '500 11px Plex,monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = C.muted;
  ctx.beginPath();
  ctx.strokeStyle = C.fine;
  ctx.lineWidth = 1;
  for (let t = Math.ceil(start / step) * step; t <= end; t += step) {
    const px = Math.round(x(t)) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.fillText(clock(t), Math.max(15, px), h + 18);
  }
  ctx.stroke();
  const ev = visibleEvents();
  const key = ev.map((e) => e.t).join(':');
  if ($('events').dataset.key !== key) {
    $('events').innerHTML = ev
      .map(
        (e) =>
          `<button data-event="${e.t}" class="event" style="--event:var(--${e.kind === 'flag' ? 'blue' : e.kind === 'bell' ? 'rose' : 'lilac'})" title="${clock(e.t)} · ${e.title}">${icon(e.kind, 14)}<span>${e.name}</span></button>`,
      )
      .join('');
    $('events').dataset.key = key;
  }
  if (end > db.last) {
    const gap = Math.max(0, x(db.last + 0.35));
    ctx.save();
    ctx.beginPath();
    ctx.rect(gap, 0, w - gap, h);
    ctx.clip();
    ctx.fillStyle = C.gold + '0c';
    ctx.fillRect(gap, 0, w - gap, h);
    ctx.beginPath();
    ctx.strokeStyle = C.gold + '45';
    for (let u = gap - h; u < w; u += 8) {
      ctx.moveTo(u, h);
      ctx.lineTo(u + h, 0);
    }
    ctx.stroke();
    ctx.restore();
  }
  const S = state.rows;
  const alarm = events[2];
  if ((state.r === 0 || state.r === 5) && start < alarm.end && stop >= alarm.t) {
    ctx.fillStyle = C.rose + '09';
    ctx.fillRect(Math.max(0, x(alarm.t)), 0, x(Math.min(stop, alarm.end)) - Math.max(0, x(alarm.t)), h);
  }
  S.forEach((m, i) => {
    const vals = series(m),
      color = C[metrics[m][2]];
    const rh = h / 4,
      top = rh * i + 14,
      bottom = rh * (i + 1) - 11;
    const [low, high] = domain(m, vals, start, stop);
    const y = (v) => bottom - ((bottom - top) * (v - low)) / (high - low || 1);
    layout.ys.push(y);
    layout.series.push(vals);
    ctx.fillStyle = C.muted;
    ctx.textAlign = 'left';
    ctx.beginPath();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = C.grid;
    for (let k = 0; k < 3; k++) {
      const v = low + (k * (high - low)) / 2;
      const py = Math.round(y(v)) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.fillText(ruler(v), w + (w < 300 ? 6 : 10), py + 3);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (stop < start) return;
    const path = new Path2D();
    for (let t = start; t <= stop; t++) path.lineTo(x(t), y(vals[ring(t)]));
    const fill = new Path2D(path);
    fill.lineTo(x(stop), bottom + 6);
    fill.lineTo(0, bottom + 6);
    fill.closePath();
    const fade = ctx.createLinearGradient(0, top, 0, bottom + 7);
    fade.addColorStop(0, color + '42');
    fade.addColorStop(1, color + '04');
    ctx.fillStyle = fade;
    ctx.fill(fill);
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.stroke(path);
    const lastY = y(vals[ring(stop)]);
    ctx.beginPath();
    ctx.arc(x(stop), lastY, 6.3, 0, 2 * Math.PI);
    ctx.fillStyle = color + '2b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x(stop), lastY, 3.2, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1;
  });
  const compact = ev.some((e, i) => i > 0 && x(e.t) - x(ev[i - 1].t) < 96);
  let previous = -4;
  ev.forEach((e, i) => {
    const px = Math.round(x(e.t)),
      node = $('events').children[i];
    node.classList.toggle('compact', compact);
    const tw = compact ? 31 : 85;
    const limit = w - tw - (ev.length - 1 - i) * (tw + 4);
    const pos = Math.max(Math.min(limit, px - 12), previous + 4);
    node.style.left = pos + 'px';
    previous = pos + tw;
    const color = e.kind === 'flag' ? C.blue : e.kind === 'bell' ? C.rose : C.lilac;
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(px + 0.5, 0);
    ctx.lineTo(px + 0.5, h);
    ctx.strokeStyle = color + 'a0';
    ctx.stroke();
  });
  drawOverview();
  renderCursor();
  brushUI();
  document.querySelectorAll('[data-span]').forEach((n) => n.classList.toggle('on', +n.dataset.span === span));
  $('live').classList.toggle('on', state.follow && state.end === state.now && !stale());
}
function drawOverview() {
  const w = mini.clientWidth,
    h = mini.clientHeight;
  const key = [db.last, state.now, state.r, state.server, state.rows[0], w, h, chartTheme.panel].join('-');
  if (overviewKey !== key && w && h) {
    const ctx = context($('overview'), w, h);
    const vals = series(state.rows[0]),
      [lo, hi] = domain(state.rows[0], vals, oldest(), db.last);
    ctx.strokeStyle = chartTheme.muted;
    ctx.fillStyle = chartTheme.muted + '36';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let t = oldest(); t <= db.last; t++)
      ctx.lineTo(((t - oldest()) * w) / (N - 1), h - 3 - ((h - 6) * (vals[ring(t)] - lo)) / (hi - lo || 1));
    ctx.stroke();
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    for (const e of events)
      if (e.t >= oldest() && e.t <= db.last) {
        ctx.fillStyle = chartTheme[e.kind === 'bell' ? 'rose' : e.kind === 'box' ? 'lilac' : 'blue'];
        ctx.fillRect(((e.t - oldest()) * w) / (N - 1), 0, 2, h);
      }
    overviewKey = key;
  }
  $('window').style.left = ((left() - oldest()) / (N - 1)) * 100 + '%';
  $('window').style.width = (state.span / (N - 1)) * 100 + '%';
}
function labels() {
  const key = state.rows.join(',');
  if (key === chartKey) return;
  chartKey = key;
  $('labels').innerHTML = state.rows
    .map((m, i) => {
      const [name, unit, tone] = metrics[m];
      return `<div class="track" style="--tone:var(--${tone})"><button class="metric" data-row="${i}" title="${name} · ${metrics[m][5]} · 지표 변경"><span class="metric-name"><b class="key"></b>${name.split(' · ')[0]}${icon('down', 13)}</span><span class="metric-val"><span id="val${i}"></span><small>${unit}</small></span><span class="metric-sub" id="sub${i}"></span></button></div>`;
    })
    .join('');
  $('hair').innerHTML = state.rows.map((m) => `<b style="--tone:var(--${metrics[m][2]})"></b>`).join('');
}
function renderCursor() {
  if (!layout) return;
  const { x, ys, series: all } = layout;
  const visible = cursor !== null && cursor >= left() && cursor <= state.end;
  const t = visible ? cursor : Math.min(state.end, db.last);
  $('hair').hidden = $('stamp').hidden = !visible;
  if (visible) {
    $('hair').style.left = x(t) + 'px';
    $('stamp').style.left = x(t) + 'px';
    $('stamp').textContent = clock(t) + (t > db.last ? ' 미수신' : '');
  }
  state.rows.forEach((m, i) => {
    const vals = all[i],
      v = vals[ring(t)],
      before = vals[ring(t - 30)];
    const str = t > db.last || t < left() ? '–' : fmt(m, v);
    const el = $('val' + i);
    if (el.textContent !== str) el.textContent = str;
    const diff = (100 * (v - before)) / before;
    const sub =
      t > db.last || t < left()
        ? '데이터 없음'
        : m >= 12
          ? 'v' + metrics[m][0].split(' · ')[1] + (m < 17 ? ' 배포군' : ' 유지군')
          : t - 30 < oldest()
            ? '비교 구간 없음'
            : `30분 전 대비 <i>${diff >= 0 ? '↑' : '↓'} ${Math.abs(diff).toFixed(1)}%</i>`;
    const target = $('sub' + i);
    if (target.dataset.value !== sub) {
      target.innerHTML = sub;
      target.dataset.value = sub;
    }
    const marker = $('hair').children[i];
    if (visible) {
      marker.hidden = t > db.last;
      marker.style.top = ys[i](v) + 'px';
    }
  });
}
function brushUI() {
  const range = state.pick;
  $('brush').hidden = !range || range[1] < left() || range[0] > state.end;
  if (!$('brush').hidden) {
    const a = Math.max(0, layout.x(range[0])),
      b = Math.min(layout.w, layout.x(range[1]));
    $('brush').style.left = a + 'px';
    $('brush').style.width = Math.max(b - a, 1) + 'px';
  }
}
function chartFoot() {
  if (state.pick) {
    state.follow = false;
    $('live').classList.remove('on');
  }
  $('chart-foot').innerHTML = state.pick
    ? `<span class="selection">${icon('drag', 16)}${clock(state.pick[0])} – ${clock(state.pick[1])} · ${state.pick[1] - state.pick[0]}분 선택</span><button class="button subtle" data-act="fit">선택 확대</button><button data-act="clear" class="clear">${icon('close', 14)}선택 해제</button>`
    : !state.follow
      ? `<span class="history-time">${icon('history', 15)}${dateAt(left()).slice(5)} ${clock(left())} – ${clock(state.end)} KST</span><button data-act="live">최신 시각으로 ${icon('right', 13)}</button>`
      : `<span>${icon('cursor', 15)}드래그로 구간 선택</span><span>${icon('mouse', 15)}휠로 확대·축소</span><span><kbd>Shift</kbd> + 드래그로 이동</span><button data-act="metrics">${icon('bars', 14)}전체 지표 ${icon('right', 13)}</button>`;
}
function queueDraw() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    draw();
  });
}
function setWindow(end, span, keep = false) {
  state.span = clamp(Math.round(span), 10, N - 1);
  state.end = clamp(Math.round(end), oldest() + state.span, state.now);
  state.follow = state.end === state.now;
  if (!keep && state.pick) {
    state.pick = null;
    chartFoot();
  }
  cursor = null;
  queueDraw();
}
let settleTimer;
function finishGraph() {
  clearTimeout(settleTimer);
  updateRelated();
  chartFoot();
  save();
}
function zoom(factor, at = 1) {
  const target = clamp(Math.round(state.span * factor), 10, N - 1);
  setWindow(state.end + (target - state.span) * (1 - at), target);
  clearTimeout(settleTimer);
  settleTimer = setTimeout(finishGraph, 110);
}
const minuteAt = (e) => Math.round(left() + clamp((e.clientX - layout.left) / layout.w, 0, 1) * state.span);
graph.onwheel = (e) => {
  if (e.ctrlKey || e.metaKey || drag) return;
  e.preventDefault();
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    setWindow(state.end + ((e.deltaX || e.deltaY) * state.span) / layout.w, state.span);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(finishGraph, 110);
  } else
    zoom(Math.exp(clamp(e.deltaY * 0.005, -0.35, 0.35)), clamp((e.clientX - layout.left) / layout.w, 0, 1));
};
function startDrag(e, mode, base) {
  if (e.button > 1) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = { mode, x: e.clientX, t: base, span: state.span, end: state.end };
}
graph.onpointerdown = (e) => {
  startDrag(e, e.shiftKey || e.button === 1 ? 'pan' : 'select', minuteAt(e));
  if (drag && drag.mode === 'pan') graph.style.cursor = 'grabbing';
};
function moveGraph(e) {
  if (!layout) return;
  if (drag?.mode === 'pan') {
    setWindow(drag.end - ((e.clientX - drag.x) * drag.span) / layout.w, drag.span);
    return;
  }
  cursor = minuteAt(e);
  if (drag?.mode === 'select' && Math.abs(e.clientX - drag.x) > 2) {
    state.pick = [Math.min(drag.t, cursor), Math.max(drag.t, cursor)];
    brushUI();
  }
  renderCursor();
}
let moveFrame = 0;
graph.onpointermove = (e) => {
  if (moveFrame) cancelAnimationFrame(moveFrame);
  moveFrame = requestAnimationFrame(() => {
    moveFrame = 0;
    moveGraph(e);
  });
};
graph.onpointerleave = () => {
  if (!drag) {
    cancelAnimationFrame(moveFrame);
    moveFrame = 0;
    cursor = null;
    renderCursor();
  }
};
graph.onpointerup = (e) => {
  if (!drag) return;
  cancelAnimationFrame(moveFrame);
  moveFrame = 0;
  moveGraph(e);
  if (drag.mode === 'select' && Math.abs(e.clientX - drag.x) <= 2) {
    state.pick = null;
    state.follow = state.end === state.now;
    const i = Math.floor(((e.clientY - graph.getBoundingClientRect().top) * 4) / layout.h);
    if (state.rows[i] != null) state.ref = state.rows[i];
  }
  if (state.pick && state.pick[0] === state.pick[1]) state.pick = null;
  drag = null;
  graph.style.cursor = '';
  finishGraph();
  brushUI();
  queueDraw();
};
mini.onpointerdown = (e) => {
  const bounds = mini.getBoundingClientRect();
  const t = oldest() + Math.round(((e.clientX - bounds.left) * (N - 1)) / bounds.width);
  const edge = (6 * (N - 1)) / bounds.width;
  if (Math.abs(t - left()) < edge && Math.abs(t - left()) < Math.abs(t - state.end)) startDrag(e, 'start', t);
  else if (Math.abs(t - state.end) < edge) startDrag(e, 'end', t);
  else {
    if (t < left() || t > state.end) setWindow(t + state.span / 2, state.span);
    startDrag(e, 'move', t);
  }
};
mini.onpointermove = (e) => {
  if (!drag) return;
  const d = Math.round(((e.clientX - drag.x) * (N - 1)) / mini.clientWidth);
  if (drag.mode === 'move') setWindow(drag.end + d, drag.span);
  if (drag.mode === 'start') setWindow(drag.end, Math.min(drag.end - oldest(), drag.span - d));
  if (drag.mode === 'end') {
    const newSpan = clamp(drag.span + d, 10, state.now - drag.end + drag.span);
    setWindow(drag.end - drag.span + newSpan, newSpan);
  }
};
mini.onpointerup =
  graph.onpointercancel =
  mini.onpointercancel =
    () => {
      drag = null;
      graph.style.cursor = '';
      finishGraph();
    };
function graphKeys(e) {
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  if (!d) return false;
  e.preventDefault();
  if (e.altKey || e.target === mini) {
    setWindow(state.end + d * Math.max(1, Math.round(state.span / 8)), state.span);
    finishGraph();
  } else {
    let base = cursor ?? (d > 0 ? left() : state.end);
    cursor = clamp(base + d, left(), state.end);
    if (e.shiftKey) {
      const anchor = state.pick ? (state.pick[0] === base ? state.pick[1] : state.pick[0]) : base;
      state.pick = cursor === anchor ? null : [Math.min(cursor, anchor), Math.max(cursor, anchor)];
      brushUI();
      finishGraph();
    }
    renderCursor();
  }
  return true;
}
