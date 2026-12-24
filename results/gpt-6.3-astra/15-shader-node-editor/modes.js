'use strict';
function randomSource(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function randomGraph(rand, index) {
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const g = blank('Test ' + index);
  let prev = add(
    g,
    pick([
      'time',
      'float',
      'perlin',
      'noise',
      'uv',
      'vec2',
      'vec3',
      'normal',
      'color',
      'diffuse',
      'fresnel',
      'spec',
      'white',
      'vec4',
    ]),
    0,
    0,
  );
  const choices = Object.values(catalog).filter((d) => d.out && Object.keys(d.inputs).length > 0);
  const length = 3 + Math.floor(rand() * 8);
  for (let j = 0; j < length; j++) {
    const src = catalog[node(g, prev).t].out,
      compatible = ([k, v]) => accepts(src, v[0]);
    const d = pick(choices.filter((d) => Object.entries(d.inputs).some(compatible)));
    const a = add(g, d.key, (j + 1) * 215, 0),
      port = pick(Object.entries(d.inputs).filter(compatible))[0];
    connect(g, prev, a, port);
    for (const [p, v] of Object.entries(d.inputs)) {
      if (p === port || rand() < 0.55) continue;
      const valid = g.nodes.filter((n) => n.id !== a && accepts(catalog[n.t].out, v[0]));
      if (valid.length) connect(g, pick(valid).id, a, p);
    }
    prev = a;
  }
  const output = add(g, 'out', (length + 1) * 215, 0);
  connect(g, prev, output, 'Base Color');
  return g;
}
function randomEdit(g, r) {
  const idx = Math.floor(r() * g.nodes.length),
    n = g.nodes[idx];
  switch (Math.floor(r() * 6)) {
    case 0:
      add(
        g,
        ['float', 'mul', 'noise', 'tint', 'perlin'][Math.floor(r() * 5)],
        Math.round(r() * 820),
        Math.round(r() * 500),
      );
      break;
    case 1:
      if (g.nodes.length > 3 && n.t !== 'out') {
        g.nodes.splice(idx, 1);
        g.links = g.links.filter((l) => l.a !== n.id && l.b !== n.id);
        break;
      }
    case 2:
      n.x += 1 + Math.round(r() * 120);
      n.y -= Math.round(r() * 60);
      break;
    case 3:
      n.fold = !n.fold;
      break;
    case 4:
      if (g.links.length) {
        g.links.splice(Math.floor(r() * g.links.length), 1);
        break;
      }
    default: {
      const dst = g.nodes.find((x) => Object.keys(catalog[x.t].inputs).length),
        id = add(g, 'float', 0, 0, { Value: +r().toFixed(4) });
      if (dst) connect(g, id, dst.id, Object.keys(catalog[dst.t].inputs)[0]);
    }
  }
}
async function verify() {
  const checks = [
    { name: 'Example shaders', expected: 6 },
    { name: 'Random shaders', expected: 200 },
    { name: 'JSON round-trip', expected: 206 },
    { name: 'Undo all edits', expected: 200 },
  ].map((c) => ({ ...c, measured: 0, pass: false }));
  const failures = [];
  window.__verify = { done: false, checks };
  dialog(
    'Verification',
    '<table><thead><tr><th>Check</th><th>Measured</th><th>Expected</th><th>Result</th></tr></thead><tbody id="results"></tbody></table><p id="report" class="dim"></p>',
  );
  function report(done) {
    if (!$('results')) return;
    $('results').innerHTML = checks
      .map(
        (c) =>
          '<tr><td>' +
          c.name +
          '</td><td>' +
          c.measured +
          '</td><td>' +
          c.expected +
          '</td><td class="' +
          (c.pass ? 'pass' : done ? 'fail' : '') +
          '">' +
          (c.pass ? 'PASS' : done ? 'FAIL' : '…') +
          '</td></tr>',
      )
      .join('');
    $('report').textContent = done
      ? failures[0] || 'All checks passed · WebGL 2'
      : 'Compiling GLSL ES 3.00…';
  }
  report(false);
  const rand = randomSource(88368);
  for (let i = 0; i < 206; i++) {
    try {
      const g = i < 6 ? example(i) : randomGraph(rand, i);
      const src = build(g).src;
      if (build(checkGraph(JSON.parse(JSON.stringify(g)))).src === src) checks[2].measured++;
      const p = render.link(src);
      render.release(p);
      checks[i < 6 ? 0 : 1].measured++;
    } catch (err) {
      failures.push('Graph ' + i + ' · ' + err.message);
      console.error(failures.at(-1));
    }
    if (i % 10 === 0) {
      report(false);
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  }
  const saved = [graph, past, future];
  graph = example(3);
  past = [];
  future = [];
  const initial = JSON.stringify(graph);
  try {
    for (let i = 0; i < 200; i++) {
      const before = JSON.stringify(graph);
      randomEdit(graph, rand);
      record(before);
    }
    const count = past.length;
    // Use the same history stacks and restoration path, deferring the DOM refresh.
    for (let i = 0; i < count; i++) restoreHistory(false);
    if (JSON.stringify(graph) === initial) checks[3].measured = count;
  } catch (e) {
    failures.push(e.message);
  }
  [graph, past, future] = saved;
  updateButtons();
  checks.forEach((c) => (c.pass = c.measured === c.expected));
  report(true);
  window.__verify = { done: true, checks };
}
async function demo() {
  const target = example(3),
    events = [];
  const banner = $('demo');
  banner.hidden = false;
  for (const n of target.nodes) {
    events.push(() => {
      graph.nodes.push(copy(n));
      graph.next = n.id + 1;
      selected = new Set([n.id]);
    });
    for (const l of target.links.filter((l) => l.b === n.id))
      events.push(() => connect(graph, l.a, l.b, l.p));
  }
  let skip = false;
  const controller = new AbortController();
  const interrupt = () => {
    skip = true;
    controller.abort();
    banner.hidden = true;
    loadGraph(target, false);
  };
  // Hand control to the artist before the first manual edit.
  for (const type of ['pointerdown', 'keydown'])
    document.addEventListener(type, interrupt, { capture: true, signal: controller.signal });
  banner.textContent = 'Dissolve · Skip';
  await new Promise((r) => setTimeout(r, 800));
  for (let i = 0; i < events.length; i++) {
    if (skip) return;
    events[i]();
    refresh();
    banner.textContent = 'Dissolve · ' + (i + 1) + ' / ' + events.length + ' · Skip';
    await new Promise((r) => setTimeout(r, 540));
  }
  if (!skip) interrupt();
}
function init() {
  try {
    render = createRenderer(canvas);
    mini = createRenderer(atlas);
  } catch (err) {
    notice(err.message, true);
  }
  if (!mode)
    try {
      const saved = localStorage.getItem('prism.graph');
      if (saved) graph = checkGraph(JSON.parse(saved));
    } catch {}
  if (mode === 'stress') {
    graph = stressGraph();
    $('perf').hidden = false;
  }
  if (mode === 'demo') {
    graph = example(3);
    drawGraph();
    frameGraph();
    graph = blank('Dissolve');
    selected.clear();
    refresh();
  } else loadGraph(graph, false);
  library();
  compileGraph();
  requestAnimationFrame(tick);
  if (mode === 'verify') verify();
  if (mode === 'demo') demo();
}
init();
