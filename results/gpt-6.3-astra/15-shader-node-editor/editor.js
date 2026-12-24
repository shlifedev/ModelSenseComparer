'use strict';
const on = (id, fn) => ($(id).onclick = fn);
function closePop() {
  $('pop').hidden = true;
  $('pop').replaceChildren();
}
function popup(x, y, html, width) {
  const el = $('pop');
  el.hidden = false;
  el.style.width = width ? width + 'px' : 'auto';
  el.innerHTML = html;
  el.style.left = clamp(x, 6, innerWidth - el.offsetWidth - 6) + 'px';
  el.style.top = clamp(y, 6, innerHeight - el.offsetHeight - 6) + 'px';
  return el;
}
function menu(x, y, entries) {
  const el = popup(
    x,
    y,
    entries
      .map(
        ([name, ic, fn, key], i) =>
          '<button class="menuItem" data-j="' +
          i +
          '">' +
          (ic ? icon(ic, 16) : '') +
          esc(name) +
          '<small>' +
          esc(key || '') +
          '</small></button>',
      )
      .join(''),
  );
  el.onclick = (e) => {
    const btn = e.target.closest('[data-j]');
    if (btn) {
      closePop();
      entries[+btn.dataset.j][2]();
    }
  };
  el.onkeydown = (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      const btns = all('button', el);
      btns[
        (btns.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) %
          btns.length
      ].focus();
    }
  };
  el.firstChild?.focus();
}
function menuBelow(btn, entries) {
  const r = btn.getBoundingClientRect();
  menu(r.left, r.bottom + 6, entries);
}
function dialog(title, html, submit, confirm = 'Done') {
  closePop();
  const d = $('dialog');
  d.innerHTML =
    '<form><h3>' +
    esc(title) +
    '<button type="button" id="dismiss">' +
    icon('cross') +
    '</button></h3>' +
    html +
    (submit
      ? '<div class="actions"><button id="cancel" type="button">Cancel</button><button type="submit" class="primary">' +
        confirm +
        '</button></div>'
      : '') +
    '</form>';
  on('dismiss', () => d.close());
  if (submit) on('cancel', () => d.close());
  d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    if ((await submit()) !== false) d.close();
  };
  d.showModal();
  d.querySelector('input,textarea,select')?.focus();
}
function rename(o = graph) {
  const k = o === graph ? 'name' : 'title';
  dialog(
    o === graph ? 'Rename graph' : 'Rename item',
    '<input id="newName" class="field" maxlength="64" required value="' + esc(o[k] || label(o)) + '">',
    () => {
      const v = $('newName').value.trim();
      if (v) change(() => (o[k] = v));
    },
  );
  $('newName').select();
}
function disconnect(id, p) {
  change(() => (graph.links = graph.links.filter((l) => l.b !== id || l.p !== p)));
}
// Keep both original connections intact if either side of an insertion is invalid.
function insert(g, id, l) {
  const n = node(g, id),
    src = node(g, l.a),
    dst = node(g, l.b),
    d = catalog[n.t];
  if ([l.a, l.b].includes(id) || !accepts(d.out, catalog[dst.t].inputs[l.p][0]))
    throw Error('Output type does not match this link');
  const p = Object.keys(d.inputs).find(
    (p) => !incoming(g, id, p) && accepts(catalog[src.t].out, d.inputs[p][0]),
  );
  if (!p) throw Error('No compatible free input on ' + d.name);
  const backup = g.links.slice();
  try {
    connect(g, l.a, id, p);
    connect(g, id, l.b, l.p);
  } catch (e) {
    g.links = backup;
    throw e;
  }
}
function addNode(t, p = mid(), origin = null, link = null) {
  if (t === 'out' && graph.nodes.some((n) => n.t === 'out')) {
    notice('This graph already has a Surface Output.', true);
    return;
  }
  change(() => {
    const id = add(graph, t, Math.round(p.x - 90), Math.round(p.y - 92), {}, {}, scope),
      n = item(id);
    while ([...items.values()].some((r) => Math.abs(n.x - r.x) < 35 && Math.abs(n.y - r.y) < 35)) {
      n.x += 35;
      n.y += 35;
    }
    if (origin) {
      if (origin.p) connect(graph, id, origin.id, origin.p);
      else {
        const input = Object.entries(catalog[t].inputs).find(([k, v]) => accepts(origin.dim, v[0]));
        connect(graph, origin.id, id, input[0]);
      }
    }
    if (link) insert(graph, id, link);
    selected = new Set([id]);
  });
  stage.focus();
}
function searchNodes(x, y, point, origin = null) {
  const el = popup(
    x,
    y,
    '<div class="search">' +
      icon('search') +
      '<input id="query" placeholder="Add node…" autocomplete="off"></div>' +
      (origin ? '<div class="smallTitle">Compatible with ' + types[origin.dim] + '</div>' : '') +
      '<div class="searchResults"></div>',
    252,
  );
  let idx = 0,
    keys;
  const input = $('query'),
    results = el.lastChild;
  function filter() {
    idx = 0;
    const val = input.value.toLowerCase().trim();
    keys = Object.values(catalog).filter(
      (d) =>
        (d.name + ' ' + d.cat).toLowerCase().includes(val) &&
        (!origin ||
          (origin.p
            ? accepts(d.out, origin.dim)
            : Object.values(d.inputs).some((v) => accepts(origin.dim, v[0])))) &&
        (d.key !== 'out' || !graph.nodes.some((n) => n.t === 'out')),
    );
    keys.sort(
      (a, b) => Number(b.name.toLowerCase().startsWith(val)) - Number(a.name.toLowerCase().startsWith(val)),
    );
    results.innerHTML =
      keys
        .map(
          (d, i) =>
            '<button data-j="' +
            i +
            '" class="menuItem ' +
            (i ? '' : 'hover') +
            '">' +
            iNode(d) +
            esc(d.name) +
            '<small>' +
            d.cat +
            '</small></button>',
        )
        .join('') || '<div class="dim empty">No matching nodes</div>';
    el.style.top = clamp(y, 8, innerHeight - el.offsetHeight - 8) + 'px';
  }
  function choose(i) {
    if (keys[i]) {
      closePop();
      addNode(keys[i].key, point, origin);
    }
  }
  input.oninput = filter;
  el.onclick = (e) => {
    const b = e.target.closest('[data-j]');
    if (b) choose(+b.dataset.j);
  };
  el.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      choose(idx);
    }
    if (keys.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      results.children[idx].classList.remove('hover');
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + keys.length) % keys.length;
      const b = results.children[idx];
      b.classList.add('hover');
      b.scrollIntoView({ block: 'nearest' });
    }
  };
  filter();
  input.focus();
}
function keyboardConnect() {
  const nodes = graph.nodes.filter((n) => n.group === scope);
  if (nodes.length < 2) {
    notice('Add at least two nodes to connect.');
    return;
  }
  const opts = (ns) =>
    ns.map((n) => '<option value="' + n.id + '">' + esc(label(n)) + ' #' + n.id + '</option>').join('');
  const from = nodes.filter((n) => catalog[n.t].out),
    to = nodes.filter((n) => Object.keys(catalog[n.t].inputs).length);
  if (!to.length) {
    notice('Add a node with an input first.');
    return;
  }
  dialog(
    'Connect nodes',
    '<div class="prop">From<select id="from">' +
      opts(from) +
      '</select></div><div class="prop">To<select id="to">' +
      opts(to) +
      '</select></div><div class="prop">Input<select id="port"></select></div><div class="dim" id="reason"></div>',
    () => {
      if (error()) return false;
      change(() => connect(graph, +$('from').value, +$('to').value, $('port').value));
      return true;
    },
    'Connect',
  );
  function error() {
    return connectionError(graph, +$('from').value, +$('to').value, $('port').value);
  }
  function reason() {
    $('reason').textContent = error() || 'Ready to connect';
  }
  function ports() {
    $('port').innerHTML = Object.entries(catalog[item(+$('to').value).t].inputs)
      .map(([k, v]) => '<option value="' + k + '">' + k + ' · ' + types[v[0]] + '</option>')
      .join('');
    reason();
  }
  if (selected.size === 1 && from.some((n) => selected.has(n.id))) $('from').value = [...selected][0];
  if ($('from').value === $('to').value && to.length > 1) $('to').selectedIndex = 1;
  $('to').onchange = ports;
  $('from').onchange = reason;
  $('port').onchange = reason;
  ports();
}
function descendants(ids) {
  const set = new Set(ids);
  for (const id of set)
    if (isGroup(item(id)))
      for (const a of [...graph.nodes, ...graph.comments, ...graph.groups])
        if (a.group === id) set.add(a.id);
  return set;
}
function copyItems() {
  const ids = descendants(selected);
  if (!ids.size) return;
  clip = copy({
    scope,
    nodes: graph.nodes.filter((n) => ids.has(n.id)),
    comments: graph.comments.filter((n) => ids.has(n.id)),
    groups: graph.groups.filter((n) => ids.has(n.id)),
    links: graph.links.filter((l) => ids.has(l.a) && ids.has(l.b)),
  });
}
function paste() {
  if (!clip) return;
  change(() => {
    const c = copy(clip),
      ids = new Map(),
      objects = [...c.nodes, ...c.comments, ...c.groups];
    for (const o of objects)
      if (o.t !== 'out' || !graph.nodes.some((n) => n.t === 'out')) ids.set(o.id, graph.next++);
    const top = objects.filter((o) => o.group === c.scope && ids.has(o.id));
    if (!top.length) throw Error('Only one Surface Output is allowed');
    selected = new Set(top.map((o) => ids.get(o.id)));
    let dx = 38,
      dy = 38;
    while ([...items.values()].some((r) => r.x === top[0].x + dx && r.y === top[0].y + dy)) {
      dx += 38;
      dy += 38;
    }
    for (const o of objects)
      if (ids.has(o.id)) {
        if (o.group === c.scope) {
          o.x += dx;
          o.y += dy;
        }
        o.id = ids.get(o.id);
        o.group = ids.get(o.group) || scope;
        (o.t ? graph.nodes : o.w ? graph.comments : graph.groups).push(o);
      }
    for (const l of c.links) if (ids.has(l.a) && ids.has(l.b)) wire(graph, ids.get(l.a), ids.get(l.b), l.p);
  });
}
function remove() {
  const ids = descendants(selected);
  change(() => {
    for (const k of ['nodes', 'comments', 'groups']) graph[k] = graph[k].filter((n) => !ids.has(n.id));
    graph.links = graph.links.filter((l) => !ids.has(l.a) && !ids.has(l.b));
    selected.clear();
  });
}
function comment() {
  const b = selected.size
    ? bounds([...selected].map((id) => items.get(id)))
    : { x: mid().x - 120, y: mid().y - 60, w: 240, h: 120 };
  change(() => {
    const id = graph.next++;
    graph.comments.push({
      id,
      title: 'Comment',
      x: b.x - 20,
      y: b.y - 50,
      w: b.w + 40,
      h: b.h + 70,
      group: scope,
    });
    selected = new Set([id]);
  });
  rename(item([...selected][0]));
}
function group() {
  if (!selected.size || [...selected].every((id) => item(id).w))
    return notice('Select nodes to create a subgraph.');
  const b = bounds([...selected].map((id) => items.get(id)));
  change(() => {
    const id = graph.next++;
    graph.groups.push({ id, title: 'Subgraph', group: scope, x: b.x, y: b.y });
    for (const k of selected) {
      const o = item(k);
      o.group = id;
      o.x -= b.x;
      o.y -= b.y;
    }
    selected = new Set([id]);
  });
}
function ungroup() {
  const g = item([...selected][0]);
  if (!isGroup(g)) return;
  change(() => {
    selected.clear();
    for (const o of [...graph.nodes, ...graph.comments, ...graph.groups])
      if (o.group === g.id) {
        o.group = g.group;
        o.x += g.x;
        o.y += g.y;
        selected.add(o.id);
      }
    graph.groups = graph.groups.filter((o) => o !== g);
  });
}
function enter(id) {
  scope = id;
  selected.clear();
  drawGraph();
  inspect();
  frameGraph();
}
function layout() {
  const list = [...items.values()].filter((r) => r.o.t || isGroup(r.o));
  const cache = new Map(),
    visiting = new Set();
  function layer(id) {
    if (cache.has(id)) return cache.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const k = Math.max(0, ...paths.filter((p) => p.b.id === id).map((p) => layer(p.a.id) + 1));
    visiting.delete(id);
    cache.set(id, k);
    return k;
  }
  const cols = [];
  for (const r of list) {
    const i = layer(r.o.id);
    (cols[i] ??= []).push(r);
  }
  change(() => {
    cols.forEach((col, i) => {
      let y = -col.reduce((v, r) => v + r.h + 45, 0) / 2;
      for (const r of col.sort((a, b) => a.y - b.y)) {
        r.o.x = i * 252;
        r.o.y = y;
        y += r.h + 45;
      }
    });
    for (const r of items.values())
      if (r.o.w) {
        const inside = list.filter((k) => k.x >= r.x && k.x < r.x + r.w && k.y >= r.y && k.y < r.y + r.h);
        if (inside.length) {
          const b = bounds(inside.map((k) => ({ ...k, x: k.o.x, y: k.o.y })));
          Object.assign(r.o, { x: b.x - 20, y: b.y - 50, w: b.w + 40, h: b.h + 70 });
        }
      }
  });
  frameGraph();
}
function context(x, y) {
  const o = item([...selected][0]),
    entries = [];
  if (selected.size === 1) {
    entries.push(['Rename', 'edit', () => rename(o), 'F2']);
    if (isGroup(o))
      entries.push(['Open subgraph', 'group', () => enter(o.id)], ['Ungroup', 'split', ungroup, '⇧ ⌘ G']);
    if (o.t)
      entries.push(['Connect', 'link', keyboardConnect, 'K'], ['Show in code', 'code', () => tab(true)]);
  }
  entries.push(
    ['Copy', 'copy', copyItems, '⌘ C'],
    [
      'Duplicate',
      'copy',
      () => {
        copyItems();
        paste();
      },
      '⌘ D',
    ],
    ['Add comment', 'comment', comment, 'C'],
    ['Create subgraph', 'group', group, '⌘ G'],
    ['Delete', 'trash', remove, '⌫'],
  );
  menu(x, y, entries);
}
function panMode(b) {
  hand = b;
  stage.classList.toggle('panning', b);
  $('hand').classList.toggle('active', b);
  $('select').classList.toggle('active', !b);
}
function pinInfo(el) {
  const id = +el.dataset.node,
    p = el.dataset.p,
    d = catalog[item(id).t];
  return { id, p, dim: p ? d.inputs[p][0] : d.out };
}
function pair(a, b) {
  if (!!a.p === !!b.p) return { err: 'Connect an output to an input' };
  const [s, t] = a.p ? [b, a] : [a, b];
  return { a: s.id, b: t.id, p: t.p, err: connectionError(graph, s.id, t.id, t.p) };
}
function linkUnder(x, y, exclude) {
  const hit = document
    .elementsFromPoint(x, y)
    .find((el) => el.matches('.hit') && !exclude?.has(+el.dataset.link));
  return hit ? paths.find((p) => p.i === +hit.dataset.link) : null;
}
function hitWire(p) {
  if (p === activeWire) return;
  if (activeWire) activeWire.el.classList.remove('lit');
  activeWire = p;
  if (p) p.el.classList.add('lit');
}
function start(e, type, props = {}) {
  drag = { type, cx: e.clientX, cy: e.clientY, ...props };
  e.preventDefault();
}
stage.onpointerdown = (e) => {
  if (e.button === 2 || e.target.closest('button,input,.float,#map')) return;
  stage.focus();
  closePop();
  const a = at(e),
    m = mouse(e),
    el = e.target.closest('[data-id]'),
    pin = e.target.closest('.pin');
  if (e.button === 1 || hand || space) {
    stage.classList.add('dragging');
    return start(e, 'pan', { ...pan });
  }
  if (pin) {
    const src = pinInfo(pin);
    if (e.altKey && src.p) return disconnect(src.id, src.p);
    if (src.p && incoming(graph, src.id, src.p)?.a && e.detail === 2) return;
    const r = pin.getBoundingClientRect(),
      s = stage.getBoundingClientRect();
    $('wire').setAttribute('stroke', tint[src.dim]);
    return start(e, 'link', {
      src,
      m: { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top },
    });
  }
  if (el) {
    const id = +el.dataset.id,
      o = item(id);
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const set = new Set(selected);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      select(set);
      if (!set.has(id)) return;
    } else if (!selected.has(id)) select([id]);
    const before = JSON.stringify(graph);
    if (e.target.closest('.resize')) return start(e, 'resize', { o, before, w: o.w, h: o.h });
    const ids = new Set(selected);
    if (o.w)
      for (const r of items.values())
        if (r.x >= o.x && r.x + r.w <= o.x + o.w && r.y >= o.y && r.y + r.h <= o.y + o.h) ids.add(r.o.id);
    const moving = [...ids].map((k) => {
      const r = items.get(k);
      return { r, x: r.x, y: r.y };
    });
    const exclude = new Set(paths.filter((p) => ids.has(p.a.id) || ids.has(p.b.id)).map((p) => p.i));
    return start(e, 'move', { id, before, ids, moving, exclude });
  }
  if (e.target.matches('.hit')) {
    if (e.altKey) change(() => graph.links.splice(+e.target.dataset.link, 1));
    return;
  }
  if (!e.shiftKey) select([]);
  start(e, 'box', { a, m, ids: new Set(selected) });
};
function moveMap(e) {
  const c = $('map'),
    b = c.getBoundingClientRect(),
    { dx, dy, k } = drag.map;
  pan = {
    x: stage.clientWidth / 2 - ((((e.clientX - b.left) / b.width) * c.width - dx) / k) * zoom,
    y: stage.clientHeight / 2 - ((((e.clientY - b.top) / b.height) * c.height - dy) / k) * zoom,
  };
  transform();
}
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const d = drag,
    x = e.clientX - d.cx,
    y = e.clientY - d.cy,
    m = mouse(e);
  if (!d.moved && Math.hypot(x, y) < 2) return;
  d.moved = true;
  if (d.type === 'pan') {
    pan = { x: d.x + x, y: d.y + y };
    spaceMoved = true;
    transform();
  }
  if (d.type === 'move') {
    for (const { r, x: a, y: b } of d.moving) {
      r.o.x = r.x = a + x / zoom;
      r.o.y = r.y = b + y / zoom;
      r.el.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)';
    }
    updateLinks(d.ids);
    if (d.ids.size === 1 && item(d.id).t) hitWire(linkUnder(e.clientX, e.clientY, d.exclude));
    if (graph.nodes.length < 200) drawMap();
  }
  if (d.type === 'resize') {
    d.o.w = Math.max(110, d.w + x / zoom);
    d.o.h = Math.max(70, d.h + y / zoom);
    const r = items.get(d.o.id);
    r.el.style.width = d.o.w + 'px';
    r.el.style.height = d.o.h + 'px';
  }
  if (d.type === 'box') {
    const b = $('selectionBox');
    b.hidden = false;
    Object.assign(b.style, {
      left: Math.min(d.m.x, m.x) + 'px',
      top: Math.min(d.m.y, m.y) + 'px',
      width: Math.abs(x) + 'px',
      height: Math.abs(y) + 'px',
    });
    const a = at(e),
      l = Math.min(a.x, d.a.x),
      t = Math.min(a.y, d.a.y),
      r = Math.max(a.x, d.a.x),
      bottom = Math.max(a.y, d.a.y);
    selected = new Set(d.ids);
    for (const [id, k] of items)
      if (k.x < r && k.y < bottom && k.x + k.w > l && k.y + k.h > t) selected.add(id);
    highlight();
  }
  if (d.type === 'link') {
    $('wire').setAttribute('d', d.src.p ? curve(m, d.m) : curve(d.m, m));
    const pin = e.target.closest('.pin');
    if (d.over !== pin) {
      d.over?.classList.remove('target', 'invalid');
      d.over = pin;
      if (pin) {
        const result = pair(d.src, pinInfo(pin));
        pin.classList.add(result.err ? 'invalid' : 'target');
        if (result.err) notice(result.err, true, m);
      } else $('notice').hidden = true;
    }
  }
  if (d.type === 'map') moveMap(e);
  if (d.type === 'orbit') {
    rot = [d.rot[0] + x * 0.012, d.rot[1] + y * 0.012];
    dirty = true;
  }
  if (d.type === 'split') {
    $('preview').style.height = clamp(d.h + y, 190, $('right').clientHeight - 150) + 'px';
    dirty = true;
  }
  if (d.type === 'stop') {
    const s = d.o.opts.stops,
      v = clamp((e.clientX - d.b.left) / d.b.width, s[d.i - 1]?.[0] || 0, s[d.i + 1]?.[0] ?? 1);
    s[d.i][0] = +v.toFixed(3);
    inspect();
    drawGraph();
    scheduleCompile();
  }
});
function endDrag(e, cancel = false) {
  const d = drag;
  if (!d) return;
  drag = null;
  stage.classList.remove('dragging');
  $('selectionBox').hidden = true;
  $('wire').removeAttribute('d');
  d.over?.classList.remove('target', 'invalid');
  const hit = activeWire;
  hitWire(null);
  if (cancel) {
    if (d.before) {
      graph = JSON.parse(d.before);
      refresh();
    }
    return;
  }
  if (d.type === 'move' || d.type === 'resize' || d.type === 'stop') {
    if (hit && d.moved) {
      try {
        insert(graph, d.id, hit.l);
      } catch (err) {
        notice(err.message, true, mouse(e));
      }
    }
    if (record(d.before) && (hit || d.type !== 'move')) refresh();
    else drawMap();
  }
  if (d.type === 'link' && d.moved) {
    const pin = e.target.closest('.pin');
    if (pin) {
      const q = pair(d.src, pinInfo(pin));
      if (q.err) notice(q.err, true, mouse(e));
      else change(() => connect(graph, q.a, q.b, q.p));
    } else if (stage.contains(e.target) && !e.target.closest('.node'))
      searchNodes(e.clientX, e.clientY, at(e), d.src);
    else notice('Drop on a port or on empty canvas', true, mouse(e));
  }
  if (d.type === 'box') {
    inspect();
    markLine();
  }
  dirty = true;
}
document.addEventListener('pointerup', (e) => endDrag(e));
document.addEventListener('pointercancel', (e) => endDrag(e, true));
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!e.target.closest('#pop')) closePop();
  },
  true,
);
stage.onwheel = (e) => {
  e.preventDefault();
  if (!drag) zoomAt(zoom * Math.exp(-e.deltaY * 0.0016), mouse(e));
};
stage.ondblclick = (e) => {
  const t = e.target,
    pin = t.closest('.pin'),
    el = t.closest('[data-id]');
  if (t.closest('input,button,.float,#map')) return;
  if (pin) {
    const q = pinInfo(pin);
    if (q.p) disconnect(q.id, q.p);
    return;
  }
  if (t.matches('.hit')) {
    change(() => graph.links.splice(+t.dataset.link, 1));
    return;
  }
  if (el) {
    const o = item(+el.dataset.id);
    if (isGroup(o)) enter(o.id);
    else if (o.w || t.closest('.nodeTop')) rename(o);
    else tab(false);
  } else searchNodes(e.clientX, e.clientY, at(e));
};
stage.oncontextmenu = (e) => {
  e.preventDefault();
  const el = e.target.closest('[data-id]'),
    pin = e.target.closest('.pin');
  if (pin?.dataset.p) {
    disconnect(+pin.dataset.node, pin.dataset.p);
    return;
  }
  if (el) {
    const id = +el.dataset.id;
    if (!selected.has(id)) select([id]);
    context(e.clientX, e.clientY);
  } else if (e.target.matches('.hit'))
    menu(e.clientX, e.clientY, [
      ['Remove link', 'cross', () => change(() => graph.links.splice(+e.target.dataset.link, 1))],
    ]);
  else searchNodes(e.clientX, e.clientY, at(e));
};
$('cards').onclick = (e) => {
  const id = +e.target.closest('[data-id]')?.dataset.id;
  if (e.target.closest('[data-fold]')) change(() => (item(id).fold = !item(id).fold));
  if (e.target.closest('[data-enter]')) enter(id);
};
$('cards').onchange = (e) => {
  const id = +e.target.closest('[data-id]').dataset.id,
    p = e.target.dataset.param;
  if (p && Number.isFinite(e.target.valueAsNumber)) change(() => (item(id).v[p] = e.target.valueAsNumber));
};
$('libSearch').oninput = library;
$('libSearch').onkeydown = (e) => {
  if (e.key === 'Enter') $('libList').querySelector('[data-type]')?.click();
  if (e.key === 'Escape') {
    $('libSearch').value = '';
    library();
    stage.focus();
  }
};
on('libList', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const { cat, type } = btn.dataset;
  if (type && e.target.closest('.star')) {
    favorites = favorites.includes(type) ? favorites.filter((k) => k !== type) : [...favorites, type];
    try {
      localStorage.setItem('prism.favorites', JSON.stringify(favorites));
    } catch {}
    library();
  } else if (type) addNode(type);
  else {
    if (openCats.has(cat)) openCats.delete(cat);
    else openCats.add(cat);
    library();
  }
});
$('libList').ondragstart = (e) => {
  const b = e.target.closest('[data-type]');
  if (b) e.dataTransfer.setData('application/prism', b.dataset.type);
};
stage.ondragover = (e) => {
  e.preventDefault();
  hitWire(linkUnder(e.clientX, e.clientY));
};
stage.ondragleave = (e) => {
  if (!stage.contains(e.relatedTarget)) hitWire(null);
};
stage.ondrop = (e) => {
  e.preventDefault();
  const t = e.dataTransfer.getData('application/prism'),
    l = linkUnder(e.clientX, e.clientY)?.l;
  hitWire(null);
  if (t && Object.hasOwn(catalog, t)) addNode(t, at(e), null, l);
  else if (e.dataTransfer.files[0]) openGraph(e.dataTransfer.files[0]);
};
let editing = null;
const props = $('properties'),
  single = () => item([...selected][0]);
