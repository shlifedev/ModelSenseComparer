'use strict';
const $ = (id) => document.getElementById(id),
  all = (q, root = document) => [...root.querySelectorAll(q)];
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const icons = {
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  cloud: 'M6 18a4.5 4.5 0 0 1-.5-9A6.7 6.7 0 0 1 18 8a5 5 0 0 1 0 10M9 15l2.2 2.2L16 12',
  undo: 'M3 10h11a7 7 0 0 1 7 7v1M8 5l-5 5 5 5',
  redo: 'M21 10H10a7 7 0 0 0-7 7v1M16 5l5 5-5 5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  folder: 'M3 19V5a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v3M3 19l3-9h16l-3 10H4z',
  save: 'M4 3h12l5 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM7 3v6h9V3M7 21v-8h10v8',
  share:
    'M8.5 11l7-4.5m-7 7 7 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  panel: 'M3 4h18v16H3zM9 4v16',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0m-2 5.5 5 5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  cross: 'm6 6 12 12M18 6 6 18',
  divide: 'M4 12h16M12 5v1m0 12v1',
  comment: 'M5 3h14a2 2 0 0 1 2 2v11l-5 5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm10 18v-6h6M7 8h9M7 12h5',
  cursor: 'm4 3 16 10-7 1-4 7z',
  hand: 'M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v6a7.5 7.5 0 0 1-7.5 7.5H13c-3 0-5-1-6.5-3.5l-4-7c-.5-2.2 2.5-2.6 3.5-1z',
  group: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M8 8h8v8H8z',
  layout: 'M2 8h7v8H2zM15 2h7v7h-7zM15 15h7v7h-7zM9 12h3V5.5h3m-3 6v7h3',
  fit: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 9h8v6H8z',
  expand: 'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',
  rotate: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  sliders: 'M3 6h6m4 0h8M3 12h10m4 0h4M3 18h3m4 0h11M9 4v4h4V4zM13 10v4h4v-4zM6 16v4h4v-4z',
  code: 'm7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  copy: 'M8 8h13v13H8zM4 15H3V3h12v1',
  restart: 'M5 5v14M19 5 8 12l11 7z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  play: 'M6 4v16l14-8z',
  keyboard: 'M2 5h20v14H2zM5 9h.3M9 9h.3M13 9h.3M17 9h.3M6 12h.3M10 12h.3M14 12h.3M18 12h.3M8 15h8',
  check: 'm5 12 4 4 10-10',
  ok: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6',
  star: 'M12 2l3.2 6.4 7 1-5.1 5 1.2 7L12 18l-6.3 3.4 1.2-7-5.1-5 7-1z',
  inputs: 'M13 4h7v16h-7M3 12h12m-5-5 5 5-5 5',
  math: 'M3 7h8m-4-4v8m7-4h7M4 15l6 6m0-6-6 6m10-5h7m-7 4h7',
  vector: 'M12 3v11m0 0-9 5m9-5 9 5M9 6l3-3 3 3M3 15v4l4 1m14-5v4l-4 1',
  noise:
    'M4 5h.3M9 4h.3M15 5h.3M20 4h.3M5 10h.3M10 9h.3M14 10h.3M19 9h.3M4 15h.3M9 14h.3M15 15h.3M20 14h.3M5 20h.3M10 19h.3M14 20h.3M19 19h.3',
  uv: 'M4 4h16v16H4zM4 12h16M12 4v16',
  palette: 'M12 3a9 9 0 1 0 0 18c4 0-.5-6 4-6 8 0 7-12-4-12zM7 11v.3M10 7.5v.3M14 7.5v.3M17 11v.3M8 15v.3',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  box: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  layers: 'm12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  hash: 'M5 8h16M3 16h16M10 3 6 21M18 3l-4 18',
  drop: 'M12 2c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12z',
  sphere: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 10 0 1 1-10 0 5 10 0 1 1 10 0M2 12q10 5 20 0',
  plane: 'm2 15 7-10h13l-7 14H2z',
  torus: 'M22 12a10 8 0 1 1-20 0 10 8 0 1 1 20 0M17 11a5 3 0 1 1-10 0 5 3 0 1 1 10 0',
  bumpy: 'M8 4q4-5 8 0 6-1 5 6 4 5-1 8-1 5-7 3-6 3-8-2-6-2-3-8-1-7 6-7zM8 4q-4 13 5 17m8-11Q11 18 2 11',
  eye: 'M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  wave: 'M2 12c3-12 7-12 10 0s7 12 10 0',
  ramp: 'M3 5h18v14H3zM7 6v12m3-12v12m4-12v12m3-12v12',
  power: 'M4 9l8 11M12 9 4 20M15 7q2-6 5-2t-5 5h6',
  percent: 'M4 20 20 4M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  split: 'M4 12h5l6-6h6M9 12l6 6h6',
  mix: 'M3 4h4l10 16h4M3 20h4L17 4h4',
  curve: 'M2 20C22 20 2 4 22 4',
  brackets: 'M8 4H4v16h4M16 4h4v16h-4',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  lines: 'M3 5h18M3 10h18M3 15h18M3 20h18',
  spark: 'm12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  step: 'M3 20h9V4h9',
  trash: 'M3 6h18M9 6V3h6v3M5 7l1 14h12l1-14M10 10v7m4-7v7',
  edit: 'M4 16 17 3l4 4-13 13-5 1zM15 5l4 4',
  dots: 'M5 12h.2m6.8 0h.2m6.8 0h.2',
  link: 'M9 15l6-6M7 11l-2 2a4 4 0 0 0 6 6l2-2M11 7l2-2a4 4 0 0 1 6 6l-2 2',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5',
  alert: 'M12 3 2 21h20zM12 10v4m0 3v.1',
};
function icon(k, s = 17, col = 'currentColor', filled = false) {
  return (
    '<svg width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" stroke="' +
    col +
    '" stroke-width="' +
    (k === 'dots' ? 3.3 : k === 'noise' ? 2.9 : 1.75) +
    '" stroke-linecap="round" stroke-linejoin="round" fill="' +
    (filled || ['pause', 'play'].includes(k) ? col : 'none') +
    '"><path d="' +
    (icons[k] || icons.box) +
    '"/></svg>'
  );
}
const iNode = (d, s = 17) => icon(d.icon, s, categories[d.cat][1]);
all('[data-i]').forEach((el) => {
  el.innerHTML = icon(el.dataset.i, ['down', 'pause', 'restart'].includes(el.dataset.i) ? 14 : 17);
  if (el.title) el.setAttribute('aria-label', el.title);
});
const stage = $('stage'),
  world = $('world'),
  canvas = $('render'),
  atlas = document.createElement('canvas');
