// A node has one typed output. Link endpoints refer to stable ids and named inputs.
'use strict';
const types = ['', 'float', 'vec2', 'vec3', 'vec4'],
  tint = ['', '#63dfc1', '#7caeff', '#ffb479', '#e58ce9'];
const categories = {
  Input: ['inputs', '#82b4ff'],
  Math: ['math', '#62d9bd'],
  Vector: ['vector', '#7ed6e6'],
  Noise: ['noise', '#b49aff'],
  UV: ['uv', '#73abff'],
  Color: ['palette', '#ff9d81'],
  Lighting: ['sun', '#ffd074'],
  Utility: ['box', '#beabea'],
  Output: ['layers', '#eb96c6'],
};
const catalog = {},
  F = (value = 0, min = 0, max = 1, step = 0.01) => [1, value, min, max, step],
  V = (...v) => [v.length, v],
  P = [2, [0, 0], 'uv'],
  N = [3, [0, 0, 1], 'normal'],
  T = [1, 0, 0, 20, 0.01, 'uTime'];
function def(key, name, cat, icon, out, inputs, fn, params = {}, label = 'Out') {
  catalog[key] = { key, name, cat, icon, out, inputs, fn, params, label };
}
def('uv', 'UV', 'Input', 'uv', 2, {}, () => 'vUV', {}, 'UV');
def('time', 'Time', 'Input', 'clock', 1, {}, () => 'uTime', {}, 'Time');
def('float', 'Float', 'Input', 'hash', 1, { Value: F(0.5, -5, 5) }, (a) => a.Value);
def(
  'color',
  'Color',
  'Input',
  'drop',
  3,
  {},
  (_, n) => colorExpr(n.opts.color),
  { color: '#956aff' },
  'RGB',
);
for (let d = 2; d <= 4; d++)
  def('vec' + d, 'Vector ' + d, 'Input', 'vector', d, { Value: V(...Array(d).fill(0.5)) }, (a) => a.Value);
def('position', 'Position', 'Input', 'box', 3, {}, () => 'vPosition');
def('normal', 'Normal', 'Input', 'sphere', 3, {}, () => 'normal');
def('view', 'View Direction', 'Input', 'eye', 3, {}, () => 'viewDir');
for (const [key, title, op, icon, init] of [
  ['add', 'Add', 'A + B', 'plus', 0],
  ['sub', 'Subtract', 'A - B', 'minus', 0.25],
  ['mul', 'Multiply', 'A * B', 'cross', 0.5],
  ['div', 'Divide', 'A / safeDiv(B)', 'divide', 2],
  ['pow', 'Power', 'pow(max(abs(A), 0.00001), B)', 'power', 2],
  ['min', 'Minimum', 'min(A, B)', 'down', 0.3],
  ['max', 'Maximum', 'max(A, B)', 'up', 0.7],
  ['mod', 'Modulo', 'mod(A, safeDiv(B))', 'percent', 1],
  ['step', 'Step', 'step(B, A)', 'step', 0.5],
])
  def(key, title, 'Math', icon, 1, { A: F(0.5, -5, 5), B: F(init, -5, 5) }, (a) =>
    op.replace(/\b[AB]\b/g, (k) => a[k]),
  );
for (const [k, name, expr] of [
  ['sin', 'Sine', 'sin(x)'],
  ['cos', 'Cosine', 'cos(x)'],
  ['abs', 'Absolute', 'abs(x)'],
  ['one', 'One Minus', '1.0 - x'],
  ['sqrt', 'Square Root', 'sqrt(abs(x))'],
  ['floor', 'Floor', 'floor(x)'],
  ['ceil', 'Ceil', 'ceil(x)'],
  ['fract', 'Fraction', 'fract(x)'],
  ['sat', 'Saturate', 'clamp(x, 0.0, 1.0)'],
  ['exp', 'Exponential', 'exp(x)'],
  ['neg', 'Negate', '-x'],
])
  def(k, name, 'Math', 'wave', 1, { In: F(0.5, -5, 5) }, (a) => expr.replace(/\bx\b/g, a.In));