props.oninput = (e) => {
  const el = e.target,
    o = single();
  if (!o || !['range', 'color'].includes(el.type)) return;
  editing ??= JSON.stringify(graph);
  if (el.type === 'range') {
    o.v[el.closest('[data-prop]').dataset.prop] = +el.value;
    el.nextElementSibling.value = el.value;
  } else if (el.dataset.opt) o.opts.color = el.value;
  else {
    const i = +el.closest('[data-index]').dataset.index;
    o.opts.stops[i][1] = el.value;
    el.nextElementSibling.value = el.value.toUpperCase();
    props.querySelector('.stopBar').outerHTML = bar(o, i);
  }
  drawGraph();
  scheduleCompile();
};
props.onchange = (e) => {
  const el = e.target,
    o = single(),
    row = el.closest('[data-index]'),
    p = el.closest('[data-prop]')?.dataset.prop;
  if (!o) return;
  const before = editing || JSON.stringify(graph);
  editing = null;
  if (row) {
    const i = +row.dataset.index,
      s = o.opts.stops,
      stop = s[i];
    if (el.classList.contains('pos')) stop[0] = clamp(+el.value, 0, 1);
    else if (/^#?[a-f\d]{6}$/i.test(el.value)) stop[1] = '#' + el.value.replace('#', '').toLowerCase();
    else notice('Enter a six-digit hex color.', true);
    s.sort((a, b) => a[0] - b[0]);
    stopIndex = s.indexOf(stop);
  } else if (p && Number.isFinite(+el.value)) {
    if (el.dataset.idx !== undefined) o.v[p][+el.dataset.idx] = +el.value;
    else o.v[p] = +el.value;
  } else if (el.dataset.opt) {
    const k = el.dataset.opt;
    if (k === 'title') o.title = el.value;
    else if (k === 'formula' && !validFormula(el.value))
      notice('Use a single GLSL expression with x as the input.', true);
    else o.opts[k] = el.value;
  }
  record(before);
  refresh();
};
props.onpointerdown = (e) => {
  const stop = e.target.closest('[data-stop]');
  if (stop) {
    stopIndex = +stop.dataset.stop;
    start(e, 'stop', {
      o: single(),
      i: stopIndex,
      b: stop.parentElement.getBoundingClientRect(),
      before: JSON.stringify(graph),
    });
    inspect();
  }
};
props.onclick = (e) => {
  const b = e.target.closest('button'),
    o = single();
  if (e.target.matches('.stopBar')) {
    const r = e.target.getBoundingClientRect();
    change(() => addStop(o, (e.clientX - r.left) / r.width));
    return;
  }
  if (!b) return;
  const { source, disconnect: p, remove: i, do: k } = b.dataset;
  if (source) focusNode(+source);
  if (p) disconnect(o.id, p);
  if (i !== undefined) change(() => o.opts.stops.splice(+i, 1));
  if (k === 'menu') context(e.clientX, e.clientY);
  if (k === 'enter') enter(o.id);
  if (k === 'group') group();
  if (k === 'ungroup') ungroup();
  if (k === 'stop') change(() => addStop(o));
};
function togglePlay() {
  playing = !playing;
  $('play').innerHTML = icon(playing ? 'pause' : 'play', 14);
}
function addMenu() {
  const b = stage.getBoundingClientRect();
  searchNodes(b.left + b.width / 2 - 122, b.top + b.height / 2 - 150, mid());
}
on('undo', () => undo());
on('redo', () => undo(true));
on('select', () => panMode(false));
on('hand', () => panMode(true));
on('add', addMenu);
on('comment', comment);
on('group', group);
on('layout', layout);
on('crumb', () => enter(item(scope).group));
on('fit', frameGraph);
on('minus', () => zoomAt(zoom / 1.2));
on('plus', () => zoomAt(zoom * 1.2));
on('zoom', () => zoomAt(1));
on('hideLib', () => {
  document.body.classList.add('closed');
  document.body.classList.remove('revealed');
  frameGraph();
});
on('showLib', () => {
  document.body.classList.remove('closed');
  document.body.classList.add('revealed');
  frameGraph();
});
$('map').onpointerdown = (e) => {
  start(e, 'map', { map: mapView });
  moveMap(e);
};
canvas.onpointerdown = (e) => start(e, 'orbit', { rot });
canvas.onwheel = (e) => {
  e.preventDefault();
  size = clamp(size * Math.exp(-e.deltaY * 0.001), 0.3, 3);
  dirty = true;
};
$('splitter').onpointerdown = (e) => start(e, 'split', { h: $('preview').offsetHeight });
on('bloom', () => {
  $('glow').hidden = !$('glow').hidden;
  $('bloom').classList.toggle('enabled', !$('glow').hidden);
  $('bloom').setAttribute('aria-pressed', String(!$('glow').hidden));
  dirty = true;
});
on('resetView', resetView);
on('expand', () => {
  $('preview').classList.toggle('expanded');
  dirty = true;
});
on('shapes', (e) => {
  const b = e.target.closest('button');
  if (b)
    change(() => {
      graph.mesh = +b.dataset.shape;
      resetView();
    });
});
on('inspectTab', () => tab(false));
on('codeTab', () => tab(true));
on('lines', (e) => {
  const el = e.target.closest('[data-line]');
  if (!el) return;
  const ids = code.map[+el.dataset.line].filter((id) => item(id));
  if (ids.length) {
    const top = $('lines').scrollTop,
      left = $('lines').scrollLeft;
    focusNode(ids[0]);
    select(
      ids.filter((id) => item(id).group === scope),
      false,
    );
    markLine();
    $('lines').scrollTop = top;
    $('lines').scrollLeft = left;
  }
});
on('status', () => {
  if (failed) {
    if (failed.id) focusNode(failed.id);
    notice(failed.msg, true);
  } else tab(true);
});
on('play', togglePlay);
on('restart', () => {
  time = 0;
  dirty = true;
});
on('speed', () => {
  const rates = [0.25, 0.5, 1, 1.5, 2];
  speed = rates[(rates.indexOf(speed) + 1) % rates.length];
  $('speed').textContent = speed + '×';
});
on('examples', () =>
  menuBelow(
    $('examples'),
    examples.map((name, i) => [
      name,
      ['drop', 'wave', 'scan', 'noise', 'palette', 'spark'][i],
      () => loadGraph(example(i)),
      name === graph.name ? '✓' : '',
    ]),
  ),
);
on('project', () =>
  menuBelow($('project'), [
    ['New graph', 'file', () => loadGraph(blank())],
    ['Rename graph', 'edit', () => rename()],
    ['Open graph…', 'folder', () => $('file').click(), '⌘ O'],
    ['Save as JSON', 'save', saveGraph, '⌘ S'],
    ['Import share code', 'link', share],
  ]),
);
async function clipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    notice('Copied to clipboard');
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ($('dialog').open ? $('dialog') : document.body).append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    notice(ok ? 'Copied to clipboard' : 'Select the text and copy manually.', !ok);
    return ok;
  }
}
on('copyCode', () => clipboard(code.src));
function saveGraph() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' }));
  a.download = graph.name + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function openGraph(file) {
  try {
    if (file) loadGraph(checkGraph(JSON.parse(await file.text())));
  } catch (e) {
    notice('Cannot open file · ' + e.message, true);
  }
}
on('save', saveGraph);
on('openFile', () => $('file').click());
$('file').onchange = async (e) => {
  await openGraph(e.target.files[0]);
  e.target.value = '';
};
async function zip(data, encode) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(encode ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function pack(g) {
  const simple = [
    g.name,
    g.mesh,
    g.next,
    g.groups,
    g.comments,
    g.nodes.map((o) => [
      o.id,
      o.t,
      o.x,
      o.y,
      o.group,
      Object.keys(catalog[o.t].inputs).map((p) => o.v[p]),
      o.opts,
      o.title,
      o.fold,
    ]),
    g.links.map((l) => [l.a, l.b, l.p]),
  ];
  const raw = new TextEncoder().encode(JSON.stringify(simple)),
    compressed = typeof CompressionStream === 'function';
  const bytes = compressed ? await zip(raw, true) : raw;
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return (
    (compressed ? 'P1.' : 'P0.') + btoa(str).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  );
}
async function unpack(str) {
  if (!/^P[01]\./.test(str)) throw Error('Expected a Prism share code');
  const buf = Uint8Array.from(atob(str.slice(3).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
  const [name, mesh, next, groups, comments, nodes, links] = JSON.parse(
    new TextDecoder().decode(str[1] === '1' ? await zip(buf, false) : buf),
  );
  const g = { name, mesh, next, groups, comments, nodes: [], links: [] };
  for (const [id, t, x, y, group, v, opts, title, fold] of nodes) {
    const n = makeNode(id, t, x, y, {}, opts, group);
    Object.keys(n.v).forEach((p, i) => (n.v[p] = v[i]));
    if (title) n.title = title;
    if (fold) n.fold = true;
    g.nodes.push(n);
  }
  for (const l of links) wire(g, ...l);
  return checkGraph(g);
}
async function share() {
  const s = await pack(graph);
  dialog(
    'Share graph',
    '<p class="dim">Copy this code or paste another Prism code to open it.</p><textarea id="shared" spellcheck="false">' +
      s +
      '</textarea><div id="shareError" class="fail"></div><div class="actions"><button type="button" id="importCode" class="secondary">Open code</button><button type="button" id="copyShare" class="primary">Copy code</button></div>',
  );
  $('shared').select();
  on('copyShare', async () => {
    if (await clipboard($('shared').value)) $('dialog').close();
  });
  on('importCode', async () => {
    try {
      const g = await unpack($('shared').value.trim());
      loadGraph(g);
      $('dialog').close();
    } catch {
      $('shareError').textContent = 'Invalid share code';
    }
  });
}
on('share', share);
on('help', () =>
  dialog(
    'Keyboard shortcuts',
    '<table>' +
      [
        ['Search / add node', 'Tab'],
        ['Focus library', '/'],
        ['Select next / previous node', '→ / ←'],
        ['Connect nodes', 'K'],
        ['Select / pan tool', 'V / H'],
        ['Pan canvas', 'Space + drag'],
        ['Play / pause', 'Space'],
        ['Frame graph / auto layout', 'F / L'],
        ['Comment / rename', 'C / F2'],
        ['Group / ungroup', '⌘ G / ⇧ ⌘ G'],
        ['Open / leave subgraph', 'Enter / Esc'],
        ['Copy / paste / duplicate', '⌘ C / V / D'],
        ['Select all / delete', '⌘ A / ⌫'],
        ['Disconnect', 'Alt + click port'],
        ['Undo / redo', '⌘ Z / ⇧ ⌘ Z'],
        ['Open / save', '⌘ O / S'],
      ]
        .map(([k, v]) => '<tr><td>' + k + '</td><td><kbd>' + v + '</kbd></td></tr>')
        .join('') +
      '</table><p class="dim">Use Ctrl instead of ⌘ on Windows or Linux.</p>',
  ),
);
document.addEventListener('keydown', (e) => {
  if ($('dialog').open) return;
  const k = e.key.toLowerCase(),
    mod = e.metaKey || e.ctrlKey;
  if (k === 'escape') {
    if (!$('pop').hidden) {
      closePop();
      stage.focus();
    } else if (drag) endDrag(e, true);
    else if ($('preview').classList.contains('expanded')) $('expand').click();
    else if (scope) enter(item(scope).group);
    else select([]);
    return;
  }
  if (!$('pop').hidden || e.target.matches('input,textarea,select,[contenteditable]') || drag) return;
  const commands = mod
    ? {
        z: () => undo(e.shiftKey),
        y: () => undo(true),
        a: () => select(items.keys()),
        c: copyItems,
        v: paste,
        d: () => {
          copyItems();
          paste();
        },
        g: e.shiftKey ? ungroup : group,
        s: saveGraph,
        o: () => $('file').click(),
      }
    : {
        tab: addMenu,
        '/': () => $('libSearch').focus(),
        k: keyboardConnect,
        l: layout,
        f: frameGraph,
        v: () => panMode(false),
        h: () => panMode(true),
        c: comment,
        f2: () => {
          if (single()) rename(single());
        },
        enter: () => {
          if (isGroup(single())) enter(single().id);
          else tab(false);
        },
        delete: remove,
        backspace: remove,
        '=': () => zoomAt(zoom * 1.15),
        '-': () => zoomAt(zoom / 1.15),
        '?': () => $('help').click(),
      };
  if (k === ' ') {
    e.preventDefault();
    if (!e.repeat) {
      space = true;
      spaceMoved = false;
    }
    return;
  }
  if (k.startsWith('arrow')) {
    e.preventDefault();
    const ids = [...items.keys()];
    if (ids.length)
      focusNode(
        ids[
          (ids.indexOf(single()?.id) + (['arrowleft', 'arrowup'].includes(k) ? -1 : 1) + ids.length) %
            ids.length
        ],
      );
    return;
  }
  if (Object.hasOwn(commands, k)) {
    e.preventDefault();
    commands[k]();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === ' ' && space) {
    space = false;
    if (!spaceMoved) togglePlay();
  }
});
window.addEventListener('blur', () => {
  space = false;
  if (drag) endDrag(null, true);
});
window.addEventListener('resize', () => {
  frameGraph();
  dirty = true;
});