const params = new URLSearchParams(location.search),
  mode = ['verify', 'stress', 'demo'].find((k) => params.get(k) === '1');
let graph = example(0),
  scope = 0,
  selected = new Set([5]),
  zoom = 1,
  pan = { x: 0, y: 0 },
  drag = null,
  hand = false,
  space = false,
  spaceMoved = false;
let items = new Map(),
  paths = [],
  activeWire = null,
  render,
  mini,
  program,
  miniProg,
  code,
  miniCode,
  failed = null,
  rot = [0, 0],
  size = 1,
  playing = true,
  time = 0,
  speed = 1;
let past = [],
  future = [],
  clip = null,
  dirty = true,
  noticeTimer,
  compTimer,
  saveTimer,
  frameMs = 16.67;
const item = (id) =>
  node(graph, id) || graph.groups.find((g) => g.id === id) || graph.comments.find((c) => c.id === id);
const label = (o) => o.title || catalog[o.t]?.name || 'Subgraph';
const isGroup = (o) => o && !o.t && o.w === undefined;
const pos = (x, y) => ({ x: (x - pan.x) / zoom, y: (y - pan.y) / zoom });
function mouse(e) {
  const r = stage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
const at = (e) => {
  const { x, y } = mouse(e);
  return pos(x, y);
};
const mid = () => pos(stage.clientWidth / 2, stage.clientHeight / 2);
function notice(msg, bad = false, p) {
  clearTimeout(noticeTimer);
  const box = $('notice');
  box.textContent = msg;
  box.className = bad ? 'bad' : '';
  box.hidden = false;
  const w = box.offsetWidth,
    h = box.offsetHeight;
  box.style.left = clamp(p ? p.x + 12 : (stage.clientWidth - w) / 2, 5, stage.clientWidth - w - 5) + 'px';
  box.style.top = clamp(p ? p.y + 14 : stage.clientHeight - h - 76, 5, stage.clientHeight - h - 5) + 'px';
  noticeTimer = setTimeout(() => (box.hidden = true), bad ? 4800 : 2300);
}
function storeLocal() {
  if (mode) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem('prism.graph', JSON.stringify(graph));
      $('saved').title = 'Saved locally';
    } catch {
      $('saved').title = 'Local storage unavailable';
      $('saved').innerHTML = icon('alert');
    }
  }, 180);
}
function record(before) {
  if (before === JSON.stringify(graph)) return false;
  past.push(before);
  if (past.length > 200) past.shift();
  future.length = 0;
  updateButtons();
  storeLocal();
  return true;
}
function change(fn, rebuild = true) {
  const before = JSON.stringify(graph);
  try {
    fn();
  } catch (e) {
    graph = JSON.parse(before);
    notice(e.message, true);
    return;
  }
  if (record(before)) {
    if (rebuild) refresh();
    else {
      drawGraph();
      scheduleCompile();
    }
  }
}
function restoreHistory(redo) {
  const stack = redo ? future : past;
  if (!stack.length) return;
  (redo ? past : future).push(JSON.stringify(graph));
  graph = JSON.parse(stack.pop());
  return true;
}
function undo(redo = false) {
  if (!restoreHistory(redo)) return;
  if (!item(scope)) scope = 0;
  selected = new Set([...selected].filter((id) => item(id)?.group === scope));
  refresh();
  storeLocal();
}
function updateButtons() {
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
}
function resetView() {
  rot = graph.mesh === 2 ? [0.39, -0.58] : [0, 0];
  size = 1;
  dirty = true;
}
function loadGraph(g, track = true) {
  const before = JSON.stringify(graph);
  graph = g;
  scope = 0;
  selected = new Set([g.nodes.find((n) => n.t === 'ramp')?.id].filter(Boolean));
  if (track) record(before);
  resetView();
  refresh();
  frameGraph();
}
function refresh() {
  $('projectName').textContent = graph.name;
  $('counts').innerHTML = graph.nodes.length + ' nodes <span>·</span> ' + graph.links.length + ' links';
  $('shapes').innerHTML = ['Sphere', 'Plane', 'Torus', 'Sculpted']
    .map(
      (s, i) =>
        '<button data-shape="' +
        i +
        '" class="' +
        (i === graph.mesh ? 'active' : '') +
        '" title="' +
        s +
        '">' +
        icon(['sphere', 'plane', 'torus', 'bumpy'][i], 19) +
        '</button>',
    )
    .join('');
  updateButtons();
  drawGraph();
  inspect();
  scheduleCompile();
}
function scheduleCompile() {
  clearTimeout(compTimer);
  compTimer = setTimeout(compileGraph, 40);
}
function compileGraph() {
  clearTimeout(compTimer);
  let next, sm, candidate;
  failed = null;
  try {
    code = build(graph);
    sm = build(graph, true);
    if (!render) throw Error('WebGL 2 unavailable');
    candidate = code;
    next = program?.src === code.src ? program : render.link(code.src);
    candidate = sm;
    const m = miniProg?.src === sm.src ? miniProg : mini.link(sm.src);
    if ($('status').classList.contains('bad')) $('notice').hidden = true;
    if (next !== program) render.release(program);
    if (m !== miniProg) mini.release(miniProg);
    program = next;
    miniProg = m;
    miniCode = sm;
    $('status').innerHTML = icon('ok', 15) + 'Compiled';
    $('status').className = '';
  } catch (e) {
    if (next && next !== program) render.release(next);
    const line = Number(e.message.match(/ERROR:\s*\d+:(\d+)/)?.[1]) - 1;
    const id = candidate?.map[line]?.[0] || graph.nodes.find((n) => n.t === 'expr')?.id;
    failed = { id, line, msg: (id ? label(item(id)) + ' #' + id + ' · ' : '') + e.message.slice(0, 220) };
    $('status').innerHTML = icon('alert', 15) + 'Shader error';
    $('status').className = 'bad';
    notice(failed.msg, true);
  }
  dirty = true;
  highlight();
  showCode();
}
function markLine() {
  if ($('codePane').hidden || !code) return;
  let first;
  all('.line', $('lines')).forEach((el, i) => {
    const ok = code.map[i].some((id) => selected.has(id));
    el.classList.toggle('sel', ok);
    if (ok) first = el;
  });
  if (first) {
    const box = $('lines');
    box.scrollTop = first.offsetTop - box.offsetTop - box.clientHeight / 2;
    box.scrollLeft = 0;
  }
}
function showCode() {
  if (!code || $('codePane').hidden) return;
  $('lines').innerHTML = code.lines
    .map(
      (s, i) =>
        '<div class="line ' +
        (code.map[i].length ? 'linked' : '') +
        (failed?.line === i ? ' err' : '') +
        '" data-line="' +
        i +
        '"><span>' +
        (i + 1) +
        '</span>' +
        esc(s)
          .replace(
            /\b(float|vec[234]|uniform|out|in|void|if|return|int|bool|for|discard|precision|highp)\b/g,
            '<b>$1</b>',
          )
          .replace(/\b(\d+(?:\.\d+)?)\b/g, '<em>$1</em>') +
        '</div>',
    )
    .join('');
  markLine();
}
function tab(codeMode) {
  $('inspectTab').classList.toggle('on', !codeMode);
  $('codeTab').classList.toggle('on', codeMode);
  $('properties').hidden = codeMode;
  $('codePane').hidden = !codeMode;
  if (codeMode) showCode();
  else inspect();
}
function select(ids, scroll = true) {
  selected = new Set(ids);
  highlight();
  inspect();
  if (scroll) markLine();
}
function highlight() {
  for (const [id, r] of items) {
    r.el.classList.toggle('selected', selected.has(id));
    r.el.classList.toggle('bad', !!failed?.id && owner(failed.id) === id);
  }
}
function owner(id) {
  let n = item(id);
  while (n && n.group !== scope && n.group) n = item(n.group);
  return n?.group === scope ? n.id : null;
}
function focusNode(id) {
  const n = item(id);
  if (!n) return;
  if (scope !== n.group) {
    scope = n.group;
    drawGraph();
  }
  select([id]);
  const r = items.get(id);
  const x = r.x * zoom + pan.x,
    y = r.y * zoom + pan.y;
  if (x < 0 || y < 0 || x + 180 * zoom > stage.clientWidth || y + r.h * zoom > stage.clientHeight) {
    pan = {
      x: stage.clientWidth / 2 - (r.x + 90) * zoom,
      y: stage.clientHeight / 2 - (r.y + r.h / 2) * zoom,
    };
    transform();
  }
}
function bar(n, active = -1) {
  const list = n.opts.stops;
  let gradient = list
    .map(([f, c], i) =>
      n.opts.interpolation === 'Constant' && i
        ? list[i - 1][1] + ' ' + f * 100 + '%,' + c + ' ' + f * 100 + '%'
        : c + ' ' + f * 100 + '%',
    )
    .join(',');
  return (
    '<div class="stopBar" style="background:linear-gradient(90deg,' +
    gradient +
    ')">' +
    list
      .map(
        ([f, c], i) =>
          '<div class="stop ' +
          (active === i ? 'chosen' : '') +
          '" data-stop="' +
          i +
          '" style="left:' +
          f * 100 +
          '%;--color:' +
          c +
          '"></div>',
      )
      .join('') +
    '</div>'
  );
}
function nodePorts(o) {
  const list = [];
  const members = o.t ? [o] : graph.nodes.filter((n) => owner(n.id) === o.id);
  for (const n of members) {
    const d = catalog[n.t],
      out = graph.links.filter((l) => l.a === n.id);
    if (d.out && (o.t || !out.length || out.some((l) => owner(l.b) !== o.id)))
      list.push({
        id: n.id,
        out: true,
        name: o.t ? d.label : label(n),
        dim: d.out,
        linked: out.length > 0,
      });
  }
  for (const n of members)
    for (const [p, v] of Object.entries(catalog[n.t].inputs)) {
      const l = incoming(graph, n.id, p);
      if (!o.t && l && owner(l.a) === o.id) continue;
      list.push({ id: n.id, out: false, name: o.t ? p : label(n) + ' · ' + p, p, dim: v[0], linked: !!l });
    }
  return list;
}
const keyPort = (id, p) => id + ':' + (p || '~');
function drawGraph() {
  const cards = [],
    memos = [],
    ports = new Map();
  items.clear();
  paths = [];
  $('crumb').hidden = !scope;
  if (scope)
    $('crumb').innerHTML =
      '<button>' + icon('left') + 'Back</button> / ' + esc(label(item(scope))) + '&nbsp;';
  for (const o of [...graph.comments, ...graph.nodes, ...graph.groups]) {
    if (o.group !== scope) continue;
    let { id, x, y } = o,
      cls = selected.has(id) ? ' selected' : '',
      style = 'transform:translate(' + x + 'px,' + y + 'px);';
    if (o.w) {
      memos.push(
        '<div class="memo' +
          cls +
          '" id="n' +
          id +
          '" data-id="' +
          id +
          '" style="' +
          style +
          'width:' +
          o.w +
          'px;height:' +
          o.h +
          'px"><div class="memoTitle">' +
          esc(o.title) +
          '</div><div class="resize">◢</div></div>',
      );
      items.set(id, { x, y, w: o.w, h: o.h, o });
      continue;
    }
    const d = o.t ? catalog[o.t] : { icon: 'group', cat: 'Utility' },
      list = nodePorts(o);
    const hasRamp = o.t === 'ramp',
      hasThumb = !!o.t && !o.fold;
    let html =
      '<div class="nodeTop">' +
      iNode(d, 18) +
      '<span>' +
      esc(label(o)) +
      '</span><button title="Collapse / expand" data-fold>' +
      icon(o.fold ? 'right' : 'down', 15) +
      '</button></div>';
    let h = 39;
    if (!o.fold) {
      html += '<div class="nodeBody">';
      h += 5;
      for (const q of list) {
        ports.set(keyPort(q.id, q.p), { id, dx: q.out ? 180 : 0, dy: h + 15, dim: q.dim });
        const auto = !q.out && o.t && d.inputs[q.p] === T && !q.linked;
        const val = !auto && !q.out && !q.linked && q.dim === 1 && o.t;
        html +=
          '<div class="port ' +
          (q.out ? 'out ' : '') +
          (q.linked ? 'connected' : '') +
          '"><span class="plabel">' +
          esc(q.name) +
          '</span>' +
          (val
            ? '<input class="value" type="number" step="any" data-param="' +
              q.p +
              '" value="' +
              o.v[q.p] +
              '">'
            : auto
              ? '<span class="dim">Global</span>'
              : '') +
          '<div class="pin" style="--pin:' +
          tint[q.dim] +
          '" data-node="' +
          q.id +
          '" data-p="' +
          (q.p || '') +
          '" title="' +
          esc(q.name) +
          ' · ' +
          types[q.dim] +
          (q.linked && !q.out ? ' · double-click to disconnect' : '') +
          '"></div></div>';
        h += 30;
      }
      if (hasRamp) {
        html += bar(o);
        h += 43;
      }
      if (hasThumb) {
        html += '<canvas class="thumb" width="200" height="110"></canvas>';
        h += 93;
      }
      if (!o.t) html += '<button data-enter>' + icon('right', 14) + 'Open subgraph</button>';
      h += 12 + (!o.t ? 32 : 0);
      html += '</div>';
    } else
      for (const q of list) ports.set(keyPort(q.id, q.p), { id, dx: q.out ? 180 : 0, dy: 20, dim: q.dim });
    cards.push(
      '<div class="node' +
        cls +
        (o.fold ? ' fold' : '') +
        '" id="n' +
        id +
        '" data-id="' +
        id +
        '" style="' +
        style +
        '--cat:' +
        categories[d.cat][1] +
        '">' +
        html +
        '</div>',
    );
    items.set(id, { x, y, w: 180, h, o });
  }
  $('comments').innerHTML = memos.join('');
  $('cards').innerHTML = cards.join('');
  for (const [id, r] of items) {
    r.el = $('n' + id);
    r.el.style.setProperty('--h', r.h + 'px');
    r.canvas = r.el.querySelector('canvas');
    if (r.canvas) r.ctx = r.canvas.getContext('2d');
  }
  let svg = '';
  for (const [i, l] of graph.links.entries()) {
    const a = ports.get(keyPort(l.a)),
      b = ports.get(keyPort(l.b, l.p));
    if (!a || !b || a.id === b.id) continue;
    svg += '<path stroke="' + tint[a.dim] + '"/><path class="hit" data-link="' + i + '"/>';
    paths.push({ a, b, l, i });
  }
  $('links').innerHTML = svg;
  paths.forEach((p, i) => {
    p.el = $('links').children[i * 2];
    p.hit = p.el.nextElementSibling;
  });
  updateLinks();
  drawMap();
  highlight();
  dirty = true;
}
function curve(a, b) {
  const d = Math.max(Math.abs(b.x - a.x) * 0.47, 43);
  return (
    'M' +
    a.x +
    ',' +
    a.y +
    ' C' +
    (a.x + d) +
    ',' +
    a.y +
    ' ' +
    (b.x - d) +
    ',' +
    b.y +
    ' ' +
    b.x +
    ',' +
    b.y
  );
}
function endpoint(e) {
  const r = items.get(e.id);
  return { x: r.x + e.dx, y: r.y + e.dy };
}
function updateLinks(moved) {
  for (const p of paths) {
    if (moved && !moved.has(p.a.id) && !moved.has(p.b.id)) continue;
    const d = curve(endpoint(p.a), endpoint(p.b));
    p.el.setAttribute('d', d);
    p.hit.setAttribute('d', d);
  }
}
function bounds(list = [...items.values()]) {
  if (!list.length) return { x: 0, y: 0, w: 500, h: 400 };
  const x = Math.min(...list.map((r) => r.x)),
    y = Math.min(...list.map((r) => r.y));
  return {
    x,
    y,
    w: Math.max(...list.map((r) => r.x + r.w)) - x,
    h: Math.max(...list.map((r) => r.y + r.h)) - y,
  };
}
function transform() {
  world.style.transform = 'translate(' + pan.x + 'px,' + pan.y + 'px) scale(' + zoom + ')';
  stage.classList.toggle('overview', zoom < 0.3);
  let step = zoom * 24;
  while (step < 14) step *= 2;
  stage.style.backgroundImage = 'radial-gradient(circle,#383941 1px, transparent 1.15px)';
  stage.style.backgroundSize = step + 'px ' + step + 'px';
  stage.style.backgroundPosition = pan.x + 'px ' + pan.y + 'px';
  $('zoom').textContent = Math.round(zoom * 100) + '%';
  drawMap();
  dirty = true;
}
function frameGraph() {
  const b = bounds(),
    w = stage.clientWidth,
    h = stage.clientHeight,
    top = scope ? 108 : 76,
    btm = 74;
  zoom = clamp(Math.min((w - 64) / b.w, (h - top - btm) / b.h), 0.035, 1.22);
  pan = { x: (w - b.w * zoom) / 2 - b.x * zoom, y: top + (h - btm - top - b.h * zoom) / 2 - b.y * zoom };
  transform();
}
function zoomAt(z, c = { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }) {
  const p = pos(c.x, c.y);
  zoom = clamp(z, 0.035, 2.6);
  pan.x = c.x - p.x * zoom;
  pan.y = c.y - p.y * zoom;
  transform();
}
let mapView;
function drawMap() {
  const c = $('map'),
    ctx = c.getContext('2d'),
    v = { ...pos(0, 0), w: stage.clientWidth / zoom, h: stage.clientHeight / zoom };
  const b = bounds([...items.values(), v]),
    k = Math.min((c.width - 28) / b.w, (c.height - 22) / b.h),
    dx = (c.width - b.w * k) / 2 - b.x * k,
    dy = (c.height - b.h * k) / 2 - b.y * k;
  mapView = { k, dx, dy };
  ctx.resetTransform();
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.setTransform(k, 0, 0, k, dx, dy);
  ctx.fillStyle = '#a69cde0f';
  ctx.fillRect(v.x, v.y, v.w, v.h);
  for (const r of items.values()) {
    ctx.fillStyle = (r.o.t ? categories[catalog[r.o.t].cat][1] : '#b697ee') + '88';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
  }
  ctx.strokeStyle = '#bdb5e67a';
  ctx.lineWidth = 2 / k;
  ctx.strokeRect(v.x, v.y, v.w, v.h);
}
function renderThumbs() {
  if (!miniProg || zoom < 0.3) return;
  const cells = new Map();
  for (const r of items.values()) {
    if (!r.canvas || !miniCode.results.has(r.o.id)) continue;
    const x = r.x * zoom + pan.x,
      y = r.y * zoom + pan.y;
    if (x > stage.clientWidth || y > stage.clientHeight || x + 180 * zoom < 0 || y + r.h * zoom < 0)
      continue;
    const id = miniCode.results.get(r.o.id);
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(r);
  }
  if (!cells.size) return;
  const w = 200,
    h = 110,
    cols = Math.min(cells.size, 6),
    rows = Math.ceil(cells.size / cols);
  if (atlas.width !== cols * w || atlas.height !== rows * h) {
    atlas.width = cols * w;
    atlas.height = rows * h;
  }
  mini.clear();
  let i = 0;
  const spatial = new Set(
    graph.nodes
      .filter((n) => ['fresnel', 'spec', 'diffuse', 'normal', 'reflect', 'position', 'out'].includes(n.t))
      .map((n) => n.id),
  );
  for (const a of spatial) for (const l of graph.links) if (l.a === a) spatial.add(l.b);
  for (const [id, recs] of cells) {
    const t = recs[0].o.t,
      isSphere = spatial.has(id);
    const kind = t === 'out' ? graph.mesh : isSphere ? 0 : 1;
    mini.draw(
      miniProg,
      kind,
      time,
      t === 'out' ? rot : [0, 0],
      kind === 1 ? -1 : 0.92,
      id,
      (i % cols) * w,
      Math.floor(i / cols) * h,
      w,
      h,
    );
    i++;
  }
  i = 0;
  for (const recs of cells.values()) {
    for (const r of recs) {
      const ctx = r.ctx;
      ctx.clearRect(0, 0, w, h);
      if (r.o.t === 'time') {
        ctx.fillStyle = '#161720';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#83afff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x++) ctx.lineTo(x, 44 + 22 * Math.sin(x * 0.054 - time * 2));
        ctx.stroke();
        ctx.lineTo(w, 80);
        ctx.lineTo(0, 80);
        const grad = ctx.createLinearGradient(0, 20, 0, 80);
        grad.addColorStop(0, '#658def45');
        grad.addColorStop(1, '#658def00');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.fillStyle = '#a5c6ff';
        ctx.font = '15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(time.toFixed(2) + ' s', 100, 96);
      } else ctx.drawImage(atlas, (i % cols) * w, (rows - 1 - Math.floor(i / cols)) * h, w, h, 0, 0, w, h);
    }
    i++;
  }
}
const glowCtx = $('glow').getContext('2d');
let lastTick = 0,
  lastSmall = 0,
  lastReport = 0,
  lastBig = 0,
  frames = [];