def(
  'mix',
  'Lerp',
  'Math',
  'mix',
  1,
  { A: F(), B: F(1), T: F(0.5) },
  (a) => 'mix(' + a.A + ', ' + a.B + ', ' + a.T + ')',
);
def(
  'smooth',
  'Smoothstep',
  'Math',
  'curve',
  1,
  { In: F(0.5), Low: F(0.2), High: F(0.8) },
  (a) => 'smoothstep(' + a.Low + ', ' + a.High + ', ' + a.In + ')',
);
def(
  'clamp',
  'Clamp',
  'Math',
  'brackets',
  1,
  { In: F(0.5), Min: F(), Max: F(1) },
  (a) => 'clamp(' + a.In + ', ' + a.Min + ', ' + a.Max + ')',
);
def(
  'combine',
  'Combine',
  'Vector',
  'vector',
  3,
  { X: F(), Y: F(0.5), Z: F(1) },
  (a) => 'vec3(' + a.X + ', ' + a.Y + ', ' + a.Z + ')',
);
for (const c of 'xyzw')
  def(
    c,
    'Split ' + c.toUpperCase(),
    'Vector',
    'split',
    1,
    { In: V(0.2, 0.5, 0.8, 1) },
    (a) => '(' + a.In + ').' + c,
  );
def('norm', 'Normalize', 'Vector', 'vector', 3, { In: N }, (a) => 'normalize(' + a.In + ')');
def('length', 'Length', 'Vector', 'ruler', 1, { In: N }, (a) => 'length(' + a.In + ')');
for (const [k, name, expr, d] of [
  ['dot', 'Dot Product', 'dot(A, B)', 1],
  ['cross', 'Cross Product', 'cross(A, B)', 3],
  ['distance', 'Distance', 'distance(A, B)', 1],
  ['reflect', 'Reflect', 'reflect(A, B)', 3],
  ['vadd', 'Add Vectors', 'A + B', 3],
  ['vmul', 'Multiply Vectors', 'A * B', 3],
])
  def(k, name, 'Vector', 'vector', d, { A: N, B: V(1, 0, 0) }, (a) =>
    expr.replace(/\b[AB]\b/g, (k) => a[k]),
  );
