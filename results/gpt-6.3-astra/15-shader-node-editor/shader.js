'use strict';
const vertexSource = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 texCoord;
uniform vec2 uRotation;
uniform vec2 uFit;
out vec3 vNormal, vPosition;
out vec2 vUV;
void main() {
  vec2 c = cos(uRotation), s = sin(uRotation);
  mat3 rot = mat3(1,0,0, 0,c.y,s.y, 0,-s.y,c.y)
           * mat3(c.x,0,-s.x, 0,1,0, s.x,0,c.x);
  vec3 pos = rot * position;
  vPosition = position;
  vNormal = rot * aNormal;
  vUV = texCoord;
  gl_Position = vec4(pos.xy * uFit, -pos.z * 0.3, 1.0);
}`;
const header = `#version 300 es
precision highp float;
in vec2 vUV;
in vec3 vPosition, vNormal;
uniform float uTime;
uniform bool uFlat;
out vec4 fragColor;`;
const helpers = {
  safeDiv: `float safeDiv(float x) { return abs(x) < 0.00001 ? 0.00001 : x; }`,
  hash21: `float hash21(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
  surfacePoint: `vec3 surfacePoint(vec2 uv) {
  if (uFlat) return vec3(uv * 1.85, 0.33);
  vec2 a = uv * vec2(6.283185, 3.141593);
  return vec3(cos(a.x) * sin(a.y), cos(a.y), sin(a.x) * sin(a.y));
}`,
  snoise: `vec3 gradient(vec3 p) {
  vec3 q = fract(p * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx) * 2.0 - 1.0;
}

float snoise(vec3 p) {
  vec3 cell = floor(p + dot(p, vec3(1.0/3.0)));
  vec3 a = p - cell + dot(cell, vec3(1.0/6.0));
  vec3 e = step(a.yzx, a);
  vec3 i = min(e, 1.0 - e.zxy);
  vec3 j = max(e, 1.0 - e.zxy);
  vec3 b = a - i + 1.0/6.0, c = a - j + 1.0/3.0, d = a - 0.5;
  vec4 w = max(0.6 - vec4(dot(a,a),dot(b,b),dot(c,c),dot(d,d)), 0.0);
  vec4 v = vec4(dot(gradient(cell), a), dot(gradient(cell+i), b),
                dot(gradient(cell+j), c), dot(gradient(cell+1.0), d));
  return 34.0 * dot(w*w*w*w, v);
}`,
  fbm: `float fbm(vec3 p, float detail) {
  float result = 0.0, weight = 0.58;
  for (int i = 0; i < 7; ++i) {
    if (float(i) >= detail) break;
    result += snoise(p) * weight;
    p = p.yzx * 2.07 + vec3(3.5, 1.7, 4.2);
    weight *= 0.52;
  }
  return result;
}`,
  fractalNoise: `float fractalNoise(vec3 p, float detail, float t, int mode) {
  p += 0.14 * vec3(sin(t * 0.41), t * 0.32, cos(t * 0.4));
  if (mode == 1) {
    float drift = fbm(p * 0.74 + t * 0.034, 4.0);
    float n = fbm(p * 0.92 + drift * 0.67, detail);
    float fissure = abs(n + 0.10 * drift);
    float rock = fbm(p * 3.5, 4.0);
    return clamp(0.20 + rock * 0.28 + drift * 0.26 +
      0.78 * exp(-fissure * (9.5 + drift * 8.0)), 0.0, 1.0);
  }
  float n = fbm(p, detail);
  return mode == 2 ? abs(n) * 1.8 : n * 0.63 + 0.5;
}`,
  voronoi: `float voronoi(vec2 p) {
  vec2 cell = floor(p);
  float nearest = 2.0;
  for (int x=-1; x<=1; x++) for (int y=-1; y<=1; y++) {
    vec2 k = vec2(x,y), a = cell + k;
    vec2 d = k + vec2(hash21(a),hash21(a + 42.0)) - fract(p);
    nearest = min(nearest, dot(d,d));
  }
  return sqrt(nearest);
}`,
  rotateUV: `vec2 rotateUV(vec2 p, float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a)) * (p-0.5) + 0.5;
}`,
  polarUV: `vec2 polarUV(vec2 p) {
  p -= 0.5;
  return vec2(length(p) * 2.0, atan(p.y,p.x) / 6.283185 + 0.5);
}`,
  waves: `float waves(vec2 uv, float scale, float time) {
  vec3 p = surfacePoint(uv) * scale;
  p.y *= 1.6;
  float t = time * 0.25;
  float a = fbm(p + vec3(t,0,t), 5.0);
  float b = fbm(p * 0.78 - t + a * 0.7, 5.0);
  return 0.35 + 0.55 * exp(-abs(a+b) * 5.0) + b * 0.42 + a * 0.18;
}`,
  scanLines: `float scanLines(vec2 uv, float count, float t) {
  float scan = fract(uv.y * count + t * 1.3);
  float pulse = exp(-abs(uv.y - fract(t * 0.28)) * 48.0);
  float data = hash21(floor(uv * vec2(12.0,36.0) + t * 2.0));
  return 0.06 + 0.31 * smoothstep(0.26,0.75,scan) + pulse * 0.5 + step(0.94,data) * 0.25;
}`,
  curtains: `float curtains(vec2 uv, float t, float scale) {
  vec2 p = vec2(uv.x + uv.y * 0.18, uv.y);
  float sum = 0.0;
  for (int i=0; i<3; i++) {
    float k = float(i);
    float x = p.x * scale + k * 8.0 + 0.05 * t;
    float low = 0.42 + 0.19 * k + sin(x * 2.4 + 0.36*t) * 0.16;
    low += 0.24 * fbm(vec3(x, 0.12*t, k), 4.0);
    float h = p.y - low;
    float ray = 0.8 + 0.48 * fbm(vec3(x*10.0, p.y*2.0, t*0.24), 5.0);
    sum += exp(-abs(h) * (h < 0.0 ? 9.0 : 32.0)) * ray;
  }
  return sum + 0.055 * (1.0 - uv.y);
}`,
  starField: `float starField(vec2 uv, float count) {
  vec2 p = uv * count;
  float v = hash21(floor(p));
  return smoothstep(0.95, 1.0, v) * exp(-length(fract(p) - 0.5) * 12.0);
}`,
  shadeSurface: `vec3 shadeSurface(vec3 color, float emission, float roughness, vec3 n, vec3 light) {
  float h = dot(color, vec3(0.26,0.59,0.15));
  vec2 slope = vec2(dFdx(h),dFdy(h));
  vec3 bump = normalize(n + vec3(-slope * 2.2, 0.0));
  float diffuse = max(0.0, dot(bump, light));
  float rim = pow(1.0 - max(n.z, 0.0), 3.5);
  float gloss = 1.0 - clamp(roughness, 0.0, 1.0);
  vec3 halfDir = normalize(light + vec3(0,0,1));
  float spec = pow(max(0.0,dot(bump,halfDir)), 16.0 + gloss*72.0);
  vec3 studio = vec3(0.50,0.65,0.91) * (spec * gloss * 0.54 + rim * 0.34);
  float glow = smoothstep(0.28,0.96,color.r);
  return color * (mix(0.38 + 0.72 * diffuse, 1.18, glow) + emission)
       + studio * (1.0-glow) + vec3(0.13,0.16,0.21) * diffuse * diffuse * (1.0-glow);
}`,
};
function scalar(f) {
  const v = Number(f);
  return Number.isInteger(v) && Math.abs(v) < 1e18
    ? v.toFixed(1)
    : String(+v.toPrecision(7)).replace(/^(-?\d+)$/, '$1.0');
}
function literal(v) {
  return Array.isArray(v) ? 'vec' + v.length + '(' + v.map(scalar).join(', ') + ')' : scalar(v);
}
function colorValues(c) {
  return [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16) / 255);
}
function colorExpr(c) {
  return literal(colorValues(c).map((x) => +x.toFixed(5)));
}
function cast(x, d, to) {
  if (d === to) return x;
  if (d === 1) return types[to] + '(' + x + ')';
  if (d > to) return x + '.' + 'xyzw'.slice(0, to);
  return types[to] + '(' + x + (d === 2 ? ', 0.0' : '') + (to === 4 ? ', 1.0' : '') + ')';
}
function rampCode(n) {
  const s = n.opts.stops;
  let lines = ['vec3 ramp' + n.id + '(float t) {', '  vec3 c = ' + colorExpr(s[0][1]) + ';'];
  for (let i = 1; i < s.length; i++) {
    const [b, col] = s[i],
      a = s[i - 1][0],
      m = n.opts.interpolation;
    const f =
      m === 'Constant' || a === b
        ? 'step(' + scalar(b) + ', t)'
        : m === 'Linear'
          ? 'clamp((t - ' + scalar(a) + ') / ' + scalar(b - a) + ', 0.0, 1.0)'
          : 'smoothstep(' + scalar(a) + ', ' + scalar(b) + ', t)';
    lines.push('  c = mix(c, ' + colorExpr(col) + ', ' + f + ');');
  }
  return [...lines, '  return c;', '}'].join('\n');
}
function build(g, thumbs = false) {
  const byId = new Map(g.nodes.map((n) => [n.id, n])),
    wires = new Map(g.links.map((l) => [l.b + ':' + l.p, l.a]));
  const cache = new Map(),
    common = new Map(),
    busy = new Set(),
    funcs = [],
    body = [],
    results = new Map();
  const output = g.nodes.find((n) => n.t === 'out');
  function visit(id) {
    if (cache.has(id)) return cache.get(id);
    if (busy.has(id)) throw Error('Circular graph');
    busy.add(id);
    const n = byId.get(id),
      d = catalog[n.t],
      args = {};
    for (const [p, v] of Object.entries(d.inputs)) {
      const src = wires.get(id + ':' + p);
      if (src) {
        const r = visit(src);
        args[p] = cast(r.name, r.dim, v[0]);
      } else if (v === P) args[p] = 'vUV';
      else if (v === N) args[p] = 'normal';
      else if (v === T) args[p] = 'uTime';
      else args[p] = literal(n.v[p]);
    }
    busy.delete(id);
    const key = JSON.stringify([n.t, args, n.opts]);
    if (common.has(key)) {
      const r = common.get(key);
      r.ids.push(id);
      cache.set(id, r);
      results.set(id, r.ids[0]);
      return r;
    }
    const name = n.t + '_' + n.id,
      dim = d.out,
      ids = [id];
    const rec = { name, dim, ids };
    cache.set(id, rec);
    common.set(key, rec);
    results.set(id, id);
    if (n.t === 'ramp') funcs.push([rampCode(n), ids]);
    if (dim) {
      body.push(['  ' + types[dim] + ' ' + name + ' = ' + d.fn(args, n) + ';', ids]);
      if (thumbs) {
        const c = dim === 1 ? 'vec3(' + name + ')' : dim === 2 ? 'vec3(' + name + ', 0.35)' : name + '.rgb';
        body.push(['  if (previewId == ' + id + ') { fragColor = vec4(' + c + ', 1.0); return; }', ids]);
      }
    } else {
      const a = args.Alpha,
        c = args['Base Color'],
        em = args.Emission;
      body.push(['  if (' + a + ' < 0.001) discard;', ids]);
      const expr =
        n.opts.shading === 'Unlit'
          ? c + ' * (1.0 + ' + em + ')'
          : 'shadeSurface(' + c + ', ' + em + ', ' + args.Roughness + ', normal, lightDir)';
      body.push([
        '  vec3 surface = ' + expr + ';\n  fragColor = vec4(surface, clamp(' + a + ', 0.0, 1.0));',
        ids,
      ]);
    }
    return rec;
  }
  if (thumbs) for (const n of g.nodes) if (n.t !== 'out') visit(n.id);
  if (output) visit(output.id);
  else body.push(['  fragColor = vec4(0.36, 0.34, 0.42, 1.0);', []]);
  // Helper lines are shared. Keep every origin for bidirectional selection.
  const used = new Map();
  function include(text, ids) {
    for (const k in helpers) {
      if (!text.includes(k + '(')) continue;
      if (!used.has(k)) used.set(k, new Set());
      const owners = used.get(k),
        extra = ids.filter((id) => !owners.has(id));
      if (!extra.length) continue;
      for (const id of extra) owners.add(id);
      include(helpers[k], extra);
    }
  }
  for (const [text, ids] of body) include(text, ids);
  const lines = [],
    map = [];
  function emit(s, ids = []) {
    for (const l of s.split('\n')) {
      lines.push(l);
      map.push(ids);
    }
  }
  emit(header);
  if (thumbs) emit('uniform int previewId;');
  for (const k in helpers) if (used.has(k)) emit('\n' + helpers[k], [...used.get(k)]);
  for (const [s, ids] of funcs) emit('\n' + s, ids);
  emit(`\nvoid main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 lightDir = normalize(vec3(-0.53, 0.68, 0.58));
`);
  for (const r of body) emit(...r);
  emit('}');
  return { src: lines.join('\n'), lines, map, results };
}
function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error('WebGL 2 is unavailable. Enable hardware acceleration.');
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw Error(msg);
    }
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, vertexSource);
  function link(src) {
    const fs = compile(gl.FRAGMENT_SHADER, src),
      p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const msg = gl.getProgramInfoLog(p);
      gl.deleteProgram(p);
      throw Error(msg);
    }
    const loc = (k) => gl.getUniformLocation(p, k);
    return {
      p,
      src,
      time: loc('uTime'),
      flat: loc('uFlat'),
      fit: loc('uFit'),
      rot: loc('uRotation'),
      id: loc('previewId'),
    };
  }
  const release = (obj) => {
    if (obj) gl.deleteProgram(obj.p);
  };
  function mesh(kind) {
    const verts = [],
      idx = [],
      uCount = kind === 1 ? 1 : 144,
      vCount = kind === 1 ? 1 : 104;
    function sample(u, v) {
      const a = u * 2 * Math.PI,
        b = v * Math.PI,
        s = Math.sin,
        c = Math.cos;
      if (kind === 1) return [u * 2 - 1, 1 - 2 * v, 0];
      if (kind === 2) {
        let r = 0.645 + 0.32 * c(b * 2);
        return [r * c(a), r * s(a), 0.32 * s(b * 2)];
      }
      const r =
        kind === 3
          ? 0.82 + 0.16 * c(7 * a + s(b * 5) * 1.4) * s(b) ** 2 + 0.105 * c(9 * b + 2 * s(3 * a) * s(b))
          : 1;
      return [r * c(a) * s(b), r * c(b), r * s(a) * s(b)];
    }
    for (let j = 0; j <= vCount; j++)
      for (let i = 0; i <= uCount; i++) {
        const u = i / uCount,
          v = j / vCount,
          p = sample(u, v);
        let n = p;
        if (kind === 1) n = [0, 0, 1];
        if (kind === 2 || kind === 3) {
          const delta = (a, b) => a.map((x, k) => x - b[k]),
            vv = Math.min(0.99999, Math.max(0.00001, v));
          const [x, y, z] = delta(sample(u + 0.0001, vv), sample(u - 0.0001, vv)),
            [a, b, c] = delta(sample(u, vv + 0.0001), sample(u, vv - 0.0001));
          n = [y * c - z * b, z * a - x * c, x * b - y * a];
          const len = Math.hypot(...n);
          n = n.map((q) => q / len);
        }
        verts.push(...p, ...n, u, v);
        const k = j * (uCount + 1) + i;
        if (i < uCount && j < vCount)
          idx.push(k, k + 1, k + uCount + 1, k + 1, k + uCount + 2, k + uCount + 1);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, 32, 12 * i);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vao, count: idx.length };
  }
  const meshes = [0, 1, 2, 3].map(mesh);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  function clear() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  function draw(prog, kind, t, rot, scale, id = 0, x = 0, y = 0, w = canvas.width, h = canvas.height) {
    const m = meshes[kind],
      l = Math.min(w, h) * scale;
    gl.viewport(x, y, w, h);
    gl.useProgram(prog.p);
    gl.bindVertexArray(m.vao);
    gl.uniform1f(prog.time, t);
    gl.uniform1i(prog.flat, kind === 1);
    gl.uniform1i(prog.id, id);
    gl.uniform2fv(prog.rot, rot);
    gl.uniform2f(prog.fit, scale === -1 ? 1 : l / w, scale === -1 ? 1 : l / h);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  }
  return { link, release, clear, draw };
}