function tick(now) {
  requestAnimationFrame(tick);
  const dt = now - lastTick;
  lastTick = now;
  if (playing) time += Math.min(0.08, dt / 1000) * speed;
  if (mode === 'stress') {
    frames.push(dt);
    if (frames.length > 120) frames.shift();
    if (now - lastReport > 400) {
      lastReport = now;
      frameMs = frames.reduce((x, y) => x + y) / frames.length;
      $('perf').textContent = (1000 / frameMs).toFixed(1) + ' fps · ' + frameMs.toFixed(2) + ' ms';
    }
  }
  if (dirty || playing) {
    const resolution = Math.min(
      1350 / Math.max(canvas.clientWidth, canvas.clientHeight),
      graph.nodes.length > 150 ? 1 : Math.max(1.65, Math.min(2, devicePixelRatio)),
    );
    const w = Math.round(canvas.clientWidth * resolution),
      h = Math.round(canvas.clientHeight * resolution);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (program && (dirty || now - lastBig >= (drag && graph.nodes.length > 150 ? 108 : 1000 / 35))) {
      render.clear();
      render.draw(program, graph.mesh, time, rot, size * (graph.mesh === 1 ? 0.93 : 0.96));
      lastBig = now;
      if (!$('glow').hidden) {
        glowCtx.clearRect(0, 0, 112, 112);
        glowCtx.drawImage(canvas, 0, 0, 112, 112);
      }
    }
    if (now - lastSmall > (mode === 'stress' ? 180 : 75) || (dirty && !drag)) {
      renderThumbs();
      lastSmall = now;
    }
    $('time').textContent = [Math.floor(time / 60), Math.floor(time % 60), Math.floor((time * 100) % 100)]
      .map((x) => String(x).padStart(2, '0'))
      .join(':');
    dirty = false;
  }
}
let favorites = ['uv', 'time', 'float', 'noise', 'ramp', 'mul', 'fresnel'],
  openCats = new Set();