def(
  'noise',
  'Fractal Noise',
  'Noise',
  'noise',
  1,
  { UV: P, Scale: F(2.6, 0.1, 12), Detail: F(5, 1, 7, 1), Time: T },
  (a, n) =>
    'fractalNoise(surfacePoint(' +
    a.UV +
    ') * ' +
    a.Scale +
    ', ' +
    a.Detail +
    ', ' +
    a.Time +
    ', ' +
    ['Smooth', 'Ridged', 'Turbulent'].indexOf(n.opts.mode) +
    ')',
  { mode: 'Smooth' },
);
def(
  'perlin',
  'Gradient Noise',
  'Noise',
  'wave',
  1,
  { UV: P, Scale: F(5, 0.1, 30) },
  (a) => '0.5 + 0.5 * snoise(surfacePoint(' + a.UV + ') * ' + a.Scale + ')',
);
def(
  'voronoi',
  'Voronoi',
  'Noise',
  'cells',
  1,
  { UV: P, Scale: F(6, 0.1, 30) },
  (a) => 'voronoi(' + a.UV + ' * ' + a.Scale + ')',
);
def(
  'white',
  'White Noise',
  'Noise',
  'noise',
  1,
  { UV: P, Scale: F(100, 1, 500) },
  (a) => 'hash21(floor(' + a.UV + ' * ' + a.Scale + '))',
);
def(
  'checker',
  'Checkerboard',
  'UV',
  'grid',
  1,
  { UV: P, Scale: F(8, 1, 20) },
  (a) => 'mod(dot(floor(' + a.UV + ' * ' + a.Scale + '), vec2(1.0)), 2.0)',
);
def(
  'tile',
  'Tile & Offset',
  'UV',
  'grid',
  2,
  { UV: P, Tile: V(2, 2), Offset: V(0, 0) },
  (a) => a.UV + ' * ' + a.Tile + ' + ' + a.Offset,
);
def(
  'pan',
  'Panner',
  'UV',
  'hand',
  2,
  { UV: P, Speed: V(0.12, 0.05), Time: T },
  (a) => a.UV + ' + ' + a.Speed + ' * ' + a.Time,
);
def(
  'rotate',
  'Rotate',
  'UV',
  'rotate',
  2,
  { UV: P, Angle: F(0.5, -6.28, 6.28) },
  (a) => 'rotateUV(' + a.UV + ', ' + a.Angle + ')',
);
def('polar', 'Polar Coordinates', 'UV', 'circle', 2, { UV: P }, (a) => 'polarUV(' + a.UV + ')');
def(
  'wave',
  'Waves',
  'UV',
  'wave',
  1,
  { UV: P, Scale: F(8, 0, 60), Time: T },
  (a) => 'waves(' + a.UV + ', ' + a.Scale + ', ' + a.Time + ')',
);
def(
  'scan',
  'Scanlines',
  'UV',
  'lines',
  1,
  { UV: P, Count: F(84, 1, 200), Time: T },
  (a) => 'scanLines(' + a.UV + ', ' + a.Count + ', ' + a.Time + ')',
);
def(
  'ramp',
  'Color Ramp',
  'Color',
  'ramp',
  3,
  { In: F(0.5) },
  (a, n) => 'ramp' + n.id + '(' + a.In + ')',
  {
    interpolation: 'Smooth',
    stops: [
      [0, '#1b153e'],
      [0.5, '#9e65ff'],
      [1, '#ffbbce'],
    ],
  },
  'RGB',
);
def(
  'blend',
  'Mix Color',
  'Color',
  'mix',
  3,
  { A: V(0.3, 0.1, 0.9), B: V(1, 0.6, 0.1), Factor: F(0.5) },
  (a) => 'mix(' + a.A + ', ' + a.B + ', ' + a.Factor + ')',
);
def(
  'tint',
  'Tint',
  'Color',
  'drop',
  3,
  { Color: V(0.6, 0.35, 1), Gain: F(1, 0, 4) },
  (a) => a.Color + ' * ' + a.Gain,
);
def(
  'gray',
  'Luminance',
  'Color',
  'circle',
  1,
  { Color: V(0.1, 0.4, 0.7) },
  (a) => 'dot(' + a.Color + ', vec3(0.2126, 0.7152, 0.0722))',
);
def(
  'invert',
  'Invert',
  'Color',
  'circle',
  3,
  { Color: V(0.25, 0.6, 0.1) },
  (a) => 'vec3(1.0) - ' + a.Color,
);
def(
  'contrast',
  'Contrast',
  'Color',
  'mix',
  3,
  { Color: V(0.4, 0.6, 0.8), Amount: F(1, 0, 3) },
  (a) => '(' + a.Color + ' - 0.5) * ' + a.Amount + ' + 0.5',
);
def(
  'fresnel',
  'Fresnel',
  'Lighting',
  'sun',
  1,
  { Power: F(2.5, 0.1, 8) },
  (a) => 'pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), ' + a.Power + ')',
);
def(
  'diffuse',
  'Diffuse',
  'Lighting',
  'sun',
  1,
  { Normal: N },
  (a) => 'max(0.0, dot(' + a.Normal + ', lightDir))',
);
def(
  'spec',
  'Specular',
  'Lighting',
  'spark',
  1,
  { Normal: N, Gloss: F(32, 1, 200) },
  (a) => 'pow(max(0.0, dot(normalize(viewDir + lightDir), ' + a.Normal + ')), ' + a.Gloss + ')',
);
def(
  'aurora',
  'Light Curtains',
  'Lighting',
  'wave',
  1,
  { UV: P, Time: T, Scale: F(3, 0.1, 8) },
  (a) => 'curtains(' + a.UV + ', ' + a.Time + ', ' + a.Scale + ')',
);
def(
  'stars',
  'Star Field',
  'Lighting',
  'spark',
  1,
  { UV: P, Density: F(100, 5, 300) },
  (a) => 'starField(' + a.UV + ', ' + a.Density + ')',
);
def(
  'expr',
  'Expression',
  'Utility',
  'code',
  1,
  { In: F(0.5) },
  (a, n) => '(' + n.opts.formula.replace(/\bx\b/g, '(' + a.In + ')') + ')',
  { formula: 'sin(x)' },
);
def(
  'out',
  'Surface Output',
  'Output',
  'layers',
  0,
  { 'Base Color': V(0.68, 0.64, 0.88), Emission: F(0, 0, 3), Roughness: F(0.42), Alpha: F(1) },
  () => '',
  { shading: 'Lit' },
);
const copy = (o) => JSON.parse(JSON.stringify(o));
function makeNode(id, t, x, y, v = {}, opts = {}, group = 0) {
  const def = catalog[t],
    values = {};
  for (const [p, val] of Object.entries(def.inputs)) values[p] = copy(val[1]);
  return { id, t, x, y, v: Object.assign(values, v), opts: { ...copy(def.params), ...opts }, group };
}
function blank(name = 'Untitled') {
  return { name, nodes: [], links: [], groups: [], comments: [], next: 1, mesh: 0 };
}
function add(g, ...args) {
  const n = makeNode(g.next++, ...args);
  g.nodes.push(n);
  return n.id;
}
function wire(g, a, b, p) {
  g.links.push({ a, b, p });
}
const node = (g, id) => g.nodes.find((n) => n.id === id),
  incoming = (g, id, p) => g.links.find((l) => l.b === id && l.p === p);