try {
  favorites = JSON.parse(localStorage.getItem('prism.favorites')) || favorites;
} catch {}
function library() {
  const term = $('libSearch').value.toLowerCase().trim();
  const row = (d) =>
    '<button class="libItem" draggable="true" data-type="' +
    d.key +
    '" title="Click or drag to add">' +
    iNode(d) +
    esc(d.name) +
    '<span title="Toggle favorite" class="star ' +
    (favorites.includes(d.key) ? 'marked' : '') +
    '">' +
    icon('star', 14) +
    '</span></button>';
  let html = '';
  if (term) {
    html =
      Object.values(catalog)
        .filter((d) => (d.name + ' ' + d.cat).toLowerCase().includes(term))
        .map(row)
        .join('') || '<div class="empty dim">No matching nodes</div>';
  } else {
    html =
      '<div class="libHeader">' +
      icon('star', 14, 'currentColor', true) +
      'Favorites</div>' +
      favorites
        .filter((k) => catalog[k])
        .map((k) => row(catalog[k]))
        .join('') +
      '<hr class="libLine"><div class="libHeader">Categories</div>';
    for (const [cat, [ic, col]] of Object.entries(categories)) {
      const arr = Object.values(catalog).filter((d) => d.cat === cat),
        open = openCats.has(cat);
      html +=
        '<button data-cat="' +
        cat +
        '" class="category">' +
        icon(ic, 17, col) +
        cat +
        '<small>' +
        arr.length +
        '</small>' +
        icon(open ? 'down' : 'right', 14) +
        '</button>' +
        (open ? '<div class="catItems">' + arr.map(row).join('') + '</div>' : '');
    }
  }
  $('libList').innerHTML = html;
}
function propSelect(k, value, choices) {
  return (
    '<div class="prop"><label>' +
    k[0].toUpperCase() +
    k.slice(1) +
    '</label><select data-opt="' +
    k +
    '">' +
    choices.map((v) => '<option ' + (v === value ? 'selected' : '') + '>' + v + '</option>').join('') +
    '</select></div>'
  );
}
let stopIndex = 0;
function inspect() {
  const box = $('properties'),
    o = selected.size === 1 ? item([...selected][0]) : null;
  if (!o) {
    box.innerHTML = selected.size
      ? '<div class="propName">' +
        selected.size +
        ' items selected</div><button class="secondary" data-do="group">Create subgraph</button>'
      : '<div class="empty dim">Select a node to edit its properties.</div>';
    return;
  }
  let html =
    '<div class="propName">' +
    (o.t ? iNode(catalog[o.t], 20) : icon(o.w ? 'comment' : 'group')) +
    '<span>' +
    esc(label(o)) +
    '</span><button data-do="menu" title="Options">' +
    icon('dots', 19) +
    '</button></div>';
  if (!o.t)
    html +=
      '<div class="prop"><input data-opt="title" class="field" value="' +
      esc(o.title) +
      '"></div>' +
      (o.w
        ? ''
        : '<button class="secondary" data-do="enter">Open subgraph</button> <button data-do="ungroup">Ungroup</button>');
  else {
    const d = catalog[o.t];
    if (o.t === 'ramp') {
      const s = o.opts.stops;
      html +=
        propSelect('interpolation', o.opts.interpolation, ['Smooth', 'Linear', 'Constant']) +
        bar(o, stopIndex);
      html +=
        '<div class="stopList"><div class="smallTitle">Color Stops<div class="flex"></div><button data-do="stop" title="Add stop">' +
        icon('plus') +
        '</button></div>';
      html +=
        s
          .map(
            ([v, c], i) =>
              '<div class="colorRow" data-index="' +
              i +
              '"><div class="field swatch"><input type="color" value="' +
              c +
              '"><input aria-label="Color hex" class="hex" value="' +
              c.toUpperCase() +
              '"></div><input class="field pos" type="number" step="0.01" min="0" max="1" value="' +
              v.toFixed(2) +
              '"><button title="Remove stop" data-remove="' +
              i +
              '" ' +
              (s.length < 3 ? 'disabled' : '') +
              '>' +
              icon('minus', 16) +
              '</button></div>',
          )
          .join('') + '</div>';
    }
    if (o.t === 'noise') html += propSelect('mode', o.opts.mode, ['Smooth', 'Ridged', 'Turbulent']);
    if (o.t === 'out') html += propSelect('shading', o.opts.shading, ['Lit', 'Unlit']);
    if (o.t === 'expr')
      html +=
        '<div class="dim">GLSL expression · x = In</div><div class="prop"><input class="field" data-opt="formula" value="' +
        esc(o.opts.formula) +
        '"></div>';
    if (o.t === 'color')
      html +=
        '<div class="prop"><label>Color</label><input type="color" data-opt="color" value="' +
        o.opts.color +
        '">' +
        o.opts.color +
        '</div>';
    for (const [p, v] of Object.entries(d.inputs)) {
      const l = incoming(graph, o.id, p),
        val = o.v[p];
      html += '<div class="prop" data-prop="' + p + '"><label>' + p + '</label>';
      if (l)
        html +=
          '<button class="source" data-source="' +
          l.a +
          '">' +
          icon('link', 14) +
          esc(label(item(l.a))) +
          '</button><button class="unplug" data-disconnect="' +
          p +
          '" title="Disconnect">' +
          icon('cross', 14) +
          '</button>';
      else if (v === P || v === N || v === T)
        html +=
          '<span class="dim">' +
          (v === P ? 'Mesh UV' : v === N ? 'Mesh normal' : 'Global time') +
          '</span>';
      else if (v[0] === 1)
        html +=
          '<input type="range" min="' +
          v[2] +
          '" max="' +
          v[3] +
          '" step="' +
          v[4] +
          '" value="' +
          val +
          '"><input class="field number" type="number" step="' +
          v[4] +
          '" value="' +
          val +
          '">';
      else
        html += val
          .map(
            (x, i) =>
              '<input type="number" step=".01" class="field" data-idx="' + i + '" value="' + x + '">',
          )
          .join('');
      html += '</div>';
    }
    if (!Object.keys(d.inputs).length && !Object.keys(o.opts).length)
      html += '<div class="prop">Output<div class="flex"></div>' + types[d.out] + '</div>';
  }
  box.innerHTML = html;
}
function addStop(o, f) {
  const s = o.opts.stops;
  if (f === undefined) {
    let gap = 0;
    f = 0.5;
    for (let i = 1; i < s.length; i++)
      if (s[i][0] - s[i - 1][0] > gap) {
        gap = s[i][0] - s[i - 1][0];
        f = s[i - 1][0] + gap / 2;
      }
  }
  const j = s.findIndex((v) => v[0] >= f),
    b = s[j < 0 ? s.length - 1 : j],
    a = s[Math.max(0, (j < 0 ? s.length : j) - 1)],
    w = (f - a[0]) / (b[0] - a[0] || 1);
  const rgb = colorValues(a[1])
    .map((x, i) =>
      clamp(Math.round(255 * (x * (1 - w) + colorValues(b[1])[i] * w)), 0, 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
  const stop = [+f.toFixed(3), '#' + rgb];
  s.push(stop);
  s.sort((a, b) => a[0] - b[0]);
  stopIndex = s.indexOf(stop);
}