function accepts(from, to) {
  return !!(from && to && (from === 1 || to > 1));
}
function connectionError(g, a, b, p) {
  const src = node(g, a),
    dst = node(g, b);
  if (!src || !dst) return 'Missing node';
  const d = catalog[src.t].out,
    goal = catalog[dst.t].inputs[p]?.[0];
  if (!goal) return 'Unknown input';
  if (a === b) return 'A node cannot connect to itself';
  if (!d) return 'Surface Output has no output port';
  if (!accepts(d, goal)) return types[d] + ' → ' + types[goal] + ' needs a Split or Length node';
  const seen = new Set([b]);
  for (const id of seen) {
    if (id === a) return 'This link would create a cycle';
    for (const l of g.links) if (l.a === id) seen.add(l.b);
  }
  return '';
}
function connect(g, a, b, p) {
  const error = connectionError(g, a, b, p);
  if (error) throw Error(error);
  g.links = g.links.filter((l) => l.b !== b || l.p !== p);
  wire(g, a, b, p);
}
function validFormula(s) {
  return typeof s === 'string' && /^[A-Za-z0-9_ +*/.,()?:<>!=%-]{1,512}$/.test(s) && !/\/[*\/]/.test(s);
}
function checkGraph(g) {
  if (
    !g ||
    !Array.isArray(g.nodes) ||
    !Array.isArray(g.links) ||
    !Array.isArray(g.groups) ||
    !Array.isArray(g.comments) ||
    typeof g.name !== 'string'
  )
    throw Error('Invalid graph file');
  const ids = new Set(),
    groups = new Map(g.groups.map((o) => [o.id, o]));
  for (const o of [...g.nodes, ...g.groups, ...g.comments]) {
    if (
      !Number.isSafeInteger(o.id) ||
      o.id <= 0 ||
      o.id >= g.next ||
      ids.has(o.id) ||
      !Number.isFinite(o.x) ||
      !Number.isFinite(o.y)
    )
      throw Error('Invalid graph item');
    if (!Number.isSafeInteger(o.group) || (o.title !== undefined && typeof o.title !== 'string'))
      throw Error('Invalid item properties');
    ids.add(o.id);
    const seen = new Set();
    for (let k = o.group; k; k = groups.get(k).group) {
      if (seen.has(k) || !groups.has(k)) throw Error('Invalid subgraph');
      seen.add(k);
    }
  }
  if (
    !Number.isSafeInteger(g.next) ||
    ![0, 1, 2, 3].includes(g.mesh) ||
    g.nodes.filter((n) => n.t === 'out').length > 1
  )
    throw Error('Invalid graph settings');
  for (const c of g.comments)
    if (
      !Number.isFinite(c.w) ||
      !Number.isFinite(c.h) ||
      c.w <= 0 ||
      c.h <= 0 ||
      typeof c.title !== 'string' ||
      c.t
    )
      throw Error('Invalid comment');
  for (const c of g.groups)
    if (c.w !== undefined || c.t || typeof c.title !== 'string') throw Error('Invalid subgraph');
  for (const n of g.nodes) {
    if (n.w !== undefined || !Object.hasOwn(catalog, n.t) || !n.opts || !n.v) throw Error('Unknown node');
    for (const [p, [d]] of Object.entries(catalog[n.t].inputs)) {
      if (
        d === 1
          ? !Number.isFinite(n.v[p])
          : !Array.isArray(n.v[p]) || n.v[p].length !== d || !n.v[p].every(Number.isFinite)
      )
        throw Error('Invalid input');
    }
    for (const k in catalog[n.t].params)
      if (typeof n.opts[k] !== typeof catalog[n.t].params[k]) throw Error('Invalid settings');
    if (n.t === 'expr' && !validFormula(n.opts.formula)) throw Error('Invalid expression');
    if (n.t === 'color' && !/^#[0-9a-f]{6}$/i.test(n.opts.color)) throw Error('Invalid color');
    if (n.t === 'noise' && !['Smooth', 'Ridged', 'Turbulent'].includes(n.opts.mode))
      throw Error('Invalid noise mode');
    if (n.t === 'out' && !['Lit', 'Unlit'].includes(n.opts.shading)) throw Error('Invalid shading');
    if (
      n.t === 'ramp' &&
      (!['Linear', 'Smooth', 'Constant'].includes(n.opts.interpolation) ||
        !Array.isArray(n.opts.stops) ||
        n.opts.stops.length < 2 ||
        !n.opts.stops.every(
          ([f, c], i, arr) =>
            Number.isFinite(f) &&
            f >= 0 &&
            f <= 1 &&
            (!i || f >= arr[i - 1][0]) &&
            /^#[0-9a-f]{6}$/i.test(c),
        ))
    )
      throw Error('Invalid color stops');
  }
  for (const l of g.links) {
    const err = connectionError(g, l.a, l.b, l.p);
    if (err || incoming(g, l.b, l.p) !== l) throw Error(err || 'Duplicate input');
  }
  return g;
}
const examples = ['Molten Lava', 'Ocean Water', 'Hologram', 'Dissolve', 'Toon', 'Aurora'];
function example(i) {
  const g = blank(examples[i]),
    put = (...a) => add(g, ...a),
    link = (...a) => wire(g, ...a);
  const ramp = (x, y, stops, interpolation = 'Smooth') => put('ramp', x, y, {}, { stops, interpolation });
  if (i === 0) {
    const uv = put('uv', 0, 10),
      time = put('time', 0, 310);
    const noise = put('noise', 240, 0, { Scale: 2.2, Detail: 5 }, { mode: 'Ridged' }),
      f = put('fresnel', 240, 360, { Power: 3 });
    const rgb = ramp(485, 72, [
      [0, '#100f18'],
      [0.4, '#32262d'],
      [0.57, '#c3290b'],
      [0.76, '#ff570e'],
      [1, '#ffdf69'],
    ]);
    const mul = put('mul', 485, 371, { B: 0.65 }),
      out = put('out', 730, 176, { Roughness: 0.56 });
    link(uv, noise, 'UV');
    link(time, noise, 'Time');
    link(noise, rgb, 'In');
    link(rgb, out, 'Base Color');
    link(f, mul, 'A');
    link(mul, out, 'Emission');
  } else if (i === 1) {
    const uv = put('uv', 0, 0),
      t = put('time', 0, 280),
      w = put('wave', 240, 45, { Scale: 2.75 }),
      c = ramp(480, 16, [
        [0, '#031933'],
        [0.36, '#034b80'],
        [0.68, '#08bacc'],
        [0.87, '#76f6f6'],
        [1, '#edfffd'],
      ]);
    const rim = put('fresnel', 240, 365),
      shine = put('mul', 480, 350, { B: 1.4 }),
      o = put('out', 720, 120, { Roughness: 0.16 });
    link(uv, w, 'UV');
    link(t, w, 'Time');
    link(w, c, 'In');
    link(c, o, 'Base Color');
    link(rim, shine, 'A');
    link(shine, o, 'Emission');
  } else if (i === 2) {
    g.mesh = 2;
    const t = put('time', 0, 10),
      s = put('scan', 225, 0),
      f = put('fresnel', 225, 314, { Power: 1.6 }),
      m = put('add', 450, 75),
      r = ramp(675, 10, [
        [0, '#030d38'],
        [0.28, '#084bbb'],
        [0.65, '#16e6ff'],
        [1, '#edffff'],
      ]),
      o = put('out', 900, 125, { Emission: 0.28 }, { shading: 'Unlit' }),
      a = put('add', 675, 325, { B: 0.36 });
    link(t, s, 'Time');
    link(s, m, 'A');
    link(f, m, 'B');
    link(m, r, 'In');
    link(r, o, 'Base Color');
    link(m, a, 'A');
    link(a, o, 'Alpha');
  } else if (i === 3) {
    const uv = put('uv', 0, 0),
      t = put('time', 0, 310),
      n = put('noise', 225, 0, { Scale: 2.3 }),
      s = put('expr', 225, 360, {}, { formula: '0.41 + 0.17 * sin(x * 0.8)' }),
      v = put('sub', 450, 165),
      c = ramp(675, 0, [
        [0, '#fff4bc'],
        [0.025, '#ff951f'],
        [0.055, '#e52c71'],
        [0.1, '#562ea4'],
        [0.32, '#9982ff'],
      ]),
      m = put('step', 675, 320, { B: 0 }),
      o = put('out', 900, 110);
    link(uv, n, 'UV');
    link(t, n, 'Time');
    link(t, s, 'In');
    link(n, v, 'A');
    link(s, v, 'B');
    link(v, c, 'In');
    link(v, m, 'A');
    link(c, o, 'Base Color');
    link(m, o, 'Alpha');
  } else if (i === 4) {
    g.mesh = 3;
    const d = put('diffuse', 0, 0),
      s = put('spec', 0, 290, { Gloss: 22 }),
      a = put('add', 240, 80),
      r = ramp(
        480,
        0,
        [
          [0, '#35235a'],
          [0.15, '#86418a'],
          [0.42, '#e65a79'],
          [0.74, '#ffad72'],
          [1, '#fff2bf'],
        ],
        'Constant',
      );
    const f = put('fresnel', 240, 350),
      e = put('mul', 480, 353, { B: 0.34 }),
      o = put('out', 720, 130, {}, { shading: 'Unlit' });
    link(d, a, 'A');
    link(s, a, 'B');
    link(a, r, 'In');
    link(r, o, 'Base Color');
    link(f, e, 'A');
    link(e, o, 'Emission');
  } else {
    g.mesh = 1;
    const t = put('time', 0, 0),
      uv = put('uv', 0, 270),
      c = put('aurora', 240, 0),
      s = put('stars', 240, 342),
      r = ramp(480, 0, [
        [0, '#070921'],
        [0.12, '#1e2260'],
        [0.34, '#613acd'],
        [0.57, '#1ca7bd'],
        [0.79, '#26f8a3'],
        [1, '#c4ffe8'],
      ]);
    const mix = put('blend', 720, 170, { B: [0.9, 0.96, 1] }),
      o = put('out', 960, 135, {}, { shading: 'Unlit' });
    link(t, c, 'Time');
    link(uv, c, 'UV');
    link(uv, s, 'UV');
    link(c, r, 'In');
    link(r, mix, 'A');
    link(s, mix, 'Factor');
    link(mix, o, 'Base Color');
  }
  return g;
}
function stressGraph() {
  const g = example(0);
  for (let i = 0; i < 493; i++) {
    const col = i % 29,
      k = col % 17,
      t = [
        'uv',
        'perlin',
        'sin',
        'abs',
        'add',
        'one',
        'mul',
        'smooth',
        'sat',
        'pow',
        'mix',
        'cos',
        'fract',
        'min',
        'max',
        'sat',
        'ramp',
      ][k];
    const id = add(g, t, (col - 12) * 250, 710 + Math.floor(i / 29) * 305);
    if (k) wire(g, id - 1, id, Object.keys(catalog[t].inputs)[0]);
  }
  return g;
}
